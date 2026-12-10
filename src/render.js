import { html, raw, money, timeAgo, initials, esc } from './util.js';
import { isAdmin } from './auth.js';

export const CATEGORIES = [
  { key: 'cheats', label: 'Cheats' },
  { key: 'cracks', label: 'Cracks' },
  { key: 'jailbreaks', label: 'Jailbreaks' },
  { key: 'tools', label: 'Tools' },
];

export const GAMES = [
  { key: 'fortnite', label: 'Fortnite' },
  { key: 'r6', label: 'Rainbow Six' },
  { key: 'cs2', label: 'CS2' },
  { key: 'eft', label: 'Escape from Tarkov' },
  { key: 'cod', label: 'Call of Duty' },
  { key: 'rust', label: 'Rust' },
  { key: 'roblox', label: 'Roblox' },
  { key: 'destiny2', label: 'Destiny 2' },
  { key: 'lol', label: 'League of Legends' },
  { key: 'rivals', label: 'Marvel Rivals' },
];

export const COVERS = [
  'edner/products/fn-private-box.webp',
  'edner/products/r6-crusader-box.webp',
  'edner/products/arc-private-box.webp',
  'edner/products/rob-run-private-box.webp',
  'edner/products/rob-run-full-box.webp',
  'edner/products/cod-sentinel-box.webp',
  'edner/products/eft-lens-box.webp',
  'edner/products/fivem-suite-box.webp',
  'edner/products/rust-precision-box.webp',
  'edner/products/cracks-box.jpg',
  'edner/products/jailbreak-box.jpg',
  'edner/products/tools-box.jpg',
  ...GAMES.map((game) => `games/${game.key}.png`),
  'logo.png',
];

const CAT_ICON = {
  cheats: 'bolt',
  cracks: 'key',
  jailbreaks: 'logout',
  tools: 'settings',
};

const FAQ = [
  ['How fast are keys delivered?', 'Stock keys are issued on the order page within minutes of payment clearing. Custom builds are filled in the Discord ticket attached to the order, usually inside the hour.'],
  ['What happens when a game patches?', 'Every build in the market is covered. When a patch breaks a loader, the updated build is pushed to your order page and the Discord.'],
  ['Is my hardware safe?', 'Cheats run with HWID protection where the build supports it, and every tool is tested on a clean Windows 11 image before it is published.'],
  ['Can I get a refund?', 'If a key will not load and support cannot fix it inside 48 hours, the order is refunded in full. Change of mind is handled case by case in a ticket.'],
  ['Who publishes the listings?', 'One owner, one bench. Every listing is published, tested and supported by Borealis - there are no third-party sellers in the store.'],
];

const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.map((item) => [item.key, item.label]));
const GAME_LABEL = Object.fromEntries(GAMES.map((item) => [item.key, item.label]));

export const categoryLabel = (key) => CATEGORY_LABEL[key] ?? key;
export const gameLabel = (key) => GAME_LABEL[key] ?? key;

const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  cart: '<path d="M4 5h2l2.2 10.2a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.6L21 8H7"/><circle cx="10.5" cy="20" r="1.2"/><circle cx="18.5" cy="20" r="1.2"/>',
  heart: '<path d="M12 20s-7-4.4-9.3-8A5.2 5.2 0 0 1 12 6.5 5.2 5.2 0 0 1 21.3 12C19 15.6 12 20 12 20Z"/>',
  bolt: '<path d="M13 2 4.5 13.5H11L9.8 22 19 10.5h-6.6L13 2Z"/>',
  shield: '<path d="M12 3 4.5 6v6c0 4.4 3.1 7.6 7.5 9 4.4-1.4 7.5-4.6 7.5-9V6L12 3Z"/><path d="m9 12 2 2 4-4.5"/>',
  users: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 20a5.5 5.5 0 0 1 11 0"/><path d="M16 5.6a3.2 3.2 0 0 1 0 5.9"/><path d="M17.6 14.5a5.5 5.5 0 0 1 3 5"/>',
  tag: '<path d="m20.6 13.3-7.3 7.3a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.5a2 2 0 0 1 0 2.8Z"/><circle cx="8" cy="8" r="1.4"/>',
  grid: '<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1"/><rect x="14" y="14" width="6.5" height="6.5" rx="1"/>',
  box: '<path d="M12 2.8 20 7v10l-8 4.2L4 17V7l8-4.2Z"/><path d="M4 7l8 4.2L20 7"/><path d="M12 11.2V21"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.14-1.4l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2.4-1.4L13.8 3h-3.6l-.36 2.3a7 7 0 0 0-2.4 1.4l-2.3-1-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .48.05.94.14 1.4l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2.4 1.4l.36 2.3h3.6l.36-2.3a7 7 0 0 0 2.4-1.4l2.3 1 2-3.4-2-1.5c.09-.46.14-.92.14-1.4Z"/>',
  check: '<path d="m4.5 12.5 5 5 10-11"/>',
  x: '<path d="m6 6 12 12"/><path d="m18 6-12 12"/>',
  discord: '<path d="M8.2 6.8A13 13 0 0 1 12 6.3c1.3 0 2.6.2 3.8.5 2.1 1 3.6 3.7 4 8.4a12 12 0 0 1-3.9 2 9 9 0 0 1-.8-1.4 8.6 8.6 0 0 0 1.5-.8 9.2 9.2 0 0 1-8.6 0c.5.3 1 .6 1.5.8-.2.5-.5 1-.8 1.4a12 12 0 0 1-3.9-2c.4-4.7 1.9-7.4 4-8.4Z"/><circle cx="9.5" cy="12.3" r="1"/><circle cx="14.5" cy="12.3" r="1"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6-5.4-3-5.4 3 1.1-6L3.2 9.4l6.1-.8L12 3Z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  key: '<circle cx="8" cy="15" r="4.2"/><path d="m11.2 12 8-8"/><path d="m16 7 2 2"/><path d="m13.5 9.5 2 2"/>',
  logout: '<path d="M9 4H5.5A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20H9"/><path d="M14 8l4 4-4 4"/><path d="M8 12h10"/>',
  plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
};

export function icon(name, size = 18) {
  return raw(
    `<svg class="ico" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`
  );
}

const invite = () => process.env.DISCORD_INVITE || 'https://discord.gg/JPTYFhuHA8';

export function avatar(user, size = 36) {
  if (user?.avatar) {
    return html`<img class="avatar" src="${user.avatar}" alt="" width="${size}" height="${size}" loading="lazy" />`;
  }
  return html`<span class="avatar avatar-fallback" style="width:${size}px;height:${size}px;font-size:${Math.max(11, size * 0.34)}px">${initials(user?.display_name || user?.username || 'Borealis')}</span>`;
}

