# CCF Multi 2D — Corridor Foundation & Extraction Rack Planner V1 — Requirements / Acceptance Checklist

- **Spec ID:** `SPEC-multi-2d-corridor-extraction-racks-V1`
- **Spec status:** DRAFT — Part 1 IMPLEMENTING / VERIFYING (builder self-check; not an independent review)
- **Checklist owner:** Claude Opus 5.5 (Part 1 builder)
- **Implementation under test:** branch `feat/multi-2d-corridor-extraction-racks-engine-20261202-v1` (see the handoff for the exact SHA); base `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901`
- **Date:** 2026-12-02

A ticked item names the check(s) in `tests/Core/Corridors/DomainTests.cs` (and, after the review repair pass, `tests/Core/Corridors/ReviewRepairTests.cs`, suite s12) that prove it. Original build: 60/60 passed. After the repair pass: 75/75 passed in two separate processes with byte-identical output. Unticked items state why.

## Functional requirements (spec §4–§8)

- [x] Boundary polygon refuses <3 vertices, non-finite, repeated, zero-size and self-intersecting rings — evidence: s01 "boundary validation refuses …"
- [x] Boundary is canonicalised (rotation and reversal independent) — evidence: s01 "boundary canonical form …"; s10 "Year-0 ids and coordinates identical for rotated and reversed …"
- [x] Rectangular clipping of the centreline and of the half-width strip — evidence: s01 "rectangle: centreline clipped …", "rectangle: strip half outside …"
- [x] Irregular / concave clipping, including a split into several pieces and a centreline on a boundary edge — evidence: s01 "concave U: one line splits …", "concave U: centreline along the notch floor …"
- [x] Footprint (m²) inside the boundary — evidence: s01 rectangle, concave and mitred-bend checks; s03 45° analytic check
- [x] Exact point-in-corridor with the documented inclusive edge policy (inside / on edge / on flat end / 1e-6 m beyond is outside) — evidence: s01 "point-in-corridor …", "mitred bend …"
- [x] Corridor length on straight and multi-segment polylines, including clipped length across a vertex — evidence: s02 first two checks
- [x] Centreline-to-centreline spacing (parallel and non-parallel) — evidence: s02 "parallel set spacing 18 m …", "non-parallel neighbours …"
- [x] Geometry refusal reasons (too few points, zero-length, bend > 90°, segment too short for bend, self overlap, non-finite, width ≤ 0) — evidence: s02 "geometry refusals …"
- [x] Rotation is clockwise and exact at 90° — evidence: s02 "rotation is clockwise …"
- [x] `CorridorRecord.WidthM` valid 3.0–5.0 m inclusive, refused just outside — evidence: s04 "CorridorRecord accepts 3.0 and 5.0 m …"
- [x] Kind seam profile (ER, 3.0–5.0, default 4.0) — evidence: s04 "kind profile …"
- [x] Traffic forward hook defaults (Unrecorded, 0) and harvested status not directly creatable — evidence: s04 "record defaults …"
- [x] Year-0 width 3.5–4.5 m enforced at the boundary values — evidence: s03 "generator width 3.4 and 4.6 refused …"
- [x] Year-0 spacing advisory: none at 16 / 18 / 20 m; Below at 15 m and Above at 22 m, with racks still produced — evidence: s03 first three checks
- [x] Year-0 excluded m² and % on known fixtures — evidence: s03 "90 x 60 m …" (1200 m², 22.22 %), "concave U at 90 degrees …" (320 m²), "edge offset 0 …" (1080 m²), "oblique 45 degrees …" (analytic)
- [x] `IsInsideUnplantedRack` inside / outside / margin-inclusive at half-width + margin / outside woodland / negative margin refused — evidence: s03 "IsInsideUnplantedRack …"
- [x] Spacing below the width is a hard geometric error, not advice — evidence: s03 "spacing narrower than the rack width …"
- [x] Planner stem intersection preview exact on a known fixture — evidence: s05 "exact intersecting stems per rack …"
- [x] Crop Tree in a rack: warning, never pending, remains `IsCropTree` — evidence: s05 "Crop Tree inside a rack …"
- [x] Stems outside the stand boundary never intersect — evidence: s05 "stems outside the stand boundary …"
- [x] Confirm emits exact add / remove / unchanged sets keyed by corridor id — evidence: s06 "first confirmation …", "edit + re-confirm (+2 m) …", "edit + re-confirm (+3 m) …"
- [x] Zero duplicate pending ids after edit + re-confirm, including a shared-edge stem — evidence: s06 "edit + re-confirm (+2 m) …", "touching racks share an edge stem …"
- [x] Confirm never approves or executes — evidence: s06 "first confirmation …", "confirming never approves …"
- [x] Cancelled rack withdraws its pending ids once — evidence: s06 "deleted (cancelled) rack …"
- [x] Reopen at 0 executions cancels nothing — evidence: s07 "reopen with zero executions …"
- [x] Edit cancelling approved-but-unexecuted work sets `RequiresConsentToCancelApprovedWork = true`; refused without consent, applied with consent — evidence: s07 "edit that would cancel …", "with consent …", "delete with approved work …"
- [x] Geometry lock at ≥ 1 execution: move, rotate, resize, delete and reopen refused with `GeometryLockedAfterExecution`, no mutation — evidence: s08 "move, rotate, resize, delete and reopen …"
- [x] Executed removals never reversed or re-pended — evidence: s08 "executed removals are never reversed …"
- [x] Execution reports validated (approved only, non-empty, not while reopened, cumulative) — evidence: s08 "execution reports …"
- [x] Overlap (minClearance < width) rejected; equality accepted; mixed widths use the mean; crossing racks rejected; confirm atomic — evidence: s09 first four checks
- [x] Zero clipped length rejected — evidence: s09 "rack entirely outside the stand …"
- [x] Ids ER-001, ER-002, … deterministic, never reused, independent of input order — evidence: s10 all checks
- [x] Determinism in-process — evidence: s11 both checks

