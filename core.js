/* Geo stamp core: EXIF read/write, place lookup, formatting. No DOM. */
(function (root) {
  const TYPES = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
  function readExif(buf) {
    const v = new DataView(buf);
    if (v.getUint16(0) !== 0xFFD8) return null;
    let p = 2;
    while (p + 4 < v.byteLength) {
      const m = v.getUint16(p);
      if ((m & 0xFF00) !== 0xFF00 || m === 0xFFDA) break;
      const len = v.getUint16(p + 2);
      if (m === 0xFFE1 && v.getUint32(p + 4) === 0x45786966) return parseTiff(v, p + 10);
      p += 2 + len;
    }
    return null;
  }
  function parseTiff(v, t) {
    const le = v.getUint16(t) === 0x4949;
    const u16 = o => v.getUint16(t + o, le), u32 = o => v.getUint32(t + o, le), s32 = o => v.getInt32(t + o, le);
    function ifd(off) {
      const out = {};
      if (!off || t + off + 2 > v.byteLength) return out;
      const n = u16(off);
      for (let i = 0; i < n; i++) {
        const e = off + 2 + i * 12, tag = u16(e), type = u16(e + 2), cnt = u32(e + 4);
        const sz = (TYPES[type] || 1) * cnt, at = sz > 4 ? u32(e + 8) : e + 8;
        if (t + at + sz > v.byteLength) continue;
        let val;
        if (type === 2) { let s = ''; for (let k = 0; k < cnt; k++) { const c = v.getUint8(t + at + k); if (!c) break; s += String.fromCharCode(c); } val = s; }
        else if (type === 5 || type === 10) { val = []; for (let k = 0; k < cnt; k++) { const a = type === 5 ? u32(at + 8 * k) : s32(at + 8 * k), b = type === 5 ? u32(at + 8 * k + 4) : s32(at + 8 * k + 4); val.push([a, b]); } }
        else if (type === 3) { val = []; for (let k = 0; k < cnt; k++) val.push(u16(at + 2 * k)); }
        else if (type === 4) { val = []; for (let k = 0; k < cnt; k++) val.push(u32(at + 4 * k)); }
        else if (type === 9) { val = []; for (let k = 0; k < cnt; k++) val.push(s32(at + 4 * k)); }
        else { val = []; for (let k = 0; k < Math.min(cnt, 64); k++) val.push(v.getUint8(t + at + k)); }
        out[tag] = { type, val };
      }
      return out;
    }
    const i0 = ifd(u32(4));
    const ex = i0[0x8769] ? ifd(i0[0x8769].val[0]) : {};
    const gps = i0[0x8825] ? ifd(i0[0x8825].val[0]) : {};
    return { i0, ex, gps };
  }
  const rat = r => (r && r[1] ? r[0] / r[1] : 0);
  function dms(arr) { return arr && arr.length === 3 ? rat(arr[0]) + rat(arr[1]) / 60 + rat(arr[2]) / 3600 : NaN; }
  function photoFacts(x) {
    const f = {};
    if (!x) return f;
    const g = x.gps, s = (o, k) => (o[k] && typeof o[k].val === 'string' ? o[k].val.trim() : '');
    if (g[2] && g[4]) {
      let lat = dms(g[2].val), lon = dms(g[4].val);
      if (s(g, 1).toUpperCase() === 'S') lat = -lat;
      if (s(g, 3).toUpperCase() === 'W') lon = -lon;
      if (isFinite(lat) && isFinite(lon) && !(lat === 0 && lon === 0) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) { f.lat = lat; f.lon = lon; }
      if (g[6]) { f.alt = rat(g[6].val[0]); if (g[5] && g[5].val[0] === 1) f.alt = -f.alt; }
    }
    f.when = s(x.ex, 0x9003) || s(x.ex, 0x9004) || s(x.i0, 0x0132);
    f.offset = s(x.ex, 0x9011) || s(x.ex, 0x9010);
    f.make = s(x.i0, 0x010F); f.model = s(x.i0, 0x0110);
    f.orientation = x.i0[0x0112] ? x.i0[0x0112].val[0] : 1;
    f.raw = x;
    return f;
  }
  // ---- writer (little-endian TIFF) ----
  function asciiBytes(s) { const b = []; for (const ch of s.normalize('NFKD').replace(/[\u2013\u2014]/g, '-')) { const c = ch.charCodeAt(0); if (c >= 32 && c < 127) b.push(c); } b.push(0); return b; }
  function entry(tag, type, val) {
    let bytes = [], count;
    const push = (n, w) => { for (let i = 0; i < w; i++) bytes.push((n >>> (8 * i)) & 0xFF); };
    if (type === 2) { bytes = asciiBytes(val); count = bytes.length; }
    else if (type === 1 || type === 7) { bytes = val.slice(); count = bytes.length; }
    else if (type === 3) { val.forEach(n => push(n, 2)); count = val.length; }
    else if (type === 4 || type === 9) { val.forEach(n => push(n >>> 0, 4)); count = val.length; }
    else { val.forEach(([a, b]) => { push(a >>> 0, 4); push(b >>> 0, 4); }); count = val.length; }
    return { tag, type, count, bytes };
  }
  function buildExif(f, w, h) {
    const keep = (src, tag) => (src && src[tag] ? entry(tag, src[tag].type, src[tag].val) : null);
    const i0 = [entry(0x0112, 3, [1]), entry(0x0131, 2, 'Geo stamp camera'),
      entry(0x011A, 5, [[72, 1]]), entry(0x011B, 5, [[72, 1]]), entry(0x0128, 3, [2])];
    if (f.desc) i0.push(entry(0x010E, 2, f.desc));
    if (f.make) i0.push(entry(0x010F, 2, f.make));
    if (f.model) i0.push(entry(0x0110, 2, f.model));
    if (f.when) i0.push(entry(0x0132, 2, f.when));
    const ex = [entry(0x9000, 7, [0x30, 0x32, 0x33, 0x32]), entry(0xA001, 3, [1]), entry(0xA002, 4, [w]), entry(0xA003, 4, [h])];
    if (f.when) { ex.push(entry(0x9003, 2, f.when)); ex.push(entry(0x9004, 2, f.when)); }
    if (f.offset) { ex.push(entry(0x9010, 2, f.offset)); ex.push(entry(0x9011, 2, f.offset)); ex.push(entry(0x9012, 2, f.offset)); }
    const gps = [];
    const G = f.raw && f.raw.gps;
    if (G && f.lat !== undefined) {
      [0, 1, 2, 3, 4, 5, 6, 7, 0x12, 0x1D, 0x1F].forEach(t => { const e = keep(G, t); if (e) gps.push(e); });
      if (!G[0]) gps.push(entry(0, 1, [2, 3, 0, 0]));
    }
    const ifds = [i0, ex]; if (gps.length) ifds.push(gps);
    ifds.forEach(l => l.sort((a, b) => a.tag - b.tag));
    // placeholders for pointers
    i0.push(entry(0x8769, 4, [0])); if (gps.length) i0.push(entry(0x8825, 4, [0]));
    i0.sort((a, b) => a.tag - b.tag);
    const size = l => 2 + 12 * l.length + 4 + l.reduce((s, e) => s + (e.bytes.length > 4 ? e.bytes.length + (e.bytes.length & 1) : 0), 0);
    const off0 = 8, offEx = off0 + size(i0), offG = offEx + size(ex);
    i0.find(e => e.tag === 0x8769).bytes = [offEx & 255, (offEx >> 8) & 255, (offEx >> 16) & 255, offEx >>> 24];
    if (gps.length) i0.find(e => e.tag === 0x8825).bytes = [offG & 255, (offG >> 8) & 255, (offG >> 16) & 255, offG >>> 24];
    const total = offG + (gps.length ? size(gps) : 0);
    const out = new Uint8Array(total), dv = new DataView(out.buffer);
    out.set([0x49, 0x49, 42, 0, 8, 0, 0, 0]);
    function writeIfd(l, off) {
      dv.setUint16(off, l.length, true);
      let data = off + 2 + 12 * l.length + 4;
      l.forEach((e, i) => {
        const p = off + 2 + 12 * i;
        dv.setUint16(p, e.tag, true); dv.setUint16(p + 2, e.type, true); dv.setUint32(p + 4, e.count, true);
        if (e.bytes.length <= 4) out.set(e.bytes, p + 8);
        else { dv.setUint32(p + 8, data, true); out.set(e.bytes, data); data += e.bytes.length + (e.bytes.length & 1); }
      });
      dv.setUint32(off + 2 + 12 * l.length, 0, true);
    }
    writeIfd(i0, off0); writeIfd(ex, offEx); if (gps.length) writeIfd(gps, offG);
    return out;
  }
  // GPS block from a live device fix (lat, lon in degrees; alt metres or null; acc metres; t = Date of the fix)
  function gpsFromFix(lat, lon, alt, acc, t) {
    const toDms = d => { d = Math.abs(d); const D = Math.floor(d), mf = (d - D) * 60, M = Math.floor(mf), S = Math.round((mf - M) * 60 * 10000); return [[D, 1], [M, 1], [S, 10000]]; };
    const p = n => String(n).padStart(2, '0');
    const G = {
      0: { type: 1, val: [2, 3, 0, 0] },
      1: { type: 2, val: lat < 0 ? 'S' : 'N' }, 2: { type: 5, val: toDms(lat) },
      3: { type: 2, val: lon < 0 ? 'W' : 'E' }, 4: { type: 5, val: toDms(lon) },
      7: { type: 5, val: [[t.getUTCHours(), 1], [t.getUTCMinutes(), 1], [t.getUTCSeconds(), 1]] },
      0x12: { type: 2, val: 'WGS-84' },
      0x1D: { type: 2, val: `${t.getUTCFullYear()}:${p(t.getUTCMonth() + 1)}:${p(t.getUTCDate())}` }
    };
    if (alt !== null && alt !== undefined && isFinite(alt)) { G[5] = { type: 1, val: [alt < 0 ? 1 : 0] }; G[6] = { type: 5, val: [[Math.round(Math.abs(alt) * 100), 100]] }; }
    if (acc && isFinite(acc)) G[0x1F] = { type: 5, val: [[Math.round(acc * 100), 100]] };
    return G;
  }
  function insertExif(jpeg, tiff) {
    const head = [0x45, 0x78, 0x69, 0x66, 0, 0];
    const len = 2 + head.length + tiff.length;
    const app1 = new Uint8Array(4 + head.length + tiff.length);
    app1.set([0xFF, 0xE1, len >> 8, len & 255]); app1.set(head, 4); app1.set(tiff, 10);
    // skip SOI and any APP0
    // EXIF goes straight after SOI; drop the encoder's JFIF APP0 so readers see one clean header
    let rest = 2;
    if (jpeg[2] === 0xFF && jpeg[3] === 0xE0) rest = 4 + ((jpeg[4] << 8) | jpeg[5]);
    const out = new Uint8Array(2 + app1.length + jpeg.length - rest);
    out.set([0xFF, 0xD8], 0); out.set(app1, 2); out.set(jpeg.subarray(rest), 2 + app1.length);
    return out;
  }
  // ---- places ----
  function nearest(index, cells, lat, lon, k) {
    const c = Math.cos(lat * Math.PI / 180), res = [];
    cells.forEach(cell => {
      for (let i = 0; i < cell.la.length; i++) {
        const dy = (cell.la[i] / 1e5 - lat) * 111.2, dx = (cell.lo[i] / 1e5 - lon) * 111.2 * c;
        const d = Math.hypot(dx, dy);
        if (res.length < k || d < res[res.length - 1].km) {
          res.push({ km: d, dx, dy, name: cell.n[i], pin: cell.p[i], district: index.d[cell.di[i]], state: index.s[cell.si[i]] });
          res.sort((a, b) => a.km - b.km); if (res.length > k) res.pop();
        }
      }
    });
    return res;
  }
  function cellKeys(index, lat, lon) {
    const g = index.g, keys = new Set(), have = new Set(index.cells);
    [-0.15, 0.15].forEach(a => [-0.15, 0.15].forEach(b => {
      const key = Math.floor((lat + a) / g) + '_' + Math.floor((lon + b) / g);
      if (have.has(key)) keys.add(key);
    }));
    return [...keys];
  }
  function inIndia(lat, lon) { return lat > 6 && lat < 37.5 && lon > 68 && lon < 97.5; }
  function describe(near) {
    if (!near.length || near[0].km > 25) return null;
    const n = near[0], city = n.district.replace(/ Urban$/, '');
    return { title: `${city}, ${n.state}, India`, line: `Near ${n.name}, ${n.district}, ${n.state} ${n.pin}, India`, near: n };
  }
  // ---- time ----
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function parseWhen(s) {
    const m = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(s || '');
    return m ? { y: +m[1], mo: +m[2], d: +m[3], h: +m[4], mi: +m[5], s: +(m[6] || 0) } : null;
  }
  function deviceOffset(t) {
    const o = -new Date(t.y, t.mo - 1, t.d, t.h, t.mi).getTimezoneOffset(), sg = o < 0 ? '-' : '+', a = Math.abs(o);
    return sg + String(Math.floor(a / 60)).padStart(2, '0') + ':' + String(a % 60).padStart(2, '0');
  }
  function exifStamp(dt) {
    const p = n => String(n).padStart(2, '0');
    return `${dt.getFullYear()}:${p(dt.getMonth() + 1)}:${p(dt.getDate())} ${p(dt.getHours())}:${p(dt.getMinutes())}:${p(dt.getSeconds())}`;
  }
  function formatWhen(when, offset) {
    const t = parseWhen(when); if (!t) return '';
    const p = n => String(n).padStart(2, '0');
    const day = DAYS[new Date(Date.UTC(t.y, t.mo - 1, t.d)).getUTCDay()];
    const h12 = t.h % 12 || 12, ap = t.h < 12 ? 'AM' : 'PM';
    const off = offset || deviceOffset(t);
    return `${day}, ${p(t.d)}/${p(t.mo)}/${t.y} ${h12}:${p(t.mi)} ${ap} GMT ${off}`;
  }
  const api = { gpsFromFix, readExif, photoFacts, buildExif, insertExif, nearest, cellKeys, inIndia, describe, formatWhen, parseWhen, exifStamp, deviceOffset };
  if (typeof module !== 'undefined') module.exports = api; else root.GeoCore = api;
})(this);
