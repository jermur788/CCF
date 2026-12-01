# MULTI-2D-RENDERER-SEAM-F1F2-V1 — Independent Review (F-1 / F-2 follow-up)

- **Role:** Independent reviewer. I did not write the reviewed code, tests, spec amendment or handoff.
- **Review date:** 2026-12-01
- **Reviewed branch / HEAD:** `feat/multi-2d-renderer-seam-f1f2-v1` @ `519e33af8cf8a60b4142e73fa733fc343c505b7a` (matched `origin` on fetch)
- **Reviewed base:** `7ee308050517a7e0d546fbe0d32d3688a8e351b5` (`origin/feat/multi-2d-renderer-seam-v1`, unchanged on fetch). `origin/main` = `bdeb6a324acaf4129c10fb0846faac8b64974360` and `origin/integration/2d-sim` = `901a8b3f525159fa78da5daa7f762c6a0a646944`. Both were untouched.
- **Delta:** `git diff 7ee30805..519e33af`: 4 commits, 9 files, +1506 / −563.
- **Review branch:** `review/multi-2d-renderer-seam-f1f2-v1`. This file is the only change on it.
- **Task packet:** `/media/jer/Files/CCF/Orchestration/Multi-2D-RendererSeam-F1F2-20261201/packet-REVIEWER.md`
- **Host:** native Linux, .NET SDK 8.0.133, Node v26.14.0, Linux Chromium `/usr/bin/chromium`. There is no Windows Node and no Microsoft Edge. The lane volume `/media/jer/ZX20` is **exFAT**.
- **Evidence (outside the repository):** `/media/jer/ZX20/ccf-f1f2-review-scratch/`. It holds `scripts/` (my own harnesses), `ev/` (logs, captures, probes) and `mut/` (a scratch git copy used only for mutants). `/tmp` was 98 % full, so evidence went to ZX20. Chromium itself ran with `TMPDIR=/tmp` because it crashes when TMPDIR is on exFAT.
- **Implementer evidence:** I did **not** use `/tmp/ccf-f1f2-parity/` or `/tmp/ccf-seam-review/scripts/` for any result here. Every result below comes from my own harness, or from the repository's unchanged `tests/s0c-parity/drive-parity.mjs` and `tests/ui-smoke-multiarea.sh`.

## 1. INTEGRATION DECISION

