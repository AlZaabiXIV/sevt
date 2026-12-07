# Changelog — SEVT / PLEXLA

All notable changes to the PLEXLA media application. Dates are local to the project owner.

## Part 02 — Revision 03.4 — Stage 03.5 — UAIH Completion, Device Recovery Evidence & MAS Foundation

- **UAIH reduced to the requested three-field flow.** AI Provider → AI Model → API Key → Test Connection / Save. Clean provider names without category suffixes, Custom Provider last, one credential per provider account. Configuration name, base URL, protocol and Discover were removed from the primary flow; advanced fields are collapsed and only appear for custom/private servers.
- **Automatic model catalogs.** Changing provider loads that provider's verified model list immediately; a saved key triggers authenticated discovery and merges the account list. Provider and model pickers use a fixed header/search with exactly one scrolling results region (no double scroll).
- **Honest balance and testing.** DeepSeek and OpenRouter balance adapters are implemented; unavailable providers say so instead of $0.00. Tests target the exact selected model and require usable output. No live provider inference is claimed without real keys.
- **Connector R5 (2.2.3)** adds authenticated `GET /plex/availability?key=...` returning available/partial/unavailable/unknown per media part without exposing paths. Plexla adds a Check Availability action and restrained poster badges as the MAS foundation.
- **Device recovery evidence.** Self-restore via device key + secret and corrected removal pass 11/11 live; the v1.3.5 DEX contains `p_device_id`, confirming the revoke fix is in the released APK.
- **Corrected evidence.** AI Hub screenshots were recaptured at 1920×1140, 1180×980, 1920×1079 and 1180×919 from the actual AI Assistant tab.
- **Requirements register** added at `docs/MASTER_REQUIREMENTS_REGISTER.json` / `.md` (50 items with supersessions and blockers).
- Frontend `main.js?v=75`, Plexla `v=41`, `ai-hub.js?v=2`. Android v1.3.5 unchanged. Migrations 0023–0025 (AI hub storage/grants/cleanup) applied.

## Part 02 — Revision 03.3 — Stage 03.4-R3 — Universal AI Hub, Device Recovery & Advanced Library

- **Device recovery deadlock fixed.** Restore now proves the exact device key + device secret against the signed-in account (`itdm_restore_device`), so only the same browser can recover itself. Removal uses the correct `p_device_id` and the UI uses the backend `is_self` flag instead of a stale local id. Revoked registrations are labelled, the current browser gets a Restore action, remote devices get a Reauthorize/Remove explanation, and self-revocation warns and remains recoverable. Live proof: 11/11.
- **Universal AI Integration Hub (UAIH).** A 68-entry provider directory (major, Asian, aggregators, cloud, community/uncensored, local, Custom last), searchable USS provider and model selection, encrypted multi-config storage (`ai_configs`), model discovery, exact-model tests, saved configurations, activation, and honest balance classification. The `ai-hub` Edge Function supports OpenAI-compatible, Anthropic, Gemini and Ollama adapters; activation mirrors the selected config into the existing assistant credential path so chat keeps working. Ollama/LM Studio on another PC are supported through configurable HTTPS/loopback endpoints.
- **Manual cinematic experience.** Automatic hover and touch-hold trailer activation removed. Right-click and three-second touch hold open the contextual menu; Watch Trailer is explicit. Menu ordering is Continue Watching → Play from Beginning → Watch Trailer for partial media, Play → Watch Trailer otherwise. Direct Play resumes valid progress. DMCP/UMSS preserved.
- **Library Reordering System.** Vertical-dot menus, explicit Reorder mode with six-dot grips, mouse/touch dragging, draft order, Done commit, Cancel restoring the last committed order, AutoSync persistence and auto-scroll.
- **Advanced Library Filtering & Sorting.** Server-side genre/year/decade/rating/resolution/unwatched queries, real `totalSize` counts, extended sort fields and direction reversal, searchable genre selection, dynamic filter labels.
- Frontend `main.js?v=74`, Plexla `v=40`. Android v1.3.5 unchanged; connector R4 unchanged (existing query passthrough supports ALFS). Migrations 0022–0023.

## Part 02 — Revision 03.2 — Stage 03.4-R2 — IAUS 2.0, Device Revocation, PUX, Movable Assistant 2.0 & Connector R4

- **Android updater root cause found.** The installed v1.3.4 APK still declared `Config.APP_VERSION = 1.3.3` / build 7, so it kept offering its own update; the check only ran after onboarding; the updater deleted any cached APK; and the installer result was never surfaced.
- **IAUS 2.0.** Update discovery runs on the Welcome page and while signed out; the installed version is read from PackageManager; verified APKs are cached in `filesDir/updates` and reused after a cancelled installer or security scan; downloads resume with `.part` + Range; installation results (pending, success, aborted, blocked, invalid, storage) are persisted and notified; reopening reconciles the real installed build; stale PackageInstaller sessions are abandoned; manual bootstrap guidance is shown for the old updater.
- **Device revocation fixed twice.** The web client called `itdm_revoke_device` with `p_id` instead of `p_device_id` (PostgREST 404) and the old RPC helper treated that error object as success; the SQL function also referenced a non-existent `nav_requests.status`, rolling back every revoke. Both are corrected, revoked devices are excluded from active targets and listed separately, Remove Device deletes obsolete registrations, and confirmation dialogs are SEVT-owned. Live proof: 10/10.
- **Artwork reliability hardened.** Every Plex artwork request is now owned by the authenticated blob loader from bind time (no unauthenticated `<img>` request), with placeholder substitution, visibility-aware lazy loading, bounded retry on auth/network failure and scheduled recovery after renewal, reconnect and visibility changes.
- **Plexla Unified User Experience.** Categorized responsive Settings with internal scrolling; native selects hidden behind one visible USS control; clean icon sidebar with hover menus and Playlists; poster hover overlays (gold Play, selection circle, more); Media Multi-Selection with a bulk toolbar (Play, Queue, Watchlist, Playlist, Watched, Deselect All); account-synced Plexla playlists; Queue/Play Next actions; CTE suspended during selection and poster-control interaction.
- **Assistant 2.0 + AAW.** Middle-button press starts dragging immediately (right-button hold retained); touch hold remains one second; the chat window is positioned dynamically above/below and left/right of the launcher, clamped to the visual viewport and recalculated on drag, resize, keyboard and fullscreen changes.
- **SEVT navigation.** Primary order is Home → Plexla → Media → GPS → EV Car → AI Assist → Settings; YouTube stays inside Media; Back to SEVT returns to the canonical Home URL without `#media`; the voice-source UI is four explained modes (Automatic, Browser, Android Companion, Disabled) and states the 41.2 MB browser model requirement.
- **Connector R4 (2.2.2).** Manage option 7 reads the ZIP path with delayed expansion; the updater verifies the running version; Plex upstream is reported separately; rollback removes introduced files; config tolerates a BOM; YouTube key removal requires confirmation; manifest completeness is enforced.
- Android `v1.3.5` (versionCode 9, SHA-256 `f4c626d7…8c0f`, same certificate). Frontend `main.js?v=73`, Plexla `v=39`. Migrations 0018–0021.

