{
const $ = id => document.getElementById(id), au = $('au'), rail = $('rail');
const still = matchMedia('(prefers-reduced-motion:reduce)');
let songs = [], order = [], cur = null, mid = null, tab = 'all', editing = null, coverFor = null;
let cfg = { bg: 'cover', dim: 35, shuf: false, rep: false, demoGone: false, last: null, lang: null };
let W = Words.ar;
const tints = ['#0e5a5e', '#8c2f1b', '#20407a', '#5d2347', '#1a1a1a'];

// ---------- storage: IndexedDB, or memory when the browser refuses it
let db = null;
const mem = { meta: new Map, file: new Map, kv: new Map };
const wrap = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function openDb() {
  try {
    const r = indexedDB.open('qurs', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('meta', { keyPath: 'id' }); r.result.createObjectStore('file'); r.result.createObjectStore('kv'); };
    db = await wrap(r);
  } catch { db = null; }
}
const read = (s, k) => db ? wrap(db.transaction(s).objectStore(s).get(k)) : Promise.resolve(mem[s].get(k));
const all = () => db ? wrap(db.transaction('meta').objectStore('meta').getAll()) : Promise.resolve([...mem.meta.values()]);
// One transaction, so a song is never saved without its file.
function change(stores, fn) {
  if (!db) { fn(s => ({ put: (v, k) => mem[s].set(k ?? v.id, v), delete: k => mem[s].delete(k) })); return Promise.resolve(); }
  return new Promise((ok, no) => {
    const t = db.transaction(stores, 'readwrite');
    t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error);
    fn(s => t.objectStore(s));
  });
}
const rtl = () => document.documentElement.dir === 'rtl';
const saveCfg = () => change(['kv'], s => s('kv').put(cfg, 'cfg')).catch(() => {});
const saveSong = s => s.demo ? Promise.resolve() : change(['meta'], g => g('meta').put(s));

// ---------- small helpers
let toastT;
function toast(m) { $('toast').textContent = m; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 3200); }
const clock = s => isFinite(s) ? Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') : '0:00';
const byId = id => songs.find(s => s.id === id);
const hash = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const looks = [['#e8dcc0', '#ff6240', '#072a2e'], ['#f2b632', '#1d3f72', '#f6f2e9'], ['#d9452b', '#f6d9b8', '#3a0f0a'], ['#8fd0c6', '#0b3539', '#f6f2e9'], ['#e9a7b0', '#6b1f33', '#fff3e6']];

// A drawn sleeve for songs that carry no cover.
function drawn(s) {
  const h = hash(s.seed || s.title + s.artist), [a, b, c] = looks[h % looks.length], k = (h >> 4) % 3;
  const art = [
    `<circle cx="300" cy="330" r="190" fill="${b}"/><circle cx="300" cy="330" r="120" fill="${c}"/><circle cx="300" cy="330" r="55" fill="${a}"/><path d="M0 440h600v160H0z" fill="${c}"/>`,
    `<path d="M0 600V300a300 300 0 0 1 600 0v300z" fill="${b}"/><path d="M110 600V330a190 190 0 0 1 380 0v270z" fill="${c}"/><path d="M215 600V360a85 85 0 0 1 170 0v240z" fill="${a}"/>`,
    `<path d="M0 420c150-140 250 60 600-120v300H0z" fill="${b}"/><path d="M0 510c200-110 340 40 600-70v160H0z" fill="${c}"/><circle cx="420" cy="170" r="80" fill="${c}"/>`][k];
  return { url: 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600"><path d="M0 0h600v600H0z" fill="${a}"/>${art}</svg>`), color: b };
}
const covers = new Map;
function cover(s) {
  if (!covers.has(s.id)) covers.set(s.id, s.cover ? URL.createObjectURL(s.cover) : drawn(s).url);
  return covers.get(s.id);
}
const color = s => s.color || drawn(s).color;
function dropCover(id) { const u = covers.get(id); if (u?.startsWith('blob:')) URL.revokeObjectURL(u); covers.delete(id); }

// Shrinks a picture and finds its strongest colour.
async function shrink(blob, max, crop) {
  const url = URL.createObjectURL(blob);
  try {
    const im = new Image; im.src = url; await im.decode();
    const w = im.naturalWidth, h = im.naturalHeight, m = Math.min(w, h), k = Math.min(1, max / (crop ? m : Math.max(w, h)));
    const c = document.createElement('canvas');
    c.width = Math.round((crop ? m : w) * k); c.height = Math.round((crop ? m : h) * k);
    const sw = crop ? m : w, sh = crop ? m : h;
    c.getContext('2d').drawImage(im, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, c.width, c.height);
    const t = document.createElement('canvas'); t.width = t.height = 16;
    const x = t.getContext('2d'); x.drawImage(c, 0, 0, 16, 16);
    const d = x.getImageData(0, 0, 16, 16).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { const q = 1 + Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]); r += d[i] * q; g += d[i + 1] * q; b += d[i + 2] * q; n += q; }
    const out = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .86));
    return { blob: out, color: `rgb(${r / n | 0},${g / n | 0},${b / n | 0})` };
  } finally { URL.revokeObjectURL(url); }
}

