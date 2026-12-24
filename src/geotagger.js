// Headless geo tagging: take a frame or a photo file, find its place and map, draw the stamp,
// and return a JPEG with EXIF GPS. The UI-free core that the <geo-tagger> element and the app use.

import { LocationWatcher } from './geolocation.js';
import { lookupAddress, osmResolver, googleResolver, indiaPostResolver } from './address.js';
import { loadMap } from './map.js';
import { renderStamp, encodeImage } from './stamp.js';
import { readExif, photoFacts, gpsFromFix } from './exif.js';
import { checkFences, describeFence } from './geofence.js';
import { sha256Hex } from './hash.js';
import { exifStamp, deviceOffset, parseWhen } from './time.js';

export class NoLocationError extends Error {
  constructor(message = 'This photo has no GPS position saved in it.') { super(message); this.name = 'NoLocationError'; }
}

/** Thrown when fenceMode is 'require' and the photo is outside every fence. fence: the checkFences() result, or null with no fences set. */
export class OutsideFenceError extends Error {
  constructor(fence) {
    super(fence ? `This photo is outside the allowed area: ${describeFence(fence)}.` : 'Photos must be inside a fence, but no fences are set.');
    this.name = 'OutsideFenceError'; this.fence = fence;
  }
}

/** Thrown when the GPS accuracy is worse than maxAccuracy. accuracy and limit are in metres. */
export class LowAccuracyError extends Error {
  constructor(accuracy, limit) {
    super(`GPS is only accurate to ${Math.round(accuracy)} m, and this photo needs ${limit} m or better.`);
    this.name = 'LowAccuracyError'; this.accuracy = accuracy; this.limit = limit;
  }
}

const DEFAULTS = {
  googleMapsKey: '',      // your own key; leave empty for OpenStreetMap
  mapType: 'hybrid',      // Google only: hybrid, satellite, roadmap, terrain
  tileUrl: undefined,     // custom XYZ tile URL, e.g. your own tile server
  tileAttribution: undefined,
  indiaPost: true,        // offline India Post fallback (fetches files from geo/)
  indiaPostBaseUrl: undefined,
  resolvers: null,        // replace the address resolvers entirely
  offline: false,         // true: never send the position to any map or address service
  places: [],             // saved places [{ name, addr, lat, lon }]
  caption: [],            // [{ text, style: 'title' | 'body' }]
  note: '',
  branding: undefined,    // { show, label, footer, color }
  font: undefined,
  time: undefined,        // formatWhen options: { hour12, dateOrder, locale }
  language: 'en',         // language for addresses (and the weekday on the stamp)
  fields: null,           // which stamp parts to draw, see STAMP_FIELDS; null = all
  stampStyle: undefined,  // { panel, ink, muted, scale, position: 'bottom' | 'top' }
  format: 'jpeg',         // 'jpeg', 'webp' or 'png'; only JPEG carries EXIF
  exif: true,             // false: write no EXIF tags into the JPEG
  coordFormat: 'decimal', // 'decimal', 'dms' or 'plus', or a list such as ['decimal', 'plus']
  fences: [],             // geofences, see geofence.js
  fenceMode: 'record',    // 'record': note the fence in the result; 'require': refuse photos outside
  fenceTolerance: 0,      // metres outside the edge that 'require' still accepts
  maxAccuracy: 0,         // refuse photos with GPS vaguer than this many metres; 0 = no limit
  hash: false,            // true: add the file's SHA-256 to the result
  goodAccuracy: 30,       // metres; wait for a fix at least this sharp...
  sharpenMs: 12000,       // ...for up to this long
  quality: 0.92,
  fileSuffix: 'geotag',
  software: 'terrastamp'
};

export class GeoTagger extends EventTarget {
  constructor(options = {}) {
    super();
    this.options = { ...DEFAULTS, ...options };
    this.location = options.location || new LocationWatcher();
  }

  /** Change options later, for example a new caption or key. */
  configure(options) { Object.assign(this.options, options); }

  resolvers() {
    const o = this.options;
    if (o.resolvers) return o.resolvers;
    const list = [];
    if (o.googleMapsKey) list.push(googleResolver({ key: o.googleMapsKey, language: o.language }));
    list.push(osmResolver({ language: o.language || 'en' }));
    if (o.indiaPost) list.push(indiaPostResolver(o.indiaPostBaseUrl ? { baseUrl: o.indiaPostBaseUrl } : undefined));
    return list;
  }

