# Independent review of the Review Snapshot check and draft card

Reviewed `7511d3a8559db303933a8bed19413f0af9dc8d6d` against `ce5f07f12cc1b1b7d0a6d27655201b4628574b86`. Only the handoff and card image follow tested code `02931b25521a39e528215a72c03e5f642235058f`. All six changed files are in scope. All five commits carry Executed-By. The diff check passed.

## Findings

No blockers. The earlier B1 false pass is fixed. The same spotlight can remain visible while both the heading and Snapshot checks reject the unreadable words.

The helper keeps the same bounds, hit tests, visibility checks and optional text matching. The white and black reference images locate glyphs. In the actual contrast comparison the helper changes text fill or SVG stroke, preserving the element, background, shadow and outline. It also checks for blur outside the letter edges. I compared the pacing, extend-compare, final-behaviour and flow-a callers. History still requires the cued button in view and now measures its clock strokes. The narrow layout shows only that icon. The old whole-button comparison could count decoration alone. I found no material loss of coverage.

The sole lesson changes are the requested sentence “Look through the trees you marked to keep in Rack 1 and the rivals you marked to fell.” and the help ending “trees to fell.” The pin matches wording commit `48ec0a080ea17ff8776d0045935b7c5c05174193`. I inspected the rendered 1280×720 draft card. The note fits and the controls remain visible.

**Nonblocking notes.** Open the draft card and the continuation still says “Compare Rack 2”. This unchanged label may suggest a comparison action. The visual check does not verify wording. Chart text and stroke use separate searches, so if multiple charts fit, they need not come from the same rack. This does not affect the agreed faults, which spoil every Recovery line.

## Independent runs

Release UI and LauncherHost builds with SDK 8.0.133 each passed with 0 warnings and 0 errors. Frozen core SHA-256 matched before and after. Module graph passed with 55 reachable modules, no cycle and one module script. Node 22 passed 27 pacing and 2 mark-wording tests, 29 total with no skips.

Chromium with GL and Playwright Core 1.66.1, fresh servers, 180-second limit per run. Counts are passes / failures.

| Run | 1280×720 | 1920×1080 |
|---|---|---|
| Pacing few | 63 / 0 | 63 / 0 |
| Pacing empty | 66 / 0 | 66 / 0 |
| Empty transparent | 39 / 3 expected | — |
| Few offscreen | — | 41 / 4 expected |
| Extend-compare guided | 20 / 0 | — |
| Final-behaviour | 56 / 0 | — |

The deliberate failures were opening, heading cue and reopening, plus the later return in few. Both healthy empty runs passed 40/40 first looks each, ten with and ten without the frame on opening and again on reopening. Both healthy routes at both sizes passed all nine committed fault controls and immediate recoveries.

## Independent fault reproduction

In an in-memory copy of the empty driver, stop the normal journey at the first growthResponse review. Insert each rule separately with CSSStyleSheet.insertRule and important priority. Check computed styles, spotlight class and solid outline, then test the Snapshot and cued heading with zero retry time. Remove the sheet and immediately retest. Both sizes rejected 9/9 faults and recovered 9/9 times.

| Target and fault | Result at both sizes |
|---|---|
| Heading colour var(--panel) | Snapshot and heading rejected |
| Heading colour transparent | Snapshot and heading rejected |
| Pane filter blur(8px) | Snapshot and heading rejected |
| Pane filter opacity(0) | Snapshot and heading rejected |
| Pane opacity 0 | Snapshot and heading rejected |
| Pane filter opacity(0.04) | Snapshot and heading rejected |
| Pane translated horizontally by −300vw | Snapshot and heading rejected |
| Recovery polyline stroke var(--panel) | Snapshot and stroke rejected, labels and heading passed |
| Recovery polyline stroke transparent | Snapshot and stroke rejected, labels and heading passed |

I then ran the committed negative-control loop with the base judging functions in memory. The combined shortened runs produced 58 passes / 5 expected failures at 1280 and 60 / 3 at 1920. At both sizes the base wrongly accepted blur and both damaged lines. At 1280 it also accepted both damaged headings. The controls caught every one of those regressions.

I did not run other browser variants, flow-a, the wider unit suite, Core.Tests, Phase1Save.Tests, selftest.sh, the full 2D gate, Unity or Windows checks.

INTEGRATION DECISION: APPROVED