```text
INTEGRATION DECISION
Status: NEEDS CHANGES
Gate: G2 (independent task-branch review of feat/multi-2d-renderer-seam-f1f2-v1 against FR-12…FR-14 / AC-9…AC-11; NOT an integration verdict)
Reviewed branch: feat/multi-2d-renderer-seam-f1f2-v1
Reviewed HEAD: 519e33af8cf8a60b4142e73fa733fc343c505b7a
Context commit: 519e33af8cf8a60b4142e73fa733fc343c505b7a (reviewed HEAD; reviewed base 7ee308050517a7e0d546fbe0d32d3688a8e351b5)
SPEC ID / STATUS: SPEC-multi-2d-renderer-seam-v1-V1 / VERIFYING
Reasons:
- BLOCKING R-1 (FR-12 "complete, read-only, frozen MapFrame"): the frame is frozen for scalars and tree items, but its geometry still aliases live, unfrozen store.state objects. These are rack polygons (main.js:351, a shallow slice), overlay/clear cell polygons (main.js:162/172/187/207), custom moisture cells (main.js:220, a shallow slice), moistureSite (main.js:222/395) and cellDetail.polygon (main.js:437; contract.js:245 makes only a shallow copy). Runtime probe: with Light overlay on, 1,947 of 3,015 objects reachable from the frame are the very same unfrozen objects as in state.stage4 / state.view. A write through frame.activeArea.polygon[0] was read back from store.state. The handoff's "no store.state handle" claim is therefore not true.
- F-1 PARTIALLY CLOSED: renderer-svg.js now draws strictly from the MapFrame (zero store imports and zero state reads), and the frame is complete. It is not read-only (R-1).
- F-2 CLOSED for its stated scope: all four store-write groups (setLegendExpanded, setCamera, setSelection, focusArea) and the dead onRankToggle fallback left the renderer. main.js commits shared state, and the renderer proposes camera changes through CAMERA_CHANGE. The structural guarantee that the renderer cannot mutate shared state still depends on fixing R-1.
- No forestry/ecology/economy derivation was re-implemented in the renderer (AC-10 PASS). Every moved expression was diffed against base and keeps the same selectors, conditions, rounding and formatting.
- Camera-intent loop: no oscillation, no double map render, and numerically identical camera. zoom/centre floats, zoom-state text, viewBox, crownLayerStats.fills and cameraSteps match base exactly in 132/132 probed states.
- Zero behavioural drift observed: my driver shows 132/132 body.outerHTML byte-identical base vs head (4 cells × 33 states: camera, legend/Escape/focus, tree click, anchored zoom, rank toggle, Escape-close, 4 overlays, lenses, area switch, single-lane, cycle-lane, resize). The repo drive-parity.mjs shows 36/36 byte-identical (selection, Work Plan draft→approve→execute, annual advance, dialogs). There were 0 console/page errors and 0 server stderr bytes. Focus after legend expand/Escape/hide is identical to base.
- The new smoke F-2 invariant is weak (R-2). A mutant that puts back the base legend, focusArea, SET and ZOOM store writes still passes the full smoke suite 377/377. Only the selection-write mutant is caught.
Required fixes / remaining gates:
- R-1 (required): make every object reachable from the MapFrame an owned, frozen copy. Copy and freeze polygon points, cell polygons, moisture cells, moistureSite (with its zones) and cellDetail.polygon in buildAreaFrame/buildMapFrame, or add a deep copy-and-freeze in createMapFrame. Add a smoke assertion that walks the frame and checks that every reachable object is frozen and !== any object reachable from store.state.
- R-2 (recommended, same cycle): strengthen the F-2 invariant (see §3).
- Non-blocking: R-3 (renderMapControls called twice per zoom/pan click), R-4 (commitFocusArea writes before validating), R-5/R-6 observations.
- After repair: a non-author delta re-review of R-1/R-2.
- Before integration: full build/2d-gate.sh (G0–G7) on a symlink-capable lane (exFAT cannot pass build-output-safety.sh C1). Also the Windows/Edge tests/s0c-parity/run-parity-edge.sh oracle, which is NOT TESTED on this host.
Integration target: origin/integration/2d-sim
Integrated HEAD:
Post-integration verification:
SPEC CONFORMANCE: FAIL
```

State: `IMPLEMENTED ON TASK BRANCH`, `REVIEWED`, `NOT INTEGRATED`, `NOT ACCEPTED`.

On packet §7 stop condition 3 ("the frame is a shallow freeze aliasing live store state"): the freeze is **not** shallow. Tree items, competition, legend, camera, drafts and every per-area array are owned frozen copies. Only the geometry and moisture leaves alias the store. I therefore completed the review and report the partial aliasing as the blocking finding R-1, instead of stopping without a verdict.

## 2. Verdicts on F-1 and F-2

