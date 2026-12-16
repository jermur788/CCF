# Wave 4 review cleanup and F-01 verification

**Builder result: the three product failures that blocked F-01 are fixed.** The owner decisions and F-02 through F-05 are done. On the final code every check the repair brief asked for passed. The full 22-driver matrix has not been repeated on that commit. Its last full run was one commit earlier and is listed separately below. Independent review and integration remain.

| Revision | Git object |
| --- | --- |
| Feature branch | `feat/multi-2d-wave4-review-cleanup-20261215` |
| Integration base, already merged in | `98efe0dba560b8877dffa379bf8f8d59de3811cb` |
| Previous pushed head, which recorded two failures | `660191178b31288a4bc811ceda1eaf7509249547` |
| Soil Moisture and storage-warning fixes | `b7574aa7a9b9550734b6c50a9848d77abace6380` |
| **Final code: competition-read fix** | `bc2a52bfed9581940a3027c63c17dcd957f3314b` |

The commit holding this handoff changes documentation only.

Evidence is on the Files volume under `CCF/Verification/MultiRack-Wave4Cleanup-20261215/builder/`:

- `claude-final/` holds every result measured on `bc2a52bf`.
- `codex-final/` holds every result measured on `b7574aa7`.
- `codex/` holds the earlier failing runs.

## Player-facing changes

- **Focus and navigation** — Tab and Shift+Tab cycle trees when the map owns focus. F6 and Shift+F6 move among the map, tutorial dock and visible inspector. Tab wraps inside a pane entered with F6. Collapsed panes and controls inside closed details are skipped. The browser keeps F6 when the app cannot handle it. Controls and keyboard help describe the bindings.
- **Direct execution and field tags** — Approval remains the confirmation. Execute applies an approved plan immediately in guided and Money On play. Step 6 shows timber classes A, B and the four C variants. There is no class D.
- **F-02** — The highlighted Apply Marks & Stage Removals action uses dark spruce text on butter. Both viewports measured 9.73:1 with text rgb(18, 48, 43) on rgb(242, 212, 114), above the 4.5:1 minimum.
- **F-03** — Lessons, help, alerts and encyclopedia wording match direct execution and tree cycling. Deep links use the 12-step Stage 1 sequence.
- **F-04** — Extend reads the latest source and targets when queued updates run. It coalesces synchronous replacements, refreshes stale previews and waits for player action after a refusal.
- **F-05** — The obsolete confirmation modal, state and handlers are gone from the multi-area page. `confirmationOf(view)` still supplies the current session, revisions, plan ID and execution key. The module remains in the graph. The single-area page keeps its own dialog.

## Product fixes that unblocked F-01

### Competition readings refused while orders were being queued (`bc2a52bf`)

**What went wrong.** Returning an approved plan to draft, and queueing a planting with its shelter or spot clear, each send several edits one after another. The page also asked for a competition reading after every reply. That request carried the plan revision the next edit was about to replace. When the edit reached the server first, the server correctly refused the reading with HTTP 409. In `codex-final/drivers/redesign-isolated-1280x720.log` this happened three times in one restore, at plan revisions 46, 56 and 59. The 1920×1080 run had the same overlap and passed by timing.

**The fix.** In `src/Ui/multi/api.js`, no competition reading is sent while an order queue is running. In `src/Ui/multi/commands.js`, both queues now ask for the reading once when they end:

| How the queue ends | Competition readings sent |
| --- | --- |
| Completed, refused part-way or stopped by the host | One, at the final revision |
| First order refused with nothing changed | None. The reading on screen is still current |
| Commands locked because a reply was lost | None until Re-read, which then sends one |
| A later planting reply exceeds the size limit (503) | On `bc2a52bf` a stale read can be refused and clear the target. The Wave 4 follow-up locks until Re-read, then sends one current reading |
| The new woodland frame could not be read | None until Re-read, which then sends one |

