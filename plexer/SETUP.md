# Plexer — Media PC Setup (permanent, 24/7)

Plexer streams your home Plex library to the Tesla / phone / laptop. It has two parts:

1. **Bridge** (`server.js`) — runs next to Plex, holds your token, adds browser headers, proxies video (incl. transcoding). No dependencies beyond Node.js.
2. **Cloudflare Tunnel** (`cloudflared`) — gives the bridge a public HTTPS address with no router changes.

The Plexer web app itself is already published at `https://chuqndannc4lm.kimi.page/apps/plexer.html` (tile inside S3XY Hub).

## One-time setup on the media PC (the PC running Plex)

### 1. Copy the bridge

Copy this whole `bridge` folder to the media PC, e.g. `C:\Plexer\bridge`. It must contain `server.js` and `token.txt` (already includes your Plex token — keep it private).

### 2. Install Node.js (if not already installed)

Download the LTS installer: https://nodejs.org/ — install, then verify:

```powershell
node --version
```

### 3. Run the bridge

Open PowerShell in `C:\Plexer\bridge` and run:

```powershell
$env:PLEX_URL = "http://localhost:32400"
node server.js
```

You should see: `[bridge] token = set`.

To make it survive reboots, run it as a scheduled task or use a tool like NSSM — simplest is a scheduled task that runs `node server.js` with `PLEX_URL=http://localhost:32400` at startup.

### 4. Install and run Cloudflare Tunnel

Download `cloudflared.exe` (one file) and put it in `C:\Plexer`:

```powershell
curl -o C:\Plexer\cloudflared.exe https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe
```

Quick tunnel (no account, URL changes if the process restarts):

```powershell
C:\Plexer\cloudflared.exe tunnel --url http://localhost:4000 --no-autoupdate
```

Copy the `https://….trycloudflare.com` URL it prints.

### 5. Point Plexer at the new URL

- Open Plexer on any device → **Settings** (gear) → paste the tunnel URL → **Save**.
- Or tell me the URL and I'll bake it in as the default and republish, so no per-device setup is needed.

## Stable URL (optional, recommended)

The quick tunnel URL changes on restart. For a fixed URL, create a free Cloudflare account, then a **named tunnel** (`cloudflared tunnel create plexer`, `cloudflared tunnel route dns plexer <yourdomain>`, run with `cloudflared tunnel run plexer`). Tell me the final URL and I'll make it the default.

## Files

- `bridge/server.js` — proxy + token holder (run on media PC)
- `bridge/token.txt` — your Plex token (secret; never share)
