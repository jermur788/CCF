# INTEGRATION DECISION: NEEDS CHANGES

## 1. Review Identity & Provenance

| Item | Value |
|---|---|
| Task | `CCF-2D-FULLSCREEN-20261201` — Full-Screen Map-First Layout & Floating Controls Pass |
| Integration decision | **NEEDS CHANGES** |
| Feature branch | `feat/multi-2d-fullscreen-map-layout-20261201-v1` |
| Reviewed feature HEAD SHA | `2bc5876370fa431c584d498c26c0f245600b5527` (confirmed via `git ls-remote origin`) |
| Pinned base (`origin/integration/2d-sim`) | `901a8b3f525159fa78da5daa7f762c6a0a646944` |
| Untouched `origin/main` SHA | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Review branch | `review/multi-2d-fullscreen-map-layout-20261201-v1` (docs-only, branched off `901a8b3f525159fa78da5daa7f762c6a0a646944`) |
| Independent scratch checkout | `/home/jer/Development/CCF-Multi-2D-FullscreenLayout-Evidence-20261201/review-checkout` (detached at `2bc5876370fa431c584d498c26c0f245600b5527`) |
| Independent review evidence dir | `/home/jer/Development/CCF-Multi-2D-FullscreenLayout-Evidence-20261201/review-20261201/` (`run1/`, `run2/`, `build.log`, `probe-money-workplan.mjs`) |
| Reviewer provenance | **Requested:** `antigravity_2/gemini-4-neon`, `thought_level high`. **Observed inside child:** runtime reports Gemini 4 Neon (High) running in T3 Code through the Antigravity harness; underlying provider/API execution telemetry is not independently queryable from inside the child (coordinator may record authoritative dispatch/execution metadata). |

## 2. Executive Summary

The implementation is high quality and cleanly delivers the full-screen map-first layout, 90° rotated horizontal racks, unobstructed ruler, compact floating nav, slim collapsible inspector, species-first hover tag, and removal of completed-work map clutter. Clean .NET build succeeded with `0 Warning(s), 0 Error(s)`, boundary checks are clean, and the implementer's 8-gate headless Edge suite passes 16/16 deterministically across two independent runs at both 1920×1080 and 1280×720.

However, independent source inspection and a live headless Edge verification probe caught a **blocker** that trips the automatic `NEEDS CHANGES` trigger (**"Any raw `MA-` engine ID is visible on screen"**) and violates R6/G5 (**Work Plan must show zero raw `MA-` engine IDs**):

- When **Money is On** (`economyEnabled: true`), opening the **Work Plan** tab (`#pane-plan`) with queued Fell and/or Prune orders renders raw `MA-` engine IDs visibly on screen inside `renderEconomyQuote()`:
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js:268` renders raw `d.treeId` (reproduced live: `"MA-C-0001"`) in the `"Felling dispositions (server-calculated)"` table — despite `panels/time-history.js:568` having converted the parallel history table to `treeLabel(row.treeId)`.
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js:290` renders raw `l.kind + ' ' + l.targetKey` (reproduced live: `"Prune MA-C-0002"`) in the `"Non-harvest labour & on-demand materials"` table.
- Additionally, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js:257-258` renders raw `snap.treeId` in the Learn pane's Then-vs-Now comparison table header, and `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/time-history.js:577` renders `row.referenceId` verbatim (which for Prune ledger entries is `"Prune:MA-C-0002"`).

The implementer's driver missed the Work Plan leak because it ran Gate G5 only under `economyEnabled: false` (Money Off), and its Money On INFO check only inspected `.ov-status` without queueing orders or scanning `#pane-plan`. The repair is small (~10 lines plus a Money-On G5 assertion in the driver).

## 3. Boundary, Asset & Hygiene Audit

