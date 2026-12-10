import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const db = new DatabaseSync(process.env.DB_PATH || join(root, 'data', 'market.db'));

const REMOVE = [12, 14, 16, 17, 18];
for (const id of REMOVE) {
  const res = db.prepare("UPDATE products SET status = 'removed' WHERE id = ?").run(id);
  console.log(`product ${id} -> removed (${res.changes})`);
}

const reviews = db.prepare('DELETE FROM reviews').run();
console.log(`reviews deleted (${reviews.changes})`);

console.log(db.prepare("SELECT id, name, category, game, status FROM products WHERE status = 'live' ORDER BY id").all());
