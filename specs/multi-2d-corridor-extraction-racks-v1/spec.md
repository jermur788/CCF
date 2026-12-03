# CCF Multi 2D — Corridor Foundation & Extraction Rack Planner V1 — Specification

- **Spec ID:** `SPEC-multi-2d-corridor-extraction-racks-V1`
- **Feature ID:** `multi-2d-corridor-extraction-racks-v1`
- **Status:** `DRAFT — Part 1 (isolated pure-.NET engine) IMPLEMENTED on the feature branch; independent review returned NEEDS CHANGES (F-001..F-007); repair pass applied, pending re-review`. The settled decisions in §2 are the owner-approved locked architecture from the Part 1 task packet; they are stated as settled, not as open questions.
- **Owner:** Overall Manager (coordinator: DeepSeek V4.1 Flash). Part 1 author: Claude Opus 5.5 (Primary Builder).
- **Created:** 2026-12-02
- **Last updated:** 2026-12-02
- **Decision log references:** D-064 (Rack V2 contract, including OPEN-3 reopen / geometry lock). D-071 is context: it keeps Scenario One on headland-parallel Rack V2. This 2D engine does not change Scenario One.
- **Milestone:** 2D simulator (`integration/2d-sim`) — corridor and extraction-rack foundation, Part 1 of 2.
- **Base commit:** `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901` (`origin/integration/2d-sim`)
- **Canonical context commit:** `bdeb6a324acaf4129c10fb0846faac8b64974360` (`origin/main`)
- **Part 1 branch:** `feat/multi-2d-corridor-extraction-racks-engine-20261202-v1`
- **Related evidence:** `specs/scenario-one-objective-1-rack-planning-field-marking-v2/spec.md` (D-064 Rack V2), `Docs/Project/decision-log.md` D-064 row, Part 1 handoff `Docs/Handoffs/MultiRack-Simulation-20261202/corridor-extraction-racks/BUILDER-RESULT.md`.
- **Supersedes / superseded by:** none.
- **Scope boundary:** Part 1 is an isolated pure-BCL engine under `Tools/MultiRackSitkaP1Lab/src/Core/Corridors/**` plus a standalone offline test executable. It is **not** merged and **not** wired into `AnnualPipeline`, `MultiAreaContinuation`, ForestMaker, saves, UI, `/multi`, Unity or a browser.

## 1. Product intent

Extraction racks are the machine corridors a forester plans so timber can be taken out of a stand. Where they go, how wide they are and how far apart they sit has visible, lasting consequences: ground that is never planted, trees that must be removed, and future access. The 2D simulator needs one honest, deterministic corridor model that serves two situations:

- **Mode A — Year 0 (bare land / new woodland creation):** lay out unplanted racks before planting, so planting generators leave those strips tree-free and the player sees how much ground the rack network takes.
- **Mode B — established stand:** plan racks through existing trees, see exactly which stems each rack would remove (and which Crop Trees it would hit), and hand the removals to the existing Work Plan as pending work only, under the D-064 safety contract.

## 2. Settled decisions (owner-approved, locked for Part 1)

