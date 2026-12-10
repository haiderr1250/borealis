// Edner-style storefront retheme: point every listing at cinematic box art.
import { sql } from '../src/db.js';

const coverFor = {
  1: 'edner/products/fn-private-box.webp',
  2: 'edner/products/r6-crusader-box.webp',
  3: 'edner/products/arc-private-box.webp',
  4: 'edner/products/rob-run-private-box.webp',
  5: 'edner/products/eft-lens-box.webp',
  6: 'edner/products/cod-sentinel-box.webp',
  7: 'edner/products/fivem-suite-box.webp',
  8: 'edner/products/rust-precision-box.webp',
  9: 'edner/products/rob-run-full-box.webp',
  10: 'edner/products/arc-private-box.webp',
  11: 'edner/products/rob-run-full-box.webp',
  12: 'edner/products/jailbreak-box.jpg',
  13: 'edner/products/tools-box.jpg',
  14: 'edner/products/plugins-box.jpg',
  16: 'edner/products/cracks-box.jpg',
  17: 'edner/products/cracks-box.jpg',
  18: 'edner/products/plugins-box.jpg',
};

for (const [id, cover] of Object.entries(coverFor)) {
  sql.run('UPDATE products SET cover = ? WHERE id = ?', cover, Number(id));
}

for (const row of sql.all('SELECT id, name, cover FROM products ORDER BY id')) {
  console.log(row.id, row.cover, '|', row.name);
}
