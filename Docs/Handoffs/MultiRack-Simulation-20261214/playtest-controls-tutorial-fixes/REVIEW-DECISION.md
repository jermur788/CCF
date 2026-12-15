# Independent Review Decision — Playtest Camera, Shortcuts & Tutorial Repairs (+ Roadmap v1.72)

- **Reviewer:** Gemini 4 Neon (medium), read-only independent review
- **Review branch:** `review/multi-2d-playtest-controls-tutorial-fixes-20261214`
- **Reviewed feature HEAD:** `0d73b12a6f67fb2e0538291e9c4cb89ce45abce5` (implementation commit `6445be327f368a3f9617562f07b2f2b63bd90fac`)
- **Base (`origin/integration/2d-sim`):** `7c8ec57b0fe03e0c56a337804090c56b55d088b6`
- **Diff scope:** 27 files (`1511 insertions(+), 245 deletions(-)`), all strictly within the allowed fence
- **Evidence directory (external):** durable CCF evidence tree (`Evidence/playtest-controls-tutorial-fixes-20261214/review/`)

## Requirement Verification Summary (A1–D10)

| Req | Verdict | Notes |
| --- | --- | --- |
| A1 | PASS | Root cause verified: `chooseTree` → `commitFocusArea` → `adapter.focusArea` unconditionally called `frameBounds`. All tree-selection paths (`chooseTree`, `chooseJuvenile`, `SELECT_TREE`, `handleInspectTreeRequest`) now pass `keepCamera: true`; deliberate rack changes (`cycleLane` Q/E, rack strip, minimap `FOCUS_AREA`, navigator rack buttons) still frame the rack. Verified in Chromium on 3-Rack Mixed Showcase (beech and oak clicks preserve zoom `1.953` and target). |
| A2 | PASS | `middleInspectAt` handles `{ inspecting: true }`, tree hit, and open-ground fallback for selected tree with `MIDDLE_CLICK_TRAVEL_PX = 14`; `mousedown`/`mouseup`/`auxclick` cancel `button === 1` and `wheel` capture swallows wheel notches while middle button is held. Verified in Chromium with wheel notch and 3+ px pointer drift. |
| A3 | PASS (Owner Note) | `overheadFitZoom` fits the rotated stand footprint with 8% margin, clamped to `[1, 2]`. On 3-Rack Mixed Showcase it lands at `1.186×` (~91% viewport height, all four corners inside). See Owner-Decision Notes below. |
| A4 | PASS | `openCropInspection` saves full working camera (`workingCameraOf`, including end-state if a T snap is animating) and flies to fixed `INSPECTION_OPEN_POLAR_RAD = DEFAULT_POLAR_RAD` (40°). `finishCropInspection` restores exact target, angles, zoom, overhead flag and `minPolarAngle`. Verified in Chromium across angled×2 and overhead open/close cycles. |
| B5 | PASS | `store.rightClickMarkKind` selects `'habitat'` when Habitat candidates are shown or (with neither candidate switch on) in the Habitat lens, else `'crop'`. `QUICK_MARK_TRAVEL_PX = 6` unchanged; `C`/`H` stay direct; `?` shortcut card and Controls lesson updated. |
| B6 | PASS | `candidate-cycling.rackTabCycle` restricts Tab/Shift+Tab to active rack, unmarked candidates only when a candidate switch is on (no-op with no fallback when ≤ 1 unmarked candidate remains), or active rack's Crop Trees when neither switch is on. Same list in stand view and Stand Inspection; modal/dialog/typing guards preserved; `continueFromPlace` advances spatially after a mark removes the selected tree from the list. |
| C7 | PASS | Scenario 1 steps 5–7 (`crop`, `competitors`, `mark`) carry `cropRackOnly: 1`; `main.js onCropRequest` blocks new Crop Tree marks outside Rack 1 across button, `C`, and right-click with exact notice `"For this tutorial, please select a Crop Tree in Rack 1 so we can follow the steps in order."` Unmarking, later steps, free play and Woodland Builder are unrestricted. Range 5–7 is justified (covers both dock step 5 "Pick your first Crop Tree" and dock step 7 "Propose your first release"). |
| C8 | PASS | Steps 10–13 execute in order: Step 10 (`rack1-first-release`, `rack1CropsQueued` with `newSinceStepStart: true`, `openPlanAfterRelease` removed) → Step 11 (`rack1-framework`, 4 Rack 1 crops drafted) → Step 12 (`rack2-thinning`, `rack2FellsQueued` via manual Q/E or Extend Treatment into the same draft) → Step 13 (`thinning-execute`, single Review, Approve & Execute with 20% guardrail). Verified end-to-end in Chromium (`drive-stage1-ladder.mjs` at 1280×720 Extend Treatment and 1920×1080 manual). |
| D9 | PASS | `panels/work-plan.js` formats `fixed(r.projectedRemovalPercent, 1) + '%'` (display only; engine value untouched). |
| D10 | PASS | `2D_Simulator_Strategic_Roadmap.md` bumped v1.71 → v1.72 in plain language, listing all required live items, Mixed-Age Stand Inspection visual overhaul (GPT-6.3 Astra prototype) as active design, per-species tree-bundle split (~86 MB, under 100 MB ceiling) as queued housekeeping, and v1.72 changelog entry. Confirmed via `git ls-files` that no separate dashboard file exists. |

