# Review: CCF Multi 2D Wave 4 review cleanup

- **Reviewed head:** `c783400241092047bef5c9daf9ab864793dbf59c` (tested code `bc2a52bfed9581940a3027c63c17dcd957f3314b`, base `98efe0dba560b8877dffa379bf8f8d59de3811cb`)
- **Reviewer:** Anthropic, Claude Opus 5.5 (`claude-opus-5-5`)
- **Date:** 2026-12-16
- **Independence:** the reviewer is the same model as some of the builders, working in a separate context. The owner chose this route because Codex could not connect and Neon was out of quota. This is not a cross-model review.

## Result

Approved, with no blocker or major finding. All eight criteria pass.

Two of the 22 legacy drivers did not finish cleanly the first time. `phase2b2b-ui` failed one check at 1280x720, and `fullscreen-layout-ui` passed every gate but never exited. Each then passed three times out of three when run alone. F-01 and F-02 explain both.

## Acceptance criteria

| # | Criterion | Result | What was checked |
| --- | --- | --- | --- |
| 1 | Guardrails | PASS | No path changed under `Assets/`, `src/Core`, `src/Ui/wwwroot` or `.p0ref`. No simulation or save-format change in the diff. `multi.html` is unchanged, with 0 inline styles and 1 script. Added text has no personal names or host paths, and added player copy says "racks". |
| 2 | Owner decisions | PASS | Execute runs directly with no modal (`cleanup`, `wave4`, `redesign`). Tab stays on trees while the map has focus. F6 and Shift+F6 cycle map, card and inspector, and skip a collapsed inspector. The stem key has A, B and the C variants, with no D. |
| 3 | F-02 contrast | PASS | 9.73:1 at both sizes, `rgb(18, 48, 43)` on `rgb(242, 212, 114)`. Also checked by eye at 1280x720. |
| 4 | F-03 copy | PASS | Text search found no "Execute and confirm", confirm-dialog or Tab-to-advance copy. |
| 5 | F-04 Extend refresh | PASS | Three opens, a source switch and back, and a same-task replacement each sent 2 requests, and the latest source won. One recoverable gap is finding F-03 below. |
| 6 | F-05 dead code | PASS | No dialog references remain. A stale plan is refused. A double-click sent one request and executed once. |
| 7 | F-01 smoke and drivers | PASS, with reruns | Smoke 385 passed, 0 failed. 41 of 44 pairs passed first time; three needed the solo reruns described above. |
| 8 | Three product fixes | PASS | **Moisture:** off gives 0 cells and 0 meshes, on restores 456 cells and 1 mesh, at both sizes; the screenshots differ as expected. **Learn warning:** shown with writes blocked, and with reads and writes blocked. **Competition:** no read during a queue and one afterwards. |

## Commands and results

Run from `Tools/MultiRackSitkaP1Lab` with `NODE_OPTIONS=--no-warnings CCF_ANGLE=gl`, .NET SDK 8.0.133, Node 26.15.0 and Chromium 156. At most three drivers ran at once, and `ui-redesign` ran alone.

| Command | Result |
| --- | --- |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | exit 0, 0 warnings, 0 errors |
| The same build with `-c Debug` | exit 0 |
| `node build/2d-gate/module-graph.mjs` | PASS: 46 modules, acyclic, 1 module script |
| `node tests/intro-three-page/check-intro-contract.mjs` | exit 0 |
| Every `*.test.mjs` and `test-*.mjs` file | 68 of 68 exit 0 |
| `tests/ui-smoke-multiarea.sh` | 385 passed, 0 failed |
| `tests/wave4-stage1-fixes/drive-wave4.mjs`, both sizes | exit 0, 9 checks per size |
| `tests/wave4-cleanup/drive-wave4-cleanup.mjs`, both sizes | exit 0, 6 checks per size |
| 22 legacy drivers, both sizes | see the table below |
| The head queue regression test against `b7574aa7` source | 10 of 11 queue cases fail there and all pass on head, as the handoff says |

Logs, exact driver commands, screenshots and probes are in `/media/jer/Files/CCF/Verification/MultiRack-Wave4Cleanup-20261215/reviewer/`. `runs.tsv` records every run's start, end and exit code.

