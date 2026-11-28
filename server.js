/* ============================================================
   Borealis market — server
   Zero dependencies. Node >= 20.
   Discord OAuth + role gate, seller shops, listings, orders,
   Stripe / PayPal / Coinbase checkout, /permissions and /move
   slash command endpoint.
   ============================================================ */
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

/* ---------- env ---------- */
(function loadEnv(file) {
  try {
    for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (!m) continue;
      let v = m[2];
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      if (process.env[m[1]] === undefined) process.env[m[1]] = v;
    }
  } catch (_) { /* no .env: rely on the real environment */ }
})(path.join(__dirname, ".env"));

const PORT = Number(process.env.PORT) || 8080;
const BASE_URL = (process.env.BASE_URL ||
  (process.env.RENDER_EXTERNAL_HOSTNAME ? `https://${process.env.RENDER_EXTERNAL_HOSTNAME}` : `http://localhost:${PORT}`)
).replace(/\/+$/, "");
const SECURE = BASE_URL.startsWith("https://");
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");
const SESSION_TTL = 30 * 24 * 3600 * 1000;

const DISCORD_CLIENT_ID = process.env.DISCORD_CLIENT_ID || "";
const DISCORD_CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET || "";
/* Local-only login for testing: GET /api/auth/dev, honored on loopback only. */
const DEV_LOGIN_ID = process.env.DEV_LOGIN_ID || "";
const DISCORD_BOT_TOKEN = process.env.DISCORD_BOT_TOKEN || "";
const DISCORD_PUBLIC_KEY = process.env.DISCORD_PUBLIC_KEY || "";
const GUILD_ID = process.env.DISCORD_GUILD_ID || "";
const ROLE_ACCESS = process.env.ACCESS_ROLE_ID || "";
const ROLE_SELLER = process.env.SELLER_ROLE_ID || "";
const ROLE_ADMIN = process.env.ADMIN_ROLE_ID || "";
const ADMIN_IDS = csv(process.env.ADMIN_IDS);
const INVITE = process.env.DISCORD_INVITE || "";

/* Who may run the bot's slash commands: guild Administrator, these roles,
   these user ids, or the site's admin role. Nobody else gets a reply. */
const BOT_ADMIN_IDS = csv(process.env.BOT_ADMIN_IDS);
const BOT_ADMIN_ROLES = csv(process.env.BOT_ADMIN_ROLE_IDS);

/* Servers a member can be moved into: "label:guildId,label:guildId".
   The bot must be a member of each, with Create Invite. */
const MOVE_TARGETS = csv(process.env.MOVE_TARGETS).map((part) => {
  const i = part.indexOf(":");
  if (i < 0) return null;
  const label = part.slice(0, i).trim();
  const id = part.slice(i + 1).trim();
  return /^\d{5,25}$/.test(id) && label ? { label, id } : null;
}).filter(Boolean);
const BOT_PERMS = 268438529; // view, send, embed, attach, manage roles, create invite
const BOT_AUTHORIZE = DISCORD_CLIENT_ID
  ? `https://discord.com/oauth2/authorize?client_id=${DISCORD_CLIENT_ID}&permissions=${BOT_PERMS}&scope=bot%20applications.commands`
  : "";

const FEE_PCT = clamp(Number(process.env.MARKETPLACE_FEE_PCT || 10), 0, 50);
const MOCK = process.env.MOCK_PAYMENTS === "1";
const PP_MODE = process.env.PAYPAL_MODE === "live" ? "live" : "sandbox";
const PP_API = PP_MODE === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
const PP_ID = process.env.PAYPAL_CLIENT_ID || "";
const PP_SECRET = process.env.PAYPAL_CLIENT_SECRET || "";
const STRIPE_KEY = process.env.STRIPE_SECRET_KEY || "";
const STRIPE_WEBHOOK = process.env.STRIPE_WEBHOOK_SECRET || "";
const STRIPE_TAX = process.env.STRIPE_AUTOMATIC_TAX === "1";
const CB_KEY = process.env.COINBASE_COMMERCE_API_KEY || "";
const CB_WEBHOOK = process.env.COINBASE_WEBHOOK_SECRET || "";
const CURRENCY = (process.env.CURRENCY || "USD").toUpperCase();

const CATEGORIES = [
  { id: "jailbreaks", label: "Jailbreaks" },
  { id: "cracks", label: "Cracks" },
  { id: "leaks", label: "Leaks" },
  { id: "methods", label: "Methods" },
];
const CATEGORY_IDS = CATEGORIES.map((c) => c.id);

/* ---------- helpers ---------- */
function csv(v) {
  return String(v || "").split(",").map((s) => s.trim()).filter(Boolean);
}
function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));
}
const now = () => new Date().toISOString();
const uid = (prefix) => `${prefix}_${crypto.randomBytes(6).toString("hex")}`;

/* ---------- store ---------- */
const DATA_DIR = path.join(__dirname, "data");
const DB_FILE = path.join(DATA_DIR, "store.json");
const EMPTY = { users: {}, shops: {}, listings: {}, orders: {}, applications: {} };

let db;
try {
  db = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
} catch (_) {
  db = structuredClone(EMPTY);
}
for (const k of Object.keys(EMPTY)) if (!db[k] || typeof db[k] !== "object") db[k] = {};
db.moves = db.moves && typeof db.moves === "object" ? db.moves : {};

let chain = Promise.resolve();
function save() {
  const snap = JSON.stringify(db, null, 2);
  chain = chain.then(async () => {
    await fs.promises.mkdir(DATA_DIR, { recursive: true });
    const tmp = `${DB_FILE}.tmp`;
    await fs.promises.writeFile(tmp, snap);
    await fs.promises.rename(tmp, DB_FILE);
  }).catch((e) => console.error("[store]", e.message));
  return chain;
}

/* ---------- http plumbing ---------- */
function readBody(req, limit = 1_000_000) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) { reject(new Error("Body too large")); req.destroy(); return; }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}
async function readJson(req) {
  const buf = await readBody(req);
  try { return JSON.parse(buf.toString("utf8") || "{}"); } catch (_) { throw httpError(400, "Invalid JSON body"); }
}
function json(res, code, data) {
  const body = JSON.stringify(data);
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(body);
}
function httpError(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}
function redirect(res, location, extraHeaders = {}) {
  res.writeHead(302, { Location: location, "Cache-Control": "no-store", ...extraHeaders });
  res.end();
}
function cookie(name, value, maxAgeSec) {
  const bits = [`${name}=${encodeURIComponent(value)}`, "Path=/", "HttpOnly", "SameSite=Lax"];
  if (maxAgeSec) bits.push(`Max-Age=${maxAgeSec}`);
  if (SECURE) bits.push("Secure");
  return bits.join("; ");
}
function getCookie(req, name) {
  for (const part of String(req.headers.cookie || "").split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    if (part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1));
  }
  return null;
}

