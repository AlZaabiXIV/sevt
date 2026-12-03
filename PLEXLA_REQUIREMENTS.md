# Plexla Development Requirements Ledger

Implementation and verification are tracked separately. "Verified" means an executed browser test confirmed the behaviour through the actual interface (development-only mock Plex API unless stated otherwise).

> Application identity: **Plexla — Your Media. Your Way.** (Powered by SEVT). Rebranded from the former "PLEXer" name in Gate B.1. Canonical application: `apps/plexla.html`; the legacy `apps/plexer.html` path is a compatibility redirect.

## Gate A — Media Data Engine (Revision 01.8A)

| ID | Feature | Revision | Implementation | Verification | Dependency |
|----|---------|----------|----------------|--------------|------------|
| A01 | Structured PMDE request states across data paths | 01.8A | Complete | Verified (A01–A14) | — |
| A02 | Section-level error presentation + Retry | 01.8A | Complete | Verified | — |
| A03 | Genuine network failure distinguished from empty | 01.8A | Complete | Verified | — |
| A04 | Request timeout + Retry | 01.8A | Complete | Verified | — |
| A05 | 401 authentication state | 01.8A | Complete | Verified | — |
| A06 | 403 authorization state | 01.8A | Complete | Verified | — |
| A07 | Unsupported capability state | 01.8A | Complete | Verified | — |
| A08 | Invalid/malformed response handling | 01.8A | Complete | Verified | — |
| A09 | Independent section recovery | 01.8A | Complete | Verified | — |
| A10 | Retry recovers section | 01.8A | Complete | Verified | — |
| A11 | Library-browse failure + Retry | 01.8A | Complete | Verified | — |
| A12 | Custom-row failure | 01.8A | Complete | Verified | — |
| A13 | Media-search failure | 01.8A | Complete | Verified | — |
| A14 | Outdated-response guard (search/detail/picker/library) | 01.8A | Complete | Verified | — |
| LIMIT-A1 | Independent incremental homepage rendering (replace Promise.all blocking) | later | Not started | — | Gate A limitation |
| LIMIT-A2 | Context-sensitive HTTP 404 classification (core vs optional) | later | Not started | — | Gate A limitation |
| LIMIT-A3 | Individual stale-response verification for library/detail/Spotlight-search | later | Not started | — | Gate A limitation |

## Gate B — Unified Homepage Ordering (Revision 01.8A)

| ID | Feature | Revision | Implementation | Verification | Dependency |
|----|---------|----------|----------------|--------------|------------|
| GATEB | Unified built-in + custom homepage arrangement | 01.8A | Complete — prefs.arrangement ordered list, one renderer | Verified (B01–B12 + regression) | — |
| B01 | Legacy config migration (idempotent, non-destructive) | 01.8A | Complete | Verified | — |
| B02 | Move custom row above built-in (Move Up) | 01.8A | Complete | Verified | — |
| B03 | Move built-in below custom (Move Down) | 01.8A | Complete | Verified | — |
| B04 | Multiple custom rows incl. two same library | 01.8A | Complete | Verified | — |
| B05 | Hide preserves position; restore to position | 01.8A | Complete | Verified | — |
| B06 | Rename preserves identity + position | 01.8A | Complete | Verified | — |
| B07 | Change library/mode keeps position | 01.8A | Complete | Verified | — |
| B08 | Persistence after refresh | 01.8A | Complete | Verified | — |
| B09 | Viewport transitions preserve arrangement | 01.8A | Complete | Verified | — |
| B10 | Sidebar unpin independence | 01.8A | Complete | Verified | — |
| B11 | Remove row removes config only (no media/library deletion) | 01.8A | Complete | Verified | — |
| B12 | Restore default arrangement (non-destructive) | 01.8A | Complete | Verified | — |

## Gate B.1 — Plexla Rebranding (Revision 01.8A)

| ID | Feature | Revision | Implementation | Verification | Dependency |
|----|---------|----------|----------------|--------------|------------|
| BRAND | Official name Plexla; canonical `apps/plexla.html`; legacy `apps/plexer.html` redirect (query+fragment preserved) | 01.8A | Complete | Verified (BR01–BR28) | — |
| BRAND-LOGO | Horizontal logo integrated in primary branding (sidebar) | 01.8A | Complete | Verified | — |
| BRAND-ICON | Square icon: app icon, favicon (.ico), apple-touch, SEVT media tile, compact/collapsed header | 01.8A | Complete | Verified | — |
| BRAND-MIG | Storage keys `plexer.*` → `plexla.*` (non-destructive, legacy fallback, idempotent) | 01.8A | Complete | Verified | legacy keys retained |
| BRAND-NAV | SEVT launcher, media tile, openApp map, AI open_app + command alias | 01.8A | Complete | Verified | — |
| CW-PORTRAIT | Continue Watching cards: compact portrait ~2:3, full poster, no crop/stretch, smaller responsive, keep progress/Resume/menu | 01.8B | Not started | — | owner-approved future change |

## Gate B.2 — Unified Brand Identity Upgrade (Revision 01.8A)

| ID | Feature | Revision | Implementation | Verification | Dependency |
|----|---------|----------|----------------|--------------|------------|
| BRAND2 | Official SEVT + PLEXLA branding from 4 approved masters (sevt-logo, sevt-app-icon, plexla-logo, plexla-app-icon) | 01.8A | Complete | Verified (BG01–BG25) | — |
| BRAND2-PLATE | Removed previous white backing plates; logos/icons display directly on dark surfaces | 01.8A | Complete | Verified | — |
| BRAND2-SEVT | SEVT header logo + compact icon + favicon + PWA icons (from sevt-app-icon) + share page | 01.8A | Complete | Verified | — |
| BRAND2-PLEXLA | PLEXLA metallic horizontal logo + square icon + favicon/apple-touch + SEVT Media tile | 01.8A | Complete | Verified | — |

## Gate B.3 — Enhanced Logo Visibility & Full-Surface Icon (Revision 01.8A)

| ID | Feature | Revision | Implementation | Verification | Dependency |
|----|---------|----------|----------------|--------------|------------|
| BRAND3 | Enlarge SEVT (~120×40→210×70) and PLEXLA (~93×30→186×60) horizontal logos | 01.8A | Complete — responsive sizing, aspect preserved | Verified (BS01–BS05) | — |
| BRAND3-TILE | Full-surface PLEXLA SEVT-Media tile (approved icon IS the button, 128px, no plate/wrapper) | 01.8A | Complete — trimmed square derivative + transparent tile | Verified (BS06–BS10) | — |