| Finding | Verdict | Evidence |
|---|---|---|
| **F-1** — `render(frame)` must draw strictly from a complete, read-only `MapFrame` | **PARTIALLY CLOSED** | **Closed:** `renderer-svg.js` has no import from `store.js` or `api.js`, no `state.` reads, and no `hooks.` calls (the AC-9 greps exit 1). `renderMap` takes `lastFrame`/`frame.activeArea` and the per-area frame payloads. The 30-field frame plus the 22-field `MapAreaFrame` carries everything the renderer needs. Proof: 168/168 byte-identical DOM states versus base, including every overlay, lens, draft, rank and legend state. **Not closed:** the frame is not read-only. Geometry and moisture leaves alias live, unfrozen `store.state` objects (R-1), and a write through the frame reaches the store. |
| **F-2** — the controller owns shared-state writes; the renderer only proposes | **CLOSED** (for the four write groups) | The base renderer write sites were `setLegendExpanded` (legendExpanded/legendHidden + `hooks.renderAll` + `announce`), `setCamera` (FIT/ZOOM/PAN on zoom/centre), `setSelection` (selected/selectedJuvenile) and `focusArea` (areaId/zoom/centre). All are gone. The new owners are `main.js` `setLegendExpandedState` (:485), the `CAMERA_CHANGE` branch of `handleMapIntent` (:928), the `#zoom-fit` handler (:1593), `chooseTree` (:882), `chooseJuvenile` (:907), `closeInspection` (:1061) and `commitFocusArea` (:478). The renderer keeps only local `activeCamera`, `legendExpanded` and `lastFrame` projections. This is caveated by R-1: the "renderer cannot mutate shared state" property is not structurally enforced while the frame aliases store objects. |

## 3. Findings

### R-1 — BLOCKING — the MapFrame is only partly read-only: geometry aliases live `store.state`

- **Files:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:351` (`polygon: Object.freeze(area.polygon.slice())` freezes a new array whose points are the live `state.view.areas[i].polygon[j]` objects). Also `main.js:162/172/187/207` (`polygon: cell.polygon` is the live `state.stage4.areas[i].ground[j].polygon`), `main.js:220` (`area.moistureCells.slice()`, whose elements are live), `main.js:222` + `:395` (`moistureSite` is the live `scotsPine/birchAlder.site` object), `main.js:437` (`polygon: state.cellDetail.polygon`) and `map/contract.js:245` (`Object.freeze({ ...f.cellDetail })`, a shallow copy).
- **Evidence:** I built a scratch probe copy (outside the repo) whose only change is `globalThis.__ccfLastFrame = frame` in `renderFrame`. I walked every object reachable from the last frame and compared object identity with every object reachable from `store.state`:
  - After the 33-state drive, overlay off (`ma-1` and `ma-1-mixed`, 1920×1080): 694 objects, 685 frozen, **9 unfrozen, and all 9 are `===` store objects** (`frame.activeArea.polygon.#` and `frame.visibleAreas.#.polygon.#` are `state.view.areas.#.polygon.#`).
  - With Light overlay plus Inspect Cell mode (`ma-1`, 1920×1080): **3,015 objects, 1,068 frozen, 1,947 unfrozen and all 1,947 are `===` store objects**. They include 383 `overlayCells.#.polygon` arrays and 1,555 polygon points, all identical to `state.stage4.areas.#.ground.#.polygon(.#)`.
  - Write-through experiment: `frame.activeArea.polygon[0].__rvProbe = 42` was then visible as `store.areaView(areaId).polygon[0].__rvProbe === 42` → **`seenInStore: true`**. Tree items are frozen (writes are rejected).
- **Why blocking:** FR-12 requires a "complete, read-only, frozen `MapFrame`". The handoff states the frame has "no `store.state` handle". The packet (§4.1) names this exact pattern. Today's renderer does not write to these objects: I found no assignment, `delete` or in-place `sort/reverse/splice` on frame data in `renderer-svg.js`. But the next renderer (the Angled 2.5D work this seam exists for) is exactly the code that would project or transform polygons. An in-place `p.xm = …` there would silently corrupt Core-owned view and ground data.
- **Fix:** In `buildAreaFrame`, map polygon points to frozen copies (`Object.freeze({ xm, zm })` / `{ u, v }`), and freeze copies of cell polygons, moisture cells, `moistureSite` (including `zones`) and `cellDetail.polygon`. Alternatively, add one deep copy-and-freeze step in `createMapFrame`. The cost is small: about 240 cells × 5 points per area per `renderAll`. Add a smoke assertion that walks a real frame (with an overlay on) and fails on any unfrozen object or any object identical to one reachable from `store.state`.