## The 44 driver and size pairs

| # | Driver (under `tests/`) | Size | Result | Run | Note |
| --- | --- | --- | --- | --- | --- |
| 1 | `birch-alder-part2-ui/drive-birch-alder-part2.mjs` | 1920x1080 | PASS | `birch` |  |
| 2 | `birch-alder-part2-ui/drive-birch-alder-part2.mjs` | 1280x720 | PASS | `birch` |  |
| 3 | `crown-ui/drive-crown-ui.mjs` | 1920x1080 | PASS | `crown` |  |
| 4 | `crown-ui/drive-crown-ui.mjs` | 1280x720 | PASS | `crown` |  |
| 5 | `floating-tutorial-ux/drive-floating-tutorial.mjs` | 1920x1080 | PASS | `floating` |  |
| 6 | `floating-tutorial-ux/drive-floating-tutorial.mjs` | 1280x720 | PASS | `floating` |  |
| 7 | `fullscreen-layout-ui/drive-fullscreen-layout.mjs` | 1920x1080 | PASS on rerun | `fullscreen` | First run: every gate passed, then the driver hung while closing the browser (F-02). Alone: 3 of 3 passed |
| 8 | `fullscreen-layout-ui/drive-fullscreen-layout.mjs` | 1280x720 | PASS on rerun | `fullscreen` | First run: every gate passed, then the driver hung while closing the browser (F-02). Alone: 3 of 3 passed |
| 9 | `inspector-portraits/browser-check.mjs` | 1920x1080 | PASS | `portrait-1920x1080` |  |
| 10 | `inspector-portraits/browser-check.mjs` | 1280x720 | PASS | `portrait-1280x720` |  |
| 11 | `jay-windstorms-part2-ui/drive-chromium.mjs` | 1920x1080 | PASS | `jay` |  |
| 12 | `jay-windstorms-part2-ui/drive-chromium.mjs` | 1280x720 | PASS | `jay` |  |
| 13 | `map-first-lenses-ui/drive-map-first-lenses.mjs` | 1920x1080 | PASS | `lenses` |  |
| 14 | `map-first-lenses-ui/drive-map-first-lenses.mjs` | 1280x720 | PASS | `lenses` |  |
| 15 | `phase1-save-ui/drive.mjs` | 1920x1080 | PASS | `save` |  |
| 16 | `phase1-save-ui/drive.mjs` | 1280x720 | PASS | `save` |  |
| 17 | `phase1-time-history-ui/drive-step2.mjs` | 1920x1080 | PASS | `time` |  |
| 18 | `phase1-time-history-ui/drive-step2.mjs` | 1280x720 | PASS | `time` |  |
| 19 | `phase2b2a-economy-ui/drive-economy.mjs` | 1920x1080 | PASS | `economy`, `economy-ma1-1920x1080` |  |
| 20 | `phase2b2a-economy-ui/drive-economy.mjs` | 1280x720 | PASS | `economy`, `economy-ma1-1280x720` |  |
| 21 | `phase2b2b-ui/drive-phase2b2b.mjs` | 1920x1080 | PASS | `phase2b2b` | All checks passed in the first run (its exit 1 came from the other size) and in 3 of 3 alone |
| 22 | `phase2b2b-ui/drive-phase2b2b.mjs` | 1280x720 | PASS on rerun | `phase2b2b` | First run: save phase 56 passed, 1 failed (F-01), load phase not reached. Alone: 3 of 3 passed |
| 23 | `s0c-parity/drive-parity.mjs` | 1920x1080 | PASS | `parity-ma-1-1920x1080`, `parity-ma-1-mixed-1920x1080` |  |
| 24 | `s0c-parity/drive-parity.mjs` | 1280x720 | PASS | `parity-ma-1-1280x720`, `parity-ma-1-mixed-1280x720` |  |
| 25 | `scots-pine-part2-ui/drive-scots-pine-part2.mjs` | 1920x1080 | PASS | `pine` |  |
| 26 | `scots-pine-part2-ui/drive-scots-pine-part2.mjs` | 1280x720 | PASS | `pine` |  |
| 27 | `tutorial-flow-fix/drive-tutorial-flow.mjs` | 1920x1080 | PASS | `flow` |  |
| 28 | `tutorial-flow-fix/drive-tutorial-flow.mjs` | 1280x720 | PASS | `flow` |  |
| 29 | `tutorial-part1-ui/drive-tutorial-part1.mjs` | 1920x1080 | PASS | `tutorial1-1920x1080` |  |
| 30 | `tutorial-part1-ui/drive-tutorial-part1.mjs` | 1280x720 | PASS | `tutorial1-1280x720` |  |
| 31 | `tutorial-stage1-ladder/drive-stage1-ladder.mjs` | 1920x1080 | PASS | `ladder` |  |
| 32 | `tutorial-stage1-ladder/drive-stage1-ladder.mjs` | 1280x720 | PASS | `ladder` |  |
| 33 | `ui-redesign/drive-ui-redesign.mjs` | 1920x1080 | PASS | `redesign-1920x1080` | Run alone, as required |
| 34 | `ui-redesign/drive-ui-redesign.mjs` | 1280x720 | PASS | `redesign-1280x720` | Run alone, as required |
| 35 | `view25d-assets/drive-view25d-assets.mjs` | 1920x1080 | PASS | `assets-1920x1080` |  |
| 36 | `view25d-assets/drive-view25d-assets.mjs` | 1280x720 | PASS | `assets-1280x720` |  |
| 37 | `view25d-management-graphics/drive-mg.mjs` | 1920x1080 | PASS | `mg-1920x1080` |  |
| 38 | `view25d-management-graphics/drive-mg.mjs` | 1280x720 | PASS | `mg-1280x720` |  |
| 39 | `view25d-slice/drive-view25d-slice.mjs` | 1920x1080 | PASS | `slice-1920x1080` |  |
| 40 | `view25d-slice/drive-view25d-slice.mjs` | 1280x720 | PASS | `slice-1280x720` |  |
| 41 | `wave2a-panels/drive-wave2a.mjs` | 1920x1080 | PASS | `wave2a` |  |
| 42 | `wave2a-panels/drive-wave2a.mjs` | 1280x720 | PASS | `wave2a` |  |
| 43 | `wave3-stage1-tutorial/drive-wave3.mjs` | 1920x1080 | PASS | `wave3` |  |
| 44 | `wave3-stage1-tutorial/drive-wave3.mjs` | 1280x720 | PASS | `wave3` |  |

