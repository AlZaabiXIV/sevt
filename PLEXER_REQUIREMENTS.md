# PLEXer Development Requirements Ledger

Implementation and verification are tracked separately. "Verified" means an executed browser test confirmed the behaviour through the actual interface (development-only mock Plex API).

## Gate A — Media Data Engine (Revision 01.8A)

| ID | Feature | Revision | Implementation | Verification | Dependency |
|----|---------|----------|----------------|--------------|------------|
| A01 | Structured PMDE request states across data paths | 01.8A | Complete | Verified (A01–A14) | — |
| A02 | Section-level error presentation + Retry | 01.8A | Complete | Verified | — |
| A03 | Genuine network failure distinguished from empty | 01.8A | Complete | Verified | — |
| A04 | Request timeout + Retry | 01.8A | Complete | Verified | — |
| A05 | 401 authentication state | 01.8A | Complete | Verified | — |
| A06 | 403 authorization state | 01.8A | Complete | Verified | — |
| A07 | Unsupported capability state | 01.8A | Complete | Verified | — |
| A08 | Invalid/malformed response handling | 01.8A | Complete | Verified | — |
| A09 | Independent section recovery | 01.8A | Complete | Verified | — |
| A10 | Retry recovers section | 01.8A | Complete | Verified | — |
| A11 | Library-browse failure + Retry | 01.8A | Complete | Verified | — |
| A12 | Custom-row failure | 01.8A | Complete | Verified | — |
| A13 | Media-search failure | 01.8A | Complete | Verified | — |
| A14 | Outdated-response guard (search/detail/picker/library) | 01.8A | Complete | Verified | — |
| LIMIT-A1 | Independent incremental homepage rendering (replace Promise.all blocking) | later | Not started | — | Gate A limitation |
| LIMIT-A2 | Context-sensitive HTTP 404 classification (core vs optional) | later | Not started | — | Gate A limitation |
| LIMIT-A3 | Individual stale-response verification for library/detail/Spotlight-search | later | Not started | — | Gate A limitation |

## Gate B — Unified Homepage Ordering (Revision 01.8A)

| ID | Feature | Revision | Implementation | Verification | Dependency |
|----|---------|----------|----------------|--------------|------------|
| GATEB | Unified built-in + custom homepage arrangement | 01.8A | Complete — prefs.arrangement ordered list, one renderer | Verified (B01–B12 + regression) | — |
| B01 | Legacy config migration (idempotent, non-destructive) | 01.8A | Complete | Verified | — |
| B02 | Move custom row above built-in (Move Up) | 01.8A | Complete | Verified | — |
| B03 | Move built-in below custom (Move Down) | 01.8A | Complete | Verified | — |
| B04 | Multiple custom rows incl. two same library | 01.8A | Complete | Verified | — |
| B05 | Hide preserves position; restore to position | 01.8A | Complete | Verified | — |
| B06 | Rename preserves identity + position | 01.8A | Complete | Verified | — |
| B07 | Change library/mode keeps position | 01.8A | Complete | Verified | — |
| B08 | Persistence after refresh | 01.8A | Complete | Verified | — |
| B09 | Viewport transitions preserve arrangement | 01.8A | Complete | Verified | — |
| B10 | Sidebar unpin independence | 01.8A | Complete | Verified | — |
| B11 | Remove row removes config only (no media/library deletion) | 01.8A | Complete | Verified | — |
| B12 | Restore default arrangement (non-destructive) | 01.8A | Complete | Verified | — |
| CW-PORTRAIT | Continue Watching cards: compact portrait ~2:3, full poster, no crop/stretch, smaller responsive, keep progress/Resume/menu | 01.8B | Not started | — | owner-approved future change |

## Gate C and later

| ID | Feature | Revision | Implementation | Verification | Dependency |
|----|---------|----------|----------------|--------------|------------|
| GATEC | Advanced library browsing (sort/filter/list/search/pagination) | 01.8A | Not started | — | — |
| 01.8B | Media info interfaces, Smart Discovery, universal contextual menus | 01.8B | Not started | — | — |
| 01.8C | Server recommendation hubs | 01.8C | Not started | — | real server /hubs |
| 01.9 | Advanced player, streaming reliability, connection manager | 01.9 | Not started | — | — |
| 01.10 | Media management, server management, AI Concierge | 01.10 | Not started | — | — |
| 01.11 | Final parity, premium visual refinement | 01.11 | Not started | — | — |
| MANUAL | Manual Spotlight multi-item picker verify | 01.7.2 | Implemented | Partially verified | — |
| NEXT | Next Episodes correctness/duplication | 01.8 | Implemented (basic) | Not verified | — |
| SEARCHTITLE | Search results heading replaced by grid on arrival (pre-existing cosmetic) | later | Not started | — | out of Gate B scope |
| REAL | Actual Plex server + Tesla device testing | — | — | Owner-dependent | owner hardware/account |

Status legend: Complete / Implemented / Partial / Not started. Verification is distinct from implementation.
