import { test } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import {
  normalizeFences, fencesFromGeoJSON, fenceDistance, checkFences, describeFence, GeofenceMonitor,
  formatDms, plusCode, formatCoords, mapLinks, formatDistance, bearingDegrees,
  TrackRecorder, pathDistance, toGeoJSON, toCSV, toGPX, toKML, sha256Hex,
  GeoTagger, indiaPostResolver, OutsideFenceError, LowAccuracyError
} from '../src/index.js';

if (!globalThis.crypto) globalThis.crypto = webcrypto; // Node 18
if (!globalThis.CustomEvent) {
  globalThis.CustomEvent = class CustomEvent extends Event {
    constructor(type, init = {}) { super(type, init); this.detail = init.detail ?? null; }
  };
}

const M = 1 / 111195; // degrees of latitude in a metre
const site = { id: 'c', name: 'Block C', lat: 12.97, lon: 77.59, radius: 100 };
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

// A LocationWatcher stand-in that reports whatever the test says.
class FakeWatcher extends EventTarget {
  constructor() { super(); this.last = null; this.watchId = null; }
  start() { this.watchId = 1; }
  stop() { this.watchId = null; }
  at(lat, lon, accuracy = 5, timestamp = Date.now(), extra = {}) {
    this.last = { timestamp, coords: { latitude: lat, longitude: lon, accuracy, altitude: null, speed: null, heading: null, ...extra } };
    this.dispatchEvent(new CustomEvent('fix', { detail: this.last }));
  }
  capture() { return Promise.resolve(this.last); }
}

// ---- fences ----
test('circle distance is negative inside and positive outside', () => {
  near(fenceDistance(site, 12.97, 77.59), -100, 0.01);
  near(fenceDistance(site, 12.97 + 220 * M, 77.59), 120, 0.5);
});

test('polygon fences measure to the nearest edge and respect holes', () => {
  const sq = (s) => [{ lat: -s, lon: -s }, { lat: -s, lon: s }, { lat: s, lon: s }, { lat: s, lon: -s }];
  const f = { name: 'Yard', polygon: sq(100 * M), holes: [sq(20 * M)] };
  near(fenceDistance(f, 0, 60 * M), -40, 0.5);
  near(fenceDistance(f, 0, 150 * M), 50, 0.5);
  near(fenceDistance(f, 0, 0), 20, 0.5); // in the hole
});

test('a polygon across the 180 degree line works, and the far side of the world is outside', () => {
  const f = { polygon: [{ lat: -1, lon: 179 }, { lat: -1, lon: -179 }, { lat: 1, lon: -179 }, { lat: 1, lon: 179 }] };
  assert.ok(fenceDistance(f, 0, 179.9) < 0);
  assert.ok(fenceDistance(f, 0, -179.9) < 0);
  assert.ok(fenceDistance(f, 0, 0) > 1e7);
  assert.ok(fenceDistance(f, 0, 178) > 1e5);
});

test('bad fences are refused with a clear error', () => {
  for (const bad of [{ lat: 1, lon: 2 }, { lat: 91, lon: 0, radius: 5 }, { lat: 0, lon: 0, radius: -1 }, { lat: '1', lon: 0, radius: 5 },
    { polygon: [{ lat: 0, lon: 0 }, { lat: 1, lon: 1 }] }, null]) assert.throws(() => normalizeFences([bad]), TypeError);
  assert.throws(() => normalizeFences([site, site]), /same id/);
  assert.throws(() => normalizeFences({}), TypeError);
  assert.deepEqual(normalizeFences(null), []);
});

test('GeoJSON polygons and points with a radius become fences', () => {
  const ring = [[77, 12], [78, 12], [78, 13], [77, 12]];
  const f = fencesFromGeoJSON({ type: 'FeatureCollection', features: [
    { type: 'Feature', id: 7, properties: { name: 'Zone' }, geometry: { type: 'Polygon', coordinates: [ring] } },
    { type: 'Feature', properties: { name: 'Gate', radius: 30 }, geometry: { type: 'Point', coordinates: [77.5, 12.5] } },
    { type: 'Feature', properties: { name: 'Two' }, geometry: { type: 'MultiPolygon', coordinates: [[ring], [ring]] } },
    { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: ring } }] });
  assert.deepEqual(f.map(x => x.name), ['Zone', 'Gate', 'Two', 'Two']);
  assert.equal(f[0].id, '7');
  assert.deepEqual(f[0].polygon[0], { lat: 12, lon: 77 });
  assert.equal(f[0].polygon.length, 3);
  assert.equal(f[1].radius, 30);
  assert.throws(() => fencesFromGeoJSON({ type: 'Nope' }), TypeError);
});

