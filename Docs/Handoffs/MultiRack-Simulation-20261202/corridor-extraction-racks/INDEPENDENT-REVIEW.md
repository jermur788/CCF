# Independent Review — Corridor Foundation & Extraction Rack Planner (Part 1)

- **Reviewer identity:** Gemini 4 Neon (thought level: high)
- **Distinct-provider statement:** Independent reviewer (Google Gemini 4 Neon) with fresh context, separate thread, and no shared authorship with the Primary Builder (Anthropic Claude Opus 5.5). All build, test, git, spec, and edge-case checks below were reproduced directly by the reviewer without trusting builder claims.
- **Date:** 2026-12-02
- **Review branch:** `review/multi-2d-corridor-extraction-racks-engine-20261202-v1`
- **Candidate branch / SHA under review:** `feat/multi-2d-corridor-extraction-racks-engine-20261202-v1` @ `ac9f45a87213080ef3ce564db285b17057374ed6` (commits `7eb65d5c`, `af264061`, `ac9f45a8`)
- **Pinned base SHA:** `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901` (`origin/integration/2d-sim` at task start; verified merge-base with both `HEAD` and current `origin/integration/2d-sim`)
- **Current `origin/integration/2d-sim`:** `4aa74016c134e4527628982646f6cdea01eb7f5d`
- **Canonical `origin/main`:** `bdeb6a324acaf4129c10fb0846faac8b64974360` (verified unchanged)

---

## 1. Canonical Verdict

INTEGRATION DECISION: NEEDS CHANGES

- **CRITICAL:** 0
- **MAJOR:** 3 (`F-001`, `F-002`, `F-003`)
- **MINOR:** 3 (`F-004`, `F-005`, `F-006`)
- **NIT:** 1 (`F-007`)

The candidate is cleanly isolated, deterministic, well-documented, and faithful on the D-064 Work Plan safety contract (confirm pending-only, zero duplicate pending ids, Crop Tree non-destructive warning, reopen/consent, permanent geometry lock after first execution), terminology, and evidence labelling. However, adversarial testing against the compiled engine exposed **three concrete MAJOR defects** hidden by the green build:

1. `Year0RackLayoutGenerator.MouthExtension` triggers the maximum 6 m extension on parallel boundary edges when a rack runs along an edge or exits at a polygon vertex, producing wrong rack endpoints/lengths on `EdgeOffsetM = 0` and carving spurious excluded ground (and false `IsInsideUnplantedRack == true`) into separate woodland lobes across perpendicular exits (`F-001`).
2. `ExtractionRackPlan.Validate()` uses single-nearest-neighbour pairing, which silently drops interior adjacent gaps (completely hiding a 30 m `AboveRecommendedBand` gap in an `18 / 30 / 18 m` 4-rack layout, and dropping the middle pair on 28 of 90 integer angles of a uniform 4-rack `AddParallelSet`) (`F-002`).
3. `CorridorGeometry.ContainsPoint` returns `true` for `NaN` coordinates, and `RecommendedRackSpacing.Classify(double.NaN)` returns `WithinRecommendedBand` (`F-003`).

All findings are bounded, local, and straightforward to resolve in the pre-authorised repair pass.

---

## 2. Independent Gate Reproduction (G1–G5)

All commands were executed inside WSL in `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-CorridorRacks-Engine-Review-20261202` with `DOTNET_ROOT="$HOME/.dotnet"` and `PATH="$HOME/.dotnet:$PATH"`.
- Verified `which dotnet`: `/home/jer/.dotnet/dotnet`
- Verified `dotnet --version`: `8.0.134` (matches `Tools/MultiRackSitkaP1Lab/global.json` pin `8.0.133` with `latestPatch` roll-forward; .NET 10 was not used)

