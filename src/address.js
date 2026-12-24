// Reverse geocoding: turn a position into an address line for the stamp.
// A resolver is an object { name, offline, resolve(lat, lon) } whose resolve() returns
// { title, line, near? } or null. Online resolvers are tried in order; offline ones run alongside.

import { distanceMetres } from './geolocation.js';

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

/**
 * OpenStreetMap Nominatim. Keyless. Read the usage policy before heavy use:
 * https://operations.osmfoundation.org/policies/nominatim/ (at most one request a second).
 */
export function osmResolver({ endpoint = 'https://nominatim.openstreetmap.org/reverse', language = 'en' } = {}) {
  return {
    name: 'OpenStreetMap contributors',
    offline: false,
    async resolve(lat, lon) {
      const u = `${endpoint}?format=jsonv2&zoom=18&addressdetails=1&accept-language=${encodeURIComponent(language)}&lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}`;
      const d = await withTimeout(fetch(u, { referrerPolicy: 'strict-origin-when-cross-origin' }).then(r => (r.ok ? r.json() : null)), 9000);
      if (!d || !d.address) return null;
      const a = d.address;
      const city = a.city || a.town || a.village || a.municipality || a.county || a.state_district || '';
      const parts = [a.house_number || a.house_name, a.building, a.road, a.neighbourhood || a.residential || a.quarter, a.suburb, city,
        [a.state, a.postcode].filter(Boolean).join(' '), a.country];
      const line = parts.filter((x, i) => x && parts.indexOf(x) === i).join(', ');
      if (!line) return null;
      return { title: [city, a.state, a.country].filter(Boolean).join(', '), line };
    }
  };
}