- **Boundary diff (`git diff --name-only 901a8b3f525159fa78da5daa7f762c6a0a646944..2bc5876370fa431c584d498c26c0f245600b5527`):** **PASS — BOUNDARY CLEAN.** All 21 changed/added files lie strictly within:
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/**` (14 modified files)
  - `Tools/MultiRackSitkaP1Lab/tests/fullscreen-layout-ui/**` (2 added files)
  - `specs/multi-2d-fullscreen-map-layout-v1/**` (5 added files)
  - `Docs/Handoffs/MultiRack-Simulation-20261116/FullscreenLayout-20261201/**` (8 added files)
- **Forbidden paths:** Zero edits to `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Tools/MultiRackSitkaP1Lab/src/Core/**`, any `**/wwwroot/**`, `2D_Simulator_Strategic_Roadmap.md`, `SitkaP1.Ui.csproj`, frozen simulation anchors, protected 3D stands, or `main`.
- **JS maths / Core / API / save-schema check:** **PASS.** All added JS logic is display-only coordinate rotation (`(X, Y) = (-V, U)` / `displayToWorld`), pixel gutter/callout layout, and pure string formatting (`treeLabel`, `treeTitle`, `treeIdFromLabel`). Zero forestry or financial calculations in JS; zero Core/API/save-schema changes.
- **Vocabulary check ("rack" vs "lane"/"area"):** **PASS.** No user-visible "lane" or "area" wording introduced in the diff (only CSS property `grid-template-areas` and internal JS identifiers).
- **2d-gate static checks:**
  - `node build/2d-gate/module-graph.mjs` reproduced in our checkout: `MODULE-GRAPH PASS: 26 modules, acyclic, all reachable from main.js, 1 module script tag`.
  - Asset byte rules verified on `multi.css` and `multi.html`: no UTF-8 BOM, no trailing LF (`multi.css` ends `3b 20 7d`, `multi.html` ends `6d 6c 3e`).
- **Capability/secret leak check:** **PASS.** Grep across `Docs/Handoffs/.../FullscreenLayout-20261201/`, `specs/multi-2d-fullscreen-map-layout-v1/`, and `Tools/MultiRackSitkaP1Lab/tests/fullscreen-layout-ui/` found zero committed capability URLs, launch tokens, or live ports (only placeholder `<port>`/`<token>` documentation and redaction `sed` regex).

## 4. Clean Build Verification (Independent Checkout)

Command run in `/home/jer/Development/CCF-Multi-2D-FullscreenLayout-Evidence-20261201/review-checkout` with pinned SDK `$HOME/.dotnet/dotnet` (`8.0.134`) and SHA-256-verified gitignored `.p0ref/SitkaLab.Core.dll` (`9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`):

```
$HOME/.dotnet/dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Debug --no-incremental
```

Verbatim summary lines from `review-20261201/build.log`:

```
  SitkaP1.Core -> /home/jer/Development/CCF-Multi-2D-FullscreenLayout-Evidence-20261201/review-checkout/Tools/MultiRackSitkaP1Lab/src/Core/bin/Debug/net8.0/SitkaP1.Core.dll
  SitkaP1.Ui -> /home/jer/Development/CCF-Multi-2D-FullscreenLayout-Evidence-20261201/review-checkout/Tools/MultiRackSitkaP1Lab/src/Ui/bin/Debug/net8.0/sitkap1-ui.dll

Build succeeded.
    0 Warning(s)
    0 Error(s)

Time Elapsed 00:00:10.46
```

## 5. Independent Reproduction of All 8 Gates & Driver Audit

### Driver Audit
Reviewed `run-fullscreen-layout-edge.sh` and `drive-fullscreen-layout.mjs` line by line:
- Measurements are genuinely read from live DOM/SVG bounding boxes (`getBoundingClientRect`), `getComputedStyle`, `document.elementFromPoint` hit-testing, `TreeWalker` rendered text scanning, and CDP console/log/network events — zero hard-coded pass constants.
- **Coverage gap found in driver:** Gate G5 only runs with `economyEnabled: false` (Money Off), so it never exercised `renderEconomyQuote()` inside `#pane-plan` and missed the two raw `MA-` ID leaks under Money On.
- **Script permissions nit:** `run-fullscreen-layout-edge.sh` is committed as `100644` (non-executable), so executing it directly as documented in the handoff fails with `Permission denied` unless run via `bash`.

### Gate Table (Reproduced Independently Twice: `run1` and `run2` — 100% Identical Metrics)

Both `run1` (45 s) and `run2` (45 s) were executed independently in our scratch checkout against our clean build (`bash .../run-fullscreen-layout-edge.sh`). All 16 driver checks matched identically between `run1`, `run2`, and the committed `run.log`. Gate G5 is marked **FAIL** overall due to the independent live Money-On Work Plan probe (`probe-money-workplan.mjs`).

| Gate | 1920×1080 (reproduced `run1` & `run2`) | 1280×720 (reproduced `run1` & `run2`) | Reviewer Verdict |
|---|---|---|---|
| **G1 Map Height** | `map top 0.0px`; height `1080/1080 = 100.0%`; scroll `1920x1080` within `1920x1080`; stacked bars removed=`true` | `map top 0.0px`; height `720/720 = 100.0%`; scroll `1280x720` within `1280x720`; stacked bars removed=`true` | **PASS** |
| **G2 Map Width** | open: map `1600/1920 = 83.3%`, inspector `320px` (max `320`); collapsed: map `1920/1920 = 100.0%`, inspector `0px`; Learn re-expands=`true` | open: map `990/1280 = 77.3%`, inspector `290px` (max `290`); collapsed: map `1280/1280 = 100.0%`, inspector `0px`; Learn re-expands=`true` | **PASS** |
| **G3 Horizontal Rack & Ruler** | `Rack 2 1444x289@y187`, `Rack 3 1444x289@y476`, `Rack 4 1444x289@y764` (`w>h=true`, stacked top-down=`true`); `0/10/20/30/40 m` visible (up to `80 m`); `3` rack-name pills, `0` label/pill overlaps, `0` pill/floating-overlay hits | `Rack 2 859x172@y182`, `Rack 3 859x172@y354`, `Rack 4 859x172@y526` (`w>h=true`, stacked top-down=`true`); `0/10/20/30/40 m` visible; `3` rack-name pills, `0` label/pill overlaps, `0` pill/floating-overlay hits | **PASS** |
| **G4 Compact Floating Nav** | `#map-nav 138x106px` (max `160x110`), bottom-right=`true`, inside map=`true`, `7/7` controls (`+ − ⤢ W S N E`), bg `rgba(12, 23, 37, 0.8)`, old `#map-dock` absent (`false`) | `#map-nav 138x106px` (max `160x110`), bottom-right=`true`, inside map=`true`, `7/7` controls, bg `rgba(12, 23, 37, 0.8)`, old `#map-dock` absent (`false`) | **PASS** |
| **G5 Short Tree Label** | Driver (Money Off): `0` raw `MA-` (short labels: map `1`, competitors `5`, Work Plan `2`, header `"Rack 3 · Tree 114"`). **Independent Money-On probe (`probe-money-workplan.mjs`):** `#pane-plan` visibly displays raw `["MA-C-0001", "Prune MA-C-0002"]`! | Driver (Money Off): `0` raw `MA-` (short labels: map `1`, competitors `5`, Work Plan `2`, header `"Rack 3 · Tree 108"`). Same `renderEconomyQuote()` code path fails under Money On. | **FAIL (Blocker — Money On Work Plan raw `MA-` leak)** |
| **G6 Minimal Species Hover** | Hover tag `"Sitka spruce · R3-114"` (1 line, `27px`, 0 child elements); `0` native `title` attrs over map, `0` SVG `<title>`, `0` `"north up"` / `"map of the focus"` texts | Hover tag `"Sitka spruce · R3-108"` (1 line, `27px`, 0 child elements); `0` native `title` attrs over map, `0` SVG `<title>`, `0` `"north up"` / `"map of the focus"` texts | **PASS** |
| **G7 Core Interaction** | Real hit-tested click on `R3-114` at `(732, 586)` → selected `R3-114` (`"Rack 3 · Tree 114"`); Crop Tree toggled on/off; marked `R3-106, R3-121` → Approve → Execute → `2` felled; console `0`, CSP `0`, 404/5xx `0` | Real hit-tested click on `R3-108` at `(448, 391)` → selected `R3-108` (`"Rack 3 · Tree 108"`); Crop Tree toggled on/off; marked `R3-106, R3-116` → Approve → Execute → `2` felled; console `0`, CSP `0`, 404/5xx `0` | **PASS** |
| **G8 Zero Completed Clutter** | After Execute: `0` `COMPLETED`/`HISTORY LOG` texts; after Advance to Year 1: `0` visible + `0` SVG texts, `0` status pills, `2` stumps drawn as symbols only | After Execute: `0` `COMPLETED`/`HISTORY LOG` texts; after Advance to Year 1: `0` visible + `0` SVG texts, `0` status pills, `2` stumps drawn as symbols only | **PASS** |

Additional reproduced INFO checks (identical in `run1` and `run2`):
- **Pan/Zoom:** Zoom-in → `1.1487×`; right-hand `N` button moved view centre V `40.00 → 35.24 m` (1920×1080) / `40.00 → 34.93 m` (1280×720) with U unchanged; `⤢` Fit reset zoom to `1×` and centre to `null`.
- **Single-rack focus:** `1` horizontal rack (`1149x230px`), rack name `["Rack 3"]`, ruler `0 m`–`80 m`; with inspector collapsed, real crown click selected `R3-155` and re-expanded inspector (`true`); `0` page errors.
- **Money On status pill:** `"Year 0 Cash €12,000.00 40 / 40 hrs Avg DBH 16.2 cm · BA 44.5 m²/ha Advance Year … ⟳"` (cash shown=`true`, hours shown=`true`).

## 6. Visual Inspection vs Owner-Approved Mockup (All 5 PNGs Opened & Inspected)

Opened and directly inspected `specs/multi-2d-fullscreen-map-layout-v1/assets/approved-fullscreen-layout-mockup.png` side-by-side against all four committed screenshots in `Docs/Handoffs/MultiRack-Simulation-20261116/FullscreenLayout-20261201/evidence/`.
**Authenticity verified:** Independent `run1` browser captures reproduced the committed PNGs to within 0–2 bytes (`1920x1080-panel-collapsed.png` exact 2,782,552 B; `1920x1080-tree-hover.png` exact 2,755,115 B; `1920x1080-panel-open.png` 2,629,980 vs 2,629,979 B; `1280x720-panel-open.png` 966,917 vs 966,919 B). They are genuine browser captures of the reviewed code.

| Screenshot | Side-by-Side Assessment vs `approved-fullscreen-layout-mockup.png` |
|---|---|
| `1920x1080-panel-open.png` | Faithful to mockup. Edge-to-edge map with zero stacked top bars; semi-transparent floating top-left action pill (`New`, `Saves`, `History`, `Learn`, `⋯`), single-row five-lens pill (`Woodland`, `Trees`, `Regeneration`, `Harvesting`, `Habitat`), compact tools row; slim top-right status pill (`Year 0 \| Avg DBH 16.2 cm · BA 44.5 m²/ha \| ⚠ 1 \| Advance Year ⟳`); slim 320 px right inspector with `«` toggle, `"Rack 3 · Tree 114"` header, and short-labelled competitors (`R3-106`..`R3-110`); three horizontal racks stacked vertically (`Rack 2`, `Rack 3`, `Rack 4`) with left-gutter pills; unobstructed `0 m`–`80 m` ruler along Rack 3's top edge; circular 10 m crop ring around `R3-114`, rank buttons 1–5 with leaders, compact `PENDING` pills; bottom-right compact nav (`+ − ⤢`, `W S · N E`) beside horizontal `WOODLAND (5 RACKS)` mini-map; bottom-left compact key + `5 m N →` scale bar. |
| `1920x1080-panel-collapsed.png` | Inspector cleanly hidden, map spans 100% width with `»` expand button at top right. All three horizontal racks, left-gutter `Rack 2`/`3`/`4` pills, and unobstructed `0 m`–`80 m` ruler read cleanly with generous viewport space. |
| `1920x1080-tree-hover.png` | Minimal single-line hover tag `"Sitka spruce · R3-114"` floats cleanly beside the hovered crown in dark surface + gold border, zero extra stat lines, zero native browser tooltip. Note minor nit in the empty inspector pane on the right: `"Select by exact tree ID (case-sensitive; press Enter)"` does not yet mention that short labels like `R3-114` also work. |
| `1280x720-panel-open.png` | Full-screen layout holds together well at 720p (`77.3%` map width, `290 px` inspector, unobstructed `0 m`–`80 m` ruler, clean `Rack 2`/`3`/`4` pills, circular crop ring around `R3-108`, bottom-right compact nav + mini-map). **One real visual polish issue observed:** in the 290 px inspector's competitor table header, `"Tree · DBH · CI share"` overflows into `"Distance"` (`"Tree · DBH · CI shaDistance"`), and `"C · Retai…"` / `"Added 2…"` truncate tightly. Bottom-left legend bar wraps `Full legend ▾ ? Keys` onto a second line slightly overlapping the bottom edge of Rack 4 (acceptable for floating overlays, matching mockup intent). |

## 7. Explicit Rulings on the Three Implementer Deviations (§3e)

1. **Nav pad letters differ from the mockup (`W` up, `N` right, `E` down, `S` left + `N →` mark vs mockup's `N` up, `E` right, `S` down, `W` left):**
   - **Ruling: ACCEPTED.**
   - **Reasoning:** Under the 90° clockwise display rotation (R3), north genuinely points right, west up, east down, and south left. Keeping the mockup's compact cross-pad button positions while labelling each button with the true compass direction on that side — accompanied by the `N →` orientation indicator next to the scale bar and verified to pan true north (`V: 40.00 → 35.24 m`, `U` unchanged) — is a legitimate geographic correctness fix. Printing `N` at the top would contradict the rotated map's geography and mislead forestry learners about wind/aspect orientation.
2. **No grass gap between racks (contiguous borders vs mockup's grass strip between racks):**
   - **Ruling: ACCEPTED.**
   - **Reasoning:** The engine's racks are contiguous `16 m × 80 m` strips. Inserting a synthetic visual grass gap between racks would require per-rack display offsets that distort cross-rack distances, falsify neighbour competition distances, and break the true-scale 10 m crop-tree ring — violating R3's explicit fidelity rule (*"every screen point maps back exactly to flat engine metres. Engine, API, contract and distances are unchanged, and no display gap is invented between racks"*). Visual rack separation via the highlighted active rack border, left-gutter `Rack 2`/`3`/`4` pills, and top-edge ruler on the active rack remains crisp and faithful to the mockup's arrangement.
3. **Tutorial wording change in `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/controls.js:16` (`"Click a rack in the mini-map (bottom right), then zoom with the + and − controls beside it."` + `showMe: { focusId: 'woodland-minimap' }`):**
   - **Ruling: ACCEPTED (with routine owner confirmation on B-3 copy).**
   - **Reasoning:** The previous text and `showMe` target referenced `#area-switch` in the deleted navigation dock (R4). Leaving it unchanged would break Tutorial step 1's "show me" highlight and misdirect the player. The revised one-liner is minimal, uses the required `"rack"` vocabulary, and accurately describes the current interaction. No code change is needed unless the owner wants alternate wording.

## 8. Findings List

| Severity | File : Line | Finding | Minimal Fix |
|---|---|---|---|
| **Blocker** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js:268` | Under **Money On**, the `"Felling dispositions (server-calculated)"` table in `#pane-plan` (Work Plan) renders raw `d.treeId` (reproduced live: `"MA-C-0001"` visible on screen). Violates R6, G5, and the automatic `NEEDS CHANGES` trigger ("Any raw `MA-` engine ID is visible on screen"). | Replace `d.treeId` with `treeLabel(d.treeId)` (matching `panels/time-history.js:568`). |
| **Blocker** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js:290` | Under **Money On**, the `"Non-harvest labour & on-demand materials"` table in `#pane-plan` (Work Plan) renders `l.kind + ' ' + l.targetKey`, exposing raw `MA-` IDs for Prune orders (reproduced live: `"Prune MA-C-0002"` visible on screen). Violates R6, G5, and the automatic `NEEDS CHANGES` trigger. | Format tree-targeted `targetKey` with `treeLabel`: `l.kind + ' ' + (l.kind === 'Prune' ? treeLabel(l.targetKey) : l.targetKey)` (or replace any `/\bMA-[A-Z0-9]+-\d+\b/g` with `treeLabel`). |
| **Blocker** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js:257-258` | The Tutorial Then-vs-Now comparison table header in the Learn pane renders raw `CHROME.rowTree + ' ' + snap.treeId` instead of `treeLabel(snap.treeId)`. | Import `treeLabel` from `../store.js` and replace `snap.treeId` with `treeLabel(snap.treeId)` on lines 257–258. |
| **Should-fix** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/time-history.js:577` | Under **Money On**, after executing a Prune order, the Financial Ledger table in History renders `row.referenceId` verbatim (which Core formats as `"Prune:MA-C-0002"` in `EconomyQuoteCalculator.cs:384`), exposing a raw `MA-` ID in History. | Format `row.referenceId` for display by replacing any `/\bMA-[A-Z0-9]+-\d+\b/g` match via `treeLabel` (preserving non-tree references like cell keys or order IDs). |
| **Should-fix** | `Tools/MultiRackSitkaP1Lab/tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs:503-514` | Gate G5 only checks `#pane-plan` under Money Off (`economyEnabled: false`), allowing the `renderEconomyQuote()` raw-ID regression to pass undetected. | In the Money On step (or inside G5), queue at least one Fell and one Prune order, open `#pane-plan`, and assert zero visible text matching `/\bMA-[A-Z0-9]+-\d+\b/`. |
| **Should-fix** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css:1631` (observed in `1280x720-panel-open.png`) | At 1280×720 (`290 px` inspector), `.comp-head` column 2 (`"Tree · DBH · CI share"`) collides visually with column 3 (`"Distance"`), rendering `"Tree · DBH · CI shaDistance"`. | Add `overflow: hidden; text-overflow: ellipsis; white-space: nowrap;` on `.workspace.fullscreen .comp-head > span` (or tighten `.comp-head` text/grid column sizing slightly at `<= 1599px`). |
| **Should-fix** | `Tools/MultiRackSitkaP1Lab/tests/fullscreen-layout-ui/run-fullscreen-layout-edge.sh` (file mode `100644`) | Runner script is not executable in Git, causing `Permission denied` when invoked directly as documented in `IMPLEMENTATION-HANDOFF.md:215`. | Mark executable with `git update-index --chmod=+x Tools/MultiRackSitkaP1Lab/tests/fullscreen-layout-ui/run-fullscreen-layout-edge.sh`. |
| **Nit** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html` (tree-panel quick search label) | Quick-search hint still reads `"Select by exact tree ID (case-sensitive; press Enter)"` even though `main.js:867` now accepts short labels (`R3-215`). | Update hint copy to mention short labels (e.g., `"Select by tree label (e.g. R3-215) or exact ID"`). |

## 9. Residual Risks & Untested Areas

- **Legacy browser drivers** (`ui-smoke-multiarea.sh`, `crown-ui`, `tutorial-part1-ui`, `phase1-time-history-ui`, `phase2a-ui`, `phase2b2a-economy-ui`, `phase2b2b-ui`, `map-first-lenses-ui`) were not run and are expected to need updates for removed hooks (`#map-dock`, `#area-switch`, `#zoom-state`, `map-title`, `.topbar`), as transparently documented in `IMPLEMENTATION-HANDOFF.md` §7.
- **Single-area woodland path** (`renderSingle` in `renderer-svg.js`) was code-reviewed and uses the same `displayViewBox`/`drawRackNames`/`drawRuler`/`drawSelectionTag` helpers, but could not be exercised live because the builder requires `>= 2` racks (single-rack *focus* was exercised live and passed).
- **Non-headless GPU rendering, keyboard-only tab traversal, screen-reader announcement pass, and viewports below 1024 px** were not tested in this review pass.


---

## RE-REVIEW (Cycle 1)

### INTEGRATION DECISION: APPROVED

### 1. Re-Review Identity & Provenance

| Item | Value |
|---|---|
| Task | `CCF-2D-FULLSCREEN-20261201` — Full-Screen Map-First Layout & Floating Controls Pass (Final Narrow Re-Review) |
| Final Integration Decision | **INTEGRATION DECISION: APPROVED** |
| Feature branch | `feat/multi-2d-fullscreen-map-layout-20261201-v1` |
| Reviewed feature HEAD SHA | `e5e01132303f9c8b4cd8fe7450f1909ddb5d12e1` (confirmed via `git ls-remote origin`) |
| Previous reviewed HEAD SHA | `2bc5876370fa431c584d498c26c0f245600b5527` (`NEEDS CHANGES`) |
| Pinned base (`origin/integration/2d-sim`) | `901a8b3f525159fa78da5daa7f762c6a0a646944` (confirmed via `git ls-remote origin`) |
| Untouched `origin/main` SHA | `bdeb6a324acaf4129c10fb0846faac8b64974360` (confirmed via `git ls-remote origin`) |
| Review branch (prior tip) | `review/multi-2d-fullscreen-map-layout-20261201-v1` @ `beb66ac0bc5130fe42c8ef5c27460ebf76954f5a` |
| Independent scratch checkout | `/home/jer/Development/CCF-Multi-2D-FullscreenLayout-Evidence-20261201/review-checkout` (detached at `e5e01132303f9c8b4cd8fe7450f1909ddb5d12e1`) |
| Re-review evidence directory | `/home/jer/Development/CCF-Multi-2D-FullscreenLayout-Evidence-20261201/rereview/` (`after/`, `before/`, `build.log`, `module-graph.log`, `probe-b3-s1.mjs`, `probe-b3.mjs`, `s1-history-prune-ledger.png`, `b3-tutorial-then-now.png`) |
| Reviewer provenance (Cycle 1) | **Requested:** `antigravity_2/gemini-4-neon`, `thought_level high`. **Observed inside child:** runtime reports Gemini 4 Neon (High) running in T3 Code through the Antigravity harness; underlying provider/API execution telemetry is not independently queryable from inside the child (coordinator may record authoritative dispatch/execution metadata). |

### 2. Per-Blocker & Should-Fix Verdicts (Independently Verified)

#### Blockers

| ID | Target | Verdict | Independently Observed Evidence |
|---|---|---|---|
| **B-1** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js:268` | **FIXED — LIVE VERIFIED** | Felling dispositions table now renders `treeLabel(d.treeId)`. Independently verified with repaired gate **M1** in our checkout: **before** (`src/` at `2bc58763`) FAILS with `"MA-C-0002"` in `#pane-plan`; **after** (`e5e01132`) PASSES (`#pane-plan 100 visible texts, 0 raw IDs []`). |
| **B-2** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js:290` (and `:102`) | **FIXED — LIVE VERIFIED** | Non-harvest table now renders `l.kind === 'Prune' ? treeLabel(l.targetKey) : l.targetKey` (and Prune executor `aria-label` at `:102` verified live as `"Executor for Prune R3-1"`). Independently verified with **M1**: **before** (`2bc58763`) FAILS with `"Prune MA-C-0001"`; **after** (`e5e01132`) PASSES (`0 raw IDs []`). |
| **B-3** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js:257-258` | **FIXED — LIVE VERIFIED IN BROWSER** | Imports `treeLabel` from `../store.js` (`runner.js:13`) and renders `treeLabel(snap.treeId)` in both `<caption class="sr-only">` and `<thead><th>`. **Reached live in headless Edge** (`rereview/probe-b3.mjs`, `rereview/b3-tutorial-then-now.png`): started Lesson 1 (`01-reading-releasing`) on its fresh 2-rack starter woodland, completed Steps 1–2, clicked hit-tested crown `MA-A-0125` on the map, clicked `#crop-button`, opened Learn pane, and observed `[data-then-now="table"]` with `caption = "Then vs. Now · Crop Tree R1-125"`, `headers = ["Crop Tree R1-125", "Then", "Now"]`, `0` raw `MA-` IDs across `65` visible texts in `#pane-learn`, `0` page errors. |

#### Independent Old-vs-New M1 Comparison (Verified in Reviewer Checkout)

Running the repaired `e5e01132` driver (`run-fullscreen-layout-edge.sh`) in `/home/jer/Development/CCF-Multi-2D-FullscreenLayout-Evidence-20261201/review-checkout`:

- **Before (`src/Ui/multi/` checked out at `2bc58763`, cleanly rebuilt, output in `rereview/before/`):**
  ```
  FAIL [1280x720] M1 Money On Work Plan and History show no raw tree IDs: queued Prune yes + Fell yes; #pane-plan 100 visible texts, 2 raw IDs ["MA-C-0002","Prune MA-C-0001"]; History drawer 0 raw IDs []
  GATES: 16 PASS, 1 FAIL
  OVERALL: FAIL
  ```
- **After (`e5e01132`, cleanly rebuilt, output in `rereview/after/`):**
  ```
  PASS [1280x720] M1 Money On Work Plan and History show no raw tree IDs: queued Prune yes + Fell yes; #pane-plan 100 visible texts, 0 raw IDs []; History drawer 0 raw IDs []
  GATES: 17 PASS, 0 FAIL
  OVERALL: PASS
  ```

#### Explicit Ruling on B-3 and S-1 Browser Reachability

The implementer honestly reported that **B-3** (Tutorial Then-vs-Now table) and **S-1** (executed Money-On Contractor Prune ledger row in History) were verified only by code inspection, build, and module-graph checks. **Both views proved reachable in real headless Edge** without modifying repository code:

- **B-3** was reached cleanly via the normal player opening flow (`"Guide me through transforming a small woodland"` → Lesson 1 starter woodland → Continue ×2 → hit-tested crown click on `MA-A-0125` → `#crop-button` → Learn pane) and visually confirmed in `rereview/b3-tutorial-then-now.png`.
- **S-1** was reached cleanly via a Money-On 5-rack woodland → queue Prune (`MA-C-0001`) + Fell (`MA-C-0002`) → switch Prune executor to `Contractor` → `#approve` → `#execute` → `#execute-confirm` → `#history-open` → Year 0 → Financial Ledger, and visually confirmed in `rereview/s1-history-prune-ledger.png`.

Accordingly, **neither B-3 nor S-1 relies on code-reading alone** — both are directly browser-verified and visually confirmed with zero raw `MA-` IDs.

#### Should-Fix Items

| ID | Target | Verdict | Independently Observed Evidence |
|---|---|---|---|
| **S-1** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/time-history.js:577-580` | **FIXED — LIVE VERIFIED IN BROWSER** | Executed Money-On Contractor Prune (`MA-C-0001`) + Fell (`MA-C-0002`) in `rereview/probe-b3-s1.mjs`; inspected `Recorded ledger entries — Year 0` in `#history-drawer` (`rereview/s1-history-prune-ledger.png`): `["Contractor labour (€45.00/hr)", "Prune R3-1", "-€3.00", "1"]`, while `harvest-variable`, `harvest-minimum-floor`, and `sitka-spruce:Stake` remained unchanged; `Felling dispositions — Year 0` showed `R3-2`; `167` visible texts in `#history-drawer`, `0` raw `MA-` IDs. |
| **S-2** | `Tools/MultiRackSitkaP1Lab/tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs:515-547` | **FIXED — VERIFIED** | Gate **M1** genuinely exercises the Money-On `#pane-plan` path (waits for both *Felling dispositions* and *Non-harvest labour* tables, fails if Prune or Fell cannot be queued, scans `100` visible texts, catches `2bc58763` and passes `e5e01132`). Note: M1 scans `#history-drawer` before any year is executed, so post-execution ledger formatting (S-1) is covered by our independent `probe-b3-s1.mjs` rather than M1 itself. |
| **S-3** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css:1198-1199` | **FIXED — VISUALLY VERIFIED** | Prior review mis-cited `:1631` (file has 1222 lines); the real rule at `:1194-1196` was fixed under `@media (max-width: 1599px)` (`align-items: end; line-height: 1.15; white-space: normal;`). Visually verified in `1280x720-panel-open.png`: `Tree · DBH · CI` / `share`, `Distance`, `Crowding` wrap cleanly with zero collision; `1920x1080-panel-open.png` (320 px inspector) is visually unchanged. |
| **S-4** | `Tools/MultiRackSitkaP1Lab/tests/fullscreen-layout-ui/run-fullscreen-layout-edge.sh` | **FIXED — VERIFIED** | `git ls-tree e5e01132` confirms mode `100755`, and direct execution `./Tools/MultiRackSitkaP1Lab/tests/fullscreen-layout-ui/run-fullscreen-layout-edge.sh ...` ran cleanly without invoking `bash`. |

### 3. Regression Sweep: Build, Module Graph, Boundary & Hygiene

- **Clean Build (`$HOME/.dotnet/dotnet` `8.0.134`, `--no-incremental`, `.p0ref/SitkaLab.Core.dll` SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`):**
  ```
    SitkaP1.Core -> /home/jer/Development/CCF-Multi-2D-FullscreenLayout-Evidence-20261201/review-checkout/Tools/MultiRackSitkaP1Lab/src/Core/bin/Debug/net8.0/SitkaP1.Core.dll
    SitkaP1.Ui -> /home/jer/Development/CCF-Multi-2D-FullscreenLayout-Evidence-20261201/review-checkout/Tools/MultiRackSitkaP1Lab/src/Ui/bin/Debug/net8.0/sitkap1-ui.dll

  Build succeeded.
      0 Warning(s)
      0 Error(s)

  Time Elapsed 00:00:09.65
  ```
- **Module Graph (`node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs`):**
  ```
  MODULE-GRAPH PASS: 26 modules, acyclic, all reachable from main.js, 1 module script tag
  ```
- **Boundary diff (`git diff --name-status 901a8b3f525159fa78da5daa7f762c6a0a646944..e5e01132303f9c8b4cd8fe7450f1909ddb5d12e1`):** **PASS — BOUNDARY CLEAN.** All 30 added/modified files stay strictly inside:
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/**` (14 modified)
  - `Tools/MultiRackSitkaP1Lab/tests/fullscreen-layout-ui/**` (2 added)
  - `specs/multi-2d-fullscreen-map-layout-v1/**` (5 added)
  - `Docs/Handoffs/MultiRack-Simulation-20261116/FullscreenLayout-20261201/**` (9 added)
  Zero edits to `Assets/**`, `Packages/**`, `ProjectSettings/**`, `src/Core/**`, `**/wwwroot/**`, `2D_Simulator_Strategic_Roadmap.md`, `SitkaP1.Ui.csproj`, or `main`; zero JS forestry/financial maths; zero API or save-schema changes.
- **2d-gate asset byte rules:** `multi.css` tail bytes `74 65 78 74 29 3b 20 7d` (`text); }`, no trailing LF); `multi.html` tail bytes `0a 3c 2f 68 74 6d 6c 3e` (`\n</html>`, no trailing LF).
- **Capability/secret leak check:** Grep across all committed handoff, spec, and test files found zero live ports, capability URLs, or tokens (only `<port>`/`<token>`/`<capability>` placeholders and redaction `sed` regex).

### 4. Full Gate Table (Reproduced at `e5e01132` in `rereview/after/`, 46 s)

| Gate | 1920×1080 | 1280×720 | Verdict |
|---|---|---|---|
| **G1 Map Height** | `map top 0.0px`; `1080/1080 = 100.0%`; scroll `1920x1080`; stacked bars removed=`true` | `map top 0.0px`; `720/720 = 100.0%`; scroll `1280x720`; stacked bars removed=`true` | **PASS** |
| **G2 Map Width** | open `1600/1920 = 83.3%`, inspector `320px`; collapsed `100.0%`; Learn re-expands=`true` | open `990/1280 = 77.3%`, inspector `290px`; collapsed `100.0%`; Learn re-expands=`true` | **PASS** |
| **G3 Horizontal Rack & Ruler** | `Rack 2 1444x289@y187`, `Rack 3 1444x289@y476`, `Rack 4 1444x289@y764` (`w>h`, stacked); `0–40 m` visible; `3` pills, `0` overlaps | `Rack 2 859x172@y182`, `Rack 3 859x172@y354`, `Rack 4 859x172@y526` (`w>h`, stacked); `0–40 m` visible; `3` pills, `0` overlaps | **PASS** |
| **G4 Compact Floating Nav** | `#map-nav 138x106px`, bottom-right, inside map, `7/7` controls, `rgba(12, 23, 37, 0.8)`, `#map-dock=false` | `#map-nav 138x106px`, bottom-right, inside map, `7/7` controls, `rgba(12, 23, 37, 0.8)`, `#map-dock=false` | **PASS** |
| **G5 Short Tree Label** | `0` raw `MA-` (map/competitors/header/Work Plan); header `"Rack 3 · Tree 114"` | `0` raw `MA-` (map/competitors/header/Work Plan); header `"Rack 3 · Tree 108"` | **PASS** |
| **G6 Minimal Species Hover** | `"Sitka spruce · R3-114"` (1 line, `27px`); `0` native/SVG titles, `0` banned texts | `"Sitka spruce · R3-108"` (1 line, `27px`); `0` native/SVG titles, `0` banned texts | **PASS** |
| **G7 Core Interaction** | Click `R3-114` `(732, 586)` → Crop toggle → Mark 2 (`R3-106, R3-121`) → Approve → Execute → `2` felled; `0` errors/CSP/404 | Click `R3-108` `(448, 391)` → Crop toggle → Mark 2 (`R3-106, R3-116`) → Approve → Execute → `2` felled; `0` errors/CSP/404 | **PASS** |
| **G8 Zero Completed Clutter** | `0` `COMPLETED`/`HISTORY LOG` after Execute & Year 1; `0` pills; `2` stumps as symbols | `0` `COMPLETED`/`HISTORY LOG` after Execute & Year 1; `0` pills; `2` stumps as symbols | **PASS** |
| **M1 Money-On Raw IDs** | *(runs once at final viewport)* | Prune + Fell queued; `#pane-plan` `100` visible texts, `0` raw IDs `[]`; History `0` raw IDs `[]` | **PASS** |

Additional INFO checks reproduced cleanly (`17 PASS, 0 FAIL, OVERALL: PASS`, zero console/CSP/404/5xx errors): Pan/Zoom (`1.1487×`, `N` pans `V 40.00 → 35.24 / 34.93 m`, `U` unchanged, Fit resets), single-rack focus (`1149x230px`, crown click re-expands collapsed inspector), and Money-On status pill (`Cash €12,000.00`, `40 / 40 hrs`).

### 5. Screenshot Re-Inspection & Authenticity Check

Opened and inspected `specs/multi-2d-fullscreen-map-layout-v1/assets/approved-fullscreen-layout-mockup.png` alongside all four refreshed PNGs committed at `e5e01132` (`1920x1080-panel-open.png`, `1920x1080-panel-collapsed.png`, `1920x1080-tree-hover.png`, `1280x720-panel-open.png`):

- **Exact authenticity match:** All four committed PNGs are **100% byte-for-byte SHA-256 identical** to our independent `rereview/after/` headless Edge captures:
  - `1280x720-panel-open.png`: `6a687d237835d0aabc110f60b1ade444d3b6757669af2b36b975c352e59aa4e8` (updated from `2bc58763`; visually confirms S-3 clean header wrap `Tree · DBH · CI` / `share` · `Distance` · `Crowding`).
  - `1920x1080-panel-open.png`: `6779d3f91df8ad13f7521b85326a2e7f7a3fcfba2c6c82114a9866b9170c010b` (320 px inspector appearance unchanged).
  - `1920x1080-panel-collapsed.png`: `4af69b77ea3a989538ccec2ff4ffe98e054656fdb3ff1dc04763c8ce9041e56d` (byte-identical to `2bc58763` because nothing in the collapsed 1920×1080 view changed; confirmed fresh by matching our independent capture).
  - `1920x1080-tree-hover.png`: `9b5abe3972088de72113401d5f50388ef60f3d01c485fdb149e51aa5070d3a99` (byte-identical to `2bc58763` because nothing in the hover view changed; confirmed fresh by matching our independent capture).

### 6. Residual Risks, Non-Blocking Observations & Untested Areas

- **Non-blocking observations noticed during extra B-3 / S-1 browser probes (pre-existing or outside Cycle 1 scope):**
  1. In `rereview/b3-tutorial-then-now.png`, a literal `"null"` text node renders below the Then-vs-Now table when `view.sessionId === snap.identity.sessionId`. This is pre-existing on base `901a8b3f` (`tutorial/runner.js:262-263` passing `null` to `box.replaceChildren(heading, table, caution)`), not introduced by this task; recommended for a small follow-up fix.
  2. At `1280×720` with **Money On** and the `290 px` inspector open (map pane `990 px` wide), the expanded top-right status pill (`Year 0 | €12,000.00 | 40 / 40 hrs | Avg DBH … | Advance Year`) slightly overlaps the right end of the top-left action pill (`Learn` / `⋯`). Does not occur at 1920×1080 or with Money Off; worth a follow-up polish pass for compact 720p Money-On spacing.
  3. The minor nit from the initial review (`multi.html` quick-search hint still says `"Select by exact tree ID (case-sensitive; press Enter)"` even though short labels work) was appropriately left untouched in this narrow repair cycle.
- **M1 scope note:** Automated gate M1 runs once (at 1280×720) and checks `#history-drawer` without executing a year first; post-execution Money-On Prune ledger formatting (S-1) was verified by our standalone probe (`rereview/probe-b3-s1.mjs`), not by M1 itself.
- **Untested areas (unchanged from initial review):** Legacy browser drivers (`ui-smoke-multiarea.sh`, `crown-ui`, `tutorial-part1-ui`, etc., expected to need hook updates); single-area woodland builder path (builder requires `>= 2` racks; single-rack focus was verified live); non-headless GPU rendering, keyboard-only tab traversal, screen-reader announcement pass, and viewports below `1024 px`.
