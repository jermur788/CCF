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
