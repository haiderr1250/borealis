# Borealis market

The Borealis storefront: server-rendered marketplace for game builds and the vault. One Node process serves the market, the vault, checkout, Discord sign-in and the owner console. SQLite on disk, no runtime dependencies.

## What is in here

- Market (`/browse`): live game builds with game and category filters, search, wishlist, product pages and plan tiers.
- Vault (`/vault`): cracks and jailbreaks kept separate from the game market, one shelf each.
- Publishing: owner-only. The console (`/dashboard`) is locked to `ADMIN_DISCORD_IDS`; buyers browse, wishlist and buy.
- Checkout: cart in the session, Stripe Checkout when keys are present, ticket payment fallback when they are not. Orders, licence keys and order history.
- Admin console (`/admin`): revenue, orders, customers, live listings, mark paid, refund, feature / pause / remove.
- Auth: Discord OAuth (`identify email`), server-side sessions, CSRF on every POST, dev login for local only.
- Ops: `/health`, graceful shutdown, schema migration on boot, seed catalogue on first run.

Stack: Node 24 (`node:http`, `node:sqlite` in WAL mode), ESM, no runtime dependencies. HTML is server-rendered through an auto-escaping tagged template; client JS is progressive enhancement only.

## Run it

```bash
node server.js
```

Open `http://localhost:3000`. First boot creates `data/market.db` and seeds the owner account and the current catalogue.

Reset:

```bash
npm run reset
```

## Configuration

Copy `.env.example` to `.env`. `PORT` is the only value needed in development.

| Key | What it does |
| --- | --- |
| `PORT` | HTTP port, default 3000. |
| `PUBLIC_URL` | Public origin. Drives OAuth redirects, Stripe return URLs and the `Secure` cookie flag. |
| `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` | Enables Discord sign-in. Empty = Discord button hides, dev login only. |
| `ADMIN_DISCORD_IDS` | Comma-separated Discord ids with `/dashboard` and `/admin`. |
| `DISCORD_INVITE` | Invite shown on the store, order pages and login. |
| `WEB_DEV_LOGIN` | `1` shows the dev-admin button on `/login`. `0` in production. |
| `STRIPE_SECRET_KEY` | Enables Stripe Checkout. Empty = ticket payment fallback. |
| `STRIPE_WEBHOOK_SECRET` | Verifies `/stripe/webhook` (HMAC, 300s tolerance). |
| `ORDER_WEBHOOK_URL` | Discord webhook that gets a card when an order is placed or paid. |
| `DATABASE_FILE` | SQLite path. Point at the mounted volume in production. |

### Discord OAuth

Developer Portal -> your app -> OAuth2:

- Redirect: `https://<your-domain>/auth/callback`
- Scopes: `identify email`

The app hits `/auth/discord` (sets a short-lived state cookie, redirects to Discord), then `/auth/callback` (verifies state, exchanges the code, upserts the user by Discord id, creates a session). Set `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` wherever the process runs; `PUBLIC_URL` must match the redirect host exactly.

Owner-only publishing: an account whose Discord id is in `ADMIN_DISCORD_IDS` gets `/dashboard` and `/admin`. Everyone else gets browse, wishlist, checkout; the new-listing routes return 403.

### Payments

With `STRIPE_SECRET_KEY` set, checkout creates a GBP Stripe Checkout Session carrying the order id, and the return hits `/order/:id?paid=1` where the session is verified server-side. Webhook:

```
POST https://<your-domain>/stripe/webhook
events: checkout.session.completed
```

Without Stripe keys, checkout creates a ticket order and links to the Discord; the owner marks it paid from `/admin` and issues the key from `/dashboard/orders`.

## Deploy

The app is a Node server with a SQLite file, so it needs a host that runs containers. GitHub Pages serves static files only and cannot run it. Render blueprint (`render.yaml`) is included and this repo is wired for it:

- runtime: docker, health check `/health`
- 1 GB disk `borealis-data` at `/app/data`
- `DATABASE_FILE=/app/data/market.db`
- env to fill in the dashboard: `PUBLIC_URL`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` (plus Stripe / webhook if used)
- `WEB_DEV_LOGIN=0`

Render -> New -> Blueprint -> pick this repo -> fill env -> deploy. Then put the Render URL in `PUBLIC_URL` and in the Discord redirect.

Docker by hand:

```bash
docker build -t borealis-market .
docker run -p 3000:3000 -v borealis-data:/app/data --env-file .env borealis-market
```

## Project map

```
server.js              env load, schema, seed, HTTP listen
src/app.js             router, market, vault, checkout, publisher console, admin, Stripe webhook
src/render.js          every page + design-system components
src/db.js              node:sqlite wrapper, schema, order state helpers
src/auth.js            sessions, CSRF, Discord OAuth, dev login
src/seed.js            owner account, catalogue, plans, demo orders
src/payments.js        Stripe Checkout, return verification, webhook HMAC
src/util.js            escaping html``, money, slugs, cookies, responses
public/css/app.css     aurora glass design system, GPU-only motion
public/js/app.js       reveal, tilt, pointer light, plan totals, wishlist, toasts
public/assets          logo, backdrop, game art, Montserrat
```

## Notes

- Sessions and CSRF live in SQLite; cookies are HttpOnly, SameSite=Lax, `Secure` on https.
- Static serving only touches `/css`, `/js`, `/assets` behind a filename allowlist.
- Every POST is CSRF-checked except dev login (local only, env-gated) and the Stripe webhook (HMAC).
- Product removal is soft (`status='removed'`); orders and keys are kept.
