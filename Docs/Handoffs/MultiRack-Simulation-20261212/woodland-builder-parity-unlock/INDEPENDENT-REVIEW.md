# Independent Review — Woodland Builder Parity & Permanent Unlock (2026-12-13)

```text
REVIEW METADATA
Reviewer:         antigravity/gemini-4-neon/high (independent cross-family, fresh context)
Routing decision: dec-review-woodland-builder-parity-unlock-20261212-01
Attempt:          att-review-woodland-builder-parity-unlock-20261212-01
Feature branch:   feat/multi-2d-demo1-parity-permanent-unlock-20261212-v1
Reviewed HEAD:    96e68cbfc97c36d5f539bbf3da9a247ee84430c2
Base commit:      9986ea83a3b533ef6ac510b558f3c28fafe5506d
Integration tip:  be782cb5 (origin/integration/2d-sim; git merge-tree clean)
Review branch:    review/multi-2d-demo1-parity-permanent-unlock-20261212-v1
Feature edits:    NONE (read-only review)
Merge / PR:       NONE
.p0ref sha256:    9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3 (unchanged)
```

INTEGRATION DECISION: NEEDS CHANGES

## 1. Executive summary

The unlock gate (R1), Demo 1 pure-forestry parity across 2/3/5/8-rack builder stands (R2), Roadmap single-cell F-01 update, fence compliance, and privacy/copy hygiene are all cleanly implemented and reproduce every build, module-graph, unit, live-API, and browser test count reported by the builder.

However, **one MAJOR defect (`REV-01`) breaks Requirement 3 (F-02)** in real gameplay: after reloading the page or performing Save -> Load on a **Scenario 1 Replica**, the **very first player action** (marking a Crop Tree or Habitat Tree, queueing/undoing a Pending Fell, approving/executing a Work Plan, planting, advancing/skipping years, or inspecting tree competition) overwrites `state.experimentBadge` with `payload.ecology.experimentBadge`, which lacks the `"Scenario 1 Replica · "` prefix. Because `state.scenarioOneReplicaSessionId` is `null` after reload or Load, `isScenarioOneReplica()` immediately flips from `true` to `false`, the status bar relabels the stand from `"Scenario 1 Replica"` to **`"Tutorial woodland"`**, `state.scenarioOneWoodland` flips to `true`, and clicking Start/Continue Scenario 1 in the Starting Menu hijacks the player's free-play Replica session in place (activating the tutorial dock and hiding Extend Treatment) instead of building a fresh starter. This was reproduced live in headless Chromium against the built Release server.

---

## 2. Requirement-by-requirement assessment