1. Pure C# under `src/Core/Corridors/**` only. No Unity, UI, `AnnualPipeline`, `MultiArea`, ForestMaker, save files or Part 2 integration.
2. Shared geometry foundation types `CorridorRecord`, `CorridorKind`, `CorridorStatus`, `CorridorGeometry` with stable ids `ER-001`, `ER-002`, …
3. `CorridorKind.ExtractionRack` only, with a clean seam for later corridor kinds (forest roads, footpaths, watercourses) that reuse the same geometry and clipping. No speculative rules for those kinds.
4. Centreline is an ordered `(X, Z)` polyline in flat local metres. Straight two-point racks and multi-segment polylines are both supported.
5. `WidthM` default 4.0 m; record range 3.0–5.0 m (rejected outside).
6. `CorridorStatus`: `Draft`, `Planned`, `ActiveUnplanted`, `ActiveHarvested`, `Cancelled`. Records carry `CreatedYear`, `ConfirmedYear`, `LockedAfterFirstExecution`, `ExecutedRemovalCount`.
7. The module defines its own boundary polygon type and does not reference `WoodlandImport.WoodlandBoundary` (§4.1).
8. Mode A generator width range 3.5–4.5 m; spacing default 18.0 m; advisory band 16.0–20.0 m; advisory only, never a hard block.
9. Mode B reuses the D-064 contract without the Unity-only spray-marking mechanics: confirm creates pending work only, re-confirmation reconciles without duplicates, reopen at zero executions, consent before cancelling approved work, permanent geometry lock after the first execution.
10. Forward hook: read-only `TrafficPassCount` and `SurfaceConditionBand` (default `Unrecorded`) per corridor. No rutting logic.

## 3. Terminology

- **Extraction rack** — the cleared machine corridor used to extract timber (working width about 3.5–4.0 m). This is what `CorridorKind.ExtractionRack` models.
- **Management rack** — a broader woodland planning division. **Not** modelled by this feature, and must not be confused with an extraction rack.
- New type names, comments and player-facing strings in this module do not use the words "lane" or "area". Ground measures are called *footprint* or *excluded ground* and are expressed in square metres (`FootprintM2`, `ExcludedGroundM2`, `WoodlandM2`).

## 4. Geometry contract

All coordinates are `double` metres on a flat plane, +X east, +Z north. The shared tolerance is `CorridorTolerances.GeometryEpsilonM = 1e-9` m.

### 4.1 Boundary polygon (`CorridorBoundaryPolygon`)

- Built only through `TryCreate(vertices)`. Refused with an explicit `BoundaryRejectionReason`: fewer than 3 vertices, a non-finite vertex, consecutive repeated vertices, zero enclosed size (≤ 1e-9 m²), or self-intersection (non-adjacent edges within 1e-9 m, or adjacent edges folding back). An explicit closing vertex equal to the first is accepted and stripped.
- Concave (irregular) rings are supported.
- **Canonical order:** stored counter-clockwise, starting at the vertex with the smallest X (then the smallest Z). Any rotation or reversal of the same ring yields bit-identical results.
- `FootprintM2` is the exact shoelace value.
- `Contains(p)` is **edge-inclusive**: within 1e-9 m of any edge counts as inside; otherwise the even-odd crossing rule decides. A non-finite point (NaN or infinite coordinate) is never inside (fail closed).
- **Why a separate type:** the corridor module must compile alone (its test project compiles only `src/Core/Corridors/**`), and the importer's type carries import provenance and issue reporting that corridor maths does not need. Part 2 adapts a `WoodlandBoundary` by passing its vertices.

### 4.2 Corridor geometry (`CorridorGeometry`)

