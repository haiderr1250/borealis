import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sql, markPaid, refreshOrderStatus } from './db.js';
import {
  getSession,
  createSession,
  destroySession,
  sessionCookie,
  clearCookie,
  verifyCsrf,
  oauthUrl,
  exchangeCode,
  upsertUser,
  discordConfigured,
  devLoginEnabled,
  isAdmin,
  getCart,
  saveCart,
} from './auth.js';
import {
  html,
  money,
  randomToken,
  parseBody,
  send,
  sendHtml,
  json,
  redirect,
  baseUrl,
  safeNext,
  slugify,
} from './util.js';
import {
  layout,
  homePage,
  browsePage,
  vaultPage,
  productPage,
  wishlistPage,
  cartPage,
  libraryPage,
  orderPage,
  loginPage,
  dashboardHome,
  dashboardProducts,
  productFormPage,
  dashboardOrders,
  dashboardSettings,
  adminPage,
  errorPage,
  CATEGORIES,
  GAMES,
  COVERS,
} from './render.js';
import { stripeConfigured, createStripeCheckout, verifyStripeReturn, verifyStripeSignature, notifyOrder } from './payments.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(root, 'public');

const FLASH = {
  added: 'Added to cart.',
  'order-placed': 'Order created - finish it in a ticket and keys unlock here.',
  created: 'Listing published.',
  updated: 'Listing updated.',
  delivered: 'Delivery recorded.',
  profile: 'Profile saved.',
};

const PRODUCT_SELECT = `SELECT p.*,
  u.handle AS seller_handle, u.display_name AS seller_display, u.avatar AS seller_avatar,
  (SELECT MIN(pl.price_cents) FROM plans pl WHERE pl.product_id = p.id) AS min_price,
  (SELECT COUNT(*) FROM plans pl WHERE pl.product_id = p.id) AS plan_count,
  (SELECT COUNT(*) FROM order_items oi WHERE oi.product_id = p.id AND oi.status = 'delivered') AS sales
  FROM products p JOIN users u ON u.id = p.seller_id`;

