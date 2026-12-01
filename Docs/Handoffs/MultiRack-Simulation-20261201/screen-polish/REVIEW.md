# CCF-2D-SCREENPOLISH-20261201 — Independent Review

## Metadata & Identity

| Field | Value |
|---|---|
| Task | `CCF-2D-SCREENPOLISH-20261201` (MultiRack 2D lab `/multi` screen & layout polish) |
| Candidate branch | `feat/multi-2d-screen-polish-blankstart-20261201-v1` |
| Candidate HEAD SHA | `9856afa3bd0ad3ee0e266a106070fdaaa8625395` |
| Pinned base SHA | `91ea2a666d112c2e9a568bbe40f6dc9aafcebf56` (`origin/integration/2d-sim`) |
| Review branch | `review/multi-2d-screen-polish-blankstart-20261201-v1` |
| Review worktree | `/media/jer/ZX20/ccf-2d-lanes/CCF-Multi-2D-ScreenPolish-Review-20261201` |
| Review evidence dir | `/home/jer/Development/CCF-Multi-2D-ScreenPolish-Evidence-20261201/review/` |
| Reviewer model / harness (observable) | Gemini 4 Neon (running in T3 Code via the Antigravity harness; session metadata reports High effort, not independently verifiable below the harness layer) |
| Reviewer conversation ID | `148e86af-e989-4521-9478-ce3fc503eb69` |
| Review timestamp (UTC) | `2026-12-01` |

---

## Independent Verification Commands & Counts

Host environment: native Linux, `node v26.14.0`, `.NET SDK 8.0.133` (pinned by `Tools/MultiRackSitkaP1Lab/global.json`; system default outside that directory is `10.0.114`), headless Chromium `/usr/bin/chromium` (`Chromium 156.0.8078.79 for Linux Mint`, CDP `Chrome/156.0.8078.79`). No WSL or Windows Edge on this host. All capability URL segments `/s/<64-hex>/` were redacted; verified `0` raw tokens in `/home/jer/Development/CCF-Multi-2D-ScreenPolish-Evidence-20261201/review/`.

