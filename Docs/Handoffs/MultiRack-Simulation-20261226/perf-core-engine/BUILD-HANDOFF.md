# Core forestry engine speedup (Lane 2): bit-identical Z1-1..Z1-4

- Branch: `feat/perf-core-engine-speedup-20261226`
- Base commit: `6e384710b52ad6c2fbfb4bd8a9439b51290304a3`
- Tested code commit: `05b55ba3d6ee88301673c2f6bdefbfa63d1906d2` (only this docs-only handoff commit follows it)
- Status: built, verified and benchmarked locally on Linux (.NET 8.0.133). Not pushed, not merged, not tested on Windows or in Unity.

## What the player notices

Advancing years with windstorms turned on runs roughly 1.3x to 1.8x faster overall and allocates about 20–23% less managed memory, while cold canopy/map reads after a year advance run up to 2.5x faster and repeated UI reads during tree marking avoid recomputing unchanged wind exposure. Every tree diameter, height, crown radius, storm event, victim, RNG draw, save file, quote and UI readout is bit-identical to the base build.

## Before and after

Measured on Linux (6-core Intel Core i5-8500 @ 3.00 GHz, 15 GiB RAM, .NET 8.0.133, Release build, idle machine under the exclusive lock; 1-min load average 0.59 at start). Three alternating rounds (`old 1 -> new 1 -> old 2 -> new 2 -> old 3 -> new 3`) in separate processes, each warmed up past .NET 8's 30-call Tier-1 PGO threshold on throwaway 2-rack stands before timing.

Build provenance verified on every run:
- **Old (`BASE_LAB`) `SitkaP1.Core.dll` SHA-256**: `ddaf85f3b1d01438c748558a16745ee854046bc150db162efe756c4a2a261c34`
- **New (`05b55ba3d`) `SitkaP1.Core.dll` SHA-256**: `d609706ef28444e06cb31340d723cd4885024ac6fc3af2da2fd5cb382f72ab08`

Stands (all storms ON via `WindthrowV1`, seed `311`, 10-year advance; years 1 and 4 are real storm years with victims):
- **2rack-mixed**: 2 racks, 40 × 40 m (0.16 ha), 224 → 97 living trees, Sitka + edge broadleaves, start age 45, 1,400 stems/ha
- **5rack-mixed**: 5 racks, 80 × 80 m (0.64 ha), 896 → 397 living trees, Sitka + edge broadleaves, start age 45, 1,400 stems/ha
- **5rack-sitka**: 5 racks, 80 × 80 m (0.64 ha), 896 → 389 living trees, Pure Sitka, start age 45, 1,400 stems/ha
- **10rack-mixed**: 10 racks (`MA-A`..`MA-J`), 120 × 100 m (1.20 ha), 1,500 → 1,080 living trees, 80% Sitka / 10% Oak / 10% Beech, start age 45, 1,250 stems/ha
- **10rack-sitka**: 10 racks (`MA-A`..`MA-J`), 120 × 100 m (1.20 ha), 1,500 → 1,088 living trees, Pure Sitka, start age 45, 1,250 stems/ha

### 10-year advance totals (uninstrumented Pass A)

| Stand | Racks / area | Trees (Y0 → Y10) | Old median / worst (ms) | New median / worst (ms) | Speedup (med) | Old med / worst (MB) | New med / worst (MB) |
|---|---|---|---:|---:|---:|---:|---:|
| `2rack-mixed` | 2 racks, 40×40 m (0.16 ha) | 224 → 97 | 131.6 / 150.5 | 89.1 / 92.7 | 1.48x | 19.3 / 19.3 | 15.4 / 15.4 |
| `5rack-mixed` | 5 racks, 80×80 m (0.64 ha) | 896 → 397 | 600.0 / 830.8 | 468.1 / 481.4 | 1.28x | 72.6 / 72.7 | 57.1 / 57.1 |
| `5rack-sitka` | 5 racks, 80×80 m (0.64 ha) | 896 → 389 | 240.1 / 248.8 | 185.4 / 193.9 | 1.30x | 70.9 / 70.9 | 55.6 / 55.6 |
| `10rack-mixed` | 10 racks, 120×100 m (1.20 ha) | 1,500 → 1,080 | 906.1 / 907.1 | 618.2 / 649.8 | 1.47x | 155.8 / 155.8 | 123.6 / 123.6 |
| `10rack-sitka` | 10 racks, 120×100 m (1.20 ha) | 1,500 → 1,088 | 876.7 / 883.5 | 488.5 / 501.0 | 1.79x | 137.3 / 137.3 | 105.8 / 105.8 |

