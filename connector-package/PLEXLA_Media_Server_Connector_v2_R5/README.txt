PLEXLA Media Server Connector v2 R5
Sinistero Electric Vehicle Tools

WHAT THIS IS
  A protected local connection between PLEXLA and Plex Media Server on this
  Media PC. It is not a replacement for Plex and does not move or alter media.

R1 CORRECTIONS (retained)
  - Protected ACLs are applied and verified BEFORE the Plex token is written.
  - ACL failure stops installation; no startup task is registered.
  - Initial media access is a UUID allowlist by default; "all" requires explicit
    confirmation. Empty access denies everyone.
  - Local-only installation does not require a domain, Cloudflare or port
    forwarding. Remote activation is a separate later phase.
  - Node.js 26 is supported; no npm dependencies are required.
  - Installer status distinguishes local readiness from remote activation.

R2/R3 CHANGES (STAGE 03.4)
  - Secure TMDB official-trailer discovery. The key is read only from the
    protected config.json (tmdbApiKey) or the TMDB_API_KEY environment
    variable; it is never sent to the browser or written to logs.
  - Trailer failures are classified (tmdb-auth, tmdb-rate-limited, network,
    connector-unavailable) instead of being reported as "no trailer".
  - Cached "not configured" results are revalidated after a key is added.
  - /local/status reports trailerSources {plex, tmdb, youtubeDataApi}.

R5 CHANGES (STAGE 03.5)
  - Authenticated GET /plex/availability?key=<ratingKey> checks whether the
    item's media part files exist on the Media PC and returns available /
    partial / unavailable / unknown without exposing paths.

R4 CHANGES (STAGE 03.4-R2)
  - Management option 7 reads the ZIP path with delayed expansion, so paths with
    spaces, quotes or drag-and-drop work correctly.
  - The updater verifies the RUNNING connector version against VERSION.txt and
    reports Plex upstream separately (an offline Plex is not an update failure).
  - Rollback restores the backup and deletes files that were not present before.
  - The connector tolerates a UTF-8 BOM in config.json.
  - Removing the YouTube key now requires explicit confirmation.

INSTALL (ON THE MEDIA PC)
  1. Copy PLEXLA_Media_Server_Connector_v2_R5.zip to the Media PC.
  2. Extract to C:\PLEXLA-Setup-R5 (do not mix with the old C:\PLEXLA-Setup).
     Upgrading an existing install: back up C:\Program Files\PLEXLA\Connector
     and C:\ProgramData\PLEXLA first, then replace Connector\server.js and
     Connector\package.json and restart the service.
  3. Verify SHA-256, then run Setup\SetupLauncher.cmd.
  4. Choose local installation.
  5. Enter the owner SEVT UUID(s) from Supabase Authentication -> Users.
  6. Enter the Plex token with hidden input.
  7. The installer verifies protected storage, starts the connector and checks
     local Plex and library access.

PATHS
  Program files:  C:\Program Files\PLEXLA\Connector
  Configuration:  C:\ProgramData\PLEXLA\config.json
  Credential:     C:\ProgramData\PLEXLA\token.txt (Administrators/SYSTEM only)
  Logs:           C:\ProgramData\PLEXLA\logs\connector.log

SECURITY
  - Binds to 127.0.0.1 only.
  - Every media request requires a verified SEVT Supabase token.
  - Only an explicit UUID allowlist (or confirmed "all") may use media.
  - Read-only Plex paths only; the token never reaches the browser.
  - Never send token.txt or config.json to anyone.

UNINSTALL
  Management\Manage.cmd -> option 8. Plex and media files are not touched.
