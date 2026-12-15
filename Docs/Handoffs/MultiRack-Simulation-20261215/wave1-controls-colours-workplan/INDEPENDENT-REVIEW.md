# Wave 1 Independent Review

Independent cross-family review of Wave 1 (`feat/multi-2d-wave1-controls-colours-workplan-20261215`) on dedicated review branch `review/multi-2d-wave1-controls-colours-workplan-20261215`.

## Reviewed candidate and anchor verification

| Reference | Verified SHA / Digest |
| --- | --- |
| Reviewed feature candidate HEAD | `0b377eeebc9e19dc0e47c6354bad260a00bfdf44` |
| Implementation and tests commit (first parent) | `39b24f6ae8c4837501b96065338919b6944221ea` |
| Base / `origin/integration/2d-sim` | `0bc1eff8ba41db09283df116721bddbdfffc6530` |
| Canonical project context | `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` |
| Protected `origin/main` (start and finish) | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Read-only `Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` SHA-256 (start and finish) | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |

## Reviewer provenance

This review ran in a fresh, separate cross-family child thread with zero shared history from the implementation builder and zero sub-delegation.

| Field | Value |
| --- | --- |
| Review thread | [Wave 1 independent review](t3-thread://v2/ac150346-a782-45eb-8cae-4e08fe9bab79/thread:delegated-task:command%3Amcp%3Add6a24c3-0f72-490b-828e-047597262866%3Adelegate-task%3ACCF-MULTI-2D-WAVE1-20261215%253Areview%253A01) |
| Coordinator thread | [Camera Framing and Rack Focus Controls](t3-thread://v2/ac150346-a782-45eb-8cae-4e08fe9bab79/3bcb6453-8240-4861-9843-f03a594260b4) |
| Builder thread (separate family) | [Wave 1 implementation](t3-thread://v2/ac150346-a782-45eb-8cae-4e08fe9bab79/thread:delegated-task:command%3Amcp%3Add6a24c3-0f72-490b-828e-047597262866%3Adelegate-task%3ACCF-MULTI-2D-WAVE1-20261215%253Abuilder%253A02) |
| Reviewer conversation ID | `54ccef26-970d-4b0a-b71d-eb54b9e25cd2` |
| Requested model and effort | Antigravity Gemini 4 Neon, High effort (Medium fallback) |
| Selected model and effort | Antigravity Gemini 4 Neon, High effort (`thought_level: high`) |
| Resolved model and effort | Antigravity Gemini 4 Neon, High effort (dispatch receipt and runtime settings) |
| Executed model and effort | Runtime harness reports Gemini 4 Neon (High); independent post-run execution telemetry is `UNKNOWN` prior to coordinator reconciliation |

## Scope, file fence, math, and terminology audit

- **File fence (`0bc1eff8ba41db09283df116721bddbdfffc6530..0b377eeebc9e19dc0e47c6354bad260a00bfdf44`)**: 23 files changed across the two commits (14 UI files, 7 test files, `BUILD-HANDOFF.md`, and `routing-ledger.jsonl`). Every file sits inside the authorized writable paths. `view25d/geometry.js`, `view25d/surround.js`, Core/C# UI, `.csproj`, `wwwroot`, `Assets`, `Packages`, `ProjectSettings`, `Docs/Project`, and `.p0ref` are untouched. Tutorial edits (`01-reading-releasing.js`, `02-next-generation.js`) contain DBH wording replacements only.
- **API and engine math**: Zero forestry, competition, growth, or eligibility math added in JS. Engine-provided `quadraticMeanDbhCm`, candidate lists, competition rankings, and pruning eligibility remain authoritative.
- **Terminology and hygiene**: Newly added player-facing copy uses `rack` terminology (no `lane` or `corridor` regressions). `git diff --check` is clean, and zero personal names or host filesystem paths appear in committed files or commit messages.
- **Test effectiveness**: Unit suites and headless Chromium drivers exercise real engine payloads, real WebGL rendering/material and badge-atlas readbacks, physical mouse/keyboard inputs, both `1920x1080` and `1280x720` viewports, console/page-error zero checks, and horizontal-overflow checks.

## Six-deliverable conformance audit

1. **Stand Inspection entry and exit (`adapter.js`, `main.js`, `turntable.js`) — PASS**
   - Removed the forced 40-degree reset (`INSPECTION_OPEN_POLAR_RAD`). Entry via `I`, physical middle-click, and the `Inspect` button retargets the selected tree while preserving both `polarAngleDeg` and `azimuthAngleDeg` from both straight Overhead (`< 1°`) and arbitrary orbited angles.
   - `workingCameraOf()` captures the exact camera position alongside pose, zoom, `overhead`, and `minPolarAngle`; `finishCropInspection()` restores them immediately without snap or bounce, verified both immediately on exit and after settling across `I`, `Close`, `Esc`, `Fit`, and middle-click.
   - `Shift+T` toggles inspection tags (`inspectStandKeyAction`), freeing `T` to invoke Overhead consistently from Stand Inspection as well as the stand view.
2. **Overhead framing via `T` and Overhead button (`main.js`, `adapter.js`) — PASS**
   - `showOverheadView()` and `snapOverhead()` set `polarAngleDeg < 1°` (`OVERHEAD_POLAR_RAD = 1e-4` rad).
   - With a selected tree, the camera centres on `(tree.xm, tree.zm)` and sets zoom for a 9 m radius (18 m visible height at 16:9, matching the ~8–10 m neighbourhood target), raising `controls.maxZoom` when needed for large stands.
   - Without a selected tree, the camera frames the full stand footprint straight from above (including elongated stands rotated end-on via `MIN_ZOOM` floor in `overheadFitZoom`), with all rack vertices verified inside the canvas.
3. **Explicit `activeRackId`, Active Rack pill, rack boundary, and candidate overlay scoping (`store.js`, `main.js`, `multi.html`, `multi.css`, `adapter.js`) — PASS**
   - `state.activeRackId` is the single backing focus value (aliased by `state.areaId`), reset in `resetSessionUiState()` so new and loaded woodlands initialize to Rack 1 (`areas[0].areaId`).
   - Syncs two ways with `Q`/`E` and clicking a tree in another rack (verified on both 2-rack and multi-rack paths).
   - Compact `#active-rack` pill (`Active Rack N`, `#12302B` / `#EEF3E6`) sits inside `#view25d-tools` without overflow or overlap at 1080p and 720p; `styleStandMarks()` highlights `rack-border:<activeRackId>` (`#eef3e6`, opacity `0.6`).
   - Both `candidateHaloLists()` and `inspectCandidatesIn()` scope Crop and Habitat Candidate overlays strictly to `state.activeRackId` (verified with Rack 1 having 19 Crop / 1 Habitat and Rack 2 having 15 Crop / 0 Habitat candidates).
4. **Exact rank palette and overlap semantics (`contract.js`, `adapter.js`, `competitor-badges.js`, `turntable.js`, `fell-draft.js`, `map-key.js`, `main.js`, `multi.css`) — PASS**
   - Single shared `COMPETITOR_COLOURS` (`#d94848`, `#e66c37`, `#f09336`, `#f2b84b`, `#eed268`) applied across overhead rings (`mg-overhead-marker-dotted`, inset `0.82x`), overhead competitor connector arcs (`mg-link-*`), overhead rank badges (atlas pixel readback verified; zero blue/purple even when approved), Stand Inspection floor rings/sleeves/links/tags/ring legend, and right-hand 1–5 Competitors panel (rank numeral, strength label, share bar).
   - Crop reserves `#f5d57a` gold plus `C` badge in stand view and double solid ring in Stand Inspection and ring legend; Habitat uses `#3f9b54` / `#6fbf73` green; approved work items reserve `#88c5e8` pale blue with distinct radii/rings verified in rendered screenshots when Crop, Habitat candidate, approved Prune, approved Fell, and rank 1–5 indicators overlap.
5. **Approved Work Plan layout and collapsed per-rack orders (`work-plan.js`, `multi.css`) — PASS**
   - Before Execute, `#pane-plan .plan-sheet:has([data-plan-state="approved"])` moves `.plan-commit-bar` (Cancel/Edit/Execute controls) above `.plan-sheet-body`, places `[data-metric="basal"]` first in `#plan-metrics`, hides the pending-orders collapse, and resets `plan-sheet-body.scrollTop = 0`.
   - Per-rack approved felling and pruning orders collapse behind closed `<details class="work-plan-orders-collapse">` summaries (`Approved felling orders (N tree/trees)`, `Approved pruning orders (N tree/trees)`). Verified both closed default state and interactive expansion with real approved felling and pruning items before Execute at 1080p and 720p.
6. **Mean DBH user-facing terminology (`panels/time-history.js`, `main.js`, `tutorial/lessons/01-reading-releasing.js`, `tutorial/lessons/02-next-generation.js`) — PASS**
   - Replaced user-facing `Quadratic mean DBH` / `quadratic mean DBH` across History charts, paired-bar readouts, engine-supplied `diameterMetricNote` / `wholeWoodlandNote` display strings, tutorial lessons, and the rendered Encyclopedia `average-dbh` technical article while leaving the engine field `quadraticMeanDbhCm` unchanged.

## Independent verification reproduction

Run from `Tools/MultiRackSitkaP1Lab` on Linux with Node `v26.15.0` (`NODE_OPTIONS=--no-warnings`), pinned .NET SDK `8.0.133`, Chromium `156.0.8078.79`, and `CCF_ANGLE=gl WAVE2_ANGLE=gl`. Browser drivers ran sequentially with ephemeral loopback servers, isolated temporary profiles, clean `SIGINT` shutdowns, and without touching reserved ports `:33767`, `:43649`, or `:46593`. External evidence is stored under `Verification/Multi2D-Wave1-Controls-20261215/reviewer/`.

### Build, module graph, and unit suites

| Check | Command | Result |
| --- | --- | --- |
| Clean Release | `dotnet clean src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers` | PASS (0 warnings, 0 errors) |
| Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers` | PASS (0 warnings, 0 errors) |
| Module graph | `node build/2d-gate/module-graph.mjs` | PASS (46 modules, acyclic, all reachable from `main.js`, 1 module script tag) |
| Stand Inspection unit suite | `node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | 21 passed, 0 failed |
| Time-safety & shortcuts unit suite | `node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | 60 passed, 0 failed |
| Candidate cycling unit suite | `node tests/candidate-cycling/candidate-cycling.test.mjs` | 81 passed, 0 failed |
| Camera & Rack 1 recovery unit suite | `node tests/playtest-camera-rack1-recovery/playtest-fixes.test.mjs` | 3 passed, 0 failed |
| Wave 1 controls/colours/workplan unit suite | `node tests/wave1-controls-colours-workplan/controls.test.mjs` | 4 passed, 0 failed |
| **Total unit checks** | | **169 passed, 0 failed** |

### Headless browser checks (sequential, both viewports)

| Browser suite | `1920x1080` | `1280x720` | Suite total | Evidence directory under `reviewer/` |
| --- | ---: | ---: | ---: | --- |
| Focused Wave 1 (`drive-wave1.mjs`) | 30/30 | 30/30 | 60/60 | `wave1/`, `browser/wave1.log` |
| Full Stand Inspection (`drive-wave2.mjs`) | 28/28 | 28/28 | 56/56 | `wave2/`, `browser/wave2.log` |
| Stand Inspection task 2 (`drive-wave2.mjs --task2`) | 12/12 | 12/12 | 24/24 | `task2/`, `browser/task2.log` |
| Controls and tutorial (`drive-controls-tutorial.mjs`) | 14/14 | 14/14 | 28/28 | `controls/`, `browser/controls.log` |
| Camera and Rack 1 recovery (`drive-playtest-fixes.mjs`) | 13/13 | 13/13 | 26/26 | `camera-1920x1080/`, `camera-1280x720/`, `browser/camera-*.log` |
| **Total browser checks** | **97/97** | **97/97** | **194/194** | Zero console/page errors, zero horizontal overflow |

**Timing assessment (`drive-wave2.mjs`)**: Under sequential execution with the unmodified 50 ms threshold, Stand Inspection exit timings measured well within budget at both viewports: `Esc` 16.3 ms (`1080p`) / 17.8 ms (`720p`), `Close` 26.4 ms (`1080p`) / 21.7 ms (`720p`), and `Fit` 14.2 ms (`1080p`) / 16.6 ms (`720p`). This corroborates that the builder's earlier >50 ms `Close` readings during concurrent runs were load-sensitive harness timing variance rather than a product defect.

**Skipped gates (per assignment)**: `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, full `2d-gate.sh`, `pack-trees.py`, and Unity.

## Findings

Zero blockers were found. The following non-blocking observations are recorded for future maintenance:

| ID | Severity | Area / File | Evidence and observation | Suggested follow-up |
| --- | --- | --- | --- | --- |
| `W1-NB-01` | Low (Non-blocking) | `tests/stage1-playtest-polish/stage1-polish.test.mjs:158`, `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs:183-184` | Two historical test suites outside the Wave 1 required test list still assert the retired strength-based `RIVAL_CODING.{Strong,Moderate,Low}.colour` (`#e2603e`, `#e9a83b`, `#86c3cc`), which Deliverable 4 deliberately replaced with rank-based colours and zero blue/purple. | Update those historical assertions to expect `COMPETITOR_COLOURS` when those suites are next scheduled. |
| `W1-NB-02` | Low (Non-blocking) | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:3519-3526`, `src/Ui/multi/encyclopedia/topics.js:363` | Because `encyclopedia/topics.js` was outside the Wave 1 file fence, `main.js` applies a `MutationObserver` on `#ency-article` to replace `quadratic mean DBH` with `Mean DBH` in rendered `<p>` tags. Verified working in headless Chromium. | When `encyclopedia/topics.js` is next writable, update line 363 directly and remove the `MutationObserver` workaround. |
| `W1-NB-03` | Low (Non-blocking) | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/controls.js` | Because `tutorial/**` was strictly fenced to DBH copy only, the Controls lesson still describes `T` as fitting the stand and omits the selected-tree centering case (already noted in `BUILD-HANDOFF.md`). | Align the Controls lesson copy for `T` and `Shift+T` in a future tutorial pass. |
| `W1-NB-04` | Low (Non-blocking) | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:2140` | `byId('active-rack').textContent = 'Active ' + rackName(state.activeRackId);` relies on `publishPayload()` populating `state.activeRackId` before `renderAll()` (and `#view25d-tools` staying hidden on blank start). | Guard with `state.activeRackId ? 'Active ' + rackName(state.activeRackId) : ''` if touched in a later pass. |
| `W1-NB-05` | Info (Non-blocking) | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css:1845-1848` | Reordering `.plan-sheet-body` (`order: 1`) moves `.plan-commit-bar` above the scrollable body while retaining `border-top` instead of switching to `border-bottom`. Rendered screenshots at 1080p and 720p confirm clean readability and layout. | Optional minor styling polish (`border-top: 0; border-bottom: 1px solid var(--edge)`) when approved. |

## Decision

All six Wave 1 deliverables conform to the owner-approved packet, stay strictly inside the authorized file fence, preserve protected refs and `.p0ref/SitkaLab.Core.dll`, pass the clean Release build and module graph gate, and pass 169/169 unit checks and 194/194 sequential headless Chromium checks across `1920x1080` and `1280x720` with zero blockers.

INTEGRATION DECISION: APPROVED
