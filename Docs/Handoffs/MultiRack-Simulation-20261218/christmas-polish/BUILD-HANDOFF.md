# Christmas polish for the 2D simulator

Branch `feat/multi-2d-christmas-polish-20261218` starts at `300d6796ea990a0dd991292db33662d88b618711`. This is a feature-branch build handoff. No merge, Windows package, Unity asset, save format, simulation update or reference rebuild is included.

## What changed

- Custom Woodland Builder now recommends a deeper field or fewer racks. At the west approach, the ground texture blends to verge under the gravel and a texel beyond it. Short runs of field bank within one bank module of the road are discarded before end caps and joins are built. The route and the stand boundary are unchanged. Stand Inspection stays hidden.
- The Stage 1 mark note describes straight rivals close to the Crop Tree's size or a little smaller. The player checks shields and stem form before choosing the crown that crowds the retained crown most. Only the first paragraph changed in the lesson module.
- Core now owns the Working Mixed Forest display rule. A clean living neighbour at least 1.10 times as thick within 3 m still suppresses a suggestion, including across racks and when the neighbour is also a candidate. Class C, an actual defect, Habitat candidacy and a Habitat mark each disqualify that neighbour as a suppressor. Clean stems carry the explicit Straight bole note. Habitat exclusions and the underlying selection and Quick-Mark logic are unchanged.
- The 3.2 m association with a larger neighbour is marked as gameplay calibration and tested on both sides. A separate hand-picked fixture asserts literal IDs. No extra candidate spacing rule was introduced.
- The save concurrency check NB1c passed in preparation but failed on a repeat run. It read a generation under the slot lock, then wrote unrelated fixture generations. Which writer ran first changed the result. The test now encodes the generation it reads, waits for both writers, checks consecutive numbers and reads the final slot back. No save implementation or fixture changed.

## Measurements

The release probe used the same recipes on both revisions, with no work and annual advances. The Core column counts raw assessment rows. Quick-Mark counts the subset proposed for marking. Both columns and the ordered candidate IDs were identical before and after.

| Scenario | Year | Core before → after | Quick-Mark before → after | Display before → after |
|---|---:|---:|---:|---:|
| Starter | 0 | 53 → 53 | 25 → 25 | 53 → 53 |
| Starter | 5 | 53 → 53 | 23 → 23 | 53 → 53 |
| Starter | 10 | 54 → 54 | 23 → 23 | 54 → 54 |
| Working Mixed Forest | 0 | 145 → 145 | 75 → 75 | 140 → 141 |
| Working Mixed Forest | 5 | 115 → 115 | 70 → 70 | 114 → 115 |
| Working Mixed Forest | 10 | 101 → 101 | 68 → 68 | 99 → 100 |

| Year | New ring | Defective neighbour still excluded | Rack A rings | Rack A gaps of at least eight living stems, unchanged | Rack C rings | Longest Rack C gap |
|---|---|---|---:|---|---:|---:|
| 0 | MA-A-0019 | MA-A-0013 | 47 → 48 | MA-A-0039…0047 (9), 0098…0106 (9), 0217…0226 (10) | 48 → 48 | 7 → 7 |
| 5 | MA-C-0234 | MA-C-0240 | 44 → 44 | MA-A-0183…0192 (8) | 35 → 36 | 9 → 7 |
| 10 | MA-C-0234 | MA-C-0240 | 37 → 37 | MA-A-0181…0192 (8) | 32 → 33 | 8 → 6 |

The additional Year 0 Rack A ring is the approved consequence of applying the same rule throughout the stand. A 24 cm Class A stem was hidden solely by a 26.6 cm coarse Habitat candidate. On Rack C the former gap spanned MA-C-0229…0240. At Year 5, MA-C-0234 measures 27.6 cm and the coarse Habitat candidate 2.23 m away measures 33.4 cm. The API regression checks the displayed list against the per-tree flags and pins the Rack A gaps.

The prior balance review reported 6 → 18 and 23 → 40 for close candidates at Year 0. The probe counts 18 starter and 40 mixed-forest **stems** with a candidate neighbour within 3.2 m. Counting each unordered pair once yields 11 and 23 pairs respectively on both revisions. This remains an owner observation.

For 40 × 40 m / 2 racks, 60 × 70 / 3, 60 × 70 / 5 and 40 × 112 / 8, the road test checks the gate, stand, banks, trees and ground texels. The Demo 1 mixed showcase produced identical serialized `deriveSurroundLayout` output before and after, SHA-256 `d85bb7f2a19255e15e3ea8f7901de9b5b23703cc99b1d1a232bb7153875dbcee`. The two rendering changes require a west-facing custom anchor. Unanchored built-ins and south-facing Demo 1 keep the original paths.

