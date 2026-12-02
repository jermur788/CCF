# CCF Multi 2D — Corridor Foundation & Extraction Rack Planner V1 — Implementation Plan

- **Spec ID:** `SPEC-multi-2d-corridor-extraction-racks-V1`
- **Spec status:** DRAFT — Part 1 implemented, pending independent review
- **Plan owner:** Overall Manager (coordinator: DeepSeek V4.1 Flash). Part 1 author: Claude Opus 5.5
- **Created:** 2026-12-02
- **Last updated:** 2026-12-02

## Architecture / current-state findings

These facts were checked on the base `19a35db0`:

- Isolated pure-engine harnesses already exist as standalone console executables that compile one source subtree through a single `Compile Include` glob. Examples are `tests/Core/WoodlandInspection/` (`Program.cs`, `TestRunner.cs`, `TestFixtures.cs`, `*Tests.cs`) and `tests/Core/Deadwood/SitkaP1.Deadwood.Tests.csproj`. They use no PackageReference or ProjectReference.
- `Tools/MultiRackSitkaP1Lab/Directory.Build.props` supplies `net8.0`, Nullable, ImplicitUsings, LangVersion 12, TreatWarningsAsErrors, Deterministic and InvariantGlobalization. The P1 `.gitignore` ignores `bin/` and `obj/`.
- Namespaces follow the folder (for example `SitkaP1.Core.WoodlandImport`, `SitkaP1.Core.WoodlandImport.Inspection.Tests`).
- `WoodlandImport.WoodlandBoundary` exists but is tied to import issues and provenance. It is not referenced here (spec §4.1).
- Nothing under `src/Core/Corridors/**` existed before this change.

## Proposed technical approach

Namespaces: `SitkaP1.Core.Corridors` (shared foundation), `SitkaP1.Core.Corridors.Year0` (Mode A), `SitkaP1.Core.Corridors.Planning` (Mode B), and tests in `SitkaP1.Core.Corridors.Tests`.

### File-by-file

| File | Responsibility |
|---|---|
| `src/Core/Corridors/CorridorPoint2D.cs` | `(X, Z)` point; `CorridorTolerances.GeometryEpsilonM` |
| `src/Core/Corridors/CorridorMath.cs` | internal helpers: cross, distances, segment–segment distance, shoelace, Sutherland–Hodgman, convex containment, exact-quadrant sin/cos, compass rotation |
| `src/Core/Corridors/CorridorBoundaryPolygon.cs` | validated, canonicalised boundary; edge-inclusive `Contains` |
| `src/Core/Corridors/CorridorKind.cs` | `CorridorKind`, `CorridorKindProfile`, `CorridorKindRules` (extension seam), `CorridorIdSequence` |
| `src/Core/Corridors/CorridorStatus.cs` | `CorridorStatus`, `SurfaceConditionBand`, `CorridorTrafficMetadata` |
| `src/Core/Corridors/CorridorGeometry.cs` | mitred-strip geometry, validation, point test, clipping, footprint, edits |
| `src/Core/Corridors/CorridorClipper.cs` | internal polyline clipping, clipped length, min centreline distance |
| `src/Core/Corridors/CorridorRecord.cs` | immutable record with invariants; internal copy helpers |
| `src/Core/Corridors/RackSpacing.cs` | `SpacingAdvisory`, `RecommendedRackSpacing` |
| `src/Core/Corridors/Year0/Year0RackLayoutGenerator.cs` | Mode A request, result, predicate and generator |
| `src/Core/Corridors/Planning/RackPlanTypes.cs` | `LivingStem`, reason enums, results, preview, `RackWorkOrderDelta` |
| `src/Core/Corridors/Planning/ExtractionRackPlan.cs` | Mode B immutable planner |
| `tests/Core/Corridors/SitkaP1.Corridors.Tests.csproj` | Exe; compiles only `../../../src/Core/Corridors/**/*.cs` |
| `tests/Core/Corridors/Program.cs`, `TestRunner.cs`, `TestFixtures.cs`, `DomainTests.cs` | harness, fixtures, 11 coverage suites |

### Determinism strategy

