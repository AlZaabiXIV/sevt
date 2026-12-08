# Master Requirements Register

Generated 2026-12-08. Baseline `stage03.5-complete (287848a)`; Stage 03.6 work is local until deployed.

| ID | Stage | Requirement | Status | Evidence / Blocker |
|---|---|---|---|---|
| SEVT-AUTH-001 | 03.1 | Secure username/email authentication | Implemented and verified | Live auth 8/8 |
| SEVT-AUTH-002 | 03.4 | Website session renewal and Plexla recovery | Implemented and verified | Plexla 22/22 |
| SEVT-AUTH-003 | 03.4 | Android ASM refresh and single-flight | Implemented, physical pending | Source gates 25/25 / Blocker: Samsung test |
| SEVT-NAV-001 | 03.4-R2 | Primary nav Home-Plexla-Media-GPS-EV Car-AI Assist-Settings | Implemented and verified | NAV 9/9 |
| SEVT-NAV-002 | 03.4-R2 | Canonical Back to SEVT URL | Implemented and verified | NAV-04 |
| SEVT-MAA-001 | 03.4-R2 | Middle-button immediate drag; touch one-second hold | Implemented and verified | MAA/NAV |
| SEVT-MAA-002 | 03.4-R2 | Adaptive assistant chat within viewport | Implemented and verified | PUX/NAV |
| SEVT-GPS-001 | 03.1 | GPS speedometer with arch and colour bands | Implemented, physical pending | GPS 34/34; owner observed |
| SEVT-GPS-002 | 03.1 | AI-initiated GPS complete interface | Implemented, physical pending | GPS suite / Blocker: Tesla test |
| SEVT-GADGET-001 | 03.2 | Modular gadgets, scaling, honest placeholders | Implemented and verified | Gadgets 14/14 |
| SEVT-SYNC-001 | 03.2 | AutoSync with isolation | Implemented and verified | Account sync tests |
| SEVT-DEV-001 | 03.2 | Device registry, secrets, codes | Implemented and verified | Live 11/11 |
| SEVT-DEV-003 | 03.5 | Secure self-restore via device key and secret | Implemented, owner action pending | Live 11/11 / Blocker: Owner presses Restore |
| SEVT-DEV-004 | 03.5 | Obsolete same-name removal | Implemented, owner action pending | Live 11/11; is_self fix / Blocker: Owner action |
| SEVT-VOICE-001 | 03.0 | Vosk wake, prefixes, dynamic name, PTT | Implemented, physical pending | UVRS 29/29 / Blocker: Screen-lock/Bluetooth |
| SEVT-VOICE-002 | 03.5 | Voice source modes with explanations | Implemented and verified | Settings source gates |
| SEVT-VOICE-003 | 03.5 | Exclusive target routing and acknowledgement | Implemented, physical pending | ITDM live / Blocker: Tesla/Samsung |
| SEVT-AI-001 | 03.4-R3 | Provider directory and adapters | Partially implemented | UAIH 10/10; live inference 0 / Blocker: Real API keys |
| SEVT-AI-002 | 03.5 | Three-field standard interface | Implemented and verified | UAIH 10/10 |
| SEVT-AI-003 | 03.5 | Automatic provider-specific model population | Implemented and verified | UAIH-04/05 |
| SEVT-AI-004 | 03.5 | Single-scroll provider/model picker | Implemented and verified | UAIH-03 |
| SEVT-AI-005 | 03.5 | One credential per provider account | Implemented, live pending | Hub storage 4/4 / Blocker: Real key |
| SEVT-AI-006 | 03.5 | Genuine selected-model test | Implemented, live pending | Backend action; simulated UI / Blocker: Real keys |
| SEVT-AI-007 | 03.5 | Balance DeepSeek/OpenRouter; others unavailable | Partially implemented | Adapters; matrix reconciled / Blocker: Venice unverified |
| SEVT-AI-008 | 03.5 | Encrypted multi-config storage | Implemented and verified | Live save/list/delete 4/4 |
| SEVT-AI-009 | 03.5 | Ollama/LM Studio adapaptors | Implemented, LAN test pending | Adapters / Blocker: AI Host PC |
| SEVT-AI-010 | 03.5 | Secure remote inference transport | Deferred foundation | Design only / Blocker: Infrastructure decision |
| PLEX-ART-001 | 03.4-R1 | Initial artwork without second Home click | Implemented, owner-library pending | ART 6/6 controlled / Blocker: Real library |
| PLEX-AUTH-001 | 03.4-R1 | Session renewal and functional Retry | Implemented and verified | Plexla 22/22 |
| PLEX-SET-001 | 03.4-R2 | Categorized bounded settings, one control | Implemented and verified | PUX 17/17 |
| PLEX-LRS-001 | 03.5 | Reorder mode with grips, Done/Cancel | Implemented and verified | R3 15/15 |
| PLEX-POST-001 | 03.4-R2 | Poster overlays, gold Play, selection | Implemented and verified | PUX 17/17 |
| PLEX-MMS-001 | 03.4-R2 | Multi-selection and bulk toolbar | Implemented and verified | PUX 17/17 |
| PLEX-PL-001 | 03.4-R2 | Plexla account playlists (labelled local) | Implemented and verified | PUX 17/17 |
| PLEX-CTE-001 | 03.4 | Automatic hover/touch trailer activation | Superseded | Replaced by manual Watch Trailer |
| PLEX-CTE-002 | 03.5 | Manual Watch Trailer and ordered menus | Implemented and verified | R3 15/15 |
| PLEX-CTE-003 | 03.6 | Plexla availability messages use accurate connector reasons | Implemented | Reason map in plexla.html v42 / Blocker: Media PC deployment |
| PLEX-UMSS-001 | 03.4 | PSS and CHS across media and trailers | Implemented and verified | UMSS 17/17 |
| PLEX-ALFS-001 | 03.5 | Server filters, direction, real count | Implemented and verified | R3 15/15 |
| PLEX-ALFS-002 | 03.5 | People, technical and compound OR full-library filters | Partially implemented | Loaded-set fallback / Blocker: Connector metadata |
| PLEX-TMDB-001 | 03.3 | Secure TMDB config and real trailer discovery | Implemented, deployment pending | Connector R5; no key here / Blocker: Media PC + key |
| PLEX-CON-001 | 03.5 | Connector R5 availability endpoint | Implemented and verified | R5 12/12 |
| PLEX-MAS-001 | 03.6 | Full MAS state model, storage detection, filters, recovery | Implemented for version/part availability, filters pending | MAS 16/16 + R6 package 18/18 / Blocker: Storage-source auto-detection and availability filters pending |
| PLEX-MU-001 | 03.5 | Multi-user / My Plex personal server | Deferred foundation | Architecture only |
| PLEX-BAK-001 | 03.5 | Backup and Restore versioned schema | Deferred foundation | Design only |
| PLEX-MS-001 | 03.5 | Multi-server identity foundation | Deferred foundation | Design only |
| AND-IAUS-001 | 03.4-R2 | Global update check, APK reuse, results | Implemented, physical pending | IAUS 25/25 / Blocker: Samsung install |
| AND-REL-001 | 03.6 | v1.3.6 contains UDCS and Android UAIH | Built and signed; physical installation pending | versionCode 10; SHA-256 bd98be3d…; cert 3d853599… / Blocker: Samsung in-place install and microphone test |
| CON-R4-001 | 03.4-R2 | R4 install, rollback, PowerShell | Implemented and verified | R4 12/12 |
| CON-R5-001 | 03.5 | R5 availability endpoint | Implemented and verified | R5 12/12 / Blocker: Media PC deploy |
| AND-UDCS-001 | 03.6 | Microphone no longer blocked by legacy pairing code | Implemented; physical pending | UDCS source gate 19/19; compileReleaseKotlin clean / Blocker: Physical Samsung verification |
| AND-UDCS-002 | 03.6 | Unified target state (authorized/offline/revoked) in header, card and wizard | Implemented; physical pending | RG-90-05/06/07 / Blocker: Physical Samsung verification |
| AND-UDCS-003 | 03.6 | Exclusive target routing preserved; no auto-redirect when offline | Implemented and verified in source | RG-90-10; targetId+commandId unchanged |
| AND-UAIH-001 | 03.6 | Android AI Integration Hub using shared gateway | Implemented; physical pending | RG-91-01..07 / Blocker: Physical Samsung verification |
| AND-UAIH-002 | 03.6 | Three-field primary UI and automatic provider models | Implemented; physical pending | Shared catalog action + fallback / Blocker: Needs an owner API key for live inference |
| SEVT-UAIH-001 | 03.6 | Transactional Test Connection: failure never replaces working config | Implemented and verified | UAIH 11/11 including UAIH-10 |
| SEVT-UAIH-002 | 03.6 | Shared authoritative provider catalog for website and Android | Implemented | ai-hub catalog action; website sync + Android fallback |
| SEVT-UAIH-003 | 03.6 | Genuine selected-model inference and balance | Implemented; live credential test pending | test_draft + balance in response / Blocker: No owner provider credential supplied |
| SEVT-AIH-004 | 03.6 | Custom endpoint SSRF policy: HTTPS, DNS resolution, private ranges blocked, no redirects | Implemented; residual rebinding risk documented | 17/17 address cases; redirect:error / Blocker: Deno fetch cannot pin the resolved IP |
| SEVT-AIH-005 | 03.6 | Private AI (Ollama/LM Studio) must not proxy through the public gateway | Enforced; connector pending | Public gateway rejects private destinations / Blocker: Requires a dedicated authenticated connector or Cloudflare Tunnel hostname |
| CON-R6-001 | 03.6 | Connector R6 asynchronous, version-grouped MAS | Built and package-tested | R6 18/18; MAS 16/16; SHA-256 a4568f08… / Blocker: Media PC deployment |
| CON-R6-002 | 03.6 | Permission/timeout classification and no path disclosure | Implemented and verified | PKG-R6-13/14; MAS permission cases |
| SEVT-REL-036 | 03.6 | Stage 03.6 release artifacts and report | In progress | R6 ZIP + APK 1.3.6 / Blocker: Full regression + PDF |

## Supersessions
- `PLEX-CTE-001` automatic trailer activation is superseded by `PLEX-CTE-002` manual Watch Trailer.
- Historical regression gates pinned to v1.3.5/versionCode 9 are updated to v1.3.6/versionCode 10 because the owner requires the UDCS and UAIH corrections in the installed app.

## Cancelled (do not revive)
- Tesla telemetry, CAN bus, S3XY Commander integration and vehicle control.