- Built through `TryCreate(centreline, widthM)`. Refused with `CorridorGeometryReason`: fewer than 2 points, non-finite coordinate, width not finite or ≤ 0, a segment ≤ 1e-9 m long, a bend sharper than 90° (`BendTooSharp`), a segment too short for its mitre joins (`SegmentTooShortForBend`), or footprint pieces that overlap each other (`SelfOverlappingFootprint`). Width *range* checks belong to the corridor kind (§4.4), not to geometry.
- **Footprint:** every centreline segment owns one convex piece of half-width W/2. Corridor ends are flat (perpendicular "butt" ends). At a bend, neighbouring pieces meet on the bend bisector (mitre join), so they share one edge and never overlap. The footprint of a valid mitred strip equals width × centreline length exactly.
- **Point-in-corridor (`ContainsPoint`):** exact convex-piece test with an **inclusive edge policy**. A point within 1e-9 m of the footprint edge, including the flat ends and the mitre corners, is inside. A point 1e-6 m beyond is outside. A non-finite point is never inside (fail closed).
- `ClipCentreline`, `ClippedLengthM` and `FootprintWithinM2` throw `ArgumentNullException` for a null boundary.
- **Length:** `LengthM` is the full centreline length. `ClippedLengthM(boundary)` is the length inside the boundary.
- **Boundary clipping:** `ClipCentreline(boundary)` cuts each segment wherever it meets a boundary edge (including collinear overlaps), keeps each sub-interval whose midpoint is inside the boundary (edge-inclusive) and joins pieces that continue across a vertex. A concave boundary can yield several pieces. A centreline lying on a boundary edge counts as inside.
- **Footprint within the boundary (`FootprintWithinM2`):** each convex piece is intersected with the boundary ring by Sutherland–Hodgman clipping (subject = boundary, clip = convex piece), and the shoelace values are summed. This is exact for concave boundaries. Pieces never overlap, so the sum is the true footprint inside the stand.
- **Edits:** `Translate(dx, dz)`; `Rotate(degrees, pivot)`, clockwise (compass sense), exact at multiples of 90°; `WithWidth(w)`. Each re-validates through `TryCreate`.

### 4.3 Spacing and clearance definitions

- **Centreline spacing / minClearance(A, B)** is the minimum Euclidean distance between the **in-stand (clipped) centrelines** of A and B, computed exactly as segment-to-segment distance (0 when they cross). It is **centreline-based, not edge-to-edge**.
- **Overlap rejection:** a pair is rejected when `minClearance < (WidthA + WidthB) / 2 − 1e-9`. When both widths are equal this threshold is exactly `widthM`, as the task packet specifies. Exactly equal is **accepted**: the strips touch but do not overlap. Edge-to-edge clearance can be derived as `minClearance − (WidthA + WidthB) / 2`. This centreline test is exact for straight strips and for parallel strips. It does not bound the outer corner of a mitred bend, which sits `halfWidth / cos(turn / 2)` from the bend vertex (`halfWidth × √2` at a 90° bend), so two non-parallel racks where one bends can pass the clearance test while their outer mitre corners still overlap slightly (simplified simulation rule).
- **Spacing advice (adjacent pairs)** uses the same distance, classified against the recommended band (§6). Two non-cancelled racks A and B form an **adjacent pair** unless some third non-cancelled rack C is closer to both of them than they are to each other, i.e. unless `minClearance(A, C) < minClearance(A, B) − 1e-9` **and** `minClearance(C, B) < minClearance(A, B) − 1e-9` (a relative-neighbourhood-graph rule on the minClearance table). Every adjacent pair is reported once, ordered by the sequence number of A, then of B. The rule reads only the symmetric distance table, so the reported pairs do not depend on the order in which racks were created or listed. Near-ties within 1e-9 m keep a pair rather than hiding it, so floating-point rounding cannot drop an adjacent pair. Pairs with no in-stand centreline (infinite distance) are not reported. Limitation (simplified rule): a short third rack lying between two long racks can still hide their pair.

### 4.4 Records, kinds and ids

- `CorridorKindRules.For(kind)` is the extension seam. `ExtractionRack` uses prefix `ER` and widths 3.0–5.0 m inclusive (exact comparison, no tolerance), default 4.0 m. A future kind adds an enum value and one profile. It reuses geometry and clipping unchanged and brings its own domain rules.
- Ids are `PREFIX-NNN`: the sequence number zero-padded to at least three digits (`ER-001` … `ER-999`, `ER-1000`). Only the exact formatted spelling parses back. Sequence numbers come from a counter, are never reused (including after deletion) and never depend on hash or dictionary order.
- `CorridorRecord` is immutable and created through `TryCreate(id, kind, status, geometry, createdYear, confirmedYear?)`. It is refused for a malformed id, missing geometry, width outside the kind's range, `createdYear < 0` or `confirmedYear < createdYear`, or initial status `ActiveHarvested`. That status is reachable only through an executed-removal report.
- `Traffic` defaults to `TrafficPassCount = 0`, `SurfaceConditionBand.Unrecorded`. It is a read-only forward hook. No code in this module reads or changes it.

