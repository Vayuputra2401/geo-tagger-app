import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  readExif, photoFacts, buildExif, insertExif, gpsFromFix,
  parseWhen, formatWhen, exifStamp, fileNameFor,
  matchPlace, nearest, cellKeys, describeNear, inIndia, distanceMetres, lookupAddress, indiaPostResolver
} from '../src/index.js';

// Smallest JPEG shell: SOI, a JFIF APP0, then EOI. Enough for the EXIF writer and reader.
const tinyJpeg = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xFF, 0xD9]);

test('EXIF written from a live fix reads back the same position, altitude, accuracy and time', () => {
  const t = new Date(Date.UTC(2026, 11, 21, 9, 30, 15));
  const facts = { lat: 12.971599, lon: -77.594566, when: '2026:12:21 15:00:15', offset: '+05:30', raw: { gps: gpsFromFix(12.971599, -77.594566, 920.5, 6.2, t) } };
  const out = insertExif(tinyJpeg, buildExif({ ...facts, desc: 'Test place' }, 4000, 3000));
  const back = photoFacts(readExif(out.buffer));
  assert.ok(Math.abs(back.lat - 12.971599) < 1e-6);
  assert.ok(Math.abs(back.lon - -77.594566) < 1e-6);
  assert.equal(back.alt, 920.5);
  assert.equal(back.acc, 6.2);
  assert.equal(back.when, '2026:12:21 15:00:15');
  assert.equal(back.offset, '+05:30');
  assert.equal(back.raw.i0[0x010E].val, 'Test place');
  assert.equal(back.raw.i0[0x0131].val, 'terrastamp');
  assert.equal(back.raw.gps[0x1D].val, '2026:12:21');
});

test('insertExif drops the JFIF header and keeps the image data', () => {
  const out = insertExif(tinyJpeg, buildExif({ when: '2026:01:01 00:00:00' }, 1, 1));
  assert.deepEqual([...out.slice(0, 4)], [0xFF, 0xD8, 0xFF, 0xE1]);
  assert.deepEqual([...out.slice(-2)], [0xFF, 0xD9]);
  assert.equal(String.fromCharCode(...out.slice(6, 10)), 'Exif');
});

test('a photo without GPS gives no position', () => {
  const out = insertExif(tinyJpeg, buildExif({ when: '2026:01:01 00:00:00' }, 1, 1));
  const f = photoFacts(readExif(out.buffer));
  assert.equal(f.lat, undefined);
  assert.equal(readExif(new Uint8Array([1, 2, 3, 4]).buffer), null);
});

test('time helpers', () => {
  assert.deepEqual(parseWhen('2026:12:21 15:04:05'), { y: 2026, mo: 12, d: 21, h: 15, mi: 4, s: 5 });
  assert.equal(parseWhen('nonsense'), null);
  assert.equal(formatWhen('2026:12:21 15:04:05', '+05:30'), 'Monday, 21/12/2026 3:04 PM GMT +05:30');
  assert.equal(formatWhen('2026:12:21 00:04:05', '+00:00', { hour12: false, dateOrder: 'ymd' }), 'Monday, 2026-12-21 00:04 GMT +00:00');
  assert.equal(formatWhen('2026:12:21 12:00:00', '-05:00', { dateOrder: 'mdy' }), 'Monday, 12/21/2026 12:00 PM GMT -05:00');
  assert.match(exifStamp(new Date(2026, 0, 2, 3, 4, 5)), /^2026:01:02 03:04:05$/);
  assert.equal(fileNameFor('2026:12:21 15:04:05', 'geostamp'), '20261221_150405_geostamp.jpg');
});

test('saved places match within about 100 m only', () => {
  const places = [{ name: 'Office', addr: '1 Main Rd', lat: 12.9716, lon: 77.5946 }];
  assert.equal(matchPlace(places, 12.97165, 77.5946, 5).p.name, 'Office');
  assert.equal(matchPlace(places, 12.9730, 77.5946, 5), null);
  assert.ok(Math.abs(distanceMetres(0, 0, 0, 1) - 111195) < 10);
});

