# Second independent review: combined planting and compass walk

Reviewed commit `154472f4e37dab6c59d052a063eb5855b0ecca63`, with the new tests at `811ac2006326298b39620020a500fe666071565e`. Reviewer `claudeAgent/claude-opus-5-6/medium`, 31 December 2026. No product code was changed.

**Result.** The B1 repair does what was asked: each of the three breaks now fails a new test for the right reason. The game is unchanged and I found no fault in it. One gap of the same kind remains on the same two lines of map drawing, and the first review missed it. The repair is again tests only.

## Blocking

### B2. The tests stay green when planted saplings vanish from the tablet map, or a planned one is drawn in the wrong place

I treat this as blocking by the standard the first review used for B1: the feature is broken and every check passes. "Saplings on the tablet map" is one of the things this branch adds.

| Break | Where | What a player would see | Tests that failed |
| --- | --- | --- | --- |
| Remove the loop that draws planted saplings | `Assets/ForestPrototype/Bridge/RackTablet.cs:746` | Saplings already in the ground never appear on the map | None |
| Mirror a planned planting north to south within its rack | `Assets/ForestPrototype/Bridge/RackTablet.cs:747` | A planting near one end shows near the other | None |

- `OpenTabletDrawsThePlannedSproutAndErasesItOnUndo` supplies only planned plantings, so nothing checks the drawing of planted ones. `TabletReceivesPlantedAndPlannedPositionsWithoutAddingTrunkTargets` checks only that the positions reach the tablet.
- That test puts its one plan at the exact centre of the rack. The centre is the one point a mirrored map leaves in place. A plain 2 m shift is caught.
- **Reproduce:** make either edit and run both suites. I ran these two together with the two breaks in N6 and N7 against the full suites: 1,141 of 1,141 EditMode and 15 of 15 PlayMode passed.
- **Smallest repair:** in the same PlayMode test, use a point away from both centre lines of the rack, and repeat the check with a planted sapling. Show each failing against its break.

## Notes

- **N6. The dashed gold ring is not checked.** Removing it (`RackTablet.cs:744`) makes planned and planted sprouts look alike, and no test fails. The B2 test could also look for gold.
- **N7. "Esc" while aiming at the open card's own trunk passes.** Dropping `|| tree == inspection` changes the label from E to Esc there. Esc does close the card, so the label would still be true. Not a fault worth a repair alone.
- **N8. The new label test sets the private `target` field by name.** The fixture cannot aim by itself, so this is reasonable. It skips the raycast, which the first review exercised in the player. A rename would make the test fail, not pass falsely.
- N1 to N5 from the first review stay open. None blocks.

## The three B1 breaks, repeated

| Break | Failing test | Message |
| --- | --- | --- |
| Drop the aimed-trunk condition | `InspectionOffersEscWhileAimingAtAnotherTrunk` | "E would inspect the other trunk". Expected Esc, got E |
| Leave both planting lists out of the redraw key | `OpenTabletDrawsThePlannedSproutAndErasesItOnUndo` | "Adding a plan must repaint the open map". Expected more than 2, got 2 |
| Remove the loop that draws planned plantings | `OpenTabletDrawsThePlannedSproutAndErasesItOnUndo` | "The planned sprout must be drawn at the order position". Expected true, got false |

Two more breaks of mine were caught by the same map test: leaving out only the planned list from the redraw key, and shifting the plan by 2 m. Each break ran alone against eight EditMode classes (423 cases) and all 15 PlayMode tests. No other test failed. After each run the `Bridge` source files matched their original combined checksum and Git reported a clean worktree.

## Checked

| Item | Result |
| --- | --- |
| Files changed since the player commit `946d444c5ca8c1a31137fb9c4fb22e98ae18961a` | Two test files and the handoff. No runtime file, so the built player still represents the branch |
| Player | Folder digest `456f6552469a6d188b547268aeef3c8f24e798f6c6cab58668fefb25e161645c` and executable `acca1b8568202670d3dba8f06c2fc82be8e7d33b9674655ab3d6fbb4dd0eae59`, recomputed, match the handoff |
| Builder's result XML | 1,141 EditMode and 15 PlayMode, none failed or skipped. One name added to each suite, none lost, including against both parent branches |
| My own full runs on the reviewed commit | 1,141 of 1,141 EditMode and 15 of 15 PlayMode |
| Fresh Unity settings folder | The new label test and all 15 PlayMode tests pass without the saved preference described in N1 |
| Real path | The label test reads the rendered button and then confirms that E moves to the other tree. The map test drives the real tablet and reads pixels from its texture |
| Stability | The map test passed in both clean PlayMode runs, and gave a steady result in every run with a break |
| Tests weakened | None. The repair only adds lines to the two test files |
| Names, addresses, home paths | None in the repair, or in the branch's changes and commit messages since the common ancestor. All commits use the agent identity |

## Limits

- I did not replay the player. Nothing gave me reason to doubt it, and the first review saw planted saplings drawn correctly in both racks.
- The map test needs a graphics device. I ran it with Vulkan on one Linux computer only.
- The full EditMode run used `CCF.RackWalk.AutoCompetitors` at 0, as before (N1).
- Compiler warnings, frame times, the 2D browser and other computers were not checked again.
- Evidence is local, in `~/ccf-scratch/unity-3d-combined-planting-compass-20261231-review2/logs/`.

NEEDS CHANGES
