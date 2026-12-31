# Survey elevation and the terrain grid

## Before this change

The upload service routes CSV and TSV by header or declared format. The table reader normalises header names and keeps cell text. Both tree-list and drone readers take the horizontal position from `x_m` and exactly one of `z_m` or `y_m`. They keep nonblank extra fields such as `elevation_m`, `elev_m` and bare `Z` as text under `upload:`. Drone GeoJSON uses the first two Point coordinates, keeps the third as `pointThirdOrdinate` and retains extra properties. Tree height is separate. Darwin Core reads source terms and the Marteloscope reader retains `verbatimElevation` as metadata without assuming units or a per-tree ground reading.

Assembly orders trees by ID and translates horizontal coordinates by the south-west boundary or tree minima. The validator checks the inventory and the serializer writes the retained attributes. Neither produced terrain. The shared grid needs finite heights at every node. The ASCII reader normally refuses gaps and offers a bounded nearest-neighbour fill only on request. The terrain result carries either a grid or a reason.

## What the importer now returns

After validation, `ImportResult.SurveyTerrain` exposes the grid or a separate refusal reason. It stays null for an ordinary tree list without elevation. Inventory readiness, tree data and serialization stay independent of this derived result.

- Field CSV and TSV accept one of `elevation_m`, `elev_m` or `ground_elevation_m`. Drone CSV, TSV and GeoJSON accept only `ground_elevation_m`. A third ordinate or a general elevation may refer to a treetop. Declare drone format for a detection CSV without detection markers, which otherwise reads as a field list.
- Use metres with a decimal point. Negative and absolute heights through ±20,000 m are valid. Blank, null, NA, N/A and readings without a position contribute no sample. Clear numeric gap codes before upload. Invalid numbers, unsupported elevation units alone or conflicting ground columns give no grid. Equal readings at one spot count once. Conflicting readings there withhold the grid.
- The 2.5 m grid covers the local bounding rectangle of the boundary or positioned trees, including trees without heights. The last cell can overhang. Each axis allows 2,048 nodes. At every node, a distance-weighted plane needs at least three distinct points less than 40 m away, spread in two directions. A surveyed node keeps its reading. A change exceeding 2 m vertically per horizontal metre between a node and a contributing point fails the consistency check.
- **Every node needs a reading within 20 m.** The first larger gap stops the grid. There is no zero fill or partial surface. The original trees remain available.

## Checks and limits

The upload suite passed 52/52. The scattered plane matched within 0.00000001 m. The synthetic mound matched exactly at measured nodes and within 0.65 m across the test lattice. A level 20,000 m survey stayed exact. Removing the result wiring in scratch failed all nine new cases and left the other 43 passing. Direct byte comparisons with `adcad8637` matched for absent, blank and partial columns. These are synthetic checks. Field accuracy and the proposed coverage limits still need real survey validation.

Playable woodlands regenerate terrain from a preset and seed. The ground profile and bridge use that session surface. A future step must align the survey with the playable woodland, persist the surface or its reproducible inputs, and connect it to the session before players see it. No UI, save, Unity or browser work was done.
