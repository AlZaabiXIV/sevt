# PLEXLA Gate A.0.1 Activation Guide — SUPERSEDED

This guide is retained for history only. **Do not follow its installation steps.**
It was written before the actual Bridge v1 topology was verified and contains
incorrect assumptions.

## What was wrong

| Old assumption | Verified reality (2 December 2026) |
|---|---|
| Bridge v1 runs on the Media PC at `C:\Plexla\bridge` | It ran on the **Main PC** at `F:\My_Projects\Plexer\bridge`, with `cloudflared.exe` in the same Plexer folder |
| The Media PC has Node.js and a bridge folder | The Media PC had no Node.js, no bridge, no token and no tunnel |
| Copy `server.js` over `C:\Plexla\bridge\server.js` | That path existed on neither computer |
| Migration 0003 is still outstanding | The owner applied 0002 and 0003; do not run them again |
| A Cloudflare named tunnel is production-ready | Current Cloudflare Service-Specific Terms restrict serving video through the CDN on Free/Pro/Business plans |
| The old Quick Tunnel can remain during development | It was an unauthenticated public proxy with the Plex administrator token; it has been stopped |
| The frontend Bridge URL can be changed in Settings | Gate A removed that UI; the deployment endpoint is now `website/connector-config.js` |

## Current authoritative documents

- `PLEXLA_Media_Server_Connector_v2_Installation_Manual.pdf` — owner installation manual (in `DONE` and inside the package).
- `connector-package/PLEXLA_Media_Server_Connector_v2/Documentation/DEPLOY.md` — architecture, operations, security.
- `connector-package/PLEXLA_Media_Server_Connector_v2/Documentation/TRANSPORT_DECISION.md` — required remote-transport decision.
- `SEVT_Part01_Rev01.9_GateA.0.2_Dedicated_Media_Server_Connector_Production_Cutover_Report.pdf` — completion report.

## Current activation state

- Bridge v1 and its public Quick Tunnel: **retired**.
- Connector v2: **packaged, not installed on the Media PC**.
- Frontend: v45 / PLEXLA v25 deployed with identity-first initialization and recovery.
- Remote video transport: **blocked pending a compliant owner decision**.
- Gate A.0.3 has since integrated the production endpoint `https://plexla-sinistero.duckdns.org`; the endpoint-empty state below is historical.

Do not restore the retired bridge. A rollback must remain authenticated and
locally restricted.
