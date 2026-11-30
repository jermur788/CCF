# CCF Multi 2D — Playable Milestone 10, Part 1: Guided Tutorial — Tasks

- **Spec:** `SPEC-multi-2d-tutorial-part1-v1` ([spec.md](spec.md), [plan.md](plan.md))
- **Spec status:** `ACCEPTED FOR IMPLEMENTATION` (owner delivery handoff 2026-11-30; B-1..B-4 resolved, spec §12.1).
- **Implementation base:** `523e2e59cc329f661c723946ac05b4e056c3d5f5`
- **Created:** 2026-11-30

Rules:

- One single-writer implementation lane.
- Execute in order.
- Commit after each task with a passing build where a build applies.
- Never amend, rebase, force-push or rewrite history.
- Never tick `checklists/requirements.md` (reviewer only).
- Record evidence in the handoff (T-14).
- Paths are relative to `Tools/MultiRackSitkaP1Lab/` unless they start with `specs/` or `Docs/`.

## Blocking inputs (before the named task)

- **B-1 (before T-03):** owner ruling DR-02 (arithmetic mean vs. QMD for "Average DBH").
- **B-2 (before T-08):** the owner's verbatim Chapter 1 13-step copy (`kind`, `prompt`, `note`, `how`, `why`) pasted into spec Appendix A.1 by the Manager (U-01).
- **B-3 (before T-09):** owner-supplied or owner-approved controls-path copy (U-02).
- **B-4 (before T-11):** owner ruling DR-05 (Guardrail 7 exemptions).

## Task list

