import { sql } from './db.js';
import { slugify } from './util.js';

const DAY = 86_400_000;

const OWNER = {
  discordId: (process.env.ADMIN_DISCORD_IDS || '').split(',')[0].trim() || 'seed:owner',
  username: 'borealis',
  display: 'Borealis',
  handle: 'borealis',
  bio: 'Owner and sole publisher. Every cheat, crack, jailbreak kit, tool, script and plugin on the bench is tested here before it ships.',
};

const CATALOG = [
  {
    seller: 'vanta',
    name: 'Fortnite External',
    tagline: 'External ESP, aimbot and a clean overlay that stays off stream.',
    category: 'cheats',
    game: 'fortnite',
    cover: 'edner/catalog/fortnite.png',
    featured: 1,
    description: `Full external for Fortnite. ESP, aimbot, and an overlay that never shows up on stream or in screenshots.

› Player, loot, chest and vehicle ESP
› Aimbot with FOV, smoothing and bone priority
› No recoil, no spread, projectile prediction
› Stream-proof overlay with hotkey menu
› Loader, injector and setup walkthrough included

Every key is tied to your hardware ID and reissued if the loader ever flags.`,
  },
  {
    seller: 'nyx',
    name: 'Rainbow Six Siege External',
    tagline: 'Gadget ESP, drone tracking and aim assist for ranked.',
    category: 'cheats',
    game: 'r6',
    cover: 'edner/catalog/r6.png',
    featured: 1,
    description: `Undetected external for Rainbow Six Siege, built around information rather than rage settings.

› Player, gadget and drone ESP
› Aimbot with FOV, smoothing and bone priority
› No recoil, no spread
› Stream-proof overlay, hotkey menu
› Loader and injector included

Defaults are tuned for ranked: subtle visuals, assist on a key, nothing that screams on killcam.`,
  },
  {
    seller: 'helix',
    name: 'Rob Run',
    tagline: 'Low-visual ESP and recoil control for faceit-adjacent play.',
    category: 'cheats',
    game: 'cs2',
    cover: 'edner/catalog/rob-run.jpg',
    featured: 0,
    description: `A restrained external for CS2. Visibility checks, minimal overlay, recoil control that behaves like good crosshair placement.

› Player ESP with visible-only mode
› Skeleton and box overlays
› Recoil control system with per-weapon profiles
› Bomb and defuse timers
› Panic key clears the overlay instantly`,
  },
  {
    seller: 'nyx',
    name: 'Escape from Tarkov External',
    tagline: 'Player, loot and extract ESP for Tarkov raids.',
    category: 'cheats',
    game: 'eft',
    cover: 'edner/catalog/eft.png',
    featured: 0,
    description: `External for Escape from Tarkov, built for wipe day and everything after.

› Player, scav and boss ESP with distance
› Loot, quest item and container ESP
› Extract and spawn markers
› Recoil control with per-weapon profiles
› Stream-proof overlay

Ships with a written setup guide and a map pack for every current location.`,
  },
  {
    seller: 'nyx',
    name: 'Warzone External',
    tagline: 'ESP and aim assist tuned for resurgence.',
    category: 'cheats',
    game: 'cod',
    cover: 'edner/catalog/cod.png',
    featured: 0,
    description: `External for Call of Duty: Warzone and MW3 multiplayer.

› Player ESP with skeleton, name and distance
› Loot and loadout markers
› Aimbot with FOV, smoothing and humanised curves
› No recoil, no flinch
› Overlay hides from capture by default`,
  },
  {
    seller: 'vanta',
    name: 'Rust Recoil + ESP',
    tagline: 'Recoil profiles and ESP for Rust wipes.',
    category: 'cheats',
    game: 'rust',
    cover: 'edner/catalog/rust.png',
    featured: 0,
    description: `External for Rust built around recoil control and awareness.

› Per-weapon recoil profiles
› Player, stash and crate ESP
› Raid and building awareness overlays
› No sway, no crosshair bloom
› Updated within a day of forced wipes`,
  },
  {
    seller: 'aurora',
    name: 'HWID Spoofer',
    tagline: 'Serials, disks and network identifiers, reset in one pass.',
    category: 'tools',
    game: null,
    cover: 'edner/products/tools-box.jpg',
    featured: 0,
    description: `A spoofer for Windows 10 and 11 that clears hardware identifiers before a fresh session.

› Disk, volume and SMBIOS serials
› MAC address and network profile cleanup
› Registry trace cleanup
› One-pass restore point before changes
› Works from a USB stick

Written restore guide included; keep the restore point until your session is stable.`,
  },
];

