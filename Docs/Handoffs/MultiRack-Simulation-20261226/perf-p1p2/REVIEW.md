# Final independent review of 2D performance P1/P2

INTEGRATION DECISION: NEEDS CHANGES

Reviewed `8098128c6949fcc0313b7eca2d2e8dfd179a424b` against shared build `0a4bdcec999ef6e1133a1c5a9c79a2482d376b85`, focusing on the repair after `6b14c9449`. The review checkout differed only in this report.

Earlier reviews — cbab0585c NEEDS CHANGES (report at 905079ab5), d4820726f NEEDS CHANGES (report at 5d73836c5).

## One blocking finding

**Inspect Cell can still show “Reading cell detail…” after a refusal.** In `Tools/MultiRackSitkaP1Lab/src/Ui/multi/modes/interactive.js:129–139`, the refusal path depends on a successful rack refresh to repaint the panel. A transport failure returns without that repaint. The refusal also tells the player “The page now shows the current view” even though it kept the stale one.

Reproduce on the five-rack preset with Tree open in Inspect Cell. Mark a living tree as Crop through a second client. In the original page inspect a cell, allow the real 409 response, then reject only the following GET to `api/multi/stand` as offline. Wait for inspection to finish. I confirmed the heading was still visible 3.5 seconds later with `cellLoading` false and the refusal displayed. The shared build has the same fault at lines 125–130. This blocks because clearing loading on failed reads is an explicit repair requirement. I saw no data loss.

Repaint the cleared cell panel before waiting for recovery. If recovery fails, keep the refusal reason and offer Re-read without claiming the page is current. Cover the two consecutive failures in the browser check.

## Previous blockers

1. **Fixed.** Obsolete refusals no longer publish older views. A current refusal still explains why. Disabling the plan-change guard in the browser failed two starter checks, including the rollback after unmarking.
2. **Partly fixed.** No previous-year reading or announcement survived the tested year changes. Reordered successes kept the later choice and loads retired pending reads. The loading failure above remains.
3. **Fixed.** All six callers passing `callerDraws` arrange a draw. The living-tree path uses the competition reply or timer. Disabling the option failed four five-rack checks with 200 ms delay, each counting two draws with Extend open or collapsed. The held-rack check now requires exactly MA-C and the current plan.

## Shared branch and evidence

- Release UI built with .NET 8.0.133, zero warnings or errors. Frozen DLL digest matched before and after. File scope, authors, messages and execution trailers checked. No Core, package or forestry rule change found.
- Chromium on Intel UHD 630 passed five-rack cell readings 17/17 and old replies 6/6. Extra probes reordered two reads and released a held success after real save/load on two and five racks. Faults were injected in the browser only.
- Both builds passed the 1280×720 Scenario 1 reshuffle browser route 66/66, including five visible competitors on approved Fell and Crop trees and Tab after mouse actions. Both matched on angled and overhead contours, toggles and engine ground height after marking. The baseline draw count was logged separately from the feature assertion. The two edited Scenario 1 drivers follow the changed Habitat card via E and the Tree Table, retaining R2-13 and all subsequent assertions.
- Paired three-sample medians support the handoff. Five-rack server reads went from 233 to 9 ms, selection from 50 to 1 ms and Crop from 46 to 26 ms. Two-rack time to paint went from 465 to 98 ms for selection, 356 to 77 ms for Crop and 659 to 91 ms for Fell. Each feature action drew once.

I did not repeat the full suites, both edited drivers, every timing and stand combination, the screenshot sweep, older or damaged saves, crash recovery, Unity or other platforms. No integration run. Review servers and browsers stopped.
