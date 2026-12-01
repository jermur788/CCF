# Multi-2D Renderer Seam & Read-Only Elevation Convention Implementation Plan

- **Spec ID:** SPEC-multi-2d-renderer-seam-v1-V1
- **Spec status:** VERIFYING
- **Plan owner:** Primary Implementer (T3 / Antigravity)
- **Created:** 2026-12-01
- **Last updated:** 2026-12-01

## Architecture / current-state findings

Verified directly at `901a8b3f525159fa78da5daa7f762c6a0a646944`:

1. **JS module graph (26 modules, LF-only, static relative imports, downward/within-L4 layer rule):**
   - Only two modules import from `src/Ui/multi/map/renderer-svg.js`:
     - `main.js` [L5]: imports `{ onRankToggle, renderCompactLegend, renderLegend, renderOverlayLegend, resolveMapPoint, setLegendExpanded, svgRenderer }`.
     - `panels/work-plan.js` [L4]: imports `{ svgRenderer, usableCentre, viewBox }`.
   - `main.js` also builds an inline `<svg viewBox="...">` thumbnail in `areaThumb(area)` (L288–298) and executes `byId('map').getScreenCTM()` + `new DOMPoint(...)` in `onMapClick` (L466–469).
   - `panels/work-plan.js` exports `renderMapControls`, `zoomMap`, and `panMap`, which are called exclusively by `main.js` (zero external or test callers).
   - `tests/crown-ui/drive-crown-ui.mjs` imports `renderer-svg.js` directly in CDP checks and reads `rd.svgRenderer.render()`, `rd.svgRenderer.camera()`, and `rd.crownLayerStats`.
   - `tests/ui-smoke-multiarea.sh` checks `MAP_RENDERER_METHODS` and `assertMapRenderer(svgRenderer)` at L1553–1569, dispatches synthetic click events on `#map`, crown circles, and `#rank-layer`, and provides `FakeElement` (note: `FakeNode` has `addEventListener` but no `removeEventListener`, so `destroy()` must feature-check `removeEventListener`).
   - `build/2d-gate/js-reconstruct.mjs` is already retired/skipped by `build/2d-gate.sh` (`gateEnforce=false`); `build/2d-gate/module-graph.mjs` is actively enforced.
2. **C# view/snapshot & Core constraints:**
   - `PlayerSessionTests.cs` (`PS-19`) pins the exact exported `Player*` public type list in `SitkaP1.Core` and forbids member/parameter names containing `seam`, `inject`, `sample`, `rack`, or `Delegate` parameters on those `Player*` types.
   - `SitkaP1.Core` already grants `InternalsVisibleTo("SitkaP1.Core.Tests")` and `InternalsVisibleTo("sitkap1-ui")`.
   - `MultiApi.View.cs` uses `System.Text.Json` with `CamelCase` and `[JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]` (already used on `IsCrop` and `PruneLogTruncated`).
   - `MultiLaneTableCompaction.cs` encodes object arrays generically by property presence, so omitted default `elevationM` costs 0 bytes and non-zero `elevationM` compacts losslessly.
   - `src/Core/Phase1/**` is protected by G7 and must not be modified; `Phase1RootMapping.cs` constructs `AnnualTree` via its 8-parameter positional constructor.

## Proposed technical approach

1. **Extend `map/contract.js` in place (zero new JS modules):**
   - Preserve the 5 S0c lifecycle method names and append `hitTestClientPoint`, `setCamera`, `getCameraState`, and `setLegendExpanded` to `MAP_RENDERER_METHODS`.
   - Export `MAP_INTENT_KINDS`, `MAP_CAMERA_COMMANDS`, `DEFAULT_ELEVATION_M`, `elevationOf`, `createMapFrame`, `createMapSelection`, `createMapIntent`, `assertMapRenderer`, and `assertMapIntent`.
2. **Encapsulate SVG internals inside `map/renderer-svg.js`:**
   - Unexport all 13 internal helpers (`resolveMapPoint`, `viewBox`, `usableCentre`, `renderOverlayLegend`, `onRankToggle`, `renderLegend`, `renderCompactLegend`, `setLegendExpanded`, `setLegendHidden`, `crownSymbolId`, `crownVariant`, `CROWN_VARIANTS`, `artStatus`); keep only `svgRenderer` and the `crownLayerStats` diagnostic counter.
   - Implement real `mount(container, deps)` (wires `#map` and `#rank-layer` listeners emitting normalised intents via `deps.onIntent`, initializes defs/art and initial legend), `render(frame)` (syncs compact legend + overlay legend + map), `setSelection(selection, options)` (updates selection state and redraws selection/spacing/focus marks), `focusArea(areaId, options)` (sets area, resets zoom/centre to Fit, redraws viewport), `destroy()` (guarded listener detachment and cache reset), `hitTestClientPoint(clientX, clientY, target)` (owns `getScreenCTM`/`DOMPoint`/`resolveMapPoint` and returns normalised `MapHitPoint` including `elevationM`), `setCamera(command)` (implements `fit`, `zoom`, `pan`, `sync` with camera-only redraw), `getCameraState()` (returns neutral enablement flags), and `setLegendExpanded(expanded, moveFocus)`.
   - Keep `camera()` on `svgRenderer` as a thin compatibility delegate to `setCamera({ kind: 'sync' })` for `tests/crown-ui/drive-crown-ui.mjs`.