## Gate B.4 — Account Synchronization & Authentication Reliability (Revision 01.8A)

| ID | Feature | Revision | Implementation | Verification | Dependency |
|----|---------|----------|----------------|--------------|------------|
| SYNC | SASS cross-device sync: hydrate-gate, field-level diff + merge, rev CAS, realtime + reconnect, offline retry, diagnostics/status | 01.8A | Complete | Verified — mock 2-context (28 checks) | real Supabase / multi-device = owner |
| SYNC-ISO | Account isolation (lastAccountId guard; no cross-account local leak) | 01.8A | Complete | Verified (mock) | — |
| SYNC-SQL | `supabase/migrations/0002_account_sync.sql` (rev column, grants, realtime; RLS kept) | 01.8A | Provided (idempotent) | Not applied to live DB | owner runs in SQL Editor |
| SYNC-SITES | custom_sites insert includes user_id (was failing NOT NULL/RLS) | 01.8A | Complete | Verified (mock) | — |
| THEMEBTN | Removed redundant header theme button (Settings + account menu remain) | 01.8A | Complete | Verified | — |

## Gate B.4.1 — Synchronization Finalization (Revision 01.8A)

| ID | Feature | Revision | Implementation | Verification | Dependency |
|----|---------|----------|----------------|--------------|------------|
| SYNC-SCOPE | Gadget enable/disable/visibility moved to per-ADS-profile (`layouts[id].__visible`) | 01.8A | Complete | Verified (mock: desktop hides Weather, compact keeps it) | — |
| SYNC-RESTORE | Non-destructive layout restore: clamp to canvas + resolve overlap visually (never saved); My Sites autofit not persisted | 01.8A | Complete | Verified (overlap resolved; SYNC18 no overwrite) | — |
| SYNC-IMPORT | Local-vs-cloud recovery: import device prefs, import current-profile layout, keep cloud, sanitized export | 01.8A | Complete | Verified (Account sync UI) | — |
| SYNC-NOREV | noRev fallback surfaces a warning; conflict-safe requires migration 0002 | 01.8A | Complete | Verified (diagnostics) | owner runs SQL |
| SYNC-MIG | Complete idempotent `0002_account_sync.sql` + downloadable copy, pre/post checks, recovery | 01.8A | Provided | Not applied to live DB | owner runs SQL |

## Gate B.4.2 — SEVT AutoSync (Revision 01.8A)

| ID | Feature | Revision | Implementation | Verification | Dependency |
|----|---------|----------|----------------|--------------|------------|
| AUTOSYNC | Header AutoSync indicator left of profile; states Synced/Syncing/Failed/Offline/Pending/Loading | 01.8A | Complete | Verified (mock: states, placement, compact/mobile) | — |
| AUTOSAVE | Automatic save of all supported prefs + gadget geometry (debounced) | 01.8A | Complete | Verified | — |
| AUTORECOVER | Automatic recovery on online/visibility + reconcile fallback; pending persisted per account | 01.8A | Complete | Verified (AS15/16) | — |
| RT-RECONNECT | Realtime drop detect + reconnect + reconcile | 01.8A | Complete | Verified (simulated drop; real websocket owner) | — |

## Gate C — Advanced Library Browsing + Continue Watching Portrait (Revision 01.8A)

| ID | Feature | Revision | Implementation | Verification | Dependency |
|----|---------|----------|----------------|--------------|------------|
| CW-PORTRAIT | Continue Watching compact portrait 2:3 cards, complete artwork (object-fit contain), correct movie/series artwork | 01.8A | Complete | Verified (CW01-10 mock) | — |
| GATEC-LIB | Dedicated library view: modes (Library/Unwatched/Recently Added/Recommended), count, type | 01.8A | Complete | Verified (C01-C05) | — |
| GATEC-SORT | Sorting: title/release/added/rating/runtime/lastPlayed asc+desc across full dataset | 01.8A | Complete | Verified (C06-C08) | — |
| GATEC-FILTER | Filters: genre, year, watched; multi-filter, chips, remove, clear all | 01.8A | Complete | Verified (C09-C14) | — |
| GATEC-SEARCH | Library-specific search + global search heading fix (SEARCHTITLE) | 01.8A | Complete | Verified (C15/C16/C29) | — |
| GATEC-VIEW | Grid + list view, adjustable poster size (small/medium/large/xl), per-library prefs | 01.8A | Complete | Verified (C17-C21) | — |
| GATEC-PERF | Full-library paginated retrieval (200/page, cap 5000) + local sort/filter across dataset | 01.8A | Complete | Verified 25/100/1000 fixtures (C23-C25) | large >5000 capped |
| ROADMAP | Vehicle Bridge / live telemetry phase CANCELLED; Speedometer gadget retained (optional, placeholders only) | — | n/a | n/a | owner decision |

## Gate C.1 — Library QA Completion (Revision 01.8A)

| ID | Feature | Revision | Implementation | Verification | Dependency |
|----|---------|----------|----------------|--------------|------------|
| C1-ART | Real visible artwork fixtures; CW correct movie/series art; object-fit contain; failed-load fallback | 01.8A | Complete | Verified (CW01-05) | — |
| C1-RESUME | Resume path detail→Play→player with correct id/offset | 01.8A | Complete | Verified (mock, no real stream) | real Plex = owner |
| C1-SORT | Release-date + date-added sorting across dataset (distinct orders) | 01.8A | Complete | Verified (C07/C08) | — |
| C1-FILTER | Watched/year/multi-filter/clear + advanced (decade, contentRating, resolution, director, actor) | 01.8A | Complete | Verified (C09/C11/C12/C14/ADV) | country/collection/audio/subtitle unsupported in /all |
| C1-CAP | Retrieval cap raised 5,000→20,000; >5,000 items reachable + searchable | 01.8A | Complete | Verified (6000-item, search Movie 5999) | >20k local ops capped |
| C1-PERF | Measured first-cards time 25/100/1000/6000 (~125-140ms mock) | 01.8A | Complete | Measured | real server differs |
| C1-UI | Premium dark library toolbar (dark inputs/selects, gold accents) | 01.8A | Complete | Verified | — |
| C1-OUTDATED | Global library view guard (delayed request cannot overwrite newer view) | 01.8A | Complete | Verified (C26) | — |

## Gate C and later

