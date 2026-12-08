# Release Acceptance

A release is accepted only when every applicable gate below is green, and the
report states which gates were not applicable.

| Gate | Requirement | Evidence |
|---|---|---|
| G01 | Baseline verified | git tag, deployed asset versions |
| G02 | Reported defect reproduced | recorded failing measurement |
| G03 | Root cause identified | code location plus mechanism |
| G04 | Correction implemented | diff |
| G05 | Corrected behaviour demonstrated | passing behavioural check |
| G06 | Application actually operated | browser/emulator sessions |
| G07 | Unit or behavioural suites pass | suite output |
| G08 | Historical regression passes | RGPS totals |
| G09 | Live backend integration | live RPC suites |
| G10 | Cross-device behaviour | two-session presence test |
| G11 | Command execution verified | claim/acknowledge RPC |
| G12 | APK upgrade tested | emulator install over previous version |
| G13 | Media playback tested | decoded frames and advancing time |
| G14 | Security checks | exclusivity, forged ack, destination policy |
| G15 | Release packages verified | hash, certificate, manifest |
| G16 | Deployment compatibility | live asset versions |
| G17 | No known critical defect in the accepted scope | blocker list |
| G18 | Documentation matches reality | this document set |
