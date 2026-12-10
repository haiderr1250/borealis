import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1'), '..');
const file = process.env.DATABASE_FILE || 'data/market.db';
const target = path.isAbsolute(file) ? file : path.join(root, file);
fs.mkdirSync(path.dirname(target), { recursive: true });

export const db = new DatabaseSync(target);
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

export const sql = {
  all(query, ...params) {
    return db.prepare(query).all(...params);
  },
  get(query, ...params) {
    return db.prepare(query).get(...params);
  },
  run(query, ...params) {
    return db.prepare(query).run(...params);
  },
  exec(query) {
    db.exec(query);
  },
  tx(fn) {
    db.exec('BEGIN');
    try {
      const result = fn();
      db.exec('COMMIT');
      return result;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  },
};

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    discord_id TEXT NOT NULL UNIQUE,
    username TEXT NOT NULL,
    display_name TEXT,
    avatar TEXT,
    email TEXT,
    handle TEXT NOT NULL UNIQUE,
    bio TEXT,
    is_admin INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    csrf TEXT NOT NULL,
    cart TEXT NOT NULL DEFAULT '[]',
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    seller_id INTEGER NOT NULL REFERENCES users(id),
    name TEXT NOT NULL,
    tagline TEXT,
    description TEXT,
    category TEXT NOT NULL,
    game TEXT,
    cover TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'live',
    featured INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS plans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    days INTEGER NOT NULL DEFAULT 1,
    price_cents INTEGER NOT NULL,
    position INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    buyer_id INTEGER NOT NULL REFERENCES users(id),
    status TEXT NOT NULL DEFAULT 'pending',
    total_cents INTEGER NOT NULL DEFAULT 0,
    payment TEXT NOT NULL DEFAULT 'ticket',
    ref TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL,
    plan_id INTEGER NOT NULL,
    seller_id INTEGER NOT NULL,
    product_name TEXT NOT NULL,
    plan_label TEXT NOT NULL,
    price_cents INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    license TEXT,
    delivered_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id),
    rating INTEGER NOT NULL,
    body TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    UNIQUE(product_id, user_id)
  )`,
  `CREATE TABLE IF NOT EXISTS wishlist (
    user_id INTEGER NOT NULL REFERENCES users(id),
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, product_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_products_status ON products(status)`,
  `CREATE INDEX IF NOT EXISTS idx_products_seller ON products(seller_id)`,
  `CREATE INDEX IF NOT EXISTS idx_plans_product ON plans(product_id)`,
  `CREATE INDEX IF NOT EXISTS idx_items_order ON order_items(order_id)`,
  `CREATE INDEX IF NOT EXISTS idx_items_seller ON order_items(seller_id)`,
  `CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews(product_id)`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`,
];

export function applySchema() {
  for (const statement of SCHEMA) {
    db.exec(statement);
  }
}

export function markPaid(orderId) {
  const order = sql.get('SELECT * FROM orders WHERE id = ?', orderId);
  if (!order || order.status !== 'pending') return false;
  sql.run('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?', 'paid', Date.now(), orderId);
  return true;
}

export function refreshOrderStatus(orderId) {
  const items = sql.all('SELECT status FROM order_items WHERE order_id = ?', orderId);
  const order = sql.get('SELECT status FROM orders WHERE id = ?', orderId);
  if (!order || order.status === 'refunded' || order.status === 'pending') return;
  const allDone = items.length > 0 && items.every((item) => item.status === 'delivered');
  sql.run(
    'UPDATE orders SET status = ?, updated_at = ? WHERE id = ?',
    allDone ? 'delivered' : 'paid',
    Date.now(),
    orderId
  );
}
