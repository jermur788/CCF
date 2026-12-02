# Independent Delta Re-Review — Corridor & Extraction Rack Engine (Part 1, Repair of F-001..F-007)

- **Reviewer identity:** Gemini 4 Neon (thought level: high)
- **Distinct-provider statement:** Independent reviewer (Google Gemini 4 Neon) running in a fresh session and separate thread with no shared authorship with the Primary Builder (Anthropic Claude Opus 5.5). All build, test, red-before, git, adjudication, and regression checks below were reproduced directly by the reviewer without trusting builder or coordinator claims.
- **Date:** 2026-12-02
- **Review branch:** `review/multi-2d-corridor-extraction-racks-engine-20261202-v1-r2`
- **Repaired candidate SHA:** `9c76fb273e3fb97e9b74501f6f3a5fe810b02e10` (`fix(2d-sim): corridor engine review repairs F-001..F-007`)
- **Previous reviewed candidate SHA:** `ac9f45a87213080ef3ce564db285b17057374ed6` (returned `NEEDS CHANGES` in `origin/review/multi-2d-corridor-extraction-racks-engine-20261202-v1:Docs/Handoffs/MultiRack-Simulation-20261202/corridor-extraction-racks/INDEPENDENT-REVIEW.md` @ `f1c398c5f7a79798fb314456d619c31ec14665b5`)
- **Pinned base SHA:** `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901` (verified merge-base with `HEAD`)
- **Canonical `origin/main`:** `bdeb6a324acaf4129c10fb0846faac8b64974360` (verified unchanged)

---

## 1. Canonical Verdict

INTEGRATION DECISION: APPROVED

- **CRITICAL:** 0
- **MAJOR:** 0
- **MINOR:** 0
- **NIT:** 2 (`N-001`, `N-002` — non-blocking documentation/geometric-nuance notes)

All seven prior findings (`F-001`–`F-007`) are resolved cleanly and verified by independent before/after reproduction, red-before execution against `ac9f45a8`, adversarial regression hunting, and clean G1–G5 gates on pinned .NET SDK `8.0.134`. Zero regressions were found in the repaired clipping-extension, interval-merge, spacing-adjacency, validation, or preview paths, and zero existing tests were weakened or deleted. **The repaired candidate `9c76fb273e3fb97e9b74501f6f3a5fe810b02e10` is fit for a Part 2 integrator to pick up** (and clean to merge onto `integration/2d-sim`, with standard post-merge G1–G3 verification).

---

## 2. Independent Reproduction of Findings F-001..F-007 (Before vs After)

An independent harness outside the repository (`/tmp/corr-r2-repro.*`, deleted after execution) compiled and ran all eleven reviewer fixtures directly against `git archive ac9f45a8` (BEFORE) and `git archive 9c76fb27` (AFTER):

