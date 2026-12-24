# Tutorial driver sweep: build handoff

**Status: four of the five drivers pass at both window sizes. `drive-walk` still fails one check, because it found a real product
defect outside this task's files (D-1 below).** The tutorial unit suites have 0 failures. Needs independent review.

- Branch: `feat/multi-2d-tutorial-driver-sweep-20261224`, from `ed600e95eef4aabe5f19d19e53cbd8db8a68bf4e`
- Final code commit after the repair round: `09c630a63` (full SHA in `routing-ledger.jsonl`). First round: `9e77607bf`.
- Counts in "Results" are from the first round. The repair round changed test files only; its reruns are in "Repair round" below.
- Paths are relative to `Tools/MultiRackSitkaP1Lab`.

## D-1: a product defect for the owner or coordinator

After a 3D walk ends, keyboard focus should return to "Walk This Rack in 3D". It lands on the map heading instead, after normal,
cancelled and expired walks (8 of 8 returns, both sizes). A keyboard player has to tab back to the button.

- **Cause:** `walk.js` `close()` focuses the button while the page behind the loading screen is still inert, so nothing happens.
  When the screen comes down, `main.js` `hideOpeningVeil` finds no focus and uses the map heading. Its own comment says a walk
  should keep its return focus. It started with the shared loading screen, `303bed0c1`.
- **Likely fix, one line in `main.js` `settleOpeningVeil`:**
  `hideOpeningVeil(loadingReasons.has('walk') ? 'walk-rack' : undefined)`. I patched this into the served page in a throwaway
  copy of the driver: `drive-walk` then passed completely. In the repair round it passed at both sizes. Nothing of it is committed.
- **In the driver:** the check is as strict as before. Misses are collected and fail the run at the end, so the later checks run.

## The five drivers

All five now use `tests/shared/opening-flow.mjs`: introduction (three pages), Starting Menu, Scenario 1 briefing, Woodland Map
welcome, "Check my marks" then Continue, and the return toast. Each stop is checked. All five check console and page errors and
horizontal overflow, and play 1920x1080 and 1280x720 (or one width, given after the output folder).

| Driver | What was stale | Product commit |
| --- | --- | --- |
| all five | four-page opening, no briefing, one Continue on Step 1, receipt banner | `852f60af6` |
| `walk-rack/drive-flow-a.mjs` | draft review straight after the walk step. The receipt's 4 + 4 + 0 count is now checked in the Work Plan list | `852f60af6` |
| `walk-rack/drive-walk.mjs` | walk title now sits on the loading screen. Normal returns are toasts, only cancelled or expired walks leave a notice | `303bed0c1`, `852f60af6` |
| `trackb-tutorial-loader/drive-trackb.mjs` | Step 6 wording, overhead scan before the draft review | `852f60af6` |
| `s1-final-behaviour/drive-final-behaviour.mjs` | four marks no longer finish Step 5, second half opens by choice (both `303bed0c1`), overhead scan (`852f60af6`) | `303bed0c1`, `852f60af6` |
| `s1-save-continuity/drive-save-continuity.mjs` | same Step 5 button (`303bed0c1`), overhead scan (`852f60af6`) | `303bed0c1`, `852f60af6` |

"Check my marks" zooms the map onto the marks, so `drive-flow-a` and `drive-final-behaviour` press the zoom-to-fit button
afterwards, as a player would.

## Unit tests (commit `c591c6966`)

On the base, 11 of 114 failed. Each was a stale test after a deliberate product change. None was deleted, skipped or loosened.

