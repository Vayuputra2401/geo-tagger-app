# Geo Tagger

A free, open-source GPS map camera that runs in the browser. Every photo is stamped with the phone's live position, the street address, a small map with a pin and the time it was taken, and the saved JPEG carries matching EXIF GPS and time tags. Use it as an app, drop it into your own site with one script tag, or build your own interface on top of its small JavaScript API.

**Try it on your phone:** https://vayuputra2401.github.io/geo-tagger-app/

It needs HTTPS and permission for the camera and location. Add it to your home screen and it opens like an installed app.

## Honest by design

The position and time come only from the device at the moment the photo is taken, or from the GPS that a camera app saved inside a photo file. Neither the app nor the `<geo-tagger>` element has any way to type, paste or edit coordinates. That is the point of the project, so pull requests that add manual or spoofed locations to the app or the element won't be accepted.

## Privacy

Photos never leave the device unless you share or upload them. To print an address and draw the map, the coordinates are sent to OpenStreetMap's Nominatim and tile servers, or to Google if you add your own key. Turn on offline mode (the `offline` attribute, or Offline mode in the app's settings) and nothing is sent anywhere: the stamp then uses the bundled India Post office list for an address inside India and draws a simple map. Settings, saved places and any Google key live in the browser's local storage on that device only.

## Use it on your own site

### How the package works

Geo Tagger is plain JavaScript files with no dependencies and no build step, so a web page can load it straight from this GitHub repository through the free jsDelivr CDN. Two lines give your page the whole camera: one loads the code, the other places the camera.

```html
<script type="module" src="https://cdn.jsdelivr.net/gh/Vayuputra2401/geo-tagger-app@main/src/element.js"></script>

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

If you'd rather draw your own buttons, skip the element and use the JavaScript API: `import { GeoTagger, Camera } from 'https://cdn.jsdelivr.net/gh/Vayuputra2401/geo-tagger-app@main/src/index.js'`, start a `Camera` on your own `<video>`, and call `await tagger.stampFrame(await camera.grab())` to get the same result. See [Build your own interface](#build-your-own-interface) below and `examples/` for working pages.

A few things to know today:

The package is not on npm yet, so `npm install geo-tagger` doesn't work. Use the jsDelivr lines above until it is published; after that, `https://cdn.jsdelivr.net/npm/geo-tagger/src/element.js` or `npm install geo-tagger` with `import 'geo-tagger/element'` will work too.

jsDelivr caches `@main` for up to a day, so a page may not see the newest changes at once. For a site that shouldn't change under you, replace `@main` with a release tag or a commit hash.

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

Set these as JavaScript properties: `caption` (lines printed above the address, each `{ text, style: 'title' | 'body' }`), `note` (a line under the time), `places` (saved places, see below), `branding` (`{ show, label, footer, color }`) and `options` (any `GeoTagger` option below).

Methods: `start()`, `stop()`, `capture()`, `stampFile(file)`, `restamp()`, `retake()`, `download()` and `share()`.

Events, all bubbling: `geotag-stamped` (detail is the result, with `blob`, `fileName`, `facts`, `place`), `geotag-download` (cancel it with `preventDefault()` to handle saving yourself), `geotag-error`, `geotag-settings` and `geotag-timerchange`.

Restyle it with CSS custom properties on the element: `--gt-accent` (the main button), `--gt-accent-ink`, `--gt-bg` (around the viewfinder), `--gt-chrome` (the top and bottom bars), `--gt-ink`, `--gt-soft`, `--gt-line`, `--gt-font` and `--gt-radius`. The top bar, viewport, intro, bottom panel, start button and save button are exposed as CSS parts (`top-bar`, `viewport`, `intro`, `panel`, `start-button`, `download-button`). The element loads no web fonts; it uses Archivo when the page provides it and falls back to Helvetica or Arial.

### Build your own interface

Everything the element does is available as plain ES modules.

```js
import { GeoTagger, Camera } from 'geo-tagger';

const tagger = new GeoTagger({ googleMapsKey: '', offline: false, time: { hour12: false } });
const camera = new Camera(document.querySelector('video'));

tagger.location.start();
await camera.start();

const result = await tagger.stampFrame(await camera.grab());
// result.blob is a JPEG with the stamp drawn on and EXIF GPS written in
```

`GeoTagger` options: `googleMapsKey`, `mapType`, `tileUrl` and `tileAttribution` (your own tile server), `indiaPost` and `indiaPostBaseUrl` (the offline India Post fallback), `resolvers` (replace address lookup entirely), `offline`, `places`, `caption`, `note`, `branding`, `font`, `time` (`{ hour12, dateOrder: 'dmy' | 'mdy' | 'ymd' }`), `goodAccuracy` and `sharpenMs` (how sharp a GPS fix to wait for, and for how long), `quality`, `fileSuffix` and `software`.

The lower-level pieces are exported too: `LocationWatcher`, `lookupAddress` with `osmResolver`, `googleResolver` and `indiaPostResolver`, `loadMap`, `renderStamp`, `encodeJpeg`, and the EXIF helpers `readExif`, `photoFacts`, `buildExif`, `insertExif` and `gpsFromFix`. TypeScript types ship with the package. See `examples/` for an embedded page, a page with its own buttons, and a stamp design preview.

### Saved places

A saved place is a name and an address recorded while standing at the spot. A photo taken within about 100 m prints that address instead of the looked-up one, which helps where map addresses are vague. The coordinates, time and EXIF tags still come from the live GPS. Pass them as `[{ name, addr, lat, lon }]`, with `lat` and `lon` taken from a real fix (the app uses `location.capture()` for this).

### Google Maps keys

A key used in a web page is visible to anyone who opens the page, so never commit one to a repository. Restrict it in Google Cloud to your site's address and to the Maps Static, Maps JavaScript and Geocoding APIs, and set a daily quota. The app stores a key only in the browser where it was pasted.

### Map and address services

OpenStreetMap's public servers are run by volunteers and have usage policies for [tiles](https://operations.osmfoundation.org/policies/tiles/) and for [Nominatim](https://operations.osmfoundation.org/policies/nominatim/), at most one address lookup a second. For a busy site, point `tileUrl` at your own or a commercial tile service and pass your own resolver.

## Run it locally

```sh
git clone https://github.com/Vayuputra2401/geo-tagger-app.git
cd geo-tagger-app
npm start        # serves the folder at http://localhost:8080
npm test         # unit tests, Node 18 or later
```

There is nothing to install and no build step. Browsers allow the camera and location on `localhost`. To try it on a phone, open it over HTTPS, for example through your fork's GitHub Pages or a tunnel.

## Project layout

`index.html` is the app; it uses the element and adds a settings sheet for the caption, saved places, the Google key and offline mode. `src/` is the package: `element.js` (the camera element), `geotagger.js` (the headless core), `geolocation.js`, `camera.js`, `address.js`, `map.js`, `stamp.js`, `exif.js` and `time.js`. `geo/` holds the India Post office directory split into map cells for the offline fallback. `test/` has the unit tests, and `examples/` the demos.

## Contributing

Bug reports, ideas and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first; it explains how to run the project, what we look for in a pull request, and the one rule about locations. Please follow the [code of conduct](CODE_OF_CONDUCT.md).

## Licence and data

Code under the [Apache License 2.0](LICENSE). Map data © OpenStreetMap contributors (ODbL). Post office locations from India Post, published on the Open Government Data Platform India under the Government Open Data License – India. See [NOTICE](NOTICE).
