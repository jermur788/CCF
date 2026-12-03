# Builder Result — Corridor Foundation & Extraction Rack Planner (Part 1, isolated pure-.NET engine)

- **Task:** CCF: Corridor Foundation & Extraction Rack Planner, Part 1 (isolated engine + spec quartet)
- **Role:** Primary Builder (sole writer). No subagents were used.
- **Worker identity:** Claude Opus 5.5
- **Date:** 2026-12-02
- **Branch:** `feat/multi-2d-corridor-extraction-racks-engine-20261202-v1`
- **Base (full SHA):** `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901` (`origin/integration/2d-sim` at task start; this is the merge-base of the branch)
- **Feature implementation commit (full SHA):** `af2640618e40451a215c41e36a6a9edbd1e391a0` (spec commit `7eb65d5c` + engine/tests commit `af264061`). This handoff is added in a third, docs-only commit on top; that commit's SHA is reported in the push report because a file cannot contain its own commit hash.
- **Canonical context commit:** `bdeb6a324acaf4129c10fb0846faac8b64974360` (`origin/main`, unchanged)
- **Status:** built and self-verified offline. **Not reviewed, not merged, not integrated.**

## Files added (no file changed or deleted)

| Path | Purpose |
|---|---|
| `specs/multi-2d-corridor-extraction-racks-v1/spec.md` | Contract: terminology, geometry, Mode A, Mode B, lifecycle, consent/lock, evidence labels |
| `specs/multi-2d-corridor-extraction-racks-v1/plan.md` | File breakdown, determinism/epsilon/tie-break policy, clipping choice, Part 2 boundary, risks |
| `specs/multi-2d-corridor-extraction-racks-v1/tasks.md` | T-01..T-07 done in this packet; T-08 (Part 2) not started |
| `specs/multi-2d-corridor-extraction-racks-v1/checklists/requirements.md` | Requirement checklist; each tick names its proving check |
| `Tools/MultiRackSitkaP1Lab/src/Core/Corridors/CorridorPoint2D.cs` | `(X, Z)` point; shared 1e-9 m tolerance |
| `…/Corridors/CorridorMath.cs` | Internal geometry helpers (distances, shoelace, Sutherland–Hodgman, exact-quadrant trig) |
| `…/Corridors/CorridorBoundaryPolygon.cs` | Own boundary type (canonical CCW, edge-inclusive `Contains`); documents why it is not `WoodlandBoundary` |
| `…/Corridors/CorridorKind.cs` | `CorridorKind`, kind-rules extension seam, `ER-NNN` id sequence |
| `…/Corridors/CorridorStatus.cs` | Status enum, `SurfaceConditionBand`, read-only traffic metadata hook |
| `…/Corridors/CorridorGeometry.cs` | Mitred-strip geometry, exact point test, clipping, footprint within boundary, edits |
| `…/Corridors/CorridorClipper.cs` | Internal centreline clipping, clipped length, min centreline distance |
| `…/Corridors/CorridorRecord.cs` | Immutable record; 3.0–5.0 m width invariant; execution lock |
| `…/Corridors/RackSpacing.cs` | `SpacingAdvisory` enum and the 16–20 m recommended band |
| `…/Corridors/Year0/Year0RackLayoutGenerator.cs` | Mode A generator, result, `IsInsideUnplantedRack` |
| `…/Corridors/Planning/RackPlanTypes.cs` | `LivingStem`, reason codes, preview, validation, `RackWorkOrderDelta` |
| `…/Corridors/Planning/ExtractionRackPlan.cs` | Mode B immutable planner (D-064 contract) |
| `Tools/MultiRackSitkaP1Lab/tests/Core/Corridors/SitkaP1.Corridors.Tests.csproj` | Exe; single `Compile Include="../../../src/Core/Corridors/**/*.cs"` |
| `…/tests/Core/Corridors/Program.cs`, `TestRunner.cs`, `TestFixtures.cs`, `DomainTests.cs` | Harness, fixtures, 60 checks in 11 suites |
| `Docs/Handoffs/MultiRack-Simulation-20261202/corridor-extraction-racks/BUILDER-RESULT.md` | This handoff |

## Spec quartet summary

The spec states the locked architecture from packet §4 as settled. In summary:

- **Shared geometry foundation:** a boundary type with a canonical vertex order; corridors built as mitred strips with flat ends; exact edge-inclusive point test; centreline clipping that handles concave boundaries; exact footprint inside the boundary (Sutherland–Hodgman against convex pieces); record and kind seam; ids `ER-001`…
- **Mode A:** parallel straight racks across the woodland, with mouth extension at oblique boundaries, excluded ground in m² and %, a margin-inclusive predicate and an advisory enum.
- **Mode B:** an immutable planner with an atomic confirm that emits pending-only deltas with a single owner per tree, consent-gated edits and a permanent geometry lock.
- **Evidence labels:** spec §9 separates (a) established knowledge, where 16–20 m is the CCF book p. 40 conditional early-transformation guidance used as a *recommended band*, (b) simplified simulation rules and (c) gameplay calibration.

### Interpretations the builder had to fix (please review)

1. **minClearance** is the minimum distance between the two racks' **in-stand (clipped) centrelines**. It is centreline-based, not edge-to-edge. A pair is rejected when `minClearance < (WidthA + WidthB) / 2`, which equals `widthM` when the widths match, exactly as the packet says. Exact equality (strips touching) is accepted.
2. **Consent model:** an edit or delete that would stop covering approved-but-unexecuted trees is **refused** unless `consentToCancelApprovedWork: true` is passed. In both the refusal and the consented application, the result reports `RequiresConsentToCancelApprovedWork = true` and lists `ApprovedTreeIdsToCancel`. The actual cancellation is left to Part 2, which applies the delta's `ApprovedTreeIdsToCancel`.
3. **ConfirmPlan is atomic.** Any hard issue (overlap or zero clipped length) blocks the whole confirmation, and nothing changes. The packet's "moves valid Draft racks to Planned" is read as "only a fully valid plan is confirmed".
4. **Crop Trees** caught in a rack are never placed in a pending set. They appear in `CropTreeConflictTreeIds` / `CropTreeWarningTreeIds` as advisory and never block confirmation. `IsCropTree` is never changed. (A rack-removal tree that is also a Crop Tree would conflict with Rack V2's exclusive marks.)
5. **Delete** sets status `Cancelled` and keeps the record, so the id is never reused and its pending ids are withdrawn once at the next confirm.
6. **Work Plan feedback** is modelled as fact reports: `ReportApprovedWork` and `ReportExecutedRemovals`. Executions must name approved trees and are refused for a reopened (`Draft`) rack. Executed ids are kept permanently and never re-pended, even if the stem snapshot is stale.
7. **Single owner per tree:** a stem inside two touching racks is pending in exactly one. The current holder keeps it; otherwise the lowest sequence number wins.
8. **Mode A spacing below the rack width** is a hard error (`SpacingBelowWidth`) because the racks would physically overlap. This is not the 16–20 m advisory, which never blocks.
9. **Mode A rack mouths** are extended by `halfWidth × |cot φ|` (capped at 3 half-widths) so oblique boundaries leave no planted wedge at the rack mouth. `ConfirmedYear = CreatedYear = request.Year` for `ActiveUnplanted` racks.
10. **Bends:** maximum 90° per vertex, joined with mitre joins. Stem intersection uses the stem **centre point**; DBH and crown are carried but not used (spec OPD-2).

### Range consistency (packet §5)

The ranges are consistent and implemented exactly as written:

- Record width: 3.0–5.0 m.
- Generator width: 3.5–4.5 m. It sits inside the record range, so every generated record satisfies the record invariant (tested).
- Mode A spacing: default 18 m, advisory band 16–20 m.
- Planner adjacent spacing: the same 16–20 m band.

One related point for the reviewer: the packet's terminology note describes a 3.5–4.0 m *working width*. That is descriptive guidance, and the 3.0–5.0 m record range is the validation envelope. I did not treat them as conflicting.

## Gate results

All commands ran inside WSL with `DOTNET_ROOT="$HOME/.dotnet"` and `PATH="$HOME/.dotnet:$PATH"`. `dotnet --version` printed **8.0.134**. `global.json` pins 8.0.133 with `rollForward: latestPatch`.

| Gate | Command | Observed result |
|---|---|---|
| G1 Debug build | `dotnet build Tools/MultiRackSitkaP1Lab/tests/Core/Corridors/SitkaP1.Corridors.Tests.csproj -c Debug --no-incremental` | exit 0; `Build succeeded.` / `0 Warning(s)` / `0 Error(s)` |
| G2 Release build | same with `-c Release --no-incremental` | exit 0; `Build succeeded.` / `0 Warning(s)` / `0 Error(s)` |
| G3 run twice | `bin/Release/net8.0/SitkaP1.Corridors.Tests > run1.txt`; again `> run2.txt`; `cmp run1.txt run2.txt` | run1 exit 0, run2 exit 0; `cmp`: byte-identical; both SHA-256 `4e4c89520a8fbca506358b096fc2a8a3db0ae267f1ac62776a339ab944bc77d7`; 74 lines; 60 `PASS`, 0 `FAIL`. A Debug-build run was also byte-identical to the Release run. |
| G4 failure exits non-zero | Copied `Directory.Build.props`, `global.json`, `src/Core/Corridors` and the five harness files to `/tmp/corr-g4-scratch` (**outside the repo**). Used `sed` to add one check `TestRunner.Eq(5, 4, "G4 scratch")` to the **scratch** `Program.cs`, then built and ran it. Deleted the scratch tree afterwards. | scratch build exit 0; scratch run **exit 1**; output `FAIL [s99-g4-scratch] deliberate false expectation: InvalidOperationException: Assertion failed (G4 scratch): expected '5', got '4'.` / `TOTAL: 60/61 passed, 1 failed` / `CORRIDORS-SUMMARY checks=61 passed=60 failed=1 suites=12 fingerprint=0fa9079a1b5ec936`. Nothing in the repository was modified, and no broken test was committed. |
| G5 file fence | `git status --porcelain=v1`; `git diff --stat origin/integration/2d-sim...HEAD`; `git rev-parse origin/main`; `git rev-parse origin/integration/2d-sim` (after `git fetch origin main integration/2d-sim`) | Status clean. Diff: 21 files, 3798 insertions, every path under `specs/multi-2d-corridor-extraction-racks-v1/`, `Tools/MultiRackSitkaP1Lab/src/Core/Corridors/` or `Tools/MultiRackSitkaP1Lab/tests/Core/Corridors/` (scripted prefix check: "all paths inside the four allowed prefixes"). `origin/main` = `bdeb6a324acaf4129c10fb0846faac8b64974360` ✔. **`origin/integration/2d-sim` = `4aa74016c134e4527628982646f6cdea01eb7f5d`, not the expected `19a35db0…`** — see the note below. Merge-base of HEAD with it = `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901`. `git ls-files` shows no `bin/` or `obj/`; both are ignored by `Tools/MultiRackSitkaP1Lab/.gitignore` (`bin/`, `obj/`) and listed as `!!` ignored. |

**G5 note — `integration/2d-sim` moved during the task.** Another lane's merge landed on `origin/integration/2d-sim` after this task started: `4aa74016`, "merge(2d-sim): spacious work plan, graphical history, option e deadwood and authentic intro art". Its eight new commits touch UI-redesign and handoff paths only. `git diff --name-only 19a35db0 origin/integration/2d-sim` has **no overlap** with any of this packet's four paths. As the packet requires, I kept the branch locked to base `19a35db0` and did **not** rebase or merge. The coordinator should decide whether to re-base before review. A merge would not conflict on these paths.

### Test counts and summary line

**60 checks executed, 60 passed, 0 failed**, in 11 suites:

| Suite | Checks |
|---|---|
| s01-clipping-footprint | 8 |
| s02-length-spacing | 7 |
| s03-year0-generator | 9 |
| s04-width-range | 4 |
| s05-intersection-preview | 3 |
| s06-work-order-delta | 7 |
| s07-reopen-consent | 6 |
| s08-geometry-lock | 4 |
| s09-overlap-zero-length | 6 |
| s10-id-sequence | 4 |
| s11-determinism | 2 |

Deterministic summary line (the final line of output):

```
CORRIDORS-SUMMARY checks=60 passed=60 failed=0 suites=11 fingerprint=0fa9079a1b5ec936
```

The fingerprint is the first 16 hex digits of the SHA-256 of a canonical text dump of four Year-0 layouts (rectangle, concave U, 45° square, concave U at 30°) plus a confirm / edit / re-confirm planner sequence. Numbers are formatted with `"R"` and `InvariantCulture`, with no timestamps or paths.

## Determinism statement

- **Guaranteed:** identical inputs on the same runtime and platform produce bit-identical records, deltas, readings and harness output. This was shown across two processes and across Debug and Release builds.
- **Arithmetic:** IEEE `double` in a fixed evaluation order. There is no randomness, wall clock, hash-order dependence or culture-dependent formatting.
- **Epsilon policy:**
  - One distance tolerance, `CorridorTolerances.GeometryEpsilonM = 1e-9` m, for every inclusive comparison (on-edge, touching, band ends, zero length).
  - Clipping de-duplicates cut parameters within 1e-12 and treats segments as parallel when `|r×s| ≤ 1e-12·|r||s|`.
  - Mode A matches a clipped rack end to its boundary edge within 1e-6 m.
  - Width ranges are exact, with no tolerance.
- **Tie-breaks:**
  - Boundary vertices are canonicalised (CCW, starting at the vertex with the smallest X, then Z).
  - Corridors are ordered by sequence number; tree ids by ordinal order.
  - Year-0 racks are ordered by line index, then along the line.
  - A tree's owner is its current holder, else the lowest sequence number.
  - Nearest-neighbour spacing ties go to the lower sequence number.
- **Exact angles:** multiples of 90° use exact sine and cosine.
- **Not claimed:** cross-platform bit-identity of `Math.Sin`/`Math.Cos` for non-axis angles.

## Known limitations and deliberate deferrals

- **Part 2 wiring is deferred:**
  - adapting `WoodlandBoundary` → `CorridorBoundaryPolygon`;
  - feeding living stems;
  - applying `RackWorkOrderDelta` to the atomic Pending → Approve → Execute Work Plan;
  - calling `ReportApprovedWork` / `ReportExecutedRemovals`;
  - using `IsInsideUnplantedRack` in Year-0 planting;
  - persistence, UI, and `AnnualPipeline` / `MultiAreaContinuation` / ForestMaker integration.
- **Wet-ground rutting logic is deferred.** Only the read-only `TrafficPassCount` / `SurfaceConditionBand.Unrecorded` hook exists.
- **ForestRoad, Footpath and Watercourse domain rules are deferred.** Only the `CorridorKindRules` seam exists.
- **Simplifications:**
  - Stem intersection uses the stem centre point.
  - Bends are limited to 90°.
  - Racks have flat ends.
  - Near-tangent Mode A mouths, below about 18°, can keep a small wedge because the extension is capped.
- **Not added to the solution:** the harness is not in `MultiRackSitkaP1Lab.sln`, matching the other isolated harnesses. The `.sln` is outside the allowed paths.
- **Not verified:** no Unity, browser, runtime-integration, save/load or rendered verification applies to or was performed for Part 1.

## Unresolved questions for the reviewer

1. Is refuse-without-consent (interpretation 2) the preferred shape, or should edits apply and only flag?
2. Should Crop Tree conflicts stay advisory (as implemented), or block confirmation?
3. Should the branch be re-based onto the moved `integration/2d-sim` (`4aa74016`) before review? There is no path overlap.
4. Spec §15 OPD-1 to OPD-4 (cancellation application, stem diameter or crown in intersection, Mode A ↔ Mode B interplay, persistence schema).

## Integrity statement

Nothing was merged, and no review branch was created. There was no force-push and no history rewrite. Only the explicit paths listed above were staged; `git add -A` and `git add .` were never used. No protected path was changed: `Assets/**`, `Packages/**`, `ProjectSettings/**`, `src/Ui/**`, `src/Core/MultiArea/**`, `Phase1/**`, `SpeciesWave2/**`, `NaturalProcesses/**`, `RngSalts.cs`, `tests/Core.Tests/**`, `Directory.Build.props`, `global.json`, `Docs/Project/**`, the frozen baselines and other lanes' worktrees are all untouched. No package, ProjectReference, Unity or .NET 10 was used. This document is a builder result, not a review or verdict.

---

## REPAIR RESULT — independent review findings F-001..F-007

- **Trigger:** independent review by Gemini 4 Neon on `review/multi-2d-corridor-extraction-racks-engine-20261202-v1` (`INDEPENDENT-REVIEW.md`). Verdict **NEEDS CHANGES**: CRITICAL 0, MAJOR 3 (F-001, F-002, F-003), MINOR 3 (F-004, F-005, F-006), NIT 1 (F-007).
- **Role:** Primary Builder (Claude Opus 5.5), doing the single bounded repair pass the task packet pre-authorises. No subagents were used.
- **Repaired from:** `ac9f45a87213080ef3ce564db285b17057374ed6` (clean worktree, verified before starting). Base is still `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901`, with no rebase and no merge.
- **Repair commit:** one new commit on top of `ac9f45a8`. This file cannot contain its own SHA, so the push report gives it.
- **Scope:** only the seven findings. No refactors, no new features. The only rename is the s02 check name below, which F-002 made inaccurate. No existing check was weakened, deleted or skipped.

### Findings → fixes

| ID | Severity | What changed | file:line (after repair) | Regression check(s), suite s12 | Evidence |
|---|---|---|---|---|---|
| F-001 | MAJOR | `MouthExtension` now takes the **outward** direction (`-along` at a piece start, `+along` at its end). It splits each boundary edge through the rack end into the half-edges leaving that point: one half-edge when the end is on a vertex of that edge, two when it is inside the edge. A half-edge contributes `halfWidth × forward / across` only when it runs **across** the rack (`across > 1e-9`) **and forward** (`forward > 0`), and the result is capped as before. Parallel edges (alongside the rack) and edges running back beside the rack contribute 0, so a parallel edge can no longer trigger the 6 m cap. | `src/Core/Corridors/Year0/Year0RackLayoutGenerator.cs:212-213` (outward direction passed), `:316-342` (`MouthExtension`), `:344-355` (`HalfEdgeExtension`), `:153` (`ParallelSinTolerance`) | `F-001a rectangle 90 x 60 at edge offset 0 …`; `F-001b concave U at x = 20 …`; `F-001c stepped polygon at x = 20 …`; `F-001d overhang with a 4 m gap …` | Each check failed on the pre-repair engine with the reviewer's symptom (see "Red before" below): ER-001 `(0,-6)`, end `z = 46`, end `(20,26)`, and one merged rack instead of two. All pass after the repair. F-001a also asserts `LengthM == ClippedLengthM` for every rack and the unchanged 1080 m². F-001c asserts `FootprintWithinM2 = 60` (was 64), and that `(21.5, 24)` is inside the boundary but `IsInsideUnplantedRack` is **false** there. |
| F-002 | MAJOR | `Validate()` now replaces single-nearest-neighbour pairing with an **adjacent-pair (relative-neighbourhood) rule**. Pair (A, B) is reported unless some third rack C has `d(A,C) < d(A,B) − 1e-9` **and** `d(C,B) < d(A,B) − 1e-9`. The rule reads only the symmetric distance table, so it is independent of rack order. Near-ties keep the pair, so 1-ULP rounding cannot drop it. Readings keep the existing sequence-number sort. `spec.md` §4.3 and §8, and `plan.md`, now describe this rule. | `src/Core/Corridors/Planning/ExtractionRackPlan.cs:297-322` (rule), XML doc at `Validate()`; `specs/…/spec.md` §4.3, §8, §12; `plan.md` (tie-break paragraph) | `F-002a four racks at x = 10, 28, 58, 76 …`; `F-002b uniform 4-rack AddParallelSet … every integer angle 0..89`; `F-002c adjacent pairs are independent of rack creation order` | Pre-repair results: F-002a reported 2 pairs, hiding the 30 m pair. F-002b failed first at **4°** with 2 pairs. F-002c lost the 28–58 pair. Post-repair: F-002a reports ER-001–002 (18, Within), ER-002–003 (**30, AboveRecommendedBand**) and ER-003–004 (18, Within). F-002b asserts the count (3), the exact pair ids and spacing 18 ± 1e-9 at each of the 90 angles. F-002c compares the in-order, shuffled and reversed creation orders by rack position. |
| F-003 | MAJOR | `CorridorGeometry.ContainsPoint` and `CorridorBoundaryPolygon.Contains` now return `false` for a non-finite point before any comparison. `RecommendedRackSpacing.Classify` throws `ArgumentOutOfRangeException` (carrying the offending value) for NaN or ±∞. | `src/Core/Corridors/CorridorGeometry.cs:167-170`; `CorridorBoundaryPolygon.cs:125-128`; `RackSpacing.cs:30-33`; `spec.md` §4.1, §4.2, §11 | `F-003a NaN and infinite query points are outside every corridor and every boundary`; `F-003b RecommendedRackSpacing.Classify throws …` | Pre-repair: `ContainsPoint(NaN,NaN)` returned true, and `Classify(NaN)` threw nothing. Post-repair: 7 non-finite points (NaN/NaN, NaN/0, 0/NaN, ±∞ in X, ±∞ in Z) are outside both the corridor and the boundary. NaN, +∞ and −∞ each throw exactly `ArgumentOutOfRangeException`. |
| F-004 | MINOR | `PreviewIntersections()` now excludes the **plan-wide** executed set, the same set `AssignStemOwners()` uses, through one helper `ExecutedTreeIds()`. For consistency the helper is also used by the confirm crop-conflict list and the edit consent check. Those two give identical results in every reachable state: Crop Trees are never pending and so never executed, and an approved id belongs to exactly one rack. | `src/Core/Corridors/Planning/ExtractionRackPlan.cs:229-230` (preview), `:353` (confirm), `:552` (owners), `:584-588` (`ExecutedTreeIds`, `StemsInside`) | `F-004 shared-edge stem executed via ER-001 before the snapshot refresh …` | Pre-repair, the ER-002 preview was `[S1]`. Post-repair, both previews are empty. ER-002 pending after confirm is empty, and its delta adds nothing, while the snapshot still lists S1. |
| F-005 | MINOR | Before the sweep-line merge, the along-line intervals are now **sorted by (Lo, Hi)**, and merging takes `Math.Min(Lo)` / `Math.Max(Hi)`, so overlapping extended intervals merge to their exact union. | `src/Core/Corridors/Year0/Year0RackLayoutGenerator.cs:217-226`; `spec.md` §7 | `F-005 piece [0,1] then piece [2,40] with a 3.2 m oblique mouth …` | Fixture: line x = 10 has a tooth at z 0..1, a gap at z 1..2, then a block whose mouth edge `(10,2)-(10.625,1)` has \|cot\| = 1.6, giving a 3.2 m extension and Lo = −1.2. Pre-repair start: `z = 0`. Post-repair start: `z = −1.2` (± 1e-9), end `(10,40)`, one rack. |
| F-006 | MINOR | (a) `ConfirmPlan(year)` throws `ArgumentOutOfRangeException` when `year < 0`, checked before the draft check. (b) `ClipCentreline`, `ClippedLengthM` and `FootprintWithinM2` call `ArgumentNullException.ThrowIfNull(boundary)`. | `src/Core/Corridors/Planning/ExtractionRackPlan.cs:338-341`; `CorridorGeometry.cs:200, 207, 217`; `spec.md` §4.2, §11 | `F-006a ConfirmPlan rejects a negative year …`; `F-006b ClipCentreline, ClippedLengthM and FootprintWithinM2 throw ArgumentNullException …` | Pre-repair, `ConfirmPlan(-5)` on an empty plan was accepted, and the null boundary threw `NullReferenceException`. Post-repair: −5 on an empty plan and −1 on the all-Planned three-rack plan both throw exactly `ArgumentOutOfRangeException`, and year 0 is still accepted. All three null calls throw exactly `ArgumentNullException`; the new `TestRunner.Throws<T>` requires the exact type. |
| F-007 | NIT | (a) Added a test for adjacent folded-back boundary edges. (b) Added a test for Year-0 `SpacingM == WidthM` (4.0). (c) Added one sentence to `spec.md` §4.3: centreline clearance is exact for straight and parallel strips, but does not bound the outer mitre corner of a bend (`halfWidth / cos(turn/2)`, i.e. `halfWidth × √2` at 90°). | `tests/Core/Corridors/ReviewRepairTests.cs:262-281`; `spec.md` §4.3 | `F-007a boundary with adjacent edges folding back …`; `F-007b Year-0 spacing exactly equal to the width (4.0 m) is accepted …` | `(0,0),(10,0),(5,0),(5,10)` is rejected by the adjacent fold-back branch (checked first at i = 0, j = 1), and so is the past-the-edge spike `(0,0),(10,0),(-5,0),(0,10)`; both give `SelfIntersecting`. Spacing 4.0 = width: `Error = None`, 22 touching racks, `BelowRecommendedBand`, excluded 5280 m² ≤ woodland 5400 m². These two checks pass on the pre-repair engine too, as expected: F-007 is a coverage and spec gap, not a defect. |

Supporting test-harness changes:

- `TestRunner.Throws<TException>` was added (`tests/Core/Corridors/TestRunner.cs`). It passes only for the exact exception type.
- `DomainTests.Register` now calls `ReviewRepairTests.Register("s12-review-repairs")`.
- The s02 check name changed from "… nearest neighbours only" to "… adjacent pairs only". Its assertions are unchanged.

### Red before / green after

The 15 new checks were run against the **pre-repair engine**: `git archive ac9f45a8` of `src/Core/Corridors`, `Directory.Build.props` and `global.json`, plus the new tests, in a throwaway `/tmp/corr-redbefore.*` directory outside the repo, deleted afterwards. Result: exit **1**, `TOTAL: 62/75 passed, 13 failed`. Exactly the 13 checks F-001a–d, F-002a–c, F-003a–b, F-004, F-005 and F-006a–b failed, each with the reviewer's reproduced symptom. F-007a and F-007b passed, which is expected because they fill coverage gaps. With the repaired engine: 75/75 pass.

### Gates after the repair

All commands ran inside WSL in the feature worktree with `DOTNET_ROOT="$HOME/.dotnet"` and `PATH="$HOME/.dotnet:$PATH"`. `which dotnet` gave `/home/jer/.dotnet/dotnet` and `dotnet --version` printed **8.0.134** (`global.json` pins 8.0.133 with `latestPatch`).

| Gate | Command | Observed result |
|---|---|---|
| G1 Debug build | `dotnet build Tools/MultiRackSitkaP1Lab/tests/Core/Corridors/SitkaP1.Corridors.Tests.csproj -c Debug --no-incremental` | exit 0; `Build succeeded.` / `0 Warning(s)` / `0 Error(s)` |
| G2 Release build | same with `-c Release --no-incremental` | exit 0; `Build succeeded.` / `0 Warning(s)` / `0 Error(s)` |
| G3 run twice | `dotnet run --project <csproj> -c Release --no-build > run1.txt`; again `> run2.txt` (separate processes); `cmp run1.txt run2.txt` | run1 exit 0, run2 exit 0. `cmp`: byte-identical, both SHA-256 `60a3f864050381d335ceeb8478bd0a2ca30a62472054097ea9951f4b79d13082`. 90 lines; 75 `PASS`, 0 `FAIL`. |
| G4 failure exits non-zero | Copied `Directory.Build.props`, `global.json`, the repaired `src/Core/Corridors` and the harness files to a throwaway `/tmp/corr-g4.*` (outside the repo). Used `sed` to add `TestRunner.Add("s99-g4-scratch", "deliberate false expectation", () => TestRunner.Eq(5, 4, "G4 scratch"))` to the scratch `DomainTests.cs`, then built and ran it. Deleted the tree afterwards. | Scratch build: 0 warnings, 0 errors. Scratch run: **exit 1**, `FAIL [s99-g4-scratch] deliberate false expectation: … expected '5', got '4'.` / `TOTAL: 75/76 passed, 1 failed` / `CORRIDORS-SUMMARY checks=76 passed=75 failed=1 suites=13 fingerprint=0fa9079a1b5ec936`. Scratch deleted (`G4_CLEANED=yes`). Separately, the red-before run above is a **genuine** failure and also exited 1. Nothing broken was committed. |
| G5 file fence | `git diff --name-only 19a35db0d4acf830c0ec58fff3fb0bd59aa8a901` plus untracked files (on the tree about to be committed); `git ls-files \| grep -E '(^\|/)(bin\|obj)/'`; `git fetch origin main && git rev-parse origin/main` | 23 paths: the original 22 plus the new `tests/Core/Corridors/ReviewRepairTests.cs`. All are inside the four allowed prefixes (`FENCE_OK`). `NO_TRACKED_BIN_OR_OBJ`; `bin/` and `obj/` show as `!!` ignored. `origin/main` = `bdeb6a324acaf4129c10fb0846faac8b64974360` ✔. The merge-base is still `19a35db0…`. `git diff --check` is clean, and no CRLF was found in the changed files. The post-commit re-run (`…19a35db0...HEAD` and clean status) is in the push report. |

### Counts, summary line and fingerprint (before → after)

| | Before (ac9f45a8) | After repair |
|---|---|---|
| Checks | 60 | **75** (+15, all in the new suite `s12-review-repairs`) |
| Passed / failed | 60 / 0 | **75 / 0** |
| Suites | 11 | **12** |
| Output lines | 74 | 90 (+15 `PASS` lines, +1 `SUITE` line) |
| Whole-output SHA-256 | `4e4c8952…77d7` | `60a3f864…3082` |
| Fingerprint | `0fa9079a1b5ec936` | `0fa9079a1b5ec936` (**unchanged**, see below) |

```
CORRIDORS-SUMMARY checks=75 passed=75 failed=0 suites=12 fingerprint=0fa9079a1b5ec936
```

**Why the fingerprint did not change.** The packet expected the fingerprint to change, but it did not, and that is correct rather than suspicious. `DeterminismFingerprint()` hashes four Year-0 layouts plus a three-rack confirm/edit/re-confirm sequence:

- the 90 × 60 rectangle at the default offset;
- concave U at 90°;
- the 45° square;
- concave U at 30°.

None of them reaches a repaired code path:

- No rack end sits on an edge that is parallel to the rack or runs back beside it, and no rack exits through a convex corner.
- No extended interval arrives out of order.
- No input is non-finite.
- In the three-rack plan, the moved spacing readings are x = 13/28/46. These give exactly the same two pairs (15 m and 18 m) under the old nearest-neighbour rule and the new adjacent-pair rule.

I deliberately did not change the fingerprint's inputs. That would be out of scope, and it would cut the link to the reviewer's reproduced value. The new behaviour is pinned instead by the 15 named s12 checks, whose PASS lines are part of the byte-identical G3 output. The whole-output SHA-256 did change, as shown above.

### Interpretations and judgement calls in this repair (please re-review)

1. **F-001 goes slightly beyond "ignore parallel edges", as the reviewer asked: "only measure crossing edges that actually bound the exit".** A half-edge must also point *forward* (outward). This means:
   - A rack that exits exactly through a **convex** corner is no longer extended. Its side edges leave the stand before the centreline does, so no planted wedge can form there.
   - A boundary edge that runs **back beside** the rack contributes nothing.

   The extension for an exit inside a single edge is unchanged (`halfWidth × |cot φ|`). The s03 45° analytic check and the fingerprint confirm this.
2. **"LengthM must never exceed the clipped boundary extent."** I read this as applying to perpendicular, edge-aligned and vertex exits, where `LengthM == ClippedLengthM` now holds (F-001a asserts it for every rack). The accepted oblique-mouth extension stays: builder interpretation 9, which the reviewer judged "sound intent", and the existing s03 45° check asserts `LengthM = ClippedLengthM + 4`. Footprint and excluded ground are always clipped to the boundary, as before.
3. **Parallel tolerance is `1e-9`, not the reviewer's illustrative `1e-12`.** A half-edge counts as parallel when its sine against the rack direction is at most 1e-9. This leaves rounding slack for rotated or imported rings whose vertices are not exactly collinear in binary. A genuinely crossing edge at about 1e-9 rad would demand an extension at the 6 m cap anyway, so treating it as parallel changes nothing a player could see.
4. **F-002 rule choice.** I used a relative-neighbourhood rule (the stricter cousin of the Gabriel rule the packet offers) on the exact `minClearance` table. Its known limitation is documented in spec §4.3: a short third rack lying between two long racks can still hide their pair.
5. **F-004 consistency.** The plan-wide executed set is also used in the confirm crop-conflict list and the edit consent check (see the table). The results are identical in every reachable state.

### Disputed findings

None. All seven findings were accepted and fixed as described.

### Not fixed

Nothing. All of F-001..F-007 are fixed and covered by named regression checks.

### Repair integrity statement

Only the four allowed paths were touched: `specs/multi-2d-corridor-extraction-racks-v1/**`, `Tools/MultiRackSitkaP1Lab/src/Core/Corridors/**`, `Tools/MultiRackSitkaP1Lab/tests/Core/Corridors/**` and this handoff folder. No merge, rebase or force-push was done, and the review branch and its document were only read. Explicit paths were staged; `git add -A` and `git add .` were never used. `Directory.Build.props`, `global.json`, `tests/Core.Tests/**`, `src/Ui/**`, the other Core folders, `RngSalts.cs`, `Docs/Project/**`, `Assets/**`, `Packages/**` and `ProjectSettings/**` are all untouched. The throwaway red-before and G4 trees were created under `/tmp` and deleted. As before, no Unity, browser, integration, save/load or rendered verification applies to Part 1, and none was done.
