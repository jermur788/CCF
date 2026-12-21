# Independent Review — All-Racks Map Summary Bridge

- **Reviewer:** Fresh read-only independent reviewer (`antigravity/gemini-4-neon/medium`)
- **Reviewed branch:** `feat/multi-2d-all-racks-map-summary-bridge-20261221`
- **Reviewed HEAD:** `427f25b42ce4a7c544b3199ad650bb10789819e6`
- **Base / Context commit:** `3d8ec2e8febc6f24508a1831625fb7c577585e1c` (`origin/integration/2d-sim`, confirmed identical to `FETCH_HEAD` before branching)
- **Review branch:** `review/multi-2d-all-racks-map-summary-bridge-20261221` (docs-only, branched from base)
- **Gate:** G2 ACCEPTANCE (bounded 2D bridge review for Unity `IRackMapSummaryProvider` contract)

## Scope and File-Inventory Check

`git diff --stat 3d8ec2e8febc6f24508a1831625fb7c577585e1c..427f25b42ce4a7c544b3199ad650bb10789819e6` confirms only 4 files changed (237 insertions, 10 deletions) across 3 commits (`797b6b684`, `688f2021e`, `427f25b42`):

- `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.UnityBridge.cs` (+58 / -10)
- `Tools/MultiRackSitkaP1Lab/tests/UnityBridge.Tests/Program.cs` (+7)
- `Tools/MultiRackSitkaP1Lab/tests/UnityBridge.Tests/RackMapSummaryTests.cs` (+139)
- `Docs/Handoffs/MultiRack-Simulation-20261221/all-racks-map-summary-bridge/BUILDER-HANDOFF.md` (+33)

All edits are strictly within the allowed bridge UI, targeted bridge tests, and assigned handoff paths. Core, `.p0ref`, `Assets`, `Packages`, `ProjectSettings`, `Docs/Project`, save formats, marking/unlock endpoints, and protected references are untouched. Zero engine math was added or modified. `git diff --check` across the feature range passed with no issues.

## Code and Contract Inspection

1. **Route registration and read-only boundary (`MultiApi.UnityBridge.cs`):**
   - `GET api/unity-bridge/rack-map-summary` is registered as a GET-only route (`RackMapSummaryAsync`), leaving the existing POST route inventory, writer-guard loop, `BridgeReadOnlyPosts`, `rack-snapshot`, `walk`, `lock`, `unlock`, `status`, and `proposals` handlers unchanged.
   - Any query parameter is rejected with HTTP 400 (`BadRequest`), and POST requests return HTTP 405.
   - `RackMapSummaryAsync` reads one atomic `MultiAreaCompositeUiSnapshot` under `multiHost.SyncLock` and serializes outside the lock. It deliberately does not call `LiveSnapshotLocked()` or `RemainingSecondsLocked()`, so calling it does not poll walk state, advance lease expiry, or mutate session/fence state.
2. **All-racks payload shape and compactness:**
   - Top-level `stand` (shared `BridgeStand(view)` helper), `fence` (`FenceOf(view)`), and `workPlanApproved` (`view.Approved is not null`) match `rack-snapshot` exactly.
   - `racks[]` preserves stand order across all racks (including empty racks), providing zero-based `index`, `areaId`, `bounds` (`minXM`, `minZM`, `maxXM`, `maxZM`), `polygon`, per-rack mark counts (`cropTreeCount`, `habitatTreeCount`, `pendingFellCount`, `approvedFellCount`), and `trees[]`.
   - `StandingTrees` accepts `int? index`; `rack-snapshot` passes a non-null rack index and retains identical buffer filtering and output, while `RackMapSummary` passes `null` to skip the buffer filter and emit each standing stem once in its owning rack (`ToLookup(t => t.RackIndex)`).
   - `MapTree` emits compact standing-tree records (`treeId`, `xM`, `zM`, `speciesId`, `isLiving`, optional `sitkaVisualForm` when non-null for living Sitka spruce, and optional `cropTree`/`habitatTree`/`pendingFell`/`approvedFell` only when `true`). Standing snags remain included (without `sitkaVisualForm`); felled stumps, fallen/broken-down deadwood, planted saplings, rivals, walk metadata, and lease IDs are excluded.
   - Core prunes non-living stems from `CropTreeIds` (`AnnualPipeline.cs`) and `HabitatTreeIds` (`StandRecords.cs:KeepLivingHabitat`), so `area.CropTreeIds.Count` and `area.HabitatTreeIds.Count` stay consistent with living marked trees in each rack.