## 5. Status lifecycle

| From | Event | To | Notes |
|---|---|---|---|
| — | Mode B create (single rack or parallel set) | `Draft` | creates no work |
| — | Mode A generate | `ActiveUnplanted` | `ConfirmedYear = CreatedYear = request year` |
| `Draft` | `ConfirmPlan(year)` (whole plan valid) | `Planned` | `ConfirmedYear = year`; pending removals handed over |
| `Planned` | edit or `Reopen` (0 executions) | `Draft` | reopening cancels nothing |
| `Draft`/`Planned` | `Delete` (0 executions) | `Cancelled` | kept so the id is never reused; pending ids withdrawn at next confirm |
| `Planned` | executed-removal report (≥ 1) | `ActiveHarvested` | `LockedAfterFirstExecution = true`; permanent |
| `ActiveHarvested` | move / rotate / resize / delete / reopen | refused | `GeometryLockedAfterExecution`, no mutation |
| `Cancelled` | any edit | refused | `CorridorCancelled` |

## 6. Spacing guidance (advisory only)

- Recommended band **16.0–20.0 m inclusive** (with the 1e-9 tolerance), centreline to centreline. It is shared by Mode A target spacing and Mode B adjacent-rack spacing.
- Outside the band the result carries an explicit `SpacingAdvisory` value (`BelowRecommendedBand` / `AboveRecommendedBand`). It is **never** a hard block, never a free-text warning, and never presented as the one correct layout.
- Mode A default target spacing is 18.0 m.
- **Separate from advice:** racks closer than their own width physically overlap. That is a hard geometric error: `SpacingBelowWidth` in Mode A, `OverlappingRacks` in Mode B. It is not spacing advice.

## 7. Mode A — Year-0 unplanted racks (`Year0RackLayoutGenerator`)

**Inputs (`Year0RackLayoutRequest`):** boundary; `OrientationDegrees` (a compass bearing of the rack direction: 0 means racks run north–south, 90 east–west); `WidthM` (default 4.0, allowed **3.5–4.5 m** inclusive); `SpacingM` (default 18.0); optional `EdgeOffsetM` (default `SpacingM / 2`); `Year` (default 0).

**Hard errors (`Year0LayoutError`):** missing boundary, non-finite orientation, width outside 3.5–4.5 m (or non-finite), non-finite spacing, spacing below the width, negative or non-finite edge offset, negative year. A refused request returns no records, and its predicate is always false.

**Layout:** with `along = (sin θ, cos θ)` and `across = (cos θ, −sin θ)`, rack k sits at `across` offset `min_across + edgeOffset + k × spacing` for k = 0, 1, … while the offset is strictly below `max_across`. Each line spans the boundary's full `along` extent and is clipped to the boundary. A concave boundary can split one line into several racks. A line that only touches the boundary produces no rack.

**Rack mouths:** where a rack crosses the boundary obliquely, a flat end would leave a planted wedge beside the mouth. Each end is therefore extended outward by `halfWidth × |cot φ|` (φ = crossing angle against the boundary edge at that end), capped at 3 half-widths. Only boundary edges that run **across** the rack and **forward** (outward, away from the rack) from the end point bound the mouth. When the end sits on a boundary vertex, only the half of each incident edge that leaves that vertex counts. An edge parallel to the rack runs alongside it, not across its mouth, and an edge running back beside the rack needs no extension; neither extends the mouth. So a perpendicular exit is never extended, including one at a vertex shared with an edge the rack runs along. Extended intervals on the same line are sorted by `(start, end)` and those that meet are merged to their exact union (smallest start, largest end) into one rack. The record centreline includes the extension. `ClippedLengthM` still reports only the in-stand length, and footprint is always clipped to the boundary.