// ---------- sample tunes, made in the browser
const demos = [[0, 4, 7, 11, 7, 4], [0, 3, 7, 10, 12, 7], [0, 5, 9, 12, 9, 5]]
  .map((notes, i) => ({ id: 'demo' + i, demo: true, seed: ['موج الفجر', 'شارع الليل', 'آخر الصيف'][i] + 'مقطع تجريبي', title: '', artist: '', notes, key: 196 + i * 28, added: i, fav: false }));
function tune(s) {
  const R = 22050, N = R * 24, v = new DataView(new ArrayBuffer(44 + N * 2)), put = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  put(0, 'RIFF'); v.setUint32(4, 36 + N * 2, true); put(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, R, true); v.setUint32(28, R * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); put(36, 'data'); v.setUint32(40, N * 2, true);
  const step = R * .375 | 0, T = 2 * Math.PI, roots = [0, -4, -7, -2];
  for (let i = 0; i < N; i++) {
    const k = i / step | 0, e = (i % step) / R, root = roots[(k >> 3) % 4];
    const f = s.key * 2 ** ((root + s.notes[k % s.notes.length]) / 12), b = s.key / 2 * 2 ** (root / 12), t = i / R;
    const y = Math.sin(T * f * t + .8 * Math.sin(T * f * 2 * t)) * Math.exp(-e * 6) * Math.min(1, e * 200) * .35 + Math.sin(T * b * t) * .18;
    v.setInt16(44 + i * 2, y * Math.min(1, i / R, (N - i) / R) * 28000, true);
  }
  return new Blob([v], { type: 'audio/wav' });
}

// ---------- audio urls, kept ready so play() runs inside the tap (iOS needs that)
const urls = new Map, waits = new Map;
function warm(id) {
  if (urls.has(id)) return Promise.resolve(urls.get(id));
  if (!waits.has(id)) waits.set(id, (async () => {
    try {
      const s = byId(id); if (!s) return null;
      const f = s.demo ? tune(s) : await read('file', id);
      if (!f) return null;
      const u = URL.createObjectURL(f); urls.set(id, u); return u;
    } finally { waits.delete(id); }
  })());
  return waits.get(id);
}
function trim() {
  const keep = new Set([cur, mid, step(1), step(-1)]);
  for (const [id, u] of urls) if (!keep.has(id)) { URL.revokeObjectURL(u); urls.delete(id); }
}

