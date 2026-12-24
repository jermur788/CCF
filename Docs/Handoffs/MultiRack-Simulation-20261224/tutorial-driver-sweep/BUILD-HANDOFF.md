# Tutorial driver sweep: build handoff

**Status: the toast check no longer repairs unreadable text (repair round 3), and every deliberate break is caught. The five
drivers have NOT passed on this commit yet: the test laptop ran out of memory.** They must be rerun before approval. They passed at
both sizes on `09133abc3`.

- Branch: `feat/multi-2d-tutorial-driver-sweep-20261224`, from `ed600e95eef4aabe5f19d19e53cbd8db8a68bf4e`
- Final code commit: `963ff6385` (repair round 3). Repair round 2: `09133abc3`. Repair round 1: `09c630a63`. First round: `9e77607bf`. Full SHAs are in
  `routing-ledger.jsonl`.
- Current state is in "Repair round 3". "Results", "Repair round" and "Repair round 2" are the record of the earlier rounds.
- Paths are relative to `Tools/MultiRackSitkaP1Lab`.

## D-1: keyboard focus after a 3D walk (fixed, `c1acad6e5`)

After a 3D walk, keyboard focus landed on the map heading instead of "Walk This Rack in 3D" (8 of 8 returns, both sizes).
`walk.js` focuses the button while the loading screen still blocks it, so nothing happened, and `main.js` then used the heading. It
started with the shared loading screen, `303bed0c1`. The owner approved the `main.js` fix. See "Repair round 2".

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
D-1 (review blocker 1) was left for the owner then. Repair round 2 fixes it.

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

## Repair round 2 (`09133abc3`)

### A. Focus (review blocker 1)

Two lines in the focus logic of `src/Ui/multi/main.js`: when the loading screen comes down after a walk, focus goes to the walk
button, and if the chosen button cannot take focus, to the heading. The focus check in `drive-walk` is unchanged. The new driver
`tests/walk-rack/drive-walk-focus.mjs [1280|1920]` checks each case:

| Case | Focus |
| --- | --- |
| Scenario 1's opening walk, map welcome due | map heading, as before (`walk.js` puts it there itself) |
| Opening walk found after a reload, welcome due | map heading, for the same reason |
| Walk from the button while the welcome is up, on Step 1, or later | walk button |
| Walk found after a reload, later in Scenario 1 | walk button |
| Button disabled or hidden when the walk ends | map heading |
| Woodland loaded without a walk (Scenario 2) | map heading |
| Briefing or any other dialog open | not moved (existing rule, read in the code, no check of its own) |

**Known limit, not changed:** after a reload during a walk, `walk.js` treats the walk as the opening one whenever no Scenario 1 step
is finished. Focus then goes to the heading. This was seen on Step 1. By the code it also applies to a free woodland when Scenario 1
was never started. Changing that needs `walk.js` or the reload logic.

### B. Covered toast (review blocker 2)

`returnToast` keeps its hit tests and now also looks at the picture. It takes three screenshots of the toast: with its letters,
without them (only their colour goes, so nothing moves) and with them again. Every character needs pixels that change and come back
exactly alike. A moving map does not do that, and under a cover nothing changes. In the clean 1280x720 runs the smallest character,
a full stop, had 6 pixels against the 2 required.

The toast normally stays 3.4 s. On a starved machine that was too short, so the check holds it once it has faded in and lets it go
when the pictures are taken. With 2 s of extra delay before each picture the clean run still passed 2 of 2 and `cover-through`
still failed. For the same reason `drive-trackb` now starts watching for its last toast before the marks that cause it.

| `drive-flow-a` 1280x720 with | Before | After |
| --- | --- | --- |
| `CCF_OPENING_MUTANT=cover-through` (lets clicks through) | passes, 2 of 2 | fails: no character can be read |
| `CCF_OPENING_MUTANT=cover-click` (takes the clicks) | fails: `uncovered: false` | fails: `uncovered: false` and no character can be read |

### C. HTTP 409 on `api/multi/competition` (F-2): cause found, nothing changed

On the tutorial steps with an example tree, `updateReleaseExample` in `tutorial/runner.js` reads competition for each candidate, one
after another, with the plan revision it had at the start. If the plan changes on the server meanwhile, the next read is refused as
out of date. The page stops that search and starts again with the new plan, so no edit is lost. The player sees nothing. Only the
browser console shows an error.

- **3D marks arrive during the search.** This is the `drive-walk` case. With each read slowed by 120 ms the first set of marks caused
  it: `PlayerPlanStateStale`, page at revision 1, server at 4. So a slow machine makes it more likely.
- **A new woodland is started during the search.** Seen once while writing the focus driver, on starting Scenario 2 from the menu.
  Unlike other commands, `jsonCall` in `dialogs/saves.js` does not wait for reads under way. The focus driver now waits for them
  first.

Every unexpected 409 still fails the drivers. `drive-walk` at 1280x720 failed this way in one of its three undisturbed runs in this
round, so it can fail now and then until the product changes.

### Checks on `09133abc3`

