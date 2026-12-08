# PLEXLA Media Server Connector v2 R4 — Installation and Management Manual

**Target device: Media PC.** This manual applies to PLEXLA Media Server Connector v2 R4 (connector 2.2.2).

---

## 1. What this package is

A protected, read-only local link between PLEXLA and Plex Media Server on the Media PC. It does not replace Plex, does not move or modify media, and never exposes the Plex administrator token or the TMDB key to the browser.

## 2. Prerequisites

- Windows 10 or Windows 11 (the bundled scripts run in Windows PowerShell 5.1).
- Node.js 18 or newer (tested with Node.js 26), `node.exe` on PATH or in `C:\Program Files\nodejs`.
- Plex Media Server running on the same machine (default `http://127.0.0.1:32400`).
- Administrator rights for installation and management.
- The owner's SEVT user UUID(s) (Supabase → Authentication → Users).
- The Plex administrator token (`X-Plex-Token`).
- Optional: a personal, non-commercial TMDB API key.

## 3. Package contents

```
PLEXLA_Media_Server_Connector_v2_R3\
  Connector\        server.js, package.json, trailer-match.js
  Configuration\    .env.example, config.schema.json, Caddyfile.example
  Documentation\    this manual, DEPLOY.md, TRANSPORT_DECISION.md
  Management\       Start/Stop/Restart/Status/Diagnostics/Update,
                    Set-TrailerKeys.ps1, Test-Providers.ps1, Manage.cmd
  Migration\        owner-history dry run
  Setup\            SetupLauncher.cmd, Install.ps1, Configure.ps1, Cloudflare.ps1
  README.txt, VERSION.txt, SHA256SUMS.txt
```

`Connector\trailer-match.js` is a required runtime module. A package without it is invalid and is rejected by the updater.

## 4. Fresh installation

1. Copy `PLEXLA_Media_Server_Connector_v2_R4.zip` to the **Media PC**.
2. Extract to `C:\PLEXLA-Setup-R4` (do not mix with older setup folders).
3. Verify integrity:
   ```powershell
   Get-FileHash .\PLEXLA_Media_Server_Connector_v2_R4.zip -Algorithm SHA256
   ```
   Compare with the checksum published beside the ZIP.
4. Run `Setup\SetupLauncher.cmd` and choose local installation.
5. Enter the owner SEVT UUID(s).
6. Enter the Plex token (hidden input).
7. The installer applies protected ACLs, starts the connector and checks local Plex access.

Program files: `C:\Program Files\PLEXLA\Connector`
Configuration: `C:\ProgramData\PLEXLA\config.json`
Token: `C:\ProgramData\PLEXLA\token.txt`

## 5. Updating an existing installation

Use `Management\Manage.cmd` → **7. Update from package ZIP**, or:
```powershell
Management\Update.ps1 -PackageZip .\PLEXLA_Media_Server_Connector_v2_R4.zip
```
The updater performs this order:

0. Accepts paths containing spaces and surrounding quotes (option 7).

1. Extract and verify `SHA256SUMS.txt`.
2. Verify `server.js`, `package.json` and `trailer-match.js` exist.
3. Reject a package older than the installed version.
4. Back up the current installation and configuration.
5. Stop the connector.
6. Merge the new files.
7. Start the connector and wait for a healthy `/local/status`.
8. Verify the running version equals the version declared in the package.
9. Report Plex upstream separately; an already-offline Plex is not treated as an update failure.
10. If the health check or version verification fails, restore the backup, remove files the backup did not contain, and verify that the previous version is healthy again.

The existing installation stays untouched if preflight fails.

## 6. Management menu

Run `Management\Manage.cmd`:

1. Status
2. Start
3. Stop
4. Restart
5. Diagnostics
6. Configure
7. Update from package ZIP (accepts a quoted path or a dragged file)
8. Uninstall
9. Set TMDB / YouTube trailer keys (private)
10. Test trailer providers (live authentication)

## 7. Private TMDB configuration

1. Open option **9**.
2. Paste the key (input is hidden). Press Enter to keep the current key.
3. Type `REMOVE` and confirm with `YES` to delete a stored key.
4. The file is validated and written atomically as UTF-8 **without** a BOM; a timestamped backup of the previous configuration is kept beside it.
5. Restart the connector (`Management\Restart.ps1`).

The key is stored only in the protected `C:\ProgramData\PLEXLA\config.json` as `tmdbApiKey`, or in the `TMDB_API_KEY` environment variable. It is masked in every status screen.

## 8. Optional YouTube Data API key

Same workflow as TMDB. This key only enables the direct YouTube search tier. TMDB-associated YouTube trailers play without it.

## 9. Provider authentication test

`Management\Test-Providers.ps1` (menu option 10) performs a real authenticated request and reports:

- `NOT-CONFIGURED` — no key stored.
- `VALID` — provider accepted the key.
- `INVALID` — provider rejected the key.
- `RATE-LIMITED` — provider asked to slow down.
- `NETWORK` — provider could not be reached.
- `PROVIDER-ERROR` — provider returned an unexpected status.

**Configured is not the same as validated.** Only `VALID` means the key works.

## 10. Reading Status

`Management\Status.ps1` reports:

- Installation and runtime modules (`server.js`, `package.json`, `trailer-match.js`).
- Node.js version.
- Scheduled task state and process.
- Configuration and protected storage.
- Connector version, endpoint and uptime.
- Plex upstream and latency.
- TMDB and YouTube configuration and live validation.
- Whether the connector currently has each key loaded (restart required after configuring).

## 11. Restart

```powershell
Management\Restart.ps1
```
Only the connector service is restarted. Plex Media Server is not modified.

## 12. Failure recovery and rollback

- If the connector does not start, run `Management\Status.ps1` and read `C:\ProgramData\PLEXLA\logs\connector.log`.
- The updater restores the previous version automatically when the health check fails.
- Manual rollback: stop the connector, copy the folder from `C:\ProgramData\PLEXLA\backups\connector-<timestamp>` over `C:\Program Files\PLEXLA\Connector`, restore the matching `config-<timestamp>.json`, then start.
- Never delete `C:\ProgramData\PLEXLA` unless the owner intends to remove all credentials.

## 13. Troubleshooting

| Symptom | Check |
|---|---|
| `Required runtime file missing: Connector\trailer-match.js` | Use the complete R3 ZIP; do not copy files individually. |
| `Set-TrailerKeys.ps1` fails on `-AsHashtable` | You are running an older package; R3 supports Windows PowerShell 5.1. |
| Status shows TMDB `NOT-CONFIGURED` | Run option 9, then restart. |
| Status shows TMDB `INVALID` | Generate a current key in the owner's TMDB account. |
| TMDB `VALID` but PLEXLA says not configured | Restart the connector; check `TMDB loaded by connector: YES`. |
| Connector unreachable | `Get-ScheduledTask \PLEXLA\Connector`, then `Management\Restart.ps1`. |
| Plex upstream offline | Start Plex Media Server; the connector is not the cause. |

## 14. Security boundaries

- The Plex token never leaves the connector process.
- The TMDB key is used server-side only.
- Only read-only Plex endpoints are proxied.
- CORS is restricted to the SEVT origin.
- SEVT tokens are verified against Supabase.
- Configuration and token files are ACL-protected (Administrators + SYSTEM).
