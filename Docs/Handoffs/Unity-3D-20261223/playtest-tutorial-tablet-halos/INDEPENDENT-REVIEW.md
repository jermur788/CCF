# Independent review: 3D playtest fixes (tutorial, Field Tablet, rings)

## Delta re-review (current)

Reviewed commit: `c92d4619cc5d70769de49220ea6c6c08a1960049`; delta from `94f74aed7de1bee096d51c2e87dd641d80061a67`, original base `61cd39a280e4ef98dbb8a49d097f72b98a77dd41`.
Reviewer: Claude Opus 5.6 (medium), who wrote neither the work nor the first review. Nothing under review was changed.

Both fixes work in the player, and nothing I checked around them broke. There is no blocking finding.

### Status of the findings

- **B-1: fixed.** The top bar and the guide card gave the same next step at every stage I drove:

  | Step | Top bar | Card |
  |---|---|---|
  | Habitat step, second half | Draft ready · Keep a Habitat Tree in this half too | Keep a Habitat Tree in this half too |
  | A | Draft ready · Press T to open your Field Tablet | Press [T] to open your Field Tablet |
  | B, tablet raised | Draft ready · Check your marks on the tablet | Check your marks on the tablet |
  | C, raised and lowered | Draft ready · Esc → Return to Woodland Map | Return to the Woodland Map |

  - Before C, only the permanent key legend mentions `Esc`. That is allowed.
  - The minimal and hidden HUD modes show no top bar on foot, and their card never offers the return early.
- **N-2: fixed.** A walk opened at `draft-review` shows "FREE MARKING · Mark as you choose". It has no targets and no section outline, on foot or on the raised tablet. The bar says "Mark trees · Draft only".
- **N-1, N-3, N-4:** correctly listed in the handoff as known limits, not fixed. The N-1 wording is now accurate.

### New note (not blocking)

- **N-5.** The new tests check `RackWalkHud.ObjectiveLine` and `RackStand.GuideTargets` directly, not that the HUD uses them (`RackWalkHud.cs:235`, `RackStand.cs:666`). If a later edit disconnected either call, the suite would still pass. Today both are connected, as the player runs show.

### What I ran

| Check | Result |
|---|---|
| Import and whole EditMode suite on `c92d4619c`, in my own worktree | 193/193, exit 0, 0 C# errors, worktree clean afterwards |
| L10 Linux player with a real 2D server and page | 4 walks at 1280x720, 0 exceptions |
| Identity of L10 | built from `ce2c56867`; only the handoff document differs from `c92d4619c` |
| Identity of the 2D source | matches `53f2fb5e` file for file, apart from build output and a local `.p0ref` marker |

Player walks, with real key and mouse input:

1. **Opening walk.** Trees 99, 93 and 122 marked by hand, then A, B and C. The minimal and hidden HUD were checked at A, and the minimal HUD at C.
   - Clearing the Habitat Tree at A and again at C went back to "Keep a Habitat Tree", and `U` restored the step.
   - The menu return moved the page to `stand-metrics`.
2. **Second half, first walk.** Opened and left through the menu, which records the starting marks. The page stayed at `walk-mark`.
3. **Second half, returning walk.** The bridge had prepared three finished Crop Trees and one without a rival. I marked the rival (Tree 26) and the Habitat Tree (Tree 36) by hand.
   - The walk went through the Habitat step, A, B and C. Clear and undo at the Habitat step behaved.
   - With the guide collapsed, the bar still gave the right step at A, B and C.
   - The menu return moved the page to `draft-review`.
4. **One more walk.** Free marking, as described under N-2. The page stayed at `draft-review`.

Fence, for the whole branch against the original base:

- Nothing under `Tools`, `Packages` or `ProjectSettings`, no `.p0ref`, and no deleted file.
- `origin/main` is `bdeb6a32` and `origin/integration/2d-sim` is `53f2fb5e`. The only remote branch that contains the commit is its own feature branch.
- All 19 commits, including the 3 new ones, carry one `Executed-By`. The added lines hold no personal name or absolute home or media path.

### Only read

- Read-only and approved walks, free play, and a half with no suitable Habitat Tree. The code sends each to the right text: "Read only", "Mark trees", and A with the "you can finish without one" sentence.
- The builder's results for the five deliberate breaks. Every targeted test failed as intended.

### Not tested

- Windows, and the owner's own display.
- 1920x1080 in this round. The builder's 1920 screenshots exist, but I did not open them.
- A crash or lost connection in the middle of a walk.

---

## First review (history, superseded)

Reviewed commit: `94f74aed7de1bee096d51c2e87dd641d80061a67`, against base `61cd39a280e4ef98dbb8a49d097f72b98a77dd41`.
Reviewer: Claude Opus 5.6 (medium), independent of the build. Nothing under review was changed.

The second-half rule, the tablet, the rings, the minimap outline and the title art work. One owner requirement is still broken on screen: while the guide says "Press [T]", the top bar already tells the player to press Esc and return.

### Blocking finding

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

### Notes (not blocking)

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

### What I ran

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

### Only read

- The code diff, and the builder's screenshots, mutation results and frame times. I did not repeat the mutation or frame-time runs.
- The hand-anchor notes for the can and the tablet.
- An already approved plan and a dead Crop Tree in a live walk. Both were covered by the random comparison, not in the player.

### Not tested

- Windows, and the owner's own desktop display.
- A free-play Woodland Builder walk in the player.
- A crash or lost connection in the middle of a walk.
- `Esc` closing an open tree inspection in the player (covered by the EditMode suite).

First-review decision for `94f74aed7`: needs changes (B-1). **Superseded** by the delta re-review above.

INTEGRATION DECISION: APPROVED