function statusChip(status) {
  const map = {
    pending: ['Pending', 'amber'],
    paid: ['Paid', 'cyan'],
    delivered: ['Delivered', 'green'],
    refunded: ['Refunded', 'red'],
  };
  const [label, tone] = map[status] ?? [status, 'slate'];
  return html`<span class="chip tone-${tone}">${label}</span>`;
}

export function productCard(product, { wishlist = false, wishIds = [] } = {}) {
  const inList = wishIds.includes(product.id);
  return html`<a class="pcard card" href="/p/${product.slug}" data-reveal data-tilt>
    <img class="pcard-bg" src="/assets/${product.cover}" alt="" aria-hidden="true" loading="lazy" decoding="async" />
    <img class="pcard-img" src="/assets/${product.cover}" alt="${product.name}" loading="lazy" decoding="async" />
    <span class="pcard-shade" aria-hidden="true"></span>
    ${product.featured ? html`<span class="pcard-ribbon">Popular</span>` : ''}
    ${wishlist
      ? html`<form class="wish-form" method="post" action="/wishlist/${product.id}" data-wish="${product.id}">
          <input type="hidden" name="csrf" value="${product.csrf || ''}" />
          <button class="wish-btn ${inList ? 'on' : ''}" type="submit" aria-label="Save to wishlist">${icon('heart', 17)}</button>
        </form>`
      : ''}
    <span class="pcard-foot">
      <span class="pcard-price"><small>from</small><b>${money(product.min_price)}</b></span>
      <span class="pcard-explore">Explore ${icon('arrow', 14)}</span>
    </span>
    <h3 class="pcard-name">${product.name}</h3>
  </a>`;
}

function nav(ctx, active) {
  const user = ctx.user;
  const cartCount = ctx.cart?.length ?? 0;
  return html`<header class="site-head" data-nav>
    <div class="shell head-inner">
      <a class="brand" href="/" aria-label="Borealis home">
        <img src="/assets/logo.png" alt="" width="34" height="34" />
        <span class="brand-word">Borealis</span>
        <i class="brand-dot"></i>
      </a>
      <nav class="main-nav" aria-label="Main">
        <a href="/browse" class="${active === 'browse' ? 'on' : ''}">Marketplace</a>
        <a href="/vault" class="${active === 'vault' ? 'on' : ''}">Vault</a>
        <a href="/#faq">FAQ</a>
        <a href="${invite()}" target="_blank" rel="noopener">Discord</a>
      </nav>
      <form class="search" action="/browse" method="get" role="search">
        ${icon('search', 16)}
        <input name="q" type="search" placeholder="Search the marketplace" value="${ctx.query || ''}" />
        <kbd>/</kbd>
      </form>
      <div class="head-actions">
        <a class="icon-btn" href="/wishlist" aria-label="Wishlist" title="Wishlist">${icon('heart', 18)}</a>
        <a class="icon-btn cart-link" href="/cart" aria-label="Cart" title="Cart">
          ${icon('cart', 18)}
          ${cartCount ? html`<span class="dot-count">${cartCount}</span>` : ''}
        </a>
        <a class="discord-pill" href="${invite()}" target="_blank" rel="noopener">${icon('discord', 16)}<span>Discord</span></a>
        ${user
          ? html`<details class="user-menu">
              <summary>${avatar(user, 32)}</summary>
              <div class="menu">
                <span class="menu-head">${user.display_name || user.username}<i>@${user.handle}</i></span>
                <a href="/library">Orders</a>
                <a href="/wishlist">Wishlist</a>
                ${isAdmin(user) ? html`<a href="/dashboard">Publisher</a><a href="/admin">Admin</a>` : ''}
                <form method="post" action="/logout">
                  <input type="hidden" name="csrf" value="${ctx.csrf || ''}" />
                  <button type="submit">Sign out</button>
                </form>
              </div>
            </details>`
          : html`<a class="btn btn-ghost btn-sm" href="/login">Sign in</a>`}
        <button class="burger" type="button" data-burger aria-label="Menu">${icon('grid', 18)}</button>
      </div>
    </div>
    <div class="mobile-drawer" data-drawer>
      <a href="/browse">Marketplace</a>
      <a href="/vault">Vault</a>
      <a href="/wishlist">Wishlist</a>
      <a href="/cart">Cart${cartCount ? ` (${cartCount})` : ''}</a>
      ${user ? html`<a href="/library">Orders</a>${isAdmin(user) ? html`<a href="/dashboard">Publisher</a>` : ''}` : html`<a href="/login">Sign in</a>`}
      <a href="${invite()}" target="_blank" rel="noopener">Discord</a>
    </div>
  </header>`;
}

export function layout({ title, body, ctx, active = '', wide = false, flash = '' }) {
  const banner = flash || ctx?.flash || '';
  return html`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#05050c" />
  <meta name="description" content="Borealis - game cheats, tools, cracks and jailbreak kits, published and supported by one owner." />
  <title>${title ? `${title} · Borealis` : 'Borealis — the marketplace that ships'}</title>
  <link rel="icon" href="/assets/logo.png" />
  <link rel="preload" href="/assets/edner/fonts/plus-jakarta-sans-latin.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="stylesheet" href="/css/app.css" />
</head>
<body data-flash="${banner}">
  <div class="bg-layer" aria-hidden="true">
    <div class="grid-field"></div>
    <div class="glow g1"></div>
    <div class="glow g2"></div>
    <div class="glow g3"></div>
    <div class="grain"></div>
  </div>
  <div class="spot" id="spot" aria-hidden="true"></div>
  ${nav(ctx, active)}
  <main class="${wide ? 'shell wide' : 'shell'}">${body}</main>
  ${footer()}
  ${trustBar()}
  <div class="toast" data-toast></div>
  <script src="/js/app.js" defer></script>
</body>
</html>`;
}