The last row changes the draft restore slightly. It used to send a reading there with a revision it already knew was old. The Fell batch, engine, server and driver gates are unchanged.

**Evidence.** The new test in `tests/wave4-cleanup/wave4-cleanup.test.mjs` runs the real page modules against a fake server that checks revisions. It covers both queues across 11 endings, plus the Fell batch. Against the `b7574aa7` source, 10 of the 11 queue cases fail (`regression-before.log`). A complete restore there sends five readings, four during the queue, and three are refused. All 12 cases pass on `bc2a52bf` (`units/tests_wave4-cleanup_wave4-cleanup.test.mjs.log`). In the browser, all four `ui-redesign` runs sent exactly one competition reading after the competitor tick, at the final revision, and it returned 200 (`trace.log`).

The two fixes below were made in `b7574aa7`. Their browser figures come from that commit, and their log names are relative to `codex-final/`. Their unit tests also pass on `bc2a52bf`.

### MG08-02 — Soil Moisture redraws on the switch itself

The map already filtered moisture cells when hidden. The cached scene could still contain the old mesh. Adding `state.moistureHidden` to the inputs of `nextMapSceneRevision` in `src/Ui/multi/main.js` makes the next frame use the correct geometry. Renderer code, graphics assets and simulation rules are unchanged.

To reproduce, use the two-rack Stream Corridor stand in `drive-mg.mjs`, open Overlays and toggle Soil Moisture off, then on. Leave the lens and selection alone. Both sizes began with 240 and 216 supplied cells. On render 15 the off switch reported `aria-pressed=false`, zero cells and zero moisture meshes. On render 16 it reported `true`, all 456 cells and one mesh. The separate lens-change check MG08-02b also passed.

The `drivers/mg-verified-{v}/mg-telemetry-{v}.json` files contain both states. Compare `08-moisture-off-{v}.png` with `08-moisture-on-{v}.png` in the same directories. The same central map crops that had zero changed pixels before the fix now show 145,476 of 1,093,500 pixels changed at 1920×1080 and 67,682 of 319,500 at 1280×720. See `moisture-pixels-final.log`.

### R06 — Learn keeps the temporary-progress warning after a failed save

A successful read previously cleared the error from a failed write. In `src/Ui/multi/tutorial/persistence.js` each operation now updates its own availability flag. Reading a valid, missing or malformed value cannot clear a failed write. A subsequent successful save clears the write failure. Blocked reads keep the warning active until reading works again. Progress keeps the existing key `ccf.multi.tutorial.v1`, schema version 1 and in-memory fallback. No game save format changed.

Tutorial Part 1 group 3 resets progress, stores malformed JSON, reloads and blocks writes to the tutorial key. Start Controls, advance to the lenses step and open Learn. At both sizes the lesson advanced in memory, the original value stayed untouched and Learn showed “Progress cannot be kept in this browser right now, so it lasts until you close the page.” It remained visible with both reads and writes denied. The game save hashes stayed unchanged. See `storage-controls.png` and the full `{v}-group3-storage-write-denied-{v}.png` and `{v}-group3-storage-denied-{v}.png` captures in the tutorial directories.

The original browser checks are unchanged from the synced starting commit. In `tests/wave4-cleanup/wave4-cleanup.test.mjs`, the new revision-input check and the simulated storage test both failed before the fixes and passed afterward (`regression-before.log`, `regression-after.log`). Recovery after successful writes and reads was exercised in the unit test. The browser cases check the warning and continued progress during denial.

## Checks on the final code (`bc2a52bf`)

Log names are relative to `claude-final/`.

| Gate | Result | Evidence |
| --- | --- | --- |
| Release and Debug builds | PASS, zero warnings and errors | `build-release.log`, `build-debug.log` |
| Module graph | PASS, 46 modules, acyclic, one module script | `module-graph.log` |
| JavaScript units | 68 of 68 files exited 0 | `unit-summary.txt`, `units/` |
| Opening contract | PASS | `intro-contract.log` |
| Multi-area smoke | PASS, 385 passed and zero failed | `smoke.log`, `smoke-exit.txt` |
| Git scope and reference | PASS, reference DLL unchanged | `scope.log` |

