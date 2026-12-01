# CCF Multi 2D — Playable Milestone 10, Part 1: Guided Tutorial — Implementation Plan

- **Spec:** [SPEC-multi-2d-tutorial-part1-v1](spec.md)
- **Status:** `ACCEPTED FOR IMPLEMENTATION`. It follows the spec status (spec §12.1). The plan implements the spec and creates no product requirement.
- **Context / implementation base:** `523e2e59cc329f661c723946ac05b4e056c3d5f5` (`origin/integration/2d-sim`)
- **Implementation branch (to be admitted):** a new `feat/` branch named by the Manager at admission. This docs branch carries only the spec quartet.
- **Run directory:** `Tools/MultiRackSitkaP1Lab` (all paths below are relative to it unless they start with `specs/` or `Docs/`)

## 1. Shape of the change

```text
C# (authoritative)                         Browser (presentation only, zero forestry/counting math)
──────────────────                         ───────────────────────────────────────────────────────────
Core/MultiArea/WoodlandStandSummary.cs ─┐
Ui/MultiApi.View.cs  view.woodlandSummary├─▶ api/multi/view ─▶ store.state.view ─▶ main.js renderAll()
Ui/MultiApi.View.cs  area displayLabel  ─┘                                   │        │
                                                                              │        ├─▶ header DBH/BA chip
                                                                              │        ├─▶ renderer-svg.js ruler + 10 m ring + halo
                                                                              │        └─▶ tutorial/runner.js afterRender(state)
                                                                              │                 │  checks.js   (pure, read-only)
                                                                              │                 │  curriculum.js (lesson registry, menu, chrome)
                                                                              │                 │  persistence.js (localStorage ccf.multi.tutorial.v1)
                                                                              │                 └─ lessons/*.js (frozen data)
                                                                              └─▶ existing commands (Crop, Add, Quote, Approve, Execute, Advance)
```

The runner **observes**. It never issues forestry commands. The one command path it can start is creating the starter woodland, and only after the player chose Guide me and accepted the existing discard confirmation.

## 2. C# changes

### 2.1 `src/Core/MultiArea/WoodlandStandSummary.cs` (new)

```text
internal sealed record WoodlandStandSummary(int LivingCount, double AreaHa, double AverageDbhCm,
                                            double BasalAreaM2PerHa, int CropTreeCount);
internal static class WoodlandStandSummaries
    internal static WoodlandStandSummary Compute(IReadOnlyList<(IEnumerable<AnnualTree> Trees, float AreaHa, int CropTreeCount)> areas)
```

The prose block below is a description, not code to paste.

- Living-tree population: `tree.IsLiving`, matching `WorkRules.Summarize` (`src/Core/WorkContract.cs:122`).
- `AreaHa` = Σ area ha, in double.
- `AverageDbhCm` = Σ DBH / LivingCount (arithmetic mean, DR-02). 0 when there are no living trees.
- `BasalAreaM2PerHa` = Σ DBH² · π / 40000 / AreaHa, the same formula as `WorkRules.Summarize`. 0 when there are no living trees.
- `CropTreeCount` = Σ per-area Crop count supplied by the caller from the authoritative crop sets.
- Pure. No RNG, no state, no I/O. It is never called by the annual pipeline, saves or manifest code, so anchors cannot move.
- `InternalsVisibleTo("sitkap1-ui")` already exists (`src/Core/PlayerCompetitionDiagnostics.cs:4`), and `InternalsVisibleTo("SitkaP1.Core.Tests")` exists (`src/Core/AnnualEngine.cs:3`). No attribute change is needed.

If owner ruling DR-02 chooses QMD instead, replace the `AverageDbhCm` line with √(Σ DBH² / LivingCount) and rename the player label. Nothing else changes.

### 2.2 `src/Ui/MultiApi.View.cs` (edit)

- Add a trailing property `WoodlandStandSummary? WoodlandSummary` to `MultiProjectedSessionViewDto` (`:1129`). Fill it where the DTO is built (`:360`) from the **session root** (all areas), not from the visible-lane slice. JSON name: `woodlandSummary`.
- Add a trailing `string? DisplayLabel` to `MultiProjectedAreaViewDto` (`:1124`). Value: `"Rack " + (index + 1)` for Forest Maker woodlands, using the engine area order, and `null` for built-in MA-1 / MA-1-MIXED. Apply the same to the stand overview area DTO if the ≥3-rack overview exposes labels. Implementer: locate it with `grep -n 'Label' MultiApi.Stand.cs MultiApi.View.cs`.
- Both properties are additive and serialised only into the view response. Save, manifest and history encoders are not touched.
- Payload cost is tens of bytes, far inside `MultiViewBudget` (`src/Ui/MultiViewBudget.cs`).
- If the compact lane payload path (`expandCompactLanePayload` in `api.js`) rebuilds the view, confirm `woodlandSummary` passes through unchanged.

