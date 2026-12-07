# TASK PACKET — Playtest Fixes: Work Plan Layout, History Docking, Guidance & Sapling Selection

TASK PACKET
PROJECT: CCF (`https://github.com/jermur788/CCF.git`)
MANAGER: user/product owner (direct instruction 2026-12-07); coordinator DeepSeek V4.1 Flash (coordination only)
TASK ID: `multi-2d-playtest-ch1-ch2-fixes-v1`
BASE: `accd5013a9843360e8aaf92f67d95966102d856b` (= `origin/integration/2d-sim`, verified 2026-12-07)
PROTECTED (do not touch): `origin/main` = `bdeb6a324acaf4129c10fb0846faac8b64974360`
WORKTREE (your working directory, already checked out): `/media/jer/Files/CCF-2d-worktrees/playtest-ch1-ch2-fixes-20261207`
BRANCH: `feat/multi-2d-playtest-ch1-ch2-fixes-v1`
ROLE: Primary implementation. You are the only writer on this branch.
TASK CLASS: PACKET ONLY (bounded UI/layout/guidance/interaction repairs inside the 2D Stand Map UI)
SPEC: none. This packet plus the current source is the instruction. Do not edit `specs/**` or `Docs/Project/**`.

ROUTE AMENDMENT (2026-12-07, owner-approved): the packet originally assigned implementation to Claude Opus 5.5. That route
failed twice at the provider (`Claude API unknown.`, `executedModel` null, no work produced). The product owner then
authorised **Codex GPT-6.2 Sol at medium reasoning effort** as the implementation writer and kept **Gemini 4 Neon** as the
independent reviewer. Everything else in this packet — fence, requirements, tests, gates, deliverables, stop conditions —
is unchanged. You are the only writer on this branch.

Your shell may start in a different directory. Before any command run
`cd /media/jer/Files/CCF-2d-worktrees/playtest-ch1-ch2-fixes-20261207` (or use `git -C`/absolute paths).
**Never write in `/media/jer/Files/CCF-Primary`** (the coordination anchor) or in any other worktree.

## GOAL

Repair six playtest findings across the Work Plan panel, the tutorial card/History drawer stacking, the step
highlight cues, the light-threshold guidance and planted-sapling inspection.

## ABSOLUTE FILE FENCE

