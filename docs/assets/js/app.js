/* Borealis market — motion layer. transform/opacity only. */

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- reveal ---------- */
function initReveal() {
  const items = document.querySelectorAll('[data-reveal]');
  if (!items.length) return;
  if (reduce || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('in'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        const siblings = Array.from(el.parentElement?.children || []);
        const index = Math.min(siblings.filter((s) => s.hasAttribute?.('data-reveal')).indexOf(el), 8);
        el.style.transitionDelay = `${Math.max(index, 0) * 55}ms`;
        el.classList.add('in');
        io.unobserve(el);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
  );
  items.forEach((el) => io.observe(el));
}

/* ---------- count up ---------- */
function initCounts() {
  const nodes = document.querySelectorAll('[data-count]');
  if (!nodes.length) return;
  const run = (el) => {
    const target = Number(el.dataset.count) || 0;
    if (reduce) { el.textContent = target.toLocaleString('en-GB'); return; }
    el.textContent = '0';
    const start = performance.now();
    const dur = 1200;
    const step = (now) => {
      const t = Math.min((now - start) / dur, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = Math.round(target * eased).toLocaleString('en-GB');
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if (!('IntersectionObserver' in window)) { nodes.forEach(run); return; }
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      run(entry.target);
      io.unobserve(entry.target);
    }
  }, { threshold: 0.4 });
  nodes.forEach((el) => io.observe(el));
}

/* ---------- cursor spotlight ---------- */
function initSpot() {
  const spot = document.getElementById('spot');
  if (!spot || reduce || !window.matchMedia('(pointer: fine)').matches) return;
  let tx = innerWidth / 2, ty = innerHeight / 2;
  let x = tx, y = ty;
  let alive = false;
  addEventListener('pointermove', (e) => {
    tx = e.clientX; ty = e.clientY;
    if (!alive) { alive = true; document.body.classList.add('has-cursor'); }
  }, { passive: true });
  const frame = () => {
    x += (tx - x) * 0.12;
    y += (ty - y) * 0.12;
    spot.style.transform = `translate3d(${x - 260}px, ${y - 260}px, 0)`;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/* ---------- card tilt ---------- */
function initTilt() {
  if (reduce || !window.matchMedia('(pointer: fine)').matches) return;
  document.querySelectorAll('[data-tilt]').forEach((el) => {
    let raf = 0;
    let rx = 0, ry = 0, tRX = 0, tRY = 0, mx = 50, my = 0;
    const isCard = el.classList.contains('card');
    const frame = () => {
      rx += (tRX - rx) * 0.14;
      ry += (tRY - ry) * 0.14;
      el.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(${tRX || tRY ? -4 : 0}px)`;
      if (Math.abs(rx - tRX) > 0.02 || Math.abs(ry - tRY) > 0.02) raf = requestAnimationFrame(frame);
      else raf = 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    el.addEventListener('pointermove', (e) => {
      if (el.tagName === 'A' && e.target.closest('form')) return;
      const rect = el.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      tRX = (0.5 - py) * (isCard ? 5 : 7);
      tRY = (px - 0.5) * (isCard ? 6 : 8);
      mx = px * 100; my = py * 100;
      if (isCard) {
        el.style.setProperty('--mx', `${mx}%`);
        el.style.setProperty('--my', `${my}%`);
      }
      kick();
    });
    el.addEventListener('pointerleave', () => { tRX = 0; tRY = 0; kick(); });
  });
}

/* ---------- plan selector ---------- */
function initPlans() {
  const total = document.querySelector('[data-buy-total]');
  if (!total) return;
  const radios = document.querySelectorAll('input[name="plan"]');
  const up = () => {
    const checked = document.querySelector('input[name="plan"]:checked');
    const label = checked?.closest('.plan');
    if (!label?.dataset.price) return;
    const cents = Number(label.dataset.price);
    total.textContent = `£${(cents / 100).toFixed(2).replace(/\.00$/, '')}`;
    document.querySelectorAll('.plan').forEach((p) => p.classList.toggle('checked', p === label));
  };
  radios.forEach((r) => r.addEventListener('change', up));
  up();
}

/* ---------- wishlist ---------- */
function initWish() {
  document.querySelectorAll('form[data-wish]').forEach((form) => {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = form.querySelector('.wish-btn, .btn');
      try {
        const res = await fetch(form.action, {
          method: 'POST',
          headers: { accept: 'application/json' },
          body: new FormData(form),
          credentials: 'same-origin',
        });
        if (res.status === 401 || res.redirected) {
          location.href = `/login?next=${encodeURIComponent(location.pathname)}`;
          return;
        }
        const data = await res.json();
        if (!data.ok) throw new Error();
        button?.classList.toggle('on', data.wishlisted);
        button?.classList.remove('pop');
        void button?.offsetWidth;
        button?.classList.add('pop');
        if (button?.classList.contains('wish-btn')) {
          button.setAttribute('aria-label', data.wishlisted ? 'Remove from wishlist' : 'Save to wishlist');
        } else if (button) {
          button.innerHTML = data.wishlisted
            ? button.innerHTML.replace('Save to wishlist', 'On your wishlist')
            : button.innerHTML.replace('On your wishlist', 'Save to wishlist');
        }
        toast(data.wishlisted ? 'Saved to your wishlist' : 'Removed from your wishlist');
      } catch {
        form.submit();
      }
    });
  });
}

/* ---------- toast ---------- */
let toastTimer = 0;
function toast(message) {
  const el = document.querySelector('[data-toast]');
  if (!el || !message) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 4200);
}

function initFlash() {
  const message = document.body.dataset.flash;
  if (message) setTimeout(() => toast(message), 350);
}

/* ---------- drawer ---------- */
function initDrawer() {
  const burger = document.querySelector('[data-burger]');
  const drawer = document.querySelector('[data-drawer]');
  if (!burger || !drawer) return;
  burger.addEventListener('click', () => {
    const open = drawer.classList.toggle('open');
    burger.setAttribute('aria-expanded', String(open));
  });
  drawer.addEventListener('click', (e) => {
    if (e.target.tagName === 'A') drawer.classList.remove('open');
  });
}

/* ---------- search hotkeys ---------- */
function initKeys() {
  const input = document.querySelector('.search input');
  if (!input) return;
  addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') || document.activeElement?.isContentEditable;
    if ((e.key === '/' && !typing) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
      e.preventDefault();
      input.focus();
      input.select();
    }
    if (e.key === 'Escape' && document.activeElement === input) input.blur();
  });
}

/* ---------- sort select ---------- */
function initSort() {
  document.querySelectorAll('[data-nav-select]').forEach((select) => {
    select.addEventListener('change', () => {
      const url = new URL(location.href);
      if (select.value) url.searchParams.set('sort', select.value);
      else url.searchParams.delete('sort');
      location.href = url.toString();
    });
  });
}

/* ---------- hero particle field ---------- */
function initHeroCanvas() {
  const canvas = document.getElementById('hero-canvas');
  if (!canvas || reduce) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const host = canvas.parentElement;
  let width = 0, height = 0, dpr = 1;
  let particles = [];
  let frame = 0;
  let visible = true;
  const dot = 'rgba(149, 125, 255, 0.7)';
  const line = '124, 92, 255';

  const size = () => {
    const rect = host.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(90, Math.max(28, Math.round((width * height) / 26000)));
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.32,
      vy: (Math.random() - 0.5) * 0.32,
      r: Math.random() * 1.5 + 0.5,
    }));
  };

  const tick = () => {
    frame = 0;
    if (!visible) return;
    ctx.clearRect(0, 0, width, height);
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0) p.x = width; else if (p.x > width) p.x = 0;
      if (p.y < 0) p.y = height; else if (p.y > height) p.y = 0;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = dot;
      ctx.fill();
    }
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const a = particles[i], b = particles[j];
        const dx = a.x - b.x, dy = a.y - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > 16000) continue;
        const alpha = (1 - d2 / 16000) * 0.28;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = `rgba(${line}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    frame = requestAnimationFrame(tick);
  };

  const start = () => { if (!frame) frame = requestAnimationFrame(tick); };
  size();
  start();

  let resizeTimer = 0;
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(size, 180);
  }, { passive: true });

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true;
      if (visible) start();
      else if (frame) { cancelAnimationFrame(frame); frame = 0; }
    }, { threshold: 0 });
    io.observe(canvas);
  }
}

/* ---------- nav shrink ---------- */
function initHead() {
  const head = document.querySelector('[data-nav]');
  if (!head) return;
  let last = -1;
  const apply = () => {
    const scrolled = scrollY > 14;
    if (scrolled === last) return;
    last = scrolled;
    head.classList.toggle('scrolled', scrolled);
  };
  addEventListener('scroll', apply, { passive: true });
  apply();
}

initReveal();
initCounts();
initSpot();
initTilt();
initPlans();
initWish();
initFlash();
initDrawer();
initKeys();
initSort();
initHead();
initHeroCanvas();