| Gate | Verbatim command | Observed output / result |
|---|---|---|
| **G1** Debug build | `dotnet build Tools/MultiRackSitkaP1Lab/tests/Core/Corridors/SitkaP1.Corridors.Tests.csproj -c Debug --no-incremental` | Exit `0`; `Build succeeded.`, `0 Warning(s)`, `0 Error(s)` |
| **G2** Release build | `dotnet build Tools/MultiRackSitkaP1Lab/tests/Core/Corridors/SitkaP1.Corridors.Tests.csproj -c Release --no-incremental` | Exit `0`; `Build succeeded.`, `0 Warning(s)`, `0 Error(s)` |
| **G3** Two-process determinism | `dotnet run --project Tools/MultiRackSitkaP1Lab/tests/Core/Corridors/SitkaP1.Corridors.Tests.csproj -c Release --no-build > "$TMP1" 2>&1` (run twice as separate processes, then `cmp -s "$TMP1" "$TMP2"`) | Run 1 exit `0`; Run 2 exit `0`; `cmp -s` exit `0` (**byte-for-byte identical**). Exact counts: `TOTAL: 60/60 passed, 0 failed`, `11` suites. Matches the author's claimed `60 checks / 60 passed / 11 suites`. |
| **G4** Non-zero exit on failure | Copied `Directory.Build.props`, `global.json`, `src/Core/Corridors`, and `tests/Core/Corridors` to a throwaway `/tmp/corridors-g4-probe.*` outside the repo; added one failing check `TestRunner.Add("g4-probe", "deliberate failure returns non-zero", () => TestRunner.True(false, "expected failure"))` to the throwaway `Program.cs`; ran `dotnet run --project "$PROBE/tests/Core/Corridors/SitkaP1.Corridors.Tests.csproj" -c Release`; deleted `$PROBE`. | Exit **`1`** (`G4_EXIT=1`); printed `FAIL [g4-probe] ...`, `TOTAL: 60/61 passed, 1 failed`, `CORRIDORS-SUMMARY checks=61 passed=60 failed=1 suites=12 fingerprint=0fa9079a1b5ec936`. Throwaway directory deleted (`PROBE_CLEANED=yes`); worktree untouched. |
| **G5** File-fence & protected-path audit | `git diff --name-status 19a35db0d4acf830c0ec58fff3fb0bd59aa8a901...HEAD`, `git status --porcelain=v1`, `git rev-parse HEAD origin/main origin/integration/2d-sim`, `git ls-files \| grep -E '(^\|/)(bin\|obj)/'` | Worktree status empty before writing this review. **22 changed paths, ALL additions (`A`)**, strictly inside the four allowed prefixes (`specs/multi-2d-corridor-extraction-racks-v1/` (4), `Tools/MultiRackSitkaP1Lab/src/Core/Corridors/` (12), `Tools/MultiRackSitkaP1Lab/tests/Core/Corridors/` (5), `Docs/Handoffs/MultiRack-Simulation-20261202/corridor-extraction-racks/` (1)). Zero tracked `bin/` or `obj/` files (`NO_TRACKED_BIN_OR_OBJ`). `origin/main` = `bdeb6a324acaf4129c10fb0846faac8b64974360`. Zero edits to `Directory.Build.props`, `global.json`, `tests/Core.Tests/**`, `src/Ui/**`, `src/Core/{MultiArea,Phase1,SpeciesWave2,NaturalProcesses}/**`, `RngSalts.cs`, `Docs/Project/**`, `Assets/**`, `Packages/**`, or `ProjectSettings/**`. |

### Exact Observed Counts and Summary Line (G3)

- Checks executed: **60**
- Checks passed: **60**
- Checks failed: **0**
- Suites: **11** (`s01-clipping-footprint`: 8, `s02-length-spacing`: 7, `s03-year0-generator`: 9, `s04-width-range`: 4, `s05-intersection-preview`: 3, `s06-work-order-delta`: 7, `s07-reopen-consent`: 6, `s08-geometry-lock`: 4, `s09-overlap-zero-length`: 6, `s10-id-sequence`: 4, `s11-determinism`: 2)
- Verbatim summary line:

```text
CORRIDORS-SUMMARY checks=60 passed=60 failed=0 suites=11 fingerprint=0fa9079a1b5ec936
```

This matches the author's claimed `60 checks / 60 passed / 11 suites` and fingerprint `0fa9079a1b5ec936`.

---

## 3. Audit of Coordinator Decision (Not Rebasing onto `4aa74016`)

