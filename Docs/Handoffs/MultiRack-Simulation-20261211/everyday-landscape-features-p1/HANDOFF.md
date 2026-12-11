# BUILD HANDOFF: Everyday Landscape Features Engine P1 (paths, roads, streams, crossings, fences)

**Status:** implemented on the feature branch and pushed. Not reviewed, not integrated. No Unity, renderer or pipeline verification (none was in scope or available).

| Item | Value |
|---|---|
| Repository / lab | CCF, `Tools/MultiRackSitkaP1Lab` |
| Base | `f40a51020baaa2e97ea0e99495bbdc86815edec7` (`origin/integration/2d-sim`; unchanged at commit time) |
| Branch | `feat/multi-2d-everyday-landscape-features-engine-p1-20261211-v1` |
| Code + spec commit | `0e118b71859d2976771182a91be32722426a258f` |
| Handoff commit | this folder only, on top of the code commit; the final branch SHA is in the builder's return message and `git ls-remote` |
| Toolchain | .NET SDK 8.0.134 (user-local install, `global.json` pins 8.0.133 latestPatch), Windows, Git Bash |
| Spec | `specs/multi-2d-everyday-landscape-features-engine-v1/spec.md` (+ plan, tasks, checklist) |

## 1. What was built

A self-contained pure-BCL module, namespace `SitkaP1.Core.LandscapeFeatures`, in flat local metres (X, Z). It depends on no other Core source (not even `Corridors`). Shared strip geometry (`Geometry/`) is kept separate from feature domain rules (`LinearFeatures/`, `Crossings/`, `Fences/`, `Layout/`). Deterministic: no RNG, no hash or dictionary ordering, invariant-culture six-decimal canonical text, SHA-256 digest.

## 2. Public API summary

- `LandscapeBoundary.TryCreate(points)`: validated canonical ring (CCW from min-X), `Contains` (edge-inclusive), `TryOutwardNormalAt`, `FootprintM2`. Refusals: `BoundaryRefusalCode`.
- `LandscapeCorridorPlanner(boundary).TryAdd(LinearFeatureRequest(kind, centreline, widthM?))` → `LinearFeatureResult(Accepted, Feature, Refusal, ConflictingFeatureId)`.
  - `LinearFeature`: `Id` (`WP-`/`FR-`/`ST-nnn`), `Kind`, `Centreline`, `WidthM`, `InnerWidthM` (tread / running surface / channel), `ExclusionHalfWidthM`, `ClippedPieces`, `ClippedLengthM`, `CorridorFootprintWithinWoodlandM2`, `CorridorPercentOfWoodland`, `ExclusionFootprintWithinWoodlandM2`, `BuiltInfrastructureLossM2`/`Percent` (roads), `PermanentlyExcludesRegeneration`, `SnapRuns` (4.0 m), `BendSnaps` (streams, 30° grid), `ExcludesTreesAt(p, margin)`.
  - `LinearFeatureRules`: locked dimensions and width ranges (path 3.0–4.0 default 3.5 / tread 1.4; road 5.0–6.0 default 5.5 / surface 3.5; stream 4.0 / channel 2.2 / floor mask 1.72 half-width).