| ID | Feature | Revision | Implementation | Verification | Dependency |
|----|---------|----------|----------------|--------------|------------|
| GATEC | Advanced library browsing (sort/filter/list/search/pagination) | 01.8A | Complete | Verified (C01–C30) | — |
| ADV-SORT | Advanced sorting + filtering (decade, rating, resolution, director, actor) | 01.8A/C.1 | Complete | Verified | — |
| MEDIA-INFO | Comprehensive media-information interfaces | 01.8B | Complete | Verified (MI01–MI35) | real server streaming = owner |
| SMART-DISC | Smart Discovery / universal contextual menus | 01.8C | Not started | — | scheduled |
| CTX-MENU | Universal contextual menus (desktop right-click + touchscreen three-dot) | 01.8C | Basic preserved | Partially verified (MI31) | full redesign 01.8C |
| RECO-SRV | Server recommendation integration | 01.8C | Not started | — | real server /hubs |
| NEXT | Next Episodes correctness/duplication | 01.8 | Implemented (basic + Play next) | Partially verified | — |
| PLAYER | Advanced playback, quality/audio/subtitle selection | 01.9 | Not started | — | — |
| REMOTE | Remote connectivity investigation + Connection Manager | 01.9 | Not started | — | — |
| COLLECT | Media collections, playlists, metadata management, server management | 01.10 | Not started | — | — |
| AI-CONCIERGE | Optional Plexla AI Concierge | 01.10 | Not started | — | — |
| 01.11 | Final parity, premium visual refinement | 01.11 | Not started | — | — |
| MANUAL | Manual Spotlight multi-item picker verify | 01.7.2 | Implemented | Partially verified | — |
| SEARCHTITLE | Search results heading replaced by grid on arrival | later | Not started | — | cosmetic |
| REAL | Actual Plex server + Tesla device testing | — | — | Owner-dependent | owner hardware/account |

## Revision 01.8B — Comprehensive Media Information

| ID | Feature | Revision | Implementation | Verification | Dependency |
|----|---------|----------|----------------|--------------|------------|
| B-ENGINE | On-demand detailed metadata engine (MDM): 5-min cache, in-flight dedup, per-view seq guard, structured states, children cache | 01.8B | Complete | Verified (MI01/MI26–MI29) | — |
| B-MOVIE | Movie page: hero (poster/art/org title/tagline/year/rating/genres/progress), Play·Resume·Restart, overview Read more, facts, cast, crew, technical | 01.8B | Complete | Verified (MI01–MI07, MI17–MI23) | real streaming = owner |
| B-TV | Series page: overview, seasons grid with progress, Play next episode, cast/crew, facts | 01.8B | Complete | Verified (MI08–MI11) | — |
| B-SEASON | Season page: series context, season switcher, ordered episode list with thumbs/progress, back to series | 01.8B | Complete | Verified (MI12–MI13, MI16) | — |
| B-EPISODE | Episode page: exact episode, wide artwork, overview, guest cast, crew, technical, previous/next, breadcrumbs | 01.8B | Complete | Verified (MI14–MI16) | — |
| B-PEOPLE | Cast/crew presentation + person page listing related media from the user's library | 01.8B | Complete | Verified (MI17–MI19) | server search coverage |
| B-TECH | Technical panel: container, size, bitrate, resolution, dimensions, codecs, fps, bit depth, HDR; video/audio/subtitle streams; multiple versions | 01.8B | Complete | Verified (MI20–MI23) | stream metadata from server |
| B-MUSIC | Artist / album / track pages: square artwork, album grid, track list, playback | 01.8B | Complete | Verified (MI24) | music library required |
| B-FILTER | Country, audio-language, subtitle-availability filters from listing metadata (when the server exposes it), alongside all existing filters | 01.8B | Complete | Verified (ADV checks) | real Plex `/all` may omit fields |
| B-STATE | Detail overlay preserves library context (library, sort, filters, view, scroll); breadcrumb + back stack for series→season→episode | 01.8B | Complete | Verified (MI16, MI30) | — |
| B-RESP | Responsive media pages at all eleven viewports; no horizontal overflow; touchscreen controls | 01.8B | Complete | Verified (RVP sweep) | physical Tesla = owner |
| B-OUTDATED | Delayed detail responses cannot overwrite a newer detail view (movie and series) | 01.8B | Complete | Verified (MI28–MI29) | — |
| B-TEST | MI01–MI35 plus eleven-viewport sweep: 52 checks, 0 FAIL (development mock) | 01.8B | Complete | Verified | real server = owner |

### Outstanding after 01.8B

| ID | Item | Status | Notes |
|----|------|--------|-------|
| OUT-SYNC | SEVT AutoSync AS04/AS05/AS07/AS19 + production Supabase verification | Outstanding | owner-side confirmation |
| OUT-STREAM | Real Plex-server streaming/transcoding verification | Owner-dependent | mock playback path only |
| OUT-PREF | PLEXLA per-library preferences remain browser-local | By design | account-wide sync deferred |
| OUT-CAP | Retrieval cap 20,000 items | Documented | larger local operations capped; scalable retrieval = 01.9 |
| OUT-META | Country/audio/subtitle filter values depend on server listing metadata | Server-dependent | request a detail index if absent |
| OUT-COLL | Collection filtering | Deferred | 01.10 |

Status legend: Complete / Implemented / Partial / Not started. Verification is distinct from implementation.

## Revision 01.8B.1 — Unified Media Experience

