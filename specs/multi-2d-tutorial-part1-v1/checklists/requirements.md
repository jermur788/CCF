# CCF Multi 2D — Playable Milestone 10, Part 1: Guided Tutorial — Requirements Checklist

- **Spec ID:** `SPEC-multi-2d-tutorial-part1-v1`
- **Spec status:** `DRAFT` (awaiting owner approval; blocking inputs B-1…B-4 in `tasks.md`)
- **Checklist owner:** Independent Reviewer / Overall Manager. Every box starts unchecked `[ ]`.
- **Implementation under test:** not yet admitted (base `523e2e59cc329f661c723946ac05b4e056c3d5f5`)
- **Date:** 2026-11-30

> **Rule:** every row stays unchecked `[ ]` until an independent reviewer returns a verdict. Implementers record evidence in the handoff and never tick boxes. "Edge gN" means Edge group N at **both** 1920×1080 and 1280×720 (plan §6.1).

## Architecture and data

- [ ] **TUT-P1-R01 — Module set:** exactly the nine files of spec §5.1.1 under `src/Ui/multi/tutorial/`. Each loads with no console error.
  - Evidence:
- [ ] **TUT-P1-R02 — Zero-build registration:**
  - `module-graph.mjs` prints `MODULE-GRAPH PASS` with the new modules reachable;
  - `node --check` passes on each;
  - nine csproj `EmbeddedResource` lines and nine `MultiRoutes.cs` tuples follow the exact-name pattern;
  - each URL serves 200 `text/javascript`;
  - no npm, bundler or build step.
  - Evidence:
- [ ] **TUT-P1-R03 — Data-driven lessons:**
  - the lesson objects have the required fields;
  - `runner.js` has no lesson prose and no lesson ids;
  - the menu shows 5 lessons (2 startable, 3 honest outline stubs that cannot start).
  - Evidence:
- [ ] **TUT-P1-R04 — Read-only checks, fail closed:**
  - the in-page probe returns `false` without throwing for an unknown id, a malformed spec and missing data;
  - no network, DOM or state writes in `checks.js`;
  - `read` steps advance only on Continue;
  - no check names a "correct" tree.
  - Evidence:
- [ ] **TUT-P1-R05 — Zero browser math:** reviewer diff inspection finds no arithmetic, counting or aggregation of engine stand values in new or changed JavaScript; every threshold reads `woodlandSummary`.
  - Evidence:
- [ ] **TUT-P1-R06 — Persistence:**
  - only key `ccf.multi.tutorial.v1`;
  - progress survives reload;
  - completion is one-way (unmarking a Crop Tree does not un-complete);
  - Reset clears only the key;
  - corrupt or blocked storage gives a working in-memory tutorial;
  - no locked chapters.
  - Evidence:
- [ ] **TUT-P1-R07 — Save independence:**
  - static grep shows no save, load or economy-session calls in the tutorial;
  - Save tests unchanged;
  - anchors 9/9;
  - slot-file SHA-256 identical across progress and Reset;
  - a mid-lesson save loads and continues.
  - Evidence:

## UI shape

- [ ] **TUT-P1-R08 — Respectful opening (Edge g1):**
  - three exact labels; no Beginner/Expert;
  - each choice behaves as specified;
  - declining discard leaves the session unchanged;
  - the modal is not re-shown while a choice is stored.
  - Evidence:
- [ ] **TUT-P1-R09 — Prompt line (Edge g3):** one line in `.notice`, `role="status"`, header plus notice height unchanged within 1 px, no map overlap.
  - Evidence:
- [ ] **TUT-P1-R10 — Learn pane (Edge g3):**
  - all contents present;
  - **Show me how** never changes `workRevision`, year, pending, approved or selection;
  - **Why does this matter?** opens an existing explanation and is hidden for an unknown id.
  - Evidence:
- [ ] **TUT-P1-R11 — Pane discipline (Edge g3):** step transitions never change `#side[data-pane]`; a map tree click always yields `tree`.
  - Evidence:
- [ ] **TUT-P1-R12 — Progressive simplification (Edge g3):**
  - exact visible and hidden sets in Chapter 1;
  - an active control is never hidden;
  - one click on **Show all controls** reveals all;
  - **Simplify again** works;
  - the controls path and the no-guidance path never simplify.
  - Evidence:
- [ ] **TUT-P1-R13 — Spotlights (Edge g3):** non-blocking (target clickable, focus order unchanged, no backdrop or view move); removed on step change, on Show all and by Escape.
  - Evidence:
- [ ] **TUT-P1-R14 — Fit and Escape (Edge g3):**
  - `scrollWidth <= innerWidth` at both viewports;
  - tab bar is one row;
  - at 1280×720 the Crop action, ranks 1–5 and Add are in the viewport;
  - Escape order is dialog → popover → spotlight → legacy layers 3–8;
  - Escape never changes progress or the Work Plan.
  - Evidence:

## Map aids and numbers

- [ ] **TUT-P1-R15 — Border ruler (Edge g2):**
  - Rack 1 north labels `0/10/20 m` with 5 m and 15 m halfway ticks;
  - Rack 2 reads `20/30/40 m`;
  - drawn outside the outline;
  - constant on-screen size at Fit and at maximum zoom;
  - present in the multi-lane renderer on a 5-rack preset.
  - Evidence:
- [ ] **TUT-P1-R16 — Spacing ring (Edge g2):**
  - `r = 10` map metres, dashed;
  - present for a selected Crop Tree and during `ringWhileSelecting` steps;
  - absent otherwise;
  - unclipped;
  - a click through it selects the clicked tree;
  - no pass/fail styling.
  - Evidence:
- [ ] **TUT-P1-R17 — Whole-woodland summary:**
  - Core tests pin `Compute` (empty, single, two unequal areas, dead excluded, Crop sum);
  - `woodlandSummary` is present for every woodland kind;
  - the header chip equals the formatted values and is always visible (simplified or not, tutorial on or off);
  - `–` when absent.
  - Evidence:

## Starter, naming and lessons

- [ ] **TUT-P1-R18 — Starter woodland (Edge g1):**
  - `choice: "custom"` with `widthM 40, lengthM 40, laneCount 2, startAgeYears 25, stemsPerHa 1800, seed 20261130, PureSitka`;
  - engine reports 288 living, 2 × 144, about 0.16 ha, Year 0, `economyEnabled true`;
  - storms, jay dispersal and standing deadwood are off;
  - the server echo is recorded.
  - Evidence:
- [ ] **TUT-P1-R19 — Rack terminology (Edge g4):**
  - the starter's live DOM shows "Rack 1/Rack 2" and no "Lane A/B";
  - tutorial copy says "rack" only;
  - residual "lane" instances are listed with reasons;
  - engine labels, manifest and save bytes are unchanged (anchors, Save tests).
  - Evidence:
- [ ] **TUT-P1-R20 — Chapter 1 (Edge g3):**
  - title, blurb and intro are verbatim;
  - the 13 steps are in order with verbatim owner copy;
  - the full loop is completed by real engine events: Crop, competitors, Quote, Approve, Execute, Advance, Then vs. Now, waves 2 and 3, final review;
  - wave checks enforce only the lower bound plus an executed Fell.
  - Evidence:
- [ ] **TUT-P1-R21 — Controls path (Edge g1):** six steps, "rack" wording, no lectures, completes on the default woodland with `sessionId` unchanged.
  - Evidence:
- [ ] **TUT-P1-R22 — Then vs. Now (Edge g3):**
  - Then equals the engine values at capture and Now equals the latest view;
  - no delta, arrow or "grew by" text;
  - the identity mismatch shows no numbers.
  - Evidence:

## Wording

- [ ] **TUT-P1-R23 — Guardrail 7 (Edge g4 plus review):**
  - zero forbidden strings in live DOM text, `title` and `aria-label` outside DR-05 exemptions;
  - exhaustive audit table in the handoff;
  - API values (for example `calibrationNote`) are unchanged;
  - the test diff changes only exact-text assertions on replaced strings, at equal strength;
  - no gameplay or API assertion is loosened.
  - Evidence:

## Verification and process

- [ ] **TUT-P1-R24 — Toolchain and build:** `dotnet --version` 8.0.133 or 8.0.134 (never 10.x); Core.Tests, Phase1.Save.Tests and UI each build 0 W / 0 E (Release).
  - Evidence:
- [ ] **TUT-P1-R25 — Core, Save and anchors:** all pass; Core count = baseline + summary tests; Save count = baseline; 9/9 anchors, 0 drift.
  - Evidence:
- [ ] **TUT-P1-R26 — Targeted Edge suite:** `tests/tutorial-part1-ui/run-tutorial-part1-edge.sh` runs groups 1–4 at both viewports on fresh processes, with evidence outside the repository and 0 FAIL.
  - Evidence:
- [ ] **TUT-P1-R27 — File boundary:**
  - `git diff --name-only 523e2e59..HEAD` ⊆ plan §8;
  - no protected path;
  - `wwwroot` tree id `dabdbd7fa07cd01148af14464c45ceea02548378`.
  - Evidence:
- [ ] **TUT-P1-R28 — Handoff and honesty:**
  - GitHub-tracked handoff at `Docs/Handoffs/MultiRack-Simulation-20261116/tutorial-part1/IMPLEMENTATION-HANDOFF-PART1.md`;
  - status IMPLEMENTED only;
  - all NOT RUN items and the U-08 scripts listed;
  - every spec UNKNOWN resolved or carried forward.
  - Evidence:

## Out of scope — confirm not done

- [ ] No merge into `integration/2d-sim` or `main`.
- [ ] No edit to `2D_Simulator_Strategic_Roadmap.md` (the v1.38 sync is integrator-only).
- [ ] No dependency on `feat/multi-2d-custom-woodland-builder-ui-v3-v1`.
- [ ] No edits under `Assets/`, `Packages/`, `ProjectSettings/`, `src/Core/Phase1/`, `src/Ui/wwwroot/`, `fixtures/`, `Docs/Project/` or `build/2d-gate/`.
- [ ] No `selftest.sh`, Unity/3D run or unrelated full sweep was used as evidence.
