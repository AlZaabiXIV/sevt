# Rollback — SEVT Speech Server v2.0.0

Nothing in this package overwrites Plex, PLEXLA, Caddy certificates or the existing site routes.

1. **MEDIA PC — PowerShell (Administrator)**
```powershell
cd C:\SEVT\speech-server
.\uninstall.ps1
```
2. Remove the `handle /speech/*` block from the Caddyfile, validate, then reload/restart Caddy.
3. Delete `C:\SEVT\speech-server` (includes .venv and models) if desired.
4. **MAIN PC — Browser**: Settings → AI → engine Native/Automatic; untick remote consent.
5. No Supabase, Plex, Connector or media rollback is required.
