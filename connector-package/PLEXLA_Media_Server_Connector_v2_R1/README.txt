PLEXLA Media Server Connector v2 R1
Sinistero Electric Vehicle Tools

WHAT THIS IS
  A protected local connection between PLEXLA and Plex Media Server on this
  Media PC. It is not a replacement for Plex and does not move or alter media.

R1 CORRECTIONS
  - Protected ACLs are applied and verified BEFORE the Plex token is written.
  - ACL failure stops installation; no startup task is registered.
  - Initial media access is a UUID allowlist by default; "all" requires explicit
    confirmation. Empty access denies everyone.
  - Local-only installation does not require a domain, Cloudflare or port
    forwarding. Remote activation is a separate later phase.
  - Node.js 26 is supported; no npm dependencies are required.
  - Installer status distinguishes local readiness from remote activation.

INSTALL (ON THE MEDIA PC)
  1. Copy PLEXLA_Media_Server_Connector_v2_R1.zip to the Media PC.
  2. Extract to C:\PLEXLA-Setup-R1 (do not mix with the old C:\PLEXLA-Setup).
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