| Req | Requirement | Verdict | Evidence |
|---|---|---|---|
| **R1** | **Unlock gate & permanent unlock:** `DEMO1_BUILDER_TESTING_UNLOCK === false`; locked builder card with calm guidance; locked click cleanly gated (no half-open modal, no console errors, no menu flash after intro); Scenario 1 button shows Start / Continue / Replay; finishing Scenario 1 writes dedicated local unlock key separate from woodland saves; reload, reopen, loading an older save, Replay, and Reset tutorial never lock it again. | **PASS** | `store.js:10,1166-1180`, `main.js:1565,1580-1598`, `dialogs/woodland.js:1456-1469`, `multi.html:1234,1510-1516`, `multi.css:2331-2342`, `02-next-generation.js:280`, `tutorial/persistence.js:121`. Verified by `unlock-parity.test.mjs` (16/16), `demo1-builder.test.mjs` (47/47), `browser-check.mjs` at 1920x1080 (47/47, 0 menu flashes, 0 console/HTTP errors) and 1280x720 (47/47, 0 menu flashes, 0 console/HTTP errors). Note: live Stage 5 play-through was simulated by seeding all five completed stages into tutorial progress so `runner.js:recordScenarioOneUnlock()` wrote the unlock key (`O-1`). |
| **R2** | **Parity (Demo 1):** Scenario 1 abilities work identically on 2/3/5/8-rack free-play stands (Age 25, 14.0 m min management-rack width, dynamic rack cap): thinning, Crop/Habitat Trees, `G` rings, `Tab`, Stand Inspection, `1`-`5` badges, Work Plan, Multi-Cycle Skip, History, Woodland/Regeneration lenses, oak/beech planting with shelters and spot clearing, Extend Treatment (shown in free play, hidden in guided tutorial). Only Sitka spruce, sessile oak, European beech on screen. Scenario 2+ hidden without deleting engine code. No forestry math in JS. No horizontal scroll at 1920x1080 or 1280x720. | **PASS** *(caveat: `REV-01` degrades Replica parity after reload/Load + 1 action)* | `store.js:105-120`, `main.js:2205-2211`, `panels/work-plan.js:299-311`, `panels/time-history.js:309-320`. Verified by `parity-api.mjs` (101/101 across Replica + 2/3/5/8 racks), `demo1-api-contract.mjs` (72/72), `extend-treatment-api.mjs` (70/70), `test-extend-preview-rings.mjs` (17/17), `wave2-stand-inspection.test.mjs` (18/18), `candidate-cycling.test.mjs` (76/76), `time-safety-shortcuts.test.mjs` (52/52), `browser-check.mjs` (47/47 x2), `edge-extend-treatment.mjs` (47/47 x2; 0 horizontal scroll at both viewports). No forestry math found in JS diff. |
| **R3 (F-02)** | **F-02 tutorial exit & Replica identity:** going from unpaused tutorial to Scenario 1 Replica (or any builder preset) exits the tutorial; Replica keeps free-play identity through reload and Save -> Load, never relabelled `"Tutorial woodland"`, Extend Treatment stays available. | **FAIL** | Tutorial exit on builder create **PASS** (`dialogs/woodland.js:1375`, `runner.js:346-352,1260-1262`, verified in `browser-check.mjs`). Immediate post-reload and post-Load display **PASS**. **FAIL (`REV-01`):** on the very first player action after reload or Save -> Load (`crop/mark`, `pending/add`, `year/advance`, etc.), `api.js:756` overwrites `state.experimentBadge` with `payload.ecology.experimentBadge` (which lacks `"Scenario 1 Replica · "`), immediately relabelling `#status-woodland-name` to `"Tutorial woodland"`, setting `state.scenarioOneWoodland = true`, and letting Start/Continue Scenario 1 hijack the Replica and hide Extend Treatment. Reproduced live in headless Chromium. |
| **R3 (F-01)** | **F-01 Roadmap cell:** only the stale status cell of Roadmap row 64 changed; file otherwise intact (141 lines). | **PASS** | `Docs/Handoffs/MultiRack-Simulation-20261116/2D_Simulator_Strategic_Roadmap.md:64`: 141 lines before and after; `diff` with line 64 removed is byte-identical; only column 4 of row 64 changed, citing verified Part 2 combine SHA `aa71ca9b`. Column 1 left untouched per fence (`REV-05` / `O-5`). |
| **R4** | **Fence:** writes only inside allowed UI/test/Roadmap/handoff paths; `MultiApi*.cs` F-02 metadata only with no forestry math; zero forbidden paths touched; `.p0ref` unchanged. | **PASS** | `git diff --name-only 9986ea83..96e68cbf` lists 20 files, all strictly inside the allowed fence. Zero edits under `view25d/**`, `tests/view25d-**`, `src/Core/**`, `assets/**`, `wwwroot/**`, `Assets/`, `Packages/`, `ProjectSettings/`, `Docs/Project/`. `MultiApi.{Demo1Builder,Saves,View}.cs` contain badge/save-label metadata wiring only (zero forestry math). `git diff --check` clean; `.p0ref/SitkaLab.Core.dll` sha256 unchanged. |
| **R5** | **Privacy & copy:** no personal names or host account paths added by diff; player-facing copy uses "racks", never "lanes" or "areas". | **PASS** | Automated regex scan across all 1,200 added lines in `9986ea83..96e68cbf` found 0 personal names, 0 host user-directory or media-mount paths, and 0 player-facing `"lane"` / `"lanes"` / `"area"` / `"areas"` strings in `src/`. |

---

## 3. Findings

### `REV-01` — **MAJOR**: Scenario 1 Replica is relabelled `"Tutorial woodland"` on the first command after page reload or Save -> Load