### R-2 — non-blocking (fix in the same cycle) — the new F-2 smoke invariant is mostly vacuous

The new assertions, verbatim (`tests/ui-smoke-multiarea.sh:1577-1600`):

```js
if (MAP_INTENT_KINDS.CAMERA_CHANGE !== 'camera-change' || MAP_CAMERA_COMMANDS.SET !== 'set') { throw … }
const camIntent = assertMapIntent(createMapIntent(MAP_INTENT_KINDS.CAMERA_CHANGE, { zoom: 1.5, centre: { u: 10, v: 20 } }));
if (camIntent.zoom !== 1.5 || camIntent.centre.u !== 10 || camIntent.centre.v !== 20) { throw … }
const emptyFrame = createMapFrame({});
if (!Object.isFrozen(emptyFrame) || !Array.isArray(emptyFrame.visibleAreas) || emptyFrame.elevationConvention.defaultM !== 0) { throw … }
// F-2 runtime invariant: calling renderer contract methods directly must not mutate store.state.
const prevLegend = storeState.legendExpanded;
const prevZoom = storeState.zoom;
const prevAreaId = storeState.areaId;
const prevSelSnap = JSON.stringify(storeState.selected);
svgRenderer.setLegendExpanded(!prevLegend, false);
svgRenderer.setLegendExpanded(prevLegend, false);
svgRenderer.setSelection(createMapSelection('tree', 'MA-FAKE', 'FAKE-1'), { redraw: false });
svgRenderer.focusArea('MA-FAKE', { redraw: false });
svgRenderer.setCamera({ kind: MAP_CAMERA_COMMANDS.SET, zoom: prevZoom, centre: null });
if (storeState.legendExpanded !== prevLegend || storeState.zoom !== prevZoom || storeState.areaId !== prevAreaId || JSON.stringify(storeState.selected) !== prevSelSnap) { throw … }
```

Judgement: the constant and intent-payload checks are real. The frozen-frame check only tests `createMapFrame({})`, an empty frame, so it cannot see R-1. The "state untouched" invariant does snapshot and compare (it is not a truthy check), but only one of its four probes can fail:
- The legend is toggled to `!prev` and then back to `prev`, so a renderer that writes `state.legendExpanded` ends where it started.
- `focusArea('MA-FAKE')` is rejected by validation before the base-style write point.
- `SET` writes the same `prevZoom` back, and `centre`, `legendHidden` and `selectedJuvenile` are never compared.
- No `ZOOM`/`PAN`/`FIT` command is exercised. Those were the base camera write sites.

**Empirical mutant check** (a scratch git copy of `519e33af` outside the repo; built, then the unchanged full smoke suite run against it):

| Mutant | Store writes added to `renderer-svg.js` | `ui-smoke-multiarea.sh` |
|---|---|---|
| A | base-equivalent `legendExpanded`/`legendHidden` (setLegendExpanded), `areaId` (focusArea after validation), `zoom`/`centre` (SET) and `zoom`/`centre` (ZOOM) | **PASS 377/377 (not detected)** |
| C (control) | `selected[areaId] = id` in setSelection | FAIL 299/1, "F-2 violation" (detected) |

The static AC-9 greps would catch mutant A only through its `import … from '../store.js'` line. Its writes go through a renamed binding (`MUT.zoom = …`), which `state\.[A-Za-z_]` does not match. Neither the greps nor the runtime check can catch a write through an aliased frame object (R-1).
**Fix:** take a full `structuredClone` snapshot of `legendExpanded`, `legendHidden`, `zoom`, `centre`, `areaId`, `selected` and `selectedJuvenile`. Call each method with values that differ from the current state (one legend flip, `focusArea` on a known other area, `SET` with a different zoom/centre, and `ZOOM`/`PAN`/`FIT` with an intent spy or unmounted deps), and compare after every call. Add the frame-alias walk from R-1.