| Id | Task | Exact files | Accept check |
|---|---|---|---|
| **T-00** | Preflight. Confirm base SHA, clean tree, `dotnet --version` (8.0.133/8.0.134), `.p0ref` pin (README four-value check). Record baseline Core and Save test counts, anchors 9/9 and the module-graph PASS line. | none (evidence only) | Baselines recorded in the handoff draft. Any mismatch: STOP. |
| **T-01** | Whole-woodland summary in Core. Add `WoodlandStandSummary` + `WoodlandStandSummaries.Compute` (plan §2.1). | `src/Core/MultiArea/WoodlandStandSummary.cs` (new) | Core builds 0 W / 0 E. |
| **T-02** | Summary unit tests. Cover: empty stand → zeros; one area; two unequal areas (ha-weighted BA, pooled mean DBH); dead trees excluded; Crop count summed; values pinned to hand-computed constants. Register in `Program.cs`. | `tests/Core.Tests/WoodlandSummaryTests.cs` (new), `tests/Core.Tests/Program.cs` (one line) | **R17 (Core part).** Core tests pass, count = baseline + new. Anchors 9/9. |
| **T-03** | View projection. Add `woodlandSummary` (all areas, session root) and area `displayLabel` ("Rack N" for Forest Maker, null for MA-1). | `src/Ui/MultiApi.View.cs` (+ `src/Ui/MultiApi.Stand.cs` only if the overview names areas) | **R17, R19 (server part).** UI builds 0 W / 0 E. `GET api/multi/view` on MA-1 shows `woodlandSummary` and null `displayLabel`. Save tests unchanged. Anchors 9/9. |
| **T-04** | Module skeletons and registration. Create the nine tutorial modules as minimal valid ES modules (data frozen, functions exported, stubs honest). Wire `initTutorial` / `tutorialAfterRender` / `tutorialEscape` into `main.js` (no behaviour yet). Register in the csproj and routes. | `src/Ui/multi/tutorial/**` (9 new), `src/Ui/SitkaP1.Ui.csproj`, `src/Ui/MultiRoutes.cs`, `src/Ui/multi/main.js` | **R01, R02.** `module-graph.mjs` PASS; `node --check` on each; each URL serves 200 `text/javascript`. |
| **T-05** | Persistence and checks. Implement `persistence.js` (plan §3.3) and `checks.js` (plan §3.2, every check in spec Appendix A). | `src/Ui/multi/tutorial/persistence.js`, `src/Ui/multi/tutorial/checks.js` | **R04, R05, R06 (unit part).** `node --check`; reviewer reads both files (no network, DOM or writes in checks; one storage key only). |
| **T-06** | Learn pane, prompt line, opening modal, curriculum and runner. Add HTML/CSS for the Learn tab and pane, `#tutorial-prompt`, `#tutorial-opening` and the Curriculum Menu with Reset. Add `'learn'` to `PANES`. Implement the runner loop (plan §3.5) and Escape slot 3. | `src/Ui/multi/multi.html`, `multi.css`, `store.js`, `main.js`, `tutorial/runner.js`, `tutorial/curriculum.js` | **R08–R11, R13, R14 (Escape).** Manual smoke in Edge: modal shows on first load; Learn tab opens; no console errors. |
| **T-07** | Starter creation. Export `createStarterWoodland` from the woodland dialog, reusing fence, discard confirmation and refusal display. | `src/Ui/multi/dialogs/woodland.js` | **R18.** Edge: Guide me creates 288 Sitka, 2 × 144, Money On; declining the discard leaves the session unchanged. |
| **T-08** | Chapter 1 lesson data. Fill `lessons/01-reading-releasing.js` with spec §5.5.1 title, blurb and intro **verbatim**, the 13 steps in order with the owner's verbatim copy from spec Appendix A.1, the bindings from Appendix A.1, `ringWhileSelecting` flags and the `starter` recipe (spec §5.4). **Requires B-2.** | `src/Ui/multi/tutorial/lessons/01-reading-releasing.js` | **R03, R20 (data).** Copy diff vs. spec Appendix A is empty. No lesson prose in `runner.js`. |
| **T-09** | Controls path data plus outline stubs. Write the six controls steps with "rack" wording (spec Appendix A.2). Write stubs 02–04 with `availability: 'outline'`, `steps: []`. **Requires B-3.** | `tutorial/lessons/controls.js`, `02-next-generation.js`, `03-timber-habitat.js`, `04-whole-woodland.js` | **R03, R21 (data).** Menu lists 5 lessons: 2 startable, 3 outline. |
| **T-10** | Map aids, stand chip, simplification and spotlights. Add the ruler and ring to both renderers, the `focal-crop` halo, the header stand chip from `woodlandSummary`, the `data-tutorial-simplify` CSS with **Show all controls** / **Simplify again**, and the spotlight classes. | `src/Ui/multi/map/renderer-svg.js`, `multi.html`, `multi.css`, `main.js`, `store.js`, `tutorial/runner.js` | **R12, R13, R15, R16, R17 (UI).** Edge spot-check at both viewports. |
| **T-11** | Then vs. Now plus rack naming plus Guardrail 7. Implement Then capture and display. Make `areaName()` / `areaShort()` prefer `displayLabel`. Run the **exhaustive** audit (spec §5.6, Appendix B seed), apply display-layer replacements keyed by stable codes, and update exact-text assertions in existing tests without loosening gameplay or API assertions. **Requires B-4.** | `tutorial/runner.js`, `store.js`, `main.js`, `api.js`, `commands.js`, `dialogs/execute-confirm.js`, `panels/inspector.js`, `panels/fell-draft.js`, `panels/work-plan.js`, `panels/time-history.js`, `modes/interactive.js`, `map/renderer-svg.js`, `multi.html`; assertion lines only in `tests/ui-smoke-multiarea.sh`, `tests/*-ui/drive-*.mjs` | **R19, R22, R23.** Audit table complete (site / old / new / exemption). Test-diff review shows only exact-text changes. |
| **T-12** | Targeted Edge suite. Write the runner and driver following `tests/map-first-lenses-ui/run-map-first-lenses-edge.sh`. Use Windows Node `/mnt/c/Program Files/nodejs/node.exe` and Edge `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`, with fresh servers and evidence outside the repository. Implement groups 1–4 (plan §6.1) at 1920×1080 and 1280×720. | `tests/tutorial-part1-ui/run-tutorial-part1-edge.sh`, `tests/tutorial-part1-ui/drive-tutorial-part1.mjs` (new) | **R26** plus the Edge parts of R04, R06–R22. 0 FAIL at both viewports. Watch stop conditions 3 and 4. |
| **T-13** | Gates. Clean Release builds (3 projects), Core and Save tests, anchors, `node --check`, `module-graph.mjs`, file boundary and `wwwroot` tree id (plan §6). | none (evidence) | **R24, R25, R27.** 0 W / 0 E; all pass; 9/9 anchors; diff ⊆ plan §8. |
| **T-14** | Handoff. Write the standard worker handoff: status **IMPLEMENTED** (not integrated, verified or accepted); gate table; Edge summary; audit table; residuals; every NOT RUN item (including U-08 scripts); all spec UNKNOWNs and their resolution. | `Docs/Handoffs/MultiRack-Simulation-20261116/tutorial-part1/IMPLEMENTATION-HANDOFF-PART1.md` (new) | **R28.** File is committed and pushed on the implementation branch. |
| **T-15** | Independent review on a separate fresh thread. | none | Reviewer verdict. No merge. Integrator handles combine and the roadmap v1.38 sync (spec §11). |

## Dependencies

```text
owner approval of spec → D-091 admission → T-00 → T-01 → T-02 → [B-1] T-03 → T-04 → T-05 → T-06 → T-07
  → [B-2] T-08 → [B-3] T-09 → T-10 → [B-4] T-11 → T-12 → T-13 → T-14 → T-15 (independent) → integrator (separate)
```
