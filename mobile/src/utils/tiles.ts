// Map tile maths for the photo map and the small map on the stamp. World positions run from 0 to 1.

/** For many users, switch to your own or a paid tile server: operations.osmfoundation.org/policies/tiles */
export const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_HEADERS = { 'User-Agent': 'TerrastampApp/1.0 (+https://github.com/Vayuputra2401/geo-tagger-app)' };
export const TILE_CREDIT = '© OpenStreetMap contributors';
export const TILE = 256;
export const MAX_ZOOM = 18;

export type World = { x: number; y: number };
export type Tile = { key: string; url: string; left: number; top: number };

export function toWorld(lat: number, lon: number): World {
  const r = Math.max(-85.05, Math.min(85.05, lat)) * Math.PI / 180;
  return { x: (lon + 180) / 360, y: (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 };
}

export function fromWorld({ x, y }: World): { lat: number; lon: number } {
  const lon = (((x % 1) + 1) % 1) * 360 - 180;
  return { lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180 / Math.PI, lon };
}

/** A distance on the ground as a share of the world's width, at this latitude. */
export const metresToWorld = (metres: number, lat: number) => metres / (40_075_017 * Math.cos(lat * Math.PI / 180));

/** The zoom at which a circle fills most of a view. */
export function zoomFor(radius: number, lat: number, width: number, height: number) {
  return Math.max(1, Math.min(MAX_ZOOM, Math.log2(Math.max(1, Math.min(width, height)) * 0.36 / TILE / metresToWorld(radius, lat))));
}

/** The tiles that cover a width x height view centred on `centre`, with where to put each one. */
export function tilesFor(centre: World, zoom: number, width: number, height: number): Tile[] {
  const n = 2 ** zoom, x0 = centre.x * n * TILE - width / 2, y0 = centre.y * n * TILE - height / 2, out: Tile[] = [];
  for (let y = Math.max(0, Math.floor(y0 / TILE)); y <= Math.min(n - 1, Math.floor((y0 + height - 1) / TILE)); y++) {
    for (let x = Math.floor(x0 / TILE); x <= Math.floor((x0 + width - 1) / TILE); x++) {
      const url = TILE_URL.replace('{z}', String(zoom)).replace('{x}', String(((x % n) + n) % n)).replace('{y}', String(y));
      out.push({ key: `${zoom}/${x}/${y}`, url, left: x * TILE - x0, top: y * TILE - y0 });
    }
  }
  return out;
}

/** Centre and zoom that show every point. */
export function fit(points: World[], width: number, height: number, pad = 48): { centre: World; zoom: number } {
  if (!points.length) return { centre: { x: 0.5, y: 0.5 }, zoom: 1 };
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const room = (px: number, span: number) => (span ? Math.log2(Math.max(1, px - pad * 2) / TILE / span) : Infinity);
  const zoom = Math.floor(Math.min(room(width, x1 - x0), room(height, y1 - y0), 16));
  return { centre: { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, zoom: Math.max(1, zoom) };
}
