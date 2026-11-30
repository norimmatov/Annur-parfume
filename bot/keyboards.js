const { Markup } = require("telegraf");
const { isAdmin } = require("./helpers");
const cfg = require("./config");

const BTN = {
  CATALOG: "🛍 Katalog",
  SEARCH: "🔎 Qidirish",
  CART: "🛒 Savat",
  ORDERS: "📦 Buyurtmalarim",
  INFO: "📞 Aloqa",
  ADMIN: "⚙️ Admin Panel",
  CANCEL: "❌ Bekor qilish",
  MANUAL: "✍️ Qo‘lda yozib kiritaman",
};

const MAIN_BUTTONS = [BTN.CATALOG, BTN.SEARCH, BTN.CART, BTN.ORDERS, BTN.INFO, BTN.ADMIN];

function getMainMenu(userId) {
  const rows = [[BTN.CATALOG, BTN.SEARCH], [BTN.CART, BTN.ORDERS], [BTN.INFO]];

  // Do'kon sayti (Mini App) tugmasi: faqat https manzil bo'lsa ko'rinadi
  if (cfg.WEBAPP_URL.startsWith("https://")) {
    rows.unshift([Markup.button.webApp(cfg.WEBAPP_BUTTON_TEXT, cfg.WEBAPP_URL)]);
  }

  if (isAdmin(userId)) {
    rows.push([BTN.ADMIN]);
  }

  return Markup.keyboard(rows).resize();
}

module.exports = { BTN, MAIN_BUTTONS, getMainMenu };
