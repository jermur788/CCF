# Multi-2D Renderer Seam & Read-Only Elevation Convention Bounded Tasks

- **Spec ID:** SPEC-multi-2d-renderer-seam-v1-V1
- **Spec status:** APPROVED
- **Task list owner:** Primary Implementer (T3 / Antigravity)
- **Last updated:** 2026-12-01

## T-01 — Author and commit the spec quartet

- **Task ID:** T-01
- **Status:** IN PROGRESS
- **Goal:** Establish the approved feature spec, plan, bounded task list, and requirements checklist as the opening commit on `feat/multi-2d-renderer-seam-v1`.
- **Scope:** `specs/multi-2d-renderer-seam-v1/{spec.md,plan.md,tasks.md,checklists/requirements.md}`.
- **Exclusions:** Any code or test edits.
- **Owner / routing:** Primary Implementer
- **Dependencies:** —
- **Verification:** Quartet follows `specs/_template/` and `specs/README.md`, defines the explicit contract interface and frozen `elevationM` convention, committed cleanly before code edits.
- **Stop conditions:** Ambiguity requiring Product Owner decision.
- **Completion state:** Committed as the opening commit on `feat/multi-2d-renderer-seam-v1`.

## T-02 — Expand `map/contract.js`, move `areaThumb` to `map/minimap.js`, and implement real contract on `svgRenderer`

- **Task ID:** T-02
- **Status:** TODO
- **Goal:** Make `map/contract.js` a complete renderer-neutral contract and make `svgRenderer` implement every contract method genuinely while hiding SVG internals.
- **Scope:** `src/Ui/multi/map/contract.js`, `src/Ui/multi/map/minimap.js`, `src/Ui/multi/map/renderer-svg.js`.
- **Exclusions:** New JS modules, visual changes, forestry calculations.
- **Owner / routing:** Primary Implementer
- **Dependencies:** T-01
- **Verification:** `dotnet build`, `node build/2d-gate/module-graph.mjs`.
- **Stop conditions:** Any requirement that forces a new JS module or alters rendered visuals.
- **Completion state:** All 9 `MAP_RENDERER_METHODS` implemented on `svgRenderer`, internal helpers unexported, clean build.

## T-03 — Refactor `panels/work-plan.js` and `main.js` onto the seam; update callsite map and smoke contract assertions

- **Task ID:** T-03
- **Status:** TODO
- **Goal:** Eliminate all direct SVG/helper calls from shared controllers so `main.js` is a pure composition root and `panels/work-plan.js` imports nothing from `map/renderer-svg.js`.
- **Scope:** `src/Ui/multi/panels/work-plan.js`, `src/Ui/multi/main.js`, `build/2d-gate/s0c-renderer-callsite-map.json`, `tests/ui-smoke-multiarea.sh`.
- **Exclusions:** Visual/UX changes, unrelated panels/dialogs, protected paths.
- **Owner / routing:** Primary Implementer
- **Dependencies:** T-02
- **Verification:** Static grep audit (0 SVG primitives/non-contract calls in `main.js`, 0 `renderer-svg.js` imports in other controllers), `node build/2d-gate/module-graph.mjs`, `tests/ui-smoke-multiarea.sh`.
- **Stop conditions:** Smoke parity or DOM behaviour breaks in a way that cannot be resolved without visual change.
- **Completion state:** `directHelperCount: 0` in `s0c-renderer-callsite-map.json`, `module-graph.mjs` and `ui-smoke-multiarea.sh` green.

## T-04 — Add read-only `elevationM` convention, synthetic-slope test seam, and tests

- **Task ID:** T-04
- **Status:** TODO
- **Goal:** Expose read-only `elevationM` (`0.0` default, omitted in JSON when flat) across trees, map items, and ground cells/vertices, plus a test-only synthetic linear-slope seam and automated proof of horizontal/ecological invariance.
- **Scope:** `src/Core/MultiArea/GroundElevation.cs`, `src/Core/AnnualEngine.cs`, `src/Core/PlayerMapScene.cs`, `src/Core/MultiArea/MultiAreaProjection.cs`, `src/Core/MultiArea/MultiAreaUiReadout.cs`, `src/Ui/MultiRoutes.cs`, `src/Ui/MultiApi.View.cs`, `tests/Core.Tests/ElevationConventionTests.cs`, `tests/Core.Tests/Program.cs`.
- **Exclusions:** `src/Core/Phase1/**`, save schema, horizontal coordinate or simulation math changes.
- **Owner / routing:** Primary Implementer
- **Dependencies:** T-03
- **Verification:** `dotnet build` (0 warnings / 0 errors), `SitkaP1.Core.Tests`, `Phase1Save.Tests`, frozen-anchors verification.
- **Stop conditions:** Any save-schema impact, PS-19 failure, or frozen-baseline hash drift.
- **Completion state:** Flat stands emit byte-identical JSON with `0.0` default; synthetic slope produces non-zero `elevationM` with bit-identical horizontal/ecology/economy outputs.

## T-05 — Run verification suite, targeted browser checks, update checklist, publish handoff, and push branch

- **Task ID:** T-05
- **Status:** TODO
- **Goal:** Collect complete, honest verification evidence (including 1920×1080 and 1280×720 interactive browser checks), complete `checklists/requirements.md`, write the in-repo handoff, and push `feat/multi-2d-renderer-seam-v1`.
- **Scope:** Verification runs (evidence outside repo), `specs/multi-2d-renderer-seam-v1/**` status update (`VERIFYING`), `Docs/Handoffs/MultiRack-Simulation-20261201/renderer-seam-v1/IMPLEMENTATION-HANDOFF.md`.
- **Exclusions:** Merges, PRs, tags, force-push, Unity runs, `selftest.sh`.
- **Owner / routing:** Primary Implementer
- **Dependencies:** T-04
- **Verification:** All required gates green, frozen baselines verbatim unchanged, handoff committed and branch pushed.
- **Stop conditions:** Any unresolvable gate failure or protected-path diff.
- **Completion state:** Branch pushed to `origin/feat/multi-2d-renderer-seam-v1`; handoff published in-repo and returned in final reply.

## Task summary

| Task | Status | Owner / routing | Depends on |
|---|---|---|---|
| T-01 | IN PROGRESS | Primary Implementer | — |
| T-02 | TODO | Primary Implementer | T-01 |
| T-03 | TODO | Primary Implementer | T-02 |
| T-04 | TODO | Primary Implementer | T-03 |
| T-05 | TODO | Primary Implementer | T-04 |