| Browser driver | Result | PASS lines | Log |
| --- | --- | --- | --- |
| `ui-redesign`, 1280×720, run 1 | PASS | 62 | `drivers/redesign-1280x720-run1.log` |
| `ui-redesign`, 1280×720, run 2 | PASS | 62 | `drivers/redesign-1280x720-run2.log` |
| `ui-redesign`, 1280×720, run 3 | PASS | 62 | `drivers/redesign-1280x720-run3.log` |
| `ui-redesign`, 1920×1080 | PASS | 62 | `drivers/redesign-1920x1080-run1.log` |
| `map-first-lenses-ui`, both sizes | PASS | 46 | `drivers/lenses.log` |
| `phase1-time-history-ui`, both sizes | PASS | 63 | `drivers/time-history.log` |
| `birch-alder-part2-ui`, both sizes | PASS | 50 | `drivers/birch-alder.log` |
| `phase2b2b-ui`, both sizes | PASS | 64 | `drivers/phase2b2b.log` |
| `tutorial-flow-fix`, both sizes | PASS | 72 | `drivers/tutorial-flow.log` |
| `wave4-stage1-fixes`, both sizes | PASS | 18 | `drivers/wave4-stage1.log` |
| `wave4-cleanup`, both sizes | PASS | 12 | `drivers/wave4-cleanup.log` |

The `ui-redesign` runs had the machine to themselves and ran one after another. Each recorded only the two deliberate 409s and two deliberate aborts. The other drivers also ran one at a time.

## Last full browser matrix (`b7574aa7`, not the final code)

Thirty-four of 35 invocations exited 0. The one failure is the race fixed in `bc2a52bf`. Labels are log stems under `codex-final/drivers/`.

| Driver | Size | Result | PASS / FAIL lines | Label |
| --- | --- | --- | --- | --- |
| `birch-alder-part2-ui` | both | PASS | 50 / 0 | `birch-verified` |
| `crown-ui` | both | PASS | 66 / 0 | `crown-verified` |
| `floating-tutorial-ux` | both | PASS | 104 / 0 | `floating-verified` |
| `fullscreen-layout-ui` | both | PASS | 17 / 0 | `fullscreen-verified` |
| `inspector-portraits` | 1920×1080 | PASS | 11 / 0 | `portrait-verified-1920x1080` |
| `inspector-portraits` | 1280×720 | PASS | 11 / 0 | `portrait-verified-1280x720` |
| `jay-windstorms-part2-ui` | both | PASS | 46 / 0 | `jay-check` |
| `map-first-lenses-ui` | both | PASS | 46 / 0 | `lenses-verified` |
| `phase1-save-ui` | both | PASS | 59 / 0 | `save-check` |
| `phase1-time-history-ui` | both | PASS | 63 / 0 | `time-check` |
| `phase2b2a-economy-ui` | both | PASS | 56 / 0 | `economy-verified` |
| `phase2b2a-economy-ui` | 1920×1080 | PASS | 28 / 0 | `economy-ma1-1920x1080` |
| `phase2b2a-economy-ui` | 1280×720 | PASS | 28 / 0 | `economy-ma1-1280x720` |
| `phase2b2b-ui` | both | PASS | 64 / 0 | `dispositions-check` |
| `s0c-parity` | 1920×1080 | PASS | 8 / 0 | `parity-verified-ma-1-1920x1080` |
| `s0c-parity` | 1280×720 | PASS | 8 / 0 | `parity-verified-ma-1-1280x720` |
| `s0c-parity` | 1920×1080 | PASS | 8 / 0 | `parity-verified-ma-1-mixed-1920x1080` |
| `s0c-parity` | 1280×720 | PASS | 8 / 0 | `parity-verified-ma-1-mixed-1280x720` |
| `scots-pine-part2-ui` | both | PASS | 60 / 0 | `pine-verified` |
| `tutorial-flow-fix` | both | PASS | 72 / 0 | `flow-rank` |
| `tutorial-part1-ui` | 1920×1080 | PASS | 147 / 0 | `tutorial-verified` |
| `tutorial-part1-ui` | 1280×720 | PASS | 147 / 0 | `tutorial-laptop` |
| `tutorial-stage1-ladder` | both | PASS | 30 / 0 | `ladder-verified` |
| `ui-redesign` | 1920×1080 | PASS | 62 / 0 | `redesign-isolated-1920x1080` |
| `ui-redesign` | 1280×720 | **FAIL** | 60 / 2 | `redesign-isolated-1280x720` |
| `view25d-assets` | 1920×1080 | PASS | 16 / 0 | `assets-check-1920x1080` |
| `view25d-assets` | 1280×720 | PASS | 16 / 0 | `assets-check-1280x720` |
| `view25d-management-graphics` | 1920×1080 | PASS | 47 / 0 | `mg-verified-1920x1080` |
| `view25d-management-graphics` | 1280×720 | PASS | 46 / 0 | `mg-verified-1280x720` |
| `view25d-slice` | 1920×1080 | PASS | 55 / 0 | `slice-verified-1920x1080` |
| `view25d-slice` | 1280×720 | PASS | 55 / 0 | `slice-verified-1280x720` |
| `wave2a-panels` | both | PASS | 24 / 0 | `wave2a` |
| `wave3-stage1-tutorial` | both | PASS | 80 / 0 | `wave3-verified` |
| `wave4-stage1-fixes` | both | PASS | 18 / 0 | `wave4-verified` |
| `wave4-cleanup` | both | PASS | 12 / 0 | `focused-verified` |