| Check | 1920x1080 | 1280x720 |
| --- | --- | --- |
| `drive-walk`, focus check unchanged | passes everything | passes everything |
| `drive-walk-focus` (new) | 9 pass, 0 fail | 9 pass, 0 fail |
| `drive-flow-a` | 2 pass, 0 fail | 2 pass, 0 fail |
| `drive-trackb` | 2 pass, 0 fail | 2 pass, 0 fail |
| `drive-final-behaviour` | 53 pass, 0 fail | 53 pass, 0 fail |
| `drive-save-continuity` | 83 pass, 0 fail | 83 pass, 0 fail |
| `map-welcome-intro/drive-map-welcome` | 70 pass, 0 fail | 70 pass, 0 fail |
| `playtest-r3-20261223/drive --no-shots` | 43 pass, 0 fail | 43 pass, 0 fail |

UI and LauncherHost Release builds: 0 warnings, 0 errors each. Module graph PASS, 53 modules. 24 tutorial unit files: 114 tests,
113 pass, 0 fail, 1 skipped. `tests/shared`: 5 pass, 0 fail. Both covers fail `drive-flow-a` at 1280x720.

On the code just before the last commit, `drive-walk` 1280x720 failed once on the 409 in C. `drive-trackb` failed twice and
`drive-save-continuity` once because the toast had left before the driver could check it. The two timing changes in B fix that.

## Repair round 3 (`963ff6385`)

The second delta re-review found that the check cleared the toast's own inline colour before its first and third pictures, so it made
transparent text readable and passed. One file changed, `tests/shared/opening-flow.mjs`:

- The first and third pictures show the toast with its own colour, untouched.
- Only the middle picture hides the letters. It sets `color` and `-webkit-text-fill-color` to transparent, inline and
  `!important`, which also beats an `!important` stylesheet colour.
- The saved values and priorities are put back, or removed if there were none, even if a picture fails. The hold on the toast is
  also released then.

The fill colour is the close neighbour of this fault: it overrides `color` for the letters. A transparent fill was never reset by
the old check. Hiding both means text that is readable only through its fill colour is judged correctly too.

Each row is one `drive-flow-a` bridge route up to its first return toast, 1280x720, Edge with D3D11. The breaks were served to the
page only and are not in the repository, except the two covers (`CCF_OPENING_MUTANT`).

| Toast | Wanted | Result |
| --- | --- | --- |
| inline `color: transparent`, **old check** | fail | **passes** (2 of 2 runs), the defect |
| inline `color: transparent` | fail | fails, no character can be read |
| inline `color: transparent !important` | fail | fails, no character can be read |
| stylesheet `color: transparent`, and with `!important` | fail | both fail, no character can be read |
| `-webkit-text-fill-color: transparent !important`, inline and stylesheet | fail | both fail, no character can be read |
| `cover-click` | fail | fails: `uncovered: false` and no character can be read |
| `cover-through` | fail | fails: no character can be read |
| unmodified | pass | passes |
| readable inline colour, with and without `!important` | pass | both pass |
| readable `!important` stylesheet colour | pass | passes |
| transparent `color` with a readable fill colour | pass | passes |
| readable inline `!important` colour, second picture made to fail | error, colour back | error reported, colour back, hold released |

In every row on the new check the inline colour, fill colour and both priorities after the check equal those before it.

| Other check | Result |
| --- | --- |
| UI and LauncherHost Release builds | 0 warnings, 0 errors each |
| Module graph | PASS, 53 modules |
| `tests/shared` | 5 pass, 0 fail |

### Not passed yet: the five unmodified drivers

All ten runs (five drivers, both sizes) failed, and so did a repeat of `drive-flow-a` at 1280x720 and a short clean-toast run at
1920x1080. So **the repaired check has not passed on a clean toast at 1920x1080**, nor in any complete driver run.

- The laptop was out of memory: about 1 GB of 14 GB was left to allocate, with over 6 GB held by a Windows kernel pool that no
  process owns. It grew by 10 to 50 MB per run. A restart should clear it.
- Ten of the twelve runs report it: `GL_OUT_OF_MEMORY`, .NET `OutOfMemoryException`, images that could not be allocated,
  `ERR_INSUFFICIENT_RESOURCES`, or Node's own "process out of memory". The other two are `drive-flow-a` at 1920x1080 (a screenshot
  failed on the introduction) and `drive-walk` at 1280x720 (WebGL shader errors). Memory is the likely cause there too, not proven.
- `drive-walk` at 1280x720 passed the repaired check on all four of its return toasts, then failed its final console check on those
  shader errors.
- `drive-final-behaviour` at 1280x720 stopped because its first toast had not appeared within 20 s. No run reported a toast that
  could not be read, or an HTTP 409.
- Both runs with the old check stopped later at `drive-flow-a.mjs:379`, a one-shot check on the candidate rings that the reviewer
  also saw fail once. It is outside this repair and was left alone.

After a restart, run `drive-flow-a`, `drive-trackb`, `drive-walk`, `drive-final-behaviour` and `drive-save-continuity` at both sizes.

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
- Repair round 2 did not repeat the `no-welcome`, `no-briefing` and `no-check` breaks or the welcome driver's mutants.
- Six raw-CDP drivers still wait for retired step ids and were left alone:
  - `floating-tutorial-ux/drive-floating-tutorial.mjs`
  - `stage1-playtest-polish/drive-stage1-polish.mjs`
  - `tutorial-flow-fix/drive-tutorial-flow.mjs`
  - `wave2-stand-inspection/drive-wave2.mjs`
  - `wave4-stage1-fixes/drive-wave4.mjs`
  - `b11-playtest-fixes-20261218/drive.mjs`
