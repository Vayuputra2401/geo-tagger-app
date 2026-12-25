# Geo Tagger

A free, open-source GPS map camera that runs in the browser. Every photo is stamped with the phone's live position, the street address, a small map with a pin and the time it was taken, and the saved JPEG carries matching EXIF GPS and time tags. Use it as an app, drop it into your own site with one script tag, or build your own interface on top of its small JavaScript API. It also has geofences, so photos can be limited to a site, plus route recording, an upload queue for places with no signal, and exports to GeoJSON, CSV, GPX and KML. The package is called **terrastamp** on npm.

**Try it on your phone:** https://vayuputra2401.github.io/geo-tagger-app/

**Try every setting and copy the code:** https://vayuputra2401.github.io/geo-tagger-app/playground.html

It needs HTTPS and permission for the camera and location. Add it to your home screen and it opens like an installed app.

## Honest by design

The position and time come only from the device at the moment the photo is taken, or from the GPS that a camera app saved inside a photo file. Neither the app nor the `<geo-tagger>` element has any way to type, paste or edit a photo's coordinates. A [geofence](#geofences) only says where photos are allowed; it never changes the position on them. That is the point of the project, so pull requests that add manual or spoofed locations to the app or the element won't be accepted.

## Privacy

Photos never leave the device unless you share or upload them. To print an address and draw the map, the coordinates are sent to OpenStreetMap's Nominatim and tile servers, or to Google if you add your own key. Turn on offline mode (the `offline` attribute, or Offline mode in the app's settings) and nothing is sent anywhere: the stamp then uses the bundled India Post office list for an address inside India and draws a simple map. If a site uses the [upload queue](#upload-when-theres-no-signal), its photos wait in that browser's storage until they are sent. Settings, saved places and any Google key live in the browser's local storage on that device only.

## Use it on your own site

### How the package works

Geo Tagger is plain JavaScript files with no dependencies and no build step. It is published on npm as [terrastamp](https://www.npmjs.com/package/terrastamp), so a web page can load it through the free jsDelivr CDN without installing anything. Two lines give your page the whole camera: one loads the code, the other places the camera.

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/terrastamp@1/src/element.js"></script>

<geo-tagger style="height: 100vh"></geo-tagger>
```

That is all a visitor needs to open the camera, take a geo-stamped photo and save or share it. If your page wants the photos too, for example to upload them to your server, listen for the `geotag-stamped` event. Each one hands you the finished JPEG and what was printed on it.

```html
<script type="module">
  const cam = document.querySelector('geo-tagger');
  cam.caption = [{ text: 'Block C, foundation pour', style: 'title' }, { text: 'Inspector: A. Rao' }];
  cam.addEventListener('geotag-stamped', (e) => {
    const { blob, fileName, facts, place } = e.detail; // the JPEG, its name, lat/lon/time, the address
    const body = new FormData();
    body.append('photo', blob, fileName);
    fetch('/api/photos', { method: 'POST', body }); // your own endpoint
  });
</script>
```

If you'd rather draw your own buttons, skip the element and use the JavaScript API: `import { GeoTagger, Camera } from 'https://cdn.jsdelivr.net/npm/terrastamp@1/src/index.js'`, start a `Camera` on your own `<video>`, and call `await tagger.stampFrame(await camera.grab())` to get the same result. See [Build your own interface](#build-your-own-interface) below and `examples/` for working pages.

A few things to know today:

The package is named terrastamp, but the camera tag is still `<geo-tagger>`. With a bundler, install it with `npm install terrastamp` and `import 'terrastamp/element'`.

`terrastamp@1` follows the newest 1.x release. Pin an exact version such as `terrastamp@1.0.0` for a site that shouldn't change under you. To try changes merged since the last release, load `https://cdn.jsdelivr.net/gh/Vayuputra2401/geo-tagger-app@main/src/element.js` instead; jsDelivr caches `@main` for up to a day.

The page needs HTTPS (or `localhost` while developing), because browsers only allow the camera and location on secure pages.

### Element attributes

| Attribute | What it does |
| --- | --- |
| `google-maps-key` | Your own Google Maps key, for Google satellite maps and addresses. Without it, OpenStreetMap is used. |
| `map-type` | Google only: `hybrid` (default), `satellite`, `roadmap` or `terrain`. |
| `offline` | Never send the position to a map or address service. |
| `timer` | Self-timer in whole seconds, `0` (off) to `60`. People set it on a dial from the timer button. |
| `facing` | `environment` (back camera, default) or `user` (front). |
| `no-upload` | Hide the button that stamps a photo from the gallery using its saved GPS. |
| `no-share` | Hide the Share button. |
| `settings-button` | Show a gear button that fires `geotag-settings`, so your page can open its own settings. |
| `no-branding` | Leave out the small badge and footer line. |
| `branding-label`, `branding-footer` | Your own badge text and footer line. |
| `file-suffix` | End of the saved file name, `geotag` by default (`20261221_150405_geotag.jpg`). |
| `stamp-fields` | Which parts the stamp shows, comma-separated: `caption`, `title`, `address`, `coords`, `accuracy`, `fence`, `time`, `note`, `map`, `branding`. All by default. |
| `stamp-position` | `bottom` (default) or `top`. |
| `stamp-scale` | Size of the stamp, `0.5` to `2`; `1` by default. |
| `date-format` | `dmy` (default, 21/12/2026), `mdy` (12/21/2026) or `ymd` (2026-12-21). |
| `clock` | `12` (default) or `24`. |
| `lang` | Language for addresses and the weekday, such as `hi`, `bn`, `fr` or `ja`. The camera's own buttons stay in English for now. |
| `format` | `jpeg` (default), `webp` or `png`. Only JPEG carries EXIF tags. |
| `quality` | JPEG or WebP quality, `0.1` to `1`; `0.92` by default. |
| `no-exif` | Write no EXIF tags (GPS, time) into the file. The stamp is still drawn. |
| `coord-format` | How coordinates are printed: `decimal` (default), `dms` (degrees, minutes, seconds) or `plus` (Plus Code). Separate with commas to print several, such as `decimal,plus`. |
| `fence-mode` | `record` (default) notes which fence a photo was in. `require` refuses photos taken outside every fence. |
| `fence-dwell` | Seconds inside a fence before a `dwell` event. Off by default. |
| `max-accuracy` | Refuse photos when GPS is vaguer than this many metres. No limit by default. |
| `hash` | Add the file's SHA-256 to the result as `sha256`. |

Set these as JavaScript properties: `caption` (lines printed above the address, each `{ text, style: 'title' | 'body' }`), `note` (a line under the time), `places` (saved places, see below), `fences` (see [Geofences](#geofences)), `branding` (`{ show, label, footer, color }`) and `options` (any `GeoTagger` option below).

Methods: `start()`, `stop()`, `capture()`, `stampFile(file)`, `restamp()`, `retake()`, `download()` and `share()`.

Events, all bubbling: `geotag-stamped` (detail is the result, with `blob`, `fileName`, `facts`, `place`), `geotag-download` (cancel it with `preventDefault()` to handle saving yourself), `geotag-error`, `geotag-settings`, `geotag-timerchange` and `geotag-fence` (entering, leaving or staying in a fence).

### Geofences

A fence is an area on the map: a circle with a radius in metres, or a polygon. Give the camera a list of them and every photo records whether it was taken inside.

```html
<geo-tagger fence-mode="require" max-accuracy="50" fence-dwell="300" style="height: 100vh"></geo-tagger>

<script type="module">
  const cam = document.querySelector('geo-tagger');
  cam.fences = [
    { id: 'c', name: 'Block C', lat: 12.9716, lon: 77.5946, radius: 100 },
    { id: 'yard', name: 'Yard', polygon: [{ lat: 12.970, lon: 77.590 }, { lat: 12.970, lon: 77.592 }, { lat: 12.972, lon: 77.591 }] }
  ];
  cam.addEventListener('geotag-stamped', (e) => console.log(e.detail.facts.fence));
  // { inside: true, id: 'c', name: 'Block C', distance: 62.4, certain: true, insideIds: ['c'] }
  cam.addEventListener('geotag-fence', (e) => console.log(e.detail.type, e.detail.fence.name)); // enter, exit or dwell
</script>
```

The camera shows "Inside Block C" or "120 m from Block C" while you aim, and the same line is printed on the stamp. Leave `fence` out of `stamp-fields` to keep it off the photo. A list you already have as GeoJSON works too: `cam.fences = fencesFromGeoJSON(data)`, where a `Point` needs a `radius` property.

`distance` is metres to the fence's edge. `certain` is `false` when the edge is closer than the GPS accuracy, so the phone could really be on the other side.

With `fence-mode="require"`, a photo outside every fence is refused before its position is sent to any map or address service, and `geotag-error` carries an `OutsideFenceError`. If no fences are set, every photo is refused. To allow for GPS drift, make the fence bigger or set `cam.options = { fenceTolerance: 20 }` (metres). A photo refused for `max-accuracy` gives a `LowAccuracyError`. Both rules also cover photos from the gallery, but many camera apps don't save an accuracy, and those pass the accuracy rule. Add `no-upload` to accept live photos only.

Three limits to plan around:

- **It works only while the page is open.** Browsers have no background location, so a web page can't notice someone arriving with their phone locked. That needs a native app.
- **It is not proof on its own.** Someone determined can fake their phone's location or change code running in their own browser. Check the uploaded photo's position on your server, where `checkFences` also runs under Node, and treat the result as evidence rather than a guarantee.
- **Phone GPS is often 5 to 30 m out**, and worse indoors. Fences under about 50 m will turn away people who are really there.

To use fences without the camera, attach a monitor to a location watcher:

```js
import { LocationWatcher, GeofenceMonitor } from 'terrastamp';

const monitor = new GeofenceMonitor(new LocationWatcher(), { fences, dwellMs: 5 * 60 * 1000 });
monitor.addEventListener('enter', (e) => console.log('Arrived at', e.detail.fence.name));
monitor.addEventListener('exit', (e) => console.log('Left', e.detail.fence.name));
monitor.start();
```

It changes its mind only when a fix is clearly past the edge or three in a row agree, so a jittery signal doesn't fire a stream of events. Fixes vaguer than 100 m are ignored (`maxAccuracy`), so on a laptop without GPS it may never report anything.

### Theming

Restyle the camera and the stamp with CSS, no fork needed. Set these custom properties on the element or any parent:

| Property | What it styles |
| --- | --- |
| `--gt-accent`, `--gt-accent-ink` | The main button (Open camera, Save) and active controls, and the text on it. |
| `--gt-bg`, `--gt-chrome` | Around the viewfinder, and the top and bottom bars. |
| `--gt-ink`, `--gt-soft`, `--gt-line` | Main text, secondary text, divider lines. |
| `--gt-ok`, `--gt-warn`, `--gt-bad` | GPS quality colours and error text. |
| `--gt-font`, `--gt-radius` | The camera's typeface and the element's corner radius. |
| `--gt-font-display`, `--gt-title-weight` | Typeface and weight of the camera's large text, such as the first screen's heading. |
| `--gt-stamp-panel` | Background of the stamp's text panel, any CSS colour (use `rgba` for see-through). |
| `--gt-stamp-ink`, `--gt-stamp-muted` | Stamp text, and caption lines and divider. |
| `--gt-stamp-badge` | Colour of the small badge on the stamp. |
| `--gt-stamp-font` | Typeface drawn on the photo. Make sure the page has loaded it. |

```css
geo-tagger {
  --gt-accent: #2563eb;
  --gt-accent-ink: #fff;
  --gt-stamp-panel: rgba(255, 255, 255, 0.8);
  --gt-stamp-ink: #111;
}
geo-tagger::part(shutter) { border-color: #2563eb; }
```

For deeper changes, these CSS parts are exposed: `top-bar`, `gps`, `viewport`, `intro`, `panel`, `status`, `fence`, `timer-dial`, `details`, `shutter`, `start-button` and `download-button`. The element loads no web fonts; it uses Archivo when the page provides it and falls back to Helvetica or Arial.

### React and Vue

Both wrappers ship with the package and need a bundler (Vite, Next.js, Nuxt and so on). Every attribute is a camelCase prop, and events are callbacks.

```jsx
import { GeoTagger } from 'terrastamp/react';

<GeoTagger
  offline
  timer={3}
  stampFields="title,address,coords,time,map"
  caption={[{ text: 'Block C', style: 'title' }]}
  style={{ height: '100vh' }}
  onStamped={(r) => upload(r.blob, r.fileName)}
/>
```

Fences work the same way: pass `fences` and `fenceMode`, and listen with `onFence` in React or `@fence` in Vue.

```vue
<script setup>
import { GeoTagger } from 'terrastamp/vue';
</script>

<template>
  <GeoTagger offline :timer="3" clock="24" style="height: 100vh" @stamped="(r) => upload(r.blob, r.fileName)" />
</template>
```

React 17 or later and Vue 3 are optional peer dependencies: install whichever you use. TypeScript types are included for the element, the API and both wrappers. The [playground](https://vayuputra2401.github.io/geo-tagger-app/playground.html) writes these snippets for whatever settings you pick.

In Next.js and Nuxt you can import the wrappers in pages rendered on the server; the camera appears once the page loads in the browser. In the Next.js App Router, put your event handlers in a component marked `'use client'`.

### Build your own interface

Everything the element does is available as plain ES modules.

```js
import { GeoTagger, Camera } from 'terrastamp';

const tagger = new GeoTagger({ googleMapsKey: '', offline: false, time: { hour12: false } });
const camera = new Camera(document.querySelector('video'));

tagger.location.start();
await camera.start();

const result = await tagger.stampFrame(await camera.grab());
// result.blob is a JPEG with the stamp drawn on and EXIF GPS written in
```

`GeoTagger` options: `googleMapsKey`, `mapType`, `tileUrl` and `tileAttribution` (your own tile server), `indiaPost` and `indiaPostBaseUrl` (the offline India Post fallback), `resolvers` (replace address lookup entirely), `offline`, `places`, `caption`, `note`, `branding`, `font`, `time` (`{ hour12, dateOrder: 'dmy' | 'mdy' | 'ymd' }`), `goodAccuracy` and `sharpenMs` (how sharp a GPS fix to wait for, and for how long), `quality`, `fileSuffix`, `software`, `coordFormat`, `fences`, `fenceMode`, `fenceTolerance`, `maxAccuracy` and `hash`.

The lower-level pieces are exported too: `LocationWatcher`, `lookupAddress` with `osmResolver`, `googleResolver` and `indiaPostResolver`, `loadMap`, `renderStamp`, `encodeJpeg`, and the EXIF helpers `readExif`, `photoFacts`, `buildExif`, `insertExif` and `gpsFromFix`. TypeScript types ship with the package. See `examples/` for an embedded page, a page with its own buttons, a geofenced camera with route and exports, an offline upload queue, and a stamp design preview.

### Upload when there's no signal

`UploadQueue` stores each photo on the device first, then sends it to your server. With no connection the photo waits, survives a reload or a closed page, and goes out when the signal returns. It is deleted from the device only after your server answers with a success status.

```js
import { UploadQueue } from 'terrastamp';

const queue = new UploadQueue({
  url: '/api/photos',
  headers: async () => ({ Authorization: `Bearer ${await getToken()}` }) // optional
});
queue.addEventListener('change', (e) => { badge.textContent = `${e.detail.waiting} waiting`; });
queue.addEventListener('rejected', (e) => console.warn(e.detail.item.fileName, e.detail.error.message));
queue.start();

cam.addEventListener('geotag-stamped', async (e) => {
  try { await queue.add(e.detail, { jobId: 42 }); } // the second argument is anything you want to send along
  catch (err) { alert('This photo could not be stored. Tap Save to keep it.'); } // a full phone, for example
});
```

Each photo is a `multipart/form-data` POST with three fields: `photo` (the file), `id`, and `details` (JSON with `facts`, `place`, `fileName`, `sha256`, and your own `data`). To send it another way, such as to S3 or Supabase, pass `upload: async (item, { signal }) => { ... }` instead of `url`. `item.blob` is the photo; throw an error to try again later. Pass `signal` on to `fetch` so an upload that hangs is cancelled after two minutes (`timeoutMs`).

| What happens | What the queue does |
| --- | --- |
| No connection, a timeout, or status 401, 408, 425, 429 or 5xx | Keeps the photo waiting. Tries again after 5 seconds, then waits longer each time, up to 5 minutes, and at once when the connection returns. |
| Any other error status, or an error with `permanent: true` | Fires `rejected`, sets the photo aside and carries on with the next one. `retry()` sends it again. |

`list()`, `file(id)`, `counts()`, `remove(id)`, `retry()`, `flush()` and `stop()` are there for building your own screen. Items from `list()` also work with the exports below.

Things to know:

- **Your server may get the same photo twice**, if the connection drops after it saved the photo but before the answer arrived. Use `id` to ignore repeats, and to name stored files: two photos taken in the same second share a `fileName`.
- **Sending needs the page open.** Photos stay stored while it is closed and go out the next time someone opens it.
- **Browser storage isn't a backup.** Clearing site data deletes waiting photos, and Safari may do so after 7 days without a visit unless the site is on the home screen. Call `navigator.storage.persist()` to ask the browser to keep them.
- **Opening the page with no signal needs a service worker** that caches your site. The queue stores photos, not the page.
- **On shared devices**, give each signed-in user their own `name`, such as `name: 'user-17'`, so one person's photos aren't sent under another's login.

### Record a route

`TrackRecorder` keeps the path the device travels, with distance, time and speed. It skips vague fixes, the small wobble of a phone standing still, and impossible jumps.

```js
import { TrackRecorder, formatDistance } from 'terrastamp';

const track = new TrackRecorder(cam.location); // or tagger.location, or a new LocationWatcher()
track.addEventListener('point', () => {
  console.log(formatDistance(track.distance), (track.averageSpeed * 3.6).toFixed(1), 'km/h');
});
track.start();   // pause() stops adding points; start() again carries on in a new segment
```

`track.points` holds the points, `distance` is in metres, `duration` in milliseconds, and `averageSpeed` and `maxSpeed` in metres a second. Like fences, it records only while the page is open and the screen is on. Points live in memory, so save them yourself if they must survive a reload.

### Export photos and routes

```js
import { toGeoJSON, toCSV, toGPX, toKML } from 'terrastamp';

toGeoJSON(photos, { track: track.points }); // an object, for Leaflet, Mapbox, QGIS or PostGIS
toCSV(photos);                              // text, one row per photo
toGPX(photos, { track: track.points });     // text, for GPS apps
toKML(photos, { track: track.points });     // text, for Google Earth and My Maps
```

`photos` is a list of results from `geotag-stamped` or `stampFrame()`. Each photo carries its file name, time, position, accuracy, address, fence and hash. GPX and KML hold only the parts their formats have a place for.

### Smaller helpers

| Function | What it gives you |
| --- | --- |
| `formatDms(lat, lon)` | `12°58'17.8"N 77°35'40.4"E` |
| `plusCode(lat, lon)` | A 10-digit Plus Code such as `8FVC2222+22`. It works offline. |
| `mapLinks(lat, lon)` | Links that open the spot: `{ google, apple, osm, geo }`. |
| `distanceMetres(lat1, lon1, lat2, lon2)`, `bearingDegrees(...)` | Distance and compass direction between two positions. |
| `pathDistance(points)`, `formatDistance(metres)` | Length of a path, and text such as `1.2 km`. |
| `checkFences(fences, lat, lon, accuracy)`, `fenceDistance(fence, lat, lon)` | Check one position without a monitor. |
| `sha256Hex(blob)` | A file's SHA-256 as hex. |

With the `hash` option on, send `sha256` to your server with the photo. Anyone holding the file later can hash it again to see whether it changed since you stored that value. A hash doesn't show who took the photo or that its location is real.

### Saved places

A saved place is a name and an address recorded while standing at the spot. A photo taken within about 100 m prints that address instead of the looked-up one, which helps where map addresses are vague. The coordinates, time and EXIF tags still come from the live GPS. Pass them as `[{ name, addr, lat, lon }]`, with `lat` and `lon` taken from a real fix (the app uses `location.capture()` for this).

### Google Maps keys

A key used in a web page is visible to anyone who opens the page, so never commit one to a repository. Restrict it in Google Cloud to your site's address and to the Maps Static, Maps JavaScript and Geocoding APIs, and set a daily quota. The app stores a key only in the browser where it was pasted.

### Map and address services

OpenStreetMap's public servers are run by volunteers and have usage policies for [tiles](https://operations.osmfoundation.org/policies/tiles/) and for [Nominatim](https://operations.osmfoundation.org/policies/nominatim/), at most one address lookup a second. For a busy site, point `tileUrl` at your own or a commercial tile service and pass your own resolver.

## Releasing (maintainers)

Releases follow [semantic versioning](https://semver.org/) and are listed in [CHANGELOG.md](CHANGELOG.md). **Merging a new version number into `main` publishes it to npm straight away**, so test on a real phone first. npm never lets a version number be used twice.

1. In your pull request, update the version in `package.json` and add an entry for it to the changelog, with a heading such as `## 1.2.0 (2027-01-15)`.
2. Merge to `main`. The **Publish to npm** workflow runs the tests, publishes the version and creates the GitHub release with the changelog entry as its notes.

Merges that leave the version alone publish nothing. If the workflow fails, fix the cause and run it again from the Actions tab.

Publishing uses npm trusted publishing, so no npm token or repository secret is needed and every version carries provenance. On npmjs.com, terrastamp lists GitHub Actions with this repository and the workflow `publish.yml` as its trusted publisher. If the workflow file is renamed, update that setting too. npm can take a few minutes to show a new version after the workflow finishes.

## Run it locally

```sh
git clone https://github.com/Vayuputra2401/geo-tagger-app.git
cd geo-tagger-app
npm start        # serves the folder at http://localhost:8080
npm test         # unit tests, Node 18 or later
```

There is nothing to install and no build step. Browsers allow the camera and location on `localhost`. To try it on a phone, open it over HTTPS, for example through your fork's GitHub Pages or a tunnel.

## Project layout

`index.html` is the app; it uses the element and adds a settings sheet for the caption, saved places, the Google key and offline mode. `playground.html` is the settings playground. `src/` is the package: `element.js` (the camera element), `react.js` and `vue.js` (the wrappers), `geotagger.js` (the headless core), `geolocation.js`, `camera.js`, `address.js`, `map.js`, `stamp.js`, `exif.js`, `time.js`, `geofence.js`, `track.js` (route recording), `coords.js` (coordinate formats and links), `export.js`, `hash.js` and `queue.js` (uploads). `geo/` holds the India Post office directory split into map cells for the offline fallback, as JSON and as `.js` copies that bundlers can follow (`npm run build:geo` rewrites the copies). `test/` has the unit tests, and `examples/` the demos.

## Contributing

Bug reports, ideas and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first; it explains how to run the project, what we look for in a pull request, and the one rule about locations. Please follow the [code of conduct](CODE_OF_CONDUCT.md).

## Licence and data

Code under the [Apache License 2.0](LICENSE). Map data © OpenStreetMap contributors (ODbL). Post office locations from India Post, published on the Open Government Data Platform India under the Government Open Data License – India. See [NOTICE](NOTICE).
