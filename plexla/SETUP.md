# Plexla — Media PC Setup (permanent, 24/7)

Plexla streams your home Plex library to the Tesla / phone / laptop. It has two parts:

1. **Bridge** (`server.js`) — runs next to Plex, holds your token, adds browser headers, proxies video (incl. transcoding). No dependencies beyond Node.js.
2. **Cloudflare Tunnel** (`cloudflared`) — gives the bridge a public HTTPS address with no router changes.

The Plexla web app itself is already published at `https://alzaabixiv.github.io/sevt/apps/plexla.html` (tile inside S3XY Hub).

## One-time setup on the media PC (the PC running Plex)

### 1. Copy the bridge

Copy this whole `bridge` folder to the media PC, e.g. `C:\Plexla\bridge`. It must contain `server.js` and `token.txt` (already includes your Plex token — keep it private).

### 2. Install Node.js (if not already installed)

Download the LTS installer: https://nodejs.org/ — install, then verify:

```powershell
node --version
```

### 3. Run the bridge

Open PowerShell in `C:\Plexla\bridge` and run:

```powershell
$env:PLEX_URL = "http://localhost:32400"
node server.js
```

You should see: `[bridge] token = set`.

To make it survive reboots, run it as a scheduled task or use a tool like NSSM — simplest is a scheduled task that runs `node server.js` with `PLEX_URL=http://localhost:32400` at startup.

### 4. Install and run Cloudflare Tunnel

Download `cloudflared.exe` (one file) and put it in `C:\Plexla`:

```powershell
curl -o C:\Plexla\cloudflared.exe https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe
```

Quick tunnel (no account, URL changes if the process restarts):

```powershell
C:\Plexla\cloudflared.exe tunnel --url http://localhost:4000 --no-autoupdate
```

Copy the `https://….trycloudflare.com` URL it prints.

### 5. Point Plexla at the new URL

- Open Plexla on any device → **Settings** (gear) → paste the tunnel URL → **Save**.
- Or tell me the URL and I'll bake it in as the default and republish, so no per-device setup is needed.

## Stable URL (optional, recommended)

The quick tunnel URL changes on restart. For a fixed URL, create a free Cloudflare account, then a **named tunnel** (`cloudflared tunnel create plexla`, `cloudflared tunnel route dns plexla <yourdomain>`, run with `cloudflared tunnel run plexla`). Tell me the final URL and I'll make it the default.

## Files

- `bridge/server.js` — proxy + token holder (run on media PC)
- `bridge/token.txt` — your Plex token (secret; never share)

---

## Bridge v2 — authenticated multi-user deployment (Revision 01.9 Gate A)

Bridge v1 forwarded a single administrator token to every caller. Bridge v2 keeps the token server-side but **requires a valid Supabase access token** on every media/health request, verifies it with the project anon key, optionally enforces a user allowlist, and proxies only a read-only media allowlist.

### Required environment (PowerShell example)

```powershell
$env:PLEX_URL="http://192.168.0.165:32400"
$env:PLEX_TOKEN="<plex admin token — never commit>"
$env:SUPABASE_URL="https://hambdrilihbarknynxic.supabase.co"
$env:SUPABASE_ANON="<public anon key>"
$env:SEVT_ORIGIN="https://alzaabixiv.github.io"
# Optional: comma-separated SEVT user UUIDs; default "all" = any registered SEVT user
$env:MEDIA_ACCESS="all"
node server.js
```

`token.txt` may still hold the Plex token instead of `PLEX_TOKEN`. Never place the token, service-role key or `.env` in `website/` or any GitHub Pages asset.

### Health endpoint

`GET /health` requires `Authorization: Bearer <supabase access token>` and returns:

```json
{ "ok": true, "upstream": "online", "latencyMs": 42, "auth": "ok", "bridge": "ok" }
```

`upstream` is `offline` when Plex itself is down even if the bridge process is running. No token is returned.

### Database

Apply `supabase/migrations/0003_media_state.sql` after `0002_account_sync.sql`. It adds `public.media_state` with RLS restricted to `auth.uid() = user_id`, a composite primary key `(user_id, server_id, rating_key)`, recent-play and watched indexes, and grants for authenticated users.

### Owner history import (one-time, non-destructive)

Run `plexla/scripts/import-owner-history.mjs` locally with `PLEX_URL`, `PLEX_TOKEN`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `SEVT_USER_ID` and optionally `DRY_RUN=1`. It imports only the owner's viewCount/viewOffset into that one SEVT account and never deletes Plex data. Subsequent activity in the original Plex app does not automatically synchronize back (no bidirectional claim).

### Cloudflare Tunnel

Keep the existing tunnel pointing at the bridge port. The tunnel URL is public, but unauthenticated requests now receive 401 and non-allowlisted paths 403.
