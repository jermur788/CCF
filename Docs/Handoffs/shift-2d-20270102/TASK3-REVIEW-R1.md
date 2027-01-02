# Task 3 review, repair round 1: prominent Survey pin button

- Commit reviewed: `72709f1fdca85bbcdc97b9423507a23a8fff8ee4`
- Previous reviewed commit: `2762c51bb29e057f69d9bfe04a04c6a210a62f1f`. Base: `81ef65d16ddc4d2682a1cf62581ea3c1941ba452`
- Method: fresh Release build (0 warnings, 0 errors), then headless browser runs at 1920x1080 and 1280x720 with real mouse, wheel and keyboard input. Page state was read only to find squares to click and to compare results.
- My drivers show real scrollbars. The repository tests hide them. This matters for N1.
- Evidence: `~/ccf-scratch/shift-2d-20270102-evidence/task3/review-r1/`. `base-` files show the base page on the same server.

## Summary

All four findings are fixed. The heading, pin button and Clear undergrowth footer stay in view, and only the readings between them scroll. I found no new blocking fault.

## Checks

| # | Item | How verified | Result |
|---|---|---|---|
| 1 | F1: footer whole and on screen, Scenario 2, Years 0, 8 and 16 | VERIFIED (with screenshot). 14 squares per year and size; button and last note inside the panel on all | PASS, fixed |
| 2 | F2: readings legible with seedlings | VERIFIED (with screenshot). One value per row, no split words. Exposure is one line at 1920x1080 and two at 1280x720 | PASS, fixed; see N1 |
| 3 | F3: `layout.mjs` catches a dark button | Cream rule removed: fails on "cell-pin fill". Gold edge removed: fails on "gold edge". Unbroken copy passes | PASS, fixed |
| 4 | F3: `readings.mjs` catches Scenario 2 faults | Four breaks, all fail: footer pushed off, two-pair readings restored, scroll area removed, scroll area clipped with no scrolling | PASS, fixed |
| 5 | F4: `pin.mjs` race | 4 of 4 unmodified runs pass, two at a time. With cell replies delayed 400 ms, the old test fails and the new one passes | PASS, fixed |
| 6 | Pin button cream, gold edge, dark text, full width, pin icon | VERIFIED (with screenshot), both sizes and both scenarios | PASS |
| 7 | Clear pin: gold edge, cream text, same icon and size | VERIFIED (with screenshot) | PASS, see N2 |
| 8 | Scenario 1 with tutorial card, Year 0 | VERIFIED (with screenshot). 12 squares per size, nothing needs scrolling | PASS |
| 9 | Scenario 1, Stage 3 from the Saves dialog, tutorial card and up to 5 cohorts | VERIFIED (with screenshot). About 20 squares per size. Fits at 1920x1080; the worst square scrolls at 1280x720 | PASS |
| 10 | Mouse wheel | VERIFIED (real path). Reaches the last line at every year and size. Does nothing over the footer, see N4 | PASS |
| 11 | Keyboard scrolling | VERIFIED (real path). Page Up, Page Down, Home, End and Space work once the readings have focus | PASS, see N3 |
| 12 | Player can tell there is more | VERIFIED (with screenshot). Visible scrollbar beside the readings, and the next heading or table row shows at the edge | PASS |
| 13 | A newly chosen square starts at the top | VERIFIED (real path) after scrolling to the end | PASS |
| 14 | Opened details | VERIFIED (with screenshot). Last line ends 11 to 14 px above the footer; no sideways overflow | PASS |
| 15 | Focus order | VERIFIED (real path). Close, pin, readings, cohort table if present, Contributing trees, Technical details, Clear undergrowth | PASS |
| 16 | Focus visibility | VERIFIED (with screenshot). Blue ring on every stop | PASS, see N5 |
| 17 | Pending undergrowth clear, and removing it | VERIFIED (with screenshot). Footer stays whole, focus moves to Remove pending clear, and the square can still be pinned | PASS |
| 18 | Tree, Rack, Extend, Work Plan, Plant and Spot Clear panels | VERIFIED (with screenshot). Position, size, colours and text size of every visible element match the base at both sizes | PASS |
| 19 | Pin behaviour, data and tutorial wording | VERIFIED (real path) through `pin.mjs` and my runs. The diff changes only the button's label and class, and no tutorial file | PASS |
| 20 | Test changes are honest | See below | PASS |
| 21 | Files within the fence | 3 in `src/Ui/multi`, 4 in `tests` | PASS |
| 22 | Console errors in my completed driver runs | 0 | PASS |

I also reran `stand-map-keys` (PASS at both sizes), `stage3-checkpoints` at 1920 (PASS, exit 0) and the Scenario 2 page unit tests (15 passed). Accepted from the logs, not rerun: module graph, `golden.mjs`, `inspect-cell-layout`, ground-pin tests and `stage3-checkpoints` at 1280.

## Test changes

- **Survey-exit wait.** Honest. The Exit button waits for a server reply before it hides the survey, so checking at once was a race. The builder's log shows the same failure with the base page. The test still requires the survey to close: if it never does, the wait times out and the test fails.
- **`pin.mjs` wait.** Honest. It requires a new pick, loading finished and the right square.
- **`layout.mjs`.** Stricter than before. It now checks exact fill and edge colours.
- **`readings.mjs`.** Uses real controls and fails on all four breaks above.

## The exit code 143

This looks like an outside stop, not a fault. Code 143 is what a process returns when something sends it a terminate signal. PASS prints only after every check; a failed check or an unclean server stop would give an ordinary error exit. The stopped run and the builder's repeat logged identical output apart from the hash of the newly made save. My own run passed with exit 0. I could not identify what sent the signal.

## Blocking findings

None.

## Notes, not blocking

- **N1. Low.** At 1280x720 with a visible scrollbar, Exposure wraps as "-25% (−100 sheltered to +100 / exposed)". It reads clearly and splits no word. The base kept it on one line. `readings.mjs` reports one line because the shared test launch hides scrollbars. To reproduce: Scenario 2, Overhead, Inspect Cell, any square. Reserving no extra gutter, or running this test with scrollbars, would be optional polish.
- **N2.** Clear pin keeps a dark fill with a gold edge. As in the first review, I read this as the intended matching second state. The owner may want to confirm it.
- **N3. Low.** With the readings focused, Down Arrow does not scroll them. The arrow keys are map controls on this page. The other scrolling keys work.
- **N4. Low.** The wheel does nothing when the pointer is over the fixed footer. The scrollbar shows which part scrolls.
- **N5. Low.** The focus ring on the two details headings loses its left and right sides at the edge of the scroll area. The top and bottom lines stay clear.

## Commit reviewed

`72709f1fdca85bbcdc97b9423507a23a8fff8ee4`

APPROVED