### 2.3 Registration (edit)

- `src/Ui/SitkaP1.Ui.csproj`: add nine lines in the existing alphabetical style, for example `<EmbeddedResource Include="multi/tutorial/lessons/01-reading-releasing.js" LogicalName="SitkaP1.Ui.multi.tutorial.lessons.01-reading-releasing.js" />`.
- `src/Ui/MultiRoutes.cs`: add nine tuples beside `:67-83`, for example `("multi/tutorial/runner.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.tutorial.runner.js"))`.

## 3. Browser modules

### 3.1 Lesson data shape (`lessons/*.js`)

```text
export const LESSON = Object.freeze({
  lessonId: '01-reading-releasing', schemaVersion: 1, availability: 'available',
  title, blurb, intro,                         // verbatim owner copy (spec §5.5.1)
  starter: Object.freeze({ widthM: 40, lengthM: 40, laneCount: 2, startAgeYears: 25, stemsPerHa: 1800,
                           seed: 20261130, speciesMix: 'PureSitka', oakPercent: 0, beechPercent: 0,
                           economyEnabled: true, siteMoisture: <as existing dialog default>, jayAcornDispersal: false,
                           stormModel: 0, standingDeadwood: false }),
  simplify: Object.freeze({ chapter: 1 }),     // runner maps to the R12 keep-set via a data attribute
  steps: Object.freeze([ Object.freeze({ id: 'observe', kind: 'read', prompt, note, how, why, explainId, spotlight }), … ]),
});
```

- The export name is the same in every lesson module (`LESSON`). `curriculum.js` imports them under aliases on single lines, for example `import { LESSON as LESSON_01 } from './lessons/01-reading-releasing.js';`.
- Before writing any `import … as …` line, check it against the gate regex `^import\s+\{[^}]+\}\s+from\s+'([^']+)';$` (it matches). If the reviewer prefers, use distinct export names instead (`LESSON_01_READING_RELEASING`, …). Either is acceptable.
- Outline stubs: `availability: 'outline'`, `steps: []` and a short honest `outline` string. No invented ecological content (titles only, as given by the file names). The stub text says the chapter is planned.

### 3.2 `checks.js`

```text
export const CHECKS = Object.freeze({ woodlandIsStarter, cropTreeCountIncreased, cropTreeCountAtLeast,
  competitionShownForCropTree, pendingFellPresent, quoteShown, planApproved, fellExecutedSinceBaseline,
  yearReachedReviewTarget, yearAdvancedSinceBaseline });
export function evaluateCheck(spec, snapshot, baseline)  // spec = {id, params} | {all: [spec…]}; unknown/malformed → false
export function captureBaseline(spec, snapshot)          // copies engine values verbatim (workRevision, year, cropTreeCount,
                                                         // reviewPreview.suggestedTargetYear); no arithmetic
```

- `snapshot` is a read-only object the runner builds from store state:
  - `view`, `view.woodlandSummary`, `competition`, `reviewPreview`, `economyEnabled`;
  - the quote-seen flag (U-09);
  - `recipe` (server echo).
- Every function is pure. No network calls, DOM access or writes.
- `fellExecutedSinceBaseline`: `view.source.workRevision > baseline.workRevision` AND `view.events` contains a Fell event whose year ≥ `baseline.year`. Use only the fields the event record exposes (implementer confirms names against `MultiAreaWorkEvent`).

### 3.3 `persistence.js`

- `load()`:
  1. `try { JSON.parse(localStorage.getItem(KEY)) }`;
  2. validate the shape (`schemaVersion === 1`, plain objects and arrays of strings);
  3. on any error or mismatch, return a fresh empty state and set an in-memory flag `storageAvailable` accordingly.
- `save(state)`: `try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* in-memory only */ }`.
- `markStepComplete(lessonId, stepId)` is **append-only**. Nothing removes completed ids except `reset()`.
- `reset()`: `localStorage.removeItem(KEY)` inside try/catch, then a fresh in-memory state.
- Key constant: `export const STORAGE_KEY = 'ccf.multi.tutorial.v1';`. No other storage key is used anywhere.

