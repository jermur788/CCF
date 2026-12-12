# Independent Review — Extend Treatment (Part 2) + Scenario 1 Replica + Roadmap v1.58

## Review Metadata

- **Reviewer:** Antigravity / Gemini 4 Neon (high) — `antigravity/gemini-4-neon/high` (fresh, read-only, cross-family review; builder was `claudeAgent / claude-opus-5-5 / high`)
- **Freshness & Limits:** Fresh standalone review conversation with no author conversation history. Inspected the candidate diff, full changed files, surrounding Core/UI callers, tests, roadmap, and `Docs/Handoffs/MultiRack-Simulation-20261212/extend-treatment-p2/IMPLEMENTATION-HANDOFF.md` in `<worktrees>/CCF-Multi-2D-ExtendTreatment-P2-Review-20261212` on branch `review/multi-2d-extend-treatment-p2-and-s1-replica-20261212-v1`. No source, test, or roadmap files were edited.
- **Candidate Branch:** `feat/multi-2d-extend-treatment-p2-and-s1-replica-20261212-v1`
- **Candidate SHA:** `60dcb646a8f32a326d8341b4492502166c171ecf`
- **Base SHA:** `f28c384f115590fc11203ad94a64d2552446646f` (`origin/integration/2d-sim`)
- **Protected `origin/main` SHA:** `bdeb6a324acaf4129c10fb0846faac8b64974360`
- **`.p0ref/SitkaLab.Core.dll` SHA-256:** `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (verified untouched)

---

## Reproduced Verification Checks

All build, C#, and Linux Node checks were executed from `Tools/MultiRackSitkaP1Lab` in WSL using `~/.dotnet/dotnet` (SDK 8.0.134 via `global.json`) and `~/.local/node/bin/node` with `NODE_OPTIONS=--no-warnings`. Edge CDP checks were executed via Windows Node against a temp copy of `tests/extend-treatment/edge-extend-treatment.mjs` outside the WSL UNC path, each against a fresh scratch Release server on an OS-assigned loopback port.

| # | Command | Result | Counts / Notes |
|---|---|---|---|
| 1 | `~/.dotnet/dotnet build MultiRackSitkaP1Lab.sln -c Release -p:UseSharedCompilation=false` | **PASS** | 0 Warning(s), 0 Error(s) (SDK 8.0.134; builds Core, Cli, Core.Tests) |
| 1b | `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:UseSharedCompilation=false` | **PASS** | 0 Warning(s), 0 Error(s) (`SitkaP1.Ui.csproj` is not in `MultiRackSitkaP1Lab.sln`; required to build `sitkap1-ui.dll` for API & Edge tests) |
| 2 | `~/.dotnet/dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll` | **PASS** | **480/480** passed, 0 failed (includes new `ETP2-01`..`ETP2-04`) |
| 3 | `NODE_OPTIONS=--no-warnings ~/.local/node/bin/node build/2d-gate/module-graph.mjs` | **PASS** | 41 modules, acyclic, all reachable from `main.js`, 1 module script tag |
| 4a | `NODE_OPTIONS=--no-warnings ~/.local/node/bin/node tests/extend-treatment/extend-treatment-api.mjs` | **PASS** | **70/70** passed, 0 failed (replica, I-1, before/after felling, stale fence/key, manual marks kept, 2/3/5/8-rack stands, copy check, byte-identical state isolation) |
| 4b | `NODE_OPTIONS=--no-warnings ~/.local/node/bin/node tests/extend-treatment/test-extend-preview-rings.mjs` | **PASS** | **17/17** passed (3 shared ring materials; bounded 19 → 22; 0 disposed on build teardown; 1 disposal each on mount teardown) |
| 4c | Edge CDP (`edge-extend-treatment.mjs ... 1920x1080`, fresh scratch Release server) | **PASS** | **47/47** passed, 0 failed; scene materials 32 → 34 → 32, programs 24 → 24; page 1920/1920, panel 398/398; 0 console/CSP/HTTP 404/5xx errors |
| 4d | Edge CDP (`edge-extend-treatment.mjs ... 1280x720`, fresh scratch Release server) | **PASS** | **47/47** passed, 0 failed on clean rerun (first run hit 45/47 due to cold-load `boot()` race in test harness, see F-06); scene materials 32 → 34 → 32, programs 24 → 24; page 1280/1280, panel 318/318; 0 console/CSP/HTTP 404/5xx errors |
| 4e | `NODE_OPTIONS=--no-warnings ~/.local/node/bin/node tests/view25d-slice/test-scene-material-reuse.mjs` | **PASS** | **17/17** passed (Wave 2 shared material reuse regression) |
| 4f | `NODE_OPTIONS=--no-warnings ~/.local/node/bin/node tests/demo1-builder/demo1-builder.test.mjs` | **PASS** | **47/47** passed (Woodland Builder regression) |
| 4g | `NODE_OPTIONS=--no-warnings ~/.local/node/bin/node tests/demo1-builder/demo1-api-contract.mjs` | **PASS** | **72/72** passed (Demo 1 API contract regression) |
| 4h | `NODE_OPTIONS=--no-warnings ~/.local/node/bin/node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | **PASS** | **18/18** passed (Stand Inspection regression) |
| 4i | `NODE_OPTIONS=--no-warnings ~/.local/node/bin/node tests/view25d-slice/test-instand-inspection.mjs` | **PASS** | **88/88** passed (In-stand inspection regression) |
| 5 | `Phase1Save.Tests`, `Demo1Rectangular.Tests`, `build/2d-gate/selftest.sh`, full `2d-gate.sh`, Unity, Blender | **NOT TESTED** | Explicitly skipped per review brief |
| 6 | Accept mid-sequence rollback (`UndoSteps`), 8-rack browser run, Money-on browser run, paused-lesson-stored browser state | **NOT TESTED** | Unverified gaps (matches builder's `Unverified` disclosure; 8-rack is covered by API test 4a) |

---

## File-Fence & Protected Refs Audit

Command: `git diff --name-only f28c384f115590fc11203ad94a64d2552446646f..60dcb646a8f32a326d8341b4492502166c171ecf`

- **22 changed files total** (2,072 insertions, 26 deletions). **22/22 paths fall strictly within the allowed file fence:**
  - Core (1 file): `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Extrapolation/ExtrapolationSessionAdapter.cs`
  - UI C# (4 files): `src/Ui/MultiApi.Demo1Builder.cs`, `src/Ui/MultiApi.ExtendTreatment.cs`, `src/Ui/MultiApi.Woodland.cs`, `src/Ui/MultiRoutes.cs`
  - UI JS/HTML/CSS (9 files): `src/Ui/multi/commands.js`, `src/Ui/multi/dialogs/woodland.js`, `src/Ui/multi/main.js`, `src/Ui/multi/map/view25d/adapter.js`, `src/Ui/multi/map/view25d/geometry.js`, `src/Ui/multi/multi.css`, `src/Ui/multi/multi.html`, `src/Ui/multi/panels/work-plan.js`, `src/Ui/multi/store.js`
  - Tests (5 files): `tests/Core.Tests/ExtrapolationCorridorPassThroughTests.cs`, `tests/Core.Tests/Program.cs`, `tests/extend-treatment/edge-extend-treatment.mjs`, `tests/extend-treatment/extend-treatment-api.mjs`, `tests/extend-treatment/test-extend-preview-rings.mjs`
  - Docs (3 files): `Docs/Handoffs/MultiRack-Simulation-20261116/2D_Simulator_Strategic_Roadmap.md`, `Docs/Handoffs/MultiRack-Simulation-20261212/extend-treatment-p2/IMPLEMENTATION-HANDOFF.md`, `Docs/Handoffs/MultiRack-Simulation-20261212/extend-treatment-p2/routing-ledger.jsonl`
- **Forbidden paths untouched:** 0 edits in `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `.p0ref`, frozen baselines, `src/Ui/multi/intro/**`, `src/Ui/multi/tutorial/**`, or Version 3 save schemas.
- **Protected remote refs verified** via `git ls-remote origin main integration/2d-sim`:
  - `refs/heads/main`: `bdeb6a324acaf4129c10fb0846faac8b64974360` (untouched)
  - `refs/heads/integration/2d-sim`: `f28c384f115590fc11203ad94a64d2552446646f` (untouched)

---

## Roadmap Completeness & Consistency Check

Checked `git diff f28c384f..60dcb646 -- Docs/Handoffs/MultiRack-Simulation-20261116/2D_Simulator_Strategic_Roadmap.md`:

- **Completeness:** Base had 132 lines; candidate has 141 lines (11 insertions, 2 deletions; LF line endings). Every pre-existing line is preserved verbatim except the two intentional edits (version line 3 `v1.55 → v1.58`, and table row 64). Zero truncation of earlier history.
- **v1.56 / v1.57 / v1.58 entries:** Present and accurate in both the new **Active status (v1.58, 2026-12-12)** section (lines 88–92) and the **Change Log** table (lines 139–141).
- **Internal consistency issue (see F-01):** On edited row 64, Column 1 ("Stage") was updated to reflect Part 1 on `integration/2d-sim` and Part 2 built / pending review (v1.56), while Column 4 ("Status & Next Gate") of the same row still states that Part 1 is in progress on its own branch and Part 2 waits for Part 1 review.

---

## Critical Code Correctness Summary

1. **Read-only Preview:** `PreviewExtendTreatmentAsync` (`MultiApi.ExtendTreatment.cs:39-71`) acquires `multiHost.SyncLock`, validates fence and inputs, calls `ExtrapolationSessionAdapter.FromSession` + pure `ExtrapolationEngine.Build`, and stores nothing server-side. Verified byte-identical `view` + `stage4` before/after preview in API (70/70) and Edge (47/47 × 2).
2. **Accept Atomicity, Stale Refusal, Cap & Manual-Mark Protection:** `AcceptExtendTreatment` (`MultiApi.ExtendTreatment.cs:78-146`) runs inside `MultiCommandAsync` (host lock + survey-inspection blocker), re-checks fence, re-runs the engine, verifies SHA-256 `previewKey` over session/revisions/year/targets/proposed IDs, enforces approved-plan block (when fellings exist), 40% BA cap, and `FirstConflict` before staging via `MarkCrop`, `MarkHabitat`, and `AddPending` (never approves or executes). All three Core command methods throw `P1Refusal` on failure, matching the `catch (P1Refusal)` compensation path (`UndoSteps`). Two narrow non-blocking edge cases logged in F-03 and F-05.
3. **Corridor Pass-Through & Part 1 Provisional Rules:** `ExtrapolationSessionAdapter.cs` adds optional `extractionCorridors` with inclusive strip bounds `InStrip` (`lines 66-67`), keeping null/empty inputs byte-identical (`ETP2-03`) and I-1 unchanged (`ETP2-04`). Demo 1 2/3/5/8-rack stands pass all `N − 1` corridors (`ETP2-01` and API suite). Scenario 1 starter/replica still protects its central `x ∈ [18, 22]` strip via `Year0RackClearance.LayoutFor(recipe)`.
4. **Scenario 1 Replica & Tutorial-Hidden Detection:** `ScenarioOneReplicaRecipe()` validates against `Year0RackClearance.AppliesTo(recipe)` and uses the exact tutorial starter creation path (verified identical 252 tree IDs, positions, DBH, and heights). `guidedTutorialActive()` hides Extend Treatment whenever `#tutorial-dock[data-tutorial-active="true"]` or a stored active lesson matches the tutorial starter (excluding the replica session), and `syncTutorialDock()` drops any open preview and calls `requestReframe()` (which re-renders `buildMapFrame({ mapOnly: true })` to clear 2.5D rings). Reload / Save-Load and unpaused-tutorial interaction are analysed in F-02.
5. **Zero Forestry Math in JS:** Inspected every changed JS file (`commands.js`, `dialogs/woodland.js`, `main.js`, `panels/work-plan.js`, `store.js`, `map/view25d/adapter.js`, `map/view25d/geometry.js`). All comparability, spacing, candidate selection, basal-area percentages, residual basal area, and 40% cap logic remain in C#.
6. **WebGL Shared Materials & Resource Lifecycle:** `geometry.js` creates 3 shared `MeshBasicMaterial` instances once in `createSharedPrimitives()` (`extendCropRingTop`, `extendHabitatRingTop`, `extendRemovalRingTop`), renders one instanced batch per kind on shared `unitCandidateRing`, never disposes shared materials per scene build, and disposes each exactly once on mount teardown. Measured in Edge: scene materials `32 → 34 → 32` (≤ +3), shader programs unchanged `24 → 24`.
7. **Plain-English Copy & Layout:** Inspected all new C# and JS player strings. Copy uses "rack" / "extraction rack" and "basal area" only (no "lane", non-BA "area", `[E]`, or `[C]`), and `PlainFinding` maps species IDs, soil-moisture enums, and `stems/ha` to plain English. Fits `1920x1080` (`1920/1920`, panel `398/398`) and `1280x720` (`1280/1280`, panel `318/318`) with zero horizontal scroll.

---

## Findings

### F-01 — Non-blocking: Internal status contradiction in edited Roadmap row
- **Location:** `Docs/Handoffs/MultiRack-Simulation-20261116/2D_Simulator_Strategic_Roadmap.md:64`
- **Evidence:** Column 1 ("Stage") was updated to `**Part 1 Engine on integration/2d-sim; Part 2 (Extend Treatment) Built — Pending Review (v1.56)**`, while Column 4 ("Status & Next Gate") of the same row still reads `**Part 1 in progress** on its own branch and **pending independent review** (not combined). Part 2 (screen wiring and Work Plan staging) waits for the Part 1 review.` (and Column 2 still titles the item `(Part 1 — Pure Engine)`).
- **Minimal correction:** Align Column 4 (and optionally Column 2) of row 64 with Column 1 and the v1.56 Active Status / Change Log entries in the next single-writer roadmap update.

### F-02 — Non-blocking: Scenario 1 Replica identity lost on page reload / Save-Load; unpaused tutorial continues on replica
- **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js:1022`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:2203-2206`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js:299-305`
- **Reachable case & evidence:**
  1. `isScenarioOneReplica()` checks only in-memory `state.scenarioOneReplicaSessionId === v.sessionId`. Although the server sets `Badge = "Scenario 1 Replica · ..."` (`MultiApi.Demo1Builder.cs:104`), reloading the page clears `state.scenarioOneReplicaSessionId`, so the status bar falls back to `"Tutorial woodland"` (and likewise after Save & Load, since the badge is not saved).
  2. **Confirmed safe for free play:** When no guided tutorial lesson is active (`localStorage` `activeLessonId == null`), reloading or saving/loading a Scenario 1 Replica **does not** re-enable tutorial prompts and **does not** hide Extend Treatment (`guidedTutorialActive()` returns `false`).
  3. **Unpaused tutorial switch:** If a player starts the guided Scenario 1 tutorial (`activeLessonId` set) and opens the Woodland Builder to create a Scenario 1 Replica *without* first clicking "Pause this lesson", `tutorial/runner.js` (fenced out of this lane) remains active, matches the replica via `CHECKS.woodlandIsStarter` (identical recipe), keeps `#tutorial-dock[data-tutorial-active="true"]`, shows tutorial prompts on the replica, and hides Extend Treatment until the lesson is paused.
  4. `main.js:2203` also leaves `state.scenarioOneWoodland = true` on the replica, which shows `#plant-scenario-note` ("Scenario 1 uses Sessile oak and European beech only.") in Plant mode (benign under Demo 1 scope, where only oak and beech are offered anyway).
- **Minimal correction:** Have `isScenarioOneReplica()` also recognise `state.experimentBadge` starting with `'Scenario 1 Replica'` so page reloads preserve the replica name; when `tutorial/**` is next in scope, pause any active tutorial lesson when the player explicitly creates a free-play woodland from the Woodland Builder.

### F-03 — Non-blocking: `AcceptExtendTreatment` over-cap check can refuse a multi-rack Accept when one rack was already manually felled above 40%
- **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.ExtendTreatment.cs:112-118`
- **Reachable case & evidence:** If a player manually fells/schedules >40% BA in one target rack (e.g., Rack 2 on a 3-rack stand) before previewing Extend Treatment from Rack 1, `ProposalGenerator.cs:109` trims all proposed removals in Rack 2 to `0`, leaving `proposal.Removals.Count == 0` while `proposal.Summary.ProjectedBasalAreaRemovalShare` remains `> 0.40` from the pre-existing work. `POST api/multi/extend-treatment/preview` returns HTTP 200 and enables **Accept into Work Plan** for the remaining proposals (e.g., Rack 3), but `AcceptExtendTreatment` then checks `proposal.Summary.ProjectedBasalAreaRemovalShare > ExtrapolationCalibration.BasalAreaRemovalCap + 1e-9` unconditionally and refuses the whole Accept with HTTP 409 `ExtendTreatmentOverCap` ("Rack 2 would lose more than 40% of its basal area this year, so nothing was added."), even though Accept adds zero fellings to Rack 2. Fails closed (nothing mutated).
- **Minimal correction:** Guard the over-cap check with `proposal.Removals.Count > 0 && ...` so an already-over-cap rack with zero proposed fellings does not block valid proposals on other racks.

### F-04 — Non-blocking: Preview DTO `extractionRackCount` reports `0` on the Scenario 1 Replica
- **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.ExtendTreatment.cs:230,338`
- **Reachable case & evidence:** `RunExtendEngine` reads `ExtractionCorridorReadouts.For(active.Session.GenesisRecipe?.Recipe)`, which returns `null` for the Scenario 1 starter/replica (`ClearExtractionRackCorridors == false`), so `preview.extractionRackCount` is `0` instead of `1`. Actual stem protection is unaffected because `ExtrapolationSessionAdapter.FromSession` (`lines 43-44`) independently applies `Year0RackClearance.LayoutFor(recipe)`, and the UI does not display `extractionRackCount`. Demo 1 stands (2–8 racks) accurately report `N − 1`.
- **Minimal correction:** Count `StarterCorridorReadout(recipe)` when `ExtractionCorridorReadouts.For(recipe)` is null, or document `extractionRackCount` as Demo 1 read-out corridors only.

### F-05 — Non-blocking: Untested compensating rollback (`UndoSteps`) and defensive `FirstConflict` prune gap
- **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.ExtendTreatment.cs:153-166,189-202`
- **Evidence:** As disclosed in `IMPLEMENTATION-HANDOFF.md`, `UndoSteps` is compensating (a mid-sequence failure advances `PlanStateRevision`) and has no live test because up-front guards make it unreachable. Code inspection confirms `MarkCrop`, `MarkHabitat`, and `AddPending` all throw `P1Refusal` on failure, matching the `catch (P1Refusal)` handler. Separately, `FirstConflict` (`lines 189-202`) checks `view.Pending`, `view.Approved?.Orders`, `CropTreeIds`, and `HabitatTreeIds`, but does not check `Stage4.PendingPrunes`/`ApprovedPrunes` (which `MarkHabitat` and `AddPending` also refuse); currently unreachable because `ProposalGenerator.ProtectionOf` (`ProposalGenerator.cs:170-171`) already excludes Pending/Approved Prune stems.
- **Minimal correction:** Optionally include `Stage4` pending/approved prune tree IDs in `FirstConflict` for defense in depth.

### F-06 — Non-blocking: Cold-load timing race in `edge-extend-treatment.mjs` `boot()`
- **Location:** `Tools/MultiRackSitkaP1Lab/tests/extend-treatment/edge-extend-treatment.mjs:69-82`
- **Reachable case & evidence:** `boot()` waits only for `#woodland-open` in the DOM plus a fixed `sleep(2500)` before calling `dismissIntro()`. Under cold SwiftShader load on the first `1280x720` run, `dismissIntro()` exited before `#intro-screen` opened / settled, causing step G (`#start-guided`) to fail with `name: ""` (45/47, while all post-boot checks R/P/D/A/M passed). Re-running `1280x720` passed **47/47** cleanly.
- **Minimal correction:** Wait explicitly for either `#intro-screen[open]` or `#start-menu[open]` (or `#start-guided` visible/enabled) before clicking `#start-guided`.

---

## Verdict Rationale

All five stated deliverables are implemented cleanly, stay strictly inside the allowed file fence with zero forestry math in JS, preserve Part 1 provisional rules and Wave 2 shared WebGL material reuse, and pass every reproduced build, C# Core (480/480), module-graph, API (70/70), preview-ring (17/17), Edge browser (`1920x1080` 47/47 and `1280x720` 47/47), and regression suite check. All six findings (`F-01`–`F-06`) are non-blocking and introduce no data loss, silent state mutation, fence violation, or functional failure of the deliverables.

INTEGRATION DECISION: APPROVE