| Finding | Fixture | Observed BEFORE (`ac9f45a8`) | Observed AFTER (`9c76fb27`) | Status |
|---|---|---|---|---|
| **F-001a** | `Rectangle(90, 60)`, `EdgeOffsetM = 0` | `ER-001`: `(0,-6)–(0,66)`, `LengthM = 72`, `Clipped = 60` | `ER-001`: `(0,0)–(0,60)`, `LengthM = 60`, `Clipped = 60`, `Excluded = 1080` | **FIXED** |
| **F-001b** | `ConcaveU()` at `x = 20`, `SpacingM = 20` | `ER-001`: `(20,0)–(20,46)`, `LengthM = 46` | `ER-001`: `(20,0)–(20,40)`, `LengthM = 40` | **FIXED** |
| **F-001c** | Stepped polygon `(0,0),(40,0),(40,60),(21,60),(21,22),(30,22),(30,10),(20,10),(20,20),(0,20)` at `x = 20` | `ER-001`: `(20,0)–(20,26)`, `FootprintWithinM2 = 64`, `IsInsideUnplantedRack(21.5, 24.0, 0.0) = True` | `ER-001`: `(20,0)–(20,20)`, `FootprintWithinM2 = 60`, `IsInsideUnplantedRack(21.5, 24.0, 0.0) = False` | **FIXED** |
| **F-001d** | Overhang with 4 m gap `z = 20..24` on `x = 20` | `1` merged rack: `ER-001:(20,-6)–(20,48)` | `2` racks: `ER-001:(20,0)–(20,20); ER-002:(20,24)–(20,48)` | **FIXED** |
| **F-002a** | 4 parallel racks at `x = 10, 28, 58, 76` (gaps `18 / 30 / 18 m`) | `2` pairs: `ER-001-ER-002:18`, `ER-003-ER-004:18` (30 m gap hidden) | `3` pairs: `ER-001-ER-002:18:WithinRecommendedBand`, `ER-002-ER-003:30:AboveRecommendedBand`, `ER-003-ER-004:18:WithinRecommendedBand` | **FIXED** |
| **F-002b** | Uniform 4-rack `AddParallelSet(P(60,100), deg, 18.0, 4)` in `200×200 m` square across `deg = 0..89` | `28/90` angles missing middle pair (first failure at `4°`) | `0/90` bad angles; exactly 3 pairs (`ER-001-ER-002`, `ER-002-ER-003`, `ER-003-ER-004`) at all 90 angles | **FIXED** |
| **F-003** | `ContainsPoint(NaN, NaN)`, `ContainsPoint(NaN, 0)`, `Classify(NaN / +Inf / -Inf)` | `Contains(NaN,NaN) = True`, `Contains(NaN,0) = True`, `Classify(NaN) = WithinRecommendedBand`, `Classify(+Inf) = Above`, `Classify(-Inf) = Below` | `Contains(NaN,NaN) = False`, `Contains(NaN,0) = False`, `Boundary.Contains(NaN,NaN) = False`; `Classify(NaN / +Inf / -Inf)` each throw `ArgumentOutOfRangeException` | **FIXED** |
| **F-004** | Shared-edge stem `S1` at `(22, 30)` executed via `ER-001` before snapshot refresh | `ER-001: []`, `ER-002: [S1]` | `ER-001: []`, `ER-002: []` | **FIXED** |
| **F-005** | Piece `[0, 1]` then piece `[2, 40]` with 3.2 m oblique mouth on `x = 10` | `1` rack starting at `(10, 0)` (truncated `[-1.2, 0]`) | `1` rack starting at `(10, -1.1999999999999997)` (exact `-1.2` within `1e-9`), ending at `(10, 40)` | **FIXED** |
| **F-006** | `ConfirmPlan(-5)` on empty plan; `ClipCentreline` / `ClippedLengthM` / `FootprintWithinM2(null!)` | `ConfirmPlan(-5)` returned `Succeeded = True`; all three null calls threw `NullReferenceException` | `ConfirmPlan(-5)` throws `ArgumentOutOfRangeException`; all three null calls throw `ArgumentNullException` | **FIXED** |
| **F-007** | Folded-back boundary edges, Mode A `SpacingM == WidthM` (4.0), `spec.md` §4.3 mitre-corner caveat | Coverage gap & missing spec caveat (`fold = SelfIntersecting`, `Spacing4Error = None`, 22 racks, `5280 m²`) | Covered by `F-007a` and `F-007b` in `ReviewRepairTests.cs:262-281`; `spec.md` §4.3 line 71 explicitly documents outer mitre-corner protrusion (`halfWidth / cos(turn / 2)`, `halfWidth × √2` at 90°) | **FIXED** |

### Independent verification of the author's "red-before" claim
Checked in a deleted throwaway directory (`/tmp/corr-r2-redbefore.*`) combining `git archive ac9f45a8` of `src/Core/Corridors`, `Directory.Build.props`, and `global.json` with the repaired test files (`DomainTests.cs`, `ReviewRepairTests.cs`, `TestRunner.cs`):
- Build: exit `0` (`0 Warning(s)`, `0 Error(s)`).
- Run: exit **`1`**, `SUITE s12-review-repairs: 2/15 passed, 13 failed`, `TOTAL: 62/75 passed, 13 failed`, `CORRIDORS-SUMMARY checks=75 passed=62 failed=13 suites=12 fingerprint=0fa9079a1b5ec936`.
- Exactly the 13 defect checks (`F-001a`–`d`, `F-002a`–`c`, `F-003a`–`b`, `F-004`, `F-005`, `F-006a`–`b`) failed with the original symptoms; only coverage checks `F-007a` and `F-007b` passed. Author's red-before claim is **verified**.