### 3.4 `curriculum.js`

- `LESSONS`: an ordered frozen array, in this order: controls, 01, 02, 03, 04. Startable first, then outlines. Owner may reorder.
- `CHROME`: every tutorial UI string that is not lesson copy, for example:
  - opening modal option labels (verbatim from spec §5.2);
  - "Show me how", "Why does this matter?", "Continue", "Show all controls", "Simplify again";
  - "Reset Tutorial Progress" and its confirm text;
  - "This step cannot be checked right now";
  - the Then vs. Now headings;
  - the outline wording.
- `renderCurriculumMenu(container, progress, handlers)`: pure DOM via `dom.js` `el()`.

### 3.5 `runner.js`

- `initTutorial(deps)`: called once by `main.js` after bootstrap. It loads persistence, wires the Learn tab, opening modal, **Show all controls** and the Reset confirm, and opens the modal if `opening === null`.
- `tutorialAfterRender(state)`: called at the **end** of `main.js` `renderAll()`. It:
  1. builds the snapshot;
  2. if `sessionId` changed, re-captures the active step baseline (no completion);
  3. evaluates the active step;
  4. on pass, appends completion, advances `activeStepId`, captures the next baseline, updates the prompt line and the Learn tab news indicator;
  5. renders the step card, Then vs. Now, the spotlight class and the simplify attribute.

  It never calls `showPane`, except inside the **Show me how** handler.
- `tutorialEscape()`: returns `true` and hides the spotlight if one is shown. `main.js` calls it at the new precedence slot (spec R14).
- Ring rule: after evaluating, the runner sets `state.tutorialRingWhileSelecting` to `true` only when the active step's lesson data has `ringWhileSelecting: true` (Chapter 1: `crop`, `wave1`, `wave2`, `wave3`; controls: `crop-and-competitors`). Otherwise it is `false`.
- Starter creation: calls a new exported function in `dialogs/woodland.js` (§3.6). It never posts `woodland/new` itself.

### 3.6 Existing modules (edits)

| File | Change |
|---|---|
| `multi/multi.html` | Learn tab button and `#pane-learn`. Prompt `<p id="tutorial-prompt" class="tutorial-prompt" role="status" hidden>` inside `.notice`. Opening `<dialog id="tutorial-opening">` with three buttons. Header chip `<p class="stand-chip" id="stand-chip">` after the year chip. Guardrail 7 text edits. Still exactly one `<script>`. |
| `multi/multi.css` | Learn pane, prompt line (one line, `text-overflow: ellipsis`), stand chip, ruler/ring/halo styles (`vector-effect: non-scaling-stroke`, `pointer-events: none`), spotlight class, and the simplify rules under `#workspace[data-tutorial-simplify="1"]` and `body[data-tutorial-simplify="1"]`, each excluding `[aria-pressed="true"]`. Tab bar stays one row at 1280 px (reduce padding before allowing wrap). |
| `multi/main.js` | Import `initTutorial`, `tutorialAfterRender`, `tutorialEscape`. Call them at bootstrap, at the end of `renderAll()`, and in `onKeyDown` after layer 2. Render the stand chip from `view.woodlandSummary` (format only; `–` when absent). Guardrail 7 edits at `:183`, `:214`, `:237-238`. |
| `multi/store.js` | `PANES` gains `'learn'`. `areaName()` / `areaShort()` prefer `displayLabel`. `EXPLANATIONS` wording (Appendix B). |
| `multi/map/renderer-svg.js` | `drawRuler(frame)` in both renderers, appended to a new `<g id="ruler" class="overlay">` outside the area clip. `drawSpacingRing(...)` in `<g id="spacing-ring">`, unclipped, `r = CROP_SPACING_RING_M` (`10`, named teaching display constant with a comment). Optional halo for the `focal-crop` spotlight. Guardrail 7 at `:929`. The renderer does **not** import the tutorial. It sits lower in the order than runner, so the runner sets a boolean on store state (`state.tutorialRingWhileSelecting`, declared in `store.js`) and the renderer reads it. |
| `multi/dialogs/woodland.js` | Export `createStarterWoodland(starter, onDone)`. It reuses the existing create path: same fence, `confirmDiscardUnsaved` flow and discard confirmation UI, same refusal display. |
| `multi/panels/work-plan.js` | `showPane` already validates against `PANES`, so `'learn'` works once added. Guardrail 7 at `:570`. |
| `multi/panels/inspector.js`, `panels/fell-draft.js`, `panels/time-history.js`, `modes/interactive.js`, `api.js`, `commands.js`, `dialogs/execute-confirm.js` | Guardrail 7 display edits only (Appendix B and the audit), keyed by stable codes, never by matching server prose. |