function listProducts({ status = 'live', cat = '', game = '', q = '', sort = '', limit = 60, offset = 0, featured = false } = {}) {
  const where = ['p.status = ?'];
  const params = [status];
  if (featured) where.push('p.featured = 1');
  if (cat) {
    where.push('p.category = ?');
    params.push(cat);
  }
  if (game) {
    where.push('p.game = ?');
    params.push(game);
  }
  if (q) {
    where.push('(p.name LIKE ? OR p.tagline LIKE ? OR p.game LIKE ? OR p.category LIKE ? OR u.handle LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like, like, like);
  }
  const order =
    sort === 'newest'
      ? 'p.created_at DESC'
      : sort === 'price_asc'
        ? 'min_price ASC'
        : sort === 'price_desc'
          ? 'min_price DESC'
          : 'p.featured DESC, sales DESC, p.created_at DESC';
  return sql.all(
    `${PRODUCT_SELECT} WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ? OFFSET ?`,
    ...params,
    limit,
    offset
  );
}

function wishIdsFor(user) {
  if (!user) return [];
  return sql.all('SELECT product_id FROM wishlist WHERE user_id = ?', user.id).map((row) => row.product_id);
}

function decorate(products, ctx) {
  return products.map((product) => ({ ...product, csrf: ctx.csrf || '' }));
}

function categoryCounts() {
  const rows = sql.all("SELECT category, COUNT(*) AS total FROM products WHERE status = 'live' GROUP BY category");
  return Object.fromEntries(rows.map((row) => [row.category, row.total]));
}

function parseProductForm(form) {
  const errors = [];
  const name = String(form.name || '').trim();
  const tagline = String(form.tagline || '').trim();
  const description = String(form.description || '').trim();
  const category = String(form.category || '');
  const game = String(form.game || '');
  const cover = String(form.cover || '');
  const status = form.status === 'paused' ? 'paused' : 'live';

  if (name.length < 3 || name.length > 80) errors.push('Name needs 3-80 characters.');
  if (tagline.length > 120) errors.push('Tagline is capped at 120 characters.');
  if (description.length < 20 || description.length > 6000) errors.push('Description needs 20-6000 characters.');
  if (!CATEGORIES.some((item) => item.key === category)) errors.push('Pick a valid category.');
  if (game && !GAMES.some((item) => item.key === game)) errors.push('Pick a valid game or none.');
  if (!COVERS.includes(cover)) errors.push('Pick a cover.');

  const plans = [];
  for (let index = 0; index < 3; index += 1) {
    const label = String(form[`plan_label_${index}`] || '').trim();
    const days = Number.parseInt(form[`plan_days_${index}`] || '0', 10);
    const price = Number.parseFloat(form[`plan_price_${index}`] || '0');
    if (!label && !price) continue;
    if (!label || label.length > 16) {
      errors.push(`Plan ${index + 1} needs a label (max 16 chars).`);
      continue;
    }
    if (!Number.isFinite(days) || days < 1 || days > 3650) {
      errors.push(`Plan ${index + 1} needs days between 1 and 3650.`);
      continue;
    }
    if (!Number.isFinite(price) || price < 0.5 || price > 10000) {
      errors.push(`Plan ${index + 1} price must be £0.50 - £10000.`);
      continue;
    }
    plans.push({ label, days, price_cents: Math.round(price * 100) });
  }
  if (!plans.length) errors.push('At least one paid plan is required.');

  return {
    errors,
    values: { name, tagline, description, category, game: game || null, cover, status },
    plans,
  };
}

function productSlug(name, ignoreId = 0) {
  const base = slugify(name);
  let candidate = base;
  let counter = 1;
  while (sql.get('SELECT id FROM products WHERE slug = ? AND id != ?', candidate, ignoreId)) {
    counter += 1;
    candidate = `${base}-${counter}`;
  }
  return candidate;
}

function requireUser(ctx, res, next) {
  if (ctx.user) return true;
  redirect(res, `/login?next=${encodeURIComponent(next)}`);
  return false;
}

function requirePublisher(ctx, res, next) {
  if (!ctx.user) {
    redirect(res, `/login?next=${encodeURIComponent(next)}`);
    return false;
  }
  if (!isAdmin(ctx.user)) {
    sendHtml(res, errorPage(403, 'Publishing is locked to the Borealis owner.', ctx), 403);
    return false;
  }
  return true;
}

function guardCsrf(ctx, req, form, res) {
  if (verifyCsrf(ctx.session, form, req)) return true;
  sendHtml(res, errorPage(403, 'That form expired. Reload and try again.', ctx), 403);
  return false;
}

function contentHeaders(ext) {
  const types = {
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.ttf': 'font/ttf',
    '.woff2': 'font/woff2',
  };
  return types[ext] ?? 'application/octet-stream';
}

function serveStatic(res, pathname) {
  const rel = decodeURIComponent(pathname);
  if (!/^\/(assets|css|js)\//.test(rel)) return false;
  const target = path.join(publicDir, rel);
  if (!target.startsWith(publicDir) || !fs.existsSync(target) || !fs.statSync(target).isFile()) {
    return false;
  }
  const ext = path.extname(target).toLowerCase();
  const cache = rel.startsWith('/assets/fonts') || rel.startsWith('/assets/games') ? 'public, max-age=604800' : rel.startsWith('/css/') || rel.startsWith('/js/') ? 'no-cache' : 'public, max-age=3600';
  res.writeHead(200, {
    'content-type': contentHeaders(ext),
    'cache-control': cache,
    'content-length': fs.statSync(target).size,
    'x-content-type-options': 'nosniff',
  });
  fs.createReadStream(target).pipe(res);
  return true;
}

function cartItems(session) {
  const planIds = getCart(session);
  if (!planIds.length) return [];
  const marks = planIds.map(() => '?').join(',');
  return sql.all(
    `SELECT pl.id AS plan_id, pl.label AS plan_label, pl.days, pl.price_cents,
       p.id AS product_id, p.name AS product_name, p.slug, p.cover, p.status, p.seller_id,
       u.handle AS seller_handle
     FROM plans pl
     JOIN products p ON p.id = pl.product_id
     JOIN users u ON u.id = p.seller_id
     WHERE pl.id IN (${marks})`,
    ...planIds
  );
}

function ctxFlash(ctx, url) {
  const key = url.searchParams.get('m');
  return FLASH[key] ?? '';
}

async function route(req, res) {
  const base = baseUrl(req);
  const url = new URL(req.url, base);
  const pathname = url.pathname;
  const method = req.method || 'GET';
  const secure = base.startsWith('https');

  if (method === 'GET' || method === 'HEAD') {
    if (serveStatic(res, pathname)) return;
  }

  if (method === 'GET' && pathname === '/health') {
    return json(res, 200, { ok: true, service: 'borealis-market', products: sql.get('SELECT COUNT(*) AS c FROM products').c });
  }

  const session = getSession(req);
  const ctx = {
    session,
    user: session?.user ?? null,
    csrf: session?.csrf ?? '',
    cart: session?.cart ?? [],
    query: url.searchParams.get('q') || '',
    flash: ctxFlash({}, url),
  };
  const user = ctx.user;

  let body = { form: {}, json: {}, raw: Buffer.alloc(0) };
  if (method === 'POST') {
    body = await parseBody(req);
    body.form = body.form || {};
  }

  if (method === 'POST' && pathname === '/webhooks/stripe') {
    if (!verifyStripeSignature(body.raw, req.headers['stripe-signature'])) {
      return send(res, 400, 'bad signature');
    }
    let event = {};
    try {
      event = JSON.parse(body.raw.toString('utf8'));
    } catch {
      return send(res, 400, 'bad json');
    }
    if (event.type === 'checkout.session.completed') {
      const orderId = Number(event.data?.object?.metadata?.order_id || 0);
      if (orderId && markPaid(orderId)) await notifyOrder(orderId, 'paid');
    }
    return json(res, 200, { received: true });
  }

  if (method === 'GET' && pathname === '/') {
    const featured = listProducts({ featured: true, limit: 6 });
    const newest = listProducts({ sort: 'newest', limit: 8 });
    const stats = {
      products: sql.get("SELECT COUNT(*) AS c FROM products WHERE status = 'live'").c,
      orders: sql.get("SELECT COUNT(*) AS c FROM orders WHERE status IN ('paid','delivered')").c,
      delivered: sql.get("SELECT COUNT(*) AS c FROM order_items WHERE status = 'delivered'").c,
      games: sql.get("SELECT COUNT(DISTINCT game) AS c FROM products WHERE status = 'live' AND game IS NOT NULL AND game != ''").c,
    };
    const wishIds = wishIdsFor(user);
    return sendHtml(res, homePage({
      featured: decorate(featured, ctx),
      newest: decorate(newest, ctx),
      stats,
      counts: categoryCounts(),
      wishIds,
    }, { ...ctx, wishIds }));
  }

  if (method === 'GET' && pathname === '/browse') {
    const query = {
      q: (url.searchParams.get('q') || '').trim().slice(0, 60),
      cat: url.searchParams.get('cat') || '',
      game: url.searchParams.get('game') || '',
      sort: url.searchParams.get('sort') || '',
    };
    if (query.cat && !CATEGORIES.some((item) => item.key === query.cat)) query.cat = '';
    if (query.game && !GAMES.some((item) => item.key === query.game)) query.game = '';
    const products = listProducts({ cat: query.cat, game: query.game, q: query.q, sort: query.sort, limit: 60 });
    const total = listProducts({ cat: query.cat, game: query.game, q: query.q, sort: query.sort, limit: 1000 }).length;
    const liveGames = new Set(sql.all("SELECT DISTINCT game FROM products WHERE status = 'live' AND game IS NOT NULL AND game != ''").map((row) => row.game));
    const games = GAMES.filter((item) => liveGames.has(item.key));
    const wishIds = wishIdsFor(user);
    return sendHtml(res, browsePage({
      products: decorate(products, ctx),
      query,
      counts: categoryCounts(),
      games,
      total,
      wishIds,
    }, { ...ctx, query: query.q, wishIds }));
  }

  if (method === 'GET' && pathname === '/vault') {
    const groups = CATEGORIES.filter((cat) => cat.key === 'cracks' || cat.key === 'jailbreaks').map((cat) => ({
      ...cat,
      products: decorate(listProducts({ cat: cat.key, limit: 60 }), ctx),
    }));
    const wishIds = wishIdsFor(user);
    return sendHtml(res, vaultPage({
      groups,
      counts: categoryCounts(),
      total: sql.get("SELECT COUNT(*) AS c FROM products WHERE status = 'live' AND category IN ('cracks','jailbreaks')").c,
      wishIds,
    }, { ...ctx, wishIds }));
  }

  if (method === 'GET' && pathname.startsWith('/p/')) {
    const slug = pathname.slice(3);
    if (!/^[a-z0-9-]+$/.test(slug)) return sendHtml(res, errorPage(404, 'No such listing.', ctx), 404);
    const product = sql.get(`${PRODUCT_SELECT} WHERE p.slug = ?`, slug);
    if (!product) return sendHtml(res, errorPage(404, 'No such listing.', ctx), 404);
    if (product.status !== 'live' && !(user && (isAdmin(user) || user.id === product.seller_id))) {
      return sendHtml(res, errorPage(404, 'No such listing.', ctx), 404);
    }
    const plans = sql.all('SELECT * FROM plans WHERE product_id = ? ORDER BY position', product.id);
    const related = listProducts({ cat: product.category, limit: 5 }).filter((item) => item.id !== product.id).slice(0, 4);
    const wishIds = wishIdsFor(user);
    return sendHtml(res, productPage({
      product,
      plans,
      related: decorate(related, ctx),
      wishIds,
    }, { ...ctx, wishIds }));
  }

  if (method === 'GET' && pathname === '/login') {
    if (user) return redirect(res, safeNext(url.searchParams.get('next')));
    return sendHtml(res, loginPage({
      discord: discordConfigured(),
      dev: devLoginEnabled(),
      next: safeNext(url.searchParams.get('next')),
    }, ctx));
  }

  if (method === 'GET' && pathname === '/auth/discord') {
    if (!discordConfigured()) return redirect(res, '/login');
    const next = safeNext(url.searchParams.get('next'));
    const state = `${randomToken(12)}.${Buffer.from(next).toString('base64url')}`;
    const target = `${oauthUrl(base)}&state=${encodeURIComponent(state)}`;
    return redirect(res, target, {
      'set-cookie': `bmarket_oauth=${encodeURIComponent(state)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600${secure ? '; Secure' : ''}`,
    });
  }

  if (method === 'GET' && pathname === '/auth/callback') {
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state');
    const jar = String(req.headers.cookie || '').match(/bmarket_oauth=([^;]+)/)?.[1];
    if (!code || !state || !jar || decodeURIComponent(jar) !== state) {
      return sendHtml(res, errorPage(400, 'OAuth state did not match. Start the sign-in again.', ctx), 400);
    }
    let next = '/';
    try {
      next = safeNext(Buffer.from(state.split('.')[1] || '', 'base64url').toString('utf8'));
    } catch {
      next = '/';
    }
    try {
      const profile = await exchangeCode(code, base);
      const account = upsertUser(profile);
      const { token } = createSession(account.id);
      return redirect(res, next, {
        'set-cookie': [
          sessionCookie(token, secure),
          'bmarket_oauth=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0',
        ],
      });
    } catch {
      return sendHtml(res, errorPage(500, 'Discord sign-in failed. Try again.', ctx), 500);
    }
  }

  if (method === 'POST' && pathname === '/auth/dev') {
    if (!devLoginEnabled()) return sendHtml(res, errorPage(404, 'Not available.', ctx), 404);
    const profile = {
      discord_id: String(process.env.ADMIN_DISCORD_IDS || 'dev-admin').split(',')[0].trim() || 'dev-admin',
      username: 'dev',
      display_name: 'Dev Admin',
    };
    let account = sql.get('SELECT * FROM users WHERE discord_id = ?', profile.discord_id);
    if (!account) account = upsertUser(profile);
    sql.run('UPDATE users SET is_admin = 1 WHERE id = ?', account.id);
    const { token } = createSession(account.id);
    return redirect(res, safeNext(body.form.next), { 'set-cookie': sessionCookie(token, secure) });
  }

  if (method === 'POST' && pathname === '/logout') {
    if (!guardCsrf(ctx, req, body.form, res)) return;
    destroySession(session?.token);
    return redirect(res, '/', { 'set-cookie': clearCookie() });
  }

  if (method === 'POST' && pathname.startsWith('/wishlist/')) {
    if (!requireUser(ctx, res, '/login')) return;
    if (!guardCsrf(ctx, req, body.form, res)) return;
    const productId = Number(pathname.slice(10));
    const exists = sql.get('SELECT 1 AS hit FROM wishlist WHERE user_id = ? AND product_id = ?', user.id, productId);
    if (exists) sql.run('DELETE FROM wishlist WHERE user_id = ? AND product_id = ?', user.id, productId);
    else sql.run('INSERT INTO wishlist (user_id, product_id, created_at) VALUES (?, ?, ?)', user.id, productId, Date.now());
    const acceptsJson = String(req.headers.accept || '').includes('application/json');
    if (acceptsJson) {
      const count = sql.get('SELECT COUNT(*) AS c FROM wishlist WHERE product_id = ?', productId).c;
      return json(res, 200, { ok: true, wishlisted: !exists, count });
    }
    return redirect(res, req.headers.referer ? new URL(req.headers.referer).pathname : '/wishlist');
  }

  if (method === 'GET' && pathname === '/wishlist') {
    if (!requireUser(ctx, res, '/wishlist')) return;
    const wishIds = wishIdsFor(user);
    const products = wishIds.length
      ? sql.all(`${PRODUCT_SELECT} WHERE p.id IN (${wishIds.map(() => '?').join(',')})`, ...wishIds)
      : [];
    return sendHtml(res, wishlistPage({ products: decorate(products, ctx), wishIds }, { ...ctx, wishIds }));
  }

  if (method === 'POST' && pathname.match(/^\/cart\/add\/\d+$/)) {
    const next = body.form.next === 'checkout' ? 'checkout' : 'product';
    if (!requireUser(ctx, res, next === 'checkout' ? '/cart' : '/browse')) return;
    if (!guardCsrf(ctx, req, body.form, res)) return;
    const productId = Number(pathname.split('/')[3]);
    const planId = Number(body.form.plan);
    const plan = sql.get(
      `SELECT pl.*, p.slug, p.status FROM plans pl JOIN products p ON p.id = pl.product_id WHERE pl.id = ? AND pl.product_id = ?`,
      planId,
      productId
    );
    if (!plan || plan.status !== 'live') {
      return sendHtml(res, errorPage(400, 'That plan is not available.', ctx), 400);
    }
    const cart = getCart(session);
    if (!cart.includes(planId)) cart.push(planId);
    saveCart(session.token, cart);
    return redirect(res, next === 'checkout' ? '/cart' : `/p/${plan.slug}?m=added`);
  }

  if (method === 'POST' && pathname.match(/^\/cart\/remove\/\d+$/)) {
    if (!requireUser(ctx, res, '/cart')) return;
    if (!guardCsrf(ctx, req, body.form, res)) return;
    const planId = Number(pathname.split('/')[3]);
    saveCart(session.token, getCart(session).filter((id) => id !== planId));
    return redirect(res, '/cart');
  }

  if (method === 'GET' && pathname === '/cart') {
    if (!requireUser(ctx, res, '/cart')) return;
    const items = cartItems(session);
    const total = items.reduce((sum, item) => sum + item.price_cents, 0);
    return sendHtml(res, cartPage({ items, total }, ctx));
  }

  if (method === 'POST' && pathname === '/checkout') {
    if (!requireUser(ctx, res, '/cart')) return;
    if (!guardCsrf(ctx, req, body.form, res)) return;
    const items = cartItems(session);
    if (!items.length) return redirect(res, '/cart');
    const total = items.reduce((sum, item) => sum + item.price_cents, 0);
    const now = Date.now();
    const orderId = sql.tx(() => {
      const inserted = sql.run(
        `INSERT INTO orders (buyer_id, status, total_cents, payment, ref, created_at, updated_at)
         VALUES (?, 'pending', ?, ?, NULL, ?, ?)`,
        user.id,
        total,
        stripeConfigured() ? 'stripe' : 'ticket',
        now,
        now
      );
      const id = Number(inserted.lastInsertRowid);
      for (const item of items) {
        sql.run(
          `INSERT INTO order_items (order_id, product_id, plan_id, seller_id, product_name, plan_label, price_cents, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
          id,
          item.product_id,
          item.plan_id,
          item.seller_id,
          item.product_name,
          item.plan_label,
          item.price_cents
        );
      }
      return id;
    });
    saveCart(session.token, []);
    if (stripeConfigured()) {
      try {
        const stripeUrl = await createStripeCheckout(orderId, base);
        return redirect(res, stripeUrl);
      } catch {
        // falls through to the ticket flow
      }
    }
    await notifyOrder(orderId, 'new');
    return redirect(res, `/order/${orderId}?m=order-placed`);
  }

  if (method === 'GET' && pathname.match(/^\/order\/\d+$/)) {
    if (!requireUser(ctx, res, pathname)) return;
    const orderId = Number(pathname.split('/')[2]);
    const order = sql.get('SELECT * FROM orders WHERE id = ?', orderId);
    if (!order || (order.buyer_id !== user.id && !isAdmin(user))) {
      return sendHtml(res, errorPage(404, 'No such order.', ctx), 404);
    }
    if (url.searchParams.get('paid') === '1' && order.status === 'pending' && order.payment === 'stripe') {
      const paid = await verifyStripeReturn(orderId).catch(() => false);
      if (paid && markPaid(orderId)) await notifyOrder(orderId, 'paid');
      if (paid) return redirect(res, `/order/${orderId}`);
    }
    const items = sql.all(
      `SELECT i.*, u.handle AS seller_handle FROM order_items i JOIN users u ON u.id = i.seller_id
       WHERE i.order_id = ? ORDER BY i.id`,
      orderId
    );
    const buyer = sql.get('SELECT * FROM users WHERE id = ?', order.buyer_id);
    return sendHtml(res, orderPage({ order, items, buyer }, ctx));
  }

  if (method === 'GET' && pathname === '/library') {
    if (!requireUser(ctx, res, '/library')) return;
    const orders = sql.all('SELECT * FROM orders WHERE buyer_id = ? ORDER BY id DESC', user.id);
    for (const order of orders) {
      order.items = sql.all('SELECT * FROM order_items WHERE order_id = ?', order.id);
    }
    return sendHtml(res, libraryPage({ orders }, ctx));
  }

  if (method === 'GET' && pathname === '/dashboard') {
    if (!requirePublisher(ctx, res, '/dashboard')) return;
    const revenue = sql.get(
      `SELECT COALESCE(SUM(i.price_cents), 0) AS v FROM order_items i JOIN orders o ON o.id = i.order_id
       WHERE i.seller_id = ? AND o.status IN ('paid','delivered')`,
      user.id
    ).v;
    const orderCount = sql.get('SELECT COUNT(*) AS c FROM order_items WHERE seller_id = ?', user.id).c;
    const customers = sql.get(
      `SELECT COUNT(DISTINCT o.buyer_id) AS c FROM order_items i JOIN orders o ON o.id = i.order_id
       WHERE i.seller_id = ? AND o.status IN ('paid','delivered')`,
      user.id
    ).c;
    const liveCount = sql.get("SELECT COUNT(*) AS c FROM products WHERE seller_id = ? AND status = 'live'", user.id).c;
    const totalCount = sql.get("SELECT COUNT(*) AS c FROM products WHERE seller_id = ? AND status != 'removed'", user.id).c;
    const recent = sql.all(
      `SELECT i.*, o.created_at AS order_created FROM order_items i JOIN orders o ON o.id = i.order_id
       WHERE i.seller_id = ? ORDER BY o.created_at DESC LIMIT 8`,
      user.id
    );
    return sendHtml(res, dashboardHome({
      revenue,
      orderCount,
      customers,
      liveCount,
      totalCount,
      recent,
    }, ctx));
  }

  if (method === 'GET' && pathname === '/dashboard/products') {
    if (!requirePublisher(ctx, res, '/dashboard/products')) return;
    const products = sql.all(
      `${PRODUCT_SELECT} WHERE p.seller_id = ? AND p.status != 'removed' ORDER BY p.created_at DESC`,
      user.id
    );
    return sendHtml(res, dashboardProducts({ products }, ctx));
  }

  if (method === 'GET' && pathname === '/dashboard/products/new') {
    if (!requirePublisher(ctx, res, '/dashboard/products/new')) return;
    return sendHtml(res, productFormPage({ product: null, plans: [], errors: [] }, ctx));
  }

  if (method === 'GET' && pathname.match(/^\/dashboard\/products\/\d+\/edit$/)) {
    if (!requirePublisher(ctx, res, '/dashboard/products')) return;
    const id = Number(pathname.split('/')[3]);
    const product = sql.get('SELECT * FROM products WHERE id = ? AND seller_id = ? AND status != ?', id, user.id, 'removed');
    if (!product) return sendHtml(res, errorPage(404, 'No such product.', ctx), 404);
    const plans = sql.all('SELECT * FROM plans WHERE product_id = ? ORDER BY position', id);
    return sendHtml(res, productFormPage({ product, plans, errors: [] }, ctx));
  }

  if (method === 'POST' && (pathname === '/dashboard/products' || pathname.match(/^\/dashboard\/products\/\d+$/))) {
    if (!requirePublisher(ctx, res, '/dashboard/products')) return;
    if (!guardCsrf(ctx, req, body.form, res)) return;
    const editingId = pathname.match(/\/(\d+)$/) ? Number(pathname.match(/\/(\d+)$/)[1]) : 0;
    if (editingId) {
      const owned = sql.get('SELECT * FROM products WHERE id = ? AND seller_id = ?', editingId, user.id);
      if (!owned) return sendHtml(res, errorPage(404, 'No such product.', ctx), 404);
    }
    const parsed = parseProductForm(body.form);
    if (parsed.errors.length) {
      const product = editingId ? sql.get('SELECT * FROM products WHERE id = ?', editingId) : null;
      return sendHtml(res, productFormPage({
        product: product ? { ...product, ...parsed.values } : { ...parsed.values, id: 0 },
        plans: parsed.plans,
        errors: parsed.errors,
      }, ctx), 400);
    }
    const now = Date.now();
    if (editingId) {
      sql.tx(() => {
        sql.run(
          `UPDATE products SET name = ?, tagline = ?, description = ?, category = ?, game = ?, cover = ?, status = ?, updated_at = ? WHERE id = ?`,
          parsed.values.name,
          parsed.values.tagline,
          parsed.values.description,
          parsed.values.category,
          parsed.values.game,
          parsed.values.cover,
          parsed.values.status,
          now,
          editingId
        );
        sql.run('DELETE FROM plans WHERE product_id = ?', editingId);
        parsed.plans.forEach((plan, index) => {
          sql.run(
            'INSERT INTO plans (product_id, label, days, price_cents, position) VALUES (?, ?, ?, ?, ?)',
            editingId,
            plan.label,
            plan.days,
            plan.price_cents,
            index
          );
        });
      });
      return redirect(res, '/dashboard/products?m=updated');
    }
    const slug = productSlug(parsed.values.name);
    const createdId = sql.tx(() => {
      const inserted = sql.run(
        `INSERT INTO products (slug, seller_id, name, tagline, description, category, game, cover, status, featured, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
        slug,
        user.id,
        parsed.values.name,
        parsed.values.tagline,
        parsed.values.description,
        parsed.values.category,
        parsed.values.game,
        parsed.values.cover,
        parsed.values.status,
        now,
        now
      );
      const id = Number(inserted.lastInsertRowid);
      parsed.plans.forEach((plan, index) => {
        sql.run(
          'INSERT INTO plans (product_id, label, days, price_cents, position) VALUES (?, ?, ?, ?, ?)',
          id,
          plan.label,
          plan.days,
          plan.price_cents,
          index
        );
      });
      return id;
    });
    return redirect(res, `/dashboard/products/${createdId}/edit?m=created`);
  }

  if (method === 'GET' && pathname === '/dashboard/orders') {
    if (!requirePublisher(ctx, res, '/dashboard/orders')) return;
    const items = sql.all(
      `SELECT i.*, o.created_at AS order_created, u.handle AS buyer_handle
       FROM order_items i JOIN orders o ON o.id = i.order_id JOIN users u ON u.id = o.buyer_id
       WHERE i.seller_id = ? ORDER BY o.created_at DESC LIMIT 100`,
      user.id
    );
    return sendHtml(res, dashboardOrders({ items }, ctx));
  }

  if (method === 'POST' && pathname.match(/^\/dashboard\/orders\/\d+\/deliver$/)) {
    if (!requirePublisher(ctx, res, '/dashboard/orders')) return;
    if (!guardCsrf(ctx, req, body.form, res)) return;
    const itemId = Number(pathname.split('/')[3]);
    const item = sql.get('SELECT * FROM order_items WHERE id = ? AND seller_id = ?', itemId, user.id);
    if (!item) return sendHtml(res, errorPage(404, 'No such order item.', ctx), 404);
    const license = String(body.form.license || '').trim().slice(0, 400);
    if (license.length < 3) return redirect(res, '/dashboard/orders');
    sql.run(
      'UPDATE order_items SET status = ?, license = ?, delivered_at = ? WHERE id = ?',
      'delivered',
      license,
      Date.now(),
      itemId
    );
    refreshOrderStatus(item.order_id);
    return redirect(res, '/dashboard/orders?m=delivered');
  }

  if (method === 'GET' && pathname === '/dashboard/settings') {
    if (!requirePublisher(ctx, res, '/dashboard/settings')) return;
    return sendHtml(res, dashboardSettings({ errors: [] }, ctx));
  }

  if (method === 'POST' && pathname === '/dashboard/settings') {
    if (!requirePublisher(ctx, res, '/dashboard/settings')) return;
    if (!guardCsrf(ctx, req, body.form, res)) return;
    const errors = [];
    const displayName = String(body.form.display_name || '').trim();
    const handle = String(body.form.handle || '').trim().toLowerCase();
    const bio = String(body.form.bio || '').trim();
    if (displayName.length > 40) errors.push('Display name is capped at 40 characters.');
    if (!/^[a-z0-9-]{3,30}$/.test(handle)) errors.push('Handle: 3-30 chars, lowercase letters, numbers, dashes.');
    if (bio.length > 400) errors.push('Bio is capped at 400 characters.');
    const taken = sql.get('SELECT id FROM users WHERE handle = ? AND id != ?', handle, user.id);
    if (taken) errors.push('That handle is taken.');
    if (errors.length) return sendHtml(res, dashboardSettings({ errors }, ctx), 400);
    sql.run('UPDATE users SET display_name = ?, handle = ?, bio = ? WHERE id = ?', displayName || null, handle, bio || null, user.id);
    return redirect(res, '/dashboard/settings?m=profile');
  }

  if (method === 'GET' && pathname === '/admin') {
    if (!requireUser(ctx, res, '/admin')) return;
    if (!isAdmin(user)) return sendHtml(res, errorPage(403, 'Admin only.', ctx), 403);
    const orders = sql.all(
      `SELECT o.*, u.handle AS buyer_handle FROM orders o JOIN users u ON u.id = o.buyer_id ORDER BY o.id DESC LIMIT 40`
    );
    const products = sql.all(
      `SELECT p.*, u.handle AS seller_handle FROM products p JOIN users u ON u.id = p.seller_id ORDER BY p.id DESC LIMIT 60`
    );
    const users = sql.all('SELECT * FROM users ORDER BY id DESC LIMIT 40').map((account) => ({
      ...account,
      admin: isAdmin({ ...account, is_admin: account.is_admin }),
    }));
    const volume = sql.get("SELECT COALESCE(SUM(total_cents), 0) AS v FROM orders WHERE status IN ('paid','delivered')").v;
    return sendHtml(res, adminPage({ orders, products, users, volume }, ctx));
  }

  if (method === 'POST' && pathname.match(/^\/admin\/orders\/\d+\/(paid|refund)$/)) {
    if (!requireUser(ctx, res, '/admin')) return;
    if (!isAdmin(user)) return sendHtml(res, errorPage(403, 'Admin only.', ctx), 403);
    if (!guardCsrf(ctx, req, body.form, res)) return;
    const orderId = Number(pathname.split('/')[3]);
    if (pathname.endsWith('/paid')) {
      if (markPaid(orderId)) await notifyOrder(orderId, 'paid');
    } else {
      sql.run("UPDATE orders SET status = 'refunded', updated_at = ? WHERE id = ?", Date.now(), orderId);
    }
    return redirect(res, '/admin');
  }

  if (method === 'POST' && pathname.match(/^\/admin\/products\/\d+\/(feature|toggle|remove)$/)) {
    if (!requireUser(ctx, res, '/admin')) return;
    if (!isAdmin(user)) return sendHtml(res, errorPage(403, 'Admin only.', ctx), 403);
    if (!guardCsrf(ctx, req, body.form, res)) return;
    const productId = Number(pathname.split('/')[3]);
    const product = sql.get('SELECT * FROM products WHERE id = ?', productId);
    if (product) {
      if (pathname.endsWith('/feature')) {
        sql.run('UPDATE products SET featured = ?, updated_at = ? WHERE id = ?', product.featured ? 0 : 1, Date.now(), productId);
      } else if (pathname.endsWith('/toggle')) {
        const next = product.status === 'live' ? 'paused' : 'live';
        sql.run('UPDATE products SET status = ?, updated_at = ? WHERE id = ?', next, Date.now(), productId);
      } else {
        sql.run("UPDATE products SET status = 'removed', updated_at = ? WHERE id = ?", Date.now(), productId);
      }
    }
    return redirect(res, '/admin');
  }

  if (method === 'POST' && pathname.match(/^\/admin\/users\/\d+\/admin$/)) {
    if (!requireUser(ctx, res, '/admin')) return;
    if (!isAdmin(user)) return sendHtml(res, errorPage(403, 'Admin only.', ctx), 403);
    if (!guardCsrf(ctx, req, body.form, res)) return;
    const targetId = Number(pathname.split('/')[3]);
    const target = sql.get('SELECT * FROM users WHERE id = ?', targetId);
    if (target) sql.run('UPDATE users SET is_admin = ? WHERE id = ?', target.is_admin ? 0 : 1, targetId);
    return redirect(res, '/admin');
  }

  if (method === 'GET') {
    return sendHtml(res, errorPage(404, 'That page is not here.', ctx), 404);
  }
  return sendHtml(res, errorPage(405, 'Method not allowed.', ctx), 405);
}

export function createHandler() {
  return async function handler(req, res) {
    try {
      await route(req, res);
    } catch (err) {
      console.error('[market]', err);
      try {
        sendHtml(res, errorPage(500, 'Something broke on our side. Logged.', { user: null, cart: [], csrf: '' }), 500);
      } catch {
        res.end();
      }
    }
  };
}

export { layout };
