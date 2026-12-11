# CCF Multi 2D — Everyday Landscape Features Engine V1 (Part 1) — Specification

- **Spec ID:** `SPEC-multi-2d-everyday-landscape-features-engine-V1`
- **Status:** DRAFT — Part 1 (isolated pure-.NET engine) implemented on the feature branch; not reviewed, not integrated.
- **Base:** `origin/integration/2d-sim` @ `f40a51020baaa2e97ea0e99495bbdc86815edec7`
- **Branch:** `feat/multi-2d-everyday-landscape-features-engine-p1-20261211-v1`
- **Author:** Claude Opus 5.5 (Primary Builder). **Created:** 2026-12-11
- **Scope boundary:** pure BCL engine under `Tools/MultiRackSitkaP1Lab/src/Core/LandscapeFeatures/**` and a standalone console test executable. Not wired into `AnnualPipeline`, `MultiArea`, ForestMaker, saves, UI, `/multi`, Unity or any renderer.

## 1. Intent

Walking paths, gravel forest roads, streams, footbridges, fences, gates and stiles are everyday woodland features. The 2D simulator needs one deterministic model that says where they go, what ground they take from trees, where they meet each other and the woodland edge, and whether a deer fence actually protects anything. Output is shaped so a later 2.5D renderer can draw straight from it.

## 2. Settled decisions (from the task packet)

1. Shared strip geometry (centreline, width, mitred convex pieces, clipping, footprints) is separate from feature domain rules (widths, exclusion, crossings, fences).
2. No hydrology physics, no pathfinding, no beauty scores, no RNG. Canonical ordering and invariant-culture output.
3. Flat local metres, +X east, +Z north. Shared tolerance 1e-9 m. Namespace `SitkaP1.Core.LandscapeFeatures`. The module defines its own boundary type and depends on no other Core source.

## 3. Linear features — `LandscapeCorridorPlanner`

| Kind | Id | Width (corridor) | Inner width | Tree exclusion | Notes |
|---|---|---|---|---|---|
| `WalkingPath` | `WP-nnn` | default 3.5 m soft verge, valid 3.0–4.0 | 1.4 m tread | full verge | soft; not built infrastructure |
| `ForestRoad` (gravel) | `FR-nnn` | default 5.5 m, valid 5.0–6.0 | 3.5 m running surface | full corridor, permanent | built infrastructure: loss m² and % recorded |
| `Stream` | `ST-nnn` | locked 4.0 m | 2.2 m water channel | 1.72 m half-width floor mask, permanent | 30° bend snap metadata; riparian query |

- All kinds carry 4.0 m snap metadata per centreline segment (`SnapRuns`: full modules, remainder, on-grid flag). Streams also carry `BendSnaps` (turn, nearest 30° grid turn, on-grid flag). Metadata never refuses.
- Width ranges are inclusive with exact comparison; a stream width other than 4.0 is refused.
- Geometry: ≥ 2 finite points, no zero-length segment, bends ≤ 90°, mitres fit, no self-overlap. Each refusal has a `LandscapeRefusalCode`.
- Clipping: the centreline is clipped to the boundary (rectangular or concave; may split). A feature with no length inside is refused `OutsideBoundary`. Footprints inside the woodland use exact Sutherland–Hodgman clipping.
- Refusals never consume an id. Ids follow acceptance order per kind.
- **Stacking rule (simplified simulation rule).** Checked pairs: any pair including a stream, and road–road. Path–path and path–road meet at grade and are not checked. Each in-woodland centreline is measured against the other's clearance capsules of radius r = (W1 + W2)/2 (strict interior). A crossing at angle θ explains a run of 2r / sin θ (the smallest sine of nearby segment pairs is used near bends). Any longer run is stacking → `OverlapsBuiltInfrastructure` with the conflicting id. Corridors that exactly touch are accepted. Stream–stream crossings are always refused. Known limit: a checked feature ending inside another's clearance without meeting its centreline (a T-junction) is refused.
- **Riparian influence** (`RiparianInfluence.Query`, `LandscapeLayoutPlan.QueryRiparianInfluence`): nearest stream within a 10 m strip beyond the channel edge; weight 1 in the channel, falling linearly to 0 at the strip edge. Read-only; it changes no moisture class.

## 4. Crossings — `CrossingPlanner`

- Walking path × stream (full centrelines): footbridge `FB-nnn` when the crossing angle to the stream axis is ≥ 45° and the centre and both deck ends lie inside the boundary. Record: span 3.9 m, deck 1.4 m, centre, stream tangent (stream segment direction), crossing angle (rad), deck yaw (rad, compass sense: 0 = +Z, positive towards +X, folded to [0, π) because a deck is symmetric). The deck follows the path.
- Refusals: `GrazingCrossingAngle` (< 45°), `CrossingOutsideBoundary`, and for every forest road × stream crossing `RequiresCulvertOrRoadBridge` (never a footbridge).
- Order: crossing feature order, then stream order, then station along the crossing feature.

