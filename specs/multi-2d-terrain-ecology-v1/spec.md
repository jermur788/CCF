# Terrain Ecology V1

- **Spec ID:** SPEC-multi-2d-terrain-ecology-V1
- **Status:** IMPLEMENTED; repair 1 made after the first independent review, awaiting re-check (Stage 2 of the four-stage 2D simulator job, 2026-12-25)
- **Owner:** Overall Manager
- **Scope:** the shared .NET engine in `Tools/MultiRackSitkaP1Lab/src/Core`, plus read-only projection in `src/Ui/MultiApi*.cs`
- **Decisions touched:** D-050 (StormModel 1), see section 5

## 1. Product intent

A hilly 2D woodland used to look hilly and grow as if it were flat. Now the shape of the ground matters: ridges are drier and windier, hollows are moister and sheltered, slopes facing the sun are lighter at ground level, and steep or wet ground is harder to work. The same heights are published to 3D under a fixed contract.

**Not in scope:** surveyed land, soil maps, streams, ditches, rain by the day, erosion, landslip, machine routing, browser drawing (Stage 4) and sloping Scenario 2 (Stage 3). The tool never grades the player against one right cut and has no clearfelling option.

## 2. Requirements

- **FR-1 Flat identity.** A flat woodland takes its old path. Its trees, saves, frozen anchors and random draws, order included, MUST NOT change.
- **FR-2 Versioned rules.** Terrain ecology is part of the woodland's terrain choice. New hilly woodlands get it. A woodland saved before it exists stays display-only for life.
- **FR-3 Drainage and moisture.** Flow and wetness come from the elevation grid, deterministically, and move the chosen soil-moisture class by at most one step.
- **FR-4 Exposure.** High ground carries more storm load and slightly slower growth; sheltered ground carries less storm load.
- **FR-5 Aspect.** The way a slope faces changes the light reaching seedlings, saplings and undergrowth.
- **FR-6 Rack access.** An extraction rack gets advice from slope and gathered water. It MUST NOT read or change soil moisture, block a cut or change a price.
- **FR-7 Elevation contract.** The bridge carries a versioned, read-only elevation grid (section 7).

## 3. Reading the ground

Everything is worked out per 2.5 m cell (the square between four nodes; its height is their mean). Only basic arithmetic and square roots are used, so results do not depend on the platform's maths library. There are no random draws and no hash or thread ordering.

**Flow** (`TerrainDrainage`)

1. *Edges.* Any outer cell may drain off the grid. No water arrives from outside, because nothing is known about the land there. **A small stand grid has no upslope catchment beyond its own boundary**, so real wetness at the foot of a long hill is understated.
2. *Pits.* A pit fills to the lowest level at which it spills (a priority flood from the edge, in order of level, then row-major cell number).
3. *Slopes.* A cell shares its water among all strictly lower neighbours, in proportion to gradient times shared contour length. Equal neighbours get equal shares, so no tie-break is needed.
4. *Flats and filled pits.* A cell with no lower neighbour drains to the cell it was flooded from, which always leads to the edge. Routes cannot loop.

The wetness ratio is upslope area per metre of contour divided by gradient (gradient floor 2 %). It is the ratio inside the usual topographic wetness index, without the logarithm, which would not change the order.

**Site readings** (`TerrainSiteAnalysis`; every number is [Calibration])

| Reading | Rule |
|---|---|
| Position | Height above the mean of the ground within 20 m, inside the grid |
| Exposure | Position / 3 m, limited to -1 (sheltered) to +1 (exposed) |
| Hollow depth | How far the cell lies below the lines joining opposite neighbours within 20 m. Pairs with an end outside the grid are ignored, so the foot of a plain slope is not mistaken for a hollow |
| Sheds water | Wetness ratio at most 60 **and** at least 1.5 m above its surroundings |
| Gathers water | Wetness ratio at least 600 **and** at least 0.25 m of hollow depth |
| Sun factor | 40 % direct light from a sun 50 degrees up in the south, 60 % from the open sky; exactly 1 on level ground, about 1.08 on a 50 % slope facing south and 0.78 on one facing north |

+X is east and +Z is north. Aspect is the downhill compass bearing.

## 4. What the readings do

| Reading | Acts on | Rule ([Calibration]) | Does not act on |
|---|---|---|---|
| Water position | Soil-moisture class, then growth and establishment through the existing species table | One step at most (below) | Rack access class, price |
| Exposure | Storm load on each tree, and so that tree's chance of failing in a storm | x 1.35 fully exposed, x 1 typical, x 0.75 fully sheltered | Whether a storm comes, its strength or direction |
| Exposure | Adult growth, through the existing site-productivity seam | down to x 0.90 fully exposed; no bonus for shelter | Seedlings and saplings |
| Sun factor | Ground light for undergrowth, seedlings and planted saplings, limited to 0 to 1 | multiplied each simulated year | Adult growth, canopy light map, storm openness |
| Slope and gathered water | Rack access advice (section 6) | | Trees, soil moisture, price |

