# Task 1 independent review — G2 and G3, third delta re-review

INTEGRATION DECISION: APPROVED

The last blocker is resolved. All ten clean driver runs passed. The repaired check rejected all three unreadable toasts.

## Third delta re-review

Reviewed `feat/multi-2d-tutorial-driver-sweep-20261224` at `f6773b9d3ba9a2d38a60d9fd793d7270bc14d749` against `fa72cb402239f5dd07d4387ea10a656d09a56c9f`. Original base `ed600e95eef4aabe5f19d19e53cbd8db8a68bf4e`.

**No blocking findings.** In `963ff6385`, the shared check takes the first picture before touching either text colour. It blanks the letters for the middle picture only, then restores both inline values and their priorities in a finally block. The third picture checks that the original pixels returned. The helper also releases the toast if capture fails. No assertion or pixel threshold was loosened in this delta.

### Independent checks

Linux, Chromium 159, Playwright 1.66.1, GL. Both Release builds (UI and LauncherHost) passed with SDK 8.0.133, zero warnings and zero errors each. The module graph passed with 53 reachable modules and no cycles. The pinned core hash was unchanged.

| Driver and unit counted | 1920×1080 passed / failed | 1280×720 passed / failed |
| --- | --- | --- |
| Flow A routes | 2 / 0 | 2 / 0 |
| Track B routes | 2 / 0 | 2 / 0 |
| Walk runs | 1 / 0 | 1 / 0 |
| Final behaviour checks | 53 / 0 | 53 / 0 |
| Save continuity checks | 83 / 0 | 83 / 0 |

Walk logged three passing groups at 1920 and four at 1280. Only 1280 exercises the ignored launcher and unreadable status. Both completed real expiry and reload. No retries were needed. The earlier F-2 competition conflict did not occur.

### Reproducing the three expected failures

Run `tests/walk-rack/drive-flow-a.mjs` at 1280×720 once per change. Each run exited 1 at line 416 with 0 passed and 1 failed on the return toast layout assertion. Every non-space character was unreadable.

1. In the browser response for `multi/walk.js`, insert `toastNode.style.color = 'transparent';` immediately before `toastNode.hidden = false;`. All other layout checks passed. This closes the previous false pass.
2. Set `CCF_OPENING_MUTANT=cover-through`. The pixel check alone detected the opaque cover.
3. Set `CCF_OPENING_MUTANT=cover-click`. The hit test also reported `uncovered: false`.

### Scope and limits

The delta contains only the shared check and two handoff files. All 28 files since the original base are within the approved tests, handoff and three UI modules, including the authorised focus change. The added lines passed the privacy check. Player copy uses rack terminology. `git diff --check` passed. The detached checkout stayed clean.

I did not repeat the separate focus driver, other mutations, unit suites, Windows checks, Unity or the real desktop application. No integration performed.

## Earlier review history

The following findings and decisions describe the commits reviewed in previous rounds.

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

## Delta re-review (earlier round)

Reviewed `253ff2c56f02c0c784644bf1bcdc345bcd48207f` (code `09c630a63534089ac1dea50496e119dc7eb84787`) against `66519efcff21ae251a36bcd108875bfd65b2ab8a`. That round required changes for **Blockers 1 and 2**. The five-driver minimum at both sizes remains unmet.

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

## Second delta re-review

Reviewed `fa72cb402239f5dd07d4387ea10a656d09a56c9f` (code `09133abc32f5eaaa8f06a14ff3f8023b27609200`) against `253ff2c56f02c0c784644bf1bcdc345bcd48207f`. Original base `ed600e95eef4aabe5f19d19e53cbd8db8a68bf4e`. Paths below start at `Tools/MultiRackSitkaP1Lab`. One blocking finding remains in the shared test.

### Blocker 2 - both covers caught, separate readability false pass

At 1280x720, Flow A rejected both original opaque covers. With pointer events enabled the hit test failed too. With pointer events off the pixel check found every non-space character unreadable. A separate 155 px wide, 96% black click-through overlay starting 20 px inside a real return toast failed on just the covered text (`ackfromyour3Dwal`). The hit tests passed in that case.

**New blocking finding.** `tests/shared/opening-flow.mjs:145-147` clears the page's inline text colour before the first image and again before the third. The check can therefore fix invisible text itself and report success. This is a defect in the verification shared by all five drivers. The unmodified product displayed readable text.