3. **Move `areaThumb` to `map/minimap.js` (as `renderAreaThumb`):**
   - Keeps all SVG polygon thumbnail generation in Layer 3 (`map/minimap.js`), removing the last raw `svg()` and `viewBox` usage from `main.js`.
4. **Decouple `panels/work-plan.js` and clean `main.js`:**
   - Remove the `../map/renderer-svg.js` import from `panels/work-plan.js`; simplify `renderMapControls(cameraState)` to take a renderer-neutral `MapCameraState` (and remove `zoomMap`/`panMap` from `work-plan.js`, routing zoom/pan directly through `mapRenderer.setCamera(...)` in `main.js`).
   - Refactor `main.js` into a strict composition root: `const mapRenderer = assertMapRenderer(svgRenderer);`, route all map rendering, selection, focus, camera, legend, and intent handling (`handleMapIntent`) through contract methods only.
5. **Update gate artifacts and smoke contract check:**
   - Update `build/2d-gate/s0c-renderer-callsite-map.json` with post-refactor callsites (`directHelperCount: 0`).
   - Update `tests/ui-smoke-multiarea.sh` L1553–1569 to assert the 9-method `MAP_RENDERER_METHODS` and test real contract behaviours (`setSelection`, `focusArea`, `hitTestClientPoint`, `getCameraState`).
6. **Add read-only `elevationM` convention and test-only synthetic-slope seam:**
   - Add internal `src/Core/MultiArea/GroundElevation.cs` (`GroundElevationProfile.Flat` and `GroundElevationProfile.SyntheticLinearSlope(...)`).
   - Add `[JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] public double ElevationM { get; init; }` to `AnnualTree` and `PlayerMapItem` (default `0.0`, preserving positional constructors and PS-19 compliance).
   - Add `[JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] double ElevationM = 0.0` to `MultiAreaGroundVertex`, `MultiAreaGroundCell`, `MultiProjectedTreeDto`, `MultiProjectedMapItemDto`, `MultiProjectedGroundVertexDto`, and `MultiProjectedGroundCellDto`.
   - Thread optional `GroundElevationProfile` through `MultiAreaProjection.Scene`, `MultiRoutes.ScenesOf`, `MultiApi.View.cs` (`DecorateFullView`, `ProjectViewForBudget`, `ProjectScenesForBudget`, `ProjectStage4ForBudget`), with test-only env var `CCF_TEST_SYNTHETIC_SLOPE` (unset => always `Flat`).
   - Add dedicated Core tests (`tests/Core.Tests/ElevationConventionTests.cs`) proving default `0.0`, JSON omission on flat stands, non-zero `elevationM` under synthetic slope, and bit-identical horizontal coords / canopy / light / ecology / economy / area / spacing.

## Integration boundaries

- **Allowed:** `specs/multi-2d-renderer-seam-v1/**`, `Tools/MultiRackSitkaP1Lab/src/Core/**` (excluding `src/Core/Phase1/**`), `Tools/MultiRackSitkaP1Lab/src/Ui/**` (excluding `src/Ui/wwwroot/**`), `Tools/MultiRackSitkaP1Lab/tests/**`, `Tools/MultiRackSitkaP1Lab/build/2d-gate/s0c-renderer-callsite-map.json`, `Docs/Handoffs/MultiRack-Simulation-20261201/renderer-seam-v1/IMPLEMENTATION-HANDOFF.md`.
- **Forbidden:** `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Tools/MultiRackSitkaLab/**`, `Tools/MultiRackSitkaP1Lab/src/Core/Phase1/**`, `Tools/MultiRackSitkaP1Lab/src/Ui/wwwroot/**`, `Tools/MultiRackSitkaP1Lab/fixtures/**`, `Docs/Project/**`, `2D_Simulator_Strategic_Roadmap.md`.

## Affected systems / files