## What the repaired drivers check

The drivers launch Linux Chromium headlessly, use the current painted introduction and Starting Menu, and run against disposable servers and user data. The real stand uses WebGL2 and ANGLE GL. Chromium ran with its normal sandbox, including both Playwright drivers. The slice driver also exercises deliberately disabled WebGL and a lost graphics context. Restart scenarios reuse only their own save directory. The smoke script uses HTTP and a simulated DOM, so it has no browser viewport. The browser rows above cover both requested sizes.

- The 12-step tutorial drivers wait for current rival reports, candidate lists and plan projections. The first example search has its own reads. The flow driver waits for the example, uses a displayed rank, verifies the checkbox and matches the pending server tree ID. The redesign driver holds a real Year 16 timeline response until Year 17 is visible, then checks the stale response cannot overwrite the view or store.
- The drivers exercise visible controls including the Woodland and Regeneration lenses, Overlays, the rack minimap and Extend. For features gated by Demo 1 they check the boundary, create supported fixtures through the real server, and check the remaining inspector, history, plan and persistence paths. Gated controls remain unavailable to a Demo 1 player. Money Off keeps the server's FinancialLedger disclosure and hides finance in Demo 1. The economy driver matches the Money On slot list refusal (`SaveEconomyRequiresV3`) to the visible warning. Entering a valid slot name leaves Save disabled on the built-in stand. Save v3 success uses an eligible Forest Maker stand.
- Negative cases include stale and foreign fences, deliberate failed reads, empty-rack Extend, partial queues and financial refusals. The checks keep expected refusals separate from unexpected browser errors. The smoke script now creates its server log before polling startup and allows 30 seconds for the three sequential Plant, Shelter and duplicate Spot Clear replies. Both earlier orders must still be removable after the third is refused.
- The graphics units check all four asset species and three variants. Each has one live LOD0 model. Level 1 and 2 lookups must return that same object. The crown must have vertices and its nominal height must map to the requested tree height. Scots pine's nominal 20 m height is separate from the measured mature, dominant and suppressed foliage tips (20.609478, 20.297300 and 20.647964 m, tolerance 0.00001 m). The tests also cover workshop and fallback deadwood, picking, log orientation, dashed Crop and Habitat rings and the removal X.
- Slice D01 retains the under-40 limit for nonempty stand mesh batches. It checks all 1,344 living trees on five racks, a drawn surround with zero simulated trees, zero WebGL errors and at most 77 full-scene calls. The complete scene now includes the surrounding hedgerow banks. The 77-call reference comes from the wide view in the [16 December hedgerow banks Pass 2 handoff](../../MultiRack-Simulation-20261216/view25d-hedgerow-banks-pass2/BUILD-HANDOFF.md). This is a test threshold for the expanded scene. The earlier whole-frame limit of fewer than 40 calls predates the surround and would fail this scene. Both sizes measured 21 stand batches and 64 full-scene calls on `b7574aa7`. Frame timings are diagnostics on a shared host.