  mapOptions() {
    const o = this.options, m = { provider: o.googleMapsKey ? 'google' : 'osm', googleKey: o.googleMapsKey, mapType: o.mapType, offline: o.offline };
    if (o.tileUrl) m.tileUrl = o.tileUrl;
    if (o.tileAttribution) m.attribution = o.tileAttribution;
    return m;
  }

  async place(facts) {
    const o = this.options;
    const [place, map] = await Promise.all([
      lookupAddress(facts.lat, facts.lon, { acc: facts.acc, resolvers: this.resolvers(), places: o.places, offline: o.offline }),
      loadMap(facts.lat, facts.lon, this.mapOptions())
    ]);
    return { place, map };
  }

  /** Apply the accuracy and fence rules to a position, before it is sent to any map or address service. */
  checkRules(facts) {
    const o = this.options;
    if (o.maxAccuracy > 0 && facts.acc > o.maxAccuracy) throw new LowAccuracyError(facts.acc, o.maxAccuracy);
    const fence = checkFences(o.fences, facts.lat, facts.lon, facts.acc);
    if (fence) facts.fence = fence;
    if (o.fenceMode === 'require' && !(fence && (fence.inside || fence.distance <= o.fenceTolerance))) throw new OutsideFenceError(fence);
  }

  async finish(bitmap, facts, extra = {}) {
    this.checkRules(facts);
    this.dispatchEvent(new CustomEvent('progress', { detail: { step: 'place' } }));
    const { place, map } = await this.place(facts);
    const result = { bitmap, facts, place, map, ...extra };
    return this.render(result);
  }

  /** Draw (or redraw, after changing caption or branding) a result. */
  async render(result) {
    const o = this.options;
    if (globalThis.document && document.fonts) {
      const fam = o.font || 'Inter, system-ui, sans-serif';
      try { await Promise.all(['400', '500', '700'].map(w => document.fonts.load(`${w} 20px ${fam}`))); } catch (e) { /* use fallback font */ }
    }
    const time = { ...(o.time || {}) };
    if (!time.locale && o.language) time.locale = o.language;
    const cv = renderStamp(result.bitmap, result.facts, result.place, result.map,
      { caption: o.caption, note: o.note, branding: o.branding, font: o.font, time, fields: o.fields, style: o.stampStyle, coordFormat: o.coordFormat });
    const { blob, fileName, type } = await encodeImage(cv, result.facts, result.place,
      { format: o.format, quality: o.quality, exif: o.exif, software: o.software, fileSuffix: o.fileSuffix });
    if (o.hash) result.sha256 = await sha256Hex(blob); else delete result.sha256;
    Object.assign(result, { blob, fileName, type, canvas: cv, mapNote: (result.map && result.map.note) || '' });
    this.dispatchEvent(new CustomEvent('stamped', { detail: result }));
    return result;
  }

  /**
   * Stamp a camera frame with the device's live position and the time it was taken.
   * when: the moment of capture (default now).
   */
  async stampFrame(bitmap, when = new Date()) {
    this.dispatchEvent(new CustomEvent('progress', { detail: { step: 'location' } }));
    const { goodAccuracy, maxAccuracy, sharpenMs } = this.options;
    const good = maxAccuracy > 0 ? Math.min(goodAccuracy, maxAccuracy) : goodAccuracy; // keep waiting until the photo would be accepted
    const fix = await this.location.capture(good, sharpenMs);
    const c = fix.coords, stamp = exifStamp(when);
    const facts = {
      lat: c.latitude, lon: c.longitude, alt: c.altitude, acc: c.accuracy, when: stamp,
      offset: deviceOffset(parseWhen(stamp)),
      raw: { gps: gpsFromFix(c.latitude, c.longitude, c.altitude, c.accuracy, new Date(fix.timestamp)) },
      source: 'Device GPS and clock at the moment of capture'
    };
    return this.finish(bitmap, facts);
  }

  /** Stamp a photo file using only the GPS and time its camera saved inside it. Throws NoLocationError. */
  async stampFile(file) {
    const buf = await file.arrayBuffer();
    const facts = photoFacts(readExif(buf));
    if (facts.lat === undefined) throw new NoLocationError();
    if (!facts.when) facts.when = exifStamp(new Date(file.lastModified || Date.now()));
    if (!facts.offset) { const t = parseWhen(facts.when); facts.offset = t ? deviceOffset(t) : ''; }
    facts.source = 'GPS and time saved inside the photo file';
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    return this.finish(bitmap, facts, { file });
  }
}