/* ---------- session ---------- */
const SESSION_COOKIE = "bv_s";
function signSession(payload) {
  const p = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const s = crypto.createHmac("sha256", SESSION_SECRET).update(p).digest("base64url");
  return `${p}.${s}`;
}
function readSession(req) {
  const token = getCookie(req, SESSION_COOKIE);
  if (!token) return null;
  const i = token.lastIndexOf(".");
  if (i < 0) return null;
  const p = token.slice(0, i);
  const s = token.slice(i + 1);
  const want = crypto.createHmac("sha256", SESSION_SECRET).update(p).digest("base64url");
  if (s.length !== want.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(want))) return null;
  try {
    const o = JSON.parse(Buffer.from(p, "base64url").toString("utf8"));
    if (!o.uid || !o.exp || o.exp < Date.now()) return null;
    return o;
  } catch (_) {
    return null;
  }
}
function sessionUser(req) {
  const s = readSession(req);
  return s ? db.users[s.uid] || null : null;
}

/* ---------- discord ---------- */
const DAPI = "https://discord.com/api/v10";
const roleCache = new Map(); // userId -> { at, roles }

async function botFetch(pathname, opts = {}) {
  return fetch(DAPI + pathname, {
    ...opts,
    headers: {
      Authorization: `Bot ${DISCORD_BOT_TOKEN}`,
      "Content-Type": "application/json",
      ...(opts.headers || {}),
    },
  });
}

async function memberRoles(userId) {
  if (!DISCORD_BOT_TOKEN || !GUILD_ID) return [];
  const hit = roleCache.get(userId);
  if (hit && Date.now() - hit.at < 60_000) return hit.roles;
  try {
    const r = await botFetch(`/guilds/${GUILD_ID}/members/${userId}`);
    if (r.status === 404) { roleCache.set(userId, { at: Date.now(), roles: [] }); return []; }
    if (!r.ok) throw new Error(`member fetch ${r.status}`);
    const d = await r.json();
    const roles = Array.isArray(d.roles) ? d.roles : [];
    roleCache.set(userId, { at: Date.now(), roles });
    return roles;
  } catch (_) {
    roleCache.set(userId, { at: Date.now(), roles: hit ? hit.roles : [] });
    return hit ? hit.roles : [];
  }
}

function avatarUrl(d) {
  if (d.avatar) return `https://cdn.discordapp.com/avatars/${d.id}/${d.avatar}.png?size=96`;
  const idx = Number((BigInt(d.id) >> 22n) % 6n);
  return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
}
function pubUser(u) {
  return {
    id: u.id,
    name: u.global_name || u.username || `user ${u.id}`,
    username: u.username || "",
    avatar: u.avatar_url || "",
  };
}

async function permsFor(user) {
  const none = { access: false, seller: false, admin: false };
  if (!user) return none;
  const roles = await memberRoles(user.id);
  const has = (id) => Boolean(id && roles.includes(id));
  const admin = Boolean(user.is_admin) || ADMIN_IDS.includes(user.id) || has(ROLE_ADMIN);
  const seller = admin || Boolean(user.is_seller) || has(ROLE_SELLER) || Boolean(shopByOwner(user.id));
  const access = admin || seller || Boolean(user.access_granted) || has(ROLE_ACCESS);
  return { access, seller, admin };
}

function shopByOwner(userId) {
  return Object.values(db.shops).find((s) => s.owner_id === userId) || null;
}
function shopOf(id) {
  return db.shops[id] || null;
}
function orderPaid(o) {
  return o.status === "paid" || o.status === "delivered";
}

/* ---------- validation ---------- */
function text(v, max, field, required = true) {
  const s = String(v == null ? "" : v).trim();
  if (required && !s) throw httpError(400, `${field} is required`);
  if (s.length > max) throw httpError(400, `${field} is too long`);
  return s;
}
function money(v) {
  const n = Math.round(Number(String(v ?? "").replace(/[^0-9.]/g, "")) * 100);
  if (!Number.isFinite(n) || n < 50 || n > 500_000) throw httpError(400, "price must be between 0.50 and 5000");
  return n;
}

