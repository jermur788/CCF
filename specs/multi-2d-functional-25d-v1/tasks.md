# Multi-2D Functional Angled 2.5D Stand View Bounded Tasks

- **Spec ID:** SPEC-multi-2d-functional-25d-v1-V1
- **Spec status:** APPROVED
- **Task list owner:** Implementation Sub-Agent
- **Last updated:** 2026-12-01

Tasks are implementation units derived from the approved spec and plan. They do not create new product scope.

## T-01 — Commit approved spec, plan, tasks, and checklist

- **Task ID:** T-01
- **Status:** IN PROGRESS
- **Goal:** Record the approved specification artifacts for the First Playable Slice before writing code.
- **Scope:** `specs/multi-2d-functional-25d-v1/{spec.md,plan.md,tasks.md,checklists/requirements.md}`.
- **Exclusions:** No code or asset edits.
- **Owner / routing:** Implementation Sub-Agent
- **Dependencies:** —
- **Verification:** Files exist, match `specs/README.md` and `specs/_template/`, committed as Commit 1.
- **Stop conditions:** Any product ambiguity uncovered while transcribing requirements.
- **Completion state:** Commit 1 recorded on `feat/multi-2d-threejs-25d-slice-v1`.

## T-02 — Vendor offline Three.js ES modules with provenance

- **Task ID:** T-02
- **Status:** TODO
- **Goal:** Vendor Three.js MIT ES-module build (`three.core.min.js`, `three.module.min.js`) and `OrbitControls.js` offline with `LICENSE.txt` and `provenance.json`.
- **Scope:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/vendor/**`.
- **Exclusions:** No npm build step, no CDN, no package files modified.
- **Owner / routing:** Implementation Sub-Agent
- **Dependencies:** T-01
- **Verification:** SHA-256 and byte-size integrity script passes against `provenance.json`; LF-only, no BOM/CR, zero `eval`/`Function`.
- **Stop conditions:** Missing MIT license or CSP-unsafe code in vendored bundle.
- **Completion state:** Vendored files verified and clean.

## T-03 — Implement 2.5D procedural geometry and MapRenderer adapter

- **Task ID:** T-03
- **Status:** TODO
- **Goal:** Implement `map/view25d/geometry.js` and `map/view25d/adapter.js` conforming to the 9-method `MapRenderer` contract, plus additive `MAP_INTENT_KINDS` in `map/contract.js`.
- **Scope:** `map/contract.js`, `map/view25d/geometry.js`, `map/view25d/adapter.js`.
- **Exclusions:** Zero `store.js` imports in renderer; zero forestry/financial math; zero decorative simulation RNG.
- **Owner / routing:** Implementation Sub-Agent
- **Dependencies:** T-02
- **Verification:** Conforms to `assertMapRenderer`; disposes all WebGL geometries/materials on update and `destroy()`; passes `node --check`.
- **Stop conditions:** Any engine/Core field missing that would force inventing biology/geometry.
- **Completion state:** Adapter and geometry modules complete and syntax-verified.

## T-04 — Wire top-bar toggle, lazy-load, fallback, routes, and module-graph gate

- **Task ID:** T-04
- **Status:** TODO
- **Goal:** Add minimal `[ 2D Map | 2.5D Stand ]` switcher, lazy-load `./map/view25d/adapter.js` on demand, implement clean WebGL2 fallback, register EmbeddedResources and MultiRoutes, and update `module-graph.mjs` for the bounded lazy-loaded 2.5D subgraph.
- **Scope:** `multi.html`, `multi.css`, `main.js`, `SitkaP1.Ui.csproj`, `MultiRoutes.cs`, `build/2d-gate/module-graph.mjs`.
- **Exclusions:** Minimise diffs in `main.js`, `multi.html`, `multi.css`; zero edits to protected paths.
- **Owner / routing:** Implementation Sub-Agent
- **Dependencies:** T-03
- **Verification:** `dotnet build src/Ui/SitkaP1.Ui.csproj` (0 warnings / 0 errors), `node build/2d-gate/module-graph.mjs` PASS, `tests/ui-smoke-multiarea.sh` PASS.
- **Stop conditions:** Build warnings/errors, CSP violation, or regression in 2D smoke witness.
- **Completion state:** Server builds cleanly, module graph and 2D smoke pass.

## T-05 — End-to-end 2.5D browser verification, screenshots, and telemetry

- **Task ID:** T-05
- **Status:** TODO
- **Goal:** Create and run `tests/view25d-slice/drive-view25d-slice.mjs` (and launcher script) at 1920×1080 and 1280×720 covering Scenario 1 loop, flat & sloped ground picking, WebGL2 fallback, 0.64 ha / ~1,344-tree telemetry, and 3 screenshots in the external evidence directory.
- **Scope:** `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/**` and external evidence outputs.
- **Exclusions:** Never write evidence or `TMPDIR` inside the repository.
- **Owner / routing:** Implementation Sub-Agent
- **Dependencies:** T-04
- **Verification:** All driver checks PASS at both resolutions; 3 real PNG screenshots verified on disk.
- **Stop conditions:** Unresolved WebGL leak, raycast inaccuracy, CSP/console/404 error, or state drift between 2D and 2.5D.
- **Completion state:** All targeted checks green with logged telemetry and screenshots.

## T-06 — Finalise checklist, write handoff, commit, and push

- **Task ID:** T-06
- **Status:** TODO
- **Goal:** Update `checklists/requirements.md` with observed evidence, write `Docs/Handoffs/MultiRack-Simulation-20261201/view25d-slice/IMPLEMENTATION-HANDOFF.md`, run final boundary/integrity checks, commit, and push `feat/multi-2d-threejs-25d-slice-v1`.
- **Scope:** `specs/multi-2d-functional-25d-v1/checklists/requirements.md`, `specs/multi-2d-functional-25d-v1/tasks.md`, `Docs/Handoffs/MultiRack-Simulation-20261201/view25d-slice/IMPLEMENTATION-HANDOFF.md`.
- **Exclusions:** Do not merge; do not push to `integration/2d-sim` or `main`.
- **Owner / routing:** Implementation Sub-Agent
- **Dependencies:** T-05
- **Verification:** Clean `git status`, boundary check clean, remote branch pushed and SHA verified.
- **Stop conditions:** Dirty worktree or protected path modified.
- **Completion state:** Branch pushed and final structured report returned to coordinator.

## Task summary

| Task | Status | Owner / routing | Depends on |
|---|---|---|---|
| T-01 | IN PROGRESS | Implementation Sub-Agent | — |
| T-02 | TODO | Implementation Sub-Agent | T-01 |
| T-03 | TODO | Implementation Sub-Agent | T-02 |
| T-04 | TODO | Implementation Sub-Agent | T-03 |
| T-05 | TODO | Implementation Sub-Agent | T-04 |
| T-06 | TODO | Implementation Sub-Agent | T-05 |
