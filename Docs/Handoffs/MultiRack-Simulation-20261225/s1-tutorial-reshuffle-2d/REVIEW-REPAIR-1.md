# Scenario 1 tutorial reshuffle, independent repair review

Reviewed `748569bc5b33b9efaeeb879a263e963d7f0bb443` in a detached checkout. I read the full ten-file change from `3b9e955d1371a671bcf85dff5a95ade8f9b8459f`. Only the handoff and a screenshot changed after `28dd2049331da708cd7cfedc1b2a5fb346976387`. Source and test paths below are relative to `Tools/MultiRackSitkaP1Lab`.

## Findings

**Previous blocker resolved.** On the first half of Rack 1, open **Show me how**. The instruction and expanded hint now both recommend one or two competitors per Crop Tree. The old hint allowed leaving neighbours alone. The singular and plural counts on both halves now repeat the guidance, and the draft review covers every Crop Tree. I found no contradictory first-thinning guidance in the walk, map, shortcut, scan, review or Rack 2 variants.

- See `src/Ui/multi/tutorial/lessons/01-reading-releasing.js:233-235,305` and `src/Ui/multi/tutorial/curriculum.js:175-176`. The updated wording pin matches the lesson at `aab4cfe1d`.
- In a scratch copy, the repaired suite at `tests/s1-tutorial-reshuffle-20261225/reshuffle.test.mjs:150-220` failed 5/33 tests with all three old passages. Restoring only the original hint failed 2/33, identifying both the lesson string and the open first-half card. The repaired checkout passed 33/33.
- At `src/Ui/multi/tutorial/runner.js:1404-1428` the finish handler checks the current step, woodland and whether the second half is open. It never grades rival counts. In 10/10 extra runner checks with a simulated DOM, one Crop Tree with 0, 1, 2, 3 or 5 confirmed rival links advanced on each half. The supplied tests also finished each half with two Crop Trees and no rivals.

No new blockers or notes. The original review’s N1 (approved recap) and N2 (prior map marks followed by an empty walk) remain unchanged and outside this repair.

## Verification

- Release UI build with SDK 8.0.133 passed with 0 warnings and 0 errors. Module graph passed with 55 reachable modules, no cycles and one module script.
- All 52 unit files ran (51 matching `*.test.mjs` plus `test-mg-units.mjs`). Node reported 261 passed, 0 failed and 1 skipped (Cut corners originals). Individual harnesses retained their own skips, including hidden Stand Inspection checks.
- From integration base `7da86c9d760d6acf17bc748ecb466525d6cfd154`, all 40 files were inside the fence. Whitespace and privacy checks passed, including a visual check of the six screenshots. All 9 commits carried an Executed-By trailer.
- Reference DLL SHA-256 before and after the checks matched `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

### Chromium

At 1280×720 and 1920×1080 I served the three changed tutorial modules from the first reviewed commit over the same server in separate scratch runs. At both sizes the open hint contained “you can leave its neighbours alone” and failed the new browser assertion. On the repaired checkout the open hint passed at both sizes.

All 12 runs of `drive-reshuffle.mjs` passed, with 310/310 checks and no reported page, console, HTTP or CSP errors. Each resolution passed the same 155 checks.

| Mode | 1280×720 | 1920×1080 |
| --- | ---: | ---: |
| acts | 47 | 47 |
| cancelled | 23 | 23 |
| browser | 20 | 20 |
| rings | 20 | 20 |
| fewer | 13 | 13 |
| base | 32 | 32 |

## Limits

No real Unity player was available. Chromium used the desktop host stand-in and local bridge for walk scenarios. I did not test a packaged desktop build, rerun older browser drivers, assess Stage 2 wording or repeat the two prior nonblocking investigations. No integration was performed.

APPROVED
