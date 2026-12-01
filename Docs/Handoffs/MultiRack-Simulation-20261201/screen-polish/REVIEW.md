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

---

## Delta Re-Review (Repair 1)

### Delta Metadata & Lineage

| Field | Value |
|---|---|
| Repaired candidate branch | `feat/multi-2d-screen-polish-blankstart-20261201-v1` |
| Repaired candidate HEAD SHA | `f43f2d953c317d3f9f7c77c2d081397590f802d7` (parent `9856afa3bd0ad3ee0e266a106070fdaaa8625395`) |
| Pinned base SHA | `91ea2a666d112c2e9a568bbe40f6dc9aafcebf56` (`origin/integration/2d-sim`) |
| Delta commits | `7072b2695c95e945093e2fc563ab459ab20c9a5a` (source + tests), `f43f2d953c317d3f9f7c77c2d081397590f802d7` (handoff repair section) |
| Prior review HEAD SHA | `70ec837d68a6719fab7ca3a8d7061b2c419b842e` |
| Review merge commit (tested tree) | `5559cd9fd8e4f975e3ee585bb119e0175a75c407` |
| Delta review evidence dir | `/home/jer/Development/CCF-Multi-2D-ScreenPolish-Evidence-20261201/review-delta/` |
| Reviewer model / harness (observable) | Gemini 4 Neon (T3 Code / Antigravity harness, independent new thread `eb69d089-5d88-4db0-956e-c2e23204643b`) |
| Delta review timestamp (UTC) | `2026-12-01` |

### Independent Delta Verification Commands & Exact Counts

Host environment: native Linux, `node v26.14.0`, `.NET SDK 8.0.133` (pinned by `Tools/MultiRackSitkaP1Lab/global.json`), headless Chromium `/usr/bin/chromium` (`Chromium 156.0.8078.79 for Linux Mint`, CDP `Chrome/156.0.8078.79`). Verified `0` unredacted `/s/<64-hex>/` capability tokens in `/home/jer/Development/CCF-Multi-2D-ScreenPolish-Evidence-20261201/review-delta/`.