- `specs/multi-2d-renderer-seam-v1/{spec.md,plan.md,tasks.md,checklists/requirements.md}`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/contract.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/minimap.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js`
- `Tools/MultiRackSitkaP1Lab/build/2d-gate/s0c-renderer-callsite-map.json`
- `Tools/MultiRackSitkaP1Lab/tests/ui-smoke-multiarea.sh`
- `Tools/MultiRackSitkaP1Lab/src/Core/AnnualEngine.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/PlayerMapScene.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/GroundElevation.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaProjection.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaUiReadout.cs`
- `Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs`
- `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.View.cs`
- `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/ElevationConventionTests.cs`
- `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Program.cs`
- `Docs/Handoffs/MultiRack-Simulation-20261201/renderer-seam-v1/IMPLEMENTATION-HANDOFF.md`

## Ownership / concurrency considerations

Sole writer in dedicated worktree `/media/jer/ZX20/ccf-2d-lanes/CCF-Multi-2D-RendererSeam-20261201` on branch `feat/multi-2d-renderer-seam-v1`. No Unity involved, no competing writers.

## Migration / save implications

None. No save schema change, no migration, no changes to `src/Core/Phase1/**`.

## Verification strategy

- **Implementation correctness:** SDK 8.0.133 clean build (0 warnings / 0 errors), `SitkaP1.Core.Tests` (including new elevation & synthetic-slope assertions), `Phase1Save.Tests`, `node build/2d-gate/module-graph.mjs`, `tests/ui-smoke-multiarea.sh`, frozen-anchors comparison, and live browser checks at 1920×1080 and 1280×720 (tree selection, inspection, Work Plan draft→commit, annual advance). Also attempt `build/2d-gate.sh --headless-only` and `tests/s0c-parity/run-parity-edge.sh` if prerequisites exist, reporting honestly if unavailable.
- **Spec conformance:** Walk every FR-1..FR-11 and AC-1..AC-8 in `checklists/requirements.md` with exact command outputs and file diffs.
- **Verification tier:** Tier 1–2 bounded feature verification (no Tier 3, no Unity, no `selftest.sh`).

## Risks

- **DOM render order shift:** Moving `renderCompactLegend` / `renderOverlayLegend` into `renderer.render(frame)` must preserve exact order before `mapFrame()` measures `#legend-panel` so the viewport layout and `document.body.outerHTML` remain identical.
- **FakeDOM compatibility in `ui-smoke-multiarea.sh`:** `FakeNode` lacks `removeEventListener` and `style`; `destroy()` and viewport helpers must guard for their absence.
- **PS-19 public API pin:** Adding `ElevationM` to `PlayerMapItem` must stay an `init`-only `double` property with no forbidden word and no new public `Player*` type.

## Implementation sequence

1. **T-01:** Commit the spec quartet under `specs/multi-2d-renderer-seam-v1/`.
2. **T-02:** Extend `map/contract.js` and `map/minimap.js` (`renderAreaThumb`), and implement the full contract on `svgRenderer` in `map/renderer-svg.js` (unexporting internals).
3. **T-03:** Refactor `panels/work-plan.js` and `main.js` onto the contract seam, update `build/2d-gate/s0c-renderer-callsite-map.json` and `tests/ui-smoke-multiarea.sh`.
4. **T-04:** Implement the read-only `elevationM` convention, synthetic-slope test seam, and `ElevationConventionTests.cs`.
5. **T-05:** Run all required verification gates + 1920×1080 & 1280×720 browser checks, update spec status/checklist, write handoff, commit, and push branch.

## Follow-up amendment: Closing F-1 & F-2 (`feat/multi-2d-renderer-seam-f1f2-v1`, base `7ee30805`)

1. **Extend `map/contract.js` in place (26 modules unchanged):**
   - Expand `createMapFrame(frameData, options)` into a complete, frozen, read-only `MapFrame` schema carrying pre-computed per-area view models, scene revision counter, competition/rank block reasons, legend spec, pre-computed light ramp stops, map status text, draft previews, and camera snapshot/anchor.
   - Add `MAP_INTENT_KINDS.CAMERA_CHANGE` (`'camera-change'`) and `MAP_CAMERA_COMMANDS.SET` (`'set'`), and expose `centre` in `MapCameraState`.
2. **Pre-compute frame in `main.js` and commit all shared state mutations in `main.js`:**
   - Add `buildMapFrame(options)` in `main.js` using existing `store.js` selectors (zero `store.js` edits, zero forestry derivation in the renderer).
   - Move all four removed `store.state` write groups into `main.js` (`commitFocusArea`, `chooseTree`/`chooseJuvenile`/`closeInspection`, `setLegendExpandedState`, and `handleMapIntent` `CAMERA_CHANGE` handler).
3. **Remove all `store.js` / `api.js` / `state.` / `hooks.` coupling from `map/renderer-svg.js`:**
   - Delete `import ... from '../store.js'` and `import ... from '../api.js'`.
   - Render strictly from `lastFrame` (plus renderer-local camera/selection/legend/DOM state and pure coordinate/viewBox math).
   - Emit `CAMERA_CHANGE` intent for viewport-clamped zoom/pan proposals; apply controller-committed camera via `setCamera({ kind: 'set', zoom, centre })`.
4. **Verify:** `dotnet build src/Ui/SitkaP1.Ui.csproj --nologo`, `node build/2d-gate/module-graph.mjs`, the three zero-coupling greps, `tests/ui-smoke-multiarea.sh`, and headless Chromium DOM/pixel parity at 1920×1080 and 1280×720 against base `7ee30805`. Zero `src/Core/**` diff.
