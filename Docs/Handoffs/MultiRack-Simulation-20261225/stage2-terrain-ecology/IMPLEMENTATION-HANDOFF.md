# Stage 2: terrain ecology in the shared engine

- Branch: `feat/multi-2d-terrain-ecology-engine-20261225`, from `374232c54519220694cef5a5a32677eb6c6ea45c`
- Tested code commit: `ff3fc78b1442505baa1bb08fcb42fc1f9f69da84` (the commit after it changes documents only)
- Status: ready for independent review. Not merged. Not checked in a browser, in Unity or on Linux.
- Spec, rules and evidence: `specs/multi-2d-terrain-ecology-v1/spec.md`. The 3D contract is its section 7.

## 1. What the player gets

In a **new hilly** woodland:

- Ridges and steep tops can be drier, and hollows and valley floors moister, than the soil the player chose, by one step at most. If the player chose no soil moisture (neutral), the ground does not invent any.
- Trees on exposed high ground carry more storm load and grow a little slower. Trees in sheltered ground carry less storm load.
- Seedlings, planted saplings and undergrowth get more light on slopes facing south and less on slopes facing north.
- The note under the ground-shape choice now says this. It still says the shapes are made up.

**Unchanged:** flat woodlands, and hilly woodlands saved before this change. Their hills stay for looks only.

Extraction racks can now be given access advice: good, slow or difficult going, or specialist machines needed, with a rough extra cost. It does not block a cut, change a price or judge the player. On the page today only Scenario 2 offers rack choices, and it is still flat, so players will not see this advice until Stage 3 gives it a slope.

## 2. How much it changes

20 simulated years, 60 x 80 m, 700 stems/ha, 30-year-old trees, seed fixed. Flat ground gives 70.6 m2/ha basal area.

| Ground | Neutral soil | Fresh moist soil |
|---|---:|---:|
| Gentle slope | 70.4 | 70.4 |
| Rolling hills | 70.0 | 69.5 |
| Valley and ridge | 69.2 | 59.6 |
| Steep mountain side | 70.5 | 67.9 |

Valley and ridge moves most because 46 % of its ground turned one step drier in this run. This is one run per case, a check on size and not a forecast.

## 3. Calibration values

All are design choices, not measurements, and none is Irish data. Each is a named constant.

| Value | Setting | Where |
|---|---|---|
| Surroundings radius; full exposure | 20 m; 3 m above the mean | `TerrainSiteAnalysis` |
| Sheds water | wetness ratio at most 60 and at least 1.5 m high | `TerrainSiteAnalysis` |
| Gathers water | wetness ratio at least 600 and at least 0.25 m hollow | `TerrainSiteAnalysis` |
| Sun | 40 % direct, 50 degrees up in the south | `TerrainSiteAnalysis` |
| Drainage gradient floor | 2 % | `TerrainDrainage` |
| Storm load | x 0.75 to x 1.35 | `WoodlandTerrainEcology` |
| Exposed growth | down to x 0.90 | `WoodlandTerrainEcology` |
| Slope limits along a rack | 20 / 40 / 55 % | `TerrainTrafficability` |
| Slope limits across a rack | 8 / 15 / 25 % | `TerrainTrafficability` |
| Extra extraction cost, advice only | 15 % slow, 40 % difficult | `ExtractionRackAccess` |

## 4. Checks

Windows, .NET SDK 8.0.134, Release, one at a time, on the tested code commit. Working directory `Tools/MultiRackSitkaP1Lab`. Each project was built with `dotnet build <project> -c Release -m:1 -p:UseSharedCompilation=false`, then its program was run with `dotnet <dll>`.

| Check | Result | Untouched base |
|---|---|---|
| `MultiRackSitkaP1Lab.sln` and `src/Ui/SitkaP1.Ui.csproj` (`--no-incremental`) | 0 warnings, 0 errors | 0 / 0 |
| `tests/Core.Tests` | 575 / 589, 14 fail | 561 / 575, the same 14 fail |
| `tests/Core/Terrain` | 83 / 83 | 72 / 72 |
| `tests/Phase1.Save.Tests` | 112 / 131, 19 fail | 111 / 130, the same 19 fail |
| `tests/Core/Scenario2` | 33 / 33 | 33 / 33 |
| `tests/UnityBridge.Tests` | first 6 groups pass, then stops on a Linux-only slot write | the same |
| `tests/Core/ScotsPine` | 27 / 27 | 27 / 27, identical output |
| `tests/Core/BirchAlder` | 40 / 40 | 40 / 40, identical output |
| `tests/Core/Corridors` | 75 / 75 | 75 / 75, identical output |
| `tests/Core/CustomWoodlandBuilder` | 46 / 46 | 46 / 46, identical output |
| `tests/Core/EconomyDispositions` | 22 / 22 | 22 / 22, identical output |
| `tests/Core/NaturalProcesses` | does not compile, 25 errors | does not compile, the same errors |

**No drift found.** Every failure line in Core.Tests and Phase1.Save.Tests has the same text as on the base, wrong hashes included. All 55 hashes printed by Core.Tests, and all 5 by Scenario 2, are the same in the same order.

**Old saves (scratch check).** The real base build wrote saves for a flat woodland and all four hilly presets after 2 stormy years with money and fresh soil. The base and new builds each loaded them, re-saved them and simulated 8 more years. The saved state was byte-identical at every step, and the hilly saves kept their version 1 block.

**Web answers (scratch check, no server).** The flat view has no terrain member. A hilly view grew by 4 % (1,184,239 to 1,232,698 bytes). Both bridge routes carry `elevationGrid`.

**New tests:** 11 in `tests/Core/Terrain/SiteTests.cs`, 14 in `tests/Core.Tests/TerrainEcologyTests.cs` (alone: `--terrain`), 1 in `tests/Phase1.Save.Tests/TerrainSaveTests.cs`.

**Existing terrain tests edited**, because a new hilly woodland now writes block version 2 and has effects: TW-03 and others in `TerrainWoodlandTests.cs`, S1 and S4 in `TerrainSaveTests.cs`, and the `H-03` allow-list (one adapter file added). No pinned hash, frozen anchor or fixture was changed.

## 5. For the Manager to look at

1. **Browser driver will fail.** `tests/terrain-contours-ui/drive-terrain-contours.mjs` line 428 expects the note to say hills change "only how the ground looks". That is no longer true for a new woodland. The file is outside this job's list, so Stage 4 must update it.
2. **D-050** fixes StormModel 1's site factor at 1. Terrain now supplies another value, only for woodlands with the new terrain rules. No probability, formula or draw order changed. The decision log was not edited.
3. **NaturalProcesses tests do not compile** on the base either. The storm adapter test for this work therefore lives in Core.Tests (TE-06b).
4. **Commit identity.** Git had no author set on this machine. The commits use the neutral identity `CCF Agent <agent@ccf.local>`, passed per command. No git setting was changed.

## 6. Limits and what was not verified

- The nine frozen anchors were compared with the base on Windows. They have not been run on Linux, where their pinned values apply.
- No browser, live server or Unity client was used.
- A stand's grid stops at its boundary, so water arriving from higher land outside is unknown.
- Exposure slows only height growth in Scots pine, birch and alder, because their diameter models take no site factor.
- Slope direction affects seedlings and undergrowth only, from the first simulated year.
- The builder's soil preview shows the painted classes, before the ground shifts them.
- Rack advice knows nothing about soil strength, recent rain or the machine.
- `PlantingSpotLightAnalyzer`, not wired to the page, still ignores slope direction.