## Part 02 — Revision 03.1 — Stage 03.4-R1 — Connector R3, Plexla Authentication Recovery, Artwork Reliability, Player Restoration & Movable Assistant

- **Connector R2 packaging defect confirmed and corrected.** The distributed R2 archive omitted `Connector/trailer-match.js`, which `server.js` requires, so the packaged connector could not start. R3 (2.2.1) includes the real module, and the updater now rejects any package with missing runtime files.
- **Windows PowerShell 5.1 compatibility.** `Set-TrailerKeys.ps1` no longer uses `ConvertFrom-Json -AsHashtable` (unsupported in 5.1). Configuration is converted through a compatible recursive helper that preserves every unrelated key. Verified by executing the real script under PowerShell 5.1: set, preserve on empty input, remove with confirmation.
- **UTF-8 handling.** The configuration is read BOM-tolerantly and written as UTF-8 without BOM, validated before and after an atomic replacement, with a timestamped backup.
- **SecureString cleanup.** The BSTR pointer is retained and released once in `finally`; plaintext references are cleared. The previous code allocated twice and freed the wrong pointer.
- **Provider status and validation.** `Status.ps1` reports TMDB/YouTube configured vs validated, and whether the running connector has loaded each key. New `Test-Providers.ps1` (menu 10) separates not-configured, invalid, valid, rate-limited, network and provider failure. A live invalid-key test returned `INVALID` from TMDB, proving genuine classification.
- **Safe updates.** Preflight verifies ZIP integrity, manifest, package structure, runtime modules, version and Node availability; the updater backs up, stops, merges, starts, health-checks and restores automatically on failure. The outdated R1 manual is replaced by the R3 manual.
- **Plexla authentication recovery.** The web app read a stored Supabase access token but never renewed it, so after roughly an hour every connector request returned 401 and Plexla showed “Authorization unavailable”; returning to SEVT refreshed the shared storage, which is why that workaround succeeded. A web ASM now renews proactively, shares one refresh across concurrent callers, retries once on 401/403 and rotates the stored session. Verified: an expired stored token is renewed on opening, and Retry recovers a rejected session without touching SEVT.
- **Accurate connection states.** Connector outage, Plex server outage and authorization failure are now distinct; the banner text matches the actual cause. Retry performs renewal → check → restore, and concurrent clicks are queued instead of silently ignored.
- **Automatic poster artwork.** `<img>` elements cannot attach a bearer token, so the first render previously waited for an error event and often stayed empty until a re-render. Artwork is now resolved proactively through the authenticated blob loader as soon as it is rendered, with visibility-aware lazy loading, bounded retry on auth/network failure, and recovery after reconnection. Verified: 16/16 visible posters loaded on first open with no second Home click.
- **Fullscreen restore fixed.** `cteRestore()` looked up `#cteBubble .cte-media` after the media had moved into the fullscreen host, so the lookup returned null and the video was never moved back — leaving only the control bar. A stable container reference plus `insertBefore` restores the complete cinematic window. Verified across three repeated transitions and a subsequent trailer.
- **Restore control redesigned.** An independent top-right “Restore Compact” button replaces the compressed control in the bottom panel.
- **Unavailable trailers cannot maximize.** Maximize and Mute are disabled for unconfigured/unavailable trailers; only Close remains.
- **Movable AI Assistant.** Shared `maa.js` gives SEVT and Plexla a draggable launcher: right-button hold (1 s) on desktop, touch hold (1 s) on Tesla/phone/tablet, free movement, viewport clamping, per-device/per-app persistence, reset control and scoped context-menu suppression. Verified in both apps.
- Frontend `main.js?v=72`, Plexla `v=38`. Android v1.3.4 is unchanged because this revision required no Android source correction.

## Part 02 — Revision 03.0 — Stage 03.4 — Automatic Session Management, Universal Media Seeking, Persistent Trailers & Secure TMDB

- **Root cause of the reported “JWT expired” failure found and fixed.** The ITDM calls in `MainActivity` used the access token stored at sign-in with no expiry check and no renewal; the only refresh lived inside the voice service, which was stopped at the time. Supabase access tokens expire after roughly an hour, so Authorize Device (and every other authenticated action) returned `JWT expired`.
- **Automatic Session Management (ASM).** New `SessionManager` stores the absolute expiry, renews proactively 90 s before it lapses, provides single-flight refresh so concurrent callers share one rotation, and recovers reactively with exactly one refresh and one retry on an authentication failure only. Applied to device list, authorize, rename, revoke, pairing, connection test, settings sync, presence and voice delivery. The account card now reports *Signed in*, *Renewing session*, or *Sign-in required* from the real session state instead of a cached username.
- **Universal Media Seeking System (UMSS).** The Stage 03.3 progressive sequence is now shared by trailers **and** the movie/episode player, which gained dedicated rewind/forward controls. Taps: 5, 5, 10, 15, 20, 25…, reset after 1000 ms or a direction change, with pending-position accumulation and boundary clamping.
- **Continuous Hold Seeking (CHS).** Holding either seek control for 2 s activates a fixed 10-second seek every 500 ms; release, cancellation, blur, hidden page, player close or media change stops it immediately. A completed long press suppresses the synthetic click so no extra 5-second tap is applied. Paused media stays paused; playing media stays playing.
- **Persistent Trailer Mode (PTM).** A validly activated compact trailer no longer disappears when the pointer leaves the poster or bubble, and the 2.4-second auto-dismiss for unavailable trailers is removed. Desktop: 3 s hover opens, leaving between 3–5 s keeps it, continuous hover to 5 s closes it with no submenu and locks that poster until the pointer leaves. Touch: 3 s opens, release between 3–5 s keeps it, 5 s closes the trailer **and** opens the submenu (coexistence removed). Crossing another poster no longer dismisses the current trailer; only a new 3-second activation replaces it.
- **Manual Close everywhere.** Every compact trailer (hover, touch, loading, playing, muted, unavailable, error) carries a 42 px top-right X button; dismissing requires a new deliberate activation and outstanding discovery responses cannot recreate it.
- **Secure TMDB integration.** The connector reads `TMDB_API_KEY` from private host configuration only; the browser never receives it. TMDB failures are classified (`tmdb-auth`, `tmdb-rate-limited`, `tmdb-provider-error`, `network`) instead of being reported as “no trailer”, the cache key includes a provider-configuration signature, and cached “not configured” negatives are revalidated once a provider becomes available. Plexla shows the required TMDB attribution.
- **Trailer source status.** `/local/status` now reports `trailerSources` (plex / tmdb / YouTube Data API) so configuration can be verified without exposing credentials.
- **Android `v1.3.4`** (`versionCode 8`, SHA-256 `a0b7ba79…6b73`, identical release certificate `3d853599…88e1`) ships ASM and the corrected authorization flow; in-place update from v1.3.3.
- **Regression gates.** Four superseded Stage 03.3 trailer gates were updated to the new 3/5-second semantics (documented, not weakened); new gates RG-55…RG-64 cover PTM, UMSS, CHS, ASM and TMDB. Frontend `main.js?v=71`.