## Verification method

Run from `Tools/MultiRackSitkaP1Lab` on Linux. Use the SDK selected by global.json (8.0.134 here), a fresh external temporary directory and the read-only pinned seed. Its SHA-256 is `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. Use the seed directory for `P0_SEED`, its `p0seed.targets` for `CustomAfterMicrosoftCommonTargets`, real Linux Node 22.22.1, and the existing Playwright module. Chromium 159 ran headless with ANGLE GL. Set CHROME to a launcher for the system Chromium binary. Unless WebGL was explicitly disabled, this launcher removed the older GPU and ANGLE switches and appended `--enable-gpu --use-gl=angle --use-angle=gl --ignore-gpu-blocklist`. No software rendering performance comparison is claimed.

```bash
export TMPDIR="$(mktemp -d)"
export NODE_OPTIONS=--no-warnings
export DOTNET="$(command -v dotnet)"
export CustomAfterMicrosoftCommonTargets="$P0_SEED/p0seed.targets"
export CCF_ANGLE=gl
export PLAYWRIGHT="$PLAYWRIGHT_MODULE"
export UI_DLL="$PWD/src/Ui/bin/Release/net8.0/sitkap1-ui.dll"
export DLL="$UI_DLL"
export CHROMIUM="$CHROME" BROWSER="$CHROME" EDGE="$CHROME"
git rev-parse HEAD
dotnet build MultiRackSitkaP1Lab.sln -c Release
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release
dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug
node build/2d-gate/module-graph.mjs
grep -rn 'style="' src/Ui/multi
dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll
dotnet tests/Phase1.Save.Tests/bin/Release/net8.0/Phase1Save.Tests.dll
git diff --check 300d6796..HEAD
git diff --name-only 300d6796..HEAD
git diff --exit-code 300d6796..HEAD -- tests/Core.Tests ':!tests/Core.Tests/CropCandidateBalanceTests.cs'
```

All four builds returned zero warnings and zero errors. The Debug UI supplies the shell smoke tests. The graph passed with 48 modules. The only inline style search match was the existing introductory CSS comment at line 4. A comparison with the base found zero new matches and no inline style attributes. Core.Tests passed 529/529, including the nine unchanged frozen baselines. Phase1.Save.Tests passed 104/104. All 80 standalone Node checks passed. The two shell smoke suites passed 287/287 and 385/385. The final path, whitespace and added-line privacy checks found no issues.

The temporary read-only probe called `ReadMarteloscope()` and `PreviewQuickMark(fence, "stand", null)` before work and at Years 5 and 10. It compared ordered Core IDs byte for byte with the base output. The B11 stands test checks the live API independently. The standalone road test compares the layout digest and road texels with two deliberately different field textures.

Run one server-backed driver at a time. The inventory records the exact driver arguments. Prefix each Node row with `node tests/` and each shell row with `bash tests/`. Replace OUT with a per-driver external directory, CHROMEBIN with the Chromium executable, and URL with the `/multi` address from `withFreshServer` in `tests/shared/chromium-boot.mjs`, using `extraArgs: ['--multi-experiment=ma-1']`. Close the disposable process after each driver. Each run used an isolated profile or the driver's own profile lifecycle. No external server or saved player state was used.

Base results come from the original drivers on the unmodified base build, including runs in a separate scratch snapshot of the base files. The picker also checks for concurrent workspace changes. A rerun without edits during its check passed. The added road test caught the old surface on the original build. Browser runs used the indicated sample arguments, including the opening scenario for the multi-scenario intro driver. The final pass repeats changed drivers, required builder, wording and B11 checks, and the full standalone Node list. Unchanged browser results outside the repeat set refer to the baseline.

Additional runs used the arguments in the inventory with these overrides.

| Driver | Extra arguments | Result |
|---|---|---|
| tutorial-playtest-polish | `--phase recovery` | PASS |
| tutorial-playtest-polish | `--phase slowboot` | FAIL at timeout, as on base with the repaired driver |
| screen-polish-ui | `--flow learn` | PASS |
| wave2b-wolf-tree-tags | `1920x1080` in place of `1280x720` | PASS |

## Browser observations and limits

- At 1280 × 720, the closed Step 2 body is 575 px high in 539 px. This accounts for both R1 failures. The fixed action area obscures rivals four and five in the initial view (R7). The separate field-tag test cannot hit the fifth competitor, MA-A-0110, at its centre. At 1920 × 1080 all ten field-tag checks pass. The updated drivers reproduce the compact-layout failures against the original build.
- In the management controls test, T recentres on the selected tree while a different tree (MA-A-0062) is hovered. The label disappears without pointer movement. The renderer reports camera as the reason. UC-11c remains red on both builds. The camera target, fit, selection and five work-ring checks pass.
- With the initial stand read deliberately held, the slow-start driver sees the correct loading screen and exactly one starter creation on an early release. After the real 30 s timeout, the opening screen still covers the retry button. This fails the hit test on the original build too. Once the read is released, scrolling the retry button into view and clicking it creates exactly one starter. The separate injected guard refusal and lost connection phase passes.
- The dense all-racks diagnostic already exceeded its soft 512 KiB target on all three fixtures at base. Reads returned HTTP 200 and measured 1961.4, 1920.5 and 1905.5 KiB, below the 4 MiB ceiling.
- The native X11 launcher requires xdotool and a nested test display. This environment has neither. The launcher stopped at the prerequisite check. No Windows, Unity, native desktop host, physical mouse, packaging, integration or performance qualification was attempted.

The visual driver checked four scenes at 1920 × 1080 and 1280 × 720. No console errors, page errors, CSP violations or failing HTTP responses were observed there. Four samples are retained. The card and hint images are element captures.

[Stage 1 card](screenshots/wolf-tree-1920.png) · [Rack C at Year 5](screenshots/rack-c-year5-1280.png) · [West approach](screenshots/west-road-1280.png) · [Narrow field](screenshots/narrow-field-1920.png)

## Driver inventory

The base had 149 runnable primary entries, with 89 passing and 60 failing. Of the 60 failures, 54 now pass, 2 were superseded and 4 retain failing checks. Both new drivers pass. An additional X11 input driver was blocked by the missing tools. The table keeps extra modes such as the deliberately stalled startup separate from the primary results.

The final run covers 80 standalone Node checks and 51 primary browser, server, API and shell commands, plus four extra modes. Four primary commands and the extra slow-start mode still report failures. The observations above explain each one. The read-only payload diagnostic reports a soft target. The remaining failures are reproducible against the original build.


### Browser, API, performance and smoke drivers

| Driver under `tests/` | Base | Action | Result | Reason |
|---|---|---|---|---|
| `intro-three-page/run-intro-three-page.mjs OUT` | FAIL | Update | PASS | Title lines and spacing, pips and Back navigation used the old title and combined sequence. |
| `intro-three-page/run-intro-race.mjs OUT` | FAIL | Update | PASS | Old Begin selector and page sequence. Exercise the real last page and race. |
| `walk-rack/drive-walk.mjs OUT 1280` | FAIL | Update | PASS | The third Next no longer exists. Check the separate briefing, real step ID, five bridge fields and exact empty handback. |
| `demo1-builder/demo1-api-contract.mjs` | PASS | Keep | PASS | Current contract. |
| `b11-playtest-fixes-20261218/stands.test.mjs` | PASS | Update | PASS | Pin the added Year 0 ring and unchanged gaps in Rack A, plus MA-C-0234 at both reviews and the maximum lengths of unringed runs in Rack C. |
| `woodland-builder-audit-20261218/api.mjs` | PASS | Keep | PASS | Current contract. |
| `woodland-builder-parity-unlock/parity-api.mjs` | PASS | Keep | PASS | Current contract. |
| `quick-mark/quick-mark-api.mjs` | PASS | Keep | PASS | Current contract. |
| `extend-treatment/extend-treatment-api.mjs` | PASS | Keep | PASS | Current contract. |
| `woodland-picker/run-scenario2-picker-edge.sh` | PASS | Keep | PASS | Current contract. |
| `wave2-stand-inspection/measure-all-racks-payload.mjs OUT/payload.json` | FAIL | Keep | FAIL | All three dense reads exceed the 512 KiB soft target at 1961.4, 1920.5 and 1905.5 KiB. All stay below the 4 MiB ceiling. |
| `custom-woodland-ui/drive-custom.mjs --url URL --out OUT --width 1280 --height 720` | FAIL | Update | PASS | Expected lanes and read a previous preview before the wetland response. Wait for five racks and check the new hint too. |
| `view25d-hedgerows/capture-hedgerows.mjs --url URL --out OUT --chrome CHROMEBIN --width 1280 --height 720` | FAIL | Update | PASS | The Demo 1 picker no longer lists MA-1. Open the full picker to retain the same stand. |
| `woodland-builder-audit-20261218/browser.mjs 1280x720` | PASS | Keep | PASS | Current contract. |
| `woodland-builder-parity-unlock/browser-check.mjs OUT 1280x720` | FAIL | Update | PASS | F expected the guided card before accepting the separate briefing. |
| `quick-mark/drive-quick-mark-smoke.mjs` | PASS | Keep | PASS | Current contract. |
| `b11-playtest-fixes-20261218/drive.mjs` | PASS | Keep | PASS | Current contract. |
| `intro-scen1-order/drive-intro-scen1-order.mjs OUT 1280 opening` | FAIL | Update | PASS | The title included a second four-word heading from the hidden walk overlay. Scope to the dialog, check the exact title insets and use the current step IDs. |
| `playtest-camera-rack1-recovery/drive-playtest-fixes.mjs OUT 1280x720` | FAIL | Update | PASS | Timed out on the third Next. Begin the separate briefing, assert camera reset and step to a candidate after rack changes. |
| `playtest-controls-tutorial/drive-controls-tutorial.mjs OUT 1280x720` | FAIL | Update | PASS | Timed out on the third Next. Verify hidden inspection, camera state and the Rack 1 guard after the briefing. |
| `playtest-fixes-20261217/drive-playtest-fixes.mjs OUT 1280x720` | PASS | Keep | PASS | Current contract. |
| `tutorial-stage1-ladder/drive-stage1-ladder.mjs OUT 1280x720` | FAIL | Update | PASS | Waited for a third Next. Start the resumed journey on a real starter and pin pruning before approval. |
| `stage1-playtest-polish/drive-stage1-polish.mjs OUT 1280x720` | FAIL | Update | FAIL | Third Next, old step counter and inspection visit retired. R1 and R7 still fail at 720p, see findings. |
| `wave1-controls-colours-workplan/drive-wave1.mjs OUT 1280x720` | FAIL | Update | PASS | Third Next, automatic zoom and inspection controls were retired. Field tag numbers now have a light foreground. Check exact zoom and camera state instead. |
| `wave2-stand-inspection/drive-wave2.mjs OUT 1280x720` | FAIL | Update | PASS | Third Next and visible inspection assumed. Check disabled controls, rings, tutorial, four racks and right-click. Retain inspection assertions for builds exposing the feature. |
| `wave2a-panels/drive-wave2a.mjs OUT 1280x720` | FAIL | Update | PASS | Third Next and separate per-rack switches retired. Verify both switches and the exact halo set on each rack. |
| `wave2b-wolf-tree-tags/drive-wave2b.mjs OUT 1280x720` | FAIL | Update | FAIL | Timed out on the third Next. Open the replica through the three real pages and check 20 px map tags at working zoom. Supply a draft for automatic preview. The final row is obscured at 720p. All 10 checks pass at 1080p. |
| `wave3-stage1-tutorial/drive-wave3.mjs OUT 1280x720` | FAIL | Update ladder | PASS | The ladder timed out on the third Next. Run both complete and resumed journeys with the corrected ladder. |
| `wave4-cleanup/drive-wave4-cleanup.mjs OUT 1280x720` | FAIL | Update | PASS | Third Next retired. Resume from the correct starter and explicitly pass the pruning card. |
| `wave4-followup/drive-wave4-followup.mjs OUT 1280x720` | FAIL | Update | PASS | Timed out on the third Next. Keep the four-order recovery fixture and wait for its canvas. |
| `wave4-stage1-fixes/drive-wave4.mjs OUT 1280x720` | FAIL | Update | PASS | Third Next retired. Read the actual step IDs, 13 cards, separate briefing and pruning. |
| `inspect-stand-clarity/drive-branches.mjs OUT` | FAIL | Update | PASS | The disabled Inspect button never appeared. Exercise its hidden state on the two original stands at both sizes, including I, middle-click and GL errors. |
| `inspector-portraits/browser-check.mjs 1280x720 OUT` | FAIL | Update | PASS | The third Next was absent. Verify the three page controls and wait for the real stand before selecting trees. |
| `extend-treatment/edge-extend-treatment.mjs URL OUT 1280x720` | FAIL | Update | PASS | Guided start did not create the stand until briefing confirmation. Use the Extend tab, automatic preview, exact live announcement and original per-rack and nonmutation checks. |
| `tutorial-playtest-polish/drive-tutorial-polish.mjs --url URL --out OUT --viewport 1280x720` | FAIL | Update | PASS | Third Next was absent. Check the separate briefing, step IDs, actual wolf-tree text and Stage 3 comparison. |
| `screen-polish-ui/drive-screen-polish.mjs --url URL --out OUT --viewport 1280x720` | FAIL | Update | PASS | Third Next, blank Learn and SVG crowns retired. Check blank canvas through reload, briefing Back, map hit tests, a linked rival, the Woodland lens, Money off status and the original DOM safeguards including Money on salvage. |
| `phase2a-ui/drive-phase2a.mjs --url URL --out OUT --width 1280 --height 720` | FAIL | Retire | Retired | Timed out waiting for a numeric year before choosing a stand. The SVG lane window, old preset wizard and forced v3 flow were superseded by woodland-builder-audit-20261218/browser, custom-woodland-ui/drive-custom, phase1-save-ui/drive, wave2a-panels and ui-smoke-multiarea. Retired run-phase2a-edge.sh with it. |
| `view25d-slice/capture-hedgerow-foundation.mjs --url URL --out OUT --chrome CHROMEBIN --width 1280 --height 720` | FAIL | Update | PASS | Missing MA-1 radio in the Demo 1 picker. Open the full reference picker for the same fixture. |
| `view25d-management-graphics/drive-selection.mjs --url URL --shot-out OUT --viewport 1280x720` | FAIL | Update | PASS | SP-02/SP-08 assumed reversed drag controls and SP-10 onward used retired middle-click felling. Test real panel Fell and undo, refusal on right-click, inert middle, 6 px allowance, wheel cancellation and unchanged GL shading gates. |
| `view25d-management-graphics/drive-ui-controls.mjs --url URL --out OUT --viewport 1280x720` | FAIL | Update | FAIL | UC-08b included marked and other-rack trees. UC-10 timed out opening the plan with W. Verify the active rack, current Work Plan, T and R, hidden pricing, actual recovery message and the split strip at the crossing. |
| `view25d-management-graphics/perf-mg.mjs --url URL --out OUT --label candidate --viewport 1280x720` | PASS | Keep | PASS | Current contract. |
| `view25d-assets/perf-view25d-assets.mjs --url URL --out OUT --label V3 --gpu swiftshader --viewport 1280x720` | PASS | Keep | PASS | Exit 0. Mount and frame samples only. The optional assetsReady time was null on both fixtures. Hardware ANGLE GL supplied the renderer despite the historical label. |
| `Ui/standing-deadwood-part2/drive-chromium.mjs OUT` | FAIL | Retire | Retired | Both sizes timed out waiting for an initial SVG woodland. The Habitat and Harvesting tabs, SVG snag glyphs and opt-in were retired from Demo 1. Covered by view25d-slice/drive-view25d-slice, jay-windstorms-part2-ui/drive-chromium and StandingDeadwoodTests in Phase1.Save.Tests. |
| `jay-windstorms-part2-ui/drive-chromium.mjs OUT` | FAIL | Update | PASS | Reload checked before the log textures decoded. Both sizes reported zero logs with the correct bearing. Wait for the loaded scene before checking the saved logs. |
| `birch-alder-part2-ui/drive-birch-alder-part2.mjs --out OUT --width 1280 --height 720` | PASS | Keep | PASS | Current contract. |
| `scots-pine-part2-ui/drive-scots-pine-part2.mjs --out OUT --width 1280 --height 720` | FAIL | Update | PASS | SP2-UI-15 measured listeners during setup, 43 → 42. Sample steady-state counts only after assets and the opening screen settle. |
| `crown-ui/drive-crown-ui.mjs --out OUT` | FAIL | Update | PASS | Null groundAreas on the first frame. Wait for mounted racks and verify all stay drawn through focus changes without the retired single-rack switch. |
| `fullscreen-layout-ui/drive-fullscreen-layout.mjs --out OUT` | FAIL | Update | PASS | G7 timed out on the third Crop toggle at 720p. Wait for the selected competition report after each rebuild. Replace the removed standalone rack toggle with a required ruler, tree selection and expansion check. |
| `map-first-lenses-ui/drive-map-first-lenses.mjs --out OUT --width 1280 --height 720` | FAIL | Update | PASS | MLUI-01 default Light Guide is now off. The old one-rack button was absent. Verify explicit Light Guide selection and isolate and restore Rack 3 with M. |
| `phase1-save-ui/drive.mjs --out OUT` | PASS | Keep | PASS | Current contract. |
| `phase1-time-history-ui/drive-step2.mjs --out OUT` | PASS | Keep | PASS | Current contract. |
| `phase2b2a-economy-ui/drive-economy.mjs --out OUT --width 1280 --height 720` | PASS | Keep | PASS | Current contract. |
| `phase2b2b-ui/drive-phase2b2b.mjs --out OUT --width 1280 --height 720` | PASS | Keep | PASS | Current contract. |
| `s0c-parity/drive-parity.mjs --out OUT` | PASS | Keep | PASS | Current contract. |
| `tutorial-part1-ui/drive-tutorial-part1.mjs --out OUT --width 1280 --height 720` | FAIL | Update | PASS | All four groups stopped at page 2 Next. Exercise the separate briefing, discard and restore, current step IDs, all 13 Stage 1 steps, progress storage and wording. |
| `ui-redesign/drive-ui-redesign.mjs --out OUT --viewport 1280x720` | FAIL | Update | PASS | Plan, History, tutorial and deadwood timed out on the third Next. Verify the two counted pages, separate briefing, updated step IDs, pruning and actual single-rack state. |
| `view25d-assets/drive-view25d-assets.mjs --out OUT --viewport 1280x720` | PASS | Keep | PASS | Current contract. |
| `view25d-management-graphics/drive-mg.mjs --out OUT --viewport 1280x720` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/drive-view25d-slice.mjs --out OUT --viewport 1280x720` | FAIL | Update | PASS | A13 sampled before the first stump material loaded. C00 and H01 expected four opening clicks. Wait for the deadwood pack after Execute and require three real clicks. W02 and W07 expected six workshop stumps. Pin all six IDs, including both fallback stumps for birch and alder, at Years 0 and 3. |
| `startup-perf/hidden.mjs` | PASS | Keep | PASS | Current contract. |
| `startup-perf/measure.mjs OUT 1` | PASS | Keep | PASS | Current contract. |
| `startup-perf/recovery.mjs` | FAIL | Update | PASS | Species switches added one cover, 2 vs 1 on stale pine and 3 vs 2 on remount. Assert exact mount and switch counts, release, and recovery. |
| `startup-perf/stalls.mjs OUT` | PASS | Keep | PASS | Current contract. |
| `startup-perf/veil.mjs OUT` | FAIL | Update | PASS | Switch expected no loading cover, got one. Since 79937ef2, switching to a pending living species must cover picks. Verify blocked hover, two GPU completions and fades, preserved marks and camera, and live hover after release. Optional packs still load without a cover. |
| `floating-tutorial-ux/drive-floating-tutorial.mjs OUT 1280x720` | FAIL | Update | PASS | Missing page 2 Next. Check the separate briefing, current step IDs, visible gold outlines, pruning and both thinnings up to the Stage 3 History comparison. |
| `tutorial-flow-fix/drive-tutorial-flow.mjs OUT` | FAIL | Update | PASS | The active page had no third Next. Check the separate briefing and Back, current step IDs and pruning between Extend and Execute. |
| `ui-smoke.sh` | FAIL | Update | PASS | L01/L02/L06 counted compass buttons as page columns. J31 lacked layout metrics. Check exact compass columns, SVG zoom and competition focus. |
| `ui-smoke-multiarea.sh` | FAIL | Update | PASS | J99 lacked import.meta.url and location in the module VM. |
| `woodland-inspection-part2-api.sh` | PASS | Keep | PASS | Current contract. |
| `view25d-management-graphics/real-input-xdotool.mjs via run-real-input-linux.sh` | Blocked | Keep | Blocked | The launcher reported that xdotool is unavailable. No native X11 input claim. |
| `view25d-hedgerows/test-west-approach.mjs` | — | Add | PASS | Two texture sources, four custom shapes, and the original Demo 1 layout digest. |
| `christmas-polish/capture.mjs OUT` | — | Add | PASS | Two sizes, four scenes, HTTP, console, page and CSP checks. |