// ---------- playing
function newOrder(first) {
  order = songs.map(s => s.id);
  if (cfg.shuf) {
    for (let i = order.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [order[i], order[j]] = [order[j], order[i]]; }
    if (first) order = [first, ...order.filter(x => x !== first)];
  }
}
function step(d) { const n = order.length; return n ? order[(Math.max(0, order.indexOf(cur)) + d + n) % n] : null; }
function start(id) {
  const s = byId(id); if (!s) return;
  byHand = false;
  cur = id; cfg.last = id; saveCfg();
  const go = u => {
    if (cur !== id) return;
    if (!u) return toast(W.gone);
    au.src = u;
    au.play().catch(e => { if (e.name === 'NotAllowedError') toast(W.again); });
    trim(); warm(step(1));
  };
  urls.has(id) ? go(urls.get(id)) : warm(id).then(go).catch(() => toast(W.noRead));
  if (mid !== id) center(id);
  lock(s); paint();
}
function toggle() {
  if (!mid) return;
  if (mid !== cur || !au.src) start(mid);
  else if (au.paused) au.play().catch(() => toast(W.noPlay));
  else au.pause();
}
function skip(d) {
  if (d < 0 && au.currentTime > 4) { au.currentTime = 0; return; }
  const id = step(d); if (id) start(id);
}
function lock(s) {
  if (!('mediaSession' in navigator)) return;
  try { navigator.mediaSession.metadata = new MediaMetadata({ title: s.title, artist: s.artist || '', album: s.album || '', artwork: [{ src: cover(s), sizes: '600x600', type: s.cover ? 'image/jpeg' : 'image/svg+xml' }] }); } catch {}
}
if ('mediaSession' in navigator) for (const [k, f] of Object.entries({
  play: () => au.play(), pause: () => au.pause(), previoustrack: () => skip(-1), nexttrack: () => skip(1), seekto: e => { au.currentTime = e.seekTime; }
})) try { navigator.mediaSession.setActionHandler(k, f); } catch {}

au.onplay = au.onpause = () => { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = au.paused ? 'paused' : 'playing'; paint(); };
au.onended = () => { if (cfg.rep) { au.currentTime = 0; au.play(); } else if (cfg.shuf || order.indexOf(cur) < order.length - 1) start(step(1)); };
au.onerror = () => { if (au.src && cur) toast(W.format); };
let drag = false;
function tick() {
  const mine = mid === cur && au.src, d = mine ? au.duration : NaN, t = mine ? au.currentTime : 0, p = d ? t / d : 0;
  if (!drag) { $('seek').value = p * 1000; $('seek').style.setProperty('--p', p * 100 + '%'); $('t0').textContent = clock(t); }
  $('t1').textContent = clock(d);
}
au.ontimeupdate = au.ondurationchange = au.onseeked = tick;
$('seek').oninput = e => { drag = true; const p = e.target.value / 1000; e.target.style.setProperty('--p', p * 100 + '%'); if (mid === cur && au.duration) $('t0').textContent = clock(p * au.duration); };
$('seek').onchange = e => { drag = false; if (mid === cur && au.duration) au.currentTime = e.target.value / 1000 * au.duration; tick(); };

