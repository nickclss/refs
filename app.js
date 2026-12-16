{
const { TYPES, classify, titleFrom, host } = window.Classify;
const TL = Object.fromEntries(TYPES);

/* ---------- config ---------- */
const DEFAULT_REPO = 'nickclss/refs';
const BRANCH = 'main';
const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} } };
function repoFromLocation() {
  const h = location.hostname, p = location.pathname.split('/').filter(Boolean);
  if (h.endsWith('.github.io')) return h.split('.')[0] + '/' + (p[0] && !p[0].includes('.') ? p[0] : h);
  return '';
}
let REPO = LS.get('refs.repo') || repoFromLocation() || DEFAULT_REPO;
let token = LS.get('refs.token') || '';

/* ---------- state ---------- */
let refs = [], fileSha = null, loaded = false, owner = false;
let tab = 'all', stack = '', q = '', sort = 'desc', month = '';
const localThumbs = new Map();
// guests see about GUEST_LIMIT cards (rounded up to a full row), then the sign-up gate. A free account sees FREE_LIMIT, then a link to the plans. Pro and the owner see everything.
const GUEST_LIMIT = 30, FREE_LIMIT = 60, Account = window.Account;
let view = '';                                                     // '' library, 'favorites' or 'mine' (the personal account)
// Library order: links added after the curation date (newest first), hand-picked niche finds (refs.json "rank"), the rest by date, household names last
const FRESH_SINCE = Date.UTC(2026, 11, 15);
const KNOWN = ['behance.net', 'dribbble.com', 'awwwards.com', 'land-book.com', 'lapa.ninja', 'mobbin.com', 'refero.design', 'godly.design', 'pinterest.com', 'figma.com', 'framer.com', 'webflow.com', 'freepik.com',
  'are.na', 'savee.it', 'savee.com', 'siteinspire.com', 'onepagelove.com', 'landingfolio.com', 'saaslandingpage.com', 'saaspo.com', 'pageflows.com', 'screenlane.com', 'httpster.net', 'thefwa.com', 'reallygoodemails.com',
  'abduzeedo.com', 'readymag.com', 'lucide.dev', 'iconscout.com', 'simpleicons.org', 'storyset.com', 'unblast.com', 'ls.graphics', 'untitledui.com', 'gsap.com', 'github.com', 'uxdesign.cc', 'uxcel.com', 'klingai.com',
  'recraft.ai', 'ideogram.ai', 'pentagram.com', 'artlebedev.ru', 'artlebedev.com', 'yandex.ru', 'base.org', 'youtube.com', 'youtu.be', 'drive.google.com'];
const known = u => { const h = host(u); return KNOWN.some(d => h === d || h.endsWith('.' + d)); };
const place = r => known(r.url) ? 1e6 : r.rank || (r.createdAt >= FRESH_SINCE ? 0 : 1e5);
let pricing = false;                                                // the #pricing page is open
const gated = () => !owner && !Account.pro && !view;
const isFav = id => Account.user ? Account.favs.has(id) : visitFavs.has(id);
const visitFavs = new Set(); let favHinted = false;                // until accounts are switched on, hearts live for this visit only
const mine = () => Account.mine.map(r => Object.assign(clean(r), { mine: true }));
const source = () => view === 'mine' ? mine() : view === 'favorites' ? refs.filter(r => isFav(r.id)) : refs;
const byId = id => refs.find(x => x.id === id) || mine().find(x => x.id === id);

/* ---------- helpers ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = u => { u = String(u || '').trim(); if (!u) return ''; if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(u)) u = 'https://' + u; u = u.replace(/^http:\/\//i, 'https://'); try { const x = new URL(u); return x.protocol === 'https:' && x.hostname.includes('.') ? x.href : ''; } catch (e) { return ''; } };
const pad = n => String(n).padStart(2, '0');
const dkey = t => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const mkey = t => dkey(t).slice(0, 7);
const dayLabel = t => { const now = new Date(), k = dkey(t); if (k === dkey(now)) return 'Today'; if (k === dkey(now - 864e5)) return 'Yesterday'; const d = new Date(t); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) }); };
const timeLabel = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const ICONS = new Set(window.REFS_ICONS || []);                   // sites with a crisp icon of their own in icons/, collected by tools/icons.py
const fav = h => ICONS.has(h) ? 'icons/' + h + '.webp' : 'https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&size=128&url=' + encodeURIComponent('https://' + h);
const fav2 = h => 'https://icons.duckduckgo.com/ip3/' + encodeURIComponent(h) + '.ico';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const b64enc = s => { const b = new TextEncoder().encode(s); let r = ''; for (let i = 0; i < b.length; i += 0x8000) r += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(r); };
const b64dec = s => new TextDecoder().decode(Uint8Array.from(atob(String(s).replace(/\s/g, '')), c => c.charCodeAt(0)));
const blobB64 = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(b); });
let tt = 0, pendingDone = null;
const CHECK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
function toast(msg, o = {}) {
  if (typeof o === 'number') o = { ms: o };
  const { ms = 2400, icon = '', action = null } = o;
  if (pendingDone) { const f = pendingDone; pendingDone = null; f(); }   // a newer toast commits a pending undo-able action
  const t = $('#toast'), was = t.classList.contains('on') ? t.getBoundingClientRect().width : 0;
  t.innerHTML = (icon === 'busy' ? '<i class="spin"></i>' : icon === 'ok' ? '<i class="ok">' + CHECK + '</i>' : '') + '<span class="tm"></span>' +
    (action ? `<button class="ta" type="button"><svg class="ring" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8"/></svg>${esc(action.label)}</button>` : '');
  t.querySelector('.tm').textContent = msg;
  t.classList.remove('burst'); void t.offsetWidth; if (icon === 'ok') t.classList.add('burst');
  t.classList.add('on');
  if (was) { const now = t.getBoundingClientRect().width; if (Math.abs(now - was) > 2) t.animate([{ width: was + 'px' }, { width: now + 'px' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
  clearTimeout(tt);
  if (action) {
    t.style.setProperty('--dur', ms + 'ms');
    pendingDone = action.done || null;
    t.querySelector('.ta').onclick = () => { clearTimeout(tt); pendingDone = null; action.fn(); };
  }
  if (ms) tt = setTimeout(() => { t.classList.remove('on'); if (pendingDone) { const f = pendingDone; pendingDone = null; f(); } }, ms);
}

function clean(r) {
  r = r && typeof r === 'object' ? r : {};
  const thumb = typeof r.thumb === 'string' && /^thumbs\/[\w.-]+\.(webp|png|jpe?g|gif)$/i.test(r.thumb) ? r.thumb : '';
  const image = typeof r.image === 'string' && /^https:\/\//.test(r.image) ? r.image : '';
  return {
    id: String(r.id || uid()).replace(/[^\w.-]/g, '').slice(0, 40) || uid(),
    url: norm(r.url), title: String(r.title || '').slice(0, 200), description: String(r.description || '').slice(0, 400),
    type: TL[r.type] ? r.type : 'other', stack: String(r.stack || '').slice(0, 40),
    tags: Array.isArray(r.tags) ? r.tags.map(x => String(x).slice(0, 32)).filter(Boolean).slice(0, 12) : [],
    note: String(r.note || '').slice(0, 1000), thumb, image, rank: Math.max(0, Math.floor(Number(r.rank)) || 0), createdAt: Number(r.createdAt) || Date.now()
  };
}
const store = r => { const o = { ...r }; for (const k of ['description', 'stack', 'note', 'thumb', 'image', 'rank']) if (!o[k]) delete o[k]; if (!o.tags.length) delete o.tags; return o; };

/* ---------- GitHub ---------- */
async function gh(path, opt = {}) {
  const r = await fetch('https://api.github.com/repos/' + REPO + path, { cache: 'no-store', ...opt, headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(opt.headers || {}) } });
  if (!r.ok) { const e = new Error('GitHub ' + r.status); e.status = r.status; throw e; }
  return r.status === 204 ? null : r.json();
}
async function fetchRemote() {
  try { const j = await gh('/contents/refs.json?ref=' + BRANCH); return { list: JSON.parse(b64dec(j.content)), sha: j.sha }; }
  catch (e) { if (e.status === 404) return { list: [], sha: null }; throw e; }
}
async function commitList(fn, message) {
  for (let i = 0; i < 3; i++) {
    const { list, sha } = await fetchRemote();
    const next = fn((Array.isArray(list) ? list : []).map(clean)).map(store);
    try {
      const r = await gh('/contents/refs.json', { method: 'PUT', body: JSON.stringify({ message, branch: BRANCH, content: b64enc(JSON.stringify(next, null, 1) + '\n'), ...(sha ? { sha } : {}) }) });
      fileSha = r.content.sha; refs = next.map(clean); render(); if (openId) openPanel(openId); return;
    } catch (e) { if (!(e.status === 409 || e.status === 422) || i === 2) throw e; }
  }
}
async function putFile(path, b64, message) {
  await gh('/contents/' + path, { method: 'PUT', body: JSON.stringify({ message, branch: BRANCH, content: b64 }) });
}

