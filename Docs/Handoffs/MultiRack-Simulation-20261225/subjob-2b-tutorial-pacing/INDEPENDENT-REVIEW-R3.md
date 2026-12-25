# Sub-Job 2B independent review of Repair 2

Reviewed `ba5775ac9991b51188b07d237e06573731c79ee1` against merge `74bd40bd36e4ad9fb342f5aba6026f60f07ecdda` (12 files). Only handoff material changed after tested code `e52c16cac436edfde18eb2b13e1e5fc2d40ee03b`. All 39 files relative to trunk `ae318617e37c510c8d6b843a8d929e0476cabfce` are in scope. All 14 commits carry Executed-By. Both diff checks passed. I found no new simulation maths, inline style attributes, naming, path or racks wording violations.

## Blocking finding B1 — The spotlight can stand in for an unreadable Snapshot heading

At 1280×720 run `drive-pacing.mjs` with `empty transparent`. In memory replace only the stylesheet addition in the existing browser route with `#year-heading { color: var(--panel) !important; }`. Keep every assertion. The driver passed **42/42**, including opening, the heading cue and reopening. The Year 4 screenshot showed a gold frame with the heading almost indistinguishable from the dark panel. This simulates a foreground token accidentally using the panel colour. The unmodified app displayed the heading correctly.

With `color: transparent !important` the frame was completely empty. Both `snapshotOnScreen` and the spotlight check still returned true. Adding `box-shadow: none !important; outline: none !important` made both return false. In `tests/shared/on-screen.mjs` lines 37–39, 54 and 65 the rounded clip includes edge pixels, and hiding the entire element changes its decoration too. Twelve changed pixels can come from the spotlight alone. The heading check at line 95 explicitly requires the heading in addition to the chart.

Check the text separately by comparing the heading with only its glyphs suppressed while keeping its decoration fixed. Add a negative control with the real spotlight intact. Also consider the difference between a foreground filter and the UI's backdrop blur. In a separate probe `#pane-history { filter: blur(8px) }` left the entire Snapshot illegible while both checks returned true. Pixel changes alone do not prove readability.

## Review 2 findings

- **B1 fixed.** Finish both halves empty, protect R2-13, retain R1-99, queue R1-93, remove it, queue it again and retain R2-1. The zero proposal now leads to manual Rack 2 felling. Closing Extend, Edit plan, reloading and reading again, and felling Rack 1 in the same year all recovered. Taking back R2-1 restored Apply. Normal Extend still applied directly.
- **B1 follow-up fixed.** Removing R2-2 through Tree left zero orders and both buttons hidden. The recovery card appeared and cleared on re-adding R2-2. Work Plan removal, a Rack 1-only draft, approval, Edit plan and older progress also gave the right instructions.
- **B2 exact reproduction fixed.** A transparent ancestor now fails as expected. The separate false pass above still blocks the required visibility check.

## Independent checks

Release UI build with SDK 8.0.133 passed with 0 warnings and 0 errors. The pinned core digest matched before and after. Module graph passed with 55 reachable modules, no cycle and one module script. Node 22 pacing passed 27/27. The wording and stage files passed all 3 Node subtests, including 25 stage assertion groups. The pin matches the lesson at `4d477695`. The two-order fixture now exercises the intended approval card with one order per rack and retains the guardrail assertions.

Chromium with GL and Playwright 1.66.1, fresh servers and 180-second limits. Each column gives passes / failures. All fault-run failures were expected.

| Route | 1280×720 | 1920×1080 |
| --- | --- | --- |
| nothing | 49 / 0 | 49 / 0 |
| dropped | 51 / 0 | 51 / 0 |
| few | 50 / 0 | 50 / 0 |
| few transparent, including the older History position | 41 / 4 | 41 / 4 |
| empty transparent | 39 / 3 | 39 / 3 |

Additional in-memory probes at 1280×720 used the real UI. The older Extend position passed 58/58 with two untick and retick cycles, wrong source and return, an aborted preview and successful retry, then the zero-offer reproduction. The wrong source produced the accepted 409 and console entry. The forced abort logged its expected network error. Frame sampling showed the normal card during some pending reads, then the correct settled card with no repeated switching. Reload starts on Extend until it reads the racks. By-hand advice for marks alone is appropriate because applying only marks cannot satisfy the felling step.

The Tree removal and visibility probe passed 46 and failed 1, the transparent heading. It rejected a transparent or completely clipped chart and an off-screen or transparent pane. It accepted a readable 85% pane, a fractional translation and the restored pane. A diagnostic repeat passed 38 setup checks and recorded nine additional CSS comparisons, including the decoration and blur cases above. The full theme-colour run is counted separately under B1.

Movement and Overhead came first. The guided example could be undone, both halves could end empty, and the 5–7 m spacing guidance and separate Habitat and Extend lessons remain. I saw no prescribed-cut grading. The first review showed Snapshot alone and the first History prompt came at Year 8.

Older progress used browser IDs on a live session. I did not repeat disk save qualification, the broad regression suites, the real 3D walk, desktop or Windows checks, Unity, Core.Tests, Phase1Save.Tests, selftest or the full 2D gate. No integration performed.

INTEGRATION DECISION: NEEDS CHANGES
