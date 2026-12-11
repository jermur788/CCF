# CCF Multi 2D — Everyday Landscape Features Engine V1 (Part 1) — Implementation Plan

- **Spec ID:** `SPEC-multi-2d-everyday-landscape-features-engine-V1`
- **Status:** DRAFT — Part 1 implemented, pending independent review
- **Author:** Claude Opus 5.5. **Created:** 2026-12-11

## Current-state findings (base `f40a5102`)

- Isolated engines use a standalone console test executable that compiles one source subtree through a `Compile Include` glob (pattern: `tests/Core/Corridors/SitkaP1.Corridors.Tests.csproj`). No ProjectReference or PackageReference.
- `Tools/MultiRackSitkaP1Lab/Directory.Build.props` supplies net8.0, Nullable, ImplicitUsings, LangVersion 12, TreatWarningsAsErrors, Deterministic and InvariantGlobalization. The P1 `.gitignore` ignores `bin/` and `obj/` and un-ignores `*.csproj`.
- `src/Core/Corridors` already has a corridor kind seam that names future roads, footpaths and watercourses. This module is deliberately self-contained instead (its own boundary and strip geometry, same contract style), so its test executable compiles alone and the corridor module stays untouched. Part 2 can adapt either way.
- Nothing under `src/Core/LandscapeFeatures/**` existed before this change.

## File map

| File | Responsibility |
|---|---|
| `Geometry/LandPoint.cs` | `LandPoint`, shared tolerances |
| `Geometry/LandMath.cs` | distances, intersections, shoelace, ring containment, self-intersection, yaw |
| `Geometry/LandscapeBoundary.cs` | validated canonical boundary ring, edge-inclusive `Contains`, outward normals |
| `Geometry/ConvexPieces.cs` | convex distance/containment, Sutherland–Hodgman, exact union by inclusion–exclusion |
| `Geometry/StripGeometry.cs` | mitred strip pieces, centreline clipping, capsule run length |
| `LandscapeRefusalCode.cs` | typed refusal codes (stable values) |
| `Canonical.cs` | invariant six-decimal formatting, SHA-256 |
| `LinearFeatures/LinearFeatureKind.cs` | kinds, locked dimensions, stacking-pair rules |
| `LinearFeatures/LinearFeature.cs` | request/result, immutable feature record, snap and bend metadata |
| `LinearFeatures/LandscapeCorridorPlanner.cs` | validation, clipping, stacking refusal, ids |
| `LinearFeatures/RiparianInfluence.cs` | read-only riparian strip query |
| `Crossings/CrossingPlanner.cs` | footbridges and crossing refusals |
| `Fences/FenceTypes.cs`, `Fences/FencePlan.cs`, `Fences/FenceAndGatewayPlanner.cs` | fence layout, gates, stiles, enclosures, advisories |
| `Layout/LandscapeLayoutPlan.cs` | gateways, combined exclusion, stem preview, totals, canonical text |

Tests: `tests/Core/LandscapeFeatures/` — `TestRunner.cs` (copied pattern), `Fixtures.cs` (boundaries, helpers, digest scenario), `CorridorPlannerTests.cs`, `CrossingPlannerTests.cs`, `FencePlannerTests.cs`, `LayoutPlanTests.cs`, `Program.cs`.

## Trade-offs

- **Self-contained instead of extending `CorridorKind`.** Extending the corridor module would put files outside this lane's fence and change a reviewed module. Duplicating about 300 lines of plain geometry keeps both isolated. Part 2 can merge them if the owner wants one corridor family.
- **Capsule-run stacking test** instead of polygon overlap: exact for straight crossings and parallel runs, cheap, explainable. Limit: T-junctions on checked pairs are refused (documented).
- **Exact unions** by inclusion–exclusion over convex pieces. Cost stays small because stacked features are refused, so overlaps occur only at crossings.

## Verification

Gates run inside `Tools/MultiRackSitkaP1Lab` with the user-local .NET SDK 8.0.134: restore, Release build with `-m:1` (0 warnings, 0 errors), run twice (identical counts and digest, exit 0), then the file-fence audit. See the handoff for the recorded outputs.
