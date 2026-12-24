# Build handoff: faster Scenario 1 walk, and the two-cell floor fix

**Status:** built and tested by the builder. Not independently reviewed, not pushed, not merged, not packaged for Windows.

- Base: `02981886c68197c67b89ccf5032f3be5fd73fbd3`
- Final code commit: `7d62e1f699b5c012c96caa681b0d7c7c0336a528`
- Branch: `feat/unity-3d-s1-perf-and-twocell-fix-20261224`

## What you get

1. **The walk needs 19 to 32% less time per frame** in all three test views, at both sizes. The picture is the same as before, down to the film grain. Figures are in [BENCHMARK.md](BENCHMARK.md).
2. **One bad floor cell no longer spoils its neighbour.** In a report of only two cells, a cell with an impossible centre could make the walk ignore the whole report, and decorative bramble came back where the simulation had reported none.

## What changed

| Commit | Change |
|---|---|
| `1ab019330` | **Floor fix.** A cell whose own column and row ask for different cell sizes is counted as odd and left out before the size is decided. Reports whose cells really disagree, or are mostly wrong, are still ignored |
| `4fbbb8129` | **Plants.** Ferns, bramble, saplings and loose pieces behind the player or off to the side are no longer drawn. Their shadows are kept whenever they can fall into view |
| `7d62e1f69` | **Shading.** Leaves hidden behind nearer leaves are no longer lit and shaded (URP "depth priming"). The hand tools are now drawn just after the solid world, because they stay out of that step on purpose |

No plant, tree, shadow, draw distance, detail level, control, mark or tablet behaviour was changed. No first-person hand was added.

## Tests

| Check | Result |
|---|---|
| Complete EditMode suite on the final code | 443 of 443 passed: the 429 existing tests and 14 new ones |
| New two-cell tests on the old reader | The 4 cases (bad X or bad Z, in either order) fail, as they should |
| The same tests on the new reader | 165 of 165 in that test class pass |
| Linux release player | Built, 0 errors, and the same set of compiler warnings as the base |
| Real 2D host: walk, mark, undo, refresh | Passed at 1280x720 and 1920x1080, 0 exceptions |
| Real 2D host: Field Tablet, rings, competitor list, marking a whole half | Passed, 0 exceptions, every mark arrived |
| Floor fixture with a mark and refresh, and an older payload without `regeneration` | Passed, 0 exceptions, same plant layouts as the previous player |
| Same picture | No 8x8 pixel block changed by more than 2 of 255, standing still or moving |

## To check it by hand in Unity

1. Open `Assets/Scenes/ForestTest.unity` and start a Scenario 1 rack walk from the Woodland Map.
2. Stand in the sunlit gap and turn a full circle, looking down and then level. Ferns, bramble and seedlings should be there at once at the screen edges, with their shadows.
3. Press C, X and H, then T for the tablet. Each tool should look solid, with nothing showing through it.
4. Mark a tree, undo it with U, and look at the paint. It should look as it did before.

## Limits

- **Windows was not tested.** Depth priming needs both drawing steps to agree exactly on where every leaf is. They do here, on Linux with an NVIDIA card. If another graphics driver disagreed, you would see small flickering holes in leaves or bark. Look for that first in the next Windows test. To switch it off, remove the `RackDepthFirst` line in `RackGround.cs`.
- **Not timed on the real desktop.** The bench uses a private window, and its slow copying step was skipped for the main figures. BENCHMARK.md also gives times with that step left in.
- **New solid materials** used in the walk must have a `DepthNormals` pass, or they will not appear. A new test checks everything in the walk's scene and in `Resources`.
- **Closed canopy gains least** (19 to 22%). What remains there is mostly the trees themselves and their shadows, which this task was not allowed to thin out.