| Check | Exact Command | Result & Exact Counts |
|---|---|---|
| Git lineage & file fence | `git diff --name-status 91ea2a666d112c2e9a568bbe40f6dc9aafcebf56..9856afa3bd0ad3ee0e266a106070fdaaa8625395` and restricted forbidden-path diff | **PASS** — 9 changed files total, all strictly inside allowed paths (`src/Ui/multi/{main.js,multi.css,multi.html,store.js}`, `src/Ui/multi/panels/work-plan.js`, `tests/screen-polish-ui/{drive-screen-polish.mjs,run-screen-polish.sh,run-fullscreen-regression-linux.sh}`, `Docs/Handoffs/MultiRack-Simulation-20261201/screen-polish/IMPLEMENTATION-HANDOFF.md`). Forbidden-path diff (`tutorial`, `map`, `Core`, `wwwroot`, `Assets`, `Packages`, `ProjectSettings`, `fixtures`, `build/2d-gate`, `2D_Simulator_Strategic_Roadmap.md`) is **empty (0 files)**. |
| P0 Core reference build | `cd Tools/MultiRackSitkaP1Lab && ./build/build-p0-core-ref.sh` | **PASS** — built `.p0ref/SitkaLab.Core.dll` directly from source under SDK `8.0.133` with SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (exact match to `P0CoreExpectedSha256`). |
| UI build | `cd Tools/MultiRackSitkaP1Lab && dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` | **PASS** — **0 warnings, 0 errors** (SDK `8.0.133`, `MSBuild 17.8.60`). |
| Static module-graph gate | `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | **PASS** — **26 modules, acyclic, all reachable from `main.js`, 1 module script tag**. |
| Screen-polish suite (1920×1080) | `EDGE=/usr/bin/chromium TMPDIR=/tmp Tools/MultiRackSitkaP1Lab/tests/screen-polish-ui/run-screen-polish.sh /home/jer/Development/CCF-Multi-2D-ScreenPolish-Evidence-20261201/review/screen-polish` | **PASS** — **3/3 PASS, 0 FAIL** (`G1`: first paint `0/0/0` at `readyState interactive`, settle 193 frames max `0/0/0`, `treeMutations=0`, reload 119 frames max `0/0/0`, prompt exact, buttons `true`; `G2`: dock `307×384@1607,44`, `overMap=false`, 0 px² control overlap across start / tree click `R1-125` / Crop Tree mark / Work Plan / Close Inspection / Learn, auto-expand `mark→wave1` `collapsed=true→expanded=true`, Pause hides and stays hidden after tree click; `G3`: null nodes `0`, pill `724×46@868` 6/6 items, 0 overlaps, 0 clipped, 0 touches, quick-search `"e.g. R3-215"`, `MA-` hits `0`, typed `R1-138` selects, 0 console/CSP/404/5xx errors). |
| Screen-polish suite (1280×720) | (same runner invocation, fresh server) | **PASS** — **3/3 PASS, 0 FAIL** (`G1`: first paint `0/0/0`, settle 196 frames max `0/0/0`, `treeMutations=0`, reload 128 frames max `0/0/0`, prompt exact, buttons `true`; `G2`: dock `277×302@997,44`, `overMap=false`, 0 px² control overlap, auto-expand `mark→wave1` PASS, Pause PASS; `G3`: null nodes `0`, Money-On pill `609×40@373` 6/6 items [`year:52px`, `cash:80px`, `hours:79px`, `stand:216px`, `alert:35px`, `advance:126px`], 0 overlaps, 0 clipped, 0 touches, quick-search `"e.g. R3-215"`, `MA-` hits `0`, typed `R1-97` selects, 0 console/CSP/404/5xx errors). Combined screen-polish total: **6/6 PASS, 0 FAIL**. |
| Fullscreen regression (Linux) | `EDGE=/usr/bin/chromium TMPDIR=/tmp Tools/MultiRackSitkaP1Lab/tests/screen-polish-ui/run-fullscreen-regression-linux.sh /home/jer/Development/CCF-Multi-2D-ScreenPolish-Evidence-20261201/review/fullscreen-regression` | **PASS** — **17/17 PASS, 0 FAIL** (1920×1080: `G1–G8` **8/8 PASS**; 1280×720: `G1–G8` **8/8 PASS** + `M1` **1/1 PASS**; driver `OVERALL PASS (0 failed)`, exit `0`; `SEED explicit woodland/new (preset fm-064) HTTP 200`). |

---

## Committed Screenshot Inspection

Inspected the three committed screenshots in `/home/jer/Development/CCF-Multi-2D-ScreenPolish-Evidence-20261201/`:

1. **`blank-start-1920x1080.png`** — Confirmed. Completely empty dark map canvas with zero crowns, zero racks, zero stand metrics, zero inspector column, zero bottom controls. Top-left pill contains only `New`, `Saves`, and `Learn`. Quiet centred prompt reads verbatim: `Create a new woodland, load a save, or open Learn to begin`.
2. **`tutorial-visible-with-tree-inspector-1920x1080.png`** — Confirmed. Starter 2-rack Sitka woodland rendered with `R1-125` selected; right-hand column displays the tabs (`Tree`, `Work Plan 0`, `Learn`), the gold-bordered `#tutorial-dock` pinned above the Tree inspector showing `Step 1 of 13: Check the stand numbers and select a living tree.` (`Show me how`, `Why does this matter?`, `Continue`), and the Tree inspector below (`Rack 1 · Tree 125`, `× Close inspection`, `Retain as Crop Tree`, `Competitors for Fell`). Floating `#tutorial-prompt` over the map is properly sized and wrapped (`flex: none`). No map coverage by the dock and no `"null"` text visible. (Pre-existing visual overlap in `#add-form` between `Add selected to Fell plan` and `Clear` noted under F4 below.)
3. **`money-on-pill-1280x720.png`** — Confirmed. Top-left action row (`New`, `Saves`, `History`, `Learn`, `⋯`) sits cleanly left of the top-right Money-On status pill with visible separation. All 6 pill items (`Year 0`, `€12,000.00`, `40 / 40 hrs`, `Avg DBH 20.2 cm · BA 58.6 m²/ha`, `⚠ 2`, `Advance Year ⟳`) render whole without overlap or clipping. Quick-search box at bottom-right reads `Find a tree by its label (press Enter)` with placeholder `e.g. R3-215`.

---

## Tutorial DOM Compatibility & Invariants Audit

