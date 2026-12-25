// Draws the stamp (map, address, coordinates, time, optional caption) onto a photo and
// writes the EXIF GPS and time tags into the saved JPEG.

import { roundRect, drawMapImage, drawOfflineMap } from './map.js';
import { formatCoords } from './coords.js';
import { describeFence } from './geofence.js';
import { formatWhen, fileNameFor } from './time.js';
import { buildExif, insertExif } from './exif.js';

export const DEFAULT_BRANDING = { show: true, label: 'Geo Tagger', footer: 'Captured with Geo Tagger', color: '#2453dc' };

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

// A tab on the edge of the panel: the maker's pin and name.
function badge(g, right, edge, U, label, brand, font, st, below) {
  const h = 46 * U, r = 14 * U;
  g.font = `500 ${Math.round(21 * U)}px ${font}`;
  const w = 16 * U + r * 2 + 9 * U + g.measureText(label).width + 20 * U, x = right - w, y = below ? edge : edge - h, R = 12 * U;
  g.fillStyle = st.panel; g.beginPath();
  if (below) { g.moveTo(x, y); g.lineTo(right, y); g.lineTo(right, y + h - R); g.arcTo(right, y + h, right - R, y + h, R); g.lineTo(x + R, y + h); g.arcTo(x, y + h, x, y + h - R, R); }
  else { g.moveTo(x, y + h); g.lineTo(x, y + R); g.arcTo(x, y, x + R, y, R); g.lineTo(right - R, y); g.arcTo(right, y, right, y + R, R); g.lineTo(right, y + h); }
  g.closePath(); g.fill();
  const cx = x + 16 * U + r, cy = y + h / 2, pr = r * 0.44;
  g.fillStyle = brand.color; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy - pr * 0.4, pr, Math.PI * 0.82, Math.PI * 0.18); g.lineTo(cx, cy + pr * 1.4); g.closePath(); g.fill();
  g.fillStyle = brand.color; g.beginPath(); g.arc(cx, cy - pr * 0.4, pr * 0.42, 0, 7); g.fill();
  g.fillStyle = st.ink; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillText(label, cx + r + 9 * U, cy + U);
}

export const STAMP_FIELDS = ['caption', 'title', 'address', 'coords', 'accuracy', 'fence', 'time', 'note', 'map', 'branding'];
export const DEFAULT_STAMP_STYLE = { panel: 'rgba(12,15,23,.8)', ink: '#ffffff', muted: '#c3cad6', scale: 1, position: 'bottom' };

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
  const U = Math.min(W, H) / 1000 * scale, padX = 30 * U, padB = 30 * U, ip = 28 * U;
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
  if (on.has('title')) lines.push({ f: F(600, 42), t: title, c: st.ink, wrap: true, max: 2, shrink: 0.76, flag: opts.flags !== false && /India$/.test(title) });
  let facts0 = 0;
  if (on.has('address') && place && place.desc && place.desc.line) {
    lines.push({ f: F(400, 27), t: place.desc.line, c: st.muted, wrap: true, max: 3 });
    facts0 = lines.length;
  }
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
  if (brand.show && brand.footer) lines.push({ f: F(400, 27), t: brand.footer, c: st.muted });
  // A little air between the place and what was measured.
  if (facts0 > 0 && lines[facts0]) lines[facts0].space = 10 * U;
  if (!lines.length && !on.has('map')) return cv;
  if (lines.length && lines[lines.length - 1].rule) lines.pop();

  const showMap = on.has('map');
  const layout = mapS => {
    const boxX = padX + (showMap ? mapS : 0), boxW = W - boxX - padX, inner = boxW - ip * 2;
    const laid = []; let h = 22 * U;
    lines.forEach(l => {
      if (l.rule) { laid.push({ rule: true, y: h + 8 * U }); h += 22 * U; return; }
      h += l.space || 0;
      let f = l.f, size = parseInt(f.split(' ')[1], 10);
      g.font = f;
      // A long place gets smaller before it takes a second line.
      if (l.shrink) {
        const k = Math.max(l.shrink, Math.min(1, inner / (g.measureText(l.t).width + (l.flag ? size * 1.7 : 0)) * 0.99));
        const small = Math.floor(size * k); f = g.font = f.replace(`${size}px`, `${small}px`); size = small;
      }
      const avail = inner - (l.flag ? size * 1.7 : 0);
      let parts = l.wrap ? wrap(g, l.t, avail) : [l.t];
      if (l.max && parts.length > l.max) { parts = parts.slice(0, l.max); parts[l.max - 1] += '…'; }
      parts.forEach((p, i) => { laid.push({ ...l, f, flag: l.flag && i === parts.length - 1, t: p, y: h + size * 0.92, size }); h += size * 1.34; });
    });
    return { boxX, boxW, inner, laid, h: h + 18 * U };
  };
  let mapS = showMap ? 250 * U : 0, L = layout(mapS);
  if (showMap) { const want = Math.min(Math.max(L.h, 230 * U), 320 * U); if (Math.abs(want - mapS) > U) { mapS = want; L = layout(mapS); } }
  const boxH = Math.max(lines.length ? L.h : 0, mapS);
  const top = st.position === 'top';
  const boxY = top ? padB : H - padB - boxH;
  // Map and text are one card. The map fills its side of it from top to bottom.
  g.save();
  roundRect(g, padX, boxY, (showMap ? mapS : 0) + (lines.length ? L.boxW : 0), boxH, 14 * U); g.clip();
  if (lines.length) { g.fillStyle = st.panel; g.fillRect(L.boxX, boxY, L.boxW, boxH); }
  if (showMap) {
    const near = (place && place.near) || [], y = boxY + (boxH - mapS) / 2;
    if (map) drawMapImage(g, padX, y, mapS, map, font, { height: boxH });
    else drawOfflineMap(g, padX, y, mapS, near, font, { height: boxH });
  }
  g.restore();
  if (brand.show && brand.label) badge(g, padX + (showMap ? mapS : 0) + (lines.length ? L.boxW : 0) - (lines.length ? 14 * U : 0), top ? boxY + boxH : boxY, U, brand.label, brand, font, st, top);
  const textY = boxY + (boxH - L.h) / 2; // centred when the map is the taller side
  L.laid.forEach(l => {
    if (l.rule) { g.fillStyle = st.muted; g.globalAlpha = 0.4; g.fillRect(L.boxX + ip, textY + l.y, L.inner, Math.max(1, 2 * U)); g.globalAlpha = 1; return; }
    g.font = l.f; g.fillStyle = l.c; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    let t = l.t;
    while (g.measureText(t).width > L.inner - (l.flag ? l.size * 1.7 : 0) && t.length > 4) t = t.slice(0, -2) + '…';
    g.fillText(t, L.boxX + ip, textY + l.y);
    if (l.flag) indiaFlag(g, L.boxX + ip + g.measureText(t).width + l.size * 0.35, textY + l.y - l.size * 0.74, l.size * 0.72);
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
