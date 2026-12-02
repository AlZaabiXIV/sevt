PLEXLA Media Server Connector v2
Sinistero Electric Vehicle Tools

WHAT THIS IS
  A protected connection between SEVT/PLEXLA and the Plex Media Server on this
  Media PC. It is not a replacement for Plex and it does not move or alter media.

INSTALL (ON THE MEDIA PC)
  1. Copy PLEXLA_Media_Server_Connector_v2.zip to the Media PC.
  2. Extract it.
  3. Open Setup and double-click SetupLauncher.cmd.
  4. Follow the wizard. It checks the system, configures Plex and Supabase,
     installs a Windows scheduled task at boot, and verifies local Plex access.
  5. Configure the named Cloudflare Tunnel when you have a domain and tunnel
     token. See Documentation\PLEXLA_Media_Server_Connector_v2_Installation_Manual.pdf.

LAYOUT
  Setup\        Install.ps1, Configure.ps1, Cloudflare.ps1, SetupLauncher.cmd
  Connector\    server.js, package.json (Node 18+, no npm dependencies)
  Management\   Status, Start, Stop, Restart, Diagnostics, Update, Uninstall
  Configuration\.env.example, config.schema.json
  Migration\    import-owner-history.mjs and dry-run wrapper
  Documentation\ installation manual, DEPLOY.md, CHANGELOG.md

DATA
  Program files:  C:\Program Files\PLEXLA\Connector
  Configuration:  C:\ProgramData\PLEXLA\config.json
  Credential:     C:\ProgramData\PLEXLA\token.txt (Administrators/SYSTEM only)
  Logs:           C:\ProgramData\PLEXLA\logs\connector.log

SECURITY
  - Binds to 127.0.0.1 only.
  - Requires a verified SEVT Supabase token on every media request.
  - Only read-only Plex media paths are proxied.
  - The Plex administrator token never reaches the browser.
  - Do not expose port 4000 to the LAN or internet.
  - Never send token.txt or config.json to anyone.

UNINSTALL
  Management\Manage.cmd -> option 8. Plex and media files are not touched.
