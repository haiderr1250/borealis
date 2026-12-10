import { sql } from '../src/db.js';
import { slugify } from '../src/util.js';

const admin = sql.get('SELECT id FROM users WHERE is_admin = 1 ORDER BY id LIMIT 1');
if (!admin) throw new Error('no admin user');
const ownerId = admin.id;

sql.run(
  `UPDATE users SET display_name = 'Borealis', handle = 'borealis',
   bio = 'Owner and sole publisher. Every cheat, crack, jailbreak kit, tool, script and plugin on the bench is tested here before it ships.'
   WHERE id = ?`,
  ownerId
);
sql.run('UPDATE products SET seller_id = ?', ownerId);
sql.run('UPDATE order_items SET seller_id = ?', ownerId);

const drops = [
  {
    name: 'Adobe Suite 2025 Crack',
    tagline: 'Full Creative Cloud suite, pre-activated, offline installer.',
    category: 'cracks',
    featured: 1,
    description: `A pre-activated build of the 2025 Creative Cloud suite for Windows 11.

› Photoshop, Illustrator, Premiere Pro, After Effects and Lightroom
› Offline installer, no account and no subscription
› Pre-patched, launches without the Creative Cloud app
› Update freeze so a patch cannot break activation
› Clean uninstall script included

Fresh installer per major release. If Adobe pushes a breaking update, the drop is replaced on the bench.`,
  },
  {
    name: 'Windows 11 Activation Kit',
    tagline: 'Pro activation, offline, one script and a paper trail.',
    category: 'cracks',
    featured: 0,
    description: `A Windows 11 Pro activation kit for clean installs and lab machines.

› Offline activation script with a single entry point
› Works on Windows 11 22H2 through current builds
› Re-run after a major feature update
› Restore script returns the machine to retail state
› Written walkthrough with screenshots

Keep the restore script on the same USB as the installer.`,
  },
  {
    name: 'After Effects Plugin Vault',
    tagline: 'Every plugin a motion drop needs, pre-cracked and pinned.',
    category: 'plugins',
    featured: 0,
    description: `A plugin pack for After Effects on Windows 11.

› Trapcode, Element 3D, Optical Flares and Twixtor
› Pre-cracked installers, pinned to compatible AE versions
› Plugin conflict checker before install
› Preset library for intros and overlays
› Uninstall map so a bad plugin never bricks a project

Every plugin is tested against the AE build named in the readme.`,
  },
];

const now = Date.now();
drops.forEach((drop, index) => {
  const slug = slugify(drop.name);
  if (sql.get('SELECT id FROM products WHERE slug = ?', slug)) return;
  const id = Number(sql.run(
    `INSERT INTO products (slug, seller_id, name, tagline, description, category, game, cover, status, featured, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, NULL, 'logo.png', 'live', ?, ?, ?)`,
    slug,
    ownerId,
    drop.name,
    drop.tagline,
    drop.description,
    drop.category,
    drop.featured,
    now - index * 86_400_000,
    now - index * 86_400_000
  ).lastInsertRowid);
  [['Day', 1, 500], ['Week', 7, 1000], ['Month', 30, 2000]].forEach(([label, days, price], position) => {
    sql.run(
      'INSERT INTO plans (product_id, label, days, price_cents, position) VALUES (?, ?, ?, ?, ?)',
      id,
      label,
      days,
      price,
      position
    );
  });
});

console.log(sql.all('SELECT category, COUNT(*) AS c FROM products WHERE status = ? GROUP BY category', 'live'));