test('checkFences reports the fence, the distance and whether GPS is sharp enough to be sure', () => {
  const far = { id: 'z', name: 'Far', lat: 20, lon: 77, radius: 50 };
  const a = checkFences([far, site], 12.97, 77.59, 10);
  assert.equal(a.inside, true); assert.equal(a.id, 'c'); assert.equal(a.certain, true); assert.deepEqual(a.insideIds, ['c']);
  assert.equal(describeFence(a), 'Inside Block C');
  const b = checkFences([far, site], 12.97 + 220 * M, 77.59, 200);
  assert.equal(b.inside, false); assert.equal(b.certain, false); near(b.distance, 120, 0.5);
  assert.equal(describeFence(b), '120 m from Block C');
  assert.equal(checkFences([], 1, 1), null);
});

test('the monitor fires enter and exit once and ignores jitter at the edge', () => {
  const w = new FakeWatcher(), log = [];
  const m = new GeofenceMonitor(w, { fences: [site] });
  ['enter', 'exit'].forEach(t => m.addEventListener(t, e => log.push(t + ':' + e.detail.fence.id)));
  m.start();
  const at = (metres, acc) => w.at(12.97 + metres * M, 77.59, acc);
  at(300, 10); assert.deepEqual(log, []);
  at(10, 10); assert.deepEqual(log, ['enter:c']);
  at(105, 20); at(95, 20); at(105, 20); at(95, 20); assert.equal(log.length, 1);
  at(900, 2000); assert.equal(log.length, 1); // too vague to trust
  at(150, 20); assert.deepEqual(log, ['enter:c', 'exit:c']);
  at(95, 20); at(95, 20); assert.equal(log.length, 2);
  at(95, 20); assert.equal(log.length, 3); // three in a row settles it
  m.stop(); at(500, 5); assert.equal(log.length, 3);
});

test('setting the same fences again does not re-fire enter', () => {
  const w = new FakeWatcher(); let n = 0;
  const m = new GeofenceMonitor(w, { fences: [site] });
  m.addEventListener('enter', () => n++); m.start();
  w.at(12.97, 77.59); m.setFences([{ ...site }]); w.at(12.97, 77.59);
  assert.equal(n, 1); assert.deepEqual(m.inside.map(f => f.id), ['c']);
  m.setFences([{ ...site, radius: 200 }]);
  assert.equal(n, 2); // a changed fence is a new fence
});

test('dwell fires while a still phone sends no new fixes, and not after leaving', async () => {
  const w = new FakeWatcher(), log = [];
  w.start();
  const m = new GeofenceMonitor(w, { fences: [site], dwellMs: 20 });
  m.addEventListener('dwell', () => log.push('dwell')); m.start();
  w.at(12.97, 77.59); await new Promise(r => setTimeout(r, 60));
  assert.deepEqual(log, ['dwell']);
  w.at(13, 77.59); w.at(12.97, 77.59); w.at(13, 77.59); await new Promise(r => setTimeout(r, 60));
  assert.deepEqual(log, ['dwell']);
  m.stop();
});

// ---- photo rules ----
function headless(opts, w) {
  let looked = 0;
  const t = new GeoTagger({ location: w, ...opts });
  t.place = async () => { looked++; return { place: null, map: null }; };
  t.render = async r => r;
  return { t, looked: () => looked };
}

test('photos record their fence, and require mode refuses before any lookup', async () => {
  const w = new FakeWatcher(); w.at(12.97 + 220 * M, 77.59, 5);
  const rec = headless({ fences: [site] }, w);
  assert.equal((await rec.t.stampFrame({})).facts.fence.inside, false);
  const req = headless({ fences: [site], fenceMode: 'require' }, w);
  await assert.rejects(req.t.stampFrame({}), e => e instanceof OutsideFenceError && Math.round(e.fence.distance) === 120 && /120 m from Block C/.test(e.message));
  assert.equal(req.looked(), 0);
  assert.ok(await headless({ fences: [site], fenceMode: 'require', fenceTolerance: 130 }, w).t.stampFrame({}));
  assert.equal((await headless({}, w).t.stampFrame({})).facts.fence, undefined);
});

