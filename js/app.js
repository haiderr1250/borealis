/* ============================================================
   Borealis — app shell, themes, router, motion
   ============================================================ */
(() => {
  "use strict";

  const B = window.BOREALIS || {};
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const root = document.documentElement;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const desktop = window.matchMedia("(min-width: 861px)");
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  const sections = Array.isArray(B.sections) ? B.sections : [];
  const empty = B.empty || { title: "Nothing published yet.", note: "", action: "Join the Discord" };
  const DISCORD = B.discord || "#";

  /* ---------- Icons ---------- */
  const PATHS = {
    overview: '<rect x="2.5" y="2.5" width="4.6" height="4.6" rx="1"/><rect x="8.9" y="2.5" width="4.6" height="4.6" rx="1"/><rect x="2.5" y="8.9" width="4.6" height="4.6" rx="1"/><rect x="8.9" y="8.9" width="4.6" height="4.6" rx="1"/>',
    jailbreaks: '<path d="M9 1.8L3.2 9h4.3L7 14.2 12.8 7H8.5z"/>',
    cracks: '<circle cx="5.6" cy="10.4" r="3"/><path d="M8 8l5.4-5.4M11 4.9l1.9 1.9M9.4 6.5l1.4 1.4"/>',
    leaks: '<path d="M8 1.9s4.4 4.7 4.4 7.9a4.4 4.4 0 0 1-8.8 0C3.6 6.6 8 1.9 8 1.9z"/>',
    methods: '<path d="M2 7.6V3a1 1 0 0 1 1-1h4.6L14 8.4 8.4 14 2 7.6z"/><circle cx="5" cy="5" r="1"/>',
    lock: '<rect x="3.5" y="7" width="9" height="6.5" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/>',
    unlock: '<rect x="3.5" y="7" width="9" height="6.5" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 4.4-1.6"/>',
    arrow: '<path d="M3 8h10M9 4l4 4-4 4"/>',
    external: '<path d="M6 3h7v7M13 3L3 13"/>',
    shield: '<path d="M8 1.8l5 2v3.7c0 3.2-2.1 5.6-5 6.7-2.9-1.1-5-3.5-5-6.7V3.8z"/>',
    menu: '<path d="M3 5h10M3 8h10M3 11h10"/>',
    collapse: '<path d="M10 4.5L6.5 8l3.5 3.5M13 4.5L9.5 8l3.5 3.5"/>',
    expand: '<path d="M6 4.5L9.5 8 6 11.5M3 4.5L6.5 8 3 11.5"/>',
  };
  const icon = (name) => `<svg class="i" viewBox="0 0 16 16" aria-hidden="true">${PATHS[name] || PATHS.arrow}</svg>`;
  const themeIcon = '<svg class="i" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/><path d="M8 2.5a5.5 5.5 0 0 1 0 11z" style="fill:currentColor;stroke:none"/></svg>';

  /* ---------- Toast ---------- */
  const toastEl = $("#toast");
  let toastT;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove("show"), 3600);
  }
  window.BorealisUI = { toast };

  /* ---------- Themes ---------- */
  const THEMES = [
    { id: "borealis", label: "Borealis", color: "#05070c" },
    { id: "mono", label: "Monochrome", color: "#050505" },
    { id: "paper", label: "White and Black", color: "#ffffff" },
  ];
  const themeOf = (id) => THEMES.find((t) => t.id === id) || THEMES[0];
  let theme = themeOf(root.dataset.theme).id;

  const themeBtn = $("#themeBtn"), themePop = $("#themePop"), themesEl = $("#themes"), metaColor = $('meta[name="theme-color"]');
  themeBtn.innerHTML = themeIcon;

  function renderThemes() {
    themesEl.innerHTML = THEMES.map((t) => `<button class="swatch swatch-${t.id}" type="button" role="radio" data-theme-set="${t.id}" aria-checked="${t.id === theme}" title="${t.label}${t.id === "borealis" ? " (default)" : ""}" aria-label="${t.label}"></button>`).join("");
    themeBtn.setAttribute("aria-label", `Theme: ${themeOf(theme).label}. Switch theme`);
  }
  function applyTheme(id) {
    theme = id;
    root.dataset.theme = id;
    try { localStorage.setItem("borealis.theme", id); } catch (_) { /* private mode */ }
    metaColor.content = themeOf(id).color;
    syncSky();
    renderThemes();
  }
  function hud(id) {
    themePop.textContent = themeOf(id).label;
    themePop.classList.remove("show"); void themePop.offsetWidth; themePop.classList.add("show");
  }
  // The new theme is revealed as a circle growing from the point that was clicked.
  function setTheme(id, x, y) {
    if (id === theme) return;
    if (x == null || (x === 0 && y === 0)) { const r = themeBtn.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
    themeBtn.classList.toggle("flip");
    if (reduced) { applyTheme(id); hud(id); return; }
    if (!document.startViewTransition) {
      root.classList.add("theming"); applyTheme(id);
      setTimeout(() => root.classList.remove("theming"), 600);
      hud(id); return;
    }
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const vt = document.startViewTransition(() => applyTheme(id));
    vt.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 750, easing: "cubic-bezier(.65, 0, .35, 1)", pseudoElement: "::view-transition-new(root)" });
    }).catch(() => { /* transition skipped: theme is already applied */ });
    setTimeout(() => hud(id), 430);
  }
  themeBtn.addEventListener("click", () => {
    const i = THEMES.findIndex((t) => t.id === theme);
    const r = themeBtn.getBoundingClientRect();
    setTheme(THEMES[(i + 1) % THEMES.length].id, r.left + r.width / 2, r.top + r.height / 2);
  });
  themesEl.addEventListener("click", (e) => {
    const b = e.target.closest("[data-theme-set]");
    if (b) setTheme(b.dataset.themeSet, e.clientX, e.clientY);
  });

  /* ---------- Sidebar ---------- */
  const extraRoutes = [
    { id: "orders", label: "Orders", icon: "leaks" },
    { id: "sell", label: "Your shop", icon: "cracks" },
    { id: "admin", label: "Admin", icon: "shield" },
  ];
  const baseRoutes = [
    { id: "overview", label: "Overview", icon: "overview" },
    ...sections.map((s) => ({ id: s.id, label: s.label, icon: s.id in PATHS ? s.id : "arrow" })),
  ];

  // Orders needs a session; the shop needs marketplace access; admin needs admin.
  const sessionNow = () => (window.BorealisAuth && window.BorealisAuth.state) || {};
  const allowed = (id) => {
    const s = sessionNow(), p = s.perm || {};
    if (id === "orders") return Boolean(s.user);
    if (id === "sell") return Boolean(p.access || p.seller || p.admin);
    if (id === "admin") return Boolean(p.admin);
    return true;
  };
  const routesNow = () => [...baseRoutes, ...extraRoutes.filter((r) => allowed(r.id))];
  const hiddenRoutes = [{ id: "privacy", label: "Privacy", icon: "shield" }];
  const knownRoutes = () => [...routesNow(), ...hiddenRoutes];
  const routeOf = (id) => knownRoutes().find((r) => r.id === id) || { id, label: "Listing", icon: "overview" };

  const side = $("#side"), sideNav = $("#sideNav"), sideInk = $("#sideInk"), tip = $("#tip");
  function renderNav() {
    sideNav.querySelectorAll(".slink").forEach((a) => a.remove());
    sideNav.insertAdjacentHTML("afterbegin", routesNow().map((r, n) =>
      `<a class="slink" style="--n:${n}" href="#/${esc(r.id)}" data-route="${esc(r.id)}" data-label="${esc(r.label)}">${icon(r.icon)}<span>${esc(r.label)}</span></a>`).join(""));
    $("#discordBtn").href = DISCORD;
    $("#sideCollapse").innerHTML = icon("collapse") + icon("expand");
    $("#sideToggle").innerHTML = icon("menu");
    let collapsed = false;
    try { collapsed = localStorage.getItem("borealis.side") === "collapsed"; } catch (_) { /* private mode */ }
    document.body.classList.toggle("side-collapsed", collapsed);
    placeInk();
  }
  renderNav();

  function placeInk() {
    const active = $(".slink[data-route].active");
    if (!active) { sideInk.classList.remove("on"); return; }
    sideInk.style.top = `${active.offsetTop}px`;
    sideInk.classList.add("on");
  }

  // Collapsed sidebar: the label follows the pointer as a small tab on the edge
  function showTip(link) {
    if (!document.body.classList.contains("side-collapsed") || !desktop.matches) return;
    const r = link.getBoundingClientRect(), s = side.getBoundingClientRect();
    tip.textContent = link.dataset.label || "";
    tip.style.top = `${(r.top - s.top + r.height / 2).toFixed(1)}px`;
    tip.classList.add("on");
  }
  const hideTip = () => tip.classList.remove("on");
  sideNav.addEventListener("pointerover", (e) => { const l = e.target.closest(".slink"); if (l) showTip(l); });
  sideNav.addEventListener("pointerout", (e) => { if (e.target.closest(".slink") && !e.relatedTarget?.closest?.(".slink")) hideTip(); });
  sideNav.addEventListener("focusin", (e) => { const l = e.target.closest(".slink"); if (l) showTip(l); });
  sideNav.addEventListener("focusout", hideTip);

  /* ---------- Components ---------- */
  const count = (s) => (s.count != null ? s.count : (s.items || []).length);
  const cap = (n) => `${n} ${n === 1 ? "listing" : "listings"}`;
  const price = (c) => "$" + (Number(c || 0) / 100).toFixed(2);
  const gatedNow = () => {
    const c = window.BorealisAuth && window.BorealisAuth.state && window.BorealisAuth.state.catalog;
    return !!(c && c.gated);
  };
  const sectionGate = (label) => (window.BorealisMarket ? window.BorealisMarket.gateHTML(label) : "");
  let latestCache = [];

  function cardHTML(it, i, s) {
    const tag = it.tag ? `${icon("shield")}${esc(it.tag)}` : s ? `${icon(s.id in PATHS ? s.id : "shield")}${esc(s.label)}` : "";
    const inner = `
      <div class="card-top"><span class="chip">${tag}</span><span class="badge-premium">${price(it.price)}</span></div>
      <h3>${esc(it.title)}</h3><p>${esc(it.note || "")}</p>
      <div class="card-foot"><span>${esc(it.shop || "")}</span>
        <span class="card-open">Open ${icon("arrow")}</span></div>`;
    // --i is capped so long lists never wait seconds before appearing
    return `<a class="card stagger" data-spot data-tilt style="--i:${Math.min(i, 7)}" href="${esc(it.url || "#")}">${inner}</a>`;
  }
  const emptyHTML = () => `<div class="empty stagger" style="--i:0">
      <span class="empty-mark"></span><span class="empty-title">${esc(empty.title)}</span><span class="empty-note">${esc(empty.note)}</span>
      <a class="link" href="${esc(DISCORD)}" target="_blank" rel="noopener">${esc(empty.action)} ${icon("external")}</a></div>`;

  function tileHTML(s, i, maxN) {
    const n = count(s);
    const split = !n ? "" : gatedNow() ? "members only" : "live";
    const fill = maxN ? Math.max(0.06, n / maxN) : 0;
    const bar = n ? `<b style="width:${(fill * 100).toFixed(1)}%;--pp:100%"></b>` : "";
    return `<a class="tile stagger" data-spot data-tilt style="--i:${Math.min(i, 7)}" href="#/${esc(s.id)}">
      <div class="tile-top"><span class="tile-ico">${icon(s.id in PATHS ? s.id : "arrow")}</span><span class="tile-arrow">${icon("arrow")}</span></div>
      <span class="tile-name">${esc(s.label)}</span>
      <span class="tile-foot"><strong data-count="${n}">0</strong><span class="tile-cap">${n === 1 ? "listing" : "listings"}</span><span class="tile-split">${split}</span></span>
      <span class="tile-bar" aria-hidden="true">${bar}</span></a>`;
  }

  function overviewHTML() {
    const per = sections.map(count), maxN = Math.max(0, ...per);
    const latest = latestCache.map((it) => ({ it, s: sections.find((x) => x.id === it.category) }));
    const first = sections.find((s) => count(s) > 0) || sections[0];
    const latestBlock = `<div class="block" style="--i:1">
        <div class="block-head"><h2>Latest</h2>${first ? `<a class="link" href="#/${esc(first.id)}">View all ${icon("arrow")}</a>` : ""}</div>
        <div class="cards">${latest.length ? latest.map(({ it, s }, i) => cardHTML(it, i, s)).join("") : emptyHTML()}</div>
      </div>`;
    return `<div class="page">
      <div class="tiles" style="--i:0">${sections.map((s, i) => tileHTML(s, i, maxN)).join("")}</div>
      ${gatedNow() ? sectionGate("The marketplace") : latestBlock}</div>`;
  }
  function sectionHTML(s) {
    if (!s) return overviewHTML();
    const items = s.items || [], n = count(s);
    return `<div class="page">
      ${s.desc ? `<p class="page-note" style="--i:0">${esc(s.desc)}</p>` : ""}
      <div class="block" style="--i:1">
        <div class="block-head"><h2>${gatedNow() ? "Access" : "Listings"}</h2><span class="mono">${gatedNow() ? `${n} listed` : n ? cap(n) : "Empty"}</span></div>
        ${gatedNow() ? sectionGate(s.label) : `<div class="cards">${items.length ? items.map((it, i) => cardHTML(it, i, s)).join("") : emptyHTML()}</div>`}
      </div></div>`;
  }

  function privacyHTML() {
    const updated = "27 November 2026";
    return `<div class="page legal" style="--i:0">
      <p class="mono legal-date">Last updated ${updated}</p>
      <h2>Privacy policy</h2>
      <p>Borealis is a members-only marketplace for digital listings. This policy explains what the site and its Discord bot collect, why, and what you can do about it. By signing in you accept it.</p>

      <h3>What we collect</h3>
      <ul>
        <li><strong>Discord profile.</strong> When you sign in with Discord we receive your user ID, username, display name and avatar. Your Discord ID is your account here; there is no separate password.</li>
        <li><strong>Server roles.</strong> The bot reads your roles in the Borealis Discord to decide whether you have marketplace, seller or admin access. Roles are checked for access only.</li>
        <li><strong>Orders and listings.</strong> Purchases store the title, amount, fee, status and the delivery you bought, plus buyer and seller IDs. Seller applications and shop settings store the shop name, description and the payout details you enter (PayPal email, crypto address).</li>
        <li><strong>Payments.</strong> Card and wallet payments run through Stripe; PayPal payments run through PayPal; crypto payments run through Coinbase Commerce. Those companies collect and process your payment details under their own privacy policies. We never see or store card numbers, bank details or wallet keys — only a payment reference (session or charge ID), the amount and the status.</li>
        <li><strong>Server logs.</strong> The host keeps ordinary request and error logs for security and debugging.</li>
      </ul>

      <h3>Cookies and local storage</h3>
      <ul>
        <li><code>bv_s</code> — signed, HttpOnly session cookie. Keeps you signed in for up to 30 days.</li>
        <li><code>bv_state</code> — short-lived cookie used during the Discord sign-in redirect.</li>
        <li><code>borealis.theme</code> and <code>borealis.side</code> — theme and sidebar preferences, stored in your browser only.</li>
      </ul>
      <p>No advertising or analytics cookies are used.</p>

      <h3>How we use it</h3>
      <ul>
        <li>To sign you in and show the pages your access level allows.</li>
        <li>To take payments, keep order records and unlock delivery.</li>
        <li>To review seller applications, pay sellers out and handle disputes.</li>
        <li>To keep the service secure and fix faults.</li>
      </ul>

      <h3>The Discord bot</h3>
      <p>The bot stays online to keep commands available. Admins run <code>/permissions</code> to grant or remove roles and <code>/move</code> to send a member a single-use invite to another server; a move sends you a DM containing that invite. The bot does not read message content.</p>

      <h3>Who we share it with</h3>
      <p>Payment processors (Stripe, PayPal, Coinbase Commerce) receive what is needed to take your payment. Discord receives role changes made through the bot. Nothing is sold, and nothing is shared with anyone else except where the law requires it.</p>

      <h3>Retention</h3>
      <p>Account, order and shop records are kept while your account exists. Session cookies expire or are cleared when you sign out. Request deletion and your account data is removed, except records the operator must keep for accounting or legal reasons.</p>

      <h3>Your choices</h3>
      <ul>
        <li>Sign out at any time from the account menu; the session cookie is cleared.</li>
        <li>Ask in the Discord for a copy or deletion of your data.</li>
        <li>Leaving the Discord server removes your role-based access.</li>
      </ul>

      <h3>Age</h3>
      <p>The marketplace is for adults. You must be 18 or older to create an account or make a purchase.</p>

      <h3>Changes and contact</h3>
      <p>If this policy changes, the date at the top changes with it. Questions and data requests go through the Discord: <a class="link" href="${esc(DISCORD)}" target="_blank" rel="noopener">Join the Discord</a>.</p>
    </div>`;
  }

  function syncCatalog() {
    const catalog = window.BorealisAuth && window.BorealisAuth.state && window.BorealisAuth.state.catalog;
    latestCache = (catalog && catalog.latest) || [];
    for (const s of sections) {
      const c = catalog && catalog.categories && catalog.categories.find((x) => x.id === s.id);
      s.items = (c && c.items) || [];
      s.count = c ? c.count : 0;
    }
  }

  /* ---------- Router ---------- */
  const view = $("#view"), main = $("#main"), top = $("#top"), topTitle = $("#topTitle");
  let current = null, firstRender = true, surge = 0, navSeq = 0, wipeT;

  function parseHash() {
    const raw = location.hash.replace(/^#\/?/, "");
    const [id, param] = raw.split("/");
    if (id === "listing" && param) return { id, param, key: `${id}/${param}` };
    if (knownRoutes().some((r) => r.id === id)) return { id, param: null, key: id };
    return { id: "overview", param: null, key: "overview" };
  }
  function pageHTML(t) {
    const M = window.BorealisMarket;
    if (t.id === "listing") return M.listingHTML(t.param);
    if (t.id === "orders") return M.ordersHTML();
    if (t.id === "sell") return M.sellHTML();
    if (t.id === "admin") return M.adminHTML();
    if (t.id === "overview") return overviewHTML();
    if (t.id === "privacy") return privacyHTML();
    return sectionHTML(sections.find((s) => s.id === t.id));
  }
  function render(t) {
    const r = routeOf(t.id);
    if (io) io.disconnect();
    view.innerHTML = pageHTML(t);
    topTitle.classList.remove("swap"); void topTitle.offsetWidth; topTitle.classList.add("swap");
    topTitle.textContent = r.label;
    $$(".slink[data-route]").forEach((a) => {
      const on = a.dataset.route === t.id;
      if (on && !a.classList.contains("active")) { a.classList.remove("active"); void a.offsetWidth; }
      a.classList.toggle("active", on);
    });
    document.title = t.id === "overview" ? "Borealis" : `${r.label} — Borealis`;
    placeInk();
    countUp();
    reveal();
    if (!firstRender && !reduced) surge = 1;
    firstRender = false;
    scrollTo(0, 0);
  }
  async function navigate(t) {
    if (!allowed(t.id)) t = { id: "overview", param: null, key: "overview" };
    if (t.key === (current && current.key)) return;
    const seq = ++navSeq, first = current === null;
    closeSide(); hideTip();
    if (!first && !reduced) {
      view.classList.add("leaving");
      await wait(260);
      if (seq !== navSeq) return;
      view.classList.remove("leaving");
      // a band of light crosses the content as the new page arrives
      main.classList.remove("wipe"); void main.offsetWidth; main.classList.add("wipe");
      clearTimeout(wipeT); wipeT = setTimeout(() => main.classList.remove("wipe"), 1000);
    }
    current = t;
    render(t);
    const want = t.id === "listing" ? `#/listing/${t.param}` : `#/${t.id}`;
    if (location.hash.replace(/^#\/?/, "#/") && location.hash !== want && !location.hash.startsWith("#/listing/")) {
      history.replaceState(null, "", want);
    }
  }
  window.addEventListener("hashchange", () => navigate(parseHash()));
  window.addEventListener("resize", placeInk);
  const onScroll = () => top.classList.toggle("elevated", scrollY > 10);
  window.addEventListener("scroll", onScroll, { passive: true });

  function countUp() {
    $$("[data-count]", view).forEach((el) => {
      const target = +el.dataset.count;
      if (reduced || !target) { el.textContent = String(target); return; }
      const t0 = performance.now();
      const tick = (now) => {
        const p = clamp((now - t0) / 1400, 0, 1);
        el.textContent = String(Math.round(target * (1 - Math.pow(1 - p, 4))));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  // Cards that start below the fold rise in as they are scrolled to
  const io = !reduced && "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      en.target.classList.add("in");
    });
  }, { rootMargin: "0px 0px -6% 0px" }) : null;
  function reveal() {
    if (!io) return;
    $$(".card, .tile", view).forEach((el, i) => {
      if (el.getBoundingClientRect().top > innerHeight * 0.95) {
        el.style.transitionDelay = `${(i % 4) * 60}ms`;
        el.classList.add("io");
        io.observe(el);
      }
    });
  }

  // Session changes (sign-in, sign-out, role refresh) rebuild the catalog and the open page
  window.BorealisAuth.onChange(() => {
    renderNav();
    syncCatalog();
    const t = current && !allowed(current.id) ? { id: "overview", param: null, key: "overview" } : current;
    if (t && t !== current) { history.replaceState(null, "", "#/overview"); current = t; }
    if (current) render(current);
  });

  window.BorealisApp = {
    rerender: () => { if (current) render(current); },
    navigate,
    toast,
  };

  /* ---------- Sidebar: collapse + mobile ---------- */
  const scrim = $("#scrim");
  const openSide = () => { document.body.classList.add("side-open"); scrim.classList.add("on"); };
  const closeSide = () => { document.body.classList.remove("side-open"); scrim.classList.remove("on"); };
  $("#sideCollapse").addEventListener("click", () => {
    hideTip();
    if (!desktop.matches) { closeSide(); return; }
    const collapsed = document.body.classList.toggle("side-collapsed");
    try { localStorage.setItem("borealis.side", collapsed ? "collapsed" : "open"); } catch (_) { /* private mode */ }
    setTimeout(placeInk, 720);
  });
  $("#sideToggle").addEventListener("click", () => (document.body.classList.contains("side-open") ? closeSide() : openSide()));
  sideNav.addEventListener("click", (e) => { if (e.target.closest("[data-route]")) { closeSide(); hideTip(); } });
  $(".brand").addEventListener("click", hideTip);
  scrim.addEventListener("click", closeSide);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeSide(); hideTip(); } });
  desktop.addEventListener("change", hideTip);

  /* ---------- Loading screen ----------
     wordmark assembles → the hairline under it fills → the line stretches to the
     edges and becomes a horizon → the horizon splits and the shutters part. */
  const intro = $("#intro"), introWord = $("#introWord"), introFill = $("#introFill"), introPct = $("#introPct");
  let booted = false, introDone = false;
  const setP = (p) => { introFill.style.setProperty("--p", (p / 100).toFixed(4)); introPct.textContent = String(Math.round(p)); };
  function boot() {
    if (booted) return; booted = true;
    window.BorealisAuth.init().then(() => {
      syncCatalog();
      navigate(parseHash());
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeInk);
    });
  }
  function finishIntro() {
    if (introDone) return; introDone = true;
    setP(100);
    root.classList.add("intro-stretch");
    setTimeout(() => {
      root.classList.add("intro-done");
      document.body.classList.remove("loading");
      setTimeout(boot, reduced ? 0 : 820);
    }, reduced ? 0 : 700);
    setTimeout(() => intro && intro.remove(), reduced ? 0 : 2000);
  }
  // Hidden tabs suspend rAF, so the progress loop never reaches its end there.
  // Timers keep firing regardless; boot the app on a deadline of its own.
  setTimeout(() => { if (!introDone) finishIntro(); boot(); }, 6500);
  if (reduced) finishIntro();
  else {
    introWord.innerHTML = [...introWord.textContent.trim()].map((ch, i) => `<span style="--n:${i}">${esc(ch)}</span>`).join("");
    let loaded = document.readyState === "complete", cur = 0, doneAt = null;
    window.addEventListener("load", () => { loaded = true; }, { once: true });
    setTimeout(() => { loaded = true; }, 2600); // never hold visitors hostage to a slow font
    const t0 = performance.now();
    (function tick(now) {
      const t = now - t0;
      // crawl while the page loads, then glide to 100 once it is ready (minimum showtime so the reveal is never a flash)
      if (doneAt === null && loaded && t >= 1500) doneAt = now;
      let target;
      if (doneAt !== null) {
        const q = clamp((now - doneAt) / 420, 0, 1);
        target = 92 + 8 * (1 - Math.pow(1 - q, 3));
        if (q >= 1) { setP(100); finishIntro(); return; }
      } else target = 92 * (1 - Math.pow(1 - Math.min(1, t / 2400), 3));
      cur = lerp(cur, target, doneAt !== null ? 0.45 : 0.14);
      setP(cur);
      requestAnimationFrame(tick);
    })(performance.now());
  }

  /* ---------- Pointer: cursor light, spotlight, tilt ---------- */
  const mouse = { x: innerWidth / 2, y: innerHeight / 2, nx: 0, ny: 0, sx: 0, sy: 0 };
  if (fine) {
    window.addEventListener("pointermove", (e) => {
      mouse.x = e.clientX; mouse.y = e.clientY;
      mouse.nx = e.clientX / innerWidth - 0.5; mouse.ny = e.clientY / innerHeight - 0.5;
      const spot = e.target.closest("[data-spot]");
      if (!spot) return;
      const r = spot.getBoundingClientRect();
      const px = e.clientX - r.left, py = e.clientY - r.top;
      spot.style.setProperty("--mx", `${px}px`);
      spot.style.setProperty("--my", `${py}px`);
      if (!reduced && spot.hasAttribute("data-tilt")) {
        spot.style.setProperty("--rx", `${(-((py / r.height - 0.5)) * 5).toFixed(2)}deg`);
        spot.style.setProperty("--ry", `${((px / r.width - 0.5) * 6).toFixed(2)}deg`);
      }
    }, { passive: true });
    document.addEventListener("pointerout", (e) => {
      const el = e.target.closest("[data-tilt]");
      if (el && !el.contains(e.relatedTarget)) { el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg"); }
    });
  }

  /* ---------- Aurora + stars ---------- */
  const aurora = $("#aurora"), stars = $("#stars");
  const actx = aurora.getContext("2d"), sctx = stars.getContext("2d");
  let aw, ah, sw, sh, auroraBase = 0.6, starsOn = true, starHi = "#cfeeff", palette, blend = "lighter";
  const starList = [];

  // Ribbon geometry is shared by every theme; only the light changes.
  // `ys` / `rs` pull a theme's ribbons closer to the horizon and make them smaller,
  // so the light never pools so hard behind content that labels lose contrast.
  const SHAPES = [
    { r: 0.80, x: 0.42, y: 0.18, ax: 0.10, ay: 0.05, sx: 0.00011, sy: 0.00009, p: 0.0, rot: -0.45, sq: 0.22, depth: 0.05 },
    { r: 0.92, x: 0.72, y: 0.12, ax: 0.08, ay: 0.05, sx: 0.00007, sy: 0.00012, p: 1.7, rot: -0.30, sq: 0.20, depth: 0.08 },
    { r: 0.50, x: 0.90, y: 0.08, ax: 0.07, ay: 0.04, sx: 0.00009, sy: 0.00006, p: 3.4, rot: -0.80, sq: 0.26, depth: 0.04 },
    { r: 0.42, x: 0.60, y: 0.05, ax: 0.06, ay: 0.03, sx: 0.00013, sy: 0.00008, p: 5.0, rot: -0.40, sq: 0.24, depth: 0.06 },
    { r: 0.62, x: 0.20, y: 0.55, ax: 0.10, ay: 0.05, sx: 0.00008, sy: 0.0001, p: 2.4, rot: -0.60, sq: 0.22, depth: 0.1 },
    { r: 0.56, x: 0.80, y: 0.80, ax: 0.08, ay: 0.05, sx: 0.0001, sy: 0.00007, p: 4.2, rot: -0.35, sq: 0.22, depth: 0.07 },
  ];
  const PALETTES = {
    // The icon: teal ribbons, azure depth, a hint of violet and magenta at the crown
    borealis: { blend: "lighter", rgb: [[46, 214, 190, 0.42], [44, 140, 224, 0.36], [150, 110, 255, 0.22], [190, 80, 130, 0.14], [46, 214, 190, 0.22], [44, 140, 224, 0.2]] },
    // Silver light on black
    mono: { blend: "lighter", rgb: [[255, 255, 255, 0.34], [214, 222, 236, 0.3], [170, 180, 200, 0.18], [236, 236, 236, 0.12], [200, 208, 222, 0.18], [160, 170, 190, 0.16]] },
    // Ink smoke on white — kept thin so text always stays on a near-white ground
    paper: { blend: "source-over", ys: 0.55, rs: 0.8, rgb: [[20, 24, 32, 0.26], [40, 46, 58, 0.2], [90, 96, 110, 0.12], [30, 30, 36, 0.1], [60, 66, 80, 0.15], [100, 106, 120, 0.12]] },
  };
  let sky = PALETTES.borealis;
  function syncSky() {
    const p = PALETTES[theme] || PALETTES.borealis;
    sky = p; palette = p.rgb; blend = p.blend;
    starHi = theme === "borealis" ? "#cfeeff" : "#ffffff";
    auroraBase = parseFloat(getComputedStyle(aurora).opacity) || 0.6;
    starsOn = parseFloat(getComputedStyle(stars).opacity) > 0;
    if (!starsOn) sctx.clearRect(0, 0, sw, sh);
  }
  function resize() {
    const scale = 0.09;
    aw = aurora.width = Math.max(2, Math.round(innerWidth * scale));
    ah = aurora.height = Math.max(2, Math.round(innerHeight * scale));
    sw = stars.width = innerWidth; sh = stars.height = innerHeight;
    starList.length = 0;
    const n = Math.round((innerWidth * innerHeight) / 11000);
    for (let i = 0; i < n; i++) starList.push({ x: Math.random() * sw, y: Math.random() * sh, r: 0.4 + Math.random() * 1.1, a: 0.25 + Math.random() * 0.6, s: 0.4 + Math.random() * 1.4, p: Math.random() * Math.PI * 2 });
    if (reduced) paint(0);
  }
  function renderAurora(t) {
    actx.clearRect(0, 0, aw, ah);
    actx.globalCompositeOperation = blend;
    SHAPES.forEach((b, i) => {
      const [cr, cg, cb, a] = palette[i];
      const bx = (b.x + Math.sin(t * b.sx + b.p) * b.ax + mouse.sx * b.depth) * aw;
      const by = (b.y * (sky.ys || 1) + Math.cos(t * b.sy + b.p) * b.ay + mouse.sy * b.depth) * ah;
      const rr = b.r * (sky.rs || 1) * aw;
      actx.save(); actx.translate(bx, by); actx.rotate(b.rot); actx.scale(1, b.sq);
      const g = actx.createRadialGradient(0, 0, 0, 0, 0, rr);
      g.addColorStop(0, `rgba(${cr},${cg},${cb},${a})`);
      g.addColorStop(0.45, `rgba(${cr},${cg},${cb},${a * 0.35})`);
      g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
      actx.fillStyle = g; actx.beginPath(); actx.arc(0, 0, rr, 0, Math.PI * 2); actx.fill();
      actx.restore();
    });
  }
  function renderStars(t) {
    sctx.clearRect(0, 0, sw, sh);
    for (const s of starList) {
      const tw = 0.5 + 0.5 * Math.sin(t * 0.0012 * s.s + s.p);
      sctx.globalAlpha = s.a * (0.5 + tw * 0.5);
      sctx.fillStyle = tw > 0.85 ? starHi : "#ffffff";
      sctx.beginPath(); sctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); sctx.fill();
    }
    sctx.globalAlpha = 1;
  }
  const glow = $("#glow");
  let gx = mouse.x, gy = mouse.y, running = true;
  function paint(t) {
    mouse.sx = lerp(mouse.sx, mouse.nx, 0.04); mouse.sy = lerp(mouse.sy, mouse.ny, 0.04);
    if (!reduced) {
      renderAurora(t);
      if (starsOn) renderStars(t);
      surge *= 0.95;
      // slow breathing, plus a brief flare of the sky whenever a page changes
      aurora.style.opacity = (auroraBase * (1 + 0.1 * Math.sin(t * 0.00022) + 0.45 * surge)).toFixed(3);
    }
    if (fine && !reduced) { gx = lerp(gx, mouse.x, 0.12); gy = lerp(gy, mouse.y, 0.12); glow.style.transform = `translate3d(${gx}px, ${gy}px, 0)`; }
  }
  function frame(t) { if (running) paint(t); requestAnimationFrame(frame); }
  document.addEventListener("visibilitychange", () => { running = !document.hidden; });
  window.addEventListener("resize", resize);

  /* ---------- Boot ---------- */
  resize();
  syncSky();
  renderThemes();
  if (fine) glow.classList.add("on");
  requestAnimationFrame(frame);
})();
