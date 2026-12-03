/* refs. — test page only: sign-up gate after the second row, with drifting, draggable service icons behind it */
(() => {
  const ROWS = 2;
  const HOSTS = ['godly.design', 'refero.design', 'mobbin.com', 'lucide.dev', 'dribbble.com', 'behance.net', 'figma.com', 'framer.com',
    'webflow.com', 'awwwards.com', 'land-book.com', 'lapa.ninja', 'httpster.net', 'siteinspire.com', 'cosmos.so', 'are.na',
    'pinterest.com', 'savee.it', 'pentagram.com', 'cuberto.com', 'unsplash.com', 'fonts.google.com', 'spline.design', 'rive.app'];

  const gate = document.createElement('section');
  gate.className = 'gate';
  gate.innerHTML = `
    <div class="gate-field" aria-hidden="true"></div>
    <div class="gate-card">
      <h2>Log in or join for free<br>to continue browsing</h2>
      <button class="gate-btn" type="button" data-gate="google"><svg width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Continue with Google</button>
      <button class="gate-btn" type="button" data-gate="other">See other options</button>
      <p class="gate-legal">By continuing, you agree to refs.’s <a href="#" data-gate="terms">Terms of Service</a> and <a href="#" data-gate="privacy">Privacy Policy</a>.</p>
    </div>`;
  gate.addEventListener('click', e => { if (e.target.closest('[data-gate]')) e.preventDefault(); });   // CTAs are inert for now

  /* ---------- cut the feed after N rows and put the gate there ---------- */
  function apply() {
    const feed = document.getElementById('feed'), cards = [...feed.querySelectorAll('.card')];
    if (!cards.length) { gate.remove(); return; }
    const grid = feed.querySelector('.grid'), cols = getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length || 1;
    const keep = cols * ROWS;
    cards.forEach((c, i) => { c.hidden = i >= keep; });
    feed.querySelectorAll('section').forEach(s => { s.hidden = !s.querySelector('.card:not([hidden])'); });
    if (cards.length <= keep) { gate.remove(); return; }
    feed.appendChild(gate);
    field.start();
  }
  document.addEventListener('feedrender', apply);
  let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(apply, 120); });

  /* ---------- floating icons: slow drift with depth, grab and throw ---------- */
  const field = (() => {
    const box = gate.querySelector('.gate-field'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let items = [], W = 0, H = 0, raf = 0, last = 0, built = false, visible = true, drag = null;
    function build() {
      built = true;
      const api = window.RefsAPI;
      HOSTS.forEach((h, i) => {
        const el = document.createElement('div');
        const z = [.62, .8, 1, 1.18][i % 4];                       // depth: far ones are smaller, blurrier, fainter
        el.className = 'gi'; el.style.setProperty('--z', z);
        el.style.setProperty('--blur', z < .7 ? '1.6px' : z < .9 ? '.6px' : '0px');
        el.style.setProperty('--op', z < .7 ? .38 : z < .9 ? .55 : .72);
        el.innerHTML = `<img src="${api.fav(h)}" data-fb="${api.fav2(h)}" alt="" draggable="false">`;
        box.appendChild(el);
        const a = Math.random() * Math.PI * 2, sp = (6 + Math.random() * 10) * z;
        items.push({ el, z, x: 0, y: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, bvx: Math.cos(a) * sp, bvy: Math.sin(a) * sp,
          r: (Math.random() - .5) * 24, vr: (Math.random() - .5) * 6, ph: Math.random() * 6.28 });
      });
      size(true);
      items.sort((a, b) => a.z - b.z).forEach((it, i) => it.el.style.zIndex = i);
      box.addEventListener('pointerdown', down);
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }).observe(gate);
      new ResizeObserver(() => size(false)).observe(gate);
    }
    function size(scatter) {
      W = gate.clientWidth; H = gate.clientHeight;
      if (scatter) items.forEach(it => {                            // keep the middle clear for the card at start
        do { it.x = Math.random() * W; it.y = Math.random() * H; } while (Math.abs(it.x - W / 2) < 230 && Math.abs(it.y - H / 2) < 170);
      });
      paint();
    }
    function paint() { items.forEach(it => { it.el.style.transform = `translate3d(${it.x - 32}px,${it.y - 32}px,0) rotate(${it.r}deg) scale(${it.z})`; }); }
    function step(ts) {
      raf = 0; if (!visible || document.hidden) return;
      const dt = Math.min(.05, (ts - (last || ts)) / 1000); last = ts;
      const m = 48;
      for (const it of items) {
        if (it === drag?.it) continue;
        it.vx += (it.bvx - it.vx) * Math.min(1, dt * 1.6);          // thrown icons ease back to their drift
        it.vy += (it.bvy - it.vy) * Math.min(1, dt * 1.6);
        it.ph += dt * .8;
        it.x += it.vx * dt; it.y += (it.vy + Math.sin(it.ph) * 4) * dt;
        it.r += it.vr * dt; it.vr += (Math.sin(it.ph * .7) * 3 - it.vr) * dt * .5;
        if (it.x < -m) it.x = W + m; else if (it.x > W + m) it.x = -m;
        if (it.y < -m) it.y = H + m; else if (it.y > H + m) it.y = -m;
      }
      paint();
      raf = requestAnimationFrame(step);
    }
    function start() { if (!built) build(); if (still) { paint(); return; } if (!raf) { last = 0; raf = requestAnimationFrame(step); } }
    function down(e) {
      const el = e.target.closest('.gi'); if (!el) return;
      const it = items.find(x => x.el === el), b = box.getBoundingClientRect();
      e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('held');
      drag = { it, ox: e.clientX - b.left - it.x, oy: e.clientY - b.top - it.y, px: e.clientX, py: e.clientY, t: performance.now(), vx: 0, vy: 0 };
      const move = ev => {
        const now = performance.now(), k = Math.max(1, now - drag.t);
        drag.vx = (ev.clientX - drag.px) / k * 1000; drag.vy = (ev.clientY - drag.py) / k * 1000;
        drag.px = ev.clientX; drag.py = ev.clientY; drag.t = now;
        it.x = ev.clientX - b.left - drag.ox; it.y = ev.clientY - b.top - drag.oy; if (still) paint();
      };
      const up = () => {
        el.releasePointerCapture?.(e.pointerId); el.classList.remove('held');
        const cap = 900, v = Math.hypot(drag.vx, drag.vy), s = v > cap ? cap / v : 1;
        it.vx = drag.vx * s; it.vy = drag.vy * s; it.vr = (drag.vx / 60) || it.vr;
        drag = null; el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      };
      el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden && built) start(); });
    return { start };
  })();
})();
