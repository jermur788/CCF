# Test suite tidy: build handoff

Date: 2026-12-27. Branch: `chore/2d-stale-test-suite-tidy-20261227`, from `946e48d0f`.
Tested code commit: `e947265b2`. The only commit after it updates this file. The browser scripts were last run at `942b43925`;
neither they nor their shared helpers have changed since.

This is a test-only change. Nothing under `src/`, `build/` or any other product folder was edited. All paths below are under
`Tools/MultiRackSitkaP1Lab/`, and test paths are under its `tests/` folder, unless they say otherwise.

## Result

| Group | Before | After |
|---|---|---|
| Unit files, `*.test.mjs` (59) | 47 pass, 12 fail | 58 pass, 1 fail (left red on purpose) |
| Older 2.5D files, `view25d-*/test-*.mjs` (44) | 28 pass, 16 fail | 44 pass |
| Browser scripts (5 scripts at 1280x720 and 1920x1080, 10 runs) | 0 pass, 10 fail | 10 pass |

The clean Release build of the solution had 0 warnings and 0 errors, and so did the UI and the save test's launcher host, which
are not in the solution file. `build/2d-gate/module-graph.mjs` passes. No C# changed, so the Core tests were not run.

## Left red: a product fault

**`encyclopedia/encyclopedia.test.mjs`, last section.** `src/Ui/multi/encyclopedia/links.js` still describes the old five-stage
course. Everything above that section passes; the section is last so that it hides nothing.

Eight "Why does this matter?" cards have no encyclopedia page. The reason is shown, but the button to read more is missing.

| Stage | Lesson | Cards that need a page |
|---|---|---|
| 1 | `01-reading-releasing` | `look-around`, `solo-one` |
| 2 | `s1-02-second-thinning` | `follow-up`, `review`, `execute` |
| 3 | `02-bringing-on-next-generation` | `gap` |
| 4 | `s1-04-expanding-light` | `structure`, `independent` |

Seven mappings name steps that no longer exist.

- `01-reading-releasing`: `stand-metrics`, `draft-review`, `historyOpen`, `overhead-scan`, `growthResponse`
- `02-bringing-on-next-generation`: `regen-lens`, `chapter2-complete`

To reproduce it, run `node tests/encyclopedia/encyclopedia.test.mjs` from the lab folder. The redesign's own audit asked for
this update (`../s1-unified-2d/AUDIT-ASTRA.md`), so I believe it was missed. The fix belongs in a product packet. Which page suits
each of the eight cards is a choice for the owner or that packet; the test does not suggest one. It only requires a real page
that Scenario 1 can open at that step. The test turns green when all eight have one and the seven old mappings are gone.

## Repair after independent review

The review returned NEEDS CHANGES. This round changed tests and this file only.

| Finding | Reproduced | Change |
|---|---|---|
| B1: the encyclopedia test read only Stages 1 and 3 | Yes. A partial fix to `links.js` passed with five links missing, and a complete fix failed because five live steps were called obsolete | Cards now come from the live course, by the runner's own rule, for every playable Scenario 1 stage. Mappings are compared with every lesson in the registry. The approved card table is pinned for all four stages, so a new stage or reason also fails |
| N1: the welcome test shared its expected baselines with the migrated progress | Yes, with the review's fault | The migration now gets its own copy, and the fault is caught |
| N2: the split fingerprint could not see marks moving in front of the stand | Yes, with the review's fault | The test now also checks that every mark comes after the whole stand. The digests are unchanged |

**Proof for B1, in a scratch copy.** Today's product fails naming exactly the eight cards and seven mappings above. A complete
fix turns the whole file green. Leaving out any one of the eight links, or leaving in any one of the seven old mappings, fails
and names only that one. A page that does not exist, a page hidden in Scenario 1, or a page not yet open at that step also fails.
The pages in this proof were stand-ins, not suggestions.

**The same weakness elsewhere.** I checked every repaired file for hand-kept lists that cover only part of the course. Three had
one. Each now reads all lessons, and each caught a fault placed in a Stage 3 card.

