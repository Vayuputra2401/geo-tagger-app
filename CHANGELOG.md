# Changelog

All notable changes to this project are written down here. Versions follow [semantic versioning](https://semver.org/): a patch release fixes bugs, a minor release adds features without breaking anything, and a major release may change the API.

## 1.2.0 (2026-12-25)

A new look. No option, event, part or method changed. Pages that set the `--gt-` colours keep their own colours.

### Changed
- The stamp is one card with the map filling its left side. The place stands out, the address is quieter, and the label is a tab on the card. The default panel is `rgba(12,15,23,.8)` and the default badge and pin are blue (`#2453dc`).
- `<geo-tagger>` has outlined buttons on hard shadows and new default colours. Its first screen shows an example stamp.
- The fence status has a small plan of a circular fence that shows which side of it you are on, north at the top.
- A long place name on the stamp gets smaller, then takes a second line, instead of being cut off.
- `drawMapImage` no longer draws a white frame around the map.
- The site, the playground and `examples/geofence.html` have the same look.

### Added
- `--gt-font-display` and `--gt-title-weight` set the typeface and weight of the camera's large text.

## 1.1.0 (2026-12-25)

Everything new is off until you turn it on. A page written for 1.0 works as before.

### Added
- Geofences: circles, polygons (with holes) and GeoJSON. Set `fences` on the camera and each photo records the fence it was in as `facts.fence`, shown in the camera and on the stamp.
- `fence-mode="require"` refuses photos taken outside every fence, and `max-accuracy` refuses photos with vague GPS. They give an `OutsideFenceError` or `LowAccuracyError` in `geotag-error`.
- `geotag-fence` event for entering, leaving and staying in a fence (`fence-dwell`), and `GeofenceMonitor` for use without the camera.
- `TrackRecorder` records a route with distance, time and speed.
- Exports for photos and routes: `toGeoJSON`, `toCSV`, `toGPX` and `toKML`.
- `UploadQueue` keeps photos on the device until your server has them, and sends them when the connection returns.
- `coord-format` prints decimal, degrees-minutes-seconds or Plus Code coordinates.
- `hash` adds the file's SHA-256 to the result.
- Helpers: `checkFences`, `fenceDistance`, `formatDms`, `plusCode`, `mapLinks`, `bearingDegrees`, `pathDistance`, `formatDistance` and `sha256Hex`.
- `examples/geofence.html`, `examples/offline-queue.html`, and fence, coordinate and hash settings in the playground.

### Changed
- `STAMP_FIELDS` has a new entry, `fence`. It prints nothing unless fences are set.

### Fixed
- Importing `terrastamp/element`, `terrastamp/react` or `terrastamp/vue` on a server (Next.js, Nuxt) no longer fails with "HTMLElement is not defined".
- The offline India Post list now works in apps built with a bundler such as Vite. Before, its files weren't included and offline addresses were missing. Setting `indiaPostBaseUrl` is no longer needed for this.
- The shutter button stays in the middle when `no-upload` hides the gallery button.
- A self-timer longer than about 10 seconds could finish with no location when the phone was held still. The camera now asks for a new fix as the countdown starts, and if the phone sends none it uses the last watched fix when it is under a minute old.

## 1.0.0 (2026-12-21)

The first release as a package, published on npm as `terrastamp`. The camera element keeps the tag name `<geo-tagger>`.

### Camera element `<geo-tagger>`
- Full-screen camera that stamps each photo with the device's live GPS position, address, map and time, and writes EXIF GPS and time tags into the JPEG.
- Self-timer dial from off to 60 seconds.
- Stamp a photo from the gallery using only the GPS its camera saved in it.
- Offline mode: never sends the position to a map or address service.
- Attributes for the Google Maps key, map type, timer, camera, branding, file name, stamp fields, stamp position and size, date format, 12 or 24-hour clock, language, image format (JPEG, WebP, PNG), quality and EXIF on or off.
- Theming through CSS variables for the camera and for the stamp drawn on the photo, plus CSS parts.
- Events for each stamped photo, save, errors, settings and timer changes.

### JavaScript API
- `GeoTagger` (headless core), `Camera`, `LocationWatcher`, address resolvers for OpenStreetMap, Google and the offline India Post list, `loadMap`, `renderStamp`, `encodeImage` and EXIF helpers.
- TypeScript types.

### Framework wrappers
- `terrastamp/react` and `terrastamp/vue` components.

### App and project
- The GitHub Pages app is built on the element, with settings for a caption, saved places, a Google key and offline mode.
- Playground page to try every setting and copy HTML, React or Vue code.
- README, contributing guide, code of conduct, security policy, unit tests and CI.
