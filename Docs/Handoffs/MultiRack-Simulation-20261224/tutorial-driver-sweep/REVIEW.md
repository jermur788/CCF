# Task 1 independent review — G2 and G3

INTEGRATION DECISION: NEEDS CHANGES

The current verdict rests on Blockers 1 and 2. See [Delta re-review](#delta-re-review).

## First round

First-round decision was NEEDS CHANGES

Reviewed `feat/multi-2d-tutorial-driver-sweep-20261224` at `66519efcff21ae251a36bcd108875bfd65b2ab8a` against `ed600e95eef4aabe5f19d19e53cbd8db8a68bf4e`. The tip adds only documentation over `9e77607bfb486b00e8637eab643c0340186b6587`. Paths below start at `Tools/MultiRackSitkaP1Lab`.

## Blockers

1. **Pre-existing keyboard defect.** Run `tests/walk-rack/drive-walk.mjs` separately at each width. After normal returns, cancellations and expiry, focus went to the map heading on 16 of 16 returns. The driver correctly failed both runs. At 1920 I served both changed tutorial modules from the base and reproduced 8 of 8 misses. The focus trace shows `src/Ui/multi/walk.js:254` trying to focus the button while its container is inert. The shared loading screen introduced in `303bed0c1` then falls back to the heading in `main.js:2039–2061`. Keep the assertion. Returning focus after uncovering the page needs separate permission outside this task. The required five-driver pass remains unmet.

2. **Covered toast passes.** In `tests/walk-rack/drive-flow-a.mjs:419–436`, the old check that sampled what was on top of each text line is gone. At 1280, whenever `#walk-toast` was shown I placed an opaque, fixed, clickable div over its bounds at maximum z-index until it hid. Screenshots showed a black bar. The centre hit the div. Both routes still reported visible and click-through and passed (2/2). Check the underlying hit target and sample each line for obstruction, for example by briefly enabling pointer events on the toast during a synchronous hit test and restoring them immediately.

3. **Wrong mark type passes.** At `tests/walk-rack/drive-walk.mjs:215–218` the old Habitat Tree count became a generic one-mark toast. At 1920, using the handoff's focus fix only in the browser to isolate this check, I changed only the swap row passed to `showChanges` from Habitat Tree to Pending Fell. The Work Plan read “R2-1 · Crop Tree → Pending Fell” and the driver exited 0. Before approval, check the exact swap and removal rows against the proposed trees and verify their resulting designations.

## Other checks

- Windows Edge, 1920×1080 and 1280×720, separate disposable servers. Unmodified Flow A passed 4/4 routes and save continuity passed 82/82 per size. Walk completed its other checks at both sizes. All three reported zero console/page errors and no horizontal overflow at the sampled points.
- At 1280, returned three bridge marks and checked them. Removed R1-99 via the page command, made it a Habitat Tree, then pressed Z twice. Pins tracked 3 → 2 → 2 → 3 and the card agreed. Render calls and card mutations settled at 6 and 4 over a further 1.5 seconds. Reload and Resume required a fresh check and recovered three pins. Restart with the opening walk cancelled cleared the old result and pins. With WebGL2 disabled the card said nothing was pinned, drew zero pins and continued. R-01 and R-03 passed. R-02 and R-04 remain documented outside scope.
- Release UI and LauncherHost builds each had 0 warnings and 0 errors. Shared tests passed 5/5. Linux still requires exit 0 and blank stderr. Windows also accepts a null code with SIGINT and blank stderr, which cannot prove graceful shutdown. LauncherHost uses the desktop private-console interrupt and a scripted player.
- Compared every changed test against the base and checked the cited product history. The opening, copy and lesson changes were deliberate. All 26 files respect the fence and all eight commits have trailers. No new host paths, personal names, player terminology issues or forestry calculations found.

## Notes

- **Cleanup.** If the target text drifts, running an opening mutant reaches `process.exit(2)` in `tests/shared/opening-flow.mjs:31` and bypasses cleanup. Propagate the failure through the driver so its finally blocks run.
- **History.** Inspect the lesson diff at `852f60af6` for the overhead scan. The handoff's final-behaviour and save-continuity rows cite only earlier commits.

I did not rerun Track B, final behaviour, Welcome, Round 3, the module graph or the full tutorial unit set. I did not run Linux, Unity or the desktop application. All injected changes were temporary. No integration performed.

## Delta re-review

Reviewed `253ff2c56f02c0c784644bf1bcdc345bcd48207f` (code `09c630a63534089ac1dea50496e119dc7eb84787`) against `66519efcff21ae251a36bcd108875bfd65b2ab8a`. The current decision rests on **Blockers 1 and 2**. The five-driver minimum at both sizes remains unmet.

1. **Keyboard focus remains open.** Unmodified `drive-walk` at 1280x720 failed only the final focus check. All 8 returns went to `map-heading`. Keep the assertion. Fixing focus in `src/Ui/multi/main.js` needs separate authorization. For isolated walk checks only, I served the proposed `settleOpeningVeil` change that passes `walk-rack` to `hideOpeningVeil` while the walk is loading.
2. **Covered toast remains open.** The original clickable black cover now fails correctly on `uncovered: false`. A fully opaque cover that lets clicks through still passes. Run `tests/walk-rack/drive-flow-a.mjs` at 1280x720. On page load append a fixed black div to the body with `z-index: 2147483647` and `pointer-events: none`. Mirror the bounding rectangle and hidden state of `#walk-toast` on attribute, content and size changes. **Both routes passed (2/2)**. All three toast screenshots contained a solid black 480x62 rectangle at (416, 60), absent from all three clean screenshots. The browser skips this cover in both hit tests at `tests/shared/opening-flow.mjs:124-140`. Making only the toast hittable cannot detect it. Keep the click check and add a rendered visibility check, for example comparing the text region with and without the text while preserving layout. Require both covers to fail and both clean routes to pass. This affects the shared check used by all five drivers.
3. **Wrong mark type resolved.** With focus isolated, I altered only the rows passed to `showChanges`. At 1920x1080 the driver rejected `R2-1 · Crop Tree → Pending Fell` in place of Habitat Tree. At 1280x720 it rejected `R2-2 · Removed Crop Tree` in place of Removed Habitat Tree. Both failed at `listed` (2/2). The unchanged rows passed, including the page and server designation checks.

### Notes and isolated failures

- **Cleanup and history resolved.** I simulated whitespace drift in the `no-briefing` target for Walk at 1280. It exited 1 with the source mismatch, disconnected the browser and left an empty private temp directory. The other drivers' cleanup paths were inspected. Both corrected history rows cite `852f60af6`, which adds `overhead-scan` before draft review.
- **F-2 recurred.** One focus-only Walk at 1280 failed the console check with HTTP 409 on `api/multi/competition`. The instrumented repeat passed, as did the unmodified run's console check. The original report lacks an endpoint, so a common cause is unproven. This is a read request. I found no evidence of lost edits or a weakened assertion. Track the intermittent failure separately and capture the refusal code and request timing on recurrence. Keep unexpected 409s fatal.
- One attempted click-through cover run stopped before the toast at the unchanged first-half candidate check in `drive-flow-a.mjs:379`. The repeat reached both routes. I excluded that early stop from the toast result.
- **F-1 did not recur.** Final behaviour passed its console check at 1920. The throwaway WebGL2 probe in `src/Ui/multi/map/view25d/adapter.js:268-276` explicitly calls `loseContext()`. The original line cannot identify which canvas lost its context. Retain the check and investigate if repeated on the map. Neither F-1 nor F-2 independently establishes a regression in the repair.

### Verification scope

- Windows Edge with D3D11 and isolated servers. Release UI and LauncherHost builds each had 0 warnings and 0 errors. Shared tests passed 5/5.
- Clean Flow A at 1280x720 passed 2/2. Walk with only the browser focus fix passed 1/1 at 1920x1080 and 1/2 at 1280x720 including the failed F-2 run. Both passing walks completed real expiry and reload. Final behaviour at 1920x1080 passed 53/53.
- Reviewed all seven delta files, including all five callers of the shared helper across the reviewed tree. No further loosened assertions found. All 26 files since the original base respect the fence, all ten commits have execution trailers, and the delta introduces no personal names or host paths. The Walk error diagnostic strips the server's lowercase session capability prefix.
- Save continuity at 1280x720 passed 83/83, including the exact walk rows, reload, cancellation, expiry and execution.
- I did not repeat the complete two-size matrix, Track B, the module graph, the full tutorial or mutation suites, Linux, Unity or the desktop app. All injections were external to the checkout. No integration performed.