**Ids and order:** `ER-001` upward, ordered by line index k, then along the line.

**Outputs (`Year0RackLayoutResult`):** `Records` (all `ActiveUnplanted`); `ExcludedGroundM2` (Σ footprint within the boundary; racks never overlap because spacing ≥ width); `WoodlandM2`; `ExcludedGroundPercent = 100 × excluded / woodland`; `SpacingAdvisory`; `EffectiveEdgeOffsetM`.

**Planting-exclusion predicate:** `IsInsideUnplantedRack(x, z, clearanceMarginM)` is true when the point is inside the woodland (edge-inclusive), lies between a rack's two ends (inclusive), and lies within `halfWidth + clearanceMarginM` of that rack's centreline, measured perpendicular to the rack. **Margin-inclusive:** a point at exactly `halfWidth + margin` (within 1e-9 m) is inside. A negative or non-finite margin throws `ArgumentOutOfRangeException`.

**Relationship of ranges:** the generator range 3.5–4.5 m lies inside the record range 3.0–5.0 m, so every generated record also satisfies the record invariant. The two ranges are intentionally different: the generator offers the conventional working widths, and the record validates the broader envelope a planner may choose.

## 8. Mode B — established-stand planner (`ExtractionRackPlan`)

An immutable plan built from a boundary and a snapshot of `LivingStem(TreeId, X, Z, DbhCm, SpeciesId, IsCropTree)`. Stems must have unique non-empty ids, finite positions and DBH ≥ 0. They are stored sorted by `TreeId` (ordinal), so input order never matters. Every operation returns a new plan, or the **same plan instance unchanged** with an explicit `RackPlanReason`.

**Create:** `AddRack(centreline, widthM = 4.0, year)` and `AddParallelSet(anchor, orientationDegrees, spacingM, count 1–50, widthM, year)`. In a parallel set, rack k passes through `anchor + k × spacing × (cos θ, −sin θ)` and spans the boundary's full extent along the bearing. Creation is all-or-nothing.

**Edit:** `Move`, `Rotate` (clockwise about the midpoint of the first and last points), `Resize` (3.0–5.0 m), `Delete`, `Reopen`. Any geometry edit of a `Planned` rack returns it to `Draft`.

**Intersection preview:** `PreviewIntersections()` lists, per non-cancelled rack, the exact stems whose **position (stem centre)** is inside both the rack footprint and the stand boundary (edge-inclusive), excluding every stem already executed through **any** rack in the plan (the same plan-wide exclusion confirmation uses). Crop Trees caught inside are listed in `CropTreeWarningTreeIds`. **The planner never unmarks or reclassifies a Crop Tree, and never puts one in a pending set.**

**Validation (`Validate`):** over all non-cancelled racks, including harvested ones (they still physically exist):
- `ZeroClippedLength`: in-stand centreline length ≤ 1e-9 m. Hard.
- `OverlappingRacks`: as defined in §4.3. Hard.
- Spacing readings with an advisory per adjacent pair (§4.3). Never blocking.

**Confirm (`ConfirmPlan(year)`):** **atomic.** If any hard issue exists, nothing changes and the delta is empty. Otherwise `Draft` → `Planned` (`ConfirmedYear = year`) and pending removals for every rack are reconciled into a `RackWorkOrderDelta`:
- Each eligible stem has exactly **one owning rack**. Eligible means inside the stand, inside at least one non-cancelled rack, not a Crop Tree, and not executed. A rack that already holds the stem as pending keeps it while it still covers it. Otherwise the lowest sequence number wins. **No tree is ever pending twice.**
- Per corridor id (ordered by sequence; ids sorted ordinally): `PendingFellTreeIdsToAdd`, `PendingFellTreeIdsToRemove`, `UnchangedTreeIds`, `ApprovedTreeIdsToCancel` (the subset of removals that were approved), `CropTreeConflictTreeIds` (advisory).
- Cancelled racks appear once, to withdraw their pending ids, and then leave later deltas.
- **Confirming never approves and never executes.** The delta has no approve or execute field. The approved set is never extended, and executed counts never change.