function footer() {
  return html`<footer class="site-foot">
    <div class="shell foot-grid">
      <div class="foot-brand">
        <a class="brand" href="/"><img src="/assets/logo.png" alt="" width="32" height="32" /><span class="brand-word">Borealis</span></a>
        <p>Premium game enhancements, cracks, jailbreak kits and tools - developed, tested and licensed by one owner. Every key is hand-checked before it ships.</p>
        <a class="discord-widget" href="${invite()}" target="_blank" rel="noopener">
          <span class="dw-icon">${icon('discord', 22)}</span>
          <span class="dw-copy"><b>Join the Discord</b><i><span class="dw-live"></span> support online</i></span>
          <span class="dw-join">Join</span>
        </a>
      </div>
      <div class="foot-col">
        <b>Products</b>
        <a href="/browse?cat=cheats">Game cheats</a>
        <a href="/browse?cat=tools">Tools</a>
        <a href="/vault">Vault - cracks</a>
        <a href="/vault#jailbreaks">Jailbreaks</a>
      </div>
      <div class="foot-col">
        <b>Account</b>
        <a href="/library">Orders</a>
        <a href="/wishlist">Wishlist</a>
        <a href="/cart">Cart</a>
        <a href="/login">Sign in</a>
      </div>
      <div class="foot-col">
        <b>Support</b>
        <a href="${invite()}" target="_blank" rel="noopener">Ticket server</a>
        <a href="/#faq">FAQ</a>
        <a href="/browse">All products</a>
        <a href="/vault">The vault</a>
      </div>
    </div>
    <div class="shell foot-base">
      <div class="foot-links">
        <a href="${invite()}" target="_blank" rel="noopener">Support</a>
        <a href="/#faq">FAQ</a>
        <a href="/vault">Vault</a>
        <a href="/browse">Marketplace</a>
      </div>
      <div class="foot-pay">
        <img src="/assets/edner/pm/visa-alt.svg" alt="Visa" height="20" />
        <img src="/assets/edner/pm/mastercard.svg" alt="Mastercard" height="20" />
        <img src="/assets/edner/pm/apple-pay.svg" alt="Apple Pay" height="20" />
        <img src="/assets/edner/pm/google-pay-alt.svg" alt="Google Pay" height="20" />
        <img src="/assets/edner/pm/crypto.svg" alt="Crypto" height="20" />
      </div>
    </div>
    <div class="shell foot-status-row">
      <span class="foot-status"><i></i> All systems operational</span>
      <span>© ${new Date().getFullYear()} Borealis.</span>
    </div>
  </footer>`;
}

function trustBar() {
  return html`<div class="trust-bar">
    <span>${icon('shield', 14)} Encrypted checkout</span>
    <span>${icon('bolt', 14)} Instant delivery</span>
    <span>${icon('star', 14)} 24/7 support</span>
  </div>`;
}

function ticker() {
  const items = ['Undetected builds', 'Instant delivery', 'Owner-published', 'Ticket support 24/7', 'Tested on clean Windows'];
  const row = items.map((item) => html`<span>${item} <i>✦</i></span>`);
  return html`<div class="ticker" aria-hidden="true"><div class="ticker-track">${row}${row}</div></div>`;
}

function pageHead(kicker, title, sub = '') {
  return html`<section class="page-head">
    <span class="eyebrow">${kicker}</span>
    <h1>${title}</h1>
    ${sub ? html`<p>${sub}</p>` : ''}
  </section>`;
}

function catCard(cat, count) {
  return html`<a class="cat-card" href="/vault#${cat.key}" data-reveal>
    <span class="cat-card-top">
      <span class="cat-card-ico">${icon(CAT_ICON[cat.key] || 'box', 21)}</span>
      <span class="cat-card-action" aria-hidden="true">${icon('arrow', 15)}</span>
    </span>
    <span class="cat-card-copy"><b>${cat.label}</b><small>${count} ${count === 1 ? 'item' : 'items'}</small></span>
  </a>`;
}

export function homePage(data, ctx) {
  const { featured, newest, stats } = data;
  return layout({
    title: '',
    ctx,
    active: '',
    wide: true,
    body: html`
    <section class="ehero">
      <div class="ehero-field" aria-hidden="true">
        <div class="ehero-blob b1"></div>
        <div class="ehero-blob b2"></div>
        <div class="ehero-blob b3"></div>
        <canvas id="hero-canvas"></canvas>
        <img class="ehero-art" src="/assets/edner/hero.webp" alt="" />
        <div class="ehero-fade"></div>
      </div>
      <div class="shell ehero-inner">
        <a class="ehero-pill" href="${invite()}" target="_blank" rel="noopener">
          ${icon('shield', 13)} <span>Owner-run · instant key delivery</span>
        </a>
        <h1><span>High quality builds.</span><br /><b>Built for every game.</b></h1>
        <p>Premium game enhancements for the titles you actually play - built, tested and supported by one owner. Keys land in your library the moment payment clears.</p>
        <div class="ehero-cta">
          <a class="btn btn-primary btn-lg" href="/browse">${icon('cart', 18)} Browse builds</a>
          <a class="btn btn-ghost btn-lg" href="${invite()}" target="_blank" rel="noopener">${icon('discord', 17)} Join Community</a>
        </div>
        <div class="ehero-stats">
          <div><b data-count="${stats.products}">${stats.products}</b><span>live listings</span></div>
          <div><b data-count="${stats.orders}">${stats.orders}</b><span>orders tracked</span></div>
          <div><b data-count="${stats.delivered}">${stats.delivered}</b><span>keys delivered</span></div>
          <div><b data-count="${stats.games}">${stats.games}</b><span>games covered</span></div>
        </div>
      </div>
    </section>
    ${ticker()}
    <section class="esection" id="products">
      <div class="es-head">
        <span class="es-pill">${icon('bolt', 12)} Best sellers</span>
        <h2>Trending builds</h2>
        <p>Our best-selling game builds, tested and trusted across the market.</p>
        <div class="chip-row">
          ${CATEGORIES.filter((cat) => data.counts[cat.key]).map((cat) => html`<a class="filter-chip" href="/browse?cat=${cat.key}">${cat.label}</a>`)}
        </div>
      </div>
      <div class="pgrid">${featured.map((product) => productCard(product, { wishlist: Boolean(ctx.user), wishIds: data.wishIds }))}</div>
    </section>
    <section class="esection esection--line">
      <div class="es-head">
        <h2>Why Borealis?</h2>
        <p>One owner, one bench, every build checked before it ships.</p>
      </div>
      <div class="why-grid">
        <article class="why-card why-card--wide" data-reveal>
          <img class="why-art" src="/assets/edner/products/fn-private-box.webp" alt="" loading="lazy" />
          <div class="why-copy">
            <span class="es-pill">${icon('clock', 12)} Instant delivery</span>
            <h3>Paid at 2am, playing by 2:05.</h3>
            <p>Stock keys are issued on the order page the moment payment clears. No queues, no waiting for a seller to wake up.</p>
          </div>
        </article>
        <article class="why-card" data-reveal>
          <span class="why-ico">${icon('shield', 20)}</span>
          <h3>Owner-published</h3>
          <p>No resellers, no resold keys. Every listing is written, built and supported by Borealis.</p>
        </article>
        <article class="why-card" data-reveal>
          <span class="why-ico">${icon('bolt', 20)}</span>
          <h3>Patch-proof keys</h3>
          <p>When a game updates and a build breaks, the refreshed build lands on your order page.</p>
        </article>
      </div>
    </section>
    <section class="cta-band">
      <div>
        <span class="es-pill">${icon('users', 12)} One owner, one bench</span>
        <h2>Built, tested, shipped.</h2>
        <p>Every build in the market is published by Borealis and supported in the Discord. No third-party stores, no dead links.</p>
      </div>
      <a class="btn btn-primary btn-lg" href="/browse">Browse the market ${icon('arrow', 17)}</a>
    </section>
    <section class="esection esection--line" id="faq">
      <div class="faq-block">
        <div class="es-head">
          <h2>FAQ</h2>
          <p>Common questions about delivery, updates and refunds.</p>
        </div>
        <div class="faq-list">
          ${FAQ.map(([question, answer]) => html`<details class="faq-item">
            <summary>${question}${icon('plus', 18)}</summary>
            <p>${answer}</p>
          </details>`)}
        </div>
      </div>
    </section>
    <section class="esection esection--line">
      <div class="es-head">
        <span class="es-pill">${icon('tag', 12)} Fresh stock</span>
        <h2>New in the market</h2>
        <p>The latest drops, straight off the bench.</p>
      </div>
      <div class="pgrid">${newest.slice(0, 6).map((product) => productCard(product, { wishlist: Boolean(ctx.user), wishIds: data.wishIds }))}</div>
    </section>`,
  });
}

