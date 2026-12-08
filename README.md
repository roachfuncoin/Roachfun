# ROACHFUN – Cockroach Run (Telegram Mini App)

A playable HTML5 runner game plus a Telegram bot and a small Express/SQLite backend.

## Included
- Mobile-friendly runner game (tap/click/Space to jump)
- Collectible in-game ROACH points
- Telegram Mini App SDK integration
- `/start` and `/play` bot commands with a Web App launch button
- Telegram `initData` HMAC validation on API requests
- Personal best score, total game points, and top-10 leaderboard

**Important:** This starter records game points only. It does not mint, transfer, or promise $ROACH tokens. Client-submitted scores can still be manipulated; do not use this leaderboard for real-money/token rewards without server-authoritative gameplay, anti-cheat, rate limits, and review.

## Requirements
- Node.js 18+
- A Telegram bot token from `@BotFather`
- HTTPS hosting and a public domain (Telegram Mini Apps require HTTPS)

## Run locally
1. Install Node.js 18 or newer.
2. Copy `.env.example` to `.env`.
3. Set `BOT_TOKEN`, `BOT_USERNAME`, `PUBLIC_URL`, and a long random `SESSION_SECRET`.
4. Install and start:

```bash
npm install
npm start
```

For local browser-only visual testing, open `http://localhost:3000`. The game can be played, but scores will not be saved unless opened through Telegram with valid `initData`.

## Create and configure the Telegram bot
1. Open Telegram and message `@BotFather`.
2. Run `/newbot`, follow the prompts, and copy the token.
3. Put the token in `.env` as `BOT_TOKEN`; set `BOT_USERNAME` without `@`.
4. Deploy this project to an HTTPS host.
5. Set `PUBLIC_URL` to the exact deployed base URL, with no trailing slash.
6. Restart the server. It calls Telegram `setWebhook` automatically.
7. Send `/start` to your bot and press **Play ROACHFUN**.

## Telegram Mini App setup
The bot sends a `web_app` button in its `/start` message. This is sufficient for launching the Mini App from the chat. You can also configure a Main Mini App with BotFather if desired.

## Production checklist
- Use HTTPS.
- Keep `.env` private; never commit the bot token.
- Use a persistent disk for `data.sqlite`.
- Add rate limiting and monitoring.
- Consider Telegram `auth_date` freshness and replay protections.
- Validate gameplay server-side before using scores for any prize.
- Add privacy policy and support contact before public launch.
- Test on iOS and Android Telegram clients.

## API
- `GET /health` – health check
- `GET /api/me` – current player profile (Telegram-authenticated)
- `POST /api/score` – submit a completed run (Telegram-authenticated)
- `GET /api/leaderboard` – top 10 best scores (Telegram-authenticated)
