# ANNUR PARFUME: sayt + Telegram bot

Bitta server ichida ikkita narsa ishlaydi:

- **Sayt (Mini App)**: katalog, filiallar xaritasi, buyurtma kuzatuvi, admin panel.
- **Telegram bot**: chat ichida katalog, qidiruv, savat, buyurtma va admin panel (batafsil: `bot/README.md`).

Botda "🛍 Do'konni ochish" tugmasi bor, u saytni Telegram ichida ochadi. Adminlar saytni botning **"Menu" tugmasi** orqali ochsa, saytga **avtomatik** kiradi.

Hech qanday Google/AI Studio kaliti kerak emas. Xarita OpenStreetMap asosida ishlaydi.

> **Muhim:** bot va sayt bitta bazadan foydalanadi, lekin **ma'lumotlari alohida**.
> Botning katalogi va buyurtmalari botning admin panelida, saytniki sayt admin panelida boshqariladi, ular bir-biriga ko'chmaydi.
> Ikkalasida ham buyurtma raqamlari `ORD-1xxx` ko'rinishida, lekin hisobi alohida.

---

## 1. Tayyorlash (3 ta narsa)

**a) Telegram bot.** Telegram'da [@BotFather](https://t.me/BotFather) → `/newbot` → nom va username bering → **BOT_TOKEN** ni nusxalang.