let gmLoad = null;
function loadGoogleMaps(key, language) {
  if (globalThis.google && google.maps && google.maps.importLibrary) return Promise.resolve(google.maps);
  if (gmLoad) return gmLoad;
  gmLoad = new Promise((res, rej) => {
    const cb = '__geoTaggerGmInit';
    globalThis[cb] = () => res(globalThis.google.maps);
    const prevAuth = globalThis.gm_authFailure;
    globalThis.gm_authFailure = () => { rej(new Error('auth')); if (typeof prevAuth === 'function') prevAuth(); };
    const sc = document.createElement('script');
    sc.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&callback=${cb}` +
      (language ? `&language=${encodeURIComponent(language)}` : '');
    sc.async = true;
    sc.onerror = () => rej(new Error('load'));
    document.head.appendChild(sc);
  });
  gmLoad.catch(() => { gmLoad = null; });
  return gmLoad;
}

/**
 * Google Maps Geocoder through the Maps JavaScript API. Needs your own key, restricted to your
 * site's address and to the Maps JavaScript and Geocoding APIs. The key is never stored by this library.
 */
export function googleResolver({ key, language }) {
  let off = false;
  return {
    name: 'Google Maps',
    offline: false,
    async resolve(lat, lon) {
      if (!key || off) return null;
      try {
        const maps = await withTimeout(loadGoogleMaps(key, language), 9000);
        const { Geocoder } = await withTimeout(maps.importLibrary('geocoding'), 6000);
        const r = await withTimeout(new Geocoder().geocode({ location: { lat, lng: lon } }), 8000);
        const list = (r && r.results) || [];
        const best = list.find(x => !x.types.includes('plus_code')) || list[0];
        if (!best) return null;
        const comp = t => { for (const x of list) { const c = x.address_components.find(a => a.types.includes(t)); if (c) return c.long_name; } return ''; };
        const city = comp('locality') || comp('administrative_area_level_3') || comp('administrative_area_level_2');
        return { title: [city, comp('administrative_area_level_1'), comp('country')].filter(Boolean).join(', '), line: best.formatted_address };
      } catch (e) {
        if (e && e.message !== 'timeout') off = true;
        return null;
      }
    }
  };
}

// ---- India Post office directory (offline, bundled in geo/) ----

export function inIndia(lat, lon) { return lat > 6 && lat < 37.5 && lon > 68 && lon < 97.5; }

export function cellKeys(index, lat, lon) {
  const g = index.g, keys = new Set(), have = new Set(index.cells);
  [-0.15, 0.15].forEach(a => [-0.15, 0.15].forEach(b => {
    const key = Math.floor((lat + a) / g) + '_' + Math.floor((lon + b) / g);
    if (have.has(key)) keys.add(key);
  }));
  return [...keys];
}

export function nearest(index, cells, lat, lon, k) {
  const c = Math.cos(lat * Math.PI / 180), res = [];
  cells.forEach(cell => {
    if (!cell) return;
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

export function describeNear(near) {
  if (!near.length || near[0].km > 25) return null;
  const n = near[0], city = n.district.replace(/ Urban$/, '');
  return { title: `${city}, ${n.state}, India`, line: `Near ${n.name}, ${n.district}, ${n.state} ${n.pin}, India` };
}

// Written out in full so bundlers can see each file. A region is only downloaded when it is needed.
const BUNDLED = {
  index: () => import('../geo/index.js'),
  r3: () => import('../geo/r3.js'),
  r4: () => import('../geo/r4.js'),
  r5: () => import('../geo/r5.js'),
  r6: () => import('../geo/r6.js'),
  r7: () => import('../geo/r7.js'),
  r8: () => import('../geo/r8.js'),
  r9: () => import('../geo/r9.js'),
  r10: () => import('../geo/r10.js'),
  r11: () => import('../geo/r11.js'),
  r12: () => import('../geo/r12.js'),
  r13: () => import('../geo/r13.js'),
  r14: () => import('../geo/r14.js'),
  r15: () => import('../geo/r15.js'),
  r16: () => import('../geo/r16.js'),
  r17: () => import('../geo/r17.js'),
  r18: () => import('../geo/r18.js')
};

/**
 * Nearest India Post office, from the open government data bundled in this package's geo/ folder.
 * The position never leaves the device; at most two region files are loaded from your own site.
 * baseUrl: fetch the JSON files from here instead of using the bundled copies.
 */
export function indiaPostResolver({ baseUrl } = {}) {
  const base = baseUrl && (baseUrl.endsWith('/') ? baseUrl : baseUrl + '/');
  const load = base ? name => fetch(base + name + '.json').then(x => x.json()) : name => BUNDLED[name]().then(m => m.default);
  let index = null; const regions = {};
  const getIndex = async () => (index ||= await load('index'));
  const getCell = async k => {
    const r = k.split('_')[0];
    regions[r] ||= load('r' + r);
    return (await regions[r])[k];
  };
  return {
    name: 'India Post office list',
    offline: true,
    async resolve(lat, lon) {
      if (!inIndia(lat, lon)) return null;
      const ix = await getIndex();
      const cells = await Promise.all(cellKeys(ix, lat, lon).map(getCell));
      const near = nearest(ix, cells, lat, lon, 60);
      const d = describeNear(near);
      return d ? { ...d, near } : (near.length ? { title: '', line: '', near } : null);
    }
  };
}

// ---- saved places ----

/**
 * Find the saved place the position is at. places: [{ name, addr, lat, lon }], recorded on the spot.
 * Matches within 60 m plus up to 40 m of reported inaccuracy.
 */
export function matchPlace(places, lat, lon, acc = 0) {
  let best = null;
  (places || []).forEach(p => {
    const d = distanceMetres(lat, lon, p.lat, p.lon), lim = 60 + Math.min(acc || 0, 40);
    if (d <= lim && (!best || d < best.d)) best = { p, d };
  });
  return best;
}

/**
 * Look up the address for a position.
 * Returns { desc: { title, line } | null, source, near: [], saved: { p, d } | null }.
 * opts.resolvers: list of resolvers (default: OpenStreetMap, then India Post offline).
 * opts.offline: true skips every online resolver, so the position never leaves the device.
 */
export async function lookupAddress(lat, lon, { acc = 0, resolvers, places = [], offline = false } = {}) {
  const list = resolvers || [osmResolver(), indiaPostResolver()];
  const online = offline ? [] : list.filter(r => !r.offline);
  const local = list.filter(r => r.offline);
  const safe = r => Promise.resolve().then(() => r.resolve(lat, lon)).catch(() => null);
  const [localHits, onlineHit] = await Promise.all([
    Promise.all(local.map(r => safe(r).then(v => v && { ...v, source: r.name }))),
    (async () => { for (const r of online) { const v = await safe(r); if (v && v.line) return { ...v, source: r.name }; } return null; })()
  ]);
  const localHit = localHits.find(v => v && v.line) || null;
  const near = (localHits.find(v => v && v.near) || {}).near || [];
  const out = { desc: null, source: '', near, saved: null };
  if (onlineHit) { out.desc = { title: onlineHit.title || (localHit && localHit.title) || '', line: onlineHit.line }; out.source = onlineHit.source; }
  else if (localHit) { out.desc = { title: localHit.title, line: localHit.line }; out.source = localHit.source; }
  const m = matchPlace(places, lat, lon, acc);
  if (m) {
    out.saved = m;
    out.desc = { title: (out.desc && out.desc.title) || m.p.name, line: m.p.addr };
    out.source = `your saved place "${m.p.name}", ${Math.round(m.d)} m away`;
  }
  return out;
}
