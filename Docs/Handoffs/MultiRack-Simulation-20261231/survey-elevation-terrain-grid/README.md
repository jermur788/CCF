# Survey elevation and the terrain grid

## Before this change

The upload service routes CSV and TSV by header or declared format. The table reader normalises header names and keeps cell text. Both tree-list and drone readers take the horizontal position from `x_m` and exactly one of `z_m` or `y_m`. They keep nonblank extra fields such as `elevation_m`, `elev_m` and bare `Z` as text under `upload:`. Drone GeoJSON uses the first two Point coordinates, keeps the third as `pointThirdOrdinate` and retains extra properties. Tree height is separate. Darwin Core reads source terms and the Marteloscope reader retains `verbatimElevation` as metadata without assuming units or a per-tree ground reading.

Assembly orders trees by ID and translates horizontal coordinates by the south-west boundary or tree minima. The validator checks the inventory and the serializer writes the retained attributes. Neither produced terrain. The shared grid needs finite heights at every node. The ASCII reader normally refuses gaps and offers a bounded nearest-neighbour fill only on request. The terrain result carries either a grid or a reason.

## What the importer now returns

After validation, `ImportResult.SurveyTerrain` exposes the grid or a separate refusal reason. It stays null for an ordinary tree list without elevation. Inventory readiness, tree data and serialization stay independent of this derived result.

- Field CSV and TSV accept one of `elevation_m`, `elev_m` or `ground_elevation_m`. Drone CSV, TSV and GeoJSON accept only `ground_elevation_m`. A third ordinate or a general elevation may refer to a treetop. Declare drone format for a detection CSV without detection markers, which otherwise reads as a field list.
- Use metres with a decimal point. Negative and absolute heights through ±20,000 m are valid. Blank, JSON null, NA, N/A, exactly -9999 and readings without a position contribute no sample. Zero is a real height. Clear other numeric gap codes first. Text such as NaN, NULL, - or #N/A declines the grid, as do invalid numbers, unsupported elevation units alone or conflicting ground columns. Equal readings at one spot count once. Conflicting readings there withhold the grid.
- The 2.5 m grid covers the local bounding rectangle of the boundary or positioned trees, including trees without heights. Each axis allows 2,048 nodes. Every node, even an overhanging corner, needs a reading within **20 m** and at least three distinct points less than 40 m away spread in two directions. Diagonal or L-shaped plots can fail at corners. The first gap stops the grid without zero fill. Trees stay available.
- Each node keeps an exact reading or uses a distance-weighted plane. The sum of absolute contributions per unit of height error must be at most 10/3. At fixed positions, errors bounded by 30 cm can thus move the fitted height by at most 1 m. If any local fit fails, the importer declines the grid and identifies the node. This can happen at an ordinary corner even with no close pair. A rise exceeding 2 m per horizontal metre between a node and a contributing point can also reject very rough or noisy surveys.

**The bound covers errors in readings.** It cannot detect the shape of the ground between sparse readings or certify horizontal accuracy. An accepted grid can be several metres out at an unmeasured corner, even with exact readings and smooth steps. No real field survey was available.

## Repair checks

The first review's uneven row and both hill-foot examples now decline. The seven-reading example stops at (0, 37.5) and the 60-reading example at (0, 40). At those nodes the previous version reported 97.01 m and 97.26 m on 100 m ground. The two new tests use exact heights on known surfaces and check horizontal and vertical neighbours. On `717597c3` the worst step errors were 2.367 m on the hill and 4.212 m among clumps. Both cases and the close-pair test failed there. The repaired upload suite passed 61/61. Disconnecting terrain in scratch failed all 18 survey tests. Removing the error bound failed seven and removing coordinate sorting failed one. Canonical bytes matched `adcad8637` for absent, blank and partial columns.

## Three-version survey comparison

Each entry gives **accepted out of 60 / worst height error / worst step error**, in metres. A step error is the absolute difference between the fitted and true signed change across a 2.5 m grid edge. Errors cover accepted grids only. A dash means no grid was accepted.