**Moisture steps**

| Chosen class | On shedding ground | On gathering ground |
|---|---|---|
| Neutral (no moisture effect) | unchanged | unchanged |
| Dry free-draining | unchanged | Fresh moist |
| Fresh moist | Dry free-draining | Seasonally wet |
| Seasonally wet | Fresh moist | unchanged |
| Wet moving-water alluvial | Seasonally wet | unchanged |
| Stagnant poor bog | unchanged | unchanged |

The player's or preset's own choice is the starting point and is saved as they made it. Terrain never makes alluvial ground (that needs a stream) or bog (that needs peat and a high water table), and never drains a bog on paper. Each 2.5 m cell has one class, read at its centre, so the map cells, the areas and the growth of each tree agree.

**Nothing is counted twice.** Wind acts in two places on purpose: breakage risk in a storm, and slower everyday growth. Both are effects of wind, stated separately. Exposure is never used as a stand-in for dryness.

**Known limits**

- Scots pine, birch and alder take their diameter growth from their own models, which have no site-productivity input. Exposure slows only their height growth.
- The sun factor acts from the first simulated year. The starting light of a new woodland is unadjusted.
- A cell already at full light gains nothing from facing south.
- The builder preview shows the painted moisture before the ground shifts it.
- The planting-spot light advice (`PlantingSpotLightAnalyzer`, not wired to the page) still reads canopy light only. Whoever wires it must add the sun factor.

## 5. Evidence

| Statement | Status |
|---|---|
| Wetness rises with upslope area and falls with slope; the index is ln(a / tan b), and it says little on large flats | Established; read in the "Topographic wetness index" article, Wikipedia |
| Harvesting is very easy below about 20 % slope and tractor extraction is difficult above about 40 % | One source, tropical forest in Gabon: "Terrain classification for the harvesting of tropical forests", *Unasylva* 114, FAO, https://www.fao.org/4/k1100E/k1100e02.htm. **Transferred**, not Irish data |
| Ridges are windier than hollows; south-facing slopes get more direct sun in the northern hemisphere | General knowledge; no source was opened for this work |
| The 60 / 600 limits, 20 m radius, 1.5 m and 0.25 m, +35 % / -25 %, -10 %, 40 / 60 light split, 50 degree sun, 55 % and all cross-slope limits, +15 % / +40 % cost | **[Calibration]**. Chosen so the presets read sensibly. Not measured, not Irish |

**D-050 and storms.** D-050 fixes StormModel 1's site factor at 1. In a woodland whose saved terrain rules are V1, each tree instead gets a factor from its exposure.

- *Unchanged:* whether a storm comes in a year, how its severity and direction are drawn, and, for the same trees, every random draw and its order.
- *Changed:* each tree's own chance of failing in a storm that does come. The factor multiplies the tree's vulnerability V in the existing formula p = S x V / (1 + S x V). The same roll is then compared with a different chance.
- *Request rules:* a storm request must say that its factors come from terrain; they may then be 0.5 to 2. Without that flag, every factor must be exactly 1. An unflagged request with factor 1 is valid and is the ordinary case; an unflagged request with any other factor is refused.

**D-050 in the decision log has not been amended.** It asks for StormModel 2 or a separately approved persisted profile before a material recalibration. Terrain save block version 2 is such a persisted profile technically, but approving this combination and recording it there is the owner's decision.

## 6. Rack access

For a straight rack, every step of at most 2.5 m is judged by the slope **along** the rack, the slope **across** it and whether water gathers there.

| Class | Along, up to | Across, up to | Extra extraction cost (advice only) |
|---|---|---|---|
| Good | 20 % | 8 % | 0 % |
| Slow | 40 % | 15 % | 15 % |
| Difficult | 55 % | 25 % | 40 % |
| SpecialistOnly | above | above | no figure given; the player reads that specialist equipment *may* be needed |

The harder of the two slopes decides, and gathered water makes it one class harder. The extra cost is averaged over the length from the class alone, so slope and wetness are not added again. **It is not charged:** the Work Plan price is the same as on flat ground, and the text says so.

**Soil moisture is not bearing capacity.** This rule never reads the soil-moisture class: a site chosen as dry and one chosen as bog get the same advice on the same ground. It also knows nothing about soil strength, peat, brash, recent rain or the machine, and says that it judges the ground shape only.

