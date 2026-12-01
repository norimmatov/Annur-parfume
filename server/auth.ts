import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import type { AdminPermission, AdminRole } from '../src/types/perfume.ts';

// Doimiy o'zgarmas kalit: SESSION_SECRET -> BOT_TOKEN -> ADMIN_PASSCODE asosida olinadi
const RAW_SECRET =
  process.env.SESSION_SECRET ||
  process.env.BOT_TOKEN ||
  process.env.ADMIN_PASSCODE ||
  'annur-parfume-fallback-secret-key-2026';

const SESSION_SECRET = crypto.createHash('sha256').update(RAW_SECRET).digest('hex');
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

export interface AdminSessionPayload {
  role: AdminRole;
  telegramId: string;
  name: string;
  exp: number;
}

export interface AuthenticatedAdminRequest extends Request {
  adminUser?: AdminSessionPayload;
}

export function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPasscodeHash(passcode: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const actual = crypto.scryptSync(passcode, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function verifyEnvPasscode(candidate: string): boolean {
  const expected = process.env.ADMIN_PASSCODE?.trim();
  if (!expected) return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function issueAdminToken(payload: Omit<AdminSessionPayload, 'exp'>): string {
  const full: AdminSessionPayload = { ...payload, exp: Date.now() + TOKEN_TTL_MS };
  const encoded = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAdminToken(token: string | undefined): AdminSessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const dot = token.indexOf('.');
  if (dot === -1) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as AdminSessionPayload;
    if (
      (parsed?.role === 'super' || parsed?.role === 'sub') &&
      typeof parsed.telegramId === 'string' &&
      typeof parsed.exp === 'number' &&
      parsed.exp > Date.now()
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function requireAdmin(req: AuthenticatedAdminRequest, res: Response, next: NextFunction) {
  const auth = req.headers.authorization;
  const token = auth?.startsWith('Bearer ') ? auth.slice(7).trim() : undefined;
  const session = verifyAdminToken(token);
  if (!session) {
    return res.status(401).json({ error: 'Admin avtorizatsiyasi talab qilinadi.' });
  }
  req.adminUser = session;
  next();
}

export function createPermissionGuard(
  hasPermissionFn: (session: AdminSessionPayload, perm: AdminPermission) => boolean
) {
  return (perm: AdminPermission) =>
    (req: AuthenticatedAdminRequest, res: Response, next: NextFunction) => {
      if (!req.adminUser) {
        return res.status(401).json({ error: 'Admin avtorizatsiyasi talab qilinadi.' });
      }
      if (!hasPermissionFn(req.adminUser, perm)) {
        return res.status(403).json({
          error: 'Ruxsat yo‘q! Ushbu amal uchun Asosiy Admin ruxsati kerak.',
          code: 'PERMISSION_DENIED',
          permission: perm,
        });
      }
      next();
    };
}
