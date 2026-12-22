# Shared Terrain Elevation Grid Foundation — Part 1 handoff

Branch `feat/core-terrain-elevation-grid-v1-20261222`, based on `integration/2d-sim` at
`85037cb5ee51a8d8baba12e17c27389ad06a5d62`. Pure .NET 8, no packages. Local commits only; not pushed or merged.

## What was built

A self-contained terrain module inside the shared forestry engine, at
`Tools/MultiRackSitkaP1Lab/src/Core/Terrain/` (namespace `SitkaP1.Core.Terrain`). Later work (hilly stands,
LiDAR/DTM import, 2D contours, Three.js draping, Unity slopes) can all read this one source.

**Flat by default and not wired in.** No existing code calls the module, and a test (H-03) fails if any file outside
`src/Core/Terrain` mentions it. Tree growth, Hegyi competition, light, mortality, save schemas, UI/JS and Unity are
unchanged. The files compile into `SitkaP1.Core.dll` because the SDK includes every `.cs` file under `src/Core`, but
nothing references them, so all existing behaviour and the frozen baselines stay byte-identical. Core.Tests gives the
same 538/538 before and after.

| File | Purpose |
|---|---|
| `TerrainElevationGrid.cs` | Immutable node grid, queries, summary, best-fit plane, content hash |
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
  `X = OriginX + col × CellSizeM`, `Z = OriginZ + row × CellSizeM`. Storage is row-major, **row 0 = south**.
  A grid of `Cols × Rows` nodes has `(Cols−1) × (Rows−1)` cells.
- **Cell size:** default 2.5 m, allowed 0.5–25 m. 2–2048 nodes per axis.
- **Coverage rule:** a stand `W × L` gets `ceil(W / cell) + 1` × `ceil(L / cell) + 1` nodes, so the last node is on or
  beyond the stand edge. If the size is not a multiple of the cell size, the last cell overhangs by less than one cell
  and is never trimmed. A 1e-9-cell tolerance stops rounding (for example 30 / 2.5 = 12.000000000000002) from adding a
  whole extra cell.
- **Elevation:** bilinear blend of the four surrounding nodes. Exactly on a node it returns the stored value.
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

TerrainGenerator.Generate(TerrainPreset.RollingHills, widthM, lengthM, seed);
TerrainGenerator.GentleSlope(w, l, slopeDegrees: 6, aspectDegrees: 180, microReliefM: 0.3, seed: 1);
TerrainGenerator.SteepMountainSide(w, l, seed, slopeDegrees: 26, aspectDegrees: 180, gullyDepthM: 2);

TerrainImportResult r = TerrainAsciiGridReader.Read(stream, new TerrainAsciiReadOptions { RecentreToOrigin = true });
string json = TerrainGridDto.FromGrid(grid).ToJson();  TerrainGridDto.ParseJson(json);