export function seedIfEmpty() {
  const count = sql.get('SELECT COUNT(*) AS total FROM products').total;
  if (Number(count) > 0) return;

  const now = Date.now();
  const ownerId = Number(sql.run(
    `INSERT INTO users (discord_id, username, display_name, handle, bio, is_admin, created_at)
     VALUES (?, ?, ?, ?, ?, 1, ?)`,
    OWNER.discordId,
    OWNER.username,
    OWNER.display,
    OWNER.handle,
    OWNER.bio,
    now - 180 * DAY
  ).lastInsertRowid);

  const buyer = sql.run(
    `INSERT INTO users (discord_id, username, display_name, handle, is_admin, created_at)
     VALUES (?, ?, ?, ?, 0, ?)`,
    'seed:buyer',
    'demo-buyer',
    'demo buyer',
    'demo-buyer',
    now - 90 * DAY
  ).lastInsertRowid;

  let offset = 0;
  for (const item of CATALOG) {
    const slug = slugify(item.name);
    const productId = sql.run(
      `INSERT INTO products (slug, seller_id, name, tagline, description, category, game, cover, status, featured, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'live', ?, ?, ?)`,
      slug,
      ownerId,
      item.name,
      item.tagline,
      item.description,
      item.category,
      item.game,
      item.cover,
      item.featured ? 1 : 0,
      now - (offset + 5) * DAY,
      now - (offset + 5) * DAY
    ).lastInsertRowid;

    const plans = [
      ['Day', 1, 500],
      ['Week', 7, 1000],
      ['Month', 30, 2000],
    ];
    plans.forEach(([label, days, price], index) => {
      sql.run(
        'INSERT INTO plans (product_id, label, days, price_cents, position) VALUES (?, ?, ?, ?, ?)',
        productId,
        label,
        days,
        price,
        index
      );
    });

    offset += 1;
  }

  const fortnite = sql.get('SELECT id, seller_id, name FROM products WHERE slug = ?', 'fortnite-external');
  const fortnitePlans = sql.all('SELECT * FROM plans WHERE product_id = ? ORDER BY position', fortnite.id);
  const orderId = sql.run(
    `INSERT INTO orders (buyer_id, status, total_cents, payment, ref, created_at, updated_at)
     VALUES (?, 'delivered', ?, 'stripe', 'seed-session', ?, ?)`,
    buyer,
    fortnitePlans[2].price_cents,
    now - 12 * DAY,
    now - 12 * DAY
  ).lastInsertRowid;
  sql.run(
    `INSERT INTO order_items (order_id, product_id, plan_id, seller_id, product_name, plan_label, price_cents, status, license, delivered_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'delivered', ?, ?)`,
    orderId,
    fortnite.id,
    fortnitePlans[2].id,
    fortnite.seller_id,
    fortnite.name,
    fortnitePlans[2].label,
    fortnitePlans[2].price_cents,
    'BRLS-FRTN-2M9K-7QXA',
    now - 12 * DAY
  );

  const pendingId = sql.run(
    `INSERT INTO orders (buyer_id, status, total_cents, payment, ref, created_at, updated_at)
     VALUES (?, 'pending', ?, 'ticket', NULL, ?, ?)`,
    buyer,
    fortnitePlans[1].price_cents,
    now - 2 * DAY,
    now - 2 * DAY
  ).lastInsertRowid;
  sql.run(
    `INSERT INTO order_items (order_id, product_id, plan_id, seller_id, product_name, plan_label, price_cents, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
    pendingId,
    fortnite.id,
    fortnitePlans[1].id,
    fortnite.seller_id,
    fortnite.name,
    fortnitePlans[1].label,
    fortnitePlans[1].price_cents
  );
}
