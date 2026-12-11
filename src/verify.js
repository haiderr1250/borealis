import { db, sql } from './db.js';
import { esc } from './util.js';

const GUILD = () => process.env.GUILD_ID || '1575892562563039322';
const ROLE = () => process.env.VERIFY_ROLE_ID || '1576641151946203429';
const SITE = () => (process.env.PUBLIC_URL || 'https://borealiss.onrender.com').replace(/\/+$/, '');
const CLIENT = () => process.env.DISCORD_CLIENT_ID || '1580297946312736932';

db.exec(`CREATE TABLE IF NOT EXISTS verify_log (
  discord_id TEXT PRIMARY KEY,
  username TEXT,
  display_name TEXT,
  avatar TEXT,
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
.banner{width:min(210px,50vw);border-radius:12px;overflow:hidden;border:1px solid rgba(148,163,184,.18);box-shadow:0 18px 50px rgba(0,0,0,.6);line-height:0}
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
</style></head><body>
<div class="banner"><img src="/assets/starry.gif" alt="Borealis"></div>
<div class="card">__CARD__</div>
</body></html>`;

function page(res, status, card) {
  res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  res.end(BODY.replace('__CARD__', card));
}

export function verifyPage(res) {
  const params = new URLSearchParams({
    client_id: CLIENT(),
    response_type: 'token',
    scope: 'identify',
    redirect_uri: `${SITE()}/verify/callback`,
    prompt: 'consent',
  });
  page(res, 200, `
<div class="brand"><b>◆</b> BOREALIS</div>
<h1>Verify to enter</h1>
<p>This server is protected. Authorise with Discord once and every channel unlocks.</p>
<ul>
<li>We read your username, ID and avatar.</li>
<li>No password ever touches this site.</li>
<li>The ✅ Verified role is applied the moment you approve.</li>
</ul>
<a class="go" href="https://discord.com/oauth2/authorize?${params.toString()}">Authorise with Discord</a>
<span class="tag">Takes about 10 seconds</span>`);
}

export function callbackPage(res) {
  page(res, 200, `
<div class="brand"><b>◆</b> BOREALIS</div>
<h1>Verifying…</h1>
<p id="msg">Confirming your Discord account and granting access.</p>
<script>
(function(){
  var msg = document.getElementById('msg');
  function show(ok, text){
    msg.textContent = text;
    msg.className = ok ? '' : 'err';
  }
  var hash = new URLSearchParams(location.hash.slice(1));
  var token = hash.get('access_token');
  if (!token) { show(false, 'Authorisation was cancelled or denied. Go back and try again.'); return; }
  history.replaceState(null, '', location.pathname);
  fetch('/verify/finish', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ access_token: token })
  }).then(function(r){ return r.json(); }).then(function(data){
    if (data && data.ok) {
      msg.className = '';
      document.querySelector('h1').textContent = 'Verified, ' + data.name;
      msg.innerHTML = 'Every channel in the server is open to you now. You can close this tab.';
    } else {
      show(false, (data && data.error) || 'Verification failed. Try again.');
    }
  }).catch(function(){ show(false, 'Network error. Try again.'); });
})();
</script>`);
}

async function grantRole(userId) {
  const token = process.env.BOT_TOKEN;
  if (!token) return { ok: false, reason: 'Verification is not configured yet (missing bot token on the server).' };
  const headers = { authorization: `Bot ${token}` };
  const member = await fetch(`https://discord.com/api/v10/guilds/${GUILD()}/members/${userId}`, { headers });
  if (member.status === 404) return { ok: false, reason: 'You are not in the server. Join first, then verify.' };
  if (!member.ok) return { ok: false, reason: `Discord member lookup failed (${member.status}).` };
  const put = await fetch(`https://discord.com/api/v10/guilds/${GUILD()}/members/${userId}/roles/${ROLE()}`, {
    method: 'PUT',
    headers,
  });
  if (put.status !== 204 && !put.ok) {
    return { ok: false, reason: `Role grant failed (${put.status}).` };
  }
  fetch('https://discord.com/api/v10/users/@me/channels', {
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

function readJson(req, limit = 4096) {
  return new Promise((resolve) => {
    let size = 0;
    const parts = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        req.destroy();
        resolve(null);
        return;
      }
      parts.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(parts).toString('utf8')));
      } catch {
        resolve(null);
      }
    });
    req.on('error', () => resolve(null));
  });
}

export async function finish(req, res) {
  const reply = (status, data) => {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(data));
  };
  const body = await readJson(req);
  const token = String(body?.access_token || '');
  if (!/^[\w.-]{20,300}$/.test(token)) return reply(400, { ok: false, error: 'bad request' });

  const meRes = await fetch('https://discord.com/api/v10/users/@me', {
    headers: { authorization: `Bearer ${token}` },
  }).catch(() => null);
  if (!meRes?.ok) return reply(401, { ok: false, error: 'Discord rejected the authorisation. Try again.' });
  const me = await meRes.json();

  const grant = await grantRole(me.id);
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '';
  sql.run(
    `INSERT INTO verify_log (discord_id, username, display_name, avatar, ip, ua, verified_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(discord_id) DO UPDATE SET username = excluded.username,
       display_name = excluded.display_name, avatar = excluded.avatar,
       ip = excluded.ip, ua = excluded.ua, verified_at = excluded.verified_at`,
    me.id,
    me.username || '',
    me.global_name || me.username || '',
    me.avatar ? `https://cdn.discordapp.com/avatars/${me.id}/${me.avatar}.png?size=128` : '',
    ip,
    String(req.headers['user-agent'] || '').slice(0, 300),
    Date.now()
  );

  if (!grant.ok) return reply(403, { ok: false, error: grant.reason });
  return reply(200, { ok: true, name: me.global_name || me.username });
}

export function verifyLog(limit = 50) {
  return sql.all('SELECT * FROM verify_log ORDER BY verified_at DESC LIMIT ?', limit);
}