// ---------- the rail of sleeves
function build() {
  songs.sort((a, b) => a.added - b.added);
  rail.replaceChildren(...songs.map(s => {
    const b = document.createElement('button'); b.className = 'card'; b.dataset.id = s.id; b.setAttribute('aria-label', s.title);
    const d = document.createElement('span'); d.className = 'disc'; d.style.setProperty('--c', color(s)); d.append(document.createElement('i'));
    const im = document.createElement('img'); im.alt = ''; im.loading = 'lazy'; im.draggable = false; im.src = cover(s);
    const tilt = document.createElement('span'); tilt.className = 'tilt'; tilt.append(d, im); b.append(tilt); return b;
  }));
  const none = !songs.length;
  rail.hidden = $('deck').hidden = none; $('none').hidden = !none;
  if (!order.length || order.length !== songs.length) newOrder(cur);
  if (none) { mid = null; back(); return; }
  const to = byId(mid) ? mid : byId(cur) ? cur : byId(cfg.last) ? cfg.last : songs[Math.min(1, songs.length - 1)].id;
  mid = null; center(to, true); look();
}
function center(id, now) {
  const c = rail.querySelector(`[data-id="${CSS.escape(id)}"]`); if (!c) return;
  // Right-to-left rails scroll into negative numbers.
  rail.scrollTo({ left: (rtl() ? -1 : 1) * [...rail.children].indexOf(c) * c.offsetWidth, behavior: now || still.matches ? 'instant' : 'smooth' });
}
let raf = 0, settle;
function look() {
  raf = 0;
  const cards = rail.children; if (!cards.length) return;
  const side = rtl() ? -1 : 1, w = cards[0].offsetWidth, at = Math.abs(rail.scrollLeft) / w, near = Math.max(0, Math.min(cards.length - 1, Math.round(at)));
  for (let i = Math.max(0, near - 4); i <= Math.min(cards.length - 1, near + 4); i++) {
    const x = Math.max(-1.5, Math.min(1.5, i - at)), a = Math.abs(x);
    const t = cards[i].firstChild.style;
    t.transform = `perspective(900px) translateX(${side * x * 7}%) scale(${1 - a * .2}) rotateY(${still.matches ? 0 : -side * x * 26}deg)`;
    cards[i].style.zIndex = 10 - Math.round(a * 4);
    t.opacity = 1 - a * .35;
  }
  const id = cards[near].dataset.id;
  if (id !== mid) { mid = id; paint(); clearTimeout(settle); settle = setTimeout(() => { warm(mid).catch(() => {}); trim(); }, 160); }
}
// A swipe starts the sleeve it lands on. Only swipes by hand count, not scrolling done by the app.
let byHand = false, held = false, landT;
function landing() { clearTimeout(landT); if (byHand && !held) landT = setTimeout(land, 170); }
function land() { byHand = false; look(); if (mid && mid !== cur) start(mid); }
rail.addEventListener('scroll', () => { raf ||= requestAnimationFrame(look); landing(); }, { passive: true });
rail.addEventListener('touchstart', () => { held = true; byHand = false; clearTimeout(landT); }, { passive: true });
rail.addEventListener('touchmove', () => { byHand = true; }, { passive: true });
for (const k of ['touchend', 'touchcancel']) rail.addEventListener(k, e => { held = e.touches.length > 0; landing(); }, { passive: true });
rail.addEventListener('wheel', () => { byHand = true; landing(); }, { passive: true });
const ro = new ResizeObserver(() => { if (mid) { center(mid, true); look(); } }); ro.observe(rail);
rail.onclick = e => { const c = e.target.closest('.card'); if (c) c.dataset.id === mid ? toggle() : start(c.dataset.id); };
rail.onkeydown = e => {
  const d = ({ ArrowLeft: -1, ArrowRight: 1 }[e.key] || 0) * (rtl() ? -1 : 1); if (!d) return;
  e.preventDefault(); const s = songs[songs.findIndex(x => x.id === mid) + d]; if (s) start(s.id);
};

function paint() {
  for (const c of rail.children) { const on = c.dataset.id === cur; c.classList.toggle('out', on); c.classList.toggle('paused', on && au.paused); }
  const s = byId(mid); if (!s) return;
  $('ti').textContent = s.title; $('ar').textContent = s.artist || W.unknown;
  $('fav').classList.toggle('on', !!s.fav); $('fav').setAttribute('aria-pressed', !!s.fav);
  const on = mid === cur && !au.paused;
  $('pp').setAttribute('d', on ? 'M7 5h3v14H7zM14 5h3v14h-3z' : 'M8 5v14l11-7z');
  $('play').setAttribute('aria-label', on ? W.pause : W.play);
  for (const [b, v] of [['shuf', cfg.shuf], ['rep', cfg.rep]]) { $(b).classList.toggle('on', v); $(b).setAttribute('aria-pressed', v); }
  tick(); back();
}