| Check | Exact Command | Result & Exact Counts |
|---|---|---|
| Full-branch fence (`91ea2a66..f43f2d95`) | `git diff --name-status 91ea2a66..f43f2d95` and restricted forbidden-path diff | **PASS** — **10** changed files total, all strictly inside the writable set (`IMPLEMENTATION-HANDOFF.md`, `src/Ui/multi/{main.js,multi.css,multi.html,store.js}`, `src/Ui/multi/panels/{inspector.js,work-plan.js}`, `tests/screen-polish-ui/{drive-screen-polish.mjs,run-screen-polish.sh,run-fullscreen-regression-linux.sh}`). Delta (`9856afa3..f43f2d95`): **6** files. Forbidden-path diff (`src/Ui/multi/tutorial`, `src/Ui/multi/map`, `src/Core`, `src/Ui/wwwroot`, `Assets`, `Packages`, `ProjectSettings`, `fixtures`, `build/2d-gate`, `2D_Simulator_Strategic_Roadmap.md`): **EMPTY (0 files)**. |
| P0 Core reference rebuild | `cd Tools/MultiRackSitkaP1Lab && ./build/build-p0-core-ref.sh && sha256sum .p0ref/SitkaLab.Core.dll` | **PASS** — rebuilt natively from source under SDK `8.0.133`; SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (exact match to `P0CoreExpectedSha256` in `src/Core/SitkaP1.Core.csproj:7`). |
| UI build | `cd Tools/MultiRackSitkaP1Lab && dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` | **PASS** — **0 Warning(s), 0 Error(s)** (SDK `8.0.133`, `MSBuild 17.8.60`). |
| Static module-graph gate | `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | **PASS** — **26 modules, acyclic, all reachable from `main.js`, 1 module script tag**. |
| Screen-polish suite (1920×1080) | `EDGE=/usr/bin/chromium TMPDIR=/tmp Tools/MultiRackSitkaP1Lab/tests/screen-polish-ui/run-screen-polish.sh /home/jer/Development/CCF-Multi-2D-ScreenPolish-Evidence-20261201/review-delta/screen-polish` | **PASS** — **5/5 PASS, 0 FAIL** (`main`: `G1–G3` **3/3 PASS**; `learn`: `G4–G5` **2/2 PASS**). `G1`: first paint `0/0/0`, settle 191 frames max `0/0/0`, reload 115 frames max `0/0/0`, `treeMutations=0`. `G2`: dock `307×384@1607,44`, `overMap=false`, 0 overlap across all controls, auto-expand `mark→wave1` PASS, Pause PASS. `G3`: null text nodes `0`, null-child DOM inserts `6` (**0 unguarded**, guarded in `woodland-preview,learn-then-now`), salvage box Money On/not approved `shown=true select=true null children=0 null inserts=0`, safety net **5/5** (`learn-step`, `learn-then-now`, `woodland-preview`, `inspection-tree`, `salvage-inspector`), pill `724×46@868` 6/6 items 0 overlaps/clipped/touches, quick-search `R3-215` / `MA-` 0 / typed `R1-138` selects, 0 console/CSP/404/5xx errors. `G5`: Learn open → collapsed (`side=false`, `blank=true`, `prompt=true`, `crowns=0`) → expanded again PASS. `G4`: pre-Start 282 frames max `0/0/0`, after Start `blank=null`, `crowns=288`, `rack parts=4`, `racks=2`, `starter=true`, `stand chip=true`, `lens bar=true`, `Trees lens=true`, `step=observe`, dock ok, tree click `R1-125` keeps dock visible with 0 control overlap, 0 errors. |
| Screen-polish suite (1280×720) | (same runner invocation, fresh server per flow) | **PASS** — **5/5 PASS, 0 FAIL** (`main`: `G1–G3` **3/3 PASS**; `learn`: `G4–G5` **2/2 PASS**). `G1`: first paint `0/0/0`, settle 194 frames max `0/0/0`, reload 115 frames max `0/0/0`, `treeMutations=0`. `G2`: dock `277×302@997,44`, `overMap=false`, 0 overlap, auto-expand `mark→wave1` PASS, Pause PASS. `G3`: null text nodes `0`, null-child DOM inserts `6` (**0 unguarded**), salvage box `shown=true select=true null children=0 null inserts=0`, safety net **5/5**, pill `609×40@373` 6/6 items (`year:52px cash:80px hours:79px stand:216px alert:35px advance:126px`) 0 overlaps/clipped/touches, quick-search `R3-215` / `MA-` 0 / typed `R1-97` selects, 0 console/CSP/404/5xx errors. `G5`: Learn fold/unfold PASS. `G4`: pre-Start 274 frames max `0/0/0`, after Start `blank=null`, `crowns=288`, `rack parts=4`, `racks=2`, `starter=true`, `stand chip=true`, `lens bar=true`, `Trees lens=true`, `step=observe`, dock ok, tree click `R1-125` PASS, 0 errors. Combined screen-polish total: **10/10 PASS, 0 FAIL**. |
| Fullscreen regression (Linux) | `EDGE=/usr/bin/chromium TMPDIR=/tmp Tools/MultiRackSitkaP1Lab/tests/screen-polish-ui/run-fullscreen-regression-linux.sh /home/jer/Development/CCF-Multi-2D-ScreenPolish-Evidence-20261201/review-delta/fullscreen-regression` | **PASS** — **17/17 PASS, 0 FAIL** (1920×1080: `G1–G8` **8/8 PASS**; 1280×720: `G1–G8` **8/8 PASS** + `M1` **1/1 PASS**; driver `OVERALL PASS (0 failed)`, exit `0`). |

### Delta Diff & Screenshot Inspection

- **Source diff inspection (`9856afa3..f43f2d95`):**
  - `panels/inspector.js:184-187`: Fixed at source; optional note is spread conditionally (`...(note ? [note] : [])`), passing no `null` child to `salvagePanel.replaceChildren(...)`.
  - `main.js:579`: `NULL_TEXT_CONTAINERS` expanded to `['learn-step', 'learn-then-now', 'woodland-preview', 'inspection-tree', 'salvage-inspector']`; all 5 IDs exist statically in `multi.html` (`lines 67, 652, 779, 1043, 1301`), so `watchNullText()` attaches to all 5 on boot.
  - `drive-screen-polish.mjs`: G3's null-insert guard is non-tautological — `BLANK_PROBE` wraps `Element.prototype.{replaceChildren,append,prepend}` before page load, catches real out-of-fence null inserts (`woodland-preview`, `learn-then-now`) while enforcing `0` unguarded inserts, checks `salvage-inspector` **synchronously** right after `insp.renderInspector()` before any `MutationObserver` microtask can run (`nullChildren=0`, `inserts=0`), and verifies all `5/5` guarded containers actually drop a synthetically appended `null` node within 2 frames.
  - `main.js:548-552, 1502-1505`: `startLessonWoodland(lessonId)` stays strictly in-fence, reuses existing `createStarterWoodland(lesson.starter)` from `dialogs/woodland.js` only when `lesson && lesson.starter && !state.woodlandChosen`, and falls back to `revealForLesson(lessonId)` otherwise; fresh-load blank start (`R1`/`G1`) is untouched.
  - `multi.css:1249`: `.workspace[data-blank-start]:is(:has(.side[data-pane="learn"]), :has(.tutorial-dock[data-tutorial-active="true"])) .inspector-toggle { display: grid !important; }` is strictly scoped to `[data-blank-start]`, matches `.inspector-toggle`'s base `display: grid` (`multi.css:1201`), stays hidden on plain blank start, and cannot leak into loaded-woodland layout.
- **Regenerated screenshot inspection (`/home/jer/Development/CCF-Multi-2D-ScreenPolish-Evidence-20261201/repair/screen-polish/`):**
  - Inspected all 8 regenerated screenshots, including `learn-lesson1-start-1920x1080.png` and `learn-lesson1-start-1280x720.png`: both confirm the 2-rack Sitka starter woodland (`Rack 1`, `Rack 2`, 0–40 m ruler, minimap), Money-On status pill (`Year 0`, `€12,000.00`, `40 / 40 hrs`, `Avg DBH 20.2 cm · BA 58.6 m²/ha`, `Advance Year`), `Woodland` / `Trees` lens bar, floating prompt, gold-bordered `#tutorial-dock` showing Step 1 of 13 above the Learn pane (`Transforming a Small Plantation` marked `In progress`), visible `«` collapse toggle, and zero `"null"` text.
  - `blank-start-1920x1080.png` / `blank-start-1280x720.png` confirm plain blank start remains completely clean (no crowns/metrics/collapse toggle, exact prompt, only `New`, `Saves`, `Learn`).
  - `tutorial-visible-with-tree-inspector-{1920x1080,1280x720}.png` and `money-on-pill-{1920x1080,1280x720}.png` confirm R2/R3 intact and F4 (`#add-form` button overlap) untouched.