IReadOnlyList<TerrainContourLine> lines = TerrainContours.ExtractContours(grid, intervalM: 1.0, majorEvery: 5);
var snap = TerrainSnapshot.FromGrid(grid, contourIntervalM: 1.0);
TerrainTreeGrounding t = snap.SampleTreeGrounding(x, z); // identical to the grid's own answers
```

## Generator presets

These are **gameplay terrain shapes**, not measured or ecologically calibrated landforms. They make no claim about
soil, moisture, exposure or growth. Measured ground should come from a DTM through the .asc reader. Every preset starts
at origin (0, 0) and its lowest node is exactly 0.0 m.

| Preset | Parameters | What the grid measures |
|---|---|---|
| Flat | — | 0.0 m everywhere |
| GentleSlope | slope 0–15°, aspect [0, 360), micro-undulation 0–2 m | best-fit plane slope/aspect = requested within 1e-6°; with no bumps, every point within 1e-9° |
| RollingHills | relief 0.5–300 m, wavelength 10–500 m (3 octaves) | relief = requested within 1e-9 m |
| ValleyAndRidge | relief 0.5–300 m | relief within 1e-9 m; the valley runs south–north down the middle, rises to rounded ridges east and west, and its floor falls towards the south |
| SteepMountainSide | slope 18–35°, aspect, gully depth 0–6 m | best-fit plane slope/aspect within 1e-6°; gullies and spurs run straight downhill |

Bumps are generated first and then have their own best-fit plane removed, so they never tilt the stand.

**Determinism.** Noise is a pure SplitMix64-style hash of (seed, preset salt, lattice x, lattice z), the same mixing
family as `SimulationRandom.Seed`. It uses only IEEE basic arithmetic and `Math.Floor`, which are exactly rounded on
every platform. `System.Random` is not used, because its sequence is not a stable contract across .NET versions.
The requested slope and aspect pass through `Math.Tan`/`Sin`/`Cos` once per call; multiples of 90° use exact values.
Golden hashes are pinned for .NET 8 on x64 Linux. A different maths library could in principle differ in the last bit of those
three constants (see open questions).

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
- Every bad input returns structured `TerrainImportIssue`s (code, message, 1-based line where known). Covered cases:
  malformed, duplicate, missing or unknown headers, overflowing counts, too few or too many values, non-numeric or
  non-finite values (any NaN/Infinity spelling), elevations beyond ±20 km, cell size out of range, origin out of range,
  and read failures. Parsing always uses the invariant culture.

## JSON interchange

`{"format":"ccf-terrain-grid-v1","originX":…,"originZ":…,"cellSizeM":…,"cols":…,"rows":…,"elevationsM":[…]}`.
Member names are case-sensitive. The parser refuses unknown, duplicate or missing members, comments, trailing commas,
extra content, wrong types, counts other than cols × rows, overflowing numbers and out-of-range values. The 32 MiB and
2048² caps apply. Doubles are written in the shortest round-trip form with the invariant culture, so a round trip is
bit-exact (tested with subnormals, 1/3, π and similar values). The engine's `StrictJson` was not reused: it has no
floating-point numbers by design, and the module must compile on its own. The parser is the framework's
`Utf8JsonReader` with equivalent strictness.

## Contours

`ExtractContours(grid, intervalM, majorEvery = 5)` uses marching squares on the nodes. Levels are `k × interval`, and
level k is major when `k % majorEvery == 0` (so 0 m is always major; negative levels work the same way).
- A node exactly on a level counts as **above** it. Lines never branch, and a level equal to the minimum produces nothing.
- Saddles are resolved by the cell-centre mean: if the centre is at or above the level, the high corners are joined.
- Crossings are computed once per grid edge and stitched by edge identity, so neighbouring cells share bit-identical
  points. Lines through nodes are cleaned of repeated points and there-and-back spikes. A line that collapses to a
  point is dropped, and a line identical to an earlier one at the same level is dropped.
- Closed loops repeat their first point. Open lines end on the grid boundary. Output order is fixed: by level, then
  open lines, then loops.
- **Refusals** (`ArgumentOutOfRangeException`, before any lines are built): interval < 0.01 m or non-finite, more than
  2000 levels, or more than 4,000,000 estimated crossing points. Flat or level grids return an empty list.

## Tests and gates (recorded on the final commit)

| Gate | Result |
|---|---|
| `dotnet build src/Core/SitkaP1.Core.csproj -c Release` | 0 warnings, 0 errors (base: also 0/0) |
| Terrain suite `tests/Core/Terrain` | **42/42 passed**, 7 suites, about 1 s |
| `tests/Core.Tests` baseline (untouched base) | **538/538 passed**, 0 failed |
| `tests/Core.Tests` final | **538/538 passed**, 0 failed, same test names |

Terrain suites: grid 8, generator 6, asc 11, dto 3, contours 8, snapshot 3, hygiene 3. The runner exits non-zero on
any failure, and also when zero checks ran (exit 2).

**Mutation proofs.** Each mutation was applied, built and run, then restored from Git:

| Mutation | Caught by |
|---|---|
| .asc row order not flipped | A-01, A-03, A-10, A-11 (4 failures) |
| Aspect sign swapped (uphill) | G-05, D-03, D-04, A-03 (4) |
| NODATA refusal dropped | A-05 (1) |
| Saddle rule inverted | C-05 (1) |
| −0.0 normalisation removed | G-03, J-02 (2) |

Run locally (from `Tools/MultiRackSitkaP1Lab`, SDK 8.0.133 via its `global.json`):

```
dotnet build tests/Core/Terrain/SitkaP1.Terrain.Tests.csproj -c Release -m:2 -nodeReuse:false
dotnet tests/Core/Terrain/bin/Release/net8.0/SitkaP1.Terrain.Tests.dll            # all suites
dotnet tests/Core/Terrain/bin/Release/net8.0/SitkaP1.Terrain.Tests.dll contours   # one suite
```

The terrain test project needs no `.p0ref`. Building Core and Core.Tests still needs the usual gitignored `.p0ref`.

## Not wired in yet (later parts)

- No stand, preset, save, scenario, UI, Three.js or Unity code reads the grid. `GroundElevationProfile` and every
  `ElevationM` field are untouched and remain 0.0 m.
- No save-schema field for terrain, and no snapshot JSON on the UI wire.
- No effect on growth, competition, light, mortality, machinery or economy. The steep-area fraction is only a reading.
- No file picker or file-system access. The reader takes a `Stream` or bytes, so the caller owns any file access.
- Solution file not changed (fence). The terrain test project is built by path, like the other module suites.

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