1. Run `tests/walk-rack/drive-flow-a.mjs` at 1280x720. In the browser response for `multi/walk.js`, insert `toastNode.style.color = 'transparent'` immediately before `toastNode.hidden = false` in `showToast`. Leave the tests intact.
2. Both routes passed (2/2). On all three returns the computed colour started at `rgba(0, 0, 0, 0)` and had changed to `rgb(238, 243, 230)` by 900 ms. In a separate walk without the helper, all 217 sampled frames had zero text alpha until the toast hid.
3. Capture the first picture with the original colour untouched. Save the inline value and priority, blank the letters for the middle picture only, then restore exactly what was present for the third. Use guaranteed cleanup for the temporary styles and hold. Require this mutation and both covers to fail while the clean routes pass.

**Dismissal.** The hold records any request to hide, so it can skip the visible transition when pictures take longer than the timer. It does not invent a hide request. Delaying the 3400 ms timer to 60 s let `returnToast` finish but failed the separate 8 s `toastGone` wait. Walk and Flow A use that wait. Track B, final behaviour and save continuity do not independently prove dismissal. Without the helper I observed opacity dropping from about 1 to 0.095 and the toast hidden after 3854 ms. Round 3 independently passed 43/43 at 1280x720, including its unheld 3-4 s dismissal check.

### Other earlier blockers

- **1. Keyboard focus resolved.** Unmodified Walk passed at both sizes (16/16 focus returns across normal returns, cancellations, expiry and reload). The initial `drive-walk-focus` runs reached all 9 expected targets per size, including a hidden button, a disabled button after a failed read, Scenario 1's opening walk, ordinary walks, reloads and Scenario 2 without a walk. Both suites then failed their console gate (see F-2). Both repeats passed 9/9, with request logging at 1280 and an unmodified run at 1920.
- In separate 1280x720 probes, a modal opened on walk-dialog close kept its button focused when the veil fell. Starting Scenario 1 without a walk focused the heading. A reload during a Step 1 walk also focused the heading and left Step 1 visible with the walk button usable. This is the disclosed pre-existing boundary. `main.js` uses the menu's start state until a step is complete. Focus remains on a valid target and the ordinary Step 1 button return works. This is a non-blocking limitation. The existing dialog and active-element guards precede the fallback. The slow starter path still requests its own button first. I inspected that branch without forcing the timeout.
- **3. Wrong mark type remains resolved.** The exact swap, removal and page/server designation checks are unchanged and exercised by Walk. I did not repeat the prior wrong-row mutations.

**Focus driver notes.** At `tests/walk-rack/drive-walk-focus.mjs:20` the deliberate failed-read window suppresses every console error, although page exceptions still fail. Narrow that exception to the injected failures. At line 45 the registration loop has no deadline if the server never reports opening. These are non-blocking test diagnostics outside the five required drivers.

### F-2 - pre-existing intermittent read conflict

At 1280x720 I held the first Step 2 competition request until a real bridge Crop Tree proposal for `MA-A-0099` was accepted, then let it reach the server and unlocked the walk. I ran this twice on the candidate and twice with all three changed product modules served from the original base. The server and remaining product files are unchanged. Each run produced one HTTP 409, followed by 26 successful competition reads. The repeat on each version captured `PlayerPlanStateStale`. The mark survived on the page and server, the next tutorial step and example appeared, and there was no edit lock or error banner.

The read uses the old plan revision in `tutorial/runner.js:updateReleaseExample`. A changed root starts a new search. No player harm observed. This race can fail a clean run and should stay fatal to the console gate. Both first focus runs reported one conflict on this endpoint. I did not capture their refusal bodies, so their exact triggers are unknown. This is a separate reliability issue and does not drive the decision.

### Verification scope

- Windows Edge with D3D11, isolated servers and simulated desktop and 3D clients. Release UI build succeeded with 0 warnings and 0 errors. Flow A passed 4/4 routes and Track B passed 4/4 routes across 1280x720 and 1920x1080. Flow A, Track B and Walk reported zero console/page errors and zero horizontal overflow at their checkpoints.
- Flow A at 1280x720 rejected `no-welcome`, `no-briefing` and `no-check` at their intended assertions (3/3). Track B starts watching sooner and still awaits the same result before checking the overhead scan and draft review.
- All six delta files and all 28 files since the original base fit the approved fence. Only the focus change touches `main.js`. All 16 commits have execution trailers. No new personal names, host paths, session tokens or player terminology issues found in the delta. `git diff --check` passed.
- I did not rerun Round 3 at 1920x1080, the module graph, tutorial unit suites, Welcome, final behaviour, save continuity, Linux, Unity or the desktop application. No integration performed.
