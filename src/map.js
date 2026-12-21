// Map thumbnail for the stamp: OpenStreetMap tiles by default, Google Static Maps with your own key,
// or a simple drawn map from the offline India Post data when nothing can be fetched.

export const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

export function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

function loadTile(url) {
  return new Promise((res, rej) => {
    const im = new Image(); im.crossOrigin = 'anonymous'; im.referrerPolicy = 'strict-origin-when-cross-origin';
    const to = setTimeout(() => rej(new Error('tile timeout')), 8000);
    im.onload = () => { clearTimeout(to); res(im); };
    im.onerror = () => { clearTimeout(to); rej(new Error('tile failed')); };
    im.src = url;
  });
}

async function tileMap(lat, lon, { zoom, size, tileUrl, attribution }) {
  const n = 2 ** zoom, r = lat * Math.PI / 180;
  const px = (lon + 180) / 360 * n * 256, py = (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n * 256;
  const x0 = px - size / 2, y0 = py - size / 2, jobs = [];
  for (let ty = Math.floor(y0 / 256); ty <= Math.floor((y0 + size - 1) / 256); ty++) {
    for (let tx = Math.floor(x0 / 256); tx <= Math.floor((x0 + size - 1) / 256); tx++) {
      const url = tileUrl.replace('{z}', zoom).replace('{x}', ((tx % n) + n) % n).replace('{y}', ty);
      jobs.push(loadTile(url).then(im => [im, tx * 256 - x0, ty * 256 - y0]));
    }
  }
  const tiles = await Promise.all(jobs);
  const c = canvas(size, size), g = c.getContext('2d');
  tiles.forEach(([im, dx, dy]) => g.drawImage(im, dx, dy));
  g.getImageData(0, 0, 1, 1); // throws if the tiles came without CORS
  c.source = 'tiles'; c.attribution = attribution; c.drawsPin = false;
  return c;
}

async function googleStaticMap(lat, lon, { key, mapType, zoom, size }) {
  const at = lat.toFixed(6) + ',' + lon.toFixed(6);
  const url = `https://maps.googleapis.com/maps/api/staticmap?center=${at}&zoom=${zoom}&size=${size / 2}x${size / 2}&scale=2` +
    `&maptype=${encodeURIComponent(mapType)}&markers=${encodeURIComponent('color:red|' + at)}&key=${encodeURIComponent(key)}`;
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok || !(r.headers.get('content-type') || '').startsWith('image/')) {
      const why = (await r.text()).replace(/\s+/g, ' ').trim().slice(0, 220);
      throw new Error(`Google refused the map (${r.status}): ${why || 'no reason given'}`);
    }
    const bmp = await createImageBitmap(await r.blob());
    const c = canvas(size, size); c.getContext('2d').drawImage(bmp, 0, 0, size, size);
    c.source = 'google'; c.attribution = ''; c.drawsPin = true;
    return c;
  } finally { clearTimeout(to); }
}

/**
 * Fetch a square map image centred on the position. Resolves with a canvas, or null when no map
 * could be fetched (the stamp then draws a simple offline map). The canvas carries .note when
 * Google failed and tiles were used instead.
 * opts: { provider: 'osm' | 'google', googleKey, mapType, tileUrl, attribution, zoom, size, offline }
 */
export async function loadMap(lat, lon, opts = {}) {
  const { provider = 'osm', googleKey = '', mapType = 'hybrid', tileUrl = OSM_TILES,
    attribution = '© OpenStreetMap', zoom = 17, size = 512, offline = false } = opts;
  if (offline) return null;
  let note = '';
  if (provider === 'google' && googleKey) {
    try { return await googleStaticMap(lat, lon, { key: googleKey, mapType, zoom, size }); }
    catch (e) { note = (e.name === 'AbortError' ? 'The Google map timed out.' : e.message) + ' OpenStreetMap is shown instead.'; }
  }
  try { const c = await tileMap(lat, lon, { zoom, size, tileUrl, attribution }); c.note = note; return c; }
  catch (e) { return null; }
}

