// terrastamp: stamp photos with the device's live GPS position, address, map and time.
// Import what you need, or import './element.js' for the ready-made <geo-tagger> camera.

export { GeoTagger, NoLocationError, OutsideFenceError, LowAccuracyError } from './geotagger.js';
export { LocationWatcher, distanceMetres } from './geolocation.js';
export { Camera } from './camera.js';
export { GeofenceMonitor, normalizeFences, fencesFromGeoJSON, fenceDistance, checkFences, describeFence } from './geofence.js';
export { TrackRecorder, pathDistance } from './track.js';
export { formatCoords, formatDms, plusCode, mapLinks, formatDistance, bearingDegrees, COORD_FORMATS } from './coords.js';
export { toGeoJSON, toCSV, toGPX, toKML } from './export.js';
export { sha256Hex } from './hash.js';
export { UploadQueue } from './queue.js';
export {
  lookupAddress, osmResolver, googleResolver, indiaPostResolver, matchPlace,
  inIndia, cellKeys, nearest, describeNear
} from './address.js';
export { loadMap, drawMapImage, drawOfflineMap, OSM_TILES } from './map.js';
export { renderStamp, encodeImage, encodeJpeg, DEFAULT_BRANDING, DEFAULT_STAMP_STYLE, STAMP_FIELDS } from './stamp.js';
export { readExif, photoFacts, buildExif, insertExif, gpsFromFix } from './exif.js';
export { parseWhen, formatWhen, exifStamp, deviceOffset, fileNameFor } from './time.js';
