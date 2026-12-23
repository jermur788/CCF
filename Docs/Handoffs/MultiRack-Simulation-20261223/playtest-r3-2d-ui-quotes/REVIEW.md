# Independent review: playtest R3 2D UI, settings and forestry quotes

INTEGRATION DECISION: APPROVED

- **Commit reviewed:** `8238168b06aa0e0d2c95c90ccc00bb1367cab87e`
- **Base:** `824805ff75c5b3596425d32d7a94bce9d05b01fd`
- **Reviewer:** claudeAgent / claude-opus-5-6 / medium. I did not write the change.
- **Findings:** 0 BLOCKING, 5 NOTE

LAB = `Tools/MultiRackSitkaP1Lab`.

## What I ran

| Check | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --no-incremental` (SDK 8.0.133) | 0 warnings, 0 errors |
| `build/2d-gate/module-graph.mjs` | PASS, 53 modules, acyclic |
| `tests/playtest-r3-20261223/unit.test.mjs` | 16/16 |
| `CCF_ANGLE=gl node tests/playtest-r3-20261223/drive.mjs` | 86/86. Toast on screen 3.83 s and 3.85 s. It rewrote 6 screenshots; I restored the committed ones |
| `UnityBridge.Tests`, unmodified, BASE and HEAD | Both stop at "registered POST inventory" |
| `UnityBridge.Tests`, HEAD scratch copy with only that inventory line removed | Exit 0; live marking 1802 checks, 822 checks overall |
| 14 related node test files, BASE against HEAD | Same exit code and the same set of failing test names in every file |

The node files run on both commits were walk, flow-a, stages, wave3, encyclopedia, intro contract, playtest-fixes-20261217,
history-progress, stage1-polish, theme, chapter3, ladder, wave2-stand-inspection and wave4. Four of them fail on both commits,
with the same names: intro contract, playtest-fixes-20261217, stage1-polish and wave4.

### My own browser probes

Chromium, 1280x720, real server and bridge, stubbed desktop host. The scripts were kept outside the repository.

| Case | Observed |
|---|---|
| No desktop app | Opening shows pages 0, 1, 2 only. Esc on the briefing returns to the menu. The check says there are no marks, then Continue works. After a reload the check is offered again and the lesson moves on |
| Empty 3D walk; cancelled walk | Toast says no marks came back; a cancelled walk keeps its notice. The check explains it and Continue works |
| One mark undone before the check | 2 pins, and "One mark from the walk has been undone or changed since." |
| Restart after a check | Question, then briefing, then walk. No walk is registered before Begin. Pins are cleared and the check is offered again |
| Full Rack 1 flow, both walks, no seeded progress | Check (11 marks), first-half step, wrap-up with recap, second walk (8 marks), Overhead scan, draft review |
| Empty second walk | Stays on the walk step with the "Finish the second half" card, so the player can carry on |
| Older stored progress on `draft-review`, `rack2-thinning`, `walk-mark` | Each stays on its step. The briefing does not appear |
| Rack 2 selected when checking | The map returns to Rack 1 with all 3 pins in view |
| Three-quote bank served in place of the real file | Morozov first although listed second; 9 loads with no immediate repeat; a five-line quote still fits |
| WebGL2 unavailable | The check completes and the lesson moves on (see R-03) |

### Requirements

1. **Briefing timing:** met.
2. **Toast and Check my marks:** met. Continue replaces the button only after the check has run.
3. **Wrap-up, teaching copy, Overhead step, migration:** met.
4. **Setting:** met. Label and helper are exact, the default is ON and it persists. The value reaches the walk registration, the
   walk reply and `rack-snapshot`. The page sends it only to a server that announces `walkPreferences`. The
   `ccf-walk-rack-3d` message keys are unchanged and match the launcher's accepted list.
5. **Quotes:** met. I looked at all six committed screenshots at both sizes; the quote is legible.

The separate "2.5D Woodland Map intro" step is correctly absent.

**Changed assertions:** legitimate. They follow the new step, page split, copy, key icon, toast and additive bridge fields, and
stay as exact as before. The bridge tests also gained five bad-input cases and the OFF value.

## Findings

### R-01 NOTE: pins and check text go stale if a mark is removed after the check

`LAB/src/Ui/multi/tutorial/runner.js:473`. The pins and text are a snapshot taken when the button is pressed. Reproduce: return
R1-99 as a Crop Tree, choose Check my marks, then choose Remove Crop designation on R1-99. The pin still reads "R1-99 · Crop
Tree" and the card still lists it, until Continue. The woodland data is correct and the pins go with the step.

### R-02 NOTE: with browser storage blocked, turning auto-switch OFF has no effect

`LAB/src/Ui/multi/store.js:1389` and `LAB/src/Ui/multi/walk.js:428`. The switch shows OFF, but the walk reads storage again and
sends `true`. Reproduce: make `localStorage` throw, turn the switch off and start a walk. The code comment and HANDOFF.md section
4 both say a blocked save applies for that session; it does not. Normal storage works.

### R-03 NOTE: the check says "pinned on the map" when there is no map

`LAB/src/Ui/multi/tutorial/curriculum.js:158`. Without WebGL2 the page already shows its "WebGL2 is required" notice. The check
still says the marks are pinned, with 0 pins drawn. The player is not stuck.

### R-04 NOTE: many marks can crowd at 1280x720

`LAB/src/Ui/multi/main.js:4739`. With 11 marks checked in Overhead view, some labels overlap and the lowest pins sit behind the
bottom toolbar. The framing uses the whole map area, not the part clear of the panels. The normal three-mark return is clear.

### R-05 NOTE: older browser drivers are out of date

`LAB/tests/walk-rack/drive-flow-a.mjs`, and probably other drivers that step through the opening, expect the earlier page or
receipt flow. HANDOFF.md discloses three groups. Update them before relying on them as a gate.

## Not tested

- Unity, the Windows desktop app and WebView2, and a real screen reader.
- Reduced motion was read in code only.
- Loading a saved game between a walk and the check. The session check that covers it was read and unit-tested, not driven.
- `Phase1.Save.Tests`, `selftest.sh` and the full Calibration suites, skipped as instructed.
- The remaining related node tests from the builder's list, and the Playwright drivers.

## Protected paths and rules

- Every changed file is inside the fence. Nothing changed in `src/Core/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`,
  `Tools/CcfUnifiedLauncher/**` or the Calibration Workbench.
- No owner name or absolute home/media path in the added lines or commit messages. New player text uses "rack".
- All four commits carry an `Executed-By` trailer.
- No Unity launch, and no protected port used. This review commits only this file.