## 7. Elevation contract: `ccf-elevation-grid`, version 1 (LOCKED)

Built in Core by `TerrainElevationBridge.For`. It is the last member, `elevationGrid`, of the `stand` object in both `GET api/unity-bridge/rack-snapshot` and `GET api/unity-bridge/rack-map-summary`. It is read-only and always present.

| Member | Meaning |
|---|---|
| `contract` | always `"ccf-elevation-grid"` |
| `version` | `1` |
| `isFlat` | `true`: the ground is 0 m everywhere and every member below is left out |
| `originXM`, `originZM` | the south-west node, local metres |
| `cellSizeM` | distance between nodes, metres (2.5 today; do not hard-code it) |
| `cols`, `rows` | number of **nodes** west to east and south to north |
| `heightsM` | `cols x rows` heights in metres, whole millimetres; index = `row * cols + col`; row 0 is the south edge |

```json
{"contract":"ccf-elevation-grid","version":1,"isFlat":true}
```

```json
{"contract":"ccf-elevation-grid","version":1,"isFlat":false,"originXM":0,"originZM":0,
 "cellSizeM":2.5,"cols":3,"rows":2,"heightsM":[0,0.12,0.31,0.5,0.655,0.9]}
```

Client rules:

- The frame is the bridge's own: local metres, +X east, +Z north, +Y up. Node (col, row) is at x = `originXM + col * cellSizeM`, z = `originZM + row * cellSizeM`.
- Between nodes interpolate bilinearly. Outside the grid use the nearest edge. The result is within 1.1 mm of the engine's own height. A mesh of triangles is slightly different inside a cell; place trees with the bilinear height.
- `yM` stays 0 for trees and stumps, and `elevationM` stays 0. They are heights relative to the ground: **add the grid height at each x, z**.
- Height 0 is a local datum, not sea level.
- The grid covers the bounding box of all racks and may reach up to one cell past the north and east edges.
- The heights do not change during a woodland's life. A new woodland or a load may change them.
- Refuse a `contract` or `version` you do not know. Any change of meaning needs a new version. New members may be added to version 1 only if a client can ignore them.
- Size: under 24 kB for the largest Forest Maker woodland (120 x 120 m, 49 x 49 nodes).

A display-only woodland publishes the same grid: the ground looks the same whichever rules it runs under.

## 8. Saves

| Save v3 `terrain` block | Data | Meaning |
|---|---|---|
| none | | flat |
| version 1 | `{"preset":"RollingHills","seed":123}` | display only, for ever; re-saved as version 1 |
| version 2 | `{"preset":"RollingHills","seed":123,"ecologyModel":1}` | terrain ecology V1 |

Unknown versions, unknown models, a version 2 block without `ecologyModel` and a version 1 block with it are all refused, and nothing is loaded. There is no migration and no change to any other block or to the recipe hash. A build from before this change refuses a version 2 block, as it does any unknown version.

## 9. For Stages 3 and 4

- **Stage 3.** `WoodlandTerrainEcology` accepts any `TerrainElevationGrid`. Give Scenario 2 its slope by adding a preset to `TerrainPreset`, `TerrainGenerator` and `WoodlandTerrainChoice.Presets`; the save block then carries it. On an even slope falling 7 m to the east, the dry strip west of 15 m stays dry and is exposed, and the lower slope stays Fresh moist (not Seasonally wet, which would hurt beech) and is sheltered. Test TE-10 pins this.
- **Stage 4.** `view.terrain.ecology` (absent when flat or display-only) holds `version`, `note`, `cols`, `rows` in cells, `water` (one letter per cell: `S` sheds, `G` gathers, `.` typical), `exposurePercent` and `sunPercent`, all row-major from the south-west. Shifted moisture arrives in the existing `moistureCells`. In a terrain-shaped woodland the two-zone `zones` rectangles are empty on purpose, because no rectangle would be true. Rack candidates gain an optional `access` object.

## 10. Acceptance

- AC-1 Flat and version 1 woodlands match the base engine byte for byte, including saves written by the base engine itself.
- AC-2 Level ground through the new path gives the identical year and the identical draws.
- AC-3 On every hilly preset, high ground drains drier than low ground; south-facing ground is lighter than north-facing.
- AC-4 Rack advice depends on slope and gathered water, and is the same for every soil-moisture choice.
- AC-5 The contract in section 7 is pinned by tests for values, members, order, units, flat shortcut and size, and on both read routes.
- AC-6 No failure outside the known platform list, and every printed hash equals the base run.

**Stop and return to the Manager** if flat identity would break, a frozen value would have to change, or a file outside the agreed list is needed.
