# Changelog — SEVT / PLEXLA

All notable changes to the PLEXLA media application. Dates are local to the project owner.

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
