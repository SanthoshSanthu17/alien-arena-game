# Alien Arena as an app

The game is an installable web app (PWA). Once installed it has its own home-screen icon, opens full screen with no browser bars, and works offline.

## Install on Android
1. Open the Render link in Chrome and wait a few seconds. The home screen label changes from ONLINE to OFFLINE READY when everything is saved on the device.
2. Settings → INSTALL APP, or Chrome menu (⋮) → Install app / Add to Home screen.
3. Close the browser tab and launch Alien Arena from the home screen.

On iPhone use Safari → Share → Add to Home Screen.

## Updates
After you deploy a new version, the app picks it up the next time it is fully closed (swipe it away) and opened again. A running match is never reloaded mid-game.

## Offline
The game, fonts, and all 52 character images are saved on first visit (about 4 MB). Online duels still need a connection. The intro video is not saved; the intro skips itself when offline.

## Character art
Images are WebP (`public/characters/<slug>.webp`). After adding or replacing art run `python3 scripts/measure-artwork.py` (needs `pip install pillow`).

## Publishing to Google Play later
1. Keep the Render site (or a custom domain) on HTTPS. Google Play needs the installable web app already working.
2. Package it with PWABuilder (pwabuilder.com, paste the site URL) or Bubblewrap. Both produce an Android App Bundle that opens the site as a Trusted Web Activity.
3. Add `public/.well-known/assetlinks.json` with the signing key fingerprint the tool gives you, so the app opens without a browser bar.
4. Create a Google Play developer account (one-time fee), upload the bundle, fill in the store listing and content rating.
5. Before publishing, replace the Ben 10 characters and artwork with original ones. Using licensed characters is the most common reason for rejection or removal.
