# Geofencing and location toolkit: design

**Why:** developers building site inspection, attendance and delivery-proof apps need to know whether a photo was taken on site, and need the data out in standard formats. The owner approved both the photo-proof features and the general toolkit.

**Goals:** geofences, fence and accuracy rules for photos, coordinate formats, exports, photo hash, route recording. All opt-in, so 1.0 pages behave as before.

**Non-goals:** background geofencing (browsers can't do it), publishing to npm, tamper-proof checks in the browser.

**Constraints:** no dependencies, no build step, Node 18+ for tests, pure modules stay DOM-free. The position on a photo still comes only from the device or the photo's own EXIF; a fence is a rule, never a source of coordinates.

## Approaches

1. **Separate small modules wired into `GeoTagger` and the element (chosen).** Each piece works alone and is testable in Node.
2. Everything inside the element: less wiring, but useless to people with their own interface.
3. Wrap Turf.js: more geometry, but breaks the no-dependency promise.

## Decisions

- **Fences** are `{ id?, name?, lat, lon, radius }` or `{ id?, name?, polygon: [{ lat, lon }], holes? }`, or come from GeoJSON. Bad fences throw a `TypeError`.
- **Photos:** the check uses the reported point. `facts.fence` = `{ inside, id, name, distance, certain, insideIds }`; `certain` is false when the edge is closer than the GPS accuracy. `fenceMode: 'require'` throws `OutsideFenceError` beyond `fenceTolerance` metres (default 0). `maxAccuracy` throws `LowAccuracyError`. Both run before any address or map request, and apply to gallery photos too.
- **Events:** the first usable fix sets the state. After that a change needs either a fix clear of the edge by its accuracy (capped at 50 m, and at half the radius going in) or three fixes in a row. Fixes vaguer than 100 m are ignored. Dwell uses a timer because a still phone sends no fixes.
- **Tracks** ignore vague fixes, small jitter and impossible jumps. Pausing starts a new segment, and gaps don't count as distance.
- **CSV** cells that a spreadsheet would run as a formula are escaped. XML is escaped.

## Tasks (tests first for each pure module)

- [x] `src/geofence.js`: `normalizeFences`, `fencesFromGeoJSON`, `fenceDistance`, `checkFences`, `describeFence`, `GeofenceMonitor`
- [x] `src/coords.js`: `formatDms`, `plusCode`, `formatCoords`, `mapLinks`, `formatDistance`, `bearingDegrees`
- [x] `src/track.js`: `TrackRecorder`, `pathDistance`
- [x] `src/export.js`: `toGeoJSON`, `toCSV`, `toGPX`, `toKML`; `src/hash.js`: `sha256Hex`
- [x] Wire into `GeoTagger`, stamp, element, React, Vue, types, service worker
- [x] Playground, example page, README, contributing guide, changelog, version 1.1.0
- [x] Check in a real browser with a simulated location

## Review focus

- A fence crossing the 180° line; a point on the far side of the world.
- A phone held still near an edge, or a laptop with 1 km accuracy.
- Changing a caption must not re-fire `enter`.
- Names containing `<`, `&`, quotes, or a leading `=`.
- Negative coordinates in CSV must stay numbers.
