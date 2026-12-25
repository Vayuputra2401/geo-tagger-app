// The one place the app imports the published package from.
import './event-target';

export {
  bearingDegrees, checkFences, deviceOffset, exifStamp, formatCoords, formatDistance, formatWhen, gpsFromFix,
  indiaPostResolver, lookupAddress, mapLinks, parseWhen, toCSV, toGeoJSON, toGPX, toKML
} from 'terrastamp';
export type { CircleFence, CoordFormat, Facts, FenceCheck, Place } from 'terrastamp';