## 4. Escape precedence after the change

1. Native `<dialog open>`, including `#tutorial-opening`.
2. Explanation popover.
3. **Tutorial spotlight** (new): hides it; progress, step and pane are unchanged.
4. Full legend (old layer 3) through adult tree selection (old layer 8), unchanged in order and effect.

## 5. Simplification mechanism

The runner sets `data-tutorial-simplify="1"` on `body` while Chapter 1 is active and `simplifyOverride` is false, and removes it otherwise. CSS hides only the R12 hidden set. Hotkeys keep working. A control that becomes active through a hotkey is never hidden, because of the `[aria-pressed="true"]` exclusion. **Show all controls** sets `simplifyOverride = true` and persists it. **Simplify again** clears it.

## 6. Test plan (spec §5.7)

| Gate | Command (from the run directory, `TMPDIR` outside the repository) | Pass |
|---|---|---|
| SDK | `~/.dotnet/dotnet --version` | `8.0.133` or `8.0.134` |
| Builds | `dotnet build tests/Core.Tests/SitkaP1.Core.Tests.csproj -c Release`; `dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release`; `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 W / 0 E each |
| Core tests | `dotnet run --project tests/Core.Tests -c Release` | all pass; count = baseline + new summary tests |
| Save tests | `dotnet run --project tests/Phase1.Save.Tests -c Release` | all pass; count = baseline |
| Anchors | verify `build/2d-gate/frozen-anchors.json` against the Core log (senescence Part 2 method) | 9/9, 0 drift |
| JS | `node --check` on every new and touched `.js`; `node build/2d-gate/module-graph.mjs` | syntax OK; `MODULE-GRAPH PASS` |
| File boundary | `git diff --name-only 523e2e59..HEAD`; `git rev-parse HEAD:Tools/MultiRackSitkaP1Lab/src/Ui/wwwroot` | ⊆ §8; tree id `dabdbd7f…8378` |
| Edge | `tests/tutorial-part1-ui/run-tutorial-part1-edge.sh <evidence-dir-outside-repo>` | 0 FAIL, both viewports |

### 6.1 Edge groups (each at 1920×1080 and 1280×720, fresh server per group or per viewport)

1. **Opening, controls path and starter.** First load shows `#tutorial-opening` with the three exact labels and no "Beginner"/"Expert". Then:
   - "Start without guidance" starts nothing and the modal stays closed after reload.
   - Reset makes it reappear on the next load.
   - The controls path completes all 6 steps on the default woodland with `sessionId` unchanged.
   - Guide me with unsaved progress shows the discard confirmation; declining leaves the session unchanged.
   - Accepting creates the starter. The engine reports `woodlandSummary.livingCount 288`, 2 areas with `stand.livingCount 144` each, `areaHa ≈ 0.16` (formatted), Year 0 and `economyEnabled true`.
   - Fail-closed probe: the driver evaluates in the page (CDP `Runtime.evaluate`; a dynamic `import()` inside the test page is allowed because the gate scans only repository modules) `import('<base>/multi/tutorial/checks.js')`. It then asserts that `evaluateCheck({id: 'no-such-check'}, snapshot, {})`, `evaluateCheck({}, …)` and `evaluateCheck({id: 'cropTreeCountAtLeast'}, {view: null}, {})` all return `false` without throwing. Nothing test-only is shipped.
2. **Ruler, ring and numbers.**
   - Ruler labels and halfway ticks for Rack 1 and Rack 2, as in R15. Constant on-screen size at Fit and at maximum zoom. Ruler present on a 5-rack preset.
   - Ring present, absent and `r = 10` as in R16. A click through the ring selects the clicked tree.
   - The header chip text equals the formatted `woodlandSummary`. The driver's own oracle from the trees list matches within display rounding.
