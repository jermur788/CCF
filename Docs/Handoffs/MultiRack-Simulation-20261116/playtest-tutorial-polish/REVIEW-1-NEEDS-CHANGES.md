# Independent review: Scenario 1 tutorial polish, Stages 1–3

- Commit reviewed: `ae9d01006174c1fa7984d70c1627d82038039668`
- Base: `4e9f838d7fa9c87baae062227ccb6517e4b80547`
- Result: **one blocking finding**, with a small fix inside the tutorial folder. Everything else asked for is in place and works.

## Blocking finding

### B1. Stage 2's first card says the candidate switches start off, but one rack's switch can still be on

The `review` card says "Show Crop Candidates and Show Habitat Candidates start switched off because you're checking the Crop Trees you've already marked. Press Tab to step through your Crop Trees."

The switches are stored separately for each rack (`store.js`, `rackFilters`). Starting a stage resets only the active rack (`tutorial/runner.js:348`). The reset itself is old. The base card told the player to make sure both switches were off. The new card states that they already are, so the sentence can now be false. Only the collapsed "Show me how" text still mentions the switches as a condition.

Reproduced at 1280x720 through normal play, with no edited state:

1. Play Stage 1 and leave Show Crop Candidates on in Rack 1 at "Finish Rack 1", as that card asks.
2. At "Carry Across to Rack 2", use the by-hand route from "Show me how": press E, turn on Show Crop Candidates, then mark a Crop Tree and a rival.
3. Continue past pruning, approve, execute, skip to Year 4, finish Stage 1 and click Start Stage 2. Rack 2 is active with its switches off.
4. Press Q for Rack 1. Show Crop Candidates is still on and the halos are showing.
5. Press Tab. It selected tree R1-55, which is not one of the player's Crop Trees. The card still says Tab steps through "your Crop Trees".

On the Extend route Rack 1 stays active, so the sentence is true there.

Suggested fix: in `startLesson`, clear the switches for every rack, for example with `state.rackFilters.clear()`. Then repeat the steps above.

## Notes (not blocking)

- **N1. The Work Plan list jumps during the pruning step.** Open the Work Plan, expand Pending Tree Orders and remove an order. While the eligible trees are re-read, the pruning button is briefly disabled. The highlight moves to Continue and back, and `scrollIntoView` then moved the list from 200 to 544 px. Someone removing several orders loses their place each time. Removing orders in the Stage 2 approval step causes no such jump.
- **N2. "It's Year 8" is untrue if Stage 3 is started directly.** The Learn list allows this. At Year 0 the card still says "It's Year 8" and "after two thinnings". Continue works, so nobody is stuck. "By Year 8" would avoid the claim.
- **N3. Emptying the Stage 2 plan points the wrong way.** After removing every order, the Tree tab highlights the side panel's Work Plan tab, although there is nothing to approve. The rival list would be a better target.
- **N4. The screen-reader cue can go missing.** Moving from `competitors` to `wave2` keeps the highlight on the same rival list, but the page's own cue cleanup removes the hidden "Next tutorial action" description and the runner does not restore it. The visible outline is correct.
- **N5. Existing problem, also on the base build.** Approve, choose Edit plan, approve again, then execute: "Review, Approve & Execute" keeps waiting although the card says the work was carried out. Edit plan loses the recorded link between Rack 1 rivals and their Crop Tree. The new pruning step gives players one more reason to use Edit plan. Marking and executing another Rack 1 rival is the expected way out; that worked after Cancel approved plan, which loses the same link. This deserves its own task.

## Owner requirements

| Item | Result |
|---|---|
| `crop`: Rack 1 already active; selecting a tree opens the Tree tab | Met. Tab and a map click from the Rack tab both opened the Tree tab. |
| `mark`: wolf tree explained, old phrase gone | Met |
| `habitat`: H and the button both named, button highlighted like the Crop Tree button | Met. Uses the real label. |
| `prune`: short, explained, highlighted, never blocks | Met. See routes below. |
| `advance1`: only the small arrow highlighted | Met, including with the menu open. |
| Stage 2 `review`: one sentence on the switches, one or two trees | Pacing met. The sentence is B1. |
| `wave2`: candidate reminder | Met and accurate. |
| No early highlight on the top-right Work Plan button | Met. Only the lower View Work Plan link or the side panel's tab is highlighted. |
| Stage 3 opens with History; planting patch or ground square; Select Tree highlighted | Met |
| "Racks" only; no forestry math in JS; no personal names or host paths | Met in the diff and commit message. |

