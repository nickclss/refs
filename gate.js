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

  /* ---------- one canvas of icons: drifts as a whole, hover lifts an icon, grab anywhere pans everything ---------- */
  const field = (() => {
    const box = gate.querySelector('.gate-field'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const SPEED = 8, TURN = Math.PI * 2 / 80;         // the whole sheet drifts at 24 px/s, its heading turns clockwise once every 80 s
    let ang = Math.PI * 1.15; const DRIFT = { x: Math.cos(ang) * SPEED, y: Math.sin(ang) * SPEED };
    let items = [], W = 0, H = 0, SW = 0, SH = 0, ox = 0, oy = 0, vx = DRIFT.x, vy = DRIFT.y;
    let raf = 0, last = 0, built = false, visible = true, drag = null;
    const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
    function build() {
      built = true; layout();
      box.addEventListener('pointerdown', down);
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }).observe(gate);
      new ResizeObserver(() => { const w = gate.clientWidth, h = gate.clientHeight; if (Math.abs(w - W) > 40 || Math.abs(h - H) > 40) layout(); }).observe(gate);
    }
    let T = 112;                                                      // tile size, scales with the viewport like the reference (~6.6% of width)
    function layout() {
      const api = window.RefsAPI; box.innerHTML = ''; items = [];
      W = gate.clientWidth; H = gate.clientHeight;
      T = Math.round(Math.min(132, Math.max(76, W * .066)));
      const SX = Math.round(T * 3.5), SY = Math.round(T * 1.75);      // staggered grid: every other row shifted by half a step
      const cols = Math.ceil(W / SX) + 2, rows = (Math.ceil(H / SY) + 2) + ((Math.ceil(H / SY) + 2) % 2);
      SW = cols * SX; SH = rows * SY;
      box.style.setProperty('--t', T + 'px');
      let n = 0;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const k = r * cols + c, h = HOSTS[(n++ * 7) % HOSTS.length];
        const el = document.createElement('div');
        el.className = 'gi';
        const op = [.55, .7, .85][Math.floor(rnd(k, 2) * 3)];
        el.style.setProperty('--op', op); el.style.setProperty('--z', 1); el.style.setProperty('--rot', '0deg'); el.style.setProperty('--blur', '0px');
        el.innerHTML = `<div class="gi-in"><img src="${'https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&size=128&url=' + encodeURIComponent('https://' + h)}" data-fb="${api.fav2(h)}" alt="" draggable="false"></div>`;
        box.appendChild(el);
        items.push({ el, bx: c * SX + (r % 2 ? SX / 2 : 0), by: r * SY });
      }
      paint();
    }
    const wrap = (v, m) => ((v % m) + m) % m;
    function paint() {
      for (const it of items) {
        const x = wrap(it.bx + ox, SW) - T * 2, y = wrap(it.by + oy, SH) - T * 2;
        it.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      }
    }
    function step(ts) {
      raf = 0; if (!visible || document.hidden) return;
      const dt = Math.min(.05, (ts - (last || ts)) / 1000); last = ts;
      ang += TURN * dt; DRIFT.x = Math.cos(ang) * SPEED; DRIFT.y = Math.sin(ang) * SPEED;   // y points down, so a growing angle turns clockwise
      if (!drag) { const k = Math.min(1, dt * 1.8); vx += (DRIFT.x - vx) * k; vy += (DRIFT.y - vy) * k; ox += vx * dt; oy += vy * dt; }
      paint();
      raf = requestAnimationFrame(step);
    }
    function start() { if (!built) build(); if (still) { paint(); return; } if (!raf) { last = 0; raf = requestAnimationFrame(step); } }
    function down(e) {
      if (e.button !== 0) return;
      e.preventDefault(); box.setPointerCapture(e.pointerId); box.classList.add('held');
      drag = { px: e.clientX, py: e.clientY, t: performance.now(), vx: 0, vy: 0 };
      const move = ev => {
        const now = performance.now(), dx = ev.clientX - drag.px, dy = ev.clientY - drag.py, k = Math.max(8, now - drag.t);
        ox += dx; oy += dy;
        drag.vx = drag.vx * .5 + dx / k * 1000 * .5; drag.vy = drag.vy * .5 + dy / k * 1000 * .5;
        drag.px = ev.clientX; drag.py = ev.clientY; drag.t = now;
        if (still) paint();
      };
      const up = () => {
        const cap = 1400, v = Math.hypot(drag.vx, drag.vy), s = v > cap ? cap / v : 1, idle = performance.now() - drag.t > 90;
        vx = idle ? 0 : drag.vx * s; vy = idle ? 0 : drag.vy * s;   // a flick keeps going, then settles back into the drift
        drag = null; box.classList.remove('held');
        box.removeEventListener('pointermove', move); box.removeEventListener('pointerup', up); box.removeEventListener('pointercancel', up);
      };
      box.addEventListener('pointermove', move); box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden && built) start(); });
    return { start };
  })();
})();