The five well-covered noisy layouts lost one more grid, a circular sample. Five of 300 were declined overall. The four fully sampled 4 m layouts kept all 240 grids. Acceptance fell much further for close pairs, sparse surveys and clumps. Among the six sparse or randomly sampled hill and rolling layouts, 165 of 360 passed, down from 283. No accepted step error exceeded 2 m there.

| Layout | `5b898373` | `717597c3` | Final |
|---|---:|---:|---:|
| 5-tree row | 43 / 27.231 / 8.136 | 0 / – / – | 0 / – / – |
| 8-tree row | 36 / 17.953 / 6.003 | 0 / – / – | 0 / – / – |
| 30-tree row | 60 / 4.752 / 1.956 | 0 / – / – | 0 / – / – |
| Shelterbelt | 60 / 10.940 / 5.962 | 0 / – / – | 0 / – / – |
| Parallel rows 1.5 m apart | 60 / 1.822 / 0.842 | 0 / – / – | 0 / – / – |
| 2 m clump | 60 / 5.416 / 1.479 | 0 / – / – | 0 / – / – |
| Diagonal row | 0 / – / – | 0 / – / – | 0 / – / – |
| Surrounded close pair | 43 / 0.598 / 0.593 | 60 / 0.322 / 0.253 | 0 / – / – |
| 2 m plantation | 60 / 1.077 / 1.592 | 60 / 1.077 / 1.592 | 60 / 1.077 / 1.592 |
| Random slope | 59 / 1.381 / 1.832 | 59 / 1.381 / 1.832 | 59 / 1.381 / 1.832 |
| Circular sample | 57 / 1.211 / 1.328 | 57 / 1.211 / 1.328 | 56 / 1.211 / 1.328 |
| Irregular 4 m spacing | 60 / 1.136 / 1.241 | 60 / 1.136 / 1.241 | 60 / 1.136 / 1.241 |
| 45 degree slope | 60 / 1.158 / 1.346 | 60 / 1.158 / 1.346 | 60 / 1.158 / 1.346 |
| 4 m flat | 60 / 0.000 / 0.000 | 60 / 0.000 / 0.000 | 60 / 0.000 / 0.000 |
| 4 m slope | 60 / 0.000 / 0.000 | 60 / 0.000 / 0.000 | 60 / 0.000 / 0.000 |
| 4 m rolling | 60 / 0.866 / 0.591 | 60 / 0.866 / 0.591 | 60 / 0.866 / 0.591 |
| 4 m hill foot | 60 / 0.438 / 0.488 | 60 / 0.438 / 0.488 | 60 / 0.438 / 0.488 |
| 125 trees in clumps, rolling | 59 / 7.530 / 1.292 | 44 / 7.057 / 4.846 | 16 / 5.539 / 1.224 |
| 125 trees in clumps, hill foot | 59 / 2.138 / 0.859 | 45 / 2.991 / 2.959 | 16 / 1.922 / 0.797 |
| 160 trees in clumps, rolling | 56 / 8.700 / 1.814 | 25 / 7.991 / 4.688 | 1 / 4.591 / 1.365 |
| 60 random trees, hill foot | 60 / 1.363 / 0.727 | 59 / 2.932 / 2.758 | 56 / 1.363 / 0.727 |
| 30% sampled, rolling | 60 / 6.777 / 1.318 | 55 / 5.332 / 6.174 | 38 / 4.174 / 1.044 |
| 30% sampled, hill foot | 60 / 2.625 / 0.776 | 55 / 2.950 / 3.528 | 38 / 1.739 / 0.710 |

The noisy layouts used seed 20261231. Height noise had standard deviation 0.05 m for the shelterbelt, 0.1 m for single and parallel rows and the close pair, and 0.3 m for the small 2 m clump and the five well-covered layouts. Gaussian errors can exceed those values. The last ten layouts used exact heights with seeds starting at 10000 for jittered plantations, 20000 for random trees and 30000 for clumps. The rolling surface varies by ±3 m with a 50 m wavelength. The hill rises at 20 degrees from level ground.

Playable woodlands regenerate terrain from a preset and seed. The ground profile and bridge use that session surface. A future step must align the survey with the playable woodland, persist the surface or its reproducible inputs, and connect it to the session before players see it. No UI, save, Unity or browser work was done.