## Part 02 — Revision 02.9 — Stage 03.3 — Universal Selection System, Dual-Mode Cinematic Player, Progressive Seeking & Dashboard Refinement

- **ITDM security gap closed.** `itdm_claim_command`/`itdm_mark_executed` accepted a device UUID alone, so any device of the same account could claim or acknowledge another device's command. Each target now holds a device secret (hash stored server-side) and claim, mark and heartbeat all require it. Live proof: impersonation returns `not-authorized`, forged acknowledgement returns `false` (15/15).
- **Deferred execution removed.** Registration no longer counts as readiness; a new `ready_at` is written only by a heartbeat and `itdm_target_ready` gates submission. Interactive commands expire in 30 s and `itdm_cancel_command` removes an undelivered command, so a rejected request cannot execute on reconnect.
- **Fixed `itdm_register_device` ambiguity** (`42702 column reference "id" is ambiguous`) caused by RETURNS TABLE output names shadowing columns; qualified all references.
- **Universal Selection System.** One shared architecture with USS-A segmented controls, USS-B application-rendered popup and USS-C searchable panel, applied as progressive enhancement so every existing setting keeps its value, handlers and AutoSync. Replaces native dropdowns across SEVT (6 in AI settings alone) and Plexla (33). Hidden selects are removed from layout, which also fixed a full-page horizontal overflow.
- **Cinematic window.** Compact trailer is now ~60% of viewport width (1152×701 at 1920×1140) with unchanged poster anchoring, submenu coexistence and hover/touch gestures.
- **Dual-Mode Cinematic Player.** Maximise moves the same media element into a viewport-filling layer, unmutes, and exposes Play/Pause, Stop, Rewind, Fast-forward, timeline, elapsed/total, Mute and Restore. Restore mutes and resumes, restarts after stop, and keeps looping.
- **Progressive Seeking System.** Exact 5, 5, 10, 15, 20, 25… sequence, 1000 ms per-press window, direction reset, pending-position accumulation for asynchronous providers, boundary clamping and feedback.
- **Dashboard.** Speedometer remains speed-only; charging now reads "Charging status unavailable"; scaled gadgets are clipped to their body; the placement engine verified to avoid overlap when the board has room.
- Android `v1.3.3` (versionCode 7, SHA-256 `572cfee1…813b`, same certificate) adds the readiness gate, 30 s expiry and cancellation.
- Frontend `main.js?v=70`. Migrations 0012–0017.

## Part 02 — Revision 02.8 — Stage 03.2 — Intelligent Target Device Management, Modular Gadgets, UGCS & Regression Gates

- **Command routing defect fixed at its real cause.** `user_settings` is one row per account, so every signed-in browser overwrote the same `voiceBridge.targetId`, and the phone replaced its own pairing with that shared value on every sync. Commands therefore went to whichever browser saved last (observed: the Main PC). This was a routing/identity defect, not a Vosk failure.
- **ITDM.** Migration `0010` adds `sevt_devices`, `sevt_device_grants`, `sevt_device_codes`, command-envelope columns and SECURITY DEFINER functions: `itdm_register_device`, `itdm_heartbeat`, `itdm_rename_device`, `itdm_create_code`, `itdm_redeem_code`, `itdm_list_devices`, `itdm_revoke_device`, `itdm_claim_command`, `itdm_mark_executed`. Codes are single-use and bound to one device; claims are atomic and target-bound. Verified live with two device identities (15/15), then the temporary account was deleted by `0011`.
- **Web.** Per-installation `deviceKey`, registry boot, heartbeat, Device Management card (name, type, authorize-a-controller code, list, rename, revoke), and a target-bound receive path: a browser that is not the addressed device ignores the command silently, while the addressed device must win the atomic claim before executing and only it can mark execution.
- **Android v1.3.2.** Home shows the Active Command Target with real online state; Devices lists authorization with Select/Rename/Revoke and Add-Device-by-code; the target is no longer taken from shared settings (one-time re-authorization after update).
- **MVGS.** The speedometer is speed-only (number, unit, 240° arch, status). Gear, Compass, Front & Rear Drive, Acceleration & Regeneration, Battery Level, Charging, Battery Temperature, Estimated Range and Vehicle Information are independent gadgets with honest unavailable placeholders. One shared geolocation watcher feeds speed and compass.
- **UGCS.** `applyGadgetScale` no longer fails when the first measurement happens while hidden, and a `ResizeObserver` refits on every frame change (clamp raised to 0.45–4). Measured growth: speed 0.66→1.83, clock 1.07→3.35, weather 1.07→2.38. Circular instruments scale uniformly, never stretched.
- **RGPS.** `tests/rgps-run.mjs` maps every suite to the 30 protected regression gates and fails the run on any failure.
- Frontend `main.js?v=69`. Android `v1.3.2` (`versionCode 6`, SHA-256 `f9e95624…3111`, same release certificate).

## Part 02 — Revision 02.7 — Stage 03.1 — Authentication Recovery, Secure Backend Deployment, Premium Speedometer & Updater Relaunch

- **Authentication outage fixed.** Stage 03 shipped a sign-in path that called a helper (`cloudEndpoint`) which only exists in Plexla. In SEVT `main.js` it threw `ReferenceError` inside the submit handler, so pressing Sign In produced no request, no error and no state change in every browser (Tesla, mobile, desktop). Confirmed by reproducing it against production with console capture. The client now uses the correct project constants, applies the session through `supabase.auth.setSession`, always enters a busy state, always reports a message, and cannot throw silently.
- **Secure authentication backend deployed.** `auth-identifier` Edge Function deployed to `hambdrilihbarknynxic` with `--no-verify-jwt`. Verified live: uniform generic 401 for unknown email and unknown username, generic 400 for malformed input, CORS restricted to `https://alzaabixiv.github.io`, rate limiting at 10 attempts / 5 minutes.
- **Database security remediation.** Migration `0005` revoked `anon` execute but PostgreSQL's default `PUBLIC` grant still applied, so the legacy lookups remained callable (verified live HTTP 200). Migration `0006` revokes the `PUBLIC` grant; `0007` removes `username_available` (a username-enumeration oracle); `0008` grants `SELECT` on `profiles` to `service_role` only, because this project uses the new `sb_secret_` key format and the backend role had no table privilege (username login failed with `42501`). `0009` removes the controlled verification account. All three legacy functions now return `42501 permission denied` for client roles.
- **Verified end-to-end**: a controlled test account proved username + password, email + password and case-insensitive username sign-in return sessions, and wrong passwords return 401; the account was then deleted.
- **Premium speedometer gauge.** The working browser-geolocation pipeline (`navigator.geolocation.watchPosition` → `coords.speed` m/s × 3.6) is preserved. The numeric gadget now carries a thick 240-degree SVG arch that fills clockwise from lower-left and retracts on deceleration, with the approved colour bands (green <80, yellow 80–99, orange 100–119, deep orange 120–139, light red at 140, dark red above 140). Colour follows the rounded displayed value so the 140 band is observable. Scale max 200 km/h; the numeric value is never capped. Missing measurements are no longer treated as zero — the dial shows `--` with Waiting / Permission denied / Signal lost states. `prefers-reduced-motion` respected.
- **YouTube trailer discovery and playback.** The connector adds a fourth tier: direct YouTube Data API v3 search (optional `YOUTUBE_API_KEY`, connector-side only) with official-channel weighting, title/year/season matching and rejection of clips, reactions and sub-13-second videos. Tier order is explicit override → Plex extras → TMDB → YouTube → none. Plexla now uses the official YouTube IFrame Player API when available for `getCurrentTime`/`seekTo`/`mute`, giving five-second resume for YouTube trailers, and fails over to the plain embed if the API does not produce a player (Tesla/restricted networks).
- **CTE interaction**: desktop hover no longer shows an application-added Close control; touch keeps the independent Close and the 3 s / 5 s contract.
- **IVSA**: Push-to-Talk now participates in cross-source duplicate protection (a PTT that repeats a request the browser already executed is suppressed) while remaining fully functional on its own.
- **Android v1.3.1** (`versionCode 5`, SHA-256 `c95ce56be32745b752f023ece787080fca4aac3307683c87b264ef83982fcb38`, same release certificate) adds `MY_PACKAGE_REPLACED` handling that attempts an automatic relaunch and posts an Open SEVT notification when Android blocks background launch, plus an accurate success dialog.
- Frontend `main.js?v=68`, Plexla `v37`, connector `v2.1.0`.

