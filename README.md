# Sinistero Electric Vehicle Tools (SEVT)

A browser-based app platform for Tesla cars — built for a 2024 Model 3 Highland (US spec).

SEVT runs as a website opened in the car's built-in browser. Tesla does not allow native app installs, so everything here is a web app that the car's browser loads over Wi-Fi (phone hotspot or home network).

## Live site

**https://chuqndannc4lm.kimi.page** — open this in the Tesla browser (or any device) to use SEVT.

## Structure

- `website/` — the in-car website (launcher + apps)
  - `index.html` — the app launcher; reads `apps.json` to render the tile grid
  - `apps.json` — app manifest (add an entry + an HTML file to add an app)
  - `src/main.js` — launcher logic
  - `apps/` — the apps: Drive Dashboard (GPS), Weather, and Plexer (Plex media streaming)
- `plexer/` — the Plexer Bridge (Node proxy that talks to a local Plex Media Server)
  - `bridge/server.js` — proxy + token holder (run on the media PC)
  - `SETUP.md` — how to run the bridge + Cloudflare Tunnel on the media PC

## Publishing

The `website/` folder is a static site. It is published to a public URL (Kimix static hosting) so the car can open it. The source stays private in this repo; the deployed site is separate from this repo's visibility.

## Notes

- `plexer/bridge/token.txt` is intentionally **not** in this repo (it's your Plex token — a secret). Create it locally next to `server.js`.
- `website/apps/hls.min.js` is a vendored copy of hls.js (for HLS transcoded playback in Chromium browsers).
