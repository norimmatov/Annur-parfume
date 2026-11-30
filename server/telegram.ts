import crypto from 'crypto';
import type { OrderRecord, PermissionRequestRecord } from '../src/types/perfume.ts';
import { formatSom } from '../src/types/perfume.ts';

export function getEnvAdminIds(): string[] {
  return (process.env.ADMIN_ID || '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^\d+$/.test(s));
}

export function verifyTelegramInitData(initData: string): { id: string; name: string } | null {
  const botToken = process.env.BOT_TOKEN?.trim();
  if (!initData || !botToken) return null;
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');
    if (!hash) return null;
    params.delete('hash');
    const dataCheckString = Array.from(params.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join('\n');
    const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
    const expectedHash = crypto
      .createHmac('sha256', secretKey)
      .update(dataCheckString)
      .digest('hex');
    if (hash.length !== expectedHash.length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(expectedHash))) return null;
    const userRaw = params.get('user');
    if (!userRaw) return null;
    const user = JSON.parse(userRaw) as { id?: number; first_name?: string; last_name?: string };
    if (!user.id) return null;
    return {
      id: String(user.id),
      name: [user.first_name, user.last_name].filter(Boolean).join(' ') || `Admin ${user.id}`,
    };
  } catch {
    return null;
  }
}

async function sendBotMessage(chatId: string, text: string, replyMarkup?: unknown): Promise<boolean> {
  const token = process.env.BOT_TOKEN?.trim();
  if (!token) return false;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: Number(chatId),
        text,
        reply_markup: replyMarkup,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function sendBotLocation(chatId: string, lat: number, lng: number): Promise<void> {
  const token = process.env.BOT_TOKEN?.trim();
  if (!token) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendLocation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: Number(chatId),
        latitude: lat,
        longitude: lng,
      }),
    });
  } catch {
    // non-fatal
  }
}

export async function dispatchOrderTelegramAlert(
  order: OrderRecord,
  extraRecipientIds: string[] = []
) {
  const recipients = Array.from(new Set([...getEnvAdminIds(), ...extraRecipientIds]));
  const itemsText = order.items
    .map((i) => `• ${i.name} × ${i.qty} = ${formatSom(i.price * i.qty)}`)
    .join('\n');

  const lines = [
    `🆕 YANGI BUYURTMA #${order.orderId}`,
    `━━━━━━━━━━━━━━━━━━`,
    `👤 Mijoz: ${order.clientName}`,
    `📞 Tel: ${order.phone}`,
    `🚚 Usul: ${order.deliveryType === 'pickup' ? 'Filialdan olib ketish' : 'Yetkazib berish'}`,
    `📍 Manzil: ${order.address}`,
    `💳 To‘lov: ${order.payment}`,
  ];
  if (order.note) lines.push(`📝 Izoh: ${order.note}`);
  lines.push(`━━━━━━━━━━━━━━━━━━`, `🛒 BUYURTMA TARKIBI:`, itemsText, ``, `💰 JAMI: ${formatSom(order.total)}`);

  const text = lines.join('\n');
  const c = order.locationCoords;
  const replyMarkup = c
    ? {
        inline_keyboard: [
          [
            {
              text: "🗺 Google Maps'da ochish",
              url: `https://maps.google.com/?q=${c.lat},${c.lng}`,
            },
            {
              text: '🚕 Yandex Maps',
              url: `https://yandex.com/maps/?pt=${c.lng},${c.lat}&z=17&l=map`,
            },
          ],
        ],
      }
    : undefined;

  let sentCount = 0;
  for (const chatId of recipients) {
    const ok = await sendBotMessage(chatId, text, replyMarkup);
    if (ok) {
      sentCount++;
      if (c && order.deliveryType === 'delivery') {
        await sendBotLocation(chatId, c.lat, c.lng);
      }
    }
  }

  return {
    recipientCount: recipients.length,
    sentToTelegram: sentCount > 0,
    message: text,
  };
}

export async function dispatchPermissionRequestTelegramAlert(req: PermissionRequestRecord) {
  const recipients = getEnvAdminIds();
  const text = [
    `🔐 RUXSAT SO‘ROVI`,
    `━━━━━━━━━━━━━━━━━━`,
    `👤 Kichkina admin: ${req.subAdminName} (ID: ${req.telegramId})`,
    `⚠️ So‘ralayotgan huquq: ${req.permissionLabel}`,
    ``,
    `${req.subAdminName} admin "${req.permissionLabel}" uchun ruxsat so‘ramoqda. Mini App Admin Paneldan tasdiqlashingiz mumkin.`,
  ].join('\n');

  let sentCount = 0;
  for (const chatId of recipients) {
    if (await sendBotMessage(chatId, text)) sentCount++;
  }

  return {
    recipientCount: recipients.length,
    sentToTelegram: sentCount > 0,
    message: text,
  };
}
