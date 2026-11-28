/* Registers /permissions with the bot. Run once after setting .env:
   node scripts/register-commands.js — the bot runner also does this on start. */
"use strict";

const fs = require("fs");
const path = require("path");

(function loadEnv(file) {
  try {
    for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (!m || process.env[m[1]] !== undefined) continue;
      let v = m[2];
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      process.env[m[1]] = v;
    }
  } catch (_) { /* no .env */ }
})(path.join(__dirname, "..", ".env"));

const { registerCommands } = require("../bot/src/register");

const token = process.env.DISCORD_BOT_TOKEN;
const appId = process.env.DISCORD_CLIENT_ID;
const guildId = process.env.DISCORD_GUILD_ID;

if (!token || !appId) {
  console.error("Set DISCORD_BOT_TOKEN and DISCORD_CLIENT_ID in .env first.");
  process.exit(1);
}

registerCommands({ token, appId, guildId })
  .then((where) => console.log(`Registered /permissions ${where}.`))
  .catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