test('require mode with no fences refuses rather than letting every photo through', async () => {
  const w = new FakeWatcher(); w.at(12.97, 77.59, 5);
  await assert.rejects(headless({ fenceMode: 'require' }, w).t.stampFrame({}), OutsideFenceError);
});

test('photos with vague GPS are refused past maxAccuracy', async () => {
  const w = new FakeWatcher(); w.at(12.97, 77.59, 80);
  await assert.rejects(headless({ maxAccuracy: 50 }, w).t.stampFrame({}), e => e instanceof LowAccuracyError && e.accuracy === 80 && e.limit === 50);
  assert.ok(await headless({ maxAccuracy: 100 }, w).t.stampFrame({}));
});

// ---- coordinates ----
test('degrees, minutes and seconds carry over instead of printing 60', () => {
  assert.equal(formatDms(12.971599, 77.594566), '12°58\'17.8"N 77°35\'40.4"E');
  assert.equal(formatDms(-0.9999999, -1), '1°00\'00.0"S 1°00\'00.0"W');
});

test('Plus Codes match the published test values', () => {
  assert.equal(plusCode(20.3700625, 2.7821875), '7FG49QCJ+2V');
  assert.equal(plusCode(47.0000625, 8.0000625), '8FVC2222+22');
  assert.equal(plusCode(-41.2730625, 174.7859375), '4VCPPQGP+Q9');
  assert.equal(plusCode(0, 180), plusCode(0, -180));
  assert.equal(plusCode(90, 0).length, 11);
});

test('coordinate formats, links, distance and bearing', () => {
  assert.equal(formatCoords(47.0000625, 8.0000625, 'plus'), 'Plus Code 8FVC2222+22');
  assert.equal(formatCoords(1, 2), 'Lat 1.000000° Long 2.000000°');
  assert.equal(mapLinks(1.5, -2.5).google, 'https://www.google.com/maps/search/?api=1&query=1.500000,-2.500000');
  assert.equal(mapLinks(1.5, -2.5).geo, 'geo:1.500000,-2.500000');
  assert.deepEqual([12.4, 999.7, 1240, 15300].map(formatDistance), ['12 m', '1.0 km', '1.2 km', '15 km']);
  near(bearingDegrees(0, 0, 0, 1), 90, 1e-9); near(bearingDegrees(0, 0, -1, 0), 180, 1e-9); near(bearingDegrees(0, 0, 0, -1), 270, 1e-9);
});

// ---- tracks ----
test('a track measures distance and speed, and skips jitter, vague fixes and jumps', () => {
  const w = new FakeWatcher(), T = new TrackRecorder(w), t0 = 1e12;
  T.start();
  w.at(0, 0, 5, t0); w.at(2 * M, 0, 5, t0 + 1000); // jitter
  w.at(100 * M, 0, 5, t0 + 10000);
  w.at(500 * M, 0, 400, t0 + 12000); // vague
  w.at(1, 0, 5, t0 + 13000); // 111 km in 3 s
  w.at(200 * M, 0, 5, t0 + 20000);
  assert.equal(T.points.length, 3);
  near(T.distance, 200, 0.1); assert.equal(T.duration, 20000); near(T.averageSpeed, 10, 0.01); near(T.maxSpeed, 10, 0.01);
  near(pathDistance(T.points), 200, 0.1);
});

test('pausing a track starts a new segment and the gap is not counted', () => {
  const w = new FakeWatcher(), T = new TrackRecorder(w), t0 = 1e12;
  T.start(); w.at(0, 0, 5, t0); w.at(100 * M, 0, 5, t0 + 10000);
  T.pause(); w.at(5000 * M, 0, 5, t0 + 500000);
  T.start(); w.at(9000 * M, 0, 5, t0 + 900000); w.at(9100 * M, 0, 5, t0 + 910000);
  near(T.distance, 200, 0.1); assert.equal(T.duration, 20000); assert.equal(T.segments.length, 2);
  near(pathDistance(T.points), 200, 0.1);
  T.clear(); assert.equal(T.distance, 0); assert.equal(T.points.length, 0);
});

