# Independent review: Scenario 1 map playtest fixes

Commit reviewed: `ffebafe4a458757a39af276bc751225419349d3b`. Base: `946e48d0f45318fc2ec6044ff628693c1b264395`.
Reviewer: Opus 5.6, not involved in the build. Nothing in the reviewed work was changed.

**Result: all nine requirements are met. No blocking findings. Five notes.**

## Requirements

| # | Result | What I saw |
| --- | --- | --- |
| 1 Second-half outline | Met | White dashes around 0–20 m of Rack 1 after the walk returns. The corners matched the map projection to under 0.001 px after orbit, pan, zoom, Overhead, a collapsed side panel and a window resize. Hidden on Rack 2, back on Rack 1, kept after a reload, gone when the half is finished. |
| 2 Extend cards | Met | Source sample and Stand Snapshot use the same cards, count tiles and row spacing as the proposal. No clipped text with 2, 3 and 5 racks. |
| 3 Rack tab | Met | Tree-and-rack icon on the tab and tutorial badge. Mean DBH, basal area and the 15–20% guide are in the overview. |
| 4 Rack 2 walk removed | Met | Execute leads to Advance, then Stage 2. Saves stopped on `rack2-walk` resume at Advance, with or without `rack-overview` recorded. One already at Year 4 moved on to Stage 2. Completed stages stay completed. |
| 5 Card before the second walk | Met | Mentions only the second half of Rack 1. |
| 6 Concrete check | Met | Names spacing, Habitat Tree and basal area. Work Plan showed "50.3 → 49.8 · 1.0 % reduction · whole woodland", so "It covers both racks" is true. |
| 7 Order of teaching | Met | The question refers only to marks made in Rack 1. The two racks are side by side. Extend and its time saving are explained before Apply is asked for. |
| 8 Year 4 walk | Met | See below. |
| 9 Trunks and trees | Met | The three prompts and the Rack panel are changed. |

**Requirement 8.** With Rack 2 active, the button reads "Walk Rack 1 in 3D" and posts rack 0, marking allowed, kind `rack`, no `tutorialStage`. The bridge held `s1-follow-up`, mark mode, rack 0, and its snapshot was Year 4. I compiled the repository's own `RackWalk.cs` and `SessionAddress.cs` in a scratch project and gave them the messages captured from the browser. Both were accepted and produced `--ccf-bridge-rack=0 --ccf-walk-kind=rack`. The same messages with `tutorialStage: "follow-up"` were ignored. The coordinator's decision is correct.

## Findings

**N1 · NOTE · "Compare with proposed" loses its map rings in the second half of Rack 1.** New in this commit.
Reproduce: reach "Check the second half of Rack 1", stay on Rack 1, open Work Plan and choose Compare with proposed. The table lists 3 Crop and 2 to fell for Rack 2, but the map draws no proposal rings (0/0/0). Press E for Rack 2 and they appear (3/0/2). Same at both sizes.
Cause: `buildMapFrame` in `src/Ui/multi/main.js` (line 1082) now returns early for the second half too, without `extendPreview`. On the base only the first half and the waiting state did this. Adding `...(extendPreview ? { extendPreview } : {})` to that return restored the rings in a trial served only to my browser (3/0/2), with the outline still correct.
Not blocking: Compare is optional, its table is right, no mark or order is affected and none of the nine requirements depends on it. Worth fixing soon, because this card sends players to Work Plan.

**N2 · NOTE · Three trial-merge tests need new expectations.** See the next section.

**N3 · NOTE · Two older browser drivers still wait for the removed card.** `tests/s1-final-behaviour/drive-final-behaviour.mjs:433` and `tests/s1-tutorial-pacing-20261225/drive-pacing.mjs:671` expect `rack2-walk`. They cannot finish until those lines go. Found by reading, not by running them.

**N4 · NOTE · The wording test compares the lesson with a commit on this branch.** `mark-wording.test.mjs` reads `fe0593ce0` from Git. If the branch is squashed and that commit is lost, the test will fail. An ordinary merge is fine.

**N5 · NOTE · "First thinning guide" stays on the Rack tab after the first thinning.** It still shows at Year 4. The text remains true, so this is polish.

## The three tests in the trial merge

All are out-of-date expectations caused by these requirements, not product faults.

| Test | Why it fails |
| --- | --- |
| `map-welcome.test.mjs:13` | Expects 15 steps including `rack2-walk`. There are now 14 (requirement 4). |
| `wave3.test.mjs:18` | Expects the same old step list (requirement 4). |
| `wave3.test.mjs:79` | Expects the old Extend text (requirement 7). |

For whoever merges: `wave3.test.mjs:79` hides a second old expectation behind the first, `/press Q \/ E to switch/`. The card now says "Use Q / E to switch racks." In scratch copies with only these expectations updated, every test in both files passed, apart from one that skips itself.

## Tests and limits

- Only the permitted folders changed. The launcher, bridge and save formats are untouched. The whitespace check is clean.
- Both Release builds: 0 warnings, 0 errors. The pinned DLL checksum starts 9a99f781.
- Breaking the Rack 1 redirect, the old-save migration or the new wording in scratch copies made one relevant test fail each time.
- Changed expectations follow the requirements. The removed Rack 2 walk tests covered only the retired step.
- The supplied logs agree with the stated results: no new Node failures and no failures in the six Chromium runs.

## Extra Chromium checks

- My own route at 1280×720 and 1920×1080: every check passed, no page errors. It included a failed launch then retry for both walks, an approved plan at Stage 2 (clear refusal, nothing posted), and reloads.
- The driver's `cancelled` (40) and `fewer` (44) routes at 1280×720, which the builder had not listed: 0 failed.
- Rack and Extend tabs in the Scenario 1 replica and Scenario 2 (3 racks) at both sizes, and a custom 5-rack woodland at 1920×1080. All keep the ordinary layout with no outline. One rack is not possible because the engine requires 2 to 8.

To save time, my own route placed some marks through the local API and moved the saved tutorial step forward. The supplied `acts` and `browser` routes cover the full click-through.

## Not tested

- Real Windows, the real desktop app window and the real Unity player. The host and player were simulated against the real local bridge.
- `drive-save-continuity.mjs`, edited in this commit. My one 1280 run hit its 175-second limit with no output, so it shows neither a pass nor a fault. I did not run it on the base.
- Hillside Scenario 2, the built-in two-area woodlands, and surveys.
- The full Node suite and the six supplied Chromium runs were not repeated.

INTEGRATION DECISION: APPROVED