### Standalone Node checks

| Driver under `tests/` | Base | Action | Result | Reason |
|---|---|---|---|---|
| `b11-playtest-fixes-20261218/controls.test.mjs` | PASS | Keep | PASS | Current contract. |
| `candidate-cycling/candidate-cycling.test.mjs` | PASS | Keep | PASS | Current contract. |
| `crop-turntable/turntable.test.mjs` | PASS | Keep | PASS | Current contract. |
| `custom-woodland-ui/compact-frame.test.mjs` | PASS | Keep | PASS | Expected lanes and read a previous preview before the wetland response. Wait for five racks and check the new hint too. |
| `demo1-builder/demo1-builder.test.mjs` | PASS | Keep | PASS | Current contract. |
| `encyclopedia/encyclopedia.test.mjs` | FAIL | Update | PASS | The central lookup omitted prune and compare1. Check both fallbacks used by the runner, the step order, Add 1 and Review Snapshot. |
| `extend-treatment/test-extend-preview-rings.mjs` | FAIL | Update | PASS | The removal batch now uses its own solid ring geometry. |
| `inspect-focus/inspect-focus.test.mjs` | PASS | Keep | PASS | Current contract. |
| `inspect-stand-clarity/branches.test.mjs` | PASS | Keep | PASS | Current contract. |
| `inspect-stand-clarity/inspect-stand-clarity.test.mjs` | PASS | Keep | PASS | Current contract. |
| `inspector-portraits/inspector-portraits.test.mjs` | PASS | Keep | PASS | The third Next was absent. Verify the three page controls and wait for the real stand before selecting trees. |
| `intro-three-page/check-intro-contract.mjs` | FAIL | Update | PASS | The title lockup, shade, steps and pips changed. |
| `playtest-camera-rack1-recovery/playtest-fixes.test.mjs` | PASS | Keep | PASS | Timed out on the third Next. Begin the separate briefing, assert camera reset and step to a candidate after rack changes. |
| `playtest-ch1-ch2-fixes/fixes.test.mjs` | FAIL | Update | PASS | Habitat targets use the guided control. Planting and shelter labels changed. |
| `playtest-fixes-20261217/playtest-fixes.test.mjs` | PASS | Keep | PASS | Current contract. |
| `playtest-tidy/tutorial-restart.test.mjs` | PASS | Keep | PASS | Current contract. |
| `quick-mark/quick-mark-ui.test.mjs` | PASS | Keep | PASS | Current contract. |
| `s1-starter-wolf-tree-20261218/mark-wording.test.mjs` | PASS | Update | PASS | Check the revised size comparison and crown cue alongside shields, form and the unchanged second paragraph. |
| `stage1-playtest-polish/stage1-polish.test.mjs` | FAIL | Update | PASS | P01 and P08 assumed 12 cards and the old Rack tab instructions. |
| `startup-perf/identity.mjs` | PASS | Keep | PASS | Current contract. |
| `theme/theme.test.mjs` | PASS | Keep | PASS | Current contract. |
| `time-safety-shortcuts/time-safety-shortcuts.test.mjs` | FAIL | Update | PASS | T01 and W2-K09 assumed older shortcuts and a no-op on the last candidate. Check selection, camera and both announcements. |
| `tutorial-ch3/chapter3.test.mjs` | PASS | Keep | PASS | Current contract. |
| `tutorial-planting/chapter2.test.mjs` | FAIL | Update | PASS | The Stage 3 opener, year check and spotlight moved. Exercise the real check and the complete read sequence. |
| `tutorial-s1-50yr/stages.test.mjs` | FAIL | Update | PASS | The Stage 1 prune card and Stage 3 comparison were missing from the progression fixtures. |
| `tutorial-stage1-ladder/ladder.test.mjs` | PASS | Keep | PASS | Waited for a third Next. Start the resumed journey on a real starter and pin pruning before approval. |
| `view25d-assets/test-asset-geometry.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-assets/test-asset-log-orientation.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-hedgerows/test-hedgerow-deblob.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-management-graphics/test-mg-units.mjs` | FAIL | Update | PASS | UC-U10 expected the old typing guard. Preserve the ordering check with the current Tab exception. |
| `view25d-slice/test-beech-pass5.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-camera-controls.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-competitor-badges.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-hedge-entrance.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-hedgerow-foundation.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-instand-inspection.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-intro-opening-helper.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-light-overlay.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-log-orientation.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-oak-pass5.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-oak-sitka-joints.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-paths-road-assets.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-paths-road-layout.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-rack-earth.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-realistic-trees.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-scene-material-reuse.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-scots-pine-adapter-readiness.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-scots-pine-assets.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-scots-pine-driver-guard.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-scots-pine-picking.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-scots-pine-readiness.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-sitka-pass7.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-species-geometry.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-surround-disposal.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-surround-isolation.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-surround-layout.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-tree-readiness-no-flash.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-workshop-deadwood.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-workshop-payload.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-workshop-readiness.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-slice/test-workshop-regen.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-tidy/fingerprint-stand-scene.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-tidy/test-overlay-seam.mjs` | FAIL | Update | PASS | The solid removal ring now uses its own geometry and a 0.82 multiplier. |
| `view25d-tidy/test-scene-material-guard.mjs` | PASS | Keep | PASS | Current contract. |
| `view25d-tidy/test-tree-manifest.mjs` | PASS | Keep | PASS | Current contract. |
| `walk-rack/walk.test.mjs` | FAIL | Update | PASS | An empty handback now says Returned from 3D walk. |
| `wave1-controls-colours-workplan/controls.test.mjs` | PASS | Keep | PASS | Third Next, automatic zoom and inspection controls were retired. Field tag numbers now have a light foreground. Check exact zoom and camera state instead. |
| `wave2-stand-inspection/wave2-stand-inspection.test.mjs` | FAIL | Update | PASS | L4 assumed a no-op with one unmarked candidate. |
| `wave2a-panels/panels.test.mjs` | FAIL | Update | PASS | The rings toggle is shared across racks and the removal geometry changed. |
| `wave2b-wolf-tree-tags/field-tags.test.mjs` | PASS | Keep | PASS | Current contract. |
| `wave3-stage1-tutorial/wave3.test.mjs` | FAIL | Update | PASS | The stage grew from 12 to 13 cards, including optional pruning. |
| `wave4-cleanup/wave4-cleanup.test.mjs` | PASS | Keep | PASS | Current contract. |
| `wave4-followup/extend.test.mjs` | PASS | Keep | PASS | Current contract. |
| `wave4-followup/focus.test.mjs` | PASS | Keep | PASS | Current contract. |
| `wave4-followup/plant.test.mjs` | PASS | Keep | PASS | Current contract. |
| `wave4-followup/reads.test.mjs` | PASS | Keep | PASS | Current contract. |
| `wave4-stage1-fixes/wave4.test.mjs` | FAIL | Update | PASS | The step count, rack feedback and example placement changed. |
| `woodland-builder-parity-unlock/unlock-parity.test.mjs` | PASS | Keep | PASS | Current contract. |
| `woodland-picker/scenario2-picker.test.mjs` | FAIL | Update | PASS | The dialog stand-in lacked dataset for scopeHide. |

