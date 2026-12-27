# Core forestry engine speedup (Lane 2): bit-identical Z1-1..Z1-4

- Branch: `feat/perf-core-engine-speedup-20261226`
- Base commit: `6e384710b52ad6c2fbfb4bd8a9439b51290304a3`
- Reviewed commit: `f1b8914e290ec7c63104364d8f9d2a15a751a841` (needs changes, see `INDEPENDENT-REVIEW.md` on the review branch)
- Tested code commit: `4cbc602f352293a6ab05577dc5f595569a600271` (only this docs-only handoff commit follows it)
- Status: repaired once after the independent review and checked locally on Linux (.NET 8.0.133). Not re-reviewed, not pushed, not merged, not tested on Windows, in a browser or in Unity.

## What the player notices

Advancing ten years with windstorms on takes about a third less time on the small 2 rack woodland and 51 to 59 % less on 5 and 10 racks. The first map read takes about half the time on 5 racks and just over a third on 10. Trees, storms, random draws, saves, quotes and readouts matched the base build in every comparison below, and a damaged save that loads gives the base build's answer or its failure.

## Before and after

Linux, 6-core Intel Core i5-8500, Release builds, `DOTNET_TC_QuickJit=0` (the setting the real game server is built with), exclusive use of the shared machine lock. Three alternating rounds, base then new, each in its own process. Storms on, seed 311, ten years; years 1 and 4 are storm years with victims. Every cell is **median / worst**. The advance was run five times per process on fresh woodlands: the median is the median of the three process medians, and the worst is the slowest of all fifteen runs (on the 2 rack woodland that is a process's first run, in both builds). The parts were timed separately, once per process, so timers never ran inside the advance.

Core DLL loaded, SHA-256: base `ddaf85f3b1d01438c748558a16745ee854046bc150db162efe756c4a2a261c34`, new `1f8b01d6482e41222d5456600709bac87874d2e416e322535e4d469a1e6194e4`.

| Stand | Trees, year 0 to 10 | Advance, base (ms) | Advance, new (ms) | Speedup | Allocated, base (MB) | Allocated, new (MB) |
|---|---|---:|---:|---:|---:|---:|
| 2rack-mixed | 224 to 97 | 40.4 / 64.0 | 27.3 / 53.4 | 1.48x | 19.3 / 19.3 | 15.5 / 15.5 |
| 5rack-mixed | 896 to 397 | 374.3 / 377.4 | 182.2 / 192.4 | 2.05x | 72.5 / 72.5 | 58.4 / 58.4 |
| 5rack-sitka | 896 to 389 | 364.7 / 377.2 | 167.6 / 173.2 | 2.18x | 70.9 / 70.9 | 57.0 / 57.0 |
| 10rack-mixed | 1,500 to 1,080 | 1472.9 / 1483.0 | 701.6 / 708.1 | 2.10x | 155.8 / 155.8 | 124.4 / 124.4 |
| 10rack-sitka | 1,500 to 1,088 | 1447.9 / 1480.8 | 589.0 / 605.9 | 2.46x | 137.3 / 137.3 | 109.5 / 109.5 |

| Part | 2rack-mixed | 5rack-mixed | 5rack-sitka | 10rack-mixed | 10rack-sitka |
|---|---:|---:|---:|---:|---:|
| Storm preparation, 10 years, base | 11.4 / 11.5 | 111.3 / 113.5 | 111.7 / 113.5 | 442.0 / 442.8 | 440.0 / 441.5 |
| Storm preparation, 10 years, new | 2.6 / 2.6 | 9.2 / 11.4 | 10.3 / 10.6 | 20.8 / 22.5 | 20.1 / 20.8 |
| Canopy light, 10 years, base | 8.6 / 8.6 | 97.6 / 98.1 | 96.9 / 97.1 | 397.4 / 399.3 | 405.9 / 407.7 |
| Canopy light, 10 years, new | 3.4 / 3.4 | 14.3 / 16.6 | 12.5 / 14.5 | 31.0 / 31.7 | 32.8 / 33.3 |
| Adult growth with competition, 10 years, base | 4.1 / 4.1 | 29.5 / 30.0 | 28.6 / 28.9 | 119.0 / 119.2 | 120.6 / 121.3 |
| Adult growth with competition, 10 years, new | 4.0 / 4.8 | 16.7 / 16.8 | 12.8 / 12.9 | 118.0 / 122.0 | 33.5 / 38.8 |
| Competition, one Sitka-rule year, base | 1.9 / 2.0 | 8.0 / 8.1 | 8.0 / 8.1 | 19.1 / 19.2 | 19.0 / 19.1 |
| Competition, one Sitka-rule year, new | 1.8 / 1.8 | 2.8 / 3.2 | 2.8 / 2.8 | 3.8 / 3.8 | 5.3 / 5.5 |
| Stand assessment, one call, base | 2.3 / 2.4 | 12.1 / 12.2 | 11.8 / 11.8 | 29.7 / 30.0 | 28.2 / 28.2 |
| Stand assessment, one call, new | 2.2 / 2.2 | 7.4 / 7.5 | 7.0 / 7.7 | 15.2 / 15.4 | 12.8 / 12.9 |
| First map read, with wind exposure, base | 20.2 / 20.2 | 127.9 / 128.1 | 127.7 / 129.0 | 325.5 / 338.7 | 321.0 / 321.8 |
| First map read, with wind exposure, new | 16.5 / 16.6 | 65.0 / 65.9 | 65.1 / 65.7 | 122.3 / 123.0 | 121.3 / 122.7 |
| Wind exposure, 5 repeat map reads after a mark, base | 7.1 / 8.0 | 13.5 / 13.6 | 12.7 / 13.1 | 21.6 / 22.9 | 20.5 / 20.8 |
| Wind exposure, 5 repeat map reads after a mark, new | 5.0 / 5.1 | 5.1 / 5.2 | 4.3 / 4.7 | 7.3 / 9.6 | 5.5 / 6.4 |

Stands: 2 racks 40 x 40 m; 5 racks 80 x 80 m; 10 racks 120 x 100 m. "Mixed" on 2 and 5 racks is Sitka with edge broadleaves, and on 10 racks 80 % Sitka, 10 % oak, 10 % beech.

The mixed 10 rack woodland gains little in adult growth because `Phase2MixedDensity.CalculateMixed` still compares every tree with every other tree. That file is outside this lane.

## What changed and why it is exact

1. **Z1-1, calm-year storm skip** (`StormAdapter.cs`, `WindstormStep.cs`). About 98 % of years have no storm. `WindstormStep.CanRollFirst` answers one question: is preparing the storm certain to succeed? Only then is the yearly storm roll made first, and a calm year stops there with one draw, the resolved year updated and the openings decayed. The check never refuses anything itself. On any doubt the original path runs in full, so every refusal and exception comes from the original code, in its original order and with zero draws.
2. **Z1-2, spatial grid for competition** (`CompetitionSpatialGrid.cs` and its callers). Cells are 8.1 m, wider than the 8 m cutoff, so all neighbours lie in the 3 x 3 block. Candidates are sorted back into the original order before the unchanged float32 sum. A tree at a non-finite position or beyond 1,000 km is a candidate for every query, and a woodland too spread out for 65,536 cells is scanned whole.
3. **Z1-3, spatial grid for canopy light and ground** (`CanopyLightGrid.cs`, `CanopyLightEvaluator.cs`, `MultiAreaUiReadout.cs`, `MultiAreaContinuation.cs`). Each tree is listed in the cells inside its padded shade reach, in original order; a tree outside the padded reach has influence exactly 0. Unusual trees go to an ordered list checked for every cell. The opening search no longer allocates an array per cell.
4. **Z1-4, cached wind exposure readout** (`MultiAreaContinuation.cs`). Kept per (annual revision, work revision) and cleared on every restore. Display only.

`EconomyQuoteCalculator` works out competition only for birch and alder, the only species whose grading reads it.

## Repair after the independent review

| Finding | Seen on the reviewed build | Now |
|---|---|---|
| 1. A 1e10 m crown vanished from light and ground (seed 54) | first cell 0.5563907 from 2 trees; base 0 from 3 trees | 0 from 3 trees |
| 2. A tree at X = 1e10 m, calm year (seed 42) | advanced with one draw; base throws `InvalidOperationException` "Sequence contains no elements" with zero draws | same exception, zero draws |
| 2. The same with diameter 0 | `P1Refusal` InvalidTreeInput; base throws the same `InvalidOperationException` | same exception, zero draws |
| 3. Weak tests | all perf-core tests passed with each of the reviewer's three faults | each fault fails at least one test |

- **Light grid.** Crown bounds are clipped to the grid as doubles before they become int, at any cell size.
- **Calm years.** The old pre-check raised its own copies of the refusals and accepted any finite position. It is replaced by the yes/no check above, which also covers rack polygons, empty racks, shared light cells, bad openings and terrain hazard.
- **Competition grid.** The separate dictionary index for spread-out woodlands and the duplicated constructor are gone. The cross-border count now also matches for a NaN distance; no save can carry one.
- **Tests.** Four new tests in `PerfCoreDamagedTreeTests.cs` cover twelve bad values of X, Z, crown radius, height and diameter, singly and in pairs, on one tree and across two trees, against brute-force and original-order references. Singles also use NaN and infinity, 2.5 m and 5 m cells, calm and storm years, and hillside ground. They also check that a save cannot carry NaN or infinity, and refusal type, code, exact detail and order with several faults at once. The older storm test now checks every opening's exact decayed bits in years 2 and 3 and the resolved year after every advance. The 8 m boundary test now also runs without its 500 km outliers, which otherwise make the grid scan everything and hide a wrong cell size.

## Checks on `4cbc602f3`

1. Release build of the solution and the three other test projects: 0 warnings, 0 errors.
2. `Core.Tests` 619/619 (615 before, plus 4 new; includes the nine frozen baselines, unchanged). `Phase1.Save.Tests` 155/155. `UnityBridge.Tests` 845 checks. `WindowsFile.Tests` 30 passed, 4 skipped.
3. Base against new, separate processes:
   - 78 stand-years (2, 5 and 10 racks, pure and mixed, storms on and off, plus birch and alder): 0 differences.
   - Damaged saves: 3,185 cases (305 single, on five seed and species combinations including the undamaged ones, and 2,880 pairs), each saved, reloaded and compared for load outcome, light at 2.5 m and 5 m, ground, wind exposure, stand assessment, quote, two yearly advances with draws, and the saves after them: 0 differences. The reviewed build differs from the base in 978 of these cases, so the matrix does detect the faults.
4. Mutations, each in an isolated copy, all caught: calm-year decay removed; resolved year not updated in calm years; wrong InvalidTreeInput detail; int overflow in the light grid restored; 7.9 m competition cells; sort removed; already-resolved check skipped. Two extra ones: unsafe tree positions accepted, and the light grid's reach cut 2 % short.
5. Timing: the tables above.

## Known limits

- `Phase2MixedDensity.cs` and `CrownModel.cs` are unchanged and still compare all pairs. Using the competition grid there is the obvious next gain on mixed woodlands.
- A damaged woodland can lose the speed gain, because it takes the original path.
- Not tested on Windows, in a browser or in Unity.
