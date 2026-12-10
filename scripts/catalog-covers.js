import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const db = new DatabaseSync(process.env.DB_PATH || join(root, 'data', 'market.db'));

const COVERS = {
  1: 'edner/catalog/fortnite.png',
  2: 'edner/catalog/r6.png',
  3: 'edner/catalog/arc-raiders.png',
  4: 'edner/catalog/rob-run.jpg',
  5: 'edner/catalog/eft.png',
  6: 'edner/catalog/cod.png',
  7: 'edner/catalog/fivem.png',
  8: 'edner/catalog/rust.png',
  9: 'edner/catalog/rob-run.jpg',
  10: 'edner/catalog/arc-raiders.png',
  11: 'edner/catalog/fivem.png',
};

const update = db.prepare('UPDATE products SET cover = ? WHERE id = ?');
for (const [id, cover] of Object.entries(COVERS)) {
  const res = update.run(cover, Number(id));
  console.log(`product ${id} -> ${cover} (${res.changes})`);
}

console.log(db.prepare("SELECT id, name, cover FROM products WHERE status = 'live' ORDER BY id").all());