/* ---------- unfurl (Microlink) + image proxy (weserv) ---------- */
async function unfurl(url) {
  // 1) Microlink (fast, clean); 2) Jina reader fallback (parses og: tags from the page HTML)
  try {
    const r = await fetch('https://api.microlink.io/?url=' + encodeURIComponent(url));
    const j = await r.json();
    if (j.status === 'success') { const d = j.data || {}; return { title: d.title || '', description: d.description || '', publisher: d.publisher || '', image: d.image && d.image.url || '' }; }
  } catch (e) {}
  const r = await fetch('https://r.jina.ai/' + url, { headers: { 'X-Return-Format': 'html' } });
  if (!r.ok) throw Object.assign(new Error('unfurl'), { limit: r.status === 429 });
  const d = new DOMParser().parseFromString(await r.text(), 'text/html');
  const m = s => (d.querySelector(s) || { getAttribute: () => '' }).getAttribute('content') || '';
  let image = m('meta[property="og:image"]') || m('meta[name="og:image"]') || m('meta[name="twitter:image"]') || m('meta[property="twitter:image"]');
  try { image = image ? new URL(image, url).href : ''; } catch (e) { image = ''; }
  return { title: m('meta[property="og:title"]') || d.title || '', description: m('meta[property="og:description"]') || m('meta[name="description"]'), publisher: m('meta[property="og:site_name"]'), image };
}
async function screenshotOf(url) { return 'https://image.thum.io/get/width/1440/crop/756/noanimate/' + url; }
async function grabImage(src) {
  const r = await fetch('https://images.weserv.nl/?url=' + encodeURIComponent(src) + '&w=1200&h=630&fit=cover&a=top&output=webp&q=80');
  if (!r.ok) throw new Error('image');
  const b = await r.blob(); if (!/^image\//.test(b.type) || b.size < 500) throw new Error('image');
  return b;
}
async function shrink(f) {
  if (f.type === 'image/gif' && f.size < 4e6) return f;
  try { const bmp = await createImageBitmap(f); const s = Math.min(1, 1200 / bmp.width); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return await new Promise(r => c.toBlob(x => r(x || f), 'image/webp', .85)); } catch (e) { return f; }
}
async function uploadThumb(id, blob) {
  const ext = blob.type === 'image/gif' ? 'gif' : blob.type === 'image/png' ? 'png' : blob.type === 'image/jpeg' ? 'jpg' : 'webp';
  const path = 'thumbs/' + id + '-' + Date.now().toString(36) + '.' + ext;
  await putFile(path, await blobB64(blob), 'Cover for ' + id);
  localThumbs.set(path, URL.createObjectURL(blob));
  return path;
}

/* ---------- render ---------- */
function visible() {
  const s = q.trim().toLowerCase();
  let v = source().filter(r => (tab === 'all' || r.type === tab) && (!stack || r.stack.toLowerCase() === stack.toLowerCase()) && (!month || mkey(r.createdAt) === month));
  if (s) v = v.filter(r => [r.title, r.url, r.description, r.note, r.stack, r.tags.join(' '), TL[r.type]].join(' ').toLowerCase().includes(s));
  if (view === 'favorites') return v.sort((a, b) => Account.favs.get(b.id) - Account.favs.get(a.id));
  if (!view) { const at = new Map(v.map(r => [r, place(r)])); return v.sort((a, b) => at.get(a) - at.get(b) || b.createdAt - a.createdAt); }
  return v.sort((a, b) => sort === 'desc' ? b.createdAt - a.createdAt : a.createdAt - b.createdAt);
}
const shown = () => { const v = visible(); return gated() ? v.slice(0, guestCount()) : v; };
const gridCols = () => innerWidth <= 700 ? 1 : Math.max(1, Math.floor(($('#feed').clientWidth + 24) / 364));   // mirrors .grid in style.css
const guestCount = () => Math.ceil((Account.user ? FREE_LIMIT : GUEST_LIMIT) / gridCols()) * gridCols();
const prox = (u, w = 800) => 'https://images.weserv.nl/?url=' + encodeURIComponent(u) + '&w=' + w + '&h=' + Math.round(w * .525) + '&fit=cover&a=top&output=webp&q=82';
const ytId = u => { const m = String(u).match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|live\/|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/); return m ? m[1] : ''; };
function thumbSrc(r) {
  if (!r.thumb && !r.image && ytId(r.url)) return 'https://i.ytimg.com/vi/' + ytId(r.url) + '/hqdefault.jpg'; return r.thumb ? (localThumbs.get(r.thumb) || r.thumb) : r.image ? prox(r.image) : ''; }
function cover(r, h) { return `<span class="cov"><span class="cv"><img src="${esc(fav(h))}" alt="" loading="lazy"><b>${esc(h)}</b></span></span>`; }

