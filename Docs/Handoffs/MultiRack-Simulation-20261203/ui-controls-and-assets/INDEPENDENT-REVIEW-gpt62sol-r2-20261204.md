# Independent re-review of Multi 2D UI controls and floor assets

**Verdict: NEEDS CHANGES**

- OpenAI GPT-6.2 Sol (Codex, high reasoning) is the same reviewer model as the first independent report at `c5fd9cc82c46146660586bdf649ef9c690017b6e`. The reviewer had no implementation role in either revision.
- Review date 2026-12-04 UTC, on `review/multi-2d-ui-controls-and-floor-assets-v1-r2`.
- Reviewed `a9b6749f35c706d7d3ac5de2d3c987b491ac4bb6` against `d8546378417b9f78e240890249f97523954e1730`. The base and verified merge-base were `d3e8ec8602fc0428ffbe481739a09cec23a20377`.
- The review covers the repair delta and the regression gates in the packet. Remote feature tip matched the reviewed head. The starting review checkout was clean. GitHub main's coordination copy was fetched at `bdeb6a324acaf4129c10fb0846faac8b64974360`. The dispatch supplies this review lane and write scope.
- Raw evidence and all disposable builds and probes are under `/home/jer/.ccf-orch/evidence/independent-rereview-ui-floor-20261204/` (`$E` below). The build snapshot is a separate, detached clone of the exact reviewed head. The archived pinned P0 DLL copied into it matched SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

## Findings from the first review

| Finding | Status | Independent observation | Residual |
| --- | --- | --- | --- |
| F1 / B3-02 Strip footprint | FIXED | Recreated the 60 × 48 m, 3-lane Pure Sitka Forest Maker stand at 900 stems/ha, age 22, seed 20261204. After 14 actual fenced Fell orders, approval and execution, only module 1 (X 18–22, Z 20–40 m) drew. Module 0 withheld for MA-A-0004 and MA-A-0027. Module 2 withheld for MA-A-0074, MA-A-0079, MA-B-0074 and MA-B-0082. After felling those six, all three modules drew, with Z bounds 0–20, 20–40 and 40–47.5 m. I extracted bounds from each rendered mesh's indexed vertices and counted circle-to-rectangle contacts with inclusive edges, sides, ends and corners. **0 overlaps after 14 fells and 0 after 20 fells.** | B3-01 still applies to the fresh stand. `replay.log`, `mesh.log`. |
| F2 / B2-01 Relief at stem centres | FIXED | Used vertical Three.js rays against the actual indexed production display meshes, with their raycasts enabled in the probe, at every standing stem centre in the replay. Flat maxima were **0 m** at 259 fresh, 245 after 14 fells and 239 after 20 fells. In the 259-stem synthetic slope case (`slopeX=0.15,slopeZ=0.05,base=10`), the largest absolute difference from the engine-recorded elevation was **9.048 × 10⁻⁷ m (0.905 µm)** at MA-C-0002. The largest difference from a ray through the unchanged pick mesh was **9.922 × 10⁻⁷ m (0.992 µm)**. All rays hit both meshes. | Chromium UC-21 also reported 0.0 m at all 173 visible-rack stem records at each viewport. `mesh.mjs`, `mesh.log`. |
| F3 / A5-01 Hover identity | FIXED | Replayed the previous review's real pointer at pixel (347, 288) in 1280 × 720 Chromium. The visible pill named **MA-A-0033 before and after T**, with polar angle 40° → 0.01°. Three more fixed points also kept their IDs. The browser gate also saw MA-A-0036 keep its pill across the full snap while the overhead hit became MA-A-0039. Pointer movement then ended the hold. | `hover.log`. |
| F4 / A2-01 Survey read admission | FIXED | In a private Donadea Year 0 inspection, fenced candidates, tree/history and prune/batch/quote all returned HTTP 200. Candidates returned 55 Crop and 5 Habitat IDs. MA-A-0001 history returned SimulationStart and Current. Habitat mark, unmark and batch queue each returned HTTP 409 `WoodlandInspectionReadOnly`. The playable root's session, source and plan fence stayed identical. | Admission applies to reads of the committed playable root while the survey is open. The survey's observed plot is served separately. `replay.log`, `survey-gate.log`. |
| F5 / A4-01 Pruning threshold copy | FIXED | The quote sent `dbhWindowDisplay: "12–22 cm"` and `minHeightDisplay: "6 m"`. `MultiApi.Habitat.cs:188–189` formats the same `BatchPruneRules` constants used by Core eligibility. `work-plan.js:188–189` uses the DTO strings, and a JavaScript source search found no old displayed threshold literals. | Tested the two repaired exclusion labels. `replay.log`, `mutation-quote.log`. |
| F6 / A2-02 Fell recovery | NOT FIXED | A normal confirmed Fell unmarked MA-A-0001 and queued exactly one Fell. A second-client edit to the same plan forced HTTP 409 `PlayerPlanStateStale`. The repair restored MA-A-0001 and queued zero Fells for that tree. A second-client woodland replacement forced HTTP 409 `PlayerSessionMismatch`, then the repair marked the replacement woodland's unmarked MA-A-0001 and claimed restoration. With a confirmed unmark and a failed rack re-read, there was no Fell, no restoration attempt and only a generic refresh alert. | Cross-session write blocks approval. The unmark-without-recovery path still exists. See below and `fell-control.log`, `fell-session-race.log`, `fell-lane-failure.log`. |
| F7 / R9 Handoff coverage | FIXED | The UC-21 and UC-23 rows now describe drawn triangles and the two 4.0 m footprint outcomes. Row 6e is stated as tested and failing in the matrix and §7 and is absent from the NOT TESTED list. §9 lists every first-review finding against a repair commit or records its explicit disposition. | I checked the wording and prior provenance for row 6e without rerunning that ancillary gate. This re-review adds a counterexample to the F6 disposition. |
| F8 / B3-01 Year 0 and protected scope | OWNER DECISION | In the fresh 900 stems/ha case, the actual 4.0 m rectangles had **8 / 7 / 5** blockers and **0 modules** drew. The repair diff had zero paths in lab `src/Core/`, `build/`, `fixtures/`, `src/Ui/wwwroot/` or repo `Docs/Project/`, `Assets/`, `Packages/` and `ProjectSettings/`. Both independently extracted generated GROUND blocks hashed to `027ab0af8f6abafa4c3a9931880f269c45bea23e8d661b8ea775b6dd092a91cc`. The packer independently returned PASS/PASS. | The owner still needs to decide whether to accept post-clearance visibility or require a separately authorised Year 0 generator change. |

