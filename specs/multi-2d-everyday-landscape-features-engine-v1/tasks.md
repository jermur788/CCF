# CCF Multi 2D — Everyday Landscape Features Engine V1 (Part 1) — Bounded Tasks

- **Spec ID:** `SPEC-multi-2d-everyday-landscape-features-engine-V1`
- **Owner / routing:** Claude Opus 5.5 (Primary Builder, effort high)
- **Last updated:** 2026-12-11

"DONE" means implemented and checked by the builder's gates. It does not mean independently reviewed or integrated.

| Task | Status | Scope | Verification |
|---|---|---|---|
| T-01 Spec quartet | DONE | `specs/multi-2d-everyday-landscape-features-engine-v1/**` | reviewer reads spec against the packet |
| T-02 Shared strip geometry and boundary | DONE | `src/Core/LandscapeFeatures/Geometry/**` | corridors suite (boundary, clipping, footprints) |
| T-03 Linear features (path, road, stream), widths, exclusion, stacking refusal, snap/bend metadata, riparian query | DONE | `LinearFeatures/**`, `LandscapeRefusalCode.cs` | corridors suite (12 checks) |
| T-04 Crossings (footbridge, grazing, outside, culvert-required) | DONE | `Crossings/**` | crossings suite (7 checks) |
| T-05 Fences, gates, stiles, enclosures, advisories, zero-double-post descriptors | DONE | `Fences/**` | fences suite (12 checks) |
| T-06 Layout snapshot (gateways, combined exclusion, stem preview, totals, canonical text) | DONE | `Layout/**`, `Canonical.cs` | layout suite (8 checks) + digest |
| T-07 Standalone test executable and handoff | DONE | `tests/Core/LandscapeFeatures/**`, `Docs/Handoffs/MultiRack-Simulation-20261211/everyday-landscape-features-p1/**` | gates 1–4 in the handoff |
| T-08 Independent review | NOT STARTED | — | reviewer |
| T-09 Part 2 integration (planting generators, Work Plan, saves, UI, renderer) | NOT STARTED | outside this fence | later packet |

Stop conditions used: any need to touch files outside the fence, any ecological number that would need to be invented (none were; calibration values are labelled in spec §7).