// ---------- background
// Darkens a cover colour until light text reads well on it.
function deep(c) {
  let v = c[0] === '#' ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : c.match(/\d+/g).map(Number);
  const lum = () => { const [r, g, b] = v.map(x => (x / 255) ** 2.2); return .2126 * r + .7152 * g + .0722 * b; };
  while (lum() > .13) v = v.map(x => x * .94);
  return `rgb(${v.map(Math.round)})`;
}
let bgImg = null, layer = 0, bgKey = '';
function back() {
  const s = byId(mid), key = cfg.bg === 'cover' ? 'c' + (s ? color(s) : '') : cfg.bg === 'image' ? bgImg || '' : cfg.bg;
  $('back').lastElementChild.style.opacity = cfg.dim / 100;
  if (key === bgKey) return;
  bgKey = key; layer ^= 1;
  const [a, b] = [$('back').children[layer], $('back').children[layer ^ 1]];
  a.replaceChildren();
  if (cfg.bg === 'image' && bgImg) { const im = new Image; im.alt = ''; im.src = bgImg; a.append(im); }
  else a.style.background = cfg.bg === 'cover' ? (s ? deep(color(s)) : '#0e5a5e') : cfg.bg;
  a.classList.add('on'); b.classList.remove('on');
}
function bgButtons() {
  const mk = (v, name, css) => { const b = document.createElement('button'); b.className = 'sw'; b.style.background = css; b.style.backgroundClip = 'padding-box'; b.setAttribute('aria-label', name); b.setAttribute('aria-pressed', cfg.bg === v); b.onclick = () => { cfg.bg = v; saveCfg(); back(); bgButtons(); }; return b; };
  const s = byId(mid), pic = document.createElement('button');
  pic.className = 'plain'; pic.textContent = cfg.bg === 'image' ? W.pic2 : W.pic; pic.onclick = () => $('fB').click();
  const auto = document.createElement('button');
  auto.className = 'plain'; auto.textContent = W.byCover; auto.setAttribute('aria-pressed', cfg.bg === 'cover');
  if (cfg.bg === 'cover') auto.style.cssText = 'background:var(--ink);color:#072a2e';
  auto.onclick = () => { cfg.bg = 'cover'; saveCfg(); back(); bgButtons(); };
  $('bgs').replaceChildren(auto, pic, ...tints.map((c, i) => mk(c, W.tints[i], c)));
}
$('fB').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const blob = f.type === 'image/gif' ? f : (await shrink(f, 1600)).blob;
    await change(['kv'], s => s('kv').put(blob, 'bg'));
    if (bgImg) URL.revokeObjectURL(bgImg);
    bgImg = URL.createObjectURL(blob); cfg.bg = 'image'; cfg.dim = Math.max(cfg.dim, 50); $('dim').value = cfg.dim; saveCfg(); back(); bgButtons();
  } catch { toast(W.noImg); }
};
$('dim').oninput = e => { cfg.dim = +e.target.value; back(); };
$('dim').onchange = saveCfg;