## Findings

| ID | Severity | Location | Finding |
| --- | --- | --- | --- |
| F-01 | nit | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:244-294`, `1398-1401` | When Stand Inspection is opened from Overhead (`T`), the bottom `Overhead (T)` toggle keeps `aria-pressed="true"` styling while the inspection is open (`syncOverheadAfterInspection` runs on close, not on open). Cosmetic only: closing inspection restores the exact overhead camera to match the button state, and `T` inside inspection still toggles Inspect Stand tags (`Hover`/`Ranked`) as designed. |
| F-02 | nit | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js:2221`, `2325-2329` | `middleDown` is cleared on canvas `pointerup` but not on `pointercancel` or window `blur`. In a normal click the next `pointerdown` overwrites it, so impact is negligible, but clearing it on cancel/blur would be tidier. |

**Counts:** 0 blocker, 0 major, 0 minor, 2 nit.

## Checks Run Independently

| Check | Command | Result |
| --- | --- | --- |
| Clean Release build | `/usr/bin/dotnet clean` + `build src/Ui/SitkaP1.Ui.csproj -c Release -p:UseSharedCompilation=false -nodeReuse:false` (.NET SDK `8.0.133`) | PASS — 0 warnings, 0 errors |
| Module graph | `node build/2d-gate/module-graph.mjs` (Node `v26.15.0`) | PASS — 46 modules, acyclic, 1 module script tag |
| Unit: candidate-cycling | `node tests/candidate-cycling/candidate-cycling.test.mjs` | PASS — 81 passed, 0 failed |
| Unit: quick-mark-ui | `node --test tests/quick-mark/quick-mark-ui.test.mjs` | PASS — 7 passed, 0 failed |
| Unit: time-safety-shortcuts | `node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | PASS — 60 passed, 0 failed |
| Unit: stages & real runner | `node tests/tutorial-s1-50yr/stages.test.mjs` | PASS — exit 0 |
| Unit: stage1-polish | `node tests/stage1-playtest-polish/stage1-polish.test.mjs` | PASS — 11 passed, 0 failed |
| Unit: chapter2 | `node tests/tutorial-planting/chapter2.test.mjs` | PASS — 52 assertions passed |
| Unit: ladder | `node --test tests/tutorial-stage1-ladder/ladder.test.mjs` | PASS — 8 passed, 0 failed |
| Unit: wave2-stand-inspection | `node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | PASS — 21 passed, 0 failed |
| Unit: in-stand inspection | `node tests/view25d-slice/test-instand-inspection.mjs` | PASS — 93 assertions passed |
| Unit: mg-units (feature vs base) | `node tests/view25d-management-graphics/test-mg-units.mjs` on HEAD and `git archive 7c8ec57b` | CONFIRMED PRE-EXISTING — exact same 4/115 failures on base (`GR-U01`, `asset crowns`, `SP-U14`, `UC-U10`); `UC-U09` passes |
| Chromium: controls & tutorial | `CCF_ANGLE=gl node tests/playtest-controls-tutorial/drive-controls-tutorial.mjs <review-evidence>/controls-tutorial 1280x720 1920x1080` | PASS — 14/14 at 1280×720, 14/14 at 1920×1080; 0 console/page errors; rendered PNGs inspected |
| Chromium: Stage 1 ladder | `CCF_ANGLE=gl node tests/tutorial-stage1-ladder/drive-stage1-ladder.mjs <review-evidence>/ladder 1280x720 1920x1080` | PASS — 16/16 at 1280×720 (Extend Treatment), 16/16 at 1920×1080 (manual Rack 2); 0 console/page errors |
| Chromium: Quick-Mark smoke | `CCF_ANGLE=gl node tests/quick-mark/drive-quick-mark-smoke.mjs` | PASS — 4/4; 0 console/page errors |
| Fence, whitespace & privacy | `git diff --name-only`, `git diff --check`, privacy grep on added lines & commit messages | PASS — 27 files all inside fence, 0 whitespace errors, 0 privacy hits |
| Pinned `.p0ref` hash | `sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` | PASS — `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (read-only `-r--------`) |
| Test regression audit | Reviewed all edited existing test files in diff | PASS — assertions updated cleanly to new contract; no weakened assertions |

## Owner-Decision Notes

1. **Overhead `T` zoom (~1.19× footprint fit vs. literal 2×):** Visual inspection of `1280x720-a3-overhead.png` confirms the 3-Rack Mixed Showcase fills ~91% of the viewport height (`654 / 720 px`) with all four stand corners inside the frame and compass orientation preserved. A literal 2× zoom without rotating the stand would crop the woodland. Recommend accepting the footprint-fit behaviour (`[1, 2]` clamp); only change if the owner explicitly wants cropping or wants overhead to rotate the stand's long axis horizontally.
2. **Fixed 40° Stand Inspection opening tilt:** Standardising on `DEFAULT_POLAR_RAD` (40°) ensures identical close-up framing from both angled and overhead views (replacing the old 62° overhead-only fallback). Recommend accepting.
3. **Scenario 1 Rack 1 guard range (steps 5–7):** Guarding dock steps 5–7 (`crop`, `competitors`, `mark`) is well-justified and cleanly scoped.

INTEGRATION DECISION: APPROVED
