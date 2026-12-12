# SEVT Activity Dashboard

The Activity shortcut is in the top bar of the launcher and PLEXLA. The dashboard is titled with the signed-in profile username. The owner can assign a single viewer by exact SEVT username and control collection. The assigned viewer reads activity. The owner can manage the assignment and also read activity if assigned as the viewer.

## Local setup and verification

The Main PC acceptance preview uses `http://localhost:8765/` and the loopback activity service on `127.0.0.1:8766`. The service verifies the browser's existing SEVT session with the account provider and runs the activity migration in a separate local PGlite database. It grants the initial roles to the verified account with the exact configured username and retains that assignment in the local database.

To restart the service in a foreground terminal, provide the same directory, PGlite module, and owner values used for setup, then run `node tools/sevt-local-activity-server.mjs`. The environment variables are `SEVT_LOCAL_ACTIVITY_DATA`, `SEVT_LOCAL_ACTIVITY_PGLITE`, and `SEVT_LOCAL_ACTIVITY_OWNER`. On Main PC the data directory is `%LOCALAPPDATA%\SEVT\activity-local\database` and the configured owner is `Sinistero`. The browser's local dashboard reads this service while the production browser continues to use its hosted activity backend. The loopback preview omits network metrics because the existing live media connector is outside the local analytics setup.

1. Use an isolated Supabase-compatible database. Apply `supabase/migrations/0027_activity_dashboard.sql` there. It starts with collection off and no assigned account.
2. In the database console, choose the account that will manage access. Insert its authenticated account UUID into `public.sevt_activity_access(owner_id)` once. Set this UUID from the project's verified account records. The migration does not grant it to a browser or infer it from a display name.
3. Sign into the test deployment as that account. Open **Activity**, enter the exact username that should see activity, turn on collection, then save. The owner account can assign itself.
4. Sign in as the selected account. Use an independent test session to open GPS and play or pause a PLEXLA film. Verify progress, history and the activity counts. Confirm a third account cannot read the dashboard or change its settings.

## What is measured

- Signed-in browser views from SEVT, including GPS, Weather, EV Car, AI Assist and the vehicle dashboard. GPS reports that the view is in use. Coordinates, addresses and destinations are outside the payload.
- PLEXLA media title, playing or paused state, elapsed time and duration. The displayed running timer is interpolated between browser reports. Server time records views and transitions. Browser observations describe activity in this app and are not an authoritative playback ledger.
- Active sessions expire after 30 seconds without a report. The dashboard refreshes every three seconds and shows up to 250 events across seven days. Older records are pruned when an authorized viewer reads the dashboard. Set a scheduled prune on any rollout that requires retention to be enforced even when the dashboard is idle.
- Optional connector measurements count completed authenticated Plex proxy request and response payload bytes. They show a rolling hour in memory and reset on connector restart. This does not measure headers, CDN traffic, network use in other apps, signed trailer streams or anonymous site visitors.
- To enable connector measurements in a test deployment, enable `activityNetwork` in the connector configuration (or set `ACTIVITY_NETWORK=true`). A browser cannot set an IP field. For a direct connection, the application uses the socket peer. For a Cloudflare Tunnel, enable `activityTrustCloudflare` (or `ACTIVITY_TRUST_CLOUDFLARE=true`) only after verifying that the local connector is reachable exclusively through the trusted tunnel. When that source cannot be established, the UI shows that the IP is unavailable. The dashboard verifies the selected viewer in the connector and in the database for independent reads.

## Deployment

The web interface, migration, activity hooks and optional connector meter are separate components. Validate them against isolated data first. Before enabling collection on the shared service, confirm the owner account, update the site's privacy notice for signed-in activity and optional IP collection, and verify which proxy ingress can supply a trusted address. Use the existing owner acceptance and Pages promotion workflow. The live deployment and its database remain on the preceding approved revision.
