# PLEXLA Bridge v2 — Deployment

Zero-dependency Node process (Node >= 18). It proxies only read-only media endpoints to one designated Plex server and verifies every SEVT Supabase token server-side.

## 1. Files

| File | Purpose |
|---|---|
| `server.js` | Bridge v2 |
| `package.json` | Manifest (`npm start`, Node >= 18, no dependencies) |
| `.env.example` | Environment template (no secrets) |
| `token.txt` | Plex administrator token, created locally, never committed |

## 2. Configure

Set the variables from `.env.example` in the process environment. Keep `token.txt` beside `server.js` unless the service manager injects `PLEX_TOKEN`.

`MEDIA_ACCESS=all` authorizes every authenticated SEVT account. Otherwise set a comma-separated list of SEVT user UUIDs. An empty value denies everyone except none — do not leave it blank.

## 3. Start

```powershell
cd C:\Plexla\bridge
node server.js
```

Expected: `PLEXLA bridge v2 listening on :4000`.

For a persistent service, register `node C:\Plexla\bridge\server.js` with NSSM or Task Scheduler, set the same environment variables on the service, and set the working directory to the bridge folder.

## 4. Health check

```powershell
curl.exe -H "Authorization: Bearer <signed-in-user-jwt>" http://127.0.0.1:4000/health
```

- `200 {"ok":true,"upstream":"online"}` — bridge and Plex reachable.
- `200 {"ok":false,"upstream":"offline"}` — bridge up, Plex down (PLEXLA shows amber/red, not authentication failure).
- `401` — missing/expired/invalid Supabase token.

Never paste a real JWT or the Plex token into a report or chat.

## 5. Backup before upgrade

```powershell
Copy-Item C:\Plexla\bridge C:\Plexla\bridge.backup-$(Get-Date -Format yyyyMMdd-HHmm) -Recurse
```

Keep the old `server.js`, `token.txt` and service configuration. The existing tunnel/reverse proxy does not need to change.

## 6. Rollback

Stop v2, restore the backup folder, restart the previous service. Bridge v1 ignores the new bearer header; PLEXLA remains usable for browsing and falls back to local media state, and the connection indicator shows **Connection unverified** rather than a false green.

## 7. Security boundaries

- The Plex administrator token never leaves this process.
- Only the allowlisted read-only media paths are proxied; arbitrary hosts, `/system`, refresh and write operations are rejected.
- CORS is restricted to `SEVT_ORIGIN`.
- Tokens are verified against Supabase; a decoded token is never trusted on its own.