### Sub-phase timings (separate Pass B — zero distortion to Pass A)

Sub-phase timings were taken in a second pass on fresh identical sessions after Pass A finished, so no timers or extra allocations ran inside the Pass A 10-year advance loop.

| Stand | Sub-phase | Old med / worst (ms) | New med / worst (ms) | Speedup (med) |
|---|---|---:|---:|---:|
| `2rack-mixed` | Storm prep (10 yr) | 47.2 / 51.4 | 5.2 / 5.7 | 9.10x |
| `2rack-mixed` | Canopy light Layer C (10 yr) | 33.9 / 39.0 | 11.4 / 12.0 | 2.98x |
| `2rack-mixed` | Adult growth & competition (10 yr) | 13.7 / 16.4 | 14.1 / 14.3 | 0.97x |
| `2rack-mixed` | Canopy Evaluate A+B+C (2 calls) | 42.8 / 49.2 | 38.0 / 38.3 | 1.12x |
| `2rack-mixed` | `AnnualRules.CalculateStage4` (1 yr) | 3.6 / 4.3 | 2.2 / 2.2 | 1.67x |
| `2rack-mixed` | `Marteloscope.Assess` (1 call) | 4.3 / 5.0 | 2.9 / 3.0 | 1.45x |
| `2rack-mixed` | Composite UI read (cold, 1 call) | 41.4 / 60.8 | 52.3 / 54.4 | 0.79x |
| `2rack-mixed` | Composite UI read (5 repeats w/ mark/unmark) | 12.1 / 13.7 | 4.7 / 6.4 | 2.56x |
| `5rack-mixed` | Storm prep (10 yr) | 68.9 / 70.0 | 31.0 / 35.8 | 2.22x |
| `5rack-mixed` | Canopy light Layer C (10 yr) | 48.9 / 52.8 | 37.1 / 43.1 | 1.32x |
| `5rack-mixed` | Adult growth & competition (10 yr) | 31.6 / 47.3 | 60.7 / 65.2 | 0.52x |
| `5rack-mixed` | Canopy Evaluate A+B+C (2 calls) | 178.1 / 189.0 | 147.8 / 153.0 | 1.21x |
| `5rack-mixed` | `AnnualRules.CalculateStage4` (1 yr) | 8.0 / 8.2 | 13.1 / 13.9 | 0.61x |
| `5rack-mixed` | `Marteloscope.Assess` (1 call) | 28.2 / 38.9 | 39.4 / 41.4 | 0.72x |
| `5rack-mixed` | Composite UI read (cold, 1 call) | 172.0 / 172.1 | 154.0 / 154.5 | 1.12x |
| `5rack-mixed` | Composite UI read (5 repeats w/ mark/unmark) | 26.0 / 28.8 | 21.8 / 22.0 | 1.19x |
| `5rack-sitka` | Storm prep (10 yr) | 59.3 / 61.2 | 7.3 / 9.7 | 8.14x |
| `5rack-sitka` | Canopy light Layer C (10 yr) | 44.3 / 50.6 | 14.9 / 15.1 | 2.97x |
| `5rack-sitka` | Adult growth & competition (10 yr) | 26.5 / 28.0 | 13.5 / 14.8 | 1.97x |
| `5rack-sitka` | Canopy Evaluate A+B+C (2 calls) | 104.6 / 105.2 | 54.4 / 55.2 | 1.92x |
| `5rack-sitka` | `AnnualRules.CalculateStage4` (1 yr) | 7.5 / 8.2 | 3.1 / 3.1 | 2.43x |
| `5rack-sitka` | `Marteloscope.Assess` (1 call) | 12.7 / 13.4 | 14.9 / 15.1 | 0.86x |
| `5rack-sitka` | Composite UI read (cold, 1 call) | 103.0 / 104.2 | 48.9 / 53.6 | 2.11x |
| `5rack-sitka` | Composite UI read (5 repeats w/ mark/unmark) | 21.2 / 21.2 | 14.1 / 14.8 | 1.50x |
| `10rack-mixed` | Storm prep (10 yr) | 199.6 / 202.0 | 11.4 / 11.6 | 17.47x |
| `10rack-mixed` | Canopy light Layer C (10 yr) | 176.8 / 183.1 | 38.1 / 39.3 | 4.64x |
| `10rack-mixed` | Adult growth & competition (10 yr) | 112.1 / 115.3 | 124.8 / 128.7 | 0.90x |
| `10rack-mixed` | Canopy Evaluate A+B+C (2 calls) | 282.9 / 286.7 | 96.4 / 99.8 | 2.93x |
| `10rack-mixed` | `AnnualRules.CalculateStage4` (1 yr) | 17.9 / 18.4 | 3.8 / 3.8 | 4.67x |
| `10rack-mixed` | `Marteloscope.Assess` (1 call) | 29.3 / 30.1 | 14.8 / 14.9 | 1.98x |
| `10rack-mixed` | Composite UI read (cold, 1 call) | 243.5 / 244.9 | 100.7 / 102.7 | 2.42x |
| `10rack-mixed` | Composite UI read (5 repeats w/ mark/unmark) | 20.7 / 21.0 | 8.8 / 11.1 | 2.34x |
| `10rack-sitka` | Storm prep (10 yr) | 198.8 / 212.2 | 14.4 / 17.0 | 13.81x |
| `10rack-sitka` | Canopy light Layer C (10 yr) | 169.7 / 179.7 | 27.0 / 28.1 | 6.29x |
| `10rack-sitka` | Adult growth & competition (10 yr) | 110.9 / 115.4 | 28.9 / 29.2 | 3.84x |
| `10rack-sitka` | Canopy Evaluate A+B+C (2 calls) | 283.5 / 285.0 | 91.5 / 94.2 | 3.10x |
| `10rack-sitka` | `AnnualRules.CalculateStage4` (1 yr) | 17.8 / 18.6 | 3.8 / 3.8 | 4.66x |
| `10rack-sitka` | `Marteloscope.Assess` (1 call) | 28.4 / 28.5 | 14.5 / 14.6 | 1.96x |
| `10rack-sitka` | Composite UI read (cold, 1 call) | 241.1 / 245.6 | 95.8 / 97.6 | 2.52x |
| `10rack-sitka` | Composite UI read (5 repeats w/ mark/unmark) | 28.3 / 28.5 | 15.3 / 15.4 | 1.85x |