## Part 02 — Revision 02.6 — Stage 03 — Cinematic Trailer Experience, Intelligent Voice Source Arbitration & UVRS Finalization

- Cinematic Trailer Experience (CTE) replaces the random-scene Motion Preview in Plexla. The connector (`plexla/bridge`, v2.1.0) resolves verified official trailers through three tiers: Plex trailer/extras already in the library, an optional free TMDB key configured on the connector host only, and an owner-curated `trailers.json` override. A short-lived HMAC `stream` token lets the HTML `<video>` element play and seek authenticated Plex parts without putting any credential in a URL.
- Trailer identity matching uses canonical title plus release year with a +/-1 year tolerance only when the remaining metadata is strong; remakes, reboots and same-title films with a different year are rejected. Clips, featurettes, TV spots, reactions and mis-titled teasers are filtered out.
- New poster-anchored floating "speech-bubble" player: 16:9 media, gold accents, boundary-aware placement above/below the poster with a pointer aimed at it, no layout shift, single active trailer, mute/unmute, independent close, and 5-second resume (restart after 5 s). Provider quality is selected by the trailer source and reported honestly.
- Touchscreen interaction exactly as approved: 3-second continuous hold opens the official trailer; 5-second continuous hold opens the poster submenu while the trailer keeps playing; releasing after 5 s keeps both. Releasing between 3 and 5 s keeps the trailer and opens no submenu. With trailers disabled, a 3-second hold opens the submenu. Scrolling, short taps and pointer cancellation are preserved.
- Settings gained a "Cinematic Trailer Experience" section (enable, start muted, honest touch behaviour text) persisted through Plexla AutoSync (`cte` key) with a one-time migration of the legacy Motion Preview preference.
- Intelligent Voice Source Arbitration (IVSA) in SEVT: cross-source duplicate correlation now uses token overlap (Jaccard >= 0.6) and a 5-second window, scoped per target session, so differing transcripts of one utterance execute once while intentional repeats still run. `mobile`, `mobile-ptt` and manual mobile commands share one arbitration identity; only the direct browser engine is a distinct source. Push-to-Talk always executes. Source ownership is published to the bridge and shown in both UIs.
- Wake-prefix strictness: standalone assistant-name activation is now an explicit opt-in setting (off by default) in the Android companion, so ordinary conversation never activates the assistant. Configured `Hey`/`Hi`/`Hello` prefixes are respected.
- Authentication hardening: `email_for_username` / `username_for_email` were SECURITY DEFINER functions exposed to `anon`, allowing username enumeration and private-email disclosure. Added the `auth-identifier` Edge Function (server-side identifier resolution, uniform 401s, rate limiting) and migration `0005` revoking public execute. Clients prefer the function and fall back to the legacy RPC until it is deployed. See `supabase/STAGE03_AUTH.md`.
- Android companion `v1.3.0` (`versionCode 4`, SHA-256 `42136c49f0d59b2f811b8e8822779cc38877cf223d1d0a86570b8df617cd5174`) on the identical release certificate (`3d8535...988e1`), so the in-app updater can replace v1.2.0 in place. Adds the IVSA source card and the standalone-name toggle. 14/14 JVM wake-matcher tests added.
- Frontend `main.js?v=66`, Plexla `v36`, connector `v2.1.0`.

## Part 02 — Revision 02.5 — Stage 02.2 — Voice Recognition Reliability, Premium Mobile UX, Diagnostic Stability & Integrated Application Updates

- Fixed continuous wake recognition: diagnosed Vosk audio pipeline and implemented robust `WakeWordMatcher` supporting exact word-boundary phrase matches, phonetic aliases (for Tesla, May, Sini, Hind, Lulu, Jarvis), Levenshtein fuzzy matching (<=2 edit distance for words >=4 chars), conversational prefixes (`Hey`, `Hi`, `Hello`, `Any`), and standalone name detection.
- Added live Voice Recognition Diagnostics in Settings: genuine `VoiceDiagnostics.startSttTest` and `startWakeTest` streaming real AudioRecord RMS audio levels, partial transcripts, final transcripts, and wake match verdicts. Never mocks or simulates speech recognition.
- Corrected Authentication UX: failed sign-in preserves entered username/email and password fields without resetting the form or wizard, added individual clear (`✕`) controls to each field, and added password visibility toggle (`👁`).
- Corrected Setup Wizard: eliminated duplicate "Install Model" and "Grant Microphone" controls, added dynamic permission/model status indicators, and integrated live voice testing.
- Refined Premium Android UI: redesigned `MicButton` with perfectly proportioned vector microphone icon (separate pill capsule fill, stroked cradle arc, stem, and base) and compact 150dp size; hid `WaveView` waveform when microphone is disabled; added 4-tab icon-based bottom navigation (`⌂ Home`, `⊞ Devices`, `⏱ Activity`, `⚙ Settings`); added two-row non-truncated header status badges.
- Fixed Android WindowInsets and Navigation Bar collision: applied `setOnApplyWindowInsetsListener` to dynamically accommodate status bar, display cutout, and Android 3-button navigation bar; terminal overlay controls (Close, Export TXT, Export JSON, Copy, Clear) remain fully accessible without system bar overlap.
- Fixed Settings scroll jumping: converted asynchronous actions (updates, model verification, connection test) to inline result TextViews, completely preserving user scroll position.
- Corrected target identification: distinguished desktop browser targets ("Main PC — SEVT Browser") from vehicle browser targets ("Tesla — SEVT Browser") in companion and website.
- Implemented Integrated Application Update System (IAUS): automated update detection on launch and manual check via `AppUpdater`, centered "New Update Available" modal, internal background APK download with live byte/percentage progress, SHA-256 integrity verification, in-place `PackageInstaller` session installation with `UpdateReceiver`, and post-update confirmation modal preserving all account sessions, pairing, Vosk models, and settings.
- Release-signed APK `v1.2.0` (`versionCode 3`, SHA-256 `335dcb7be9c3488981fbf1701402b58be5233e777c35de20c7cbe187cb2c344d`, same dedicated release certificate). Updated website download card and `android-release.json`.
- Frontend `main.js?v=65`. Verified 21/21 UVRS, 34/34 Stage 01, 48/48 Gate B.0.1, 18/18 May identity tests (121 total automated checks, 0 failures).