| ID | Feature | Revision | Implementation | Verification | Dependency |
|----|---------|----------|----------------|--------------|------------|
| B1-SEVT-AUTH | PLEXLA reads the existing SEVT Supabase session; no second routine login | 01.8B.1 | Complete | Mock-verified (UA01/UA02) | real Supabase session = owner |
| B1-HOME | Plex Home profile discovery via bridge `/home/users`, profile cards, switching | 01.8B.1 | Complete (client) | Mock-verified (UA03/UA05/UA09) | real bridge per-user tokens = blocked |
| B1-PIN | Four-digit PIN modal, masked entry, keypad + keyboard, invalid feedback; PIN never stored | 01.8B.1 | Complete | Mock-verified (UA06/UA07/UA19) | genuine Plex PIN = bridge |
| B1-ISO | Per-profile watch history, Resume, libraries and preferences; cache clearing on switch | 01.8B.1 | Complete | Mock-verified (UA10–UA12, UA15) | real Plex profiles = bridge |
| B1-SYNC | PLEXLA prefs sync through `user_settings.data.plexla` with rev CAS, debounce and pending recovery | 01.8B.1 | Complete | Mock Supabase (UA13/UA14) | real Supabase = owner |
| B1-MIGRATE | Non-destructive local→account preference migration; new profile starts isolated | 01.8B.1 | Complete | Mock-verified (UA16) | — |
| B1-SIGNOUT | SEVT sign-out / account change invalidates the linked media context | 01.8B.1 | Complete | Verified (UA17) | — |
| B1-PINSIDE | Pinning appends after existing pins; pinned items move into the pinned group | 01.8B.1 | Complete | Verified (HP01/HP02) | — |
| B1-PINFRAME | Full golden outline on pinned sidebar buttons | 01.8B.1 | Complete | Verified (HP03) | — |
| B1-PINORDER | Manual reorder by drag-and-drop and Move Up/Down; persists and syncs | 01.8B.1 | Complete | Verified (HP04–HP07) | — |
| B1-CW-SIZE | Continue Watching enlarged to 144/124/114/100 px (desktop/compact/tablet/phone), 2:3 contained artwork | 01.8B.1 | Complete | Verified (HP08/HP09) | — |
| B1-NEXT | Separate Next Episodes row and customization entry removed; next-up integrated into Continue Watching | 01.8B.1 | Complete | Verified (HP10/HP11/HP22) | — |
| B1-DEDUPE | One current card per series; completed items removed; in-progress preferred | 01.8B.1 | Complete | Verified (HP12–HP16) | server On Deck authoritative |
| B1-TICK | Golden circled watched ticks on movie/series/season/episode cards; partial shows progress only | 01.8B.1 | Complete | Verified (HP17–HP21) | — |
| B1-MP | PLEXLA Motion Preview: hover-only in Continue Watching, 600 ms delay, random segment, muted 6 s loop, fixed card size, immediate restore | 01.8B.1 | Complete | Mock video verified (MP01–MP22) | direct-play media only |
| B1-MP-SAFE | Preview never reports timeline/progress or alters watch state | 01.8B.1 | Complete | Verified (MP13/MP14) | real Plex = owner |
| B1-MP-SET | Motion Preview settings (enable, delay, duration, scene mode) sync through PLEXLA preferences | 01.8B.1 | Complete | Verified (MP19; settings screenshot) | — |
| B1-TEST | UA01–UA20, HP01–HP22, MP01–MP22 plus eleven viewports | 01.8B.1 | Complete | 76 checks, 0 FAIL (mock) | real server/Tesla = owner |

### Outstanding after 01.8B.1

| ID | Item | Status | Notes |
|----|------|--------|-------|
| OUT-HOME | Real Plex Home per-user profile switching | **Blocked** | The bridge forwards a single administrator token. Genuine isolation needs bridge support for per-user Plex tokens (or Plex OAuth) and must not be faked. |
| OUT-SB | Production Supabase verification of `data.plexla` | Owner-dependent | Mock Supabase verified; owner should confirm RLS and round-trip once signed in. |
| OUT-PREVIEW | Real-server Motion Preview watch-state check | Owner-dependent | Direct-play only; verify a real preview does not create progress history. |
| OUT-STREAM | Real Plex playback/transcode | Owner-dependent | UI path only. |
| OUT-PREF | PLEXLA preferences are now account-synced when signed in; guest mode remains local | Complete (account) | Guest local-only is intentional. |
| OUT-CAP | 20,000-item local retrieval cap | Documented | Scalable retrieval = 01.9. |
| OUT-COLL | Collection filtering | Deferred | 01.10. |
| OUT-TESLA | Physical Tesla verification | Owner-dependent | Browser-emulated only. |

## Revision 01.8B.2 — Cinematic Homepage Experience

| ID | Feature | Revision | Implementation | Verification | Dependency |
|----|---------|----------|----------------|--------------|------------|
| B2-CINEMA | Motion Preview moved from the portrait card into a large cinematic overlay that expands upward from the poster over Featured Spotlight | 01.8B.2 | Complete | Verified with real video (CP01–CP11, CP20–CP22) | direct-play media |
| B2-ACTIVATE | 3-second desktop hover and 3-second touchscreen stationary long-press; short taps and swipes unchanged | 01.8B.2 | Complete | Verified (CP01–CP05, CP12–CP17) | touch hardware = owner |
| B2-LOADING | Poster-preserving "Loading preview…" indicator; expansion only after first decodable frame | 01.8B.2 | Complete | Verified (CP04/CP05) | — |
| B2-CLOSE | Desktop pointer-exit collapse, touch-persistent preview, Close button, Escape, manual-dismiss lockout | 01.8B.2 | Complete | Verified (CP11, CP13–CP14, CP30) | — |
| B2-SPOTLIGHT | Spotlight rotation pauses during preview and resumes afterwards; works with Spotlight disabled | 01.8B.2 | Complete | Verified (CP19, CP29) | — |
| B2-SAFE | Preview still never reports timeline/progress and never changes Resume offsets | 01.8B.2 | Complete | Verified (CP23) | real server = owner |
| B2-CW | Continue Watching enlarged to 160/140/128/112 px with circled unique count and device-aware instruction | 01.8B.2 | Complete | Verified (HC01–HC07) | — |
| B2-EPISODES | Recently Added Episodes uses series portrait artwork with series title and S/E labels | 01.8B.2 | Complete | Verified (HC08–HC10) | server parent metadata |
| B2-EPNAV | Series title, season label and episode label independently open the exact series/season/episode | 01.8B.2 | Complete | Verified (HC11–HC15) | — |
| B2-CAROUSEL | Hidden scrollbars, overlay arrows, smooth scrolling, boundary visibility and touch scrolling | 01.8B.2 | Complete | Verified (MC01–MC08, MC18–MC19) | — |
| B2-MORE | End-of-row More only when additional media exists; correct collection semantics | 01.8B.2 | Complete | Verified (MC09–MC14) | — |
| B2-COLLECTION | Dedicated complete-section view with search, sort, progressive retrieval, deduplication and back-state restore | 01.8B.2 | Complete | Verified (MC11–MC17) | 20k local cap remains |
| B2-STATE | Home vertical scroll and horizontal carousel positions restored after More | 01.8B.2 | Complete | Verified (MC17) | — |
| B2-TEST | CP01–CP30, HC01–HC15, MC01–MC20 and eleven viewports | 01.8B.2 | Complete | 80 checks, 0 FAIL (mock + real video) | real server/Tesla = owner |

### Outstanding after 01.8B.2

