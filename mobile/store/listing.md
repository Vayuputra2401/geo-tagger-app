# Store listing

Working text for App Store Connect and Google Play Console.

| Field | Text |
| --- | --- |
| Name (30) | Terrastamp: GPS Photo Stamp |
| Subtitle, App Store (30) | Location and time on photos |
| Short description, Play (80) | Stamp photos with your GPS position, address, map and time. No account needed. |
| Keywords, App Store (100) | gps,camera,geotag,timestamp,location,photo,stamp,map,address,site,survey,geofence,coordinates |
| Category | Photo & Video (App Store), Photography (Play) |

## Description

Terrastamp takes photos with your position, address, a small map and the time printed on them.

- The position comes from your phone's GPS at the moment you take the photo. You can't type one in or import old photos.
- Detects mock locations and refuses the photo when it finds one.
- Set up areas such as a site or a warehouse. Each stamp says whether you were inside, and you can refuse photos taken outside.
- See your photos on a map, and export positions as CSV, KML, GPX or GeoJSON.
- Offline mode never sends your position to a map or address service. Offline addresses cover India.
- No account, no ads and no tracking. Your photos stay on your phone.

Mock location detection uses the checks built into your phone. It can't catch every method on a rooted or jailbroken phone.

Don't call the app tamper-proof, certified or legal evidence anywhere in the listing. It isn't.

## Privacy answers

- **App Store privacy label:** we receive no data, so "Data Not Collected" is the likely answer. Map requests go straight from the phone to OpenStreetMap, so read Apple's definition of third-party partners before you confirm it.
- **Play Data safety:** the app sends approximate or precise location off the device for app functionality (address lookup and map images). It is not used for ads or tracking. Declare it, and say it is processed for app functionality only.
- **Privacy policy URL:** `store/privacy.html`, once this folder is on `main` and GitHub Pages has published it: <https://vayuputra2401.github.io/geo-tagger-app/mobile/store/privacy.html>

## Note for App Review

Take a photo on a real device outdoors or near a window. Simulated locations are refused on purpose, so the shutter stays off in the iOS Simulator and with Xcode's location simulation.
