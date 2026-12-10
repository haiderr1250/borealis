import fs from 'node:fs';

for (const file of ['data/market.db', 'data/market.db-wal', 'data/market.db-shm']) {
  if (fs.existsSync(file)) fs.rmSync(file);
}
console.log('database reset - seed data returns on next boot');
