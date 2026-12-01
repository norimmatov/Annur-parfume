import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  type AdminSessionPayload,
  type AuthenticatedAdminRequest,
  createPermissionGuard,
  hashPasscode,
  issueAdminToken,
  requireAdmin,
  verifyEnvPasscode,
  verifyPasscodeHash,
} from './server/auth.ts';
import { store } from './server/data/store.ts';
import {
  generateSalesReportWorkbook,
  generateTemplateWorkbook,
  parseCatalogWorkbook,
} from './server/excel.ts';
import { broadcastEvent, registerSseClient } from './server/realtime.ts';
import {
  dispatchOrderTelegramAlert,
  dispatchPermissionRequestTelegramAlert,
  getEnvAdminIds,
  verifyTelegramInitData,
} from './server/telegram.ts';
import type { AdminPermission, OrderStatus, PerfumeItem } from './src/types/perfume.ts';
import { PERMISSION_LABELS } from './src/types/perfume.ts';

const VALID_STATUSES: OrderStatus[] = [
  'accepted',
  'preparing',
  'on_the_way',
  'delivered',
  'cancelled',
];

const ALL_PERMISSIONS = Object.keys(PERMISSION_LABELS) as AdminPermission[];

function sanitizePhotoUrl(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (s.startsWith('/src/assets/') || s.startsWith('/assets/')) return s.slice(0, 240);
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return s.slice(0, 240);
    }
  } catch {
    return '';
  }
  return '';
}

function getEffectivePermissions(session: AdminSessionPayload): Record<AdminPermission, boolean> {
  if (session.role === 'super') {
    return Object.fromEntries(ALL_PERMISSIONS.map((p) => [p, true])) as Record<
      AdminPermission,
      boolean
    >;
  }
  const sub = store.getSubAdmin(session.telegramId);
  return Object.fromEntries(
    ALL_PERMISSIONS.map((p) => [p, Boolean(sub?.permissions?.[p])])
  ) as Record<AdminPermission, boolean>;
}

const requirePermission = createPermissionGuard((session, perm) => {
  if (session.role === 'super') return true;
  const sub = store.getSubAdmin(session.telegramId);
  return Boolean(sub?.permissions?.[perm]);
});

