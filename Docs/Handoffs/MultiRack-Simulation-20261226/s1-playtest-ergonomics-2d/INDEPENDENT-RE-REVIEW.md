# Independent re-review: Tree panel repair

Commit reviewed: `979cfe071f5ef4441167dec4f2d02674ea5bde8f`. Parent: `2e1a2a7dc2ef50d76e9e95ae7a7f26f89e3ad7aa`. Branch base: `837a67863c6f4f61640952eb6cd8648adc689874`.

One blocking finding remains, at 1280x720 only. The repair fixes every B-1 case as the first review reproduced it, at both sizes. The same panel still cuts the fifth competitor once more of the neighbours are in an approved plan. Nothing else I checked was broken by the repair.

Paths are relative to `Tools/MultiRackSitkaP1Lab`.

## Blocking

### R-1 At 1280x720 the fifth competitor is still cut in some approved-plan states

| State at 1280x720 | Fifth row | Parent commit |
|:---|:---|:---|
| Tree in the approved plan, four of its five neighbours marked | 10 px under the footer | 60 px |
| Crop Tree, all five rivals approved, Add result still showing | 8 px under | 118 px |
| Crop Tree, all five rivals approved, result dismissed | 1 px under, nothing readable lost | 128 px |

In the first two, the fifth row's diameter and share line is cut through the middle. In the first, its crowding word is cut too. The player has to scroll to read them. All three fit at 1920x1080, with at least 96 px to spare in the first two.

The first state is common. I marked eight Crop Trees in each rack with up to two rivals each (30 trees) and approved the plan. Seven of the 30 approved trees were cut by 10 px. With one rival each (15 trees), none were cut.

These are B-1's "plan approved", "already on the Fell plan" and "all five rivals" cases combined. B-1 counted a 10 px cut as not fitting, so I used the same measure. The rows are locked in these states, so no choice is lost and the harm is small, but requirement 4 is not yet met at 1280x720.

Reproduce at 1280x720:

1. Select R1-99, Retain as Crop Tree, tick all five rivals, Add to Fell plan. Open Work Plan, Approve, select R1-99. This is the second state.
2. Choose Edit plan in the Work Plan. Select R1-88, Fell this tree. Approve again and select R1-93. This is the first state.

Causes:

- An approved tree still shows its status twice, as "Approved Fell (A)" in the chip and again after the species, where it wraps to a second line. The repair removed this for pending trees only: `src/Ui/multi/panels/inspector.js:152`, `src/Ui/multi/multi.css:2826-2830`. Treating approved trees the same way should free about one line.
- An approved tree also keeps the long two-line crop note: `src/Ui/multi/panels/fell-draft.js:108-109`.
- Each blocked rival adds a 13 px line, and the Add result takes two lines at this width.

The browser check does not cover these states. `planLayouts` in `tests/s1-tutorial-reshuffle-20261225/drive-reshuffle.mjs:179` approves a plan with two rivals and never opens an approved tree. The repair should add both states above.

## B-1, state by state

Clear space between the fifth row and the footer, measured with the panel unscrolled:

| State from B-1 | 1280x720 | 1920x1080 |
|:---|:---|:---|
| Crop Tree, two rivals, plan approved | 29 px, fits | fits |
| Crop Tree, plan returned to draft | 52 px, fits | fits |
| Pending tree with marked neighbours | 42 px, fits | fits |
| Crop Tree, all five rivals pending | 7 px or more, fits | fits |
| Remove from Fell Plan | in view, above the list | in view |

## Would the extended check fail if the layout broke?

Yes, for the states it visits. I ran a copy of the driver and broke the page 14 ways in each of its seven panel states, at both sizes (196 cases). It caught 139. The other 57 were breaks to something not shown in that state, or changes that still left the layout inside the check's limits. Leaving 7 px instead of 8 below the fifth row, and pushing the row 3 px under the footer, were caught in all 14 state and size pairs. The gap is in which states it visits (R-1).