- **Locations:**
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js:755-758`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Demo1Builder.cs:59-65,78-82`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Commands.cs:50-56,243-250` (also `MultiApi.History.cs:757-780` `MultiSkipPayload`, `MultiApi.View.cs:1367-1391` `MultiCompetitionPayload` / `MultiHitPayload` / `MultiCellPayload`, and `MultiApi.ExtendTreatment.cs:32-33` `accept`)
- **Root cause:**
  1. `BuildScenarioOneReplica()` (`MultiApi.Demo1Builder.cs:78-82`) and `WithScenarioOneReplicaBadgeIfSaved()` (`MultiApi.Demo1Builder.cs:59-65`) update only `MultiSessionState.Badge` (`with { Badge = "Scenario 1 Replica · " + ... }`). They leave `MultiSessionState.Adapter` carrying Core's unprefixed `session.ExperimentBadge` (`"Forest maker — 0.16 ha, 2 lanes, pure Sitka (synthetic, not a surveyed Irish forecast)"`).
  2. After page reload (`GET api/multi/view`) or Save -> Load (`POST api/multi/load`), `state.scenarioOneReplicaSessionId` is `null` (only `submitDemo1()` pins it). `isScenarioOneReplica()` (`store.js:1031-1037`) therefore depends solely on `badgeIsScenarioOneReplica(state.experimentBadge)`.
  3. On every subsequent command/interaction (`POST api/multi/crop/mark`, `habitat/mark`, `pending/add`, `pending/remove`, `plan/approve`, `plan/execute`, `extend-treatment/accept`, `plant/add`, `year/advance`, `year/skip`, `hit`, `cell`, `competition`), the server returns a payload with **no top-level `experimentBadge`** and an `ecology.experimentBadge` taken from `active.Adapter.ExperimentBadge` (without `"Scenario 1 Replica · "`).
  4. `api.js:755-756` executes:
     ```js
     if (payload.experimentBadge) state.experimentBadge = payload.experimentBadge;
     else if (payload.ecology && payload.ecology.experimentBadge) state.experimentBadge = payload.ecology.experimentBadge;
     ```
     Because `payload.experimentBadge` is `undefined` and `payload.ecology.experimentBadge` is truthy, `state.experimentBadge` is overwritten with the unprefixed string.
- **Live Chromium reproduction (against built Release `sitkap1-ui.dll`, 1280x720):**
  - **A. After Create:** `name="Scenario 1 Replica"`, `isReplica=true`, `scenarioOneWoodland=false`, `pinned="c09e39fd..."`, `extendHidden=false`, `dockActive="false"`
  - **B. After Reload (before any action):** `name="Scenario 1 Replica"`, `isReplica=true`, `scenarioOneWoodland=false`, `pinned=null`, `extendHidden=false`, `dockActive="false"`
  - **C. After 1 action (`sendCropMark`) post-reload:** `name="Tutorial woodland"`, `isReplica=false`, `scenarioOneWoodland=true`, `pinned=null`, `badge="Forest maker — 0.16 ha, 2 lanes, pure Sitka (synthetic, not a surveyed Irish forecast)"`
  - **D. After clicking Start Scenario 1 from Starting Menu:** `name="Tutorial woodland"`, `isReplica=false`, `scenarioOneWoodland=true`, `extendHidden=true`, `dockActive="true"`, `sessionId="c09e39fd..."` (the exact same free-play Replica session was hijacked in place instead of creating a fresh starter)
- **Why existing tests missed it:** Both `parity-api.mjs` and `browser-check.mjs` check the badge/status name immediately after reload and Save -> Load, but neither executes any command (`crop/mark`, `pending/add`, `year/advance`, etc.) in the browser after reload or Save -> Load.
- **Suggested minimal fix (within fence):**
  - In `api.js:publishPayload`: do not let `payload.ecology.experimentBadge` overwrite an already-populated `state.experimentBadge` for the same `sessionId` (i.e., `else if (payload.ecology && payload.ecology.experimentBadge && (!state.experimentBadge || (payload.view && payload.view.sessionId !== prevSessionId)))`), and/or pin `state.scenarioOneReplicaSessionId = payload.view.sessionId` whenever `badgeIsScenarioOneReplica(payload.experimentBadge)` arrives.
  - Optionally also construct `MultiAreaWorkPlanAdapter` with the prefixed badge in `MultiApi.Demo1Builder.cs` (`BuildScenarioOneReplica` and `WithScenarioOneReplicaBadgeIfSaved`) so server `ecology.experimentBadge` stays consistent with `active.Badge` on every route.
  - Extend `tests/woodland-builder-parity-unlock/browser-check.mjs` to execute at least one command (e.g., `sendCropMark` or pending fell) after reload and after Save -> Load and assert `#status-woodland-name === 'Scenario 1 Replica'` and `isScenarioOneReplica() === true`.