### Independent review repairs (F-001..F-007)

- [x] Year-0 mouths: parallel boundary edges and edges running back beside the rack never extend a mouth; edge-aligned and vertex exits keep exact endpoints; no spurious merge across a gap — evidence: s12 "F-001a …", "F-001b …", "F-001c …", "F-001d …"
- [x] Planner spacing advice reports every adjacent pair (order-independent, no rounding-dependent drops) — evidence: s12 "F-002a …", "F-002b …", "F-002c …"
- [x] Non-finite query points are outside every corridor and boundary; non-finite spacing throws — evidence: s12 "F-003a …", "F-003b …"
- [x] Intersection preview excludes stems executed through any rack — evidence: s12 "F-004 …"
- [x] Overlapping extended Year-0 intervals merge to their exact union — evidence: s12 "F-005 …"
- [x] Negative confirmation year and null boundary arguments are rejected with argument exceptions — evidence: s12 "F-006a …", "F-006b …"
- [x] Adjacent folded-back boundary edges refused; Year-0 spacing exactly equal to the width accepted — evidence: s12 "F-007a …", "F-007b …"

## Player / user workflow

- [ ] The intended workflow is reachable and understandable. — Not applicable to Part 1: no UI. Part 2.
- [ ] Required feedback, affordances and failure / empty / edge states behave as specified. — Engine-level reason codes are tested. Player-facing presentation is Part 2.
- [x] The implementation does not add unapproved player-facing behaviour. — evidence: no UI or strings outside the isolated module; the module is not wired anywhere.

## Authority and evidence

- [x] Implementation follows the spec and plan in this folder. — builder self-assessment; an independent review is still required.
- [x] Evidence classifications in the spec are present (spec §9).
- [x] No unlabelled pseudo-empirical coefficients or invented ecological claims. Every numeric constant is labelled in spec §9.

## Save / backward compatibility

- [x] Save impact matches the spec: none (no I/O in the module).
- [ ] Old saves, missing fields and Reference Future behaviour are correct. — Not applicable: no persistence in Part 1.
- [x] No unapproved migration or schema change.

## Security / write-back

- [x] Validation and refusal codes match spec §11; nothing in the module approves or executes felling (s06, s08).

## Acceptance criteria (spec §13)

- [x] AC-1 — evidence: s01
- [x] AC-2 — evidence: s02
- [x] AC-3 — evidence: s03
- [x] AC-4 — evidence: s04
- [x] AC-5 — evidence: s05
- [x] AC-6 — evidence: s06
- [x] AC-7 — evidence: s07
- [x] AC-8 — evidence: s08
- [x] AC-9 — evidence: s09
- [x] AC-10 — evidence: s10
- [x] AC-11 — evidence: G3 in the handoff (two process runs, `cmp` byte-identical, same SHA-256)
- [x] AC-12 — evidence: G1 / G2 / G4 in the handoff; csproj has a single `Compile Include` of `../../../src/Core/Corridors/**/*.cs`

## Spec conformance

- [x] Implementation matches the spec in this folder (builder self-check).
- [x] Interpretations fixed by the builder are recorded in the handoff.
- [x] Unresolved product decisions are listed (spec §15), not hidden.

## Verdict

- **Spec conformance:** NOT VERIFIED (independently) — the builder's self-check passes; the verdict belongs to the reviewer.
- **Implementation correctness:** NOT VERIFIED (independently). The original review returned NEEDS CHANGES (F-001..F-007). After the repair pass, 75/75 builder checks pass; re-review pending.
- **Notes:** no Unity, browser, integration or save verification applies to Part 1.
