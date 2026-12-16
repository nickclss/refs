/* refs. — pricing page: billing switch, waitlist, glyph field on the Lifetime card */
(() => {
  const $ = s => document.querySelector(s), A = window.Account, API = window.RefsAPI, page = $('#pricing');
  const PRICE = { month: ['$6', 'billed monthly'], year: ['$4', '$48 billed yearly, save 33%'] };
  let bill = 'year', plan = 'lifetime', back = null;

  const radios = [...page.querySelectorAll('[data-bill]')];
  function setBill(k) {
    if (k === bill) return; bill = k;
    radios.forEach(b => { const on = b.dataset.bill === k; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
    const p = $('#proPrice'); p.textContent = PRICE[k][0]; $('#proNote').textContent = PRICE[k][1];
    p.classList.remove('swap'); void p.offsetWidth; p.classList.add('swap');
  }
  radios.forEach(b => {
    b.tabIndex = b.dataset.bill === bill ? 0 : -1;
    b.addEventListener('click', () => setBill(b.dataset.bill));
    b.addEventListener('keydown', e => { if (!/^Arrow/.test(e.key)) return; e.preventDefault(); e.stopPropagation(); setBill(bill === 'year' ? 'month' : 'year'); radios.find(x => x.dataset.bill === bill).focus(); });
  });

  // live count and a taste of the library
  const IC = ['motionsites.ai', 'twomuch.studio', 'hera.video', 'littletroop.com', 'kittl.com', 'bestdesignsonx.com'];
  document.addEventListener('feedrender', () => {
    const n = API.refs.length; if (!n) return;
    document.querySelectorAll('[data-count]').forEach(x => { x.textContent = n; });
    $('#lifeIc').innerHTML = IC.map(h => `<img src="${API.fav(h)}" alt="">`).join('') + `<span>+${n - IC.length}</span>`;
  });

  /* ---------- waitlist: payments are not connected yet ---------- */
  const ov = $('#ovWait');
  const close = () => { ov.hidden = true; if (back && back.isConnected) back.focus({ preventScroll: true }); };
  page.addEventListener('click', e => {
    const b = e.target.closest('[data-plan]'); if (!b) return;
    plan = b.dataset.plan; back = b;
    const life = plan === 'lifetime', price = life ? '$99' : bill === 'year' ? '$48 a year' : '$6 a month';
    $('#wtTitle').textContent = (life ? 'Lifetime' : 'Pro') + ' opens soon';
    $('#wtText').textContent = `We’re setting up payments. Leave your email and we’ll hold ${price} for you.`;
    $('#wtErr').textContent = ''; if (A.user && !$('#wtMail').value) $('#wtMail').value = A.user.email;
    ov.hidden = false; $('#wtMail').focus({ preventScroll: true });
  });
  ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });
  ov.addEventListener('click', e => { if (e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !ov.hidden) close(); });
  $('#wtForm').addEventListener('submit', async e => {
    e.preventDefault();
    const mail = $('#wtMail').value.trim(), b = $('#wtSend');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) { $('#wtErr').textContent = 'Enter a valid email address.'; $('#wtMail').focus(); return; }
    $('#wtErr').textContent = '';
    if (!A.configured || A.failed) { API.toast('The waitlist opens soon'); return; }
    b.disabled = true;
    try { await A.joinWaitlist(mail, plan === 'lifetime' ? plan : 'pro_' + bill); close(); API.toast('You’re on the list', { icon: 'ok', ms: 3200 }); }
    catch (err) { $('#wtErr').textContent = 'Couldn’t save your email. Try again.'; }
    b.disabled = false;
  });

  /* ---------- glyphs on the Lifetime card, same language as the hero ---------- */
  const cv = $('#lifeFx'), x = cv.getContext('2d'), card = cv.parentElement, CW = 9, CH = 15, RAMP = ' ..··::-+=*', WORD = 'FOREVER.';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, on = false, raf = 0, last = 0;
  function size() {
    W = card.clientWidth; H = card.clientHeight; const d = Math.min(devicePixelRatio || 1, 2);
    cv.width = W * d; cv.height = H * d; x.setTransform(d, 0, 0, d, 0, 0);
    x.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace'; x.textBaseline = 'top';
  }
  function draw(ts) {
    const t = ts / 1000, ink = document.documentElement.dataset.theme === 'dark' ? '17,17,20' : '255,255,255', C = Math.ceil(W / CW), R = Math.ceil(H / CH);
    x.clearRect(0, 0, W, H);
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const u = c / C, v = r / R;
      let n = (Math.sin(u * 6 + t * .4) + Math.sin(v * 5 - t * .3 + u * 3) + Math.sin((u + v) * 8 + t * .5) * .7) * .17 + .42;
      n += (u - (W < 480 ? .86 : .62)) * 1.15;                                         // gathers on the right, clear of the copy
      if (n < .2) continue;
      n = Math.min(1, n); const ch = n > .82 ? WORD[(c + r * 3) % WORD.length] : RAMP[Math.min(RAMP.length - 1, Math.floor(n * RAMP.length))];
      if (ch !== ' ') { x.fillStyle = `rgba(${ink},${(.05 + n * .27).toFixed(3)})`; x.fillText(ch, c * CW, r * CH); }
    }
  }
  function loop(ts) { raf = 0; if (!on || document.hidden) return; if (ts - last > 50) { last = ts; draw(ts); } raf = requestAnimationFrame(loop); }
  const start = () => { if (!W) return; if (still) draw(4000); else if (on && !raf) raf = requestAnimationFrame(loop); };
  new ResizeObserver(() => { size(); start(); }).observe(card);
  new IntersectionObserver(([e]) => { on = e.isIntersecting; start(); }).observe(card);
  document.addEventListener('visibilitychange', start); addEventListener('themechange', start);
})();
