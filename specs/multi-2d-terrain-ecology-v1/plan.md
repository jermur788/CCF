# Terrain Ecology V1: Plan

- **Spec ID:** SPEC-multi-2d-terrain-ecology-V1
- **Last updated:** 2026-12-25

## Starting point (inspected)

Terrain was display-only: presets, grid, contours and a save block holding preset and seed. The engine already had the seams needed: `SiteMoistureField`, `Stage4Options.SiteProductivity`, `StormTreeInput.SiteHazard` (refused unless 1), the cell light passed to `Phase2Annual`, and `ExtractionRackAssessment`.

## Approach

| Layer | File | Job |
|---|---|---|
| Ground only | `Core/Terrain/TerrainDrainage.cs`, `TerrainSiteAnalysis.cs`, `TerrainTrafficability.cs` | Read the grid. Know nothing about trees or soil |
| Adapter | `Core/MultiArea/WoodlandTerrainEcology.cs` | Turn readings into effects. The only place with ecological numbers |
| Contract | `Core/MultiArea/TerrainElevationBridge.cs` | The 3D payload |
| Rules version | `WoodlandTerrain.cs`, `TerrainFeatureBlockCodec.cs` | Which rules a woodland runs, and its save block |

The rest of the engine receives one optional `WoodlandTerrainEcology`. It is null for flat and display-only woodlands, and every step then takes the code it took before.

**Rejected:** a single steepest-descent flow direction (draws false streaks and needs a tie-break); the logarithm in the wetness index (platform-dependent, adds nothing); charging extra extraction cost (an uncalibrated price); reading exposure as dryness (double counting); calling the foot of a slope a hollow because the grid ends there.

## Boundaries

No change to `Core/Phase1`, browser code, build tools, fixtures or pinned hashes. `H-03` still allows only named files to use the terrain module; one adapter was added to its list.

## Risks

- Calibration is a designer's judgement. Every number is named in one place and marked.
- A narrow, steep valley (60 m wide, 20 m deep) reads as mostly ridge, so it changes growth most.
- Linux-pinned anchors can only be proven on Linux; on Windows they are compared with the base run.