### R-3 — non-blocking — `renderMapControls` runs twice per zoom/pan click

- **Files:** `main.js:932` (inside the `CAMERA_CHANGE` handler) plus the click handlers at `main.js:1591-1601`, which call it again on `setCamera(ZOOM|PAN)`'s return value.
- **Evidence:** the map render is **not** doubled: `crownLayerStats.cameraSteps` and `fills` match base in all 132 states. But DOM mutation records under `#map-pane` are +1/+2 on 34 camera states. A mutation-detail run (`ma-1`, 1920×1080) attributes every extra record to `attributes pan-*@disabled`, which is `disabled = true` written again on an already-disabled pan button. The final DOM is byte-identical.
- **Fix:** keep one owner. Either the click handlers ignore the return value of intent-emitting commands, or the intent handler skips `renderMapControls`.

### R-4 — non-blocking — `commitFocusArea` writes before validating

- **File:** `main.js:478-483`. Base `focusArea` returned `false` without writing when the area was unknown. `commitFocusArea` now writes `areaId`/`zoom`/`centre` unconditionally and ignores the renderer's boolean. Today every caller pre-validates (`showArea` uses `overviewArea(areaId)`, and `chooseTree` uses `treeIn(areaId, …)`), so I could not reach this path. **Fix:** validate in `commitFocusArea` (or check the renderer's return value) to keep base semantics.

### R-5 — observation — transitive module edge to `store.js`

`renderer-svg.js` imports `el`, `fixed`, `n3`, `setAttributes` and `svg` from `dom.js`, and `dom.js:2` imports `state` from `store.js`. The helpers the renderer uses are pure, and FR-14/AC-9 forbid only direct imports, so this is compliant. A second renderer that reuses `dom.js` would still load `store.js`. This is worth noting for the 2.5D work.

### R-6 — observation — camera commands now read the last frame, not live state

`setCamera` ZOOM/PAN compute from `lastFrame` (`frame.activeArea`, `frame.cameraAnchor`), whereas base read `currentArea()` and `selectedId()` live. Every state change I drove is followed by `renderAll()`, so I observed no drift. There is a theoretical stale window during an asynchronous multi-lane area load, between `commitFocusArea` and the next `renderAll`, where a camera click would act on the previous frame.

### Checked, no finding

- **Derived logic (packet §4.2):** I compared each moved expression with its base renderer original. The comparison covers `treeLife`/`standsAsSnag`/`lifeKey`/`deadwoodStageIndex` (same `status === 'NaturalDead' && deadwoodLifecycle()` gate and the same `NO_STEM` fallback); `pruneStatusOf().planState`; deadwood log filtering, title, `fixed(…, 3)`, wind bearing and `Math.round(b) % 360`; the light ramp (same 14 samples and `#7f3b4a`/0 fallback); `lightPaint` per cell; undergrowth `opacityText(Math.min(0.95, 0.2 + 0.75 * cover))`; seedling `S/O/B` tags; clear cells and spared seedlings; spot and planting orders (same pending-then-approved order); `currentMoistureSite`; lens gating of moisture; legend keys, flags and custom classes; the map status text (same branch order); competition `blockedReason || planLocked || frozenNow`; and `cameraAnchor = itemOf(areaId, selectedId())`. Each keeps the same selectors, conditions and formatting. `renderer-svg.js` holds only presentation math (crown hashing, layout, viewBox, `worldFromMap`). **No re-implementation was found.**
- **Camera intent loop (packet §4.3):** `SET` never emits an intent, so there is no loop. `FIT` from the button goes straight to `SET`. ZOOM/PAN compute `nextCentre` with `viewBox(frame, area, zoom, centre)`, which is algebraically the base two-step `state.centre` update. My probes match exact float equality on `zoom` and `centre` at every step (e.g. `1.148698354997035`, `{u: 51.82722865689658, v: 24.8433550163231}`), and the viewBox strings match too. The only camera inputs are the zoom/pan/fit buttons. There is no wheel or keyboard zoom: the only wheel listener (`main.js:1513`) just stops propagation.
- **Legend / focus / call order (packet §4.4):** the order is state write → DOM attributes (workspace, panel, toggle, hide) → `renderAll()` (only if `state.view`) → focus → `announce`, the same sequence as base. The symbol count is now taken before `renderAll` from the previous frame's legend spec, but that spec does not depend on `legendExpanded`. Focus after expand is `legend-hide`, after Escape `legend-toggle`, and after "× Collapse" `legend-toggle`, identical to base in all 4 cells.
- **Selection ownership / F-3 (packet §4.5):** `closeInspection` writes the same `delete selected[aid]; selectedJuvenile = null` as base, so F-3 is unchanged (not worse). Click → select → inspect → zoom-anchored → rank → Escape-close → re-render is DOM-identical to base.
- **Scope (packet §4.8):** I checked the forbidden paths (`src/Core/**`, `src/Ui/wwwroot/**`, `fixtures/**`, `Assets/`, `Packages/`, `ProjectSettings/`, `Docs/Project/`, `Tools/MultiRackSitkaLab/`, the roadmap) and `store.js`. None appears in the 9 changed files. The module count is 26 at base and 26 at HEAD.

