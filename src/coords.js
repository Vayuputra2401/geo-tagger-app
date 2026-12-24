// Ways to write a position: decimal, degrees-minutes-seconds, Plus Codes and map links.
// Also distance text and compass bearing. No DOM code.

export const COORD_FORMATS = ['decimal', 'dms', 'plus'];

function dms(v, pos, neg) {
  const t = Math.round(Math.abs(v) * 36000); // tenths of a second, so 59.96" carries over instead of printing 60.0"
  const p = n => String(n).padStart(2, '0');
  return `${Math.floor(t / 36000)}°${p(Math.floor(t / 600) % 60)}'${p(Math.floor(t % 600 / 10))}.${t % 10}"${v < 0 ? neg : pos}`;
}

/** Degrees, minutes and seconds: 12°58'17.8"N 77°35'40.4"E. */
export function formatDms(lat, lon) { return `${dms(lat, 'N', 'S')} ${dms(lon, 'E', 'W')}`; }

/** The 10-digit Plus Code (Open Location Code) for a position, an area of about 14 by 14 m. */
export function plusCode(lat, lon) {
  const A = '23456789CFGHJMPQRVWX', per = 8000; // 8000 cells per degree at 10 digits
  const cell = v => Math.floor(Math.round(v * per * 1e6) / 1e6);
  let y = Math.min(cell(Math.max(0, lat + 90)), 180 * per - 1);
  let x = cell(((lon + 180) % 360 + 360) % 360) % (360 * per);
  let code = '';
  for (let i = 0; i < 5; i++) { code = A[y % 20] + A[x % 20] + code; y = Math.floor(y / 20); x = Math.floor(x / 20); }
  return code.slice(0, 8) + '+' + code.slice(8);
}

/** A position as the stamp prints it. format: 'decimal' (default), 'dms' or 'plus'. */
export function formatCoords(lat, lon, format = 'decimal') {
  if (format === 'dms') return formatDms(lat, lon);
  if (format === 'plus') return 'Plus Code ' + plusCode(lat, lon);
  return `Lat ${lat.toFixed(6)}° Long ${lon.toFixed(6)}°`;
}

/** Links that open a position in a map: { google, apple, osm, geo }. geo: opens the phone's own map app on Android. */
export function mapLinks(lat, lon) {
  const at = `${lat.toFixed(6)},${lon.toFixed(6)}`;
  return {
    google: `https://www.google.com/maps/search/?api=1&query=${at}`,
    apple: `https://maps.apple.com/?ll=${at}&q=${at}`,
    osm: `https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lon.toFixed(6)}#map=18/${lat.toFixed(6)}/${lon.toFixed(6)}`,
    geo: `geo:${at}`
  };
}

/** Metres as text: "120 m", "1.2 km", "15 km". */
export function formatDistance(metres) {
  if (Math.round(metres) < 1000) return `${Math.round(metres)} m`;
  const km = metres / 1000;
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
}

/** Compass bearing in degrees from the first position to the second, 0 (north) to 360. */
export function bearingDegrees(lat1, lon1, lat2, lon2) {
  const r = Math.PI / 180, dn = (lon2 - lon1) * r;
  const y = Math.sin(dn) * Math.cos(lat2 * r);
  const x = Math.cos(lat1 * r) * Math.sin(lat2 * r) - Math.sin(lat1 * r) * Math.cos(lat2 * r) * Math.cos(dn);
  return (Math.atan2(y, x) / r + 360) % 360;
}
