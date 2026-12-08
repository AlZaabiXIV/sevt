# Regression Matrix

| Changed system | Must re-verify |
|---|---|
| Plexla player CSS/lifecycle | movie playback, episode playback, controls, teardown, compact viewport |
| Plexla trailer state machine | flicker sampling, contextual order, manual activation, close |
| Android presence parsing | DPS live test, target card, header, wizard |
| Android acknowledgement flow | command states, live ITDM claim/execute |
| Android updater | package identity, signing, upgrade path, install results |
| AI gateway | catalog, draft test, balance, destination policy, website UAIH |
| Connector | package integrity, availability grouping, startup, health |
| Website shell | navigation, settings, backup restore, first-load artwork |

The RGPS runner maps each suite to its gates; `tests/rgps-run.mjs --live`
includes the live ITDM and DPS integration suites.