- **Tutorial presenter compatibility (`runner.js`, `checks.js`, `persistence.js`, read-only):**
  - `runner.js` queries `#learn-step`, `#learn-then-now`, `#learn-menu`, `#learn-storage-note`, `#tutorial-prompt`, `#tutorial-opening`, `#tutorial-opening-title`, `#tutorial-opening-note`, `#tutorial-opening-actions`, `#side[data-pane]`, `[data-pane-button="learn"]`, `document.body[data-tutorial-simplify]`, and `.tutorial-spotlight`.
  - Moving `#learn-step` from inside `#pane-learn` into `#tutorial-dock` (still a direct child of `#side`) preserves every existing ID and selector. All `.tutorial-*` CSS rules in `multi.css` are unscoped (not restricted under `.learn-panel`), so styling is preserved.
  - Note: `#tutorial-strip` and `#learn-pane` did not exist at base `91ea2a66` (the existing IDs are `#learn-step`, `#pane-learn`, `#tutorial-prompt`); all existing IDs remain intact.
  - `pauseLesson()` in `runner.js` sets `progress.activeLessonId = null` and renders `[data-tutorial-state="idle"]` inside `#learn-step`; `syncTutorialDock()` reads that attribute to set `data-tutorial-active="false"`, so the tutorial's own Pause control still wins.
  - Opening dialog (`#tutorial-opening`) still triggers while blank via `renderBlankStart()` → `tutorialAfterRender(state)` → `maybeOpenOpening()`.
  - However, see **Finding F2** below regarding starting Lesson 1 (`01-reading-releasing`) from `#learn-menu` while still in blank start.
- **Invariants:**
  - Zero forestry or financial arithmetic added in JS (verified across full diff).
  - `MapRenderer` 9-method contract and all 20 `mapRenderer.*` call sites in `main.js` are untouched (`directHelperCount == 0` preserved).
  - `src/Ui/multi/map/renderer-svg.js` was not modified and retains zero `store.js` / `store.state` coupling.
  - Player-facing strings added/edited use `"rack"` terminology and `R<n>-<num>` tree labels with zero `"MA-"` hints.

---

## Per-Requirement Judgement

| Requirement | Judgement | Basis |
|---|---|---|
| **R1 Blank start** | **FAIL** | Blank canvas on fresh `/multi`, zero default-stand flash on first paint/settle/reload, exact quiet prompt, New/Saves/Learn visibility, and opening-dialog `"Guide me..."` flow all **PASS**. Fails on the post-dismissal **Learn → Start Lesson 1** path (**Finding F2**): starting Lesson 1 from `#learn-menu` while blank leaves `#workspace[data-blank-start="true"]` active across Steps 1–2 with hidden stand metrics, hidden Trees lens, and no `"Create the starter woodland"` button until Step 3. |
| **R2 Always-visible tutorial** | **PASS** | `#tutorial-dock` pins `#learn-step` above swapped panes without covering the map or inspector controls; survives tree click, Crop Tree marking, Work Plan, and Close Inspection; auto-expands collapsed inspector on new step; Pause hides it; zero edits under `src/Ui/multi/tutorial/**`; presenter DOM hooks intact. |
| **R3 Tidy-ups** | **FAIL** | 1280×720 Money-On pill (no overlap/clipping), quick-search `R3-215` hints with zero `"MA-"`, and 0 console/CSP/404 errors all **PASS**. Fails on **"zero literal 'null' text"** (**Finding F1**): `src/Ui/multi/panels/inspector.js:184-186` (explicitly writable in this lane) and `src/Ui/multi/dialogs/woodland-inspection.js:313-324` (unwatched by `watchNullText()`) still pass `null` directly to `Element.prototype.replaceChildren(...)`, producing literal `"null"` text nodes. |
| **Invariants** | **PASS** | Zero forestry/financial maths in JS; 9-method `MapRenderer` contract & `directHelperCount == 0` intact; `renderer-svg.js` zero `store.state` coupling; `"rack"` terminology preserved. |

### Not Tested

- **Windows Edge / WSL runner (`tests/fullscreen-layout-ui/run-fullscreen-layout-edge.sh`)**: **NOT TESTED** — native Linux host has no WSL or Windows Edge; tested via `run-fullscreen-regression-linux.sh` with headless Chromium 156 instead.
- **Saves → Load explicit choice path**: **NOT TESTED** in browser — code path shares `resetSessionUiState()` (`store.js:459`), which sets `state.woodlandChosen = true`, but was not driven by an automated UI test.
- **Direct New Woodland dialog (`New → Create`)**: **NOT TESTED** independently of the tutorial starter (which uses the same `submitNewWoodland` / `resetSessionUiState` path).
- **Existing tutorial suite (`tests/tutorial-part1-ui`) and other out-of-scope suites (`selftest.sh`, `ui-smoke-multiarea.sh`, Unity)**: **NOT TESTED** (out of scope for this review).
- **Live browser triggering of F1 (`#salvage-inspector` windthrow salvage & `#inspection-tree` missing-coordinate survey tree)**: **NOT TESTED live** — proven statically from the exact DOM `ParentNode.replaceChildren(..., null)` calls in `panels/inspector.js:184-186` and `dialogs/woodland-inspection.js:313-324` plus `NULL_TEXT_CONTAINERS` in `main.js:566`.
- **Viewports other than 1920×1080 and 1280×720**: **NOT TESTED**.