3. **Chapter 1 loop and layout.** Driven through real controls on the starter:
   - mark a Crop Tree, which captures Then;
   - open the competitors (ranks 1–5 visible);
   - Add, then Work Plan, Quote, Approve, Execute;
   - repeat to wave 1's minimum;
   - Advance to the engine review year, then Then vs. Now (values equal the engine at capture and now, with no delta text);
   - waves 2 and 3, final review, lesson complete.

   At every step:
   - `#side[data-pane]` is unchanged by the transition;
   - a map tree click gives `tree`;
   - `scrollWidth <= innerWidth`;
   - the tab bar is one row;
   - prompt and notice add no height;
   - at 1280×720 the Crop action, ranks 1–5 and Add are in the viewport.

   Also covered:
   - the Escape sequence across dialog, popover, spotlight, legend, History drawer and selection;
   - **Show me how** on every step leaves `workRevision`, year, pending, approved and selection unchanged;
   - simplification visible and hidden sets, and **Show all controls**;
   - reload mid-lesson resumes;
   - Reset clears only `ccf.multi.tutorial.v1`;
   - SHA-256 of every save slot file is unchanged across progress and Reset;
   - a save written mid-lesson loads and continues.
4. **Wording.** DOM text plus `title` / `aria-label` scan on the default and starter views, every pane, the History drawer, the New Woodland dialog and each explanation popover. Zero forbidden strings (spec §5.6) outside DR-05 exemptions, and zero "Lane A/B" on the starter.

## 7. Existing tests touched

Update only **exact-text assertions on replaced live strings**, for example `tests/ui-smoke-multiarea.sh:2324` ("Skip label shows anchored target Yr 4 and GAMEPLAY CALIBRATION") and matching drivers under `tests/*-ui/`.

Keep:

- every assertion on API values (for example `:969` `calibrationNote` contains `GAMEPLAY CALIBRATION`);
- counts and outcomes.

Each edit keeps the same element and exactness. These scripts are edited but **not run** under the diet unless the Manager asks (U-08). The handoff lists every edited assertion.

## 8. Allowed file list (TUT-P1-R27)

New:

- `src/Ui/multi/tutorial/runner.js`
- `src/Ui/multi/tutorial/checks.js`
- `src/Ui/multi/tutorial/curriculum.js`
- `src/Ui/multi/tutorial/persistence.js`
- `src/Ui/multi/tutorial/lessons/01-reading-releasing.js`
- `src/Ui/multi/tutorial/lessons/controls.js`
- `src/Ui/multi/tutorial/lessons/02-next-generation.js`
- `src/Ui/multi/tutorial/lessons/03-timber-habitat.js`
- `src/Ui/multi/tutorial/lessons/04-whole-woodland.js`
- `src/Core/MultiArea/WoodlandStandSummary.cs`
- `tests/Core.Tests/WoodlandSummaryTests.cs`
- `tests/tutorial-part1-ui/run-tutorial-part1-edge.sh`
- `tests/tutorial-part1-ui/drive-tutorial-part1.mjs`
- `Docs/Handoffs/MultiRack-Simulation-20261116/tutorial-part1/IMPLEMENTATION-HANDOFF-PART1.md`

Edited:

- `src/Ui/SitkaP1.Ui.csproj`, `src/Ui/MultiRoutes.cs`, `src/Ui/MultiApi.View.cs` (and `src/Ui/MultiApi.Stand.cs` only if the overview needs `displayLabel`)
- `src/Ui/multi/multi.html`, `multi.css`, `main.js`, `store.js`, `api.js`, `commands.js`
- `src/Ui/multi/map/renderer-svg.js`
- `src/Ui/multi/dialogs/woodland.js`, `dialogs/execute-confirm.js`
- `src/Ui/multi/panels/inspector.js`, `fell-draft.js`, `work-plan.js`, `time-history.js`
- `src/Ui/multi/modes/interactive.js`
- `tests/Core.Tests/Program.cs` (one `WoodlandSummaryTests.Register();` line)
- Exact-text assertion lines only in `tests/ui-smoke-multiarea.sh` and `tests/*-ui/drive-*.mjs`

Anything else is out of bounds, so stop and report.

## 9. Risks

| Risk | Mitigation |
|---|---|
| A seventh tab wraps the tab bar at 1280 px and breaks the fold | Tighten tab padding and font first. Stop condition 4 if impossible. |
| Money On blocks three executed thinnings | Measure in group 3. Stop condition 3. No economy edits. |
| Exact-text drift in suites outside the diet | List them for the integrator (U-08). Never loosen gameplay assertions. |
| `displayLabel` missing on some area-naming path, leaving a stray "Lane A" | Group 4 scan on the starter. Record residuals. |
| `localStorage` blocked in an Edge profile | `persistence.js` falls back to memory. Group 3 includes a forced-throw probe through a test hook in the driver (stubbing `Storage.prototype.setItem` in the page). |