| ID | Item | Status | Notes |
|----|------|--------|-------|
| OUT-HOME | Genuine per-user Plex Home isolation | Blocked | Bridge forwards one administrator token; requires per-user token/OAuth bridge support in 01.9. |
| OUT-PREVIEW | Real-server preview watch-state verification | Owner-dependent | Mock + real video fixture verified; real Plex server must be checked. |
| OUT-TOUCH | Physical touchscreen long-press | Owner-dependent | Browser-emulated pointer/touch events used. |
| OUT-SB | Production Supabase PLEXLA sync | Owner-dependent | Mock REST verified. |
| OUT-STREAM | Real transcoding/streaming | Owner-dependent | Preview is direct-play only. |
| OUT-CAP | 20,000-item local retrieval cap | Documented | Scalable retrieval remains 01.9. |
| OUT-COLL | Collection management/filtering | Deferred | 01.10. |

## Revision 01.8C — Universal Contextual Menus & Smart Discovery

| ID | Feature | Revision | Implementation | Verification | Dependency |
|----|---------|----------|----------------|--------------|------------|
| C-REGISTRY | Centralized contextual-action registry with labels, types, availability, handlers, feedback and confirmation | 01.8C | Complete | Verified (CM01–CM22) | — |
| C-MENU | Desktop right-click + touchscreen three-dot across posters, Continue Watching, episodes, seasons, lists, collections, detail pages | 01.8C | Complete | Verified (CM01/02/06/07/13/22) | — |
| C-ACTIONS | Type-aware Play/Resume/Restart, info, technical, series/season, next episode, watched, cast/director, edit | 01.8C | Complete | Verified (CM04–CM09, CM21) | server capabilities |
| C-WATCHED | Watched/unwatched actions with series/season confirmation, server ack, tick/progress refresh, error restore | 01.8C | Complete | Verified (CM10–CM12) | real server = owner |
| C-A11Y | Keyboard arrows/focus, Escape, outside click, viewport clamping, one menu, focus restore | 01.8C | Complete | Verified (CM14–CM19) | — |
| D-ENGINE | Smart Discovery scoring from summary metadata: genres, cast, directors, year, ratings, viewing history | 01.8C | Complete | Verified (SD01–SD06) | bounded sample |
| D-MLT | More Like This from context menu and detail page with explanations; reference excluded; deduplicated | 01.8C | Complete | Verified (SD01–SD07) | — |
| D-BECAUSE | Because You Watched from the active profile's real history; hidden when no history | 01.8C | Complete | Verified (SD08/SD09) | real history = owner |
| D-PEOPLE | Related actor/director discovery from genuine role/director metadata | 01.8C | Complete | Verified (SD10/SD11) | server metadata |
| D-REC | Recommended for You from profile genre/cast/director affinity; requires history | 01.8C | Complete | Verified (SD row) | — |
| D-HIDDEN | Hidden Gems: unwatched highly rated titles; documented alternative when stats unavailable | 01.8C | Complete | Verified (SD12) | — |
| D-SURPRISE | Surprise Me with all/movie/show/unwatched scopes; opens information, avoids repeats | 01.8C | Complete | Verified (SD13/SD14) | — |
| D-SETTINGS | Discovery settings: enable, rows, include watched, prefer unwatched, movies/TV, surprise scope | 01.8C | Complete | Verified (SD16) | — |
| D-ROWS | discovery rows integrated with unified arrangement; show/hide/reorder; bounded summary pool | 01.8C | Complete | Verified (SD17/SD18/SD22/SD24) | — |
| W-STORE | Profile-scoped Watchlist with stable type+ratingKey identity; duplicates prevented | 01.8C | Complete | Verified (WL01–WL05) | — |
| W-ACTIONS | Add/remove from context menus and detail pages; label reflects membership | 01.8C | Complete | Verified (WL01/WL04/WL05) | — |
| W-VIEW | Dedicated Watchlist: grid/list, count, search, type/watched filters, sort, ticks, media info | 01.8C | Complete | Verified (WL06–WL08) | — |
| W-SYNC | Watchlist through `data.plexla.profiles[profile].watchlist` with AutoSync, CAS and second-session restore | 01.8C | Complete | Verified (WL10–WL12) | real Supabase = owner |
| W-ISO | Watchlist isolated by authorized media profile; watched titles retained with tick | 01.8C | Partial | Architecture verified; Kid fixture empty (WL13) | real Plex Home = blocked |
| C-TEST | CM01–CM22, SD01–SD24, WL01–WL16, RG01–RG10, responsive sweep | 01.8C | Complete | 94 checks, 0 FAIL (27 contextual + 67 discovery/WL/RG/responsive) | real server/Tesla = owner |

### Outstanding after 01.8C

| ID | Item | Status | Notes |
|----|------|--------|-------|
| OUT-HOME | Genuine per-user Plex Home isolation | Blocked | Bridge single admin token; per-user token/OAuth bridge remains 01.9. |
| OUT-SB | Production PLEXLA/SEVT synchronization | Owner-dependent | Mock REST round-trip verified. |
| OUT-STREAM | Real streaming/transcoding/preview watch-state | Owner-dependent | Mock + real video fixture only. |
| OUT-TOUCH | Physical touchscreen long-press | Owner-dependent | Browser-emulated pointer events. |
| OUT-CAP | 20,000-item local retrieval cap | Documented | Discovery uses a bounded 120-item summary pool. |
| OUT-COLL | Collections/playlists/media management | Deferred | 01.10. |
| OUT-REAL-PLEX-WL | Genuine Plex Watchlist integration | Not implemented | PLEXLA Watchlist is profile-scoped account storage, not Plex's Watchlist. |

## Revision 01.9 — Gate A: Unified Accounts, Secure Media Connection & Live Monitoring