function filterBar(query, counts, games) {
  const cats = [{ key: '', label: 'All' }, ...CATEGORIES.filter((cat) => counts[cat.key])];
  return html`<section class="filters" data-filters>
    <div class="filter-row">
      <div class="pill-row">
        ${cats.map((cat) => html`<a class="pill ${query.cat === cat.key ? 'on' : ''}" href="/browse${qs({ q: query.q, cat: cat.key, game: query.game, sort: query.sort })}">${cat.label}${cat.key ? html` <i>${counts[cat.key] ?? 0}</i>` : ''}</a>`)}
      </div>
      <div class="filter-right">
        <div class="select-wrap">
          <select data-nav-select aria-label="Sort">
            <option value="" ${!query.sort ? 'selected' : ''}>Sort: popular</option>
            <option value="newest" ${query.sort === 'newest' ? 'selected' : ''}>Sort: newest</option>
            <option value="price_asc" ${query.sort === 'price_asc' ? 'selected' : ''}>Sort: price low</option>
            <option value="price_desc" ${query.sort === 'price_desc' ? 'selected' : ''}>Sort: price high</option>
          </select>
        </div>
      </div>
    </div>
    <div class="game-row">
      <a class="game-chip ${!query.game ? 'on' : ''}" href="/browse${qs({ q: query.q, cat: query.cat, sort: query.sort })}">Every game</a>
      ${games.map((game) => html`<a class="game-chip ${query.game === game.key ? 'on' : ''}" href="/browse${qs({ q: query.q, cat: query.cat, game: game.key, sort: query.sort })}">${game.label}</a>`)}
    </div>
  </section>`;
}

function qs(params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, value);
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

export function browsePage(data, ctx) {
  const { products, query, counts, games, total } = data;
  return layout({
    title: 'Marketplace',
    ctx,
    active: 'browse',
    wide: true,
    body: html`
    ${pageHead('The market', 'Find your next edge', `${total} live ${total === 1 ? 'listing' : 'listings'}${query.q ? ` matching “${query.q}”` : ''}.`)}
    ${filterBar(query, counts, games)}
    ${products.length
      ? html`<div class="grid cards browse-grid">${products.map((product) => productCard(product, { wishlist: Boolean(ctx.user), wishIds: data.wishIds }))}</div>`
      : html`<div class="empty">
          <span class="empty-ico">${icon('search', 26)}</span>
          <h3>Nothing matches that yet</h3>
          <p>Try a different game, clear the filters, or ask in the Discord - requests go on the bench.</p>
          <a class="btn btn-ghost" href="/browse">Clear filters</a>
        </div>`}`,
  });
}

export function vaultPage(data, ctx) {
  const { groups, counts, total } = data;
  const shelves = groups.filter((group) => group.key === 'cracks' || group.key === 'jailbreaks');
  return layout({
    title: 'The vault',
    ctx,
    active: 'vault',
    wide: true,
    body: html`
    ${pageHead('The vault', 'Cracks and jailbreaks', total
      ? `${total} live ${total === 1 ? 'drop' : 'drops'} in the vault - cracks and jailbreak kits, kept separate from the game market.`
      : 'Cracks and jailbreak kits live here, kept separate from the game market. The next drop lands on the bench soon.')}
    <div class="cat-grid cat-grid--vault">
      ${shelves.map((cat) => catCard(cat, counts[cat.key] ?? 0))}
    </div>
    ${shelves.map((group) => html`<section class="section vault-section" id="${group.key}">
      <div class="section-head">
        <div><span class="eyebrow">${group.products.length} ${group.products.length === 1 ? 'drop' : 'drops'}</span><h2>${group.label}</h2></div>
        <a class="link-arrow" href="${invite()}" target="_blank" rel="noopener">Request a drop ${icon('arrow', 15)}</a>
      </div>
      ${group.products.length
        ? html`<div class="pgrid">${group.products.map((product) => productCard(product, { wishlist: Boolean(ctx.user), wishIds: data.wishIds }))}</div>`
        : html`<div class="empty slim"><p>No ${group.label.toLowerCase()} live yet. Ask in the Discord and it goes on the bench.</p></div>`}
    </section>`)}`,
  });
}

