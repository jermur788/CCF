# Scenario 1 tutorial reshuffle independent review

Reviewed `3b9e955d1371a671bcf85dff5a95ade8f9b8459f` against `7da86c9d760d6acf17bc748ecb466525d6cfd154`. The last commit adds only the handoff and five screenshots. Code and tests end at `5e34dcb80d4ceee3060aec3c028bbbe843bd3fc0`. Paths below are relative to `Tools/MultiRackSitkaP1Lab`.

## BLOCKING 1 — The first-half hint contradicts the one-or-two instruction

`src/Ui/multi/tutorial/lessons/01-reading-releasing.js:233-234` and `tests/s1-tutorial-reshuffle-20261225/reshuffle.test.mjs:149-158`

Reach **Choose Crop Trees across the first half of Rack 1** and open **Show me how**. The card says “For each one, pick one or two competitors to fell.” The expanded hint then says “If a crown already has room on every side, you can leave its neighbours alone.” That gives the learner a second answer of zero on the same card. I reproduced this at both sizes. Requirement 4 asks for consistent guidance.

The test claiming no other number is suggested passed on this exact text. It searches for selected numeric phrases and a positive match anywhere in the step, missing the exception in the hint. Remove the conflicting guidance and cover the expanded hint directly. Keep the choice voluntary and the finish button available.

## Notes

- **N1 — Approved recap reports zero rivals.** At `src/Ui/multi/tutorial/runner.js:1106-1108` and `src/Ui/multi/tutorial/checks.js:374-379`, finish the first half with rivals, open Work Plan and approve on the walk card. The recap changed from three first-half rivals to zero, including after reload. It counts only pending orders. Edit plan restored all four order IDs, including the rival beyond halfway. The player can continue. Consider hiding the recap while approved or including approved orders.
- **N2 — Map marks count toward a later empty walk.** At `src/Ui/multi/tutorial/runner.js:1469-1476`, choose **Mark it on the Woodland Map instead**, add a second-half Crop Tree and rival, then walk Rack 1 and return without editing. The bridge reported an empty changes list, yet the card advanced to the overhead scan. The comparison starts on entry to the step. The handoff describes a walk with no changes as leaving the half open. The marks remain editable and the flow continues. Clarify that distinction in the handoff or cover this mixed route explicitly.

## Checks on the reviewed commit

- Release UI build with SDK 8.0.133 passed with 0 warnings and 0 errors. Module graph passed with 55 reachable modules, no cycles and one module script.
- All 52 unit files passed, including 29/29 new tests. The initial stands harness timed out looking for the system runtime. The complete rerun used the installed runtime explicitly.
- Chromium ran six driver modes at each size, 12/12 runs and 298/298 checks. Each of 1280×720 and 1920×1080 passed acts 46, cancelled 22, browser 19, fewer 12, rings 19 and base 31. No reported page, console, HTTP or CSP errors. The driver’s base mode here ran on the reviewed commit.
- Audited all 38 changed files including 23 edited older test and helper files. No unrelated assertion loss found. The returned-walk branch of the loader test now goes straight to the scan. The cancelled route retains the map, reload, second-half rings and receipt checks. The no-fixed-count wording moved to the explanation and remains asserted. The wording pin identifies the lesson change.
- File fence, added-text privacy scan, screenshot inspection and diff whitespace check passed. All five commits carry the execution trailer. No new simulation calculations, grading, clearfelling option, corridor wording, inline styles or tree mesh or asset changes found. The reference DLL SHA-256 before and after was `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

## Independent browser probes

Used scratch scripts outside the checkout with the shared server, bridge and canvas helpers. For comparison, served all seven changed UI files from the base over the same unchanged server. Checked the cards at both sizes and traced the five stem pictures through the Tree Inspector and competitor rows to their shared icon definitions.

- With the all-controls preference enabled, changed Woodland and Regeneration lenses, used G, Tab and Shift+Tab, switched racks with E and Q, toggled Overhead and crown opacity, changed selection and added marks. No missing designation in 330 base and 307 reviewed frames. All 110 base and 103 reviewed on-screen pixel samples retained ring colour. Opening and closing Extend after designating R2-13 kept both designations on both versions.
- With only Habitat suggestions on and candidate reads delayed by 500 ms, retained a Crop Tree and added a rival. Suggested rings went from 2 to 0 to 2 on the base across 117 frames. Both remained throughout 106 reviewed frames. The designated ring never dropped in either run.
- Resumed actual old combined-card progress on the figures and continued to Check my marks. Old walk-card progress resumed on the walk card with the new check counted as passed. Opening marks survived a Habitat-first sequence with three Crop Trees and four rivals.
- Approved, reloaded and reopened the plan, simulated unavailable live marking and a throwing desktop host, then retried. Let the real 60-second lease expire after adding a second-half Crop Tree and rival. Both survived with all five pending orders. Reloading and finishing on the map reached the overhead scan. The supplied driver also completed the full plan, R2-13, Extend, execution and optional Rack 2 walk.

No real Unity player, packaged desktop app, Windows or screen reader was tested. The browser used a desktop host stand-in and the local bridge. Older browser drivers, including the reported intermittent walk-focus HTTP 409, were not rerun. No integration was performed.

NEEDS CHANGES