- Independently verified `git log --oneline 19a35db0..origin/integration/2d-sim` (9 commits culminating in `4aa74016`, Lane E UI-redesign and tutorial onboarding art) and `git diff --name-status 19a35db0..origin/integration/2d-sim` (**26 files** under `Docs/Handoffs/.../ui-redesign/`, `specs/multi-2d-ui-redesign-v1/`, `Tools/MultiRackSitkaP1Lab/src/Ui/**`, `Tools/MultiRackSitkaP1Lab/tests/ui-redesign/**`, and `Tools/MultiRackSitkaP1Lab/tests/tutorial-playtest-polish/**`).
- Independently verified `comm -12` between the 22 candidate paths and the 26 drift paths: **0 overlapping paths**.
- Verified that `Tools/MultiRackSitkaP1Lab/Directory.Build.props`, `global.json`, and `src/Core/**` were not modified by the drift.
- **Verdict on coordinator decision:** **SAFE.** Keeping the candidate pinned to base `19a35db0` for review preserves the exact commit SHA and gate evidence with zero textual or build-configuration conflict against `4aa74016`. After the repair pass is approved, integrating onto `integration/2d-sim` will be a clean merge (and standard post-merge / pre-merge gate verification should re-run G1–G3 on the merged head).

---

## 4. Spec Conformance & Honesty Audit

- **Isolation & csproj (`SitkaP1.Corridors.Tests.csproj`):** Verified directly. Compiles only `../../../src/Core/Corridors/**/*.cs`, with `AllowUnsafeBlocks=false`, no `ProjectReference`, no `PackageReference`, and zero references to Unity, UI, P0, `AnnualPipeline`, `MultiArea`, `ForestMaker`, `WoodlandBoundary`, I/O, networking, or reflection.
- **Terminology:** Verified by case-insensitive word-boundary grep across all 12 source files and 5 test files: zero uses of `"lane"` or `"area"` as domain terms. `spec.md` §3 clearly separates `"extraction rack"` from `"management rack"`.
- **Four width / spacing ranges:** All four are explicitly stated in `spec.md` and boundary-tested in `DomainTests.cs`:
  1. `CorridorRecord.WidthM`: `3.0–5.0 m` inclusive (`s04`, exact comparison, tested at `2.9999999999`, `3.0`, `5.0`, `5.0000000001`).
  2. Year-0 generator `WidthM`: `3.5–4.5 m` inclusive (`s03`, tested at `3.4`, `3.4999999`, `3.5`, `4.5`, `4.5000001`, `4.6`).
  3. Mode A spacing: default `18.0 m`, advisory band `16.0–20.0 m` (`s03`, tested at `15`, `16`, `18`, `20`, `22`; advisory only, never blocks).
  4. Planner adjacent spacing: advisory band `16.0–20.0 m` (`s02`, tested at `15.99`, `16.0`, `20.0`, `20.01`; **however**, see `F-002` — the "nearest neighbour only" algorithm misses interior adjacent pairs in 4+ rack layouts).
- **Evidence labelling (`spec.md` §9):** Honest and well-separated into (a) established knowledge (`16–20 m` explicitly labelled as conditional early-transformation guidance from CCF book p. 40, recommended band, never a universal rule), (b) simplified simulation rules, (c) deliberate gameplay calibration, and accepted product decisions (D-064).
- **D-064 / OPEN-3 safety invariants:**
  - Confirm creates pending work only; never approves and never executes felling: **verified** (`ExtractionRackPlan.cs:328-378`, `s06`).
  - `RackWorkOrderDelta` keyed by `CorridorId`, duplicate-free across edit-and-reconfirm (including shared-edge stems via `AssignStemOwners()`): **verified** (`ExtractionRackPlan.cs:340-377, 532-568`, `s06`).
  - Crop Trees raise warnings, remain `IsCropTree == true`, and are never added to pending removals: **verified** (`ExtractionRackPlan.cs:236, 356, 549`, `s05`).
  - Reopen allowed at `ExecutedRemovalCount == 0` without cancelling anything; edits/deletes cancelling approved-but-unexecuted work report `RequiresConsentToCancelApprovedWork = true`: **verified** (`ExtractionRackPlan.cs:177-219, 501-511`, `s07`).
  - Permanent geometry lock (`GeometryLockedAfterExecution`, no mutation) at `ExecutedRemovalCount >= 1` for move, rotate, resize, delete, and reopen; executed removals never reversed or re-pended: **verified** (`ExtractionRackPlan.cs:411-446, 514-525`, `s08`).
