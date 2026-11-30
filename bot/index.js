// Telegram bot sayt serveri (Express) ichida ishlaydi: bitta servis, bitta `npm start`.
// Bot mantig'i (katalog, savat, buyurtma, admin panel) o'zgarmagan, bot.js / admin.js / db.js da.
// Faqat ishga tushirish shu yerda: webhook yo'li Express'ga ulanadi, baza sayt bilan umumiy ulanishdan foydalanadi.
//
// Muhim: Telegram bilan aloqadagi har qanday xato faqat botga ta'sir qiladi, saytni yiqitmaydi.

const cfg = require("./config");

const log = (...args) => console.log("[bot]", ...args);
const logError = (...args) => console.error("[bot]", ...args);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * fn() muvaffaqiyatli bo'lguncha qayta uriniladi (2s, 4s, 8s ... eng ko'pi bilan 30s).
 * Telegram "401 Unauthorized" desa (BOT_TOKEN noto'g'ri), qayta urinishning ma'nosi yo'q: null qaytaradi.
 */
async function retry(label, fn) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (err && err.response && err.response.error_code === 401) {
        logError(`${label}: Telegram 401 qaytardi. BOT_TOKEN noto'g'ri, bot to'xtatildi.`);
        return null;
      }
      const wait = Math.min(30000, 2000 * 2 ** (attempt - 1));
      logError(`${label} bajarilmadi (${(err && err.message) || err}). ${Math.round(wait / 1000)} soniyadan keyin qayta uriniladi.`);
      await sleep(wait);
    }
  }
}

/**
 * Botni tayyorlaydi va webhook yo'lini Express ilovasiga ulaydi (baza ulanishi launch() ichida).
 * BOT_TOKEN yoki MONGO_URI bo'lmasa, bot o'chirilgan holda qoladi (sayt baribir ishlaydi) va null qaytadi.
 * Qaytgan obyektning launch() funksiyasini server tinglay boshlagandan keyin chaqiring.
 */
async function attachBot(app) {
  if (!process.env.BOT_TOKEN || !process.env.BOT_TOKEN.trim()) {
    log("BOT_TOKEN ko'rsatilmagan: Telegram bot o'chirilgan.");
    return null;
  }
  if (!process.env.MONGO_URI || !process.env.MONGO_URI.trim()) {
    log("MONGO_URI ko'rsatilmagan: bot bazasiz ishlamaydi, shuning uchun o'chirilgan.");
    return null;
  }

  const { bot, secret, hookPath } = require("./bot");
  const db = require("./db");

  const baseUrl = cfg.WEBHOOK_URL.replace(/\/+$/, "");
  const useWebhook = Boolean(baseUrl) && !cfg.USE_POLLING;

  if (useWebhook) {
    // Faqat shu yo'lga va to'g'ri secret token bilan kelgan so'rovlarni Telegraf qabul qiladi
    const handle = bot.webhookCallback(hookPath, { secretToken: secret });

    app.use((req, res, next) => {
      const isHook = req.method === "POST" && req.url === hookPath;

      // Bot hali tayyor emas (Telegram bilan aloqa o'rnatilmagan): 503, Telegram keyinroq qayta yuboradi.
      // (Telegraf getMe xatosini eslab qoladi va keyingi barcha yangilanishlarni rad etadi, shuning uchun unga yetkazmaymiz.)
      if (isHook && !bot.botInfo) {
        res.status(503).end();
        return;
      }

      Promise.resolve(handle(req, res, next)).catch((err) => {
        // Telegraf handler xatolari bot.catch da ushlanadi; bu yerga faqat kutilmagan xatolar tushadi
        logError("Webhook so'rovini qayta ishlashda xato:", (err && err.message) || err);
        if (!res.headersSent) res.status(200).end();
      });
    });
  }

  async function launch() {
    // Baza bilan ishlash sayt portini ochishni kutdirmasligi uchun shu yerda (server tinglay boshlagach) ulanadi
    try {
      await db.initDB();
    } catch (err) {
      logError("Bazaga ulanib bo'lmadi, bot ishga tushmadi (sayt ishlashda davom etadi):", (err && err.message) || err);
      return;
    }

    if (useWebhook) {
      const info = await retry("Telegram bilan aloqa (getMe)", () => bot.telegram.getMe());
      if (!info) return;
      bot.botInfo = info;

      const ok = await retry("Webhook o'rnatish", () =>
        bot.telegram.setWebhook(baseUrl + hookPath, { secret_token: secret })
      );
      if (ok === null) return;
      log("Webhook rejimida ishga tushdi ✅");
    } else {
      bot.launch().catch((err) => logError("Polling xatosi:", (err && err.message) || err));
      log("Polling rejimida ishga tushdi ✅");
      const stop = (signal) => {
        try {
          bot.stop(signal);
        } catch (_) {
          // allaqachon to'xtagan
        }
        process.exit(0);
      };
      process.once("SIGINT", () => stop("SIGINT"));
      process.once("SIGTERM", () => stop("SIGTERM"));
    }

    // Telegram'dagi "Menu" tugmasi do'kon saytini ochsin (bu usulda admin avtomatik kiradi)
    if (cfg.WEBAPP_URL.startsWith("https://")) {
      try {
        await bot.telegram.setChatMenuButton({
          menuButton: { type: "web_app", text: cfg.WEBAPP_BUTTON_TEXT, web_app: { url: cfg.WEBAPP_URL } },
        });
      } catch (err) {
        logError("Menu tugmasini o'rnatib bo'lmadi:", (err && err.message) || err);
      }
    }
  }

  return { launch };
}

module.exports = { attachBot };
