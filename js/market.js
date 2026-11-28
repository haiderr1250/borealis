/* ============================================================
   Borealis — marketplace pages
   Listing detail + checkout, orders, seller dashboard, admin.
   Data comes from /api; the app shell calls these renderers.
   ============================================================ */
(() => {
  "use strict";

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const api = () => window.BorealisAPI.api;
  const toast = (m) => window.BorealisUI && window.BorealisUI.toast(m);
  const st = () => window.BorealisAuth.state;

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (cents) => `$${(Number(cents || 0) / 100).toFixed(2)}`;
  const day = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  };
  const catLabel = (id) => {
    const s = (window.BOREALIS.sections || []).find((x) => x.id === id);
    return s ? s.label : (id || "Listing");
  };
  const icon = (name) => {
    const p = {
      lock: '<rect x="3.5" y="7" width="9" height="6.5" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/>',
      arrow: '<path d="M3 8h10M9 4l4 4-4 4"/>',
      copy: '<rect x="5" y="5" width="8" height="8" rx="1.5"/><path d="M11 5V3.5A1.5 1.5 0 0 0 9.5 2H3.5A1.5 1.5 0 0 0 2 3.5v6A1.5 1.5 0 0 0 3.5 11H5"/>',
      shop: '<path d="M2.5 6.5l1.2-4h8.6l1.2 4M2.5 6.5h11M3.5 6.5v7h9v-7M6.5 13.5v-4h3v4"/>',
    };
    return `<svg class="i" viewBox="0 0 16 16" aria-hidden="true">${p[name] || p.arrow}</svg>`;
  };

  /* ---------- generic UI modal ---------- */
  let uiModal = null;
  function bindModal() {
    uiModal = $("#uiModal");
    if (!uiModal) return;
    $$("[data-uiclose]", uiModal).forEach((el) => el.addEventListener("click", closeUI));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeUI(); });
    document.addEventListener("click", (e) => {
      const copy = e.target.closest("[data-copy]");
      if (!copy) return;
      const text = copy.dataset.copy;
      const done = () => { copy.textContent = "Copied"; setTimeout(() => { copy.textContent = "Copy"; }, 1400); };
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(done).catch(() => {});
      else done();
    });
  }
  function openUI(html) {
    if (!uiModal) return;
    $("#uiBody").innerHTML = html;
    uiModal.classList.add("open");
    uiModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("locked");
  }
  function closeUI() {
    if (!uiModal || !uiModal.classList.contains("open")) return;
    uiModal.classList.remove("open");
    uiModal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("locked");
  }
  bindModal();

  function go(hash) {
    if (location.hash === hash) {
      if (window.BorealisApp) window.BorealisApp.rerender();
    } else {
      location.hash = hash;
    }
  }

  /* ---------- shared blocks ---------- */
  function gateHTML(label) {
    const s = st();
    const invite = s.invite || (window.BOREALIS && window.BOREALIS.discord) || "#";
    return `<div class="gate" style="--i:1">
      <span class="gate-ico">${icon("lock")}</span>
      <div class="gate-copy">
        <h3>${esc(label || "The marketplace")} is members-only.</h3>
        <p>Access is handed out by role in the Discord. Sign in with an account that already has the role, or ask for one. Sellers get their own shop the same way.</p>
      </div>
      <div class="gate-actions">
        ${s.user
          ? `<a class="btn btn-primary" href="${esc(invite)}" target="_blank" rel="noopener">Request access</a>`
          : `<button class="btn btn-primary" data-auth="login" type="button">Sign in with Discord</button>`}
        <a class="btn btn-ghost" href="${esc(invite)}" target="_blank" rel="noopener">Join the server</a>
      </div>
    </div>`;
  }

  function signInGate(msg) {
    return `<div class="gate" style="--i:0">
      <span class="gate-ico">${icon("lock")}</span>
      <div class="gate-copy"><h3>${esc(msg)}</h3><p>Discord is the only door — it decides what you can see and what you can sell.</p></div>
      <div class="gate-actions"><button class="btn btn-primary" data-auth="login" type="button">Sign in with Discord</button></div>
    </div>`;
  }

  function statusChip(status, settled) {
    const label = settled ? "settled" : status === "pending" ? "awaiting payment" : status === "paid" ? "paid" : status;
    return `<span class="status status-${esc(settled ? "settled" : status)}">${esc(label)}</span>`;
  }

  function deliveryBlock(text) {
    if (!text) return "";
    return `<div class="delivery">
      <div class="delivery-head"><span class="mono">Delivery</span><button class="mini-btn" data-copy="${esc(text)}" type="button">Copy</button></div>
      <pre>${esc(text)}</pre>
    </div>`;
  }

  /* ============================================================
     Listing page
     ============================================================ */
  function listingHTML(id) {
    queueMicrotask(() => loadListing(id));
    return `<div class="page" id="listingPage"><div class="empty" style="--i:0">
      <span class="empty-mark"></span><span class="empty-title">Loading listing…</span></div></div>`;
  }

  async function loadListing(id) {
    let d;
    try {
      d = await api()("/api/listings/" + encodeURIComponent(id), {});
    } catch (e) {
      const host = $("#listingPage");
      if (host) host.innerHTML = `<div class="gate"><div class="gate-copy"><h3>Could not load this listing.</h3><p>${esc(e.message)}</p></div></div>`;
      return;
    }
    const host = $("#listingPage");
    if (!host) return;
    if (d.gated) {
      host.innerHTML = `<div class="page">
        <div class="product">
          <div class="product-main">
            <a class="back" href="#/${esc(d.listing.category)}">${icon("arrow")} ${esc(catLabel(d.listing.category))}</a>
            <h2 class="product-title">${esc(d.listing.title)}</h2>
            <p class="product-note">${money(d.listing.price)} — members-only listing.</p>
          </div>
        </div>
        ${gateHTML("This listing")}
      </div>`;
      return;
    }

    const l = d.listing;
    const s = st();
    let buy;
    if (d.owner) {
      buy = `<a class="btn btn-ghost" href="#/sell">Manage in your shop ${icon("arrow")}</a>`;
    } else if (d.owned) {
      buy = `<div class="owned-tag">Purchased</div>${deliveryBlock(d.delivery)}`;
    } else if (!s.user) {
      buy = `<button class="btn btn-primary" data-auth="login" type="button">Sign in to buy</button>`;
    } else if (!s.perm.access) {
      buy = `<p class="muted">Your account has no marketplace access yet.</p>`;
    } else {
      buy = `<button class="btn btn-primary" id="buyBtn" type="button">Buy now — ${money(l.price)}</button>`;
    }

    host.innerHTML = `<div class="page">
      <div class="product">
        <div class="product-main">
          <a class="back" href="#/${esc(l.category)}">${icon("arrow")} ${esc(catLabel(l.category))}</a>
          <div class="product-head">
            <span class="chip">${esc(catLabel(l.category))}</span>
            <h2 class="product-title">${esc(l.title)}</h2>
            <p class="product-shop">${icon("shop")} ${esc(l.shop || "shop")}</p>
          </div>
          ${l.note ? `<p class="product-note">${esc(l.note)}</p>` : ""}
          ${l.description ? `<div class="product-desc">${esc(l.description)}</div>` : ""}
          <div class="product-meta mono">Listed ${esc(day(l.created))}${d.shop && d.shop.about ? ` · ${esc(d.shop.name)}: ${esc(d.shop.about)}` : ""}</div>
        </div>
        <aside class="buy-panel">
          <div class="buy-price">${money(l.price)}</div>
          <div class="buy-actions">${buy}</div>
          <p class="muted small">Payment goes to the marketplace account; the seller is paid out from it. Delivery unlocks as soon as the payment clears.</p>
        </aside>
      </div>
    </div>`;

    const btn = $("#buyBtn");
    if (btn) btn.addEventListener("click", () => startCheckout(l));
  }

  async function startCheckout(listing) {
    try {
      const { order } = await api()("/api/orders", { method: "POST", body: { listing_id: listing.id } });
      openPay(order, listing.title);
    } catch (e) {
      toast(e.message);
    }
  }

  /* ============================================================
     Checkout
     ============================================================ */
  function openPay(order, title) {
    const p = st().payments || {};
    const buttons = [];
    if (p.stripe) buttons.push(`<button class="btn btn-primary" data-pay="stripe" type="button">Pay by card</button>`);
    if (p.paypal) buttons.push(`<button class="btn ${p.stripe ? "btn-ghost" : "btn-primary"}" data-pay="paypal" type="button">Pay with PayPal</button>`);
    if (p.coinbase) buttons.push(`<button class="btn btn-ghost" data-pay="coinbase" type="button">Pay with crypto</button>`);
    if (p.mock) buttons.push(`<button class="btn btn-ghost" data-pay="test" type="button">Simulate payment (test)</button>`);
    if (!buttons.length) buttons.push(`<p class="muted">No payment rail is configured yet. Set Stripe, PayPal or Coinbase in .env.</p>`);
    openUI(`<div class="ui-pay">
      <span class="mono">Order ${esc(order.id.slice(-6).toUpperCase())}</span>
      <h3>${esc(title || "Checkout")}</h3>
      <p class="pay-amount">${money(order.amount)}</p>
      <div class="pay-btns">${buttons.join("")}</div>
      <p class="muted small">Delivery unlocks the moment the payment clears. Test mode settles instantly.</p>
    </div>`);
    $$("[data-pay]", $("#uiBody")).forEach((b) => b.addEventListener("click", () => pay(order.id, b.dataset.pay, b)));
  }

  async function pay(orderId, method, btn) {
    if (btn) { btn.disabled = true; btn.classList.add("busy"); }
    try {
      const r = await api()(`/api/orders/${orderId}/pay`, { method: "POST", body: { method } });
      if (r.redirect) { location.href = r.redirect; return; }
      if (r.mock) { closeUI(); toast("Test payment accepted."); go("#/orders"); return; }
    } catch (e) {
      toast(e.message);
      if (btn) { btn.disabled = false; btn.classList.remove("busy"); }
    }
  }

  /* ============================================================
     Orders
     ============================================================ */
  function ordersHTML() {
    queueMicrotask(() => loadOrders());
    return `<div class="page" id="ordersPage"><div class="empty" style="--i:0"><span class="empty-mark"></span><span class="empty-title">Loading orders…</span></div></div>`;
  }

  async function loadOrders() {
    const host = $("#ordersPage");
    if (!host) return;
    if (!st().user) { host.innerHTML = signInGate("Sign in to see your orders."); return; }
    let d;
    try { d = await api()("/api/orders"); } catch (e) { host.innerHTML = `<div class="gate"><div class="gate-copy"><h3>Could not load orders.</h3><p>${esc(e.message)}</p></div></div>`; return; }
    if (!$("#ordersPage")) return;
    const rows = d.orders || [];
    host.innerHTML = `<div class="page">
      <div class="block" style="--i:0">
        <div class="block-head"><h2>Orders</h2><span class="mono">${rows.length} total</span></div>
        ${rows.length ? `<div class="rows">${rows.map((o) => `
          <div class="row">
            <div class="row-main">
              <span class="row-title">${esc(o.title)}</span>
              <span class="row-sub">${esc(o.shop)} · ${esc(day(o.created))}${o.method ? ` · ${esc(o.method)}` : ""}</span>
            </div>
            <div class="row-right">
              <span class="row-amount">${money(o.amount)}</span>
              ${statusChip(o.status, false)}
              ${o.status === "pending" ? `<button class="btn btn-sm btn-primary" data-pay-order="${esc(o.id)}" data-pay-title="${esc(o.title)}" data-amount="${o.amount}" type="button">Pay</button>` : ""}
            </div>
            ${o.delivery ? `<div class="row-full">${deliveryBlock(o.delivery)}</div>` : ""}
          </div>`).join("")}</div>` : `<div class="empty"><span class="empty-mark"></span><span class="empty-title">No orders yet.</span><span class="empty-note">Listings you buy show up here with their delivery.</span><a class="link" href="#/cracks">Browse listings ${icon("arrow")}</a></div>`}
      </div></div>`;
    $$("[data-pay-order]").forEach((b) => b.addEventListener("click", () => {
      openPay({ id: b.dataset.payOrder, amount: Number(b.dataset.amount) }, b.dataset.payTitle);
    }));
  }

  /* ============================================================
     Seller dashboard
     ============================================================ */
  let sellDraft = { editing: null };

  function sellHTML() {
    queueMicrotask(() => loadSell());
    return `<div class="page" id="sellPage"><div class="empty" style="--i:0"><span class="empty-mark"></span><span class="empty-title">Loading shop…</span></div></div>`;
  }

  async function loadSell() {
    const host = $("#sellPage");
    if (!host) return;
    if (!st().user) { host.innerHTML = signInGate("Sign in to run a shop."); return; }
    let d;
    try { d = await api()("/api/seller"); } catch (e) { host.innerHTML = `<div class="gate"><div class="gate-copy"><h3>Could not load your shop.</h3><p>${esc(e.message)}</p></div></div>`; return; }
    if (!$("#sellPage")) return;

    if (!d.shop) {
      const app = d.application;
      if (app && app.status === "pending") {
        host.innerHTML = `<div class="page"><div class="panel" style="--i:0">
          <span class="mono">Application pending</span>
          <h3>${esc(app.shop_name)}</h3>
          <p class="muted">Sent ${esc(day(app.created_at))}. Staff review it in the admin panel or the Discord; once it clears, the shop builder appears here.</p>
        </div></div>`;
        return;
      }
      host.innerHTML = `<div class="page">
        <div class="panel" style="--i:0">
          <span class="mono">${app && app.status === "rejected" ? "Application rejected — reapply" : "Seller application"}</span>
          <h3>Open a shop</h3>
          <p class="muted">One application, reviewed by staff. Approved shops get listings, prices, and payouts.</p>
          <form id="applyForm" class="form">
            ${input("Shop name", "shop_name", app ? app.shop_name : "", "text", "maxlength=40", true)}
            ${textarea("About the shop", "about", "", "maxlength=600", false)}
            ${input("PayPal payout email", "payout_paypal", "", "email", "maxlength=120", false)}
            ${input("Crypto payout address", "payout_crypto", "", "text", "maxlength=200", false)}
            ${textarea("Pitch — what you sell", "pitch", "", "maxlength=600", true)}
            <button class="btn btn-primary" type="submit">Send application</button>
          </form>
        </div></div>`;
      $("#applyForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const f = e.target;
        try {
          await api()("/api/seller/apply", { method: "POST", body: Object.fromEntries(new FormData(f)) });
          toast("Application sent. Watch the Discord for review.");
          loadSell();
        } catch (err) { toast(err.message); }
      });
      return;
    }

    const shop = d.shop;
    const listings = d.listings || [];
    const sales = d.sales || [];
    sellDraft = { editing: null };

    host.innerHTML = `<div class="page">
      <div class="stat-row" style="--i:0">
        <div class="stat"><span class="mono">Shop</span><strong>${esc(shop.name)}</strong></div>
        <div class="stat"><span class="mono">Listings</span><strong>${listings.length}</strong></div>
        <div class="stat"><span class="mono">Sales</span><strong>${sales.filter((s) => s.status === "paid").length}</strong></div>
        <div class="stat"><span class="mono">Owed to you</span><strong>${money(d.owed || 0)}</strong></div>
      </div>

      <div class="panel" style="--i:1">
        <div class="panel-head"><h3>Shop settings</h3></div>
        <form id="shopForm" class="form form-grid">
          ${input("Name", "name", shop.name, "text", "maxlength=40", true)}
          ${input("PayPal payout email", "payout_paypal", shop.payout_paypal, "email", "maxlength=120", false)}
          ${input("Crypto payout address", "payout_crypto", shop.payout_crypto, "text", "maxlength=200", false)}
          ${textarea("About", "about", shop.about, "maxlength=600", false)}
          <button class="btn btn-ghost" type="submit">Save shop</button>
        </form>
      </div>

      <div class="panel" style="--i:2">
        <div class="panel-head"><h3 id="listingFormTitle">New listing</h3><button class="btn btn-sm btn-ghost" id="listingCancel" type="button" hidden>Cancel edit</button></div>
        <form id="listingForm" class="form form-grid">
          ${input("Title", "title", "", "text", "maxlength=120", true)}
          <label class="field"><span>Category</span><select class="input" name="category">
            ${(window.BOREALIS.sections || []).map((s) => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join("")}
          </select></label>
          ${input("Price (USD)", "price", "", "text", "inputmode=decimal placeholder=9.99", true)}
          ${input("Short note", "note", "", "text", "maxlength=200", false)}
          ${textarea("Description", "description", "", "maxlength=4000", false)}
          ${textarea("Delivery — what the buyer receives (text, link, key)", "delivery", "", "maxlength=4000", true)}
          <label class="check"><input type="checkbox" name="published" checked> Published</label>
          <button class="btn btn-primary" type="submit" id="listingSubmit">Publish listing</button>
        </form>
      </div>

      <div class="panel" style="--i:3">
        <div class="panel-head"><h3>Listings</h3><span class="mono">${listings.length}</span></div>
        ${listings.length ? `<div class="rows">${listings.map((l) => `
          <div class="row">
            <div class="row-main"><span class="row-title">${esc(l.title)}</span>
              <span class="row-sub">${esc(catLabel(l.category))} · ${esc(day(l.created))}</span></div>
            <div class="row-right"><span class="row-amount">${money(l.price)}</span>
              ${l.published ? `<span class="status status-paid">live</span>` : `<span class="status status-pending">draft</span>`}
              <button class="mini-btn" data-edit="${esc(l.id)}" type="button">Edit</button>
              <button class="mini-btn danger" data-del="${esc(l.id)}" type="button">Delete</button></div>
          </div>`).join("")}</div>` : `<div class="empty"><span class="empty-mark"></span><span class="empty-title">No listings yet.</span><span class="empty-note">The form above publishes your first one.</span></div>`}
      </div>

      <div class="panel" style="--i:4">
        <div class="panel-head"><h3>Sales</h3><span class="mono">${sales.length}</span></div>
        ${sales.length ? `<div class="rows">${sales.map((s) => `
          <div class="row"><div class="row-main"><span class="row-title">${esc(s.title)}</span>
            <span class="row-sub">${esc(day(s.created))}${s.method ? " · " + esc(s.method) : ""}</span></div>
            <div class="row-right"><span class="row-amount">${money(s.amount - s.fee)}</span>
            ${statusChip(s.status, s.settled)}</div></div>`).join("")}</div>` : `<div class="empty"><span class="empty-mark"></span><span class="empty-title">No sales yet.</span><span class="empty-note">Orders against your listings land here.</span></div>`}
      </div>
    </div>`;

    $("#shopForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await api()("/api/seller/shop", { method: "POST", body: Object.fromEntries(new FormData(e.target)) });
        toast("Shop saved.");
        loadSell();
      } catch (err) { toast(err.message); }
    });

    const form = $("#listingForm");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      data.published = form.published.checked;
      try {
        if (sellDraft.editing) await api()(`/api/seller/listings/${sellDraft.editing}`, { method: "POST", body: data });
        else await api()("/api/seller/listings", { method: "POST", body: data });
        toast(sellDraft.editing ? "Listing updated." : "Listing published.");
        loadSell();
      } catch (err) { toast(err.message); }
    });

    $("#listingCancel").addEventListener("click", () => loadSell());

    $$("[data-edit]").forEach((b) => b.addEventListener("click", () => {
      const l = listings.find((x) => x.id === b.dataset.edit);
      if (!l) return;
      sellDraft.editing = l.id;
      form.title.value = l.title;
      form.category.value = l.category;
      form.price.value = (l.price / 100).toFixed(2);
      form.note.value = l.note || "";
      form.description.value = l.description || "";
      form.delivery.value = l.delivery || "";
      form.published.checked = l.published;
      $("#listingFormTitle").textContent = "Edit listing";
      $("#listingSubmit").textContent = "Save changes";
      $("#listingCancel").hidden = false;
      form.scrollIntoView({ behavior: "smooth", block: "center" });
    }));

    $$("[data-del]").forEach((b) => b.addEventListener("click", async () => {
      if (!window.confirm("Delete this listing? Orders already placed keep their snapshot.")) return;
      try {
        await api()(`/api/seller/listings/${b.dataset.del}`, { method: "DELETE" });
        toast("Listing deleted.");
        loadSell();
      } catch (err) { toast(err.message); }
    }));
  }

  /* ============================================================
     Admin
     ============================================================ */
  function adminHTML() {
    queueMicrotask(() => loadAdmin());
    return `<div class="page" id="adminPage"><div class="empty" style="--i:0"><span class="empty-mark"></span><span class="empty-title">Loading admin…</span></div></div>`;
  }

  async function loadAdmin() {
    const host = $("#adminPage");
    if (!host) return;
    if (!st().user) { host.innerHTML = signInGate("Sign in to open the admin panel."); return; }
    let d;
    try { d = await api()("/api/admin/overview"); } catch (e) {
      host.innerHTML = `<div class="gate"><div class="gate-copy"><h3>No access.</h3><p>${esc(e.message)}</p></div></div>`;
      return;
    }
    const [bot, mem] = await Promise.all([
      api()("/api/admin/bot").catch(() => null),
      api()("/api/admin/members").catch(() => null),
    ]);
    if (!$("#adminPage")) return;
    const members = (mem && mem.members) || [];
    const targets = (bot && bot.targets) || [];

    const apps = d.applications || [];
    const pendingApps = apps.filter((a) => a.status === "pending");
    const shops = d.shops || [];
    const orders = d.orders || [];

    host.innerHTML = `<div class="page">
      <div class="stat-row" style="--i:0">
        <div class="stat"><span class="mono">Gross</span><strong>${money(d.gross)}</strong></div>
        <div class="stat"><span class="mono">Fees</span><strong>${money(d.fees)}</strong></div>
        <div class="stat"><span class="mono">Unpaid orders</span><strong>${d.pending || 0}</strong></div>
      </div>

      <div class="panel" style="--i:1">
        <div class="panel-head"><h3>Seller applications</h3><span class="mono">${pendingApps.length} pending</span></div>
        ${pendingApps.length ? `<div class="rows">${pendingApps.map((a) => `
          <div class="row">
            <div class="row-main"><span class="row-title">${esc(a.shop_name)} — ${esc(a.user)}</span>
              <span class="row-sub">${esc(day(a.created))}${a.pitch ? " · " + esc(a.pitch) : ""}</span>
              ${a.payout_paypal ? `<span class="row-sub">PayPal ${esc(a.payout_paypal)}</span>` : ""}
              ${a.payout_crypto ? `<span class="row-sub">Crypto ${esc(a.payout_crypto)}</span>` : ""}</div>
            <div class="row-right">
              <button class="mini-btn ok" data-app="${esc(a.id)}" data-app-action="approve" type="button">Approve</button>
              <button class="mini-btn danger" data-app="${esc(a.id)}" data-app-action="reject" type="button">Reject</button></div>
          </div>`).join("")}</div>` : `<div class="empty"><span class="empty-mark"></span><span class="empty-title">Nothing to review.</span></div>`}
      </div>

      <div class="panel" style="--i:2">
        <div class="panel-head"><h3>Grant access</h3><span class="mono">manual override</span></div>
        <form id="accessForm" class="inline-form">
          <input class="input" name="user_id" placeholder="Discord user ID" inputmode="numeric" required>
          <button class="btn btn-sm btn-ghost" data-access="grant" type="submit">Grant</button>
          <button class="btn btn-sm btn-ghost" data-access="revoke" type="submit">Revoke</button>
        </form>
        <p class="muted small">Role grants in Discord do the same thing and refresh within a minute.</p>
      </div>

      <div class="panel" style="--i:3">
        <div class="panel-head"><h3>Shops</h3><span class="mono">${shops.length}</span></div>
        ${shops.length ? `<div class="rows">${shops.map((s) => `
          <div class="row"><div class="row-main"><span class="row-title">${esc(s.name)} — ${esc(s.owner)}</span>
            <span class="row-sub">${s.listings} listings · owed ${money(s.owed)}${s.payout_crypto ? " · crypto " + esc(s.payout_crypto) : ""}${s.payout_paypal ? " · PayPal " + esc(s.payout_paypal) : ""}</span></div></div>`).join("")}</div>` : `<div class="empty"><span class="empty-mark"></span><span class="empty-title">No shops yet.</span></div>`}
      </div>

      <div class="panel" style="--i:5">
        <div class="panel-head"><h3>Bot &amp; authorisation</h3><span class="mono">${bot && bot.configured.token ? "token set" : "no token"}</span></div>
        <div class="rows">
          <div class="row"><div class="row-main"><span class="row-title">Add the bot to a server</span>
            <span class="row-sub">Administrator (or BOT_ADMIN_ROLE_IDS) runs /permissions and /move. Everyone else is refused.</span></div>
            <div class="row-right">${bot && bot.authorize ? `<a class="mini-btn" href="${esc(bot.authorize)}" target="_blank" rel="noopener">Authorize</a>` : `<span class="mono">set DISCORD_CLIENT_ID</span>`}</div></div>
          <div class="row"><div class="row-main"><span class="row-title">Commands</span>
            <span class="row-sub">/permissions grant|revoke marketplace|seller · /move user server</span></div>
            <div class="row-right"><span class="mono">${bot && bot.configured.publicKey ? "public key set" : "set DISCORD_PUBLIC_KEY"}</span></div></div>
          <div class="row"><div class="row-main"><span class="row-title">Target servers</span>
            <span class="row-sub">${targets.length ? targets.map((t) => `${esc(t.label)} (${esc(t.id)})`).join(" · ") : "Set MOVE_TARGETS in .env: label:guildId,label:guildId — bot must be in each."}</span></div></div>
        </div>
      </div>

      <div class="panel" style="--i:6">
        <div class="panel-head"><h3>Members</h3><span class="mono">${members.length} signed in</span></div>
        ${members.length ? `<div class="rows">${members.slice(0, 60).map((m) => `
          <div class="row">
            <div class="row-main"><span class="row-title">${esc(m.name)}</span>
              <span class="row-sub">${esc(m.id)} · ${esc(m.joined ? day(m.joined) : "")}${m.admin ? " · admin" : m.seller ? " · seller" : m.access ? " · member" : ""}${m.moved ? ` · moved to ${esc(m.moved.server)}` : ""}</span></div>
            <div class="row-right">${targets.length ? `<select class="input mini" data-move-server>${targets.map((t) => `<option value="${esc(t.label)}">${esc(t.label)}</option>`).join("")}</select>
              <button class="mini-btn" data-move="${esc(m.id)}" type="button">Move</button>` : `<span class="mono">no targets</span>`}</div>
          </div>`).join("")}</div>` : `<div class="empty"><span class="empty-mark"></span><span class="empty-title">Nobody has signed in yet.</span></div>`}
      </div>

      <div class="panel" style="--i:4">
        <div class="panel-head"><h3>Orders</h3><span class="mono">${orders.length}</span></div>
        ${orders.length ? `<div class="rows">${orders.slice(0, 40).map((o) => `
          <div class="row">
            <div class="row-main"><span class="row-title">${esc(o.title)}</span>
              <span class="row-sub">${esc(o.buyer)} → ${esc(o.seller)} · ${esc(day(o.created))}${o.method ? " · " + esc(o.method) : ""}</span></div>
            <div class="row-right"><span class="row-amount">${money(o.amount)} <em class="fee">fee ${money(o.fee)}</em></span>
              ${statusChip(o.status, o.settled)}
              ${o.status === "pending" ? `<button class="mini-btn ok" data-confirm="${esc(o.id)}" type="button">Mark paid</button>` : ""}
              ${o.status !== "pending" && !o.settled ? `<button class="mini-btn" data-settle="${esc(o.id)}" type="button">Settle</button>` : ""}</div>
          </div>`).join("")}</div>` : `<div class="empty"><span class="empty-mark"></span><span class="empty-title">No orders yet.</span></div>`}
      </div>
    </div>`;

    $$("[data-app]").forEach((b) => b.addEventListener("click", async () => {
      try {
        await api()("/api/admin/applications", { method: "POST", body: { id: b.dataset.app, action: b.dataset.appAction } });
        toast(b.dataset.appAction === "approve" ? "Shop approved." : "Application rejected.");
        loadAdmin();
      } catch (err) { toast(err.message); }
    }));

    const af = $("#accessForm");
    af.addEventListener("submit", async (e) => {
      e.preventDefault();
      const submitter = e.submitter;
      const action = submitter && submitter.dataset.access === "revoke" ? "revoke" : "grant";
      try {
        await api()("/api/admin/access", { method: "POST", body: { user_id: af.user_id.value.trim(), action } });
        toast(action === "grant" ? "Access granted." : "Access revoked.");
        af.reset();
      } catch (err) { toast(err.message); }
    });

    $$("[data-confirm]").forEach((b) => b.addEventListener("click", async () => {
      try {
        await api()(`/api/admin/orders/${b.dataset.confirm}/confirm`, { method: "POST" });
        toast("Order marked paid.");
        loadAdmin();
      } catch (err) { toast(err.message); }
    }));
    $$("[data-settle]").forEach((b) => b.addEventListener("click", async () => {
      try {
        await api()(`/api/admin/orders/${b.dataset.settle}/settle`, { method: "POST" });
        toast("Order settled.");
        loadAdmin();
      } catch (err) { toast(err.message); }
    }));
    $$("[data-move]").forEach((b) => b.addEventListener("click", async () => {
      const picker = b.parentElement && b.parentElement.querySelector("[data-move-server]");
      const server = picker ? picker.value : "";
      try {
        const out = await api()("/api/admin/move", { method: "POST", body: { user_id: b.dataset.move, server } });
        toast(out.dm ? `Invite to ${out.server} sent.` : `Invite to ${out.server} made; DM blocked.`);
        loadAdmin();
      } catch (err) { toast(err.message); }
    }));
  }

  /* ---------- form helpers ---------- */
  function input(label, name, value, type, attrs, required) {
    return `<label class="field"><span>${esc(label)}</span>
      <input class="input" name="${name}" type="${type}" value="${esc(value)}" ${attrs || ""} ${required ? "required" : ""}></label>`;
  }
  function textarea(label, name, value, attrs, required) {
    return `<label class="field wide"><span>${esc(label)}</span>
      <textarea class="input" name="${name}" rows="3" ${attrs || ""} ${required ? "required" : ""}>${esc(value)}</textarea></label>`;
  }

  window.BorealisMarket = { gateHTML, money, listingHTML, ordersHTML, sellHTML, adminHTML };
})();