**Work Plan reports (facts only):** approval and execution happen in the Work Plan (Part 2). They are reported back as follows:
- `ReportApprovedWork(id, treeIds)` replaces the approved-but-unexecuted set. Every id must be currently pending (`TreeNotPending`).
- `ReportExecutedRemovals(id, treeIds)` requires non-empty ids (`EmptyReport`). Each id must be approved (`TreeNotApproved`). The rack must not be reopened as `Draft` (`ExecutionReportWhileReopened`). The call adds to `ExecutedRemovalCount`, sets `LockedAfterFirstExecution`, sets status `ActiveHarvested`, and moves the ids out of pending and approved into a permanent executed set. **Executed trees are never reversed and never made pending again**, even if the stem snapshot has not yet been refreshed.

**Reopen and consent (D-064 OPEN-3):**
- `ExecutedRemovalCount == 0`: the rack may be reopened and edited. Reopening alone cancels nothing.
- If an edit or delete would stop covering approved-but-unexecuted trees, those trees would be cancelled at the next confirmation. Without `consentToCancelApprovedWork: true` the edit is **refused** (`ConsentRequiredToCancelApprovedWork`, plan unchanged). With consent it is applied. In **both** cases the result reports `RequiresConsentToCancelApprovedWork = true` and lists `ApprovedTreeIdsToCancel`. Edits that keep every approved tree covered need no consent and report `false`.
- `ExecutedRemovalCount ≥ 1`: permanently geometry-locked. Move, rotate, resize, delete and reopen are refused with `GeometryLockedAfterExecution`, with no mutation, even when consent is given.

## 9. Evidence classification

| Statement | Class |
|---|---|
| Extraction racks are machine corridors for timber extraction, distinct from broader management planning divisions; working width about 3.5–4.0 m | (a) established forestry knowledge as stated by the owner's task packet; this author did not re-verify a CCF-book page for the width figure |
| 16–20 m rack spacing | (a) **conditional early-transformation guidance**, CCF book p. 40 (as recorded in D-064). Used as a **recommended band**, never a universal rule |
| Confirm creates pending work only; reconcile without duplicates; consent before cancelling approved work; geometry lock after first execution; executed removals never reversed | accepted product decision (D-064 incl. OPEN-3), not a forestry claim |
| Crop Trees are not rack removals; a Crop Tree in a rack is a warning | game rule carried from Rack V2 (a Crop Tree cannot also be a rack removal), not a forestry claim |
| Flat plane; straight or mitred strips with flat ends; max 90° bend; stem treated as its centre point (DBH and crown ignored for intersection); edge-inclusive tolerance; centreline-based clearance; Year-0 mouth extension; single-owner tie-break | (b) simplified simulation rules |
| 4.0 m default width; 3.0–5.0 m record range; 3.5–4.5 m generator range; 18 m default spacing; edge offset = spacing / 2; mouth-extension cap 3 half-widths; parallel-set limit 50 | (c) deliberate gameplay calibration (owner-locked values are marked as such in §2) |

No ecological coefficient is introduced. Excluded ground is geometry, not a claim about productivity.

## 10. Save / backward compatibility

No save impact. Part 1 writes no files and touches no schema. `CorridorStatus`, `SurfaceConditionBand` and the reason enums use explicit integer values so a later persistence task can store them stably. Persistence is Part 2+ and needs its own approval.

## 11. Security / write-back