## Not tested and remaining risk

- **Full matrix on the final code:** the drivers listed only in the `b7574aa7` table were not rerun on `bc2a52bf`. The independent reviewer is due to rerun all 22.
- **Other reads during a queue:** while a queue runs, the open panel still asks for the plan projection and pruning quote, or the tree detail and tree history, after each reply. They follow the same pattern as the competition reading, and a stale plan projection is refused with 409. Every one returned 200 in the recorded restores (`trace.log`), so this is a possible race, not an observed failure. It was left alone as outside this repair.
- **Two external comparisons:** NOT RUN, because their source folders are not on this machine. They are the Cycle 4 saved payloads (`CWB_MATRIX_DIR`) and the Wave 1 Cut corners SVGs (`CCF_TUTORIAL_SVG`).
- **Unity:** not run. This is a 2D browser qualification only.

The roadmap stays at v1.75. The smoke floor stays at 363 passes. No new owner decision is needed.

## Reproduction

Run from `Tools/MultiRackSitkaP1Lab` on Linux. Copy `env.sh`, `gates.sh` and `browsers.sh` from `claude-final/` into a new folder outside Git and set `E` to it. Set `PLAYWRIGHT_MODULE` if Playwright is not in the default location that `env.sh` names.

```bash
bash "$E/gates.sh"     # builds, module graph, opening contract, 68 unit files
bash "$E/browsers.sh"  # ui-redesign alone, then smoke, then the seven changed-path drivers
```

`codex-final/reproduce.sh` has the exact arguments for the full matrix. It pins `b7574aa7`, so change its `code` value to `bc2a52bf` first.

## Exact file list

Complete feature change from `98efe0db` (`feature-files.tsv`). The final code commit changes only `api.js`, `commands.js` and `wave4-cleanup.test.mjs`.

