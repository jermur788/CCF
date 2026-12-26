# Independent final review: approved-plan clip repair

Commit reviewed: `39a5b2543d8e41866a6359b38b893ae6d55781c4`, one commit on top of `979cfe071f5ef4441167dec4f2d02674ea5bde8f`. Only that delta was reviewed.

R-1 is fixed at both sizes, and I found nothing broken by the repair. There are no blocking findings and two notes.

Paths are relative to `Tools/MultiRackSitkaP1Lab`.

## R-1, state by state

Clear space between the fifth row and the footer, with the panel unscrolled. A negative number means the row was cut.

| State | 1280x720 before | 1280x720 now | 1920x1080 now |
|:---|---:|---:|---:|
| Approved tree, four of five neighbours marked | -10 px | 33 px | 115 px |
| Crop Tree, five rivals approved, Add result showing | -8 px | 16 px | 112 px |
| Crop Tree, five rivals approved, result dismissed | -1 px | 14 px | 100 px |

In each state the five rows, three metrics, status and add/plan area are all visible, with nothing clipped or overlapping. Text sizes match the parent commit in every part I compared. The Add result only has tighter line spacing.

With eight Crop Trees per rack and up to two rivals each, all 30 approved trees now fit at 1280x720. The tightest has 33 px to spare. Seven of the 30 were cut before.

## What the repair touches

All of these fit at both sizes:

- **Approved tree:** four or all five neighbours marked, or with its own Add result still showing. The status now appears once, in the chip, beside or above the species.
- **Approved tree that is also something else:** the engine does not allow Crop or Habitat together with a Fell order, and a snag is dead, so the shorter header hides nothing. A standing snag still says so in both places (checked at 1280x720).
- **Crop Tree:** all rivals blocked by a mix of Habitat, Crop and approved marks, and with one rival still free. The second is the tightest state I found, at 11 px.
- **Back to draft:** by Edit plan in the panel, Edit plan in Work Plan, or ticking a rival. The two panel routes kept every order (5 of 5 and 8 of 8), and the tick was also made.
- **Pending tree:** four neighbours marked, and after the swap to Crop.
- **Another woodland:** approved and pending Scots pine, European beech and Sessile oak, and Sitka spruce as a Crop Tree.

## Are the new sentences true?

- "Choose Edit plan in Work Plan, then mark as Crop to choose rivals." True. The engine refuses the Crop mark while the plan is approved. I followed the words: Edit plan in Work Plan, then Retain as Crop Tree, which offers the swap and marks the tree.
- "Approved. Edit plan to return to draft." True. It shows only when no rival can be ticked. With one free rival, the note still offers the tick.
- "Choose Edit plan in Work Plan before marking this tree as a Crop Tree." True.

This closes R-2 and R-4.

## Do the new driver cases fail when the layout is cut?

Yes.

- **On the parent's page files at 1280x720,** the new driver fails all three new layout checks (-8, -1 and -10 px) and both new wording checks.
- **With the page deliberately broken,** I tried 14 breaks in each of the three new states at both sizes (84 cases). It caught 67. Sixteen of the rest broke something not shown in that state. The last made the rows taller at 1920x1080 but still left 18 px clear.
- Leaving 7 px instead of 8, and pushing the fifth row 3 px under the footer, were caught in all six state and size pairs.

At 1920x1080 the parent never cut these states, so the layout checks are not expected to fail there.

## Notes (not blocking, both older than this repair)

- **F-1** Two other messages still say to cancel the approved plan, where the panel now says Edit plan. One is the footer line at 1920x1080, "editing is locked. Cancel the approved plan to change it." To see it, approve a plan, select a Crop Tree and dismiss any Add result. It is set at `src/Ui/multi/api.js:1540`. The other is the refusal after pressing Retain as Crop Tree on an approved tree, from `src/Core/MultiArea/MultiAreaContinuation.Commands.Crop.cs:19`.
- **F-2** Retain as Crop Tree can still be pressed on an approved tree, and is then refused with nothing changed. The note above the list now explains what to do first.

## Checks run

Release build: 0 warnings, 0 errors. Headless Chromium with WebGL and a fresh server each time.

| Check | 1280x720 | 1920x1080 |
|:---|:---|:---|
| Approved, blocked, draft and pending states | 17/18 | 17/18 |
| Same script on the parent's page files, first states only | 4/7 (R-1) | 7/7 |
| Another woodland, four species | 13/13 | 13/13 |
| All 30 trees in a full approved plan | 2/2 | not run |
| Standing snag | 2/2 | not run |
| New driver cases on the parent's page files | 5 new checks fail | not run |

The one miss at each size in the first row is the HTTP 409 I caused by pressing Retain as Crop Tree on an approved tree. Two early runs timed out while the woodland was still loading on a busy PC. The first passed on a plain rerun, the second after I raised my script's wait to 60 seconds.

Only the allowed files changed.

## Not tested

- Real Unity player, Windows, and a real screen reader.
- Window sizes other than the two above.
- The suites already reported as passing on this commit, which I did not repeat.
- R-3, N-1, N-2, N-4 and N-6, which are already parked.

APPROVED
