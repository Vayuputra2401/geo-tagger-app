import test from 'node:test';
import assert from 'node:assert/strict';
import { LocationGuard, type Fix } from './location-guard.ts';

const T = 1_800_000_000_000;
const fix = (over: Partial<Fix> = {}): Fix => ({ lat: 12.97, lon: 77.59, alt: 900, acc: 8, time: T, mocked: false, ...over });
const reason = (g: LocationGuard, now: number, max = 0) => { const s = g.status(now, max); return s.ok ? 'ok' : s.reason; };

test('a real, recent fix is accepted', () => {
  const g = new LocationGuard();
  assert.equal(reason(g, T), 'waiting');
  g.add(fix(), T);
  assert.equal(reason(g, T + 500), 'ok');
});

test('a mocked fix is refused, and stays refused for a while after it stops', () => {
  const g = new LocationGuard();
  g.add(fix(), T);
  g.add(fix({ mocked: true, time: T + 1000 }), T + 1000);
  assert.equal(reason(g, T + 1000), 'mocked');
  g.add(fix({ time: T + 3000 }), T + 3000);
  assert.equal(reason(g, T + 3000), 'mocked');
  g.add(fix({ time: T + 12000 }), T + 12000);
  assert.equal(reason(g, T + 12000), 'ok');
});

test('a mocked fix is never handed back and never counts as the start of a jump', () => {
  const g = new LocationGuard();
  g.add(fix({ lat: 48.85, lon: 2.35, mocked: true }), T);
  assert.equal(g.status(T).fix, null);
  g.add(fix({ time: T + 11000 }), T + 11000);
  assert.equal(reason(g, T + 11000), 'ok');
});

test('a phone that cannot tell is refused unless allowed', () => {
  const g = new LocationGuard();
  g.add(fix({ mocked: undefined }), T);
  assert.equal(reason(g, T), 'unverified');
  const web = new LocationGuard({ allowUnknown: true });
  web.add(fix({ mocked: undefined }), T);
  assert.equal(reason(web, T), 'ok');
  web.add(fix({ mocked: true, time: T + 1 }), T + 1);
  assert.equal(reason(web, T + 1), 'mocked');
});

test('an impossible jump is refused, then accepted once the position settles', () => {
  const g = new LocationGuard();
  g.add(fix(), T);
  g.add(fix({ lat: 28.61, lon: 77.2, time: T + 2000 }), T + 2000);
  assert.equal(reason(g, T + 2000), 'jump');
  g.add(fix({ lat: 28.61, lon: 77.2, time: T + 18000 }), T + 18000);
  assert.equal(reason(g, T + 18000), 'ok');
});

test('a plane, GPS noise and a coarse first fix are not jumps', () => {
  const plane = new LocationGuard();
  plane.add(fix(), T);
  plane.add(fix({ lat: 12.97 + 0.0225, time: T + 10000 }), T + 10000); // 2.5 km in 10 s
  assert.equal(reason(plane, T + 10000), 'ok');
  const coarse = new LocationGuard();
  coarse.add(fix({ acc: 3000 }), T);
  coarse.add(fix({ lat: 12.99, time: T + 1000 }), T + 1000); // 2.2 km, inside the first fix's error
  assert.equal(reason(coarse, T + 1000), 'ok');
});

test('old fixes, wrong clocks and vague fixes are refused', () => {
  const g = new LocationGuard();
  g.add(fix(), T);
  assert.equal(reason(g, T + 11000), 'stale');
  g.add(fix({ time: T + 12000, acc: 80 }), T + 12000);
  assert.equal(reason(g, T + 12000, 50), 'vague');
  assert.equal(reason(g, T + 12000, 100), 'ok');
  const c = new LocationGuard();
  c.add(fix(), T + 3_600_000);
  assert.equal(reason(c, T + 3_600_000), 'clock');
  c.add(fix({ time: T + 3_600_500 }), T + 3_600_500);
  assert.equal(reason(c, T + 3_600_500), 'ok');
});

test('a fix that arrives out of order is ignored', () => {
  const g = new LocationGuard();
  g.add(fix({ time: T + 5000 }), T + 5000);
  g.add(fix({ lat: 50, time: T }), T + 5100);
  const s = g.status(T + 5100);
  assert.ok(s.ok && s.fix.lat === 12.97);
});

test('simulated positions are only let through when development asks for it', () => {
  const g = new LocationGuard({ allowMocked: true });
  g.add(fix({ mocked: true }), T);
  assert.equal(reason(g, T), 'ok');
});