export function productPage(data, ctx) {
  const { product, plans, related, wishIds } = data;
  const canWish = Boolean(ctx.user);
  const inWish = wishIds.includes(product.id);
  const lowest = plans[0]?.price_cents ?? 0;
  return layout({
    title: product.name,
    ctx,
    wide: true,
    body: html`
    <div class="crumbs"><a href="/browse">Marketplace</a><span>/</span><a href="/browse?cat=${product.category}">${categoryLabel(product.category)}</a><span>/</span><b>${product.name}</b></div>
    <section class="product">
      <div class="product-main">
        <div class="product-hero" data-tilt>
          <img src="/assets/${product.cover}" alt="" />
          <div class="product-hero-glow"></div>
          <div class="product-badges">
            <span class="chip tone-cyan">${categoryLabel(product.category)}</span>
            ${product.game ? html`<span class="chip">${gameLabel(product.game)}</span>` : ''}
            ${product.featured ? html`<span class="chip tone-violet">Featured</span>` : ''}
          </div>
        </div>
        <div class="product-copy">
          <h1>${product.name}</h1>
          <p class="product-tagline">${product.tagline}</p>
          <div class="product-meta-row">
            <span>Instant delivery</span>
            <span class="dot-sep">·</span>
            <span>Updated ${timeAgo(product.updated_at)}</span>
          </div>
          <div class="prose">${renderDescription(product.description)}</div>
        </div>
      </div>
      <aside class="buy-box">
        <div class="seller-mini">
          <img class="avatar" src="/assets/logo.png" alt="" width="40" height="40" />
          <div><b>Borealis vault</b><span>Published by the owner ${icon('shield', 12)}</span></div>
        </div>
        <form method="post" action="/cart/add/${product.id}" class="buy-form">
          <input type="hidden" name="csrf" value="${ctx.csrf || ''}" />
          <div class="plan-label">Pick a key length</div>
          <div class="plans">
            ${plans.map((plan, index) => html`<label class="plan ${index === 0 ? 'checked' : ''}" data-price="${plan.price_cents}">
              <input type="radio" name="plan" value="${plan.id}" ${index === 0 ? 'checked' : ''} />
              <span class="plan-body"><b>${plan.label}</b><i>${plan.days} ${plan.days === 1 ? 'day' : 'days'}</i></span>
              <span class="plan-price">${money(plan.price_cents)}</span>
            </label>`)}
          </div>
          <div class="buy-total"><span>Selected</span><b data-buy-total>${money(lowest)}</b></div>
          <button class="btn btn-primary btn-block" type="submit" name="next" value="checkout">Buy now ${icon('arrow', 17)}</button>
          <button class="btn btn-ghost btn-block" type="submit" name="next" value="cart">Add to cart</button>
        </form>
        ${canWish
          ? html`<form method="post" action="/wishlist/${product.id}" class="wish-row" data-wish="${product.id}">
              <input type="hidden" name="csrf" value="${ctx.csrf || ''}" />
              <button class="btn btn-quiet btn-block ${inWish ? 'on' : ''}" type="submit">${icon('heart', 16)} ${inWish ? 'On your wishlist' : 'Save to wishlist'}</button>
            </form>`
          : html`<a class="btn btn-quiet btn-block" href="/login?next=/p/${product.slug}">${icon('heart', 16)} Sign in to save</a>`}
        <ul class="assurance">
          <li>${icon('bolt', 15)} Instant key delivery after payment</li>
          <li>${icon('shield', 15)} Built against the current game patch</li>
          <li>${icon('discord', 15)} Support ticket in the Discord</li>
        </ul>
      </aside>
    </section>
    <section class="section">
      <div class="section-head"><div><span class="eyebrow">Same bench</span><h2>More like this</h2></div></div>
      <div class="grid cards">${related.map((item) => productCard(item, { wishlist: canWish, wishIds }))}</div>
    </section>`,
  });
}

function renderDescription(text) {
  const blocks = String(text || '').split(/\n{2,}/);
  return blocks.map((block) => {
    const lines = block.split('\n');
    if (lines.every((line) => line.startsWith('› '))) {
      return html`<ul class="feature-list">${lines.map((line) => html`<li>${line.slice(2)}</li>`)}</ul>`;
    }
    return html`<p>${block}</p>`;
  });
}

export function wishlistPage(data, ctx) {
  return layout({
    title: 'Wishlist',
    ctx,
    body: html`
    ${pageHead('Saved', 'Your wishlist', 'Keys you are watching. Prices update as plans change.')}
    ${data.products.length
      ? html`<div class="grid cards">${data.products.map((product) => productCard(product, { wishlist: true, wishIds: data.wishIds }))}</div>`
      : html`<div class="empty">
          <span class="empty-ico">${icon('heart', 26)}</span>
          <h3>Nothing saved yet</h3>
          <p>Tap the heart on any listing and it lands here.</p>
          <a class="btn btn-ghost" href="/browse">Browse the market</a>
        </div>`}`,
  });
}

export function cartPage(data, ctx) {
  const { items, total } = data;
  return layout({
    title: 'Cart',
    ctx,
    body: html`
    ${pageHead('Checkout', 'Your cart', items.length ? `${items.length} ${items.length === 1 ? 'key' : 'keys'} ready to go.` : '')}
    ${items.length
      ? html`<div class="cart-layout">
          <div class="cart-list">
            ${items.map((item) => html`<div class="cart-row">
              <img src="/assets/${item.cover}" alt="" loading="lazy" />
              <div class="cart-copy">
                <a href="/p/${item.slug}"><b>${item.product_name}</b></a>
                <span>${item.plan_label} · ${item.days} ${item.days === 1 ? 'day' : 'days'} · Borealis vault</span>
              </div>
              <b class="cart-price">${money(item.price_cents)}</b>
              <form method="post" action="/cart/remove/${item.plan_id}">
                <input type="hidden" name="csrf" value="${ctx.csrf}" />
                <button class="icon-btn" type="submit" aria-label="Remove">${icon('x', 15)}</button>
              </form>
            </div>`)}
          </div>
          <aside class="summary card-panel">
            <h3>Order summary</h3>
            <div class="sum-row"><span>Subtotal</span><b>${money(total)}</b></div>
            <div class="sum-row"><span>Delivery</span><b class="tone-green">Instant</b></div>
            <div class="sum-row total"><span>Total</span><b>${money(total)}</b></div>
            <form method="post" action="/checkout">
              <input type="hidden" name="csrf" value="${ctx.csrf}" />
              <button class="btn btn-primary btn-block" type="submit">Secure checkout ${icon('arrow', 17)}</button>
            </form>
            <p class="fine">Card checkout when Stripe is live. Otherwise the order opens a ticket with your order number attached.</p>
          </aside>
        </div>`
      : html`<div class="empty">
          <span class="empty-ico">${icon('cart', 26)}</span>
          <h3>Cart is empty</h3>
          <p>Find a build, pick a key length, and it lands here.</p>
          <a class="btn btn-ghost" href="/browse">Browse the market</a>
        </div>`}`,
  });
}

export function libraryPage(data, ctx) {
  return layout({
    title: 'Orders',
    ctx,
    body: html`
    ${pageHead('Library', 'Your orders', 'Every key you have bought, with delivery state and licence codes.')}
    ${data.orders.length
      ? html`<div class="order-list">
          ${data.orders.map((order) => html`<a class="order-card" href="/order/${order.id}" data-reveal>
            <div class="order-card-top">
              <div><span class="order-num">BR-${order.id}</span><span class="order-date">${timeAgo(order.created_at)}</span></div>
              ${statusChip(order.status)}
            </div>
            <div class="order-items">${order.items.map((item) => html`<span>${item.product_name} <i>${item.plan_label}</i></span>`)}</div>
            <div class="order-card-foot"><span>${order.payment === 'stripe' ? 'Card' : 'Ticket'}</span><b>${money(order.total_cents)}</b></div>
          </a>`)}
        </div>`
      : html`<div class="empty">
          <span class="empty-ico">${icon('key', 26)}</span>
          <h3>No orders yet</h3>
          <p>Your first key is one checkout away.</p>
          <a class="btn btn-ghost" href="/browse">Browse the market</a>
        </div>`}`,
  });
}