| Suite | Why the product is right |
| --- | --- |
| `b11-playtest-fixes-20261218/stands` | stumps carry their species (`dcc84475b`) |
| `demo1-builder` | start label (`4b2fdf2f2`), surround and terrain arguments (`a401c57be`, `0baabb702`), Stage 1 steps and stem-icon topic (`e1c8f8ccd`) |
| `time-safety-shortcuts` | camera step removed (`e1c8f8ccd`), H hint wording (`303bed0c1`) |
| `playtest-fixes-20261217` | briefing before the start (`852f60af6`), menu closing and growth note (`4b2fdf2f2`), briefing copy (`7ae5b06a1`) |
| `wave4-stage1-fixes`, `wave4-cleanup` | 13 steps (`7ae5b06a1`, `852f60af6`), icon key source (`e1c8f8ccd`) |
| `s1-starter-wolf-tree-20261218/mark-wording` | lesson file pinned to the approved `852f60af6` |
| `stage1-playtest-polish`, `tutorial-planting/chapter2` | same live steps |

## Round 3 review notes

| Note | Outcome |
| --- | --- |
| R-01 stale pins and check text | **Fixed** in `tutorial/runner.js` (`7e9d636ae`). Card and pins follow later mark changes, and the map does not move again |
| R-02 auto-switch OFF ignored when storage is blocked | **Left for later.** Needs `store.js` and `walk.js`, outside the fence |
| R-03 "pinned on the map" with no map | **Fixed** in `tutorial/runner.js` and `curriculum.js` (`7e9d636ae`). New sentence: "The map can’t be shown here, so nothing is pinned." |
| R-04 crowded pins at 1280x720 | **Left for later.** Needs `main.js`, outside the fence |

R-01 and R-03 share one test in `tests/tutorial-s1-50yr/stages.test.mjs`, which runs the real runner on a stand-in page. It fails
on the old code at the R-01 check. Neither has a browser check.

## Results, first round (`9e77607bf`)

| Check | 1920x1080 | 1280x720 |
| --- | --- | --- |
| `drive-flow-a` (browser and bridge routes) | 2 pass, 0 fail | 2 pass, 0 fail |
| `drive-trackb` (browser and bridge routes) | 2 pass, 0 fail | 2 pass, 0 fail |
| `drive-final-behaviour` | 53 pass, 0 fail | 53 pass, 0 fail |
| `drive-save-continuity` | 82 pass, 0 fail | 82 pass, 0 fail |
| `drive-walk` | **fails D-1 only** | **fails D-1 only** |
| `map-welcome-intro/drive-map-welcome` | 70 pass, 0 fail | 70 pass, 0 fail |
| `playtest-r3-20261223/drive --no-shots` | 43 pass, 0 fail | 43 pass, 0 fail |

All five updated drivers saw 0 console or page errors and 0 horizontal overflow at both sizes.

| Other check | Result |
| --- | --- |
| UI Release build, LauncherHost Release build | 0 warnings, 0 errors each |
| Module graph | PASS, 53 modules, acyclic, 1 module script tag |
| 24 tutorial unit files | 114 tests: 113 pass, 0 fail, 1 skipped (already skipped on the base) |
| `tests/shared` unit files | 5 pass, 0 fail |
| Welcome driver mutants | `broken` fails (1 pass, 1 fail), `twice` fails (15 pass, 2 fail), as they should |
| Deliberate opening breaks | `no-welcome`, `no-briefing` and `no-check` each fail all five drivers at 1280x720 at the matching check (15 of 15) |

To repeat a break: `CCF_OPENING_MUTANT=no-welcome|no-briefing|no-check` with any of the five drivers.

## Repair round (`09c630a63`)

The independent review found two checks that had become weaker than the ones they replaced. Test files only, no product change.
D-1 (review blocker 1) is untouched and still open for the owner.

| Review point | Change |
| --- | --- |
| Blocker 2: a covered toast passed | The shared `returnToast` now samples both ends and the middle of every text line. The toast is made hittable for one synchronous test, then put back. It must be on top, and clicks must reach exactly what lies under it. All five drivers use it, for every return toast |
| Blocker 3: a wrong mark type passed | `drive-walk` compares every Work Plan row with the proposed tree and mark, and Rack 2's designations and Fell orders on the server and in the page |
| Same kind of loss, found while comparing old and new checks | The toast must clear the map status, tutorial and side panels after every normal return (the old banner check in `drive-walk`). `drive-flow-a` and `drive-save-continuity` now compare the walk's 8 rows tree by tree, not only by count |
| Note, cleanup | An opening break that drifted, or never reached the page, now fails inside the driver, so its browser and server are closed. Tried with a drifted break: all five exit 1 with that message and leave no process or temporary server folder |
| Note, history | Overhead scan now cites `852f60af6` in the table above |

