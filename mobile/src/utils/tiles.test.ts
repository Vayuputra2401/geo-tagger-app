import test from 'node:test';
import assert from 'node:assert/strict';
import { fit, tilesFor, toWorld } from './tiles.ts';

test('a known position lands on the right tile', () => {
  const w = toWorld(12.9716, 77.5946), n = 2 ** 17; // checked against the standard slippy-map formula
  assert.equal(Math.floor(w.x * n), 93787);
  assert.equal(Math.floor(w.y * n), 60772);
});

test('tiles cover the whole view with no gap', () => {
  const t = tilesFor(toWorld(12.97, 77.59), 17, 512, 512);
  assert.ok(Math.min(...t.map(x => x.left)) <= 0 && Math.max(...t.map(x => x.left)) + 256 >= 512);
  assert.ok(Math.min(...t.map(x => x.top)) <= 0 && Math.max(...t.map(x => x.top)) + 256 >= 512);
  assert.equal(new Set(t.map(x => x.key)).size, t.length);
});

test('tiles wrap across the date line and stop at the poles', () => {
  for (const t of tilesFor(toWorld(0, 179.99), 3, 600, 600)) assert.match(t.url, /\/3\/[0-7]\/[0-7]\.png$/);
  for (const t of tilesFor(toWorld(85, 0), 1, 900, 2000)) assert.match(t.url, /\/1\/[01]\/[01]\.png$/);
});

test('fit keeps every point in view', () => {
  const pts = [toWorld(12.97, 77.59), toWorld(28.61, 77.2)], { centre, zoom } = fit(pts, 380, 500);
  for (const p of pts) {
    assert.ok(Math.abs(p.x - centre.x) * 2 ** zoom * 256 <= 190);
    assert.ok(Math.abs(p.y - centre.y) * 2 ** zoom * 256 <= 250);
  }
  assert.equal(fit([pts[0]], 380, 500).zoom, 16);
  assert.equal(fit([], 380, 500).zoom, 1);
});
