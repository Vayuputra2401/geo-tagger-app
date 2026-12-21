# Changelog

All notable changes to this project are written down here. Versions follow [semantic versioning](https://semver.org/): a patch release fixes bugs, a minor release adds features without breaking anything, and a major release may change the API.

## Unreleased

### Fixed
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
