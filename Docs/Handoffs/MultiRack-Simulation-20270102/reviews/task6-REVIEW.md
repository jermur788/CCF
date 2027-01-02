# Task 6 review: Stage 4 Sessile oak goal and 8-year skip

Commit reviewed: `b522ee2edd75310914eaa4632f36f2fa1591a9a3` (base `b743a39ddfdede15794fac931f9b71a2f3e49e79`).
Independent read-only review. Headless Chromium, real clicks, real local server, engine and Save v3. Old Stage 4 progress was made by playing a base build, not written by hand.

## Result

No blocking findings. Three notes.

## One-by-one

| Item | Result | Evidence |
|---|---|---|
| Release builds | PASS | Solution and UI project: 0 warnings, 0 errors |
| Module graph | PASS | 64 modules, acyclic |
| golden.mjs | PASS | Exit 0, 18.8 s |
| stage3-two-beech.mjs 1280 | PASS | Exit 0, no console or page errors |
| stage4-oak.mjs 1280 | PASS | Exit 0; recorded years listed through Year 40 |
| Other tests run | PASS | Checkpoint unit tests 12/12, time safety 56/56, course checks 12, Core cycle skip 7/7, square-ground 1280 |
| Every skipped year is real | PASS | Three 8-year skips against 24 single years from one save: view, trees, ecology, oak and annual records identical at Years 20, 28 and 36. Saved files differ only in slot label, time and checksum |
| Save v3 after long skips | PASS | Schema 3. Reload identical at Years 36 and 45 |
| Interrupted skip | PASS | Requests aborted at 5, 30 and 80 ms stopped at Years 16, 19 and 24, one record per year, and the next Advance worked. Page reload mid-skip left unbroken history |
| Open work blocks | PASS | Nothing sent, year unchanged, reason shown |
| Quick repeated clicks | PASS | Three fast clicks on confirm: one request, Year 12 to 20. Double click on the menu item only opens the dialog. Cancel is focused; Esc sends nothing |
| Engine refuses bad targets | PASS | Wrong target or cycle count: 409 `InvalidTargetYear` |
| Target shown equals year reached | PASS | 20, 28, 29, 32, 37, 40, 45, 48, including starts between reviews and after a Fell |
| Lesson accepts landing past 4 years | PASS | 12 to 20 completes the review step |
| Thinning between skips | PASS | Fells at Years 20 and 29, then on to Year 45; the next review moved with each Fell |
| Oak goal counts only planted oak | PASS | One or two pending, approved, and one executed all stay on the step. Two executed completes it |
| Stage 3 oak counts | PASS | Card opens with "One Sessile oak planted. Find a second spot." |
| Different racks | PASS | One in each rack completes it |
| Oak that dies | PASS | Dead oak stay in the engine list. Both died (Years 13 and 23); no step went back and the course finished at Year 48 |
| Removed orders | PASS | Card and highlight return to planting |
| Very shaded squares | PASS | Two dim-square oak accepted and completed the goal. No dead end |
| Thinning first | PASS | Fell, Approve, Execute, then planting guidance returns |
| One useful highlight | PASS with note 2 | Never more than one highlight seen |
| Reload and load at each new step | PASS | All seven steps, finished and free play; repeated switching between slots |
| Old Stage 4 progress | PASS | Steps 1-3 keep their place. Later unfinished steps go to the oak goal. Finished courses stay finished |
| Replaced or older slots | PASS | A replaced slot never borrows the old step. Stage 3 slots pause the lesson; Year 12 slots return to the right card |
| Bookmark damage | PASS with note 1 | Missing, wrong type, wrong checksum, unknown step, false step and bad target all land safely. One small entry per slot name; 8 KB total after seven slots |
| Skip availability | PASS | Hidden in Stages 1 and 3, on the Stage 3 complete card, and in Stage 4 before the oak goal. 8 years from the review step; 12 years from Year 20. Offered after finishing and while paused |
| Pause, skip, continue | PASS | Returns to the oak goal at Year 20 and can be finished |
| Restart and Replay | PASS | Year 0, first card, Stage 4 record and bookmarks cleared |
| Scenario 2 time menu | PASS | Menu, confirmation and summary text identical on base and candidate |
| Small items | PASS | Keyboard zoom closes the light popup; Shift+F10 is listed |
| Wording | PASS | Short and plain. Says oak may struggle or die. Button names match |
| Stage 1/2 wording, fixtures, Save v3 format, baselines | PASS | No changes in the diff |
| Edit boundary | PASS | Only `src/Ui` and `tests` changed |
| Year maths in JS | PASS | Years and targets now come from the server. 8 and 12 remain only as label text until the preview arrives |
| New tests fail on the base | PASS | stage4-oak fails on the base at the oak goal, step order and skip checks |
| Could the new test pass with the feature broken? | No route found | It uses real clicks, checks engine planting, sent cycles and each recorded year, and compares with eight single years |

## Findings

**Blocking:** none.

**Notes**

1. **Missing lesson record (robustness).** `runner.js` `lessonTimeOptions` and `restoreStageFour` read the lesson record without checking that it exists. If browser storage names Stage 4 as active but has no record for it, loading a Scenario 1 save throws and the load does not finish. The base build recovers to the first card. Reproduce: delete `lessons['s1-04-expanding-light']` while `activeLessonId` still names it, then load a slot. I found no normal route: every path in the code that sets the active lesson creates the record first, and Restart clears both. Saves are not harmed. Using `lessonEntry(...)` in both places would fix it.
2. **Highlight with open work.** On the review step with an unfinished order, the highlight stays on Advance Year, which refuses. The card does say to finish or clear the work in Work Plan. The highlight code is shared and unchanged, but the old Stage 4 went back a step here instead.
3. **Loading a Stage 3 slot pauses Stage 4.** After that, loading a Stage 4 slot needs Continue Scenario 1. The pause rule is unchanged from the base.

## Not verified

- Woodland Builder menus were checked in code only. They use the same non-Scenario 1 path as Scenario 2.
- Stage 2 skip availability was checked in code only; it uses the same rule as Stages 1 and 3.
- My own 1920x1080 run covered Stage 3 to the oak goal and slot loading. The long-skip journeys were at 1280x720.
- No real 3D walk, Unity or Windows check.
- The builder's 155 save tests and UnityBridge tests were not rerun.

APPROVED
