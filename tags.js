// Reads title, artist, album and cover from MP3 (ID3v2), M4A and FLAC files.
const Tags = (() => {
  const bytes = async (f, a, b) => new Uint8Array(await f.slice(a, b).arrayBuffer());
  const asc = (u, a, n) => String.fromCharCode(...u.subarray(a, a + n));
  const be = (u, a, n = 4) => { let v = 0; for (let i = 0; i < n; i++) v = v * 256 + (u[a + i] || 0); return v; };
  const sync = (u, a) => (u[a] << 21) | (u[a + 1] << 14) | (u[a + 2] << 7) | u[a + 3];
  const utf8 = u => new TextDecoder().decode(u);
  const clean = s => s.replace(/\0+$/, '').split('\0')[0].trim();

  // Old Arabic MP3s mark windows-1256 text as Latin-1: mostly high bytes means Arabic.
  function single(u) {
    const letters = u.filter(c => c > 64), high = letters.filter(c => c >= 0xC0 || c === 0x81 || c === 0x8D);
    return new TextDecoder(high.length * 2 > letters.length ? 'windows-1256' : 'windows-1252').decode(u);
  }
  function text(u, enc) {
    if (enc === 1) return new TextDecoder(u[0] === 0xFE && u[1] === 0xFF ? 'utf-16be' : 'utf-16le').decode(u);
    if (enc === 2) return new TextDecoder('utf-16be').decode(u);
    return enc === 3 ? utf8(u) : single(u);
  }
  const unsync = u => { const o = []; for (let i = 0; i < u.length; i++) { o.push(u[i]); if (u[i] === 255 && u[i + 1] === 0) i++; } return new Uint8Array(o); };

  async function id3(f, head) {
    const ver = head[3], end = sync(head, 6), out = {};
    let u = await bytes(f, 10, 10 + end);
    if (ver < 4 && head[5] & 128) u = unsync(u);
    let p = 0;
    if (head[5] & 64) p = ver === 4 ? sync(u, 0) : be(u, 0) + 4;
    const old = ver === 2, hl = old ? 6 : 10;
    const names = { TIT2: 'title', TT2: 'title', TPE1: 'artist', TP1: 'artist', TALB: 'album', TAL: 'album' };
    while (p + hl < u.length && u[p]) {
      const id = asc(u, p, old ? 3 : 4);
      const n = old ? be(u, p + 3, 3) : ver === 4 ? sync(u, p + 4) : be(u, p + 4);
      const flags = old ? 0 : u[p + 9];
      if (n <= 0 || p + hl + n > u.length) break;
      let d = u.subarray(p + hl, p + hl + n);
      p += hl + n;
      if (ver === 4 && flags & 1) d = d.subarray(4);
      if (ver === 4 && flags & 2) d = unsync(d);
      if (names[id]) out[names[id]] = clean(text(d.subarray(1), d[0]));
      else if ((id === 'APIC' || id === 'PIC') && !out.cover) {
        const enc = d[0];
        let i = 1, type;
        if (old) { type = asc(d, 1, 3) === 'PNG' ? 'image/png' : 'image/jpeg'; i = 4; }
        else { while (d[i]) i++; type = asc(d, 1, i - 1) || 'image/jpeg'; i++; }
        i++; // picture type
        if (enc === 1 || enc === 2) { while (i < d.length && (d[i] || d[i + 1])) i += 2; i += 2; }
        else { while (i < d.length && d[i]) i++; i++; }
        out.cover = new Blob([d.slice(i)], { type: type.includes('/') ? type : 'image/jpeg' });
      }
    }
    return out;
  }

  async function m4a(f) {
    let p = 0, moov;
    while (p + 8 <= f.size) {
      const h = await bytes(f, p, p + 16);
      let n = be(h, 0);
      if (n === 1) n = be(h, 8, 8); else if (n === 0) n = f.size - p;
      if (n < 8) break;
      if (asc(h, 4, 4) === 'moov') { moov = await bytes(f, p + 8, p + n); break; }
      p += n;
    }
    const out = {};
    if (!moov) return out;
    const kids = u => { const r = []; let i = 0; while (i + 8 <= u.length) { const n = be(u, i); if (n < 8) break; r.push([asc(u, i + 4, 4), u.subarray(i + 8, i + n)]); i += n; } return r; };
    const get = (u, k) => u && (kids(u).find(x => x[0] === k) || [])[1];
    const meta = get(get(moov, 'udta'), 'meta'), list = meta && get(meta.subarray(4), 'ilst');
    if (!list) return out;
    const names = { '\xA9nam': 'title', '\xA9ART': 'artist', '\xA9alb': 'album' };
    for (const [k, v] of kids(list)) {
      const d = get(v, 'data');
      if (!d) continue;
      if (names[k]) out[names[k]] = clean(utf8(d.subarray(8)));
      else if (k === 'covr') out.cover = new Blob([d.slice(8)], { type: d[3] === 14 ? 'image/png' : 'image/jpeg' });
    }
    return out;
  }

  async function flac(f) {
    let p = 4;
    const out = {};
    for (let last = false; !last && p < f.size;) {
      const h = await bytes(f, p, p + 4), t = h[0] & 127, n = be(h, 1, 3);
      last = h[0] > 127;
      if (t === 4 || (t === 6 && !out.cover)) {
        const u = await bytes(f, p + 4, p + 4 + n), v = new DataView(u.buffer);
        if (t === 4) {
          let i = 4 + v.getUint32(0, true);
          let c = v.getUint32(i, true); i += 4;
          while (c-- > 0) {
            const l = v.getUint32(i, true), s = utf8(u.subarray(i + 4, i + 4 + l)), e = s.indexOf('=');
            i += 4 + l;
            const k = s.slice(0, e).toLowerCase();
            if (['title', 'artist', 'album'].includes(k) && !out[k]) out[k] = s.slice(e + 1).trim();
          }
        } else {
          let i = 4;
          const ml = be(u, i), type = asc(u, i + 4, ml); i += 4 + ml;
          i += 4 + be(u, i) + 16;
          out.cover = new Blob([u.slice(i + 4, i + 4 + be(u, i))], { type });
        }
      }
      p += 4 + n;
    }
    return out;
  }

  async function read(f) {
    let t = {};
    try {
      const h = await bytes(f, 0, 12);
      if (asc(h, 0, 3) === 'ID3') t = await id3(f, h);
      else if (asc(h, 0, 4) === 'fLaC') t = await flac(f);
      else if (asc(h, 4, 4) === 'ftyp') t = await m4a(f);
    } catch (e) { console.warn('tags', f.name, e); }
    const base = f.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').replace(/^\d{1,2}[\s.-]+(?=\D)/, '').trim();
    const cut = base.split(/\s+[-–]\s+/);
    if (!t.title) { t.title = cut.length > 1 ? cut.slice(1).join(' - ') : base; if (!t.artist && cut.length > 1) t.artist = cut[0]; }
    return t;
  }
  return { read };
})();
