# Independent review: 3D playtest fixes (tutorial, Field Tablet, rings)

Reviewed commit: `94f74aed7de1bee096d51c2e87dd641d80061a67`, against base `61cd39a280e4ef98dbb8a49d097f72b98a77dd41`.
Reviewer: Claude Opus 5.6 (medium), independent of the build. Nothing under review was changed.

The second-half rule, the tablet, the rings, the minimap outline and the title art work. One owner requirement is still broken on screen: while the guide says "Press [T]", the top bar already tells the player to press Esc and return.

## Blocking finding

**B-1. "Tablet OR return" is still offered in the top bar.** `Assets/ForestPrototype/Bridge/RackWalkHud.cs:235-236`

- **Requirement:** the tablet is a sequence, never "tablet OR return". How to return belongs to prompt C, after the marks have been inspected.
- **Reproduce:** finish the marks in either tutorial walk and do not raise the tablet. It happens every time.
- **Expected:** only "Press [T] to open your Field Tablet" is offered. The way back appears once the tablet check is done.
- **Actual:** the guide card says "Press [T] to open your Field Tablet", while the top centre of the same screen says "Draft ready · Esc → Return to Woodland Map".
  - The bar also shows that line during prompt B.
  - In the second half it appears even earlier, while the card still asks for a Habitat Tree in this half.
- **Cause:** the bar uses `s.Complete` (marks done) and ignores the guide's step. The line was in the base too; this work renamed it but did not put it in the sequence.
- **Smallest fix:** show the return wording only at `RackStep.Review`, and plain "Draft ready" before that. Add a test for the bar text at Tablet, TabletInspect, HalfHabitat and Review.
- **Impact:** a player can skip the tablet step. No marks are lost, and the Woodland Map still advances.

## Notes (not blocking)

- **N-1. Marks made on the Woodland Map during the walk step are not counted in 3D.** `RackStand.cs:160`, `RackHalf.cs` (`RackHalfMemory.Recall`)
  - The 3D start is recorded at the step's first walk; the map's start is recorded when the step begins.
  - Reproduced: one Crop Tree and rival marked on the 2D page gave "1 of 4" there and "0/4" in 3D. Later the guide still asked for another Crop Tree at 3/4, although the map accepted the work and advanced to `draft-review` on return.
  - The player is over-asked, never trapped. The handoff's statement that the 3D start "matches the map's baseline" is true only when nothing is marked on the map first. A full fix needs the step's start from the 2D side.
- **N-2. Later walks still say "Finish Rack 1".** `RackStand.cs:660`
  - The 2D page sends the `replicate` stage without an objective after this step. The guide then falls back to 1 Crop, 1 Habitat and 2 Competitors.
  - Reproduced at `draft-review` with a finished rack: "FINISH RACK 1 · Choose another Crop Tree", 0/1, 0/1, 0/2. Following it would over-mark the rack.
  - The base asked for the same counts, so this is not a regression. The new "Free marking" guide is what this walk should show, and it is worth fixing together with B-1.
- **N-3.** If a rival re-read misses because the fence moved, it is retried only after the next mark (`RackSession.cs:397`). Until then the guide says the map is still ranking. Found by reading; not seen in play.
- **N-4.** `M` always opens the Crop Tree note, even when the guide is about rivals or Habitat Trees. Pressed while the tablet is raised, it changes the note unseen, and the note is open when the tablet is lowered. The second part was found by reading.

## What I ran

| Check | Result |
|---|---|
| Import, compile and whole EditMode suite on `94f74aed7` in my own worktree | 190/190, exit 0, 0 C# errors, no new compiler warning, worktree clean afterwards |
| `RackHalf.Evaluate` against the real `checks.js` from `53f2fb5e`, random marks, clears, wrong-half marks, dead trees and approved plans | 56,000 states, 15,227 of them complete, 0 differences in completion, marked count or first-half count |
| L09 Linux player (its build identity says `3300365a2`; only the handoff document changed after that) with a real 2D server and page built from `53f2fb5e` | 6 walks, 0 exceptions |

The random comparison gave both sides the same starting marks, so it does not cover N-1.

Player walks, all with real key and mouse input:

- **Opening walk:** marked trees 99, 93 and 122 by hand. Prompts A, B and C appeared in order. Return through the menu moved the real page on.
- **Second half, marked entirely by hand:** four Crop Trees, four rivals and one Habitat Tree, over two walks.
  - An old start record from another woodland was ignored.
  - After leaving at 1/4, both the map and the next walk said 1/4.
  - Clearing the last rival went back to 3/4 and named the tree; `U` restored 4/4.
  - A, B and C appeared, and the menu return moved the page to `draft-review`.
- **Keys and tablet:** `M` opened the note, `Esc` closed it without pausing, and the next `Esc` paused. `Tab` freed the cursor. `T`, `G`, `B`, wheel zoom, drag, hover, click and `Tab` walking with the tablet raised all worked.
- **By eye, at 1280x720 (one walk at 1920x1080):** text is legible and not clipped. Ring kinds are easy to tell apart, and rivals run from deep red to coral. The dashed outline is on the correct half.

Fence and records:

- `origin/main` is `bdeb6a32` and `origin/integration/2d-sim` is `53f2fb5e`. The branch is merged into neither.
- No file under `Tools`, `Packages` or `ProjectSettings`, and no `.p0ref`, is in the diff. No scene or prefab changed; every new script has its `.meta`.
- All 16 commits carry one `Executed-By`. No personal name, absolute home or media path, or "corridor" wording is in the added lines.
- The WebP hash matches `fb6d605f…6118`. The source PNG has identical pixels (0 differ). The title and source PNG hashes match the handoff, and there is one title image in the Player resources.

## Only read

- The code diff, and the builder's screenshots, mutation results and frame times. I did not repeat the mutation or frame-time runs.
- The hand-anchor notes for the can and the tablet.
- An already approved plan and a dead Crop Tree in a live walk. Both were covered by the random comparison, not in the player.

## Not tested

- Windows, and the owner's own desktop display.
- A free-play Woodland Builder walk in the player.
- A crash or lost connection in the middle of a walk.
- `Esc` closing an open tree inspection in the player (covered by the EditMode suite).

INTEGRATION DECISION: NEEDS CHANGES
