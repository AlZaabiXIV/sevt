# PLEXLA Gate A.0.1 — Production Activation Guide

Revision 01.9 Gate A.0.1. This guide is the authoritative activation order. Do not skip the backup.

## 0. What is already done

- PLEXLA frontend: SEVT-only identity, media-state client, exclusive launch gate, live monitor, account chip. Deployed after this revision.
- SEVT launcher: the Media tile now writes a one-time launch context via the shared `launchPlexla()` function.
- Bridge v2 source: `plexla/bridge/server.js`.
- Migration: `supabase/migrations/0003_media_state.sql`.
- History import tool: `plexla/scripts/import-owner-history.mjs`.

**Not deployed/applied by the coding environment:** bridge v2, migration 0003, owner-history import. Until these are done, media-state persistence is local-only and the monitor shows *Connection unverified* with bridge v1.

## 1. Backup (required)

On the media PC:

```powershell
Copy-Item C:\Plexla\bridge C:\Plexla\bridge.backup-$(Get-Date -Format yyyyMMdd-HHmm) -Recurse
```

In Supabase, download a database backup or note the project ref. Do not delete `token.txt`.

## 2. Apply migration 0003

Supabase Dashboard → SQL Editor → paste the full contents of `supabase/migrations/0003_media_state.sql` → Run.

Pre-check (should error/empty before):

```sql
select count(*) from public.media_state;
```

Post-check:

```sql
select tablename, rowsecurity from pg_tables where tablename = 'media_state';
select policyname, cmd from pg_policies where tablename = 'media_state';
select indexname from pg_indexes where tablename = 'media_state';
```

Expected: one table, `rowsecurity = true`, four policies (select/insert/update/delete), two indexes.

## 3. Deploy bridge v2

Copy the updated `server.js` over `C:\Plexla\bridge\server.js` (keep `token.txt`). Set environment variables in the same PowerShell session/service:

```powershell
$env:PLEX_URL="http://192.168.0.165:32400"
$env:PLEX_TOKEN=(Get-Content C:\Plexla\bridge\token.txt)
$env:SUPABASE_URL="https://hambdrilihbarknynxic.supabase.co"
$env:SUPABASE_ANON="<public anon key>"
$env:SEVT_ORIGIN="https://alzaabixiv.github.io"
$env:MEDIA_ACCESS="all"
node C:\Plexla\bridge\server.js
```

If you use a Windows service/NSSM/Task Scheduler, update its environment variables instead of the interactive shell.

Health check (replace `<jwt>` with a signed-in user's access token from the browser session — do not share it):

```powershell
curl.exe -H "Authorization: Bearer <jwt>" https://<your-tunnel>/health
```

Expected: `{"ok":true,"upstream":"online",...}`. `upstream:"offline"` means Plex itself is down; `401` means the token is missing/expired.

## 4. Verify the launch fix

1. Open https://alzaabixiv.github.io/sevt/ and sign in.
2. Open **Media**.
3. Click **PLEXLA**.
4. Expected: PLEXLA homepage opens; no *Exclusive to SEVT* popup.
5. Refresh PLEXLA. Expected: opens normally.
6. Open a direct PLEXLA URL in a **new tab** without using the tile. Expected: restricted card (correct).

If step 4 still fails, hard-refresh SEVT once (Ctrl+F5) to load `main.js?v=44`; do not clear all site data.

## 5. Verify independent state

Use two SEVT accounts A and B:

1. A plays a movie to ~1 minute and exits. B opens the same movie: Resume should not inherit A's offset.
2. A marks a movie watched; B's tick stays unchanged.
3. A adds a title to Watchlist; B's Watchlist stays separate.
4. Reopen A in another browser/incognito session: A's Continue Watching/Resume returns.
5. Change a pinned library or Motion Preview setting; verify it appears in A's second session.

## 6. Owner history import (after explicit approval)

Dry run first (no writes):

```powershell
$env:PLEX_URL="http://192.168.0.165:32400"
$env:PLEX_TOKEN=(Get-Content C:\Plexla\bridge\token.txt)
$env:SUPABASE_URL="https://hambdrilihbarknynxic.supabase.co"
$env:SUPABASE_SERVICE_KEY="<service-role key — private>"
$env:SEVT_USER_ID="<your SEVT auth UUID>"
$env:DRY_RUN="1"
node C:\Plexla\scripts\import-owner-history.mjs
```

Review the counts and sample rows. Only after approval, run with `DRY_RUN` unset. The tool never deletes Plex history.

## 7. Connection monitor check

1. PLEXLA shows green **Connected to Plex Library** only with bridge v2.
2. Stop Plex Media Server (or the media PC) while the bridge/tunnel stays up.
3. Within ~10 s: amber **Reconnecting…**; after another retry: red **Plex Library disconnected**.
4. Restart Plex. Within the backoff interval: automatic green; no manual refresh/login.
5. Click the indicator for diagnostics (last success/failure, retries, latency).

## 8. Rollback

- **Frontend:** Git checkout the previous deployed commit if needed; the launch fix is backward compatible with bridge v1 (media browsing works; state is local).
- **Bridge:** stop v2, restore `bridge.backup-*` folder, keep `token.txt`, restart. v1 ignores the new bearer header.
- **Database:** do not drop `media_state` unless you have a backup. The table is additive; leaving it is safe.

## 9. Known limitations until activation

- Media-state persistence is local-only until 0003 is applied.
- Bridge v1 cannot prove upstream Plex availability; the monitor intentionally shows **Connection unverified** rather than green.
- The owner's existing Plex history is not imported until section 6 is approved/run.
- No bidirectional Plex watch-state synchronization is claimed.