No I/O, network, reflection or unsafe code. All player-shaped input (geometry, widths, spacing, ids, reports) is validated and refused with explicit reason codes. Programmer-contract violations (duplicate stem ids, null arguments, a negative confirmation year or one earlier than a draft's creation year, a negative clearance margin, a non-finite spacing passed to `RecommendedRackSpacing.Classify`) throw `ArgumentException` (including `ArgumentNullException`) or `ArgumentOutOfRangeException`. Non-finite query points are never inside a corridor or boundary (fail closed, never fail open). Destructive operations (delete, edits that cancel approved work) are gated as in §8. Nothing in this module can approve or execute felling.

## 12. Determinism

Same inputs on the same runtime and platform give bit-identical outputs. All maths is IEEE `double` in a fixed evaluation order. There is no randomness, wall clock, hashing-order dependence, or culture-dependent formatting. Tie-breaks: corridors by sequence number, tree ids by ordinal string order, Year-0 racks by line index then along-line position, adjacent spacing pairs by the order-independent rule of §4.3, and boundary vertices canonicalised (§4.1). Multiples of 90° use exact sine and cosine. Cross-platform bit-identity of `Math.Sin`/`Math.Cos` for non-axis angles is **not** claimed.

## 13. Acceptance criteria

- **AC-1** Rectangular and concave clipping, footprint within the boundary, and the inclusive point-in-corridor edge policy behave as §4.2 states.
- **AC-2** Straight and multi-segment lengths, and centreline spacing, are exact on the fixtures.
- **AC-3** Year-0: no advisory inside 16–20 m (inclusive ends); an advisory and still-produced racks below 16 m and above 20 m; widths outside 3.5–4.5 m refused; excluded m² and % correct on a known fixture; the predicate is inside / outside / margin-inclusive as §7 states.
- **AC-4** `CorridorRecord` enforces 3.0–5.0 m inclusive.
- **AC-5** Intersection preview is exact on a known stem fixture. A caught Crop Tree raises a warning and remains `IsCropTree`.
- **AC-6** The confirm delta has exact add / remove / unchanged sets keyed by corridor id. Edit + re-confirm produces zero duplicate pending ids. Confirming never approves or executes.
- **AC-7** Reopen is allowed at 0 executions. An edit cancelling approved-but-unexecuted work reports `RequiresConsentToCancelApprovedWork = true`.
- **AC-8** At ≥ 1 execution, move / resize / delete (and rotate / reopen) are refused with `GeometryLockedAfterExecution` and no mutation.
- **AC-9** Overlap (minClearance < width) and zero clipped length are rejected, and confirmation is refused.
- **AC-10** Ids `ER-001`, `ER-002`, … are deterministic and independent of input or dictionary order, and are never reused.
- **AC-11** The full suite summary is byte-identical across two separate process runs.
- **AC-12** The test executable builds with 0 warnings / 0 errors in Debug and Release, exits non-zero on any failure, and compiles only `src/Core/Corridors/**`.

## 14. Stop conditions

- Any change needed outside `specs/multi-2d-corridor-extraction-racks-v1/**`, `src/Core/Corridors/**`, `tests/Core/Corridors/**` or the Part 1 handoff folder.
- Wiring into `AnnualPipeline`, `MultiAreaContinuation`, ForestMaker, saves, UI, Unity or a browser (that is Part 2).
- Introducing approval or execution of felling inside this module.
- Adding road, footpath, watercourse or wet-ground rutting rules.

## 15. Open product decisions (for Part 2 / reviewer — not resolved by Part 1)

- **OPD-1** Part 2 must decide how the Work Plan applies `ApprovedTreeIdsToCancel` (D-064 requires consent before cancellation. Part 1 gathers consent at edit time).
- **OPD-2** Whether stem intersection should use stem diameter or crown (Part 1 uses the stem centre point only).
- **OPD-3** Whether Mode A racks should interact with Mode B (for example importing `ActiveUnplanted` racks into a later planner). Part 1 keeps them separate.
- **OPD-4** Persistence schema for corridor records and work tracking.
