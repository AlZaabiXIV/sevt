# S3XY Hub — Tesla App Launcher

A browser-based app platform for a Tesla. It runs as a normal website and is opened in the car's built-in browser (bookmarked there for one-tap access). Apps are added by extending `apps.json` — no native installs, which Tesla does not support.

Built for a 2024 Model 3 Highland (US spec, salvage/offline from Tesla servers). The in-car browser still works over Wi-Fi (phone hotspot or home network); the S3XY Knob/Commander is unaffected by and unrelated to running these web apps.

## Structure

- `index.html` — the launcher: reads `apps.json` and renders big touch tiles
- `apps.json` — the app manifest; add an entry here to add an app to the launcher
- `src/main.js` — launcher logic (falls back to a built-in app list if `apps.json` can't be fetched)
- `apps/dashboard.html` — Drive Dashboard: live GPS speed (km/h / mph toggle), heading, position, altitude, accuracy
- `apps/weather.html` — Weather: current conditions + 12-hour strip from Open-Meteo (no API key)

## Adding an app

Add an entry to `apps.json`:

```json
{
  "id": "myapp",
  "name": "My App",
  "desc": "What it does",
  "url": "apps/myapp.html",
  "svg": "<circle cx='12' cy='12' r='9'/><path d='M12 7v10'/>"
}
```

`svg` is the inner markup of a 24×24 stroke icon (stroke-based, `fill:none`). Drop the app's HTML in `apps/` and redeploy.

## Debug mode

Both apps accept manual coordinates so they can be tested outside the car:

- `apps/dashboard.html?lat=25.4052&lon=55.5136&speed=17.9&heading=137&alt=35`
- `apps/weather.html?lat=25.2048&lon=55.2708`

`speed` is metres/second (as reported by GPS).

## In the car

1. Connect the car to Wi-Fi (phone hotspot or home Wi-Fi).
2. Open the browser, go to the published URL (bookmark it).
3. The first time an app needs GPS, allow location when the browser asks.

## Techniques

- Plain HTML/CSS/JS, no build step; ES5-safe syntax so older in-car Chromium builds can run it
- Hex colors instead of `oklch()` for the same reason (older in-car browsers may predate OKLCH support)
- Geolocation via `navigator.geolocation.watchPosition` with a computed-speed fallback when the browser doesn't report `coords.speed`
- Weather data from Open-Meteo's public API (no key); tolerates both old and new response field names
- Unit preference persisted in `localStorage`
- Fonts: Chakra Petch (display) + IBM Plex Sans (body) via Google Fonts, with system fallbacks if offline
