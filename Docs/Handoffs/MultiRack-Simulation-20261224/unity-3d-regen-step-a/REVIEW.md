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

## Delta re-review of Repair 1

This decision supersedes the first decision. I reviewed the full delta from `d25b9a08` to `bf6e43f61e82bc0c777580ede8cebcde2b1bb493`, including final code `5043d1307ce0149fa2979a4e46a314fd491d19af`.

### Blocker — one impossible centre still restores decoration in a sound cell

The original 128-cell reproduction is fixed. A smaller partial report still fails the isolation requirement. In `Assets/ForestPrototype/Bridge/RackRegeneration.cs:98–121`, every readable X votes before Z is checked. With two cells and null size, the larger vote wins. Even if the correct size wins, one survivor cannot pass the strict majority check. The reader drops the whole report at lines 71–74, so `RackFloorCues.cs:143–152` loses the good cell’s zero cover.

1. From the first review’s zero control, set `gridCellM` to null and keep only (4, 0) and (4, 1), centred at (11.25, 1.25) and (11.25, 3.75) metres. L16 reads both. Keeping only (4, 1) also works. Both controls have 468 sites and undergrowth hash `B5035E81`.
2. In the two-cell input change only the first `centreXM` to 36.25. L16 ignores the report and restores a BrambleArch at (10.199, 4.876) inside unchanged cell (4, 1). See `runs/two`, `runs/single` and `runs/pair`. These are synthetic partial reports. I saw no malformed centre from the live host.
3. Both rows and the second column give 2.5 m. The first cell alone contradicts itself, since its X implies about 8.056 m and its Z implies 2.5 m. There is only one internally consistent grid here. Exclude intrinsically inconsistent cells before voting, count this one as odd, and retain the single-cell control’s layout. Keep the whole-report fallback for genuinely competing grids. Add both orders to `RackRegenerationTests.cs:267–279`, which currently requires two good cells for the null-size case.

### Sender and reader

- At sender `fdb5702bbb44ce74dc2ee677932dd3209c042ce0`, `CanopyLightEvaluator.cs:298–326` computes both centres as (index + 0.5) × size. A rotated or custom lane changes containment. Clipping changes the sampled area. Neither changes the centre. `MultiAreaUiReadout.cs:401–440` keeps those coordinates when adding elevation. A rack with no centre is refused upstream.
- `MultiAreaGeometry.cs:14,45,111` bounds vertices to 0–10 km. I also checked negative offsets. Across ±20 km, all 16,000 axis centres at 2.5 m and 8,000 at 5 m round-trip exactly through single precision, including division by the half-index. A single correct cell suffices to infer size. I found no valid sender grid rejected or thinned.
- `RackRegeneration.cs:150–165` counts a repeated ID, keeps distinct positions and drops the same ID at the same position. `RackFloorCues.cs:49–54` checks the display area and uses the ID for yaw. Neither the wider coordinate range nor the repeated ID creates an interaction target. The linear search per plant can make parsing quadratic on unusually large lists.
- **Sender note.** The 5 m save example in `BUILD-HANDOFF.md:66` overstates reachability. `MultiAreaContinuation.cs:690` requests 2.5 m ground while `MultiApi.UnityBridge.Regeneration.cs:33–49` reports the Stage 5 option. The format allows 5 m, but production starts at 2.5 m (`Stage5Models.cs:29`). Recipe restore uses the default grid too. Both save versions check the grid and refuse mismatched options (`MultiAreaContinuation.cs:1037,1082,1158,1178–1186,1204–1207`). I found no player route to that mismatch. In a forced 5 m session, indexing a shorter Stage 5 list by ground position could fail during serialization before Unity receives a snapshot.

### Checks and limits

- Unity 6000.6.0f1, full batch `-nographics -runTests -testPlatform EditMode` at `35881d7b`. Only the first review differs from the candidate. **429 passed, 0 failed, 0 skipped, 0 inconclusive.** The Editor exited 0. I restored its automatic VS Code settings change.
- I ran the supplied Linux L16 build at 1280×720 with isolated preferences. Original zero control and first-cell shift, then null size with the bad cell first and last, produced identical lists of 402 sites. Each damaged input retained 127 cells and logged `odd=1`. The control retained 128 with `odd=0`. The synthetic 5 m mismatch logged one ignored report, matched legacy and accepted a mark on MA-A-0057.
- I used the first review’s host build and L14 logs. On a fresh starter gap, L16 marked MA-A-0059 as a Crop Tree and undid it. The regeneration snapshots matched before and after. All three comparisons matched L14 site for site and hash for hash.

| Input | Floor | Undergrowth | Instances |
|---|---|---|---|
| Fixture | `7C480220` | `76623DA2` | `CBAD8391` |
| Legacy | absent | `17ED6341` | `40238332` |
| Real starter gap | `27941CBC` | `16CFDA00` | `B4C4A5B9` |

- All seven candidate commits since `7bcdf472` have execution trailers. Only Assets and the designated handoff changed. I found no personal names or absolute home or media paths in changed text or commit messages. Diff checks flagged only Unity metadata whitespace.
- Evidence is in `Unity3D-R3-20261224/task2-rereview`. I checked custom geometry, slopes and save reachability in code. I did not rebuild the binaries, run a modified save, repeat the mutation or frame-time studies, or test Windows.
- All 11 L16 runs exited 0, released the walk once and logged zero exceptions. The private display and host closed, the Editor licence copy and player preferences were removed, and the Unity lock was free.

## INTEGRATION DECISION
NEEDS CHANGES
