# Contributing to Geo Tagger

Thanks for helping. This project is small on purpose: plain JavaScript modules, no dependencies and no build step, so anyone can open a file, change it and see the result.

## The one rule

Locations and times must come from the device at the moment of capture, or from the GPS already saved inside a photo file by the camera that took it. Changes that let someone type, paste, drag or otherwise choose the coordinates or time printed on a photo will be closed, however they are framed. Saved places only change the printed address, never the coordinates, time or EXIF tags, and must be recorded from a live fix. Geofences may be typed or loaded from a file, because they are rules about where photos are allowed; they must never supply or change a photo's position.

## Getting started

Fork the repository, clone your fork and run:

```sh
npm start   # http://localhost:8080 serves the app; examples/ has the demos
npm test    # unit tests with Node's built-in runner (Node 18+)
```

Browsers allow the camera and location on `localhost`. To test on a phone you need HTTPS: turn on GitHub Pages for your fork (Settings, Pages, deploy from the main branch) or use a tunnel. `examples/stamp-preview.html` lets you work on the stamp's look on a laptop with sample values.

## Where things live

`src/exif.js` reads and writes EXIF, `src/time.js` formats times, `src/geolocation.js` watches the device position, `src/address.js` turns a position into an address, `src/map.js` fetches or draws the map, `src/stamp.js` draws the stamp and encodes the JPEG, `src/geofence.js` checks fences, `src/track.js` records routes, `src/coords.js` formats positions, `src/export.js` writes GeoJSON, CSV, GPX and KML, `src/queue.js` stores photos until they are uploaded, `src/geotagger.js` ties those together without any UI, and `src/element.js` is the `<geo-tagger>` camera. `index.html` is the app built on the element. Keep `exif.js`, `time.js`, `geofence.js`, `track.js`, `coords.js`, `export.js` and the lookup helpers in `address.js` free of DOM code so they stay testable in Node.

## Pull requests

Open an issue first for anything larger than a fix, so we can agree on the approach. Keep each pull request to one change, add or update tests for anything in the pure modules, run `npm test`, and try the app on a real phone if you touched the camera, location or stamp. Describe what a user sees before and after. If you change the public API (element attributes, events, options or exports), update `README.md` and `src/index.d.ts` in the same pull request.

Code style: two-space indents, semicolons, single quotes, `const` by default, small functions, and comments that say why rather than what. User-facing text should be plain and short and say what to do next.

## Adding an address or map provider

Address providers are resolvers: objects with `name`, `offline` and an async `resolve(lat, lon)` returning `{ title, line }` or `null`. Add one in `src/address.js` and make it opt-in. Map providers go in `src/map.js`. Any provider that needs a key must take it from the caller's options; never ship or commit a key. Respect each service's usage policy and attribution.

## Reporting bugs

Use the bug report template. Say which phone, browser and version you used, what you expected and what happened. Please don't post photos that show where someone lives.

## Licence

By contributing you agree that your work is licensed under the Apache License 2.0, as described in section 5 of the [LICENSE](LICENSE).
