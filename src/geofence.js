// Geofences: circles and polygons, checks for a single position, and enter/exit/dwell events
// from live location. A fence is a rule about where photos may be taken. It never supplies the
// coordinates printed on a photo.

import { distanceMetres } from './geolocation.js';
import { formatDistance } from './coords.js';

const wrapLon = d => ((d + 180) % 360 + 360) % 360 - 180;
const isPoint = p => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function ring(points, what) {
  if (!Array.isArray(points) || !points.every(isPoint)) throw new TypeError(`${what}: every polygon point needs a numeric lat and lon`);
  const r = points.map(p => ({ lat: p.lat, lon: p.lon }));
  if (r.length > 1 && same(r[0], r[r.length - 1])) r.pop(); // GeoJSON repeats the first point
  if (r.length < 3) throw new TypeError(`${what}: a polygon needs at least 3 points`);
  return r;
}

/**
 * Check a list of fences and fill in missing ids and names. Throws a TypeError for a bad fence.
 * Circle: { id?, name?, lat, lon, radius } with the radius in metres.
 * Polygon: { id?, name?, polygon: [{ lat, lon }, ...], holes?: [[{ lat, lon }, ...]] }.
 */
export function normalizeFences(fences) {
  if (fences === null || fences === undefined) return [];
  if (!Array.isArray(fences)) throw new TypeError('fences must be an array');
  const seen = new Set();
  return fences.map((f, i) => {
    const what = `Fence ${i + 1}`;
    if (!f || typeof f !== 'object') throw new TypeError(`${what} is not an object`);
    const id = String(f.id ?? `fence-${i + 1}`), name = String(f.name ?? id);
    if (seen.has(id)) throw new TypeError(`Two fences have the same id "${id}"`);
    seen.add(id);
    if (f.polygon) return { id, name, polygon: ring(f.polygon, what), holes: (f.holes || []).map(h => ring(h, what)) };
    if (!isPoint(f)) throw new TypeError(`${what} needs a numeric lat and lon, or a polygon`);
    if (!Number.isFinite(f.radius) || f.radius <= 0) throw new TypeError(`${what} needs a radius in metres above 0`);
    return { id, name, lat: f.lat, lon: f.lon, radius: f.radius };
  });
}

/**
 * Read fences from GeoJSON. Polygons and MultiPolygons become polygon fences, and a Point with a
 * numeric "radius" property (metres) becomes a circle. Other shapes are skipped.
 */
export function fencesFromGeoJSON(geojson) {
  const type = geojson && geojson.type;
  const features = type === 'FeatureCollection' ? geojson.features : type === 'Feature' ? [geojson]
    : ['Polygon', 'MultiPolygon', 'Point'].includes(type) ? [{ geometry: geojson }] : null;
  if (!Array.isArray(features)) throw new TypeError('Expected a GeoJSON FeatureCollection, Feature, Polygon, MultiPolygon or Point');
  const pt = c => ({ lat: c[1], lon: c[0] });
  const out = [];
  features.forEach((f, i) => {
    const g = f.geometry, p = f.properties || {};
    if (!g) return;
    const id = String(f.id ?? p.id ?? `fence-${i + 1}`), name = String(p.name ?? id);
    const poly = (rings, id) => out.push({ id, name, polygon: rings[0].map(pt), holes: rings.slice(1).map(r => r.map(pt)) });
    if (g.type === 'Polygon') poly(g.coordinates, id);
    else if (g.type === 'MultiPolygon') g.coordinates.forEach((rings, k) => poly(rings, `${id}-${k + 1}`));
    else if (g.type === 'Point' && Number.isFinite(p.radius)) out.push({ id, name, ...pt(g.coordinates), radius: p.radius });
  });
  return normalizeFences(out);
}

// Is the point inside the ring, and how far is the nearest edge? Works on a flat map centred on
// the point, then measures the nearest spot on the globe.
function ringCheck(points, lat, lon) {
  const k = Math.max(Math.cos(lat * Math.PI / 180), 1e-6);
  // Lay the ring out in one piece from its first corner, so it can cross the 180° line.
  const first = points[0].lon;
  const lons = points.map(p => wrapLon(p.lon - first));
  const mid = (Math.min(...lons) + Math.max(...lons)) / 2;
  const shift = wrapLon(first + mid - lon) - mid;
  const xy = points.map((p, i) => [(lons[i] + shift) * k, p.lat - lat]);
  let inside = false, edge = Infinity;
  for (let i = 0, j = xy.length - 1; i < xy.length; j = i++) {
    const [ax, ay] = xy[j], [bx, by] = xy[i], dx = bx - ax, dy = by - ay;
    if ((ay > 0) !== (by > 0) && ax - ay * dx / dy > 0) inside = !inside;
    const len = dx * dx + dy * dy, t = len ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / len)) : 0;
    edge = Math.min(edge, distanceMetres(lat, lon, lat + ay + t * dy, lon + (ax + t * dx) / k));
  }
  return { inside, edge };
}

/** Metres from a position to the fence's edge: negative inside, positive outside. */
export function fenceDistance(fence, lat, lon) {
  if (!fence.polygon) return distanceMetres(lat, lon, fence.lat, fence.lon) - fence.radius;
  const outer = ringCheck(fence.polygon, lat, lon);
  if (!outer.inside) return outer.edge;
  let depth = outer.edge;
  for (const h of fence.holes || []) {
    const c = ringCheck(h, lat, lon);
    if (c.inside) return c.edge;
    depth = Math.min(depth, c.edge);
  }
  return -depth;
}