test('starting a track does not use a fix from before the start', () => {
  const w = new FakeWatcher(); w.at(5, 5, 5, Date.now() - 60000);
  const T = new TrackRecorder(w); T.start();
  assert.equal(T.points.length, 0);
});

// ---- exports ----
const photo = {
  fileName: 'a.jpg', sha256: 'ab', place: { desc: { title: 'R&D <1>', line: '=HYPERLINK("x")' } },
  facts: { lat: -12.5, lon: -77.25, alt: 9, acc: 6, when: '2026:12:21 15:04:05', offset: '+05:30', fence: { inside: false, id: 'c', name: 'Block "C"', distance: 120.4, certain: true, insideIds: [] } }
};
const track = [{ lat: 1, lon: 2, alt: null, time: 0, segment: 0 }, { lat: 1, lon: 3, alt: 4, time: 1000, segment: 0 }, { lat: 5, lon: 6, alt: null, time: 2000, segment: 1 }];

test('GeoJSON export puts longitude first and includes the track', () => {
  const g = toGeoJSON([photo], { track });
  assert.deepEqual(g.features[0].geometry, { type: 'Point', coordinates: [-77.25, -12.5, 9] });
  assert.equal(g.features[0].properties.time, '2026-12-21T15:04:05+05:30');
  assert.equal(g.features[0].properties.insideFence, false);
  assert.deepEqual(g.features[1].geometry, { type: 'MultiLineString', coordinates: [[[2, 1], [3, 1, 4]]] });
});

test('CSV quotes text, keeps numbers as numbers and defuses formulas', () => {
  const [head, row] = toCSV([photo]).split('\r\n');
  assert.ok(head.startsWith('fileName,time,lat,lon,'));
  assert.ok(row.startsWith('a.jpg,2026-12-21T15:04:05+05:30,-12.5,-77.25,'));
  assert.ok(row.includes(`"'=HYPERLINK(""x"")"`));
  assert.ok(row.includes('"Block ""C"""'));
});

test('GPX and KML escape names and use the order their formats need', () => {
  const gpx = toGPX([photo], { track });
  assert.ok(gpx.includes('<wpt lat="-12.5" lon="-77.25"><ele>9</ele><time>2026-12-21T09:34:05.000Z</time>'));
  assert.ok(gpx.includes('R&amp;D &lt;1&gt;'));
  assert.equal(gpx.match(/<trkseg>/g).length, 2);
  assert.ok(gpx.indexOf('<wpt') < gpx.indexOf('<trk>'));
  const kml = toKML([photo], { track });
  assert.ok(kml.includes('<coordinates>-77.25,-12.5,9</coordinates>'));
  assert.ok(!kml.includes('<1>'));
});

test('exports of nothing are still valid files', () => {
  assert.deepEqual(toGeoJSON([]), { type: 'FeatureCollection', features: [] });
  assert.equal(toCSV([]).split('\r\n').length, 2);
  assert.ok(toGPX([]).endsWith('</gpx>\n')); assert.ok(toKML([]).endsWith('</kml>\n'));
});

test('SHA-256 of a blob', async () => {
  assert.equal(await sha256Hex(new Blob(['abc'])), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

// ---- the installed package ----
test('the camera can be imported on a server, as Next.js and Nuxt do', async () => {
  assert.equal(typeof globalThis.HTMLElement, 'undefined');
  assert.equal(typeof (await import('terrastamp/element')).GeoTaggerElement, 'function');
});

test('the bundled post office list loads without any network request', async (t) => {
  t.mock.method(globalThis, 'fetch', () => { throw new Error('fetch was called'); });
  const r = await indiaPostResolver().resolve(12.97, 77.59);
  assert.match(r.line, /^Near .+, India$/);
});

test('every geo module matches its JSON file, and every region can be loaded', async () => {
  const dir = new URL('../geo/', import.meta.url), src = readFileSync(new URL('../src/address.js', import.meta.url), 'utf8');
  for (const f of readdirSync(dir).filter(x => x.endsWith('.json'))) {
    const js = f.replace(/json$/, 'js');
    assert.equal(readFileSync(new URL(js, dir), 'utf8'), `export default ${readFileSync(new URL(f, dir), 'utf8').trim()};\n`, js);
    assert.ok(src.includes(`import('../geo/${js}')`), js);
  }
});