### Finding Closure Status

| Finding | Prior Severity | Closure Status | Basis |
|---|---|---|---|
| **F1** | Blocking (Medium — R3) | **CLOSED** | Fixed at source in `panels/inspector.js:184-187`; `#inspection-tree` and `#salvage-inspector` added to `NULL_TEXT_CONTAINERS` in `main.js:579`; independently reproduced via G3 synchronous salvage check (`0` null children, `0` null inserts), 5/5 observer safety-net check, and `0` unguarded DOM null-child inserts at both viewports. |
| **F2** | Blocking (Medium — R1/R2) | **CLOSED** | Fixed in `main.js:548-552, 1502-1505` via `startLessonWoodland()` calling existing `createStarterWoodland(lesson.starter)` when blank; R1/G1 unchanged; independently reproduced via G4 at 1920×1080 and 1280×720 plus visual inspection of `learn-lesson1-start-{1920x1080,1280x720}.png`. |
| **F3** | Non-blocking (Low) | **CLOSED** | Fixed via scoped CSS rule in `multi.css:1249`; does not leak into loaded woodland or plain blank start; independently reproduced via G5 at 1920×1080 and 1280×720. |
| **F4** | Non-blocking (Info / Pre-existing) | **UNTOUCHED (out of scope)** | Pre-existing `#add-form` `"Add selected to Fell plan"` / `"Clear"` overlap from fullscreen layout lane remains unchanged. |

### New Findings & Regression Audit

- **New findings:** **None.**
- **Regression / invariant audit:** No R1 regression (`G1` 2/2 viewports PASS; `G4` pre-Start 0/0/0 over 282 and 274 frames); no tutorial DOM/behaviour regression (0 edits under `src/Ui/multi/tutorial/**`; `G2` and `G4` PASS); no LSU or `MapRenderer` contract change (0 edits under `src/Ui/multi/map/**`, `module-graph.mjs` PASS); no forestry or financial arithmetic added in JS; fullscreen regression `17/17` PASS.

### Not Tested (Delta Re-Review)

- **Windows Edge / WSL runner (`tests/fullscreen-layout-ui/run-fullscreen-layout-edge.sh`)**: **NOT TESTED** — native Linux host has no WSL or Windows Edge (covered via `run-fullscreen-regression-linux.sh` on headless Chromium 156).
- **Saves → Load explicit choice path** and **direct New Woodland dialog (`New → Create`)**: **NOT TESTED** independently in browser (both share `resetSessionUiState()` / `submitNewWoodland()`).
- **End-to-end survey-inspection dialog rendering of `#inspection-tree`**: **NOT TESTED live** — `watchNullText()` coverage of `#inspection-tree` was verified in G3 via synthetic `null` insertion (`inspection-tree:true`), while out-of-fence `dialogs/woodland-inspection.js` (alongside `tutorial/runner.js` and `dialogs/woodland.js`) still retains its source `replaceChildren(..., null)` call for a later lane.
- **Out-of-scope suites (`tests/tutorial-part1-ui`, `selftest.sh`, `ui-smoke-multiarea.sh`, Unity)** and **viewports other than 1920×1080 and 1280×720**: **NOT TESTED**.

### Delta Re-Review Verdict

INTEGRATION DECISION: APPROVE
