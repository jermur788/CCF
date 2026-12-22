# Shared Terrain Elevation Grid Foundation — Part 1 handoff (Repair 3, wording corrected after reviews 4 and 5)

Branch `feat/core-terrain-elevation-grid-v1-20261222`, based on `integration/2d-sim` at
`85037cb5ee51a8d8baba12e17c27389ad06a5d62`. Pure .NET 8, no packages. Local commits only; not pushed or merged at
the time of writing.

Repair 1 answers the independent review (NEEDS CHANGES, findings R1–R8, notes N1–N2). What changed and how each fix
is proven is in [Repair 1](#repair-1). The second independent review confirmed those fixes and found R9, R10 and N3,
which are answered in [Repair 2](#repair-2). The third confirmed those fixes too and found R11 and N4, which are answered
in [Repair 3](#repair-3). The fourth found no fault in the code, but two misleading statements in this handoff (R12, R13)
and one note (N5); they are corrected in [Review 4](#review-4-handoff-wording-only), which changed only this document. The
fifth found unsafe advice in one import message (R14), one more overstatement here (R15) and notes N6–N11, which are
answered in [Review 5](#review-5-messages-comments-and-wording). The rest of this document describes the module as it now
stands.

## What was built

A self-contained terrain module inside the shared forestry engine, at
`Tools/MultiRackSitkaP1Lab/src/Core/Terrain/` (namespace `SitkaP1.Core.Terrain`). Later work (hilly stands,
LiDAR/DTM import, 2D contours, Three.js draping, Unity slopes) can all read this one source.

**Flat by default and not wired in.** No existing code calls the module, and a test (H-03) fails if any other `.cs` file
under `src` names its namespace or grid type. Tree growth, Hegyi competition, light, mortality, save schemas, UI/JS and Unity are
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
- **Coverage rule (Repair 2, R10):** each axis gets the fewest cells `n` for which `n × cell >= size` in double
  precision, plus one node. The last node is therefore on or beyond the stand edge, and `IsInsideBounds(origin + size)`
  is true on both axes at any origin. Sizes that divide exactly keep exactly that many cells (80 m at 2.5 m: 32 cells,
  33 nodes). Otherwise the last cell overhangs and is never trimmed. Some decimal sizes look like whole multiples but
  are not in double precision: 3 × 4.1 is 12.299999999999999, just short of 12.3. Those get one more cell, so they
  overhang by about a whole cell.
- **Locating a point:** the cell and the fraction across it are measured against the node positions themselves
  (`NodeX`/`NodeZ`), not by dividing `(x − origin) / cell`. At real map coordinates (Irish Grid, or up to the 1e8 m
  origin limit) the division is rounded, and a query at a node's own coordinates used to land a hair inside the next
  cell. Now a query at any node returns that node's stored height exactly, and its node gradient exactly (Repair 1, R6).
- **Elevation:** bilinear blend of the four surrounding nodes; exactly the stored value at a node.
- **Gradient:** each node gets a central difference (one-sided on the grid edge), and the four node gradients are
  blended bilinearly. Slope therefore stays continuous across cell borders and, apart from floating-point rounding, is
  exact for a plane, including at the edges.
- **Slope:** degrees = `atan(|gradient|)`; percent = `|gradient| × 100` (45° = 100%).
- **Aspect:** the compass direction the ground faces, i.e. **downhill**: 0 = north (+Z), 90 = east (+X),
  180 = south, 270 = west, in [0, 360). It is `null`, i.e. not defined, when the slope is below 1e-6°.
- **Normal:** unit `(−dz/dx, 1, −dz/dz)` normalised; Y is always > 0; never −0.0.
- **Clamping:** a query outside the grid answers for the nearest boundary point. `IsInsideBounds` reports whether a
  point is on or inside the outer nodes.
- **Non-finite query coordinates** (NaN, ±∞) throw `ArgumentException` from the height, gradient, slope, aspect, normal and
  tree-grounding queries. Clamping them silently would hide a caller bug. `IsInsideBounds` does not throw; it returns false.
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
| GentleSlope | slope 0–15°, aspect [0, 360), micro-undulation 0–2 m (15 m wavelength) | best-fit plane slope = requested within 1e-6°, and its aspect within 1e-6° for slopes of 0.001° or more. Flatter still, rounding can turn the fitted aspect slightly more (2e-6° in the worst case probed), and it is `null` when the fitted slope is below 1e-6°, so at slope 0. With bumps, slope and aspect at single points differ from the request. With no bumps, every point is within 1e-9° where the aspect is defined (tested at 8°) |
| RollingHills | relief 0.5–300 m, wavelength 10–500 m (3 octaves) | relief = requested within 1e-9 m |
| ValleyAndRidge | relief 0.5–300 m | relief within 1e-9 m. On every row the middle is lower than both the east and west edges, of the grid and of the stand. The floor is lower at its south end than at its north end, **but can have local dips on the way where water would collect** (N4) |
| SteepMountainSide | slope 18–35°, aspect, gully depth 0–6 m (22 m across-slope wavelength) | best-fit plane slope and aspect = requested within 1e-6° (at 18° and over the aspect is always defined); gullies and spurs run straight downhill, with slight roughness on top |

Bumps are generated first and then have their own best-fit plane removed, so apart from rounding they do not tilt the stand.

**Resolution (Repair 1, R7).** A preset refuses a stand size and cell size that are too coarse to show its shape. It
throws `ArgumentOutOfRangeException` with `ParamName == "cellSizeM"`. It never returns a grid coarser than the rules
below allow, and it never changes the caller's cell size. The rules limit the cell size only: a stand much smaller than
one hill or gully wavelength is accepted, and shows only part of one. The message gives the largest cell size that works
for that stand, or says that no cell size in the allowed 0.5–25 m range works. The rules are exact, with no tolerance
(Repair 2). They cover the main shape of each preset. There is no rule for the finer, weaker octaves, the mountain side's
roughness or the valley's subtle 30 m noise, which can get fewer nodes:

| Preset | Rule | Largest cell size |
|---|---|---|
| ValleyAndRidge | the stand spans at least 4 cells across its width, so the valley floor, both flanks and both ridges each get a node column | `widthM / 4`; narrower than 2 m: none |
| RollingHills | at least 4 nodes per hill wavelength | `wavelengthM / 4` (default 80 m → 20 m) |
| GentleSlope, when micro-undulation is requested | at least 4 nodes per 15 m wavelength | 3.75 m (or pass `microReliefM: 0`) |
| SteepMountainSide, when gullies are requested | at least 4 nodes per 22 m wavelength | 5.5 m (or pass `gullyDepthM: 0`) |
| Flat, plain planes | none | any |

The advised size is also checked against the 2048-node limit on both axes. If even that size needs too many nodes, the
message says no cell size works, because a smaller cell never needs fewer nodes. The default 2.5 m cell size meets every
rule in the table for any stand at least 10 m wide; the node limit still applies (at most 5117.5 m per axis at 2.5 m).
This is stricter than before: for example, the default GentleSlope (with micro-undulation) at 11 m cells, which the
review exercised, is now refused with advice to use 3.75 m or no bumps.

**Height limit (N2).** Valid stand dimensions alone do not guarantee a preset fits under the ±20 km height limit. A
slope rises `tan(slope)` metres per metre downhill, so SteepMountainSide at 26° without gullies on a 45 km long stand
(downhill direction) at 25 m cells would climb about 22 km. Such a request is refused with an `ArgumentOutOfRangeException` that
says how high the surface would rise. (With gullies, the cell-size rule above refuses that stand first.)
GentleSlope (at most 15°, at most about 19.4 km on the largest diagonal grid),
RollingHills and ValleyAndRidge (relief at most 300 m) always fit. This is in the `TerrainGenerator` API documentation too.

**Determinism.** Noise is a pure SplitMix64-style hash of (seed, preset salt, lattice x, lattice z), the same mixing
family as `SimulationRandom.Seed`. It uses only IEEE basic arithmetic and `Math.Floor`, which are exactly rounded on
every platform. `System.Random` is not used, because its sequence is not a stable contract across .NET versions.
The requested slope and aspect pass through `Math.Tan`/`Sin`/`Cos` outside the loop over the nodes (sine and cosine twice
when gullies are requested); aspects that are multiples of 90° use exact values instead.
Golden hashes are pinned for .NET 8 on x64 Linux. A different maths library could in principle differ in the last bit of those
values (see open questions). **Repair 1 changed no golden hash.** The repair adds refusals in front of
generation but does not alter any generated sample. The wavelength constants that replaced the literals 15.0 and
22.0 have the same values, so the divisions are identical.

## .asc import

- Headers are case-insensitive and may come in any order: `NCOLS`, `NROWS`, `XLLCORNER`/`YLLCORNER` **or**
  `XLLCENTER`/`YLLCENTER` (a mixture is refused), `CELLSIZE` (> 0 and within 0.5–25 m), and optional `NODATA_VALUE`
  (default −9999). A UTF-8 BOM and CRLF line endings are accepted.
- **Row 1 is the northernmost** and becomes the last engine row. Source northing becomes engine Z.
- **Cell-centred values become nodes.** With corner headers the south-west node is at `xllcorner + cellsize/2`. The engine
  grid spans node to node, i.e. half a cell less than the raster footprint on each side.
- `RecentreToOrigin` puts the south-west node at (0, 0). `OriginalOriginX/Y` still report its source coordinates in
  full double precision (Irish Grid values are tested). They are also set when a file is refused after its header was
  accepted.
- **An original origin of 0 is not a failure signal (R13).** `OriginalOriginX/Y` read 0 when they are unavailable: the
  input was too large or unreadable, the .asc header was refused, or a JSON import was refused. But 0 is also a valid
  coordinate, and ordinary in a local grid: a file with `XLLCENTER 0` and `YLLCENTER 0` imports successfully with both at
  0. Use `IsSuccess` to tell whether an import worked, and `Issues` to see why it did not.
- **Caps:** 32 MiB of input and 2048 × 2048 values, both checked before the sample array is allocated. A seekable
  stream that is too long is refused without reading. A stream of unknown or endless length is read in 64 KiB chunks
  and refused as soon as it passes the cap. If the declared grid cannot fit in the remaining bytes, it is refused before
  allocation.
- **NODATA is refused by default** (`NoDataRefused`); a recognised gap is never given a made-up default such as 0 m.
  `NoDataCellCount` is still reported on refusal, but a count of 0 does not prove that the file has no gaps: when a sample
  refuses the import, or the file ends early, only the gaps read so far are counted, and when the file is refused before its
  samples are read none are.
  With the opt-in `NoDataFill = NearestValid`, each gap takes the nearest original valid value within
  `MaxFillDistanceCells` (1–8, default 3, straight-line distance), and equally near values are averaged in a fixed
  order. On success `FilledNoDataCount` reports the count. If any gap is out of reach, the whole import is refused
  (`NoDataGapTooLarge`).
- **What counts as NODATA (Repair 3, R11).** The header value and every sample are read as double-precision numbers. The
  same rules apply to an explicit `NODATA_VALUE` and to the default −9999, and to every fill policy:

  | Sample | Result |
  |---|---|
  | Exactly equal to the NODATA value, however it is spelled (−9999.9 and −9999.90) | a gap, even if it was meant as a real height: refused, or filled on request |
  | Not equal, but the same number when both are rounded to single precision (−9999.9 and −9999.900390625) | the whole import is refused (`NoDataNearMatch`). The message gives both values, a likely cause and the safe recovery; the issue gives the line. Never filled |
  | Anything else beyond ±20,000 m (header −3.4e38, sample −3.40282347e38) | refused (`ElevationOutOfRange`) |
  | **Anything else within ±20,000 m** (header −9999, sample −9999.9) | **not detected: it becomes terrain** |

  The near-match rule is exactly single-precision rounding, with no wider tolerance. It reaches about 0.0005 m either
  side of −9999 and about 0.000004 m either side of 100.

  **A real height can be refused as a near-match (R12, R15).** Two different double-precision numbers can round to the same
  finite single-precision number. This needs a NODATA value next to one of the site's heights. How close is "next to"
  depends on the height:

  - Up to 16,384 m either side of 0, which includes all real ground, it needs decimals finer than a millimetre on at least
    one side, the header or the samples. With the header `NODATA_VALUE 123.45600128173828`, a real height of `123.456`
    refuses the import; with `NODATA_VALUE 100.000001`, a real height of `100.000` does. An exporter that keeps a
    single-precision NODATA value in the header but rounds the heights to the millimetre could write such a file. Heights
    written to the millimetre are therefore not always safe.
  - From there to the ±20,000 m limit, two different whole-millimetre values can match: 16384.001 and 16384.002 both round
    to 16384.001953125. No extra decimals are needed. Two different whole-centimetre values never match within ±20,000 m.

  Both statements were checked by rounding every whole-millimetre and whole-centimetre value from 0 to 20,000 m; negative
  values round the same way. Closest to 0, a NODATA value that is not 0 but is closer to 0 than about 7e-46 matches a true
  height of 0.

  What was tested (A-12, default options): every whole-millimetre height from −3.000 m to 499.999 m, against the default
  NODATA value and the header values −9999, −9999.0, −9999.9, −32768, 0, −1, 100, 123.456, 499.999,
  −3.4028234663852886e+38 and 1.70141e38. All were imported unchanged. A height equal to the NODATA value was left out,
  because it is an exact gap. In that range single-precision numbers are at most about 0.00003 m apart, so two different
  values cannot match when **both** are whole millimetres: a match there needs sub-millimetre precision on at least one
  side. The sweep itself says nothing about a header or sample with more decimals, or about heights outside that range.

  **What to do about NODATA:**

  - When exporting, choose a NODATA value well outside the site's heights, and have the header and the samples write it
    identically. A value inside the site's heights is unsafe even without a near-match: a real height equal to it is
    treated as a gap, and `NearestValid` would replace it.
  - After a `NoDataNearMatch`, **do not edit the header or the samples to make them match**, even when the reported sample
    is a real gap. The reader stops at the first near-match, and other samples with the same text can be real heights
    (R14). With the header above and rows `123.456 124` and `123.456 126`, only the first value may be a real gap. Writing
    123.456 in the header makes both of them gaps, and `NearestValid` then replaces the real south-west 123.456 m with 126 m.
  - Export again from the source instead, with a NODATA value well outside the site's heights, written identically in the
    header and the samples. This is right whether the sample was a gap or a real height, because the source knows which
    samples are gaps. The issue message now says the same.
  - Changing only the header line is not enough either when the file has real gaps: those samples keep the old value and,
    within ±20,000 m, would be read as heights.
  - Before asking for `NearestValid` after a `NoDataRefused`, check in the source that every counted sample is a real gap.

  **Check every real import.** Look up the NODATA value and number precision in the exporter's settings, and compare
  `Summarize().MinElevationM` and `MaxElevationM` with what the site should have. An undetected sentinel far from the site's
  heights shows as a lowest height near −9999, for example, or a highest height that is far too large. One that is a
  believable height, such as 0 near the coast, does not stand out there, so also compare the gaps with the source's own.
- **Options are validated before anything is read (Repair 1, R3).** Only `NearestValid` authorises filling. Any other
  number cast to `TerrainNoDataFill`, such as `(TerrainNoDataFill)42`, throws `ArgumentOutOfRangeException`, and so
  does a fill distance outside 1–8. Both are caller errors, not input problems, which is why they throw instead of
  returning an issue. Other public enums and options were checked for the same fault. `TerrainPreset` was
  already refused by `Generate` and now has tests. `TerrainImportIssueCode` is output only. Every numeric option
  (contour interval, `majorEvery`, steep threshold, generator parameters, cell size, stand size) was already
  range-checked.
- Input that the reader refuses comes back as structured `TerrainImportIssue`s (code, message, 1-based line, or 0 when
  no line is known), not as an exception. Exceptions from the caller's own stream are the limit described under
  [Remaining limits](#remaining-limits). Covered cases: malformed, duplicate, missing or unknown headers, overflowing
  counts, too few or too many values, non-numeric or non-finite values, elevations beyond ±20 km, near-matches of
  NODATA, cell size out of range, origin out of range, and read failures. Each of these has targeted tests with a
  known bad input and the expected issue code. Separately, 4,000 seeded random corruptions of a valid file were read with
  and without filling: none threw, some were accepted and some refused, and each result was either a grid without issues
  or issues without a grid. That test does not check whether each single outcome was the right one. NaN and infinity are
  refused
  however they are spelled. Among the samples, the common spellings give `NonFiniteValue`; rarer ones such as `1.#QNAN0`
  give `InvalidValue`, or `UnknownHeader` when the first value starts with a letter, such as `nan(ind)`. In a header
  they give `InvalidHeaderValue`. The decimal point is always `.`, whatever the machine's culture.
- **Numbers are read from their complete original text (Repair 2, R9).** Origins, cell size, NODATA and samples all go
  through one function; `NCOLS` and `NROWS` are read as whole numbers by another. Shortening to 40 characters happens
  only when a message quotes the input. The length of a number is limited only by the 32 MiB input cap. The .asc and
  JSON readers now use the same framework number parser.

## JSON interchange

`{"format":"ccf-terrain-grid-v1","originX":…,"originZ":…,"cellSizeM":…,"cols":…,"rows":…,"elevationsM":[…]}`.
Member names are case-sensitive. The parser refuses unknown, duplicate or missing members, comments, trailing commas,
extra content, wrong types, counts other than cols × rows, overflowing numbers and out-of-range values. The 32 MiB and
2048² caps apply. Doubles are written in the shortest round-trip form with the invariant culture, so a round trip is
bit-exact (tested with subnormals, 1/3, π and similar values). The engine's `StrictJson` was not reused: it has no
floating-point numbers by design, and the module must compile on its own. The parser is the framework's
`Utf8JsonReader` with equivalent strictness.

**Malformed text gives an issue, not an exception (Repair 1, R2).** `Utf8JsonReader` checks string contents only when a string is
decoded, and it reports bad text by throwing `InvalidOperationException`. The parser now checks two things, and each
gives a `MalformedJson` issue that names its cause. First, the whole input must be valid UTF-8 ("not valid UTF-8").
Second, decoding a string catches escapes such as a lone `\uD800` ("not valid text"). Eight targeted
inputs test both, with the expected cause. Separately, 4,000 seeded random corruptions, whose edits can insert both kinds
of bad text, were parsed from bytes and from a stream: none threw, both ways agreed on acceptance, some were accepted and
some refused, and each result was either a grid without issues or issues without a grid. That test does not check
independently whether a changed but valid document was read correctly; the round-trip and strict-parsing tests (J-01 to
J-03) check known documents.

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
- **Where a crossing lands on a node in this way,** segments can meet there. An open line then ends either on
  the grid boundary or at such a node: a junction, or the end of a level ridge crest. A level crest is drawn once as
  the line where the ground meets the level. This changes one earlier result: a short isolated crest at exactly the
  contour height used to give no line, while a full-width crest gave one. Both now give one line (test C-03). Isolated
  nodes on the level (a single peak, or the 4.25/4.3 checkerboard) are points, so they still draw nothing.
- Closed loops repeat their first point. Output order is fixed: by level, then open lines, then loops. Each line
  starts from the lowest-numbered free end, and at a junction continues to the lowest-numbered unused neighbour.
- **Refusals** (`ArgumentOutOfRangeException`, before any lines are built): interval < 0.01 m or non-finite,
  `majorEvery` below 1, more than
  2000 levels with nodes on both sides, or more than 4,000,000 crossings (`MaxCrossings`). Output never holds more
  than twice that many points, and usually about the same number. Flat or level grids return an empty list.
- **Cost (N1, wording corrected for N3).** Every call scans all N grid nodes, even when nothing is drawn, and the cells
  too when at least one level has nodes on both sides. The S segments found then cost
  O(S log S), because each level's segments and points are sorted to fix the output order.
  The old quadratic line-against-line comparison is gone. ±0.5 checkerboards at interval 1 on the cloud machine, median
  of three runs (Repair 1 measurements):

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
| R2 malformed JSON threw | `Utf8JsonReader.GetString()` throws on invalid UTF-8 and lone surrogate escapes | Up-front UTF-8 check plus a decoding guard; both refuse with a cause | R2: the reviewer's three inputs and five relatives, each with its cause. Also 4,000 JSON and 4,000 .asc random corruptions (with and without fill), checked for exceptions and result shape only |
| R3 undefined fill policy filled | Fill ran for anything other than `Refuse` | Options validated up front; only `NearestValid` fills | R3: values 42, −1, 2, int min/max, with and without NODATA, via text, bytes and an unreadable stream; bad fill distance; undefined presets |
| R4 contour spans drawn twice | Duplicates were checked only as whole lines, and crossings were identified by edge, not position | Position-based point identity, segment-level de-duplication, trail tracing | R4: reviewer's grid, 300 random integer grids. C-09 matches an independent reference on 250 random grids × 3 intervals |
| R5 decimal levels slipped past the cap | The budget divided and extraction multiplied | One comparison (`k × interval <= height`) shared by budget and extraction | R5: reviewer's 4² and 1500² cases, 200 random decimal grids against an independent count |
| R6 node query gave false bearing | `(x − origin) / cell` rounds at large origins | Cell located against actual node positions | R6: reviewer's grid and every node of seven grids up to the 1e8 m origin limit (height, gradient, slope, aspect exact). G-09 checks interpolation |
| R7 narrow valley lost its shape | No minimum resolution | Refusal with the largest cell size that works, for all shaped presets | R7: reviewer's case, a "no cell size" case, every shaped preset, normal small stands. D-07 checks that the advice works and that 0.1% coarser does not. D-09 checks valley shape for seven widths from 2 to 151 m, three lengths and three seeds |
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

The review branch of that round was left on the old commits.

## Repair 2

| Finding | Cause | Fix | Regression test (failed before, passes now) |
|---|---|---|---|
| R9 long header numbers refused | The header stored the shortened, message-safe copy of each value and parsed that | The header stores where the value is in the input. Numbers are parsed from the full token, and only messages use the short copy | "R9 every .asc header number…": the reviewer's two cases, then every header and NODATA at token lengths 38–100,000, plus digits, exponents and garbage after the old cutoff |
| R9 relative, found in this round: extreme exponents silently misread | .NET 8 `double.TryParse` replaces an exponent above about 1000 with 9999. A 3 followed by 10,000 zeros and `e-10000` was imported as 30, and `0.` + 10,000 zeros + `3e10001` as 0.03 | `Utf8Parser`, which the JSON reader already used | "R9 relatives…" |
| R9 relative: NUL bytes after a sample accepted | The same method ignores trailing NUL bytes, so `9\0` was read as 9 | The whole token must be used. Counts must be digits only | "R9 relatives…" |
| R10 stand edge outside the grid | `ceil(size / cell − 1e-9)` could drop a real remainder, and the last node `n × cell` can round to just below the size | The division is only a first guess. The product that places the last node decides, and one more cell is added when it falls short. Spacing, node positions and `IsInsideBounds` are unchanged | "R10 … CreateFlat at many origins", "R10 … every preset" |
| R10 relative: "no cell size works" could be untrue | The resolution rules had a 1e-9 tolerance that the advice text did not know about: a 1.9999999999 m wide valley was told that nothing works, but 0.5 m was accepted | Tolerance removed. Every limit is a size divided by 4, which double precision does exactly, so the tolerance served no purpose | "R10 at the 2048-node limit…" |
| N3 contour cost overstated | Wording | Corrected in `TerrainContours` and above | — |

**Why no origin parameter is needed.** The rule compares `n × cell` with the size. Adding the same origin to both sides
and rounding cannot reverse that order, so covering the size covers `origin + size` at every origin.

**The 2048-node limit.** A stand that would need a 2049th node because of rounding is refused with the usual "needs
more than 2048 nodes" message, never returned one step short. For example 2047 cells of 0.7 m cover 1432.8999999999999 m,
so a stand of 1432.9 m is refused at 0.7 m. Preset advice uses the same rule, so an advised size always works.

**No golden hash changed.** All pinned preset hashes use sizes that divide exactly (120 × 80 m at 2.5 m), which keep their node
counts. Content does change for the sizes R10 is about: a stand such as 12.3 m at 4.1 m now has one more column or row.

**Proof that the new tests failed before.** The same `RegressionTests.cs` was compiled against the module as it was at
`6ba60c5cc2df8cb038a278468e80276e7ffb9fec`: 56/61 passed, and exactly the five new tests failed, each on the case named
above. Against the repaired module 61/61 pass.

**Mutation proofs (repaired code).** Each mutation was applied to a scratch copy on the cloud machine, built and run:

| Mutation | Caught by |
|---|---|
| Extra cell not added when the last node falls short | R10 CreateFlat |
| One cell always added | G-01, G-02, G-03, D-02 (golden), D-06, D-08, S-03, R10 (3) |
| Node limit off by one | G-02, D-08, R10 limit |
| `IsInsideBounds` loosened by 1e-9 m | G-06, R10 (3) |
| 1e-9 resolution tolerance restored | R10 limit |
| Header value cut to 40 characters before parsing | R9 (2) |
| `double.TryParse` restored | R9 (2) |
| Number accepted when only part of the token is used | A-09, A-10, R9 (2) |
| Digits-only test on counts removed | R9 relatives |

**Relatives looked for (cloud machine, disposable probes).**

- *Text to number:* 60,000 random decimals up to 1,200 digits, including exact midpoints between two doubles, checked
  against exact integer arithmetic through .asc samples, .asc headers, JSON elevations and JSON origins: 0 wrong (before
  the repair: headers over 40 characters refused). The new and old number parsers were also compared on 5.4 million short
  spellings. They differ only for NUL bytes and trailing spaces, and spaces never reach the parser.
- *Limits:* cell size, origin, elevation and NODATA were tried exactly at each limit and one floating-point step either
  side, through `Create`, `CreateFlat`, .asc and JSON. All agree. (A sample one step from NODATA was a height then; since
  Repair 3 it refuses the import whenever the two are the same number in single precision.)
- *Agreement:* 4,000 random grids with decimal cell sizes and coordinates, some near ±1e8 m, read as corner, centre and
  recentred .asc and as JSON (43 million checks). Bounds, node positions, queries, snapshot and contours agreed. The
  one difference is described under remaining limits (contours of a recentred copy).

## Repair 3

The owner approved this one small extra repair after the third review.

| Finding | Cause | Fix | Regression test (failed before, passes now) |
|---|---|---|---|
| R11 mismatched NODATA values became terrain, although this handoff said they were refused | A sample is a gap only when it equals the NODATA value exactly. A value rounded differently by the exporter was an ordinary number, and was refused only when beyond ±20,000 m | A sample that is not equal, but is the same number in single precision, refuses the import with the new `NoDataNearMatch` issue. It is checked before the elevation range, so −3.4028234663852886e38 against −3.40282347e38 gets the clearer message too. What is still not detected is now stated [above](#asc-import) and in the API documentation | "R11 a sample that only almost equals NODATA…", "R11 the near-match rule is exactly single-precision rounding…" |
| N4 "drains one way" promised too much | Wording. The seeded noise leaves dips in the valley floor: in a probe of 300 seeds at 80 × 200 m, all 300 had one | Wording corrected here, in `TerrainGenerator` and in the test names. The generator is unchanged | — |

**The rule in one line.** Refuse when `sample != nodata`, `(float)sample == (float)nodata` and that single-precision value
is finite. Numbers too large for single precision all round to infinity, which is not a number they share, so they stay
`ElevationOutOfRange` (or `NonFiniteValue` when they do not even fit a double).

**Test design.** The second R11 test computes the exact midpoints between neighbouring single-precision numbers and
tries the doubles on and one step either side of them, for 16 NODATA values on both sides of zero. A-12 checks that
files with whole-millimetre heights import bit for bit (the exact range and NODATA values are [above](#asc-import)),
that respelled exact gaps still work, and that the undetected case behaves as documented; it passes before and after the
repair, as intended.

**Proof that the new tests failed before.** The same test files were compiled against the module as it was at
`c8e533268b346ca30153f44e8ee7ed7c1ae584f6`: 62/64 passed, and exactly the two R11 tests failed, the first on the reviewer's
own file. Against the repaired module 64/64 pass. No golden hash changed.

**Mutation proofs (repaired code, cloud machine).** Each was applied to a scratch copy, built and run:

| Mutation | Caught by |
|---|---|
| Near-match check removed | R11 (2) |
| Check moved after the elevation range check | R11 (2) |
| Check skipped when filling was requested | R11 (2) |
| Near-match treated as a gap | R11 (2) |
| Rule widened to "within 0.001" as well | A-12, R11 rule |
| Finite-value condition removed | R11 near-match |

**Other statements corrected in this round** after re-reading this document against the code:

- H-03 was said to check "any file"; it checks `.cs` files under `src`. It also has nothing to check on the cloud machine,
  where only the terrain folders are copied (see [Tests and gates](#tests-and-gates)).
- "Any NaN/Infinity spelling" was said to be reported as non-finite. All are refused, but rarer ones under another code.
- The 45 km height-limit example only gives the height message without gullies.
- A contour call on a level grid scans the nodes, not the cells.
- The nodes-per-wavelength rules cover the main wavelength of a shape, not its finer octaves.
- `OriginalOriginX/Y` were said to be reported always; they are not available when the header was refused. (That correction
  was itself misleading; see R13 under [Review 4](#review-4-handoff-wording-only).)
- "All pinned hashes" meant the preset hashes.

## Review 4 (handoff wording only)

The fourth independent review read commit `e89b6f077a5347d2df2aeb748f0b0d21593ad619`. It found no product defect that needs a
code change and confirmed the earlier fixes, but returned NEEDS CHANGES for two misleading statements in this handoff. The
owner approved one more round limited to this document. **No code or test changed, and nothing was built or run again for
this round.** The corrected wording was checked by reading the source and tests. The fifth review
then found that the R12 wording still claimed too much (R15).

| Finding | What the handoff said | Now |
|---|---|---|
| R12 | Millimetre heights are not affected by the near-match rule, and a false refusal needs heights with more decimals than the NODATA value | Either the header or the samples can carry the extra decimals. The exact tested range, examples and safe steps are [above](#asc-import). (Corrected again by R15: above 16,384 m no extra decimals are needed) |
| R13 | `OriginalOriginX/Y` are 0 only when the header itself was refused | 0 means unavailable or a genuine 0. Use `IsSuccess` and `Issues` |
| N5 | The millimetre sweep runs to 500 m | It stops at 499.999 m. The test is unchanged |

As its own evidence, the reviewer reported 64/64 terrain checks on the cloud machine, a separate probe of 138,148 assertions,
and that removing the near-match refusal from filling fails exactly the two R11 tests. The reviewer did not rerun the
two laptop gates, compare save files, or test a measured DTM.

**Other statements corrected in this round** after re-reading this document against the code:

- `NoDataCellCount` was said to be reported on refusal without saying that it can be partial, or 0.
- NODATA was said to be "never turned into 0 m". A gap filled on request can take a neighbour's genuine 0 m.
- An undetected sentinel was said to show up in the lowest or highest height. One that is a believable height does not.
- "Every bad input returns issues" did not allow for undetected sentinels or for exceptions from the caller's stream, and
  read as if all 4,000 corrupted files were refused.
- `1.#QNAN0` as the first value gives `InvalidValue`; only a first value that starts with a letter gives `UnknownHeader`.
- "One function" reads every real number, but not the whole-number counts `NCOLS` and `NROWS`.
- Non-finite coordinates throw from the queries, but `IsInsideBounds` returns false.
- A preset was said never to return a grid that has lost its shape. The rules cover cell size only, not small stands.
- The default cell size meets every resolution rule, but the 2048-node limit still applies.
- D-09 checks a set of valley sizes, not every accepted size.
- A sample one step from NODATA is refused only when both are the same number in single precision.
- Smaller wording: rounding in plane gradients, `null` aspect at slope 0, and trigonometry "once per call".

## Review 5 (messages, comments and wording)

The fifth independent review read commit `8d224e60b30b122ff97db89660d75a7de66a214f` and returned NEEDS CHANGES for R14 and R15,
with six notes. This round changes only comments, the text of messages, tests and this document. It has not been reviewed yet.

| Finding | What was wrong | Now |
|---|---|---|
| R14 | The `NoDataNearMatch` message offered to make the header equal to the sample, which can turn a real height into a gap that `NearestValid` replaces | It says not to edit the file, and to export again with a NODATA value well outside the site's heights. New test "R14 …" replays the reviewer's file, shows the loss and the safe recovery, and fails if the message suggests editing again |
| R15 | This document said that a near-match needs extra decimals | True up to 16,384 m, not above. Corrected [above](#asc-import) with the reviewer's example, checked numerically |
| N6 | API comments did not say when the original coordinates are unavailable or the NODATA count is partial | Documented on `TerrainImportResult`, with `IsSuccess` and `Issues` as the way to tell |
| N7 | A-12 comment said the sweep runs to 500 m | 499.999 m, in the comment and the test name |
| N8 | D-09 name said "every accepted size" | "the sampled sizes", with their number |
| N9 | Comment said the trigonometry runs once per call | It runs outside the loop over the nodes, sine and cosine twice with gullies |
| N10 | Aspect accuracy promised without "where defined" | Qualified in the table above and in `TerrainGenerator`, also for nearly level slopes |
| N11 | The corruption tests were described as if every outcome had been checked | What they check, and what the targeted tests check, is now stated separately |

**Proof that behaviour is unchanged (cloud machine).**

- *Source:* the module at `8d224e60b30b122ff97db89660d75a7de66a214f` and at this round's code commit
  `11185340d722b0b70fc9ecd4e621f76f272e9ef2` were compared token by token with the C# compiler's own parser, which leaves comments
  out. All nine files have the same tokens except the text of nine strings, all of them messages.
- *Outcome:* both versions ran the same 800,000 seeded imports (.asc under three option sets, and JSON; about 138,000
  accepted) and the same 1,280 preset requests (653 generated, 627 refused). Success, issue codes, lines, counts, original
  coordinates, grid hashes, summaries, plane fits and the contours of the smaller grids were identical.

**Proof that the new check works.** The new test files against the previous module: 63/65 pass. The new R14 check fails, and
so does the first R11 check, which reads the message text. With the old advice added back to the new message, only R14 fails
(64/65).

**Other statements corrected in this round** after re-reading this document, every message and every API comment:

- The `NoDataRefused` message mentioned filling without saying to check the gaps first. It now does.
- The mixed-origin message said to "use either" pair. Renaming a header by hand moves the ground by half a cell, so it now
  asks for a new export.
- The `NCOLS`/`NROWS` message asked for "a whole number that fits in 32 bits" while refusing −3, and the JSON `cols`/`rows`
  message asked for "a whole number" while refusing 2.0 and numbers that are too large. Both now give the actual rule.
- `TerrainElevationGrid` range messages did not say that their index counts from 0.
- The height-limit message advised a "shorter" stand; with an east or west aspect it is the width that matters.
- `ValidateShape` was said to be shared by the importers. They make the same checks themselves.
- The coverage rule was described as the fewest cells whose computed last node reaches the edge. It is the smallest `n` with
  `n × cell >= size`; far from the origin rounding can make one cell fewer look enough (1.8 m at 0.6 m, origin 1e8 m).
- Comments said that all queries throw on non-finite coordinates (`IsInsideBounds` returns false), that plane gradients are
  exact without mentioning rounding, and that every wavy feature has a node rule (the valley's noise has none).
- `Random` was said to have a changed sequence. The point is that its sequence is not a stable contract.
- A contour line can also end at a node that a crossing is too close to tell from, not only at one exactly on the level.
- Test C-10 was named as proof of linear cost. It is a time check on four sizes.

## Tests and gates

| Gate | Machine | Result |
|---|---|---|
| Terrain suite build, Release, `-nodeReuse:false -p:UseSharedCompilation=false`, on the Review 5 code commit | cloud, SDK 8.0.133 | 0 warnings, 0 errors |
| Terrain suite `tests/Core/Terrain`, on the Review 5 code commit | cloud | **65/65 passed**, 8 suites, about 4 s |
| Regression file against the source before Repair 1 | cloud | R1–R7: 0/7 (Repair 1 run) |
| Regression file against the source before Repair 2 | cloud | the 7 older checks pass, the 5 new ones fail (Repair 2 run) |
| All suites against the source before Repair 3 | cloud | 62/64: only the two R11 checks fail (Repair 3 run) |
| All suites against the source before Review 5 | cloud | 63/65: only R14 and the first R11 check (message text) fail |
| Random probe: 960 grids at four origins incl. 1e8 m, 2.6 M lines (Repair 1) | cloud | 0 off-level points, repeated points or duplicate segments; 25,200 node queries exact |
| `dotnet build src/Core/SitkaP1.Core.csproj -c Release`, on the Review 5 code commit | laptop (needs `.p0ref`) | 0 warnings, 0 errors |
| `tests/Core.Tests`, on the Review 5 code commit | laptop (needs `.p0ref`) | **538/538 passed**, 0 failed |

The laptop gates need the git-ignored `.p0ref` reference, which exists only on the laptop; its SHA-256 matched the expected
`9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. They ran once, on the code commit; the commit after it changes
only this document. No code outside `src/Core/Terrain` and `tests/Core/Terrain` changed. H-03 needs the whole `src` folder to
mean anything, so on the cloud copy it passes without checking anything. For Repair 3, and again this round, a Git search of
the whole repository on the laptop found the module's namespace and grid type named only in its own two folders and this
document.

Terrain suites: grid 9, generator 9, asc 12, dto 3, contours 10, snapshot 3, hygiene 4, regression 15. The runner exits
non-zero on any failure, and also when zero checks ran (exit 2). Earlier mutation proofs (row order, aspect sign,
NODATA refusal, saddle rule, −0.0) were not rerun; the code they cover has not changed.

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
- Contour lines can meet at junctions, at nodes on a level. Renderers should not assume that every open line
  reaches the grid boundary.
- The valley is centred on the grid, which can overhang the stand by under one cell. The stand's own middle is still
  lower than its edges (tested), but the valley line is not exactly at the stand's centre.
- At the extreme origin limit (1e8 m) coordinates resolve to about 1.5e-8 m, so contour points are on their level only
  to about that precision times the slope.
- **Contours of a recentred copy.** When a height is almost, but not exactly, on a level (0.3 against 3 × 0.1), the
  crossing is extremely close to a node. At national coordinates it can be too close to tell apart and becomes the node.
  At a (0, 0) origin it stays a separate point. The two copies can then differ by a point or a very short line. Each
  is correct for its own coordinates, and with heights clear of the levels the two were identical in every case tried.
- **Overhang.** A decimal size that rounds short (12.3 m at 4.1 m) overhangs the stand by about one whole cell, and the
  valley line of such a grid sits up to half a cell from the stand's centre.
- **Counts must be plain digits.** `NCOLS 2.0` or `+2` is refused, in keeping with a strict reader.
- **A different NODATA value within ±20,000 m becomes ground.** The reader refuses a sentinel that differs from the header
  only by single-precision rounding, or that lies beyond ±20,000 m. Any other mismatch, such as header −9999 with
  samples −9999.9, cannot be told from a height and is imported as one. Check the exporter's settings, the imported lowest
  and highest heights, and the source's own gaps (see [.asc import](#asc-import)).
- **A NODATA value among the site's heights is unsafe.** A real height equal to it is treated as a gap, and one that matches
  it in single precision refuses the import, even when the heights are whole millimetres (R12, R15).
- **The synthetic valley is not a drainage channel.** Its floor is lower at the south end but can have local dips.
  Drainage work must handle them.
- JSON issue messages quote an unknown member name in full, so a hostile file can produce a long message (bounded by the
  32 MiB cap).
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
