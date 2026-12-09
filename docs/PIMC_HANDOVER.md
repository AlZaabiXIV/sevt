# PLEXLA Intelligent Media Control handover

**Status:** Local preview and development validation. Production and physical-device acceptance remain pending.

## Starting point and integration

The build 17 preview baseline at `24092e3` already has Android push-to-talk and typed input, addressable browser commands with a deadline, Plex title playback, pause and stop, basic recommendations, random movies, and navigation handoffs. The base PLEXLA UI already has player controls, search and filters, Plex metadata and library access, progress, episode navigation, trailers, watchlists, playlists and profile state. The additions below reuse those paths.

`website/src/plexla-pimc.js` turns supported phrases into action objects. `website/apps/plexla.html` dispatches those objects through its player and library functions. The browser assistant and phone receiver share that dispatch. The authorization and acknowledgement paths remain in the existing phone transport. A recognized phrase does not itself acknowledge that a title started. Ordered actions stop at failure or expiry. Each launcher handoff keeps its existing target, account and expiration checks.

## Action register

| Action family | Arguments and implementation | Verification |
| --- | --- | --- |
| Playback, seek and display | Pause, resume, stop, restart, toggle, absolute or relative seek, mute, volume, speed, fullscreen and picture-in-picture reuse the player. Seek accepts seconds, spoken minutes, clock positions and percentages. Display modes depend on browser support. | Focused player fixtures. Live control coverage incomplete. |
| Stream lifecycle | Close destroys the active HLS controller, reports stopped progress and releases the exact transcode. The next attempt waits for completion or transport timeout. One retained-session fallback is available for a matching edition when a fresh manifest is rejected. | Focused replay fixtures. See the PDF for live server status. |
| Library query | Query text, category, genre, year or range, release exclusions, viewing status, resolution, duration, audience rating, director, HDR, Dolby Vision and Atmos use existing search results and recorded metadata. Technical filters require evidence on the same edition. | Fixtures, plus live year and audience-rating sort. Metadata coverage varies by item. |
| Sort and select | Audience rating, release year, alphabetical order and existing history-based sort options. Indexed playback selects from the displayed results. | Audience-rating sort live and deterministic ordering in a fixture. |
| Random playback | Count and sample eligible allowed movie sections, with year, genre, unwatched, resolution and watchlist constraints where supported. Playback retries a bounded number of sampled titles. | Phone-command fixture. Server counts and metadata affect sampling. |
| Other media actions | Audio and subtitle selection, next episode, current-item watchlist, playlist creation, available item information. | Connected to existing handlers. Live data mutation, track selection and playback acceptance pending. |
| Launcher navigation | Carry the claimed PLEXLA request into SEVT and consume it after the launcher's initial view is ready. | Browser GPS fixture at four simulated Tesla dimensions and one-time routing fixtures. |
| Capability help | Supported examples are linked to the existing AI Assistant settings. Unsupported commands such as unavailable intro/quality operations return an explicit response. | Source and parser coverage. Full browser and device walkthrough pending. |

## Remaining work

The feature set is partial. Broad natural-language provider interpretation, richer multi-turn clarification and recommendations, full series and trailer command coverage, playlist editing, rating actions, expanded metadata filters, and the physical acceptance matrix remain open. Existing UI functions for these areas remain available as supported by the current release. The current parser handles supported phrases and ordered actions. It does not implement the full requested conversational surface.

The existing signed Android build 17 is sufficient to validate the web changes. A new APK, Android update listing, connector rollout and public deployment are outside this local preview batch. To verify phone delivery, open the localhost preview on Main PC and use its existing registration. See the completion PDF for owner checks and test outcomes.
