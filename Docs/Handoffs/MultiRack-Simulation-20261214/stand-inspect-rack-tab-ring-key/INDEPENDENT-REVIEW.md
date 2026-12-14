# Independent Cross-Family Review — Task 2: Stand Inspection & Rack-Locked Controls

- **Reviewer:** `antigravity/gemini-4-neon/high` (cross-family from Primary Builder `codex/gpt-6.2-sol/high`)
- **Review branch:** `review/multi-2d-stand-inspect-rack-tab-ring-key-20261214`
- **Audited base SHA (`origin/integration/2d-sim`):** `4bc0fddd88b6d1eff085f60077e44749754d6087`
- **Audited feature HEAD SHA (`feat/multi-2d-stand-inspect-rack-tab-ring-key-20261214`):** `298e9ce3c33ec6c575930b6ab33b95377b089f93`
- **Verified `origin/main` SHA:** `bdeb6a324acaf4129c10fb0846faac8b64974360`
- **Pinned reference DLL SHA-256 (`.p0ref/SitkaLab.Core.dll`):** `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (verified unchanged before and after verification; kept untracked)

## 1. Requirements & Contract Audit

1. **Inspect any selected living tree — PASS**
   - `cropInspectTarget()` (`src/Ui/multi/main.js`) and `buildTurntableModel()` (`src/Ui/multi/map/view25d/turntable.js`) accept any living tree with positive recorded height and crown radius (unmarked, candidate, Crop Tree, Habitat Tree, or PendingFell) and allow opening Stand Inspection before a competition report has returned, adding rival ranks in place once a matching report arrives.
   - Dead trees and felled stumps (`!livingIn(...)`, `StandingDead`, `Felled`) are cleanly refused with a clear announcement (`Select a living tree to inspect it in the stand.`) and no crashes.
   - `I`, middle-click (`handleInspectTreeRequest`), and the Tree Inspector opener (`#crop-inspect-open`) all route through `openOrFocusStandInspection()` and pass both unit and rendered browser checks.

2. **Rack-locked `Tab` / `Shift+Tab` cycling — PASS**
   - `tabCycleList()` (`src/Ui/multi/main.js`) constrains candidate filters (`crop`, `habitat`) and marked Crop Trees to living trees in the active rack (`entry.areaId === areaId && livingIn(areaId, entry.treeId)`), and when Stand Inspection is open with neither filter nor marked Crop Trees in the rack, cycles that rack's living trees.
   - `stepTabCycle()` calls `stepThrough()` directly without any rack-loading or cross-rack jumps (`loadRackOf` / `showArea` removed from the Tab step path).
   - Deliberate rack switching via `Q` / `E` (`cycleLane`), clicking a tree in another rack (including from inside Stand Inspection via `adapter.js` `SELECT_TREE` emit), and **Extend Treatment** (`onExtendAccept` in `commands.js`) remain intact.

3. **Stay in Stand Inspection on `Tab` / `Shift+Tab` — PASS**
   - `selectAndCentreTree()` skips `MAP_CAMERA_COMMANDS.FOCUS` while `cropInspection` is open; `chooseTree()` -> `renderAll()` -> `syncCropInspectionToSelection(frame)` invokes `mapRenderer.retargetCropInspection(model, moved)` -> `flyToInspectionTree(ins, INSPECTION_DISPLAY.reframeMs)`.
   - Stand Inspection stays open (`crop-inspect-bar` hide count `0`, inspection `opens` and `cycles` unchanged), smoothly retargeting from the current angled camera pose onto the next tree in the same rack with zero bounce back to overhead (`overhead: false`). Reduced motion lands immediately (`duration = 0`).