### `REV-02` — **MINOR**: Loading a non-replica free-play save while a Scenario 1 stage is running leaves the tutorial stage active on the loaded stand

- **Locations:**
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js:1260-1262`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/saves.js:191-200`
- **Detail:** `dialogs/woodland.js:1375` pauses Scenario 1 on every Woodland Builder create (replica and 2/3/5/8-rack stands alike), and `runner.js:1262` pauses Scenario 1 when a Scenario 1 Replica arrives via Load/reload. However, `dialogs/saves.js:onLoadConfirmed` does not call `hooks.exitGuidedTutorial()`, and `runner.js:1262` checks `isScenarioOneReplica()` only. Loading a saved 3/5/8-rack builder stand while a Scenario 1 stage is running therefore keeps the Scenario 1 step card active (`#tutorial-dock[data-tutorial-active="true"]`), keeping lens limits active and causing `panels/work-plan.js:301` (`guidedTutorialActive()`) to hide Extend Treatment on the loaded free-play stand until the player manually pauses the lesson. Pre-existing Load behaviour, not required by F-02, so rated MINOR.

### `REV-03` — **MINOR**: Cancelling the unsaved-work discard dialog when starting Scenario 1 from an open Replica leaves the tutorial stage running on the Replica (`O-3`)

- **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js:1185-1187`
- **Detail:** `chooseScenarioOne()` calls `applyScenarioOnePlan(plan)` (starting and persisting `progress.activeLessonId`) before `createStarterQuietly(lesson.starter)` checks for `WoodlandUnsavedProgress`. For Replay (`plan.freshStarter === true`), the runner defers `applyScenarioOnePlan` via `ui.pendingReplay`, so Cancel leaves everything untouched. For Start/Continue, cancelling the discard dialog leaves the Scenario 1 stage running on the unsaved Replica (hiding Extend Treatment) until manually paused or reloaded. Inherited from pre-branch `chooseScenarioOne` (now reachable on the Replica because G3 was fixed).

### `REV-04` — **MINOR**: Save-label marker is safe today, but `MultiApi.Saves.cs` does not defensively strip it on non-replica saves

- **Locations:**
  - `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Saves.cs:115,140`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Demo1Builder.cs:49-65`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs:51`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/saves.js:116,145`
- **Detail:** Under the current contract, a player **cannot** spoof ` [Scenario 1 Replica]` in a save name: the UI validates `#save-slot` with `/^[a-z0-9][a-z0-9-]{0,47}$/` and posts no `label` field, and `MultiRoutes.cs:51` (`MultiSaveMembers`) omits `"label"`, so even a direct HTTP `POST api/multi/save` with `label: "my save [Scenario 1 Replica]"` is rejected with **HTTP 400** (empirically verified). Non-starter saves are also rejected by `Year0RackClearance.AppliesTo(recipe)`. However, `MultiSaveRequest` still declares `string? Label` and `MultiApi.Saves.cs:140` does not strip a trailing `ScenarioOneReplicaSaveMarker` when `!IsScenarioOneReplicaState(capturedState)`. If `"label"` were ever exposed in `MultiSaveMembers` or the UI later, a Tutorial starter save carrying that suffix would be promoted to a Replica on Load. Stripping any trailing marker on non-replica saves would harden this defensively.

### `REV-05` — **NIT**: Stale first column of Roadmap row 64 (`O-5`)

- **Location:** `Docs/Handoffs/MultiRack-Simulation-20261116/2D_Simulator_Strategic_Roadmap.md:64`
- **Detail:** Column 4 now accurately states Part 1 and Part 2 are both combined on `integration/2d-sim` (`aa71ca9b`), while column 1 still says `Part 2 (Extend Treatment) Built — Pending Review (v1.56)`. Leaving column 1 unchanged was correct under the strict F-01 single-cell fence; align column 1 on the next Roadmap edit.

