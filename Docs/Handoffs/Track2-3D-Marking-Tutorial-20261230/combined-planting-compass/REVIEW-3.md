# Third independent review: combined planting and compass walk

Reviewed commit `3d33e15cd304e8cc8dadc8433dd0eded0563c9cb`, with the tests at `2a25033e310d8d63680644d49ab013ef05edef92`. Reviewer `claudeAgent/claude-opus-5-6/medium`, 31 December 2026. No product code was changed.

**Result.** B2 is repaired. Both of its breaks now fail for the right reason, and so do the three from B1. The game is unchanged since the reviewed player, and I found no new fault in it. There is no blocking finding.

## Findings

Nothing blocks. One new note:

- **N9. No test covers saplings in a neighbouring rack on the tablet map.** The map test uses a single rack. I changed `Assets/ForestPrototype/Bridge/RackTablet.cs:740` so that only the first rack on the map could show saplings (`visible.Any(map => map.Contains(point))` became `visible[0].Contains(point)`). Eight EditMode classes (423 cases) and all 15 PlayMode tests still passed.
  - A player would notice this break, so I considered blocking on it. I do not, for three reasons: the shipped line is correct, the first review saw saplings drawn in both racks in this same player, and the handoff states the limit. B2 was different: deleting one line removed the feature everywhere. This break needs a new rule that singles out one rack.
  - A useful later addition is a second rack with one sapling in the same test.

N1 to N5 and N8 from the earlier reviews stay open as notes. N6 (gold ring) and N7 (E on the card's own trunk) are now covered.

## Breaks repeated

Each ran alone against eight EditMode classes (423 cases) and all 15 PlayMode tests. "Map" is `OpenTabletDrawsThePlannedSproutAndErasesItOnUndo`. "Aim" is `InspectionOffersEscWhileAimingAtAnotherTrunk`.

| Break | Failing test | Message |
| --- | --- | --- |
| **B2:** remove the planted-sapling loop | Map | "Planted green sprout". Expected true, got false |
| **B2:** mirror a planned planting north to south | Map | "Planned green sprout". Expected true, got false |
| **B1:** drop the aimed-trunk condition | Aim | "E would inspect the other trunk". Expected Esc, got E |
| **B1:** leave both planting lists out of the redraw key | Map | "Adding a planted sapling must repaint the open map". Paints stayed at 2 |
| **B1:** remove the planned-planting loop | Map | "Planned green sprout". Expected true, got false |
| Leave only the planted list out of the redraw key | Map | "Adding a planted sapling must repaint the open map" |
| Mirror a planted sapling east to west | Map | "Planted green sprout" |
| Draw only the first planted sapling | Map | "Second planted green sprout" |
| Remove the dashed gold ring | Map | "Planned needs a dashed gold ring". Expected at least 3 arcs, got 0 |
| Draw beyond the edge of the zoomed map | Map | "Beyond the zoomed map must have no gold ring" |
| Say Esc on the open card's own trunk | Aim | "E closes the inspected trunk after the first inspection" |
| Keep the old label when only the key changes | Aim, and `InspectionButtonNamesTheKeyThatClosesTheCard` | Wrong key shown |
| Ignore the lesson's wait for E | `ClickThenInspectCountsOnlyTheFirstEAndKeepsTheRecordOpen`, and the same button test | Lesson does not advance |
| No map update after a planting reply | `QuickUndoReplacesTheAddedNoticeOnTheNextHudFrame` | Planned list still empty |
| Swap the two coordinates of planted saplings | `TabletReceivesPlantedAndPlannedPositionsWithoutAddingTrunkTargets` | Expected (7, 11), got (11, 7) |
| Show saplings in the first rack only | **None** | See N9 |

No unrelated test failed. After every run the combined checksum of the `Bridge` source files matched the original and Git reported a clean worktree.

## Checked

| Item | Result |
| --- | --- |
| Files changed since `946d444c5ca8c1a31137fb9c4fb22e98ae18961a` | Three test files and the handoff. No runtime file. The commit after `2a25033e3` changes only the handoff |
| Player | Folder digest `456f6552469a6d188b547268aeef3c8f24e798f6c6cab58668fefb25e161645c` and executable `acca1b8568202670d3dba8f06c2fc82be8e7d33b9674655ab3d6fbb4dd0eae59`, recomputed, match the handoff |
| Builder's result XML | 1,141 EditMode and 15 PlayMode passed, none failed or skipped, recorded at `2a25033e3`. No test name lost against the last round or either parent branch |
| My full runs on `3d33e15cd` | 1,141 of 1,141 EditMode and 15 of 15 PlayMode, with the same test names |
| Stability | The map test passed in four separate Unity launches and in the full run. It also passed in the five runs whose break did not touch the map |
| Real path | The map test drives the real tablet and reads pixels from its texture. It works out expected positions itself. It does take the map scale from the tablet. The Close test runs the button's own action. The tool test reads the real planting tool |
| Tests weakened | None. The old centre-point checks were replaced by stricter ones: two sites of each kind, their mirror points, ring, zoom, edges and Undo |
| Coverage table | The runtime change is 43 added lines, as claimed, and every one has a row. I sampled the rows above; I did not run a break for each row |
| Names, addresses, home paths | None in the branch's changes or commit messages since the common ancestor. All commits use the agent identity |
| Game and merge | I read the runtime changes again, including which key closes the card. No fault found |

## Limits

- I did not replay the player. Its bytes are the ones the first review played.
- The map scale comes from the tablet, so the map test alone would not catch a wrong scale. I did not test that break.
- The map test needs a graphics device. I ran it with Vulkan on one Linux computer.
- The EditMode runs used the saved `CCF.RackWalk.AutoCompetitors` value of 0, as before (N1).
- Compiler warnings, frame times, the 2D browser, save and reload, and other computers were not checked again.
- Evidence is local, in `~/ccf-scratch/unity-3d-combined-planting-compass-20261231-review3/logs/`. `all.out` lists every result. To repeat a break, apply its `.patch` file from there and run both suites.

APPROVED
