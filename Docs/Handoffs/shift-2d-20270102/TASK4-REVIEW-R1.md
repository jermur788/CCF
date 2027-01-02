# Task 4 review, repair round 1: Stage 3 loading an earlier save

- **Commit reviewed:** `aaf6e9e971e7dfce5582ba20c02f9085cb0873ed`
- **Previously reviewed:** `b60b3ef07774c7a3c40447e909f9eabf658f9295`. **Task base:** `cb12125c380153b3f73e889c89fed263b40d56bc`
- **Reviewer:** Claude Opus 5.6, medium effort, a fresh reviewer from a different model family. No product or test file was changed.
- **How:** Release build (0 warnings, 0 errors), headless Chromium, real server, real save slots and page controls. The stand-ins were the desktop message receiver and a bridge client acting as the 3D player. For old progress, the base page files were served first, then this version.

## Result

F1 is fixed as a class. I loaded every kind of save from every Stage 3 card, from the completed card and from a paused completed stage. The card matched the loaded woodland each time. I found no false completion, dead end, early review or blocked review. No blocking finding.

## Load matrix

Six real saves were used. Each row below was loaded from all ten starting points: the eight Stage 3 cards, "Stage 3 complete", and Stage 3 completed then paused. That is 60 loads at 1280x720. The 12 loads from step 8 and from "Stage 3 complete" were repeated at 1920x1080.

| Save loaded | Card shown |
|---|---|
| Before planting | Plant your first beech |
| One queued | Find a second spot |
| Two queued | Check both beech in Work Plan |
| Approved, not executed | Check both beech in Work Plan |
| Just executed | Give the young trees a growing period |
| After the review, Year 12 | What happened to the young trees? (stays complete if Stage 3 was already complete) |

From the first two cards, the player stays on that reading card. Finishing the reading moves the lesson to the card in the table. From the paused state, the card was checked after Continue Scenario 1.

## Checks, one by one

| Item | How verified | Result |
|---|---|---|
| F1 route A: step 7, load the one-beech save | Real controls, both sizes. Executing that one beech leaves the card asking for a second, and Advance is refused. Finished with two | VERIFIED (with screenshot) |
| F1 route B: step 8, load the one-beech save | Real controls, both sizes, then finished with two beech and a new four-year review | VERIFIED (with screenshot) |
| Full load matrix | Real saves, 60 loads at 1280 and 12 at 1920 | VERIFIED (real path) |
| Review not passed early or blocked | Second beech planted in Year 12: review waits for Year 16, including after reload and loads back and forth, 1280 | VERIFIED (real path) |
| "Revisit this patch at the next review" | Real refusal, reload at steps 7 and 8, its own saves loaded, an unrelated save loaded, then finished, both sizes | VERIFIED (with screenshot) |
| Progress from the previous Stage 3 version | Base page played to all six old cards, plus approved, oak, revisit and completed cases, then this version opened, 1280 | VERIFIED (real path) |
| A slot saved by the previous version | Old one-beech slots at Years 8 and 12 loaded in this version, 1280. See N1 | VERIFIED (with screenshot at Year 8) |
| Beech planted that later died | One of two beech really died in Year 11. Resume, loads and reload stay on step 8, and Stage 3 finishes, both sizes | VERIFIED (with screenshot) |
| Beech that grew into adult trees | Both had grown up by Year 20. They still count after loads, 1280 | VERIFIED (real path) |
| Agent Stage 3 Checkpoint | Loaded at the start and from Stage 4, 1280 | VERIFIED (real path) |
| My Stage 3 Checkpoint | Saved with one beech queued, then loaded from step 8, 1280 | VERIFIED (real path) |
| Page reload at steps 7 and 8 | Real reload, 1280 | VERIFIED (real path) |
| Stage 4, then load a Stage 3 save | Three Year 8 saves, 1280. Stage 4 pauses, keeps its place, and resumes from Year 12 saves. Stage 3 stays complete | VERIFIED (with screenshot) |
| Full happy path to Stage 4 | Map beech, Rack 2 pin, walk, second beech, Approve, Execute, Year 12, Stage 4, both sizes | VERIFIED (with screenshot) |
| Unity player behaviour | Not run | NOT TESTED (Unity out of scope) |
| Stage 1, 2 and 4 lessons identical to base | Exported lesson objects compared | PASS |
| No Stage 3 wording changed by the repair | No lesson file changed. The runner diff changes conditions, not text | PASS |
| `stage3-loadback.mjs` on this commit | Rerun at both sizes: pass, 0 errors | PASS |
| That driver fails without the repair | Builder's logs against the earlier code show both routes failing. I also broke three parts separately: the two-beech check on steps 7 and 8, the completed-stage check, and the planting date | PASS: all three failed as they should |
| Changed expectation about dead beech | Diff read. It matches the brief and the real death above. It adds a check that a planting still needs its engine ID | Honest |
| Other test changes | Diff read. New cases only, nothing removed or loosened. `chapter2` and `continuity` rerun and pass | Honest |
| Legacy `drive-50yr.mjs` | The two logs are identical: both stop at the Stage 2 review, looking for "Year 4" | Same failure on both commits |
| Other reported passes | Golden, graph, two-beech, checkpoint, progress, reshuffle, pacing, planting, playtest and bridge logs inspected, not rerun | Logs agree |
| Files changed | Two tutorial files and three test files | Inside the allowed folders |
| Builder's route screenshots, `11-route-a` and `12-route-b` | All four opened. Each shows "Find a second spot" with one order pending | PASS |

## Notes, not blocking

- **N1 (minor).** A slot saved by the previous version holds no record of the old one-tree lesson. Loading it sends a one-beech player back to plant a second beech, even if they had already reached the Year 12 review. They can carry on and finish, and the save is unharmed. Progress that stays open across the update, or is saved again in this version, keeps its place.
- **N2 (existing behaviour).** An approved plan is saved as a draft, so it needs approving again after loading. The card says so.

## Limits

- I also tried "Restart Scenario 1" from the completed Stage 3 card. My driver did not finish it, so it is **NOT TESTED** here. It was not on the requested list.
- Free space on the system drive briefly fell to 19.93 GB during that last try. I stopped testing and cleared my own build output, which returned it to 20.24 GB.

## Evidence

Screenshots, drivers and logs are in the shift evidence folder under `task4/review-r1/`. F1 is shown by `f1-a-*`, `f1-b-*` and `f1-finished-*`.

APPROVED
