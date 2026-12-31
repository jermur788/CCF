# Survey elevation and the terrain grid

## Before this change

The upload service routes CSV and TSV by header or declared format. The table reader normalises header names and keeps cell text. Both tree-list and drone readers take the horizontal position from `x_m` and exactly one of `z_m` or `y_m`. They keep nonblank extra fields such as `elevation_m`, `elev_m` and bare `Z` as text under `upload:`. Drone GeoJSON uses the first two Point coordinates, keeps the third as `pointThirdOrdinate` and retains extra properties. Tree height is separate. Darwin Core reads source terms and the Marteloscope reader retains `verbatimElevation` as metadata without assuming units or a per-tree ground reading.

Assembly orders trees by ID and translates horizontal coordinates by the south-west boundary or tree minima. The validator checks the inventory and the serializer writes the retained attributes. Neither produced terrain. The shared grid needs finite heights at every node. The ASCII reader normally refuses gaps and offers a bounded nearest-neighbour fill only on request. The terrain result carries either a grid or a reason.