async function startServer() {
  await store.init();

  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Yengil tekshiruv manzili (Render health check va UptimeRobot uchun)
  app.get('/healthz', (_req, res) => {
    res.type('text/plain').send('ok');
  });

  // =====================================
  // REAL-TIME SSE STREAM
  // =====================================
  app.get('/api/events', (_req, res) => {
    registerSseClient(res);
  });

  // =====================================
  // PUBLIC STOREFRONT ROUTES
  // =====================================
  app.get('/api/bootstrap', (req, res) => {
    const customerId = typeof req.query.customerId === 'string' ? req.query.customerId : undefined;
    res.json({
      settings: store.getSettings(),
      branches: store.getBranches(),
      categories: store.getCategories(),
      perfumes: store.getPerfumes(),
      orders: customerId ? store.getOrders(customerId) : [],
    });
  });

  app.get('/api/orders', (req, res) => {
    const customerId = typeof req.query.customerId === 'string' ? req.query.customerId : undefined;
    const orderId = typeof req.query.orderId === 'string' ? req.query.orderId : undefined;
    if (orderId) {
      const order = store.getOrder(orderId);
      if (!order) return res.status(404).json({ error: 'Buyurtma topilmadi.' });
      return res.json({ order });
    }
    res.json({ orders: store.getOrders(customerId) });
  });

  app.post('/api/orders', async (req, res) => {
    try {
      const body = req.body || {};
      if (!body.clientName || !body.phone || !Array.isArray(body.items)) {
        return res.status(400).json({ error: 'Ism, telefon va kamida bitta mahsulot kerak.' });
      }
      const deliveryType = body.deliveryType === 'pickup' ? 'pickup' : 'delivery';
      const coords =
        body.locationCoords &&
        typeof body.locationCoords.lat === 'number' &&
        typeof body.locationCoords.lng === 'number'
          ? { lat: body.locationCoords.lat, lng: body.locationCoords.lng }
          : undefined;

      if (deliveryType === 'delivery' && !coords && !String(body.address || '').trim()) {
        return res
          .status(400)
          .json({ error: "Xaritadan hozirgi joylashuvingizni aniqlashtiring." });
      }

      const order = await store.createOrder({
        customerId: String(body.customerId || `guest_${Date.now()}`).slice(0, 48),
        clientName: String(body.clientName),
        phone: String(body.phone),
        address: String(body.address || ''),
        locationCoords: coords,
        branchId: body.branchId ? Number(body.branchId) : undefined,
        deliveryType,
        paymentType:
          body.paymentType === 'card' || body.paymentType === 'click_payme'
            ? body.paymentType
            : 'cash',
        note: body.note ? String(body.note) : '',
        items: body.items,
      });

      broadcastEvent('order:created', order);

      // Dispatch Telegram Bot notification to admins + sub-admins with manage_orders
      const orderSubIds = store
        .getSubAdmins()
        .filter((s) => s.permissions.manage_orders)
        .map((s) => s.telegramId);
      const tgResult = await dispatchOrderTelegramAlert(order, orderSubIds);
      store.addTelegramLog({
        type: 'order',
        recipientCount: tgResult.recipientCount,
        sentToTelegram: tgResult.sentToTelegram,
        message: tgResult.message,
      });

      res.status(201).json({ order });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // =====================================
  // TELEGRAM ID ADMIN VERIFICATION & AUTH
  // =====================================
  app.get('/api/admin/auth-status', (_req, res) => {
    const envIds = getEnvAdminIds();
    const hasPasscode =
      Boolean(process.env.ADMIN_PASSCODE?.trim()) || Boolean(store.getAdminPasscodeHash());
    const hasOwnerTelegram = envIds.length > 0 || Boolean(store.getOwnerTelegramId());
    res.json({
      hasEnvAdmins: envIds.length > 0,
      hasOwnerTelegram,
      hasPasscode,
    });
  });

  // Auto-authenticate when opened inside Telegram Mini App by a whitelisted ADMIN_ID or Sub-Admin
  app.post('/api/admin/telegram-check', (req, res) => {
    const initData = String(req.body?.initData || '');
    const rawId = String(req.body?.telegramId || '').trim();
    const verified = verifyTelegramInitData(initData);

    // If BOT_TOKEN is configured and initData was passed, trust only cryptographically verified user
    const candidateId = process.env.BOT_TOKEN?.trim()
      ? verified?.id || ''
      : /^\d+$/.test(rawId)
      ? rawId
      : '';

    if (!candidateId) {
      return res.json({ authorized: false });
    }

    const envAdmins = getEnvAdminIds();
    const ownerTg = store.getOwnerTelegramId();
    const isSuper = envAdmins.includes(candidateId) || (ownerTg && ownerTg === candidateId);
    const sub = store.getSubAdmin(candidateId);

    if (!isSuper && !sub) {
      return res.json({ authorized: false });
    }

    const role = isSuper ? 'super' : 'sub';
    const name = verified?.name || sub?.name || `Asosiy Admin (${candidateId})`;
    const token = issueAdminToken({ role, telegramId: candidateId, name });

    res.json({
      authorized: true,
      token,
      role,
      telegramId: candidateId,
      name,
      permissions: getEffectivePermissions({ role, telegramId: candidateId, name, exp: Date.now() + 1000 }),
    });
  });

  app.post('/api/admin/bootstrap', async (req, res) => {
    try {
      const envIds = getEnvAdminIds();
      if (envIds.length > 0 || store.getOwnerTelegramId()) {
        return res.status(409).json({ error: "Asosiy admin allaqachon sozlangan." });
      }
      const telegramId = String(req.body?.telegramId || '').trim();
      const passcode = String(req.body?.passcode || '').trim();
      if (!/^\d{5,15}$/.test(telegramId)) {
        return res.status(400).json({ error: "Haqiqiy Telegram ID raqamini kiriting (masalan: 123456789)." });
      }
      if (passcode.length < 4) {
        return res.status(400).json({ error: "Parol kamida 4 ta belgidan iborat bo'lishi kerak." });
      }
      await store.setOwnerCredentials(telegramId, hashPasscode(passcode));
      const token = issueAdminToken({
        role: 'super',
        telegramId,
        name: `Asosiy Admin (${telegramId})`,
      });
      res.json({
        token,
        role: 'super',
        telegramId,
        name: `Asosiy Admin (${telegramId})`,
        permissions: getEffectivePermissions({
          role: 'super',
          telegramId,
          name: 'Asosiy Admin',
          exp: Date.now() + 1000,
        }),
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/login', (req, res) => {
    const telegramId = String(req.body?.telegramId || '').trim();
    const passcode = String(req.body?.passcode || '').trim();

    if (!/^\d+$/.test(telegramId)) {
      return res.status(400).json({ error: 'Telegram ID raqamingizni kiriting.' });
    }

    const envIds = getEnvAdminIds();
    const ownerTg = store.getOwnerTelegramId();
    const isSuper = envIds.includes(telegramId) || (ownerTg && ownerTg === telegramId);
    const sub = store.getSubAdmin(telegramId);

    if (!isSuper && !sub) {
      return res.status(403).json({
        error: "Sizning Telegram ID raqamingiz .env (ADMIN_ID) yoki adminlar ro'yxatiga kiritilmagan.",
      });
    }

    const usesEnvPass = Boolean(process.env.ADMIN_PASSCODE?.trim());
    const hasHash = Boolean(store.getAdminPasscodeHash());

    if (usesEnvPass || hasHash) {
      if (!passcode) {
        return res.status(400).json({ error: 'Admin parolini kiriting.' });
      }
      const valid = usesEnvPass
        ? verifyEnvPasscode(passcode)
        : verifyPasscodeHash(passcode, store.getAdminPasscodeHash());
      if (!valid) {
        return res.status(401).json({ error: "Admin paroli noto'g'ri." });
      }
    }

    const role = isSuper ? 'super' : 'sub';
    const name = sub?.name || `Asosiy Admin (${telegramId})`;
    const token = issueAdminToken({ role, telegramId, name });
    res.json({
      token,
      role,
      telegramId,
      name,
      permissions: getEffectivePermissions({
        role,
        telegramId,
        name,
        exp: Date.now() + 1000,
      }),
    });
  });

  app.get('/api/admin/me', requireAdmin, (req: AuthenticatedAdminRequest, res) => {
    const user = req.adminUser!;
    res.json({
      role: user.role,
      telegramId: user.telegramId,
      name: user.name,
      permissions: getEffectivePermissions(user),
    });
  });

  // =====================================
  // ADMIN PROTECTED ROUTES (RBAC)
  // =====================================
  app.get('/api/admin/overview', requireAdmin, (req: AuthenticatedAdminRequest, res) => {
    const user = req.adminUser!;
    const perms = getEffectivePermissions(user);
    res.json({
      me: {
        role: user.role,
        telegramId: user.telegramId,
        name: user.name,
        permissions: perms,
      },
      analytics: store.getAnalytics(),
      storage: store.getStorageStats(),
      orders: store.getOrders(),
      customers: perms.manage_customers ? store.getCustomers() : [],
      perfumes: store.getPerfumes(),
      categories: store.getCategories(),
      settings: store.getSettings(),
      subAdmins: user.role === 'super' ? store.getSubAdmins() : [],
      permissionRequests: user.role === 'super' ? store.getPermissionRequests() : [],
      telegramLogs: store.getTelegramLogs(),
    });
  });

  // =====================================
  // IMAGE UPLOAD TO IMGBB (ADMIN)
  // =====================================
  app.post(
    '/api/admin/upload-image',
    requireAdmin,
    requirePermission('manage_products'),
    async (req, res) => {
      try {
        const apiKey = process.env.IMGBB_API_KEY?.trim();
        if (!apiKey) {
          return res.status(500).json({ error: 'Serverda IMGBB_API_KEY sozlanmagan.' });
        }
        const rawImage = String(req.body?.image || '').trim();
        if (!rawImage) {
          return res.status(400).json({ error: 'Rasm fayli yuborilmadi.' });
        }

        const base64Data = rawImage.includes(',') ? rawImage.split(',')[1] : rawImage;

        const form = new URLSearchParams();
        form.append('key', apiKey);
        form.append('image', base64Data);

        const imgbbRes = await fetch('https://api.imgbb.com/1/upload', {
          method: 'POST',
          body: form,
        });
        const data = (await imgbbRes.json()) as {
          success?: boolean;
          data?: { url?: string; display_url?: string };
          error?: { message?: string };
        };

        if (!imgbbRes.ok || !data.success || !data.data?.url) {
          return res.status(502).json({
            error: data.error?.message || 'ImgBB serveriga rasm yuklashda xatolik yuz berdi.',
          });
        }

        res.json({ url: data.data.display_url || data.data.url });
      } catch (err) {
        res.status(500).json({ error: (err as Error).message });
      }
    }
  );

  app.post(
    '/api/admin/perfumes',
    requireAdmin,
    requirePermission('manage_products'),
    async (req: AuthenticatedAdminRequest, res) => {
      try {
        const b = req.body || {};
        const name = String(b.name || '').trim();
        if (!name) return res.status(400).json({ error: 'Atir nomi majburiy.' });
        const created = await store.createPerfume({
          code: String(b.code || '').slice(0, 20),
          name: name.slice(0, 100),
          brand: String(b.brand || '').slice(0, 60),
          category: String(b.category || 'Unisex atirlar').slice(0, 50),
          country: String(b.country || '').slice(0, 40),
          gramPrice: Math.max(0, Number(b.gramPrice) || 0),
          vp: b.vp || {},
          occasions: Array.isArray(b.occasions) ? b.occasions : [],
          top: String(b.top || '').slice(0, 150),
          heart: String(b.heart || '').slice(0, 150),
          base: String(b.base || '').slice(0, 150),
          description: String(b.description || '').slice(0, 300),
          photo:
            sanitizePhotoUrl(b.photo) || '/src/assets/images/perfume_oud_noir_1795892407775.jpg',
          available: b.available !== false,
        });
        res.status(201).json({ perfume: created });
      } catch (err) {
        res.status(400).json({ error: (err as Error).message });
      }
    }
  );

  app.patch(
    '/api/admin/perfumes/:id',
    requireAdmin,
    async (req: AuthenticatedAdminRequest, res) => {
      try {
        const user = req.adminUser!;
        const perms = getEffectivePermissions(user);
        const existing = store.getPerfume(req.params.id);
        if (!existing) return res.status(404).json({ error: 'Atir topilmadi.' });

        const b = req.body || {};
        const priceChanged =
          (b.gramPrice !== undefined && Number(b.gramPrice) !== existing.gramPrice) ||
          (b.vp !== undefined && JSON.stringify(b.vp) !== JSON.stringify(existing.vp));

        if (priceChanged && !perms.manage_prices) {
          return res.status(403).json({
            error: "Ruxsat yo'q! Narxlarni o'zgartirish uchun Asosiy Admin ruxsati kerak.",
            code: 'PERMISSION_DENIED',
            permission: 'manage_prices',
          });
        }

        const otherChanged =
          b.name !== undefined ||
          b.brand !== undefined ||
          b.code !== undefined ||
          b.description !== undefined ||
          b.photo !== undefined ||
          b.occasions !== undefined ||
          b.available !== undefined;

        if (otherChanged && !perms.manage_products) {
          return res.status(403).json({
            error: "Ruxsat yo'q! Mahsulotni tahrirlash uchun Asosiy Admin ruxsati kerak.",
            code: 'PERMISSION_DENIED',
            permission: 'manage_products',
          });
        }

        const patch: Partial<PerfumeItem> = {};
        if (b.code !== undefined) patch.code = String(b.code).slice(0, 20);
        if (b.name !== undefined) patch.name = String(b.name).slice(0, 100);
        if (b.brand !== undefined) patch.brand = String(b.brand).slice(0, 60);
        if (b.category !== undefined) patch.category = String(b.category).slice(0, 50);
        if (b.country !== undefined) patch.country = String(b.country).slice(0, 40);
        if (b.gramPrice !== undefined) patch.gramPrice = Math.max(0, Number(b.gramPrice) || 0);
        if (b.vp !== undefined) patch.vp = b.vp;
        if (Array.isArray(b.occasions)) patch.occasions = b.occasions.map(String);
        if (b.top !== undefined) patch.top = String(b.top).slice(0, 150);
        if (b.heart !== undefined) patch.heart = String(b.heart).slice(0, 150);
        if (b.base !== undefined) patch.base = String(b.base).slice(0, 150);
        if (b.description !== undefined) patch.description = String(b.description).slice(0, 300);
        if (b.photo !== undefined) patch.photo = sanitizePhotoUrl(b.photo);
        if (b.available !== undefined) patch.available = Boolean(b.available);

        const updated = await store.updatePerfume(req.params.id, patch);
        res.json({ perfume: updated });
      } catch (err) {
        res.status(400).json({ error: (err as Error).message });
      }
    }
  );

  app.delete(
    '/api/admin/perfumes/:id',
    requireAdmin,
    requirePermission('manage_products'),
    async (req, res) => {
      try {
        await store.deletePerfume(req.params.id);
        res.json({ ok: true });
      } catch (err) {
        res.status(404).json({ error: (err as Error).message });
      }
    }
  );

  app.patch(
    '/api/admin/orders/:orderId/status',
    requireAdmin,
    requirePermission('manage_orders'),
    async (req, res) => {
      try {
        const status = String(req.body?.status || '') as OrderStatus;
        if (!VALID_STATUSES.includes(status)) {
          return res.status(400).json({ error: "Noto'g'ri buyurtma holati." });
        }
        const updated = await store.updateOrderStatus(req.params.orderId, status, {
          courierName: req.body?.courierName ? String(req.body.courierName).slice(0, 60) : undefined,
          courierPhone: req.body?.courierPhone ? String(req.body.courierPhone).slice(0, 24) : undefined,
          etaMinutes:
            req.body?.etaMinutes !== undefined ? Math.max(0, Number(req.body.etaMinutes)) : undefined,
          note: req.body?.note ? String(req.body.note).slice(0, 150) : undefined,
        });
        broadcastEvent('order:updated', updated);
        res.json({ order: updated });
      } catch (err) {
        res.status(404).json({ error: (err as Error).message });
      }
    }
  );

  app.patch('/api/admin/settings', requireAdmin, async (req: AuthenticatedAdminRequest, res) => {
    const user = req.adminUser!;
    const perms = getEffectivePermissions(user);
    const b = req.body || {};

    const heroTouch =
      b.heroTitle !== undefined ||
      b.heroSubtitle !== undefined ||
      b.promoBannerText !== undefined ||
      b.freeSampleThreshold !== undefined;

    const settingsTouch =
      b.deliveryFee !== undefined ||
      b.freeDeliveryFrom !== undefined ||
      b.minOrder !== undefined ||
      b.cardInfo !== undefined ||
      b.phone !== undefined ||
      b.shopName !== undefined ||
      b.hours !== undefined;

    if (heroTouch && !perms.manage_hero) {
      return res.status(403).json({
        error: "Ruxsat yo'q! Kirish matni va aksiyalarni tahrirlash uchun Asosiy Admin ruxsati kerak.",
        code: 'PERMISSION_DENIED',
        permission: 'manage_hero',
      });
    }
    if (settingsTouch && !perms.manage_settings) {
      return res.status(403).json({
        error: "Ruxsat yo'q! Yetkazish sozlamalarini o'zgartirish uchun Asosiy Admin ruxsati kerak.",
        code: 'PERMISSION_DENIED',
        permission: 'manage_settings',
      });
    }

    const settings = await store.updateSettings({
      shopName: b.shopName !== undefined ? String(b.shopName).slice(0, 50) : undefined,
      heroTitle: b.heroTitle !== undefined ? String(b.heroTitle).slice(0, 140) : undefined,
      heroSubtitle: b.heroSubtitle !== undefined ? String(b.heroSubtitle).slice(0, 260) : undefined,
      promoBannerText:
        b.promoBannerText !== undefined ? String(b.promoBannerText).slice(0, 180) : undefined,
      freeSampleThreshold:
        b.freeSampleThreshold !== undefined ? Math.max(0, Number(b.freeSampleThreshold) || 0) : undefined,
      deliveryFee: b.deliveryFee !== undefined ? Math.max(0, Number(b.deliveryFee) || 0) : undefined,
      freeDeliveryFrom:
        b.freeDeliveryFrom !== undefined ? Math.max(0, Number(b.freeDeliveryFrom) || 0) : undefined,
      minOrder: b.minOrder !== undefined ? Math.max(0, Number(b.minOrder) || 0) : undefined,
      cardInfo: b.cardInfo !== undefined ? String(b.cardInfo).slice(0, 120) : undefined,
      phone: b.phone !== undefined ? String(b.phone).slice(0, 40) : undefined,
      hours: b.hours !== undefined ? String(b.hours).slice(0, 60) : undefined,
    });
    res.json({ settings });
  });

  app.post(
    '/api/admin/storage/compact',
    requireAdmin,
    requirePermission('manage_settings'),
    async (_req, res) => {
      const result = await store.compactDatabase();
      res.json(result);
    }
  );

  // =====================================
  // RBAC: SUB-ADMINS & PERMISSION REQUESTS
  // =====================================
  app.post(
    '/api/admin/subadmins',
    requireAdmin,
    requirePermission('manage_admins'),
    async (req, res) => {
      const telegramId = String(req.body?.telegramId || '').trim();
      const name = String(req.body?.name || '').trim().slice(0, 60);
      if (!/^\d{5,15}$/.test(telegramId)) {
        return res.status(400).json({ error: "Telegram ID raqamini to'g'ri kiriting." });
      }
      if (!name) {
        return res.status(400).json({ error: 'Admin ismini kiriting.' });
      }
      const incoming = (req.body?.permissions || {}) as Partial<Record<AdminPermission, boolean>>;
      const permissions = Object.fromEntries(
        ALL_PERMISSIONS.map((p) => [p, Boolean(incoming[p])])
      ) as Record<AdminPermission, boolean>;

      const saved = await store.upsertSubAdmin({
        telegramId,
        name,
        permissions,
        createdAt: new Date().toISOString(),
      });
      res.status(201).json({ subAdmin: saved });
    }
  );

  app.patch(
    '/api/admin/subadmins/:telegramId',
    requireAdmin,
    requirePermission('manage_admins'),
    async (req, res) => {
      const existing = store.getSubAdmin(req.params.telegramId);
      if (!existing) return res.status(404).json({ error: 'Kichkina admin topilmadi.' });
      const incoming = (req.body?.permissions || {}) as Partial<Record<AdminPermission, boolean>>;
      const permissions = Object.fromEntries(
        ALL_PERMISSIONS.map((p) => [p, incoming[p] !== undefined ? Boolean(incoming[p]) : existing.permissions[p]])
      ) as Record<AdminPermission, boolean>;
      const updated = await store.upsertSubAdmin({
        ...existing,
        name: req.body?.name ? String(req.body.name).slice(0, 60) : existing.name,
        permissions,
      });
      broadcastEvent('permission:resolved', { telegramId: updated.telegramId, permissions: updated.permissions });
      res.json({ subAdmin: updated });
    }
  );

  app.delete(
    '/api/admin/subadmins/:telegramId',
    requireAdmin,
    requirePermission('manage_admins'),
    async (req, res) => {
      await store.removeSubAdmin(req.params.telegramId);
      res.json({ ok: true });
    }
  );

  app.post('/api/admin/permission-requests', requireAdmin, async (req: AuthenticatedAdminRequest, res) => {
    const user = req.adminUser!;
    const perm = String(req.body?.permission || '') as AdminPermission;
    if (!ALL_PERMISSIONS.includes(perm)) {
      return res.status(400).json({ error: "Noto'g'ri huquq turi." });
    }
    const created = await store.createPermissionRequest(user.telegramId, user.name, perm);
    broadcastEvent('permission:requested', created);
    const tg = await dispatchPermissionRequestTelegramAlert(created);
    store.addTelegramLog({
      type: 'permission_request',
      recipientCount: tg.recipientCount,
      sentToTelegram: tg.sentToTelegram,
      message: tg.message,
    });
    res.status(201).json({ request: created });
  });

  app.post(
    '/api/admin/permission-requests/:id/resolve',
    requireAdmin,
    requirePermission('manage_admins'),
    async (req, res) => {
      try {
        const decision = req.body?.decision === 'approved' ? 'approved' : 'rejected';
        const resolved = await store.resolvePermissionRequest(req.params.id, decision);
        const sub = store.getSubAdmin(resolved.telegramId);
        broadcastEvent('permission:resolved', {
          request: resolved,
          telegramId: resolved.telegramId,
          permissions: sub?.permissions,
        });
        res.json({ request: resolved });
      } catch (err) {
        res.status(404).json({ error: (err as Error).message });
      }
    }
  );

  // =====================================
  // EXCEL TEMPLATE, IMPORT & REPORT EXPORT
  // =====================================
  app.get('/api/admin/excel/template', async (_req, res) => {
    const buf = await generateTemplateWorkbook();
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="annur_parfume_shablon.xlsx"');
    res.send(buf);
  });

  app.post(
    '/api/admin/excel/import',
    requireAdmin,
    requirePermission('manage_excel'),
    express.raw({ type: '*/*', limit: '6mb' }),
    async (req, res) => {
      try {
        const defaultCategory =
          typeof req.query.defaultCategory === 'string' && req.query.defaultCategory.trim()
            ? req.query.defaultCategory.trim()
            : 'Unisex atirlar';
        const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');
        if (!buffer.length) {
          return res.status(400).json({ error: 'Excel fayl bo‘sh.' });
        }
        const parsed = await parseCatalogWorkbook(buffer);
        if (!parsed.rows.length) {
          return res.status(400).json({
            error: parsed.errors[0] || parsed.notes[0] || 'Jadvaldan mahsulot topilmadi.',
            errors: parsed.errors,
            notes: parsed.notes,
          });
        }
        const result = await store.importPerfumesFromRows(parsed.rows, defaultCategory);
        res.json({
          created: result.created,
          updated: result.updated,
          totalParsed: parsed.rows.length,
          errors: parsed.errors,
          notes: parsed.notes,
        });
      } catch (err) {
        res.status(400).json({ error: (err as Error).message });
      }
    }
  );

  app.get(
    '/api/admin/reports/export.xlsx',
    requireAdmin,
    requirePermission('manage_excel'),
    async (_req, res) => {
      const buf = await generateSalesReportWorkbook(
        store.getOrders(),
        store.getPerfumes(),
        store.getCustomers(),
        store.getAnalytics()
      );
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', 'attachment; filename="annur_hisobot.xlsx"');
      res.send(buf);
    }
  );

  // =====================================
  // TELEGRAM BOT (bir xil server ichida)
  // =====================================
  let botRuntime: { launch: () => Promise<void> } | null = null;
  try {
    const botModule = await import('./bot/index.js');
    const attachBot = botModule.attachBot ?? (botModule as any).default?.attachBot;
    botRuntime = await attachBot(app);
  } catch (err) {
    console.error('[bot] Bot tayyorlanmadi (sayt ishlashda davom etadi):', (err as Error)?.message ?? err);
  }

  // =====================================
  // VITE DEV MIDDLEWARE / PRODUCTION STATIC
  // =====================================
  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(process.cwd(), 'dist');

  if (!isProd || !fs.existsSync(distPath)) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ANNUR PARFUME server running on http://0.0.0.0:${PORT}`);
    void botRuntime?.launch();
  });
}

startServer().catch((err) => {
  console.error('Server start failed:', err);
  process.exit(1);
});