export function orderPage(data, ctx) {
  const { order, items, buyer } = data;
  const titles = {
    pending: ['Awaiting payment', 'Your order is parked. Finish payment and keys unlock here.'],
    paid: ['Paid - preparing delivery', 'Payment cleared. Your key is being filled, usually within minutes.'],
    delivered: ['Delivered', 'Every key in this order is live. Keep the codes safe.'],
    refunded: ['Refunded', 'This order was refunded. Keys issued here stop working.'],
  };
  const [title, sub] = titles[order.status] ?? ['Order', ''];
  return layout({
    title: `Order BR-${order.id}`,
    ctx,
    body: html`
    ${pageHead(`Order BR-${order.id} · ${timeAgo(order.created_at)}`, title, sub)}
    <div class="order-detail">
      <div class="card-panel order-panel">
        <div class="order-panel-head">
          <span>${statusChip(order.status)}</span>
          <b>${money(order.total_cents)}</b>
        </div>
        ${items.map((item) => html`<div class="order-item">
          <div class="order-item-main">
            <b>${item.product_name}</b>
            <span>${item.plan_label} · delivered by the Borealis vault</span>
          </div>
          <div class="order-item-side">
            ${item.status === 'delivered' && item.license
              ? html`<code class="license">${item.license}</code>`
              : html`<span class="chip tone-amber">Awaiting delivery</span>`}
            <b>${money(item.price_cents)}</b>
          </div>
        </div>`)}
        <div class="order-actions">
          ${order.status === 'pending'
            ? html`<a class="btn btn-primary" href="${invite()}" target="_blank" rel="noopener">${icon('discord', 16)} Finish in a ticket</a>
               <p class="fine">Quote <b>BR-${order.id}</b> and the owner will confirm payment. Keys appear on this page the moment they are issued.</p>`
            : ''}
          <a class="btn btn-ghost" href="/library">All orders</a>
        </div>
      </div>
      <aside class="card-panel">
        <h3>Details</h3>
        <div class="sum-row"><span>Buyer</span><b>@${buyer.handle}</b></div>
        <div class="sum-row"><span>Payment</span><b>${order.payment === 'stripe' ? 'Card' : 'Ticket'}</b></div>
        <div class="sum-row"><span>Placed</span><b>${new Date(order.created_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</b></div>
        <div class="sum-row total"><span>Total</span><b>${money(order.total_cents)}</b></div>
      </aside>
    </div>`,
  });
}

export function checkoutReturnPage(data, ctx) {
  return layout({
    title: 'Payment',
    ctx,
    body: html`<div class="empty">
      <span class="empty-ico">${icon('clock', 26)}</span>
      <h3>${data.paid ? 'Payment confirmed' : 'Payment is still processing'}</h3>
      <p>${data.paid ? 'The order is paid. Keys unlock as they are issued.' : 'Stripe has not confirmed the session yet. Refresh in a minute.'}</p>
      <a class="btn btn-primary" href="/order/${data.orderId}">Open order</a>
    </div>`,
  });
}

export function loginPage(data, ctx) {
  return layout({
    title: 'Sign in',
    ctx,
    body: html`<section class="auth">
      <div class="auth-card card-panel" data-reveal>
        <img src="/assets/logo.png" alt="" width="52" height="52" />
        <h1>Sign in to Borealis</h1>
        <p>Discord is the account. One identity for checkout, keys, reviews and your order library.</p>
        ${data.discord
          ? html`<a class="btn btn-discord btn-block" href="/auth/discord?next=${encodeURIComponent(data.next)}">${icon('discord', 18)} Continue with Discord</a>`
          : html`<div class="note">Discord OAuth is not configured yet - add DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET.</div>`}
        ${data.dev
          ? html`<form method="post" action="/auth/dev">
              <input type="hidden" name="next" value="${data.next}" />
              <button class="btn btn-ghost btn-block" type="submit">Continue as dev admin</button>
            </form>
            <span class="fine">Dev login is on. Set WEB_DEV_LOGIN=0 in production.</span>`
          : ''}
        <div class="auth-foot">No account needed to browse. <a href="${invite()}" target="_blank" rel="noopener">Join the Discord</a> for support.</div>
      </div>
    </section>`,
  });
}

function dashShell(ctx, tab, body, title) {
  const tabs = [
    ['', 'Overview', 'grid'],
    ['/dashboard/products', 'Products', 'box'],
    ['/dashboard/orders', 'Orders', 'cart'],
    ['/dashboard/settings', 'Settings', 'settings'],
  ];
  return layout({
    title,
    ctx,
    wide: true,
    body: html`<div class="dash">
      <aside class="dash-rail">
        <span class="dash-label">Publisher space</span>
        <div class="dash-user">
          ${avatar(ctx.user, 40)}
          <div><b>${ctx.user.display_name || ctx.user.username}</b><span>Owner</span></div>
        </div>
        ${tabs.map(([href, label, iconName]) => html`<a class="dash-link ${tab === href ? 'on' : ''}" href="/dashboard${href}">${icon(iconName, 16)} ${label}</a>`)}
        <a class="dash-link" href="/browse">${icon('arrow', 16)} Back to market</a>
      </aside>
      <div class="dash-body">${body}</div>
    </div>`,
  });
}

function statCard(label, value, sub = '') {
  return html`<div class="stat" data-reveal>
    <span>${label}</span>
    <b>${value}</b>
    ${sub ? html`<i>${sub}</i>` : ''}
  </div>`;
}

export function dashboardHome(data, ctx) {
  return dashShell(ctx, '', html`
    <div class="dash-head"><div><span class="eyebrow">Publisher space</span><h1>Overview</h1></div>
      <a class="btn btn-primary btn-sm" href="/dashboard/products/new">${icon('plus', 15)} Publish item</a>
    </div>
    <div class="stats">
      ${statCard('Revenue', money(data.revenue), 'paid + delivered')}
      ${statCard('Orders', String(data.orderCount), 'items sold')}
      ${statCard('Customers', String(data.customers), 'paid buyers')}
      ${statCard('Live products', String(data.liveCount), data.totalCount + ' total')}
    </div>
    <section class="card-panel">
      <div class="panel-head"><h2>Recent sales</h2><a class="link-arrow" href="/dashboard/orders">All orders ${icon('arrow', 14)}</a></div>
      ${data.recent.length
        ? html`<div class="table">
            ${data.recent.map((item) => html`<div class="trow">
              <span class="tcell grow"><b>${item.product_name}</b><i>${item.plan_label} · BR-${item.order_id}</i></span>
              <span class="tcell">${money(item.price_cents)}</span>
              <span class="tcell">${statusChip(item.status)}</span>
              <span class="tcell muted">${timeAgo(item.created_at)}</span>
            </div>`)}
          </div>`
        : html`<p class="muted pad">No sales yet. Publish a listing and share it in the Discord.</p>`}
    </section>`);
}

