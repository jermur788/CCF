# CCF Multi 2D — Everyday Landscape Features Engine V1 (Part 1) — Requirements Checklist

- **Spec ID:** `SPEC-multi-2d-everyday-landscape-features-engine-V1`
- **Status:** builder self-check (not an independent review)
- **Evidence:** named cases in `Tools/MultiRackSitkaP1Lab/tests/Core/LandscapeFeatures/*Tests.cs`

## Linear features

- [x] Path / road / stream clipping on rectangular and irregular (L, U) boundaries — corridors: "clipping on a rectangle …", "clipping on irregular L and U boundaries …"
- [x] Width validation (path 3.0–4.0, road 5.0–6.0, stream exactly 4.0) — corridors: "width validation …"
- [x] Degenerate / zero-length / non-finite / out-of-bounds / sharp-bend refusals with typed codes — corridors: "degenerate, zero-length …"
- [x] Overlap refusal (road stacked on stream, path along stream, stream × stream), touching accepted — corridors: "stacked built infrastructure is refused …"
- [x] Crossings are not stacking — corridors: "transverse crossings are not stacking …"
- [x] Exact `IsPlantingExcluded` edges and margins (path verge, road corridor, stream 1.72 m mask) — corridors: "IsPlantingExcluded edge checks …"
- [x] Road built-infrastructure loss m² and % — corridors: "forest road defaults …"; layout: "built-infrastructure loss …"
- [x] Stream 4.0 m straight / 30° bend snap metadata — corridors: "stream locked 4.0 m corridor …"
- [x] Read-only riparian strip — corridors: "riparian influence strip …"

## Crossings

- [x] Path × stream → 3.9 m × 1.4 m footbridge with accurate yaw — crossings: "perpendicular …", "oblique 60-degree …"
- [x] < 45° grazing refused, exactly 45° bridged — crossings: "exactly 45 degrees …"
- [x] Road × stream → `RequiresCulvertOrRoadBridge` — crossings: "road x stream …"
- [x] Outside crossings refused (centre or deck end) — crossings: "a crossing outside …", "a bridge whose deck end …"

## Fences

- [x] Closed deer mesh protects interior / not exterior — fences: "closed intact deer mesh …"
- [x] Single breach or one open gate exposes the whole enclosure — fences: "a single breach …", "one open access gate …"
- [x] Post-and-wire never claims deer exclusion — fences: "post-and-wire stock fence …"
- [x] ≥ 15-year advisory, read-only — fences: "post inspection advisory …"
- [x] Gate 3.95 m clear / 4.45 m posts; rack gates; gate-fit refusal — fences: "road gate snaps …", "extraction rack meeting a fence …"
- [x] Stile 1.385 m, no posts added, closure kept — fences: "walking-path stile …"
- [x] PostStart/PostEnd flags, zero overlapping posts (open, closed, gates, stiles) — fences: "open fence lays …", "closed fence …", "stile on a gate …"

## Layout

- [x] Boundary gateways: exact coordinates, widths, outward normals (road, path, stream, rack, corner, concave edge) — layout: "boundary gateways …", "boundary gateway on an irregular …"
- [x] Combined exclusion and exact excluded-area union — layout: "total excluded ground …", "IsPlantingExcluded combines …"
- [x] Stem preview flags stems and Crop Trees without mutating input (snapshot comparison) — layout: "EvaluateStemIntersections …"
- [x] Deterministic canonical text and SHA-256 digest, orientation independent — layout: "snapshot canonical text …"; runner digest line

## Not verified (out of scope)

- [ ] Unity import, 2.5D rendering, annual-pipeline integration, saves, UI. No such tools were used in this lane.