| ID | Feature | Revision | Implementation | Verification | Dependency |
|----|---------|----------|----------------|--------------|------------|
| GA-IDENTITY | SEVT Supabase UUID is the only PLEXLA identity; account chip shows SEVT name/avatar; no separate Plex profile/PIN/linking UI | 01.9A | Complete | Verified (UA01/02/05/06/12) | real Supabase = owner |
| GA-BRIDGE | Bridge v2 verifies Supabase JWTs, enforces read-only media allowlist, never exposes Plex token, restricted CORS | 01.9A | Complete (code) | Mock-verified (SC03/04/06/09/10/11) | **not deployed** |
| GA-DB | `media_state` migration (0003) with RLS per user, PK(user,server,key), indexes, grants | 01.9A | Complete (SQL) | SQL reviewed; mock table verified | **owner must apply** |
| GA-STATE | Per-account playback position, watched state, queued next episode, last played; admin Plex history never used | 01.9A | Complete | Verified (VS01/02/09/10/17) | real Supabase/stream = owner |
| GA-CW | Continue Watching built from account media_state, dedupe, queued next episode, resume offsets | 01.9A | Complete | Verified (VS01/02/06/07) | next-up = PARTIAL |
| GA-EXCLUSIVE | SEVT launch marker + session required; direct URL restricted; generic blurred shell; no private media requested | 01.9A | Complete | Verified (EA01–EA09, EA12) | frontend gate; bridge auth authoritative |
| GA-MONITOR | Live /health upstream verification; green/amber/red/checking; 10 s normal, 5 s recovery, 15–30 s backoff; diagnostics | 01.9A | Complete | Verified (LC01/02/04/06/07/09–13/15/17) | real server = owner |
| GA-RECONNECT | Automatic recovery refreshes libraries/state without manual refresh, preserves account | 01.9A | Complete | Verified (LC09–12) | — |
| GA-MIGRATE | Owner history import tool (`import-owner-history.mjs`), non-destructive, one account | 01.9A | Complete (tool) | Not executed | **owner action** |
| GA-A1 | Larger CW, persistent/replacing preview, no X, audio toggle, universal TV cards | 01.9A.1 | **Reserved — not started** | — | owner authorization |

### Outstanding after 01.9 Gate A

| ID | Item | Status | Notes |
|----|------|--------|-------|
| OUT-BRIDGE-DEPLOY | Deploy bridge v2 and configure SUPABASE_URL/ANON/PLEX_TOKEN/MEDIA_ACCESS | Owner action | Code delivered in `plexla/bridge/server.js`; current production bridge is v1 |
| OUT-MIGRATION-0003 | Apply `0003_media_state.sql` | Owner action | Required before production media-state persistence |
| OUT-HISTORY-IMPORT | Run owner history import | Owner action | `DRY_RUN=1` preview first |
| OUT-HOME | Genuine per-user Plex Home isolation | Superseded | Replaced by SEVT media_state; native Plex watch-state isolation remains unverified |
| OUT-PROD | Production Supabase/streaming/watch-state verification | Owner-dependent | Mock/browser only |
| OUT-PROGRESS | VS03–VS05 progress/pause/resume test | Partial | Mechanism implemented; fixture playback seek not exercised |
| OUT-VS18 | Concurrent media-state updates | Partial | PK/merge policy implemented; not load-tested |
| OUT-MIGRATE-REAL | Actual owner Plex history import | Not run | Tool + instructions delivered |
| OUT-A11Y | Physical touchscreen sign-in/restricted controls | Owner-dependent | Browser-emulated |

## Revision 01.9 — Gate A.0.1: Production Activation & Authentication Correction

| ID | Requirement | Implementation | Verification | Status / dependency |
|----|-------------|----------------|--------------|---------------------|
| REG-SEVT-PLEXLA-LAUNCH | Legitimate SEVT-authenticated Media tile launch must open PLEXLA without the "Exclusive to SEVT" popup, while direct/unauthorized visits stay restricted | **Root cause:** `renderMedia()` launched internal tiles with `location.href = it.internal`, bypassing `openApp()` — the only writer of the PLEXLA launch marker. PLEXLA therefore saw a valid SEVT session with no launch context and rejected it. **Correction:** `markPlexlaLaunch()` writes a one-time `{from:'sevt',at,uid}` marker to both `localStorage` and `sessionStorage`; `launchPlexla()` is now the single launch path used by `openApp()`, the Media tile and the legacy app map. PLEXLA `consumeLaunch()` validates the marker once, stores a per-tab `plexla.session` (refresh-safe), rejects forged uid markers, and clears state on sign-out. | Development-verified by real browser flow from SEVT homepage → Media tab → actual tile: 13/13 checks; Gate A suite 59 checks, 0 FAIL (mock bridge/DB). | Production owner-session verification pending. Previous Gate A tests missed the defect because they injected the marker manually instead of clicking the tile. |
| A01-LAUNCH-MARKER | Cross-tab-safe launch marker (localStorage + sessionStorage) | Complete | Verified (launch-flow AR03–AR08, AR12/AR13/AR18) | — |
| A01-CONSUME | One-time consumption, per-tab session, refresh preserve, sign-out invalidation, account-switch requires fresh launch | Complete | Verified (AR06/AR07/AR15/AR16) | — |
| A01-MONITOR | Green requires bridge-reported `upstream:"online"`; legacy `{ok:true}` bridge shows amber "Connection unverified" | Complete | Verified (LCX02/LCX03, Gate A LC suite) | real bridge v2 = owner |
| A01-ACTIVATION | Production activation guide, migration audit, bridge package, recovery steps | Complete (document) | Guide present; migration audited only (no PostgreSQL available); bridge v2 not deployed | owner actions: apply 0003, deploy bridge v2, run history dry-run/import |
| A01-TESTS | Corrective acceptance suite (AR/IR/MS/LCX/UIX) | Complete (development evidence) | See Gate A.0.1 report; production-dependent IDs marked BLOCKED | owner acceptance remains |

### Outstanding after Gate A.0.1

| ID | Item | Status | Notes |
|----|------|--------|-------|
| OUT-LAUNCH-PROD | Verify the corrected launch in the owner's real signed-in production session | Owner acceptance | Development flow verified; not the owner's live account |
| OUT-BRIDGE-V2 | Deploy Secure Bridge v2 and configure SUPABASE_URL/ANON/PLEX_TOKEN/MEDIA_ACCESS | Owner action | v1 remains live until deployed |
| OUT-MIG-0003 | Apply `0003_media_state.sql` (audited, not executed here — no psql/Docker) | Owner action | Pre/post verification queries in the file |
| OUT-IMPORT | Owner-history dry run, approval, import | Owner action | `DRY_RUN=1` first; not executed |
| OUT-PROD-STATE | Real cross-device media-state and admin-history protection | Owner-dependent | Mock/browser evidence only |
| OUT-PHYSICAL | Physical Tesla/touchscreen verification | Owner-dependent | Emulated viewports only |


## Revision 01.9 — Gate A.0.2: Dedicated Media Server Connector & Production Cutover