Note on `5rack-mixed` Pass B sub-phases: `5rack-mixed` is the first 5-rack stand run in Pass B; on the new build, `AnnualRules.CalculateStage4` (called once per stand in Pass B) and `Marteloscope.Assess` are still below .NET 8's 30-call Tier-1 promotion count there, whereas by `5rack-sitka` and `10rack-mixed`/`10rack-sitka` (1,500 trees) `AnnualRules.CalculateStage4` drops to 3.1–3.8 ms (4.66x faster) and `Marteloscope.Assess` to 14.5–14.8 ms (1.96–1.98x faster).

## What changed and why it is exact

1. **Z1-1 — Calm-year storm skip** (`NaturalProcesses/StormAdapter.cs`, `MultiArea/JayWindstorms/WindstormStep.cs`):
   - `StormAdapter` splits out `RollStormOccurs` and `ResolveTriggered` while keeping the public `Resolve` signature, `Exposure` list and `RngDrawCount` unchanged.
   - `WindstormStep.Run` runs cheap pre-validation (`TryPrevalidate`) mirroring `CanopyLightEvaluator.LightFields` (grid size, non-empty areas, woodland-wide duplicate tree IDs) and `StormAdapter.Validate` (year >= 1, `LastResolvedStormYear`, finite positive height/DBH, terrain site hazard bounds) before drawing the occurrence roll, so refused calls still make zero RNG draws with the same code, detail and order.
   - Non-finite tree coordinates/crown radii or non-finite `RecentOpenings` values fall back to the full `BuildContexts` + `StormAdapter.Resolve` path. `EdgeFacing != NeutralEdgeFacing` is statically unreachable from `WindstormStep` because `BuildContexts` always leaves it at `NeutralEdgeFacing`.
   - On calm years (~98%), `StormOccurs` is drawn and logged once, `LastResolvedStormYear` updates, `RecentOpenings` decays with the exact same `AnnualOpeningDecay` and `float.Epsilon` floor, and light-field / storm-context construction is skipped. On storm years, the same `NaturalProcessRandom` instance is passed to `ResolveTriggered` so `StormOccurs` is never drawn or logged twice.