export function dashboardProducts(data, ctx) {
  return dashShell(ctx, '/dashboard/products', html`
    <div class="dash-head"><div><span class="eyebrow">Vault catalogue</span><h1>Published items</h1></div>
      <a class="btn btn-primary btn-sm" href="/dashboard/products/new">${icon('plus', 15)} Publish item</a>
    </div>
    ${data.products.length
      ? html`<div class="table card-panel">
          ${data.products.map((product) => html`<div class="trow product-trow">
            <img src="/assets/${product.cover}" alt="" />
            <span class="tcell grow"><b>${product.name}</b><i>${categoryLabel(product.category)} · ${product.game ? gameLabel(product.game) : 'kit'}</i></span>
            <span class="tcell">${money(product.min_price)}</span>
            <span class="tcell">${product.sales} sold</span>
            <span class="tcell">${product.status === 'live' ? html`<span class="chip tone-green">Live</span>` : product.status === 'paused' ? html`<span class="chip tone-amber">Paused</span>` : html`<span class="chip tone-red">Removed</span>`}</span>
            <span class="tcell actions">
              <a class="icon-btn" href="/p/${product.slug}" title="View">${icon('arrow', 15)}</a>
              <a class="icon-btn" href="/dashboard/products/${product.id}/edit" title="Edit">${icon('settings', 15)}</a>
            </span>
          </div>`)}
        </div>`
      : html`<div class="empty slim"><h3>Vault is empty</h3><p>The first publish takes about two minutes.</p><a class="btn btn-primary" href="/dashboard/products/new">Publish an item</a></div>`}`);
}

export function productFormPage(data, ctx) {
  const { product, plans, errors } = data;
  const isEdit = Boolean(product);
  const values = {
    name: product?.name ?? '',
    tagline: product?.tagline ?? '',
    description: product?.description ?? '',
    category: product?.category ?? 'cheats',
    game: product?.game ?? 'fortnite',
    cover: product?.cover ?? 'games/fortnite.png',
    status: product?.status ?? 'live',
  };
  const planRows = [0, 1, 2].map((index) => {
    const plan = plans?.[index];
    return {
      label: plan?.label ?? ['Day', 'Week', 'Month'][index],
      days: plan?.days ?? [1, 7, 30][index],
      price: plan ? (plan.price_cents / 100).toString() : ['5', '10', '20'][index],
    };
  });
  return dashShell(ctx, '/dashboard/products', html`
    <div class="dash-head"><div><span class="eyebrow">${isEdit ? 'Edit listing' : 'New listing'}</span><h1>${isEdit ? product.name : 'Create a product'}</h1></div>
      <a class="btn btn-ghost btn-sm" href="/dashboard/products">Back</a>
    </div>
    ${errors?.length ? html`<div class="errors">${errors.map((error) => html`<span>${error}</span>`)}</div>` : ''}
    <form class="form card-panel" method="post" action="${isEdit ? `/dashboard/products/${product.id}` : '/dashboard/products'}">
      <input type="hidden" name="csrf" value="${ctx.csrf}" />
      <div class="form-grid">
        <label class="field"><span>Name</span><input name="name" value="${values.name}" maxlength="80" required placeholder="Rainbow Six Siege External" /></label>
        <label class="field"><span>Tagline</span><input name="tagline" value="${values.tagline}" maxlength="120" placeholder="One line that sells it" /></label>
      </div>
      <div class="form-grid">
        <label class="field"><span>Category</span>
          <select name="category">${CATEGORIES.map((cat) => html`<option value="${cat.key}" ${values.category === cat.key ? 'selected' : ''}>${cat.label}</option>`)}</select>
        </label>
        <label class="field"><span>Game</span>
          <select name="game">
            <option value="">Digital kit / no game</option>
            ${GAMES.map((game) => html`<option value="${game.key}" ${values.game === game.key ? 'selected' : ''}>${game.label}</option>`)}
          </select>
        </label>
      </div>
      <label class="field"><span>Description</span>
        <textarea name="description" rows="9" maxlength="6000" required placeholder="What it does.&#10;&#10;› bullet features like this">${values.description}</textarea>
      </label>
      <div class="field"><span>Cover art</span>
        <div class="cover-grid">
          ${COVERS.map((cover) => html`<label class="cover-opt ${values.cover === cover ? 'on' : ''}">
            <input type="radio" name="cover" value="${cover}" ${values.cover === cover ? 'checked' : ''} />
            <img src="/assets/${cover}" alt="" loading="lazy" />
          </label>`)}
        </div>
      </div>
      <div class="field"><span>Plans</span>
        <div class="plan-editor">
          ${planRows.map((plan, index) => html`<div class="plan-edit-row">
            <input name="plan_label_${index}" value="${plan.label}" placeholder="Day" maxlength="16" />
            <input name="plan_days_${index}" value="${plan.days}" type="number" min="1" max="3650" placeholder="days" />
            <input name="plan_price_${index}" value="${plan.price}" type="number" min="0" step="0.01" placeholder="£" />
          </div>`)}
        </div>
        <span class="fine">Label, days, price in pounds. Leave a price empty to drop that plan.</span>
      </div>
      <label class="field"><span>Status</span>
        <select name="status">
          <option value="live" ${values.status === 'live' ? 'selected' : ''}>Live</option>
          <option value="paused" ${values.status === 'paused' ? 'selected' : ''}>Paused</option>
        </select>
      </label>
      <button class="btn btn-primary" type="submit">${isEdit ? 'Save changes' : 'Publish listing'} ${icon('arrow', 16)}</button>
    </form>`);
}