| ID | Requirement | Implementation | Verification | Status / dependency |
|----|-------------|----------------|--------------|---------------------|
| A02-CONNECTOR | PLEXLA Media Server Connector v2 runs on the Media PC, loopback-only, Node 18+, zero npm dependencies | Complete (`connector-package/`, `plexla/bridge/server.js`) | 18/18 connector security checks; source inspection | Not installed on Media PC (owner action) |
| A02-SECURITY | Supabase JWT verification, UUID media allowlist, read-only path allowlist, header filtering, token stripping, CORS restriction | Complete | Real mock connector: 401/403/405, path blocks, header stripping, redirect sanitization, Range 206 | Production deployment pending |
| A02-ISOLATION | Remove the broad colon-path proxy rule and `/identity` exposure; filter browser headers | Complete | IS08/IS09/IS10 PASS | — |
| A02-IDENTITY | SEVT identity renders before media initialization; Guest cannot replace a valid account on media failure | Complete (`initMediaAccount` before library load; static Guest only until session resolve) | ARX02/ARX04/ARX05/ARX08/ARX10 PASS | — |
| A02-RECOVERY | HTTP 400/transient failure is recoverable; bounded retries with 2/4/8/15 s; monitor recovery reloads library without page refresh | Complete | ARX06/ARX07, LCM03–LCM08 PASS | — |
| A02-ENDPOINT | Deployed endpoint in `connector-config.js`; production browser overrides ignored; retired Quick Tunnel override refused | Complete | RC11/RC12 PASS; live config empty | Set endpoint after transport choice |
| A02-WINDOWS | Guided installer, protected config/token ACL, scheduled task at boot, management/diagnostics/update/uninstall, migration wrapper | Complete package (27 files) | Parser-validated; `-InspectOnly` executed; checksum-valid ZIP | Installation on Media PC BLOCKED (owner) |
| A02-TRANSPORT | Named Cloudflare Tunnel prepared but compliance-gated; direct TLS/Caddy alternative documented | Complete (decision package) | Cloudflare Service-Specific Terms reviewed 2026-09-28 | Remote video transport BLOCKED pending owner choice |
| A02-MIGRATION | Owner-history dry-run wrapper; no premature writes | Complete | Script included; not run | Owner approval required |
| A02-TESTS | 76 defined acceptance tests + earlier reconciliation | Complete (report) | See Gate A.0.2 report | Many BLOCKED/PARTIAL by production dependencies |
| GA-A1 | Six visual/interaction requirements | Reserved | Not started | Awaiting Gate A.1 authorization |

### Outstanding after Gate A.0.2

| ID | Item | Status | Notes |
|----|------|--------|-------|
| OUT-MEDIA-INSTALL | Install connector on the Media PC | Owner action | ZIP + manual delivered |
| OUT-TRANSPORT | Choose compliant remote video transport | Owner decision | Cloudflare Free/Pro/Business CDN video is not compliant |
| OUT-ENDPOINT | Set public HTTPS hostname in `connector-config.js` and redeploy | Blocked by transport | PLEXLA shows "Media connector not configured" meanwhile |
| OUT-REMOTE | Verify remote library/artwork/playback from a second device | Blocked | Requires endpoint |
| OUT-IMS | Real Supabase RLS and cross-device media-state verification | Partial | Structural screenshots verified; no production user JWT here |
| OUT-IMPORT | Owner-history dry run and import | Owner action | Dry-run wrapper included |
| OUT-PHYSICAL | Physical Tesla/touch verification | Owner-dependent | Emulated viewports only |


## Revision 01.9 — Gate A.0.2-R1: Installer Security & Local Readiness

| ID | Requirement | Implementation | Verification | Status |
|----|-------------|----------------|--------------|--------|
| A02R1-ACL | Protected ACLs applied and verified before token writes; fail closed | Complete (`Set-PlexlaAcl` .NET ACL, read-back verification) | Missing-target/broad-ACE rejection executed; full Media PC ACL read-back pending | PARTIAL (owner install) |
| A02R1-POLICY | Restricted initial media allowlist; empty denies; all requires explicit confirmation | Complete (installer + runtime default deny) | Missing allowlist 403; explicit all 200 | PASS |
| A02R1-RUNTIME | Node.js 26 compatibility | Complete | Owner v26.14 syntax; local Node 26 security suite | PASS/PARTIAL exact version |
| A02R1-LOCAL | Local-only installation without domain/Cloudflare | Complete | InspectOnly + package tests | PASS (install pending) |
| A02R1-STATUS | Actual completion status; no false success | Complete | Completion gated; source | PASS |
| A02R1-PKG | R1 ZIP + manifest | Complete | 28 entries, checksums valid, no token | PASS |
| A02R1-MANUAL | R1 installation manual PDF | Complete | Generated/verified | PASS |
| GA-A1 | Six visual/interaction requirements | Reserved | Not started | — |
| 01.10-PL | Playlists, Watch Later, Plex playlist migration | Recorded | Not started | Future |

### Outstanding after R1

| ID | Item | Status | Notes |
|----|------|--------|-------|
| OUT-R1-INSTALL | Install R1 on the Media PC | Owner action | Use `C:\PLEXLA-Setup-R1` |
| OUT-R1-ACL | Confirm ACL read-back as SYSTEM and ordinary-user denial | Owner/Media PC | Installer verifies when elevated |
| OUT-R1-UUID | Enter the owner's Supabase UUID(s) | Owner action | Dashboard -> Authentication -> Users |
| OUT-R1-REMOTE | Remote transport | Blocked | Cloudflare CDN video restriction; choose compliant option |
| OUT-R1-IMPORT | Owner-history dry run/import | Owner action | Not run |


## Revision 01.9 — Gate A.0.3: Permanent Production Endpoint Integration

| ID | Requirement | Implementation | Verification | Status |
|----|-------------|----------------|--------------|--------|
| A03-ENDPOINT | Authoritative endpoint `https://plexla-sinistero.duckdns.org` in `connector-config.js` | Complete | Live config confirmed; v46/v26 deployed | PASS |
| A03-TRANSPORT | DuckDNS -> router 443 -> Caddy -> Connector 127.0.0.1:4000 -> Plex | Owner-configured | DNS A 176.205.217.68; Let's Encrypt cert; Caddy Via header | PASS |
| A03-SECURITY | Anonymous/invalid 401, management 404, CORS exact origin, no credentials | Complete | Production HTTPS tests | PASS |
| A03-OBSOLETE | Remove old Quick Tunnel/Main PC bridge from active production | Complete | Live assets contain no active tunnel URL; stale override refused | PASS |
| A03-CACHE | v46 / PLEXLA v26 / config v2 deployed | Complete | Live asset check | PASS |
| A03-MEDIA | Authenticated library/artwork/playback acceptance | Implemented, not tested with a real session | Mock/dev evidence only | BLOCKED (owner) |
| A03-INDEPENDENCE | Main PC can be powered off | Architecture ready | Owner mobile test pending | BLOCKED (owner) |
| A03-REBOOT | Media PC services return after reboot | Owner-configured tasks | Reboot test pending | BLOCKED (owner) |
| A03-CERT | Certificate renewal reliability | Current cert valid to 2027-03-02 | CAA inconsistency; renewal not tested | PARTIAL |
| GA-A1 | Six visual/interaction requirements | Reserved | Not started | — |
| 01.10-PL | Playlists/Watch Later | Recorded | Not started | — |