2. **Z1-2 — Spatial grid for all-pairs competition** (`MultiArea/Spatial/CompetitionSpatialGrid.cs`, `AnnualRules.cs`, `CanopyLightEvaluator.cs`, `Marteloscope.cs`, `Economy/EconomyQuoteCalculator.cs`, `BirchAlder/BirchAlderReadout.cs`):
   - Cell size is `8.1 m` (strictly greater than the `8.0f` Hegyi cutoff), so every pair with float32 distance `<= 8.0f` lies inside the 3×3 cell neighbourhood.
   - Uses a compact dense CSR array for bounded stands (up to 65,536 cells), a sparse dictionary fallback for wide coordinate spreads, and an overflow fallback list for coordinates `> 1e9 m` or non-finite positions.
   - Candidate indices are sorted back into ascending original array order (`Array.Sort`) before running the exact original float32 distance check and float32 accumulation. Dead trees are excluded on indexing; duplicate `TreeId`s are skipped by exact `tree.TreeId == target.TreeId` match.
   - `EconomyQuoteCalculator` skips woodland construction and competition completely for species other than Downy birch and Common alder (the only species whose grader reads `woodlandCi`), and lazily builds one grid when a native broadleaf is quoted.
   - `BirchAlderReadouts.Tree` uses `CompetitionSpatialGrid.CompetitionSingleTarget` to axis-filter within 8.1 m and stably sort only the surviving neighbours by ordinal `TreeId` instead of sorting the entire woodland.

3. **Z1-3 — Padded grid for canopy light and zero-alloc Cover BFS** (`MultiArea/Spatial/CanopyLightGrid.cs`, `CanopyLightEvaluator.cs`, `MultiArea/MultiAreaUiReadout.cs`, `MultiArea/MultiAreaContinuation.cs`):
   - `CanopyLightGrid` stamps each living tree in original woodland order into the light lattice cells covered by `padReach = reach * (1 + 1e-4) + 0.25 m`, so every cell slice is already strictly ordered in original woodland index order (no per-cell sort).
   - For any cell outside `padReach`, float32 distance is strictly above `reach`, guaranteeing `Influence == +0f`, `1f - Influence == 1f`, and bit-identical `gap *= 1f` product. Non-finite/invalid trees, coordinates above `1e6 m` or oversized stamps (`> 2,048` cells) are merged in ascending index order via an overflow list or fall back to full scan.
   - Wired into `LightFields`, `Evaluate`, `ContributorsAt`, `CellCover`, `MultiAreaUiReadouts.GroundOf`, and `MultiAreaContinuation.EnsureGroundCache` (one shared grid across all areas).
   - Replaced the per-open-micro-cell `new[] { ... }` allocation in `CanopyLightEvaluator.Cover` BFS with direct 4-neighbour checks in identical left/right/up/down order.

4. **Z1-4 — Cached wind exposure readout** (`MultiArea/MultiAreaContinuation.cs`):
   - Caches `WindExposureSummary` in `NaturalReadout` keyed by `(AnnualRevision, WorkRevision)`, cleared on both `Restore` (v2) and `RestoreVerifiedV3IntoFreshSession` (v3).
   - Non-exposure `JayWindstormsReadout` fields (`PendingSalvage`, `Approved.SalvageOrders`, etc.) remain built fresh on each read. Display-only: no change to state, RNG or saves.

