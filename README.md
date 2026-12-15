# geo-tagger-app
a open source geo tagger app for people who need it

## Geo stamp camera

A single-page phone camera that stamps each photo with the phone's live GPS position and the time it was taken, in the style of GPS map camera apps.

- Location comes only from the browser's geolocation at the moment of capture, or from the GPS already saved inside a photo file. Coordinates can't be typed or edited.
- The stamp shows a map thumbnail of the spot with a red pin (OpenStreetMap; a simple drawn map if tiles can't load), the nearest locality and PIN code, latitude and longitude, and the date and time with the GMT offset. An optional company caption can be added; it is saved only in the phone's browser.
- The saved JPEG carries EXIF GPS (latitude, longitude, altitude, accuracy, GPS time) and DateTimeOriginal with the time zone offset.

Place names: India Post office directory (open government data), bundled in `geo/`. Map tiles: © OpenStreetMap contributors. To use Google maps instead, paste your own Maps Static API key into `maps-key.js` (restrict it to this site and the Maps Static API).

The Switch camera button flips between the back and front cameras. The saved JPEG also carries ImageDescription (address and coordinates), DateTime, DateTimeDigitized, all three OffsetTime tags, ExifVersion, pixel size and orientation.

Open the GitHub Pages address on your phone over HTTPS and allow camera and location access.