- **`ER-001..` id sequence & determinism:** Sequence numbers come solely from monotonic counters, never reused after delete, and independent of `Dictionary`/`HashSet` iteration order (`CorridorKind.cs:52-84`, `ExtractionRackPlan.cs:462-474`, `Year0RackLayoutGenerator.cs:184-245`, `s10`, `s11`). Boundary vertices are canonicalised CCW from lexicographically smallest `(X, Z)`.
- **`checklists/requirements.md` honesty audit:** Every ticked item names a real passing test in `DomainTests.cs` and honestly leaves UI/persistence/independent verdict unticked. However, two ticked claims have blind spots exposed by our findings:
  - Line 28 (`Year-0 excluded m² and % ... "edge offset 0"`): the test checked `ClippedLengthM` and `ExcludedGroundM2` on a rectangle, missing the spurious 6 m end extension (`F-001`) that breaks geometry length and concave-stand excluded area.
  - Line 13 (`Boundary polygon refuses ... self-intersecting rings`): folded-back adjacent edges (`CorridorBoundaryPolygon.cs:167-180`) have no test case (`F-007`).
  - Line 18 (`point-in-corridor`): misses non-finite (`NaN`) query points returning `true` (`F-003`).

---

## 5. Audit of the Author's Declared Interpretations (Section C)

| # | Builder's declared interpretation | Reviewer judgment | Rationale / risk |
|---|---|---|---|
| 1 | `minClearance` measured centreline-to-centreline inside the stand; rejected below `(WidthA + WidthB) / 2` (equals `widthM` when widths match); touching strips accepted. | **Faithful to contract** (note geometric caveat on mitred bends) | Matches contract §4.3 (`minClearance < widthM`) and cleanly generalises to mixed widths. *Caveat:* at a 90° mitred bend, the outer mitre corner protrudes by `halfWidth × √2`, so two non-parallel 4 m racks can have centreline `minClearance = 4.24 m >= 4.0 m` while their mitre-corner footprints still physically overlap (verified in probe at `(22, 18)`). Should be noted explicitly in `spec.md` §4.3 (`F-007`). |
| 2 | Edit/delete that would cancel approved-but-unexecuted work is **refused** unless `consentToCancelApprovedWork: true` is passed; both refusal and consented edit report `RequiresConsentToCancelApprovedWork = true`. | **Faithful to D-064 OPEN-3** | D-064 OPEN-3 requires warning and explicit consent before cancellation/reconciliation. Refusing without consent and returning `ApprovedTreeIdsToCancel` gives Part 2 a safe two-step UI prompt without mutating plan state. Actual cancellation still occurs at `ConfirmPlan` via the delta (OPD-1). |
| 3 | `ConfirmPlan` is all-or-nothing (atomic): any overlap or zero-length rack blocks the whole plan. | **Faithful / safer design** | Prevents partial confirmation from leaking Work Plan orders while an overlapping neighbour remains `Draft`; aligns with Part 2's atomic Work Plan model. |
| 4 | Crop Trees are never added to pending removals; they appear only as warnings and do not block confirming. | **Faithful to contract & D-013** | D-013 makes Fell and Crop Tree marks mutually exclusive; contract §4.3 forbids silently unmarking/reclassifying Crop Trees. Advisory warning without pending removal satisfies both. |
| 5 | Mode A `SpacingM < WidthM` is a hard geometric error (`SpacingBelowWidth`), not spacing advice. | **Faithful** | Racks narrower than their own width physically overlap, which would double-count `ExcludedGroundM2` (potentially > 100% of woodland). Out-of-band spacing (`WidthM <= SpacingM < 16` or `> 20`) remains strictly non-blocking advisory. |
| 6 | Mode A rack ends at oblique boundaries are extended slightly so no planted wedge is left beside the rack mouth. | **Sound intent, DEFECTIVE implementation (`F-001`, `F-005`)** | Extending oblique mouths outward while clipping footprint/length to the boundary is reasonable, **but** `MouthExtension()` mistakenly applies the max 6 m cap whenever a rack end touches a **parallel** boundary edge at a corner/edge-aligned rack (`F-001`), and the interval merger drops `lo < merged[^1].Lo` (`F-005`). Also note: with `clearanceMarginM > 0` on an oblique boundary, `IsInsideUnplantedRack` clips `along` to the `halfWidth`-extended endpoints, leaving a narrow margin wedge at the oblique edge (matches `spec.md` §7 wording, worth noting for Part 2). |
| 7 | Stem intersection uses only the stem centre point (DBH/crown ignored). | **Faithful for Part 1 (transparent simplification)** | Contract §4.3 does not require stem-radius or crown intersection; explicitly classified in `spec.md` §9 and tracked as `OPD-2` for Part 2. |
| 8 | Centreline bends are limited to 90°. | **Faithful (reasonable domain simplification)** | Extraction machinery cannot execute hairpin (> 90°) turns; bounds mitre protrusion and guarantees convex pieces. Transparently documented in `spec.md` §4.2 and §9. |