## 5. Fences, gates, stiles — `FenceAndGatewayPlanner` (locked Pack 3)

- `PostAndWire` stock fence 1.15 m and `DeerMesh` 1.90 m, both on a 4.0 m segment pitch laid from each edge start (last segment may be shorter). Corner posts at every vertex.
- `WoodlandAccessGate` `GT-nnn`: 3.95 m clear opening, 4.45 m post-to-post, centred where a forest road or extraction rack centreline crosses a fence edge; refused `GateDoesNotFitOnEdge` when the posts would pass the edge ends, `GateOverlapsGatewayOrStile` when it would meet another gate. State `Closed` by default, overridable by gate id.
- `WalkingPathStile` `SL-nnn`: 1.385 m, snapped to the centre of the fence segment the path crosses. It has no posts and does not break the fence, so deer closure is kept. Refused on a gate opening, on a segment shorter than 1.385 m, or on a segment already holding a stile.
- **Zero-double-post rule:** every element is a `FenceElement` (segment or gate) with `PostStart`/`PostEnd`. Gates draw both posts. A segment draws its end post unless the next element is a gate; only the first element of an open fence draws a start post. Each post position is drawn exactly once.
- **Enclosure:** a deer-mesh fence forming a closed, non-self-intersecting, non-zero ring becomes `ProtectedEnclosure` `EN-nnn` (perimeter, area, installation year, `Intact`/`Breached`, attached gates). `IsProtectedFromDeer(x, z)` is an exact edge-inclusive point-in-polygon test and is true only when closed AND intact AND every attached gate is closed. Any breach or open gate exposes the whole enclosure. A post-and-wire fence never protects. An open or invalid deer ring yields a typed refusal record, not an enclosure.
- **Post durability:** `AgeYears ≥ 15` produces a read-only `PostInspectionAdvisory`. Nothing is degraded or deleted.

## 6. Layout snapshot — `LandscapeLayoutPlan`

- `Build(boundary, features, racks?, fences?)` computes crossings itself so they always agree.
- `BoundaryGateway` `BG-nnn` (`FeatureKind`, `FeatureId`, position, corridor `WidthM`, `OutwardNormal`) wherever a road, path, stream or extraction rack centreline touches or crosses the outer boundary. At a vertex the normal is the normalised sum of both edge normals. Collinear runs along an edge produce no gateway.
- `IsPlantingExcluded(x, z, marginM)` combines road, path and stream exclusion footprints and footbridge decks, edge-inclusive. It is false outside the woodland. A negative or non-finite margin throws.
- `EvaluateStemIntersections(stems)` uses a local `LandscapeStemInput(StemId, X, Z, IsCropTree)`. It lists stems inside any built feature (feature ids in canonical order) and gives Crop Trees an advisory. Read-only: inputs are never changed or unmarked.
- `TotalExcludedM2`/`%` and `BuiltInfrastructureLossM2`/`%` are exact unions (inclusion–exclusion over convex pieces, clipped to the boundary), so crossings are counted once.
- `ToCanonicalText()` / `Sha256()` give deterministic digestible output.

## 7. Calibration versus evidence

| Value | Status |
|---|---|
| Path 1.4/3.5 m, road 3.5/5.5 m, stream 4.0/2.2/1.72 m, 4.0 m pitch, 30° bend grid, footbridge 3.9 × 1.4 m, fence heights, gate 3.95/4.45 m, stile 1.385 m | Locked owner/art-pack values (Pack 1, Pack 3): rendering and gameplay calibration, not ecological evidence. |
| 45° minimum footbridge crossing angle | Gameplay/asset calibration. Geometric check: a 3.9 m span covers the 2.2 m channel down to about 34°. |
| 10 m riparian influence strip, linear weight | Gameplay placeholder. **Needs research** (for example riparian buffer guidance) before any ecological claim. |
| Road/stream exclusion is permanent; path verge excludes planting | Simplified simulation rule. Natural regeneration on path verges is not modelled (open question). |
| Any breach or open gate exposes the whole enclosure | Deliberate gameplay simplification. Real deer ingress through a gap is gradual. |
| Stock fence never excludes deer; deer mesh only as a closed ring | Owner-locked rule from the task packet. |
| 15-year post inspection horizon | Taken from the task packet's IS 436 service-life reference. Not independently verified in this lane; advisory only. |

## 8. Out of scope / later

Junction modelling (road–road T-junctions), culverts and road bridges, confluences, path–road stacking checks, hydrology, regeneration on verges, wiring into the annual pipeline, saves, UI and renderer. Gates on the bare woodland boundary need a fence line drawn along it.
