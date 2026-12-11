# CCF Multi 2D — Local Survey & Drone-LiDAR Uploads V1 — Task Checklist

- **Spec ID:** `SPEC-multi-2d-local-survey-drone-lidar-uploads-V1`
- **Branch (Part 1):** `feat/multi-2d-local-survey-drone-lidar-readers-p1-20261211-v1`
- **Base Commit:** `f40a51020baaa2e97ea0e99495bbdc86815edec7` (`origin/integration/2d-sim`)

## Part 1 — Engine readers (ACTIVE)

| Task | Title | Acceptance | Status |
|---|---|---|---|
| **LU-T00** | Preflight | `origin/integration/2d-sim` = `f40a5102…`, `origin/main` = `bdeb6a32…`; branch created from integration base. | `DONE` |
| **LU-T01** | Contracts | Upload format enum, choices, geo origin, upload result, issue codes. | `DONE` |
| **LU-T02** | CSV/TSV parser | RFC 4180, delimiter detection, BOM/CRLF, row cap, typed refusals. | `DONE` |
| **LU-T03** | Tree-list reader | Columns and rules of spec §4.1; validator reuse. | `DONE` |
| **LU-T04** | ITD reader | GeoJSON + CSV, LAS refusal, units declaration, geo origin, crown-area conversion, provenance defaults, boundary feature, caveats (spec §4.2). | `DONE` |
| **LU-T05** | Upload service | Bounded read, SHA-256, detection, zip plot discovery, never-throw, inspection projection (spec §4.3). | `DONE` |
| **LU-T06** | Tests | Standalone exe; packet test matrix; deterministic digest. | `DONE` |
| **LU-T07** | Regression | Importer V1 29/29 and Inspection 20/20 unchanged. | `DONE` |
| **LU-T08** | Handoff | GitHub-tracked implementation handoff + routing ledger. | `DONE` |
| **LU-T09** | Independent review | Reviewer verdict on the feature branch. | `PENDING` |

## Part 2 — `/multi` wiring

Not started; requires its own packet.