Allowed to write (nothing else):

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/**`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/**`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/modes/**`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/**`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js`
- `Tools/MultiRackSitkaP1Lab/tests/**`
- `Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ch1-ch2-fixes/**`

FORBIDDEN — do not create, edit, delete or reformat:

- `Tools/MultiRackSitkaP1Lab/src/Core/**` (immutable forestry engine)
- `Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj`, `src/Ui/MultiRoutes.cs`, `src/Ui/wwwroot/**`, `index.html`/`app.css`/`app.js`
- `Assets/**`, `Packages/**`, `ProjectSettings/**`, `specs/**`, `Docs/Project/**`
- `origin/main` (never commit, merge, rebase onto or push to it), `.p0ref/**` (pinned binary reference, read only)
- any other worktree, and the coordination anchor `/media/jer/Files/CCF-Primary`

Read-only inspection of forbidden files is expected and encouraged.

### Hard structural constraint

`Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` must still report **39 modules, acyclic, 1 module script tag**.
The UI assembly embeds every module by explicit path in `SitkaP1.Ui.csproj`, which you may not edit, so **do not add,
rename, move or delete any `.js`/`.html`/`.css` asset under `src/Ui/multi/`**. Edit existing files only. New files are
allowed only under `tests/**` and the handoff folder.

## VERIFIED FACTS AT THIS BASE (use these; the dispatch wording was approximate)

- The base is green: `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` = 0 warnings / 0 errors; module-graph = 39
  modules, 1 script tag; `tests/intro-three-page` 128/0; `tests/tutorial-planting/chapter2.test.mjs` 52 assertions PASS;
  `tests/encyclopedia` 29/0; `tests/theme` 27/0. `.p0ref` was rebuilt by `build/build-p0-core-ref.sh` and is exactly
  `sha256 9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`; it is git-ignored and must not change.
- Control ids actually present (the dispatch names differ):
  - Inspect Cell tool button = **`#mode-cell`** (`data-map-mode="cell"`), in `#tools-rail`. There is no `#tool-inspect-cell`.
  - Overlays button = **`#overlays-toggle`**; popover = **`#overlays-panel`**; habitat toggle row = **`#cand-habitat-toggle`**
    (`Show Habitat Candidates`); crop toggle = `#cand-crop-toggle`.
  - Tutorial card = **`#tutorial-dock`** inside `.map-overlay.ov-left` (z-index 5), rendered by `tutorial/runner.js`
    into `#learn-step`. History drawer = `#history-drawer` (fixed, z-index 40) with `#history-backdrop` (z-index 39).
  - Work Plan summary = `<dl id="plan-metrics" aria-label="Work Plan summary">`, filled by `renderPlanMetrics()` in
    `panels/work-plan.js`. Pending list = `#pending-box` > `#pending-total` + `#pending-areas`. At the base the summary
    sits **after** the pending/approved blocks in `multi.html` (~lines 1069-1086).
- Step highlight system (two layers, both must be used correctly):
  1. `step.spotlight` in a lesson module, applied by `applySpotlight()` in `tutorial/runner.js`
     (`lens:<id>`, `workplan`, `overlays`, `focal-crop`). Chapter 1 step 7 is step id **`habitat`** and currently has
     `showMe: { pane: 'tree' }` but **no `spotlight`**.
  2. The "Next" cue map **`NEXT_ACTION_BY_STEP`** in `main.js` (keyed by step id, `refreshNextAction()` re-runs on render).
     It has no `habitat` and no Chapter 2 keys today.
- Chapter 2 step ids: `regen-lens` (1), **`inspect-gap` (2)**, `choose-planting` (3), `review-plant-plan` (4),
  `advance-regen` (5), `inspect-young-trees` (6), `chapter2-complete` (7).
- Chapter 1 step ids in order: `camera`, `observe`, `trees`, `crop`, `competitors`, `mark`, **`habitat` (7 = Step 7)**,
  `wave1`, `execute1`, `advance1`, `historyOpen`, **`growthResponse` (12 = Step 12)**, `historyFinale`.
- Light tiers are engine facts in `store.js`: `LIGHT_WORDS = [[0.1,'Very shaded'],[0.35,'Low'],[0.65,'Moderate'],[Infinity,'Bright']]`,
  i.e. `<0.10` Very shaded, `0.10–<0.35` Low, `0.35–<0.65` Moderate, `≥0.65` Bright. `lightIndexText()` is in `dom.js`.
  The cell inspector is rendered by `renderCellInspector()` in `modes/interactive.js` (~lines 193-244) into `#cell-panel`
  (`#cell-summary`, `#cell-cohorts`, `#cell-facts`, `#cell-caveat`).
- Planted-sapling inspection **already works in the 2D map**: `map/renderer-svg.js buildPlantedNodes()` emits
  `g.planted-pj[data-juvenile-id]` with a `circle.pj-hit`; `multi.css` gives `.planted-layer .planted-pj {pointer-events: all}`
  and `.pj-hit {pointer-events: fill}`; a pick emits `JUVENILE_PICK`, `main.js chooseJuvenile()` sets `state.selectedJuvenile`
  and `modes/interactive.js renderJuvenileInspector()` fills `#pj-*` (species, height, age, planting year, browse, shelter).
- Root cause of "4–5-year-old planted saplings cannot be selected" (verified by reading the code):
  - `map/view25d/adapter.js hitTestClientPoint()` raycasts **only** `pickableTreeMeshes`, then `pickableGroundMeshes`.
    There is no sapling/shelter picking in the 2.5D Stand view at all, so every click on a planted sapling becomes a
    ground click. (`geometry.js` does draw planted saplings and shelters.)
  - The 2D hit circle is `r = max(0.45, 0.6 * max(0.75, 18 * mpp))` **map metres**, so at zoomed-out mpp values the click
    target shrinks far below the required 12–16 CSS px.
  - A sapling that has been promoted (`promotedTreeId`) or has died stays selectable in 2D via `chooseJuvenile()`, so keep
    that path working; do not "fix" it by hiding non-living juveniles.

## REQUIREMENTS (all must be implemented and evidenced)

### 2.1 Work Plan layout & summary positioning
- In `panels/work-plan.js` + `multi.html` + `multi.css`: put the quote/impact summary at the **very top** of the Work Plan
  panel body — total stems felled, estimated timber volume, basal area before → after (which already carries the
  percentage reduction in `basalAreaChange()`), and the contractor cost / income / net metrics.
- Move the long itemised pending-order list **below** the summary and wrap it in a collapsible container:
  `<details class="work-plan-orders-collapse"><summary>Pending Tree Orders (X)</summary>…</details>`, collapsed by default
  (no `open` attribute) so the impact numbers are visible without scrolling. Keep `#pending-box`, `#pending-total`,
  `#pending-areas`, `#approved-box`, `#approved-areas`, `#plan-metrics` ids and `aria-label`s intact (tests and JS use them).
  The summary count must stay live from `renderPlan()` (all pending kinds, not just Fell). Preserve the user's
  open/closed choice across re-renders, and keep Approve/Execute in the fixed footer working unchanged.
- Style the collapsed summary so it reads as an interactive row (keyboard focus ring, cursor, count visible) and does not
  hide the summary metrics at narrow panel widths.

### 2.2 History drawer & tutorial card stacking
- With `#history-drawer` open (and `#history-backdrop` shown), the running tutorial card must stay visible, readable and
  usable. Raise the tutorial card's stacking context above the drawer/backdrop for that state (for example a scoped rule
  on `.map-overlay.ov-left`/`#tutorial-dock` keyed on `body:has(#history-drawer:not([hidden]))`, or equivalent JS-driven
  state) and, where the drawer would cover it (narrow widths / full-width drawer), compact the card so it docks cleanly
  beside the drawer instead of overlapping the drawer's tables/charts.
- Do not introduce a global z-index jump that puts other map pills, popovers, dialogs or the start menu behind the drawer;
  the change must be scoped to the tutorial card and must not block the drawer's own controls.
- Must hold for Chapter 1 Step 12 (`growthResponse`), which teaches reading History while the card is up.

### 2.3 Step highlights & UI guidance cues
- **Chapter 1 Step 7 (`habitat`)**: give the Overlays button `#overlays-toggle` the active tutorial highlight (add
  `spotlight: 'overlays'` to the step, which `applySpotlight()` already supports), and when the Overlays popover
  (`#overlays-panel`) opens, move the active cue to the **Show Habitat Candidates** row (`#cand-habitat-toggle`).
  Use the existing `NEXT_ACTION_BY_STEP`/`next-action` machinery so there is exactly one cue at a time and the cue
  follows the popover state (re-run `refreshNextAction()` when the popover toggles).
- **Chapter 2 Inspect Cell tool**: once the Regeneration lens is active and a ground overlay (Light Guide or Undergrowth)
  is selected, highlight `#mode-cell` in the left tools rail. Before that, cue the next control in the same helper
  (Regeneration lens button while the lens is not active, Overlays button while the overlay is still off). Add a
  `NEXT_ACTION_BY_STEP` entry for `inspect-gap` (and any other Chapter 2 step that needs it) without breaking Chapter 1.
- **Chapter 2 Step 2 (`inspect-gap`) coaching tip** — add this sentence to the step guidance (note or new tip slot that
  `runner.js` renders; do not invent a new module):
  > "Tip: If candidate rings clutter your view of the forest floor, open Overlays and turn off Show Crop Candidates to read ground brightness clearly."

### 2.4 Canopy-gap guidance & light-threshold clarity
- In `tutorial/lessons/02-next-generation.js` `inspect-gap` (and, if it reads better, `choose-planting`), explain
  explicitly that reaching **Moderate** forest-floor light normally requires a **true canopy gap** — thinning **2–4
  adjacent crowns** — not felling one isolated tree, and that the gap may need more crowns felled if it still reads Low.
- State the species light requirements with the engine's own tiers and numeric Light Index ranges:
  - European beech: shade-tolerant; establishes and thrives in **Low to Moderate** light (Light Index **≥ 0.20–0.40**).
  - Sessile oak: light-demanding broadleaf; needs **Moderate to Bright** light (Light Index **≥ 0.40–0.60+**).
  Present these as teaching guidance consistent with the engine's 0.0–1.0 simulated Light Index; do not claim the engine
  enforces a species threshold and do not invent one.
- In the cell inspector (`modes/interactive.js`, `renderCellInspector`), add one short line that maps the displayed
  0.0–1.0 Light Index to the words the UI actually uses: `< 0.10 Very shaded · 0.10–< 0.35 Low · 0.35–< 0.65 Moderate ·
  ≥ 0.65 Bright`, and says the value is simulated. Keep it terse and don't displace the existing facts/caveat.
- Keep every ecological statement inside what the engine models. Flag anything not modelled instead of asserting it.

### 2.5 Planted young sapling selection & inspection
- Fix the real 2.5D defect: in `map/view25d/adapter.js`, make a planted sapling selectable in Select Tree mode and emit
  the existing `JUVENILE_PICK` intent with the sapling's `areaId` + `juvenileId`. Prefer a screen-space proximity pick
  over the frame's planted saplings (nearest within a **12–16 CSS px** radius, nearest-to-camera wins when in doubt) so
  small stem/shelter markers are clickable without building new meshes. Do not break tree picking (trees keep priority
  when a tree is under the cursor) and do not change cell/plant/spot placement behaviour.
- In the 2D renderer, guarantee an equivalent minimum hit target: the `pj-hit` circle must reach at least 12–16 CSS px at
  normal zoom levels (compute from the current px-per-map-unit scale rather than dropping the existing metre-based
  fallback). Keep the visual symbol size unchanged.
- Verify the end-to-end path: click → `JUVENILE_PICK` → `chooseJuvenile()` → `#pj-*` inspector shows species, height,
  age, planting year, browse record and shelter state; and it still works for browsed, sheltered, expired-shelter,
  promoted and dead juveniles. If the sapling's data genuinely is absent from the selected area's planted collection,
  fix the lookup (do not add a parallel store).

### 2.6 Chapter 2 whole-woodland review check (silvicultural truth)
- In `02-next-generation.js` Step 6 (`inspect-young-trees`) or Step 7 (`chapter2-complete`), add this forester's field
  note:
  > "Advancing time allowed your saplings to take root, but a review cycle belongs to the whole woodland. In practice, this is when a forester checks whether overstorey Crop Trees have closed their crowns and need another light release to keep both their timber growing and light feeding the young broadleaves below."
- The step must also prompt the player to switch briefly to the **Trees** lens and inspect an original Crop Tree's crown,
  reinforcing that overstorey management and understorey regeneration happen in the same review cycle. Keep the step's
  existing sapling-inspection purpose primary (its `showMe` already targets `mode-tree` under the Regeneration lens);
  add the Trees-lens check as a second beat in `note`/`how`, not by retargeting the step away from the sapling.

## TESTS YOU MUST ADD (under `tests/**`)

Add one static contract test, e.g. `Tools/MultiRackSitkaP1Lab/tests/playtest-ch1-ch2-fixes/fixes.test.mjs`, that reads
the source files and asserts every item above with concrete evidence:

1. In `multi.html`, `#plan-metrics` (and its heading/aria-label) appears **before** `#pending-box`, and `#pending-box` sits
   inside `details.work-plan-orders-collapse` whose `<summary>` names the pending count.
2. `multi.css` contains the scoped tutorial-card-above-History rule and the 12–16 px hit-target rule/derivation.
3. `01-reading-releasing.js` step `habitat` has `spotlight: 'overlays'`; `main.js` maps `habitat` to `#cand-habitat-toggle`
   when `#overlays-panel` is open and to `#overlays-toggle` otherwise; `inspect-gap` maps to `#mode-cell` once the
   Regeneration lens and a ground overlay are active.
4. `02-next-generation.js` contains the crop-halo tip, the 2–4 adjacent-crown canopy-gap guidance, the beech/oak light
   tiers with their numeric ranges, and the whole-woodland field note, with the species guidance tied to the engine's
   Very shaded/Low/Moderate/Bright thresholds.
5. `map/view25d/adapter.js` emits `JUVENILE_PICK` with a 12–16 px proximity radius in Select Tree mode, and
   `map/renderer-svg.js` derives a minimum screen-space hit radius for `pj-hit`.
6. `modes/interactive.js` cell inspector states the 0.0–1.0 → Very shaded/Low/Moderate/Bright mapping.

Also extend the existing gate test `tests/tutorial-planting/chapter2.test.mjs` if any of its assertions are affected by
the Chapter 2 copy changes; all its existing assertions must still pass (do not weaken one to make a new string fit).

## GATES (all must pass before you commit; run from the worktree)

```bash
cd /media/jer/Files/CCF-2d-worktrees/playtest-ch1-ch2-fixes-20261207
dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release            # expect 0 warnings, 0 errors
node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs                          # expect 39 modules, acyclic, 1 script tag
node Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs          # expect 128 checks, 0 failed
node Tools/MultiRackSitkaP1Lab/tests/tutorial-planting/chapter2.test.mjs                # expect PASS (>=52 assertions)
node Tools/MultiRackSitkaP1Lab/tests/encyclopedia/encyclopedia.test.mjs                # expect 29 checks, 0 failed
node Tools/MultiRackSitkaP1Lab/tests/theme/theme.test.mjs                              # expect 27 checks, 0 failed
node Tools/MultiRackSitkaP1Lab/tests/playtest-ch1-ch2-fixes/fixes.test.mjs             # your new test, expect PASS
git diff --check                                                                       # expect clean
sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll                           # must stay 9a99f78131a3...
git diff --name-only accd5013a9843360e8aaf92f67d95966102d856b..HEAD                    # must stay inside the fence
```

Skip browser screenshot matrices, the legacy Edge suites, `Core.Tests`, `selftest.sh` and Unity. Do not start a server
and do not touch the protected ports `:33767`, `:43649`, `:46593`.

## DELIVERABLES

1. The code/test changes, committed on `feat/multi-2d-playtest-ch1-ch2-fixes-v1` in logical commits (Conventional
   Commits, imperative subject), **not pushed**.
2. `Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ch1-ch2-fixes/BUILDER-RESULT.md` containing:
   - candidate commit SHA(s) and `git log --oneline base..HEAD`;
   - the full `git diff --name-only base..HEAD` list with a fence PASS/FAIL;
   - the exact command output tail for every gate above (W/E counts, check counts, PASS lines);
   - a requirement → evidence table for 2.1–2.6 naming file:line for each change;
   - root-cause statement for 2.5 (what actually blocked sapling selection) and what you changed;
   - deviations from this packet's wording with your reason, and anything you could not verify directly
     (mark `NOT TESTED`, never claim it).
3. Do not write a review verdict, do not merge, do not push, do not touch `origin/main`.

## STOP CONDITIONS

Stop and report instead of improvising if: a requirement needs a file outside the fence; a change would alter module
count, the embedded-resource list or a Core/engine behaviour; an existing gate assertion conflicts with the required copy;
or the 2.5D pick fix cannot be made without new meshes/assets. Report the blocker with evidence rather than widening scope.