## 4. Acceptance matrix

| AC | Result | Evidence |
|---|---|---|
| AC-9 zero-coupling greps | **PASS** | All three greps return no output (exit 1). A bonus `api`/`hooks.` grep is also empty. The only `state` words are `data-*-state` attributes and `zoom-state`. |
| AC-10 zero derived forestry in renderer | **PASS** | §3 "Derived logic": no selector is defined or imported in the renderer, and each moved expression is equivalent. |
| AC-11 Chromium DOM & pixel parity vs `7ee30805` | **PASS (DOM exact; pixels within observed noise)** | See the parity notes below the table. |
| FR-12 complete, read-only, frozen MapFrame | **FAIL** | R-1. |
| FR-13 controller owns shared state | **PASS** | §2 F-2. The runtime test of this property is weak (R-2). |
| FR-14 no store/api import, no `state.`/`hooks.` in renderer | **PASS** | Same as AC-9. R-5 is an observation only. |
| AC-1 build 0W/0E | **PASS** | `MultiRackSitkaP1Lab.sln` and `src/Ui/SitkaP1.Ui.csproj` both report 0 Warning(s), 0 Error(s). |
| AC-2 Core/Save tests | **NOT TESTED** | Excluded by packet §5. Zero `src/Core/**` diff since `7ee30805`. |
| AC-3 module graph | **PASS** | `MODULE-GRAPH PASS: 26 modules, acyclic`. |
| AC-4 ui-smoke-multiarea.sh | **PASS** | `OVERALL: PASS (377 passed, 0 failed)`. Its F-2 invariant is weak (R-2). |
| AC-5 static audit | **PASS** | `main.js` has no `getScreenCTM`/`DOMPoint`/`createElementNS`/`viewBox`/`SVG_NS`. `main.js:14` is the only importer of `renderer-svg.js`. The callsite map shows `directHelperCount: 0`. |
| AC-6 frozen anchors | **NOT RE-RUN** | Zero diff under `src/Core/**` and `fixtures/**` since `7ee30805`, so the inputs are unchanged. The hashes were not recomputed (packet §5). |
| AC-7 targeted browser checks at both resolutions | **PASS (Linux Chromium substitute)** | Covered by the AC-11 runs. |
| AC-8 forbidden paths vs `901a8b3f` and Core vs `7ee30805` | **PASS** | Both `git diff --name-only` checks list 0 files. |

AC-11 parity notes:

- **My driver** (4 cells: `ma-1`/`ma-1-mixed` × 1920×1080/1280×720, 33 states each) shows **132/132 `body.outerHTML` byte-identical**. Probe fields (zoom, centre, areaId, selected, selectedJuvenile, legendExpanded/Hidden, overlay, lens, singleLaneMode, focus, viewBox, zoom-state, crownLayerStats) are identical. The one exception is the R-3 mutation counts. There were 0 page errors.
- **Repo `drive-parity.mjs`** (same 4 cells × 9 states) shows **36/36 HTML byte-identical** with 7/7 PASS per cell, zero console/CSP errors and 0 server stderr.
- **PNGs:** 10/36 are byte-identical. The largest base-vs-head difference is 134 px of 2,073,600. One head-vs-head repeat already differs by up to 79 px, with the same spread pattern and a max channel delta of 50. Most base-vs-head differences have a channel delta of 1–4. With byte-identical DOM, I classify these as raster noise. They are not pixel-exact, and not proven beyond that single-repeat noise sample.

## 5. Verification log

All commands were run by me on this host. Lane = `/media/jer/ZX20/ccf-2d-lanes/CCF-Multi-2D-RendererSeamF1F2-Review-20261201`; `S` = `/media/jer/ZX20/ccf-f1f2-review-scratch`.

| # | Command | Exit | Result |
|---|---|---|---|
| 1 | `git fetch origin; git rev-parse origin/{feat/multi-2d-renderer-seam-v1,feat/multi-2d-renderer-seam-f1f2-v1,main,integration/2d-sim}` | 0 | `7ee30805…`, `519e33af…`, `bdeb6a32…`, `901a8b3f…`, all as the packet states |
| 2 | `git diff --stat / --name-only 7ee30805..519e33af` (plus forbidden-path filter) | 0 / 1 | 9 files; the forbidden filter matched nothing |
| 3 | `dotnet --version` | 0 | `8.0.133` |
| 4 | `build/build-p0-core-ref.sh` (TMPDIR=$S/tmp) | 0 | `.p0ref/SitkaLab.Core.dll sha256=9a99f781…` (git-ignored) |
| 5 | `dotnet build src/Ui/SitkaP1.Ui.csproj --nologo` (HEAD) | 0 | 0 Warning(s), 0 Error(s) |
| 6 | the same at base (`git archive 7ee30805` into `$S/base`) | 0 | 0 Warning(s), 0 Error(s) |
| 7 | `dotnet build MultiRackSitkaP1Lab.sln --nologo` | 0 | 0 Warning(s), 0 Error(s) |
| 8 | `node build/2d-gate/module-graph.mjs` | 0 | `MODULE-GRAPH PASS: 26 modules, acyclic, all reachable from main.js, 1 module script tag` |
| 9 | `grep -n "from '.*store" …/renderer-svg.js` | 1 | empty |
| 10 | `grep -n "state\.[A-Za-z_]" …/renderer-svg.js` | 1 | empty |
| 11 | `grep -nE "(^\|[^A-Za-z0-9_])state\s*=" …/renderer-svg.js` | 1 | empty |
| 12 | `DOTNET=$(command -v dotnet) TMPDIR=$S/tmp tests/ui-smoke-multiarea.sh $S/ev/smoke-head` | 0 | `OVERALL: PASS (377 passed, 0 failed)` |
| 13 | `$S/scripts/run-cells.sh base/head … review` (my `review-drive.mjs`, 4 cells × 33 states each) | 0 / 0 | 8/8 cells rc=0, errors=0, server stderr 0 bytes |
| 14 | `python3 -I $S/scripts/compare.py $S/ev/rv-base $S/ev/rv-head` | 0 | `HTML IDENTICAL 132 DIFFERENT 0`; `PROBE STATES 132 FIELD DIFFS 34` (all `muts` +1/+2); `PAGE ERRORS 0` |
| 15 | `$S/scripts/run-cells-pp.sh base/head/head2 … parity` (repo `drive-parity.mjs`, `EDGE=/usr/bin/chromium`) | 0 / 0 / 0 | 12/12 cells `7 passed, 0 failed`; HTML base vs head 36/36 identical; head vs head2 36/36 identical; PNG max 134 px base-vs-head, 79 px head-vs-head2 |
| 16 | first attempt of #15 with TMPDIR on exFAT | 1 | `Edge did not expose a page target`: a harness environment fault (Chromium crashes with an exFAT TMPDIR), not a product result. Re-run as #15. |
| 17 | `$S/scripts/run-cells-probe.sh probe… --frame-probe` (scratch probe build of 519e33af + 1 hook line) | 0 | R-1 numbers: 9/694 and 1,947/3,015 aliased, `seenInStore: true` |
| 18 | `$S/scripts/run-cells-md.sh mdb/mdh` (mutation-record detail, `ma-1` 1920×1080) | 0 / 0 | the extra records are all `attributes pan-*@disabled` (R-3) |
| 19 | mutant A then C in `$S/mut` (scratch git copy): `dotnet build` + full `tests/ui-smoke-multiarea.sh` | 0 / 0 (A); 0 / 1 (C) | A: `PASS (377 passed, 0 failed)`. C: `FAIL (299 passed, 1 failed)`, "F-2 violation". The original renderer was restored in the scratch copy afterwards. |
| 20 | `git status --short` (lane) | 0 | clean before writing this file; only git-ignored `.p0ref/`, `bin/` and `obj/` were added |

