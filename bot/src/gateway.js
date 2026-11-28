/* Discord gateway connection. Keeps the bot online; slash commands are
   answered over HTTP by server.js, not through this socket. */
"use strict";

const OP = { DISPATCH: 0, HEARTBEAT: 1, IDENTIFY: 2, RECONNECT: 7, INVALID: 9, HELLO: 10, ACK: 11 };
const INTENTS = 0; // nothing privileged; the bot only needs to be present

function startGateway({ token, log }) {
  let ws = null, hb = null, seq = null, acked = true, closed = false, attempt = 0, timer = null;

  const clear = () => { if (hb) clearInterval(hb); hb = null; };
  const schedule = (ms) => {
    if (closed) return;
    clearTimeout(timer);
    timer = setTimeout(connect, Math.max(1000, ms));
  };
  const send = (op, d) => { try { ws.send(JSON.stringify({ op, d })); } catch (_) { /* socket gone */ } };
  const beat = () => { send(OP.HEARTBEAT, seq); };

  async function connect() {
    clear();
    try {
      const r = await fetch("https://discord.com/api/v10/gateway/bot", {
        headers: { Authorization: `Bot ${token}` },
      });
      if (!r.ok) throw new Error(`gateway lookup ${r.status} ${await r.text()}`);
      const { url } = await r.json();
      ws = new WebSocket(`${url}/?v=10&encoding=json`);
    } catch (e) {
      log(`gateway lookup failed: ${e.message}`);
      attempt += 1;
      return schedule(5000 * attempt);
    }

    ws.addEventListener("message", (ev) => {
      let m;
      try { m = JSON.parse(ev.data); } catch (_) { return; }
      if (m.s !== null && m.s !== undefined) seq = m.s;

      if (m.op === OP.HELLO) {
        clear();
        hb = setInterval(() => {
          if (!acked) { try { ws.close(4000); } catch (_) { /* already down */ } return; }
          acked = false;
          beat();
        }, m.d.heartbeat_interval);
        send(OP.IDENTIFY, {
          token,
          intents: INTENTS,
          properties: { os: "windows", browser: "borealis", device: "borealis" },
        });
        return;
      }
      if (m.op === OP.ACK) { acked = true; return; }
      if (m.op === OP.RECONNECT) { try { ws.close(4000); } catch (_) { /* already down */ } return; }
      if (m.op === OP.INVALID) { seq = null; return; }
      if (m.op === OP.DISPATCH && m.t === "READY") {
        attempt = 0;
        log(`gateway ready as ${m.d.user.username}#${m.d.user.discriminator}`);
      }
    });

    ws.addEventListener("close", (ev) => {
      clear();
      if (closed) return;
      if (ev.code === 4004) { log("gateway auth failed: bad bot token"); closed = true; return; }
      attempt += 1;
      schedule(Math.min(30000, 2000 * attempt));
    });

    ws.addEventListener("error", () => { /* close follows */ });
  }

  connect();
  return {
    stop() { closed = true; clearTimeout(timer); clear(); try { ws && ws.close(1000); } catch (_) { /* nothing open */ } },
  };
}

module.exports = { startGateway };