```text
M  Docs/Handoffs/MultiRack-Simulation-20261116/2D_Simulator_Strategic_Roadmap.md
A  Docs/Handoffs/MultiRack-Simulation-20261215/wave4-review-cleanup/BUILD-HANDOFF.md
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/candidate-cycling.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/execute-confirm.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/encyclopedia/links.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/encyclopedia/topics.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/02-next-generation.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/03-timber-habitat.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/controls.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/persistence.js
M  Tools/MultiRackSitkaP1Lab/tests/birch-alder-part2-ui/drive-birch-alder-part2.mjs
M  Tools/MultiRackSitkaP1Lab/tests/crop-turntable/turntable.test.mjs
M  Tools/MultiRackSitkaP1Lab/tests/crown-ui/drive-crown-ui.mjs
M  Tools/MultiRackSitkaP1Lab/tests/demo1-builder/demo1-builder.test.mjs
M  Tools/MultiRackSitkaP1Lab/tests/encyclopedia/encyclopedia.test.mjs
M  Tools/MultiRackSitkaP1Lab/tests/extend-treatment/test-extend-preview-rings.mjs
M  Tools/MultiRackSitkaP1Lab/tests/floating-tutorial-ux/drive-floating-tutorial.mjs
M  Tools/MultiRackSitkaP1Lab/tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs
M  Tools/MultiRackSitkaP1Lab/tests/inspect-focus/inspect-focus.test.mjs
M  Tools/MultiRackSitkaP1Lab/tests/inspector-portraits/browser-check.mjs
M  Tools/MultiRackSitkaP1Lab/tests/jay-windstorms-part2-ui/drive-chromium.mjs
M  Tools/MultiRackSitkaP1Lab/tests/map-first-lenses-ui/drive-map-first-lenses.mjs
M  Tools/MultiRackSitkaP1Lab/tests/phase1-save-ui/drive.mjs
M  Tools/MultiRackSitkaP1Lab/tests/phase1-time-history-ui/drive-step2.mjs
M  Tools/MultiRackSitkaP1Lab/tests/phase2b2a-economy-ui/drive-economy.mjs
M  Tools/MultiRackSitkaP1Lab/tests/phase2b2b-ui/drive-phase2b2b.mjs
M  Tools/MultiRackSitkaP1Lab/tests/playtest-ch1-ch2-fixes/fixes.test.mjs
M  Tools/MultiRackSitkaP1Lab/tests/s0c-parity/drive-parity.mjs
M  Tools/MultiRackSitkaP1Lab/tests/scots-pine-part2-ui/drive-scots-pine-part2.mjs
A  Tools/MultiRackSitkaP1Lab/tests/shared/chromium-boot.mjs
A  Tools/MultiRackSitkaP1Lab/tests/shared/direct-execute.mjs
A  Tools/MultiRackSitkaP1Lab/tests/shared/species-browser.mjs
M  Tools/MultiRackSitkaP1Lab/tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs
M  Tools/MultiRackSitkaP1Lab/tests/tutorial-ch3/chapter3.test.mjs
M  Tools/MultiRackSitkaP1Lab/tests/tutorial-flow-fix/drive-tutorial-flow.mjs
M  Tools/MultiRackSitkaP1Lab/tests/tutorial-part1-ui/drive-tutorial-part1.mjs
M  Tools/MultiRackSitkaP1Lab/tests/tutorial-stage1-ladder/drive-stage1-ladder.mjs
M  Tools/MultiRackSitkaP1Lab/tests/ui-redesign/drive-ui-redesign.mjs
M  Tools/MultiRackSitkaP1Lab/tests/ui-smoke-multiarea.sh
M  Tools/MultiRackSitkaP1Lab/tests/view25d-assets/drive-view25d-assets.mjs
M  Tools/MultiRackSitkaP1Lab/tests/view25d-assets/test-asset-geometry.mjs
M  Tools/MultiRackSitkaP1Lab/tests/view25d-assets/test-asset-log-orientation.mjs
M  Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-mg.mjs
M  Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/mg-cdp.mjs
M  Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/test-mg-units.mjs
M  Tools/MultiRackSitkaP1Lab/tests/view25d-slice/drive-view25d-slice.mjs
M  Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-intro-opening-helper.mjs
M  Tools/MultiRackSitkaP1Lab/tests/view25d-tidy/test-overlay-seam.mjs
M  Tools/MultiRackSitkaP1Lab/tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs
M  Tools/MultiRackSitkaP1Lab/tests/wave2a-panels/drive-wave2a.mjs
M  Tools/MultiRackSitkaP1Lab/tests/wave3-stage1-tutorial/drive-wave3.mjs
A  Tools/MultiRackSitkaP1Lab/tests/wave4-cleanup/drive-wave4-cleanup.mjs
A  Tools/MultiRackSitkaP1Lab/tests/wave4-cleanup/wave4-cleanup.test.mjs
M  Tools/MultiRackSitkaP1Lab/tests/wave4-stage1-fixes/drive-wave4.mjs
M  Tools/MultiRackSitkaP1Lab/tests/wave4-stage1-fixes/wave4.test.mjs
M  Tools/MultiRackSitkaP1Lab/tests/woodland-builder-parity-unlock/unlock-parity.test.mjs
```