---

## 4. Assessment of design choices and builder open items

- **Save -> Load label marker (`MultiApi.Demo1Builder.cs:45-68`, `MultiApi.Saves.cs:140,230-231`):** Given the strict `src/Core/**` fence (no save-schema change), appending ` [Scenario 1 Replica]` to the server-owned header label, clamping cleanly to Core's 64-character `MaxLabelLength` (verified on 48-char slots), and confirming `Year0RackClearance.AppliesTo(recipe)` + `!IsEconomyEnabled` on Load is a pragmatic and currently unspoofable server-side encoding (`REV-04`). The defect (`REV-01`) is **not** in the save-label marker itself, but in `api.js:756` letting `ecology.experimentBadge` overwrite `state.experimentBadge` on subsequent commands.
- **`MultiApi*.cs` forestry math check:** Verified zero forestry math across `MultiApi.Demo1Builder.cs`, `MultiApi.Saves.cs`, and `MultiApi.View.cs`. All recipe/starter/economy checks delegate directly to Core (`Year0RackClearance.AppliesTo`, `Phase1SaveFormat.MaxLabelLength`, `SelectedModels.IsEconomyEnabled`).
- **Tutorial runner pause/exit logic (`tutorial/runner.js`):** `exitScenarioOneStage()` cleanly reuses `pauseLesson()`, restricts itself to `lesson.scenarioId === 'scenario-1'` (leaving the controls tour untouched), clears `ui.pendingReplay`, preserves stage progress for Continue, and guards `tutorialAfterRender` with `sessionChanged && !ui.starterLoading && !ui.pendingReplay`. No regression found in pause/exit or Stage 1–5 / Chapter 2 / Chapter 3 checks (all unit suites passed).
- **Builder open items (`O-1`..`O-6`):**
  - `O-1` (Stage 5 completion simulated by seeding all five stages in browser check): acceptable for automated CDP runs; `recordScenarioOneUnlock()` still executed live.
  - `O-2` (Pre-change replica saves reload as starter): acceptable trade-off under the no-Core-change fence; negligible for first external player build.
  - `O-3` (Cancelled discard dialog on Start/Continue from unsaved Replica): weighed as `REV-03` (MINOR, inherited behaviour).
  - `O-4` (Money On `BuildFreshFromActive` drops replica badge): acceptable (NIT); Money is hidden in Demo 1 and refused for Replicas.
  - `O-5` (Stale column 1 of Roadmap row 64): weighed as `REV-05` (NIT, correctly respected F-01 fence).
  - `O-6` (Older Scenario 2 browser drivers now hit the lock card): expected consequence of `DEMO1_BUILDER_TESTING_UNLOCK = false` and outside this branch's fence; those drivers will need the unlock record seeded when Scenario 2 testing resumes.

---

## 5. Verification reproduced (exact commands and counts)

Environment: `/usr/bin/dotnet` SDK `8.0.133` (via `global.json`), `NODE_OPTIONS=--no-warnings`, `python3 -I -B`, `/usr/bin/chromium` headless with `--disable-gpu` + SwiftShader WebGL2. All commands run from `Tools/MultiRackSitkaP1Lab` (except repo-root git checks) against reviewed HEAD `96e68cbfc97c36d5f539bbf3da9a247ee84430c2`.