### Outstanding after A0.3

| ID | Item | Status | Notes |
|----|------|--------|-------|
| OUT-A03-AUTH | Authenticated production library/playback | Owner action | Use an authorized SEVT account on desktop/mobile |
| OUT-A03-INDEP | Main PC powered-off test | Owner action | Mobile over cellular; do not shut down without owner control |
| OUT-A03-REBOOT | Media PC reboot recovery | Owner action | Verify Plex/Connector/Caddy/DuckDNS tasks |
| OUT-A03-DNS | DuckDNS 5-minute recurrence/IP change | Owner action | First run passed; recurrence/reboot pending |
| OUT-A03-CERT | Renewal with DuckDNS CAA inconsistency | Monitor | Do not force reissuance |


## Revision 01.9 — Gate A.0.3-R1: AI, AutoSync and Artwork Corrections

| ID | Requirement | Implementation | Verification | Status |
|----|-------------|----------------|--------------|--------|
| R1-02 | Preserve canonical tool-call type/function/arguments and IDs; no HTTP 400 | Complete | Mock provider: 2 calls, no malformed follow-up | PASS |
| R1-01 | Secure account-wide AI credentials | Migration 0004 + Edge Function + frontend proxy | Source complete; deployment pending | BLOCKED (owner deploy) |
| R1-03/04 | Authenticated PLEXLA artwork | Auth fetch -> Blob URLs, cache/dedupe/fallback | Mock connector: unauthenticated 401, authorized Blob render | PASS (dev) |
| R1-07 | Authenticated playback/artwork in production | HLS Authorization added; real account pending | Source/mock | PARTIAL (owner) |
| R1-05 | Version discrepancy | v47/v27/config v3; live verification | Deployed check | PASS |
| R1-06 | AutoSync | AI key removed from plaintext sync; backend status; flags preserved | Existing sync tests + source | PASS (except backend deployment) |
| R1-08 | Regression | 13/13 launch, 59/0 Gate A, 17/0 recovery, 5/0 artwork, 6/0 AI | Development | PASS |
| GA-A1 | Reserved visual requirements | Not started | — | — |
| 01.10-PL | Playlists/Watch Later | Recorded | — | Future |

### Outstanding after R1

| ID | Item | Status | Notes |
|----|------|--------|-------|
| OUT-R1-DEPLOY | Apply 0004 + deploy `ai-assistant` + set `AI_ENCRYPTION_KEY` | Owner action | Cross-device AI key needs this |
| OUT-R1-PROD | Authenticated production artwork/playback | Owner acceptance | Real account/device |
| OUT-R1-INDEP | Main PC off / Media PC reboot | Owner acceptance | Network setup unchanged |


## Revision 01.9 — Gate A.0.3-R2: PLEXLA Artwork Stabilization

| ID | Requirement | Implementation | Verification | Status |
|----|-------------|----------------|--------------|--------|
| R2-LIFECYCLE | Bounded artwork cache without revoking visible URLs | 400 entries, 90 s delayed revocation, re-cache cancels timer | 430-image stress: 400 cache, 14 evictions, 0 premature revokes | PASS (dev) |
| R2-EPOCH | Account/view isolation and late-response protection | Epoch guard, clear cache/queue on switch | Navigation/account source; mock Home→library→Home | PASS (dev) |
| R2-QUEUE | Dedupe, visible-first priority, slot release | 6 concurrency, visible sort, in-flight map | Stress/navigation | PASS (dev) |
| R2-VERSION | Version/cache consistency | v49 / PLEXLA v29 / config v5 | Live verification | PASS |
| R2-PROD | Real 3,008-item library, 10-category navigation, actual artwork | — | No production session | BLOCKED (owner) |
| GA-A1 / 01.10 | Reserved | Not started | — | — |

### Outstanding after R2

| ID | Item | Status | Notes |
|----|------|--------|-------|
| OUT-R2-PROD | Authenticated production artwork across Home/libraries | Owner acceptance | Reload v29, test rows, large library |
| OUT-R2-NAV | Ten-category repeated/rapid navigation | Owner acceptance | Verify recovery after eviction |
| OUT-R2-TESLA | Physical Tesla artwork/carousel | Owner acceptance | Emulation only |


## Revision 01.9 — Gate A.0.3-R3: AI Assistant & AutoSync Production

| ID | Requirement | Implementation | Verification | Status |
|----|-------------|----------------|--------------|--------|
| R3-BACKEND | Deploy 0004 + ai-assistant + secrets | Source ready; not applied | Production 404 | BLOCKED (owner) |
| R3-GUARD | Provider change requires new key; encryption failure safe | Complete | deno check | PASS |
| R3-TOOL | Canonical tool calls, no HTTP 400 | Complete | Mock 2 calls/0 bad | PASS |
| R3-SYNC | Ordinary AutoSync + ADS isolation | Existing architecture | 49/0 mock two-context | PASS (mock) |
| R3-PROD | Cross-device AI/credentials | — | No backend | BLOCKED |
| GA-A1 / Stage03+ | Reserved | Not started | — | — |

## Reserved — Revision 01.9 Gate A.1 (approved, not started)

| ID | Requirement | Status |
|----|-------------|--------|
| A1-CW01 | CW posters 192×288 / 172×258 / 156×234 / 136×204, 2:3 complete artwork | Reserved |
| A1-MP01 | Preview persists after mouse leave until dismissal/replacement | Reserved |
| A1-MP02 | Hover/long-press another poster replaces preview when ready; one active | Reserved |
| A1-MP03 | Remove X; close on outside click/tap, poster selection, Escape, navigation | Reserved |
| A1-MP04 | Speaker mute/unmute control, default muted, persisted/synced | Reserved |
| A1-TV01 | Universal TV card navigation: series title; S·E + episode title as one link; movies unchanged | Reserved |