4. **Remove leftover hashed outline & add visual ring colour key — PASS**
   - Removed the 3D `inspection-top-wire` dashed canopy ring (`turntable.js`), the 2D SVG rival silhouette rims (`svg.rims`, `RIVAL_CODING.*.rimPx`/`rimDash`, `data-rim`), and the hover floor-pool dashed stroke (`stroke-dasharray="6 4"`).
   - Preserved solid ground rings (`LineLoop` + `LineBasicMaterial` for selected, Crop, Habitat, Rivals 1–5, and candidates; dashed ground rings for `large` neighbour and `freed` fell preview), `1`–`5` competitor badges (`badgeShifter`), Stand Inspection Contrast dimming (`ghostOffset`), and solid crown picking (`sil.hull` in overlay `targets`).
   - **Task 3 legend reuse:** `STAND_INSPECTION_RING_LEGEND` is exported as a deeply frozen descriptor array from `src/Ui/multi/map/view25d/turntable.js` (`key`, `label`, `colour`, optional `dashed: true`), deriving every colour directly from `BASE_RING_STYLES` and `INSPECT_COLOURS` with zero duplicate hex literals.
   - `renderInspectionRingKey()` renders inline circular SVG swatches inside `#crop-inspect-bar` filtered to active `layer.ringKeys`, and `inspectionFreeArea()` uses live `inspectOverlayTop(ins)` so framing clears the expanded bar at both `1920×1080` and `1280×720` (confirmed programmatically and via screenshot inspection).

## 2. File Fence & Hygiene Audit — PASS

- **Changed files (11 total):** `src/Ui/multi/main.js`, `src/Ui/multi/map/view25d/adapter.js`, `src/Ui/multi/map/view25d/turntable.js`, `src/Ui/multi/multi.css`, `src/Ui/multi/store.js`, 4 test files, and 2 handoff docs.
- **Strict file fence verified:** Zero edits to `tutorial/**`, Tree Inspector portrait SVG definitions, `geometry.js`, `surround.js`, `src/Core/**`, `tests/Core.Tests/**`, `src/Ui/wwwroot/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, or `2D_Simulator_Strategic_Roadmap.md`.
- **Hygiene:** `git diff --check` is clean; zero personal names or host paths in committed files or commit metadata; rack terminology is consistent across player-facing copy; `BUILD-HANDOFF.md` and `routing-ledger.jsonl` are accurate and well-formed.

## 3. Independently Reproduced Verification

All checks were reproduced independently from `Tools/MultiRackSitkaP1Lab` without modifying any code or test files:

| Check | Command | Independent Result |
| --- | --- | --- |
| Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | PASS — 0 warnings, 0 errors |
| Module graph | `NODE_OPTIONS="--no-warnings --max-old-space-size=4096" node build/2d-gate/module-graph.mjs` | PASS — 46 reachable modules, acyclic, 1 module script tag |
| Wave 2 unit tests | `node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | PASS — 21 passed, 0 failed |
| Time safety & shortcuts | `node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | PASS — 52 passed, 0 failed |
| View25D slice suite | `NODE_OPTIONS="--no-warnings" SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <external-dir>` | PASS — 30 passed, 0 failed (including U25 `test-instand-inspection.mjs`: 89 assertions) |
| Browser CDP (`--task2`) | `WAVE2_ANGLE=gl node tests/wave2-stand-inspection/drive-wave2.mjs <external-dir> --task2` | PASS — 24 passed, 0 failed, 0 fatal across `1920×1080` and `1280×720` |
| Hygiene & `.p0ref` | `sha256sum .p0ref/SitkaLab.Core.dll` & `git diff --check` | PASS — SHA-256 unchanged, diff clean |

### Notes (Non-Blocking Observations)

- **Browser binary on Linux host:** Microsoft Edge is not installed on this Linux host (matching the comment in `tests/tutorial-flow-fix/harness.mjs`); CDP verification ran with the host's native Chromium 156 (`WAVE2_ANGLE=gl`), and both `1920×1080` and `1280×720` screenshots were visually inspected for crown clearance, solid ground rings, 1–5 badges, and zero leftover crown outlines.
- **Node v26 typeless-module warning in `U11`:** Running `run-view25d-slice-linux.sh` without `NODE_OPTIONS="--no-warnings"` from a worktree nested under a parent directory containing a typeless `package.json` causes Node v26 to emit `MODULE_TYPELESS_PACKAGE_JSON` via `console.error`, triggering `U11 test-workshop-readiness.mjs` (an untouched test over untouched `geometry.js`). With `NODE_OPTIONS="--no-warnings"`, all 30/30 suites pass cleanly.
- **Minor draw-order nuance:** In `turntable.js`, `ROLE_ORDER` maps `{ ordinary: 0, habitat: 1, competitor: 2, crop: 3 }` without an explicit key for `'selected'`, so an unmarked inspected tree's white base ring falls through to order `0`. Non-blocking; the white ring remains clearly legible at `rimLiftM`.

## 4. Verdict

INTEGRATION DECISION: APPROVE
