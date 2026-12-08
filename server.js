require("dotenv").config();
const express = require("express");
const { Bot, InlineKeyboard, webhookCallback } = require("grammy");
const Database = require("better-sqlite3");
const crypto = require("crypto");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const BOT_TOKEN = process.env.BOT_TOKEN;
const BOT_USERNAME = process.env.BOT_USERNAME;
const PUBLIC_URL = process.env.PUBLIC_URL;
const SESSION_SECRET = process.env.SESSION_SECRET;

if (!BOT_TOKEN || !BOT_USERNAME || !PUBLIC_URL || !SESSION_SECRET) {
  console.error("Missing BOT_TOKEN, BOT_USERNAME, PUBLIC_URL or SESSION_SECRET in .env");
  process.exit(1);
}

const db = new Database("data.sqlite");
db.pragma("journal_mode = WAL");
db.exec(`
  CREATE TABLE IF NOT EXISTS players (
    telegram_id TEXT PRIMARY KEY,
    username TEXT,
    first_name TEXT,
    best_score INTEGER NOT NULL DEFAULT 0,
    total_coins INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    telegram_id TEXT NOT NULL,
    score INTEGER NOT NULL,
    coins INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);

app.use(express.json({ limit: "32kb" }));
app.use(express.static("public"));

function safeEqual(a, b) {
  const aa = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return aa.length === bb.length && crypto.timingSafeEqual(aa, bb);
}

// Validate Telegram Mini App initData using Telegram's documented HMAC scheme.
function validateInitData(initData) {
  if (!initData || typeof initData !== "string") return null;
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");

  const authDate = Number(params.get("auth_date"));
  if (!Number.isFinite(authDate) || Math.abs(Date.now()/1000 - authDate) > 86400) return null;

  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const secretKey = crypto.createHmac("sha256", "WebAppData").update(BOT_TOKEN).digest();
  const calculated = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
  if (!safeEqual(calculated, hash)) return null;

  try {
    const user = JSON.parse(params.get("user") || "null");
    if (!user || !user.id) return null;
    return user;
  } catch {
    return null;
  }
}

function requireTelegramUser(req, res, next) {
  const user = validateInitData(req.get("x-telegram-init-data"));
  if (!user) return res.status(401).json({ error: "Telegram doğrulaması başarısız. Oyunu Telegram içinden aç." });
  req.telegramUser = user;
  next();
}

const upsertPlayer = db.prepare(`
  INSERT INTO players (telegram_id, username, first_name)
  VALUES (@id, @username, @first_name)
  ON CONFLICT(telegram_id) DO UPDATE SET
    username=excluded.username, first_name=excluded.first_name,
    updated_at=CURRENT_TIMESTAMP
`);

app.get("/api/me", requireTelegramUser, (req, res) => {
  const u = req.telegramUser;
  upsertPlayer.run({
    id: String(u.id),
    username: u.username || null,
    first_name: u.first_name || "Player"
  });
  const player = db.prepare("SELECT best_score, total_coins FROM players WHERE telegram_id=?").get(String(u.id));
  res.json({ user: { firstName: u.first_name, username: u.username || null }, ...player });
});

app.post("/api/score", requireTelegramUser, (req, res) => {
  const score = Number(req.body.score);
  const coins = Number(req.body.coins);
  // Basic server-side bounds. This starter deliberately does not treat game points as tokens.
  if (!Number.isInteger(score) || !Number.isInteger(coins) ||
      score < 0 || score > 100000 || coins < 0 || coins > 10000) {
    return res.status(400).json({ error: "Geçersiz skor." });
  }
  const id = String(req.telegramUser.id);
  upsertPlayer.run({ id, username: req.telegramUser.username || null,
    first_name: req.telegramUser.first_name || "Player" });
  db.prepare("INSERT INTO runs (telegram_id, score, coins) VALUES (?, ?, ?)").run(id, score, coins);
  db.prepare(`
    UPDATE players SET best_score=MAX(best_score, ?),
      total_coins=total_coins+?, updated_at=CURRENT_TIMESTAMP
    WHERE telegram_id=?
  `).run(score, coins, id);
  const player = db.prepare("SELECT best_score, total_coins FROM players WHERE telegram_id=?").get(id);
  res.json({ ok: true, ...player });
});

app.get("/api/leaderboard", requireTelegramUser, (req, res) => {
  const rows = db.prepare(`
    SELECT COALESCE(username, first_name, 'Player') AS name, best_score
    FROM players WHERE best_score > 0
    ORDER BY best_score DESC, updated_at ASC LIMIT 10
  `).all();
  res.json({ leaderboard: rows });
});

const bot = new Bot(BOT_TOKEN);
bot.command("start", async (ctx) => {
  const keyboard = new InlineKeyboard().webApp("🪳 Play ROACHFUN", `${PUBLIC_URL}/`);
  await ctx.reply(
    "Welcome to ROACHFUN – Cockroach Run!\n\nRun, jump, dodge obstacles and collect ROACH points. Have fun!",
    { reply_markup: keyboard }
  );
});
bot.command("play", async (ctx) => {
  const keyboard = new InlineKeyboard().webApp("🪳 Open game", `${PUBLIC_URL}/`);
  await ctx.reply("Ready to run?", { reply_markup: keyboard });
});
bot.catch((err) => console.error("Bot error:", err));

app.get("/health", (_req, res) => res.json({ ok: true }));
app.use("/telegram", webhookCallback(bot, "express"));

app.listen(PORT, async () => {
  console.log(`ROACHFUN server listening on ${PORT}`);
  try {
    await bot.api.setWebhook(`${PUBLIC_URL}/telegram`);
    console.log("Telegram webhook configured.");
  } catch (e) {
    console.error("Could not set webhook:", e.message);
  }
});