## Findings

These F-numbers belong to this review. They are not the F-01 to F-05 work items named in the acceptance criteria.

### F-01 (minor): plan projection and pruning quote reads can be refused, and this can fail `phase2b2b-ui`

- **Where:** `src/Ui/multi/panels/work-plan.js:199` and `:240`; the gate is in `tests/phase2b2b-ui/drive-phase2b2b.mjs`, `makeAuditor` and `runSavePhase`.
- **Scenario:** the Work Plan is open and the player makes two quick edits, such as Keep for Own Use and then another tree as deadwood. The second edit can reach the server before the panel's reads for the first. The server refuses those reads with 409.
- **Seen:** once in four runs, at 1280x720 with two other drivers running and a load average near 12. One projection and one quote were refused. Each was counted as a network and a console error, so the check failed.
- **Effect on the player:** none lasting. I held both reads in a browser, committed an edit and then released them. With the refusals arriving before or after the edit's reply, the panel ended with the current projection and quote, no refusal text and no lock (`probes/overtaken-*.log`).
- **Why it does not block:** the read code is the same on the base. The handoff discloses the pattern, but calls it "a possible race, not an observed failure" and describes it only during a queue. It has now been observed, and ordinary clicks can cause it.
- **Suggested follow-up:** apply the competition-read approach to these two reads, or make the driver wait for both before its next edit. Do not simply allow extra 409s.

### F-02 (minor): `fullscreen-layout-ui` can hang forever after passing

