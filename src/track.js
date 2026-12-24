// Records the route the device travels, with distance, time and speed.
// Works while the page is open: phones stop sending location when the screen locks.

import { distanceMetres } from './geolocation.js';

/** Length in metres of a list of { lat, lon, segment? } points. Gaps between segments aren't counted. */
export function pathDistance(points) {
  let d = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    if (a.segment === b.segment) d += distanceMetres(a.lat, a.lon, b.lat, b.lon);
  }
  return d;
}

/**
 * Records points from a LocationWatcher. Fires "point" (detail: the point) for each one kept.
 * minDistance: metres to move before a new point is kept. The move must also beat half the
 *   reported accuracy, so standing still doesn't add distance.
 * maxAccuracy: ignore fixes vaguer than this many metres.
 * maxSpeed: ignore jumps faster than this many metres a second.
 */
export class TrackRecorder extends EventTarget {
  constructor(location, { minDistance = 5, maxAccuracy = 50, maxSpeed = 100 } = {}) {
    super();
    this.location = location;
    Object.assign(this, { minDistance, maxAccuracy, topSpeed: maxSpeed });
    this.recording = false;
    this._onFix = e => this._add(e.detail);
    this.clear();
  }

  /** Start, or carry on after pause() in a new segment. Starts the location watch if needed. */
  start() {
    if (this.recording) return;
    this.recording = true;
    this._last = null;
    if (this.points.length) this._segment++;
    this.location.addEventListener('fix', this._onFix);
    this.location.start();
    const p = this.location.last;
    if (p && Date.now() - p.timestamp < 10000) this._add(p);
  }

  /** Stop adding points. The points stay, and the location watch keeps running for its other users. */
  pause() {
    this.recording = false;
    this.location.removeEventListener('fix', this._onFix);
  }

  /** Forget every point. Recording carries on if it was running. */
  clear() {
    this.points = []; this.distance = 0; this.duration = 0; this.maxSpeed = 0;
    this._segment = 0; this._last = null;
  }

  /** Points grouped by segment. */
  get segments() {
    const out = [];
    this.points.forEach((p, i) => {
      if (!i || p.segment !== this.points[i - 1].segment) out.push([]);
      out[out.length - 1].push(p);
    });
    return out;
  }

  /** Metres a second over the recorded time. */
  get averageSpeed() { return this.duration ? this.distance / (this.duration / 1000) : 0; }

  _add(fix) {
    const c = fix.coords, last = this._last;
    if (c.accuracy > this.maxAccuracy) return;
    const point = { lat: c.latitude, lon: c.longitude, alt: c.altitude ?? null, acc: c.accuracy, time: fix.timestamp, speed: c.speed ?? null, heading: c.heading ?? null, segment: this._segment };
    if (last) {
      const d = distanceMetres(last.lat, last.lon, point.lat, point.lon), ms = point.time - last.time;
      if (ms <= 0 || d < Math.max(this.minDistance, (c.accuracy || 0) / 2)) return;
      const speed = d / (ms / 1000);
      if (speed > this.topSpeed) return;
      if (point.speed === null) point.speed = speed;
      this.distance += d; this.duration += ms; this.maxSpeed = Math.max(this.maxSpeed, speed);
    }
    this._last = point;
    this.points.push(point);
    this.dispatchEvent(new CustomEvent('point', { detail: point }));
  }
}
