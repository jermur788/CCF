# Independent review: combined planting and compass walk

Reviewed commit `7bce9cadf0f813d23b6fbad802014eea9c2e3afa`. Player and tests come from `946d444c5ca8c1a31137fb9c4fb22e98ae18961a`; the later commit adds only the handoff. Reviewer `claudeAgent/claude-opus-5-6/medium`, 31 December 2026. No product code was changed.

**Result.** The Linux player is right in every state I played, at both sizes. The merge lost nothing. One blocking finding: the tests pass when two parts of the new behaviour are broken. Three separate breaks, all in place together, still gave 1,140 of 1,140 EditMode passes. The repair is tests only; the game itself needs no change.

## Blocking

### B1. The tests stay green when the close label is false or planned plantings vanish from the tablet map

I treat this as blocking because the packet names "a check that passes when the feature is broken". Each break below also passed all 14 PlayMode tests on its own.

| Break | Where | What a player would see | Tests that failed |
| --- | --- | --- | --- |
| Remove `(tree == null \|\| tree == inspection)` from the close-key rule | `Assets/ForestPrototype/Bridge/RackStand.cs:1415` | With another trunk aimed, the card says "E Close", but E opens the other trunk's record | None |
| Remove `state.Saplings, state.PlannedPlanting` from the redraw key | `Assets/ForestPrototype/Bridge/RackTablet.cs:337` | Nothing tells the map to redraw when a planting is added or undone | None |
| Remove the loop that draws planned plantings | `Assets/ForestPrototype/Bridge/RackTablet.cs:747` | Planned plantings never appear on the map | None |

- `RackFirstWalkTests.InspectionButtonNamesTheKeyThatClosesTheCard` never aims at another trunk. The handoff describes that state, but no test holds it.
- `RackWalkPlayTests.cs:299` says "Undo must invalidate the tablet drawing". It only checks that `RackPlanting` hands over a new list. It passes when the tablet ignores that list.
- **Reproduce:** make the three edits, then run the whole EditMode suite with the `AutoCompetitors` preference at 0 (see N1). Result: 1,140 passed, 0 failed.
- **Smallest repair:** one case for the close key with another trunk aimed, and one check on `RackTablet` that a changed planting list causes a redraw and that planned points are drawn. Show each failing against its break.

## Notes

- **N1. Three older tests depend on a saved preference.** `RackStandTests.ANewCropTreeReplacesThePreviousComparison`, `ClearingTheNewCropTreeGoesBackAndMarkingItAgainReturns` and `ItsRanksMayArriveLate` failed on unchanged code with a fresh Unity settings folder. All three passed in the later runs, after I set `CCF.RackWalk.AutoCompetitors` to 0, which the builder's settings folder already held. The failing line (`RackStandTests.cs:97`) is already in the common ancestor, so this merge did not cause it. The claimed 1,140 is true, but only with that preference.
- **N2. The sprout symbol has no explanation.** The full-screen map lists Crop, Habitat and Fell under "Rack marks", but not saplings or planned plantings (`RackTablet.cs:736`). The symbol is readable.
- **N3. A planting close to the player is partly hidden at whole-rack zoom.** The player arrow covers it. The handoff says so, and zooming separates them.
- **N4. The map shows planned plantings for the walk's own rack only.** The server sends no drafts for the neighbouring rack. Saplings already planted next door do appear.
- **N5. Two restored tests largely repeat newer ones.** The restored opening-frame tests cover much the same ground as the two that replaced them. Harmless.

## Checked and not checked