// ---------- adding files
// A still from a video, for its sleeve. Gives up after 4 seconds and leaves the drawn sleeve.
function frame(f) {
  return new Promise(done => {
    const v = document.createElement('video'), url = URL.createObjectURL(f);
    let over = false;
    const end = b => { if (over) return; over = true; clearTimeout(t); v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); done(b || null); };
    const t = setTimeout(end, 4000);
    v.muted = v.playsInline = true; v.preload = 'auto';
    v.onerror = () => end();
    v.onloadeddata = () => { v.currentTime = Math.min(1, (v.duration || 0) / 2); };
    v.onseeked = () => {
      if (!v.videoWidth) return end();
      const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
      try { c.getContext('2d').drawImage(v, 0, 0); c.toBlob(end, 'image/jpeg', .9); } catch { end(); }
    };
    v.src = url; v.load();
  });
}
async function add(files) {
  let ok = 0, dup = 0, bad = 0, full = false, first = null, n = 0;
  navigator.storage?.persist?.().catch(() => {});
  for (const f of files) {
    const film = /^video\//.test(f.type) || /\.(mp4|mov|m4v)$/i.test(f.name);
    if (!film && !/^audio\//.test(f.type) && !/\.(mp3|m4a|aac|wav|flac|ogg|opus|aiff?)$/i.test(f.name)) { bad++; continue; }
    if (songs.some(s => s.name === f.name && s.size === f.size)) { dup++; continue; }
    toast(W.adding(++n, files.length));
    const t = await Tags.read(f);
    const s = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), name: f.name, size: f.size, title: t.title, artist: t.artist || '', album: t.album || '', fav: false, added: Date.now() + n / 1000 };
    if (film && !t.cover) t.cover = await frame(f);
    if (t.cover) try { const c = await shrink(t.cover, 600, true); s.cover = c.blob; s.color = c.color; } catch {}
    try {
      const copy = new Blob([await f.arrayBuffer()], { type: f.type || (film ? 'video/mp4' : 'audio/mpeg') });
      await change(['meta', 'file'], g => { g('meta').put(s); g('file').put(copy, s.id); });
    } catch (e) { console.warn(e); full = true; break; }
    songs.push(s); first ||= s.id; ok++;
  }
  if (ok) {
    if (!cfg.demoGone) { cfg.demoGone = true; if (byId(cur)?.demo) { au.pause(); au.removeAttribute('src'); cur = null; } songs = songs.filter(s => !s.demo); }
    newOrder(cur); mid = first; saveCfg(); build();
  }
  const m = [ok && W.added(ok), dup && W.dup(dup), bad && W.bad(bad), full && W.full, ok && !db && W.temp].filter(Boolean);
  if (m.length) toast(m.join(W.comma));
}
$('bAdd').onclick = $('bAdd2').onclick = () => $('fA').click();
$('fA').onchange = async e => { const f = [...e.target.files]; e.target.value = ''; await add(f); };
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer.files.length) add([...e.dataTransfer.files]); });

