# Rollback — SEVT Speech Server

No existing PLEXLA/Plex/Caddy artefact is overwritten by this package.

1. **MEDIA PC — PowerShell (Administrator)**: stop and remove the service

```powershell
nssm stop SEVTSpeech
nssm remove SEVTSpeech confirm
```

2. Remove the Caddy `speech` route and reload Caddy (`caddy reload`), restoring the previous Caddyfile from your backup.
3. Delete `C:\SEVT\speech-server` and the downloaded model folder.
4. **MAIN PC — Browser**: Settings → AI → Speech Recognition Engine → Native or Automatic; untick remote consent.
5. No database, Supabase, Plex, Connector or media data is affected; no rollback is required for them.
