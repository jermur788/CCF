# Stage 3: Scenario 2 on a hillside (engine) — implementation handoff

- Base: `ae318617e37c510c8d6b843a8d929e0476cabfce` (tip of `integration/2d-sim`)
- Branch: `feat/multi-2d-scenario2-sloped-engine-20261225`
- Tested code commit: `efa884201f91b45480622a1d8b503cab53769441`
- Scope: .NET engine and API only. No browser code; Stage 4 does the screen.

## What the player gets

A second version of Scenario 2, **`working-mixed-forest-v2`**, beside the first. It is the same 0.48 ha, three-rack,
30-year-old mixed woodland, now on a hillside with two 4.0 m extraction racks already cleared.

- The west edge is a ridge. It is higher, drier and more exposed, and carries the Scots pine pockets.
- The ground falls about 11 m east and south. Sessile oak and European beech pockets stand lower down on moist ground. Sitka
  spruce fills the rest.
- Money, standing deadwood, natural old-age death, jay acorn dispersal, 0.25 background browse pressure and terrain ecology
  are on. Storms are off unless chosen.
- **Nothing changes on screen until Stage 4 launches version 2.** Every current button still opens version 1.

Version 1 is byte-identical: recipe, hash, stand, saves and API replies. Scenario 1 is untouched.

This is a made-up woodland, not a surveyed Irish site. All values marked [Calibration] are design choices.

## The ground, measured

`src/Core/Terrain/TerrainHillside.cs` makes the heights. Exposure, slope, aspect, gathered water and the moisture shift are
worked out from those heights by Stage 2's terrain ecology V1. None of them is written in.

| Starting trees | Mean height | Mean exposure (-1 to +1) | Mean / steepest slope | Dry ground | Dry from the hill shape alone | Seasonally wet |
|---|---|---|---|---|---|---|
| Scots pine | 7.9 m | +0.44 | 24.7 / 37.7 % | 100 % | 60.9 % | 0 % |
| Sitka spruce | 3.9 m | -0.01 | 13.9 / 37.3 % | 18.9 % | 6.5 % | 5.5 % |
| Sessile oak | 3.3 m | -0.06 | 10.1 / 13.9 % | 0 % | 0 % | 3.4 % |
| European beech | 2.6 m | -0.09 | 8.7 / 27.5 % | 0 % | 0 % | 0 % |

Two things to say plainly:

- **Moisture has two sources.** The scenario still starts from the 25/75 pattern of version 1 (dry below x = 15 m, fresh and
  moist beyond). That pattern alone already makes all pine ground dry. "Dry from the hill shape alone" asks the terrain rule
  about ground that starts fresh and moist everywhere: the hill by itself would dry 61 % of the pine ground and none of the oak
  or beech ground. What the hill adds to the actual map is a narrow seasonally wet
  band down the middle, about 30 to 40 m from the west edge.
- **Oak and beech are only slightly sheltered** (-0.06 and -0.09, against +0.44 for pine). Their ground is close to typical.
  Terrain ecology compares each spot with the ground within 20 m, so a 60 m wide site cannot show deep shelter.

## Species and stems

The two cleared strips leave **584 stems** (about 1,217 per ha; version 1 has 720).

| Species | Stems | Share | Target |
|---|---|---|---|
| Sitka spruce | 291 | 49.8 % | 50 % |
| Scots pine | 115 | 19.7 % | 20 % |
| Sessile oak | 87 | 14.9 % | 15 % |
| European beech | 91 | 15.6 % | 15 % |

Tolerance: 2 percentage points, tested. Clearing only leaves stems out; every other stem stands where version 1 has it. The
strips hold no pine, so with version 1's pine quota the pine share would have risen to 23.8 %. Version 2 therefore gives pine 16 %
of the 5 m patches instead of 20 %.

## Extraction racks

| Starting rack | Access | Along / across | Good going | Slow going |
|---|---|---|---|---|
| 20 m from the west edge | Good | 7.5 / 7.2 % | 80 m | 0 m |
| 40 m from the west edge | Slow at its hardest part | 6.8 / 8.6 % | 72.5 m | 7.5 m |

"Cut New Extraction Rack" counts the starting racks in its 14 m spacing rule. Of the nine positions it offers:

- 10, 14, 26, 30, 34, 46 and 50 m are refused, naming the nearby rack, e.g. *"Too close to the extraction rack 20 m from the west
  edge (10 m apart). Leave at least 14 m between extraction racks."*
- 6 m and 54 m are allowed, exactly 14 m away, with the advice "closer than the usual 16–20 m spacing". At 6 m the rack would
  cross the steep ridge side and its access advice says specialist equipment may be needed. At 54 m the going is good.