- **double, not decimal.** Rotation needs trigonometry, and `decimal` has none. Double arithmetic in a fixed order is deterministic for identical inputs on one runtime and platform.
- **Epsilon policy:** one shared distance tolerance, 1e-9 m, used for every inclusive comparison (on-edge, touching, band ends, zero length). Clipping parameters use 1e-12 internally for de-duplicating cut points, and parallelism is relative (`|r × s| ≤ 1e-12 |r||s|`). Mode A uses 1e-6 m only to find which boundary edge a clipped rack end lies on. Width-range checks are exact, with no tolerance.
- **Exact angles:** multiples of 90° return exact sine and cosine, so axis-aligned layouts produce exact coordinates.
- **Ordering and tie-breaks:** boundary vertices are canonicalised (CCW, lexicographically smallest start). Corridors are ordered by sequence number and trees by ordinal id. Year-0 racks are ordered by line index, then along the line. Stem ownership goes to the existing holder first, then the lowest sequence. Spacing advice reports every adjacent pair by the order-independent relative-neighbourhood rule of spec §4.3 (near-ties within 1e-9 m keep the pair). No `Dictionary` enumeration order affects output (owners are read back through a filter and an ordinal sort).
- **Formatting:** the harness formats numbers with `"R"` and `InvariantCulture` and prints no timestamps or paths.

### Clipping algorithm choice

- **Centreline:** parametric segment–edge intersection with midpoint classification. It handles concave rings, collinear runs and vertex touches without special-case branching, and depends only on the canonical vertex order and the inputs.
- **Footprint:** Sutherland–Hodgman with the **boundary as subject** and the **convex footprint piece as clip window**. SH needs a convex clip window, and the pieces are convex by construction (validated). With a concave subject, SH may emit zero-width bridging edges, but the shoelace value of its output equals the true intersection. The algorithm has no branching on floating-point ties beyond `cross ≥ 0`, so it is deterministic.
- Rejected alternatives: a general polygon-boolean library (a package is not allowed, and it adds a large surface), and grid sampling (approximate and slow).

## Integration boundaries

- May touch only the four allowed paths. No other Core source is compiled, referenced or edited.
- **Part 2 boundary (explicitly not done here):** adapt `WoodlandBoundary` → `CorridorBoundaryPolygon`; feed living stems; apply `RackWorkOrderDelta` to the existing atomic Pending → Approve → Execute Work Plan; report approvals and executions back; feed `IsInsideUnplantedRack` into Year-0 planting; persistence; UI; `AnnualPipeline` / `MultiAreaContinuation` / ForestMaker wiring.

## Affected systems / files

New only: `specs/multi-2d-corridor-extraction-racks-v1/**`, `Tools/MultiRackSitkaP1Lab/src/Core/Corridors/**`, `Tools/MultiRackSitkaP1Lab/tests/Core/Corridors/**` and `Docs/Handoffs/MultiRack-Simulation-20261202/corridor-extraction-racks/BUILDER-RESULT.md`.

## Ownership / concurrency considerations

Single writer (Part 1 builder) on a dedicated worktree and branch. No single-writer Unity or serialized assets are touched. The `.sln` is not changed: the existing isolated harnesses are not in it either.

## Migration / save implications

None (spec §10).

## Verification strategy

- **Implementation correctness:** 60 named checks in 11 suites with hand-computed expected values (rectangle, concave U, 45° analytic strip slices, mitred bend), plus refusal paths and boundary values.
- **Spec conformance:** `checklists/requirements.md` maps each FR/AC to a named check; only checks actually run are ticked.
- **Verification tier:** offline code-level verification only (G1 Debug build, G2 Release build, G3 two-process byte-identical run, G4 non-zero exit demonstration, G5 file-fence audit). No Unity, browser, runtime-integration or save verification applies to Part 1.

## Risks

- Floating-point edge cases at near-tangent boundary crossings. Mitigated by tolerances and midpoint classification. The mouth extension is capped, so near-tangent mouths can retain a small wedge.
- Stem-centre intersection ignores DBH and crown (spec OPD-2).
- The consent model gathers consent at edit time. Part 2 must preserve it when applying cancellations (spec OPD-1).
- Rollback: the change is purely additive. Reverting the feature commits removes it with no effect on any other code.

## Implementation sequence

1. Spec quartet (T-01).
2. Shared foundation: point, math, boundary, kind and ids, status, geometry, clipper, record, spacing (T-02).
3. Mode A generator (T-03).
4. Mode B planner (T-04).
5. Standalone harness and 11 suites (T-05).
6. Gates G1–G5 (T-06).
7. Handoff, commit and push of the feature branch only (T-07).
