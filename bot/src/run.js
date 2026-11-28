/* Borealis runner. Starts the marketplace server, registers the slash
   command and holds the gateway open so the bot shows online.
   Launched headless by ../start.bat; stopped by ../stop.bat. */
"use strict";

const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const BOT_DIR = path.join(__dirname, "..");
const ROOT = path.join(BOT_DIR, "..");
const LOG_DIR = path.join(BOT_DIR, "logs");
const PID_FILE = path.join(BOT_DIR, "run.pid");
const LOG_FILE = path.join(LOG_DIR, "bot.log");

/* ---------- env ---------- */
(function loadEnv(file) {
  try {
    for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (!m || process.env[m[1]] !== undefined) continue;
      let v = m[2];
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      process.env[m[1]] = v;
    }
  } catch (_) { /* no .env: rely on the real environment */ }
})(path.join(ROOT, ".env"));

/* ---------- log ---------- */
fs.mkdirSync(LOG_DIR, { recursive: true });
const log = (msg) => {
  const line = `[${new Date().toISOString()}] ${msg}\r\n`;
  try { fs.appendFileSync(LOG_FILE, line); } catch (_) { /* disk full or locked */ }
  console.log(line.trimEnd());
};

fs.writeFileSync(PID_FILE, String(process.pid));
log(`runner start pid=${process.pid}`);

/* ---------- marketplace server ---------- */
const server = spawn(process.execPath, [path.join(ROOT, "server.js")], {
  cwd: ROOT,
  env: process.env,
  stdio: ["ignore", "pipe", "pipe"],
  windowsHide: true,
});
const pipe = (chunk, tag) => {
  const text = chunk.toString().trimEnd();
  if (text) log(`${tag} ${text}`);
};
server.stdout.on("data", (c) => pipe(c, "server:"));
server.stderr.on("data", (c) => pipe(c, "server!"));
server.on("exit", (code, signal) => {
  log(`server exit code=${code} signal=${signal}`);
  shutdown(1);
});

/* ---------- slash command ---------- */
(async () => {
  const token = process.env.DISCORD_BOT_TOKEN || "";
  const appId = process.env.DISCORD_CLIENT_ID || "";
  const guildId = process.env.DISCORD_GUILD_ID || "";
  if (!token || !appId) {
    log("slash command skipped: DISCORD_BOT_TOKEN / DISCORD_CLIENT_ID missing");
    return;
  }
  try {
    const { registerCommands } = require("./register");
    const where = await registerCommands({ token, appId, guildId });
    log(`/permissions registered ${where}`);
  } catch (e) {
    log(`slash command failed: ${e.message}`);
  }
})();

/* ---------- gateway ---------- */
let gateway = null;
if (process.env.DISCORD_BOT_TOKEN) {
  const { startGateway } = require("./gateway");
  gateway = startGateway({ token: process.env.DISCORD_BOT_TOKEN, log });
} else {
  log("gateway skipped: DISCORD_BOT_TOKEN missing");
}

/* ---------- stop ---------- */
let stopping = false;
function shutdown(code) {
  if (stopping) return;
  stopping = true;
  log("runner stop");
  if (gateway) gateway.stop();
  try { if (server.exitCode === null) server.kill(); } catch (_) { /* already gone */ }
  try { fs.unlinkSync(PID_FILE); } catch (_) { /* already removed */ }
  setTimeout(() => process.exit(code), 400);
}
process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
process.on("uncaughtException", (e) => { log(`uncaught: ${e && e.stack || e}`); shutdown(1); });
process.on("unhandledRejection", (e) => { log(`rejected: ${e && e.stack || e}`); });