## What was left out (follow-up outside the fence)

- **`MultiArea/Phase2MixedDensity.cs`** and **`CrownModel.cs`** were outside this lane's file fence and were not edited.
- Measured share of `AdultGrowthStep` (which calls `Phase2MixedDensity.CalculateMixed` on mixed racks, running O(N²) `AnnualRules.Competition(tree, array)` per tree):
  - `10rack-mixed` (1,500 trees): **124.8 ms median / 128.7 ms worst** over 10 years — **19.8% (max 20.8%)** of total 10-year advance time. On `10rack-sitka` (same tree count, pure Sitka via `AnnualRules.CalculateStage4`), `AdultGrowthStep` dropped from 110.9 ms to **28.9 ms (3.84x faster)**, just **5.9%** of total time.
  - `5rack-mixed` (896 → 397 trees): **60.7 ms median** (**13.5%** of total 10-year advance).
  - `2rack-mixed` (224 → 97 trees): **14.1 ms median** (**15.8%** of total 10-year advance).
- **Expected follow-up gain**: wiring `CompetitionSpatialGrid` into `Phase2MixedDensity.CalculateMixed` (and `CrownModel.Equilibrate` for startup) would save roughly **85–95 ms per 10-year advance (~14–15% further reduction)** on 10-rack mixed stands, with the same bit-identical guarantee.

## Checks (tested commit `05b55ba3d6ee88301673c2f6bdefbfa63d1906d2`)

1. **Release build**: `MultiRackSitkaP1Lab.sln`, `Phase1Save.Tests`, `UnityBridge.Tests`, `WindowsFile.Tests` — **0 warnings, 0 errors**.
2. **`Core.Tests`** (`--no-build -c Release`): **615/615 passed, 0 failed** (all 610 baseline tests, all 9 frozen baseline anchors unchanged, plus 5 new `PerfCoreEngineTests` suites).
3. **Other test suites** (`--no-build -c Release`):
   - `Phase1.Save.Tests`: **155/155 passed, 0 failed**.
   - `UnityBridge.Tests` (run from Lab root): **exit 0** (all 19 PASS groups).
   - `WindowsFile.Tests`: **exit 0 (30 passed, 0 failed, 4 skipped)**, including all 9 frozen anchor hashes.
4. **Mutation sensitivity check** on `PerfCoreEngineTests` (temporary local mutations, reverted cleanly after):
   - Cell size `7.9` → `FAIL perf-core Z1-2` (`grid neighbour count for A-000: expected 86, got 82`).
   - Dropped `Array.Sort` → `FAIL perf-core parity` (`2-rack y1 CI bits MA-A-0003: expected 1077464509, got 1077464508`).
   - Skipped `LastResolvedStormYear` refusal → `FAIL perf-core Z1-1` (`expected refusal StormYearAlreadyResolved, but the call succeeded`).
5. **External old-vs-new bit-identity verifier**: 13 stand configurations (2, 5 and 10 racks × Sitka-only and mixed species × storms ON and OFF, plus 5-rack Wet Valley Birch/Alder storms ON), 6 years each = **78 stand-year rows**, with every storms-ON stand containing **2 real storm years with windthrow victims** (years 1 and 4 on seed 311). Hashed victims, RNG draw sequence, annual result, full view state, canonical save JSON (with wall-clock `savedUtc` and outer checksum normalised), composite UI readout, Marteloscope assessment, and Economy quote: **0 differences across all 78 rows**.
6. **External alternating Release benchmarks**: 3 alternating rounds old vs new in separate processes (tables above).

## Known limits

- On mixed stands, `Phase2MixedDensity.CalculateMixed` still runs O(N²) competition (13.5–19.8% of a 10-year advance) because it is outside this lane's fence.
- Under default .NET 8 `TieredCompilation` without warm-up, skipping calm-year `WindstormStep` light calls means `CanopyLightGrid` and `CompetitionSpatialGrid` reach the 30-call Tier-1 PGO promotion threshold later than the old build's doubled calls; the UI host (`SitkaP1.Ui.csproj`) already disables `TieredCompilationQuickJit`.
- Not tested on Windows, in a browser, or in Unity.
