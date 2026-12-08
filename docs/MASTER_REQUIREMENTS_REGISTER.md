# Master Requirements Register

Generated 2026-12-09. Baseline `stage03.8-r1-baseline (4430bb2)`.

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
| PLEX-LRS-001 | 03.8-R1 | Visible, accessible sidebar library reordering | Implemented and demonstrated | menu reachable, move buttons, Done/Cancel/reload persisted |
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
| AND-IAUS-001 | 03.7 | Global update check, APK reuse, results | Implemented; physical pending | Unattended flag restored; emulator 1.3.6→1.3.7 / Blocker: Samsung silent-update behaviour |
| AND-REL-001 | 03.8 | Android release contains UDCS, UAIH, DPS and updater corrections | Unchanged this stage | 1.3.7 / code 11; no Android source change / Blocker: Samsung physical verification |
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
| SEVT-AVRC-001 | 03.7 | Behavioural AVRC harness with controlled Plex and real media | Implemented and in use | HLS fixture + stub connector; 29 behavioural checks |
| SEVT-MPS-001 | 03.8 | Visible movie playback with controls and teardown | Implemented and demonstrated | replay 8/8 + media UX 12/12: 10 cycles, Escape/Back/Stop, bounded recovery / Blocker: Owner replay acceptance on Tesla |
| SEVT-MPS-002 | 03.7 | TV episode playback through the same player | Implemented and demonstrated | MPS-19 episode at 1440x900 and 480x270 video |
| SEVT-CTE-004 | 03.7 | No trailer opening flicker | Implemented and demonstrated | 10/10 temporal sampling, fast and slow provider |
| AND-DPS-001 | 03.7 | Presence timestamps parsed as UTC on Android | Implemented and demonstrated | DPS-06 measured 14401 s mis-age before fix / Blocker: Physical Samsung confirmation |
| AND-DPS-002 | 03.7 | Automatic device presence refresh without manual action | Implemented | 15 s foreground ticker + onResume / Blocker: Physical confirmation |
| AND-DPS-003 | 03.7 | Genuine command acknowledgements only | Implemented | Sent → ack → executed/target-offline; no insert-based Delivered / Blocker: Physical confirmation |
| SEVT-DPS-001 | 03.7 | Live presence integration including real expiry window | Demonstrated | 12/12 live RPC with 95 s expiry observation |
| AND-IAUS-002 | 03.7 | Restore unattended self-update where Android permits | Implemented; platform-dependent | USER_ACTION_NOT_REQUIRED restored; regression traced to v1.3.5 rewrite / Blocker: OEM policy may still require confirmation |
| PLEX-PMRS-001 | 03.7 | Plex migration and restoration system | Blocked | Historical import audit only / Blocker: No Plex account or Media PC access |
| PLEX-MAS-002 | 03.7 | MAS storage monitoring, recovery and availability filters | Partially implemented | R6 async version-aware availability / Blocker: No storage to monitor; no library index for filters |
| SEVT-REL-037 | 03.7 | Stage 03.7 release artifacts and report | In progress | APK 1.3.7, website v79, Plexla v43 / Blocker: Full regression and PDF |
| SEVT-MPS-003 | 03.8-R1 | Same-title replay after Escape/Back/Stop | Corrected; production confirmation pending | stateful upstream model: same-identifier restart; 10/10 cycles / Blocker: Owner confirmation on the real library |
| SEVT-UACS-001 | 03.8 | Voice play requests execute real media | Implemented and demonstrated | 10/10 UACS checks; deterministic resolver before the model / Blocker: Physical microphone confirmation |
| SEVT-CW-001 | 03.8 | Continue Watching central Play and direct resume | Implemented and demonstrated | deck Play added; resumed at 11.6 s without a prompt |
| SEVT-CW-002 | 03.8 | Watch Trailer from Continue Watching | Implemented and demonstrated | trailer opened from CW context menu after the anchor fix / Blocker: Real trailer provider pending |
| SEVT-PHMS-001 | 03.8 | 10 s Continue Watching / 20 s Recently Played thresholds | Implemented and demonstrated | exact boundaries plus 5 s and 12 s sessions; existing progress preserved |
| SEVT-APIP-001 | 03.8-R1 | PiP keeps the library usable with one session | Corrected and demonstrated | 10 native exit cycles restore; paused restore; explicit Stop / Blocker: Physical native Back to tab click |
| SEVT-AKMS-001 | 03.8 | Selectors do not summon the car keyboard on open | Implemented and demonstrated | 8/8 AKMS checks on the real provider picker / Blocker: Physical Tesla keyboard confirmation |
| PLEX-HLCS-001 | 03.8 | Library hiding, dedicated Home rows, Home reordering | Not implemented | Scope deferred within this revision / Blocker: Requires a real multi-library server to verify |
| PLEX-AMES-001 | 03.8 | Plex-style metadata and artwork editor | Not implemented | No decorative editor shipped / Blocker: Writable test library and server-side metadata support |
| PLEX-PMRS-002 | 03.8 | Operational migration preview and My Plex | Blocked | Audit only; no interface shipped / Blocker: Authorised Plex account and server access |
| SEVT-REL-038 | 03.8 | Stage 03.8 release artifacts and report | In progress | Web v80/v4/v44 / Blocker: Final regression and PDF |
| SEVT-MPS-004 | 03.8-R1 | Replay must not depend on another title being played | Corrected in client and connector | session identifier reuse + connector release; RPL-10/11 / Blocker: Owner production confirmation |
| CON-R7-001 | 03.8-R1 | Connector releases the previous transcode session before a new start | Built and package-tested | R7 2.2.5, 19/19; stop before restart observed / Blocker: Media PC installation |
| SEVT-REL-039 | 03.8-R1 | Stage 03.8-R1 release artifacts and report | In progress | Plexla v45, connector R7 / Blocker: Final regression and PDF |
