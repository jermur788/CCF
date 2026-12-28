# Scenario 1 playtest overhaul, 28 December 2026

Local 2D branch based on f8ecdf3a3. No Unity, packages, stand assets, simulation rules, save format or bridge fields changed. The 2D launcher startup messages changed alongside the map. The Windows shell and Unity player were not run.

## Findings and changes

1. **Crop candidates.** On the fresh v2 starter (40 × 40 m, seed 20261130) R1-65 is at (8.54, 20.71) m with 23.5 cm DBH. R1-57 is at (8.97, 18.51) m with 26.0 cm DBH. Both are dominant class A trees, 2.24 m apart across the 20 m line. Ranking the whole stand makes R1-57 the leader and drops R1-65 because the three places in that group are full. Deliberately clipping the input at 20 m first reproduces the incorrect suggestion. The current engine already assesses the whole stand. The API reads that assessment in `src/Ui/MultiApi.Habitat.cs:115–146` and the page filters the returned list. Marking R1-99, R1-93 for felling and R1-122 for habitat still excludes R1-65. Marking R1-69 alone frees a place and makes **both** R1-65 and R1-57 valid whole-stand candidates. The original mark history is unknown. A Core regression test covers the boundary, clipped control and changed selection. The actual 2D defect was an exhausted second half falling back to the first. Both halves now stay empty when exhausted. No new ranking or forestry calculations in the UI.
2. **Rack figures.** Both start with 123 living trees. The Rack panel reads each rack's own quadratic mean diameter (`src/Ui/multi/panels/work-plan.js:580–582`), 20.403941 and 20.412309 cm. Both display as 20.4 cm. Ordinary arithmetic means are 20.204878 and 20.218699 cm, both 20.2 cm rounded. No display fix needed.
3. **Actions.** Reading cards advance on their matching target controls, including keyboard equivalents. The audit below distinguishes single controls from comparisons. The player still finishes each half, and marks, approval, execution and time keep their existing checks. Step IDs and order are unchanged.
4. **Stand Map.** Labels, help, accessible names, walk messages, tutorial and launcher startup text use Stand Map. The Woodland lens retains its name.
5. **Course.** The briefing, live opening counts and pocket walk now state three Crop Trees, one Habitat Tree and one rival. Extra marks do not increase the targets. Neither half requires a group quota. The welcome introduces the map before the first choice, including after a desktop return. The exact Rack 1 handoff is checked in the browser. The pruning introduction explains the cut and timber value. Removed duplicate prompts and standing warnings while keeping actual refusal reasons, time consent and pause controls. **Keep Latest receipt** in Work Plan. It reports what actually changed by rack, tree IDs and reasons, pruning and any replay. It is an inline result after Execute, with no second confirmation (`commands.js:1474–1477`, `panels/work-plan.js:1562–1588`).
6. **Regeneration.** Overlays points to Light Guide from either lens, followed by Inspect Cell and the light reading. Plant uses Regeneration. The tools sit below the lesson, with the popup low on the map. Map background still accepts satellite imagery.

## Bounded repair after independent review

On `1615ae676`, two Tabs (R1-15, R1-99) or two tree searches skipped both Stage 2 readings. With a real Rack 1 sample, opening Extend reached stand-scan even when Apply was disabled. A single cell read went straight to planting. Neither the displayed instructions nor the Plant panel connected oak and beech to the light bands.

The new driver exercises a valid Rack 1 to Rack 2 transfer and checks the pending removal before clearing the draft to preserve the no-work route. It also checks two Tabs, searches, the first reading, a repeated square, another square, both lenses and both species. The reduced-mark driver checks the blocked preview and manual Continue. A reload retains the card. The first square is local to the active session, so after a reload the player can read two squares again or choose Continue after one.

### Reading card audit

