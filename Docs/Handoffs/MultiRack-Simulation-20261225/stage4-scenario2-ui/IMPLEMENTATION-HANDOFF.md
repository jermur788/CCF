# Stage 4: Scenario 2 Screen, Guided Lessons & Immediate Playtest Access — Implementation Handoff

- **Base:** `7da86c9d760d6acf17bc748ecb466525d6cfd154` (Stage 3 approved & combined on `integration/2d-sim`; review `fb971fdc1442e5815a46f105616ff90b21dd4ae2`)
- **Branch:** `feat/multi-2d-scenario2-ui-and-open-access-20261225`
- **Tested code commit:** `ff9f01ad9d2d817eab91b06494f136ea87586f6b`; after Repair 1: `dca174f49a8889fc66063b7de9f2bc23d21e0fba`
- **Status:** Built, awaiting independent review (not yet approved or combined)
- **Scope:** Browser UI under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/**`, tests under `Tools/MultiRackSitkaP1Lab/tests/**`, roadmap update in `Docs/Handoffs/MultiRack-Simulation-20261116/2D_Simulator_Strategic_Roadmap.md`, and this handoff + screenshots under `Docs/Handoffs/MultiRack-Simulation-20261225/stage4-scenario2-ui/`. No C# engine, API, `.csproj`, `MultiRoutes.cs`, `build/`, `.p0ref`, Unity, or `Docs/Project` files were changed, and no new browser module files were added.

---

## What the player gets

1. **Immediate open playtest access on a fresh profile.**
   - Both **Scenario 2 — Working Mixed Forest** and the **Woodland Builder** are unlocked and playable immediately from the opening Starting Menu and New Woodland dialog with no Scenario 1 completion and no URL query parameter (`?unlock=builder` still works without touching `localStorage`).
   - Players who already earned the Woodland Builder unlock by completing Scenario 1 keep `earned: true` and their stored `ccf.multi.builder.unlocked.v1` record untouched (`Unlocked for good` chip); fresh profiles show `Open to play`.
   - Scenario 1 (*Transforming a Sitka Plantation*) remains intact and playable with its own 5-stage progress and replay.
   - Untrue lock and "no tutorial" wording has been removed or updated across `multi.html`, `main.js`, `dialogs/woodland.js`, `tutorial/curriculum.js`, and Stage 5 completion copy (`tutorial/lessons/02-next-generation.js`).

2. **Scenario 2 launches the sloped hillside (`working-mixed-forest-v2`) while keeping version 1 compatible.**
   - Starting Menu (`Start Scenario 2 — Working Mixed Forest`), the New Woodland picker card, and Scenario 2 guided lesson starter creation all launch `working-mixed-forest-v2` (0.48 ha, 3 racks, 584 starting stems, ~11.3 m relief, two 4 m cleared starting extraction racks at 20 m and 40 m).
   - One shared classifier in `store.js` (`SCENARIO_TWO_PRESET_ID`, `SCENARIO_TWO_PRESET_IDS`, `isScenarioTwoPresetId`, `isScenarioTwoWoodland`) recognises both `working-mixed-forest-v2` and existing `working-mixed-forest-v1` woodlands/saves as Scenario 2.

3. **Thin display readouts strictly from server API replies (zero JS forestry, terrain, or cost math).**
   - `api.js` fetches `GET api/multi/scenario-two` read-only on Scenario 2 woodlands, cached by `rootKey()` and fence-checked.
   - **Rack panel (`panels/work-plan.js`):** adds a compact *Scenario 2 · Hillside & site* section showing the plain disclosure (*"Made-up woodland, not a surveyed Irish site."*), ground description, elevation range & relief, contour interval & toggle note, a compact stacked per-species slope readout (stems, share, mean elevation, mean slope, exposure, dry/wet share), starting extraction racks and their server access ratings/advice, active Scenario 2 systems, and an *"Open Scenario 2 lessons"* shortcut button.
   - **Contours toggle:** uses the existing `Contours` button (`#view25d-contours`) in the bottom 2.5D bar (shown automatically whenever `view.terrain` supplies contours, toggled cleanly off and on).
   - **Inspect Cell (`modes/interactive.js`) & Tree Inspector (`panels/inspector.js`):** On terrain, Inspect Cell reads only `cell.elevationM` and Tree Inspector reads only `tree.elevationM`. Both display zero as `0.0 m` and missing or non-finite heights as `Not available`. Flat woodlands have no cell elevation row. Both panels read moisture, slope, exposure and downhill aspect from the current revision's `GET api/multi/scenario-two` ground arrays via `scenarioTwoGroundCellAt`.
   - **Cut New Extraction Rack (`panels/extraction-rack.js`):** lists the starting extraction racks (`racks.atCreation`) and shows server `access` label, slope along/across, extra cost percent, and advice for each offered candidate position (6 m and 54 m).

4. **Three guided lessons for Scenario 2 (plain everyday forestry language).**
   - Carried as named exports (`S2_HILLSIDE_GROUND`, `S2_MIXED_SPECIES`, `S2_TIMBER_QUOTES_EXTEND`) in the already-registered `tutorial/lessons/03-timber-habitat.js` (leaving its parked `LESSON` export intact) and registered in `tutorial/curriculum.js`:
     - **Lesson 1 (`s2-01-hillside-ground`):** *Reading the Hillside & Extraction Racks* — drier upper ridge vs moister lower slope, switching contours off and on, inspecting starting extraction racks and slope access, marking a first Crop Tree.
     - **Lesson 2 (`s2-02-mixed-species`):** *Balancing Conifers & Broadleaves* — comparing faster conifers (Sitka spruce, Scots pine) against slower broadleaves (sessile oak, European beech), reading crown competitors, staging a selective release, checking the Habitat lens and wildlife stems.
     - **Lesson 3 (`s2-03-timber-quotes-extend`):** *Timber Sorting, Quotes & Comparable Racks* — mixed-species timber sorting (`Sell & Extract`, `Keep for Own Use`, `Leave as Fallen Deadwood`), contractor quotes & the €2,500 minimum call-out fee, extending a treatment only across comparable racks, executing & reviewing in History.
   - Never grades against a single "right" thinning cut, never offers clearfelling, always says *rack* / *extraction rack*, and uses only engine-reported facts (`woodlandIsStarter`, `cropTreeCountAtLeast`, `competitionShownForCropTree`, `pendingFellPresent`, `quoteShown`, `approvedFellPlanPresent`, `fellExecutedSinceBaseline`, `yearAdvancedSinceBaseline`, `historyOpened`).
   - Survives pause, resume, reload, and non-hillside woodlands (including flat v1 or Scenario 1) by prompting to open the Scenario 2 hillside starter without disturbing Scenario 1 progress.

5. **Strategic Roadmap updated (`v1.85`).**
   - Added Stage 3 approval/combine (`7da86c9d760d6acf17bc748ecb466525d6cfd154`, review `fb971fdc1442e5815a46f105616ff90b21dd4ae2`), Stage 4 (explicitly marked built, awaiting review), recent 2D combines (`ce5f07f12`, `b5b0f96f8`, `e987d1bc6`), and 3D trunk history from `origin/integration/unity-3d` (`b2d8610b4105d72b3f55c89a3fba2ac5db0c87f0`, Scenario 2 mixed-woodland asset packs), keeping all earlier history intact.

---

## Files changed

### Browser UI (`Tools/MultiRackSitkaP1Lab/src/Ui/multi/**`)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js` — `DEMO1_BUILDER_TESTING_UNLOCK = true`; single Scenario 2 classifier (`SCENARIO_TWO_PRESET_ID`, `SCENARIO_TWO_PRESET_IDS`, `isScenarioTwoPresetId`, `isScenarioTwoWoodland`); revision-keyed `state.scenarioTwo*` cache fields + `currentScenarioTwo()` + reset; display lookup helper `scenarioTwoGroundCellAt`.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js` — `ensureScenarioTwo()` read-only `GET api/multi/scenario-two` fetch cached by `rootKey()`.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js` — invokes `ensureScenarioTwo()` during render; updates `#woodland-open-sub` copy for open playtest access.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html` — updates `#start-scenario-two` sub-line (removes `no tutorial`) and removes stale lock text from `#woodland-open-lock`, `#demo1-unlock-chip`, and `#demo1-locked`. Keeps zero inline `style="..."` and one `<script type="module" src="multi/main.js"></script>`.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css` — CSP-safe styling for Scenario 2 Rack site block (`.s2-site-block`, stacked `.s2-species-list` / `.s2-species-item` cards, starting racks list) and starting extraction racks box in Work Plan.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js` — updates `SCENARIO2` card to `SCENARIO_TWO_PRESET_ID` with hillside description & made-up woodland disclosure; uses `isScenarioTwoPresetId`; shows `Unlocked for good` (if earned) or `Open to play`; supports Scenario 2 preset in `createStarterWoodland`.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/extraction-rack.js` — launches `working-mixed-forest-v2` via `SCENARIO_TWO_PRESET_ID`; displays `racks.atCreation` (starting extraction racks + access) and per-candidate `access` + `advice`.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js` — adds `scenarioTwoSiteBlock()` in `renderRack()` for Scenario 2 site readouts, disclosure, species-on-slope stacked cards, starting racks, systems, and lessons button.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/modes/interactive.js` — adds server elevation, moisture, slope, exposure, and downhill aspect rows to `renderCellInspector()`.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/inspector.js` — adds server ground elevation, slope, exposure, and downhill aspect rows to Tree record (`#insp-facts`).
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/03-timber-habitat.js` — adds named exports `S2_HILLSIDE_GROUND`, `S2_MIXED_SPECIES`, `S2_TIMBER_QUOTES_EXTEND` alongside existing parked `LESSON`.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/02-next-generation.js` — updates Stage 5 completion note (Scenario 2 and Woodland Builder are open).
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/curriculum.js` — registers the three live Scenario 2 lessons in `LESSONS`, sets `scenario-2` `status: 'live'`, adds Scenario 2 starter chrome strings.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/checks.js` — extends `woodlandIsStarter` to match `starter.presetId` + `economyEnabled` for Scenario 2 v2.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js` — uses `isScenarioTwoWoodland(st.recipe)`, supports Scenario 2 preset starter launch in `sendStarterCreate`, displays Scenario 2 starter prompt on non-hillside woodlands.

### Tests (`Tools/MultiRackSitkaP1Lab/tests/**`)
- **Added:**
  - `Tools/MultiRackSitkaP1Lab/tests/stage4-scenario2-ui/stage4-scenario2-ui.test.mjs` — 11 targeted unit tests covering open access, earned-unlock preservation, stale copy removal, v2 launch + v1 compatibility, all 3 Scenario 2 lessons (copy guardrails, engine checks, pause/resume/reload/non-hillside), thin display readouts, and CSP / script-tag hygiene.
  - `Tools/MultiRackSitkaP1Lab/tests/stage4-scenario2-ui/live-contract.test.mjs` — 4 live-API contract checks starting the real Release `sitkap1-ui.dll` on an ephemeral non-protected port with a temp data dir.
  - `Tools/MultiRackSitkaP1Lab/tests/stage4-scenario2-ui/smoke-browser.mjs` — lightweight zero-dependency Edge CDP browser smoke check at `1920x1080` and `1280x720` (20 assertions) that captures screenshots and checks zero console/page/CSP/HTTP errors and zero horizontal scroll.
- **Updated existing tests where the owner's Stage 4 decision changed the expected truth** (no unrelated check weakened):
  - `Tools/MultiRackSitkaP1Lab/tests/demo1-builder/demo1-builder.test.mjs` — updated `DEMO1_BUILDER_TESTING_UNLOCK` default expectation from `false` to `true`, fresh `builderUnlockState` unlocked assertion, and new `Open to play` / `Unlocked for good` chip wording; kept explicit-`false` gate check and all earned-unlock & Demo 1 scope checks intact.
  - `Tools/MultiRackSitkaP1Lab/tests/woodland-builder-parity-unlock/unlock-parity.test.mjs` — updated `R1-01` / `R1-01b` / `R1-05` / `R1-06` for Stage 4 open access (`DEMO1_BUILDER_TESTING_UNLOCK === true` while keeping explicit-`false` gating, URL parameter parsing, earned-unlock permanence, and Scenario 1 Replica free-play rules intact).
  - `Tools/MultiRackSitkaP1Lab/tests/woodland-picker/scenario2-picker.test.mjs` — updated expected Scenario 2 picker presetId from `working-mixed-forest-v1` to `working-mixed-forest-v2` and updated site-note expectation for the hillside description.
  - `Tools/MultiRackSitkaP1Lab/tests/tutorial-s1-50yr/stages.test.mjs` — updated Scenario 2 scenario status (`'live'`), `lessonsOfScenario('scenario-2')`, and Learn menu `startButtons` expectations to include the three live Scenario 2 lessons; all Scenario 1 stage checks and guardrails unchanged.
  - `Tools/MultiRackSitkaP1Lab/tests/tutorial-ch3/chapter3.test.mjs` — updated section 5 registration assertions to verify Scenario 2 holds the three live hillside lessons while keeping sections 1–4 (and the parked `LESSON` export's non-startability and data-flip readiness) intact.

### Documentation & Screenshots
- `Docs/Handoffs/MultiRack-Simulation-20261116/2D_Simulator_Strategic_Roadmap.md`
- `Docs/Handoffs/MultiRack-Simulation-20261225/stage4-scenario2-ui/IMPLEMENTATION-HANDOFF.md`
- `Docs/Handoffs/MultiRack-Simulation-20261225/stage4-scenario2-ui/01-start-menu-1920x1080.jpg`
- `Docs/Handoffs/MultiRack-Simulation-20261225/stage4-scenario2-ui/02-scenario2-rack-1920x1080.jpg`
- `Docs/Handoffs/MultiRack-Simulation-20261225/stage4-scenario2-ui/02-scenario2-rack-1280x720.jpg`
- `Docs/Handoffs/MultiRack-Simulation-20261225/stage4-scenario2-ui/03-scenario2-workplan-1280x720.jpg`
- `Docs/Handoffs/MultiRack-Simulation-20261225/stage4-scenario2-ui/04-scenario2-lesson-1920x1080.jpg`
- `Docs/Handoffs/MultiRack-Simulation-20261225/stage4-scenario2-ui/05-woodland-builder-1280x720.jpg`

---

## Key decisions & notes

- **No new browser files:** Because `MultiRoutes.cs` and `SitkaP1.Ui.csproj` serve an explicit allow-list and are outside Stage 4 write scope, the three new Scenario 2 lessons live as extra named exports in `tutorial/lessons/03-timber-habitat.js` and are registered in `tutorial/curriculum.js`.
- **`Rack panel` vs `Rack tab` in lesson copy:** `curriculum.js`'s `decorateControls` matches `Rack(?= tab)` to insert an inline SVG icon, which `tests/wave3-stage1-tutorial/wave3.test.mjs` pins at 32 control icons. Using `"Rack panel"` in the new Scenario 2 lesson copy kept `wave3.test.mjs` passing untouched.
- **Stacked species cards in Rack panel:** Initial visual inspection at `1920x1080` showed a 6-column table overflowing horizontally inside the 360 px right-hand drawer. Replacing it with stacked two-line cards (`.s2-species-list` / `.s2-species-item`) eliminated inner horizontal scroll at both `1920x1080` and `1280x720`.
- **Direct Edge CDP smoke runner:** The temporary Playwright npm cache folder in Windows `%TEMP%` had its root entry files (`index.js`, `package.json`) removed by OS temp cleanup. Rather than installing any npm package, `smoke-browser.mjs` drives Edge (`CHROMIUM` + `CCF_ANGLE=d3d11`) directly over raw CDP using Node 22's built-in `WebSocket` and `fetch` (same zero-dependency pattern as `tests/tutorial-flow-fix/harness.mjs`), keeping RAM usage low on the 3.4 GB Windows host.

---

## Verification checks (all run on tested code commit `ff9f01ad9d2d817eab91b06494f136ea87586f6b`)

Environment: Windows laptop (~3.4 GB RAM), .NET SDK `8.0.134`, Node `v22.22.1`, Microsoft Edge (`CCF_ANGLE=d3d11`), strictly one build/test/browser process at a time, temporary save/data directories, ephemeral non-protected ports.

| Check | Result | Counts / Details |
|---|---|---|
| `dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release -m:1 -p:UseSharedCompilation=false` | **PASS** | `0 Warning(s), 0 Error(s)` |
| `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | **PASS** | `55 modules, acyclic, all reachable from main.js, 1 module script tag` |
| All `*.test.mjs` under `Tools/MultiRackSitkaP1Lab/tests` (sequential, `DOTNET` set) | **51 / 52 PASS** | 0 new failures vs base `7da86c9d`. The single failure (`tests/inspector-portraits/inspector-portraits.test.mjs`) is pre-existing on this Windows host because it spawns `python3` for XML parsing and `python3` is not installed on Windows. (Baseline run of the 15 targeted menu/unlock/picker/Scenario 2/tutorial suites on untouched base passed `15/15`; all 15 pass on `ff9f01ad9`.) |
| `node Tools/MultiRackSitkaP1Lab/tests/stage4-scenario2-ui/stage4-scenario2-ui.test.mjs` | **PASS** | `11 / 11` passed |
| `node Tools/MultiRackSitkaP1Lab/tests/stage4-scenario2-ui/live-contract.test.mjs` | **PASS** | `4 / 4` passed against live Release `sitkap1-ui.dll` |
| `node Tools/MultiRackSitkaP1Lab/tests/stage4-scenario2-ui/smoke-browser.mjs` (`1920x1080` & `1280x720`) | **PASS** | `20 / 20` passed: fresh profile unlocked, Scenario 2 hillside launch, Contours toggle `true -> false -> true`, Rack panel readouts & disclosure, Cut New Extraction Rack starting racks & 54 m access, 3 Learn lessons, Lesson 1 walked through & completed via real Crop Tree mark, Lesson 2 started & paused cleanly, Woodland Builder unlocked with live preview, Scenario 1 starts cleanly, 0 console/page/CSP/HTTP errors, 0 horizontal scroll. All 6 screenshots visually inspected. |
| `git diff --check 7da86c9d760d6acf17bc748ecb466525d6cfd154..HEAD` | **PASS** | Exit 0 (clean LF, no trailing whitespace) |
| `.p0ref/SitkaLab.Core.dll` SHA-256 | **PASS** | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged) |
| Permitted files check | **PASS** | Every changed file is inside the permitted Stage 4 paths |

---

## Deliberate mutation breaks tried (one at a time, each undone immediately)

1. **Re-locked Woodland Builder (`DEMO1_BUILDER_TESTING_UNLOCK = false` in `store.js`):** caught immediately by `stage4-scenario2-ui.test.mjs` (`T1-01`, exit 1). Restored.
2. **Dropped v1 compatibility (`SCENARIO_TWO_PRESET_IDS = ['working-mixed-forest-v2']` in `store.js`):** caught immediately by `live-contract.test.mjs` (`L03`, exit 1). Restored.
3. **Reverted Scenario 2 launch to v1 (`SCENARIO_TWO_PRESET_ID = 'working-mixed-forest-v1'` in `store.js`):** caught immediately by `live-contract.test.mjs` (`L02`, exit 1). Restored.
4. **Bypassed `presetId` check in `woodlandIsStarter` (`tutorial/checks.js`):** caught immediately by `stage4-scenario2-ui.test.mjs` (`T3-02` and `T3-03`, exit 1). Restored.
5. **Removed made-up woodland disclosure string in `panels/work-plan.js`:** caught immediately by `stage4-scenario2-ui.test.mjs` (`T4-02`, exit 1). Restored.

---

## Not verified

- **Linux host / Firefox / Chromium Playwright package:** All checks ran on Windows with Microsoft Edge (`CCF_ANGLE=d3d11`) via raw CDP; `inspector-portraits.test.mjs` requires `python3` and failed on Windows for that pre-existing host reason.
- **Lessons 2 and 3 full live browser playthrough through Execute and History (initial pass):** Covered in Repair 1 below — `smoke-browser.mjs` now plays Lessons 1, 2, and 3 to completion through real controls (Crop marks, Fell order, Approve, Execute, Advance Year, History) at `1920x1080`. Still not clicked through in Edge: every individual timber destination toggle (`Keep for Own Use`, `Leave as Fallen Deadwood`) or an Extend Treatment apply during Lesson 3.
- **Screen-reader voice output (NVDA / Narrator):** Semantic HTML, ARIA attributes, keyboard focus targets, and live-region announcements follow existing neighbouring controls and were checked in code/DOM, not listened to with a live screen reader.
- **Real player save files / Unity 3D / desktop launcher (`CcfUnifiedLauncher`):** Not touched or tested; all server runs used temporary data directories.

---

## Repair 1 (responding to review `dd011ff19345002706f2d0d9eb6aab5fca1121d6`)

Tested code commit: `dca174f49a8889fc66063b7de9f2bc23d21e0fba`

### Fixes made (each reproduced with a failing test first)

- **B1 (Lesson 3 prune-only approval & Scenario 2 action dead ends):**
  - *Reproduced:* `T3-02` failed (`L3/s2-review-quote-approve fails on a prune-only approved plan (B1) — true !== false`).
  - *Fixed:* Switched `s2-review-quote-approve` in `tutorial/lessons/03-timber-habitat.js` from `planApproved` to `approvedFellPlanPresent` (which checks `view.approved` is non-null AND `view.approved.orders.length > 0`). Added direct-start Fell queueing guidance (keeping tree choice with the player) and `whenPlanApproved` tailored guidance on both Lesson 3 Step 3 and Lesson 2 Step 3 explaining how to click *Edit plan* or *Cancel approved plan*; added recovery hints to Lesson 3 Steps 4 and 5 for cancelled plans or History opened before advancing a year.
- **B2 (Tree panel nearest-node elevation vs `tree.elevationM`):**
  - *Reproduced:* `T4-04` failed on a tree at `(1.25, 1.25)` with `elevationM: 4.763` (`Ground elevation 6.0 m` from the nearest node instead of `4.8 m`).
  - *Fixed:* `panels/inspector.js` now reads `tree.elevationM` directly (`0` renders as `0.0 m`; missing/non-finite on a terrain woodland renders as `Not available`, never `0.0 m` or a nearby node). Repair 1 also introduced a cell elevation fallback that Repair 2 removed. Per-tree and per-cell `s2.ground` reads now read `currentScenarioTwo()?.ground` so stale revisions never leak.
- **B3 (Failed `GET api/multi/scenario-two` retry loop & stale counts):**
  - *Reproduced:* `T4-05` failed (`exactly 1 GET after failure on same revision (no retry loop), got 2`), and stale Year 0 stem counts stayed visible.
  - *Fixed:* Split Scenario 2 cache state in `store.js` into `scenarioTwoDataKey`, `scenarioTwoPendingKey`, `scenarioTwoFailedKey`, `scenarioTwoRequest`, and `scenarioTwoError`, with `currentScenarioTwo()` returning data only when `scenarioTwoDataKey === rootKey()`. `api.js` `ensureScenarioTwo(force)` compares fence fields structurally, ignores late replies for older revisions, stops retrying on the same revision after a failure, and recovers on a new revision, reopening the Rack panel (`panels/work-plan.js` `showPane`), or clicking `#s2-retry` (*Try again*). `scenarioTwoSiteBlock()` renders a plain loading or unavailable message with *Try again* whenever current data is absent.
- **B4 (Action-step unit coverage & mutation checks):**
  - Expanded `T3-02` in `stage4-scenario2-ui.test.mjs` to test every Scenario 2 action step (6 steps, 9 required facts) by keeping `working-mixed-forest-v2` and `economyEnabled: true` on and removing one required fact at a time (0 Crop Trees, missing/non-Crop competition, 1 Crop Tree, empty pending Fell, unapproved quote, prune-only approval, missing quote, prune-only execution, no execution, no year change, History closed). Added `T4-04` (B2), `T4-05` (B3), and `T4-06` (flat v1 headings), plus `tree.elevationM` check in `live-contract.test.mjs`.
  - Extended `smoke-browser.mjs` to walk **Lessons 1, 2, and 3** all the way through completion via real controls at `1920x1080`, count **all 4xx and 5xx** HTTP responses (`status >= 400`), verify live `tree.elevationM`, verify the one-line Scenario 2 menu subtitle, and write screenshots to a temporary folder by default.
- **Three review notes:**
  - Neutral Rack-panel headings on flat v1 (`Scenario 2 · Site`, `Species mix`) instead of hillside/slope headings (`panels/work-plan.js`).
  - Qualified Lesson 2's age-30 height comparison with *"on average"* (`tutorial/lessons/03-timber-habitat.js`).
  - Shortened the `#start-scenario-two` subtitle in `multi.html` to *"Hillside mixed woodland · contours, extraction racks and lessons"* so it fits cleanly on one line at `1920x1080` and `1280x720`; refreshed `01-start-menu-1920x1080.jpg` (visually inspected).

### B4 mutation checks (all 9 required Scenario 2 action checks removed one at a time in `03-timber-habitat.js`, each restored)

1. L1 `s2-first-crop-mark` (`cropTreeCountAtLeast(min:1)`): exit 1 — caught by `T3-02` (`fails with 0 Crop Trees`).
2. L2 `s2-inspect-competitors` (`competitionShownForCropTree`): exit 1 — caught by `T3-02` (`fails with no competition report`).
3. L2 `s2-stage-release` (`cropTreeCountAtLeast(min:2)`): exit 1 — caught by `T3-02` (`fails with only 1 Crop Tree`).
4. L2 `s2-stage-release` (`pendingFellPresent`): exit 1 — caught by `T3-02` (`fails with no pending Fell order`).
5. L3 `s2-review-quote-approve` (`quoteShown`): exit 1 — caught by `T3-02` (`fails when no quote is shown`).
6. L3 `s2-review-quote-approve` (`approvedFellPlanPresent`): exit 1 — caught by `T3-02` (`fails when quote is shown but plan is unapproved`).
7. L3 `s2-execute-and-settle` (`fellExecutedSinceBaseline`): exit 1 — caught by `T3-02` (`fails on prune-only execution with zero fells`).
8. L3 `s2-advance-and-history` (`yearAdvancedSinceBaseline`): exit 1 — caught by `T3-02` (`fails with no year advance even if History is open`).
9. L3 `s2-advance-and-history` (`historyOpened`): exit 1 — caught by `T3-02` (`fails when year advanced but History is closed`).

### Repair 1 checks (all run on `dca174f49a8889fc66063b7de9f2bc23d21e0fba`)

| Check | Result | Counts / Details |
|---|---|---|
| Release UI build (`SitkaP1.Ui.csproj`, `-c Release -m:1 -p:UseSharedCompilation=false`) | **PASS** | `0 Warning(s), 0 Error(s)` (.NET `8.0.134`) |
| `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | **PASS** | `55 modules, acyclic, all reachable from main.js, 1 module script tag` |
| All `*.test.mjs` under `Tools/MultiRackSitkaP1Lab/tests` (sequential, `DOTNET` set) | **51 / 52 PASS** | Only pre-existing Windows-only `inspector-portraits.test.mjs` failed (missing `python3`) |
| `stage4-scenario2-ui.test.mjs` | **PASS** | `14 / 14` |
| `live-contract.test.mjs` | **PASS** | `4 / 4` (including finite `tree.elevationM` across all 584 starting stems) |
| `smoke-browser.mjs` (`1920x1080` Lessons 1–3 complete + `1280x720`, all 4xx/5xx counted, temp screenshots) | **PASS** | `24 / 24` (0 console, page, CSP, or 4xx/5xx HTTP errors; 0 horizontal scroll) |
| `git diff --check`, `.p0ref` SHA-256, permitted files | **PASS** | Exit 0; `.p0ref` unchanged; permitted paths only |

## Repair 2 (R1 from review `56de0c316bf31f8b60a1312d8423e1f2260fecca`)

Inspect Cell no longer calculates missing heights from the map grid. Lesson 1 now directs players to check slope, exposure, moisture and simulated light. The map sampler, Rack species averages, tree readings, server and saves are unchanged.

With the revised tests and the original UI at `b5ca3a2e13635a710417acd56c0359464773110e`, T4-04 got `8.6 m` for a missing cell height. T4-02 also failed (12/14 passed). After the fix, all 14 passed, including unavailable text and attribute, other site readings, finite and zero values, and flat woodlands. The live contract checks server elevations directly. Browser smoke was not repeated for this repair.
