# Scenario 1 Work Plan and Step 8

Local branch `feat/multi-2d-s1-workplan-and-step8-icons-20261229`, based on `origin/integration/2d-sim` at `6f9834c33ae393b27e1016665f3c3485dbff3838`. No push or integration. Paths below use `Tools/MultiRackSitkaP1Lab` as the lab and `src/Ui/multi` as the UI root.

## References captured before editing

The proof directory is `~/ccf-scratch/2d-workplan-step8-proof-20261229/`. Raw headless screenshots are retained there with the labelled comparisons.

- `ref-workplan.png` combines native panel captures from `~/ccf-scratch/2d-design-mockups-20261228/2-work-plan-inspect.html?v=a2`, plus `&mode=long` and `&mode=later`. See the adjacent `review-notes.txt`. A2 has no approved-state drawing. The approved layout extends its two equal draft buttons with Edit plan and Cancel approved plan, followed by full-width Execute.
- `ref-step8-icons.png` combines the shared encyclopedia with Scenario 2 loaded (`encyclopedia/panel.js:147–150`, topic `stem-form-icons`) and the Stage 1 Mark and Habitat cards (`tutorial/lessons/01-reading-releasing.js:67–70`, `tutorial/runner.js:1060–1083,1207`). There is no Scenario 2 lesson using this key. `map/map-key.js:66–107` supplies FIELD_ICONS and fieldIcon. The new Step 8 rows at lesson lines 78–86 and runner lines 1218–1223 use fieldIcon regardless of selection. The step ID, prompt, Continue and Tree guidance are unchanged.

## Implementation and removals

- `multi.html` and `multi.css` keep the existing tab-specific sizing. Work Plan alone uses 414 px at 1920 and 376 px at 1280. The independent inset leaves room for the Tree portrait and the other tabs. Counts and basal area stay above the scroll region. Orders open by default. The prune row and commitment bar stay below it.
- Removed the four numbered stage-dot spans, visual stepper and connector styling. Kept the stage IDs, labels and current step for assistive technology. Replaced the old summary definition list, single Fell tile and combined basal sentence with a swatch strip and three tiles. The separate money grid precedes orders. Removed the pending-state box and duplicate ecology note, approved shared-plan sentence, repeated single-rack subheading, old batch paragraph layout, button label wrapper and long footer note. The prune summary expands for exclusions and guidance. Totals and live status remain available to screen readers.
- Replaced the six-column pending row with a symbol, tree and form, action and diameter, Details and Remove. Dropped the repeated rack cell. Removed obsolete stepper, stage, plan-state, auto-fit rack grid, old metric grids, collapsed-summary box, six-column row, table-to-card positioning, hidden executor, remove-cross sizing, flex action bar, approved body reordering and their laptop overrides. Replaced the previous Work Plan width clamp. Kept the approved disclosures and their underlying tables.
- `panels/work-plan.js` uses currentReport, fieldTagData, fieldTag, fieldIcon and existing projection, reduction and threshold formatting. No new forestry, volume or money calculation. Quick-Mark, walk changes, rack cutting, destination and executor controls, quote details, comparison, salvage, planting, clearing, warnings, help and receipt retain their live controls. The full approval and execution names remain accessible. `api.js` keeps the now-visible Execute disabled in draft across command refreshes.
- A2 differences include the live header tabs, help and secondary controls, the real Crop Tree eligibility reading with exclusions in the disclosure, native scrolling without A2's custom visible-range counter, and recorded stem form (coarse branching instead of the illustrative Wolf label). Details stays inline. No mockup Inspect redesign, clickable retained-tree counts, Tree symbols dialog, frozen reference ranks or gallery navigation. The current rack's existing recovery graphic is available after a cut. Results retains the live history view without the extra intermediate-year tiles or Year 0 draft link. The proof woodland has three Crop Trees because the driver completes the actual lesson objectives.

## Verification

The initial committed driver run passed at both sizes. The Release build had 0 warnings and 0 errors, the graph passed with 63 modules and the focused Node run passed 97 tests in 11 files. After reviewing the 720p crop, the single-rack heading was combined and the driver gained a four-row fit assertion. The final rerun is recorded against HEAD in the delivery report and the proof directory (`driver.log`, `unit.log`, `bounds.json`).

Run from the lab with SDK 8.0.133, Node 24.22.1, PLAYWRIGHT_MODULE pointing to the installed Playwright module, CHROMIUM pointing to headless Chromium, CCF_ANGLE=gl and TMPDIR=/tmp.

- `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release`
- `node build/2d-gate/module-graph.mjs`
- `timeout 180s node tests/s1-workplan-step8-20261229/drive.mjs`
- `node --test --test-reporter=spec tests/{wave1-controls-colours-workplan/controls,wave2a-panels/panels,wave4-followup/reads,wave4-stage1-fixes/wave4,quick-mark/quick-mark-ui,extend-compare-20261225/extend-compare,extend-treatment/rack-overview,s1-tutorial-reshuffle-20261225/reshuffle,polish-sweep-20261220/approve-label,playtest-ch1-ch2-fixes/fixes,demo1-builder/demo1-builder}.test.mjs`

The driver checks the real tutorial through Step 8, seven icons after a selection change, Continue, shared tabs, four and twelve orders, scrolling, Details, Remove, approval, editing with order IDs preserved, reapproval and cancellation. The two updated source assertions cover summary structure and projection formatting, and the approval accessible name. The proof pairs are 01/02 for Work Plan and 03/04 for Step 8. The 720p images are full viewport captures.

No execution, year advance, money-on browser journey, Scenario 2 sweep, full playthrough, save suite, Unity, selftest.sh or 2d-gate.sh. The pre-edit Scenario 2 visit was for the encyclopedia reference only. Other order kinds, recovery after a cut, missing readings, save warnings and the 3D walk were not exercised in this browser run.