function renderBar() {
  const src = source(), c = { all: src.length }; src.forEach(r => c[r.type] = (c[r.type] || 0) + 1);
  const keep = ['all'];
  $('#tabs').innerHTML = '<span class="ind" id="ind"></span>' + [['all', 'All'], ...TYPES].filter(([k]) => keep.includes(k) || c[k] || k === tab)
    .map(([k, l], i, arr) => `<button class="tab" role="tab" data-tab="${k}" aria-selected="${k === tab}">${esc(l)}${c[k] ? `<sup>${c[k]}</sup>` : ''}</button>${k === 'all' && arr[i + 1] ? '<i class="tsep" aria-hidden="true"></i>' : ''}`).join('');
  placeInd(lastTab !== tab); lastTab = tab;
  const months = [...new Set(src.map(r => mkey(r.createdAt)))].sort().reverse();
  monthOpts = [['', 'All time'], ...months.map(m => { const [y, mo] = m.split('-'); return [m, new Date(+y, +mo - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })]; })];
  $('#monthBtn span').textContent = (monthOpts.find(o => o[0] === month) || monthOpts[0])[1];
  const stacks = [...new Set(src.filter(r => r.type === 'code' && r.stack).map(r => r.stack))].sort();
  const st = $('#stacks'); st.hidden = tab !== 'code' || !stacks.length;
  st.innerHTML = ['', ...stacks].map(s => `<button class="sc" data-stack="${esc(s)}" aria-pressed="${s === stack}">${esc(s || 'All stacks')}</button>`).join('');
  $('#missN').textContent = refs.filter(r => !r.thumb).length || '';
  if (!view) renderHero(c);
  renderAccount();
}
// Segmented-control thumb (after Bluma Segmented): the leading edge stretches to the new tab, then the trailing edge catches up
let indPos = null, lastTab = null;
function placeInd(animate) {
  const a = document.querySelector('.tab[aria-selected=true]'), ind = $('#ind'), tabs = $('#tabs');
  if (!a || !ind) return;
  tabs.classList.toggle('ovf', tabs.scrollWidth > tabs.clientWidth + 2);
  const L = a.offsetLeft, W = a.offsetWidth, prev = indPos;
  ind.style.left = L + 'px'; ind.style.width = W + 'px';
  indPos = { L, W };
  if (!animate || !prev || (prev.L === L && prev.W === W) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const R = L + W, pR = prev.L + prev.W;
  const mid = L > prev.L ? { left: prev.L + 'px', width: (R - prev.L) + 'px' } : { left: L + 'px', width: (pR - L) + 'px' };
  ind.animate([{ left: prev.L + 'px', width: prev.W + 'px' }, { ...mid, offset: .42 }, { left: L + 'px', width: W + 'px' }],
    { duration: 460, easing: 'cubic-bezier(.33,.8,.25,1)' });
}
function card(r, i) {
  const h = host(r.url), t = r.title || h, src = thumbSrc(r);
  const img = src ? `<img src="${esc(src)}" alt="" loading="lazy" crossorigin="anonymous" data-fb="${esc(r.thumb ? 'https://raw.githubusercontent.com/' + REPO + '/' + BRANCH + '/' + r.thumb : r.image)}">` : '';
  const f = isFav(r.id);
  return `<article class="card${r.id === openId ? ' sel' : ''}" data-id="${esc(r.id)}" style="--i:${Math.min(i, 14)}">
    <a class="thumb t-${r.type}" href="?r=${esc(r.id)}" data-open="${esc(r.id)}" aria-label="${esc(t)} — details">${cover(r, h)}${img}${tab !== r.type ? `<span class="chip">${esc(TL[r.type])}</span>` : ''}</a>
    <div class="acts${f ? ' has-fav' : ''}">
      ${owner || r.mine ? `<button data-edit="${esc(r.id)}" aria-label="Edit" title="Edit">${ICON.edit}</button>` : ''}
      ${r.mine ? '' : `<button class="fv${f ? ' on' : ''}" data-fav="${esc(r.id)}" aria-pressed="${f}" aria-label="${f ? 'Remove from favorites' : 'Add to favorites'}" title="${f ? 'Remove from favorites' : 'Add to favorites'}">${ICON.heart}</button>`}
    </div>
    <div class="meta">
      <img class="fi" src="${esc(fav(h))}" data-fb="${esc(fav2(h))}" alt="" loading="lazy">
      <div class="mt">
        <a class="ttl" href="?r=${esc(r.id)}" data-open="${esc(r.id)}">${esc(t)}</a>
        <p class="desc">${esc(r.note || r.description || h)}</p>
      </div>
      <a class="go" href="${esc(r.url)}" target="_blank" rel="noopener" aria-label="Open ${esc(t)}" title="Open site">${ICON.arrow}</a>
    </div>
  </article>`;
}
function render() {
  renderBar();
  const feed = $('#feed');
  if (!loaded) { feed.innerHTML = `<div class="grid" style="margin-top:56px">${'<div class="skel"><i></i><i></i></div>'.repeat(8)}</div>`; return; }
  const all = visible(), v = shown();
  if (!v.length && view && !source().length) {
    feed.innerHTML = view === 'mine' ? '<div class="empty"><b>Keep your own links here</b>Only you can see them.<br><button class="btn primary" type="button" data-me="add">Add a link</button></div>'
      : '<div class="empty"><b>No favorites yet</b>Tap the heart on any reference to keep it here.<br><a class="btn primary" href="#all">Browse refs</a></div>';
    return;
  }
  if (!v.length) {
    feed.innerHTML = refs.length ? `<div class="empty"><b>Nothing found</b>Try another tab, month or search.</div>`
      : `<div class="empty"><b>No references yet</b>${owner ? 'Paste a link anywhere on the page, or press N.' : 'Check back soon.'}</div>`;
    return;
  }
  if (openId && !byId(openId)) closePanel();
  if (gated() || view) {                               // one even grid, no day labels
    feed.innerHTML = `<section class="flat"><div class="grid">${v.map(card).join('')}</div></section>`;
    document.dispatchEvent(new CustomEvent('feedrender', { detail: { more: all.length > v.length } }));
    return;
  }
  const groups = [];
  const today = dkey(Date.now());
  for (const k of ['Today', 'Earlier']) { const items = v.filter(r => (dkey(r.createdAt) === today) === (k === 'Today')); if (items.length) groups.push({ k, items }); }
  let n = 0;
  feed.innerHTML = groups.map(g => `<section><div class="day"><span>${g.k}</span></div><div class="grid">${g.items.map(r => card(r, n++)).join('')}</div></section>`).join('');
  document.dispatchEvent(new CustomEvent('feedrender', { detail: { more: false } }));
}
// images: fade in on load, fall back to raw.githubusercontent, then to the cover
const toneCanvas = document.createElement('canvas'); toneCanvas.width = toneCanvas.height = 8;
function cornerTone(img) {
  try {
    const x = toneCanvas.getContext('2d', { willReadFrequently: true }), w = img.naturalWidth, h = img.naturalHeight;
    x.clearRect(0, 0, 8, 8); x.drawImage(img, w * .72, 0, w * .28, h * .32, 0, 0, 8, 8);
    const d = x.getImageData(0, 0, 8, 8).data; let s = 0;
    for (let i = 0; i < d.length; i += 4) s += .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2];
    return s / 64 / 255;
  } catch (e) { return 1; }
}
document.addEventListener('load', e => {
  const im = e.target;
  if (im.tagName !== 'IMG' || !im.parentElement || !im.parentElement.classList.contains('thumb')) return;
  im.classList.add('ok');
  const c = im.closest('.card'); if (c) c.classList.toggle('dark', cornerTone(im) < .5);
}, true);
document.addEventListener('error', e => {
  const im = e.target; if (im.tagName !== 'IMG') return;
  if (im.dataset.fb) { const f = im.dataset.fb; im.dataset.fb = ''; im.src = f; return; }
  if (im.parentElement && im.parentElement.classList.contains('thumb')) im.remove(); else im.style.visibility = 'hidden';
}, true);


