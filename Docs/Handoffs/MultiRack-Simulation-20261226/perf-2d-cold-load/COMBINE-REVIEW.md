# Cold-load merge review

Reviewed `946e48d0f45318fc2ec6044ff628693c1b264395` against integration `8a57180ca84c6e4e7b4c47da3cfb14b1dfe2ca0c` and feature `193957598daf66fb1089ee0066462fd3cbee6b52`. The fetched integration tip matched the first parent. This review covers the combination. The earlier approval at `4fad4a859` covers the feature and is outside the merge ancestry.

## Findings

No blocking findings. Paths below are relative to `Tools/MultiRackSitkaP1Lab/src/Ui/multi/`.

- **Note — pending view survives renderer reuse.** In `map/view25d/adapter.js` lines 2335, 3349–3355 and 3418–3425, destroy clears the later commands but retains the pending walk view. In a scratch copy of the recording host, restore the angled view at the last compile callback, zoom once, destroy, and immediately mount the same renderer on the mixed stand without a fit. The new stand gets the old 1.7 zoom and exact old position. The target parent already retained that view. The current page asks for a reload after teardown (`main.js` lines 49–64), guards walk and session identity (`walk.js` lines 292–294), and resets on session change (`main.js` lines 2837–2843). Clear both fields together if in-place reuse becomes a page flow.
- **Note — one draw has a narrower scope than the merge summary suggests.** In `map/view25d/adapter.js` lines 1942, 3354 and 3362, queue a zoom immediately after restoring the walk view at the last compile callback. The command draws and render draws again. The host counted two submissions, with the correct final camera. The unmodified walk return does draw once in the plain opening. Later commands and background model completion can add draws under the cover. No wrong view was exposed.

## Combination

The remerge diff is confined to the adapter and two recording-test files. Repeating the three-way merge of `main.js` and `map/view25d/geometry.js` reproduced both files byte for byte. The prefetch starts alongside boot, preserving the lesson and walk hooks. Lazy crown creation, disposal and pack selection coexist with the target's ring opacities and billboard occlusion changes. The refusal path clears the inspector before recovery. The builder's two- and five-rack median improvements of 573 and 699 ms support the approximate speed claim.

After the final pause, render catches up with the current stand before applying pending fit, rack and zoom. Applying the saved pose then suppresses the intermediate controls-change draw and restores the exact coordinates. A newer fit supersedes that pose. Relative and targeted commands replay from it, matching the order a player would get after opening. Ordinary renders retain the initial-fit guard and crop inspection bypass. I found no lost parent behaviour in the reviewed paths.

## Independent checks

- Used the supplied reference DLL after verifying its SHA-256. .NET 8.0.133 Release solution and separate Release UI builds each had zero warnings and errors. The solution alone placed the UI in Debug. Module graph passed with 55 reachable modules and no cycles. Cell refusal recovery passed.
- `view25d-opening.test.mjs` passed 47 assertions, including both pauses, changed racks and species, exact angled and overhead views, later camera commands, closing and reopening, and fallback followed by retry. Additional recording-host probes matched post-open focus, Overhead and zoom after settling.
- In scratch copies, reconstructed the conflict from the common ancestor and both parents. Ran the relevant opening-test sections against three resolutions. The target ending alone uncovered missing trees after shader request 1. The feature ending alone and restoring immediately before the feature render both gave the wrong first angled draw.
- Chromium with GL, 180-second timeout per run, at 1280×720 and 1920×1080. `new-woodland-camera-browser.mjs` matched normal opening and Reset View at 123.8 m and zoom 1 at each size.
- At both sizes, `drive-reshuffle.mjs focused` passed 38 checks each for keyboard navigation, Overhead, panning, rack choices and optional inspection. The `fewer` runs passed 44 checks each, including full pose equality after reloading mid-walk and returning over the local bridge. Chromium used the driver's desktop and player stand-ins.

## Existing failures and limits

Compared the builder's paired logs for all 12 failing Node test files out of 59 and 16 failing older view scripts. Reported failing case names, error headers and printed actual/expected summary lines matched the target. For example, both camera scripts stop on the missing DOM mock at `tests/view25d-slice/test-camera-controls.mjs` line 182. Supplying only `elementFromPoint` returning the canvas in scratch let all 48 assertions pass on the merge.

In the browser logs both versions expect the old welcome step in walk and flow-a, time out waiting for the welcome button in walk-focus, and fail the same two ring checks at both sizes. Acceptance at 1280 expects title 2 and gets R1-2 on both versions. The builder's title-adjusted acceptance runs passed at both sizes. No new failure surfaced in these comparisons. Early exits leave later assertions untested where no replacement coverage ran.

I did not rerun the full legacy suites, the builder's browser matrix, cold benchmarks, Windows, Edge or Unity. I used the builder's timing and paired failure logs for those comparisons. All experiments stayed in scratch copies.

INTEGRATION DECISION: APPROVED
