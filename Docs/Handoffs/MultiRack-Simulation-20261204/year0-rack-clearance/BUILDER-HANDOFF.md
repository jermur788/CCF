# Builder handoff: Year-0 central rack clearance (Core only)

## Objective
Leave a 4.0 m unplanted extraction strip (X = 18.0 to 22.0 m, Z = 0 to 40 m, centred on the shared rack boundary at X = 20 m) in the Scenario 1 starter stand. Stems outside the strip keep their exact positions and traits; removed stems are not replaced. Every other recipe generates byte-identically.

## Commits
- Base: `d3e8ec8602fc0428ffbe481739a09cec23a20377` (`origin/integration/2d-sim`)
- Head: the commit that adds this file on `feat/multi-2d-year0-rack-clearance-core-v1` (see `git log -1`)

## Files changed
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/Year0RackClearance.cs` (new)
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/ForestMakerGenerator.cs` (modified)
- `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Year0RackClearanceTests.cs` (new)
- `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Program.cs` (one registration line)
- `Docs/Handoffs/MultiRack-Simulation-20261204/year0-rack-clearance/BUILDER-HANDOFF.md` (this file)

## Corridor API used (read-only, unmodified)
`CorridorBoundaryPolygon.TryCreate` (40 x 40 m square, metres) then `Year0RackLayoutGenerator.Generate` with orientation 0, width 4.0, spacing 20.0, edge offset 20.0, year 0, giving one rack centred at X = 20 m spanning Z = 0 to 40. Each stem is tested with `Year0RackLayoutResult.IsInsideUnplantedRack(XMm/1000, YMm/1000, 0.0)` (edges inclusive).

## Starter predicate (`Year0RackClearance.AppliesTo`)
`PresetId is null && CustomWoodland is null && WidthM == 40 && LengthM == 40 && LaneCount == 2 && StartAgeYears == 25 && StemsPerHa == 1800 && SpeciesMix == PureSitka && OakPercent == 0 && BeechPercent == 0`.
Seed is deliberately excluded: the shape alone is unique in the repo (other 40 x 40 / 2-lane recipes use age 50/900 or 30/2500), and not pinning the seed keeps the tutorial behaviour if its seed changes. No recipe field was added, so canonical recipe bytes, hashes, generator id/version and presets are unchanged.

## Generator change
- `Generate(recipe)` delegates to new `internal Generate(recipe, bool clearYear0RackCorridor)` using the predicate.
- When true, stems (edge broadleaves + lattice stems) are filtered with `RemoveAll` immediately before `AssignIds`. No re-selection, jitter or shifting. When false nothing is filtered.
- `ForestMakerResult.TotalStems` is now `areas.Sum(a => a.Trees.Count)`; for non-starter recipes this equals the nominal `recipe.TotalStems()`. Quota maths still uses the nominal total.
- Note: tree ids are assigned after filtering (sorted by Y then X), so ids in the cleared starter are renumbered relative to the uncleared control. Positions, ages, DBH, heights and species are identical.

## Gates (run in the worktree)
1. `~/.dotnet/dotnet build Tools/MultiRackSitkaP1Lab/MultiRackSitkaP1Lab.sln -c Release --no-incremental`: 0 Warning(s), 0 Error(s).
2. `~/.dotnet/dotnet run --project Tools/MultiRackSitkaP1Lab/tests/Core.Tests -c Release --no-build`: **399/399 passed, 0 failed** (prior 395 + 4 new).
3. `~/.dotnet/dotnet run --project Tools/MultiRackSitkaP1Lab/tests/Core/Corridors -c Release`: **75/75 passed, 0 failed** (fingerprint 0fa9079a1b5ec936).
4. UI/browser tests not run (out of fence).

## Pinned hashes observed (unchanged)
- Primary preset: `d79fabccf3a9447666c436a08c04895c58934fde19c5b5aaf072103612ae4fde`
- Pure Sitka preset: `de0eb3f63d13423336348d3cd4f398b9c4f6ce23d77578e902c25960265a5945`

## Result
Starter living count **288 -> 252** (126 per rack; 36 stems removed from X 18-22 m). Zero stems with 18000 <= XMm <= 22000 in either area; trees remain on both sides.

## Known out-of-scope drift
`tests/tutorial-flow-fix/drive-tutorial-flow.mjs` asserts `livingCount === 288`; this is superseded by this change (now 252) and must be reconciled in the UI lane outside this fence. Any other UI text or fixtures that assume 288 or 144 per rack need the same review.

## Deviations
None from the brief. Tests use the existing `T.Add` style.