/* ---------- details panel (DesignBookmark-style) ---------- */
const ICON = {
  check: CHECK,
  heart: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7.3a4.4 4.4 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z"/></svg>',
  arrow: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M8 7h9v9"/></svg>',
  ext: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M8 7h9v9"/></svg>',
  edit: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/></svg>',
  copy: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="9" width="12" height="12" rx="3"/><path d="M5 15V6a3 3 0 0 1 3-3h7"/></svg>'
};
let openId = '';
function setRefParam(id) {
  const u = new URL(location.href);
  if (id) u.searchParams.set('r', id); else u.searchParams.delete('r');
  history.replaceState(null, '', u.pathname + u.search + u.hash);
}
function openPanel(id) {
  const r = byId(id); if (!r) return;
  openId = id; setRefParam(id);
  const h = host(r.url), t = r.title || h, src = thumbSrc(r);
  const similar = (owner || Account.pro ? refs : shown()).filter(x => x.id !== r.id && (x.type === r.type || x.tags.some(g => r.tags.includes(g))))
    .sort((a, b) => (b.type === r.type) - (a.type === r.type) || b.createdAt - a.createdAt).slice(0, 6);
  const d = new Date(r.createdAt);
  const rows = [['Type', TL[r.type]], r.stack && ['Stack', r.stack], ['Source', h], ['Added', d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) + ', ' + timeLabel(r.createdAt)]].filter(Boolean);
  $('#pBody').innerHTML = `
    <a class="p-img t-${r.type}" href="${esc(r.url)}" target="_blank" rel="noopener" aria-label="Open ${esc(t)}">${cover(r, h)}${src ? `<img src="${esc(src)}" alt="" data-fb="${esc(r.thumb ? 'https://raw.githubusercontent.com/' + REPO + '/' + BRANCH + '/' + r.thumb : r.image)}">` : ''}</a>
    <div class="p-head"><img src="${esc(fav(h))}" alt=""><h2>${esc(t)}</h2></div>
    ${r.description ? `<p class="p-desc">${esc(r.description)}</p>` : ''}
    <div class="p-cta">
      <a class="btn primary wide" href="${esc(r.url)}" target="_blank" rel="noopener">Visit website ${ICON.ext}</a>
      <button class="sq cp" data-pcopy aria-label="Copy link" title="Copy link"><span class="ia">${ICON.copy}</span><span class="ib">${ICON.check}</span></button>
      ${owner || r.mine ? `<button class="sq" data-edit="${esc(r.id)}" aria-label="Edit" title="Edit">${ICON.edit}</button>` : ''}
    </div>
    ${r.note ? `<div class="p-note">${esc(r.note)}</div>` : ''}
    <dl class="p-rows">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    ${r.tags.length ? `<div class="p-sec"><p>Tags</p><div class="tags">${r.tags.map(x => `<button data-tag="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>` : ''}
    ${owner || r.mine ? `<div class="p-foot"><button class="p-del" data-pdel="${esc(r.id)}">${POPI.del}<span>Delete reference</span></button></div>` : ''}
    ${similar.length ? `<div class="p-sec"><p>Similar</p><div class="p-sim">${similar.map(x => { const xh = host(x.url); return `<a href="?r=${esc(x.id)}" data-open="${esc(x.id)}"><img src="${esc(fav(xh))}" alt=""><span>${esc(x.title || xh)}</span><i>${esc(xh)}</i></a>`; }).join('')}</div></div>` : ''}`;
  $('#panel').setAttribute('aria-label', t + ' details');
  const p = $('#panel');
  if (p.hidden) { p.hidden = false; requestAnimationFrame(() => p.classList.add('on')); }
  $('#pBody').scrollTop = 0;
  document.querySelectorAll('.card.sel').forEach(c => c.classList.remove('sel'));
  const c = document.querySelector(`.card[data-id="${CSS.escape(id)}"]`); if (c) c.classList.add('sel');
}
function closePanel() {
  const p = $('#panel'); if (p.hidden) return;
  openId = ''; setRefParam('');
  p.classList.remove('on');
  document.querySelectorAll('.card.sel').forEach(c => c.classList.remove('sel'));
  setTimeout(() => { if (!openId) p.hidden = true; }, 260);
}
function stepPanel(dir) {
  const v = shown(), i = v.findIndex(x => x.id === openId);
  const n = v[i + dir]; if (!n) return;
  openPanel(n.id);
  const c = document.querySelector(`.card[data-id="${CSS.escape(n.id)}"]`); if (c) c.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
$('#pClose').addEventListener('click', closePanel);
// click on empty space outside the panel closes it (cards keep switching its content)
document.addEventListener('click', e => {
  if ($('#panel').hidden || e.button !== 0) return;
  if (!e.target.isConnected || e.composedPath().some(n => n.id === 'panel')) return;   // panel content was re-rendered by this click
  if (e.target.closest('#panel, .card, #pop, .ov, #ovConfirm, #toast, #monthSel, #menuBtn, .hdr, .gate, [data-me]')) return;
  closePanel();
});
$('#panel').addEventListener('click', async e => {
  const o = e.target.closest('[data-open]'), ed = e.target.closest('[data-edit]'), cp = e.target.closest('[data-pcopy]'), tg = e.target.closest('[data-tag]');
  if (o && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); openPanel(o.dataset.open); }
  if (ed) { const r = byId(ed.dataset.edit); if (r) openModal(r); }
  if (cp) { const r = byId(openId); copyLink(r.url, cp); }
  const pd = e.target.closest('[data-pdel]'); if (pd) confirmDelete(pd.dataset.pdel);
  if (tg) { $('#q').value = tg.dataset.tag; q = tg.dataset.tag; render(); }
});

async function copyLink(url, btn) {
  try { await navigator.clipboard.writeText(url); if (btn) { btn.classList.add('done'); setTimeout(() => btn.classList.remove('done'), 1400); } else toast('Link copied', { icon: 'ok' }); }
  catch (e) { toast(url, 4000); }
}

/* ---------- popover menu (Bluma Popover Menu, "tap again to delete") ---------- */
const POPI = {
  open: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M15 4v16"/></svg>',
  ext: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M8 7h9v9"/></svg>',
  copy: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="9" width="12" height="12" rx="3"/><path d="M5 15V6a3 3 0 0 1 3-3h7"/></svg>',
  edit: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/></svg>',
  del: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
  img: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/></svg>',
  heart: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7.3a4.4 4.4 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z"/></svg>',
  mine: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 4h12v16l-6-4.5L6 20V4Z"/></svg>',
  out: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3"/></svg>'
};
let popItems = [];
function openPop(x, y, items, title) {
  const p = $('#pop'); popItems = items;
  p.innerHTML = (title ? `<p class="pop-t">${esc(title)}</p>` : '') + '<span class="pop-hl"></span>' + items.map((it, i) => it === '-' ? '<hr>' :
    `<button type="button" role="menuitem" data-i="${i}" class="${it.danger ? 'danger' : ''}">${POPI[it.icon] || ''}<span>${esc(it.label)}</span>${it.hint ? `<em>${esc(it.hint)}</em>` : ''}</button>`).join('');
  p.hidden = false;
  const w = p.offsetWidth, h = p.offsetHeight;
  const left = Math.max(8, Math.min(x, innerWidth - w - 8)), top = Math.max(8, Math.min(y, innerHeight - h - 8));
  p.style.left = left + 'px'; p.style.top = top + 'px';
  p.style.transformOrigin = `${x - left}px ${y - top}px`;
  p.classList.remove('on'); void p.offsetWidth; p.classList.add('on');
  const first = p.querySelector('button'); if (first) first.focus({ preventScroll: true });
}
function closePop() { const p = $('#pop'); if (!p.hidden) { p.hidden = true; p.classList.remove('on'); } }
{
  const p = $('#pop');
  const moveHl = b => { const hl = p.querySelector('.pop-hl'); if (!hl) return; if (!b) { hl.style.opacity = 0; return; } hl.style.opacity = 1; hl.style.top = b.offsetTop + 'px'; hl.style.height = b.offsetHeight + 'px'; hl.classList.toggle('red', b.classList.contains('danger')); };
  p.addEventListener('pointermove', e => moveHl(e.target.closest('button')));
  p.addEventListener('pointerleave', () => moveHl(null));
  p.addEventListener('focusin', e => moveHl(e.target.closest('button')));
  p.addEventListener('click', e => {
    const b = e.target.closest('button[data-i]'); if (!b) return;
    const it = popItems[+b.dataset.i];
    if (it.confirm && !b.classList.contains('armed')) { b.classList.add('armed'); b.querySelector('span').textContent = it.confirm; moveHl(b); return; }
    closePop(); it.fn();
  });
  p.addEventListener('keydown', e => {
    const bs = [...p.querySelectorAll('button')], i = bs.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length]; n.focus(); }
    if (e.key === 'Escape') { e.stopPropagation(); closePop(); }
  });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#pop') && !e.target.closest('#menuBtn, #accBtn')) closePop(); });
  window.addEventListener('scroll', closePop, { passive: true });
  window.addEventListener('resize', closePop);
}
function cardMenu(r, x, y) {
  const items = [
    { icon: 'open', label: 'Open details', fn: () => openPanel(r.id) },
    { icon: 'ext', label: 'Open site', hint: host(r.url), fn: () => window.open(r.url, '_blank', 'noopener') },
    { icon: 'copy', label: 'Copy link', fn: () => copyLink(r.url) }
  ];
  if (owner || r.mine) items.push('-', { icon: 'edit', label: 'Edit', fn: () => openModal(r) }, { icon: 'del', label: 'Delete', danger: true, fn: () => confirmDelete(r.id) });
  openPop(x, y, items);
}

/* ---------- load ---------- */
async function load() {
  render();
  try {
    if (owner) { const { list, sha } = await fetchRemote(); fileSha = sha; refs = (Array.isArray(list) ? list : []).map(clean).filter(r => r.url); }
    else { const r = await fetch('refs.json?v=' + Date.now(), { cache: 'no-store' }); refs = r.ok ? (await r.json()).map(clean).filter(r => r.url) : []; }
  } catch (e) { toast('Couldn’t load references'); refs = []; }
  loaded = true; render();
  const rp = new URL(location.href).searchParams.get('r'); if (rp && byId(rp)) openPanel(rp);
}
async function checkOwner() {
  if (!token) return false;
  try { const j = await gh(''); return !!(j.permissions && j.permissions.push); } catch (e) { return false; }
}
function applyOwnerUI() { $('#menuBtn').hidden = !owner; $('#signin').hidden = owner; }

/* ---------- add / edit modal ---------- */
let draft = null, lastUnfurled = '', typeTouched = false, titleTouched = false, tagsTouched = false, ut = 0, unfurlSeq = 0;
$('#fTypes').innerHTML = TYPES.map(([k, l]) => `<button type="button" role="radio" data-type="${k}" aria-checked="false">${esc(l)}</button>`).join('');
function setType(k, auto) {
  draft.type = k;
  document.querySelectorAll('#fTypes button').forEach(b => b.setAttribute('aria-checked', b.dataset.type === k));
  $('#stackRow').hidden = k !== 'code';
  $('#autoBadge').hidden = !auto;
}
function renderTags() {
  const box = $('#tagbox'), inp = $('#tagIn');
  box.querySelectorAll('span').forEach(s => s.remove());
  draft.tags.forEach((t, i) => { const s = document.createElement('span'); s.textContent = t; const b = document.createElement('button'); b.type = 'button'; b.textContent = '×'; b.setAttribute('aria-label', 'Remove ' + t); b.dataset.rm = i; s.appendChild(b); box.insertBefore(s, inp); });
}
function setPreviewImg(src, loading) {
  const el = $('#pvImg'), h = host(draft.url);
  el.classList.toggle('loading', !!loading);
  el.innerHTML = loading ? '' : (src ? `<img src="${esc(src)}" alt="">` : `<span class="cov t-${draft.type}"><span class="cv"><img src="${esc(fav(h))}" alt=""><b>${esc(h)}</b></span></span>`) + '<span class="swap">Paste or drop to replace</span>';
}
function showPreview() {
  $('#pv').hidden = false; $('#fields').hidden = false;
  $('#fTitle').value = draft.title; $('#pvDesc').textContent = draft.description;
  const h = host(draft.url); $('#pvHost').innerHTML = `<img src="${esc(fav(h))}" alt="">${esc(h)}`;
  $('#save').disabled = false;
}
function openModal(r, presetUrl) {
  const own = r ? !!r.mine : view === 'mine';
  if (own ? !Account.user : !owner) return;
  const edit = !!r;
  draft = edit ? { ...r, tags: [...r.tags], blob: null, imgChanged: false } : { id: uid(), url: '', title: '', description: '', type: 'sites', stack: '', tags: [], note: '', thumb: '', image: '', createdAt: Date.now(), blob: null, imgChanged: false };
  draft.mine = own; $('#form').classList.toggle('own', own);
  typeTouched = titleTouched = tagsTouched = edit; lastUnfurled = edit ? draft.url : '';
  $('#mt').textContent = (edit ? 'Edit ' : 'Add ') + (own ? 'my ref' : 'reference');
  $('#fUrl').value = edit ? r.url : (presetUrl || '');
  $('#fStack').value = draft.stack; $('#fNote').value = draft.note; $('#fDate').value = dkey(draft.createdAt);
  $('#err').textContent = ''; $('#del').hidden = !edit; $('#refresh').hidden = !edit;
  $('#save').innerHTML = 'Save <kbd class="k">⌘↵</kbd>';
  setType(draft.type, false); renderTags();
  $('#pv').hidden = !edit; $('#fields').hidden = !edit; $('#save').disabled = !edit;
  if (edit) { showPreview(); setPreviewImg(thumbSrc(r)); }
  $('#ov').hidden = false;
  setTimeout(() => $('#fUrl').focus(), 20);
  if (presetUrl) runUnfurl();
}
function closeModal() { $('#ov').hidden = true; draft = null; }
async function runUnfurl(force) {
  const url = norm($('#fUrl').value);
  if (!url || (!force && url === lastUnfurled)) return;
  lastUnfurled = url; draft.url = url;
  const seq = ++unfurlSeq;
  if (!titleTouched) draft.title = titleFrom(url, '');
  showPreview(); setPreviewImg('', true); $('#err').textContent = '';
  let meta = { title: '', description: '', image: '' };
  try { meta = await unfurl(url); } catch (e) { if (e.limit) $('#err').textContent = 'Daily preview limit reached — saved without auto-fill.'; }
  if (seq !== unfurlSeq || !draft) return;
  if (!titleTouched) draft.title = titleFrom(url, meta.title, meta.publisher);
  draft.description = meta.description || '';
  const g = classify(url, meta.title, meta.description);
  if (!typeTouched) setType(g.type, true);
  if (!draft.stack && g.stack) { draft.stack = g.stack; $('#fStack').value = g.stack; }
  if (!tagsTouched) { draft.tags = g.tags; renderTags(); }
  showPreview();
  let img = ytId(url) ? 'https://i.ytimg.com/vi/' + ytId(url) + '/hqdefault.jpg' : meta.image && /^https:\/\//.test(meta.image) ? meta.image : '';
  if (!img) { setPreviewImg('', true); try { img = await screenshotOf(url); } catch (e) {} }
  if (seq !== unfurlSeq || !draft) return;
  if (!draft.blob) { draft.image = img; draft.imgChanged = true; setPreviewImg(img ? prox(img, 480) : ''); }
}
$('#fUrl').addEventListener('input', () => { clearTimeout(ut); ut = setTimeout(() => runUnfurl(), 450); });
$('#fUrl').addEventListener('paste', () => setTimeout(() => runUnfurl(), 0));
$('#fTitle').addEventListener('input', e => { titleTouched = true; draft.title = e.target.value; });
$('#fTypes').addEventListener('click', e => { const b = e.target.closest('[data-type]'); if (b) { typeTouched = true; setType(b.dataset.type, false); } });
$('#refresh').addEventListener('click', () => { titleTouched = typeTouched = tagsTouched = false; runUnfurl(true); });
$('#tagbox').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b) { tagsTouched = true; draft.tags.splice(+b.dataset.rm, 1); renderTags(); } else $('#tagIn').focus(); });
$('#tagIn').addEventListener('keydown', e => {
  const v = e.target.value.trim().replace(/,$/, '');
  if ((e.key === 'Enter' || e.key === ',') && v) { e.preventDefault(); tagsTouched = true; if (!draft.tags.includes(v.toLowerCase())) draft.tags.push(v.toLowerCase()); e.target.value = ''; renderTags(); }
  else if (e.key === 'Enter') e.preventDefault();
  else if (e.key === 'Backspace' && !e.target.value && draft.tags.length) { tagsTouched = true; draft.tags.pop(); renderTags(); }
});
async function takeImage(f) { if (!f || !/^image\//.test(f.type) || !draft || draft.mine) return; draft.blob = await shrink(f); draft.imgChanged = true; if ($('#pv').hidden) showPreview(); setPreviewImg(URL.createObjectURL(draft.blob)); }
const pvImg = $('#pvImg');
pvImg.addEventListener('click', () => { if (draft && !draft.mine) $('#file').click(); });
pvImg.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (draft && !draft.mine) $('#file').click(); } });
pvImg.addEventListener('dragover', e => { e.preventDefault(); pvImg.classList.add('drag'); });
pvImg.addEventListener('dragleave', () => pvImg.classList.remove('drag'));
pvImg.addEventListener('drop', e => { e.preventDefault(); pvImg.classList.remove('drag'); takeImage(e.dataTransfer.files[0]); });
$('#file').addEventListener('change', e => { takeImage(e.target.files[0]); e.target.value = ''; });

{
  const b = $('#del'); let ht = 0;
  const start = e => { if (e.type === 'keydown' && e.key !== ' ' && e.key !== 'Enter') return; if (e.repeat) return; e.preventDefault(); b.classList.add('holding'); clearTimeout(ht); ht = setTimeout(() => { b.classList.remove('holding'); const id = draft.id; closeModal(); deleteRef(id); }, 900); };
  const stop = () => { clearTimeout(ht); b.classList.remove('holding'); };
  b.addEventListener('pointerdown', start); b.addEventListener('keydown', start);
  ['pointerup', 'pointerleave', 'pointercancel', 'keyup', 'blur'].forEach(ev => b.addEventListener(ev, stop));
}
$('#form').addEventListener('submit', async e => {
  e.preventDefault();
  if (!draft) return;
  const url = norm($('#fUrl').value);
  if (!url) { $('#err').textContent = 'Paste a valid link.'; $('#fUrl').focus(); return; }
  const btn = $('#save'); btn.disabled = true; $('#err').textContent = '';
  try {
    const d = draft;
    d.url = url; d.title = $('#fTitle').value.trim() || titleFrom(url, '');
    d.stack = d.type === 'code' ? $('#fStack').value.trim() : ''; d.note = $('#fNote').value.trim();
    if (d.mine) {                                                   // private ref: only the link and the source's own cover address are kept
      btn.textContent = 'Saving…';
      await Account.saveMine(clean(d));
      closeModal(); render(); if (openId) openPanel(openId); toast('Saved to My refs', { icon: 'ok' }); return;
    }
    const dv = $('#fDate').value;
    if (dv && dv !== dkey(d.createdAt)) { const [y, m, dd] = dv.split('-').map(Number); d.createdAt = dv === dkey(Date.now()) ? Date.now() : new Date(y, m - 1, dd, 12).getTime(); }
    if (d.imgChanged) {
      btn.textContent = 'Saving cover…';
      let blob = d.blob;
      if (!blob && d.image) { try { blob = await grabImage(d.image); } catch (err) { blob = null; } }
      if (blob) { d.thumb = await uploadThumb(d.id, blob); d.image = ''; }
      else if (d.image) d.thumb = '';
    }
    btn.textContent = 'Saving…'; toast('Saving', { icon: 'busy', ms: 0 });
    const rec = clean(d);
    await commitList(l => { const i = l.findIndex(x => x.id === rec.id); if (i >= 0) l[i] = rec; else l.push(rec); return l; }, (refs.some(x => x.id === rec.id) ? 'Update ' : 'Add ') + rec.title);
    closeModal(); toast('Saved · live in about a minute', { icon: 'ok', ms: 3200 });
  } catch (err) {
    btn.disabled = false; btn.innerHTML = 'Save <kbd class="k">⌘↵</kbd>';
    if (draft && draft.mine) { $('#err').textContent = err.code === '23505' ? 'This link is already in My refs.' : /limit_reached/.test(err.message) ? `You can keep up to ${Account.LIMIT} refs for now.` : 'Couldn’t save. Try again.'; return; }
    $('#err').textContent = err.status === 401 || err.status === 403 ? 'Token can’t write to the repository. Sign in again.' : 'Couldn’t save (' + (err.status || err.message) + '). Try again.';
  }
});

function deleteMine(id) {
  const idx = Account.mine.findIndex(x => x.id === id); if (idx < 0) return;
  const r = Account.mine[idx], back = () => { if (Account.user && !Account.mine.includes(r)) Account.mine.splice(idx, 0, r); render(); };
  Account.mine.splice(idx, 1); if (openId === id) closePanel(); render();
  toast('Deleted ' + (r.title || host(r.url)).slice(0, 26), { ms: 5000, action: {
    label: 'Undo', fn: () => { back(); toast('Restored', { icon: 'ok' }); },
    done: () => Account.removeMine(id).catch(() => { back(); toast('Couldn’t delete — restored'); })
  } });
}
function deleteRef(id) {
  if (Account.mine.some(x => x.id === id)) { deleteMine(id); return; }
  const idx = refs.findIndex(x => x.id === id); if (idx < 0) return;
  const r = refs[idx];
  refs.splice(idx, 1); if (openId === id) closePanel(); render();
  const name = (r.title || host(r.url)).slice(0, 26);
  toast('Deleted ' + name, { ms: 5000, action: {
    label: 'Undo',
    fn: () => { refs.splice(Math.min(idx, refs.length), 0, r); render(); toast('Restored', { icon: 'ok' }); },
    done: async () => { try { await commitList(l => l.filter(x => x.id !== id), 'Remove ' + r.title); } catch (e) { refs.splice(Math.min(idx, refs.length), 0, r); render(); toast('Couldn’t delete — restored'); } }
  } });
}

function confirmDelete(id) {
  const r = byId(id); if (!r) return;
  $('#cfWhere').textContent = r.mine ? 'My refs' : 'the library';
  $('#cfName').textContent = r.title || host(r.url);
  $('#ovConfirm').hidden = false;
  setTimeout(() => $('#cfCancel').focus(), 20);
  $('#cfOk').onclick = () => { $('#ovConfirm').hidden = true; deleteRef(id); };
}
$('#cfCancel').addEventListener('click', () => { $('#ovConfirm').hidden = true; });
$('#ovConfirm').addEventListener('mousedown', e => { if (e.target.id === 'ovConfirm') e.target.hidden = true; });

/* ---------- fetch missing previews (owner) ---------- */
async function fillMissing() {
  const todo = refs.filter(r => !r.thumb);
  if (!todo.length) { toast('Every reference has a preview'); return; }
  const done = {};
  for (let i = 0; i < todo.length; i++) {
    const r = todo[i];
    toast(`Fetching previews ${i + 1}/${todo.length}`, { icon: 'busy', ms: 0 });
    try {
      let img = r.image, m = { description: '' };
      if (!img) { m = await unfurl(r.url); img = m.image && /^https:\/\//.test(m.image) ? m.image : await screenshotOf(r.url); }
      if (!img) continue;
      const path = await uploadThumb(r.id, await grabImage(img));
      done[r.id] = { thumb: path, description: r.description || m.description || '' };
    } catch (e) { if (e.limit) { toast('Daily preview limit reached — try again tomorrow', 4000); break; } }
  }
  const n = Object.keys(done).length;
  if (n) await commitList(l => l.map(x => done[x.id] ? clean({ ...x, ...done[x.id], image: '' }) : x), `Add ${n} previews`);
  toast(n ? `Added ${n} preview${n > 1 ? 's' : ''}` : 'No previews found', n ? { icon: 'ok', ms: 3000 } : 3000);
}

/* ---------- sign in ---------- */
function openAuth() { $('#aRepo').value = REPO; $('#aTok').value = ''; $('#aErr').textContent = ''; $('#ovAuth').hidden = false; setTimeout(() => $('#aTok').focus(), 20); }
$('#signin').addEventListener('click', openAuth);
$('#authForm').addEventListener('submit', async e => {
  e.preventDefault();
  const repo = $('#aRepo').value.trim().replace(/^https:\/\/github\.com\//, '').replace(/\/$/, ''), tok = $('#aTok').value.trim();
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !tok) { $('#aErr').textContent = 'Fill in the repository and token.'; return; }
  REPO = repo; token = tok;
  if (await checkOwner()) { LS.set('refs.repo', repo); LS.set('refs.token', tok); owner = true; $('#ovAuth').hidden = true; applyOwnerUI(); toast('Signed in'); load(); }
  else { token = ''; $('#aErr').textContent = 'This token can’t write to ' + repo + '.'; }
});

/* ---------- interactions ---------- */
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { closeModal(); $('#ovAuth').hidden = true; }));
['ov', 'ovAuth'].forEach(id => $('#' + id).addEventListener('mousedown', e => { if (e.target.id === id) { if (id === 'ov') closeModal(); else e.target.hidden = true; } }));
$('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { location.hash = (view ? view + '/' : '') + b.dataset.tab; b.scrollIntoView({ inline: 'nearest', block: 'nearest' }); } });
$('#stacks').addEventListener('click', e => { const b = e.target.closest('[data-stack]'); if (b) { stack = b.dataset.stack; render(); } });
let monthOpts = [['', 'All time']];
{
  const btn = $('#monthBtn'), list = $('#monthList');
  let act = 0;
  const hl = () => { const bs = list.querySelectorAll('[role=option]'), b = bs[act], h = list.querySelector('.sel-hl'); if (b && h) { h.style.top = b.offsetTop + 'px'; h.style.height = b.offsetHeight + 'px'; } bs.forEach((x, i) => x.classList.toggle('act', i === act)); };
  const open = () => {
    list.innerHTML = '<span class="sel-hl"></span>' + monthOpts.map(([v, l], i) => `<button type="button" role="option" data-v="${esc(v)}" aria-selected="${v === month}"><span>${esc(l)}</span>${v === month ? CHECK : ''}</button>`).join('');
    act = Math.max(0, monthOpts.findIndex(o => o[0] === month));
    list.hidden = false; btn.setAttribute('aria-expanded', 'true');
    list.classList.remove('on'); void list.offsetWidth; list.classList.add('on'); hl();
  };
  const close = () => { list.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  const pick = v => { month = v; close(); render(); btn.focus(); };
  btn.addEventListener('click', () => list.hidden ? open() : close());
  list.addEventListener('pointermove', e => { const b = e.target.closest('[role=option]'); if (b) { act = [...list.querySelectorAll('[role=option]')].indexOf(b); hl(); } });
  list.addEventListener('click', e => { const b = e.target.closest('[role=option]'); if (b) pick(b.dataset.v); });
  $('#monthSel').addEventListener('keydown', e => {
    if (list.hidden) { if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') { if (e.target === btn) { e.preventDefault(); open(); } } return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); act = (act + (e.key === 'ArrowDown' ? 1 : -1) + monthOpts.length) % monthOpts.length; hl(); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(monthOpts[act][0]); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); btn.focus(); }
  });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#monthSel')) close(); });
}
let qt = 0; $('#q').addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => { q = e.target.value; if (pricing && q) location.hash = 'all'; else render(); }, 120); });
$('#addBtn').addEventListener('click', () => openModal());
$('#menuBtn').addEventListener('click', e => {
  e.stopPropagation();
  if (!$('#pop').hidden) { closePop(); return; }
  const b = e.currentTarget.getBoundingClientRect(), miss = refs.filter(r => !r.thumb).length;
  openPop(b.right - 236, b.bottom + 8, [
    { icon: 'img', label: 'Fetch missing previews', hint: miss ? String(miss) : '', fn: () => fillMissing().catch(() => toast('Couldn’t fetch previews')) },
    '-',
    { icon: 'out', label: 'Sign out', fn: () => { LS.set('refs.token', null); token = ''; owner = false; applyOwnerUI(); toast('Signed out'); load(); } }
  ]);
});
document.addEventListener('click', e => { if (!e.target.closest('#menu')) $('#menu').hidden = true; });
$('#menu').addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (!a) return; $('#menu').hidden = true;
  if (a.dataset.act === 'fill') fillMissing().catch(() => toast('Couldn’t fetch previews'));
  if (a.dataset.act === 'signout') { LS.set('refs.token', null); token = ''; owner = false; applyOwnerUI(); toast('Signed out'); load(); }
});
$('#feed').addEventListener('click', async e => {
  const op = e.target.closest('[data-open]'), ed = e.target.closest('[data-edit]'), cp = e.target.closest('[data-copy]'), tg = e.target.closest('[data-tag]'), fv = e.target.closest('[data-fav]');
  if (fv) { e.preventDefault(); toggleFav(fv.dataset.fav); return; }
  if (op && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); openPanel(op.dataset.open); return; }
  const cardEl = e.target.closest('.card');
  if (cardEl && !e.target.closest('.acts, .go, [data-tag], [data-edit], [data-copy], a[target]')) { openPanel(cardEl.dataset.id); return; }
  if (ed) { const r = byId(ed.dataset.edit); if (r) openModal(r); }
  if (cp) { const r = refs.find(x => x.id === cp.dataset.copy); try { await navigator.clipboard.writeText(r.url); toast('Link copied'); } catch (err) { toast(r.url, 4000); } }
  if (tg) { $('#q').value = tg.dataset.tag; q = tg.dataset.tag; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
});
function paintFav(id, on, pop) {
  document.querySelectorAll(`[data-fav="${CSS.escape(id)}"]`).forEach(b => {
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    b.setAttribute('aria-label', on ? 'Remove from favorites' : 'Add to favorites'); b.title = b.getAttribute('aria-label');
    b.parentElement.classList.toggle('has-fav', on);
    b.classList.remove('lk-pop', 'lk-unpop'); if (pop) { void b.offsetWidth; b.classList.add(on ? 'lk-pop' : 'lk-unpop'); }
  });
}
const favBusy = new Set();
function toggleFav(id) {
  if (Account.configured && !Account.user) { toast('Log in to keep favorites', { ms: 5000, action: { label: 'Log in', fn: () => openLogin() } }); return; }
  const on = !isFav(id);
  if (!Account.user) {
    on ? visitFavs.add(id) : visitFavs.delete(id); paintFav(id, on, true);
    if (on && !favHinted) { favHinted = true; setTimeout(() => toast('Personal favorites arrive with accounts — soon'), 450); }
    return;
  }
  if (favBusy.has(id)) return;
  favBusy.add(id);
  const saved = Account.setFav(id, on); paintFav(id, on, true); renderAccount();
  if (!on && view === 'favorites') setTimeout(render, 380);
  saved.catch(() => { if (view === 'favorites') render(); else paintFav(id, isFav(id), false); renderAccount(); toast('Couldn’t save favorites. Try again'); }).finally(() => favBusy.delete(id));
}

/* ---------- personal account ---------- */
const canSignIn = () => { if (Account.configured && !Account.failed) return true; toast(Account.failed ? 'Couldn’t reach sign-in. Reload the page' : 'Sign-in is coming soon'); return false; };
async function signIn(provider) {
  if (!canSignIn()) return;
  try { await Account.signIn(provider); } catch (e) { toast('Couldn’t open sign-in. Try again'); }
}
let loginMail = '', loginBack = null;
let loginTitle = '';
function loginStep(sent) {
  $('#lgStart').hidden = sent; $('#lgSent').hidden = !sent; $('#lgErr').textContent = $('#lgErr2').textContent = '';
  $('#lgTitle').textContent = sent ? 'Check your email' : loginTitle;
  $(sent ? '#lgCode' : '#lgMail').focus({ preventScroll: true });
}
function openLogin(mode) {
  loginTitle = mode === 'login' ? 'Welcome back' : mode === 'signup' ? 'Create your account' : 'Log in or sign up';
  loginBack = document.activeElement; closePop(); $('#lgApple').hidden = !Account.apple; $('#lgCode').value = '';
  $('#ovLogin').hidden = false; loginStep(false);
}
function closeLogin() { if ($('#ovLogin').hidden) return; $('#ovLogin').hidden = true; if (loginBack && loginBack.isConnected) loginBack.focus({ preventScroll: true }); }
const mailErr = e => e.status === 429 || /rate limit/i.test(e.message) ? 'Too many tries. Wait a minute and try again.' : 'Couldn’t send the email. Try again.';
$('#ovLogin').addEventListener('mousedown', e => { if (e.target.id === 'ovLogin') closeLogin(); });
$('#ovLogin').addEventListener('click', e => {
  if (e.target.closest('[data-close]')) closeLogin();
  const p = e.target.closest('[data-provider]'); if (p) signIn(p.dataset.provider);
  if (e.target.closest('#lgOther')) loginStep(false);
});
$('#lgStart').addEventListener('submit', async e => {
  e.preventDefault();
  const mail = $('#lgMail').value.trim(), b = $('#lgSend');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) { $('#lgErr').textContent = 'Enter a valid email address.'; $('#lgMail').focus(); return; }
  $('#lgErr').textContent = ''; if (!canSignIn()) return;
  b.disabled = true;
  try { await Account.sendCode(mail); loginMail = mail; $('#lgTo').textContent = mail; loginStep(true); } catch (err) { $('#lgErr').textContent = mailErr(err); }
  b.disabled = false;
});
$('#lgSent').addEventListener('submit', async e => {
  e.preventDefault();
  const code = $('#lgCode').value.replace(/\D/g, ''), b = $('#lgCheck');
  if (code.length < 6) { $('#lgErr2').textContent = 'Enter the code from the email.'; return; }
  b.disabled = true; $('#lgErr2').textContent = '';
  try { await Account.verifyCode(loginMail, code); closeLogin(); } catch (err) { $('#lgErr2').textContent = 'This code didn’t work. Check it or request a new one.'; }
  b.disabled = false;
});
const face = u => u.avatar ? `<img src="${esc(u.avatar)}" alt="" referrerpolicy="no-referrer">` : `<b>${esc((u.name || '?').slice(0, 1).toUpperCase())}</b>`;
function renderAccount() {
  const u = Account.user, btn = $('#accBtn');
  btn.hidden = !u; btn.classList.toggle('in', !!u); btn.setAttribute('aria-label', 'Account'); btn.innerHTML = u ? face(u) : '';
  $('#loginBtn').hidden = $('#signupBtn').hidden = !!u || owner; $('#proBtn').hidden = !u || Account.pro || owner; $('#freeBtn').hidden = !!u;
  $('#addBtn').hidden = !(owner || view === 'mine');
  if (!view || !u) return;
  $('#meFace').innerHTML = face(u); $('#meName').textContent = u.name; $('#meMail').textContent = u.email;
  const nf = refs.filter(r => isFav(r.id)).length;
  $('#meSeg').innerHTML = [['favorites', 'Favorites', nf], ['mine', 'My refs', Account.mine.length]].map(([k, l, n]) => `<a href="#${k}" class="sc" ${k === view ? 'aria-current="page"' : ''}>${l}<sup>${n}</sup></a>`).join('');
}
$('#accBtn').addEventListener('click', e => {
    if (!$('#pop').hidden) { closePop(); return; }
  const b = e.currentTarget.getBoundingClientRect();
  openPop(b.right - 240, b.bottom + 8, [
    { icon: 'heart', label: 'Favorites', fn: () => { location.hash = 'favorites'; } },
    { icon: 'mine', label: 'My refs', fn: () => { location.hash = 'mine'; } }, '-',
    { icon: 'out', label: 'Log out', fn: () => Account.signOut().catch(() => toast('Couldn’t log out. Try again')) }
  ], Account.user.email);
});
document.addEventListener('click', e => { if (e.target.closest('[data-me=add]')) openModal(); const a = e.target.closest('[data-auth]'); if (a) openLogin(a.dataset.auth); });
Account.onChange(err => { closePop(); closeModal(); closeLogin(); if (err) toast('Couldn’t load your account. Reload the page'); fromHash(); });
$('#feed').addEventListener('contextmenu', e => {
  const c = e.target.closest('.card'); if (!c) return;
  const r = byId(c.dataset.id); if (!r) return;
  e.preventDefault(); cardMenu(r, e.clientX, e.clientY);
});
const fromHash = () => {
  const [a, b] = location.hash.slice(1).split('/'), me = a === 'favorites' || a === 'mine', was = view;
  view = me && Account.user ? a : ''; const t = me ? b : a; tab = TL[t] ? t : 'all'; stack = '';
  if (view !== was) { month = ''; q = $('#q').value = ''; closePanel(); window.scrollTo(0, 0); }
  const wasP = pricing; pricing = a === 'pricing';
  if (pricing !== wasP) { closePanel(); window.scrollTo(0, 0); }
  $('#pricing').hidden = !pricing; $('#hero').hidden = pricing || !!view; $('#me').hidden = pricing || !view; $('#hdr2').hidden = $('#main').hidden = pricing;
  $('#navPricing').toggleAttribute('aria-current', pricing); document.title = pricing ? 'Pricing — refs.' : 'refs. — design references';
  render();
};
window.addEventListener('hashchange', fromHash);
let lastCols = 0;
window.addEventListener('resize', () => { placeInd(false); const c = gridCols(); if (c !== lastCols) { lastCols = c; if (loaded && gated()) render(); } });
{ const setH = () => { const a = $('#hdr').offsetHeight, b = $('#hdr2').offsetHeight; document.documentElement.style.setProperty('--th', a + 'px'); document.documentElement.style.setProperty('--hh', a + b + 'px'); };
  const ro = new ResizeObserver(setH); ro.observe($('#hdr')); ro.observe($('#hdr2')); }
const typing = () => { const a = document.activeElement; return a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); };
document.addEventListener('keydown', e => {
  const open = !$('#ov').hidden;
  if (!$('#ovWait').hidden) return;                              // pricing.js handles its own keys
  if (!$('#ovLogin').hidden) { if (e.key === 'Escape') closeLogin(); return; }
  if (e.key === 'Escape' && !open && $('#ovAuth').hidden && !$('#panel').hidden && document.activeElement !== $('#q')) { closePanel(); return; }
  if (e.key === 'Escape' && !$('#ovConfirm').hidden) { $('#ovConfirm').hidden = true; return; }
  if (e.key === 'Escape' && !$('#pop').hidden) { closePop(); return; }
  if (e.key === 'Escape') { if (open) closeModal(); $('#ovAuth').hidden = true; $('#menu').hidden = true; if (document.activeElement === $('#q')) $('#q').blur(); return; }
  if (open && e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); if (!$('#save').disabled) $('#form').requestSubmit(); return; }
  if (typing() || open || !$('#ovAuth').hidden || e.metaKey || e.ctrlKey || e.altKey) return;
  if (openId && (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'j')) { e.preventDefault(); stepPanel(1); return; }
  if (openId && (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'k')) { e.preventDefault(); stepPanel(-1); return; }
  if (e.key === '/') { e.preventDefault(); $('#q').focus(); }
  else if ((e.key === 'n' || e.key === 'N') && (owner || view === 'mine')) { e.preventDefault(); openModal(); }
});
document.addEventListener('paste', e => {
  const dt = e.clipboardData; if (!dt) return;
  if (!$('#ov').hidden) { const img = [...dt.files].find(f => /^image\//.test(f.type)); if (img) { e.preventDefault(); takeImage(img); } return; }
  if (typing() || pricing || !$('#ovLogin').hidden || !(owner || view === 'mine')) return;
  const t = (dt.getData('text') || '').trim();
  if (/^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(t)) { e.preventDefault(); openModal(null, t); }
});

{
  const box = $('#searchBox'), inp = $('#q'), out = $('#phText');
  const base = ['dark landing pages', 'iPhone mockups', 'react scroll animation', 'outline icons', 'onboarding flows', 'pitch deck templates', 'GSAP text effects', 'variable fonts'];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let i = 0, ch = 0, dir = 1, timer = 0;
  const phrases = () => { const tags = [...new Set(refs.flatMap(r => r.tags))].filter(t => t.length > 3).slice(0, 6); return [...base.slice(0, 4), ...tags.map(t => t + ' references'), ...base.slice(4)]; };
  const idle = () => !inp.value && document.activeElement !== inp;
  const sync = () => { box.classList.toggle('typing', idle()); };
  function tick() {
    clearTimeout(timer);
    if (!idle()) { sync(); return; }
    sync();
    const list = phrases(), p = list[i % list.length];
    if (reduce) { out.textContent = p; return; }
    ch += dir; out.textContent = p.slice(0, ch);
    let wait = dir > 0 ? 55 + Math.random() * 45 : 24;
    if (dir > 0 && ch >= p.length) { dir = -1; wait = 1700; }
    else if (dir < 0 && ch <= 0) { dir = 1; i++; wait = 380; }
    timer = setTimeout(tick, wait);
  }
  inp.addEventListener('focus', () => { clearTimeout(timer); sync(); });
  inp.addEventListener('blur', () => { ch = 0; dir = 1; tick(); });
  inp.addEventListener('input', sync);
  // Tab while focused & empty → take the current hint
  inp.addEventListener('keydown', e => { if (e.key === 'Tab' && !inp.value && out.textContent) { e.preventDefault(); inp.value = phrases()[i % phrases().length]; q = inp.value; render(); sync(); } });
  setTimeout(tick, 900);
}

/* ---------- theme ---------- */
function setTheme(t, save) {
  const h = document.documentElement; h.classList.add('theming'); h.dataset.theme = t;
  document.querySelector('meta[name=theme-color]').content = t === 'dark' ? '#0f0f11' : '#ffffff';
  if (save) LS.set('refs.theme', t);
  setTimeout(() => h.classList.remove('theming'), 350);
  window.dispatchEvent(new Event('themechange'));
}
document.querySelector('meta[name=theme-color]').content = document.documentElement.dataset.theme === 'dark' ? '#0f0f11' : '#ffffff';
$('#themeBtn').addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', true));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => { if (!LS.get('refs.theme')) setTheme(e.matches ? 'dark' : 'light'); });

/* ---------- hero ---------- */
window.RefsAPI = { get refs() { return refs; }, canSignIn, signIn, openLogin, fav, fav2, host, toast };
const HERO_AVA = ['twomuch.studio', 'hera.video', 'motionsites.ai'];
$('#heroAva').innerHTML = HERO_AVA.map(h => `<img src="${esc(fav(h))}" data-fb="${esc(fav2(h))}" alt="">`).join('');
function renderHero(c) {
  if (!loaded) return;
  const cats = TYPES.filter(([k]) => c[k]).length, mk = mkey(Date.now()), fresh = refs.filter(r => mkey(r.createdAt) === mk).length;
  $('#heroStats').innerHTML = `<b>${refs.length}</b> hand-picked references across <b>${cats}</b> categories, <b>${fresh}</b> added this month.`;
}
$('#browse').addEventListener('click', () => {
  const to = $('#hdr2').getBoundingClientRect().top + scrollY - $('#hdr').offsetHeight, from = scrollY, d = to - from;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || Math.abs(d) < 2) { window.scrollTo(0, to); return; }
  const dur = 1100, t0 = performance.now(), ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;   // easeInOutCubic
  let stop = false; const cancel = () => { stop = true; }; addEventListener('wheel', cancel, { once: true, passive: true }); addEventListener('touchstart', cancel, { once: true, passive: true });
  const step = now => { if (stop) return; const p = Math.min(1, (now - t0) / dur); window.scrollTo(0, from + d * ease(p)); if (p < 1) requestAnimationFrame(step); else { removeEventListener('wheel', cancel); removeEventListener('touchstart', cancel); } };
  requestAnimationFrame(step);
});
// ASCII field behind the hero: drifting noise drawn as glyphs, quiet in the middle where the text sits
(() => {
  const cv = $('#heroFx'), x = cv.getContext('2d'), hero = $('#hero');
  const RAMP = ' ..··::-+=*', WORD = 'REFS.', CW = 9, CH = 15;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let INK = '17,17,20', AK = 1;
  const syncInk = () => { const d = document.documentElement.dataset.theme === 'dark'; INK = d ? '255,255,255' : '17,17,20'; AK = d ? .72 : 1; };
  syncInk(); addEventListener('themechange', () => { syncInk(); if (still) draw(4000); });
  let W = 0, H = 0, cols = 0, rows = 0, dpr = 1, on = true, raf = 0, last = 0, mx = -1e4, my = -1e4;
  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2); W = hero.clientWidth; H = hero.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    cols = Math.ceil(W / CW); rows = Math.ceil(H / CH);
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace'; x.textBaseline = 'top';
  }
  function field(c, r, t) {
    const u = c / cols, v = r / rows;
    let n = Math.sin(u * 7.1 + t * .35) * .5 + Math.sin(v * 5.3 - t * .28 + u * 3.2) * .5 + Math.sin((u + v) * 9.7 + t * .5) * .35;
    n = n * .38 + .5;
    const sweep = (u - .1) + (1 - v) * .55 - .55;                       // denser towards the bottom-right, like a dune
    n += Math.max(0, sweep) * .7 - Math.max(0, -sweep) * .55;
    const dx = (u - .5) / .36, dy = (v - .42) / .34, core = Math.exp(-(dx * dx + dy * dy) * 1.4);   // calm zone behind the copy
    n *= 1 - core * .92;
    const px = c * CW - mx, py = r * CH - my; n += Math.exp(-(px * px + py * py) / 9000) * .55;  // pointer glow
    return Math.min(1, Math.max(0, n));
  }
  function draw(ts) {
    const t = ts / 1000; x.clearRect(0, 0, W, H);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const n = field(c, r, t); if (n < .18) continue;
      const ch = n > .86 ? WORD[(c + r * 3) % WORD.length] : RAMP[Math.min(RAMP.length - 1, Math.floor(n * RAMP.length))];
      if (ch === ' ') continue;
      x.fillStyle = `rgba(${INK},${((.06 + n * .3) * AK).toFixed(3)})`; x.fillText(ch, c * CW, r * CH);
    }
  }
  function loop(ts) { raf = 0; if (!on) return; if (ts - last > 50) { last = ts; draw(ts); } raf = requestAnimationFrame(loop); }
  const start = () => { if (still) { draw(4000); return; } if (!raf) raf = requestAnimationFrame(loop); };
  size(); start();
  new ResizeObserver(() => { size(); if (still) draw(4000); }).observe(hero);
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) start(); }).observe(hero);
  document.addEventListener('visibilitychange', () => { on = !document.hidden; if (on) start(); });
  hero.addEventListener('pointermove', e => { const b = cv.getBoundingClientRect(); mx = e.clientX - b.left; my = e.clientY - b.top; });
  hero.addEventListener('pointerleave', () => { mx = my = -1e4; });
})();

/* ---------- start ---------- */
fromHash();
(async () => { [owner] = await Promise.all([checkOwner(), Account.ready]); if (token && !owner) LS.set('refs.token', null); applyOwnerUI(); fromHash(); load(); })();
}