A player's own rack is still recorded and listed as before. Other woodlands created with cleared racks still refuse the feature.

## Storms

The storm model is chosen at launch. Exposure is in effect: pine carries more than 1.1 times the normal storm load and oak and
beech less than 1. Storms fall in 2 % of years, drawn from the scenario's fixed seed, so **with storms on the first storm
always comes in year 33** (the same as version 1). A player who turns storms on sees none before then.

## API for Stage 4

**Launch**: `POST api/multi/woodland/new`, either way:

```json
{"fence":{},"choice":"preset","presetId":"working-mixed-forest-v2","economyEnabled":true,"standingDeadwood":true,"jayAcornDispersal":true,"stormModel":0,"confirmDiscardUnsaved":true}
{"fence":{},"choice":"scenario-2","presetId":"working-mixed-forest-v2","economyEnabled":false,"stormModel":1,"confirmDiscardUnsaved":true}
```

`preset` uses the switches the page sends, as version 1 does. `scenario-2` turns every system on itself and accepts only
`stormModel` (0 storm-free, 1 storms). Without `presetId`, `scenario-2` still opens version 1.

**New: `GET api/multi/scenario-two`** (409 `ScenarioTwoOnly` for any other woodland; `ground` and `site` are left out for version 1).
Shortened:

```json
{"presetId":"working-mixed-forest-v2","version":2,"title":"Scenario 2 — Working Mixed Forest","areaHa":0.48,"widthM":60,"lengthM":80,
 "rackCount":3,"startAgeYears":30,"startingStems":584,"livingStems":584,
 "systems":{"economyEnabled":true,"standingDeadwood":true,"oldAgeDeath":true,"jayAcornDispersal":true,"backgroundBrowsePressure":0.25,"stormModel":"StormFree","terrainEcology":true},
 "species":[{"speciesId":"scots-pine","label":"Scots pine","startingStems":115,"startingPercent":19.7,"livingStems":115,"livingPercent":19.7,
   "site":{"meanHeightM":7.9,"meanExposure":0.44,"meanSlopePercent":24.7,"dryPercent":100,"wetPercent":0,"dryFromGroundShapePercent":60.9}}],
 "creationRacks":[{"centreXM":20,"westXM":18,"eastXM":22,"southZM":0,"northZM":80,"widthM":4,
   "access":{"class":"Good","label":"Good going","steepestAlongPercent":7.5,"steepestAcrossPercent":7.2,"goodM":80,"slowM":0,"difficultM":0,"specialistOnlyM":0,"gatheringWaterM":0,"estimatedExtraExtractionCostPercent":0,"advice":"..."}}],
 "ground":{"label":"Hillside falling east from an upper ridge","reliefM":11.3,"cellSizeM":2.5,"cols":24,"rows":32,
   "moisture":"DDDDDDFFFFFFWWWW...","exposurePercent":[43,44,36],"slopePercent":[],"aspectDegrees":[]}}
```

`ground` arrays have one entry per 2.5 m cell, row by row from the south-west corner. `moisture`: D dry, F fresh and moist, W
seasonally wet. `exposurePercent`: -100 sheltered to 100 exposed. `aspectDegrees`: the way the ground faces downhill (0 north, 90
east), null on level ground.

**Existing replies that now carry more for version 2 only:**

- `extraction-rack/options` → `racks.atCreation`, and the economy view's `extractionRacks.atCreation`: the starting racks, in the
  shape of `creationRacks` above. `sections[].candidates[].access` works as on any hilly woodland.
- `recipe.terrain` = `"ScenarioTwoHillside"`, `recipe.surroundAnchors`, `stage4.extractionCorridors` and `view.terrain`
  (heights, contours, ecology), all from existing code.

**Browser code that names version 1 and needs Stage 4's attention**: `store.js` (132, 158), `dialogs/woodland.js` (51–57),
`panels/extraction-rack.js` (38), `tutorial/runner.js` (17, 2163).

## Where "is this Scenario 2" is decided

`ScenarioTwo` (new) is the one test. These used to name version 1 and now ask it: `CalibrationExplainer` (display guide),
`CropCandidateDisplay`, `ForestMakerGenerator.Stage5For` (browse pressure), `ForestMakerRecipe.RequireValid` (species mix) and
`MultiAreaContinuation.IsWorkingMixedForest`, which the rack cut screen, rack order rules, Extend Treatment and pending add/remove
routes all use. `ForestMakerPresets` lists version 2 for lookup, experiment ID and badge.

