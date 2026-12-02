# CCF-2D-SCREENPOLISH-20261201 — MultiRack 2D `/multi` screen & layout polish: implementation handoff

**Status:** implemented and pushed on the feature branch only. Not merged, not reviewed, not integrated. Unity was not involved.

## Identity

| Field | Value |
|---|---|
| Requested target | `claudeAgent` / `claude-opus-5-5`, effort `high` |
| Selected | Claude Opus 5.5 (sole implementation writer, D-091 single-writer lane) |
| Executed model (as observable from inside the session) | Claude Opus 5.5, model ID `claude-opus-5-5` (from the session's own system context) |
| Executed effort | **Not observable from inside the session.** I cannot confirm which effort level actually ran. |
| Commit author | `Claude Opus 5.5 <noreply@anthropic.com>` |

## Lineage

| Item | Value |
|---|---|
| Worktree | `/media/jer/ZX20/ccf-2d-lanes/CCF-Multi-2D-ScreenPolish-20261201` |
| Branch | `feat/multi-2d-screen-polish-blankstart-20261201-v1` |
| Base (pinned) | `91ea2a666d112c2e9a568bbe40f6dc9aafcebf56` (origin/integration/2d-sim at dispatch) |
| Code HEAD the evidence was run on | `67b2303c6ffb37c33408e8514f9f2fd56c8990ce` |
| Feature HEAD | the commit that adds this file (its parent is `67b2303c`); the final report gives the full SHA |

Commits (oldest first):

1. `56e05607` feat(multi-2d): blank start, pinned tutorial step, layout tidy-ups
2. `67b2303c` test(multi-2d): screen-polish headless-Chromium suite and Linux runners
3. (this file) docs(handoff): screen-polish implementation handoff

## Changed files (`git diff --name-only 91ea2a66..HEAD`)

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css` (no trailing LF, as before)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html` (still exactly one `<script>`; no trailing LF, as before)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js`
- `Tools/MultiRackSitkaP1Lab/tests/screen-polish-ui/drive-screen-polish.mjs` (new)
- `Tools/MultiRackSitkaP1Lab/tests/screen-polish-ui/run-screen-polish.sh` (new)
- `Tools/MultiRackSitkaP1Lab/tests/screen-polish-ui/run-fullscreen-regression-linux.sh` (new)
- `Docs/Handoffs/MultiRack-Simulation-20261201/screen-polish/IMPLEMENTATION-HANDOFF.md` (this file)

`panels/inspector.js` was writable but did not need to change. Zero edits under `src/Ui/multi/tutorial/**`, `src/Ui/multi/map/**`,
`src/Core/**`, `src/Ui/wwwroot/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `fixtures/**`, the frozen anchors or the roadmap.

## Requirement → implementation

Presentation only (D-020): no forestry or financial arithmetic was added. The `MapFrame` shape, the 9-method `MapRenderer`
contract and every `mapRenderer.*` call site in `main.js` are unchanged (same 20 calls by method as at base), and
`renderer-svg.js` was not touched (zero `store` coupling preserved; `directHelperCount` stays 0 because no call site changed).

### R1 Blank start with zero default-stand flash

- `multi.html`: `#workspace` carries `data-blank-start="true"` in the static HTML, so the blank state holds from the first paint,
  before any script runs. A new `#blank-start-prompt` holds exactly "Create a new woodland, load a save, or open Learn to begin".
- `multi.css`: while `data-blank-start` is present, the map SVG is `visibility: hidden` and the status pill, lenses, tools, legend,
  navigation, mini-map, History and ⋯ buttons, inspector toggle and woodland panes are not shown. New, Saves and Learn stay. The
  right-hand column appears only for Learn or a running lesson (step card plus its "Create starter woodland" button).
- `store.js`: new `state.woodlandChosen` (false at start). `resetSessionUiState()` — called only on a successful New woodland
  (dialog or tutorial starter) or Load — sets it true.
- `main.js`: `renderAll()` returns early into `renderBlankStart()` while no woodland is chosen. That path only sets the blank
  attribute, the page title and runs the tutorial (which opens the opening dialog). It never builds a `MapFrame` from the start-up
  woodland and never calls `mapRenderer.render` for it. The resize reframe, map intents and map hotkeys are ignored while blank.
  Starting a lesson that has no starter woodland of its own ("Just show me the controls", or such a lesson from the Learn menu) is
  treated as an explicit choice and reveals the open woodland; a lesson with a starter waits for its starter woodland.
- Resume rule (see Deviations): a session that already has a Forest Maker recipe, unsaved progress or an advanced year is drawn.

### R2 Always-visible active tutorial instructions

- `multi.html`: `#learn-step` (the runner's mount point, same ID) moved out of `#pane-learn` into a new `#tutorial-dock` that sits
  in `#side` between the tab row and the panes. `showPane()` swaps only the panes, so the presenter's target never disappears.
- `multi.css`: the dock is in normal flow above the panes (`flex: 0 0 auto`, `max-height: min(42vh, 24rem)`, own scroll), so it can
  never cover the map or the Tree / Work Plan controls. It is shown while a lesson runs and always on the Learn pane.
- `main.js` `syncTutorialDock()` (after every `tutorialAfterRender`): sets `data-tutorial-active` from what the runner rendered
  (idle card → false) and calls `expandInspector()` whenever a new step key appears, so a collapsed inspector re-opens when a step
  starts. The runner's own "Pause this lesson" makes the card idle, so the explicit hide still wins (verified: it stays hidden
  after a later tree click). The presenter decides content; nothing under `tutorial/**` changed.
- `multi.css`: the floating step prompt (`#tutorial-prompt`) was squashed to a sliver by its old row-flex basis (`flex: 2 1 0`)
  inside the column-flex overlay; `flex: none` restores the full wrapped prompt. (Pre-existing defect, seen in my first screenshot.)

### R3 Tidy-ups

1. **Stray "null".** Root cause, both outside this lane's fence: `tutorial/runner.js` `renderThenNow()` calls
   `box.replaceChildren(heading, table, caution)` with `caution === null` when the session is unchanged, and
   `dialogs/woodland.js` passes `preview.siteLabel ? … : null` to `replaceChildren`. The DOM turns a `null` argument into a
   literal "null" text node (visible in Learn → Then vs. Now after the Crop Tree is marked). Contained in `main.js`
   `watchNullText()`: a `MutationObserver` on `#learn-step`, `#learn-then-now` and `#woodland-preview` removes any text node that
   is exactly `null` as soon as it is added (before the next paint). A mutant run with the observer disabled failed G3 with
   2 "null" nodes on the Learn pane (1 visible in `learn-then-now`) and 1 on the Tree pane. **Recommended follow-up for the
   owners of those files:** filter null children at source (e.g. `.filter(Boolean)` before `replaceChildren`).
2. **1280×720 Money-On pill.** Inside the pill nothing overlapped before, but the pill (724 px) ran into the top-left
   New / Saves / History / Learn row (measured overlap with History). `multi.css` `@media (max-width: 1599px)` tightens the
   padding/type of both rows: pill now 609×40 px at x=373, the action row ends left of it, zero overlaps, zero clipping.
3. **Quick-search hint.** `#quick-id` label "Find a tree by its label (press Enter)", placeholder "e.g. R3-215"; the Trees filter
   label "Filter by tree label (Enter selects an exact match)", placeholder "e.g. R3-215"; the empty inspector text now says
   "type a tree label such as R3-215". `work-plan.js` `renderTable()` filter now matches the short label (any case) as well as the
   exact ID, so the hinted format really filters. Zero "MA-" in any of these hints. (Typing a short label in `#quick-id` already
   worked via `treeIdFromLabel`; verified.)

## Verification actually run

Host: native Linux. Browser: `/usr/bin/chromium`, **Chromium 156.0.8078.79** (CDP reports `Chrome/156.0.8078.79`), headless
(`--headless=new`). node **v26.14.0** (native). dotnet SDK 8.0.133.

| Check | Result |
|---|---|
| `dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Debug` | **0 warnings, 0 errors** |
| `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | **PASS**: 26 modules, acyclic, all reachable, 1 module script tag |
| LF-only / no BOM / no CR in changed `src/Ui/multi/` files | checked: 0 CR, no BOM; EOF conventions unchanged |
| Fence: `git diff --name-only 91ea2a66..HEAD` | only the writable paths above |
| Fence: forbidden paths (`tutorial`, `map`, `Core`, `wwwroot`, `Assets`, `Packages`, `ProjectSettings`, `fixtures`, anchors, roadmap) | **empty** (both with full `Tools/MultiRackSitkaP1Lab/…` paths and with the relative paths as given) |

### `tests/screen-polish-ui/run-screen-polish.sh` (fresh server per viewport) — **6/6 gates PASS**

| Gate | 1920×1080 | 1280×720 |
|---|---|---|
| G1 Blank start | **PASS** — first paint (readyState `loading`): crowns 0, rack parts 0, metrics 0; settle 201 frames: max crowns 0 / rack parts 0 / metrics 0, tree insertions 0; reload 122 frames: all 0; after dismissing the dialog the prompt is shown with the exact text; New / Saves / Learn hit-test true | **PASS** — first paint (readyState `interactive`): 0 / 0 / 0; settle 203 frames: all 0; reload 116 frames: all 0; prompt exact; buttons hit-test true |
| G2 Always-visible tutorial | **PASS** — dock 307×384 at (1607,44) with step text through: start, tree click (R1-125, Tree inspector), Crop Tree marked (step → `mark`), Work Plan, Close Inspection (Learn not reopened), Learn pane; overlap with `#inspect-close #crop-button #insp-id #insp-key #inspector-heading #quick-id #plan-heading` = 0 px²; never over the map; auto-expand: collapsed → step `mark`→`wave1` → inspector `open`, dock OK; Pause hides it and it stays hidden after a tree click | **PASS** — dock 277×302 at (997,44); same sequence and results |
| G3 Tidy-ups | **PASS** — "null" text nodes 0 (Learn pane with Then vs. Now table shown, Tree pane, pre-choice probe); pill 724×46, 6/6 items shown, overlaps 0, clipped 0, touching other overlays 0; quick-search placeholder "e.g. R3-215", MA- hits 0, typed R1-138 selects it; console errors 0, CSP 0, 404/5xx 0 | **PASS** — "null" 0; Money On pill 609×40 at x=373, items year 52 / cash 80 / hours 79 / stand 216 / alert 35 / advance 126 px, overlaps 0, clipped 0, touching other overlays 0; hint OK, MA- 0, typed R1-97 selects it; console 0, CSP 0, 404/5xx 0 |

### Fullscreen regression — unmodified `tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs` via `run-fullscreen-regression-linux.sh`

**16/16 PASS** (G1–G8 at 1920×1080 and 1280×720), plus the driver's extra **M1** (Money On Work Plan/History raw IDs) **PASS**;
driver "OVERALL PASS (0 failed)", exit 0.

### Evidence (outside the repository; capability redacted, checked: no `/s/<64 hex>/` in any file)

`/home/jer/Development/CCF-Multi-2D-ScreenPolish-Evidence-20261201/`

- `/home/jer/Development/CCF-Multi-2D-ScreenPolish-Evidence-20261201/blank-start-1920x1080.png`
- `/home/jer/Development/CCF-Multi-2D-ScreenPolish-Evidence-20261201/tutorial-visible-with-tree-inspector-1920x1080.png`
- `/home/jer/Development/CCF-Multi-2D-ScreenPolish-Evidence-20261201/money-on-pill-1280x720.png`
- also `blank-start-1280x720.png`, `tutorial-visible-with-tree-inspector-1280x720.png`, `money-on-pill-1920x1080.png`
- `run.log`, `screen-polish-summary-1920x1080.json`, `screen-polish-summary-1280x720.json`, `dotnet-build.log`, `module-graph.log`
- `fullscreen-regression/run.log` and its four screenshots

### Reproduce

```bash
cd <worktree>
dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Debug
EDGE=/usr/bin/chromium TMPDIR=/tmp Tools/MultiRackSitkaP1Lab/tests/screen-polish-ui/run-screen-polish.sh <evidence-dir outside repo>
EDGE=/usr/bin/chromium TMPDIR=/tmp Tools/MultiRackSitkaP1Lab/tests/screen-polish-ui/run-fullscreen-regression-linux.sh <evidence-dir outside repo>/fullscreen-regression
```

Manual check in a browser: open `/multi` on a freshly started server → only New / Saves / Learn and the opening dialog, no
woodland drawn; dismiss the dialog → the quiet prompt. Choose "Guide me…" → the starter woodland appears with the step card pinned
at the top of the right column; click trees, mark a Crop Tree, open Work Plan, Close inspection — the card stays.

## Deviations and decisions to note

1. **The start-up read still happens.** The server always boots with its built-in session, and New, Load and the tutorial
   starter all need that session's command fence (`currentFence()` is called in `dialogs/woodland.js` / `dialogs/saves.js`, both
   outside the fence), and the tutorial runner only opens the opening dialog once `state.view` exists. So `/multi` still fetches
   `api/multi/view` at start-up, but nothing from it is composed into a `MapFrame` or drawn. If "nothing fetched" must be taken
   literally, a server/dialog change outside this lane is needed (e.g. a fence-only endpoint).
2. **Resume rule.** A session with a Forest Maker recipe, unsaved progress or an ecological year above 0 is treated as already
   chosen, so reloading the page mid-game shows the woodland instead of hiding unsaved work behind the blank canvas. A pristine
   built-in MA-1 woodland (no recipe, saved or untouched, year 0) shows the blank start again after a reload; nothing is lost.
3. **"Just show me the controls" reveals the open woodland.** That lesson has no starter woodland, so starting it is treated as
   the explicit choice to use the woodland that is open. "Start without guidance" and dismissing the dialog stay blank.
4. **Fullscreen regression needed a pre-seeded session.** `drive-fullscreen-layout.mjs` waits for crowns on its very first load of
   a fresh session — the exact default-stand render R1 removes — and it is outside the fence. I did not modify it.
   `run-fullscreen-regression-linux.sh` makes one explicit same-origin `POST api/multi/woodland/new` (the driver's own preset)
   before launching it; the driver then runs unchanged. The driver should eventually be updated to choose a woodland itself.
5. **"null" is contained, not fixed at source**, because both producers are in forbidden files (details in R3.1).
6. **Inspector collapsed mid-step.** If the player collapses the inspector while a step is running, the card is hidden with the
   column until the next step starts (then it auto-expands); the floating step prompt over the map stays visible meanwhile.
7. **Build reference.** `build/build-p0-core-ref.sh` produced a P0 `SitkaLab.Core.dll` with a different SHA-256 than the pin
   (`dc7d583d…` vs expected `9a99f781…`) on this host, so the UI build refused it. I copied the git-ignored `.p0ref/` files
   read-only from the sibling lane `CCF-Multi-2D-RendererSeamF1F2-20261201` after checking the DLL's SHA-256 equals the pinned
   `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. Nothing tracked changed; the sibling lane was only read.

## Not directly verified

- No independent review has been done (I authored everything; I must not review it).
- Windows Edge / WSL: not available on this host; only headless Chromium 156 on Linux was used. No real-GPU / headed browser.
- Loading a save (Saves → Load) as the explicit choice was not driven by the suite; it goes through the same
  `resetSessionUiState()` path as New, which the guided-tutorial flow did exercise.
- The New Woodland dialog route (New → Create) was exercised only through the tutorial starter, which uses the same dialog code.
- The tutorial suite `tests/tutorial-part1-ui` and other older UI suites were not run (out of scope); they locate `#learn-step` by
  ID, which still exists, but its position moved from inside `#pane-learn` to the dock.
- `selftest.sh`, Unity, Core/save sweeps and `ui-smoke-multiarea.sh` were skipped as instructed.
- Viewports other than 1920×1080 and 1280×720 were not measured.

## Repair 1 (after independent review NEEDS CHANGES, 2026-12-01)

Review: `origin/review/multi-2d-screen-polish-blankstart-20261201-v1:Docs/Handoffs/MultiRack-Simulation-20261201/screen-polish/REVIEW.md`
(on candidate `9856afa3`). Same author (Claude Opus 5.5) as the original candidate, so this repair also needs a non-author
delta review. Source/test commit: `7072b2695c95e945093e2fc563ab459ab20c9a5a`. Base unchanged: `91ea2a66`.

### Finding dispositions

| Finding | Disposition | What changed |
|---|---|---|
| F1 (blocking, R3 literal "null") | **Fixed** | `panels/inspector.js`: the windthrow salvage note is passed only when present (Money On + not approved used to pass `null`). `main.js` `NULL_TEXT_CONTAINERS` now also covers `#inspection-tree` (`dialogs/woodland-inspection.js`, outside the fence, still passes `null` at source and needs a later fix) and `#salvage-inspector` (safety net). |
| F2 (blocking, R1/R2 Learn → Lesson 1) | **Fixed** | `main.js`: the `#learn-menu` Start/Resume click goes through `startLessonWoodland()`. If the lesson has its own starter woodland and nothing is drawn yet (`!state.woodlandChosen`), it calls the existing `createStarterWoodland(lesson.starter)` from `dialogs/woodland.js` — the same call the runner makes for "Guide me…" — so steps 1–2 read the lesson's real starter woodland. Otherwise it keeps the previous `revealForLesson()` behaviour. No tutorial UI duplicated, no edit under `tutorial/**`. |
| F3 (non-blocking, Learn cannot fold away while blank) | **Fixed (CSS only)** | `multi.css`: while blank, `.inspector-toggle` is shown whenever the right column can show (Learn pane open or a running step card), so Learn collapses back to the empty canvas and re-expands. It stays hidden on the plain blank start. |
| F4 (pre-existing `#add-form` "Add selected to Fell plan" / "Clear" overlap) | **Not changed (out of scope)** | Recorded only; comes from the fullscreen layout lane. |

Correction to the earlier "Tutorial compatibility" text above: before this repair, the runner did **not** show its "Create the
starter woodland" button on Lesson 1 steps 1–2 on a blank start (it only renders it on non-read steps). That claim was wrong;
F2 above replaces it.

**Why F2 satisfies R1 and R2.** R1: nothing is created or drawn until the player clicks Start/Resume on a lesson that has a
starter woodland — an explicit tutorial choice equal to "Guide me…". The fresh load, the reload and dismissing the opening dialog
are untouched (G1 unchanged and passing; G4 also measures zero crowns, rack parts and stand metrics over every frame before the
Start click). R2: the lesson's woodland is drawn while step 1 is shown, so the stand metrics, the Trees lens and the trees the step
text refers to are visible, and the step card stays pinned in the dock (also after a tree click). When a woodland is already open the
tutorial's own behaviour is unchanged (its step-3 "Create the starter woodland" check still applies).

### Test changes (`tests/screen-polish-ui/`)

- **G3 now covers the whole null-child class.** From document start, the probe records every `replaceChildren` / `append` /
  `prepend` call given a `null`/`undefined` child and whether its target sits inside a watched container. G3 fails if any lands
  outside one; if any watched container fails to drop a `null` text node handed to it (2 frames later); or if the salvage box,
  rendered once with Money On / not approved (a test-only windthrown fallen stem under the selected tree, restored straight after),
  gets a `null` child or holds a `"null"` text node when read synchronously — before the observer could tidy it.
- **New learn flow** (`--flow learn`, on its own fresh server session; the runner now runs main + learn per viewport):
  **G5** Learn folds away on the blank start (open Learn → collapse → empty canvas, prompt, 0 crowns → expand);
  **G4** dismiss opening → Learn → Start "Transforming a Small Plantation": blank before the click, then the starter woodland is
  drawn (288 crowns, 2 racks, stand chip, lens bar with Trees), the step card shows step 1 (`observe`) in the dock, and a tree
  click keeps it visible.
- Mutant check: with `main.js` and `panels/inspector.js` reset to `9856afa3` (CSS and tests kept), G3 FAILS at both viewports
  (salvage null children 1 / null inserts 1, safety net 3/5 — `inspection-tree`, `salvage-inspector` not covered) and G4 FAILS at both
  (blank attr still true, 0 crowns, stand chip and lens bar hidden, no tree to click) — exactly F1 and F2. G1, G2 and G5 pass.

### Repair verification (native Linux, headless Chromium 156.0.8078.79, node v26.14.0, SDK 8.0.133)

The evidence runs used a working tree byte-identical to `7072b269` (the runner's log header prints the HEAD at run time,
`9856afa3`, because the repair was committed after the runs).

| Check | Result |
|---|---|
| `./build/build-p0-core-ref.sh` (run inside `Tools/MultiRackSitkaP1Lab`, SDK 8.0.133) | Built natively; SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` = pin. Nothing borrowed this time (the earlier mismatch in deviation 7 came from running outside the `global.json` directory). |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` | 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS — 26 modules, acyclic, all reachable from `main.js`, 1 module script tag |
| `run-screen-polish.sh` 1920×1080 | main 3/3 (G1, G2, G3) + learn 2/2 (G4, G5) = **5/5 PASS** |
| `run-screen-polish.sh` 1280×720 | main 3/3 + learn 2/2 = **5/5 PASS** (10/10 total) |
| `run-fullscreen-regression-linux.sh` (driver unmodified) | **17/17 PASS** (1920×1080 G1–G8 8/8, 1280×720 G1–G8 8/8 + M1), `OVERALL PASS (0 failed)` |
| Fence `git diff 91ea2a66..HEAD` | only writable paths; forbidden-path diff empty |

G3 numbers (both viewports): null text nodes 0; null-child DOM inserts 6, unguarded 0 (all in `woodland-preview`,
`learn-then-now` — the two out-of-fence producers); salvage box shown with its select, null children 0, null inserts 0; safety net
5/5; console errors / CSP / 404-5xx 0.

Evidence (outside the repository, capability tokens redacted, 0 raw tokens):
`/home/jer/Development/CCF-Multi-2D-ScreenPolish-Evidence-20261201/repair/` — `dotnet-build.log`, `module-graph.log`,
`screen-polish/` (run.log, four summaries incl. `-learn`, screenshots incl. new `learn-lesson1-start-<viewport>.png`),
`fullscreen-regression/`. The original evidence files and `orchestration/` / `review/` were not touched. The three original
screenshot kinds were regenerated under `repair/screen-polish/`; only the new Learn screenshot shows a visual change (no change to
the blank start, the guided-tutorial dock or the Money On pill).

### Still not verified after repair 1

- No independent review of this repair yet (same author).
- The salvage box was exercised with a test-only Stage 4 stand-in, not a real windthrow from a storm-model woodland.
- `#inspection-tree`'s null is contained by the safety net only; `dialogs/woodland-inspection.js` (and `tutorial/runner.js`,
  `dialogs/woodland.js`) still pass `null` at source and need a fix in a lane that owns them. The survey-inspection screen itself
  was not driven live.
- Resume of a half-done Lesson 1 from Learn on a blank start creates a fresh starter (by design, same as the step-3 button); not
  driven by the suite. The Saves → Load and New → Create routes, Windows Edge/WSL and other viewports remain untested, as before.
- `selftest.sh`, Unity, Core/save sweeps, `ui-smoke-multiarea.sh` and `tests/tutorial-part1-ui` were not run.
