# PLEXer Development Requirements Ledger

Implementation and verification are tracked separately. "Verified" means an executed test confirmed the behaviour through the actual interface.

| ID | Feature | Revision | Implementation | Verification | Dependency |
|----|---------|----------|----------------|--------------|------------|
| A01 | Structured PMDE request states across all relevant data paths | 01.8A | Complete — fetchAll/fetchLib/fetchLatest/customRowData use pmde; search/detail/picker use guarded api with correct error classification | Verified — A01–A14 all PASS (Gate A.1 harness) | — |
| A02 | Section-level error presentation + Retry recovery | 01.8A | Complete — sectionError()/errMsg() + data-retry-home | Verified — A03/A09/A10/A11/A12 | — |
| A03 | Genuine network failure distinguished from empty | 01.8A | Complete — pmde maps socket reset → network | Verified — A03 (socket destroy, not HTTP 500) | — |
| A04 | Request timeout state + Retry | 01.8A | Complete — AbortController 12s → timeout | Verified — A04 (real 15s delayed mock) | — |
| A05 | 401 authentication error state | 01.8A | Complete | Verified — A05 (section-level 401) | — |
| A06 | 403 authorization error state | 01.8A | Complete | Verified — A06 (section-level 403) | — |
| A07 | Unsupported capability state (distinct from empty/network/auth) | 01.8A | Complete — pmde 404 → unsupported + errMsg | Verified — A07 (404 mock) | — |
| A08 | Invalid/malformed response handling | 01.8A | Complete — pmde JSON.parse failure → invalid | Verified — A08 (broken-JSON mock) | — |
| A09 | Independent section recovery (partial failure) | 01.8A | Complete — Promise.all of resolved pmde results | Verified — A03/A12 (one section fails, others render) | — |
| A10 | Retry recovers affected section | 01.8A | Complete | Verified — A10 (fail→success via actual Retry control) | — |
| A11 | Library-browse request failure + Retry | 01.8A | Complete — renderLibraryGrid load() error state + data-retry-lib | Verified — A11 (500 + Retry recovery) | — |
| A12 | Custom-row request failure (independent) | 01.8A | Complete — customRowData → fetchLib structured | Verified — A12 (Documentaries row 500) | — |
| A13 | Media-search request failure | 01.8A | Complete — search .catch → error box | Verified — A13 (search 500) | — |
| A14 | Outdated-response guard (search/library/detail/picker) | 01.8A | Complete — reqSeq generation counter | Verified — A14 (overlapping search, newer wins) | — |
| DEFECT | renderLibrary numeric key vs String filter mismatch | 01.8A | Fixed — pass [String(key)] | Verified — A11 | — |
| DEFECT | fetchLatest silent empty-on-error | 01.8A | Fixed — now returns structured pmde states | Verified — A11 | — |
| A03c | Global connection recovery (bootstrap 401/403/malformed) | 01.7.2 | Complete | Verified (prior revision) | — |
| GATEB | Unified homepage ordering (built-in + custom interleave) | 01.8A | Not started | Not started | — |
| GATEC | Advanced library browsing (sort/filter/list/search/pagination) | 01.8A | Not started | Not started | — |
| 01.8B | Media info interfaces, Smart Discovery, universal contextual menus | 01.8B | Not started | — | — |
| 01.8C | Server recommendation hubs | 01.8C | Not started | — | real server /hubs |
| 01.9 | Advanced player, streaming reliability, connection manager | 01.9 | Not started | — | — |
| 01.10 | Media management, server management, AI Concierge | 01.10 | Not started | — | — |
| 01.11 | Final parity, premium visual refinement | 01.11 | Not started | — | — |
| MANUAL | Manual Spotlight multi-item picker verify | 01.7.2 | Implemented | Partially verified | — |
| NEXT | Next Episodes correctness/duplication | 01.8 | Implemented (basic) | Not verified | — |
| REAL | Actual Plex server + Tesla device testing | — | — | Owner-dependent | owner hardware/account |

Status legend: Complete / Implemented / Partial / Not started. Verification is distinct from implementation.
