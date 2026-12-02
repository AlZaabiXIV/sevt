# PLEXLA Media Server Connector - Changelog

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