## Part 02 — Revision 02.4 — Stage 02.1 — Android Voice Engine Recovery, Premium Mobile Experience & Integrated Distribution

- Root cause of Stage 02 Error 11 + repetitive beeping: continuous `SpeechRecognizer.startListening()` loop hit `ERROR_SERVER_DISCONNECTED` (11) on Samsung Android 16 and retried without bound, firing OS activation/error chimes while reporting "Listening"; stale `"Checking pairing code…"` text also persisted after pairing.
- Replaced continuous `SpeechRecognizer` with silent local `VoskEngine` (`AudioRecord` + `com.alphacephei:vosk-android:0.3.47`) and `ModelManager` reusing SEVT's Apache-2.0 `vosk-model-small-en-us-0.15.tar.gz` (SHA-256 verified, storage check, integrity verification, repair/remove).
- Added Dual-Action Microphone Control (`MicButton`): short tap toggles silent continuous wake listening; 1-second press-and-hold activates Push-to-Talk with release-to-send and prior-state restoration; real `WaveView` RMS bars; optional haptics; multi-state color feedback.
- Upgraded Android UI to 4-tab premium dark/gold layout (`Home`, `Devices`, `Activity`, `Settings`), official SEVT adaptive launcher icon, `SplashActivity`, 5-step Setup Wizard, email or unique username sign-in, single Sign In/Sign Out and Pair/Unpair buttons, locked authenticated/paired fields, greeting prefix selector (`Hey`/`Hi`/`Hello`/`Any`), and sanitized Live Diagnostic Terminal with filters, search, copy, and TXT/JSON export.
- Added target-session isolation (`VOICE_TARGET_ID`, 15-minute pairing expiry, authorized-device check) and bounded `nav_requests` cleanup (`uvrsCleanupBridge`: 24h presence/ack, 7d voice).
- Built release-signed APK (`v1.1.0`, `versionCode 2`, APK Signature Scheme v2 RSA-2048, SHA-256 `79e7369d8857b75f2c786c9c8f650ec2c2f6fab56c84ac47a3b60663dcf5ade6`) and integrated direct APK download, update manifest (`downloads/android-release.json`), mobile download page (`downloads/android.html`), and OpenCV-verified QR code (`downloads/sevt-companion-qr.png`) inside SEVT Settings.
- Frontend `main.js?v=64`, `sini-handsfree.js?v=6`, PLEXLA `v35`, `assistant-config.js?v=1`. Verified 21/21 UVRS, 34/34 Stage 01, 48/48 Gate B.0.1, 18/18 May identity, 35/35 hands-free, 33/33 GPS, plus emulator install/launch/UI/export with 0 crashes.

## Part 02 — Revision 02.3 — Stage 02 — Universal Voice Recognition System

- Added UVRS source selection (Automatic / Vehicle Microphone / Mobile Voice Bridge) in AI Assistant settings, with vehicle capability diagnostics, pairing-code generation, device authorization and status.
- Added secure Mobile Voice Bridge intake over the existing `nav_requests` table/RLS/realtime (no schema change): presence, voice command, delivery/execution acknowledgements, pairing-code validation, 120-second expiry, duplicate-ID rejection, device authorization and source gating.
- Added automatic fallback: direct vehicle recognition is preferred; an authorized, ready mobile bridge is selected when the vehicle microphone/engine is unavailable. Vehicle-only mode ignores mobile commands.
- Added the native Android **SEVT AI Voice Companion** (`com.sinistero.sevt.voicecompanion`, 1.0.0) with a foreground microphone service, on-device/system SpeechRecognizer, dynamic May/custom wake matching, encrypted token storage, account sign-in, pairing, presence and command delivery.
- Reused the existing AI command controller and preserved Stage 01 GPS controls, May default identity, generic AI terminology, PLEXLA, authentication and AutoSync.
- Evidence: 19/19 UVRS checks, 34/34 Stage 01, 48/48 Gate B.0.1, 18/18 identity, 35/35 hands-free, 28/28 personalization, 33/33 GPS, 18/18 identity, 24/24 lifecycle, 41/41 media, 49/49 AutoSync. APK built and installed on an Android emulator; sign-in error path verified.
- Frontend `main.js?v=63`, `sini-handsfree.js?v=6`, PLEXLA v35, assistant-config v1. APK `SEVT_AI_Voice_Companion_1.0.0_debug.apk` SHA-256 `d39f98cc8619e3cf3029881df07e43506a525d1f6e4fb8b567b8d332456d75c8`.
- No database migration, credential rotation, Plex/Caddy/DuckDNS/router change or paid service.

## Part 02 — Revision 02.2 — Stage 01 — GPS Controls & AI Standardization

- Root cause of disappearing GPS controls: the active-navigation CSS hid the entire control layer for any started navigation, manual or AI. Removed that rule and added an active-navigation layout that keeps search, Back, Google Maps, recenter, route management, layers, zoom, fullscreen, route overview, destination/nav banner, audio control, Stop Navigation and the assistant visible.
- Manual and AI navigation already share `setDest → drawRoute → startNavMode`; both now produce the same complete interface. Added a floating browser-fullscreen control and a Stop Navigation action in the route panel.
- Navigation data synchronization: the banner now uses the authoritative route distance/duration and computes remaining distance/time along the route polyline. AI messages, route panel, summary and banner share `navSummary`; AI distance answers distinguish remaining from total.
- Generic AI terminology: “SINI Audio Feedback” → “AI Audio Feedback”, “SINI Hands-Free Assistant” → “AI Hands-Free Assistant”; personalized identity remains only in the indicator, conversations and wake phrases.
- Version `main.js?v=62`; May remains the default identity. Evidence: 34/34 Stage 01 checks; 48/48 Gate B.0.1; 18/18 identity; 33/33 GPS; 35/35 hands-free; 28/28 personalization; 41/41 media; 18/18 identity; 18/18 hybrid; 24/24 lifecycle; 59/59 Gate A.
- No database, credential, Plex, Caddy, DuckDNS, router or speech-server changes.

## Part 02 — Revision 02.1a — Official Assistant Name: May