Breaks, served to the page only and never committed:

| Break | Before the repair | After the repair |
| --- | --- | --- |
| Black box over the toast, `drive-flow-a` 1280x720 | passes (2 pass, 0 fail) | fails: `uncovered: false` |
| Crop to Habitat Tree shown as "Pending Fell", `drive-walk` 1920x1080 with the D-1 patch | passes | fails on the row "R2-1 · Crop Tree → Pending Fell" |
| Removed Habitat Tree shown as a removed Crop Tree, `drive-walk` 1280x720 with the D-1 patch | not tried | fails on that row |

| Rerun on `09c630a63` | 1920x1080 | 1280x720 |
| --- | --- | --- |
| `drive-flow-a` | 2 pass, 0 fail | 2 pass, 0 fail |
| `drive-trackb` | 2 pass, 0 fail | 2 pass, 0 fail |
| `drive-final-behaviour` | first run 52 pass, **1 fail** (F-1 below), then 53 pass, 0 fail twice | 53 pass, 0 fail |
| `drive-save-continuity` (one check more than before) | 83 pass, 0 fail | 83 pass, 0 fail |
| `drive-walk` | fails D-1 only (8 of 8 returns) | fails D-1 only (8 of 8 returns) |
| `drive-walk` with the temporary D-1 patch | passes everything | passes everything |

Opening breaks 15 of 15 caught at 1280x720. `tests/shared` 5 pass, 0 fail. Module graph PASS, 53 modules. The builds, the 24
tutorial unit files, the welcome driver and the r3 driver were not rerun: no file they use changed.

Two one-off failures, not hidden and not loosened:

- **F-1:** one of five full `drive-final-behaviour` runs at 1920x1080 failed its console check on
  `CONTEXT_LOST_WEBGL: loseContext: context lost`. The likely source is `isWebGL2Available` in `map/view25d/adapter.js`, which
  drops its own throwaway test canvas on purpose at every start.
- **F-2:** one `drive-walk` run at 1280x720, with the old driver and two temporary patches in place, saw one HTTP 409 in its last
  section. It did not come back in later runs and the cause is unknown. The driver now names the address in such an error.

## Windows

- **Server stop:** Windows cannot send SIGINT to one child, so Node ends the server and reports no exit code. There,
  `tests/shared/server-stop.mjs` accepts only that exact ending, with empty stderr. This does not prove a clean shutdown. On Linux
  the check is still exit code 0 and empty stderr. An unclean stop no longer hides the real failure of a run.
- **LauncherHost** now runs on Windows too. It uses the desktop shell's own private Ctrl+C, and a copy of it plays the 3D player.
- **Line endings:** `unlock-parity` F02-07 fails in a CRLF checkout and passes with LF. Commits here are LF.

## Not tested, and still stale

- Nothing was run on Linux after these changes, including the unchanged Linux branches of LauncherHost and the stop check.
- Not run: Unity, the real desktop app, Core.Tests, Phase1.Save.Tests, selftest, the `CCF_CONTINUITY_MUTANT` set, and the 50-year
  driver that reuses `drive-flow-a`'s `play`.
- `drive-save-continuity` and `drive-final-behaviour` could not run on Windows before, so their base failures were read from the
  code, not observed.
- Six raw-CDP drivers still wait for retired step ids and were left alone:
  - `floating-tutorial-ux/drive-floating-tutorial.mjs`
  - `stage1-playtest-polish/drive-stage1-polish.mjs`
  - `tutorial-flow-fix/drive-tutorial-flow.mjs`
  - `wave2-stand-inspection/drive-wave2.mjs`
  - `wave4-stage1-fixes/drive-wave4.mjs`
  - `b11-playtest-fixes-20261218/drive.mjs`
