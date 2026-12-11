import { db, sql } from './db.js';
import { esc, randomToken } from './util.js';

const GUILD = () => process.env.GUILD_ID || '1575892562563039322';
const ROLE = () => process.env.VERIFY_ROLE_ID || '1576641151946203429';
const SITE = () => (process.env.PUBLIC_URL || 'https://borealiss.onrender.com').replace(/\/+$/, '');

db.exec(`CREATE TABLE IF NOT EXISTS verify_log (
  discord_id TEXT PRIMARY KEY,
  username TEXT,
  display_name TEXT,
  email TEXT,
  ip TEXT,
  ua TEXT,
  verified_at INTEGER NOT NULL
)`);

const BODY = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Verify · Borealis</title>
<link rel="icon" href="/assets/logo.png">
<style>
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;
background:#05070d;color:#e5e9f2;font:15px/1.6 system-ui,Segoe UI,sans-serif;
background-image:radial-gradient(55% 45% at 50% 0%,rgba(139,92,246,.20),transparent 70%),radial-gradient(45% 40% at 85% 100%,rgba(103,232,249,.10),transparent 70%)}
.banner{width:min(640px,92vw);border-radius:16px;overflow:hidden;border:1px solid rgba(148,163,184,.18);box-shadow:0 24px 70px rgba(0,0,0,.6);line-height:0}
.banner img{width:100%;height:auto;display:block}
.card{width:min(440px,92vw);background:rgba(15,20,32,.94);border:1px solid rgba(148,163,184,.18);border-radius:18px;padding:32px 30px;text-align:left;box-shadow:0 30px 80px rgba(0,0,0,.55)}
.brand{font-size:12px;letter-spacing:.22em;text-transform:uppercase;color:#94a3b8;margin-bottom:16px}
.brand b{color:#67e8f9;font-weight:600}
h1{font-size:22px;margin:0 0 10px}
p{color:#94a3b8;margin:0 0 20px}
ul{margin:0 0 22px;padding-left:18px;color:#94a3b8}
li{margin-bottom:6px}
a.go{display:flex;align-items:center;justify-content:center;gap:10px;padding:13px 18px;border-radius:12px;
background:linear-gradient(135deg,#5865f2,#8b5cf6);color:#fff;font-weight:600;text-decoration:none}
a.go:hover{filter:brightness(1.1)}
.tag{display:inline-block;margin-top:18px;font-size:12px;color:#6ee7b7;background:rgba(52,211,153,.08);
border:1px solid rgba(52,211,153,.25);border-radius:999px;padding:4px 12px}
.err{color:#fca5a5}
.ok{color:#6ee7b7}
</style></head><body>
<div class="banner"><img src="/assets/starry.gif" alt="Borealis"></div>
<div class="card">__CARD__</div>
</body></html>`;

function page(res, status, card) {
  res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  res.end(BODY.replace('__CARD__', card));
}

export function verifyPage(res) {
  page(res, 200, `
<div class="brand"><b>◆</b> BOREALIS</div>
<h1>Verify to enter</h1>
<p>This server is protected. Authorise with Discord once and every channel unlocks.</p>
<ul>
<li>We read your username, ID and avatar.</li>
<li>No password ever touches this site.</li>
<li>The ✅ Verified role is applied the moment you approve.</li>
</ul>
<a class="go" href="/verify/start">Authorise with Discord</a>
<span class="tag">Takes about 10 seconds</span>`);
}

export function start(res) {
  if (!process.env.DISCORD_CLIENT_ID || !process.env.DISCORD_CLIENT_SECRET) {
    page(res, 503, `<div class="brand"><b>◆</b> BOREALIS</div><h1>Verification offline</h1><p class="err">OAuth credentials are not set on the server yet.</p>`);
    return;
  }
  const state = randomToken(16);
  const params = new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID,
    response_type: 'code',
    scope: 'identify email',
    redirect_uri: `${SITE()}/verify/callback`,
    state,
    prompt: 'consent',
  });
  res.writeHead(302, {
    'set-cookie': `bverify=${state}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600${SITE().startsWith('https') ? '; Secure' : ''}`,
    location: `https://discord.com/oauth2/authorize?${params.toString()}`,
  });
  res.end();
}

async function grantRole(userId) {
  const token = process.env.BOT_TOKEN;
  if (!token) return { ok: false, reason: 'BOT_TOKEN is not set on the server.' };
  const headers = { authorization: `Bot ${token}` };
  const member = await fetch(`https://discord.com/api/v10/guilds/${GUILD()}/members/${userId}`, { headers });
  if (member.status === 404) return { ok: false, reason: 'You are not in the server. Join first, then verify.' };
  if (!member.ok) return { ok: false, reason: `Discord member lookup failed (${member.status}).` };
  const put = await fetch(`https://discord.com/api/v10/guilds/${GUILD()}/members/${userId}/roles/${ROLE()}`, {
    method: 'PUT',
    headers,
  });
  if (!put.ok && put.status !== 204) {
    const detail = await put.text().catch(() => '');
    return { ok: false, reason: `Role grant failed (${put.status}). ${detail.slice(0, 120)}` };
  }
  fetch(`https://discord.com/api/v10/users/@me/channels`, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ recipient_id: userId }),
  })
    .then((r) => (r.ok ? r.json() : null))
    .then((dm) =>
      dm?.id
        ? fetch(`https://discord.com/api/v10/channels/${dm.id}/messages`, {
            method: 'POST',
            headers: { ...headers, 'content-type': 'application/json' },
            body: JSON.stringify({
              embeds: [
                {
                  title: '✦ Verified',
                  description: 'You are verified in Borealis. Every channel is open to you.',
                  color: 0x34d399,
                  footer: { text: 'Borealis' },
                  timestamp: new Date().toISOString(),
                },
              ],
            }),
          })
        : null
    )
    .catch(() => {});
  return { ok: true };
}

export async function callback(req, res, url) {
  const state = url.searchParams.get('state') || '';
  const jar = String(req.headers.cookie || '').match(/(?:^|; )bverify=([^;]+)/)?.[1] || '';
  if (!state || decodeURIComponent(jar) !== state) {
    return page(res, 400, `<div class="brand"><b>◆</b> BOREALIS</div><h1>Session expired</h1><p class="err">Start the verification again from the Discord panel.</p><a class="go" href="/verify">Try again</a>`);
  }
  const code = url.searchParams.get('code');
  if (!code) {
    return page(res, 400, `<div class="brand"><b>◆</b> BOREALIS</div><h1>Authorisation cancelled</h1><p class="err">You pressed Deny. Nothing was changed.</p><a class="go" href="/verify">Try again</a>`);
  }
  let me;
  try {
    const tokenRes = await fetch('https://discord.com/api/v10/oauth2/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID,
        client_secret: process.env.DISCORD_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code,
        redirect_uri: `${SITE()}/verify/callback`,
      }),
    });
    if (!tokenRes.ok) throw new Error(`token ${tokenRes.status}`);
    const token = await tokenRes.json();
    const meRes = await fetch('https://discord.com/api/v10/users/@me', {
      headers: { authorization: `Bearer ${token.access_token}` },
    });
    if (!meRes.ok) throw new Error(`me ${meRes.status}`);
    me = await meRes.json();
  } catch (err) {
    return page(res, 500, `<div class="brand"><b>◆</b> BOREALIS</div><h1>Discord sign-in failed</h1><p class="err">${esc(String(err.message || err))}</p><a class="go" href="/verify">Try again</a>`);
  }

  const grant = await grantRole(me.id);
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '';
  sql.run(
    `INSERT INTO verify_log (discord_id, username, display_name, email, ip, ua, verified_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(discord_id) DO UPDATE SET username = excluded.username,
       display_name = excluded.display_name, email = excluded.email,
       ip = excluded.ip, ua = excluded.ua, verified_at = excluded.verified_at`,
    me.id,
    me.username || '',
    me.global_name || me.username || '',
    me.email || '',
    ip,
    String(req.headers['user-agent'] || '').slice(0, 300),
    Date.now()
  );

  if (!grant.ok) {
    return page(res, 403, `<div class="brand"><b>◆</b> BOREALIS</div><h1>Almost there</h1><p class="err">${esc(grant.reason)}</p><a class="go" href="${esc(`https://discord.gg/ojailbreaks`)}">Join the Discord</a>`);
  }
  return page(res, 200, `
<div class="brand"><b>◆</b> BOREALIS</div>
<h1>Verified, ${esc(me.global_name || me.username)}</h1>
<p>Every channel in the server is open to you now. You can close this tab.</p>
<span class="tag">✅ Verified role applied</span>`);
}

export function verifyLog(limit = 50) {
  return sql.all('SELECT * FROM verify_log ORDER BY verified_at DESC LIMIT ?', limit);
}