| # | Command | Result & exact counts |
|---|---|---|
| 1 | `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** — 0 Warning(s), 0 Error(s) |
| 2 | `node build/2d-gate/module-graph.mjs` | **PASS** — 44 modules, acyclic, all reachable from `main.js`, 1 module script tag |
| 3a | `node tests/woodland-builder-parity-unlock/unlock-parity.test.mjs` | **PASS** — 16 passed, 0 failed |
| 3b | `DOTNET=/usr/bin/dotnet node tests/woodland-builder-parity-unlock/parity-api.mjs` | **PASS** — 101 passed, 0 failed (Replica + 2/3/5/8-rack matrix all PASS) |
| 3c | `node tests/demo1-builder/demo1-builder.test.mjs` | **PASS** — 47 passed, 0 failed |
| 3d | `DOTNET=/usr/bin/dotnet node tests/demo1-builder/demo1-api-contract.mjs` | **PASS** — 72 passed, 0 failed |
| 3e | `DOTNET=/usr/bin/dotnet node tests/extend-treatment/extend-treatment-api.mjs` | **PASS** — 70 passed, 0 failed |
| 3f | `node tests/extend-treatment/test-extend-preview-rings.mjs` | **PASS** — 17 assertions |
| 3g | `node tests/tutorial-s1-50yr/stages.test.mjs` | **PASS** — 21 assertion groups |
| 3h | `node tests/tutorial-planting/chapter2.test.mjs` | **PASS** — 52 assertions |
| 3i | `node tests/tutorial-ch3/chapter3.test.mjs` | **PASS** — 19 assertion groups |
| 3j | `node tests/stage1-playtest-polish/stage1-polish.test.mjs` | **PASS** — 11 passed, 0 failed |
| 3k | `node tests/playtest-ch1-ch2-fixes/fixes.test.mjs` | **PASS** — 1 static contract group (2.1–2.6) |
| 3l | `node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | **PASS** — 52 passed, 0 failed |
| 3m | `node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | **PASS** — 18 passed, 0 failed |
| 3n | `node tests/candidate-cycling/candidate-cycling.test.mjs` | **PASS** — 76 passed, 0 failed |
| 3o | `node tests/intro-three-page/check-intro-contract.mjs` | **PASS** — 145 checks, 0 failed |
| 4a | `DOTNET=/usr/bin/dotnet BROWSER=/usr/bin/chromium timeout 600 node tests/woodland-builder-parity-unlock/browser-check.mjs <scratch> 1920x1080` | **PASS** — 47 passed, 0 failed (0 flashes, 0 console/CSP errors, 0 HTTP 404/5xx) |
| 4b | `DOTNET=/usr/bin/dotnet BROWSER=/usr/bin/chromium timeout 600 node tests/woodland-builder-parity-unlock/browser-check.mjs <scratch> 1280x720` | **PASS** — 47 passed, 0 failed (0 flashes, 0 console/CSP errors, 0 HTTP 404/5xx) |
| 4c | `BROWSER=/usr/bin/chromium timeout 1200 node tests/extend-treatment/edge-extend-treatment.mjs <scratch-url>/multi <scratch> 1920x1080` | **PASS** — 47 passed, 0 failed (re-run after initial 600s timeout; materials 32 -> 34 -> 32, programs 24 -> 24, page 1920/1920, panel 398/398) |
| 4d | `BROWSER=/usr/bin/chromium timeout 1200 node tests/extend-treatment/edge-extend-treatment.mjs <scratch-url>/multi <scratch> 1280x720` | **PASS** — 47 passed, 0 failed (re-run after initial 600s timeout; materials 32 -> 34 -> 32, programs 24 -> 24, page 1280/1280, panel 318/318) |
| 5 | `git diff --check 9986ea83..96e68cbf`; `git diff --name-only 9986ea83..96e68cbf`; `sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll`; Roadmap line/byte diff; privacy/copy regex scan | **PASS** — diff clean; 20/20 files inside fence; `.p0ref` sha256 matches `9a99f781...34b3`; Roadmap 141 lines with only row 64 changed; 0 privacy/copy hits |
| 6 | Independent reviewer live API + headless Chromium probes (scratch server, zero repo edits): (a) `POST api/multi/crop/mark` on reloaded Replica; (b) `POST api/multi/save` with spoofed `label` on Tutorial starter | **REPRODUCED `REV-01`** — `crop/mark` returned `experimentBadge: undefined` and unprefixed `ecology.experimentBadge`, causing Chromium status bar to flip `"Scenario 1 Replica"` -> `"Tutorial woodland"` (`isReplica: false`, `scenarioOneWoodland: true`) and Start Scenario 1 to hijack the session (`dockActive: "true"`, `extendHidden: true`). Spoofed `label` on `POST api/multi/save` rejected with HTTP 400. |

**Skipped (per brief, not run):** `Core.Tests`, `Phase1Save.Tests`, `Demo1Rectangular.Tests`, `selftest.sh`, full `2d-gate.sh`, `view25d` slice runner, Unity, Blender.
