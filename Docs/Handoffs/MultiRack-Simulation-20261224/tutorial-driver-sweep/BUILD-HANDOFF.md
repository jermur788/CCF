# Tutorial driver sweep: build handoff

**Status: four of the five drivers pass at both window sizes. `drive-walk` still fails one check, because it found a real product
defect outside this task's files (D-1 below).** The tutorial unit suites have 0 failures. Needs independent review.

- Branch: `feat/multi-2d-tutorial-driver-sweep-20261224`, from `ed600e95eef4aabe5f19d19e53cbd8db8a68bf4e`
- Final code commit: `9e77607bf` (full SHA in `routing-ledger.jsonl`). Every count below was taken on it.
- Paths are relative to `Tools/MultiRackSitkaP1Lab`.

## D-1: a product defect for the owner or coordinator

After a 3D walk ends, keyboard focus should return to "Walk This Rack in 3D". It lands on the map heading instead, after normal,
cancelled and expired walks (8 of 8 returns, both sizes). A keyboard player has to tab back to the button.

- **Cause:** `walk.js` `close()` focuses the button while the page behind the loading screen is still inert, so nothing happens.
  When the screen comes down, `main.js` `hideOpeningVeil` finds no focus and uses the map heading. Its own comment says a walk
  should keep its return focus. It started with the shared loading screen, `303bed0c1`.
- **Likely fix, one line in `main.js` `settleOpeningVeil`:**
  `hideOpeningVeil(loadingReasons.has('walk') ? 'walk-rack' : undefined)`. I patched this into the served page in a throwaway
  copy of the driver: `drive-walk` then passed completely at 1920x1080. Nothing of it is committed, and 1280x720 was not tried.
- **In the driver:** the check is as strict as before. Misses are collected and fail the run at the end, so the later checks run.

## The five drivers

All five now use `tests/shared/opening-flow.mjs`: introduction (three pages), Starting Menu, Scenario 1 briefing, Woodland Map
welcome, "Check my marks" then Continue, and the return toast. Each stop is checked. All five check console and page errors and
horizontal overflow, and play 1920x1080 and 1280x720 (or one width, given after the output folder).

| Driver | What was stale | Product commit |
| --- | --- | --- |
| all five | four-page opening, no briefing, one Continue on Step 1, receipt banner | `852f60af6` |
| `walk-rack/drive-flow-a.mjs` | draft review straight after the walk step. The receipt's 4 + 4 + 0 count is now checked in the Work Plan list | `7ae5b06a1`, `852f60af6` |
| `walk-rack/drive-walk.mjs` | walk title now sits on the loading screen. Normal returns are toasts, only cancelled or expired walks leave a notice | `303bed0c1`, `852f60af6` |
| `trackb-tutorial-loader/drive-trackb.mjs` | Step 6 wording, overhead scan before the draft review | `852f60af6`, `7ae5b06a1` |
| `s1-final-behaviour/drive-final-behaviour.mjs` | four marks no longer finish Step 5, second half opens by choice, overhead scan | `303bed0c1`, `7ae5b06a1` |
| `s1-save-continuity/drive-save-continuity.mjs` | same Step 5 button, overhead scan | `303bed0c1`, `7ae5b06a1` |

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

## Results on the final code commit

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
