import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LocationWatcher } from '../src/index.js';

// Node 18 has EventTarget but no CustomEvent (browsers have both), so give the tests a minimal one.
if (!globalThis.CustomEvent) {
  globalThis.CustomEvent = class CustomEvent extends Event {
    constructor(type, init = {}) { super(type, init); this.detail = init.detail ?? null; }
  };
}

// A stand-in for navigator.geolocation. watchPosition reports one fix and then nothing more,
// the way a phone held still behaves; getCurrentPosition answers however the test says.
function fakeGeo({ current } = {}) {
  const geo = {
    watchers: new Map(), next: 1,
    watchPosition(ok) { const id = geo.next++; geo.watchers.set(id, ok); return id; },
    clearWatch(id) { geo.watchers.delete(id); },
    report(p) { for (const ok of geo.watchers.values()) ok(p); },
    getCurrentPosition(ok, fail) { setTimeout(() => current(ok, fail), 0); }
  };
  return geo;
}
const fixAt = (timestamp, accuracy = 8) => ({ timestamp, coords: { latitude: 12.97, longitude: 77.59, accuracy, altitude: null } });
const timeout = { code: 3, message: 'Timeout expired' };

test('a 10 second self-timer still gets a location when the phone sends no new fix', async (t) => {
  const geo = fakeGeo({ current: (ok, fail) => fail(timeout) });
  const L = new LocationWatcher({ geolocation: geo });
  L.start();
  geo.report(fixAt(Date.now() - 11000)); // the last fix arrived 11 seconds ago and the phone hasn't moved
  const fix = await L.capture();
  assert.equal(fix.coords.latitude, 12.97);
  assert.equal(fix.timestamp, L.last.timestamp); // the fix keeps its own time for the EXIF tags
});

test('a much older fix is not used: the photo is refused rather than stamped with a stale place', async () => {
  const geo = fakeGeo({ current: (ok, fail) => fail(timeout) });
  const L = new LocationWatcher({ geolocation: geo });
  L.start();
  geo.report(fixAt(Date.now() - 120000));
  await assert.rejects(L.fresh(), e => e.code === 3);
});

test('without a running watch an old fix is not reused', async () => {
  const geo = fakeGeo({ current: (ok, fail) => fail(timeout) });
  const L = new LocationWatcher({ geolocation: geo });
  L.start(); geo.report(fixAt(Date.now() - 11000)); L.stop();
  await assert.rejects(L.fresh(), e => e.code === 3);
});

test('a new fix from the device is preferred over the watched one', async () => {
  const now = Date.now();
  const geo = fakeGeo({ current: ok => ok(fixAt(now, 5)) });
  const L = new LocationWatcher({ geolocation: geo });
  L.start(); geo.report(fixAt(now - 11000, 20));
  const fix = await L.fresh();
  assert.equal(fix.timestamp, now);
  assert.equal(L.last.coords.accuracy, 5);
});

test('refresh() during the countdown fetches a fix the shutter then uses at once', async () => {
  let asked = 0;
  const now = Date.now();
  const geo = fakeGeo({ current: ok => { asked++; ok(fixAt(now)); } });
  const L = new LocationWatcher({ geolocation: geo });
  L.start(); geo.report(fixAt(now - 9000));
  L.refresh();
  await new Promise(r => setTimeout(r, 5));
  const fix = await L.fresh();
  assert.equal(fix.timestamp, now);
  assert.equal(asked, 1);
});