| Item | Result |
| --- | --- |
| Merge against both parents | Checked. One conflict, both meanings kept. Every line either parent added is present, apart from lines deliberately extended or moved. Lines a parent removed return only in the restored tests |
| Files in scope | Checked. Only `Bridge`, `Editor`, `Tests/PlayMode`, `UI/StandaloneSessionMenu.Walk.cs` and handoffs. No package, scene, prefab, setting, save or simulation file |
| Rack/DRAFT box | Checked. Work after the merge does not touch it |
| Test counts | Checked from the XML: 1,140 EditMode and 14 PlayMode, none failed or skipped, no name lost from either input (unions 1,135 and 14) |
| Three historical tests | Checked. Reasons are true: the compass is now permanent and the map opens on the whole rack. Each still tests something real: all three failed when I broke the code behind them |
| Close label | Checked in the player at both sizes, table below |
| Tablet map addition | Checked. Correct, small and harmless: no new click target, same pan and zoom |
| Player digest | Checked. Folder `456f6552…1645c` and executable `acca1b85…0eae59` match the handoff |
| Names, addresses, home paths | Checked in the diff and commit messages. None found |
| Compiler warnings, frame times | Not checked. Builder's figures only |
| 2D browser drawing, save and reload, other computers, full tutorial | Not checked |

## Close label, pressed in the player

| State | Label | Key pressed | Result |
| --- | --- | --- | --- |
| First lesson, clicked, before the first E | Esc | Esc | Closed. Also with only ground aimed |
| After the first E, same trunk or ground aimed | E | E | Closed |
| Another trunk aimed, before the card follows | Esc | Esc, then E in a second try | Esc closed it. E opened the other trunk |
| Card has followed to the new trunk | E | E | Closed |
| Year 4, trunk or ground aimed | Esc | E, Esc | E did not close it. Esc did |
| Free walk | Esc | E, Esc | E raised the tablet. Esc closed the card |
| Planting tool taken out | No card | P | The card closes as the tool comes out |

The "another trunk" state lasts about a quarter of a second, so I caught it with frame-by-frame captures.

## What I played

17 walks with the reviewed player and the server from `22b7c2639ded816f79a1f3ac1d910fe828f5a6b5`, at 1280x720 and 1920x1080. All returned normally, exit code 0, no exception in any `Player.log`.

- **Mixed undo:** plant, mark Habitat, plant again, then undo three times. Each came off in the right order.
- **Hidden display with the tool out:** the compass stayed, a repeat click was refused with a readable message, and Undo worked.
- **Late replies:** I delayed the server by 0.9 s and raised the tablet at once. The planting appeared, and after Undo disappeared, with the tablet already up.
- **Map:** zoom, drag, full screen, wider view, and saplings in both racks. Symbols kept their places.
- **Year 4:** click, inspect, mark, clear, and mark again with the display hidden. R1-62 reached the Stand Map as Habitat.
- **Stand Map:** the one remaining planting arrived with the right species and position.
- **Tallest card:** clear of the checklist, compass and controls, with the inspection card open too.

I also read the builder's logs and pictures for double-click, too-close refusal and the waypoint. My own walks did not repeat the waypoint pin or the fast double-click.

## Deliberate breaks

| Break | Caught by |
| --- | --- |
| Ignore the lesson's wait for E | Close-key test |
| Always say E, including Year 4 | Close-key test |
| Do not refresh the card when only the key changes | Close-key test |
| No map list update after a planting reply | PlayMode undo test |
| No map list update from a snapshot | `TabletReceivesPlantedAndPlannedPositions…` |
| Show the world ring with the display hidden | Three tests, including the restored compass test |
| Open the map too far zoomed in | Six tests, including both restored map tests |
| The three in B1 | **Nothing** |

Each ran against eight EditMode classes (422 cases) and all PlayMode tests. The three in B1 also ran together against the full EditMode suite. All edits were restored exactly.

## Limits

- One Linux computer, private virtual displays, Rack 1, two 16:9 sizes.
- I did not build a player with the redraw break, so its effect on screen is from reading the code.
- My first Unity attempt failed on an over-long temporary path. Two capture walks used an older player because of a run-name rule in the copied script. Neither is counted.
- Evidence is local, in `~/ccf-scratch/unity-3d-combined-planting-compass-20261231-review/`: `logs/`, `shots/`, `proof/` and `play/runs/`.

NEEDS CHANGES