- `CrossingPlanner.Plan(boundary, features)` → `CrossingPlan(Footbridges, Refusals)`. `FootbridgeRecord(Id, PathId, StreamId, Centre, SpanM 3.9, DeckWidthM 1.4, StreamTangent, CrossingAngleRadians, YawRadians, DeckFootprint)`. Refusal codes: `GrazingCrossingAngle`, `CrossingOutsideBoundary`, `RequiresCulvertOrRoadBridge`.
- `FenceAndGatewayPlanner.Plan(FencePlanRequest(fences, linearFeatures, racks, currentYear, gateStates?))` → `FencePlan`: `Fences` (with `FenceElement` descriptors: kind, start/end, length, height, `PostStart`/`PostEnd`, yaw), `Gates` (`WoodlandAccessGate`, 3.95 m clear / 4.45 m posts), `Stiles` (`WalkingPathStile`, 1.385 m), `Enclosures` (`ProtectedEnclosure`: perimeter, area, `InstallationYear`, `Intact`/`Breached`, gates, `IsProtecting`), `Advisories` (`PostInspectionAdvisory`, age ≥ 15), `Refusals`, `IsProtectedFromDeer(x, z)`, `ToCanonicalText()`.
- `LandscapeLayoutPlan.Build(boundary, features, racks?, fences?)`: `Gateways` (`BoundaryGateway(GatewayId, FeatureKind, FeatureId, Position, WidthM, OutwardNormal)`), `Footbridges`, `CrossingRefusals`, `IsPlantingExcluded(x, z, marginM)`, `QueryRiparianInfluence(x, z)`, `EvaluateStemIntersections(LandscapeStemInput[])`, `TotalExcludedM2`/`Percent`, `BuiltInfrastructureLossM2`/`Percent`, `ToCanonicalText()`, `Sha256()`.
- `LandscapeRefusalCode`: one stable enum for every refusal.

## 3. Exact commands (run inside `Tools/MultiRackSitkaP1Lab`, Git Bash)

```bash
export PATH="$LOCALAPPDATA/Microsoft/dotnet:$PATH"; export DOTNET_ROOT="$LOCALAPPDATA/Microsoft/dotnet"
dotnet --version                       # 8.0.134
rm -rf tests/Core/LandscapeFeatures/bin tests/Core/LandscapeFeatures/obj   # clean start
dotnet restore tests/Core/LandscapeFeatures/SitkaP1.LandscapeFeatures.Tests.csproj
dotnet build tests/Core/LandscapeFeatures/SitkaP1.LandscapeFeatures.Tests.csproj -c Release --no-restore -m:1
dotnet run --project tests/Core/LandscapeFeatures/SitkaP1.LandscapeFeatures.Tests.csproj -c Release --no-build --no-restore   # run 1
dotnet run --project tests/Core/LandscapeFeatures/SitkaP1.LandscapeFeatures.Tests.csproj -c Release --no-build --no-restore   # run 2
```

## 4. Results

- Restore: exit 0.
- Build: exit 0. Verbatim summary:

```
Build succeeded.
    0 Warning(s)
    0 Error(s)
```

- Run 1: exit 0. Run 2: exit 0. The two outputs are **byte-identical** (`cmp`).

```
SUITE corridors: 12/12 passed, 0 failed
SUITE crossings: 7/7 passed, 0 failed
SUITE fences: 12/12 passed, 0 failed
SUITE layout: 8/8 passed, 0 failed
TOTAL: 39/39 passed, 0 failed
LANDSCAPE-SUMMARY checks=39 passed=39 failed=0 suites=4 digest=57689b8a0f60962b7a282a1f1ccf60e1fd64cd929ac794d607469447966e570b
```

The digest is the SHA-256 of the canonical text of a reference scenario built on the rectangular, L-shaped and U-shaped boundaries. It covers a stream with a 30° bend, two paths, a road, a rack, a deer enclosure with four gates, a stock fence with a stile, gateways, totals and a stem preview. A layout check asserts that this scenario is non-degenerate. The runner returns a non-zero exit code when any check fails.

Named cases (run 1, all PASS): see `tests/Core/LandscapeFeatures/*Tests.cs`. The requirements checklist maps each packet item to its case.

## 5. File-fence audit (at the code commit)

`git diff --name-only origin/integration/2d-sim...HEAD` → 28 files, all under the allowed prefixes:

```
Tools/MultiRackSitkaP1Lab/src/Core/LandscapeFeatures/{Canonical.cs, LandscapeRefusalCode.cs}
Tools/MultiRackSitkaP1Lab/src/Core/LandscapeFeatures/Crossings/CrossingPlanner.cs
Tools/MultiRackSitkaP1Lab/src/Core/LandscapeFeatures/Fences/{FenceAndGatewayPlanner.cs, FencePlan.cs, FenceTypes.cs}
Tools/MultiRackSitkaP1Lab/src/Core/LandscapeFeatures/Geometry/{ConvexPieces.cs, LandMath.cs, LandPoint.cs, LandscapeBoundary.cs, StripGeometry.cs}
Tools/MultiRackSitkaP1Lab/src/Core/LandscapeFeatures/Layout/LandscapeLayoutPlan.cs
Tools/MultiRackSitkaP1Lab/src/Core/LandscapeFeatures/LinearFeatures/{LandscapeCorridorPlanner.cs, LinearFeature.cs, LinearFeatureKind.cs, RiparianInfluence.cs}
Tools/MultiRackSitkaP1Lab/tests/Core/LandscapeFeatures/{CorridorPlannerTests.cs, CrossingPlannerTests.cs, FencePlannerTests.cs, Fixtures.cs, LayoutPlanTests.cs, Program.cs, SitkaP1.LandscapeFeatures.Tests.csproj, TestRunner.cs}
specs/multi-2d-everyday-landscape-features-engine-v1/{spec.md, plan.md, tasks.md, checklists/requirements.md}
```

- Files outside the four allowed prefixes: **0**. The handoff commit adds only `Docs/Handoffs/MultiRack-Simulation-20261211/everyday-landscape-features-p1/**`.
- `git diff --check origin/integration/2d-sim...HEAD`: clean (exit 0).
- `bin/` and `obj/` are ignored by `Tools/MultiRackSitkaP1Lab/.gitignore` (lines 10–11, verified with `git check-ignore -v`). The `.csproj` is tracked through the `!*.csproj` rule.
- No user-account paths in committed code or docs (scan for `C:/Users` and `/home/`: no matches).
- Untouched: `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `src/Core/Corridors/**` and every other Core module, `RngSalts.cs`, `src/Ui/**`, `tests/Core.Tests/**`, `.sln`, `SitkaP1.Core.csproj`, `Directory.Build.props`, the roadmap.

## 6. Assumptions and limits

- **Self-contained module.** It does not extend `Corridors.CorridorKind`; it duplicates about 300 lines of plain geometry so both modules stay isolated. Racks enter only as a local `RackCentrelineInput` (gates and gateways).
- **Stacking rule** (spec §3): checked pairs are any pair with a stream, plus road–road. Path–path and path–road are not checked. A checked feature ending inside another's clearance without meeting its centreline (a road T-junction) is refused. A centreline ending exactly on another counts as a junction.
- **Exclusion footprint:** paths exclude across the full verge; roads across the full corridor; streams across the 1.72 m half-width floor mask (not the full 4.0 m corridor). `IsPlantingExcluded` returns false outside the woodland.
- **Footbridge** deck axis follows the path; yaw is folded to [0, π). The stream tangent follows the stream's entered direction (no flow-direction claim).
- **Stile** snaps to the centre of the fence segment the path crosses (up to 2 m from the crossing point; both points are reported).
- **Gates** snap only to drawn fence lines. A gate on the bare woodland boundary needs a fence along it. Gates in the middle of an edge only; a crossing near a fence corner is refused `GateDoesNotFitOnEdge`.
- **Breaches** are stations along the fence; any breach marks the whole fence `Breached`.
- Calibration versus evidence is tabulated in spec §7. The 10 m riparian strip is a placeholder needing research. The 15-year post horizon comes from the packet's IS 436 reference and was not independently verified.

## 7. Not verified

- No Unity import, 2.5D/renderer drawing, annual-pipeline/ForestMaker/save/UI integration, browser or `/multi` behaviour.
- The full `tests/Core.Tests` suite was not run (this module is not referenced by `SitkaP1.Core.csproj` or the `.sln`).
- No independent review yet.