/**
 * Check a position against fences. Returns null when there are none, otherwise the fence it is
 * deepest inside, or the nearest one: { inside, id, name, distance, certain, insideIds }.
 * distance is metres to that fence's edge. certain is false when the edge is closer than the GPS
 * accuracy, so the true position could be on the other side.
 */
export function checkFences(fences, lat, lon, accuracy = 0) {
  const list = normalizeFences(fences).map(f => ({ f, d: fenceDistance(f, lat, lon) }));
  if (!list.length) return null;
  const { f, d } = list.reduce((a, b) => (b.d < a.d ? b : a));
  return {
    inside: d <= 0, id: f.id, name: f.name, distance: Math.abs(d),
    certain: Math.abs(d) > (accuracy || 0), insideIds: list.filter(x => x.d <= 0).map(x => x.f.id)
  };
}

/** "Inside Block C" or "120 m from Block C", or '' for null. */
export function describeFence(check) {
  if (!check) return '';
  return check.inside ? `Inside ${check.name}` : `${formatDistance(Math.max(1, check.distance))} from ${check.name}`;
}

/**
 * Watches a LocationWatcher and fires "enter", "exit" and "dwell" events, each with
 * detail { type, fence, distance, position }.
 *
 * The first usable fix decides the starting side, and fires "enter" if it is inside. After that a
 * fence changes side only when a fix is clear of the edge by its own accuracy, or when several
 * fixes in a row agree, so GPS jitter at the edge doesn't fire a stream of events.
 *
 * It only works while the page is open: browsers have no background location.
 */
export class GeofenceMonitor extends EventTarget {
  constructor(location, { fences = [], dwellMs = 0, maxAccuracy = 100, confirmFixes = 3 } = {}) {
    super();
    this.location = location;
    this.dwellMs = dwellMs;
    this.maxAccuracy = maxAccuracy;
    this.confirmFixes = confirmFixes;
    this.running = false;
    this._states = [];
    this._onFix = e => this._update(e.detail);
    this.setFences(fences);
  }

  get fences() { return this._states.map(s => s.fence); }
  /** Fences the device is in now. */
  get inside() { return this._states.filter(s => s.inside).map(s => s.fence); }

  /** Replace the fences. Unchanged ones keep their state, so "enter" doesn't fire again. */
  setFences(fences) {
    const next = normalizeFences(fences);
    if (same(next, this.fences)) return;
    const old = this._states;
    this._states = next.map(fence => old.find(s => same(s.fence, fence)) || { fence, inside: null, streak: 0, dwelled: false, since: 0, timer: null });
    old.forEach(s => { if (!this._states.includes(s)) clearTimeout(s.timer); });
    this._recent();
  }

  /** Start listening, and start the location watch if it isn't running. */
  start() {
    if (this.running) return;
    this.running = true;
    this.location.addEventListener('fix', this._onFix);
    this.location.start();
    this._recent();
  }

  /** Stop listening and forget which side of each fence we were on. The location watch keeps running. */
  stop() {
    this.running = false;
    this.location.removeEventListener('fix', this._onFix);
    this._states.forEach(s => { clearTimeout(s.timer); Object.assign(s, { inside: null, streak: 0, dwelled: false }); });
  }

  // Use the last fix straight away if it is fresh: a phone held still may not send another.
  _recent() {
    const p = this.location.last;
    if (this.running && p && Date.now() - p.timestamp < 60000) this._update(p);
  }

  _update(position) {
    const { latitude, longitude, accuracy } = position.coords;
    if (accuracy > this.maxAccuracy) return;
    for (const s of [...this._states]) {
      const d = fenceDistance(s.fence, latitude, longitude), inside = d <= 0;
      if (s.inside === null) {
        s.inside = inside;
        if (inside) this._enter(s, d, position);
      } else if (inside === s.inside) {
        s.streak = 0;
        if (inside) this._dwell(s);
      } else {
        // Going in, half the radius is always enough: a small fence has no point 50 m from its edge.
        const margin = Math.min(accuracy || 0, 50, inside && s.fence.radius ? s.fence.radius / 2 : 50);
        if (Math.abs(d) >= margin || ++s.streak >= this.confirmFixes) {
          s.inside = inside; s.streak = 0;
          if (inside) this._enter(s, d, position);
          else { clearTimeout(s.timer); s.dwelled = false; this._fire('exit', s, d, position); }
        }
      }
    }
  }

  _enter(s, d, position) {
    s.since = Date.now(); s.dwelled = false;
    clearTimeout(s.timer);
    if (this.dwellMs > 0) s.timer = setTimeout(() => this._dwell(s), this.dwellMs);
    this._fire('enter', s, d, position);
  }

  _dwell(s) {
    // With the watch stopped nobody knows whether the device is still here; the next fix will tell.
    if (!(this.dwellMs > 0) || s.dwelled || !s.inside || this.location.watchId === null || Date.now() - s.since < this.dwellMs - 5) return;
    s.dwelled = true;
    const p = this.location.last;
    this._fire('dwell', s, fenceDistance(s.fence, p.coords.latitude, p.coords.longitude), p);
  }

  _fire(type, s, d, position) {
    this.dispatchEvent(new CustomEvent(type, { detail: { type, fence: s.fence, distance: Math.abs(d), position } }));
  }
}
