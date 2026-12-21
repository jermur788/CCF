# All-racks map summary bridge

Implemented on `feat/multi-2d-all-racks-map-summary-bridge-20261221` by `codex/gpt-6.3-astra/high` as builder. Ready for independent review. Base and project context are `3d8ec2e8febc6f24508a1831625fb7c577585e1c`. Both the fetched integration ref and FETCH_HEAD matched before branching from a clean checkout.

- `797b6b684fa652946fc59ce7b5da8f1be0c8b343` adds the route in `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.UnityBridge.cs`.
- `688f2021e205574d9da9c8af36134b34d9e28d9c` adds `RackMapSummaryTests.cs` and extends `Program.cs` in `Tools/MultiRackSitkaP1Lab/tests/UnityBridge.Tests`.
- This handoff is the only documentation change. There were no unrelated changes.

## Contract for IRackMapSummaryProvider

Use `GET api/unity-bridge/rack-map-summary` under the same session URL as `rack-snapshot`. No lease or rack selection is required. Query parameters return 400 and POST returns 405. A successful response is HTTP 200 with the following fields.

| Field | Meaning |
| --- | --- |
| `stand`, `fence`, `workPlanApproved` | Same shape and meaning as the rack snapshot. Compare the fence to detect a changed session, source or plan revision. |
| `racks[]` | Every rack in stand order, including empty racks. Each carries zero-based `index`, `areaId`, `bounds` and `polygon` in the rack snapshot frame. |
| Rack counts | `cropTreeCount`, `habitatTreeCount`, `pendingFellCount`, `approvedFellCount` are current totals for that rack across walks. Draft Fell orders move to the separate approved count on approval. Browser-only choices have no server state. |
| `racks[].trees[]` | Each standing tree appears once in its owning rack. Fields are `treeId`, `xM`, `zM`, `speciesId`, `isLiving` and optional `sitkaVisualForm` for living Sitka spruce. X increases east and Z north, in stand metres. |
| Tree flags | `cropTree`, `habitatTree`, `pendingFell`, `approvedFell` appear only when true. Read a fresh record on each refresh so omitted flags reset to false. |

One atomic composite snapshot supplies all racks. The bridge shares the standing-tree selection, species and form resolution with the existing snapshot and skips the buffer filter. Standing snags remain visible. Fallen trees, stumps, juvenile scenery, candidate advice, walk details and lease identifiers are excluded. There are no changes to Core, marking, unlock, save formats, assets, Unity, packages or protected references.

## Targeted evidence

The Release UI build with .NET SDK 8.0.133 and the specified external read-only P0 reference passed with 0 warnings and 0 errors. The module graph passed with 48 reachable modules, no cycles and one module script tag. The Release UnityBridge.Tests runner passed.

- The new map suite passed 202 checks including HTTP method and query handling, per-rack parity, mixed species and forms, marks across racks, unchanged fence, walk and lease, unlock, approval and coverage beyond the 40 m buffer.
- Existing fixtures also checked that the map excluded a harvested stump and matched all 26 standing snags while excluding the fallen tree in year 5. The main harness passed 813 checks. Separate suites passed 49 Scenario 1, 65 stump species, 37 save guard and 1,778 live marking checks.
- The base-to-test-commit whitespace check passed.

Live bridge sessions covered 2 through 8 racks. Core requires at least two areas and the current builders cap rack count at eight. Detached projection fixtures covered 1, 10 and 12 racks using reused geometry and distinct IDs, including an empty rack in the larger fixtures. These check projection size and grouping only. Creating such stands in Core remains outside this task.

Unity consumption, rendering, browser sweeps and performance were outside this packet. Independent review, integration and any post-integration checks remain with the coordinator.
