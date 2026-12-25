# Terrastamp app

The iPhone and Android app, built with Expo (React Native) on the published [`terrastamp`](https://www.npmjs.com/package/terrastamp) package. It lives in this repository but is not part of the npm package.

## Run it

```bash
cd mobile
npm install
npx expo start
```

Scan the QR code with a real phone. If Expo Go doesn't support this Expo version yet, make a test build (below).

The iOS Simulator only has simulated positions, so the app refuses photos there. To work on other parts of the app, start it with `EXPO_PUBLIC_ALLOW_MOCK=1 npx expo start`. Store builds ignore this setting.

```bash
npm test            # location guard and map maths
npm run typecheck
```

## How it works

- `src/utils/location-guard.ts` decides whether a position may be used. It refuses mock locations, impossible jumps, old positions and positions whose time doesn't match the phone's clock.
- `src/hooks/use-capture.ts` takes the photo. It asks the phone for the position again together with the picture and checks that one, so an earlier check is never enough.
- `src/components/stamper/` draws the stamp with terrastamp's own code in a small hidden web view, because it needs a browser canvas. The web view gets data only: no network, camera or location.
- Addresses come from the phone's own service, with the package's India Post list as the offline fallback.

### What the mock location check can and can't do

It relies on what the phone reports: `Location.isMock` on Android and `isSimulatedBySoftware` on iOS. This catches ordinary fake GPS apps. Someone with a rooted or jailbroken phone, or a changed copy of the app, can hide a fake position. If photos must stand up to that, they also need checking on a server with Play Integrity and App Attest, which this app does not have.

## Before you publish

1. **App id.** `io.github.vayuputra2401.terrastamp` in `app.json` can't change after the first upload. Change it now if you want another.
2. **Map tiles.** The app uses OpenStreetMap's free tile server, which is for light use and can block busy apps. For many users, set `TILE_URL` in `src/utils/tiles.ts` to a paid or your own server.
3. **Privacy policy.** `store/privacy.html` must be online: merge this folder into `main`, or host it elsewhere and change `PRIVACY_URL` in `src/screens/settings.tsx`.
4. **Listing.** Text and privacy answers are in `store/listing.md`.

## Build and submit

You need an [Expo account](https://expo.dev), an Apple Developer account and a Google Play developer account.

```bash
npx eas-cli@latest login
npx eas-cli@latest init                                    # once
npx eas-cli@latest build --profile preview -p android      # an APK to test on your phone
npx eas-cli@latest build --profile production -p all
npx eas-cli@latest submit -p ios
npx eas-cli@latest submit -p android                       # upload the first Android build by hand in Play Console
```

## Design

The shapes follow the owner's GitHub profile README and portfolio: 2 px outlines, hard offset shadows under anything you can press, Instrument Serif for headings and place names, and Geist for the rest. The colours come from wayfinding signs, based on the MIT-licensed Wayfind theme in [Hallmark](https://github.com/Nutlope/hallmark): cool grey and blue-black, cobalt for areas and actions, amber for your position. Colours and fonts are in `src/theme.ts`, and the shared parts are in `src/components/ui.tsx`. The fonts are bundled with the app and are under the SIL Open Font License.