- `playtest-fixes-20261217/playtest-fixes`: "no card names a panel title that is gone" read only Stages 1 and 2.
- `playtest-ch1-ch2-fixes/fixes`: the cards that point at History were read only from Stage 4.
- `wave4-cleanup/wave4-cleanup`: "each Execute step" was a list of three. There are six. This list was older than this branch.

The other repaired files either read the whole course already or say that they cover a single stage.

## Why the tests had gone stale

| Code | Intended product change | Evidence |
|---|---|---|
| A | Scenario 1 became one four-stage course. The welcome, readouts, "Check my marks", overhead-scan, draft-review and growth-response cards were removed, and so was Stage 5 | `0fa08e261`, `bdcbca8fa`, `c3bccb122`, `89771ac87`, `b1d900664`, `0a10119a2`; `../s1-unified-2d/UNIFIED-SCRIPT-AND-PICK.md` |
| B | Suggestion rings are softer, and 3D walks are tied to named visits | `590909aa8`; the same script, line 42 and lines 154-166 |
| C | Overhead keeps the ground at the centre of the view | `2198d73bb`, `5731d8c9e`; `../s1-2d-playtest-fixes2/IMPLEMENTATION-AND-VERIFICATION.md`, item 2 |
| D | Tab falls back to marked Crop Trees | `67f9a2fd7`; the same handoff |
| E | The tree panel heading is the short label, such as "R1-2" | `89771ac87` |
| F | Living Sitka, oak and beech are drawn from new display forms. The older trees remain as the fallback | `f804f1f7d`, `a3a8c6046`, `98f5338cc`, `29f5540b0`, `4ecdb15a8`, `d6a0a4052` |
| G | Faster opening: the Sitka stand-in is requested only if the display forms fail | `23a2db436`, `36dc926f2`, `640301b2c`, `8d3660525` |
| H | The stand and its marks have separate scene keys, so changing a mark does not rebuild the stand | `7f09fad70` |
| I | New extraction-rack and snag-marker overlays, thin rings and a brighter Habitat ring | `0dfed05b4`, `d829789fd`, `218fdadfc`, `9a3b8cf9f` |

## Each repaired file

"Fault caught" is a product fault put into a scratch copy, where the repaired test then failed.

### Unit files

| File | Cause | What it asserts now | Fault caught |
|---|---|---|---|
| `b11-playtest-fixes-20261218/controls` | A, D | When candidates run out, Tab goes to this rack's living marked trees, in both directions. The stages are exactly 1 to 4 | Tab fallback removed |
| `encyclopedia/encyclopedia` | A | In all four stages the explained cards are exactly the approved table, with the approved copy and unlock rules. Its last section is red, see above | A card pointed at the wrong page. This failed a different assertion from the red one. See also the repair section |
| `map-welcome-intro/map-welcome` | A | There are 15 Stage 1 steps and no welcome copy. Old saves lose only the welcome flag | Old welcome flag kept; saved baseline years changed |
| `playtest-ch1-ch2-fixes/fixes` | A | The approved wording, and which cards show map overlays | A Habitat card no longer points at Overlays; a History cue on a Stage 3 card |
| `playtest-fixes-20261217/playtest-fixes` | A | Restart clears every Scenario 1 record, including the retired Stage 5. No card in any lesson names the old panel title | Restart left the Stage 5 record; old panel title on a Stage 3 card |
| `playtest-tidy/tutorial-restart` | A | Only a first start of Stage 1 resets the camera | Every first start of a stage reset the camera |
| `s1-final-behaviour/history-progress` | A | Year 4 closes Stage 1, and progress saved on a removed card is recovered | Old History card not recovered |
| `tutorial-planting/chapter2` | A | Planting, shelter and fell checks in the new Stage 3, plus three new live cases. The old whole-woodland rules are tested on a fixture lesson | A shelter counted at any point; planting counted while still a draft |
| `tutorial-stage1-ladder/ladder` | A | Old drafts resume at `thinning-execute`. The first thinning needs real felling in both racks | One thinned rack was enough |
| `wave2-stand-inspection/wave2-stand-inspection` | B | Suggestions are softer than committed marks and keep the approved colours | Suggestion rings at full strength |
| `wave3-stage1-tutorial/wave3` | A | The card order and approved wording. One case needs an outside SVG and is skipped, as before | Lesson wording changed |
| `wave4-cleanup/wave4-cleanup` | D | The key help matches the Tab behaviour; F6 order is unchanged | The F6 sentence dropped from the key help; Execute dropped from a Stage 3 card |