- Official default Assistant Name is now **May**, replacing Sini, in one shared `src/assistant-config.js` consumed by SEVT, the hands-free engine and PLEXLA.
- New/missing/invalid names resolve to May; Reset to Default restores May immediately in the bottom-right indicator, settings and assistant surfaces.
- Persona records now carry `isCustomName` and `schemaVersion`. Explicit legacy defaults migrate to May; unmarked legacy `Sini` is preserved because it cannot be distinguished from an intentional choice, and outdated cloud `Sini` payloads cannot overwrite May or a custom name.
- AutoSync carries the current name across devices; custom names (Hind/Lulu/Jarvis) survive reload, sign-out/in and hydration.
- Wake phrases follow the effective name (`Hey, May!`); phonetics for May added. Regression: 18/18 name checks, 48/48 Gate B.0.1, 49/49 AutoSync and all existing suites.
- Frontend `main.js?v=61`, `sini-handsfree.js?v=5`, `assistant-config.js?v=1`, PLEXLA `v=35`. No database, credential, Plex, Caddy, DuckDNS or router changes.

## Part 02 — Revision 02.1 — Gate B.0.1 — Immersive Navigation Experience

- GPS is now a full-viewport immersive map: the SEVT header and tab strip are removed while GPS is open, replaced by floating Back/Home, search, recenter, layers, zoom, route overview and reduce controls.
- Search results, destination details, route information and map layers use one sliding overlay panel that never resizes or recreates the Leaflet map.
- Functional recenter with follow/free-explore state, device marker with accuracy circle, and a 520 ms post-animation correction (fixes live drift during zoom).
- Real OSRM route metadata, compact route summary, route overview, Google Maps handoff and assistant navigation commands preserved; personalized wake names untouched.
- Verified 48/48 Gate B.0.1 checks, 247/247 existing regression checks and 6/6 live deployment checks; live real Nominatim search returned 3 results.
- Frontend `main.js?v=60`; PLEXLA v34 and hands-free engine v4 unchanged. No database, credential, Plex, Caddy, DuckDNS or router changes.
- Physical Tesla/mobile acceptance remains with the owner; Gate B.0.2 not started.

## Revision 01.9 — Gate A.0.3-R3 — AI Assistant & AutoSync Production

- Reviewed secure AI credential backend; added provider-change guard (new key required) and encryption-configuration failure handling.
- Production deployment is blocked: migration 0004 and ai-assistant are not applied (function/table 404); exact owner sequence in `supabase/STAGE02_DEPLOYMENT.md`.
- AI tool-call canonical structure re-verified (2 calls, 0 malformed follow-ups); account AutoSync 49/0 mock two-context; Gate A 59/0; launch/artwork/live 0 FAIL.
- Frontend remains v49 / PLEXLA v29 / config v5; no Connector, Caddy, DuckDNS, router or Plex changes.
- Not verified: real cross-device AI/ordinary sync, authenticated production AI settings, physical Tesla.

## Revision 01.9 — Gate A.0.3-R2 — PLEXLA Artwork Stabilization

- Root cause of navigation-dependent missing posters: immediate `URL.revokeObjectURL` on cache eviction could invalidate artwork still displayed or re-rendered.
- Cache remains bounded at 400 with six concurrent requests; evicted URLs are revoked only after 90 seconds and only if not re-cached. Visible jobs are prioritized; in-flight requests deduplicate.
- Added epoch guard: account/view changes clear cache/queue and ignore late responses, preventing stale artwork or cross-account updates.
- Stress test: 430 unique images, cache 400, 14 evictions, 0 premature revocations; Home→library→Home artwork remained valid Blob URLs.
- Versions: `main.js?v=49`, PLEXLA `?v=29`, config `?v=5`.
- Not claimed: owner's real 3,008-item library, 10-category production navigation, authenticated production artwork and physical Tesla testing.

## Revision 01.9 — Gate A.0.3-R1 — AI, AutoSync and PLEXLA Artwork Corrections

- AI tool-calling: follow-up requests now preserve canonical `{id,type:"function",function:{name,arguments}}` tool calls; tool results match IDs; streamed/partial assembly safe; duplicate execution guarded; provider failure after a successful action is reported separately. Fixes the reported `messages[2].tool_calls[0].type` HTTP 400.
- Secure AI credentials: added `ai_credentials` migration (RLS, no client policies), AES-256-GCM Edge Function `ai-assistant`, per-account status/save/delete/chat, fixed provider allowlist and rate/size/timeout limits. Frontend uses the backend when deployed, never displays the raw key, preserves provider/model, and truthfully falls back to device-only when the backend is absent. Legacy device key migration is one-time and account-safe.
- PLEXLA artwork: images are re-fetched with the SEVT Authorization token and rendered through Blob object URLs (bounded cache, dedupe, concurrency, placeholder fallback). Covers posters, backdrops, seasons, episodes, cast, search, Watchlist and homepage.
- Playback: HLS manifest/segments now carry Authorization; production playback uses authenticated HLS instead of unauthenticated direct `<video>` URLs; unsupported browsers show an explicit message.
- Versions: `main.js?v=48`, PLEXLA `?v=28`, connector config `?v=4`.
- Not deployed: Supabase migration 0004 and Edge Function; production cross-device AI credential sync awaits owner deployment. Authenticated production playback/artwork remains owner acceptance.
## Revision 01.9 — Gate A.0.3 — Permanent Production Endpoint Integration

- Authoritative PLEXLA endpoint set to `https://plexla-sinistero.duckdns.org` in `connector-config.js`; no public IP is hardcoded.
- Production chain verified: DuckDNS A record -> router TCP 443 -> Caddy on Media PC -> Connector 127.0.0.1:4000 -> Plex 32400.
- Trusted Let's Encrypt certificate confirmed (valid to 2027-03-02); anonymous root, invalid-token library, `/health` and artwork requests return 401; public `/local/status` returns 404.
- CORS verified from the exact SEVT origin; unauthorized origin receives no ACAO grant. No credentials in responses.
- Frontend cache versions: `main.js?v=46`, `apps/plexla.html?v=26`, `connector-config.js?v=2`; live deployment verified.
- Obsolete Quick Tunnel/Main PC bridge references removed from active production; stale `trycloudflare.com` overrides are refused.
- Authenticated production library/playback, Main PC independence, Media PC reboot and DuckDNS recurrence remain owner-side; not claimed.
- Tests: production transport/security PASS; authenticated media tests BLOCKED pending owner session.

## Revision 01.9 — Gate A.0.2-R1 — Installer Security & Local Readiness

- Credential storage corrected: protected ACLs (SYSTEM + Administrators) are applied and verified before the Plex token is written. ACL failure aborts installation before a token or startup task exists.
- `Set-PlexlaAcl` replaced silent `icacls` calls with .NET ACL construction, inheritance protection, read-back verification and broad-identity rejection (Everyone/Users/Authenticated Users).
- Media access defaults to a UUID allowlist; empty denies; `all` requires typing ALL. Runtime default deny implemented.
- Local-only installation mode added; no domain, Cloudflare, router change or public exposure required. Remote activation is a separate status.
- Installer completion reports actual Node, credential-protection, connector, Plex, library and startup results; essential failures exit non-zero.
- InspectOnly reports package version/integrity, Node compatibility and protected-storage status without changes.
- Node.js 26 compatibility documented/tested; no npm dependencies.
- R1 ZIP, R1 installation manual and R1 report delivered; package integrity manifest regenerated.
- Not performed: Media PC installation, ACL runtime read-back, remote activation, owner-history import.

