import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'docs');
const BASE = '/borealis.github.io';
const INVITE = process.env.DISCORD_INVITE || 'https://discord.gg/JPTYFhuHA8';

const CATEGORIES = [
  { key: 'cheats', label: 'Cheats' },
  { key: 'cracks', label: 'Cracks' },
  { key: 'jailbreaks', label: 'Jailbreaks' },
  { key: 'tools', label: 'Tools' },
];
const GAME_LABEL = {
  fortnite: 'Fortnite', r6: 'Rainbow Six', cs2: 'CS2', eft: 'Escape from Tarkov',
  cod: 'Call of Duty', rust: 'Rust', roblox: 'Roblox', destiny2: 'Destiny 2',
  lol: 'League of Legends', rivals: 'Marvel Rivals',
};
const CAT_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.label]));
const FAQ = [
  ['How fast are keys delivered?', 'Stock keys are issued in the Discord ticket within minutes of payment clearing. Custom builds are filled the same way, usually inside the hour.'],
  ['What happens when a game patches?', 'Every build in the market is covered. When a patch breaks a loader, the updated build is pushed to buyers in the Discord.'],
  ['Is my hardware safe?', 'Cheats run with HWID protection where the build supports it, and every tool is tested on a clean Windows 11 image before it is published.'],
  ['Can I get a refund?', 'If a key will not load and support cannot fix it inside 48 hours, the order is refunded in full. Change of mind is handled case by case in a ticket.'],
  ['Who publishes the listings?', 'One owner, one bench. Every listing is published, tested and supported by Borealis - there are no third-party sellers in the store.'],
];

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const money = (cents) => `£${(Number(cents) / 100).toFixed(2).replace(/\.00$/, '')}`;
const url = (p) => `${BASE}${p}`;

function icon(name, size = 18) {
  const paths = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    discord: '<path d="M8 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0"/><path d="M14 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0"/><path d="M7 7c3-1 7-1 10 0 1.5 2.5 2 5 1.5 8-1 .8-2.2 1.4-3.5 1.8l-.8-1.4"/><path d="M9.8 15.4 9 16.8c-1.3-.4-2.5-1-3.5-1.8-.5-3 0-5.5 1.5-8"/>',
    arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    shield: '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3Z"/>',
    bolt: '<path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
    tag: '<path d="m20 12-8 8-9-9V3h8l9 9Z"/><circle cx="7.5" cy="7.5" r="1"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7"/><path d="M18 14c2 .8 3 2.5 3 6"/>',
    cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M3 4h2l2.5 11h11L21 7H6"/>',
    star: '<path d="m12 3 2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8L12 3Z"/>',
    heart: '<path d="M12 20s-7-4.4-7-9.5A4 4 0 0 1 12 7a4 4 0 0 1 7 3.5C19 15.6 12 20 12 20Z"/>',
    grid: '<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>',
    box: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4 7.5 8 4.5 8-4.5"/><path d="M12 21v-9"/>',
    lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  };
  return `<svg class="ico" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ''}</svg>`;
}