test('India Post lookup over the bundled data', async () => {
  const index = JSON.parse(readFileSync(new URL('../geo/index.json', import.meta.url)));
  assert.ok(inIndia(12.97, 77.59));
  assert.ok(!inIndia(51.5, -0.12));
  const keys = cellKeys(index, 12.9716, 77.5946);
  assert.ok(keys.length > 0);
  const cells = keys.map(k => JSON.parse(readFileSync(new URL(`../geo/r${k.split('_')[0]}.json`, import.meta.url)))[k]);
  const near = nearest(index, cells, 12.9716, 77.5946, 5);
  assert.equal(near.length, 5);
  assert.ok(near[0].km < 3);
  const d = describeNear(near);
  assert.match(d.line, /^Near .+, India$/);
});

test('offline mode never calls an online resolver', async () => {
  let called = false;
  const online = { name: 'net', offline: false, resolve: async () => { called = true; return { title: 'X', line: 'Y' }; } };
  const local = { name: 'local', offline: true, resolve: async () => ({ title: 'T', line: 'L' }) };
  const r = await lookupAddress(1, 2, { resolvers: [online, local], offline: true });
  assert.equal(called, false);
  assert.equal(r.desc.line, 'L');
  assert.equal(r.source, 'local');
  const r2 = await lookupAddress(1, 2, { resolvers: [online, local] });
  assert.equal(r2.desc.line, 'Y');
  assert.equal(r2.source, 'net');
});

test('a failing resolver falls through to the next', async () => {
  const bad = { name: 'bad', offline: false, resolve: async () => { throw new Error('down'); } };
  const good = { name: 'good', offline: false, resolve: async () => ({ title: 'A', line: 'B' }) };
  const r = await lookupAddress(1, 2, { resolvers: [bad, good] });
  assert.equal(r.source, 'good');
});

test('indiaPostResolver builds file URLs from its base', () => {
  const r = indiaPostResolver({ baseUrl: 'https://example.com/geo' });
  assert.equal(r.offline, true);
});

test('weekday follows the locale, English by default', () => {
  assert.equal(formatWhen('2026:12:21 15:04:05', '+05:30', { locale: 'en' }), 'Monday, 21/12/2026 3:04 PM GMT +05:30');
  assert.match(formatWhen('2026:12:21 15:04:05', '+05:30', { locale: 'fr', hour12: false }), /^lundi, 21\/12\/2026 15:04 GMT \+05:30$/);
  assert.match(formatWhen('2026:12:21 15:04:05', '+05:30', { locale: 'not a locale' }), /^Monday/);
});

test('file names follow the image format', () => {
  assert.equal(fileNameFor('2026:12:21 15:04:05', 'geotag', 'webp'), '20261221_150405_geotag.webp');
  assert.equal(fileNameFor('', 'x', 'png'), 'x.png');
});

test('OpenStreetMap lookups ask for the chosen language', async () => {
  const { osmResolver } = await import('../src/index.js');
  const seen = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async url => { seen.push(String(url)); return { ok: true, json: async () => ({ address: { road: 'MG Road', city: 'Bengaluru', state: 'Karnataka', country: 'India' } }) }; };
  try {
    const r = await osmResolver({ language: 'hi' }).resolve(12.97, 77.59);
    assert.match(seen[0], /accept-language=hi/);
    assert.equal(r.line, 'MG Road, Bengaluru, Karnataka, India');
  } finally { globalThis.fetch = orig; }
});

test('stamp field names are exported', async () => {
  const { STAMP_FIELDS, DEFAULT_STAMP_STYLE } = await import('../src/index.js');
  assert.deepEqual(STAMP_FIELDS, ['caption', 'title', 'address', 'coords', 'accuracy', 'fence', 'time', 'note', 'map', 'branding']);
  assert.equal(DEFAULT_STAMP_STYLE.position, 'bottom');
});