## Revision 01.9 — Gate A.0.2 — Dedicated Media Server Connector & Production Cutover

- Contained the insecure Bridge v1: stopped the Plexer quick tunnel and the unauthenticated bridge process on the Main PC; port 4000 is closed. A protected local backup was preserved and is not distributed.
- Rebuilt the connector runtime: config loader (`%ProgramData%\PLEXLA\config.json` + env overrides), loopback bind, SHA-256 auth cache, UUID allowlist, narrow read-only Plex allowlist (removed the broad colon-path rule and `/identity` proxy), browser-header filtering, redirect token stripping, local management endpoint, version and graceful shutdown.
- Added the complete `PLEXLA_Media_Server_Connector_v2` Windows package: guided installer with inspection/elevation/Node detection/port checks, protected config and token ACLs, scheduled task at boot, start/stop/restart/status/diagnostics/update/uninstall, transport decision and Caddy template, owner-history dry-run wrapper, checksums.
- PLEXLA frontend: identity initializes before media; HTTP 400/transient library failures enter a bounded retry state and recover automatically; retired Quick Tunnel overrides are refused; deployment endpoint moved to `connector-config.js`; cache v45/v25.
- Cloudflare restriction reviewed: current Service-Specific Terms disallow serving video through the CDN on Free/Pro/Business without paid video services. The named tunnel is prepared but compliance-gated; remote video activation is blocked pending the owner's transport decision.
- Verification: launch flow 13/13; Gate A 59 checks 0 FAIL; Gate A.0.2 recovery 27 checks 0 FAIL including 11 viewports; connector security 18/18; Windows scripts parser-validated and inspection mode executed; ZIP checksum-valid.
- Not performed: Media PC installation, domain/tunnel activation, remote production verification, owner-history import, real Supabase RLS/cross-device verification.

## Revision 01.9 — Gate A.0.1 — Production Activation & Authentication Correction

- **Fixed `REG-SEVT-PLEXLA-LAUNCH`.** The SEVT Media tile launched PLEXLA with a bare `location.href`, bypassing `openApp()` — the only code writing the PLEXLA launch marker. A signed-in user therefore reached PLEXLA with no launch context and saw the "Exclusive to SEVT" popup. The tile, `openApp()` and the legacy app map now use one `launchPlexla(url)` path; `markPlexlaLaunch()` writes a one-time `{from:'sevt',at,uid}` marker to both `localStorage` and `sessionStorage`.
- PLEXLA consumes the marker once into a per-tab `plexla.session`: refresh and in-app back-navigation stay authorized; new tabs and direct URLs require the SEVT tile; forged account markers are rejected; sign-out clears all launch/session state. Account switching now requires a fresh authorized launch instead of inheriting the previous account's view.
- Live Connection Monitor: green "Connected to Plex Library" now requires the bridge to report `upstream:"online"`. A legacy bridge v1 `{ok:true}` response shows amber **"Connection unverified"** rather than a false green.
- Added `PLEXLA_GateA.0.1_Production_Activation_Guide.md`: activation order, migration 0003 pre/post checks, bridge v2 installation, owner-history dry run/import, recovery and rollback, and owner acceptance scenarios.
- Verification on current code: real-browser SEVT→Media→tile flow 13/13 PASS (includes refresh, repeated launch, direct/unauth/forged restriction); Gate A suite 59 checks, 0 FAIL (6 PARTIAL), mock bridge/DB.
- Not completed here (owner actions): migration 0003 applied to production, bridge v2 deployed, owner-history import run, real production account session verified, physical Tesla testing.
- Cache versions: `main.js?v=44`, `apps/plexla.html?v=24`.

## Revision 01.9 — Gate A — Unified Accounts, Secure Media Connection & Live Monitoring

- PLEXLA now uses the authenticated SEVT Supabase account as its only identity; the ordinary Plex Home profile linking, switching, unlinking and PIN UI is removed. The header shows the SEVT account chip.
- Added account-scoped `media_state` (migration 0003) for playback progress, watched state, queued next episodes, Continue Watching and recently played; the shared Plex library's private view state is no longer used for ordinary users.
- Playback saves progress every ~10 seconds and on pause/stop/end; completion queues the next episode; Resume uses the account offset. Gate A no longer sends Plex progress/scrobble calls.
- Bridge v2 validates Supabase JWTs, enforces a read-only media allowlist and CORS, and keeps the Plex admin token server-side. SQL migration, bridge env/deploy and owner-history import instructions are included.
- Added exclusive SEVT launch gating: direct PLEXLA URLs without a valid SEVT launch context show a blurred generic "Exclusive to SEVT" interface; Open SEVT / Register / Sign In links use the existing flows.
- Added the PLEXLA Live Connection Monitor: authenticated upstream `/health`, green Connected, amber Reconnecting, red Disconnected, checking state, 10 s normal / 5 s recovery / 15–30 s backoff, auto-refresh on recovery, outage banner, cached content and diagnostics (latency, last success/failure, retries, AutoSync independence).
- Gate A.1 requirements (larger CW, persistent/replacing preview, no X, audio toggle, universal TV cards) are recorded as reserved and not started.
- Cache versions: `main.js?v=43`, `apps/plexla.html?v=23`.
- Verification: 58 executed Gate A checks, 0 FAIL (6 PARTIAL); mock bridge/DB/browser. Production bridge deployment, migration 0003, owner-history import and private-server tests remain owner-side.

## Revision 01.8C — Universal Contextual Menus & Smart Discovery

- One centralized contextual-action registry now powers desktop right-click and touchscreen three-dot menus across posters, Continue Watching, episodes, seasons, lists, collection pages and detail pages.
- Actions adapt to media type and state: Play/Resume/Restart, information, technical details, open series/season, next episode, mark watched/unwatched, browse cast, more from director, edit metadata, More Like This and Watchlist.
- Menus support keyboard arrows, focus restoration, Escape and outside-click dismissal, viewport clamping, a single open menu, and a scrollable compact sheet on short landscape viewports.
- Watched-state actions confirm series/season scope, use the Plex scrobble endpoint, refresh golden ticks/progress and show success/failure feedback.
- Added PLEXLA Smart Discovery: More Like This, Because You Watched, Recommended for You, Hidden Gems, related cast/director and Surprise Me. Ranking uses genres, cast, directors, release era, ratings and the active profile's viewing history; explanations reflect actual inputs.
- Discovery settings control enablement, individual rows, watched inclusion, unwatched preference, movies/TV and Surprise scope. Discovery rows integrate with the unified homepage arrangement (show/hide/reorder).
- Added a profile-scoped PLEXLA Watchlist with add/remove actions, a dedicated grid/list view, search, type/watched filters, sorting, ticks, a homepage row and AutoSync persistence under `data.plexla.profiles[profile].watchlist`. It is not the native Plex Watchlist.
- Discovery uses the bounded homepage summary pool (up to 120 movies/shows), cached per profile/reference; it does not fetch full detail for every candidate.
- Cache versions: `main.js?v=42`, `apps/plexla.html?v=22`.
- Verification: 94 executed checks — 27 contextual-menu checks plus 67 discovery/Watchlist/regression/responsive checks — 0 FAIL on the mock. Real Plex Home isolation, production Supabase, real-server watched-state and physical touch remain owner-side.

