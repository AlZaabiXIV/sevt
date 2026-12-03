# SEVT Account Synchronization System (SASS)

Revision: Part 01 / Gate B.4. Applies to the SEVT site (`index.html` + `src/main.js`) and the Supabase backend described in `supabase/schema.sql` and `supabase/migrations/0002_account_sync.sql`.

## 1. Purpose

Make SEVT a genuine account-based platform: signing in on any device restores the account's saved preferences and ADS layouts; changes save automatically; other signed-in devices update live. Browser storage is a cache, not the source of truth.

## 2. Synchronization categories

| Category | Examples | Storage | Syncs? |
|---|---|---|---|
| Universal account preferences | theme, timeFormat (12/24h), avatar size/shape, speed/temp units, emblem, AI provider/model (not key), My Sites collection/order, media shortcuts, adsEnabled, gadgets visible set | `user_settings.data` (field-merged) | **Yes, all devices** |
| ADS profile layouts | gadget positions/sizes/visibility per display profile | `user_settings.data.layouts[profileId]` | **Yes, per profile** |
| Physical-device-specific | devicePref, manualProfile, teslaCal, teslaRemembered, current viewport/screen, fullscreen state, GPS location, mic/location permissions, AI API key (`sevt.ai.apiKey`) | localStorage only | No |
| Transient | loading/syncing status, pending patch, rev, sockets | memory | No |
| Sensitive | Supabase session (JWT), Plex token (bridge server-side) | Supabase auth storage / bridge | Never uploaded by this system |

"Account + ADS profile = saved homepage layout" (not account = one layout, not device = unrelated layout).

## 3. Root causes identified and corrected

Investigated in `website/src/main.js` (no speculative SQL-only fix):

1. **Silent failure swallowed the symptom.** `loadSettings()` was `select("data")… .catch(function(){})`. Any RLS/column/network error left local defaults and gave no signal — the second device looked "never configured". → Now uses `hydrateAccount()` which surfaces `r.error`, sets sync status **error**, and shows a toast + diagnostics.
2. **Cloud hydration never re-rendered the UI.** `applySettingsData()` changed variables but did not re-render, so a fresh device kept the default/blank layout until navigation. → `hydrateAccount()` calls `applyActiveProfile()` then `renderHome()`/`renderSettings()`.
3. **Full-object upsert clobbered concurrent devices.** `saveSettings()` uploaded the entire `data` blob from one device; a theme change on A and a clock change on B caused one to be lost. → `saveSettings()` now computes a **field-level diff** (`computePatch`) and merges onto the latest cloud row (`mergeData`), with per-profile layout keys.
4. **Local defaults could overwrite cloud before hydration.** `applyTheme()` called `saveSettings()`. → a **hydration gate** (`syncState.hydrated`) + `suppressSave` block all uploads until cloud data is loaded.
5. **`custom_sites` never persisted.** `addSite` inserted `{name,url}` without the NOT NULL `user_id`, failing RLS/NOT-NULL. → inserts `user_id: currentUser.id`; `loadSites` filters by user.
6. **Missing DB grants / `rev` column / realtime.** Provided in `supabase/migrations/0002_account_sync.sql` (idempotent, non-destructive, RLS kept enabled).
7. **Realtime had no reconnect and could drop updates.** → subscribe status callback + `scheduleReconnect()`, and `reconcileFromCloud()` on (re)connect, `online`, and tab-visible.
8. **No conflict guard.** → server-managed `rev` with optimistic CAS (`update … where rev = :expected`), retry on conflict, and a `noRev` fallback for older DBs.
9. **Account leakage risk.** Local storage held the last account's config; a second account on the same browser could inherit it. → `sevt.lastAccountId` guard: seeding from local only for the first account on a device; a different account starts from defaults (its cloud settings load if they exist).

## 4. Data model

`public.user_settings(user_id uuid PK, data jsonb, rev integer, updated_at timestamptz)` — one row per user.
`data` keys: `theme, ai(provider/model/baseUrl; apiKey device-local), timeFormat, speedUnit, tempUnit, avatarSize, avatarShape, emblem, layouts{profileId: {gadgetId:{x,y,w,h}}}, adsEnabled, hiddenDefaults, gadgets, aiGadgetMode, linkOrder, bigBubble`.
`rev` increments on each write; clients use it for CAS.
`public.custom_sites(id, user_id, name, url)`; `public.profiles(id, username, email, avatar, birthday)`.

## 5. Initialization lifecycle