---

## 6. Findings Table

| ID | Severity | Location (`file:line`) | What | Why it matters | Suggested fix |
|---|---|---|---|---|---|
| **F-001** | **MAJOR** | `Tools/MultiRackSitkaP1Lab/src/Core/Corridors/Year0/Year0RackLayoutGenerator.cs:301-323` (`DomainTests.cs:344-350`) | `MouthExtension` iterates every boundary edge within `1e-6 m` of a clipped rack end and takes `Math.Max` of `halfWidth * cosAngle / sinAngle` (returning `cap = 3 * halfWidth = 6.0 m` when `sinAngle <= 1e-12`). When a rack runs along a boundary edge or exits at a polygon vertex touching a parallel edge, the parallel edge triggers the full 6 m cap even though the exit edge is perpendicular (90°). Verified on: (1) `Rectangle(90,60)` with `EdgeOffsetM=0` → `ER-001` is `(0,-6)->(0,66)` (`LengthM = 72 m` instead of `60 m`); (2) `ConcaveU` at `x=20` → `ER-001` extends to `z=46` past top edge `z=40`; (3) stepped concave polygon `(0,0),(40,0),(40,60),(21,60),(21,22),(30,22),(30,10),(20,10),(20,20),(0,20)` at `x=20` → spurious 6 m extension cuts into the separate upper lobe (`FootprintWithinM2 = 64` vs `60 m²`) and `IsInsideUnplantedRack(21.5, 24.0, 0.0)` returns `true` inside untouched woodland; (4) overhang with 4 m notch gap (`z=20..24`) → spuriously merges two separate racks into one `ER-001`. | Produces wrong rack geometry, wrong `ExcludedGroundM2` / `ExcludedGroundPercent`, spurious rack merges, and wrong planting exclusions (`IsInsideUnplantedRack`) on edge-aligned or vertex-exiting racks in concave stands. `s03` missed it because line 348 checked only `ClippedLengthM`. | Ignore boundary edges parallel to `along` (`sinAngle <= 1e-12`) in `MouthExtension` (a parallel edge runs alongside the rack, not across its mouth), and only measure crossing edges that actually bound the exit across the rack direction. Add regression checks for exact `LengthM`/endpoints at `EdgeOffsetM = 0` and for a concave vertex-exit polygon with an adjacent woodland lobe. |
| **F-002** | **MAJOR** | `Tools/MultiRackSitkaP1Lab/src/Core/Corridors/Planning/ExtractionRackPlan.cs:290-318` (`specs/multi-2d-corridor-extraction-racks-v1/spec.md:71`) | `Validate()` computes `Spacing` readings by pairing each rack only with its single strictly closest neighbour (`distances[i, j] < distances[i, nearest]`). Whenever two adjacent racks each have a closer neighbour on their opposite side, the pair between them is omitted. Verified on: (1) 4 parallel racks at `x = 10, 28, 58, 76` (adjacent gaps `18 m, 30 m, 18 m`) → `Validate().Spacing` returns only `ER-001–ER-002 (18 m)` and `ER-003–ER-004 (18 m)`, **completely hiding the 30 m `AboveRecommendedBand` gap**; (2) uniform 4-rack `AddParallelSet(P(60,100), deg, 18.0, 4)` in a 200×200 m square → **28 of 90 integer angles** (e.g., `4°, 5°, 6°, 10°, 11°`) drop the middle pair `ER-002–ER-003` due to 1-ULP floating-point rounding. | Fails contract §4.3 ("adjacent-rack centre-to-centre spacing with the 16–20 m advisory") on realistic 4+ rack layouts, hiding genuine out-of-band gaps and producing angle-dependent missing pairs on uniform parallel sets. | Replace single-nearest-neighbour pairing with an adjacent-neighbour rule that retains every unoccluded/adjacent pair (e.g., Gabriel-graph / non-occluded neighbour pairs or per-side nearest neighbours along each rack's normal, with tie-handling within `GeometryEpsilonM`), update `spec.md` §4.3, and add tests for the `18/30/18 m` 4-rack layout and rotated 4-rack parallel sets. |
| **F-003** | **MAJOR** | `Tools/MultiRackSitkaP1Lab/src/Core/Corridors/CorridorGeometry.cs:164-179`, `CorridorMath.cs:146-164`, `RackSpacing.cs:25-36` | `CorridorGeometry.ContainsPoint(new CorridorPoint2D(double.NaN, double.NaN))` and `ContainsPoint(new CorridorPoint2D(double.NaN, 0))` both return **`true`** because all `<` / `>` bounding-box and half-space comparisons against `NaN` evaluate to `false`. Likewise, `RecommendedRackSpacing.Classify(double.NaN)` silently returns `SpacingAdvisory.WithinRecommendedBand`. | Silently treats corrupted/non-finite coordinates as inside every corridor and `NaN` spacing as inside the recommended 16–20 m band, violating defensive input validation (`spec.md` §11). | Add `if (!p.IsFinite) return false;` at the top of `CorridorGeometry.ContainsPoint` (and `CorridorBoundaryPolygon.Contains` for clarity). Guard `if (!double.IsFinite(spacingM)) throw new ArgumentOutOfRangeException(nameof(spacingM), spacingM, ...)` in `RecommendedRackSpacing.Classify`. Add negative tests for `NaN`/`Infinity`. |
| **F-004** | **MINOR** | `Tools/MultiRackSitkaP1Lab/src/Core/Corridors/Planning/ExtractionRackPlan.cs:235` | `PreviewIntersections()` calls `StemsInside(entry.Record.Geometry, entry.Executed)`, filtering only that single rack's `Executed` array, whereas `AssignStemOwners()` (line 539) excludes the plan-wide union `entries.SelectMany(e => e.Executed)`. Verified: when touching racks `ER-001` and `ER-002` share edge stem `S1` and `ER-001` executes `S1` (before `WithLivingStems` refreshes the snapshot), `PreviewIntersections()` reports `ER-001: []` and **`ER-002: [S1]`**, while `ConfirmPlan` leaves `ER-002` pending empty (`[]`). | Inconsistency between intersection preview and confirm delta for shared stems executed before the stem snapshot is refreshed; Part 2 UI could show an already-felled tree as intersecting a neighbouring rack. | Compute the plan-wide executed `HashSet<string>` once in `PreviewIntersections()` (matching `AssignStemOwners()`) and exclude all executed stems across the plan. Add a test covering shared-edge execution preview. |
| **F-005** | **MINOR** | `Tools/MultiRackSitkaP1Lab/src/Core/Corridors/Year0/Year0RackLayoutGenerator.cs:213-224` | The along-line interval merger sets `merged[^1] = (merged[^1].Lo, Math.Max(merged[^1].Hi, hi))` without updating `Lo` via `Math.Min(merged[^1].Lo, lo)` (or re-merging backward). Verified on a concave polygon with piece 1 `[0, 1]` (`extend = 0`) followed by piece 2 `[2, 40]` with an oblique bottom mouth (`extendStart = 3.2 m`, `lo = -1.2`): the merged rack started at `z = 0` instead of `-1.2`, silently truncating `[-1.2, 0]`. | On concave stands where a short piece precedes an oblique mouth, part of the mouth extension is silently dropped, potentially leaving an un-excluded wedge. | Sort `intervals` by `(Lo, Hi)` before running the sweep-line merge so overlapping extended intervals always merge to their exact union `[min Lo, max Hi]`. |
| **F-006** | **MINOR** | `Tools/MultiRackSitkaP1Lab/src/Core/Corridors/Planning/ExtractionRackPlan.cs:328-333`, `CorridorGeometry.cs:193-215` | (1) `ConfirmPlan(int year)` only checks `year < e.Record.CreatedYear` for `Draft` entries, so `ConfirmPlan(-5)` succeeds on an empty or all-`Planned` plan. (2) `CorridorGeometry.ClipCentreline(null!)`, `ClippedLengthM(null!)`, and `FootprintWithinM2(null!)` throw `NullReferenceException` instead of `ArgumentNullException`, contradicting `spec.md` §11 ("null arguments ... throw `ArgumentException` or `ArgumentOutOfRangeException`"). | Weak public-API contract validation at entry points. | Reject `year < 0` in `ConfirmPlan` with `ArgumentOutOfRangeException`, and call `ArgumentNullException.ThrowIfNull(boundary)` in `ClipCentreline` and `FootprintWithinM2`. |
| **F-007** | **NIT** | `Tools/MultiRackSitkaP1Lab/tests/Core/Corridors/DomainTests.cs:43-51, 280-286`; `specs/multi-2d-corridor-extraction-racks-v1/spec.md:69-70` | (1) `CorridorBoundaryPolygon`'s adjacent folded-back-edge rejection (`CorridorBoundaryPolygon.cs:167-180`, stated in `spec.md` §4.1) has no test case in `s01`. (2) `s03` tests `SpacingM < WidthM` (`3.9 < 4.0`) but not the boundary `SpacingM == WidthM` (`4.0`). (3) `spec.md` §4.3 states that `minClearance == (WidthA + WidthB) / 2` means strips touch without overlapping, without noting the mitred-bend outer-corner exception (`halfWidth × √2` protrusion). | Minor test-boundary completeness and geometric spec precision. | Add tests for folded-back boundary edges and `SpacingM == WidthM` in Mode A, and add one sentence in `spec.md` §4.3 noting that centreline clearance is exact for straight/parallel strips and does not bound outer mitre-corner protrusion on bent non-parallel racks. |

---

## 7. Verification Scope Statement

### Verified directly by the reviewer
- Git topology, commit list, base SHA, `origin/main` SHA, `origin/integration/2d-sim` drift and zero path overlap, file fence, and clean tracked-file state (no tracked `bin/`/`obj/`).
- Pinned .NET SDK `8.0.134` at `/home/jer/.dotnet/dotnet`.
- Debug and Release `--no-incremental` builds (0 warnings, 0 errors each).
- Two separate Release test-runner processes, byte-identical output (`cmp -s`), exact check/suite counts (`60/60`, `11` suites), and fingerprint `0fa9079a1b5ec936`.
- Non-zero exit code (`1`) on failure in a deleted throwaway copy outside the repository.
- Full line-by-line inspection of all 4 spec files, `BUILDER-RESULT.md`, `Docs/Project/decision-log.md` (D-064 / OPEN-3), all 12 engine source files, and all 5 test/harness files.
- Adversarial edge-case probing in deleted throwaway harnesses outside the repository (confirming `F-001` through `F-006`, mitre-bend geometry, and 5-tooth concave comb Sutherland–Hodgman clipping).

### NOT verified (out of scope for Part 1)
- Unity compilation, Unity Editor play mode, URP/rendering, or Input System behaviour.
- Browser / `/multi` UI, JavaScript rendering, or interactive rack planning workflows.
- Integration with `AnnualPipeline`, `MultiAreaContinuation`, `WoodlandImport.WoodlandBoundary`, ForestMaker, or the existing Work Plan (`Pending -> Approve -> Execute`).
- Save/load persistence, backward compatibility with existing saves, or Reference Future v1.
- Part 2 wiring or product decisions `OPD-1`–`OPD-4`.

---

## 8. Reviewer Integrity Statement

No source file, test file, specification file, builder handoff, or protected repository path was modified by the reviewer. Only this review file (`Docs/Handoffs/MultiRack-Simulation-20261202/corridor-extraction-racks/INDEPENDENT-REVIEW.md`) was added on branch `review/multi-2d-corridor-extraction-racks-engine-20261202-v1`. All temporary probes were created under `/tmp` outside the repository and deleted immediately after execution.