**Not run, with reasons:**

- `tests/s0c-parity/run-parity-edge.sh` (Windows/Edge oracle): **NOT TESTED**. There is no Windows Node or Microsoft Edge on this Linux host, so I did not attempt it. The Linux Chromium runs above are a substitute, not the oracle.
- `build/2d-gate.sh`: not run (packet §5). It cannot pass `build-output-safety.sh` C1 on exFAT.
- `selftest.sh`, Unity, and `SitkaP1.Core.Tests`/`Phase1Save.Tests`: not run (packet §5). Zero Core diff.
- I did not read or run the implementer's `/tmp/ccf-f1f2-parity/verify-f1f2-live.mjs` or the older `/tmp/ccf-seam-review/scripts/`.

## 6. Residual risk

- Until R-1 is fixed, any renderer-side in-place geometry edit silently corrupts `state.view` / `state.stage4`. Neither the AC-9 greps nor the smoke suite would detect it.
- Even after R-2 is fixed, the runtime F-2 check covers the contract methods only. It does not cover writes through frame data, so R-1's frame walk is the real guard.
- R-6: the camera reads a stale frame during asynchronous multi-lane loads. This is not reproduced; it is a theoretical risk.
- Parity is proven on Linux Chromium only, with 2 experiments (`ma-1`, `ma-1-mixed`). Custom-woodland moisture grids and Scots pine / birch-alder moisture sites were not exercised in the browser. Their moved code was reviewed by diff only.
- PNG equality is shown within one observed self-noise sample, not pixel-exact.
- The handoff overstates the frame's read-only property ("no `store.state` handle"). Its parity claims match what I reproduced independently.

## 7. Provenance

- **Requested:** T3 Code / claudeAgent / `claude-opus-5-5` / effort=high (packet ROUTING line)
- **Selected:** `claude-opus-5-5` (session model as reported by the harness)
- **Resolved:** Claude Opus 5.5 (`claude-opus-5-5`), per the session environment
- **Executed:** Claude Opus 5.5. Effort is **UNKNOWN**: the harness does not report the executed reasoning effort per turn.
- **Independence:** I did not author `feat/multi-2d-renderer-seam-f1f2-v1`. That work is Gemini 4 Neon per the handoff. I did author the earlier review that raised F-1 and F-2 (`review/multi-2d-renderer-seam-v1` @ `b74ebc53`), so this review checks closure of my own findings. No native subagents and no T3 delegation were used.