export function dashboardOrders(data, ctx) {
  return dashShell(ctx, '/dashboard/orders', html`
    <div class="dash-head"><div><span class="eyebrow">Sales</span><h1>Orders</h1></div></div>
    ${data.items.length
      ? html`<div class="table card-panel">
          ${data.items.map((item) => html`<div class="trow order-trow">
            <span class="tcell grow"><b>${item.product_name}</b><i>${item.plan_label} · BR-${item.order_id} · @${item.buyer_handle}</i></span>
            <span class="tcell">${money(item.price_cents)}</span>
            <span class="tcell">${statusChip(item.status)}</span>
            <span class="tcell muted">${timeAgo(item.created_at)}</span>
            ${item.status === 'pending'
              ? html`<form class="deliver-form" method="post" action="/dashboard/orders/${item.id}/deliver">
                  <input type="hidden" name="csrf" value="${ctx.csrf}" />
                  <input name="license" placeholder="licence code" maxlength="400" required />
                  <button class="btn btn-primary btn-xs" type="submit">Deliver</button>
                </form>`
              : html`<code class="license sm">${item.license || ''}</code>`}
          </div>`)}
        </div>`
      : html`<div class="empty slim"><h3>No sales yet</h3><p>Orders appear here the moment a buyer checks out.</p></div>`}`);
}

export function dashboardSettings(data, ctx) {
  return dashShell(ctx, '/dashboard/settings', html`
    <div class="dash-head"><div><span class="eyebrow">Profile</span><h1>Publisher settings</h1></div></div>
    ${data.errors?.length ? html`<div class="errors">${data.errors.map((error) => html`<span>${error}</span>`)}</div>` : ''}
    <form class="form card-panel" method="post" action="/dashboard/settings">
      <input type="hidden" name="csrf" value="${ctx.csrf}" />
      <div class="form-grid">
        <label class="field"><span>Display name</span><input name="display_name" value="${ctx.user.display_name || ''}" maxlength="40" /></label>
        <label class="field"><span>Handle</span><input name="handle" value="${ctx.user.handle}" maxlength="30" pattern="[a-z0-9-]+" /></label>
      </div>
      <label class="field"><span>Bio</span><textarea name="bio" rows="4" maxlength="400">${ctx.user.bio || ''}</textarea></label>
      <button class="btn btn-primary" type="submit">Save profile</button>
    </form>`);
}

export function adminPage(data, ctx) {
  return layout({
    title: 'Admin',
    ctx,
    wide: true,
    body: html`<div class="dash">
      <aside class="dash-rail">
        <span class="dash-label">Control</span>
        <a class="dash-link on" href="/admin">${icon('shield', 16)} Admin</a>
        <a class="dash-link" href="/dashboard">${icon('grid', 16)} Publisher</a>
        <a class="dash-link" href="/browse">${icon('arrow', 16)} Back to market</a>
      </aside>
      <div class="dash-body">
        <div class="dash-head"><div><span class="eyebrow">Root</span><h1>Marketplace control</h1></div></div>
        <div class="stats">
          ${statCard('Gross volume', money(data.volume), 'paid + delivered')}
          ${statCard('Orders', String(data.orders.length), 'latest 40')}
          ${statCard('Products', String(data.products.length), 'all statuses')}
          ${statCard('Users', String(data.users.length), 'latest 40')}
        </div>
        <section class="card-panel">
          <div class="panel-head"><h2>Orders</h2></div>
          <div class="table">
            ${data.orders.map((order) => html`<div class="trow">
              <span class="tcell grow"><b>BR-${order.id}</b><i>@${order.buyer_handle} · ${order.payment}</i></span>
              <span class="tcell">${money(order.total_cents)}</span>
              <span class="tcell">${statusChip(order.status)}</span>
              <span class="tcell muted">${timeAgo(order.created_at)}</span>
              <span class="tcell actions">
                ${order.status === 'pending'
                  ? html`<form method="post" action="/admin/orders/${order.id}/paid"><input type="hidden" name="csrf" value="${ctx.csrf}" /><button class="btn btn-primary btn-xs">Mark paid</button></form>
                     <form method="post" action="/admin/orders/${order.id}/refund"><input type="hidden" name="csrf" value="${ctx.csrf}" /><button class="btn btn-ghost btn-xs">Refund</button></form>`
                  : order.status !== 'refunded'
                    ? html`<form method="post" action="/admin/orders/${order.id}/refund"><input type="hidden" name="csrf" value="${ctx.csrf}" /><button class="btn btn-ghost btn-xs">Refund</button></form>`
                    : ''}
              </span>
            </div>`)}
          </div>
        </section>
        <section class="card-panel">
          <div class="panel-head"><h2>Products</h2></div>
          <div class="table">
            ${data.products.map((product) => html`<div class="trow">
              <span class="tcell grow"><b>${product.name}</b><i>Vault · ${categoryLabel(product.category)}</i></span>
              <span class="tcell">${product.status === 'live' ? html`<span class="chip tone-green">Live</span>` : product.status === 'paused' ? html`<span class="chip tone-amber">Paused</span>` : html`<span class="chip tone-red">Removed</span>`}</span>
              <span class="tcell">${product.featured ? html`<span class="chip tone-violet">Featured</span>` : ''}</span>
              <span class="tcell actions">
                <form method="post" action="/admin/products/${product.id}/feature"><input type="hidden" name="csrf" value="${ctx.csrf}" /><button class="btn btn-ghost btn-xs">${product.featured ? 'Unfeature' : 'Feature'}</button></form>
                <form method="post" action="/admin/products/${product.id}/toggle"><input type="hidden" name="csrf" value="${ctx.csrf}" /><button class="btn btn-ghost btn-xs">${product.status === 'live' ? 'Pause' : 'Restore'}</button></form>
                <form method="post" action="/admin/products/${product.id}/remove"><input type="hidden" name="csrf" value="${ctx.csrf}" /><button class="btn btn-ghost btn-xs">Remove</button></form>
              </span>
            </div>`)}
          </div>
        </section>
        <section class="card-panel">
          <div class="panel-head"><h2>Users</h2></div>
          <div class="table">
            ${data.users.map((user) => html`<div class="trow">
              <span class="tcell grow"><b>${user.display_name || user.username}</b><i>@${user.handle} · ${user.discord_id}</i></span>
              <span class="tcell">${user.admin ? html`<span class="chip tone-violet">Admin</span>` : ''}</span>
              <span class="tcell actions">
                <form method="post" action="/admin/users/${user.id}/admin"><input type="hidden" name="csrf" value="${ctx.csrf}" /><button class="btn btn-ghost btn-xs">${user.admin ? 'Demote' : 'Make admin'}</button></form>
              </span>
            </div>`)}
          </div>
        </section>
      </div>
    </div>`,
  });
}

export function errorPage(status, message, ctx) {
  return layout({
    title: String(status),
    ctx,
    body: html`<div class="empty tall">
      <span class="empty-ico">${icon('x', 26)}</span>
      <h3>${status === 404 ? 'Nothing at this address' : 'Something broke'}</h3>
      <p>${message}</p>
      <a class="btn btn-ghost" href="/">Back to the market</a>
    </div>`,
  });
}