| Card | What advances it and why |
|---|---|
| Controls · select-rack | Continue. Zoom alone does not establish that the player chose a rack. |
| Controls · lenses-tools | A change of lens, including the shortcut. Reselecting the same lens does nothing. |
| Stage 1 · look-around | Overhead on the map or the required walk return. Selecting a tree no longer ends the welcome. |
| marks-above | Overhead reveals the rings. |
| rack-overview | The Rack tab opens the side-by-side readings. |
| Stage 2 · follow-up | Walk return or the map review button. Keep the card while checking rivals and making choices. |
| review | Continue after selecting an earlier Crop Tree, with the existing fallback if none remain. Tab and search keep the readings open. |
| wave2 | Successful Apply from Rack 1 to Rack 2, or Continue to decline or proceed without a sample. Opening, previewing and a refusal do not count. |
| stand-scan | Open Work Plan or Shift+R. The result pane that Apply opens cannot also finish this card. |
| Stage 3 · gap | Open Overlays for the map route on a thinned rack, or return from the required walk. |
| inspect-gap | Two successful Light Guide reads with different rack, column or row. Continue stays available after the first. |
| inspect-young-trees | Continue. The player still needs to read shelter and growth or compare the revisited patch. |
| Stage 4 · structure | Continue. Opening Details leaves the comparison with the crowns to do. |
| closing | Walk return or the map review button. Neither Overhead nor Regeneration alone completes the comparison with History. |
| finish | Explicit Finish Scenario 1. |
| Parked · stand-economics | Work Plan is the final named control for viewing the quote area. |
| Parked · three-destinations, habitat-and-deadwood | Continue for each. Selecting a tree alone does not review products or wildlife features. |
| Scenario 2 · s2-hillside-overview | Rack opens the hillside and site readings. All Scenario 2 automatic actions require the matching starter. |
| s2-contours-and-slope | Continue. Two arbitrary cells do not establish the west-to-east comparison. |
| s2-starting-racks | Expanding the rack chooser reveals access advice and positions. Work Plan alone does nothing. |
| s2-species-pace | Continue. Selecting the second species still leaves the measurements to compare. |
| s2-habitat-trade | Continue. Habitat alone does not identify a tree. |
| s2-timber-destinations | Continue. Work Plan alone does not check the grade or pending destinations. |
| s2-extend-comparable | Continue. Opening Extend leaves the choice of comparable racks to the player. |

Existing action checks, including Stage 4 History opens, execution, time and the independent decision, are unchanged. Stage 4 structure and closing have runner tests. Scenario 2 has targeted runner tests and a source audit, without a full hillside browser playthrough.

### Planting guidance

Inspect Cell uses **Very shaded**, **Low**, **Moderate** and **Bright** (`src/Ui/multi/store.js`, `LIGHT_WORDS`). The card and Plant panel share advice to choose Moderate or Bright for sessile oak. European beech grows at Low and faster at Moderate. If everywhere is Very shaded, a sheltered beech can still be tried where there is room, with poor growth and a risk of death. These are simulation guidelines. The engine allows planting in shade and checks species, location and spacing (`src/Core/MultiArea/Phase2Planting.cs:41–91`). The oak and beech growth factors at light index 0.10 are 0.07 and 0.35. At 0.35 they are about 0.70 and 1.00. See `Phase2Models.cs:130–135,152–156` and `Phase2Rules.cs:56–79,98–117` in the same folder for interpolation, survival, shelter and growth. No new numerical rules or thresholds were added to the screen.

## Follow-up outside the 2D branch

The 2D pocket title gives fixed totals, and the second walk title says there is no fixed group count. Both fit the 120-character limit. See **3D follow-ups** in `~/ccf-scratch/2d-playtest-overhaul-20261228-REVIEW.md` for the separate 3D client at `9684229f3`. Its group counter and tick rule are in `Bridge/RackFieldVisit.cs:117–120`. The review lists the crown wording, map and return-menu labels, affected tests and a possible clash with the existing planning map. Check the original half-stand mark history there too. The desktop bridge was simulated. The generated TutorialCopyEditor will differ until the owner refreshes it after the 3D copy lands.

## Verification

Run from `Tools/MultiRackSitkaP1Lab` with .NET 8.0.133 and real Linux Node 24.22.1. Chromium ran headless on an isolated virtual display with no desktop interaction. All browser commands use a separate scratch server. The satellite driver expects the module directory, the other Playwright drivers accept its entry file.