- **Where:** `tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs:563`, with `send` at `:73-79`.
- **Scenario:** the driver awaits the reply to `Browser.close`. If Chromium drops the socket before replying, nothing settles that promise, so the driver and its server never exit and no overall result is written.
- **Seen:** once in four runs. All 17 gates had passed, Chromium was gone, and the driver sat idle for 15 minutes until I stopped it (exit 143). The cause is inferred from that state and the code; I did not force it to repeat. The base has the same teardown.
- **Suggested follow-up:** reject pending calls when the socket closes, or put a time limit on that await.

### F-03 (minor): an Extend read refused because an edit overtook it is not retried

- **Where:** `src/Ui/multi/panels/work-plan.js:562-568`.
- **Scenario:** the woodland changes while an Extend preview is in flight. If the server answers 200 for the old state, the page drops it and reads again. If it answers 409, the refusal is kept and the player must choose "Try again".
- **Seen:** in a module-level probe (`probes/extend-head.log`). The base behaves the same way, and "Try again" recovers it.

### F-04 (minor): the Work Plan's on-screen money metrics lost their browser check

- **Where:** `tests/ui-redesign/drive-ui-redesign.mjs:266-282` and `:548-554`.
- **What changed:** the driver used to switch the page into Scenario 2 scope and compare contractor cost, income, net, the minimum fee note and "Not quoted" with the engine quote. It now checks that Demo 1 hides them and that the server quote exists. The fullscreen driver dropped its quote tables in the same way, and the birch and pine drivers check server data in place of the Scenario 2 lens readouts.
- **Scenario:** a fault in how those figures are displayed would pass every gate until Scenario 2 opens. They are hidden in Demo 1, so players cannot meet it now.
- **Suggested follow-up:** restore a Scenario 2 display check before that scope is turned on.

### F-05 (nit): the mixed-forest save check accepts either outcome

- **Where:** `tests/phase1-save-ui/drive.mjs:608`.
- **What changed:** the base required "Different forest" and not loadable. The check now also accepts "Ready to load" and loadable. This run still showed "Different forest, model or engine", so the second half is untested and could hide a change in behaviour.

### F-06 (nit): one queue ending is missing from the handoff's table

- **Where:** `src/Ui/multi/commands.js:40-43` and its use in `onPlantQueue`.
- **Scenario:** if the second planting step commits but its reply exceeds the size limit (503), one competition read is refused and the target is cleared until the tree is selected again. `b7574aa7` does the same.

### F-07 (nit): F6 is always taken from the browser

- **Where:** `src/Ui/multi/main.js:1409`.
- **Scenario:** with no card and a collapsed inspector, F6 has nowhere to go but still cancels the browser's own F6 action.

### F-08 (nit): the management-graphics gold-ring threshold dropped from 0.8 to 0.7

- **Where:** `tests/view25d-management-graphics/drive-mg.mjs:304`.
- **Note:** it now samples a different ring, because the old one was retired. This run measured 32 of 36 and 35 of 36, so 0.8 would still pass and could be restored.

## Points the brief asked me to scrutinise

- **Draw-call limit:** acceptable. The under-40 limit still applies to stand batches, which measured 21. The full scene measured 64 calls against the new cap of 77, the wide-view figure in the earlier hedgerow handoff. It is a looser whole-frame limit, but it covers scenery the old limit predates.
- **Other weakened tests:** the geometry unit check that a crown never rises above its height was replaced for Scots pine by pinned tip heights, which the handoff discloses. Apart from that and F-04, F-05 and F-08, I found no dropped check without an equivalent.
- **Queue fix:** completion, refusal, guard error, lost reply, unreadable frame and an error thrown part-way all end with a current reading, or one that Re-read restores. No read was sent during a queue. `applyOrRefreshFrame` returns a reliable true or false on the single-lane path.
- **The same pattern elsewhere:** acceptable as follow-up. F-01 shows the projection and quote recover by themselves. Tree history is keyed the same way by code reading, but I did not test it in a browser.

## Not tested

- Tree detail and tree history reads overtaken by an edit: history was judged from code only, and I did not read the caller of the tree detail read.
- A change of selected tree during a running queue, in a real browser.
- Firefox, Safari, Windows and hardware other than this machine.
- The `fullscreen` hang was not reproduced on purpose.
- The base commit's own browser drivers were not run, so "already present on the base" rests on comparing code.

INTEGRATION DECISION: APPROVED
