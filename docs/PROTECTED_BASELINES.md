# Protected Working Baselines

These are owner-demonstrated or previously delivered behaviours. Each one has a
named regression gate. A release that breaks one is not acceptable.

| Behaviour | Gate | Evidence type |
|---|---|---|
| GPS speedometer from geolocation | RG-08, RG-09 | browser interaction |
| Account login and session renewal | RG-01..RG-04 | live backend |
| Username and email sign-in | RG-01 | live backend |
| Vosk recognition engine present and configurable | RG-15..RG-18 | source + build |
| Wake recognition wiring | RG-16 | source |
| Device registration and authorization | RG-14, RG-48..RG-50 | live RPC |
| Target selection and exclusive routing | RG-101, RG-102 | live RPC |
| Account preferences and AutoSync | RG-72, RG-88 | browser |
| Existing Plex metadata browsing | RG-68..RG-78 | browser |
| Visible movie and TV playback | RG-97, RG-98 | browser + real video |
| Cinematic trailer opening without flicker | RG-99, RG-100 | browser, temporal sampling |
| Library ordering, pinning, multi-select | RG-68..RG-78 | browser |
| Backup and Restore | RG-95, RG-96 | browser |
| Dashboard, navigation and assistant | RG-19, RG-20, RG-79, RG-80 | browser |
| Android release identity and signing | RG-82, RG-92 | package inspection |

A gate is only green when its own suite reports zero failures. A suite that
executes zero checks is a failure, not a pass.
