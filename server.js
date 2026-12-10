import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)));

function loadEnv() {
  const file = path.join(root, '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[match[1]] === undefined) process.env[match[1]] = value;
  }
}

loadEnv();

const { applySchema } = await import('./src/db.js');
const { seedIfEmpty } = await import('./src/seed.js');
const { createHandler } = await import('./src/app.js');

applySchema();
seedIfEmpty();

const port = Number(process.env.PORT) || 3000;
const handler = createHandler();
const server = http.createServer(handler);

server.listen(port, '0.0.0.0', () => {
  console.log(`[market] listening on :${port}`);
  console.log(`[market] public url: ${process.env.PUBLIC_URL || `http://localhost:${port}`}`);
});

process.on('uncaughtException', (err) => console.error('[market] uncaught', err));
process.on('unhandledRejection', (err) => console.error('[market] rejection', err));

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