### Launchers and supporting modules

These shell entry points wrap the Node drivers listed above. Linux Chromium exercised the underlying drivers. Windows and WSL launchers were not run. The real-input launcher stopped before browser startup.

| Launcher | Underlying driver |
|---|---|
| `birch-alder-part2-ui/run-birch-alder-part2-edge.sh` | `birch-alder-part2-ui/drive-birch-alder-part2.mjs` |
| `crown-ui/run-crown-ui-edge.sh` | `crown-ui/drive-crown-ui.mjs` |
| `custom-woodland-ui/run-custom-edge.sh` | `custom-woodland-ui/drive-custom.mjs` |
| `fullscreen-layout-ui/run-fullscreen-layout-edge.sh` | `fullscreen-layout-ui/drive-fullscreen-layout.mjs` |
| `map-first-lenses-ui/run-map-first-lenses-edge.sh` | `map-first-lenses-ui/drive-map-first-lenses.mjs` |
| `phase1-save-ui/run-edge-e2e.sh` | `phase1-save-ui/drive.mjs` |
| `phase1-time-history-ui/run-step2-edge.sh` | `phase1-time-history-ui/drive-step2.mjs` |
| `phase2b2a-economy-ui/run-economy-edge.sh` | `phase2b2a-economy-ui/drive-economy.mjs` |
| `phase2b2b-ui/run-phase2b2b-edge.sh` | `phase2b2b-ui/drive-phase2b2b.mjs` |
| `s0c-parity/run-parity-edge.sh` | `s0c-parity/drive-parity.mjs` |
| `scots-pine-part2-ui/run-scots-pine-part2-edge.sh` | `scots-pine-part2-ui/drive-scots-pine-part2.mjs` |
| `screen-polish-ui/run-fullscreen-regression-linux.sh` | `fullscreen-layout-ui/drive-fullscreen-layout.mjs` |
| `screen-polish-ui/run-screen-polish.sh` | `screen-polish-ui/drive-screen-polish.mjs` |
| `tutorial-part1-ui/run-tutorial-part1-edge.sh` | `tutorial-part1-ui/drive-tutorial-part1.mjs` |
| `tutorial-playtest-polish/run-tutorial-polish.sh` | `tutorial-playtest-polish/drive-tutorial-polish.mjs` |
| `ui-redesign/run-ui-redesign.sh` | `ui-redesign/drive-ui-redesign.mjs` |
| `view25d-assets/run-view25d-assets-linux.sh` | `view25d-assets/perf-view25d-assets.mjs`, `view25d-assets/drive-view25d-assets.mjs`, `view25d-slice/drive-view25d-slice.mjs` |
| `view25d-management-graphics/run-mg-linux.sh` | `view25d-management-graphics/drive-selection.mjs`, `view25d-management-graphics/drive-ui-controls.mjs`, `view25d-management-graphics/perf-mg.mjs`, `view25d-management-graphics/drive-mg.mjs` |
| `view25d-management-graphics/run-real-input-linux.sh` | `view25d-management-graphics/real-input-xdotool.mjs` |
| `view25d-slice/run-view25d-slice-edge.sh` | `view25d-slice/drive-view25d-slice.mjs` |
| `view25d-slice/run-view25d-slice-linux.sh` | `view25d-slice/drive-view25d-slice.mjs` |

The remaining modules support the drivers as imports.

- `playtest-fixes-20261217/predicates.mjs`
- `shared/chromium-boot.mjs`
- `shared/direct-execute.mjs`
- `shared/intro-opening.mjs`
- `shared/species-browser.mjs`
- `shared/start-menu.mjs`
- `shared/starter-session.mjs`
- `shared/tutorial-opening.mjs`
- `shared/woodland-packs.mjs`
- `startup-perf/stand.mjs`
- `tutorial-flow-fix/harness.mjs`
- `view25d-assets/assert-tree-transform.mjs`
- `view25d-management-graphics/bidi-shim.mjs`
- `view25d-management-graphics/mg-cdp.mjs`
- `view25d-slice/surround-test-helpers.mjs`
- `view25d-slice/workshop-test-helpers.mjs`
- `wave4-followup/competition-rig.mjs`