/** Draw a fetched map with a red pin on the exact position and the attribution. */
export function drawMapImage(g, x, y, s, map, font = 'system-ui, sans-serif') {
  g.save(); roundRect(g, x, y, s, s, s * 0.06); g.clip(); g.drawImage(map, x, y, s, s); g.restore();
  g.save(); roundRect(g, x, y, s, s, s * 0.06); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = Math.max(2, s / 90); g.stroke(); g.restore();
  if (map.drawsPin) return;
  drawPin(g, x + s / 2, y + s / 2, s * 0.075, '#ea4335', '#a50e0e');
  if (map.attribution) {
    const fs = Math.round(s * 0.05); g.font = `500 ${fs}px ${font}`;
    const t = map.attribution, w = g.measureText(t).width;
    g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(x + s - w - fs * 0.9, y + s - fs * 1.5, w + fs * 0.6, fs * 1.3);
    g.fillStyle = '#333'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(t, x + s - w - fs * 0.6, y + s - fs * 0.85);
  }
}

function drawPin(g, cx, cy, pr, body, dot) {
  g.save();
  g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = pr * 0.4; g.shadowOffsetY = pr * 0.13;
  g.fillStyle = body; g.beginPath(); g.arc(cx, cy - pr * 1.45, pr, Math.PI * 0.82, Math.PI * 0.18); g.lineTo(cx, cy); g.closePath(); g.fill();
  g.shadowColor = 'transparent';
  g.fillStyle = dot; g.beginPath(); g.arc(cx, cy - pr * 1.45, pr * 0.36, 0, 7); g.fill();
  g.restore();
}

/** A simple offline map: nearby post offices from India Post data, a pin and a 1 km scale bar. */
export function drawOfflineMap(g, x, y, s, near = [], font = 'system-ui, sans-serif') {
  g.save(); roundRect(g, x, y, s, s, s * 0.06); g.clip();
  g.fillStyle = '#e8eee4'; g.fillRect(x, y, s, s);
  g.strokeStyle = 'rgba(80,100,80,.18)'; g.lineWidth = Math.max(1, s / 200);
  for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(x + s * i / 6, y); g.lineTo(x + s * i / 6, y + s); g.moveTo(x, y + s * i / 6); g.lineTo(x + s, y + s * i / 6); g.stroke(); }
  const R = 3, sc = (s * 0.46) / R, cx = x + s / 2, cy = y + s / 2;
  const pts = near.filter(n => n.km <= R);
  g.fillStyle = '#0b4f8a';
  pts.forEach(n => { g.beginPath(); g.arc(cx + n.dx * sc, cy - n.dy * sc, s * 0.018, 0, 7); g.fill(); });
  g.font = `600 ${Math.round(s * 0.062)}px ${font}`; g.textBaseline = 'middle';
  const placed = [];
  pts.slice(0, 6).forEach(n => {
    const px = cx + n.dx * sc, py = cy - n.dy * sc, w = g.measureText(n.name).width;
    let lx = px + s * 0.03; if (lx + w > x + s - 4) lx = px - s * 0.03 - w;
    const box = [lx, py - s * 0.04, w, s * 0.08];
    if (placed.some(b => !(box[0] > b[0] + b[2] || box[0] + box[2] < b[0] || box[1] > b[1] + b[3] || box[1] + box[3] < b[1]))) return;
    if (Math.hypot(px - cx, py - cy) < s * 0.09) return;
    placed.push(box);
    g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(box[0] - 3, box[1], w + 6, box[3]);
    g.fillStyle = '#1d2a3a'; g.fillText(n.name, lx, py);
  });
  drawPin(g, cx, cy, s * 0.07, '#c1121f', '#fff');
  if (pts.length) {
    const bl = sc, bx = x + s * 0.06, by = y + s * 0.9;
    g.strokeStyle = '#1d2a3a'; g.lineWidth = Math.max(2, s / 120);
    g.beginPath(); g.moveTo(bx, by - s * 0.025); g.lineTo(bx, by); g.lineTo(bx + bl, by); g.lineTo(bx + bl, by - s * 0.025); g.stroke();
    g.fillStyle = '#1d2a3a'; g.font = `600 ${Math.round(s * 0.055)}px ${font}`; g.textBaseline = 'bottom';
    g.fillText('1 km', bx + s * 0.02, by - s * 0.012);
    g.textAlign = 'right'; g.font = `${Math.round(s * 0.045)}px ${font}`;
    g.fillText('India Post data', x + s * 0.96, y + s * 0.97); g.textAlign = 'left';
  }
  g.restore();
}
