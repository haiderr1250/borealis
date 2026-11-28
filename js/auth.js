/* ============================================================
   Borealis — Discord session
   The server owns the session cookie; this file mirrors it,
   renders the signed-in chrome and hands live state to the app.
   ============================================================ */
(() => {
  "use strict";

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const toast = (m) => window.BorealisUI && window.BorealisUI.toast(m);

  const state = {
    user: null,
    perm: { access: false, seller: false, admin: false },
    shop: null,
    application: null,
    payments: { mock: false, stripe: false, paypal: false, coinbase: false, currency: "USD" },
    fee: 10,
    invite: "",
    configured: {},
    catalog: null,
    ready: false,
  };

  const listeners = new Set();
  const emit = () => listeners.forEach((fn) => fn(state));
  const safe = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  async function api(url, { method = "GET", body } = {}) {
    const r = await fetch(url, {
      method,
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "x-borealis": "1" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    let data = null;
    try { data = await r.json(); } catch (_) { /* empty body */ }
    if (!r.ok) throw new Error((data && data.error) || `Request failed (${r.status})`);
    return data;
  }
  window.BorealisAPI = { api };

  const signature = () => JSON.stringify([
    state.user && state.user.id,
    state.perm,
    state.shop && state.shop.id,
    state.application && state.application.status,
    state.catalog && state.catalog.gated,
    state.catalog && state.catalog.categories && state.catalog.categories.map((c) => c.count),
  ]);

  async function refresh() {
    const before = state.ready ? signature() : null;
    try {
      const me = await api("/api/me");
      state.user = me.user;
      state.perm = me.perm || state.perm;
      state.shop = me.shop;
      state.application = me.application;
      state.payments = me.payments || state.payments;
      state.fee = me.fee;
      state.invite = me.invite;
      state.configured = me.configured || {};
      state.catalog = await api("/api/catalog").catch(() => null);
    } catch (_) {
      state.catalog = null;
    }
    state.ready = true;
    renderChrome();
    if (before !== signature()) emit();
  }
  const ready = refresh();

  // /permissions changes a Discord role; the site catches up without a reload.
  setInterval(() => { if (state.user) refresh(); }, 60_000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && state.user) refresh(); });

  /* ---------- chrome ---------- */
  const userIcon = `<svg class="i" viewBox="0 0 16 16"><circle cx="8" cy="5.5" r="2.8"/><path d="M2.8 13.5c.6-2.6 2.7-4 5.2-4s4.6 1.4 5.2 4"/></svg>`;

  function renderChrome() {
    const top = $("#navAuth"), foot = $("#sideAuth"), menu = $("#userMenu");
    if (!top) return;
    const u = state.user;
    if (!u) {
      top.innerHTML = `<button class="btn btn-ghost btn-sm" data-auth="login" type="button">Log in</button>
        <button class="btn btn-primary btn-sm" data-auth="login" type="button">Register</button>`;
      if (foot) foot.innerHTML = `<button class="btn btn-ghost" data-auth="login" type="button">${userIcon}<span>Sign in</span></button>`;
      if (menu) menu.hidden = true;
      return;
    }
    const name = u.name || u.username || "Member";
    const initial = name.trim().charAt(0).toUpperCase() || "B";
    const avatar = (lg) => u.avatar
      ? `<span class="avatar${lg ? " lg" : ""}"><img src="${safe(u.avatar)}" alt=""></span>`
      : `<span class="avatar${lg ? " lg" : ""}">${safe(initial)}</span>`;
    const accessLine = state.perm.admin ? "Admin" : state.perm.seller ? "Seller" : state.perm.access ? "Member" : "No access";
    top.innerHTML = `<button class="user" id="userBtn" type="button" aria-expanded="false" aria-haspopup="menu">${avatar()}<span class="user-name">${safe(name)}</span></button>`;
    if (foot) foot.innerHTML = `<div class="side-user">${avatar(true)}<div><strong>${safe(name)}</strong><span>${safe(accessLine)}</span></div></div>`;
    if (menu) {
      menu.hidden = false;
      menu.innerHTML = `<div class="user-menu-head">${avatar(true)}<div><strong>${safe(name)}</strong><span>${safe(accessLine)}</span></div></div>
        <a class="user-menu-out" href="#/orders" role="menuitem">${userIcon}Orders</a>
        <a class="user-menu-out" href="#/sell" role="menuitem">${userIcon}Your shop</a>
        <button class="user-menu-out" data-auth="logout" type="button" role="menuitem"><svg class="i" viewBox="0 0 16 16"><path d="M10 2.5h2.5a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H10M6.5 11l-3-3 3-3M3.5 8H11"/></svg>Sign out</button>`;
      const btn = $("#userBtn");
      if (btn) btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const on = menu.classList.toggle("open");
        btn.setAttribute("aria-expanded", String(on));
      });
    }
  }

  /* ---------- modal ---------- */
  let modal, card, notice;
  function showNotice(msg) { if (!notice) return; notice.textContent = msg; notice.hidden = !msg; }
  function open() {
    if (!modal) return;
    showNotice("");
    if (!state.configured.discord) {
      showNotice("Discord login needs DISCORD_CLIENT_ID in .env. Restart the server after adding it.");
    }
    const dev = $("#devSignIn");
    if (dev) dev.hidden = !state.configured.dev;
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("locked");
    const first = $("#discordSignIn");
    if (first) setTimeout(() => first.focus({ preventScroll: true }), 60);
  }
  function close() {
    if (!modal || !modal.classList.contains("open")) return;
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("locked");
  }

  async function signOut() {
    try { await api("/api/logout", { method: "POST" }); } catch (_) { /* cookie may already be gone */ }
    close();
    await refresh();
    toast("Signed out.");
  }

  function init() {
    modal = $("#authModal");
    card = modal && $(".modal-card", modal);
    notice = $("#authNotice");

    document.addEventListener("click", (e) => {
      const el = e.target.closest("[data-auth]");
      if (!el) return;
      e.preventDefault();
      const a = el.dataset.auth;
      if (a === "logout") signOut(); else open();
    });
    document.addEventListener("click", (e) => {
      const menu = $("#userMenu");
      if (menu && !e.target.closest(".user") && !e.target.closest(".user-menu")) menu.classList.remove("open");
    });
    if (modal) {
      $$(".modal [data-close]", modal).forEach((el) => el.addEventListener("click", close));
    }
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
    const go = $("#discordSignIn");
    if (go) go.addEventListener("click", () => {
      if (!state.configured.discord) {
        showNotice("Discord login needs DISCORD_CLIENT_ID in .env. Restart the server after adding it.");
        return;
      }
      location.href = "/api/auth/discord";
    });
    const dev = $("#devSignIn");
    if (dev) dev.addEventListener("click", () => { location.href = "/api/auth/dev"; });

    const params = new URLSearchParams(location.search);
    if (params.get("paid")) toast("Payment received. Your order is in Orders.");
    if (params.get("cancel")) toast("Checkout cancelled.");
    if (params.get("auth_error")) toast(params.get("auth_error"));
    if (params.toString()) history.replaceState(null, "", location.pathname + location.hash);

    return ready;
  }

  window.BorealisAuth = {
    init,
    open,
    close,
    signOut,
    onChange: (fn) => { listeners.add(fn); if (state.ready) fn(state); },
    get session() { return state.user; },
    get state() { return state; },
  };
})();