// ---------- sheets
document.querySelectorAll('[data-x]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));
const fold = s => (s || '').toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
function list() {
  const q = fold($('q').value.trim());
  const hit = songs.filter(s => (tab === 'all' || s.fav) && (!q || fold(s.title + ' ' + s.artist + ' ' + s.album).includes(q)));
  $('songs').replaceChildren(...hit.map(s => {
    const li = document.createElement('li'), b = document.createElement('button'), im = document.createElement('img'), sp = document.createElement('span'), t = document.createElement('b'), a = document.createElement('small');
    b.className = 's' + (s.id === cur ? ' now' : ''); im.src = cover(s); im.alt = ''; im.loading = 'lazy';
    t.textContent = s.title; a.textContent = s.artist || W.unknown; sp.append(t, a); b.append(im, sp);
    b.onclick = () => { $('dList').close(); start(s.id); }; li.append(b); return li;
  }));
  $('noHit').hidden = hit.length > 0;
  $('noHit').textContent = tab === 'fav' && !q ? W.noFav : W.noHit;
  $('tAll').setAttribute('aria-pressed', tab === 'all'); $('tFav').setAttribute('aria-pressed', tab === 'fav');
}
$('bList').onclick = () => { list(); $('dList').showModal(); };
$('q').oninput = list;
$('tAll').onclick = () => { tab = 'all'; list(); };
$('tFav').onclick = () => { tab = 'fav'; list(); };
function usage() {
  const mine = songs.filter(s => !s.demo), mb = mine.reduce((a, s) => a + s.size, 0) / 1048576;
  $('store').textContent = W.used(mine.length, mb.toFixed(1)) + (db ? '' : W.noStore);
}
$('bSet').onclick = () => { bgButtons(); usage(); $('dim').value = cfg.dim; $('dSet').showModal(); };
$('fav').onclick = () => { const s = byId(mid); if (s) { s.fav = !s.fav; saveSong(s).catch(() => toast(W.noSave)); paint(); } };
$('shuf').onclick = () => { cfg.shuf = !cfg.shuf; newOrder(cur || mid); saveCfg(); paint(); if (cur) warm(step(1)); };
$('rep').onclick = () => { cfg.rep = !cfg.rep; saveCfg(); paint(); };
$('play').onclick = toggle; $('next').onclick = () => skip(1); $('prev').onclick = () => skip(-1);

let sure = false;
$('edit').onclick = () => { const s = byId(mid); if (!s) return; editing = s.id; sure = false; $('eD').textContent = W.del; $('eT').value = s.title; $('eA').value = s.artist; $('dEdit').showModal(); };
$('fEdit').onsubmit = e => {
  e.preventDefault(); const s = byId(editing); if (!s) return;
  s.title = $('eT').value.trim() || s.title; s.artist = $('eA').value.trim();
  dropCover(s.id); saveSong(s).catch(() => toast(W.noSave)); $('dEdit').close(); build(); paint(); if (cur === s.id) lock(s);
};
$('eC').onclick = () => { coverFor = editing; $('fC').click(); };
$('fC').onchange = async e => {
  const f = e.target.files[0], s = byId(coverFor); e.target.value = ''; if (!f || !s) return;
  try { const c = await shrink(f, 600, true); s.cover = c.blob; s.color = c.color; await saveSong(s); dropCover(s.id); $('dEdit').close(); build(); paint(); if (cur === s.id) lock(s); }
  catch { toast(W.noImg); }
};
$('eD').onclick = async () => {
  if (!sure) { sure = true; $('eD').textContent = W.sure; return; }
  const id = editing, s = byId(id); if (!s) return;
  try { if (!s.demo) await change(['meta', 'file'], g => { g('meta').delete(id); g('file').delete(id); }); } catch { return toast(W.noDel); }
  if (cur === id) { au.pause(); au.removeAttribute('src'); au.load(); cur = null; }
  songs = songs.filter(x => x.id !== id); order = order.filter(x => x !== id); dropCover(id);
  if (!songs.length) { cfg.demoGone = true; saveCfg(); }
  if (mid === id) mid = null;
  $('dEdit').close(); build(); paint(); toast(W.deleted);
};
addEventListener('keydown', e => { if (e.code === 'Space' && !e.target.closest('input,button,dialog')) { e.preventDefault(); toggle(); } });

// ---------- language
function speak(l) {
  W = Words[l]; cfg.lang = l;
  document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = W[e.dataset.t]; });
  document.querySelectorAll('[data-a]').forEach(e => e.setAttribute('aria-label', W[e.dataset.a]));
  $('q').placeholder = W.hint;
  demos.forEach((s, i) => { s.title = W.demos[i]; s.artist = W.demo; });
  $('lAr').setAttribute('aria-pressed', l === 'ar'); $('lEn').setAttribute('aria-pressed', l === 'en');
}
function swap(l) {
  if (cfg.lang === l) return;
  byHand = false; clearTimeout(landT); $('toast').classList.remove('on'); $('toast').textContent = '';
  speak(l); saveCfg(); build(); paint(); usage(); bgButtons();
  if (byId(cur)) lock(byId(cur));
}
$('lAr').onclick = () => swap('ar'); $('lEn').onclick = () => swap('en');

// ---------- start
(async () => {
  await openDb();
  try {
    cfg = { ...cfg, ...await read('kv', 'cfg') };
    const b = await read('kv', 'bg'); if (b) bgImg = URL.createObjectURL(b);
    songs = await all();
  } catch (e) { console.warn(e); }
  speak(Words[cfg.lang] ? cfg.lang : /^ar/i.test(navigator.language) ? 'ar' : 'en');
  if (!songs.length && !cfg.demoGone) songs = [...demos];
  build();
  const local = /(^|\.)claude(usercontent)?\.(ai|com)$/.test(location.hostname);
  if (matchMedia('(display-mode:standalone)').matches || navigator.standalone || local || window.claude) $('inst').hidden = true;
  if ('serviceWorker' in navigator && !local && !window.claude) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
}
