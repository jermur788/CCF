# CCF Multi 2D — Playable Milestone 10, Part 1: Guided Tutorial, Map Distance Aids & Plain-English Live Screen — Specification

- **Spec ID:** `SPEC-multi-2d-tutorial-part1-v1`
- **Feature ID:** `MULTI-2D-TUTORIAL-PART1-V1`
- **Status:** `ACCEPTED FOR IMPLEMENTATION` — owner delivery handoff 2026-11-30; B-1..B-4 resolved by the orchestrator under that authority (§12.1). It encodes the owner's locked decisions (§2.2). No requirement was weakened by the acceptance.
- **Task class:** SPEC REQUIRED. This is a new player workflow and a substantial UX change across systems: browser UI, the C# view projection, the map renderer and live wording.
- **Owner:** Project owner (product decisions). Spec author: Claude Opus 5.5 (design sub-agent, docs-only lane). Implementer: to be admitted separately.
- **Created:** 2026-11-30
- **Last updated:** 2026-11-30
- **Docs base / context commit:** `523e2e59cc329f661c723946ac05b4e056c3d5f5` (`origin/integration/2d-sim`, "docs(2d-sim): record senescence Part 2 integration receipt")
- **Docs branch:** `feat/multi-2d-tutorial-part1-v1`
- **Implementation base:** the same commit, `523e2e59cc329f661c723946ac05b4e056c3d5f5`, unless the Manager names a newer approved `integration/2d-sim` head at admission.
- **Run directory:** `Tools/MultiRackSitkaP1Lab`
- **Decision log references:** D-020 (presentation authority: no forestry, bounds or count math in the browser), D-030 (state honesty), D-063 (selective SDD), D-091 (separate coding admission per lane), D-093 (a batch that would leave no living tree is refused).
- **Roadmap reference:** `Docs/Handoffs/MultiRack-Simulation-20261116/2D_Simulator_Strategic_Roadmap.md`. The repository copy is **v1.27** and is read-only here. See §11 for the v1.38 deferral.

---

## 1. Authority

This specification is task-level authority for Playable Milestone 10 Part 1 only, and only once approved. It stays subordinate to the latest direct owner instruction, `Docs/Project/decision-log.md`, `Docs/Project/current-milestone.md` and `Docs/Project/game-brief.md` (AgentWorkflow "Spec authority"). Implementation truth is the inspected repository. This spec states intended behaviour and acceptance criteria. It proves no runtime behaviour.

## 2. Source inputs

### 2.1 Unavailable reference input (UNKNOWN)

The owner handoff cites **`CCF-2D-Tutorial-Part1-Design-Blueprint-20261130.md`**. The spec author could not find it:

- not in the repository at the base commit (tracked-file search for the file name and for distinctive terms such as `Three-Thinning` and `finalReview` returned nothing);
- not in any local source the author could read.

**Status: UNKNOWN / UNAVAILABLE.** No blueprint content is reproduced, paraphrased or inferred in this spec. The spec rests only on the owner handoff's enumerated locked decisions (§2.2), which are authoritative, and on facts verified in the repository (§4). If the blueprint later becomes available and conflicts with this spec, amend the spec. Do not reinterpret it during implementation.

### 2.2 Owner-locked decisions (authoritative)

The owner handoff (relayed through the orchestrating T3 thread on 2026-11-30) locks decisions **A–I**. They are encoded as follows:

| Locked decision | Where encoded |
|---|---|
| A. Modular four-piece architecture, zero-build ES modules, persistence | §5.1, TUT-P1-R01…R07 |
| B. UI shape (Option 2 plus) | §5.2, TUT-P1-R08…R14 |
| C. Map distance aids and always-visible stand numbers | §5.3, TUT-P1-R15…R17 |
| D. Starter woodland | §5.4, TUT-P1-R18 |
| E. Voice and terminology | §5.4–5.5, TUT-P1-R19, R20 |
| F. Chapter 1 copy and controls fast path | §5.5, Appendix A, TUT-P1-R20…R22 |
| G. Live-screen wording cleanup (Guardrail 7) | §5.6, Appendix B, TUT-P1-R23 |
| H. Testing (minimum necessary diet) | §5.7, TUT-P1-R24…R28 |
| I. Out of scope / deferred | §3, §11 |

