# Multi-2D Renderer Seam & Read-Only Elevation Convention Bounded Tasks

- **Spec ID:** SPEC-multi-2d-renderer-seam-v1-V1
- **Spec status:** VERIFYING
- **Task list owner:** Primary Implementer (T3 / Antigravity)
- **Last updated:** 2026-12-01

## T-01 — Author and commit the spec quartet

- **Task ID:** T-01
- **Status:** DONE
- **Goal:** Establish the approved feature spec, plan, bounded task list, and requirements checklist as the opening commit on `feat/multi-2d-renderer-seam-v1`.
- **Scope:** `specs/multi-2d-renderer-seam-v1/{spec.md,plan.md,tasks.md,checklists/requirements.md}`.
- **Exclusions:** Any code or test edits.
- **Owner / routing:** Primary Implementer
- **Dependencies:** —
- **Verification:** Committed at `6cdbe1d8` before any code edits.
- **Stop conditions:** Ambiguity requiring Product Owner decision.
- **Completion state:** DONE (`6cdbe1d8`).

## T-02 — Expand `map/contract.js`, move `areaThumb` to `map/minimap.js`, and implement real contract on `svgRenderer`

- **Task ID:** T-02
- **Status:** DONE
- **Goal:** Make `map/contract.js` a complete renderer-neutral contract and make `svgRenderer` implement every contract method genuinely while hiding SVG internals.
- **Scope:** `src/Ui/multi/map/contract.js`, `src/Ui/multi/map/minimap.js`, `src/Ui/multi/map/renderer-svg.js`.
- **Exclusions:** New JS modules, visual changes, forestry calculations.
- **Owner / routing:** Primary Implementer
- **Dependencies:** T-01
- **Verification:** Clean build (0w/0e), `module-graph.mjs` PASS (26 modules), all 9 contract methods verified in smoke & Chromium.
- **Stop conditions:** Any requirement that forces a new JS module or alters rendered visuals.
- **Completion state:** DONE (`9bbd0c98`).

## T-03 — Refactor `panels/work-plan.js` and `main.js` onto the seam; update callsite map and smoke contract assertions

- **Task ID:** T-03
- **Status:** DONE
- **Goal:** Eliminate all direct SVG/helper calls from shared controllers so `main.js` is a pure composition root and `panels/work-plan.js` imports nothing from `map/renderer-svg.js`.
- **Scope:** `src/Ui/multi/panels/work-plan.js`, `src/Ui/multi/main.js`, `build/2d-gate/s0c-renderer-callsite-map.json`, `tests/ui-smoke-multiarea.sh`.
- **Exclusions:** Visual/UX changes, unrelated panels/dialogs, protected paths.
- **Owner / routing:** Primary Implementer
- **Dependencies:** T-02
- **Verification:** Static audit 0 matches, `directHelperCount: 0`, `module-graph.mjs` PASS, `ui-smoke-multiarea.sh` 377/377 PASS.
- **Stop conditions:** Smoke parity or DOM behaviour breaks in a way that cannot be resolved without visual change.
- **Completion state:** DONE (`9bbd0c98`).

## T-04 — Add read-only `elevationM` convention, synthetic-slope test seam, and tests

- **Task ID:** T-04
- **Status:** DONE
- **Goal:** Expose read-only `elevationM` (`0.0` default, omitted in JSON when flat) across trees, map items, and ground cells/vertices, plus a test-only synthetic linear-slope seam and automated proof of horizontal/ecological invariance.
- **Scope:** `src/Core/MultiArea/GroundElevation.cs`, `src/Core/AnnualEngine.cs`, `src/Core/PlayerMapScene.cs`, `src/Core/MultiArea/MultiAreaProjection.cs`, `src/Core/MultiArea/MultiAreaUiReadout.cs`, `src/Ui/MultiRoutes.cs`, `src/Ui/MultiApi.View.cs`, `tests/Core.Tests/ElevationConventionTests.cs`, `tests/Core.Tests/Program.cs`.
- **Exclusions:** `src/Core/Phase1/**`, save schema, horizontal coordinate or simulation math changes.
- **Owner / routing:** Primary Implementer
- **Dependencies:** T-03
- **Verification:** Clean build (0w/0e), `Core.Tests` 375/375 PASS (`elevation E-01..E-03`), `Phase1Save.Tests` 104/104 PASS, 9/9 frozen anchors unchanged, live HTTP synthetic-slope check PASS.
- **Stop conditions:** Any save-schema impact, PS-19 failure, or frozen-baseline hash drift.
- **Completion state:** DONE (`9f08ce6f`).

## T-05 — Run verification suite, targeted browser checks, update checklist, publish handoff, and push branch

- **Task ID:** T-05
- **Status:** DONE
- **Goal:** Collect complete, honest verification evidence (including 1920×1080 and 1280×720 interactive browser checks), complete `checklists/requirements.md`, write the in-repo handoff, and push `feat/multi-2d-renderer-seam-v1`.
- **Scope:** Verification runs (evidence outside repo), `specs/multi-2d-renderer-seam-v1/**` status update (`VERIFYING`), `Docs/Handoffs/MultiRack-Simulation-20261201/renderer-seam-v1/IMPLEMENTATION-HANDOFF.md`.
- **Exclusions:** Merges, PRs, tags, force-push, Unity runs, `selftest.sh`.
- **Owner / routing:** Primary Implementer
- **Dependencies:** T-04
- **Verification:** All required gates green, Chromium 1920×1080 & 1280×720 PASS, handoff published, branch pushed.
- **Stop conditions:** Any unresolvable gate failure or protected-path diff.
- **Completion state:** DONE (ready for independent review).

## Task summary

| Task | Status | Owner / routing | Depends on |
|---|---|---|---|
| T-01 | DONE | Primary Implementer | — |
| T-02 | DONE | Primary Implementer | T-01 |
| T-03 | DONE | Primary Implementer | T-02 |
| T-04 | DONE | Primary Implementer | T-03 |
| T-05 | DONE | Primary Implementer | T-04 |
