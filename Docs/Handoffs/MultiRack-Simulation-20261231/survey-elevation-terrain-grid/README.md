# Survey elevation and the terrain grid

## Before this change

The upload service routes CSV and TSV by header or declared format. The table reader normalises header names and keeps cell text. Both tree-list and drone readers take the horizontal position from `x_m` and exactly one of `z_m` or `y_m`. They keep nonblank extra fields such as `elevation_m`, `elev_m` and bare `Z` as text under `upload:`. Drone GeoJSON uses the first two Point coordinates, keeps the third as `pointThirdOrdinate` and retains extra properties. Tree height is separate. Darwin Core reads source terms and the Marteloscope reader retains `verbatimElevation` as metadata without assuming units or a per-tree ground reading.

Assembly orders trees by ID and translates horizontal coordinates by the south-west boundary or tree minima. The validator checks the inventory and the serializer writes the retained attributes. Neither produced terrain. The shared grid needs finite heights at every node. The ASCII reader normally refuses gaps and offers a bounded nearest-neighbour fill only on request. The terrain result carries either a grid or a reason.

## What the importer now returns

After validation, `ImportResult.SurveyTerrain` exposes the grid or a separate refusal reason. It stays null for an ordinary tree list without elevation. Inventory readiness, tree data and serialization stay independent of this derived result.

- Field CSV and TSV accept one of `elevation_m`, `elev_m` or `ground_elevation_m`. Drone CSV, TSV and GeoJSON accept only `ground_elevation_m`. A third ordinate or a general elevation may refer to a treetop. Declare drone format for a detection CSV without detection markers, which otherwise reads as a field list.
- Use metres with a decimal point. Negative and absolute heights through ±20,000 m are valid. Blank, JSON null, NA, N/A, exactly -9999 and readings without a position contribute no sample. Zero is a real height. Clear other numeric gap codes first. Text such as NaN, NULL, - or #N/A declines the grid, as do invalid numbers, unsupported elevation units alone or conflicting ground columns. Equal readings at one spot count once. Conflicting readings there withhold the grid.
- The 2.5 m grid covers the local bounding rectangle of the boundary or positioned trees, including trees without heights. Each axis allows 2,048 nodes. Every node, even an overhanging corner, needs a reading within **20 m** and at least three distinct points less than 40 m away spread in two directions. Diagonal or L-shaped plots can fail at corners. The first gap stops the grid without zero fill. Trees stay available.
- Each node keeps an exact reading or uses a distance-weighted plane. The sum of absolute contributions per unit of height error must be at most 10/3. At fixed positions, errors bounded by 30 cm can thus move the fitted height by at most 1 m. If close points dominate, the fitter tries equal weights within the same radius under the same limit. If neither fit is safe, it declines the grid. A rise exceeding 2 m per horizontal metre between a node and a contributing point can also reject very rough or noisy surveys.

## Repair checks

The review CSV produced 88.21 to 111.89 m from readings of 100 to 100.1 m. It now declines the grid at the first corner. The upload suite passed 59/59. In scratch the old code failed six new cases, removing the error bound failed five, removing the coordinate sort failed the shuffled-ID check and disconnecting terrain failed all 16 survey cases. Direct byte comparisons with `adcad8637` matched for absent, blank and partial columns. Plane and mound tolerances remain 0.00000001 m and 0.65 m respectively.

The same synthetic surveys ran before and after the repair with seed 20261231, 60 trials per layout. Each entry gives accepted grids and the largest absolute node error in metres among those grids. Height noise was Gaussian with standard deviation 0.05 m for the shelterbelt, 0.1 m for rows, parallel lines and the close pair, and 0.3 m otherwise. These are standard deviations, so individual errors can exceed 30 cm.

| Layout | Before | After |
|---|---:|---:|
| One row, 5 / 8 / 30 readings | 43 / 36 / 60, worst 27.231 | 0 / 0 / 0 |
| Shelterbelt in a 20 m square | 60, 10.940 | 0 |
| Parallel rows 1.5 m apart | 60, 1.822 | 0 |
| 2 m clump in a 20 m square | 60, 5.416 | 0 |
| Diagonal row | 0 | 0 |
| Plantation at 2 m spacing | 60, 1.077 | 60, 1.077 |
| Random positions | 59, 1.381 | 59, 1.381 |
| Circular sample in a square | 57, 1.211 | 57, 1.211 |
| Irregular 4 m spacing | 60, 1.136 | 60, 1.136 |
| 45 degree plane | 60, 1.158 | 60, 1.158 |
| Close pair surrounded by readings | 43, 0.598 | 60, 0.322 |

The bound covers height errors for the recorded geometry. It cannot certify position accuracy or resolve sharp steps between nodes. Real field accuracy and the proposed thresholds remain unverified.

Playable woodlands regenerate terrain from a preset and seed. The ground profile and bridge use that session surface. A future step must align the survey with the playable woodland, persist the surface or its reproducible inputs, and connect it to the session before players see it. No UI, save, Unity or browser work was done.