/* ---------- paypal ---------- */
let ppToken = { token: "", exp: 0 };
async function paypalAuth() {
  if (ppToken.token && ppToken.exp > Date.now() + 30_000) return ppToken.token;
  const r = await fetch(`${PP_API}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${PP_ID}:${PP_SECRET}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.access_token) throw httpError(502, "PayPal auth failed");
  ppToken = { token: d.access_token, exp: Date.now() + (d.expires_in || 300) * 1000 };
  return ppToken.token;
}
async function paypalCreate(order) {
  const token = await paypalAuth();
  const r = await fetch(`${PP_API}/v2/checkout/orders`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [{
        reference_id: order.id,
        description: order.title.slice(0, 120),
        amount: { currency_code: "USD", value: (order.amount_cents / 100).toFixed(2) },
      }],
      application_context: {
        brand_name: "Borealis Market",
        user_action: "PAY_NOW",
        return_url: `${BASE_URL}/api/paypal/return`,
        cancel_url: `${BASE_URL}/?cancel=1#/orders`,
      },
    }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw httpError(502, d.message || "PayPal could not create the order");
  const link = (d.links || []).find((l) => l.rel === "approve" || l.rel === "payer-action");
  return { id: d.id, url: link && link.href };
}
async function paypalCapture(ppOrderId) {
  const token = await paypalAuth();
  const r = await fetch(`${PP_API}/v2/checkout/orders/${encodeURIComponent(ppOrderId)}/capture`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: "{}",
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw httpError(502, d.message || "PayPal capture failed");
  return d;
}

/* ---------- stripe ---------- */
async function stripeReq(pathname, params) {
  const r = await fetch(`https://api.stripe.com/v1${pathname}`, {
    method: params ? "POST" : "GET",
    headers: { Authorization: `Bearer ${STRIPE_KEY}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: params ? params.toString() : undefined,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw httpError(502, (d.error && d.error.message) || `Stripe refused the request (${r.status})`);
  return d;
}
async function stripeSession(order) {
  const p = new URLSearchParams();
  p.set("mode", "payment");
  p.set("success_url", `${BASE_URL}/api/stripe/return?order=${order.id}&session_id={CHECKOUT_SESSION_ID}`);
  p.set("cancel_url", `${BASE_URL}/?cancel=1#/orders`);
  p.set("client_reference_id", order.id);
  p.set("metadata[order_id]", order.id);
  p.set("payment_intent_data[metadata][order_id]", order.id);
  p.set("line_items[0][quantity]", "1");
  p.set("line_items[0][price_data][currency]", CURRENCY.toLowerCase());
  p.set("line_items[0][price_data][unit_amount]", String(order.amount_cents));
  p.set("line_items[0][price_data][product_data][name]", order.title.slice(0, 120));
  if (STRIPE_TAX) {
    p.set("automatic_tax[enabled]", "true");
    p.set("billing_address_collection", "auto");
  }
  const d = await stripeReq("/checkout/sessions", p);
  if (!d.url) throw httpError(502, "Stripe returned no checkout URL");
  return { id: d.id, url: d.url };
}
function stripeEvent(raw, header) {
  if (!STRIPE_WEBHOOK || !header) return null;
  const parts = {};
  for (const kv of header.split(",")) {
    const i = kv.indexOf("=");
    if (i > 0) parts[kv.slice(0, i)] = kv.slice(i + 1);
  }
  if (!parts.t || !parts.v1) return null;
  if (Math.abs(Date.now() / 1000 - Number(parts.t)) > 300) return null;
  const want = crypto.createHmac("sha256", STRIPE_WEBHOOK).update(`${parts.t}.${raw.toString("utf8")}`).digest("hex");
  const a = Buffer.from(parts.v1), b = Buffer.from(want);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try { return JSON.parse(raw.toString("utf8")); } catch (_) { return null; }
}

/* ---------- coinbase commerce ---------- */
async function coinbaseCharge(order) {
  const r = await fetch("https://api.commerce.coinbase.com/charges", {
    method: "POST",
    headers: { "X-CC-Api-Key": CB_KEY, "X-CC-Version": "2018-03-22", "Content-Type": "application/json" },
    body: JSON.stringify({
      name: order.title.slice(0, 100),
      description: `Borealis order ${order.id}`,
      pricing_type: "fixed_price",
      local_price: { amount: (order.amount_cents / 100).toFixed(2), currency: CURRENCY },
      metadata: { order_id: order.id },
      redirect_url: `${BASE_URL}/?paid=1#/orders`,
      cancel_url: `${BASE_URL}/?cancel=1#/orders`,
    }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.data || !d.data.hosted_url) throw httpError(502, (d.error && d.error.message) || "Coinbase rejected the charge");
  return { id: d.data.id, code: d.data.code || "", url: d.data.hosted_url };
}

async function markPaid(order, method, extra) {
  if (!order || order.status !== "pending") return false;
  order.status = "paid";
  order.method = method;
  order.paid_at = now();
  order.provider = { ...(order.provider || {}), ...(extra || {}) };
  await save();
  return true;
}

/* ---------- permissions snapshot for the client ---------- */
function paymentsInfo() {
  return {
    mock: MOCK,
    stripe: Boolean(STRIPE_KEY),
    paypal: Boolean(PP_ID && PP_SECRET),
    coinbase: Boolean(CB_KEY),
    currency: CURRENCY,
  };
}

/* ---------- catalog ---------- */
function listingPublic(l) {
  const shop = shopOf(l.shop_id);
  return {
    id: l.id,
    title: l.title,
    note: l.note,
    category: l.category,
    price: l.price_cents,
    shop: shop ? shop.name : "",
    created: l.created_at,
    url: `#/listing/${l.id}`,
  };
}

async function apiMe(req, res) {
  const user = sessionUser(req);
  const perm = await permsFor(user);
  let shop = null;
  let application = null;
  if (user) {
    const s = shopByOwner(user.id);
    if (s) shop = { id: s.id, name: s.name };
    const a = Object.values(db.applications).find((x) => x.user_id === user.id);
    if (a) application = { status: a.status, shop_name: a.shop_name, created_at: a.created_at };
  }
  json(res, 200, {
    user: user ? { ...pubUser(user), admin: perm.admin } : null,
    perm,
    shop,
    application,
    payments: paymentsInfo(),
    fee: FEE_PCT,
    invite: INVITE,
    configured: {
      discord: oauthConfigured(),
      secret: Boolean(DISCORD_CLIENT_SECRET),
      dev: Boolean(DEV_LOGIN_ID),
      guild: Boolean(GUILD_ID),
    },
  });
}

async function apiCatalog(req, res) {
  const perm = await permsFor(sessionUser(req));
  const published = Object.values(db.listings).filter((l) => l.published);
  const categories = CATEGORIES.map((c) => ({
    id: c.id,
    label: c.label,
    count: published.filter((l) => l.category === c.id).length,
  }));
  if (!perm.access) {
    json(res, 200, { gated: true, categories, latest: [] });
    return;
  }
  const sorted = published.sort((a, b) => b.created_at.localeCompare(a.created_at));
  const byCat = {};
  for (const c of CATEGORIES) byCat[c.id] = [];
  for (const l of sorted) (byCat[l.category] || byCat.cracks).push(listingPublic(l));
  json(res, 200, {
    gated: false,
    categories: CATEGORIES.map((c) => ({ id: c.id, label: c.label, count: byCat[c.id].length, items: byCat[c.id] })),
    latest: sorted.slice(0, 6).map(listingPublic),
  });
}

async function apiListing(req, res, id) {
  const user = sessionUser(req);
  const l = db.listings[id];
  if (!l) throw httpError(404, "Listing not found");
  const perm = await permsFor(user);
  const shop = shopOf(l.shop_id);
  const owner = Boolean(user && shop && shop.owner_id === user.id);
  if (!l.published && !owner && !perm.admin) throw httpError(404, "Listing not found");
  if (!perm.access && !owner && !perm.admin) {
    json(res, 200, { gated: true, listing: { id: l.id, title: l.title, category: l.category, price: l.price_cents } });
    return;
  }
  const bought = user
    ? Object.values(db.orders).find((o) => o.buyer_id === user.id && o.listing_id === l.id && orderPaid(o))
    : null;
  json(res, 200, {
    gated: false,
    owner,
    owned: Boolean(bought || owner),
    listing: {
      ...listingPublic(l),
      description: l.description || "",
      published: Boolean(l.published),
    },
    shop: shop ? { id: shop.id, name: shop.name, about: shop.about || "", owner_id: shop.owner_id } : null,
    delivery: owner || bought ? l.delivery || "" : null,
  });
}

/* ---------- seller ---------- */
async function sellerState(user, perm) {
  const shop = shopByOwner(user.id);
  const application = Object.values(db.applications).find((a) => a.user_id === user.id) || null;
  const listings = shop
    ? Object.values(db.listings).filter((l) => l.shop_id === shop.id).sort((a, b) => b.created_at.localeCompare(a.created_at))
    : [];
  const sales = shop
    ? Object.values(db.orders).filter((o) => o.shop_id === shop.id).sort((a, b) => b.created_at.localeCompare(a.created_at))
    : [];
  const owed = sales.filter((o) => orderPaid(o) && !o.settled).reduce((n, o) => n + (o.amount_cents - o.fee_cents), 0);
  return {
    perm,
    shop: shop ? { id: shop.id, name: shop.name, about: shop.about || "", payout_paypal: shop.payout_paypal || "", payout_crypto: shop.payout_crypto || "" } : null,
    application: application ? { status: application.status, shop_name: application.shop_name, pitch: application.pitch || "", created_at: application.created_at } : null,
    listings: listings.map((l) => ({
      id: l.id, title: l.title, note: l.note || "", description: l.description || "",
      delivery: l.delivery || "", category: l.category, price: l.price_cents,
      published: Boolean(l.published), created: l.created_at,
    })),
    sales: sales.map((o) => ({
      id: o.id, title: o.title, amount: o.amount_cents, fee: o.fee_cents,
      status: o.status, settled: Boolean(o.settled), method: o.method || "", created: o.created_at,
    })),
    owed,
  };
}

/* ---------- orders ---------- */
async function apiOrders(req, res, user) {
  const orders = Object.values(db.orders)
    .filter((o) => o.buyer_id === user.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((o) => {
      const shop = shopOf(o.shop_id);
      return {
        id: o.id,
        title: o.title,
        shop: shop ? shop.name : "",
        amount: o.amount_cents,
        status: o.status,
        method: o.method || "",
        created: o.created_at,
        delivery: orderPaid(o) ? o.delivery || "" : null,
      };
    });
  json(res, 200, { orders });
}

/* ---------- discord oauth ---------- */
function oauthConfigured() {
  return Boolean(DISCORD_CLIENT_ID);
}
function oauthRedirectUri() {
  return `${BASE_URL}/api/auth/discord/callback`;
}
function implicitRedirectUri() {
  return `${BASE_URL}/auth/callback.html`;
}

function upsertUser(me) {
  const isFirst = Object.keys(db.users).length === 0;
  let user = db.users[me.id];
  if (!user) {
    user = {
      id: me.id,
      username: me.username || "",
      global_name: me.global_name || "",
      avatar_url: avatarUrl(me),
      created_at: now(),
      is_admin: !ADMIN_IDS.length && isFirst,
      is_seller: false,
      access_granted: false,
    };
    db.users[me.id] = user;
  } else {
    user.username = me.username || user.username;
    user.global_name = me.global_name || user.global_name;
    user.avatar_url = avatarUrl(me);
  }
  return user;
}

function startSession(res, user, extra) {
  const sess = signSession({ uid: user.id, exp: Date.now() + SESSION_TTL });
  res.writeHead(302, {
    Location: "/#/",
    "Set-Cookie": [cookie(SESSION_COOKIE, sess, SESSION_TTL / 1000), cookie("bv_state", "", 0)],
    ...(extra || {}),
  });
  res.end();
}

function authStart(req, res) {
  if (!DISCORD_CLIENT_ID) return redirect(res, "/?auth_error=Discord%20login%20needs%20DISCORD_CLIENT_ID%20in%20.env");
  const state = crypto.randomBytes(16).toString("hex");
  const url = new URL("https://discord.com/oauth2/authorize");
  url.searchParams.set("client_id", DISCORD_CLIENT_ID);
  url.searchParams.set("scope", "identify guilds");
  url.searchParams.set("redirect_uri", DISCORD_CLIENT_SECRET ? oauthRedirectUri() : implicitRedirectUri());
  url.searchParams.set("state", state);

  if (DISCORD_CLIENT_SECRET) {
    url.searchParams.set("response_type", "code");
    url.searchParams.set("prompt", "none");
  } else {
    // No client secret on hand: implicit grant, token lands in the page fragment
    // and is exchanged for a session cookie by /auth/callback.html.
    url.searchParams.set("response_type", "token");
  }
  redirect(res, url.toString(), { "Set-Cookie": cookie("bv_state", state, 600) });
}

function loopback(req) {
  const ip = (req.socket && req.socket.remoteAddress) || "";
  return ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1";
}

async function devLogin(req, res) {
  if (!DEV_LOGIN_ID || !loopback(req)) return redirect(res, "/?auth_error=Dev%20sign-in%20is%20off");
  const id = DEV_LOGIN_ID.replace(/\D/g, "") || "1";
  let me = { id, username: "dev", global_name: "Local Dev", avatar: "" };
  if (DISCORD_BOT_TOKEN) {
    try {
      const r = await botFetch(`/users/${id}`);
      if (r.ok) me = await r.json();
    } catch (_) { /* keep the synthetic profile */ }
  }
  const user = upsertUser(me);
  await save();
  startSession(res, user);
}

async function authToken(req, res) {
  const body = await readJson(req);
  const state = String(body.state || "");
  const saved = getCookie(req, "bv_state");
  if (!state || !saved || state !== saved) throw httpError(401, "Sign-in expired. Try again.");
  const token = String(body.access_token || "");
  if (!token) throw httpError(400, "Missing Discord token");
  const ur = await fetch(`${DAPI}/users/@me`, { headers: { Authorization: `Bearer ${token}` } });
  const me = await ur.json().catch(() => ({}));
  if (!ur.ok || !me.id) throw httpError(401, "Discord rejected the token");
  const user = upsertUser(me);
  await save();
  const sess = signSession({ uid: user.id, exp: Date.now() + SESSION_TTL });
  json(res, 200, { ok: true }, {
    "Set-Cookie": [cookie(SESSION_COOKIE, sess, SESSION_TTL / 1000), cookie("bv_state", "", 0)],
  });
}

async function authCallback(req, res, url) {
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const saved = getCookie(req, "bv_state");
  if (!code || !state || !saved || state !== saved) return redirect(res, "/?auth_error=Sign-in%20expired.%20Try%20again");
  try {
    const body = new URLSearchParams({
      client_id: DISCORD_CLIENT_ID,
      client_secret: DISCORD_CLIENT_SECRET,
      grant_type: "authorization_code",
      code,
      redirect_uri: oauthRedirectUri(),
    });
    const r = await fetch(`${DAPI}/oauth2/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    const tok = await r.json().catch(() => ({}));
    if (!r.ok || !tok.access_token) throw new Error("token exchange failed");
    const ur = await fetch(`${DAPI}/users/@me`, { headers: { Authorization: `Bearer ${tok.access_token}` } });
    const me = await ur.json().catch(() => ({}));
    if (!ur.ok || !me.id) throw new Error("user fetch failed");
    const user = upsertUser(me);
    await save();
    startSession(res, user);
  } catch (e) {
    console.error("[auth]", e.message);
    redirect(res, "/?auth_error=Discord%20sign-in%20failed.%20Try%20again");
  }
}

/* ---------- discord interactions (/permissions) ---------- */
function verifyDiscordRequest(raw, sigHex, ts) {
  if (!DISCORD_PUBLIC_KEY || !sigHex || !ts) return false;
  try {
    const key = crypto.createPublicKey({
      key: Buffer.concat([
        Buffer.from("302a300506032b6570032100", "hex"),
        Buffer.from(DISCORD_PUBLIC_KEY, "hex"),
      ]),
      format: "der",
      type: "spki",
    });
    return crypto.verify(null, Buffer.concat([Buffer.from(ts), raw]), key, Buffer.from(sigHex, "hex"));
  } catch (_) {
    return false;
  }
}

/* Who is allowed to drive the bot: server Administrator, the site's admin
   role, BOT_ADMIN_ROLE_IDS, or any id in ADMIN_IDS / BOT_ADMIN_IDS. */
function botAdmin(body) {
  const uid = body.user && body.user.id;
  if (uid && (ADMIN_IDS.includes(uid) || BOT_ADMIN_IDS.includes(uid))) return true;
  const m = body.member;
  if (!m) return false;
  if (m.permissions && (BigInt(m.permissions) & 8n) === 8n) return true;
  return (m.roles || []).some((r) => r === ROLE_ADMIN || BOT_ADMIN_ROLES.includes(r));
}

function targetOf(key) {
  const k = String(key || "").trim().toLowerCase();
  return MOVE_TARGETS.find((t) => t.id === k || t.label.toLowerCase() === k) || null;
}

async function guildInvite(guildId) {
  const r = await botFetch(`/guilds/${guildId}/channels`);
  if (!r.ok) throw httpError(502, `Cannot read ${guildId}'s channels (${r.status}) — the bot has to be in that server.`);
  const channels = (await r.json())
    .filter((c) => c.type === 0 || c.type === 5)
    .sort((a, b) => (a.position || 0) - (b.position || 0));
  for (const c of channels) {
    const inv = await botFetch(`/channels/${c.id}/invites`, {
      method: "POST",
      body: JSON.stringify({ max_age: 604800, max_uses: 1, unique: true }),
    });
    if (inv.ok) {
      const d = await inv.json();
      return { url: `https://discord.gg/${d.code}`, channel: c.name };
    }
  }
  throw httpError(502, "No channel accepted an invite. Give the bot Create Invite in the target server.");
}

async function dmInvite(userId, text) {
  const ch = await botFetch("/users/@me/channels", { method: "POST", body: JSON.stringify({ recipient_id: userId }) });
  if (!ch.ok) return false;
  const d = await ch.json();
  const m = await botFetch(`/channels/${d.id}/messages`, { method: "POST", body: JSON.stringify({ content: text }) });
  return m.ok;
}

async function moveMember(userId, key, byId) {
  const target = targetOf(key);
  if (!target) {
    const known = MOVE_TARGETS.map((t) => t.label).join(", ") || "none set";
    throw httpError(400, `Unknown server. Configured: ${known}`);
  }
  const invite = await guildInvite(target.id);
  const dm = await dmInvite(userId, `<@${byId}> moved you to **${target.label}**.\n${invite.url}`);
  db.moves[userId] = { server: target.label, at: now(), by: byId };
  await save();
  return { server: target.label, url: invite.url, channel: invite.channel, dm };
}

async function interactions(req, res) {
  const raw = await readBody(req);
  const ok = verifyDiscordRequest(raw, req.headers["x-signature-ed25519"], req.headers["x-signature-timestamp"]);
  if (!ok) return json(res, 401, { error: "bad signature" });
  let body;
  try { body = JSON.parse(raw.toString("utf8")); } catch (_) { return json(res, 400, { error: "bad body" }); }
  if (body.type === 1) return json(res, 200, { type: 1 });

  const reply = (content) => json(res, 200, { type: 4, data: { content, flags: 64 } });

  if (body.type !== 2 || !body.data) return reply("Unknown command.");
  if (!botAdmin(body)) return reply("You are not authorized to use this command.");

  const opts = Object.fromEntries(
    (body.data.options || []).map((o) => [o.name, o.value]).concat(
      ((body.data.options || [])[0] && body.data.options[0].options || []).map((o) => [o.name, o.value])
    )
  );
  const sub = (body.data.options || []).find((o) => o.type === 1);
  const action = sub ? sub.name : body.data.name;

  try {
    if (body.data.name === "permissions") {
      if (!sub) return reply("No action given.");
      const level = opts.level === "seller" ? "seller" : "marketplace";
      const roleId = level === "seller" ? ROLE_SELLER : ROLE_ACCESS;
      const target = opts.user;
      if (!GUILD_ID || !roleId) return reply(`Set ${level === "seller" ? "SELLER_ROLE_ID" : "ACCESS_ROLE_ID"} and DISCORD_GUILD_ID on the server first.`);
      if (!target) return reply("Pick a member.");
      if (action === "grant") {
        const r = await botFetch(`/guilds/${GUILD_ID}/members/${target}/roles/${roleId}`, { method: "PUT" });
        if (!r.ok && r.status !== 204) return reply(`Discord refused the role (${r.status}). Check the bot's role position.`);
        return reply(`Granted ${level} access to <@${target}>.`);
      }
      if (action === "revoke") {
        const r = await botFetch(`/guilds/${GUILD_ID}/members/${target}/roles/${roleId}`, { method: "DELETE" });
        if (!r.ok && r.status !== 204) return reply(`Discord refused the removal (${r.status}).`);
        return reply(`Revoked ${level} access from <@${target}>.`);
      }
      return reply("Unknown action.");
    }

    if (body.data.name === "move") {
      const target = opts.user;
      if (!target) return reply("Pick a member.");
      if (!MOVE_TARGETS.length) return reply("No target servers configured. Set MOVE_TARGETS on the server.");
      const key = opts.server || (MOVE_TARGETS.length === 1 ? MOVE_TARGETS[0].label : "");
      if (!key) return reply("Pick a server.");
      const out = await moveMember(target, key, body.user.id);
      const line = `Moved <@${target}> to **${out.server}** — ${out.url}`;
      return reply(out.dm ? `${line}\nInvite sent in a DM.` : `${line}\nThe DM did not go through; send the link yourself.`);
    }

    return reply("Unknown command.");
  } catch (e) {
    return reply(`Failed: ${e.message}`);
  }
}

/* ---------- admin ---------- */
async function apiAdmin(req, res, user, perm) {
  if (!perm.admin) throw httpError(403, "Admins only");
  const nameOf = (id) => {
    const u = db.users[id];
    return u ? u.global_name || u.username || id : id;
  };
  const orders = Object.values(db.orders)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 200)
    .map((o) => ({
      id: o.id, title: o.title, amount: o.amount_cents, fee: o.fee_cents,
      status: o.status, settled: Boolean(o.settled), method: o.method || "",
      created: o.created_at, buyer: nameOf(o.buyer_id), buyer_id: o.buyer_id,
      seller: nameOf(o.seller_id), seller_id: o.seller_id, shop_id: o.shop_id,
    }));
  const shops = Object.values(db.shops).map((s) => {
    const sales = Object.values(db.orders).filter((o) => o.shop_id === s.id && orderPaid(o) && !o.settled);
    return {
      id: s.id, name: s.name, owner: nameOf(s.owner_id), owner_id: s.owner_id,
      payout_paypal: s.payout_paypal || "", payout_crypto: s.payout_crypto || "",
      owed: sales.reduce((n, o) => n + (o.amount_cents - o.fee_cents), 0),
      listings: Object.values(db.listings).filter((l) => l.shop_id === s.id).length,
    };
  });
  const applications = Object.values(db.applications)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((a) => ({
      id: a.id, user_id: a.user_id, user: nameOf(a.user_id),
      shop_name: a.shop_name, about: a.about || "", pitch: a.pitch || "",
      payout_paypal: a.payout_paypal || "", payout_crypto: a.payout_crypto || "",
      status: a.status, created: a.created_at,
    }));
  const gross = orders.filter((o) => orderPaid(o)).reduce((n, o) => n + o.amount_cents, 0);
  const fees = orders.filter((o) => orderPaid(o)).reduce((n, o) => n + o.fee_cents, 0);
  json(res, 200, {
    applications,
    shops,
    orders,
    gross,
    fees,
    pending: orders.filter((o) => o.status === "pending").length,
  });
}

/* ---------- static ---------- */
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};
const BLOCKED_TOP = new Set(["data", "scripts", "node_modules", ".tools", ".qoder", ".git"]);

function serveStatic(req, res, pathname) {
  let rel;
  try { rel = decodeURIComponent(pathname); } catch (_) { return notFound(res); }
  if (rel === "/") rel = "/index.html";
  const segs = rel.split("/").filter(Boolean);
  if (!segs.length || segs.some((s) => s.startsWith(".")) || BLOCKED_TOP.has(segs[0]) || segs[0] === "server.js" || segs[0] === "package.json") {
    return notFound(res);
  }
  const file = path.join(__dirname, ...segs);
  if (!file.startsWith(__dirname + path.sep)) return notFound(res);
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return notFound(res);
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    fs.createReadStream(file).pipe(res);
  });
}
function notFound(res) {
  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Not found");
}

/* ---------- router ---------- */
const server = http.createServer(async (req, res) => {
  let url;
  try { url = new URL(req.url, BASE_URL); } catch (_) { return notFound(res); }
  const pathname = url.pathname;
  const method = req.method;

  try {
    /* OAuth */
    if (pathname === "/api/auth/discord" && method === "GET") return authStart(req, res);
    if (pathname === "/api/auth/discord/callback" && method === "GET") return await authCallback(req, res, url);
    if (pathname === "/api/auth/token" && method === "POST") return await authToken(req, res);
    if (pathname === "/api/auth/dev" && method === "GET") return await devLogin(req, res);
    if (pathname === "/api/logout" && method === "POST") {
      res.writeHead(200, { "Content-Type": "application/json", "Set-Cookie": cookie(SESSION_COOKIE, "", 0) });
      return res.end('{"ok":true}');
    }
    if (pathname === "/api/discord/interactions" && method === "POST") return await interactions(req, res);

    /* everything else under /api is JSON; mutations need the header */
    if (pathname.startsWith("/api/")) {
      if (!["GET", "HEAD"].includes(method) && req.headers["x-borealis"] !== "1") {
        throw httpError(403, "Missing request header");
      }
      const user = sessionUser(req);
      const perm = await permsFor(user);

      if (pathname === "/api/me" && method === "GET") return await apiMe(req, res);
      if (pathname === "/api/catalog" && method === "GET") return await apiCatalog(req, res);

      const listingMatch = pathname.match(/^\/api\/listings\/([a-z0-9_]+)$/i);
      if (listingMatch && method === "GET") return await apiListing(req, res, listingMatch[1]);

      if (pathname === "/api/seller" && method === "GET") {
        if (!user) throw httpError(401, "Sign in first");
        if (!perm.access) throw httpError(403, "Marketplace access required");
        return json(res, 200, await sellerState(user, perm));
      }
      if (pathname === "/api/seller/apply" && method === "POST") {
        if (!user) throw httpError(401, "Sign in first");
        if (!perm.access) throw httpError(403, "Marketplace access required");
        if (shopByOwner(user.id)) throw httpError(409, "You already have a shop");
        if (Object.values(db.applications).some((a) => a.user_id === user.id && a.status === "pending")) {
          throw httpError(409, "Your application is already pending");
        }
        const body = await readJson(req);
        const app = {
          id: uid("app"),
          user_id: user.id,
          shop_name: text(body.shop_name, 40, "shop name"),
          about: text(body.about, 600, "about", false),
          pitch: text(body.pitch, 600, "pitch", false),
          payout_paypal: text(body.payout_paypal, 120, "PayPal", false),
          payout_crypto: text(body.payout_crypto, 200, "crypto address", false),
          status: "pending",
          created_at: now(),
        };
        db.applications[app.id] = app;
        await save();
        return json(res, 200, { ok: true, application: { status: app.status, shop_name: app.shop_name } });
      }
      if (pathname === "/api/seller/shop" && method === "POST") {
        if (!user) throw httpError(401, "Sign in first");
        const shop = shopByOwner(user.id);
        if (!shop) throw httpError(403, "No shop yet");
        const body = await readJson(req);
        shop.name = text(body.name, 40, "shop name");
        shop.about = text(body.about, 600, "about", false);
        shop.payout_paypal = text(body.payout_paypal, 120, "PayPal", false);
        shop.payout_crypto = text(body.payout_crypto, 200, "crypto address", false);
        await save();
        return json(res, 200, { ok: true });
      }
      if (pathname === "/api/seller/listings" && method === "POST") {
        if (!user) throw httpError(401, "Sign in first");
        const shop = shopByOwner(user.id);
        if (!shop) throw httpError(403, "No shop yet");
        const body = await readJson(req);
        const cat = text(body.category, 30, "category");
        if (!CATEGORY_IDS.includes(cat)) throw httpError(400, "Unknown category");
        const listing = {
          id: uid("lst"),
          shop_id: shop.id,
          title: text(body.title, 120, "title"),
          note: text(body.note, 200, "note", false),
          description: text(body.description, 4000, "description", false),
          category: cat,
          price_cents: money(body.price),
          delivery: text(body.delivery, 4000, "delivery"),
          published: body.published !== false,
          created_at: now(),
        };
        db.listings[listing.id] = listing;
        await save();
        return json(res, 200, { ok: true, id: listing.id });
      }
      const ownListing = pathname.match(/^\/api\/seller\/listings\/([a-z0-9_]+)$/i);
      if (ownListing && (method === "POST" || method === "DELETE")) {
        if (!user) throw httpError(401, "Sign in first");
        const shop = shopByOwner(user.id);
        const l = db.listings[ownListing[1]];
        if (!shop || !l || l.shop_id !== shop.id) throw httpError(404, "Listing not found");
        if (method === "DELETE") {
          delete db.listings[l.id];
          await save();
          return json(res, 200, { ok: true });
        }
        const body = await readJson(req);
        if (body.title !== undefined) l.title = text(body.title, 120, "title");
        if (body.note !== undefined) l.note = text(body.note, 200, "note", false);
        if (body.description !== undefined) l.description = text(body.description, 4000, "description", false);
        if (body.category !== undefined) {
          const cat = text(body.category, 30, "category");
          if (!CATEGORY_IDS.includes(cat)) throw httpError(400, "Unknown category");
          l.category = cat;
        }
        if (body.price !== undefined) l.price_cents = money(body.price);
        if (body.delivery !== undefined) l.delivery = text(body.delivery, 4000, "delivery");
        if (body.published !== undefined) l.published = Boolean(body.published);
        await save();
        return json(res, 200, { ok: true });
      }

      if (pathname === "/api/orders" && method === "GET") {
        if (!user) throw httpError(401, "Sign in first");
        return await apiOrders(req, res, user);
      }
      if (pathname === "/api/orders" && method === "POST") {
        if (!user) throw httpError(401, "Sign in first");
        if (!perm.access) throw httpError(403, "Marketplace access required");
        const body = await readJson(req);
        const l = db.listings[String(body.listing_id || "")];
        if (!l || !l.published) throw httpError(404, "Listing not found");
        const shop = shopOf(l.shop_id);
        if (!shop) throw httpError(404, "Shop not found");
        if (shop.owner_id === user.id) throw httpError(400, "That is your own listing");
        const existing = Object.values(db.orders).find(
          (o) => o.buyer_id === user.id && o.listing_id === l.id && o.status === "pending"
        );
        if (existing) return json(res, 200, { order: { id: existing.id, amount: existing.amount_cents } });
        const order = {
          id: uid("ord"),
          listing_id: l.id,
          shop_id: shop.id,
          seller_id: shop.owner_id,
          buyer_id: user.id,
          title: l.title,
          delivery: l.delivery,
          amount_cents: l.price_cents,
          fee_cents: Math.round(l.price_cents * FEE_PCT / 100),
          method: "",
          status: "pending",
          settled: false,
          provider: {},
          created_at: now(),
        };
        db.orders[order.id] = order;
        await save();
        return json(res, 200, { order: { id: order.id, amount: order.amount_cents } });
      }
      const payMatch = pathname.match(/^\/api\/orders\/([a-z0-9_]+)\/pay$/i);
      if (payMatch && method === "POST") {
        if (!user) throw httpError(401, "Sign in first");
        const o = db.orders[payMatch[1]];
        if (!o || o.buyer_id !== user.id) throw httpError(404, "Order not found");
        if (o.status !== "pending") throw httpError(409, "Order is not payable");
        const body = await readJson(req);
        const methodChoice = String(body.method || "");

        if (methodChoice === "test") {
          if (!MOCK) throw httpError(403, "Test payments are disabled");
          o.status = "paid";
          o.method = "test";
          o.paid_at = now();
          await save();
          return json(res, 200, { mock: true });
        }
        if (methodChoice === "paypal") {
          if (!PP_ID || !PP_SECRET) throw httpError(400, "PayPal is not configured");
          const pp = await paypalCreate(o);
          o.method = "paypal";
          o.provider = { ...(o.provider || {}), paypal_id: pp.id };
          await save();
          if (!pp.url) throw httpError(502, "PayPal returned no approval link");
          return json(res, 200, { redirect: pp.url });
        }
        if (methodChoice === "stripe") {
          if (!STRIPE_KEY) throw httpError(400, "Card payments are not configured");
          const s = await stripeSession(o);
          o.method = "stripe";
          o.provider = { ...(o.provider || {}), stripe_session: s.id };
          await save();
          return json(res, 200, { redirect: s.url });
        }
        if (methodChoice === "coinbase") {
          if (!CB_KEY) throw httpError(400, "Crypto is not configured");
          const c = await coinbaseCharge(o);
          o.method = "coinbase";
          o.provider = { ...(o.provider || {}), coinbase_charge: c.code || c.id };
          await save();
          return json(res, 200, { redirect: c.url });
        }
        throw httpError(400, "Unknown payment method");
      }

      if (pathname === "/api/paypal/return" && method === "GET") {
        const token = url.searchParams.get("token");
        if (!token) return redirect(res, "/?cancel=1#/orders");
        try {
          await paypalCapture(token);
          const o = Object.values(db.orders).find((x) => x.provider && x.provider.paypal_id === token);
          if (o && o.status === "pending") {
            o.status = "paid";
            o.method = "paypal";
            o.paid_at = now();
            await save();
          }
          return redirect(res, "/?paid=1#/orders");
        } catch (e) {
          console.error("[paypal]", e.message);
          return redirect(res, "/?cancel=1#/orders");
        }
      }
      if (pathname === "/api/stripe/return" && method === "GET") {
        const sid = url.searchParams.get("session_id") || "";
        const o = db.orders[String(url.searchParams.get("order") || "")];
        try {
          if (sid && STRIPE_KEY) {
            const s = await stripeReq(`/checkout/sessions/${encodeURIComponent(sid)}`, null);
            if (s.payment_status === "paid") await markPaid(o, "stripe", { stripe_session: sid });
          }
          return redirect(res, o && o.status !== "pending" ? "/?paid=1#/orders" : "/?cancel=1#/orders");
        } catch (e) {
          console.error("[stripe]", e.message);
          return redirect(res, "/?cancel=1#/orders");
        }
      }
      if (pathname === "/api/stripe/webhook" && method === "POST") {
        const raw = await readBody(req);
        const evt = stripeEvent(raw, req.headers["stripe-signature"]);
        if (!evt) return json(res, 400, { error: "bad signature" });
        if (evt.type === "checkout.session.completed" || evt.type === "checkout.session.async_payment_succeeded") {
          const s = (evt.data && evt.data.object) || {};
          const id = (s.metadata && s.metadata.order_id) || s.client_reference_id || "";
          if (s.payment_status === "paid") await markPaid(db.orders[id], "stripe", { stripe_session: s.id });
        }
        return json(res, 200, { received: true });
      }
      if (pathname === "/api/coinbase/webhook" && method === "POST") {
        const raw = await readBody(req);
        const sig = req.headers["x-cc-webhook-signature"] || "";
        if (!CB_WEBHOOK || !sig) return json(res, 400, { error: "missing signature" });
        const want = crypto.createHmac("sha256", CB_WEBHOOK).update(raw).digest("hex");
        const a = Buffer.from(String(sig)), b = Buffer.from(want);
        if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return json(res, 401, { error: "bad signature" });
        try {
          const evt = JSON.parse(raw.toString("utf8"));
          const t = evt && evt.event && evt.event.type;
          const ch = (evt && evt.event && evt.event.data) || {};
          const id = ch.metadata && ch.metadata.order_id;
          if (["charge:confirmed", "charge:resolved"].includes(t) && db.orders[id]) {
            await markPaid(db.orders[id], "coinbase", { coinbase_charge: ch.code || ch.id || "" });
          }
        } catch (_) { /* malformed event, acknowledge anyway */ }
        return json(res, 200, { received: true });
      }

      if (pathname === "/api/admin/overview" && method === "GET") {
        if (!user) throw httpError(401, "Sign in first");
        return await apiAdmin(req, res, user, perm);
      }
      if (pathname === "/api/admin/applications" && method === "POST") {
        if (!perm.admin) throw httpError(403, "Admins only");
        const body = await readJson(req);
        const app = db.applications[String(body.id || "")];
        if (!app) throw httpError(404, "Application not found");
        if (body.action === "approve") {
          if (!shopByOwner(app.user_id)) {
            const shop = {
              id: uid("shp"),
              owner_id: app.user_id,
              name: app.shop_name,
              about: app.about,
              payout_paypal: app.payout_paypal,
              payout_crypto: app.payout_crypto,
              created_at: now(),
            };
            db.shops[shop.id] = shop;
            if (db.users[app.user_id]) db.users[app.user_id].is_seller = true;
          }
          app.status = "approved";
        } else if (body.action === "reject") {
          app.status = "rejected";
        } else {
          throw httpError(400, "Unknown action");
        }
        app.reviewed_at = now();
        await save();
        return json(res, 200, { ok: true });
      }
      if (pathname === "/api/admin/access" && method === "POST") {
        if (!perm.admin) throw httpError(403, "Admins only");
        const body = await readJson(req);
        const id = String(body.user_id || "").trim();
        if (!/^\d{5,25}$/.test(id)) throw httpError(400, "That is not a Discord user ID");
        const action = body.action === "revoke" ? "revoke" : "grant";
        let u = db.users[id];
        if (!u) {
          u = { id, username: "", global_name: `user ${id}`, avatar_url: avatarUrl({ id, avatar: "" }), created_at: now(), is_admin: false, is_seller: false, access_granted: false };
          db.users[id] = u;
        }
        u.access_granted = action === "grant";
        await save();
        return json(res, 200, { ok: true, access_granted: u.access_granted });
      }
      if (pathname === "/api/admin/bot" && method === "GET") {
        if (!perm.admin) throw httpError(403, "Admins only");
        return json(res, 200, {
          authorize: BOT_AUTHORIZE,
          guild: GUILD_ID,
          targets: MOVE_TARGETS,
          configured: {
            token: Boolean(DISCORD_BOT_TOKEN),
            publicKey: Boolean(DISCORD_PUBLIC_KEY),
            guild: Boolean(GUILD_ID),
            accessRole: Boolean(ROLE_ACCESS),
            sellerRole: Boolean(ROLE_SELLER),
            adminRole: Boolean(ROLE_ADMIN),
            discordLogin: oauthConfigured(),
          },
        });
      }
      if (pathname === "/api/admin/members" && method === "GET") {
        if (!perm.admin) throw httpError(403, "Admins only");
        const members = Object.values(db.users).map((u) => ({
          id: u.id,
          name: u.global_name || u.username || u.id,
          avatar: u.avatar_url || "",
          admin: Boolean(u.is_admin) || ADMIN_IDS.includes(u.id),
          seller: Boolean(u.is_seller),
          access: Boolean(u.access_granted),
          joined: u.created_at,
          moved: db.moves[u.id] || null,
        })).sort((a, b) => String(b.joined).localeCompare(String(a.joined)));
        return json(res, 200, { members, targets: MOVE_TARGETS });
      }
      if (pathname === "/api/admin/move" && method === "POST") {
        if (!perm.admin) throw httpError(403, "Admins only");
        const body = await readJson(req);
        const id = String(body.user_id || "").trim();
        if (!/^\d{5,25}$/.test(id)) throw httpError(400, "That is not a Discord user ID");
        if (!MOVE_TARGETS.length) throw httpError(400, "Set MOVE_TARGETS in .env first, then restart.");
        const out = await moveMember(id, body.server, user.id);
        return json(res, 200, { ok: true, ...out });
      }
      const confirmMatch = pathname.match(/^\/api\/admin\/orders\/([a-z0-9_]+)\/(confirm|settle)$/i);
      if (confirmMatch && method === "POST") {
        if (!perm.admin) throw httpError(403, "Admins only");
        const o = db.orders[confirmMatch[1]];
        if (!o) throw httpError(404, "Order not found");
        if (confirmMatch[2] === "confirm") {
          if (o.status !== "pending") throw httpError(409, "Order is not pending");
          o.status = "paid";
          o.method = "crypto";
          o.paid_at = now();
          o.confirmed_by = user.id;
        } else {
          if (!orderPaid(o)) throw httpError(409, "Only paid orders settle");
          o.settled = true;
          o.settled_at = now();
        }
        await save();
        return json(res, 200, { ok: true });
      }

      throw httpError(404, "Unknown endpoint");
    }

    /* static */
    if (method === "GET" || method === "HEAD") return serveStatic(req, res, pathname);
    return notFound(res);
  } catch (e) {
    const code = e.code && Number.isInteger(e.code) ? e.code : 500;
    if (code === 500) console.error("[server]", e);
    if (pathname.startsWith("/api/")) return json(res, code, { error: e.message || "Server error" });
    res.writeHead(code, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(e.message || "Server error");
  }
});

server.listen(PORT, () => {
  console.log(`Borealis market on ${BASE_URL}`);
  console.log(`Discord login: ${oauthConfigured() ? (DISCORD_CLIENT_SECRET ? "code flow" : "implicit grant") : "OFF — set DISCORD_CLIENT_ID"}${DEV_LOGIN_ID ? " | dev login on loopback" : ""}`);
  console.log(`Guild gate: ${GUILD_ID ? GUILD_ID : "off — role checks disabled"}`);
  console.log(`Payments: stripe=${Boolean(STRIPE_KEY)} paypal=${Boolean(PP_ID && PP_SECRET)} coinbase=${Boolean(CB_KEY)} test=${MOCK} currency=${CURRENCY}`);
});
