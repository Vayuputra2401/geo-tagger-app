# geo-tagger-app
a open source geo tagger app for people who need it

## Geo stamp camera

A single-page phone camera that stamps each photo with the phone's live GPS position and the time it was taken, in the style of GPS map camera apps.

- Location comes only from the browser's geolocation at the moment of capture, or from the GPS already saved inside a photo file. Coordinates can't be typed or edited.
- The stamp shows a map thumbnail of the spot with a red pin (OpenStreetMap; a simple drawn map if tiles can't load), the nearest locality and PIN code, latitude and longitude, and the date and time with the GMT offset. An optional company caption can be added; it is saved only in the phone's browser.
- The saved JPEG carries EXIF GPS (latitude, longitude, altitude, accuracy, GPS time) and DateTimeOriginal with the time zone offset.

Addresses: Google Maps (through the Maps JavaScript API Geocoder) when the key you paste into the app allows it, otherwise OpenStreetMap Nominatim (© OpenStreetMap contributors), otherwise the India Post office directory (open government data) bundled in `geo/`. Saved places: name a spot and its address while standing there; photos taken within about 100 m use that address. Map: Google Static Maps with your key, otherwise OpenStreetMap tiles. Your Google Maps key is pasted into the app's Google Maps key box and kept only in that phone's browser storage; nothing key-related is stored in this repo. Restrict the key to this site's address and to the Maps Static, Maps JavaScript and Geocoding APIs.

The Switch camera button flips between the back and front cameras. The saved JPEG also carries ImageDescription (address and coordinates), DateTime, DateTimeDigitized, all three OffsetTime tags, ExifVersion, pixel size and orientation.

The Timer button next to it cycles through off, 3 seconds and 10 seconds, so you can prop the phone up and step into the photo. A large countdown shows on the viewfinder with a short beep each second, and tapping the shutter again cancels it. The location and time are read at the moment the photo is taken, after the countdown.

Open the GitHub Pages address on your phone over HTTPS and allow camera and location access.