### Older 2.5D files

Nine of these files, and the fingerprint test, now import `shared/fallback-tree-forms.mjs`. It makes the three display-form packs
fail to load, so the fallback trees these files were written for are really drawn. Their measurements are unchanged. The living
display forms have their own tests, which already passed: `test-forms-node`, `test-selection-golden` and `test-broadleaf-forms`.

| File | Cause | What it asserts now | Fault caught |
|---|---|---|---|
| `view25d-assets/test-asset-geometry`; `view25d-slice/test-oak-sitka-joints`, `test-realistic-trees`, `test-scots-pine-assets` | F | The same assertions, on the fallback trees | Trunks drawn at the wrong size |
| `view25d-slice/test-beech-pass5`, `test-oak-pass5` | F, G | As above, and the fallback is used only without a display form | Trunks drawn at the wrong size |
| `view25d-slice/test-sitka-pass7` | F, G | As above. The stand-in's four images are requested once, only after the forms fail, and the stand waits for them | Stand-in requested too early; stand-in never requested; wrong trunk size |
| `view25d-slice/test-species-geometry` | F | The same assertions: crown radius, base and height are exact | Crowns drawn 2% too wide |
| `view25d-slice/test-scots-pine-picking` | F | The same assertions: a click on visible pine bark selects that pine | Visible tree meshes removed from the clickable list |
| `view25d-slice/test-scots-pine-adapter-readiness` | F, G | The exact 34 first images, no stand-in, and nothing drawn until all are ready | Stand-in requested too early |
| `view25d-slice/test-light-overlay` | H | The real key function: light or stand data rebuilds the stand, and a mark alone does not | Light overlay left out of the key |
| `view25d-slice/test-camera-controls` | The hover label now checks what is under the pointer (`764f2c0b1`) | The same assertions. Only the mock document gained `elementFromPoint` | Left and right mouse drag swapped; a glide continuing behind an open dialog |
| `view25d-management-graphics/test-mg-units` | C | Overhead keeps the zoom and the ground at the centre, or moves to the inspected tree | Overhead recentred on the stand |
| `view25d-sitka-variations/test-fallback-fingerprint` | F, H, I | Two digests per scene, one for the stand and one for the marks, and the marks come after the stand. See below | Wrong trunk size (stand); suggestion rings at full strength (marks); marks placed before the stand |
| `view25d-tidy/test-overlay-seam` | H, I | Exactly three overlays in order, and every rack and snag state, including none, has its own key | An overlay dropped; a staged rack left out of the key |
| `view25d-tidy/test-scene-material-guard` | I | After teardown only the path and road objects are missing | Material created after teardown; materials leaked with each build |

**The new digests were not copied from today's output without a check.** The stand digests were calculated on the file's original
base, `cfbb8279`, and today's fallback stand matches them exactly. The marks did change. I compared them with that base object by
object, and commits `218fdadfc`, `9a3b8cf9f`, `590909aa8`, `7f09fad70`, `0dfed05b4` and `d829789fd` account for every
difference. The test accepts a lab folder as an optional argument, so a reviewer can run the stand part against the old commit.

### Browser scripts

| File | Cause | What it asserts now | Fault caught |
|---|---|---|---|
| `perf-p1p2-20261226/browser-acceptance` | E | The heading is the clicked tree's rack and number, "R1-2" | Heading put back to "2" |
| `s1-tutorial-reshuffle-20261225/drive-reshuffle`, `rings` only | C | The same ring checks. It now presses the card's own button to bring R1-122 into view | Habitat ring drawn dashed |
| `walk-rack/drive-walk` | A, B | An ordinary walk carries no lesson. With an approved plan the player is offered exactly "Back to the Woodland Map" and "Walk without marking", and nothing is sent until they choose | Lesson flag sent with an ordinary walk |
| `walk-rack/drive-flow-a` | A, B | All of Stage 1, with and without the desktop bridge, including the look-only Rack 2 visit, up to the start of Stage 2 | Marking allowed on the look-only visit |
| `walk-rack/drive-walk-focus` | A | The same nine focus checks. The reload during the opening walk now follows a Restart | Focus sent to the wrong place after that walk |