- UI and launcher test host builds each had 0 warnings, 0 errors. Module graph passed with 63 reachable, acyclic modules. Core Crop tests passed 33/33.
- Node reported 224 passed, 0 failed, 1 skipped (optional original artwork files unavailable). The shortcut suite also omits six feature-disabled Stand Inspection checks. Embedded suites include 83 candidate cycling and 56 shortcut checks.
- New driver passed 73 checks at each size with zero console, page or HTTP errors. At 1280 × 720 the lesson ended at y=328 and the tools started at 336. At 1920 × 1080 those edges were 364 and 376. Overlays began at y=424 and 640 respectively. The centre hit the canvas in both lenses with no horizontal panel overflow.
- At 1280 × 720 the pacing driver passed 31 checks, Flow A both routes, reshuffle browser 117, focused 38, simulated walks 49, reduced marks 44, cancelled 40, rings 13, base 13, R3 41, map entry 63, save and reload 44, satellite 77. The map-entry refusal test deliberately provokes a 409.

```bash
export PATH="$HOME/.local/share/vite-plus/js_runtime/node/24.22.1/bin:$PATH"
export NODE_OPTIONS=--no-warnings CCF_ANGLE=gl TMPDIR=/tmp
export PLAYWRIGHT_MODULE=$(echo ~/.npm/_npx/*/node_modules/playwright-core/index.mjs)
OUT=$(mktemp -d)
dotnet build src/Ui -c Release
dotnet build tests/s1-save-continuity/LauncherHost -c Release
node build/2d-gate/module-graph.mjs
dotnet run --project tests/Core.Tests -c Release -- --crop-candidates
node --test --test-concurrency=2 \
  tests/{s1-tutorial-pacing-*,s1-tutorial-reshuffle-*,walk-rack,playtest-r3-*,candidate-cycling,b11-playtest-*,map-welcome-intro,encyclopedia,time-safety-shortcuts,extend-compare-*}/*.test.mjs \
  tests/satellite-backdrop/unit.mjs \
  tests/{tutorial-planting/chapter2,playtest-ch1-ch2-fixes/fixes}.test.mjs \
  tests/{stage1-playtest-polish,playtest-fixes-20261217,wave3-stage1-tutorial,wave4-stage1-fixes,wave4-cleanup,demo1-builder}/*.test.mjs \
  tests/{playtest-camera*,playtest-tidy,s1-final*,s1-starter*,tutorial-ch3,tutorial-s1-50yr,tutorial-stage1-ladder,wave1*}/*.test.mjs \
  tests/stage4-scenario2-ui/stage4-scenario2-ui.test.mjs
timeout 180s node tests/playtest-overhaul-20261228/drive.mjs 1280
timeout 180s node tests/playtest-overhaul-20261228/drive.mjs 1920
timeout 180s node tests/walk-rack/drive-flow-a.mjs "$OUT/flow" 1280
timeout 180s node tests/s1-tutorial-pacing-*/drive-pacing.mjs "$OUT/pacing" 1280 few
timeout 180s node tests/s1-tutorial-reshuffle-*/drive-reshuffle.mjs "$OUT/reshuffle" 1280 browser
timeout 180s node tests/s1-tutorial-reshuffle-*/drive-reshuffle.mjs "$OUT/focused" 1280 focused
timeout 180s node tests/s1-tutorial-reshuffle-*/drive-reshuffle.mjs "$OUT/acts" 1280 acts
timeout 180s node tests/s1-tutorial-reshuffle-*/drive-reshuffle.mjs "$OUT/fewer" 1280 fewer
for mode in cancelled rings base; do
  timeout 180s node tests/s1-tutorial-reshuffle-*/drive-reshuffle.mjs "$OUT/$mode" 1280 "$mode"
done
timeout 180s node tests/playtest-r3-*/drive.mjs "$OUT/r3" --only=1280 --no-shots
timeout 180s node tests/map-welcome-intro/drive-map-welcome.mjs "$OUT/map" 1280x720
timeout 180s node tests/s1-final-behaviour/drive-final-behaviour.mjs "$OUT/final" 1280
PLAYWRIGHT_MODULE="${PLAYWRIGHT_MODULE%/index.mjs}" timeout 180s node tests/satellite-backdrop/e2e.mjs 1280x720
```

## Mockups awaiting owner selection

Each HTML file has a PNG preview alongside. The parallel task owns these files.

- `~/ccf-scratch/2d-design-mockups-20261228/index.html`
- `~/ccf-scratch/2d-design-mockups-20261228/1-opening-3d-box.html`
- `~/ccf-scratch/2d-design-mockups-20261228/2-work-plan-inspect.html`
- `~/ccf-scratch/2d-design-mockups-20261228/3-unified-panels.html`
- `~/ccf-scratch/2d-design-mockups-20261228/4-illustrations.html`
