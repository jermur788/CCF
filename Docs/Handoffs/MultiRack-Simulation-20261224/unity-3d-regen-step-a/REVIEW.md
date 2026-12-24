# Independent review of regeneration Step A

Reviewed `7bcdf472e01327f76621044b1a6e985bbff8f9fa` through `d25b9a08b059c91c13a6fb327c380f55e533a7fd`. The last commit adds only the handoff. L14 identified itself as `e8407ca4f3cbaad47063b337833f51e1cbd4e280`. The sender was `fdb5702bbb44ce74dc2ee677932dd3209c042ce0`.

## Blocking finding

**One inconsistent centre can restore decorative cover across the entire rack.** In `Assets/ForestPrototype/Bridge/RackRegeneration.cs:77-91` the reader checks the numeric range but accepts a centre inconsistent with the column and row. At lines 118–134 it derives the grid origin from that one first cell, even with an explicit grid size. This moves every lookup used for decoration in `Assets/ForestPrototype/Bridge/RackFloorCues.cs:143-152` and for light in `RackRegeneration.cs:138-148`. The other 127 cells can be completely correct. This is a partial failure case. I saw no inconsistent centres from the current host.

1. Add the regeneration member from `RackFloorFixture.json` to `RackLegacyFixture.json`. Keep the 2.5 m grid. Set naturalPlants, all bands and all light values to null. Set all bramble and bracken values to zero.
2. Walk the gap in L14 with frame logging enabled. No bramble, bracken or ferns are rooted in the walked rack. One bracken outside it at x = 22.393 m is expected.
3. Change only `regeneration.cells[0].centreXM` from 1.25 to 26.25. Walk again. The regeneration summary still reports `bramble=0 bracken=0 unknown=0 odd=0`, but 28 decorative brambles, 21 bracken and 18 ferns return inside the rack. For example, a bramble stands at (10.199, 4.876) in unchanged cell (4, 1), which explicitly reports zero. Compare `runs/zero` and `runs/shifted` in the review evidence.

Use the sender's world-aligned grid (`Tools/MultiRackSitkaP1Lab/src/Core/CanopyLightEvaluator.cs:302-317`) to validate centres against indices, allowing for float precision. Isolate an inconsistent cell so it cannot relocate the others. Add a regression test that corrupts the first centre and verifies the unchanged cells still suppress decoration and retain their light. Check the same case with the bad cell last.

## Checks and limits

- Unity 6000.6.0f1, fresh import at the reviewed SHA, full batch EditMode run with `-nographics -runTests -testPlatform EditMode`. **325 passed, 0 failed, 0 skipped, 0 inconclusive.** The new tests check actual positions, heights, shelters, colliders, repeat batches and refresh calls. I read the builder's 18 mutation results without modifying product code. The malformed cases test invalid types, ranges and duplicates, but never a plausible number inconsistent with the grid.
- Compared both bridge files, sender regeneration tests and research section 5.2. Wire casing, six planted names, engine IDs, optional cover, remainder flags and coordinate handling agree on valid data. Forecasts are unused. The sender selects buffer plants and supplies floor cells for the walked rack. No new interaction targets, growth, cost, save changes or player claims about growth or death. The previous strict validation of malformed planted entries remains in place.
- Built the real host in scratch from the sender commit with the hash-checked P0 reference. Used the supplied Linux binaries and adapted copies of the walk scripts with isolated preferences and a private display at 1280×720. Evidence is under `Unity3D-R3-20261224/task2-review`, including `logs/suite.xml`, per-walk logs, captures and results.
- Fixture mark on MA-A-0034, four snapshot reads, one planting. All six planted species, four active shelters, one expired, seven individual natural plants, 27 represented bands, two remainders. Legacy L14, legacy L07 and all-null controls matched layout `17ED6341`. The zero control removed all 67 decorative plants inside the rack.
- Real starter gap and wet valley each accepted a Crop Tree mark and undo, refreshed without replanting and returned with identical regeneration data. The valley included eight individual plants, two in the buffer. Task 1 completed with six Crop Trees, six competitors, one Habitat Tree, automatic tool switching, tablet selection and return. The map check changed from incomplete at three to complete at four and finished with no missing links.
- Reviewed all 15 supplied captures at both sizes and my own 720p captures. Warm gap and cooler closed canopy are distinct. Bare seedlings read apart from active tubes and stakes. Rings, trunk marks and stumps stayed legible. No obvious floating, clipping or excessive colour in these views. The stand-ins remain approximate. I relied on the supplied 1080p and pine walks, and compared logged sites to the supplied wire snapshots. No Windows or other GPU check.
- All four commits carry execution trailers. Paths, privacy, copy and scope checks passed. Only standard Unity metadata whitespace appeared in the diff check. The Editor's automatic VS Code rewrite was restored and its temporary licence copy removed.
- All 13 review runs exited 0, released their walks and logged zero exceptions. Both binaries emitted the same four URP post-processing shader warnings. The private displays and hosts exited, the Unity lock is free and the isolated player preferences were removed.

## Frame time

One paired L07 and L14 sample per view at 1280×720, five seconds each after settling, 134–165 frames per sample. L07 identified itself as `edcab5807478336d6bf2c3d226094198ae03c4b0`, with identical Assets to the approved base. The last two views used the supplied 925-band rack. Times are milliseconds.

| View | L07 median | L14 median | Change | L07 p95 | L14 p95 |
|---|---:|---:|---:|---:|---:|
| Gap | 33.16 | 35.21 | +2.05 | 34.86 | 37.30 |
| Closed | 30.83 | 30.63 | −0.20 | 34.92 | 32.66 |
| Planted | 30.20 | 31.88 | +1.68 | 33.17 | 36.81 |
| Dense north | 30.02 | 36.26 | +6.24 | 31.71 | 38.17 |
| Dense east | 31.43 | 37.06 | +5.63 | 33.14 | 38.82 |

The dense cost is at the high end of the builder's samples. The slowest L14 frame in the settled windows was 42.09 ms. No evidence of material hitching in these samples. Performance remains an owner choice.

## INTEGRATION DECISION
NEEDS CHANGES