`shared/opening-flow.mjs` gained one function, `passFirstCard`, and a changed comment. Its existing functions are unchanged.

## Retired sections

No whole file was retired. I confirmed that each feature below is gone from the course before removing its checks.

| Retired from | What it covered | What covers the area now |
|---|---|---|
| `map-welcome-intro/map-welcome` | Copy on the map welcome card | Its test that no welcome copy remains; `drive-flow-a` starts on the first card |
| `walk-rack/drive-flow-a`, `drive-walk`, `drive-walk-focus` | The map welcome before Step 1 | `passFirstCard` checks that no welcome appears |
| `walk-rack/drive-flow-a` | Readouts card: the Average DBH and Basal Area explanation | Nothing in the course; the encyclopedia still has both pages |
| `walk-rack/drive-flow-a` | "Check my marks" card and its map pins | The opening marks and later cards in the same script |
| `walk-rack/drive-flow-a` | R1-99 example ring and the "R1-93 · #1 · coarse branching" line | Nothing. No step uses them now |
| `walk-rack/drive-flow-a` | Overhead-scan, draft-review and growth-response cards | The Rack overview, approved-plan dialog and Year 4 Review Snapshot in the same script |

## Other findings, not failures

- Some product code is no longer used by any lesson: the `releaseExample` guide in `tutorial/runner.js` and the whole-woodland
  planting check (`plantingCompletedSinceBaseline`).
- When the opening 3D walk returns several Crop Trees at once, "Then vs. Now" follows the first in the engine's list. In my run
  that was R1-69, not R1-99. The script only says to compare one of your Crop Trees, so I don't count it as a fault.
- No document states the first-start camera rule directly. I took it from the code change in `0fa08e261`.

- Ten mappings in `links.js` name real steps that no longer show a reason: Stage 1 `walk-mark` and `advance1`, Stage 3
  `review-plant-plan` and `advance-regen`, and all six controls steps. They do nothing today, and the test does not count them as
  faults.
- Encyclopedia unlock rules exist only for Stages 1 and 3. Every page is therefore open in Stage 2, including those that Stage 3
  is meant to introduce. A product packet could decide whether that is wanted.
- The twelve Scenario 2 reasons have no encyclopedia page either. The old test never covered them, and I found no document that
  asks for the links, so I only report it.

## What was not run

Three other browser scripts share code with the ones I repaired, so I ran each once at 1280x720. I did not edit them.

- `s1-save-continuity/drive-save-continuity`: 96 checks pass.
- `tutorial-s1-50yr/drive-50yr`: fails, as it did before. It imports the repaired opening from `drive-flow-a`, so it now gets
  from the first card to Year 4 instead of stopping at once. It then expects the tree panel's growth section to be open, but
  `78336c2de` made that section collapsible and closed. The script was written for the old five stages and needs its own update.
- `s1-continue-20261224/drive`: fails at load, as it did before. It imports the removed `STAGE_5`.

This was not a full browser pass. `drive-reshuffle` was run for `rings` only. Core tests, Windows and Unity were not run.
`drive-replay.mjs` needs recordings that are not on this machine. `drive-map-welcome.mjs` drives the removed welcome card. These
browser scripts and helpers were not run:

