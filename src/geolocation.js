// Live device location. Positions come only from the browser's Geolocation API: there is no way
// to pass in coordinates by hand, and that is on purpose.

/**
 * Watches the device position and keeps the latest fix.
 * Events (EventTarget): "fix" (detail: GeolocationPosition), "error" (detail: GeolocationPositionError).
 */
export class LocationWatcher extends EventTarget {
  constructor({ geolocation = globalThis.navigator && navigator.geolocation } = {}) {
    super();
    this.geo = geolocation;
    this.last = null;
    this.watchId = null;
    this.error = null;
  }

  get supported() { return !!this.geo; }

  /** Start watching. Safe to call more than once. */
  start() {
    if (!this.geo || this.watchId !== null) return;
    this.watchId = this.geo.watchPosition(p => {
      this.last = p; this.error = null;
      this.dispatchEvent(new CustomEvent('fix', { detail: p }));
    }, e => {
      this.error = e;
      this.dispatchEvent(new CustomEvent('error', { detail: e }));
      if (e.code === 1) this.stop();
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
  }

  stop() {
    if (this.watchId !== null && this.geo) this.geo.clearWatch(this.watchId);
    this.watchId = null;
  }

  /** Age of the last fix in seconds, or Infinity. */
  age() { return this.last ? (Date.now() - this.last.timestamp) / 1000 : Infinity; }

  /**
   * A fix no older than maxAgeMs, asking the device for a new one when needed.
   *
   * Phones only report a new position through watchPosition when it changes, so a phone held
   * still (on a self-timer, say) can keep the same fix for a long time. When the device can't
   * give a newer fix, the last watched fix is used if it is under fallbackMs old: the watch is
   * still running and has reported no move. Its own timestamp still goes into the EXIF tags.
   */
  fresh(maxAgeMs = 10000, { fallbackMs = 60000, timeoutMs = 15000 } = {}) {
    if (this.last && Date.now() - this.last.timestamp < maxAgeMs) return Promise.resolve(this.last);
    if (!this.geo) return Promise.reject(Object.assign(new Error('No geolocation in this browser'), { code: 2 }));
    if (!this._pending) {
      this._pending = new Promise((res, rej) => this.geo.getCurrentPosition(
        p => { this._pending = null; this.last = p; res(p); },
        e => { this._pending = null; rej(e); },
        { enableHighAccuracy: true, maximumAge: 0, timeout: timeoutMs }));
    }
    return this._pending.catch(e => {
      const watching = this.watchId !== null && !(this.error && this.error.code === 1);
      if (watching && this.last && Date.now() - this.last.timestamp < fallbackMs) return this.last;
      throw e;
    });
  }

  /** Ask the device for a new fix in the background, for example while a self-timer counts down. */
  refresh() { this.fresh(0).catch(() => {}); }

  /**
   * Wait up to `ms` for a fix of `goodMetres` accuracy or better, starting from `first`.
   * Resolves with the sharpest fix seen.
   */
  sharpen(first, goodMetres = 30, ms = 12000) {
    if (!this.geo || first.coords.accuracy <= goodMetres) return Promise.resolve(first);
    return new Promise(res => {
      let best = first;
      const id = this.geo.watchPosition(p => {
        if (p.coords.accuracy < best.coords.accuracy) best = p;
        if (p.coords.accuracy <= goodMetres) { this.geo.clearWatch(id); clearTimeout(to); res(best); }
      }, () => {}, { enableHighAccuracy: true, maximumAge: 0, timeout: ms });
      const to = setTimeout(() => { this.geo.clearWatch(id); res(best); }, ms);
    });
  }

  /** fresh() then sharpen(): the usual way to get the fix for a photo. */
  async capture(goodMetres = 30, ms = 12000) {
    return this.sharpen(await this.fresh(), goodMetres, ms);
  }
}

/** Great-circle distance in metres. */
export function distanceMetres(lat1, lon1, lat2, lon2) {
  const R = 6371008.8, r = Math.PI / 180, dl = (lat2 - lat1) * r, dn = (lon2 - lon1) * r;
  const h = Math.sin(dl / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dn / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
