# CCF Multi 2D — Corridor Foundation & Extraction Rack Planner V1 — Bounded Tasks

- **Spec ID:** `SPEC-multi-2d-corridor-extraction-racks-V1`
- **Spec status:** DRAFT — Part 1 implemented, pending independent review
- **Task list owner:** Overall Manager (coordinator: DeepSeek V4.1 Flash). Part 1 builder: Claude Opus 5.5
- **Last updated:** 2026-12-02

Tasks T-01 to T-07 make up the Part 1 packet. "DONE" means the builder implemented the task and ran the named checks. It does not mean independently reviewed or integrated. T-08 onward are Part 2 and are not started.

## T-01 — Spec quartet

- **Task ID:** T-01
- **Status:** DONE (this packet)
- **Goal:** spec, plan, tasks and requirement checklist for Part 1.
- **Scope:** `specs/multi-2d-corridor-extraction-racks-v1/**`
- **Exclusions:** `Docs/Project/**` (no decision-log edits).
- **Owner / routing:** Claude Opus 5.5 (Primary Builder)
- **Dependencies:** —
- **Verification:** reviewer reads the spec against the task packet §4–§6.
- **Stop conditions:** any locked decision that cannot be specified without a new product decision.
- **Completion state:** the four files exist and describe the implemented contract.
- [x] spec.md
- [x] plan.md
- [x] tasks.md
- [x] checklists/requirements.md

## T-02 — Shared corridor geometry foundation

- **Task ID:** T-02
- **Status:** DONE (this packet)
- **Goal:** boundary polygon, geometry, clipping, footprint, point test, record, kind seam, ids, status, traffic hook.
- **Scope:** `src/Core/Corridors/*.cs`
- **Exclusions:** road, footpath and watercourse rules.
- **Owner / routing:** Claude Opus 5.5
- **Dependencies:** T-01
- **Verification:** suites s01, s02, s04, s10.
- **Stop conditions:** a need to reference other Core source.
- **Completion state:** checks pass; module compiles alone.
- [x] `CorridorBoundaryPolygon` with canonical order and edge-inclusive `Contains`
- [x] `CorridorGeometry` mitred strips, clipping, footprint within boundary, `ContainsPoint`
- [x] `CorridorRecord` with 3.0–5.0 m width invariant
- [x] `CorridorKindRules` seam and `CorridorIdSequence` (`ER-001`, …)
- [x] `CorridorTrafficMetadata` forward hook (Unrecorded, 0 passes)

## T-03 — Mode A Year-0 generator

- **Task ID:** T-03
- **Status:** DONE (this packet)
- **Goal:** `Year0RackLayoutGenerator`, `Year0RackLayoutResult.IsInsideUnplantedRack`.
- **Scope:** `src/Core/Corridors/Year0/**`
- **Exclusions:** wiring into any planting generator (Part 2).
- **Owner / routing:** Claude Opus 5.5
- **Dependencies:** T-02
- **Verification:** suite s03.
- **Stop conditions:** —
- **Completion state:** checks pass.
- [x] 3.5–4.5 m width enforcement
- [x] advisory enum for spacing outside 16–20 m, racks still produced
- [x] excluded m² and % on known fixtures (rectangle, concave U, 45° analytic)
- [x] margin-inclusive predicate

## T-04 — Mode B planner

- **Task ID:** T-04
- **Status:** DONE (this packet)
- **Goal:** `ExtractionRackPlan` with create / move / rotate / resize / delete / reopen, preview, validate, confirm, Work Plan reports.
- **Scope:** `src/Core/Corridors/Planning/**`
- **Exclusions:** approving or executing felling; the Work Plan itself (Part 2).
- **Owner / routing:** Claude Opus 5.5
- **Dependencies:** T-02
- **Verification:** suites s05–s09.
- **Stop conditions:** any design that would make confirm approve or execute.
- **Completion state:** checks pass.
- [x] exact intersection preview; Crop Tree warning without reclassification
- [x] `RackWorkOrderDelta` keyed by corridor id; zero duplicate pending ids
- [x] reopen at 0 executions; consent flag and gate
- [x] geometry lock at ≥ 1 execution with explicit reason code
- [x] overlap and zero-clipped-length rejection; atomic confirm

## T-05 — Standalone test harness

- **Task ID:** T-05
- **Status:** DONE (this packet)
- **Goal:** offline .NET 8 executable with 11 coverage families.
- **Scope:** `tests/Core/Corridors/**`
- **Exclusions:** packages, project references, test frameworks.
- **Owner / routing:** Claude Opus 5.5
- **Dependencies:** T-02–T-04
- **Verification:** 60 checks / 11 suites; non-zero exit on failure; fixed summary line.
- **Stop conditions:** —
- **Completion state:** all checks pass.
- [x] csproj compiles only `../../../src/Core/Corridors/**/*.cs`
- [x] `Program.cs` / `TestRunner.cs` / `DomainTests.cs` / `TestFixtures.cs`
- [x] deterministic summary line with SHA-256 fingerprint

## T-06 — Verification gates

- **Task ID:** T-06
- **Status:** DONE (this packet; evidence in the handoff)
- **Goal:** G1–G5 from the task packet.
- **Scope:** commands only.
- **Owner / routing:** Claude Opus 5.5
- **Dependencies:** T-05
- **Verification:** see the handoff gate table.
- **Completion state:** all gates green.
- [x] G1 Debug build 0 warnings / 0 errors
- [x] G2 Release build 0 warnings / 0 errors
- [x] G3 two-process byte-identical run, exit 0 both
- [x] G4 non-zero exit demonstrated in an uncommitted scratch copy
- [x] G5 file-fence audit (recorded in the handoff)

## T-07 — Handoff, commit, push feature branch

- **Task ID:** T-07
- **Status:** DONE (this packet)
- **Goal:** `BUILDER-RESULT.md`, commits, push of the feature branch only.
- **Scope:** `Docs/Handoffs/MultiRack-Simulation-20261202/corridor-extraction-racks/**`
- **Exclusions:** merging, the review branch, verdicts.
- **Owner / routing:** Claude Opus 5.5
- **Dependencies:** T-06
- **Completion state:** branch pushed; handoff tracked.

## T-08 — Part 2 integration (NOT STARTED, not in this packet)

- **Task ID:** T-08
- **Status:** TODO
- **Goal:** adapt `WoodlandBoundary`, feed stems, apply `RackWorkOrderDelta` to the atomic Pending → Approve → Execute Work Plan, report approvals and executions back, Year-0 planting exclusion, persistence, UI.
- **Dependencies:** Part 1 review and approval; spec OPD-1–OPD-4 decisions.

## Task summary

| Task | Status | Owner / routing | Depends on |
|---|---|---|---|
| T-01 | DONE | Claude Opus 5.5 | — |
| T-02 | DONE | Claude Opus 5.5 | T-01 |
| T-03 | DONE | Claude Opus 5.5 | T-02 |
| T-04 | DONE | Claude Opus 5.5 | T-02 |
| T-05 | DONE | Claude Opus 5.5 | T-02–T-04 |
| T-06 | DONE | Claude Opus 5.5 | T-05 |
| T-07 | DONE | Claude Opus 5.5 | T-06 |
| T-08 | TODO | TBD (Part 2) | Part 1 approval |