## Revision 01.8B.2 — Cinematic Homepage Experience

- Motion Preview is now a large cinematic overlay: a three-second hover (desktop) or three-second stationary long-press (touch) expands the preview upward from the selected Continue Watching poster over Featured Spotlight, with a poster-preserving "Loading preview…" state and expansion only after a decodable frame.
- Desktop pointer exit collapses back to the poster; touch previews stay open after finger release and dismiss via a 40 px Close button, Escape or navigation. Spotlight rotation pauses and resumes.
- Continue Watching enlarged to 160/140/128/112 px, with a circled unique-item count and device-aware "hover/hold 3 seconds" instruction.
- Recently Added Episodes now uses the television-series portrait poster, with the series title and separate S/E labels that open the exact series, season and episode.
- Replaced visible horizontal scrollbars with premium overlay arrows, smooth animated scrolling, boundary-aware visibility, touch scrolling and an end-of-row More tile only when additional media exists.
- More opens a dedicated in-app complete-section view with search, sort, progressive retrieval, deduplication and restored home scroll/carousel positions.
- Preview remains muted, loops the exact selected segment, uses one video element and never reports timeline progress or changes watch state.
- Settings: enable, desktop/touch activation toggles, 3/4/5-second desktop and touch delays, 4/6/8/10-second duration, random/previously-watched scenes. Legacy 600 ms defaults migrate to 3 seconds.
- Cache versions: `main.js?v=41`, `apps/plexla.html?v=21`.
- Verification: 80 checks across CP01–CP30, HC01–HC15, MC01–MC20 and eleven viewports — 0 FAIL on the development mock plus a real 24-second H.264/AAC video. Real Plex Home token isolation, real-server watch-state and physical touch hardware remain owner-side.

## Revision 01.8B.1 — Unified Media Experience

- PLEXLA reuses the existing SEVT Supabase session — no second routine login. Signed-in users restore their linked media profile automatically.
- Added a premium profile selector with Plex Home profile cards, PIN-protected selection, invalid-PIN feedback, switching and unlinking. PINs are never stored.
- PLEXLA preferences now sync through the existing `user_settings` architecture (`data.plexla`) with revision-based conflict handling, non-destructive migration and profile isolation.
- Sidebar pinning now moves items into the pinned group, shows a full golden outline, supports drag-and-drop plus Move Up/Down, and persists/syncs the order.
- Continue Watching posters enlarged from 120/104/96/84 to 144/124/114/100 px while keeping 2:3 contained artwork.
- Removed the separate Next Episodes homepage row and its customization entry; next-up episodes and completed-item removal are integrated into one deduplicated Continue Watching row.
- Added small circled golden watched ticks to movie, series, season and episode cards; partial viewing keeps its progress bar and no tick.
- Added PLEXLA Motion Preview: a 600 ms hover inside Continue Watching plays a muted, randomly selected 6-second looping segment of the exact movie/episode, with fixed card dimensions and immediate poster restoration. Settings cover enable, delay, duration and random/previously-watched scene selection.
- Preview playback is fully separate from normal playback reporting: no timeline updates, no watch-state or Resume changes.
- Cache versions: `main.js?v=40`, `apps/plexla.html?v=20`.
- Verification: 76 checks across UA01–UA20, HP01–HP22, MP01–MP22 and eleven viewports — 0 FAIL on the development mock. Real Plex Home token isolation, production Supabase round-trip and physical Tesla testing remain owner-side.

## Revision 01.8B — Comprehensive Media Information

- Added an on-demand detailed metadata engine (MDM) with a 5-minute cache, in-flight request de-duplication, a per-view sequence guard, structured request states, and a children cache. Detail metadata is no longer fetched for entire libraries.
- Replaced the basic detail popup with premium full-surface pages:
  - Movie page: cinematic hero (poster + background), original title, tagline, year, runtime, genres, ratings with sources, progress/remaining, Play / Resume / Restart, overview with Read more, details, cast with characters, crew with roles, and a full technical panel.
  - Series page: overview, seasons grid with per-season progress, Play next episode, cast and crew.
  - Season page: parent-series context, season switcher, ordered episode list with landscape thumbnails and progress.
  - Episode page: exact episode identity, wide artwork, synopsis, guest cast, crew, technical details, previous/next episode, breadcrumbs.
  - Person page: related media from the user's own library.
  - Music: artist, album and track pages with square artwork, album grid and track list.
- Technical information now covers container, size, bitrate, resolution, dimensions, codecs, frame rate, bit depth, HDR/Dolby Vision, and every video/audio/subtitle stream, including multiple media versions.
- Library filters gained country, audio-language and subtitle-availability options, sourced from listing metadata where the server exposes it.
- Library browsing context (library, sort, filters, view, scroll) is preserved when opening and closing detail pages; a breadcrumb/back stack covers series → season → episode.
- Delayed detail responses can no longer overwrite a newer detail view.
- Cache versions: `main.js?v=39`, `apps/plexla.html?v=19`.
- Verification: MI01–MI35 plus an eleven-viewport sweep; 52 mock checks, 0 FAIL. Real-server streaming and physical Tesla testing remain owner-dependent.

## Revision 01.8A — Gate C.1 (Library QA Completion)

- Continue Watching now shows real movie/series posters in compact 2:3 cards (`object-fit: contain`), with a graceful placeholder when artwork fails.
- Added decade, content-rating, resolution, director and actor filters.
- Raised the retrieval cap from 5,000 to 20,000 items; a 6,000-item library is reachable and searchable.
- Restyled the library toolbar to the premium dark identity.
- Added a global library-view guard against outdated responses.
- Measured first-card times of ~125–140 ms for 25/100/1,000/6,000-item mock libraries.
- Cache versions: `main.js?v=38`, `apps/plexla.html?v=18`.

## Revision 01.8A — Gate C (Advanced Library Browsing)

- Dedicated movie and TV library interfaces with Recommended / Library / Recently Added / Unwatched modes.
- Sorting, filtering, library-specific search, poster grid, list view and adjustable poster sizes with per-library preferences.
- Continue Watching portrait-card correction (completed and hardened in Gate C.1).
- Cache versions: `main.js?v=37`, `apps/plexla.html?v=17`.

## Revision 01.8A — Gate B.4.2 (Account AutoSync)

- Automatic saving and retrieval of SEVT account preferences, visible sync indicator beside the profile button, offline recovery, Realtime reconnection and pending-change preservation. See `SEVT_ACCOUNT_SYNC.md`.