Left on version 1 on purpose: `CalibrationStandCatalog` (the Calibration Workbench's Scenario 2 stand, pinned by its own tests). The
three-species woodland is a separate preset and is not Scenario 2. The storm code has no preset comparison.

## Saves

- The recipe (with `clearExtractionRackCorridors`) and the `terrain` block (`{"preset":"ScenarioTwoHillside","seed":20261202,"ecologyModel":1}`)
  are saved together. No save version changed.
- A version 2 save without its ground, with another ground, or with an altered hillside is refused, and so is any other woodland
  carrying the hillside.
- An older build refuses a version 2 save, because it does not know the preset.
- Saves list finished plans in the order of a key that begins with the session's random ID. After a reload that order can differ;
  the entries do not. This was already so for every woodland, and the save test sorts that one list before comparing.

## [Calibration] values

| Value | Setting |
|---|---|
| Even fall west to east / north to south | 3.0 m / 4.0 m |
| Ridge shoulder | 3.5 m between x = 2 and 19 m |
| Second step | 0.8 m between x = 22 and 38 m |
| Undulation | 0.3 m over 30 m, seed 20261202 |
| Scots pine share of patches | 16 % (version 1: 20 %) |
| Oak, beech, browse pressure, 25/75 base moisture | as version 1 |

## Checks

Run on `efa884201f91b45480622a1d8b503cab53769441`, Windows, .NET SDK 8.0.134, Release. Every project was built with
`dotnet build <project> -c Release -m:1 -p:UseSharedCompilation=false`, then its test DLL was run from the lab folder.
Solution and UI builds: 0 warnings, 0 errors.

| Suite | Base | Now |
|---|---|---|
| `tests/Core.Tests` | 575 / 589 | 587 / 601: 12 new pass, the same 14 fail |
| `tests/Phase1.Save.Tests` | 112 / 131 | 117 / 136: 5 new pass, the same 19 fail |
| `tests/Core/Scenario2` | 33 / 33 | 33 / 33 |
| `tests/Core/Terrain` | 83 / 83 | 83 / 83 |
| `tests/Core/ElevationGridRoutes` | 2 / 2 | 2 / 2 |
| `tests/UnityBridge.Tests` | 6 groups, then stops at a Linux-only slot write | the same output |
| ScotsPine, BirchAlder, Corridors, CustomWoodlandBuilder, EconomyDispositions | 27, 40, 75, 46, 22 | identical output |
| `tests/Core/NaturalProcesses` | does not compile | does not compile (missing types in `StemFormTimberOutlook.cs`, not touched) |

Failing tests have the same names and the same text as the base (only temporary folder names differ), and every printed hash matches.

Direct comparison with the base build: 10 MB of version 1 saves (storms off and on, three rack cuts, twelve years) are identical apart
from the save time and session ID, and 14 API replies for version 1 and the Scenario 1 replica are byte-identical apart from the
session ID.

New tests: `ScenarioTwoHillsideTests` (run alone with `--scenario2`) and `ScenarioTwoHillsideSaveTests`. The long runs do four cycles of
mark, approve, execute and ten years, storms off and on, with no refusal. The save test stops at year 10 with 30 orders waiting,
reloads, and matches an unbroken run at years 20, 30 and 40.

Each deliberate break below was made alone and then undone. All 13 were caught (H = hillside test, S = save test):

| Break | Caught by |
|---|---|
| Pine patches 24 % | H02–05, 07, 11 |
| Hill falls west instead of east | H05–07 |
| No ridge shoulder | H05–07 |
| Version 1's pine quota changed | H01, 11 |
| Pine pockets moved off the ridge | H01–05, 07, 11 |
| Browse pressure for version 1 only | H07, 11 |
| Strips not cleared | H02, 03, 07, 11 |
| Spacing rule ignores the starting racks | H09, 11 |
| Ground not attached at launch | H10, 11 |
| Launch drops the storm choice | H11 |
| Hillside allowed on any woodland | H10 |
| Save's ground rule switched off | S4 |
| Reload loses the browse pressure | S1–S3 |


## Not verified

- Linux: everything ran on Windows. The 14 engine and 19 save tests that fail on Windows failed the same way before this work.
- No browser, screen, Unity or real save slot was used. Launching was tested through the real API code in memory.
- The access and exposure limits are Stage 2's [Calibration] values and have not been checked against a real site.

## Decisions for the owner or lead

- `tests/Core.Tests` now references the UI project and borrows the bridge tests' harness so it can test the real launch route. No
  package was added.
- With storms on, nothing happens before year 33. If storms should matter sooner, the scenario needs another seed, which would also
  change its stand.