3. **Whole-plantation and rack-count coverage:**
   - No hardcoded rack-count limit exists in `RackMapSummary`.
   - Live HTTP tests verify 2 through 8 racks (the current bounds of Core's stand builders), including verifying that trees in rack 7 of an 8-rack stand appear in `rack-map-summary` beyond `rack-snapshot`'s 40 m maximum buffer.
   - Detached projection tests exercise 1, 10, and 12 racks (including an empty rack at index 1 in the 10- and 12-rack fixtures).

## Independent Verification Evidence

Executed directly at detached feature HEAD `427f25b42ce4a7c544b3199ad650bb10789819e6` from `Tools/MultiRackSitkaP1Lab` with `.NET SDK 8.0.133` and the specified read-only external P0 reference (`-p:P0CorePath=<external-p0ref-SitkaLab.Core.dll>`):

1. **Release UI build (`dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:P0CorePath=<P0CorePath>`):**
   - Result: **PASS** — `Build succeeded. 0 Warning(s), 0 Error(s)`.
2. **Module graph (`node build/2d-gate/module-graph.mjs`):**
   - Result: **PASS** — `MODULE-GRAPH PASS: 48 modules, acyclic, all reachable from main.js, 1 module script tag`.
3. **Bridge test suite (`dotnet run --project tests/UnityBridge.Tests/UnityBridge.Tests.csproj -c Release -p:P0CorePath=<P0CorePath>`):**
   - Result: **PASS** (exit code 0), reproducing all reported check counts:
     - `PASS Scenario 1 View, Replica, Extend Treatment and live bridge (49 checks)`
     - `PASS rack map summary, live 2–8 racks and detached 1/10/12 (202 checks)`
     - `PASS felled Sitka spruce, Sessile oak and European beech stump species across Save v3 and v2 (65 checks)`
     - `PASS save slot guard: 37 checks`
     - `PASS 40 writer guards, 20 read POSTs and 65 registered POSTs`
     - `PASS buffer boundary, 26 standing and 1 fallen at year 5` (including rack-map standing-snag parity and stump exclusion)
     - `PASS live 3D marking contract 2: modes, live proposals, replay cache, form, competitors and save bytes (1778 checks)`
     - `PASS 813 checks` (main harness)

## Findings

No blocking or high/medium severity findings were identified.

| ID | Severity | Area | Finding and Reproduction |
| --- | --- | --- | --- |
| F-1 | Low (non-blocking) | `RackMapSummaryTests.cs` (`CheckDetachedMap`) | Detached 1-, 10-, and 12-rack checks invoke `PlayerApi.RackMapSummary` via reflection with cloned geometry and assert rack count, zero-based `index`, `areaId`, tree IDs, and empty-rack handling, but do not exercise mark flags/counts or full HTTP framing on those detached counts. Reproduction: inspect `Tools/MultiRackSitkaP1Lab/tests/UnityBridge.Tests/RackMapSummaryTests.cs` lines 103–138. Mitigated by full live HTTP/mark/approval/read-only parity tests across 2–8 racks and shared projection code. |
| F-2 | Info (contract note) | `MultiApi.UnityBridge.cs` (`MapTree`) | `MapTree` omits `sitkaVisualForm` when null and omits boolean mark flags (`cropTree`, `habitatTree`, `pendingFell`, `approvedFell`) when `false`. Reproduction: inspect `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.UnityBridge.cs` lines 245–250. Unity's `IRackMapSummaryProvider` consumer must deserialize into fresh DTO instances per refresh (as noted in `BUILDER-HANDOFF.md`) so omitted flags reset to `false`. |

## Limitations and Unverified Scope

- **Core stand-size bounds:** Live end-to-end HTTP tests cover 2–8 racks because Core currently requires at least 2 areas and caps custom builder rack counts at 8; 1-rack and 10+/12-rack stands are verified only at the bridge projection layer via detached snapshots.
- **Outside this packet (not run):** Unity `IRackMapSummaryProvider` client deserialization/rendering, Unity Editor/Player checks, browser sweeps, and large-stand payload/latency profiling.

## Decision

INTEGRATION DECISION: APPROVE