```text
birch-alder-part2-ui/drive-birch-alder-part2.mjs
calibration-ui/calibration-api.mjs
calibration-ui/drive-calibration.mjs
christmas-polish/capture.mjs
crown-ui/drive-crown-ui.mjs
custom-woodland-ui/drive-custom.mjs
extend-compare-20261225/drive-extend-compare.mjs
extend-treatment/edge-extend-treatment.mjs
floating-tutorial-ux/drive-floating-tutorial.mjs
fullscreen-layout-ui/drive-fullscreen-layout.mjs
inspect-stand-clarity/drive-branches.mjs
inspector-portraits/browser-check.mjs
inspector-portraits/contact-sheet.mjs
inspector-portraits/live-check.mjs
intro-scen1-order/drive-intro-scen1-order.mjs
intro-three-page/drive-title-light.mjs
intro-three-page/run-intro-race.mjs
intro-three-page/run-intro-three-page.mjs
jay-windstorms-part2-ui/drive-chromium.mjs
local-survey-upload/api.mjs
local-survey-upload/e2e.mjs
map-first-lenses-ui/drive-map-first-lenses.mjs
map-welcome-intro/drive-map-welcome.mjs
perf-2d-cold-load-20261226/cell-replies-browser.mjs
perf-2d-cold-load-20261226/cold-bench.mjs
perf-2d-cold-load-20261226/compare-geometry.mjs
perf-2d-cold-load-20261226/idle-models-browser.mjs
perf-2d-cold-load-20261226/late-species-browser.mjs
perf-2d-cold-load-20261226/new-woodland-camera-browser.mjs
perf-2d-cold-load-20261226/reopen-memory-browser.mjs
perf-2d-cold-load-20261226/stand-parity-browser.mjs
perf-2d-cold-load-20261226/stuck-label-browser.mjs
perf-p1p2-20261226/bench-25d.mjs
perf-p1p2-20261226/bench-server.mjs
perf-p1p2-20261226/browser-kit.mjs
perf-p1p2-20261226/late-replies.mjs
perf-p1p2-20261226/picture-states.mjs
phase1-save-ui/drive.mjs
phase1-time-history-ui/drive-step2.mjs
phase2b2a-economy-ui/drive-economy.mjs
phase2b2b-ui/drive-phase2b2b.mjs
playtest-camera-rack1-recovery/drive-playtest-fixes.mjs
playtest-controls-tutorial/drive-controls-tutorial.mjs
playtest-fixes-20261217/drive-playtest-fixes.mjs
polish-sweep-20261220/gpu-money-reread-measure.mjs
polish-sweep-20261220/veil-switch-measure.mjs
s0c-parity/drive-parity.mjs
s1-final-behaviour/drive-final-behaviour.mjs
s1-tutorial-pacing-20261225/drive-pacing.mjs
s1-tutorial-reshuffle-20261225/drive-replay.mjs
s2-playable-screen/drive-s2.mjs
scots-pine-part2-ui/drive-scots-pine-part2.mjs
screen-polish-ui/drive-screen-polish.mjs
stage1-playtest-polish/drive-stage1-polish.mjs
stage4-scenario2-ui/smoke-browser.mjs
startup-perf/hidden.mjs
startup-perf/measure.mjs
startup-perf/recovery.mjs
startup-perf/stalls.mjs
startup-perf/veil.mjs
terrain-contours-ui/drive-terrain-contours.mjs
thin-ground-rings/drive-thin-rings.mjs
trackb-tutorial-loader/drive-trackb.mjs
tutorial-flow-fix/drive-tutorial-flow.mjs
tutorial-flow-fix/harness.mjs
tutorial-part1-ui/drive-tutorial-part1.mjs
tutorial-playtest-polish/drive-tutorial-polish.mjs
tutorial-stage1-ladder/drive-stage1-ladder.mjs
ui-redesign/drive-ui-redesign.mjs
view25d-assets/drive-view25d-assets.mjs
view25d-assets/perf-view25d-assets.mjs
view25d-hedgerows/capture-hedgerows.mjs
view25d-management-graphics/drive-mg.mjs
view25d-management-graphics/drive-selection.mjs
view25d-management-graphics/drive-ui-controls.mjs
view25d-management-graphics/mg-cdp.mjs
view25d-management-graphics/perf-mg.mjs
view25d-management-graphics/real-input-xdotool.mjs
view25d-oak-beech-variations/drive-broadleaf-forms-browser.mjs
view25d-sitka-variations/drive-sitka-forms-browser.mjs
view25d-slice/capture-hedgerow-foundation.mjs
view25d-slice/drive-view25d-slice.mjs
wave1-controls-colours-workplan/drive-wave1.mjs
wave2-stand-inspection/drive-wave2.mjs
wave2a-panels/drive-wave2a.mjs
wave2b-wolf-tree-tags/drive-wave2b.mjs
wave4-cleanup/drive-wave4-cleanup.mjs
wave4-followup/drive-wave4-followup.mjs
wave4-stage1-fixes/drive-wave4.mjs
woodland-builder-parity-unlock/browser-check.mjs
```