1. create Supabase client; 2. `getSession()` / `onAuthStateChange`; 3. resolve `currentUser.id`; 4. `loadProfile()`; 5. `hydrateAccount()` (load `user_settings.data`); 6. resolve `activeProfile` (ADS); 7. `applySettingsData` (suppressed saves); 8. `applyActiveProfile()` + render; 9. enable saving (`hydrated=true`); 10. subscribe realtime + nav, reconcile.

Existing accounts with no cloud row are **seeded from their current local config** (preserves the owner's desktop arrangement). Two different accounts are isolated by `lastAccountId`.

## 6. Automatic saving, conflict resolution, offline

- Every setter calls `saveSettings()`; a diff vs `lastSynced` becomes a pending patch, flushed after a 600 ms debounce.
- Flush: read latest row → merge this device's changed keys → `update … eq(rev)`; on 0 rows, retry (up to 4) with a fresh read. Different keys on different devices are preserved; same key = last writer.
- Writes are **not** attempted before hydration; errors set status `error` (never a false "Synced") and retry with exponential backoff (≤30 s).
- Offline changes stay in `pending` and flush on reconnect/`online`.
- Realtime applies remote `data`, preserving unsaved local pending keys, and ignores own echoes by `rev`.

## 7. Theme button

The redundant header theme icon (`#themeBtn`) was removed (markup + listener). Theme selection remains via **Settings → Themes** and the **account menu → Themes**, and participates in synchronization.

## 8. Database migration (owner action)

Previous SQL attempts did not fix the experience because the client also needed the code fixes above, and because `rev`, grants and realtime were missing. Run `supabase/migrations/0002_account_sync.sql` in Supabase → SQL Editor (idempotent). It: adds `rev`, grants to `authenticated`, ensures RLS, and adds realtime publication. Verify with the queries at the bottom of that file. No data is dropped; RLS is never disabled; no service-role key is used client-side.

## 9. Verification

- **Mock two-context test** (`tests/account-sync-test.mjs`): two isolated Chrome profiles share an in-memory mock Supabase REST backend. Verified: seed, cross-device hydrate + render (theme/clock/avatar/layout), desktop vs tesla-compact layout independence, concurrent independent field changes preserved, realtime apply, failed-write status + retry, no feedback loop, account isolation, session restore, sites hydrate, 11-viewport regression (no overflow, no theme button).
- **Not verified here (owner-dependent):** the real Supabase project, real multi-device hardware, email verification, password reset round-trip, and Realtime over the live websocket. These require the owner's account/DB and are reported separately in the Gate B.4 PDF.

## 10. Known limitations

- Real Supabase persistence and Realtime are not exercised by the mock test; the SQL migration must be applied for `rev`/grants.
- Concurrent edits to the *same* field resolve to last-writer (documented; independent fields are preserved).
- A one-time "import local vs cloud" chooser is not built; seeding is automatic for the first account on a device (the owner's case) and cloud data always wins when present.
- Uploaded avatars are stored as downscaled JPEG data URLs in `profiles.avatar` (syncs; size-limited).

## 11. Gate B.4.1 corrections

- **Gadget scope corrected to per-profile.** Gadget enable/disable/visibility now lives in `layouts[profile].__visible` (account + ADS profile), alongside positions/sizes. Removing Weather on Mobile Portrait no longer affects Desktop or Tesla Compact. `toggleGadget` writes the per-profile set via `saveLayout()`. Legacy universal `sevt.gadgets` is used only as a one-time migration fallback. My Sites collection/order stays universal; its position/size stays per-profile; My Sites gadget remains permanent.
- **Non-destructive layout restoration.** On render, gadgets are clamped to the canvas and overlapping gadgets are nudged to the nearest free grid spot **in the DOM only** — never saved, so a valid cloud layout is not overwritten by a small/temporary canvas. My Sites autofit now grows visually only (no longer persists an autofit height).
- **Local-vs-cloud recovery.** If this device's local settings differ from the account's cloud settings (and it has a local layout), Settings → **Account sync** offers: *Import this device preferences*, *Import this device <profile> layout* (current profile only), *Keep account settings*. Nothing is overwritten automatically. **Export account configuration** downloads a sanitized JSON (excludes AI API key and never includes tokens/Plex credentials).
- **AI key stays device-local.** `buildDataFromState()` sends only `ai.provider/model/baseUrl`; `applySettingsData()` preserves the local `apiKey`.
- **Media shortcuts sync** (`sevt.media` ↔ `data.media`).
- **noRev safety.** If the `rev` column is missing, the client still read-merge-upserts but sets a visible flag and diagnostics show "no-rev (apply migration 0002)" — it does not silently pretend conflict-safe sync. Conflict-safe multi-writer requires migration 0002.
- **Exact migration** delivered as `0002_account_sync.sql` (repo + downloadable copy) with pre/post verification queries and recovery notes; idempotent and non-destructive.

## 12. Gate B.4.2 — SEVT AutoSync

- **Name:** SEVT AutoSync (uses the existing SASS engine; no second engine).
- **Header indicator:** a clickable `#autoSync` pill sits **immediately left of the profile/Sign-in control** (in the space of the removed theme icon), always visible for signed-in users, outside the profile dropdown. It moves with the ADS layout; on ≤760px the label hides and a labelled icon remains.
- **States:** Syncing… (amber, spinning) · Synced (green, check) · Sync failed (red, warning) · Offline (amber) · Changes pending (amber, clock) · Loading account… (initial hydration). Guest sessions hide it. Green is shown only after the cloud acknowledges the write (never on localStorage alone).
- **Automatic saving:** every supported change routes through `saveSettings()` → field diff → ~600 ms debounce → rev-CAS flush; gadget drag/resize save final geometry on interaction end. No mandatory Sync Now.
- **Automatic recovery:** `online` and `visibilitychange` trigger reconcile + flush; a 15 s reconcile runs only while the tab is visible, authenticated, and Realtime is not live (no continuous polling when healthy). Failed writes back off and retry.
- **Pending durability:** pending patches persist in `sevt.pendingSync.<userId>` (account-scoped), survive refresh/close, restore on hydration and upload automatically; never uploaded under a different account.
- **Realtime:** drop is detected, diagnostics show it, reconnect is scheduled, and missed updates reconcile on SUBSCRIBED. Partial: verified with a simulated drop (the mock cannot cut the real websocket).
- **Indicator interaction:** failed/offline → retry; synced → opens Account sync settings. Sync Now stays in the profile menu.

## 11. PLEXLA preference synchronization (Revision 01.8B.1)

PLEXLA now participates in the same account architecture without creating a second account database.

- **Session reuse.** PLEXLA reads the existing Supabase session from the shared origin's auth storage (`sb-<project-ref>-auth-token`). It never asks for the SEVT email/password again. Signing out of SEVT (session key removed) clears the in-memory media profile, caches, preview and linked context.
- **Storage shape.** PLEXLA data lives in `user_settings.data.plexla`:
  - `account` — account-wide: homepage arrangement, custom rows, Spotlight, poster size, density, sidebar, Motion Preview settings, default profile link.
  - `profiles[<profileId>]` — profile-specific: pinned libraries/order, per-library browsing preferences, grid/list view.
- **Saving.** Any PLEXLA preference setter calls the existing debounced save path (700 ms). Writes are read-merge-write with the current `rev` (CAS), so a stale device cannot overwrite a newer PLEXLA change. Other `data.*` keys written by SEVT are preserved.
- **Loading.** On authenticated startup, cloud data is merged into local preferences. If the cloud has no PLEXLA data, the owner's current local preferences are kept (non-destructive first-run migration). A profile with no saved entry starts isolated rather than inheriting another profile's pins.
- **Isolation.** Switching media profiles captures the current profile's `pinned`/`libPrefs`, clears detail caches and previews, applies the target profile's saved preferences, and reloads the target profile's libraries and On Deck.
- **Guest mode.** With no SEVT session, PLEXLA remains local-only. This is intentional and is not described as synchronized.
- **Dependency.** Genuine Plex Home watch-history isolation requires the bridge to support per-user Plex tokens. Until then the client exposes one server profile in production; the multi-profile UI is mock-verified and must not be presented as real server isolation.

## 12. Watchlist and Smart Discovery preferences (Revision 01.8C)

- `user_settings.data.plexla.profiles[<profileId>].watchlist` stores the profile-scoped PLEXLA Watchlist (`{ratingKey,type,title,thumb,year,rating,viewCount,viewOffset,leafCount,viewedLeafCount,addedAt}`). It is merged through the same debounced, revision-checked save path; duplicates are prevented by `type:ratingKey`. This is not the native Plex Watchlist.
- `user_settings.data.plexla.account.discovery` stores discovery enablement, row visibility, watched/unwatched preference, media-type scope and Surprise scope. Discovery results are computed from the bounded homepage summary pool and are not persisted as media records.
- Profile switching applies the target profile's watchlist after clearing discovery caches; unrelated SEVT/PLEXLA keys are preserved by the field-merge/CAS save.

## 13. Unified media identity and media_state (Revision 01.9 Gate A)

- **Identity**: the Supabase auth user UUID is the only PLEXLA identity. The separate Plex Home profile link/switch/PIN UI is removed from ordinary use; preferences are stored under `data.plexla.profiles[<sevt user uuid>]`, migrating the previous legacy profile block once (`legacyMigrated`).
- **Media state**: playback progress, watched status, queued next episodes and last-played ordering live in `public.media_state` (migration `0003_media_state.sql`) keyed by `(user_id, server_id, rating_key)`, RLS `auth.uid() = user_id`. The shared Plex library's `viewCount`/`viewOffset` is treated as the server owner's private history and is **not** shown to ordinary SEVT users; account state is authoritative.
- **Progress**: saved every ~10 s during playback and on pause/stop/end via a merge-upsert; failures remain pending locally and retry. Completion queues the next episode for Continue Watching. No Plex `/:/progress` or `/:/scrobble` calls are sent by PLEXLA Gate A playback.
- **Preferences**: continue in `data.plexla` (account-wide and per-profile), saved through the existing debounced CAS path.
- **Bridge**: v2 validates the Supabase bearer token server-side and proxies only a read-only media allowlist; the Plex admin token never reaches the browser. Deployment/migration/import remain owner actions.


## 14. SEVT→PLEXLA launch context (Revision 01.9 Gate A.0.1)

- **Single launch path.** `openApp()`, the SEVT Media tile and the legacy app map all call `launchPlexla()`; it calls `markPlexlaLaunch()` before navigation. Previously the internal Media tile assigned `location.href` directly, so no marker was written and PLEXLA rejected the legitimate launch.
- **Marker shape.** `plexla.launch = {from:'sevt', at:<epoch ms>, uid:<SEVT user uuid>}` written to **both** `localStorage` (cross-tab/new window) and `sessionStorage` (same tab fallback). It is a navigation hint, not the security boundary — the bridge/backend still verifies the bearer token.
- **Consumption.** PLEXLA accepts a marker when `from==='sevt'`, it is under 12 hours old, and (if `uid` is present) it matches the authenticated SEVT user. A valid marker is removed and replaced by a per-tab `sessionStorage['plexla.session']`, so refresh and in-app navigation stay authorized while direct URLs and new tabs without a launch remain restricted.
- **Account changes.** Switching the underlying Supabase account clears caches and media state; the new account must arrive through a fresh SEVT launch. Sign-out removes the launch marker, per-tab session, profile context and preview state.
- **Monitoring independence.** AutoSync status and Plex connection status are separate indicators. Media green requires bridge-confirmed upstream Plex availability (`upstream:"online"`); a legacy bridge `{ok:true}` is shown as amber "Connection unverified", never as a confirmed connection. Outages preserve the authenticated account and saved preferences.

## 15. Dedicated connector and endpoint (Revision 01.9 Gate A.0.2)

- **One deployment endpoint.** PLEXLA reads `window.SEVT_CONNECTOR_CONFIG.endpoint` from `website/connector-config.js`. Production is `https://plexla-sinistero.duckdns.org` (DuckDNS -> Caddy HTTPS on the Media PC -> Connector loopback). An empty value is a controlled "connector not configured" state. Production browser storage cannot redirect requests to an arbitrary server; the old `plexla.bridge`/`plexer.bridge` overrides are ignored outside localhost, and any `trycloudflare.com` value is refused.
- **Identity first.** `boot()` reads the SEVT session, consumes the launch, and renders the account identity before requesting the library. A failed library request can no longer leave the static "Guest" label. `initMediaAccount()` no longer overwrites a valid session with null.
- **Recoverable media.** Library initialization uses explicit transient/auth/unsupported states, bounded retries (2/4/8/15 s), a manual Retry, and monitor-driven recovery. A verified upstream recovery reloads the library and homepage without a page refresh; the authenticated account and preferences are preserved.
- **Connector authority.** All media authorization remains server-side in the connector: Supabase `/auth/v1/user` verification, `MEDIA_ACCESS` allowlist, read-only path allowlist, filtered browser headers, Plex token only on the Media PC. CORS is not authentication.
- **Retirement.** The old unauthenticated bridge and its quick tunnel were stopped on 2 December 2026. No rollback restores unrestricted public administrator-token access.

## 16. AI credentials are not ordinary AutoSync data (Revision 01.9 Gate A.0.3-R1)

- Account-wide AI provider/model selections remain in `user_settings.data.ai`. The API key does not.
- Credentials are stored in `ai_credentials` (RLS enabled, no anon/authenticated policies) and encrypted with AES-256-GCM by the `ai-assistant` Edge Function. The browser receives only configured status, provider and model.
- A device-local legacy key is migrated once to the authenticated account when the backend is available and then removed from local storage. Account switching clears the device key before loading the new account; a previous account's key is never migrated into another account.
- If the backend is absent, the Settings UI says the key is device-only; it does not claim cross-device sync.
- Sign-out clears the local key and configured state. Server-side credentials remain for the account until explicitly removed.