---

## 3. Explicit Adjudications (Sections 4.1–4.4)

### 4.1 The fingerprint did not change (`0fa9079a1b5ec936`)
- **Decision: (a) ACCEPTABLE.**
- **Argument:**
  1. **Purpose of the fingerprint:** `TestFixtures.cs:122-126` and `spec.md` §13 AC-11 define `DeterminismFingerprint()` strictly as a fixed-sample **determinism sentinel** ("Canonical text of representative engine outputs ... Printed in the summary line so two process runs can be compared byte-for-byte"), not as a behavioural coverage hash.
  2. **Why it did not move (independently verified):** Its five inputs are `Rectangle(90, 60)` at default offset (`x = 9..81`, perpendicular interior exits), `ConcaveU` at `90°` (`z = 13, 31`, perpendicular interior exits), `Rectangle(60, 60)` at `45°` (oblique interior exits), `ConcaveU` at `30°`, and `ThreeRackDraftPlan` moved `+3 m` (`x = 13, 28, 46` — three parallel racks where single-nearest-neighbour and relative-neighbourhood produce the identical two pairs `15 m` and `18 m`). None of those five already-valid baseline scenarios hits any repaired code path.
  3. **Non-regression value and G3 satisfaction:** Keeping the baseline 5-scenario hash at `0fa9079a1b5ec936` provides positive confirmation that the repair introduced zero drift on valid baseline layouts (including oblique `45°` and `30°` concave stands). Meanwhile, G3 compares the **entire** 90-line stdout byte-for-byte across two separate processes (`cmp -s`), whose SHA-256 *did* change from `4e4c8952...77d7` to `60a3f864050381d335ceeb8478bd0a2ca30a62472054097ea9951f4b79d13082`, and behavioural correctness is enforced by the 15 named `s12-review-repairs` checks (13 of which independently failed on `ac9f45a8` with exit `1`).
  4. **Scope discipline:** Altering `DeterminismFingerprint()`'s inputs during a bounded repair pass would have broken continuity with the R1 baseline without being requested. If desired in Part 2, adding a 4-rack spacing case and an edge-aligned/vertex-exit Year-0 case to the determinism sample is a reasonable optional follow-up, not a Part 1 measurement-integrity defect.

### 4.2 F-001 forward-outward half-edge requirement and convex-corner exits
- **Decision: CORRECT GEOMETRIC CONSEQUENCE (neither an unnecessary scope expansion nor a defect).**
- **Evidence & geometric analysis:**
  - `Year0RackLayoutGenerator.HalfEdgeExtension` (`Year0RackLayoutGenerator.cs:345-354`) splits each incident boundary edge into its outward-leaving half-edge(s) and requires `across > ParallelSinTolerance && forward > 0.0`.
  - **Symmetric convex corner exit (diamond `(20,0),(40,20),(20,40),(0,20)` along `x = 20`):** Both incident half-edges at `(20, 40)` point backward (`forward < 0`), so the entire polygon locally lies behind `z <= 40`. Repaired result: `(20,0)–(20,40)`, `LengthM = 40 == ClippedLengthM`, `FootprintWithinM2 = 152 m²` — **exact match to analytic integral `∫_{-2}^{2}(40 - 2|u|)du = 152` (`diff = 0`)**. No planted wedge can exist because no woodland exists beyond `z = 40`.
  - **Asymmetric convex corner exit (`(0,0),(30,0),(30,30),(10,20),(0,10)` along `x = 10`):** At vertex `(10, 20)`, one incident edge runs backward-left to `(0, 10)` (`forward < 0`) while the other runs forward-right to `(30, 30)` (`forward > 0`, `forward / across = 0.5`). Repaired result: extends to `(10, 21)` (`+1.0 m`), `FootprintWithinM2 = 79 m²` — **exact match to analytic integral `38 + 41 = 79` (`diff = 0`)**, and `IsInsideUnplantedRack(11.8, 20.5, 0) = True`. No planted wedge forms! *(Note: `BUILDER-RESULT.md` item 1 slightly over-generalised when stating "a rack that exits exactly through a convex corner is no longer extended at all"; in reality the code correctly distinguishes local-extremum convex corners from asymmetric forward-sloping convex corners.)*
  - **Concave (reflex) V-notch exit (`(0,0),(40,0),(40,40),(20,20),(0,40)` along `x = 20`):** Both incident half-edges run forward at 45°, extending the rack to `(20, 22)`. `FootprintWithinM2 = 84 m²` (**exact analytic `diff = 0`**); the exterior notch `(20, 21)` returns `IsInsideUnplantedRack = False` while the woodland shoulder `(21.5, 21.0)` returns `True` (no planted wedge left on the shoulders).

