import { bearingDegrees, checkFences, formatDistance, type CircleFence } from './terrastamp';

const WAYS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

/** Where the edge of an area is from here, in words: "inside" or "340 m south-west". */
export function whereIs(area: CircleFence, here: { lat: number; lon: number; acc: number }) {
  const c = checkFences([area], here.lat, here.lon, here.acc)!;
  const way = WAYS[Math.round(bearingDegrees(here.lat, here.lon, area.lat, area.lon) / 45) % 8];
  return { inside: c.inside, text: c.inside ? 'You are inside' : `${formatDistance(c.distance)} ${way} of you` };
}
