# Known Limitations — after Stage 03.7

Honest list. Nothing here is claimed as working.

## Blocked by environment

| Area | Limitation | What would clear it |
|---|---|---|
| TMDB and official trailers | No Media PC access and no TMDB key in this environment. Discovery, classification and secure settings UI are implemented; live authentication and a real official trailer were not verified. | Install R6 on the Media PC, set the key through the management utility, then run a trailer test |
| PMRS / My Plex / Plex Home | No owner Plex credentials or server. Identity separation is designed; linking, profile switching and migration preview are not built. | Plex account access for a read-only dry run |
| Multiple media servers | Not implemented. One authorized server is supported. | Second authorized Plex server |
| Private AI connector | Not built. The public gateway refuses private destinations by design. | Authenticated tunnel endpoint or a dedicated connector |
| MAS storage-source monitoring | Availability is per-item and on demand. Automatic storage detection and recovery are not implemented. | Media PC with removable storage |
| MAS availability filters | Not wired into ALFS. Filtering by availability would require a library-wide index. | Library-scale availability index |
| ALFS availability filter | Same as above. | Same |

## Runtime constraints

- The public AI gateway cannot pin the DNS address it validated to the address it
  connects to (Deno fetch). Custom endpoints are therefore restricted to public
  HTTPS destinations and redirects are refused. This is a mitigation, not a
  proof of complete SSRF protection.
- A normal Android application cannot guarantee a silent self-update. It can
  request `USER_ACTION_NOT_REQUIRED`; the device, OEM policy and the
  unknown-sources setting still decide. When Android insists, the system
  confirmation is shown deliberately.
- Browser viewport testing is not physical Tesla testing.
- The Android upgrade was verified on an Android 17 emulator, not on the owner's
  Samsung.

## Product scope

- Movie playback requires the connector's HLS transcode endpoint. Direct-play of
  a local file is not offered.
- Trailer playback depends on the provider allowing embedding.
