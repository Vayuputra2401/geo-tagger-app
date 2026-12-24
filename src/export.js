// Turn stamped photos and recorded tracks into GeoJSON, CSV, GPX and KML. No DOM code.
// photos: results from GeoTagger or the geotag-stamped event. track: TrackRecorder.points.

const isoTime = f => {
  const m = /^(\d{4}):(\d\d):(\d\d) (\d\d:\d\d:\d\d)/.exec(f.when || '');
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}${f.offset || ''}` : '';
};
const utcTime = t => { const d = new Date(t); return isNaN(d) ? '' : d.toISOString(); };
const num = v => (Number.isFinite(v) ? v : null);

function row(r) {
  const f = r.facts, d = (r.place && r.place.desc) || {}, k = f.fence;
  return {
    fileName: r.fileName || '', time: isoTime(f), lat: f.lat, lon: f.lon, altitude: num(f.alt), accuracy: num(f.acc),
    title: d.title || '', address: d.line || '',
    fence: k ? k.name : '', insideFence: k ? k.inside : null, fenceDistance: k ? Math.round(k.distance) : null,
    sha256: r.sha256 || ''
  };
}

const segments = track => {
  const m = new Map();
  (track || []).forEach(p => { const s = p.segment || 0; if (!m.has(s)) m.set(s, []); m.get(s).push(p); });
  return [...m.values()];
};
const lonLat = (lon, lat, alt) => (num(alt) === null ? [lon, lat] : [lon, lat, alt]);

/** A GeoJSON FeatureCollection object: a Point for each photo, and a MultiLineString for the track. */
export function toGeoJSON(photos = [], { track } = {}) {
  const features = photos.map(row).map(({ lat, lon, altitude, ...properties }) => ({
    type: 'Feature', geometry: { type: 'Point', coordinates: lonLat(lon, lat, altitude) }, properties
  }));
  const lines = segments(track).filter(s => s.length > 1).map(s => s.map(p => lonLat(p.lon, p.lat, p.alt)));
  if (lines.length) features.push({ type: 'Feature', geometry: { type: 'MultiLineString', coordinates: lines }, properties: { name: 'Track' } });
  return { type: 'FeatureCollection', features };
}

const COLUMNS = ['fileName', 'time', 'lat', 'lon', 'altitude', 'accuracy', 'title', 'address', 'fence', 'insideFence', 'fenceDistance', 'sha256'];

function cell(v) {
  if (v === null || v === undefined) return '';
  if (typeof v !== 'string') return String(v);
  const s = /^[=+\-@\t\r]/.test(v) ? "'" + v : v; // a spreadsheet would run this as a formula
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV text with a header row, one row per photo. */
export function toCSV(photos = []) {
  return [COLUMNS, ...photos.map(row).map(r => COLUMNS.map(c => r[c]))].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

const XML = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
const esc = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"']/g, c => XML[c]);
const tag = (name, v) => (v === null || v === '' || v === undefined ? '' : `<${name}>${esc(v)}</${name}>`);
const HEAD = '<?xml version="1.0" encoding="UTF-8"?>\n';
const label = r => r.fileName || r.title || 'Photo';
const about = r => [r.title, r.address, r.fence && `${r.insideFence ? 'Inside' : 'Outside'} ${r.fence}`].filter(Boolean).join('\n');

/** GPX 1.1 text: a waypoint for each photo, and the track. */
export function toGPX(photos = [], { track, name = 'Track' } = {}) {
  const wpts = photos.map(row).map(r => `<wpt lat="${r.lat}" lon="${r.lon}">${tag('ele', r.altitude)}${tag('time', r.time && utcTime(r.time))}${tag('name', label(r))}${tag('desc', about(r))}</wpt>\n`);
  const segs = segments(track).map(s => '<trkseg>' + s.map(p => `<trkpt lat="${p.lat}" lon="${p.lon}">${tag('ele', num(p.alt))}${tag('time', utcTime(p.time))}</trkpt>`).join('') + '</trkseg>\n');
  return HEAD + '<gpx version="1.1" creator="terrastamp" xmlns="http://www.topografix.com/GPX/1/1">\n' + wpts.join('')
    + (segs.length ? `<trk>${tag('name', name)}\n${segs.join('')}</trk>\n` : '') + '</gpx>\n';
}

/** KML 2.2 text for Google Earth and My Maps: a placemark for each photo, and the track. */
export function toKML(photos = [], { track, name = 'Track' } = {}) {
  const marks = photos.map(row).map(r => `<Placemark>${tag('name', label(r))}${tag('description', about(r))}${r.time ? `<TimeStamp><when>${esc(r.time)}</when></TimeStamp>` : ''}<Point><coordinates>${lonLat(r.lon, r.lat, r.altitude).join(',')}</coordinates></Point></Placemark>\n`);
  const lines = segments(track).filter(s => s.length > 1).map(s => `<LineString><coordinates>${s.map(p => lonLat(p.lon, p.lat, p.alt).join(',')).join(' ')}</coordinates></LineString>`);
  return HEAD + '<kml xmlns="http://www.opengis.net/kml/2.2"><Document>\n' + marks.join('')
    + (lines.length ? `<Placemark>${tag('name', name)}<MultiGeometry>${lines.join('')}</MultiGeometry></Placemark>\n` : '') + '</Document></kml>\n';
}
