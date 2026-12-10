import { sql } from './db.js';
import { parseCookies, randomToken, slugify } from './util.js';

const COOKIE = 'borealis_sid';
const SESSION_TTL = 30 * 24 * 60 * 60 * 1000;

export function discordConfigured() {
  return Boolean(process.env.DISCORD_CLIENT_ID && process.env.DISCORD_CLIENT_SECRET);
}

export function devLoginEnabled() {
  const flag = String(process.env.WEB_DEV_LOGIN ?? '').toLowerCase();
  if (flag === '1' || flag === 'true') return true;
  if (flag === '0' || flag === 'false') return false;
  return process.env.NODE_ENV !== 'production';
}

export function adminIdList() {
  return String(process.env.ADMIN_DISCORD_IDS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
}

export function isAdmin(user) {
  if (!user) return false;
  if (Number(user.is_admin) === 1) return true;
  return adminIdList().includes(String(user.discord_id));
}

function uniqueHandle(base, discordId) {
  let candidate = slugify(base) || 'seller';
  const suffix = String(discordId).replace(/\D/g, '').slice(-4) || '0000';
  candidate = `${candidate}-${suffix}`;
  let attempt = 0;
  while (sql.get('SELECT 1 AS hit FROM users WHERE handle = ?', candidate)) {
    attempt += 1;
    candidate = `${slugify(base)}-${suffix}${attempt}`;
  }
  return candidate;
}

export function upsertUser(profile) {
  const existing = sql.get('SELECT * FROM users WHERE discord_id = ?', String(profile.discord_id));
  if (existing) {
    sql.run(
      'UPDATE users SET username = ?, display_name = ?, avatar = ?, email = ? WHERE id = ?',
      profile.username,
      profile.display_name || null,
      profile.avatar || null,
      profile.email || null,
      existing.id
    );
    return sql.get('SELECT * FROM users WHERE id = ?', existing.id);
  }
  const handle = uniqueHandle(profile.username, profile.discord_id);
  sql.run(
    `INSERT INTO users (discord_id, username, display_name, avatar, email, handle, is_admin, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
    String(profile.discord_id),
    profile.username,
    profile.display_name || null,
    profile.avatar || null,
    profile.email || null,
    handle,
    Date.now()
  );
  return sql.get('SELECT * FROM users WHERE discord_id = ?', String(profile.discord_id));
}

export function getSession(req) {
  const jar = parseCookies(req.headers.cookie);
  const token = jar[COOKIE];
  if (!token) return null;
  const row = sql.get(
    `SELECT s.token, s.csrf, s.cart, s.expires_at, u.*
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = ?`,
    token
  );
  if (!row) return null;
  if (Number(row.expires_at) < Date.now()) {
    sql.run('DELETE FROM sessions WHERE token = ?', token);
    return null;
  }
  let cart = [];
  try {
    cart = JSON.parse(row.cart || '[]');
  } catch {
    cart = [];
  }
  const user = {
    id: row.id,
    discord_id: row.discord_id,
    username: row.username,
    display_name: row.display_name,
    avatar: row.avatar,
    handle: row.handle,
    bio: row.bio,
    is_admin: row.is_admin,
  };
  return { token: row.token, csrf: row.csrf, cart, user };
}

export function createSession(userId) {
  const token = randomToken(24);
  const csrf = randomToken(18);
  sql.run(
    'INSERT INTO sessions (token, user_id, csrf, cart, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
    token,
    userId,
    csrf,
    '[]',
    Date.now(),
    Date.now() + SESSION_TTL
  );
  sql.run('DELETE FROM sessions WHERE expires_at < ?', Date.now());
  return { token, csrf };
}

export function destroySession(token) {
  if (token) sql.run('DELETE FROM sessions WHERE token = ?', token);
}

export function sessionCookie(token, secure) {
  const parts = [
    `${COOKIE}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL / 1000)}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function clearCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function getCart(session) {
  return session?.cart ?? [];
}

export function saveCart(token, cart) {
  sql.run('UPDATE sessions SET cart = ? WHERE token = ?', JSON.stringify(cart), token);
}

export function verifyCsrf(session, form, req) {
  if (!session) return false;
  const header = req.headers['x-csrf'];
  const supplied = String(form?.csrf || header || '');
  return supplied.length > 0 && supplied === session.csrf;
}

export function oauthUrl(base) {
  const params = new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID,
    response_type: 'code',
    scope: 'identify email',
    redirect_uri: `${base}/auth/callback`,
    prompt: 'none',
  });
  return `https://discord.com/oauth2/authorize?${params.toString()}`;
}

export async function exchangeCode(code, base) {
  const body = new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID,
    client_secret: process.env.DISCORD_CLIENT_SECRET,
    grant_type: 'authorization_code',
    code,
    redirect_uri: `${base}/auth/callback`,
  });
  const tokenRes = await fetch('https://discord.com/api/v10/oauth2/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!tokenRes.ok) throw new Error(`oauth token exchange failed: ${tokenRes.status}`);
  const token = await tokenRes.json();
  const meRes = await fetch('https://discord.com/api/v10/users/@me', {
    headers: { authorization: `Bearer ${token.access_token}` },
  });
  if (!meRes.ok) throw new Error(`discord user fetch failed: ${meRes.status}`);
  const me = await meRes.json();
  return {
    discord_id: me.id,
    username: me.username,
    display_name: me.global_name || me.username,
    avatar: me.avatar ? `https://cdn.discordapp.com/avatars/${me.id}/${me.avatar}.png?size=128` : null,
    email: me.email || null,
  };
}