**Copy checked against the engine and screen**

- **Candidate guide:** `CropCandidateSpacing.cs` does not measure crowding. A marked Crop Tree keeps its flag if it meets the basic size, crown and form rule. The card correctly says the guide "can flag" existing Crop Trees and tells the player to check the rivals.
- **Pruning:** orders are only carried out on Execute, and the section sits below Pending Tree Orders, as the card says.
- **Four-year skip:** the menu reads "Skip to Review · Year 4" and asks for confirmation.
- **History:** muted gold bands labelled "Thinning executed" appear at Years 0 and 4.
- **`progressReleaseNote`:** the change is appropriate. The step does require two removals, so the old "there is no total you have to reach" was wrong. The text is used only by this step.

## Test files

I ran all 35 Node test and contract files on both commits. All 35 pass on the base. **Nine fail on this commit, not seven.** The builder missed two because their list covered only 11 files. After updating only the superseded expectations in external copies, all nine pass. I found no hidden regression.

| File | Verdict |
|---|---|
| `playtest-ch1-ch2-fixes/fixes` | Superseded: pins the old inline highlight code. |
| `stage1-playtest-polish/stage1-polish` | Superseded: step order without pruning. |
| `tutorial-planting/chapter2` | Superseded: Stage 3 without History, the old highlight code and the Rack tab instruction. |
| `tutorial-s1-50yr/stages` | Superseded: step lists, History in Stage 2 and old review copy. |
| `wave3-stage1-tutorial/wave3` | Superseded: 12 cards, old copy and the Rack badge count. |
| `wave4-stage1-fixes/wave4` | Superseded: 12 steps. |
| `encyclopedia/encyclopedia` | Superseded: step order, button wording and a lookup table that could not be edited. The new links use a fallback in the lesson data. |
| `time-safety-shortcuts/time-safety-shortcuts` (not reported) | Superseded: old `wave2` wording, and a ban on "press H" from when H meant History. H now marks a Habitat Tree, as the owner asked. |
| `wave2-stand-inspection/wave2-stand-inspection` (not reported) | Superseded: expects "Add to Fell plan"; the card now says "Add 1 to Fell plan". |

All nine files need updating before or with integration.

## What I ran

- SDK 8.0.133. Release build: 0 warnings, 0 errors. Module graph: pass. Only five files changed, all in the tutorial folder. Whitespace check clean.
- Real Chromium. At 1920x1080: Stage 1 through to the start of Stage 4. At 1280x720: Stage 1 to the start of Stage 2. A base build was used for comparison.
- **Pruning routes:** skipped without opening the plan; queued; nothing eligible; plan already approved; plan edited; plan executed while the pruning card was still showing. Continue always worked. Without Edit plan, early execution moved straight on to `advance1`.
- **Other routes:** wrong rack (refused with the Rack 1 notice), rack and tab changes mid-step, collapsed side panel, minimised card, Escape then Show me how, menus and the skip dialog, approved plan cancelled, Pause and Resume, reload mid-step, and Stage 3 started directly.
- **Old progress in the browser:** seven base-format cases across Stages 1–3, mid-stage and finished. All resumed at the right step. Stage 2 releases counted from the old starting point, and finished stages stayed finished.
- **`data-tutorial-step`:** the changed value is constant within a step. The only exact-value check outside the highlight map is for `rack1-framework`, which is unchanged. The Rack 1 limit and Extend flag use separate attributes.
- **Highlights:** never more than one visible highlight on the changed steps. No page changes or scroll calls while idle on the pruning step, so no render loop.
- **Browser errors:** none from the page. One 409 response came from my script choosing a planting spot the game refused.

One session stalled while the computer was out of memory. It recovered when memory was freed and showed almost no processor use, so I do not attribute it to this commit.

## Not tested

- Restart/Replay in the browser (its existing Node test passes).
- Full play through Stages 4 and 5, or the controls lesson.
- Saving and loading a woodland mid-step.
- A real screen reader or other browsers.
- Core.Tests, Phase1Save.Tests, the self-test and gate scripts, and Unity, as instructed.

## INTEGRATION DECISION

Fix B1 and re-check its steps. N1 and N2 are small enough to include in the same repair.

NEEDS CHANGES