---

## Findings

### F1 — Blocking (Medium) — Remaining literal `"null"` text-node emitters (`R3`)

- **Evidence:**
  1. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/inspector.js:184-186` (**inside this lane's writable fence**, untouched by candidate):
     ```js
     salvagePanel.replaceChildren(el('label', { for: 'inspect-salvage-choice' }, 'Windthrow salvage'), select,
       !state.economyEnabled ? el('p', { class: 'small-note' }, 'Turn Money on in New Woodland to use the grouped harvest settlement.') :
         approved ? el('p', { class: 'small-note' }, 'Approved in Work Plan.') : null);
     ```
     When `state.economyEnabled` is `true` and `approved` is falsy (inspecting a windthrown fallen deadwood stem in the Harvesting lens with Money On before approving the Work Plan), `null` is passed directly to `Element.prototype.replaceChildren(...)`. Per WHATWG DOM WebIDL stringification, this inserts a literal `"null"` `Text` node inside `#salvage-inspector`.
  2. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland-inspection.js:313-324` (outside this lane's writable fence):
     ```js
     box.replaceChildren(
       ...,
       origin && tree.positionLocalM.value !== null
         ? el('p', { class: 'small-note' }, 'Positions are the recorded coordinates shifted to a local origin for this plot (a translation only: no scaling, rotation or snapping).')
         : null);
     ```
     Inserts a literal `"null"` `Text` node inside `#inspection-tree` when inspecting a survey tree without local coordinates/origin.
  3. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:566` restricts `watchNullText()` to `['learn-step', 'learn-then-now', 'woodland-preview']`, leaving both `#salvage-inspector` and `#inspection-tree` uncovered.
- **Required fix (within lane fence):** Filter out `null` in `panels/inspector.js:184-186` (e.g. `.filter(Boolean)` or conditional array), and add `'inspection-tree'` to `NULL_TEXT_CONTAINERS` in `main.js:566` (with follow-up to fix `woodland-inspection.js` at source alongside `runner.js` and `woodland.js`).

### F2 — Blocking (Medium) — Starting Lesson 1 from Learn while blank leaves the map and stand metrics hidden through Steps 1–2 (`R1` / `R2` Learn flow)

- **Evidence:**
  - Dismissing the opening dialog leaves `#workspace[data-blank-start="true"]` with the prompt `"Create a new woodland, load a save, or open Learn to begin"`.
  - If the player follows that prompt — clicks `Learn` (`#learn-open`), then clicks `Start` on Lesson 1 (`01-reading-releasing`, "Transforming a Small Plantation") in `#learn-menu`:
    1. `tutorial/runner.js:92-105` `startLesson()` activates Step 1 (`observe`) without calling `createStarterWoodland()` (only `onOpeningChoice` calls `createStarterWoodland`).
    2. `main.js:1489-1492` calls `revealForLesson('01-reading-releasing')`, which returns early at `main.js:538` (`if (!lesson || lesson.starter || state.woodlandChosen) return;`) because Lesson 1 defines `lesson.starter`.
    3. In `tutorial/lessons/01-reading-releasing.js:23-42`, Steps 1 (`observe`) and 2 (`trees`) are `kind: 'read'`. In `tutorial/runner.js:308-322`, `#tutorial-create-starter` is ONLY rendered in the `else` branch (`step.kind !== 'read'`, when `stepStatus === 'starter'`).
  - Consequently, the player sees Step 1 (*"Check the stand numbers and select a living tree"*) and Step 2 (*"Switch to Trees and inspect a vigorous tree"*) while the map remains completely blank, the top-right Average DBH / Basal Area pill is `display: none !important`, the Trees lens bar is `display: none !important`, and **no `"Create the starter woodland"` button is rendered** until they click Continue twice to reach Step 3 (`crop`). (This also contradicts `IMPLEMENTATION-HANDOFF.md:58`, which claimed the running lesson card shows its `"Create starter woodland"` button on blank start.)
- **Required fix (within lane fence):** In `main.js`'s `#learn-menu` `[data-tutorial-start]` handler, when `!state.woodlandChosen` and the clicked lesson defines `lesson.starter`, invoke `createStarterWoodland(lesson.starter)` (already exported by `./dialogs/woodland.js`), or otherwise trigger starter woodland creation so starting a starter-backed lesson from Learn while blank immediately starts its tutorial woodland just like the opening dialog's `"Guide me..."` choice. Verify with a regression check in `drive-screen-polish.mjs`.

### F3 — Non-blocking (Low) — Learn drawer cannot be closed back to the blank canvas