**b) MongoDB Atlas (bepul).** [mongodb.com/atlas](https://www.mongodb.com/atlas) → ro'yxatdan o'ting → **M0 (Free)** klaster yarating, so'ng:
1. *Database Access* → foydalanuvchi yarating (login va parol; parolda maxsus belgilar bo'lmasin).
2. *Network Access* → *Add IP Address* → **Allow access from anywhere** (`0.0.0.0/0`). Render'ning IP manzili o'zgarib turadi.
3. *Connect* → *Drivers* → manzilni nusxalang va `.mongodb.net/` dan keyin baza nomini qo'shing:
   `mongodb+srv://LOGIN:PAROL@cluster0.xxxxx.mongodb.net/annur?retryWrites=true&w=majority`  → bu **MONGO_URI**.

**c) Telegram ID'ingiz.** [@userinfobot](https://t.me/userinfobot) ga `/start` yozing, u ID raqamingizni aytadi → bu **ADMIN_ID**.

## 2. Kodni GitHub'ga joylash

Render kodni GitHub'dan oladi. Yangi (xohlasangiz private) repo oching va zipni ochib, **ichidagi fayllarni** (`node_modules` va `dist` siz) repoga yuklang.
`.gitignore` `.env` faylini yuklanishdan himoya qiladi, tokenlarni hech qachon repoga yozmang.

## 3. Render'da joylash

[render.com](https://render.com) → **New +** → **Web Service** → GitHub reponi tanlang. Maydonlar:

| Maydon | Qiymat |
| --- | --- |
| Runtime | Node |
| Build Command | `npm install --legacy-peer-deps && npm run build` |
| Start Command | `npm start` |
| Instance Type | Free |
| Health Check Path (*Advanced*) | `/healthz` |

**Environment Variables** (`.env.example` da hammasi izohlangan):

| Nom | Qiymat |
| --- | --- |
| `NODE_VERSION` | `22` |
| `BOT_TOKEN` | BotFather tokeni |
| `MONGO_URI` | Atlas manzili |
| `ADMIN_ID` | Telegram ID'ingiz |
| `ADMIN_PASSCODE` | saytdagi admin paroli |
| `SESSION_SECRET` | uzun tasodifiy matn (32+ belgi) |
| `SHOP_NAME`, `SHOP_INFO`, `CARD_INFO` | ixtiyoriy, botdagi do'kon ma'lumotlari |

`PORT`, `NODE_ENV` va `RENDER_EXTERNAL_URL` ni **yozmang**: Render ularni o'zi beradi.
Ishga tushganda bot webhook'ni o'zi o'rnatadi va Telegram'dagi "Menu" tugmasini do'kon saytiga bog'laydi.

> ⚠️ `ADMIN_ID` va `ADMIN_PASSCODE` ni **birinchi deploy'dan oldin** kiriting. Aks holda saytga birinchi kirgan odam asosiy admin bo'lib oladi.

## 4. Tekshirish

Render → **Logs** da shu qatorlar chiqishi kerak:

```
ANNUR PARFUME server running on http://0.0.0.0:10000
MongoDB muvaffaqiyatli ulandi ✅
[bot] Webhook rejimida ishga tushdi ✅
```

Keyin:
1. Botga `/start` yozing: salomlashuv va "🛍 Do'konni ochish" tugmasi chiqadi. `/version` → `parfum boti v3.1.0`.
2. O'zingiz (admin) uchun botda "⚙️ Admin Panel" tugmasi ko'rinadi.
3. Chat oynasidagi **Menu** tugmasi (yoki "🛍 Do'konni ochish") → sayt Telegram ichida ochiladi.
4. Saytda admin panel: `https://SIZNING-NOM.onrender.com/#admin` → Telegram ID va `ADMIN_PASSCODE` bilan kiring (Menu tugmasi orqali ochilganda avtomatik kiradi).

## 5. Uxlab qolmasligi uchun

Render'ning bepul servisi 15 daqiqa trafik bo'lmasa uxlaydi (uyg'onishi ~1 daqiqa). Bot webhook orqali ishlagani uchun, uxlab qolsa birinchi xabar kechikadi.

[UptimeRobot](https://uptimerobot.com) (bepul) → *Add New Monitor* → **HTTP(s)** → URL: `https://SIZNING-NOM.onrender.com/healthz` → interval **5 daqiqa**.

Bepul rejada oyiga **750 soat** beriladi va u butun akkaunt uchun umumiy. Bitta doim ishlaydigan servis oyiga ~744 soat sarflaydi, shuning uchun shu akkauntda **boshqa bepul servis ishga tushirmang**, aks holda oy oxirigacha hammasi to'xtaydi.

## 6. Mahalliy ishga tushirish

```bash
bun install            # yoki: npm install --legacy-peer-deps
cp .env.example .env   # BOT_TOKEN, MONGO_URI, ADMIN_ID ... ni to'ldiring
# .env ga qo'shing: USE_POLLING=1   (mahalliy kompyuterda webhook ishlamaydi)
npm run dev            # http://localhost:3000
```

`BOT_TOKEN` yoki `MONGO_URI` bo'lmasa, bot o'chirilgan holda qoladi va sayt baribir ishlaydi (ma'lumotlar `data/annur-store.json` da saqlanadi, bu faqat sinov uchun).

## 7. Muammolar

| Alomat | Sabab |
| --- | --- |
| Logda `[bot] BOT_TOKEN ko'rsatilmagan` / `MONGO_URI ko'rsatilmagan` | Env o'zgaruvchisi kiritilmagan, bot o'chiq |
| Logda `MongoDB ulanmadi` yoki `Bazaga ulanib bo'lmadi` | `MONGO_URI` noto'g'ri, parol belgilari, yoki Atlas *Network Access* da `0.0.0.0/0` yo'q |
| `tsx: not found` | Build Command da `npm install` bo'lishi shart; `NODE_ENV` ni o'zingiz yozmang |
| Bot javob bermayapti | Logda `[bot] Webhook rejimida` borligini tekshiring; Render servisi uxlab qolgan bo'lishi mumkin |
| Admin avtomatik kirmayapti | Saytni chatdagi **Menu** tugmasi orqali oching (klaviaturadagi tugma Telegram'da foydalanuvchi ma'lumotini bermasligi mumkin); ID `ADMIN_ID` da bo'lishi kerak. Aks holda ID va parol bilan kiring |
