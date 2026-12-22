# Shared Terrain Elevation Grid Foundation — Part 1 handoff (Repair 1)

Branch `feat/core-terrain-elevation-grid-v1-20261222`, based on `integration/2d-sim` at
`85037cb5ee51a8d8baba12e17c27389ad06a5d62`. Pure .NET 8, no packages. Local commits only; not pushed or merged.

Repair 1 answers the independent review (NEEDS CHANGES, findings R1–R8, notes N1–N2). What changed and how each fix
is proven is in [Repair 1](#repair-1); the rest of this document describes the module as it now stands.

## What was built

A self-contained terrain module inside the shared forestry engine, at
`Tools/MultiRackSitkaP1Lab/src/Core/Terrain/` (namespace `SitkaP1.Core.Terrain`). Later work (hilly stands,
LiDAR/DTM import, 2D contours, Three.js draping, Unity slopes) can all read this one source.

**Flat by default and not wired in.** No existing code calls the module, and a test (H-03) fails if any file outside
`src/Core/Terrain` mentions it. Tree growth, Hegyi competition, light, mortality, save schemas, UI/JS and Unity are
unchanged. The files compile into `SitkaP1.Core.dll` because the SDK includes every `.cs` file under `src/Core`, but
nothing references them, so existing behaviour and the frozen baselines are unaffected.

| File | Purpose |
|---|---|
| `TerrainElevationGrid.cs` | Immutable node grid, queries, summary, best-fit plane, content hash |
| `TerrainReadOnlyList.cs` | The only collection type the module publishes (Repair 1) |
| `TerrainGenerator.cs` | Seeded presets: Flat, GentleSlope, RollingHills, ValleyAndRidge, SteepMountainSide |
| `TerrainNoise.cs` | Hash-based smooth value noise, no `Random` class (internal) |
| `TerrainAsciiGridReader.cs` | ESRI ASCII Grid (.asc) reader with caps and NODATA policy |
| `TerrainGridDto.cs` | Strict JSON interchange (`ccf-terrain-grid-v1`) |
| `TerrainImportResult.cs` | Import result, structured issues, bounded stream reading |
| `TerrainContours.cs` | Marching-squares contour polylines |
| `TerrainSnapshot.cs` | Immutable renderer-neutral snapshot + tree grounding |

Tests: `Tools/MultiRackSitkaP1Lab/tests/Core/Terrain/` (`SitkaP1.Terrain.Tests.csproj`). It is a standalone exe that
compiles only `src/Core/Terrain/**` and uses the same no-package runner style as the other module suites.

## Conventions

- **Axes:** +X = east, +Z = north, elevation in metres above an arbitrary datum (the engine's existing convention).
- **Nodes, not cells:** samples sit on grid intersections. Node (col, row) is at
  `X = OriginX + col × CellSizeM`, `Z = OriginZ + row × CellSizeM` (exactly what `NodeX`/`NodeZ` return). Storage is
  row-major, **row 0 = south**. A grid of `Cols × Rows` nodes has `(Cols−1) × (Rows−1)` cells.
- **Cell size:** default 2.5 m, allowed 0.5–25 m. 2–2048 nodes per axis.
- **Coverage rule:** a stand `W × L` gets `ceil(W / cell) + 1` × `ceil(L / cell) + 1` nodes, so the last node is on or
  beyond the stand edge. If the size is not a multiple of the cell size, the last cell overhangs by less than one cell
  and is never trimmed. A 1e-9-cell tolerance stops rounding (for example 30 / 2.5 = 12.000000000000002) from adding a
  whole extra cell.
- **Locating a point:** the cell and the fraction across it are measured against the node positions themselves
  (`NodeX`/`NodeZ`), not by dividing `(x − origin) / cell`. At real map coordinates (Irish Grid, or up to the 1e8 m
  origin limit) the division is rounded, and a query at a node's own coordinates used to land a hair inside the next
  cell. Now a query at any node returns that node's stored height exactly, and its node gradient exactly (Repair 1, R6).
- **Elevation:** bilinear blend of the four surrounding nodes; exactly the stored value at a node.
- **Gradient:** each node gets a central difference (one-sided on the grid edge), and the four node gradients are
  blended bilinearly. Slope therefore stays continuous across cell borders and is exact for a plane, including at the edges.
- **Slope:** degrees = `atan(|gradient|)`; percent = `|gradient| × 100` (45° = 100%).
- **Aspect:** the compass direction the ground faces, i.e. **downhill**: 0 = north (+Z), 90 = east (+X),
  180 = south, 270 = west, in [0, 360). It is `null` when the slope is below 1e-6°.
- **Normal:** unit `(−dz/dx, 1, −dz/dz)` normalised; Y is always > 0; never −0.0.
- **Clamping:** a query outside the grid answers for the nearest boundary point. `IsInsideBounds` reports whether a
  point is on or inside the outer nodes.
- **Non-finite query coordinates** (NaN, ±∞) throw `ArgumentException`. Clamping them silently would hide a caller bug.
- **IsFlat:** true only when every node is exactly 0.0 m, which matches the existing `GroundElevationProfile.Flat`. A
  level plateau at another height is not "flat".
- **−0.0:** stored as +0.0 at construction, so it hashes and compares like +0.0.
- **Height limit:** every height must be within ±20,000 m. Real ground is within about ±11 km. Long, steep synthetic
  stands can still reach this limit: see the height note under [Generator presets](#generator-presets).
- **Published collections:** every collection the module hands out (grid and DTO elevations, snapshot elevations
  and contours, contour lists, contour points, import issues) is a `TerrainReadOnlyList<T>`. It implements only
  `IReadOnlyList<T>`. It cannot be cast to an array, `IList<T>`, `ICollection<T>`, `IList` or `ICollection`, so no
  `SyncRoot` exists, and no member returns its storage. `ToArray()` and `grid.CopyElevations()` return fresh copies.
- **Summary:** min, max, relief and mean are taken over all nodes. Mean slope, max slope and the steep fraction use one
  reading per cell at the cell centre. A cell is steep when its slope is strictly greater than the threshold (default
  20°, about 36.4%; configurable, between 0 and 90 exclusive).
- **Hash:** `ComputeDeterministicHash()` is SHA-256 over a fixed little-endian layout: an ASCII domain tag, `Cols`,
  `Rows` (int32), then `OriginX`, `OriginZ`, `CellSizeM` and every sample as IEEE-754 bits (int64). Numbers are never
  formatted as text, so the hash does not depend on culture or CPU byte order. A test re-implements the layout
  independently and checks that the digest matches.

## API summary

```csharp
var flat = TerrainElevationGrid.CreateFlat(widthM: 120, lengthM: 80);            // 0.0 m everywhere
var grid = TerrainElevationGrid.Create(originX, originZ, cellSizeM, cols, rows, elevations); // copies input
grid.GetElevationM(x, z); grid.GetGradient(x, z); grid.GetSlopeDegrees(x, z); grid.GetSlopePercent(x, z);
grid.GetAspectDegrees(x, z);  // double? (null on level ground)
grid.GetSurfaceNormal(x, z); grid.IsInsideBounds(x, z);
grid.Summarize(steepThresholdDegrees: 20.0); grid.FitPlane(); grid.ComputeDeterministicHash();
TerrainReadOnlyList<double> heights = grid.ElevationsM;   // read-only; heights.ToArray() is a copy

TerrainGenerator.Generate(TerrainPreset.RollingHills, widthM, lengthM, seed);
TerrainGenerator.GentleSlope(w, l, slopeDegrees: 6, aspectDegrees: 180, microReliefM: 0.3, seed: 1);
TerrainGenerator.SteepMountainSide(w, l, seed, slopeDegrees: 26, aspectDegrees: 180, gullyDepthM: 2);

TerrainImportResult r = TerrainAsciiGridReader.Read(stream, new TerrainAsciiReadOptions { RecentreToOrigin = true });
string json = TerrainGridDto.FromGrid(grid).ToJson();  TerrainGridDto.ParseJson(json);

TerrainReadOnlyList<TerrainContourLine> lines = TerrainContours.ExtractContours(grid, intervalM: 1.0, majorEvery: 5);
var snap = TerrainSnapshot.FromGrid(grid, contourIntervalM: 1.0);
TerrainTreeGrounding t = snap.SampleTreeGrounding(x, z); // identical to the grid's own answers
```

Repair 1 API changes (nothing outside the module uses it yet): `ElevationsM`, `Contours`, `Points`, `Issues` and the
`ExtractContours` return value are now `TerrainReadOnlyList<T>` instead of `ReadOnlyCollection<T>`/`IReadOnlyList<T>`.
`TerrainContours.MaxTotalPoints` is renamed `MaxCrossings`, because it counts crossings rather than output points.

## Generator presets

These are **gameplay terrain shapes**, not measured or ecologically calibrated landforms. They make no claim about
soil, moisture, exposure or growth. Measured ground should come from a DTM through the .asc reader. Every preset starts
at origin (0, 0) and its lowest node is exactly 0.0 m.

| Preset | Parameters | What the grid measures |
|---|---|---|
| Flat | — | 0.0 m everywhere |
| GentleSlope | slope 0–15°, aspect [0, 360), micro-undulation 0–2 m (15 m wavelength) | best-fit plane slope/aspect = requested within 1e-6°; with no bumps, every point within 1e-9° |
| RollingHills | relief 0.5–300 m, wavelength 10–500 m (3 octaves) | relief = requested within 1e-9 m |
| ValleyAndRidge | relief 0.5–300 m | relief within 1e-9 m. On every row the middle is lower than both the east and west edges, of the grid and of the stand. The floor falls towards the south |
| SteepMountainSide | slope 18–35°, aspect, gully depth 0–6 m (22 m across-slope wavelength) | best-fit plane slope/aspect within 1e-6°; gullies and spurs run straight downhill |

Bumps are generated first and then have their own best-fit plane removed, so they never tilt the stand.

**Resolution (Repair 1, R7).** A preset refuses a stand size and cell size that are too coarse to show its shape. It
throws `ArgumentOutOfRangeException` with `ParamName == "cellSizeM"`. It never returns a grid that has lost the shape,
and it never changes the caller's cell size. The message gives the largest cell size that works for that stand, or
says that no cell size in the allowed 0.5–25 m range works. Rules (1e-9 relative tolerance):

| Preset | Rule | Largest cell size |
|---|---|---|
| ValleyAndRidge | the stand spans at least 4 cells across its width, so the valley floor, both flanks and both ridges each get a node column | `widthM / 4`; narrower than 2 m: none |
| RollingHills | at least 4 nodes per hill wavelength | `wavelengthM / 4` (default 80 m → 20 m) |
| GentleSlope, when micro-undulation is requested | at least 4 nodes per 15 m wavelength | 3.75 m (or pass `microReliefM: 0`) |
| SteepMountainSide, when gullies are requested | at least 4 nodes per 22 m wavelength | 5.5 m (or pass `gullyDepthM: 0`) |
| Flat, plain planes | none | any |

The advised size is also checked against the 2048-node limit on both axes. If even that size needs too many nodes, the
message says no cell size works, because a smaller cell only adds nodes. The default 2.5 m cell size meets every
rule for any stand at least 10 m wide. This is stricter than before: for example, the default GentleSlope (with
micro-undulation) at 11 m cells, which the review exercised, is now refused with advice to use 3.75 m or no bumps.

**Height limit (N2).** Valid stand dimensions alone do not guarantee a preset fits under the ±20 km height limit. A
slope rises `tan(slope)` metres per metre downhill, so SteepMountainSide at 26° on a 45 km long stand (downhill
direction) at 25 m cells would climb about 22 km. Such a request is refused with an `ArgumentOutOfRangeException` that
says how high the surface would rise. GentleSlope (at most 15°, at most about 19.4 km on the largest diagonal grid),
RollingHills and ValleyAndRidge (relief at most 300 m) always fit. This is in the `TerrainGenerator` API documentation too.

**Determinism.** Noise is a pure SplitMix64-style hash of (seed, preset salt, lattice x, lattice z), the same mixing
family as `SimulationRandom.Seed`. It uses only IEEE basic arithmetic and `Math.Floor`, which are exactly rounded on
every platform. `System.Random` is not used, because its sequence is not a stable contract across .NET versions.
The requested slope and aspect pass through `Math.Tan`/`Sin`/`Cos` once per call; multiples of 90° use exact values.
Golden hashes are pinned for .NET 8 on x64 Linux. A different maths library could in principle differ in the last bit of those
three constants (see open questions). **Repair 1 changed no golden hash.** The repair adds refusals in front of
generation but does not alter any generated sample. The wavelength constants that replaced the literals 15.0 and
22.0 have the same values, so the divisions are identical.

## .asc import

- Headers are case-insensitive and may come in any order: `NCOLS`, `NROWS`, `XLLCORNER`/`YLLCORNER` **or**
  `XLLCENTER`/`YLLCENTER` (a mixture is refused), `CELLSIZE` (> 0 and within 0.5–25 m), and optional `NODATA_VALUE`
  (default −9999). A UTF-8 BOM and CRLF line endings are accepted.
- **Row 1 is the northernmost** and becomes the last engine row. Source northing becomes engine Z.
- **Cell-centred values become nodes.** With corner headers the south-west node is at `xllcorner + cellsize/2`. The engine
  grid spans node to node, i.e. half a cell less than the raster footprint on each side.
- `RecentreToOrigin` puts the south-west node at (0, 0). `OriginalOriginX/Y` always report its source coordinates in
  full double precision (Irish Grid values are tested).
- **Caps:** 32 MiB of input and 2048 × 2048 values, both checked before the sample array is allocated. A seekable
  stream that is too long is refused without reading. A stream of unknown or endless length is read in 64 KiB chunks
  and refused as soon as it passes the cap. If the declared grid cannot fit in the remaining bytes, it is refused before
  allocation.
- **NODATA is refused by default** (`NoDataRefused`) and is never turned into 0 m. `NoDataCellCount` is still reported.
  With the opt-in `NoDataFill = NearestValid`, each gap takes the nearest original valid value within
  `MaxFillDistanceCells` (1–8, default 3, straight-line distance), and equally near values are averaged in a fixed
  order. `FilledNoDataCount` reports the count. If any gap is out of reach, the whole import is refused
  (`NoDataGapTooLarge`).
- **Options are validated before anything is read (Repair 1, R3).** Only `NearestValid` authorises filling. Any other
  number cast to `TerrainNoDataFill`, such as `(TerrainNoDataFill)42`, throws `ArgumentOutOfRangeException`, and so
  does a fill distance outside 1–8. Both are caller errors, not input problems, which is why they throw instead of
  returning an issue. Other public enums and options were checked for the same fault. `TerrainPreset` was
  already refused by `Generate` and now has tests. `TerrainImportIssueCode` is output only. Every numeric option
  (contour interval, `majorEvery`, steep threshold, generator parameters, cell size, stand size) was already
  range-checked.
- Every bad input returns structured `TerrainImportIssue`s (code, message, 1-based line where known). Covered cases:
  malformed, duplicate, missing or unknown headers, overflowing counts, too few or too many values, non-numeric or
  non-finite values (any NaN/Infinity spelling), elevations beyond ±20 km, cell size out of range, origin out of range,
  read failures, and 4,000 seeded random corruptions of a valid file. Parsing always uses the invariant culture.

## JSON interchange

`{"format":"ccf-terrain-grid-v1","originX":…,"originZ":…,"cellSizeM":…,"cols":…,"rows":…,"elevationsM":[…]}`.
Member names are case-sensitive. The parser refuses unknown, duplicate or missing members, comments, trailing commas,
extra content, wrong types, counts other than cols × rows, overflowing numbers and out-of-range values. The 32 MiB and
2048² caps apply. Doubles are written in the shortest round-trip form with the invariant culture, so a round trip is
bit-exact (tested with subnormals, 1/3, π and similar values). The engine's `StrictJson` was not reused: it has no
floating-point numbers by design, and the module must compile on its own. The parser is the framework's
`Utf8JsonReader` with equivalent strictness.

**Malformed text never throws (Repair 1, R2).** `Utf8JsonReader` checks string contents only when a string is
decoded, and it reports bad text by throwing `InvalidOperationException`. The parser now checks two things, and each
gives a `MalformedJson` issue that names its cause. First, the whole input must be valid UTF-8 ("not valid UTF-8").
Second, decoding a string catches escapes such as a lone `\uD800` ("not valid text"). 4,000 seeded random
corruptions, including both hazards, are tested.

## Contours

`ExtractContours(grid, intervalM, majorEvery = 5)` uses marching squares on the nodes. Level k is at exactly
`k × interval` (also the reported `ElevationM`), and it is major when `k % majorEvery == 0`. So 0 m is always major,
and negative levels work the same way.
- **One level test everywhere (R5).** A node is on or above level k exactly when `k × interval <= height`. The
  crossing budget, the choice of levels and the per-cell case table all use this one comparison. The budget therefore
  counts exactly the crossings that extraction creates. Before, the budget divided (4.3 / 0.1 is just under 43) while
  extraction multiplied (43 × 0.1 is not above 4.3), so a decimal checkerboard estimated at 0 could pass the cap. A
  node exactly on a level counts as on or above it, so a level equal to the minimum produces nothing.
- Saddles are resolved by the cell-centre mean: if the centre is at or above the level, the high corners are joined.
- **Each segment is drawn exactly once (R4).** A crossing point is identified by where it is. A crossing that lands
  on a node (the node lies on the level, or is closer than the coordinates can resolve) is that node. Any other
  crossing is the point inside its edge. Segments with both ends at the same point are dropped. A segment produced
  by two cells, where the level runs along a row of nodes, is kept once. The lines are then traced so that every
  remaining segment belongs to exactly one line. This replaces the old whole-line comparison, which missed lines
  sharing only part of their length.
- **Where the ground lies exactly on the level at a node,** segments can meet there. An open line then ends either on
  the grid boundary or at such a node: a junction, or the end of a level ridge crest. A level crest is drawn once as
  the line where the ground meets the level. This changes one earlier result: a short isolated crest at exactly the
  contour height used to give no line, while a full-width crest gave one. Both now give one line (test C-03). Isolated
  nodes on the level (a single peak, or the 4.25/4.3 checkerboard) are points, so they still draw nothing.
- Closed loops repeat their first point. Output order is fixed: by level, then open lines, then loops. Each line
  starts from the lowest-numbered free end, and at a junction continues to the lowest-numbered unused neighbour.
- **Refusals** (`ArgumentOutOfRangeException`, before any lines are built): interval < 0.01 m or non-finite, more than
  2000 levels with nodes on both sides, or more than 4,000,000 crossings (`MaxCrossings`). Output never holds more
  than twice that many points, and usually about the same number. Flat or level grids return an empty list.
- **Speed (N1).** Extraction now takes time proportional to the number of segments. ±0.5 checkerboards at interval 1
  on the cloud machine, median of three runs:

  | Size | Lines | Before | After |
  |---|---|---|---|
  | 64² | 2,048 | 163 ms | 18 ms |
  | 128² | 8,192 | 373 ms | 37 ms |
  | 192² | 18,432 | 1,866 ms | 71 ms |
  | 512² | 131,072 | not run | 527 ms (single run) |
  | 1024² | 524,288 | not run | 2,378 ms (single run) |

## Repair 1

| Finding | Cause | Fix | Regression test (failed before, passes now) |
|---|---|---|---|
| R1 published collections exposed storage | `ReadOnlyCollection<T>` implements `ICollection`, whose `SyncRoot` returns the wrapped array or list. Import issues were a plain array | New `TerrainReadOnlyList<T>`, which implements only `IReadOnlyList<T>`, for every published collection | R1 attacks grid, DTO, snapshot elevations, snapshot contours, extracted contour list, contour points and import issues through array casts, `SyncRoot`, `IList`/`IList<T>`. H-04 scans every public property, method and field by reflection |
| R2 malformed JSON threw | `Utf8JsonReader.GetString()` throws on invalid UTF-8 and lone surrogate escapes | Up-front UTF-8 check plus a decoding guard; both refuse with a cause | R2: the reviewer's three inputs, five relatives, 4,000 JSON and 4,000 .asc corruptions (with and without fill) |
| R3 undefined fill policy filled | Fill ran for anything other than `Refuse` | Options validated up front; only `NearestValid` fills | R3: values 42, −1, 2, int min/max, with and without NODATA, via text, bytes and an unreadable stream; bad fill distance; undefined presets |
| R4 contour spans drawn twice | Duplicates were checked only as whole lines, and crossings were identified by edge, not position | Position-based point identity, segment-level de-duplication, trail tracing | R4: reviewer's grid, 300 random integer grids. C-09 matches an independent reference on 250 random grids × 3 intervals |
| R5 decimal levels slipped past the cap | The budget divided and extraction multiplied | One comparison (`k × interval <= height`) shared by budget and extraction | R5: reviewer's 4² and 1500² cases, 200 random decimal grids against an independent count |
| R6 node query gave false bearing | `(x − origin) / cell` rounds at large origins | Cell located against actual node positions | R6: reviewer's grid and every node of seven grids up to the 1e8 m origin limit (height, gradient, slope, aspect exact). G-09 checks interpolation |
| R7 narrow valley lost its shape | No minimum resolution | Refusal with the largest cell size that works, for all shaped presets | R7: reviewer's case, a "no cell size" case, every shaped preset, normal small stands. D-07 checks that the advice works and that 0.1% coarser does not. D-09 checks valley shape at every accepted size |
| R8 email in commit messages | Automated co-author trailers | Messages rewritten (see below) | — |
| N1 quadratic duplicate check | Every line compared with every earlier line | Replaced together with R4 | C-10: up to 256² in under 10 s; timings above |
| N2 height limit undocumented | — | Documented here, in `TerrainGenerator` and on `MaxAbsElevationM`; clear refusal message | D-08 |

**Proof that each regression test failed before.** `RegressionTests.cs` uses only API that existed before the repair.
Casts go through `object`, and the crossing estimate is reached by reflection. On the cloud machine it was compiled
against the original module source (the 8 files at the pre-repair commit, SHA-256 checked against Git) with the
repair's `TestRunner.cs`: **0/7 passed**. Each failed on the reviewer's own case. With the repaired source, **7/7 pass**.

**Mutation proofs (repaired code).** Each mutation was applied to a scratch copy on the cloud machine, built and run:

| Mutation | Caught by |
|---|---|
| `TerrainReadOnlyList` also implements `ICollection` with `SyncRoot` returning its array | G-04, J-01, S-03, H-04, R1 (5) |
| UTF-8 pre-check removed | R2 (the decoding guard still refuses, but with the wrong cause) |
| Decoding guard removed | R2 |
| Undefined fill policies accepted, fill for anything but `Refuse` | R3 |
| Segment de-duplication removed | C-03, C-09, R4 (3) |
| Level test back to division only | R5 |
| Point location back to `(x − origin) / cell` | R6 |
| Resolution refusal removed | D-07, R7 (2) |
| Height-limit message removed | D-08 |

**R8 history rewrite.** `git ls-remote origin` showed no terrain branch and no ref at any of the three commits before
the rewrite. Only this branch's three messages were changed, to drop the `Co-Authored-By` trailers; the `Executed-By`
lines, authors, committers, dates and trees are unchanged:

| Old | New | Tree (identical) |
|---|---|---|
| `35d1f12643e5d0f3ed5f9d61917f6e38256c724e` | `54ee99b9ef5dd1491573f7effc26c7dfdaec2093` | `5b3cd9de7afec39874a1e00a5a0ac4a67921e40d` |
| `01f84c817519be4e0a1acbe2361f13058734ff53` | `d4bff6cf7bb19dd7003de8fd0b41e716f78e4240` | `59b5be93184ca15b75faa0203d6e821c0f772348` |
| `82488c1f3f7ec7b24e50f85e52d0f9920a10688f` | `0a13ea99b471bdeb421954073fef1a88b2787714` | `fc474307967aa5ae5a02af40d4d2b21f2bf4ec41` |

The local review branch still points at the old commits; it was not touched.

## Tests and gates

| Gate | Machine | Result |
|---|---|---|
| Terrain suite build, Release, `-m:2 -nodeReuse:false` | cloud, SDK 8.0.133 | 0 warnings, 0 errors |
| Terrain suite `tests/Core/Terrain` | cloud | **56/56 passed**, 8 suites, about 2–4 s |
| Regression file against the pre-repair source | cloud | 0/7 (each fails on the reviewer's case) |
| Random probe: 960 grids at four origins incl. 1e8 m, 2.6 M lines | cloud | 0 off-level points, repeated points or duplicate segments; 25,200 node queries exact |
| `dotnet build src/Core/SitkaP1.Core.csproj -c Release` | laptop (needs `.p0ref`) | run once on the final commit; see the repair receipt |
| `tests/Core.Tests` (538 before repair) | laptop (needs `.p0ref`) | run once on the final commit; see the repair receipt |

The laptop gates need the git-ignored `.p0ref` reference, which exists only on the laptop. The owner asked for them to run exactly once, on the final commit, so their results cannot appear in that same commit. Nothing outside `src/Core/Terrain` and `tests/Core/Terrain` changed, and H-03 still proves no other source refers to the module.

Terrain suites: grid 9, generator 9, asc 11, dto 3, contours 10, snapshot 3, hygiene 4, regression 7. The runner exits
non-zero on any failure, and also when zero checks ran (exit 2). Earlier mutation proofs (row order, aspect sign,
NODATA refusal, saddle rule, −0.0) are unaffected by the repair.

Run (from `Tools/MultiRackSitkaP1Lab`, SDK 8.0.133 via its `global.json`):

```
dotnet build tests/Core/Terrain/SitkaP1.Terrain.Tests.csproj -c Release -m:2 -nodeReuse:false
dotnet tests/Core/Terrain/bin/Release/net8.0/SitkaP1.Terrain.Tests.dll              # all suites
dotnet tests/Core/Terrain/bin/Release/net8.0/SitkaP1.Terrain.Tests.dll regression   # one suite
```

The terrain test project needs no `.p0ref`. Building Core and Core.Tests still needs the usual gitignored `.p0ref`.

## Not wired in yet (later parts)

- No stand, preset, save, scenario, UI, Three.js or Unity code reads the grid. `GroundElevationProfile` and every
  `ElevationM` field are untouched and remain 0.0 m.
- No save-schema field for terrain, and no snapshot JSON on the UI wire.
- No effect on growth, competition, light, mortality, machinery or economy. The steep-area fraction is only a reading.
- No file picker or file-system access. The reader takes a `Stream` or bytes, so the caller owns any file access.
- Solution file not changed (fence). The terrain test project is built by path, like the other module suites.

## Remaining limits

- Exceptions from a caller-supplied `Stream` other than I/O, not-supported and disposed errors (for example a stream
  that throws `InvalidOperationException` from `Read`) still propagate. These are stream failures, not malformed bytes.
- The 4-nodes-per-wavelength and 4-cells-across-the-valley rules are deliberate gameplay calibrations. They are
  not derived from terrain research.
- Contour lines at nodes exactly on a level can meet at junctions. Renderers should not assume that every open line
  reaches the grid boundary.
- The valley is centred on the grid, which can overhang the stand by under one cell. The stand's own middle is still
  lower than its edges (tested), but the valley line is not exactly at the stand's centre.
- At the extreme origin limit (1e8 m) coordinates resolve to about 1.5e-8 m, so contour points are on their level only
  to about that precision times the slope.
- No cross-platform hash comparison, browser or Unity run.

## Open questions

1. **Cross-platform golden hashes.** The noise is bit-reproducible, but the slope/aspect trigonometry goes through the
   platform maths library. If ARM or Windows runs must match byte for byte, should the presets switch to a pure-C#
   tan/sin/cos, or should golden values be pinned per platform?
2. **IsFlat for level plateaus.** At the moment only exactly 0.0 m everywhere counts as flat. Should a plateau at a
   non-zero height also count, with an offset?
3. **JSON size.** A full 2048 × 2048 grid of full-precision doubles is about 80 MB of JSON, which is over the 32 MiB
   cap. `ToJson` throws rather than write a file the parser would refuse. Should JSON get a larger cap, or a binary
   format for large DTMs?
4. **NODATA fill.** Only nearest-valid fill is provided (the packet allowed nearest-valid or bilinear). Is bilinear gap
   interpolation needed?
5. **Where steep ground matters.** The 20° caution threshold is a reading only. Which future system should use it
   (rack layout, machine access, harvesting cost), and with what researched thresholds?
6. **Grid origin for stands.** Presets start at (0, 0). When terrain is attached to stands, should each stand own a
   grid in its local frame, or should one landscape grid be sampled per stand?
7. **Resolution rules.** Are the R7 thresholds (4 cells across a valley, 4 nodes per wavelength) the right strictness
   for the Woodland Builder? A stricter rule would refuse more coarse grids; a looser one would allow shapes that are
   barely visible.