### 4.3 Oblique ends still extend past the boundary
- **Decision: CONSISTENT WITH ORIGINAL F-001 AND `spec.md` §7; NO OUTSIDE-STAND PREDICATE LEAK.**
- **Analysis:**
  1. **Reconciling wording with R1 `INDEPENDENT-REVIEW.md`:** The sentence *"Rack footprint and LengthM must never exceed the clipped boundary extent"* did **not** appear in R1 `INDEPENDENT-REVIEW.md`. On the contrary, R1 Table 5 #6 explicitly judged the oblique-mouth extension *"Sound intent, DEFECTIVE implementation (`F-001`, `F-005`)"*, and F-001 asked to ignore parallel edges and only measure crossing edges that bound the exit. Retaining `LengthM = ClippedLengthM + 4 m` on the 45° square is faithful to R1 F-001 and `spec.md` §7.
  2. **Critical predicate check outside the boundary:** Probed `Rectangle(60, 60)` at `45°` along `ER-001`'s extended end at `+1e-6 m`, `+1e-4 m`, `+0.01 m`, `+0.5 m`, `+1.5 m`, and `+1.999 m` beyond `clipEnd` (`(12.727922..., 60.0)`):
     - `boundary.Contains(p)` = **`False`** at every point.
     - `rec.Geometry.ContainsPoint(p)` = `True` (as documented: `CorridorGeometry.ContainsPoint` tests the unclipped strip, `spec.md` §4.2).
     - `IsInsideUnplantedRack(x, z, 0.0)` = **`False`** at every point.
     - `IsInsideUnplantedRack(x, z, 0.5)` = **`False`** at every point.
     Because `Year0RackLayoutResult.IsInsideUnplantedRack` (`Year0RackLayoutGenerator.cs:100`) rejects any point where `!boundary.Contains(p)` before checking racks, **the planting-exclusion predicate can never claim ground outside the woodland boundary**.
  3. **Exact invariant and spec alignment:**
     - `IsInsideUnplantedRack(x, z, margin)` is **strictly false** for all points outside `boundary` (satisfied by code `:100`, stated in `spec.md` §7).
     - `FootprintWithinM2(boundary)` and `ExcludedGroundM2` are **strictly clipped** to `boundary` (satisfied by Sutherland–Hodgman clipping, stated in `spec.md` §4.2 & §7).
     - `LengthM == ClippedLengthM(boundary)` holds for perpendicular, edge-aligned, and local-extremum convex-corner exits (satisfied by repaired `MouthExtension`, stated in `spec.md` §7).
     - Oblique crossings extend the stored `CorridorGeometry` centreline by `min(3 × halfWidth, halfWidth × |cot φ|)` so the flat-ended strip covers the oblique mouth without leaving a planted wedge (satisfied by code, explicitly stated in `spec.md` §7).
  4. **Non-blocking concave-gully & margin-wedge nuances (`N-001`):**
     - Probed a concave polygon (`4.3-concave-oblique`) where Lobe A exits obliquely at 45° (`(20, 20) -> (20, 22)`) opposite a separate woodland Lobe B only `1.0 m` away (`x in [21, 40], z in [21.5, 50]`): the extended flat-ended strip bridges the narrow gully and spills `0.5 m²` into Lobe B (`FootprintWithinM2 = 63.625` vs Lobe A's `63.125`, and `IsInsideUnplantedRack(21.5, 21.75, 0) = True`). Notably, area and predicate **still agree** with each other and with the `CorridorGeometry` definition; this is an inherent geometric consequence of the flat-ended strip + oblique extension simplification (just as F-005 merges pieces across a narrow gap).
     - Similarly, on the 45° square with `clearanceMarginM = 0.5`, a point inside the woodland at `across = 2.285 m`, `along = 22.215 m > LengthM = 22 m` returns `False` because the mouth extension accounts for `halfWidth`, not `halfWidth + clearanceMarginM` (already noted in R1 Table 5 #6 and matching `spec.md` §7's "between a rack's two ends" wording).
     - Neither is a regression or blocker; recorded as `N-001` (NIT) for Part 2 awareness / future spec precision.

### 4.4 Parallel-edge tolerance `1e-9` instead of `1e-12`
- **Decision: SAFE in practice (with a minor prose/doc nit `N-002`).**
- **Probed evidence:**
  - Tested clean crossings of a 200 m boundary edge tilted by `slope = 1e-12, 1e-10, 5e-10, 1e-9, 2e-9, 1e-6, 1e-3, 0.1` rad against a north-south rack at `x = 20`:
    - `slope = 1e-12`: edge stays within `GeometryEpsilonM = 1e-9 m` for all 100 m -> `ClipPolyline` keeps the whole `210 m` (`ext = 0`, `foot = 440`).
    - `slope = 1e-10` and `5e-10`: `ClipPolyline` exits at `z = 110`, and `HalfEdgeExtension` classifies `across <= 1e-9` as parallel -> `ext = 0` (`endZ = 110`, `foot = 240`).
    - `slope = 1e-9` and `2e-9`: `ClipPolyline` exits at `z = 110`, and `HalfEdgeExtension` fires the cap -> `ext = 6` (`endZ = 116`, `foot = 252`).
  - **Correction to author's prose (`BUILDER-RESULT.md` item 3):** The author wrote *"A genuinely crossing edge at about 1e-9 rad would demand an extension at the 6 m cap anyway, so treating it as parallel changes nothing a player could see."* That reasoning is inverted: treating it as parallel yields **`0 m`**, not `6 m`, creating a `6 m` (`12 m²`) step at `1e-9 rad` (just as `1e-12` creates the same step at `1e-12 rad`).
  - **Why `1e-9` is nevertheless SAFE:**
    1. An edge `1e-10 rad` (`0.0000000057°`) off parallel shifts laterally by `10 nm` over `100 m` (or `1 µm` over `10 km`); no real woodland boundary has a genuinely intended oblique mouth at `<= 1e-9 rad` (the `6 m` cap itself engages at `atan(1/3) ≈ 18.4° ≈ 0.32 rad`, 320 million× larger).
    2. Even with `1e-12`, capping at `6 m` on a `100 m` grazing edge still leaves `94 m` unextended (`252` vs `440 m²`).
    3. On rotated `90 × 60` rectangles across all 90 integer angles at `EdgeOffsetM = 0`: exact IEEE-754 rotated rings produced **`0/90` failures** (`maxLenDiff = 3.55e-14`), and 7-decimal-rounded GIS-like rings produced **`0` spurious mouth extensions** (`ext = 0` on all 90 angles; the 9 angles with short `1e-5 m` clips were caused by the rounded edge tilting inward by `~1.7e-9 rad` so the `EdgeOffsetM = 0` line only grazed a corner).
  - Recorded as `N-002` (NIT) because `plan.md:45` still states `parallelism is relative (|r × s| ≤ 1e-12 |r||s|)` without noting `ParallelSinTolerance = 1e-9`.

---

## 4. Regression Hunt Results (Section 6)

All probes ran in throwaway harnesses under `/tmp` against `9c76fb27` and were deleted immediately afterwards.

| Probe area | Scenarios tested | Observed result |
|---|---|---|
| **F-002 relative-neighbourhood rule** | 5 parallel racks (`10, 24, 54, 70, 96`; gaps `14, 30, 16, 26`); 6 parallel racks (`5, 17, 35, 65, 81, 105`; gaps `12, 18, 30, 16, 24`) | Exact 4 and 5 adjacent pairs respectively; zero hidden out-of-band gaps, zero spurious non-adjacent pairs. |
| **F-002 non-parallel / staggered / shadow** | Staggered racks (`(10,0..25), (10,35..60), (28,0..60), (46,0..60)`); 4 converging non-parallel racks; short rack `(25,25..35)` inside shadow of `(10,0..60)` and `(40,0..60)` | Staggered: 4 exact adjacent pairs (`10, 18, 18, 18`). Converging: 3 exact adjacent pairs (`11.993, 13, 19.403`). Shadow: reports `(1,2)=15` and `(2,3)=15`, hiding `(1,3)` — matches documented limitation in `spec.md` §4.3. |
| **F-002 coincident, near-coincident, ties & infinite** | Coincident racks (`d = 0`); near-coincident (`1e-10 m` and `1e-3 m`); equilateral triangle of 3 racks (`d = 20` exact tie) across all 6 creation-order permutations; 4 racks at 20×20 square corners; 1 outside rack (`+Infinity`) + 3 valid racks | Coincident & `1e-10` keep `(1,2), (1,3), (2,3)` and flag overlap; `1e-3` reports `(1,2)=0.001, (2,3)=17.999`; equilateral keeps all 3 pairs with **1 unique signature across all 6 permutations** (order-independent); square keeps 4 perimeter edges and hides both `28.28 m` diagonals; outside rack raises `ZeroClippedLength` and emits zero infinite pairs while keeping `(1,2)=18, (2,3)=30`. |
| **F-001 edge cases** | L-shaped stand `(0,0)-(60,0)-(60,20)-(20,20)-(20,60)-(0,60)` at `0°, 90°, 45°, 30°`, plus racks directly hitting reflex corner `(20, 20)` along `x = 20` and `z = 20`; diamond vertex exit; asymmetric convex vertex exit; V-notch reflex exit; exact 90° exits | L-shape `x = 20`: `ER-001:(20,0)-(20,60)` (`len = clip = 60`), `ER-002:(40,0)-(40,20)` (`len = clip = 20`). L-shape `z = 20`: `ER-001:(0,20)-(60,20)` (`len = clip = 60`). Zero spurious extensions and zero lost legitimate extensions. |
| **F-005 sort-then-merge** | Exact-touching extended intervals meeting at a single point `z = 20.0` (`hi1 = lo2 = 20.0`); 4-piece polygon (`[0,0.1], [0.3,0.5], [0.8,1.0], [2,40]` with `3.2 m` backward oblique extension reaching `z = -1.2` across all three prior pieces) | Exact-touch merges cleanly to 1 rack `(10, 0)-(10, 40)`. 4-piece backward sweep merges cleanly to 1 rack `(10, -1.2)-(10, 40)`. |
| **F-001c area/percent/predicate consistency** | Fine `dx = dz = 0.05 m` grid integration on `ConcaveU` (`0°`) and `stepped` (`0°, EdgeOffsetM = 20`), plus `200 × 200` checks on `ConcaveU` (`30°, 90°`) and `LShape` (`45°`) | `ConcaveU-0deg`: `ExcludedGroundM2 = 360`, `gridRack = 360`, `ExcludedGroundPercent = 20`, `gridPct = 20`, `rackOutsideWood = 0`. `Stepped-0deg-off20`: `ExcludedGroundM2 = 300`, `gridRack = 300`, `ExcludedGroundPercent = 20.804438280166437`, `gridPct = 20.804438280166437`, `rackOutsideWood = 0`. All three measures agree identically. |
| **Test-delta integrity** | `git diff --numstat` and full diff on `DomainTests.cs`, `ReviewRepairTests.cs`, `TestRunner.cs` | `DomainTests.cs`: strictly **`+3/-1`** lines (`Repairs` constant, `ReviewRepairTests.Register(Repairs)`, and label rename `"nearest neighbours only"` -> `"adjacent pairs only"` in `s02` with **zero assertions altered, weakened, or deleted**). `ReviewRepairTests.cs`: `+282/-0`. `TestRunner.cs`: `+18/-0` (`Throws<TException>` requiring exact exception type). |

---

## 5. Independent Gate Reproduction (G1–G5)

All commands ran inside WSL in `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-CorridorRacks-Engine-Review-R2-20261202` with `DOTNET_ROOT="$HOME/.dotnet"` and `PATH="$HOME/.dotnet:$PATH"`.
- Verified `which dotnet`: `/home/jer/.dotnet/dotnet`
- Verified `dotnet --version`: `8.0.134` (pinned `8.0.133` `latestPatch`; .NET 10 was not used)

| Gate | Verbatim command | Observed output / result |
|---|---|---|
| **G1** Debug build | `dotnet build Tools/MultiRackSitkaP1Lab/tests/Core/Corridors/SitkaP1.Corridors.Tests.csproj -c Debug --no-incremental` | Exit `0`; `Build succeeded.`, `0 Warning(s)`, `0 Error(s)` |
| **G2** Release build | `dotnet build Tools/MultiRackSitkaP1Lab/tests/Core/Corridors/SitkaP1.Corridors.Tests.csproj -c Release --no-incremental` | Exit `0`; `Build succeeded.`, `0 Warning(s)`, `0 Error(s)` |
| **G3** Two-process determinism | `dotnet run --project Tools/MultiRackSitkaP1Lab/tests/Core/Corridors/SitkaP1.Corridors.Tests.csproj -c Release --no-build > "$TMP1" 2>&1` (run twice as separate processes, then `cmp -s "$TMP1" "$TMP2"` and `sha256sum`) | Run 1 exit `0`; Run 2 exit `0`; `cmp -s` exit `0` (**byte-identical**). Both SHA-256: `60a3f864050381d335ceeb8478bd0a2ca30a62472054097ea9951f4b79d13082`. `90` lines, `75` `PASS`, `0` `FAIL`, `12` suites. Verbatim summary line: `CORRIDORS-SUMMARY checks=75 passed=75 failed=0 suites=12 fingerprint=0fa9079a1b5ec936` |
| **G4** Non-zero exit on failure | Copied `Directory.Build.props`, `global.json`, `src/Core/Corridors`, and `tests/Core/Corridors` to throwaway `/tmp/corr-r2-g4.*`; added one failing check `TestRunner.Add("g4-probe", "deliberate failure returns non-zero", () => TestRunner.True(false, "expected failure"))` to throwaway `Program.cs`; built Release (`0 Warning(s), 0 Error(s)`) and ran; deleted throwaway tree. | Exit **`1`** (`G4_RUN=1`); printed `FAIL [g4-probe] ...`, `TOTAL: 75/76 passed, 1 failed`, `CORRIDORS-SUMMARY checks=76 passed=75 failed=1 suites=13 fingerprint=0fa9079a1b5ec936`. Throwaway directory deleted (`G4_CLEANED=yes`). |
| **G5** File-fence & protected-path audit | `git diff --name-only 19a35db0d4acf830c0ec58fff3fb0bd59aa8a901...HEAD`, `git status --porcelain=v1`, `git ls-files \| grep -E '(^\|/)(bin\|obj)(/\|$)'`, `git rev-parse HEAD origin/main origin/review/multi-2d-corridor-extraction-racks-engine-20261202-v1`, `git merge-base 19a35db0... HEAD` | **23 changed paths** vs base `19a35db0`, **0 paths outside the 4 allowed prefixes** (`OUTSIDE_FENCE=NONE`). `git status` clean before writing this review. `0` tracked `bin/`/`obj/` files (`NONE`). `HEAD = 9c76fb273e3fb97e9b74501f6f3a5fe810b02e10`; `origin/main = bdeb6a324acaf4129c10fb0846faac8b64974360`; R1 review branch = `f1c398c5f7a79798fb314456d619c31ec14665b5` (untouched); merge-base = `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901`. Single repair commit (`9c76fb27`), 12 files changed (`+537/-53`). |

---

## 6. Findings Table (Delta Review)

| ID | Severity | Location (`file:line`) | What | Why it matters | Suggested fix |
|---|---|---|---|---|---|
| **N-001** | **NIT** | `specs/multi-2d-corridor-extraction-racks-v1/spec.md:109,115` | On a concave stand where an oblique exit faces a separate woodland lobe across a narrow (`< 6 m`) exterior gully, the extended flat-ended rack strip can cross the gully and include a sliver of the opposite lobe in both `FootprintWithinM2` and `IsInsideUnplantedRack` (verified at `0.5 m²` in `4.3-concave-oblique`). Likewise, with `clearanceMarginM > 0` at an oblique mouth, a small margin wedge beyond the `halfWidth`-extended endpoint stays outside the rack (`IsInsideUnplantedRack = False`). | Non-blocking geometric consequence of representing oblique-clipped racks as flat-ended rectangles; area and predicate stay mutually consistent, and `IsInsideUnplantedRack` never claims ground outside the woodland. Worth documenting explicitly so Part 2 integrators are not surprised on intricate concave stands. | Optional Part 2 doc note in `spec.md` §7 listing both simplified-rule edge behaviours alongside the existing mitre-corner note in §4.3. |
| **N-002** | **NIT** | `specs/multi-2d-corridor-extraction-racks-v1/plan.md:45`; `Docs/Handoffs/MultiRack-Simulation-20261202/corridor-extraction-racks/BUILDER-RESULT.md:247` | `plan.md:45` states `parallelism is relative (|r × s| ≤ 1e-12 |r||s|)` without mentioning `Year0RackLayoutGenerator.ParallelSinTolerance = 1e-9`. Separately, `BUILDER-RESULT.md` item 3 justifies `1e-9` by claiming a crossing edge at `1e-9 rad` would hit the 6 m cap anyway, whereas treating it as parallel actually returns `0 m` (not `6 m`). | No runtime defect (`1e-9 rad` is 10 nm over 100 m and safe in practice), only minor spec/handoff precision. | Optional Part 2 doc cleanup in `plan.md` epsilon policy paragraph. |

---

## 7. Verification Scope Statement

### Verified directly by the reviewer
- Git lineage, single repair commit (`9c76fb27`), 12 changed files vs `ac9f45a8`, 23 changed paths vs `19a35db0`, file fence, clean status, zero tracked `bin/`/`obj/`, untouched `origin/main` (`bdeb6a32...`) and R1 review branch (`f1c398c5...`).
- Pinned .NET SDK `8.0.134` at `/home/jer/.dotnet/dotnet`.
- Gates G1–G5 (Debug/Release `--no-incremental` builds with 0 warnings / 0 errors; two-process byte-identical stdout `60a3f864...`, `75/75` checks, `12` suites, fingerprint `0fa9079a1b5ec936`; non-zero exit `1` on throwaway failure; fence audit).
- Full line-by-line review of the complete `ac9f45a8...9c76fb27` diff, `DomainTests.cs` (`+3/-1`), `TestFixtures.cs`, `Year0RackLayoutGenerator.cs`, `CorridorGeometry.cs`, `CorridorBoundaryPolygon.cs`, `RackSpacing.cs`, and `spec.md`.
- Red-before execution of the 15 new checks against `ac9f45a8` (`62/75` passed, exact 13 defect checks failed, exit `1`).
- Independent before/after reproduction of all fixtures for `F-001`–`F-007`, adjudication probes for `4.1`–`4.4`, and regression-hunt probes for Section 6.

### NOT verified (out of scope for Part 1)
- Unity compilation, Unity Editor play mode, URP/rendering, or Input System behaviour.
- Browser / `/multi` UI, JavaScript rendering, or interactive rack planning workflows.
- Integration with `AnnualPipeline`, `MultiAreaContinuation`, `WoodlandImport.WoodlandBoundary`, ForestMaker, or the existing Work Plan (`Pending -> Approve -> Execute`).
- Save/load persistence, backward compatibility with existing saves, or Reference Future v1.
- Part 2 wiring or open product decisions `OPD-1`–`OPD-4`.

---

## 8. Reviewer Integrity Statement

No engine source file, test file, specification file, builder handoff, prior review (`INDEPENDENT-REVIEW.md`), or protected repository path was modified by the reviewer. Exactly one new file (`Docs/Handoffs/MultiRack-Simulation-20261202/corridor-extraction-racks/INDEPENDENT-REVIEW-DELTA.md`) was added on branch `review/multi-2d-corridor-extraction-racks-engine-20261202-v1-r2`. All temporary probe directories were created under `/tmp` outside the repository and deleted immediately after execution.