- **Evidence:** `multi.css:1244-1247` hides `.inspector-toggle` and `.view-tab:not([data-pane-button="learn"])` while `data-blank-start` is set. Once the player clicks `Learn` from the blank start screen, `#side` stays open on the Learn pane until a woodland is created or loaded (`New` and `Saves` remain clickable at top-left). Minor UX roughness; does not block integration.

### F4 — Non-blocking (Info / Pre-existing) — `#add-form` button overlap in Tree inspector

- **Evidence:** Visible in `tutorial-visible-with-tree-inspector-1920x1080.png` and `money-on-pill-1280x720.png`: `"Add selected to Fell plan"` slightly overlaps `"Clear"` on the right edge of the 320px / 290px inspector. Pre-existing from the fullscreen layout lane, not introduced by this candidate's diff.

---

## Independent Assessment of Disclosed Deviations

| Deviation | Independent Finding | Breaks Owner Requirement? |
|---|---|---|
| **(a) Start-up `api/multi/view` still fetched though never drawn** | Confirmed: `dialogs/woodland.js`, `dialogs/saves.js`, and `tutorial/runner.js` (all outside lane fence) depend on `state.view` for command fences and opening-dialog trigger. `renderAll()` returns early into `renderBlankStart()`, never builds a `MapFrame` or calls `mapRenderer.render()`, and static `data-blank-start="true"` prevents any first-paint or settle flash (`0` crowns/racks/metrics across 193/196 settle frames and 119/128 reload frames). | **No.** Acceptable within the lane fence; a fence-only endpoint can be considered in a later Core/dialog lane if desired. |
| **(b) Stray `"null"` removed via `MutationObserver` in `main.js` instead of fixed at source** | Confirmed for `tutorial/runner.js:263` (`#learn-then-now`) and `dialogs/woodland.js:280-283` (`#woodland-preview`), both outside the lane fence; microtask observer removes `"null"` before paint. **However**, two additional emitters were missed: `panels/inspector.js:184-186` (**writable in this lane**) and `dialogs/woodland-inspection.js:313-324` (outside fence, unwatched). | **Partially — Yes as implemented (see F1).** The observer workaround itself is acceptable for forbidden files, but leaving writable `panels/inspector.js` unfixed and `#inspection-tree` unwatched violates R3's zero literal `"null"` requirement. |
| **(c) Reloading mid-game resumes the open woodland instead of showing blank** | Confirmed in `main.js:511-518`: resumes if `state.inspection`, `state.recipe`, `state.hasUnsavedProgress === true`, or `ecologicalYear > 0`; pristine built-in MA-1 at year 0 remains blank after reload (verified over 119/128 frames). | **No.** R1 specifies a fresh `/multi` session; resuming active/progressed sessions prevents stranding player work on reload. |
| **(d) Fullscreen regression needed a pre-seed `POST api/multi/woodland/new`** | Confirmed: unmodified `tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs` (outside fence) waits for crowns on initial load, which R1 removes. `run-fullscreen-regression-linux.sh` sends one explicit `woodland/new` before running the unmodified driver. | **No.** Clean way to run the unmodified regression suite without weakening R1. |
| **(e) Build borrowed `.p0ref/` from a sibling lane after SHA-256 check** | Independently tested `./build/build-p0-core-ref.sh` from inside `Tools/MultiRackSitkaP1Lab` (where `global.json` pins SDK `8.0.133`): it built `.p0ref/SitkaLab.Core.dll` natively with the exact pinned SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. The implementer likely ran the script from repo root (picking up host SDK `10.0.114`). Because `.p0ref/` is git-ignored and the copied DLL matched the exact SHA-256, the tested build was bit-for-bit identical. | **No.** Native build from source under SDK `8.0.133` succeeded cleanly with 0 warnings, 0 errors. |

---

## Verdict

INTEGRATION DECISION: NEEDS CHANGES

Blocking findings to address before integration:
1. **F1 (Medium — R3):** Fix `replaceChildren(..., null)` in writable `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/inspector.js:184-186` (`#salvage-inspector`) and include `'inspection-tree'` in `NULL_TEXT_CONTAINERS` in `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:566` (to cover `dialogs/woodland-inspection.js:313-324` until fixed at source).
2. **F2 (Medium — R1/R2 Learn flow):** Handle starting a starter-backed lesson (e.g. Lesson 1 `01-reading-releasing`) from `#learn-menu` while `!state.woodlandChosen` in `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js` so the starter woodland is created instead of leaving the player on a blank canvas with hidden stand metrics, hidden Trees lens, and no `"Create the starter woodland"` button through Steps 1–2.