## Notes (not blocking)

- **R-2** With all five rivals taken, the approved note still says "Tick a rival", but none can be ticked. Edit plan beside it works. `src/Ui/multi/panels/fell-draft.js:112`.
- **R-3** After Remove from Fell Plan is pressed with the keyboard, focus drops to the page body. The parent commit does the same.
- **R-4** On an approved tree the note says to mark it as a Crop Tree first, but the engine refuses that until the plan is no longer approved (`src/Core/MultiArea/MultiAreaContinuation.Commands.Crop.cs:17-19`). The wording is older than this repair.

## New wording against the engine

- "Plan approved. Tick a rival or Edit plan to return to draft. All orders stay." True. Both routes kept every order, and a tick was also made.
- "Back in draft. Approve again in Work Plan." True, and the link opens the Work Plan.
- "Mark as Crop to choose rivals." True. Retain as Crop Tree on a pending tree offers to swap the marks, and its rivals can be ticked afterwards.
- "N trees planned. Approve then execute to cut." and "N trees approved. Execute to cut." True, and the counts matched the plan.
- The longer words about saved choices are gone from the panel. The Edit plan button's accessible name still says them.

## Other states

- These read well at both sizes, with no overlapping or cut text: felled stump, dead tree, standing snag, pruned tree, Habitat Tree, a tree just added on its own, a stopped Add, a tree with no competitors, the reopened panel, and a second release in year 7.
- Scots pine, Downy birch, Common alder, European beech, Sessile oak and Sitka spruce in three other woodlands also fit: plain, Crop Tree, two rivals added, approved and pending.
- Keyboard order follows the page. Remove from Fell Plan comes just before the list, with a full accessible name. Edit plan and View Work Plan can be reached and named.
- Step 4: nothing shows below Continue at the top, middle or end of the card. Step 12: with the candidates already on in Rack 1, the gold cue is on the E key.
- Only the allowed files changed.

## Checks run

Release build: 0 warnings, 0 errors. My own drivers, headless Chromium with WebGL, fresh server each time:

| Check | 1280x720 | 1920x1080 |
|:---|:---|:---|
| Crop, approved, returned to draft | 15/15 | 14/14 |
| Five rivals, pending and Habitat trees | 8/10 (R-1) | 10/10 |
| Short reproduction of R-1 | 1/3 (R-1) | 3/3 |
| Every tree in a full approved plan | 4/5 (R-1) | 3/3 |
| Full marked plan from the first review | 4/4 | 4/4 |
| Keyboard, collapse, swap to Crop | 7/7 | 7/7 |
| Three other woodlands | 48/48 | 48/48 |
| Standing snag | 2/2 | 2/2 |
| Year 7, second release | 6/6 | 6/6 |
| Steps 12 to 16 | 13/13 | 13/13 |
| Step 4 long report | 4/4 | 4/4 |

Two more drivers (stump, dead and pruned trees; mixed neighbours and a stopped Add) reported failures at both sizes that were mistakes in my scripts: a panel I had scrolled myself, a link that is rightly hidden while a tick remains, and an HTTP 409 I forced to stop the Add. I read those measurements by hand and the layout was sound. The five-rival driver also stopped at its last step, the swap to Crop, because it did not expect the question. The keyboard check covers that step.

The pages logged no console, page or HTTP errors apart from refusals my scripts caused.

## Not tested

- Real Unity player, Windows, and a real screen reader. I read accessible names from the browser instead.
- Stand Inspection, which is switched off in this build (`src/Ui/multi/store.js:325`).
- The Stage 2 tutorial cards. I checked the panel in year 7 instead.
- The planted sapling panel. It is separate, and the repair does not touch it.
- The no-competitor state used an edited server reply, because I did not look for a real tree with none.
- I did not repeat the suites already reported as passing on this commit.

NEEDS CHANGES