## New findings

1. **Major, blocking — Fell recovery can mark a tree in the wrong woodland.** [commands.js](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js#L293)

   In private Chromium I confirmed the Habitat Fell for MA-A-0001. After its unmark succeeded, a second client used the regular New Woodland route just before the browser sent `pending/add`. Its new seed created a distinct session with the same area/tree ID and no Habitat mark. The old Fell returned HTTP 409 `PlayerSessionMismatch`. The refusal re-read the replacement session, and the repair reused its current fence for `habitat/mark`. That request returned HTTP 200. A fresh API read found the new tree marked and zero target Fells. The alert claimed the designation had been restored. The unmark, Fell and compensation need the same confirmed session identity. A recovery test must assert the replacement session is unchanged, including every order and designation.
2. **Minor — the successful recovery alert claims that nothing else changed when the Work Plan did change.** [commands.js](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js#L307)

   In the same-session stale-fence control, the second client's Fell for MA-A-0002 remained pending. The restored mark and the absence of a Fell for MA-A-0001 were verified. The broad assurance in the alert was false.
### Remaining A2-02 failure

A confirmed unmark followed by a failed rack refresh still exits before recovery. [api.js](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js#L807)

I returned HTTP 503 for the rack read after an actual HTTP 200 `habitat/unmark`. The browser made zero Fell and zero recovery requests. The server still had the same session, no mark, and no Fell. The alert said only “Rack refresh failed after Remove Habitat Designation (R1-1). Re-read current state.” It omitted the Fell outcome and any path to recover the mark directly. This portion of the original finding remains open.

**B3-01 remains an owner decision.** Even if later-only strip visibility is accepted, the cross-session write blocks approval and A2-02 still has an unresolved partial-completion path.

## Regression gates

Commands ran from `$E/source/Tools/MultiRackSitkaP1Lab`. Here `dotnet` denotes `~/.dotnet/dotnet` 8.0.134 and `node` denotes the supplied native v26.13.1. Builds used `-m:1 -nr:false -p:UseSharedCompilation=false` after the initial concurrent shared-compiler build stalled.

| Gate | Actual output | Evidence |
| --- | --- | --- |
| `dotnet build MultiRackSitkaP1Lab.sln -c Release --no-incremental` | `Build succeeded.` 0 warnings, 0 errors | `release-sln.log` |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | `Build succeeded.` 0 warnings, 0 errors | `release-ui.log` |
| Run Release `SitkaP1.Core.Tests.dll` | `395/395 passed, 0 failed` | `core.log` |
| Release build `tests/Core/Corridors/SitkaP1.Corridors.Tests.csproj` and run its DLL | Build 0 warnings and 0 errors. `TOTAL: 75/75 passed, 0 failed`, fingerprint `0fa9079a1b5ec936` | `release-corridors.log`, `corridors.log` |
| `node build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 31 modules`, acyclic, all reachable, one module script | `node-pack.log` |
| `python3 -I src/Ui/multi/map/view25d/assets/pack-ground.py --exports "/mnt/c/Users/hp/CCF-Asset-Workshop/Sitka-Ground-Litter-20261203/exports" --check` | `CHECK geometry.js generated GROUND block reproducible: PASS`, `CHECK ground-provenance.json matches (python/zlib ignored): PASS` | `node-pack.log` |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` | `Build succeeded.` 0 warnings, 0 errors | `debug-ui.log` |
| `DOTNET=… NODE=… CHROME=… bash tests/view25d-management-graphics/run-mg-linux.sh "$E/mg"` | `OVERALL: PASS (197 passed, 0 failed)` on Chromium 159.0.8154.6 / SwiftShader. MG 47/0 and 46/0, selection 26/0 and 25/0, controls 24/0 at each viewport, plus U01 and all four server teardown checks. Console and page errors, 404s, bad requests and CSP violations were all zero at both viewports. | `mg.log`, `mg/view25d-management-graphics.log` |
| `node tests/view25d-management-graphics/test-mg-units.mjs` | `MG-UNITS PASS: 118 assertions` | `node-pack.log` |
| `node tests/view25d-assets/test-asset-geometry.mjs` and `node tests/view25d-assets/test-asset-log-orientation.mjs` | `ASSET-GEOMETRY PASS: 38 assertions`, `ASSET-LOG-ORIENTATION PASS: 7 assertions` | `node-pack.log` |
| `DOTNET=… bash tests/woodland-inspection-part2-api.sh "$E/survey-gate-retry"` | `woodland-inspection-part2-api: 139 passed, 0 failed` | `survey-gate.log` |

The initial survey run started in a background shell while Release compilation was still writing build outputs, and returned 137 passes with three failures in process shutdown and tree snapshot checks. The unchanged script rerun in the foreground after builds finished passed clean shutdown, empty stderr and the unchanged lab-tree and Git checks.

**Test sensitivity.** I ran the same 118 assertions with each of three deliberately regressed variants in the disposable external copy. Restoring the 1.75 m band failed GR-U05, U05b and U05d, and the 240-corridor sweep found 36 actual-mesh overlaps. Disabling the pin loop failed GR-U11b and GR-U12, measuring ~2.71 mm of displacement. Restoring the two literal JS labels failed UC-U11b. Each variant exited 1. The clean sweep drew 81 modules with zero overlaps.

## Scope limits and publication

I did not rerun the previous review's standalone legacy asset browser gate (row 6e), compare full performance baselines, use native Edge/Firefox or real X11 input, or test a hardware GPU, Unity or Blender. The synthetic slope is one test profile. The API survey test verifies admission and mutation refusal with a committed playable-world fence. Owner visual acceptance, integration and dashboard synchronization were outside this branch-only task.

The only tracked change in this review branch is this report. Source, tests and evidence were read or run in the external snapshot. The remote review branch was absent at preflight. Publication is a normal push to `origin/review/multi-2d-ui-controls-and-floor-assets-v1-r2`. The delivery response records the commit and remote readback after push.
