# PLEXLA Media Server Connector - Changelog

## 2.2.5 R7 - 2026-12-09

- **Transcode session ownership.** The connector tracks the session identifier
  it last proxied for each media path and releases that upstream session before
  a new `start.m3u8`. A server with a single transcode slot can no longer refuse
  a same-title replay because the closed session still holds the slot.
- Exposes `/plex/video/:/transcode/universal/stop?session=...` for explicit
  client-side release; the frontend now waits for the release before starting a
  new stream.
- Reproduced against a stateful stub Plex with one slot: A plays, A replays and
  is refused with a new identifier, B plays, A plays again. With this release
  the refusal no longer occurs.


## 2.2.4 R6 - 2026-12-08

- **Media Availability System completed.** `/plex/availability` no longer uses
  synchronous `fs.existsSync` per part. Checks are asynchronous, limited to four
  concurrent probes with a four-second timeout each, so a sleeping external
  drive or an offline network share cannot block the Node.js event loop.
- **Version and part grouping.** Availability is computed per media version and
  per part. A version is complete only when every mandatory part is confirmed
  readable, so an incomplete multipart version is never reported as available.
- **Alternative versions.** One complete version plus one missing version now
  reports `available` with reason `available-alternative-version` instead of
  degrading the whole title.
- **Accurate state classification.** `metadata-unavailable`,
  `no-media-versions`, `all-versions-missing`, `no-complete-version`,
  `storage-timeout`, `storage-unverified` and `connector-error` are distinct.
  Permission denial is reported as `permission-denied`, not deleted.
- **No path disclosure.** Responses carry a coarse source label (drive letter or
  share name) and part states only; absolute media paths are never returned.
- **Bounded caching.** A 30-second per-ratingKey cache with request coalescing
  prevents repeated poster checks from multiplying storage reads.
- **Honest semantics.** A readable file is reported as file availability, not a
  guarantee that Plex can stream or transcode it.

## 2.2.2 R4 - 2026-12-07

- **Management option 7 fixed.** The ZIP path is read with delayed expansion, so
  paths containing spaces, surrounding quotes and drag-and-drop input work.
- **Expected-version verification.** The updater compares the running
  `/local/status` version with the package VERSION.txt; a mismatch rolls back.
- **Plex upstream classification.** An offline Plex upstream is reported as a
  warning after a successful connector update, not as an update failure.
- **Complete rollback.** Files introduced by the failed package are removed
  before the backup is restored and health is re-verified.
- **BOM tolerance.** The connector strips a UTF-8 BOM before JSON.parse.
- **Credential removal confirmation.** Removing the YouTube key now requires
  explicit confirmation, matching TMDB.
- **Manifest completeness.** The updater requires the runtime files and verifies
  that every packaged file is covered by SHA256SUMS.txt.
- Connector engine remains 2.2.2 with TMDB discovery and classified errors.


## 2.2.1 R3 - 2026-12-07

- **Packaging defect corrected:** `Connector/trailer-match.js` is now included;
  R2 omitted it, so the packaged connector could not start. The updater now
  rejects any package whose runtime modules are incomplete.
- **Windows PowerShell 5.1 compatibility:** `Set-TrailerKeys.ps1` no longer uses
  `ConvertFrom-Json -AsHashtable`. Configuration is converted through a
  compatible recursive helper, preserving every unrelated key.
- **UTF-8 handling:** configuration is read BOM-tolerantly and written as UTF-8
  without BOM, validated before and after the atomic replacement, with a
  timestamped backup beside the file.
- **SecureString cleanup:** the BSTR pointer is retained and released once in a
  `finally` block; plaintext references are cleared after use.
- **Provider status:** `Status.ps1` reports TMDB/YouTube configured state, live
  validation state and whether the running connector has loaded each key.
- **Provider test:** new `Management/Test-Providers.ps1` (menu option 10)
  distinguishes not-configured, invalid, valid, rate-limited, network and
  provider failure without printing the credential.
- **Safe updates:** preflight verifies checksums, package structure, required
  runtime files, version compatibility and Node availability; backup, health
  verification and automatic rollback were added.
- **Documentation:** outdated R1 manual replaced by the R3 installation manual.
- Connector engine remains 2.2.1 with TMDB discovery, classified trailer errors
  and configuration-aware negative-cache revalidation.

## 2.0.1 R1 - 2026-12-02

- Credential protection corrected: ACLs are applied and verified before the
  Plex token is written. `Set-PlexlaAcl` now uses .NET ACL objects, checks
  inheritance, verifies SYSTEM/Administrators and rejects Everyone, Users and
  Authenticated Users. Failure throws and stops installation.
- Config no longer writes the token before protection; empty token/config files
  are protected first, then written and re-verified.
- Media access defaults to a UUID allowlist. `all` requires explicit ALL
  confirmation; missing/empty access denies everyone in the connector runtime.
- Local-only installation mode added. No domain, Cloudflare, tunnel or router
  change is required; remote activation is a separate status.
- Installer completion reports actual Node compatibility, credential protection,
  connector, local Plex, library access and startup states. Any failed essential
  check exits non-zero and refuses to claim success.
- Node.js 26 compatibility documented and exercised; no npm dependencies.
- InspectOnly now reports package version, integrity, Node compatibility and
  protected-storage status without writing anything.
- Status and Diagnostics report protected-storage verification; diagnostics stay
  sanitized.
- Package renamed to PLEXLA_Media_Server_Connector_v2_R1.

## 2.0.0 - 2026-12-02

- New dedicated Windows connector for the Media PC. Replaces the retired
  unauthenticated Bridge v1 that ran on the Main PC.
- Config loader reads `%ProgramData%\PLEXLA\config.json`; environment variables
  override. `.env` files are not auto-loaded.
- Loopback bind by default; configurable port and bind.
- Supabase token verification with SHA-256 cache keys and bounded cache.
- `MEDIA_ACCESS` supports `all` or a comma-separated UUID allowlist; empty
  allowlist denies access.
- Narrow read-only Plex allowlist; removed the previous broad `/:/` rule and
  `/identity` proxy.
- Browser headers are filtered; only Accept, Range and cache validators are
  forwarded. Authorization, cookies, origin and referer are never forwarded.
- Plex token is stripped from same-origin redirects.
- Added `/local/status` protected by a local management key for Status and
  Diagnostics; it is not CORS-enabled.
- Added version, graceful shutdown and clearer startup diagnostics.
- Guided PowerShell installer with system inspection, elevation, Node.js
  detection/installation, port checks, protected configuration, scheduled task
  at boot, and local Plex verification.
- Management scripts: Status, Start, Stop, Restart, Diagnostics, Update,
  Uninstall, Manage menu.
- Diagnostics export is sanitized and contains no tokens.
- Update validates SHA256SUMS, backs up, and restores on failure.
- Uninstall removes only PLEXLA components and preserves Plex and media.
- Owner-history dry-run wrapper added; real import requires explicit `IMPORT`.
- Documented Cloudflare CDN restriction on video for Free/Pro/Business plans;
  remote video transport requires an eligible plan or a compliant alternative.