Where verified source facts force a correction to a mapping the owner handoff stated (not to the owner's intent), §4 and the decision register (§10) record the correction and the evidence.

## 3. Product intent, scope and non-goals

### 3.1 Intent

A first-time player opens `/multi` and is offered a respectful choice: a guided transformation of a small Sitka spruce woodland, a short tour of the controls, or no guidance. The guided Chapter 1 teaches the player to read the stand from above, choose Crop Trees roughly 10–12 m apart, release them by removing competitors through the real Work Plan (Quote → Approve → Execute), let time pass, and compare **Then vs. Now**. They do this over three thinning waves while watching Average DBH and Basal Area in the top bar. The tutorial **watches the real engine**. It never fakes progress, never grades a single "right" cut and never picks trees for the player.

### 3.2 In scope (Part 1)

- The tutorial runtime (four-piece architecture), Chapter 1 lesson data, the controls-only fast path and honest outline stubs for Chapters 2–4.
- The Learn pane, the top prompt line, the opening modal, progressive simplification, spotlights and the Curriculum Menu.
- The map border ruler (5 m / 10 m) and the 10 m Crop Tree spacing ring.
- Read-only whole-woodland summary fields in C# (Average DBH, Basal Area, Crop Tree count), shown always in the top bar.
- Rack display naming for Forest Maker woodlands (display layer only).
- Guardrail 7 live-wording cleanup with an exhaustive audit.
- The targeted test diet (§5.7) and a GitHub-tracked implementation handoff.

### 3.3 Non-goals and prohibitions

- **No** merge into `integration/2d-sim` or `main`. A separate single integrator does that.
- **No** edit of `2D_Simulator_Strategic_Roadmap.md`. The v1.38 sync is integrator-only (§11).
- **No** dependency on, or merge of, `feat/multi-2d-custom-woodland-builder-ui-v3-v1` (unmerged, about 3,865-line diff). Part 1 uses only the existing base custom-rectangle recipe path (`choice: "custom"` in `api/multi/woodland/new`).
- **No** change to ecology, growth, mortality, RNG, the annual pipeline, economy rules, save formats or the frozen baselines.
- **No** edits to `Assets/**`, `Packages/**`, `ProjectSettings/**`, `src/Core/Phase1/**`, `src/Ui/wwwroot/**`, `fixtures/**`, `Docs/Project/**` (including `decision-log.md`), `Tools/MultiRackSitkaLab/**` or `build/2d-gate/**`.
- **No** npm, bundler, transpiler, framework or new package. No fourth permanent layout column.
- **No** forestry, spacing, statistics or counting math in browser JavaScript (§5.1.4).
- **No** Chapter 2–4 lesson content beyond honest `availability: 'outline'` stubs.
- **No** Community Tutorial or Language Pack loader. Part 1 only keeps lesson data in a form such packs could later replace.
- **No** 3D/Unity work, no `selftest.sh` and no unrelated full regression sweep.

## 4. Verified source facts at the base commit

The spec author verified these facts **by reading source at `523e2e59`**. None was executed. "Verified" here means verified by inspection.

| # | Fact | Evidence |
|---|---|---|
| F1 | The `/multi` page is `src/Ui/multi/multi.html` (not `src/Ui/multi.html`). It has exactly one module script, `multi/main.js`. | `multi.html:10`; `build/2d-gate/module-graph.mjs` |
| F2 | The side panel tab bar is `nav.view-tabs` with six `button.view-tab[data-pane-button]` (`tree`, `navigator`, `plan`, `trees`, `history` labelled "Results", `details`). The panes are `#pane-tree`…`#pane-details`. `PANES` in `store.js:18` lists the same six. | `multi.html:678-684`; `store.js:18`; `panels/work-plan.js:784` (`showPane`) |
| F3 | Tree selection already switches to the Tree pane (`showPane('tree')`). | `main.js:403,422,464,477`; `modes/interactive.js:25,54,94` |
| F4 | There is a documented 8-layer Escape precedence. Escape never mutates the Work Plan. | `main.js:677-692` |
| F5 | Explanation popovers ("pinned explanations") come from `EXPLANATIONS` in `store.js:101+`, opened by `data-explain` buttons. | `store.js:101-140`; `dom.js` (`initExplainPopover`) |
| F6 | The module-graph gate requires all of the following for every module under `src/Ui/multi/`: LF only, no BOM, single-line static **named** imports (`import { … } from './x.js';`), no dynamic `import()`, no re-exports, reachability from `main.js`, no cycles, an allow-listed route in `MultiRoutes.cs`, and an `EmbeddedResource` whose `LogicalName` is `SitkaP1.Ui.` plus the path with `/` replaced by `.`. Modules absent from its `LAYER` table are not layer-checked. | `build/2d-gate/module-graph.mjs:44-260` |
| F7 | The route pattern is `("multi/<path>.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.<dotted>.js"))`. The csproj pattern is `<EmbeddedResource Include="multi/<path>.js" LogicalName="SitkaP1.Ui.multi.<dotted>.js" />`. | `MultiRoutes.cs:67-83`; `SitkaP1.Ui.csproj:33-52` |
| F8 | `ForestMakerRecipe.WidthM` is the **whole woodland width**, split into `LaneCount` equal lanes along x. `LengthM` is the z extent. Sides must be 30–120 m. | `ForestMakerRecipe.cs:22-33,126-132`; `ForestMakerGenerator.cs:250-262` |
| F9 | For `widthM 40, lengthM 40, laneCount 2, stemsPerHa 1800`: `TotalStems()` = ⌊(1800·40000·40000 + 5·10⁹) / 10¹⁰⌋ = **288**. `ComputeLaneQuotas` gives **144 / 144**. `RequireGridAlignment` passes: x = 20,000 mm is not on a 2.5 m or 0.25 m cell centre line. | `ForestMakerRecipe.cs:97-101,166-176`; `ForestMakerGenerator.cs:270-325` |
| F10 | `api/multi/woodland/new` takes `choice: "custom"` plus a `recipe`, `economyEnabled`, `confirmDiscardUnsaved`, optional `siteMoisture`, `jayAcornDispersal`, `nearbyOakWoodland`, `stormModel` (default `StormFree` = 0) and `standingDeadwood` (default false). It builds through `MultiSessionHost.BuildForestMaker` inside `AtomicReplace` with the existing unsaved-progress guard. Requests are strict camelCase with no unknown members. Enums in requests are JSON numbers (there is no request enum converter). | `MultiApi.Woodland.cs:151-215,242-261,315-327`; `PlayerApi.cs:49-61`; `NaturalProcessContracts.cs:209` |
| F11 | **Money On is set at creation** through `economyEnabled: true` on the same `woodland/new` request. The separate header Money toggle (`api/multi/economy/session`) starts a fresh Year-0 session and is not needed for the starter. | `MultiApi.Woodland.cs:195-202`; `main.js:924` |
| F12 | Generated Forest Maker areas have engine ids `MA-A`, `MA-B`, … and engine labels **"Lane A", "Lane B", …**. These labels are part of the generated area definition, which feeds the manifest and save identity. | `ForestMakerGenerator.cs:254-256` |
| F13 | A woodland with fewer than 3 areas uses the single-area map renderer: one rack at a time, an area switch, and local coordinates `u = x − extent.minXM`, `v = extent.minZM + side − z`. Three or more areas use the multi-lane renderer. | `store.js:308-311`; `map/renderer-svg.js:236-262,340-380` |
| F14 | Each area view carries `stand: AnnualStand(LivingCount, StemsPerHa, BasalAreaM2PerHa, QuadraticMeanDbhCm, RelativeDensity)` and `cropTreeIds`. **No whole-woodland** Average DBH, Basal Area or Crop Tree count exists in the view DTO. | `MultiApi.View.cs:1124-1133`; `AnnualEngine.cs:17-18`; `WorkContract.cs:122-138` |
| F15 | `/multi` JavaScript uses no `localStorage` or `sessionStorage` today. | `grep` over `src/Ui/multi/` |
| F16 | The pinned SDK is `global.json` `{"version": "8.0.133", "rollForward": "latestPatch"}`, so host 8.0.134 satisfies it and SDK 10 does not. | `Tools/MultiRackSitkaP1Lab/global.json` |
| F17 | The nine frozen anchors are recorded in `build/2d-gate/frozen-anchors.json` and checked against the Core test log, as in the senescence Part 2 precedent. | `senescence-late-growth/IMPLEMENTATION-HANDOFF-PART2.md:155` |
| F18 | The established real-browser pattern is `tests/<feature>-ui/run-<feature>-edge.sh` plus `drive-<feature>.mjs`, run with Windows Node `/mnt/c/Program Files/nodejs/node.exe`, against fresh WSL2 `sitkap1-ui` processes, with evidence kept outside the repository. Windows Edge is at `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`. | `tests/map-first-lenses-ui/run-map-first-lenses-edge.sh:1-80`; owner handoff |
| F19 | The protected-path guard allows changes only under `Tools/MultiRackSitkaP1Lab/`, `Docs/` and `specs/multi-2d-`. It denies `src/Ui/wwwroot/`, `fixtures/`, `src/Core/Phase1/` and `Docs/Project/`. | `build/2d-gate/protected-paths.txt` |
| F20 | The owner's offender lines are confirmed at `multi.html:51`, `:867` and `:930` and `main.js:183`. More live sites exist (Appendix B). | `grep` at the base commit |

**Correction to the handoff mapping (F8/F9).** The owner handoff stated "`widthM 20`, `lengthM 40`, `laneCount 2`". At the base commit, `widthM 20` is **refused** (`ForestMakerWidthOutOfRange`, minimum 30 m), and `WidthM` means whole-woodland width. The owner's intent — 40 m × 40 m (0.16 ha), two equal 20 m × 40 m racks, about 288 trees, 144 per rack — maps to **`widthM 40, lengthM 40, laneCount 2`**. This spec uses that mapping (decision DR-01).

## 5. Behaviour

### 5.1 Architecture (locked decision A)

#### 5.1.1 Modules

New files under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/`:

| File | Role |
|---|---|
| `runner.js` | Lesson-agnostic state machine. It reads authoritative engine state after each render, evaluates the active step's check, records one-way progress, and drives the prompt line, Learn pane step card, spotlights, simplification and the Then vs. Now display. It contains **no lesson prose**. |
| `checks.js` | Shared library of pure, read-only engine checks, keyed by stable check id. |
| `curriculum.js` | Lesson registry (static named imports of every lesson module), the Curriculum Menu and the tutorial chrome strings (button labels and menu text). |
| `persistence.js` | The only module that touches browser storage. It reads and writes key `ccf.multi.tutorial.v1`. |
| `lessons/01-reading-releasing.js` | Chapter 1 lesson data (`availability: 'available'`). |
| `lessons/controls.js` | Controls-only fast path data (`availability: 'available'`). |
| `lessons/02-next-generation.js`, `lessons/03-timber-habitat.js`, `lessons/04-whole-woodland.js` | Honest stubs with `availability: 'outline'`: title and short outline only, no steps, cannot be started. |

#### 5.1.2 Dependency direction

- `lessons/*.js` import nothing. Each exports one frozen data object by named export.
- `checks.js` and `persistence.js` may import only `../store.js` (read-only) and nothing else from the tutorial.
- `curriculum.js` imports the lesson modules and `../dom.js`.
- `runner.js` imports `checks.js`, `curriculum.js`, `persistence.js` and existing lower-level modules (`../store.js`, `../dom.js`, `../api.js`, `../panels/work-plan.js` for `showPane`, `../modes/interactive.js` for `setLens`, `../dialogs/woodland.js` for starter creation).
- Only `main.js` imports `runner.js`.
- No cycles. No upward imports in the sense of the gate's layer order.

#### 5.1.3 Drop-in lessons

Adding a lesson means adding one data module under `lessons/` and one import-plus-registry line in `curriculum.js`, plus the route and resource registration that the gate requires. `runner.js` and `checks.js` are untouched unless a new check type is needed. All player-facing lesson copy lives only in lesson data, so a later Language Pack can replace it without code changes.

#### 5.1.4 Zero browser math (D-020 restated for the tutorial)

Tutorial and map-aid JavaScript may:

- format engine numbers for display (fixed decimals and units);
- compare an engine value with a lesson-data constant or with an engine value captured earlier (`===`, `<`, `>=`);
- test presence or emptiness;
- project engine metre coordinates to SVG with the renderer's existing projection;
- draw fixed-size presentation geometry: ruler ticks at fixed metre spacing, and a ring of fixed teaching radius.

It must **not** add, subtract, average, count, sum, rank or derive any forestry or stand quantity (DBH, basal area, density, spacing, distance between trees, Crop Tree counts, year deltas, growth deltas). Whenever a threshold needs a count, the count comes from the C# summary (TUT-P1-R17).

### 5.2 UI shape (locked decision B)

- **Prompt line.** A one-line active prompt in the existing compact top notice strip (`.notice`, `multi.html:124-139`), as a new element ahead of `#notice-line`. It never covers the map and never adds height to the page (single line, ellipsis). The full text is in the Learn pane. Interpretation: assumption A-02.
- **Learn tab.** A seventh `button.view-tab[data-pane-button="learn"]` and pane `#pane-learn` inside the existing `#side` panel. `PANES` gains `'learn'`.
- **Learn pane contents.** It holds:
  - the active step card: title, prompt, note, **Show me how**, and **Why does this matter?** (which opens an existing `EXPLANATIONS` entry by id);
  - progress for the active lesson;
  - the **Curriculum Menu** (all lessons, their availability and completion, and **Reset Tutorial Progress**);
  - **Then vs. Now** (§5.5.3);
  - **Show all controls** while simplification is active.
- **No pane stealing.** Step transitions never switch panes. A new step updates the prompt line and marks the Learn tab as having news (non-colour-only indicator). Only an explicit player action opens a pane: clicking the Learn tab, or **Show me how**.
- **Tree click → Tree pane.** Selecting any tree on the map shows the Tree pane, as today (F3), even while the Learn pane is open.
- **Opening modal.** A native `<dialog>` with three equal options and no Beginner/Expert labels: **"Guide me through transforming a small woodland"**, **"Just show me the controls"** and **"Start without guidance"**.
- **Progressive simplification.** While Chapter 1 is active and not overridden, unused lenses and controls are hidden with CSS only. The persistent **Show all controls** button reverts this in one click.
- **Spotlights.** Non-blocking highlight of the active lens button, the Work Plan button or tab, or the focal Crop Tree neighbourhood on the map. There is no backdrop, no focus trap, no pointer capture and no scroll stealing.

### 5.3 Map distance aids and stand numbers (locked decision C)

- **Border ruler.** Drawn in the map margin **outside** the woodland outline, along the north (x) and west (z) borders of the drawn frame. A tick sits at every 5 m of engine world-metre coordinate. Ticks at multiples of 10 m are major and labelled (`0 m`, `10 m`, `20 m`, …). Ticks at odd multiples of 5 m are short, subtle and unlabelled. Labels show the **engine world coordinate** (so in the single-area view, Rack 2's north ruler reads `20 m … 40 m`). Strokes and labels keep a constant on-screen size at every zoom.
- **Spacing ring.** A faint dashed circle of radius 10 m, centred on the selected tree, drawn when either:
  - the selected tree is a Crop Tree (engine `cropTreeIds`); or
  - the active tutorial step is a Crop Tree selection step (lesson data flag `ringWhileSelecting`: Chapter 1 `crop`, `wave1`, `wave2`, `wave3`; controls `crop-and-competitors`) and any living tree is selected.

  It is not clipped to the rack, so it may extend into the neighbouring rack or beyond the outline. It is non-interactive and does not change hit testing. It shows no pass/fail colouring and makes no spacing judgement. The 10 m radius is a **teaching display constant** (the lower end of the owner's 10–12 m rule of thumb), not an engine rule.
- **Top-bar numbers.** **Average DBH (cm)** and **Basal Area (m²/ha)** for the **whole woodland**, always visible in the header next to the Year chip. Values come only from the new C# summary. When the summary is absent, the display shows `–`, never a browser fallback.

### 5.4 Starter woodland (locked decision D) and rack naming (E)

The Chapter 1 starter woodland is created through the existing custom recipe path with exactly:

| Owner parameter | Request field at the base commit |
|---|---|
| 40 m × 40 m, 2 equal racks of 20 m × 40 m | `choice: "custom"`, `recipe.widthM: 40`, `recipe.lengthM: 40`, `recipe.laneCount: 2` |
| startAgeYears 25 | `recipe.startAgeYears: 25` |
| stemsPerHa 1800 (≈ 288 Sitka, 144 per rack) | `recipe.stemsPerHa: 1800` (288 total, 144/144 per F9) |
| seed 20261130 | `recipe.seed: 20261130` (within 1…100,000,000) |
| speciesMix PureSitka | `recipe.speciesMix: "PureSitka"`, `oakPercent: 0`, `beechPercent: 0` |
| siteMoisture NeutralLegacy | Exactly what the existing New Woodland dialog sends when its default `NeutralLegacy` option is chosen (implementer verifies and records; see U-05) |
| economyEnabled true | `economyEnabled: true` (F11) |
| jayAcornDispersal false | `jayAcornDispersal: false`, `nearbyOakWoodland: false` (or omitted, which defaults to false) |
| stormModel 0 | `stormModel: 0` (`StormFree`) or omitted |
| standingDeadwood false | `standingDeadwood: false` or omitted |

The recipe lives in lesson data (`starter`). The browser does no bounds validation (D-020). The server validates. Creation reuses the existing woodland dialog plumbing, including its fence and **existing discard confirmation** when `hasUnsavedProgress` is true. A server refusal is shown verbatim, and the tutorial does not advance.

**Rack naming.** The live UI shows Forest Maker areas as **"Rack 1"**, **"Rack 2"**, … The view projection in C# supplies this as a display label. The engine label ("Lane A", F12), manifest, recipe hash, save bytes and API codes stay unchanged (DR-03). Built-in MA-1 / MA-1-MIXED areas keep "Area A/B".

### 5.5 Lessons (locked decisions E, F)

#### 5.5.1 Chapter 1 — verbatim owner copy (single source of truth)

- **Title:** Transforming a Small Plantation (Three-Thinning Sequence)
- **Blurb:** Build a full Crop Tree framework across a small Sitka plot over three thinnings while watching average trunk width and stand density.
- **Intro:** This 0.16-hectare Sitka spruce plot has two racks and about 288 trees. A good rule of thumb for conifers is to space Crop Trees roughly 10 to 12 metres apart—which works out to about 12 to 16 Crop Trees here (6–8 per rack). Over three thinning cycles, you will work through your first release step by step, then build out the whole plot while watching Average DBH and Basal Area in the top bar. You choose the trees—there is no single right cut.

The intro uses the owner's em dashes ("apart—which", "trees—there") and en dash ("6–8"), as supplied with ruling B-2 (U-03 resolved).

The 13 steps and their order are `observe`, `trees`, `crop`, `competitors`, `mark`, `wave1`, `execute1`, `advance1`, `compare1`, `wave2`, `advance2`, `wave3`, `finalReview`. The owner's verbatim per-step `prompt`, `note`, `how` and `why` copy is in Appendix A.1 (ruling B-2); the implementer chose each step's `kind`.

#### 5.5.2 Pacing and voice

- **Voice:** bird's-eye observation ("from above", "on the map"), never "walking the plot". Say "racks", never "lanes".
- **Spacing guideline:** about 10–12 m between Crop Trees, about 6–8 per rack and about 12–16 on 0.16 ha. This is an owner-provided rule of thumb and a **simplified teaching guideline**, not an engine rule and not a research-verified prescription in this spec (A-05).
- **Waves:**
  - Wave 1: 4–6 Crop Trees, then a 4–5-year review.
  - Wave 2: 8–12 Crop Trees, then a 4–5-year review.
  - Wave 3: 12–16 Crop Trees, then a 4–5-year review and History.
- **Check rule for waves:** each wave's check requires only the engine-reported Crop Tree count to reach the **lower** bound (4, 8, 12) plus a real executed Fell. Exceeding the upper bound never blocks progress. The upper bound is advisory copy.

#### 5.5.3 Then vs. Now

- The **focal Crop Tree** is the first tree the engine reports as newly marked while step `crop` is active.
- At that moment the runner records a **Then** snapshot of engine values, copied verbatim:
  - focal tree id, status, DBH (cm), height (m) and crown radius (m);
  - ecological year;
  - whole-woodland Average DBH, Basal Area, living trees and Crop Tree count.
- **Now** shows the same fields from the latest view.
- Values appear side by side. No browser-computed differences, arrows or "grew by" text. A dead or felled focal tree shows its engine status honestly.
- The snapshot is stored with lesson progress and tagged with the woodland identity (U-06). If the identity does not match, the panel says the comparison belongs to another woodland and shows no numbers.

#### 5.5.4 Controls-only fast path

Six steps:

1. select a rack and zoom;
2. switch lenses vs. tools;
3. mark a Crop Tree and add competitors;
4. review the Work Plan and Approve;
5. Execute;
6. advance time and open History.

The path uses "rack" wording and gives no forestry lectures. It runs on the **currently active woodland** and never replaces it (A-04). Its proposed bindings are in Appendix A.2.

### 5.6 Live wording (locked decision G, Guardrail 7)

The live UI must not show, as player-facing text, `GAMEPLAY CALIBRATION`, `ENGINE READOUT`, `Modelled light · not calibrated PAR` (or any variant), `Hegyi Competition Index (CI)` or `Hegyi CI`, `Part 2 slot(s)`, `StormModel 1` or other engine model codes, or raw stop-reason and provenance codes such as `WorkPlanOpen`, `StandCannotAdvance` or raw provenance tier tokens.

- **Live UI** means default-visible and on-demand player surfaces (header, notice line, map, legends, side panes, dialogs, explanation popovers, History drawer), including `title`, `aria-label` and SVG `<title>` text. Exemptions are in DR-05.
- **API codes, JSON field values, refusal codes, C# constants and documentation stay unchanged.** For example, `api/multi/year/preview-review` keeps returning `calibrationNote` containing `GAMEPLAY CALIBRATION`, which `tests/ui-smoke-multiarea.sh:969` asserts.
- Replacement happens at the display layer. Either do not render the server string, or render a plain-English UI string keyed by a **stable code or field**. Never string-match server prose.
- The implementer performs an **exhaustive audit**, not only the four sites the owner named. Appendix B seeds it. The final audit table goes in the handoff.

### 5.7 Testing diet (locked decision H)

Run only:

- a clean build (0 warnings, 0 errors) on pinned SDK 8.0.133 or host 8.0.134;
- the file-boundary check;
- Core tests and Save tests;
- the nine frozen SHA-256 anchors;
- `node --check` on every new or touched JavaScript file plus the module-graph check;
- four targeted Edge groups at **1920×1080 and 1280×720** (TUT-P1-R26).

Skip `selftest.sh`, Unity/3D, full browser sweeps and unrelated suites.

## 6. Requirements

Each requirement is testable. The acceptance check ids map to `checklists/requirements.md`.

### Architecture and data

- **TUT-P1-R01 — Module set.** Exactly the nine modules of §5.1.1 exist under `src/Ui/multi/tutorial/` with those paths. **Accept:** file listing matches; each module loads in Edge with no console error.
- **TUT-P1-R02 — Zero-build registration.**
  - Every new module is a plain ES module with LF line endings, no BOM, single-line static named imports and no dynamic import.
  - Each has one `EmbeddedResource` in `src/Ui/SitkaP1.Ui.csproj` and one route tuple in `src/Ui/MultiRoutes.cs` following F7.
  - No `package.json`, `node_modules`, bundler config or build step is added.
  - **Accept:** `node build/2d-gate/module-graph.mjs` prints `MODULE-GRAPH PASS` with all modules reachable from `main.js`; `node --check` passes on each; each module URL returns 200 `text/javascript`.
- **TUT-P1-R03 — Data-driven lessons.**
  - Lesson modules export one frozen object with: `lessonId` (stable, unique), `schemaVersion: 1`, `availability` (`'available'` | `'outline'`), `title`, `blurb`, `intro`, optional `starter` recipe, optional `simplify` keep-list and `steps[]`.
  - Each step has `id` (stable), `kind`, optional `check {id, params}` (or `{all: [...]}`), `prompt`, `note`, `how`, `why`, optional `explainId`, optional `spotlight` and optional `ringWhileSelecting`.
  - `runner.js` contains no lesson prose and no lesson ids.
  - Outline stubs have `steps: []`, cannot be started and say plainly that they are planned, not available.
  - **Accept:** a static grep shows no Chapter 1 copy and no lesson id literal in `runner.js`. The Curriculum Menu lists five lessons: two startable, three outline.
- **TUT-P1-R04 — Read-only checks, fail closed.**
  - `checks.js` exports a registry of pure functions `(snapshot, params, baseline) → boolean` that read engine-derived store state only.
  - Checks never call the network, never write state and never read DOM or UI-only state (lens, pane, local Fell draft ticks, hover).
  - An unknown check id, missing params or missing engine data returns **false** and is reported in the Learn pane as "this step cannot be checked right now". Nothing crashes and nothing passes.
  - `kind: 'read'` steps (explanations) advance on the player's explicit **Continue**. That counts as having read the step, never as a skill check.
  - No check names a specific tree or cut as correct.
  - **Accept:** the Edge group 1 fail-closed probe imports `checks.js` in the page and confirms that an unknown id, a malformed spec and missing engine data each return `false` without throwing. Nothing test-only is shipped. A code review confirms no `fetch` or `call(` and no state writes in `checks.js`.
- **TUT-P1-R05 — Zero browser math.** §5.1.4 holds for all new and changed JavaScript. **Accept:** reviewer inspection of the diff, with evidence that every threshold reads a C# summary field. A grep for arithmetic on engine stand fields in tutorial modules finds none.
- **TUT-P1-R06 — Browser-local persistence.**
  - Key `ccf.multi.tutorial.v1` holds one JSON object: `{schemaVersion: 1, opening: null|'guided'|'controls'|'none', activeLessonId: null|<lessonId>, lessons: {<lessonId>: {completedStepIds: [], completed: bool, activeStepId, baselines: {}, thenSnapshot}}, simplifyOverride: bool}`.
    - *Accepted addition (review F9, repair 2026-11-30):* `activeLessonId` records which lesson is running, so a reload resumes it and Pause clears it. It is optional on read (absent means `null`), must be `null` or a string, and an invalid value makes the stored object corrupt (empty tutorial, R06 storage rules). It never affects completion history.
  - Completion is **one-way historical**. Once recorded, a step or lesson stays complete even if the engine state later reverts (for example a Crop Tree is unmarked or a save is loaded).
  - **Reset Tutorial Progress** (with an in-pane confirm) deletes only this key.
  - No lesson is locked behind another. Any available lesson can be started from the menu at any time.
  - Storage errors (blocked or quota) and corrupt, unknown-schema values are caught. The tutorial then runs in memory and never throws.
  - **Accept:**
    - Edge group 3: progress survives reload;
    - Reset clears it and leaves the woodland, Work Plan and saves untouched;
    - a corrupt value yields an empty, working tutorial;
    - Chapter 1 can be started without finishing the controls path, and vice versa.
- **TUT-P1-R07 — Save independence.**
  - Tutorial modules never call `api/multi/save`, `load`, `saves`, `saves/recover` or the economy session switch.
  - Tutorial state is never written into, or read from, any Version 2 or Version 3 save.
  - Save formats, codecs and validators are untouched.
  - **Accept:**
    - static grep;
    - Save tests pass unchanged;
    - the nine anchors are unchanged;
    - Edge group 3: SHA-256 of every slot file is identical before and after tutorial progress and after Reset, and a save written mid-tutorial loads and continues normally.

### UI shape

- **TUT-P1-R08 — Respectful opening.**
  - When `opening` is null at page load, the three-way modal (§5.2) opens. Each option records `opening`.
    - **Guide me** starts Chapter 1 and offers to create the starter woodland. If there is unsaved progress, the existing discard confirmation must be accepted first. Declining it leaves the active woodland untouched and the lesson waiting.
    - **Just show me the controls** starts the controls path on the active woodland.
    - **Start without guidance** closes the modal and starts nothing.
  - The modal is never shown again automatically while `opening` is set. The Curriculum Menu always offers every path.
  - **Accept:** Edge group 1 covers all three choices, the discard-confirmation decline path and the absence of Beginner/Expert text.
- **TUT-P1-R09 — Prompt line.**
  - While a lesson is active, the active step's `prompt` shows as one line in the top notice strip, with `role="status"`.
  - It adds no page height: header plus notice height are unchanged within 1 CSS px compared with no tutorial, at both viewports.
  - It never overlaps the map.
  - **Accept:** Edge group 3 measurements.
- **TUT-P1-R10 — Learn pane.**
  - The `learn` tab and `#pane-learn` exist. The pane renders the contents listed in §5.2.
  - **Show me how** performs only non-mutating presentation actions: switch lens, open a pane, apply a spotlight, scroll a control into view. It never selects a tree, marks a Crop Tree, adds orders, approves, executes or advances.
  - **Why does this matter?** opens an existing `EXPLANATIONS` entry and is hidden when the entry id is unknown.
  - **Accept:**
    - Edge group 3 confirms the Work Plan, selection, `workRevision` and year are unchanged after **Show me how** on every step;
    - the explanation opens with the Guardrail 7-compliant text.
- **TUT-P1-R11 — Pane discipline.**
  - Step transitions change no pane (`#side[data-pane]` unchanged).
  - Clicking a tree on the map always ends with `data-pane="tree"`.
  - **Accept:** Edge group 3 asserts both across the full Chapter 1 loop.
- **TUT-P1-R12 — Progressive simplification.**
  - While Chapter 1 is active and `simplifyOverride` is false, these remain visible:
    - the Woodland and Trees lenses;
    - the Tree pane and inspector;
    - the Work Plan tab and button;
    - Advance one ecological year;
    - the Learn tab;
    - always-on essentials: Year chip, top-bar DBH/BA, Money strip, Re-read, New woodland, Saved games and the History button.
  - Hidden with CSS only:
    - lenses 3–5 (Regeneration, Harvesting, Habitat);
    - the Skip-to-review control;
    - Inspect real woodland;
    - the Navigator, Trees-table, Results and Details tabs;
    - tool buttons other than Select Tree.
  - Hidden controls stay in the DOM and keep their behaviour. An active (`aria-pressed="true"`) control is never hidden.
  - **Show all controls** sets `simplifyOverride` and reveals everything immediately. A **Simplify again** control appears in the Learn pane.
  - The controls path and the no-guidance path never simplify.
  - **Accept:** Edge group 3 checks the visible and hidden sets, and that one click on **Show all controls** restores all of them.
- **TUT-P1-R13 — Spotlights.**
  - A step's `spotlight` (`lens:<id>` | `workplan` | `focal-crop`) adds a highlight class or an SVG halo. It is removed on step change, on **Show all controls** and by Escape (R14).
  - It never blocks pointer events, traps focus, adds a backdrop or moves the map view.
  - **Accept:** Edge group 3 shows the highlighted element is clickable and focus order is unchanged.
- **TUT-P1-R14 — Fit and Escape.**
  - With the tutorial active, at 1920×1080 and 1280×720, the page has zero horizontal scroll (`documentElement.scrollWidth <= innerWidth`).
  - The tab bar stays on one row.
  - At 1280×720 with the Tree pane active and a Crop Tree selected, the Crop Tree action, competitor ranks 1–5 and **Add** are fully inside the viewport without scrolling.
  - Escape precedence becomes:
    1. native dialog (including the opening modal);
    2. explanation popover;
    3. **tutorial spotlight hides** (the step is unchanged);
    4. the existing layers 3–8 in their current order.
  - Escape never changes tutorial progress, never exits a lesson and never mutates the Work Plan.
  - **Accept:** Edge group 3 at both viewports.

### Map aids and numbers

- **TUT-P1-R15 — Border ruler.**
  - Implemented in `map/renderer-svg.js` for both the single-area and the multi-lane renderers, as specified in §5.3.
  - Tick positions and label values come from engine polygon and extent metres through the existing projection only.
  - **Accept:** Edge group 2:
    - on the starter, Rack 1's north ruler has labels `0 m`, `10 m`, `20 m` and halfway ticks at 5 m and 15 m;
    - Rack 2's reads `20 m`, `30 m`, `40 m`;
    - ticks sit in the margin outside the outline;
    - the on-screen stroke and label size is the same at Fit and at maximum zoom;
    - a 5-rack preset shows the ruler in the multi-lane renderer.
- **TUT-P1-R16 — Spacing ring.**
  - Rendered as specified in §5.3, as a dashed circle with SVG radius exactly 10 world metres.
  - Absent when no qualifying selection exists. It does not intercept clicks.
  - **Accept:** Edge group 2 checks:
    - ring present for a selected Crop Tree;
    - present during a Crop Tree selection step;
    - absent for a non-Crop selection outside those steps;
    - `r` equals 10 in map metres;
    - a click inside the ring on another tree selects that tree.
- **TUT-P1-R17 — Whole-woodland summary in C#.**
  - The view response gains a read-only `woodlandSummary` with `livingCount`, `areaHa`, `averageDbhCm`, `basalAreaM2PerHa` and `cropTreeCount`.
  - It is computed in C# over **all** areas of the authoritative session, not only visible lanes, using the same living-tree population as the per-area `stand`.
  - `averageDbhCm` is the arithmetic mean DBH of living trees (DR-02, resolved).
  - `basalAreaM2PerHa` is the sum of living-tree basal area divided by total area in hectares, consistent with `WorkRules.Summarize`.
  - It is present for every woodland kind and does not change save bytes, anchors or Core simulation.
  - The header shows "Avg DBH {x.x} cm · BA {y.y} m²/ha" at all times, including when the tutorial is off and controls are simplified.
  - **Accept:**
    - new Core unit tests pin the summary on fixed inputs (including an empty stand and two areas of unequal size);
    - Edge group 2 confirms the header text equals the formatted `woodlandSummary` values and is visible at both viewports.
    - The Edge driver may compute an independent oracle from the trees list. Test code is allowed to compute; the product UI is not.

### Starter, naming and lessons

- **TUT-P1-R18 — Starter woodland.**
  - Choosing Guide me and confirming creates the §5.4 woodland through `api/multi/woodland/new` with `choice: "custom"`.
  - The engine then reports 288 living Sitka spruce, two areas of 144 each, 0.16 ha total, Year 0 and Money On (`economyEnabled: true`).
  - Storms, jay dispersal and standing deadwood are all off.
  - **Accept:** Edge group 1 reads these from the engine view (`woodlandSummary`, areas and `economyEnabled`) and records the recipe echoed by the server.
- **TUT-P1-R19 — Rack terminology.**
  - Forest Maker areas display as "Rack N" everywhere the UI names an area (map subtitle, area switch, area cards, Work Plan grouping, prompts), through a C# display label in the view projection consumed by `areaName()` / `areaShort()`.
  - All tutorial copy says "rack". No new live string says "lane".
  - Existing live "lane" wording is audited with Appendix B, and each instance is replaced or listed as residual with its reason.
  - Engine labels, ids, manifest and save bytes are unchanged.
  - **Accept:**
    - Edge group 4 shows no "Lane A/B" in the starter's live DOM;
    - the anchors and the Save tests confirm the engine side is unchanged.
- **TUT-P1-R20 — Chapter 1 lesson.**
  - `lessons/01-reading-releasing.js` holds the §5.5.1 title, blurb and intro verbatim, the 13 steps in order with the owner's verbatim copy (Appendix A, once supplied) and the `starter` recipe.
  - The full loop completes only through real engine events, under the wave rules of §5.5.2.
  - **Accept:** Edge group 3 drives the whole loop through real UI controls:
    - Crop Tree;
    - competitors;
    - Work Plan quote;
    - Approve;
    - Execute;
    - Advance;
    - Then vs. Now;
    - Waves 2 and 3;
    - final review;
    - lesson marked complete.
- **TUT-P1-R21 — Controls path.**
  - `lessons/controls.js` has the six steps of §5.5.4 with tight workflow copy (owner-supplied or owner-approved; U-02), "rack" wording and no forestry lectures.
  - Its checks bind to engine facts (Appendix A.2).
  - **Accept:** Edge group 1 completes the path on the default woodland without replacing it (`sessionId` unchanged).
- **TUT-P1-R22 — Then vs. Now.**
  - Implemented as specified in §5.5.3.
  - **Accept:** Edge group 3 confirms:
    - Then values equal the engine values at capture;
    - Now values equal the latest view;
    - there is no delta text;
    - the identity mismatch path shows no numbers.

### Wording

- **TUT-P1-R23 — Guardrail 7.** As specified in §5.6, the exhaustive audit is recorded in the handoff as a table: site, old text, new text or "removed", or exemption reason.
  - Existing tests that assert exact replaced live text are updated to the new text, with the same strength (same element, same exactness).
  - Assertions about API values, gameplay outcomes, counts or behaviour are **not** loosened or removed.
  - **Accept:**
    - Edge group 4 scans the live DOM of the default view and the starter view, the Tree, Work Plan, Learn and Results panes, the History drawer, the New Woodland dialog and the explanation popovers, and finds zero forbidden strings outside DR-05 exemptions;
    - a reviewer inspects the test diff.

### Verification and process

- **TUT-P1-R24 — Toolchain and build.** .NET SDK 8.0.133, or host 8.0.134 under `global.json` `latestPatch`; never SDK 10. Clean builds of `tests/Core.Tests`, `tests/Phase1.Save.Tests` and `src/Ui/SitkaP1.Ui.csproj` produce **0 warnings, 0 errors**. **Accept:** build logs in the handoff with `dotnet --version`.
- **TUT-P1-R25 — Core, Save and anchors.** Core tests and Save tests pass. The Core count rises only by the new summary tests. The nine frozen anchors in `build/2d-gate/frozen-anchors.json` all match: 9/9, 0 drift. **Accept:** before and after counts and the anchor verification in the handoff.
- **TUT-P1-R26 — Targeted Edge suite.**
  - `tests/tutorial-part1-ui/run-tutorial-part1-edge.sh` plus `drive-tutorial-part1.mjs` (pattern F18) runs groups 1–4 at 1920×1080 **and** 1280×720 against fresh processes, with evidence outside the repository:
    1. opening, controls path and starter creation;
    2. ruler, ring and top-bar numbers;
    3. the full Chapter 1 loop, fit, fold, Escape, persistence and reset independence;
    4. wording.
  - **Accept:** the runner's PASS/FAIL log with zero FAIL, attached in summary to the handoff.
- **TUT-P1-R27 — File boundary.**
  - `git diff --name-only 523e2e59..HEAD` lists only the files allowed in `plan.md` §8.
  - No path is under the §3.3 prohibitions.
  - `src/Ui/wwwroot` keeps the pinned tree id `dabdbd7fa07cd01148af14464c45ceea02548378`.
  - **Accept:** command output in the handoff.
- **TUT-P1-R28 — Handoff and honesty.**
  - A GitHub-tracked handoff exists at `Docs/Handoffs/MultiRack-Simulation-20261116/tutorial-part1/IMPLEMENTATION-HANDOFF-PART1.md` in the standard worker handoff shape.
  - It states IMPLEMENTED, not integrated, verified or accepted, and lists everything not run, including scripts possibly affected but outside the diet (U-08).
  - **Accept:** the file exists on the branch, and its status words follow AgentWorkflow.

## 7. Acceptance summary

Part 1 is ready for independent review when:

- every TUT-P1-R01…R28 row in `checklists/requirements.md` has evidence recorded by the implementer;
- the §12 blocking items are resolved;
- the handoff is pushed.

Only an independent reviewer ticks checklist boxes.

## 8. Frozen anchors (must stay exact)

Anchors 1–9, as listed in `specs/multi-2d-phase2a-forest-maker-v1/spec.md` §10 and pinned in `build/2d-gate/frozen-anchors.json`, must not change. Version 2 saves (`src/Core/Phase1/**`) and Version 3 save formats are untouched.

## 9. Stop conditions (implementer stops and reports)

1. Any frozen anchor drifts, or any Save test changes outcome.
2. The starter recipe is refused by the server at the implementation base.
3. With Money On, the Chapter 1 loop cannot complete three executed thinnings because the economy refuses execution (insufficient cash or hours). Report the measured cash path. Do not alter economy rules (U-07).
4. The Crop Tree, ranks 1–5 and Add fold at 1280×720, or the one-row tab bar, cannot be kept without removing an existing control.
5. A requirement can be met only by browser math (§5.1.4), by editing a protected path, or by a new package.
6. The owner's verbatim 13-step copy (U-01) is still missing when T-08 starts.
7. The `woodlandSummary` field breaks an existing payload-budget or exact-shape assertion that cannot be resolved by an additive change.

## 10. Decision and assumption register

| Id | Kind | Statement | Status |
|---|---|---|---|
| DR-01 | Decision (correction) | The starter maps to `widthM 40, lengthM 40, laneCount 2`, not `widthM 20` (F8, F9). | Spec author, evidence-based. Owner acknowledgement requested. Not blocking. |
| DR-02 | Decision | "Average DBH" = the **arithmetic mean DBH of living trees**, in cm, computed in C# over every living tree in every area of the authoritative session. Label "Avg DBH". Rationale: the owner's copy says "average trunk width". The per-area `QuadraticMeanDbhCm` stays unchanged and remains a separate engine figure; it is not reused or renamed. | **Resolved (B-1)**, §12.1. |
| DR-03 | Decision | Rack naming is a C# view-projection display label. Engine "Lane X" labels stay, because they feed the manifest and save identity (F12). | Spec author resolution of locked decision E. Owner may narrow it to tutorial-only. |
| DR-04 | Decision | Then vs. Now is captured in the browser from verbatim engine values. There is no new per-tree history endpoint. Deltas are not shown. | Spec author. A server-side endpoint is deferred. |
| DR-05 | Decision | Guardrail 7 scope (ruling B-4): clean **only player-facing surfaces** — visible text, `title`, `aria-label`, SVG `<title>`/`<desc>`, dialog copy, legend text, panes, explanation popovers, the History drawer and toasts. **Not cleaned:** API/JSON field values and codes, refusal codes, C# constants and comments, documentation, test-only text, `data-*` attribute values used as selectors, and any string the server returns as a machine code. Where a server string must stop being displayed, the replacement is keyed off a stable code or field, never by matching server prose. Each exemption used is listed in the audit table. | **Resolved (B-4)**, §12.1. |
| DR-06 | Decision | Tutorial modules are not added to the gate's `LAYER` table (`build/2d-gate/**` is outside Part 1 scope). They follow §5.1.2. The integrator may add them. | Spec author. |
| DR-07 | Decision | Wave checks enforce only the lower Crop Tree bound plus an executed Fell. Review timing uses the engine's own review target year (`reviewPreview.suggestedTargetYear`), so JavaScript does no year arithmetic. | Spec author, derived from locked decision E. |
| A-01 | Assumption | The 2-rack starter renders in the single-area renderer (one rack at a time with the area switch), per F13. The controls path step "select rack/zoom" relies on this. | Verified by source reading. Rendered behaviour NOT VERIFIED. |
| A-02 | Assumption | "Existing top status slot" means the compact `.notice` strip. | Interpretation. Owner may redirect. |
| A-03 | Assumption | The Chapter 1 simplification keep-list in R12 extends the owner's minimum list (Woodland, Trees, Tree inspector, Work Plan, Advance Time) with always-on essentials (Year, DBH/BA, Money, Re-read, New woodland, Saved games, History, Learn). | Interpretation. |
| A-04 | Assumption | The controls path runs on the active woodland and never creates the starter. | Interpretation. |
| A-05 | Research flag | The 10–12 m Crop Tree spacing, 6–8 per rack, the three-wave pacing, the 4–5-year review and a first release at age 25 and 1800/ha are **owner-locked gameplay and teaching guidance**. This spec does not verify them against forestry literature, and they are not presented as engine rules. | Labelled simplification. |
| A-06 | Assumption | The focal tree is the first Crop Tree newly marked during step `crop`. | Interpretation. |

## 11. Deferred and out of scope (locked decision I)

| Item | Reason |
|---|---|
| Merge to `integration/2d-sim` / `main` | Single integrator only. |
| `2D_Simulator_Strategic_Roadmap.md` v1.38 sync | Integrator-only action, never on a feature branch. The authoritative v1.38 text lives outside the repository, and the repository copy ends at v1.27. |
| `feat/multi-2d-custom-woodland-builder-ui-v3-v1` | Unmerged (about 3,865-line diff). Part 1 does not depend on it and uses the base custom-rectangle recipe path. |
| Chapters 2–4 content | Outline stubs only in Part 1. |
| Community Tutorial & Language Packs | Data shape prepared only. No loader. |
| Server per-tree history for Then vs. Now | DR-04. |
| Gate `LAYER` table update | DR-06. |

## 12. UNKNOWN / NOT VERIFIED register

| Id | Item | Blocking? |
|---|---|---|
| U-00 | `CCF-2D-Tutorial-Part1-Design-Blueprint-20261130.md` unavailable (§2.1). | No. Spec grounded in the locked decisions. |
| U-01 | Chapter 1 per-step `kind`/`prompt`/`note`/`how`/`why` verbatim copy is not available to the spec author. Appendix A has ids and proposed bindings only. | **Resolved (B-2)**: copy pasted into Appendix A.1 (§12.1). |
| U-02 | Controls-path step copy is not supplied verbatim. | **Resolved (B-3)**: copy in Appendix A.2 (§12.1). |
| U-03 | Whether "apart-which" and "trees-there" were dashes in the original handoff. | **Resolved (B-2)**: the owner's em dashes are restored in §5.5.1. |
| U-04 | Rendered layout of the starter in Edge (A-01), the fold with a seventh tab and the prompt line height. | No. Verified by T-12. |
| U-05 | Whether sending `siteMoisture: "NeutralLegacy"` and omitting it produce identical sessions. Implementer mirrors the existing dialog default and records it. | No. |
| U-06 | Exact view fields that identify a woodland for the Then snapshot guard (for example `view.experiment.experimentId` plus the recipe echo). | No. Implementer records. |
| U-07 | Whether Money On cash and hours allow three executed thinnings on 0.16 ha (the €2,500 minimum contractor fee applies). | Stop condition 3 if not. |
| U-08 | Effect of the new modules and the view field on scripts outside the diet: `tests/ui-smoke-multiarea.sh` (it asserts a served-module count), 2d-gate S0a asset identity, `js-reconstruct.mjs` and existing Edge drivers with exact text. | Not run in Part 1. Listed in the handoff for the integrator. |
| U-09 | The state field that holds the economy quote result for check `quoteShown`. | No. Implementer records. |
| U-10 | Whether the engine review target year always means a 4-year interval. The copy says 4–5 years. | No. The check uses the engine target. |
| U-11 | All facts in §4 are verified by source reading only. No build, test or browser run was performed by the spec author. | — |

### 12.1 Rulings recorded at acceptance (2026-11-30)

Authority: owner delivery handoff 2026-11-30. The orchestrator resolved B-1..B-4 under that authority and relayed them to the implementation lane. No requirement in §6 is weakened by these rulings.

| Blocking input | Ruling |
|---|---|
| **B-1 / DR-02** | Average DBH = arithmetic mean of living-tree DBH (cm), computed in C# over every living tree in every area of the authoritative session. Label stays "Avg DBH". The per-area `QuadraticMeanDbhCm` is not reused or renamed. Rationale: the owner's copy says "average trunk width". |
| **B-2 / U-01** | The owner's verbatim Chapter 1 copy (title, blurb, intro with the owner's em dashes, and the 13 steps' `prompt`/`note`/`how`/`why`) is pasted into Appendix A.1 and used unchanged in `lessons/01-reading-releasing.js`. The implementer chooses `kind` per step (`read` for `observe`, `trees`, `compare1`; `action` for the others) and never changes the copy. |
| **B-3 / U-02** | The controls-only fast path copy is supplied verbatim (six steps, ids `select-rack`, `lenses-tools`, `crop-and-competitors`, `review-approve`, `execute`, `advance-history`) in Appendix A.2. No forestry teaching in this path. |
| **B-4 / DR-05** | Guardrail 7 scope as stated in DR-05: player-facing surfaces only; machine codes, API/JSON values, refusal codes, C# constants/comments, documentation, test-only text and `data-*` selector values are not cleaned; replacements are keyed by stable codes or fields. |

Other decisions made at acceptance: the starter maps to `choice:"custom"`, `widthM 40`, `lengthM 40`, `laneCount 2`, `startAgeYears 25`, `stemsPerHa 1800`, `seed 20261130`, `speciesMix "PureSitka"`, `oakPercent 0`, `beechPercent 0`, `economyEnabled true`, `jayAcornDispersal false`, `stormModel 0`, `standingDeadwood false` (288 stems, 144/144; F8/F9). The implementation's resolution of U-03, U-05, U-06, U-08, U-09 and U-10 is recorded in the implementation handoff.

---

## Appendix A — Lesson step tables

### A.1 Chapter 1 (`lessonId: "01-reading-releasing"`)

The step copy below is the owner's verbatim copy (ruling B-2), generated from `lessons/01-reading-releasing.js` so the two are character-identical. `kind` was chosen by the implementer under B-2 (`read` for `observe`, `trees`, `compare1`; `action` for the others). The bindings are engine facts only, consistent with §5.1.4 and TUT-P1-R04. `baseline` values are engine values captured when the step becomes active, and are re-captured if `sessionId` changes. Every `action` check also requires `woodlandIsStarter`.

| # | Step id | Kind | Check binding (engine facts only) | Spotlight | Ring while selecting |
|---|---|---|---|---|---|
| 1 | `observe` | `read` | — (explicit Continue) | — | — |
| 2 | `trees` | `read` | — (explicit Continue; the lens is UI state, so it cannot be a check) | `lens:trees` | — |
| 3 | `crop` | `action` | `cropTreeCountIncreased` (summary `cropTreeCount` > baseline). Captures the focal tree and the Then snapshot. | `lens:woodland` | yes |
| 4 | `competitors` | `action` | `competitionShownForCropTree`: the engine competition report on screen has a `targetTreeId` the engine lists as a Crop Tree | `focal-crop` | — |
| 5 | `mark` | `action` | `pendingFellPresent`: the engine pending Work Plan has at least one Fell order | `workplan` | — |
| 6 | `wave1` | `action` | `cropTreeCountAtLeast {min: 4}` | `focal-crop` | yes |
| 7 | `execute1` | `action` | `quoteShown` (latched once seen during the step; U-09) AND `fellExecutedSinceBaseline` (`view.source.workRevision` > baseline and a later work event in `view.events` with at least one Fell) | `workplan` | — |
| 8 | `advance1` | `action` | `yearReachedReviewTarget` (`view.source.ecologicalYear` ≥ engine `reviewPreview.suggestedTargetYear` captured for the baseline year; fails closed if absent) | — | — |
| 9 | `compare1` | `read` | — (explicit Continue; Then vs. Now is shown in the Learn pane) | — | — |
| 10 | `wave2` | `action` | `cropTreeCountAtLeast {min: 8}` AND `fellExecutedSinceBaseline` | `focal-crop` | yes |
| 11 | `advance2` | `action` | `yearReachedReviewTarget` | — | — |
| 12 | `wave3` | `action` | `cropTreeCountAtLeast {min: 12}` AND `fellExecutedSinceBaseline` | — | yes |
| 13 | `finalReview` | `action` | `yearReachedReviewTarget`. Opening History is encouraged by the copy but is not part of the check, because it is UI state. | — | — |

#### A.1 step copy (verbatim, ruling B-2)

**1. `observe`** (kind `read`)

- prompt: Check the stand numbers and select a living tree.
- note: Start by observing the woodland from above. Check the top bar for Average DBH (cm) and Basal Area (m²/ha), and use the 5 m / 10 m border ruler to judge distances across both racks.
- how: In the Woodland lens, note Average DBH and Basal Area in the top bar. View both racks, then click any living tree on the map.
- why: Average DBH shows average trunk thickness and Basal Area (m²/ha) shows how crowded the stand is. Reading both before cutting gives you a clear baseline across all three thinnings.

**2. `trees`** (kind `read`)

- prompt: Switch to Trees and inspect a vigorous tree.
- note: Lenses only change what you see—they never alter the woodland. Switch to Trees to compare trunk diameters and heights.
- how: Choose the Trees lens and click a few tall, healthy trees to read their diameter (DBH) and height in the right-hand panel.
- why: Strong, well-formed dominant trees make the best long-term Crop Trees because their crowns respond best once given room.

**3. `crop`** (kind `action`)

- prompt: Mark your first Crop Tree to favour.
- note: Continuous-cover forestry starts by choosing what to keep. Pick one strong tree in Rack 1 as the first anchor of your framework.
- how: With a vigorous living tree selected, choose Crop Tree in the Tree panel. Notice the faint 10 m spacing ring showing roughly how far to leave before your next Crop Tree.
- why: Spacing conifer Crop Trees roughly 10 to 12 metres apart works on any size of woodland—protecting your best stems and giving every thinning a clear purpose.

**4. `competitors`** (kind `action`)

- prompt: Inspect the neighbours pressing on its crown.
- note: Look at the ranked neighbours crowding your Crop Tree. In a first crown thinning, removing 1 to 3 direct rivals usually gives a strong release without opening a wind-prone hole.
- how: Keep your Crop Tree selected and read its ranked competitors in the panel. Check where each numbered neighbour stands on the map.
- why: Crown thinning removes main-canopy rivals rather than small suppressed stems, freeing light directly around your best crowns.

**5. `mark`** (kind `action`)

- prompt: Add 1–3 competitors to the Work Plan.
- note: Choose which direct competitors around this first Crop Tree should go. Nothing is cut yet—you are only drafting a Work Plan.
- how: Tick your chosen competitors in the list (or use the numbered map buttons) and click Add to Work Plan.
- why: Removing direct rivals lets your Crop Tree expand its crown while the surrounding stand keeps wind shelter intact. There is no single right tree.

**6. `wave1`** (kind `action`)

- prompt: Mark & release 4–6 Crop Trees across both racks.
- note: One tree is just a start. Use the border ruler and 10 m spacing ring to pick your first wave of 4 to 6 well-spaced Crop Trees across Rack 1 and Rack 2, adding 1–2 main competitors around each to your Work Plan.
- how: Repeat across both racks: mark a Crop Tree roughly 10–12 m from existing ones, check its top competitors, and add chosen removals to the Work Plan.
- why: Releasing a first wave across both racks opens the canopy evenly and creates enough timber volume to justify a contractor visit, without over-thinning on the first pass.

**7. `execute1`** (kind `action`)

- prompt: Review the Work Plan quote, approve, and execute.
- note: Open your Work Plan to check the listed trees, contractor quote, and timber value. When it looks right, approve and carry out Thinning 1.
- how: Open Work Plan, review the quote, click Approve, then click Execute and confirm. Watch Average DBH and Basal Area update in the top bar.
- why: Keeping planning, approval, and execution separate lets you check both the weight of the cut and the real harvesting cost before any tree comes down.

**8. `advance1`** (kind `action`)

- prompt: Advance 4–5 years to let the woodland respond.
- note: Trees respond over growing seasons, not days. Step forward to your first review so your newly released Crop Trees can put on diameter and crown width.
- how: Use Skip to review (or Advance one year) in the time controls to move forward 4–5 years.
- why: Returning every 4–5 years lets crowns grow into the new space and shows how stand density recovers before the next thinning.

**9. `compare1`** (kind `read`)

- prompt: Check Then vs. Now and the stand's Average DBH.
- note: Revisit one of your Year-0 Crop Trees and open Then vs. Now, then glance at the top bar to see how Average DBH (cm) and Basal Area (m²/ha) have shifted.
- how: Click one of your original Crop Trees and open Then vs. Now in the Learn tab to compare earlier and current trunk diameter and competition.
- why: Watching both individual Crop Trees and stand-wide Average DBH tells you whether your first thinning gave enough room—or if crowns are already closing back in.

**10. `wave2`** (kind `action`)

- prompt: Build up to 8–12 Crop Trees and run Thinning 2.
- note: Bring more of the plot under active management. Using the 10 m spacing guide, mark another 4 to 6 Crop Trees in untouched pockets (8–12 total), add 1–2 competitors around them, and check whether any Wave-1 Crop Trees need a second release.
- how: Mark new Crop Trees across both racks, add chosen competitors to Work Plan, review the quote, Approve, and Execute Thinning 2.
- why: Staggering Crop Tree selection across thinnings keeps the stand stable against wind while steadily lifting Average DBH across the plot.

**11. `advance2`** (kind `action`)

- prompt: Advance another 4–5 years to Review 2.
- note: Give the second thinning 4–5 growing seasons to take effect. Observe how the plot is breaking up from a uniform wall of trees into distinct crowns.
- how: Use Skip to review (or Advance one year) to move forward another 4–5 years.
- why: By the second review cycle, released Crop Trees pull noticeably ahead in trunk size and brighter patches begin appearing on the forest floor.

**12. `wave3`** (kind `action`)

- prompt: Complete 12–16 Crop Trees and run Thinning 3.
- note: You are ready for Thinning 3. Fill in the remaining well-spaced gaps—aiming for roughly 12 to 16 Crop Trees across this 0.16 ha plot (6–8 per rack)—and give any crowded Crop Trees a lighter follow-up release (0–2 neighbours).
- how: Inspect both racks, mark your final Crop Trees using the 10 m spacing guide, add only genuine competitors to Work Plan, review the quote, Approve, and Execute Thinning 3.
- why: As Crop Trees grow larger and more dominant, they typically need fewer neighbours removed each cycle. Leaving uncrowded groups untouched is just as important as cutting.

**13. `finalReview`** (kind `action`)

- prompt: Advance to Review 3 and inspect your History.
- note: Advance one more review cycle, then inspect History alongside Average DBH (cm) and Basal Area (m²/ha). You have guided an entire 0.16-hectare plantation through three full thinnings.
- how: Advance 4–5 years, open History to compare Year 0 with today, and inspect your Crop Trees across both racks.
- why: Across three thinnings, you should see thicker average trunks, healthier crowns on your Crop Trees, and an uneven canopy ready for the next generation.

`woodlandIsStarter` compares the engine-echoed recipe fields for equality with the lesson `starter` constants. While it is false, no Chapter 1 check passes, and the Learn pane offers to create the starter (with discard confirmation).

### A.2 Controls path (`lessonId: "controls"`)

Copy: owner-approved (ruling B-3), generated below from `lessons/controls.js` so the two are character-identical. "Rack" wording, no forestry teaching. The path runs on the current woodland and never replaces it (A-04).

Menu title and blurb (implementer wording, not owner copy; the title reuses the owner's opening-modal label): title "Just show me the controls"; blurb "Six short steps through the main controls, on the woodland you already have open."

| # | Step id | Kind | Binding (engine facts only) | Spotlight | Ring while selecting |
|---|---|---|---|---|---|
| 1 | `select-rack` | `read` | — (explicit Continue) | — | — |
| 2 | `lenses-tools` | `read` | — (explicit Continue; explanation `lenses-tools`) | — | — |
| 3 | `crop-and-competitors` | `action` | `cropTreeCountIncreased` AND `pendingFellPresent` | — | yes |
| 4 | `review-approve` | `action` | `planApproved` (`view.approved` non-null) | `workplan` | — |
| 5 | `execute` | `action` | `fellExecutedSinceBaseline` | `workplan` | — |
| 6 | `advance-history` | `action` | `yearAdvancedSinceBaseline` (`ecologicalYear` > baseline) | — | — |

#### A.2 step copy (verbatim, ruling B-3)

**1. `select-rack`** (kind `read`)

- prompt: Pick a rack and zoom in.
- how: Click a rack in the map toolbar, then zoom with the controls or the scroll wheel.
- why: One rack at a time keeps the map readable.

**2. `lenses-tools`** (kind `read`)

- prompt: Lenses change what you see; tools change what you do.
- how: Use the lens bar above the map to switch between Woodland and Trees. The tool switch below it picks Select, Mark or Clear.
- why: A lens never edits the woodland. Only a tool can.

**3. `crop-and-competitors`** (kind `action`)

- prompt: Mark a Crop Tree, then tick its competitors.
- how: Click a tree on the map, choose Crop Tree in the Tree panel, then tick one to three numbered competitors and click Add to Work Plan.
- why: Marking records intent. Nothing is cut yet.

**4. `review-approve`** (kind `action`)

- prompt: Review the quote, then approve.
- how: Open Work Plan, read the listed trees and the quote, then click Approve.
- why: Approval locks the plan so you can check it before any tree comes down.

**5. `execute`** (kind `action`)

- prompt: Execute the approved plan.
- how: With the plan approved, click Execute and confirm.
- why: Execution is the only step that fells a tree.

**6. `advance-history`** (kind `action`)

- prompt: Advance time, then check History.
- how: Use Advance one year or Skip to review, then open History to see what changed.
- why: The woodland responds over growing seasons, not immediately.

## Appendix B — Guardrail 7 audit seed (base commit `523e2e59`)

This is a starting list, **not** the full audit. The proposed wording is a suggestion the owner may amend. Plain-English intent: say what the player sees, and do not label game tuning on screen.

| Site | Current live text | Proposed replacement |
|---|---|---|
| `multi.html:51` | `Quiet observation · GAMEPLAY CALIBRATION` | `Quiet observation` |
| `panels/time-history.js:38,45,47,49,51,53` | `… · GAMEPLAY CALIBRATION` suffixes | Drop the suffix and keep the plain reason |
| `api.js:522`, `panels/time-history.js:83,170` | raw `stopReason` (for example `WorkPlanOpen`) | Plain sentence keyed by code (for example "the Work Plan is still open") |
| `store.js:108-110` | `Hegyi Competition Index (CI)` / `ENGINE READOUT` | "Crowding score" / "Simulator reading" |
| `store.js:125`, `store.js:135` | `GAMEPLAY CALIBRATION` / `MODEL CAVEAT` tags | "Game setting" / "Simulated estimate" |
| `store.js:133` | `Modelled light (not calibrated PAR)` | "Simulated light" |
| `multi.html:811` (explain aria) and `panels/fell-draft.js:74,96` | `Hegyi CI`, `Current total Hegyi CI` | "Crowding" / "Current total crowding" |
| `main.js:183` | `· Modelled light · not calibrated PAR` in the notice line | Remove it (the explanation stays behind `?`) |
| `main.js:214`, `api.js:422`, `multi.html:956`, `commands.js:372`, `dialogs/execute-confirm.js:85` | "Engine read-out unavailable", "engine read-out" | "Some readings did not arrive — choose Re-read." |
| `main.js:237-238` | `Model 1/1/1…` tuple badge, `Light: not PAR` abbr | Remove from the area card, or move behind Details |
| `multi.html:673`, `map/renderer-svg.js:929`, `modes/interactive.js:73,207,244`, `panels/work-plan.js:570` | `Modelled light · not calibrated PAR` | "Simulated light" (the `?` explanation keeps the caveat in plain words) |
| `multi.html:867`, `panels/inspector.js:493` | `Woodland lens · Part 2 slots (0)` | `More readings for this lens` or hide when empty |
| `multi.html:928,936`, `panels/inspector.js:517` | `Part 2 slot` tag | `Coming later` |
| `multi.html:930` | `Slot ready for 2D Windstorms (StormModel 1) without UI redesign.` | Engine `NaturalProcessText.StormsOff` text ("Storm events are off in this forest.") or equivalent |
| `panels/time-history.js:367,416,519,550,593,673` | raw provenance pills (`RECORDED`, `DERIVED`, …) outside the glossary | Plain labels keyed by tier code. The glossary is exempt under DR-05. |
| Live "lane"/"Lane X" display (map subtitle, area switch, navigator `navigator-scope` explanation, woodland dialog labels) | "Lane", "lanes" | "Rack", "racks" (R19). Server refusal prose is exempt under DR-05. |