function head(title, description = 'Borealis - game builds, tools and the vault. Published and supported by one owner.') {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#05050c" />
  <meta name="description" content="${esc(description)}" />
  <title>${title ? `${esc(title)} · Borealis` : 'Borealis — the marketplace that ships'}</title>
  <link rel="icon" href="${url('/assets/logo.png')}" />
  <link rel="preload" href="${url('/assets/edner/fonts/plus-jakarta-sans-latin.woff2')}" as="font" type="font/woff2" crossorigin />
  <link rel="stylesheet" href="${url('/assets/css/app.css')}" />
</head>
<body>
  <div class="bg-layer" aria-hidden="true">
    <div class="grid-field"></div>
    <div class="glow g1"></div><div class="glow g2"></div><div class="glow g3"></div>
    <div class="grain"></div>
  </div>
  <div class="spot" id="spot" aria-hidden="true"></div>`;
}

function header(active) {
  return `<header class="site-head" data-nav>
    <div class="shell head-inner">
      <a class="brand" href="${url('/')}" aria-label="Borealis home">
        <img src="${url('/assets/logo.png')}" alt="" width="34" height="34" />
        <span class="brand-word">Borealis</span>
        <i class="brand-dot"></i>
      </a>
      <nav class="main-nav" aria-label="Main">
        <a href="${url('/browse/')}" class="${active === 'browse' ? 'on' : ''}">Marketplace</a>
        <a href="${url('/vault/')}" class="${active === 'vault' ? 'on' : ''}">Vault</a>
        <a href="${url('/#faq')}">FAQ</a>
        <a href="${INVITE}" target="_blank" rel="noopener">Discord</a>
      </nav>
      <div class="head-actions">
        <a class="discord-pill" href="${INVITE}" target="_blank" rel="noopener">${icon('discord', 16)}<span>Discord</span></a>
        <button class="burger" type="button" data-burger aria-label="Menu">${icon('grid', 18)}</button>
      </div>
    </div>
    <div class="mobile-drawer" data-drawer>
      <a href="${url('/browse/')}">Marketplace</a>
      <a href="${url('/vault/')}">Vault</a>
      <a href="${INVITE}" target="_blank" rel="noopener">Discord</a>
    </div>
  </header>`;
}

function footer() {
  return `<footer class="site-foot">
    <div class="shell foot-grid">
      <div class="foot-brand">
        <a class="brand" href="${url('/')}"><img src="${url('/assets/logo.png')}" alt="" width="32" height="32" /><span class="brand-word">Borealis</span></a>
        <p>Premium game enhancements, tools and vault drops - built, tested and supported by one owner. Every key is checked before it ships.</p>
        <a class="discord-widget" href="${INVITE}" target="_blank" rel="noopener">
          <span class="dw-icon">${icon('discord', 22)}</span>
          <span class="dw-copy"><b>Join the Discord</b><i><span class="dw-live"></span> support online</i></span>
          <span class="dw-join">Join</span>
        </a>
      </div>
      <div class="foot-col">
        <b>Products</b>
        <a href="${url('/browse/?cat=cheats')}">Game cheats</a>
        <a href="${url('/browse/?cat=tools')}">Tools</a>
        <a href="${url('/vault/')}">Vault - cracks</a>
        <a href="${url('/vault/#jailbreaks')}">Jailbreaks</a>
      </div>
      <div class="foot-col">
        <b>Store</b>
        <a href="${url('/browse/')}">Everything</a>
        <a href="${url('/#faq')}">FAQ</a>
        <a href="${INVITE}" target="_blank" rel="noopener">Tickets</a>
        <a href="${INVITE}" target="_blank" rel="noopener">Join the Discord</a>
      </div>
      <div class="foot-col">
        <b>Support</b>
        <a href="${INVITE}" target="_blank" rel="noopener">Ticket server</a>
        <a href="${url('/#faq')}">Delivery &amp; refunds</a>
        <a href="${url('/browse/')}">All products</a>
        <a href="${url('/vault/')}">The vault</a>
      </div>
    </div>
    <div class="shell foot-base">
      <div class="foot-links">
        <a href="${INVITE}" target="_blank" rel="noopener">Support</a>
        <a href="${url('/#faq')}">FAQ</a>
        <a href="${url('/vault/')}">Vault</a>
        <a href="${url('/browse/')}">Marketplace</a>
      </div>
      <div class="foot-pay">
        <img src="${url('/assets/edner/pm/visa-alt.svg')}" alt="Visa" height="20" />
        <img src="${url('/assets/edner/pm/mastercard.svg')}" alt="Mastercard" height="20" />
        <img src="${url('/assets/edner/pm/apple-pay.svg')}" alt="Apple Pay" height="20" />
        <img src="${url('/assets/edner/pm/google-pay-alt.svg')}" alt="Google Pay" height="20" />
        <img src="${url('/assets/edner/pm/crypto.svg')}" alt="Crypto" height="20" />
      </div>
    </div>
    <div class="shell foot-status-row">
      <span class="foot-status"><i></i> All systems operational</span>
      <span>© ${new Date().getFullYear()} Borealis.</span>
    </div>
  </footer>`;
}

function close() {
  return `  <div class="trust-bar">
    <span>${icon('shield', 14)} Owner-published</span>
    <span>${icon('bolt', 14)} Instant delivery</span>
    <span>${icon('star', 14)} 24/7 support</span>
  </div>
  <div class="toast" data-toast></div>
  <script src="${url('/assets/js/app.js')}" defer></script>
  <script src="${url('/assets/js/static.js')}" defer></script>
</body>
</html>`;
}

function page({ title, active = '', body, description }) {
  return `${head(title, description)}${header(active)}<main class="shell wide">${body}</main>${footer()}${close()}`;
}

function card(product, minPrice) {
  return `<a class="pcard card" href="${url(`/p/${product.slug}/`)}" data-reveal data-tilt data-game="${esc(product.game || '')}" data-cat="${esc(product.category)}" data-price="${minPrice}" data-newest="${product.id}">
    <img class="pcard-bg" src="${url(`/assets/${product.cover}`)}" alt="" aria-hidden="true" loading="lazy" decoding="async" />
    <img class="pcard-img" src="${url(`/assets/${product.cover}`)}" alt="${esc(product.name)}" loading="lazy" decoding="async" />
    <span class="pcard-shade" aria-hidden="true"></span>
    ${product.featured ? '<span class="pcard-ribbon">Popular</span>' : ''}
    <span class="pcard-foot">
      <span class="pcard-price"><small>from</small><b>${money(minPrice)}</b></span>
      <span class="pcard-explore">Explore ${icon('arrow', 14)}</span>
    </span>
    <h3 class="pcard-name">${esc(product.name)}</h3>
  </a>`;
}

function ticker() {
  const row = ['Undetected builds', 'Instant delivery', 'Owner-published', 'Ticket support 24/7', 'Tested on clean Windows']
    .map((item) => `<span>${item} <i>✦</i></span>`).join('');
  return `<div class="ticker" aria-hidden="true"><div class="ticker-track">${row}${row}</div></div>`;
}

function renderDescription(text) {
  return String(text || '').split(/\n{2,}/).map((block) => {
    const lines = block.split('\n');
    if (lines.every((line) => line.startsWith('› '))) {
      return `<ul class="feature-list">${lines.map((line) => `<li>${esc(line.slice(2))}</li>`).join('')}</ul>`;
    }
    return `<p>${esc(block)}</p>`;
  }).join('');
}

const db = new DatabaseSync(path.join(root, 'data', 'market.db'));
const products = db.prepare("SELECT * FROM products WHERE status = 'live' ORDER BY id").all();
const planRows = db.prepare('SELECT * FROM plans ORDER BY product_id, position, price_cents').all();
const plansBy = new Map();
for (const plan of planRows) {
  if (!plansBy.has(plan.product_id)) plansBy.set(plan.product_id, []);
  plansBy.get(plan.product_id).push(plan);
}
for (const product of products) {
  const plans = plansBy.get(product.id) || [];
  product.plans = plans;
  product.min_price = plans[0]?.price_cents ?? 0;
}

const games = [...new Set(products.map((p) => p.game).filter(Boolean))];
const featured = products.filter((p) => p.featured).concat(products.filter((p) => !p.featured));
const orderCount = db.prepare('SELECT COUNT(*) AS n FROM orders').get().n;
const delivered = db.prepare("SELECT COUNT(*) AS n FROM order_items WHERE status = 'delivered'").get().n;

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'browse'), { recursive: true });
fs.mkdirSync(path.join(out, 'vault'), { recursive: true });

// ---- home ----
const homeBody = `
<section class="ehero">
  <div class="ehero-field" aria-hidden="true">
    <div class="ehero-blob b1"></div><div class="ehero-blob b2"></div><div class="ehero-blob b3"></div>
    <canvas id="hero-canvas"></canvas>
    <img class="ehero-art" src="${url('/assets/edner/hero.webp')}" alt="" />
    <div class="ehero-fade"></div>
  </div>
  <div class="shell ehero-inner">
    <a class="ehero-pill" href="${INVITE}" target="_blank" rel="noopener">${icon('shield', 13)} <span>Owner-run · instant key delivery</span></a>
    <h1><span>High quality builds.</span><br /><b>Built for every game.</b></h1>
    <p>Premium game enhancements for the titles you actually play - built, tested and supported by one owner. Keys land in the Discord the moment payment clears.</p>
    <div class="ehero-cta">
      <a class="btn btn-primary btn-lg" href="${url('/browse/')}">${icon('cart', 18)} Browse builds</a>
      <a class="btn btn-ghost btn-lg" href="${INVITE}" target="_blank" rel="noopener">${icon('discord', 17)} Join Community</a>
    </div>
    <div class="ehero-stats">
      <div><b>${products.length}</b><span>live listings</span></div>
      <div><b>${orderCount}</b><span>orders tracked</span></div>
      <div><b>${delivered}</b><span>keys delivered</span></div>
      <div><b>${games.length}</b><span>games covered</span></div>
    </div>
  </div>
</section>
${ticker()}
<section class="esection" id="products">
  <div class="es-head">
    <span class="es-pill">${icon('bolt', 12)} Best sellers</span>
    <h2>Trending builds</h2>
    <p>Our best-selling game builds, tested and trusted across the market.</p>
  </div>
  <div class="pgrid">${featured.slice(0, 6).map((p) => card(p, p.min_price)).join('')}</div>
</section>
<section class="esection esection--line">
  <div class="es-head"><h2>Why Borealis?</h2><p>One owner, one bench, every build checked before it ships.</p></div>
  <div class="why-grid">
    <article class="why-card why-card--wide" data-reveal>
      <img class="why-art" src="${url('/assets/edner/products/fn-private-box.webp')}" alt="" loading="lazy" />
      <div class="why-copy">
        <span class="es-pill">${icon('clock', 12)} Instant delivery</span>
        <h3>Paid at 2am, playing by 2:05.</h3>
        <p>Stock keys are issued in the Discord ticket the moment payment clears. No queues, no waiting for a seller to wake up.</p>
      </div>
    </article>
    <article class="why-card" data-reveal><span class="why-ico">${icon('shield', 20)}</span><h3>Owner-published</h3><p>No resellers, no resold keys. Every listing is written, built and supported by Borealis.</p></article>
    <article class="why-card" data-reveal><span class="why-ico">${icon('bolt', 20)}</span><h3>Patch-proof keys</h3><p>When a game updates and a build breaks, the refreshed build lands with your key.</p></article>
  </div>
</section>
<section class="cta-band">
  <div><span class="es-pill">${icon('users', 12)} One owner, one bench</span><h2>Built, tested, shipped.</h2><p>Every build in the market is published by Borealis and supported in the Discord. No third-party stores, no dead links.</p></div>
  <a class="btn btn-primary btn-lg" href="${url('/browse/')}">Browse the market ${icon('arrow', 17)}</a>
</section>
<section class="esection esection--line" id="faq">
  <div class="faq-block">
    <div class="es-head"><h2>FAQ</h2><p>Common questions about delivery, updates and refunds.</p></div>
    <div class="faq-list">${FAQ.map(([q, a]) => `<details class="faq-item"><summary>${esc(q)}${icon('plus', 18)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
  </div>
</section>
<section class="esection esection--line">
  <div class="es-head"><span class="es-pill">${icon('tag', 12)} Fresh stock</span><h2>New in the market</h2><p>The latest drops, straight off the bench.</p></div>
  <div class="pgrid">${products.slice(-6).reverse().map((p) => card(p, p.min_price)).join('')}</div>
</section>`;

fs.writeFileSync(path.join(out, 'index.html'), page({ body: homeBody }));

// ---- browse ----
const browseBody = `
<section class="page-head">
  <span class="eyebrow">The market</span>
  <h1>Find your next edge</h1>
  <p>${products.length} live ${products.length === 1 ? 'listing' : 'listings'}.</p>
</section>
<section class="filters" data-filters>
  <div class="filter-row">
    <div class="filter-right">
      <div class="select-wrap">
        <select data-static-sort aria-label="Sort">
          <option value="">Sort: popular</option>
          <option value="newest">Sort: newest</option>
          <option value="price_asc">Sort: price low</option>
          <option value="price_desc">Sort: price high</option>
        </select>
      </div>
      <div class="select-wrap">
        <input data-static-search type="search" placeholder="Search builds" aria-label="Search builds" />
      </div>
    </div>
  </div>
  <div class="game-row">
    <a class="game-chip on" href="${url('/browse/')}" data-game-chip="">Every game</a>
    ${games.map((g) => `<a class="game-chip" href="${url(`/browse/?game=${g}`)}" data-game-chip="${g}">${esc(GAME_LABEL[g] || g)}</a>`).join('')}
  </div>
</section>
<div class="grid cards browse-grid" data-static-grid>
  ${products.map((p) => card(p, p.min_price)).join('')}
</div>
<div class="empty slim" data-static-empty hidden><p>Nothing matches that yet. Clear the filter or ask in the Discord - requests go on the bench.</p></div>`;

fs.writeFileSync(path.join(out, 'browse', 'index.html'), page({ title: 'Marketplace', active: 'browse', body: browseBody }));

// ---- vault ----
const vaultBody = `
<section class="page-head">
  <span class="eyebrow">The vault</span>
  <h1>Cracks and jailbreaks</h1>
  <p>Cracks and jailbreak kits live here, kept separate from the game market. The next drop lands on the bench soon.</p>
</section>
<div class="cat-grid cat-grid--vault">
  <a class="cat-card" href="${url('/vault/#cracks')}" data-reveal>
    <span class="cat-card-top"><span class="cat-card-ico">${icon('lock', 21)}</span><span class="cat-card-action">${icon('arrow', 15)}</span></span>
    <span class="cat-card-copy"><b>Cracks</b><small>0 items</small></span>
  </a>
  <a class="cat-card" href="${url('/vault/#jailbreaks')}" data-reveal>
    <span class="cat-card-top"><span class="cat-card-ico">${icon('box', 21)}</span><span class="cat-card-action">${icon('arrow', 15)}</span></span>
    <span class="cat-card-copy"><b>Jailbreaks</b><small>0 items</small></span>
  </a>
</div>
<section class="section vault-section" id="cracks">
  <div class="section-head"><div><span class="eyebrow">0 drops</span><h2>Cracks</h2></div><a class="link-arrow" href="${INVITE}" target="_blank" rel="noopener">Request a drop ${icon('arrow', 15)}</a></div>
  <div class="empty slim"><p>No cracks live yet. Ask in the Discord and it goes on the bench.</p></div>
</section>
<section class="section vault-section" id="jailbreaks">
  <div class="section-head"><div><span class="eyebrow">0 drops</span><h2>Jailbreaks</h2></div><a class="link-arrow" href="${INVITE}" target="_blank" rel="noopener">Request a drop ${icon('arrow', 15)}</a></div>
  <div class="empty slim"><p>No jailbreaks live yet. Ask in the Discord and it goes on the bench.</p></div>
</section>`;

fs.writeFileSync(path.join(out, 'vault', 'index.html'), page({ title: 'The vault', active: 'vault', body: vaultBody }));

// ---- products ----
for (const product of products) {
  const plans = product.plans;
  const lowest = plans[0]?.price_cents ?? 0;
  const related = products.filter((p) => p.id !== product.id && (p.game === product.game || p.category === product.category)).slice(0, 3);
  const planMarkup = plans.map((plan, index) => `<label class="plan ${index === 0 ? 'checked' : ''}" data-price="${plan.price_cents}">
      <input type="radio" name="plan" value="${plan.id}" ${index === 0 ? 'checked' : ''} />
      <span class="plan-body"><b>${esc(plan.label)}</b><i>${plan.days} ${plan.days === 1 ? 'day' : 'days'}</i></span>
      <span class="plan-price">${money(plan.price_cents)}</span>
    </label>`).join('');
  const body = `
<div class="crumbs"><a href="${url('/browse/')}">Marketplace</a><span>/</span><a href="${url(`/browse/?cat=${product.category}`)}">${esc(CAT_LABEL[product.category] || product.category)}</a><span>/</span><b>${esc(product.name)}</b></div>
<section class="product">
  <div class="product-main">
    <div class="product-hero" data-tilt>
      <img src="${url(`/assets/${product.cover}`)}" alt="${esc(product.name)}" />
      <div class="product-hero-glow"></div>
      <div class="product-badges">
        <span class="chip tone-cyan">${esc(CAT_LABEL[product.category] || product.category)}</span>
        ${product.game ? `<span class="chip">${esc(GAME_LABEL[product.game] || product.game)}</span>` : ''}
        ${product.featured ? '<span class="chip tone-violet">Featured</span>' : ''}
      </div>
    </div>
    <div class="product-copy">
      <h1>${esc(product.name)}</h1>
      <p class="product-tagline">${esc(product.tagline)}</p>
      <div class="product-meta-row"><span>Instant delivery</span><span class="dot-sep">·</span><span>Updated in the Discord</span></div>
      <div class="prose">${renderDescription(product.description)}</div>
    </div>
  </div>
  <aside class="buy-box">
    <div class="seller-mini">
      <img class="avatar" src="${url('/assets/logo.png')}" alt="" width="40" height="40" />
      <div><b>Borealis</b><span>Published by the owner ${icon('shield', 12)}</span></div>
    </div>
    <div class="plan-label">Pick a key length</div>
    <div class="plans">${planMarkup}</div>
    <div class="buy-total"><span>Selected</span><b data-buy-total>${money(lowest)}</b></div>
    <a class="btn btn-primary btn-block" href="${INVITE}" target="_blank" rel="noopener">${icon('discord', 17)} Get this key</a>
    <p class="fine">Open a ticket in the Discord with the listing name and the key length; the owner confirms payment and issues the key.</p>
    <ul class="assurance">
      <li>${icon('bolt', 15)} Instant key delivery after payment</li>
      <li>${icon('shield', 15)} Built against the current game patch</li>
      <li>${icon('discord', 15)} Support ticket in the Discord</li>
    </ul>
  </aside>
</section>
<section class="section">
  <div class="section-head"><div><span class="eyebrow">Same bench</span><h2>More like this</h2></div></div>
  <div class="grid cards">${related.map((item) => card(item, item.min_price)).join('')}</div>
</section>`;
  fs.mkdirSync(path.join(out, 'p', product.slug), { recursive: true });
  fs.writeFileSync(path.join(out, 'p', product.slug, 'index.html'), page({ title: product.name, body }));
}

// ---- assets ----
fs.cpSync(path.join(root, 'public', 'assets'), path.join(out, 'assets'), { recursive: true });
fs.mkdirSync(path.join(out, 'assets', 'css'), { recursive: true });
fs.mkdirSync(path.join(out, 'assets', 'js'), { recursive: true });
const css = fs.readFileSync(path.join(root, 'public', 'css', 'app.css'), 'utf8')
  .replaceAll("url('/assets/", `url('${BASE}/assets/`);
fs.writeFileSync(path.join(out, 'assets', 'css', 'app.css'), css);
fs.copyFileSync(path.join(root, 'public', 'js', 'app.js'), path.join(out, 'assets', 'js', 'app.js'));

const staticJs = `(() => {
  const grid = document.querySelector('[data-static-grid]');
  if (!grid) return;
  const cards = [...grid.children];
  const empty = document.querySelector('[data-static-empty]');
  const search = document.querySelector('[data-static-search]');
  const sort = document.querySelector('[data-static-sort]');
  const chips = [...document.querySelectorAll('[data-game-chip]')];
  const params = new URLSearchParams(location.search);
  let game = params.get('game') || '';
  let cat = params.get('cat') || '';
  const chip = (key) => chips.find((c) => (c.dataset.gameChip || '') === key);
  const select = (key) => chips.forEach((c) => c.classList.toggle('on', c === chip(key)));
  const apply = () => {
    const q = (search?.value || '').trim().toLowerCase();
    let shown = 0;
    for (const node of cards) {
      const matchGame = !game || node.dataset.game === game;
      const matchCat = !cat || node.dataset.cat === cat;
      const matchText = !q || node.querySelector('.pcard-name')?.textContent.toLowerCase().includes(q);
      const on = matchGame && matchCat && matchText;
      node.style.display = on ? '' : 'none';
      if (on) shown += 1;
    }
    if (empty) empty.hidden = shown !== 0;
  };
  chips.forEach((c) => c.addEventListener('click', (event) => {
    event.preventDefault();
    game = c.dataset.gameChip || '';
    cat = '';
    select(game);
    history.replaceState(null, '', game ? '?game=' + game : location.pathname);
    apply();
  }));
  search?.addEventListener('input', apply);
  sort?.addEventListener('change', () => {
    const mode = sort.value;
    const key = (node) => Number(mode === 'price_asc' || mode === 'price_desc' ? node.dataset.price : node.dataset.newest);
    const dir = mode === 'price_desc' || mode === 'newest' ? -1 : 1;
    cards.sort((a, b) => (key(a) - key(b)) * dir);
    cards.forEach((node) => grid.appendChild(node));
  });
  select(game);
  apply();
})();
`;
fs.writeFileSync(path.join(out, 'assets', 'js', 'static.js'), staticJs);
fs.writeFileSync(path.join(out, '.nojekyll'), '');

console.log(`[pages] ${products.length} products -> docs/`);
