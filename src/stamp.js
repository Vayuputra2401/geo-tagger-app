// Draws the stamp (map, address, coordinates, time, optional caption) onto a photo and
// writes the EXIF GPS and time tags into the saved JPEG.

import { roundRect, drawMapImage, drawOfflineMap } from './map.js';
import { formatCoords } from './coords.js';
import { describeFence } from './geofence.js';
import { formatWhen, fileNameFor } from './time.js';
import { buildExif, insertExif } from './exif.js';

export const DEFAULT_BRANDING = { show: true, label: 'Geo Tagger', footer: 'Captured with Geo Tagger', color: '#16a34a' };

function wrap(g, text, maxW) {
  const words = text.split(' '), lines = []; let cur = '';
  words.forEach(w => { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
  if (cur) lines.push(cur);
  return lines;
}

function indiaFlag(g, x, y, h) {
  const w = h * 1.5;
  g.fillStyle = '#FF9933'; g.fillRect(x, y, w, h / 3); g.fillStyle = '#fff'; g.fillRect(x, y + h / 3, w, h / 3);
  g.fillStyle = '#138808'; g.fillRect(x, y + 2 * h / 3, w, h / 3);
  g.strokeStyle = '#000080'; g.lineWidth = Math.max(1, h / 18); g.beginPath(); g.arc(x + w / 2, y + h / 2, h / 7, 0, 7); g.stroke();
}

function badge(g, right, bottom, U, label, color, font) {
  const h = 46 * U, fs = 22 * U;
  g.font = `500 ${Math.round(fs)}px ${font}`;
  const tw = g.measureText(label).width, r = 15 * U, w = 14 * U + r * 2 + 10 * U + tw + 16 * U;
  const x = right - w, y = bottom - h;
  g.fillStyle = 'rgba(0,0,0,.58)'; roundRect(g, x, y, w, h, 10 * U); g.fill();
  const cx = x + 14 * U + r, cy = y + h / 2;
  g.fillStyle = color; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  const pr = r * 0.42, py = cy - r * 0.12;
  g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, py, pr, Math.PI * 0.82, Math.PI * 0.18); g.lineTo(cx, py + pr * 1.75); g.closePath(); g.fill();
  g.fillStyle = color; g.beginPath(); g.arc(cx, py, pr * 0.42, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = Math.max(1, 1.6 * U);
  g.beginPath(); g.ellipse(cx, py + pr * 1.75, r * 0.55, r * 0.17, 0, 0, 7); g.stroke();
  g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillText(label, cx + r + 10 * U, cy + U);
}

export const STAMP_FIELDS = ['caption', 'title', 'address', 'coords', 'accuracy', 'fence', 'time', 'note', 'map', 'branding'];
export const DEFAULT_STAMP_STYLE = { panel: 'rgba(0,0,0,.55)', ink: '#ffffff', muted: '#d6dde8', scale: 1, position: 'bottom' };

/**
 * Draw the stamp onto a copy of the photo. Returns a canvas.
 * bitmap: ImageBitmap/canvas/image of the photo.
 * facts: { lat, lon, acc, when, offset, fence }; place: result of lookupAddress(); map: result of loadMap() or null.
 * opts.caption: [{ text, style: 'title' | 'body' }] drawn above the address (for example a company name).
 * opts.note: an extra line under the time. opts.branding: { show, label, footer, color }.
 * opts.font: CSS font family. opts.time: options for formatWhen. opts.flags: draw the flag for India (default true).
 * opts.fields: which parts to draw, any of STAMP_FIELDS (default all).
 * opts.coordFormat: 'decimal' (default), 'dms' or 'plus', or a list to print several.
 * opts.style: { panel, ink, muted, scale, position: 'bottom' | 'top' } colours, size and placement of the stamp.
 */
export function renderStamp(bitmap, facts, place, map, opts = {}) {
  const font = opts.font || 'Inter, system-ui, sans-serif';
  const brand = { ...DEFAULT_BRANDING, ...(opts.branding || {}) };
  const st = { ...DEFAULT_STAMP_STYLE, ...(opts.style || {}) };
  const on = new Set(opts.fields && opts.fields.length ? opts.fields : STAMP_FIELDS);
  if (!on.has('branding')) brand.show = false;
  const W = bitmap.width, H = bitmap.height;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.drawImage(bitmap, 0, 0);
  const scale = Math.min(2, Math.max(0.5, +st.scale || 1));
  const U = Math.min(W, H) / 1000 * scale, padX = 34 * U, padB = 34 * U, gap = 20 * U, ip = 26 * U;
  const F = (w, px) => `${w} ${Math.round(px * U)}px ${font}`;
  const nb = t => t.replace(/ /g, '\u00a0');
  const lines = [];
  const caption = on.has('caption') ? (opts.caption || []).filter(c => c && c.text && String(c.text).trim()) : [];
  if (caption.length) {
    caption.forEach(c => lines.push(c.style === 'title'
      ? { f: F(700, 30), t: String(c.text).trim(), c: st.ink }
      : { f: F(c.style === 'body' ? 400 : 500, 23), t: String(c.text).trim(), c: st.muted, wrap: true }));
    lines.push({ rule: true });
  }
  const title = place && place.desc && place.desc.title ? place.desc.title : 'Location';
  if (on.has('title')) lines.push({ f: F(500, 40), t: title, c: st.ink, flag: opts.flags !== false && /India$/.test(title) });
  if (on.has('address') && place && place.desc && place.desc.line) lines.push({ f: F(400, 27), t: place.desc.line, c: st.ink, wrap: true, max: 3 });
  const acc = on.has('accuracy') && facts.acc && isFinite(facts.acc) ? ' ' + nb('±' + Math.round(facts.acc) + ' m') : '';
  if (on.has('coords')) {
    const formats = [].concat(opts.coordFormat || 'decimal');
    formats.forEach((k, i) => {
      const t = formatCoords(facts.lat, facts.lon, k);
      // Break lines between the two halves of a position, never inside one.
      const text = k === 'plus' ? nb(t) : k === 'dms' ? t : nb(t).replace('\u00a0Long', ' Long');
      lines.push({ f: F(400, 27), t: text + (i ? '' : acc), c: st.ink, wrap: true });
    });
  }
  if (on.has('fence') && facts.fence) lines.push({ f: F(400, 27), t: describeFence(facts.fence), c: st.ink, wrap: true });
  if (on.has('time')) lines.push({ f: F(400, 27), t: formatWhen(facts.when, facts.offset, opts.time), c: st.ink, wrap: true });
  if (on.has('note') && opts.note && String(opts.note).trim()) lines.push({ f: F(400, 27), t: String(opts.note).trim(), c: st.ink, wrap: true });
  if (brand.show && brand.footer) lines.push({ f: F(400, 27), t: brand.footer, c: st.ink });
  if (!lines.length && !on.has('map')) return cv;
  if (lines.length && lines[lines.length - 1].rule) lines.pop();

  const showMap = on.has('map');
  const layout = mapS => {
    const boxX = padX + (showMap ? mapS + gap : 0), boxW = W - boxX - padX, inner = boxW - ip * 2;
    const laid = []; let h = 20 * U;
    lines.forEach(l => {
      if (l.rule) { laid.push({ rule: true, y: h + 8 * U }); h += 22 * U; return; }
      g.font = l.f; const size = parseInt(l.f.split(' ')[1], 10);
      const avail = inner - (l.flag ? size * 1.7 : 0);
      let parts = l.wrap ? wrap(g, l.t, avail) : [l.t];
      if (l.max && parts.length > l.max) { parts = parts.slice(0, l.max); parts[l.max - 1] += '…'; }
      parts.forEach(p => { laid.push({ ...l, t: p, y: h + size * 0.92, size }); h += size * 1.28; });
    });
    return { boxX, boxW, inner, laid, h: h + 14 * U };
  };
  let mapS = showMap ? 250 * U : 0, L = layout(mapS);
  if (showMap) { const want = Math.min(Math.max(L.h, 230 * U), 300 * U); if (Math.abs(want - mapS) > U) { mapS = want; L = layout(mapS); } }
  const boxH = Math.max(lines.length ? L.h : 0, mapS);
  const top = st.position === 'top';
  const boxY = top ? padB + (brand.show && brand.label ? 54 * U : 0) : H - padB - boxH;
  if (lines.length) { g.fillStyle = st.panel; roundRect(g, L.boxX, boxY, L.boxW, boxH, 14 * U); g.fill(); }
  const mapY = top ? boxY : H - padB - mapS;
  if (showMap) {
    if (map) drawMapImage(g, padX, mapY, mapS, map, font);
    else drawOfflineMap(g, padX, mapY, mapS, (place && place.near) || [], font);
  }
  if (brand.show && brand.label) badge(g, L.boxX + L.boxW, boxY - 8 * U, U, brand.label, brand.color, font);
  L.laid.forEach(l => {
    if (l.rule) { g.fillStyle = st.muted; g.globalAlpha = 0.4; g.fillRect(L.boxX + ip, boxY + l.y, L.inner, Math.max(1, 2 * U)); g.globalAlpha = 1; return; }
    g.font = l.f; g.fillStyle = l.c; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    let t = l.t;
    while (g.measureText(t).width > L.inner - (l.flag ? l.size * 1.7 : 0) && t.length > 4) t = t.slice(0, -2) + '…';
    g.fillText(t, L.boxX + ip, boxY + l.y);
    if (l.flag) indiaFlag(g, L.boxX + ip + g.measureText(t).width + l.size * 0.35, boxY + l.y - l.size * 0.74, l.size * 0.72);
  });
  return cv;
}

const MIME = { jpeg: 'image/jpeg', jpg: 'image/jpeg', webp: 'image/webp', png: 'image/png' };

/**
 * Encode a stamped canvas. JPEG gets EXIF GPS, time and description tags unless exif is false;
 * WebP and PNG carry no EXIF. Returns { blob, fileName, type }.
 */
export async function encodeImage(cv, facts, place, { format = 'jpeg', quality = 0.92, exif = true, software = 'terrastamp', fileSuffix = 'geotag' } = {}) {
  const type = MIME[String(format).toLowerCase()] || 'image/jpeg';
  const q = Math.min(1, Math.max(0.1, +quality || 0.92));
  const blob = await new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error('Could not encode the photo'))), type, q));
  const actual = blob.type || type; // a browser that can't write WebP falls back to PNG
  const ext = actual === 'image/webp' ? 'webp' : actual === 'image/png' ? 'png' : 'jpg';
  const fileName = fileNameFor(facts.when, fileSuffix, ext);
  if (actual !== 'image/jpeg' || exif === false) return { blob, fileName, type: actual };
  const jpeg = new Uint8Array(await blob.arrayBuffer());
  const withDesc = { ...facts, desc: (place && place.desc && place.desc.line ? place.desc.line + ' - ' : '') + `${facts.lat.toFixed(6)}, ${facts.lon.toFixed(6)}` };
  const out = insertExif(jpeg, buildExif(withDesc, cv.width, cv.height, software));
  return { blob: new Blob([out], { type: 'image/jpeg' }), fileName, type: 'image/jpeg' };
}

/** JPEG with EXIF. Kept for compatibility; same as encodeImage with format 'jpeg'. */
export function encodeJpeg(cv, facts, place, opts = {}) { return encodeImage(cv, facts, place, { ...opts, format: 'jpeg' }); }
