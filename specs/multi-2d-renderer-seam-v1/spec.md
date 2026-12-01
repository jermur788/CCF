# Multi-2D Renderer Seam & Read-Only Elevation Convention Specification

- **Spec ID:** SPEC-multi-2d-renderer-seam-v1-V1
- **Status:** VERIFYING
- **Owner:** Product Owner / T3 orchestrator (`f8eeda89-a056-4b06-ac89-f14cb7974334`)
- **Created:** 2026-12-01
- **Last updated:** 2026-12-01
- **Decision log references:** D-020 (presentation authority — renderers compute zero forestry/ecology/economy), D-063 (selective SDD)
- **Milestone:** Multi-2D Simulator — Renderer Seam Prerequisite (zero new visuals)
- **Related evidence:** `/media/jer/Files/CCF/Orchestration/Multi-2D-RendererSeam-20261201/packet-IMPLEMENTER.md`, `Tools/MultiRackSitkaP1Lab/build/2d-gate/s0c-renderer-callsite-map.json`
- **Supersedes / superseded by:** None (extends the S0c seam introduced by `SPEC-multi-2d-s0-seam-extraction-V1`)

## Product intent

Make the browser **controller ↔ map-view seam real** and establish a **read-only `elevationM` convention** across the view/snapshot contract so a future Angled 2.5D renderer can plug in cleanly without rewriting shared UI controllers or altering ecological simulation math.

This task delivers **zero new visuals**: the overhead inline SVG renderer remains the sole active renderer and looks and behaves identically for the player.

## Problem

Verified inspection at base commit `901a8b3f525159fa78da5daa7f762c6a0a646944` (`origin/integration/2d-sim`) shows four concrete seam gaps:

1. **`src/Ui/multi/map/contract.js` is a stub (27 lines):** it defines only 5 method names (`mount`, `render`, `setSelection`, `focusArea`, `destroy`) and has no normalised frame type, no normalised intent type, no hit-test/coordinate entry point, and no camera/legend contract surface.
2. **`src/Ui/multi/map/renderer-svg.js` leaks SVG internals and has hollow contract methods:** `setSelection`, `focusArea`, and `destroy` are no-ops; `camera()` is outside the contract; and 9+ renderer-internal helpers (`resolveMapPoint`, `viewBox`, `usableCentre`, `renderLegend`, `renderCompactLegend`, `renderOverlayLegend`, `onRankToggle`, `setLegendExpanded`, `setLegendHidden`) are exported and called directly by upper layers.
3. **Shared controllers perform SVG math and bypass the contract:**
   - `src/Ui/multi/main.js` calls `byId('map').getScreenCTM()`, `new DOMPoint(...)`, `resolveMapPoint(...)`, `svgRenderer.camera()`, `areaThumb` with raw `viewBox`, and imports 6 non-contract helpers from `map/renderer-svg.js`.
   - `src/Ui/multi/panels/work-plan.js` imports `{ svgRenderer, usableCentre, viewBox }` from `map/renderer-svg.js` to drive zoom/pan and map control enablement.
   - `build/2d-gate/s0c-renderer-callsite-map.json` records `directHelperCount: 14` out of `totalExternalCallSites: 22`.
4. **No `elevationM` convention exists in the view/snapshot contract:** `MultiProjectedTreeDto`, `MultiProjectedMapItemDto`, `PlayerMapItem`, `AnnualTree`, `MultiAreaGroundVertex`, `MultiAreaGroundCell`, `MultiProjectedGroundVertexDto`, and `MultiProjectedGroundCellDto` have no vertical elevation field, and there is no test-only synthetic slope seam to prove vertical elevation leaves horizontal geometry and simulation untouched.

## Goals

- Replace the hollow 5-method stub in `src/Ui/multi/map/contract.js` with a complete, backward-preserving `MapRenderer` contract covering lifecycle, normalised `MapFrame` rendering, normalised `MapIntent` emission, real `setSelection` / `focusArea` / `destroy`, renderer-owned hit-testing (`hitTestClientPoint`), renderer-neutral camera operations (`setCamera`, `getCameraState`), and legend expansion (`setLegendExpanded`).
- Make `src/Ui/multi/main.js` a clean composition root that wires `assertMapRenderer(svgRenderer)`, dispatches normalised intents, and contains zero `getScreenCTM`, `DOMPoint`, `createElementNS`, `viewBox`, SVG namespace strings, or non-contract renderer helper calls.
- Ensure every other shared controller (`store.js`, `panels/*`, `modes/*`, `dialogs/*`) imports nothing from `map/renderer-svg.js`.
- Drive `directHelperCount` in `build/2d-gate/s0c-renderer-callsite-map.json` from `14` to `0`.
- Add a read-only `elevationM` convention (`0.0` default, omitted from JSON on flat stands via `JsonIgnoreCondition.WhenWritingDefault`) across the view/snapshot contract, plus an explicitly labelled test-only synthetic linear-slope seam.
- Keep zero visual changes, zero new JS modules (extend `map/contract.js`, `map/minimap.js`, and `map/renderer-svg.js` in place), zero Three.js/WebGL dependencies, zero save-schema changes, and zero forestry/ecology/economy math changes.

## Non-goals

- Adding Three.js, WebGL, Canvas, or a 2.5D/3D renderer.
- Changing any visual appearance, layout, styling, or DOM structure of the overhead SVG map.
- Changing any forestry, ecology, light, canopy, competition, spacing, area, or economy math.
- Changing any save schema, save file format, or frozen Reference Future / frozen simulation baseline.
- Touching `Assets/**`, `Packages/**`, `ProjectSettings/**`, `src/Core/Phase1/**`, `Docs/Project/**`, `src/Ui/wwwroot/**`, `fixtures/**`, or `2D_Simulator_Strategic_Roadmap.md`.

## User / player workflows

No new player workflow is introduced. Existing workflows MUST continue working identically at both 1920×1080 and 1280×720:

- Clicking trees, planted saplings, ground cells, planting points, and spot-clear points on the map.
- Inspecting selected trees and toggling competitor draft ranks on the map.
- Zooming in/out/Fit and panning North/South/West/East, switching racks, and expanding/collapsing the full map legend (including Escape precedence).
- Completing the Work Plan flow (draft → pending → approve → execute) and advancing one ecological year.

## Interface specification — final `MapRenderer` contract (`src/Ui/multi/map/contract.js`)

### Contract method list (`MAP_RENDERER_METHODS`)

Preserves all 5 original S0c lifecycle methods in order and appends 4 renderer-neutral methods:

```js
export const MAP_RENDERER_METHODS = Object.freeze([
  'mount',
  'render',
  'setSelection',
  'focusArea',
  'destroy',
  'hitTestClientPoint',
  'setCamera',
  'getCameraState',
  'setLegendExpanded',
]);
```

| Method | Signature | Behaviour |
|---|---|---|
| `mount` | `(container?: Element, deps?: MapRendererDeps) => void` | Attaches renderer-owned DOM listeners (`#map` click, `#rank-layer` click), initializes renderer resources/defs and initial legend. Idempotent while mounted. |
| `render` | `(frame?: MapFrame) => void` | Renders the normalised read-only `MapFrame` (including contextual & overlay legend sync). Falls back to current store snapshot when called with no argument for legacy test callers. |
| `setSelection` | `(selection: MapSelection, options?: { redraw?: boolean }) => void` | Real behaviour (not a no-op): applies selection (`kind: 'tree' \| 'juvenile' \| 'cell' \| null`) and updates selection reticle, spacing ring, and crown focus/dimming when `redraw !== false`. |
| `focusArea` | `(areaId: string, options?: { redraw?: boolean }) => void` | Real behaviour (not a no-op): frames the named area (sets active area, resets zoom to Fit and pan centre to `null`, redraws viewport when `redraw !== false`). Changes zero forestry data. |
| `destroy` | `() => void` | Real behaviour (not a no-op): detaches all listeners attached in `mount()`, clears renderer frame/layer caches, resets mounted flag. Idempotent. |
| `hitTestClientPoint` | `(clientX: number, clientY: number, target?: Element \| null) => MapHitPoint \| null` | Renderer-owned coordinate conversion and hit resolution. Returns `{ areaId, u, v, xM, zM, elevationM, juvenileId, juvenileAreaId }` or `null`. |
| `setCamera` | `(command: MapCameraCommand) => MapCameraState` | Executes `{ kind: 'fit' }`, `{ kind: 'zoom', step, anchor? }`, `{ kind: 'pan', east, south }`, or `{ kind: 'sync' }` via camera-only redraw (preserving crown layer nodes) and returns updated `MapCameraState`. |
| `getCameraState` | `() => MapCameraState` | Returns `{ zoom, isFit, canZoomIn, canZoomOut, canPanNorth, canPanSouth, canPanWest, canPanEast }`. |
| `setLegendExpanded` | `(expanded: boolean, moveFocus?: boolean) => void` | Expands or collapses the full legend, refits the viewport, moves focus when requested, and announces status. |

Note: `svgRenderer` MAY retain a compatibility alias `camera()` delegating to `setCamera({ kind: 'sync' })` solely for existing `tests/crown-ui/drive-crown-ui.mjs` diagnostics; `main.js` and all application modules MUST call only methods in `MAP_RENDERER_METHODS`.

### Normalised data types in `src/Ui/multi/map/contract.js`

- **`MapFrame`** (built via `createMapFrame(stateSlice)`): read-only snapshot holding `view`, `scenes`, `stage4`, `ecology`, `standOverview`, `areaId`, `singleLaneMode`, `mapMode`, `lens`, `overlay`, `selection`, `competition`, `draftIds`, `referenceId`, `lock`, `camera` (`{ zoom, centre }`), `legendExpanded`, `plantDraft`, `spotDraft`, `cellDetail`, `tutorialRingWhileSelecting`, `tutorialHalo`, and `elevationConvention: { defaultM: 0, readOnly: true }`.
- **`MapSelection`** (built via `createMapSelection(kind, areaId, id)`): `{ kind: 'tree' | 'juvenile' | 'cell' | null, areaId: string | null, id: string | null }`.
- **`MapHitPoint`**: `{ areaId: string, u: number, v: number, xM: number, zM: number, elevationM: number, juvenileId: string | null, juvenileAreaId: string | null }`.
- **`MapIntent`** (built via `createMapIntent(kind, payload)` and checked via `assertMapIntent(intent)`):
  - `{ kind: 'point-click', areaId, u, v, xM, zM, elevationM }`
  - `{ kind: 'juvenile-pick', areaId, juvenileId }`
  - `{ kind: 'rank-toggle', areaId, treeId, rank, pressed, disabled }`
- **`MapCameraState`**: `{ zoom: number, isFit: boolean, canZoomIn: boolean, canZoomOut: boolean, canPanNorth: boolean, canPanSouth: boolean, canPanWest: boolean, canPanEast: boolean }`.
- **`DEFAULT_ELEVATION_M = 0`** and **`elevationOf(record)`**: returns `record.elevationM` when finite number, else `0`.

## Frozen `elevationM` convention

1. **Semantics:** `elevationM` (`double`, metres above arbitrary flat datum) is a **read-only vertical ground-elevation reading** for renderer positioning only.
2. **Default & wire representation:** Every existing flat woodland has `elevationM = 0.0` everywhere. DTOs annotate `ElevationM` with `[JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]` so flat woodlands omit `"elevationM"` on the wire (0 extra bytes, byte-identical JSON payloads, zero budget impact). Consumers MUST treat absent `elevationM` as `0.0`.
3. **Exposed contract surfaces:**
   - `AnnualTree.ElevationM` (default `0.0`, `init`-only, omitted in JSON when `0.0` — carried directly by `MultiFullAreaViewDto`)
   - `MultiProjectedTreeDto.ElevationM` (default `0.0`, omitted when `0.0`)
   - `PlayerMapItem.ElevationM` (default `0.0`, `init`-only, omitted when `0.0` — carried by uncompacted scenes)
   - `MultiProjectedMapItemDto.ElevationM` (default `0.0`, omitted when `0.0` — carried by projected scenes)
   - `MultiAreaGroundVertex.ElevationM` & `MultiProjectedGroundVertexDto.ElevationM` (default `0.0`, omitted when `0.0`)
   - `MultiAreaGroundCell.ElevationM` & `MultiProjectedGroundCellDto.ElevationM` (default `0.0`, omitted when `0.0`)
4. **Horizontal & simulation invariance:** `XM`, `ZM`, `U`, `V`, `RadiusM`, `ClippedAreaM2`, polygon area, spacing, Hegyi competition, canopy cover, light index, regeneration, mortality, timber value, cash, and save bytes MUST remain bit-identical whether the ground elevation profile is flat or synthetically sloped.
5. **Test-only synthetic-slope seam:**
   - Core internal `GroundElevationProfile` provides `GroundElevationProfile.Flat` (production default, always `0.0`) and `GroundElevationProfile.SyntheticLinearSlope(slopeXPerM, slopeZPerM, baseElevationM, originXM, originZM, label)` (explicitly labelled synthetic; `IsSynthetic == true`).
   - UI server reads optional test-only environment variable `CCF_TEST_SYNTHETIC_SLOPE` (e.g. `slopeX=0.15,slopeZ=0.05,base=10`); when unset (all production runs), `GroundElevationProfile.Flat` is always used.
6. **Zero save-schema impact:** `elevationM` is NOT persisted in save files and does NOT modify `src/Core/Phase1/**`.

## Functional requirements

- **FR-1:** `map/contract.js` MUST define and export `MAP_RENDERER_METHODS`, `MAP_INTENT_KINDS`, `MAP_CAMERA_COMMANDS`, `DEFAULT_ELEVATION_M`, `elevationOf`, `createMapFrame`, `createMapSelection`, `createMapIntent`, `assertMapRenderer`, and `assertMapIntent`.
- **FR-2:** `svgRenderer` in `map/renderer-svg.js` MUST satisfy `assertMapRenderer(svgRenderer) === svgRenderer`, implement real non-no-op behaviour for `mount`, `render`, `setSelection`, `focusArea`, `destroy`, `hitTestClientPoint`, `setCamera`, `getCameraState`, and `setLegendExpanded`, and compute zero forestry/ecology/economy values.
- **FR-3:** `map/renderer-svg.js` MUST NOT export SVG internals (`resolveMapPoint`, `viewBox`, `usableCentre`, `renderLegend`, `renderCompactLegend`, `renderOverlayLegend`, `onRankToggle`, `setLegendExpanded`, `setLegendHidden`, `crownSymbolId`, `crownVariant`, `CROWN_VARIANTS`, `artStatus`) to application modules.
- **FR-4:** `main.js` MUST act as the composition root: import only `{ svgRenderer }` from `./map/renderer-svg.js`, validate it via `assertMapRenderer`, route all renderer calls through contract methods, handle normalised intents from `onIntent`, and contain zero `getScreenCTM`, `DOMPoint`, `createElementNS`, `viewBox`, SVG namespace strings, or direct non-contract calls.
- **FR-5:** `areaThumb` MUST move out of `main.js` into `map/minimap.js` (as `renderAreaThumb`) so `main.js` performs zero raw SVG construction.
- **FR-6:** `panels/work-plan.js` and every other shared controller (`store.js`, `panels/*`, `modes/*`, `dialogs/*`) MUST import nothing from `map/renderer-svg.js`.
- **FR-7:** `build/2d-gate/s0c-renderer-callsite-map.json` MUST be updated honestly to reflect post-refactor callsites with `directHelperCount: 0`.
- **FR-8:** `tests/ui-smoke-multiarea.sh` contract assertions MUST be updated in the same change to assert the extended `MAP_RENDERER_METHODS` list and exercise the real contract methods (`assertMapRenderer`, `setSelection`, `focusArea`, `hitTestClientPoint`, `getCameraState`).
- **FR-9:** No new JS module MAY be added under `src/Ui/multi/` (module count stays 26, zero changes to `MultiRoutes.cs` embedded JS routes or `SitkaP1.Ui.csproj` embedded JS resources).
- **FR-10:** Read-only `elevationM` MUST be exposed on the Core/UI view & scene & ground DTOs per the Frozen `elevationM` convention above, defaulting to `0.0` (omitted when default) on all flat stands.
- **FR-11:** A test-only synthetic linear-slope seam (`GroundElevationProfile.SyntheticLinearSlope` and `CCF_TEST_SYNTHETIC_SLOPE`) MUST produce non-zero `elevationM` values while keeping `XM`, `ZM`, `U`, `V`, spacing, polygon area, canopy cover, light, ecology, and economy bit-identical.

## Authority / source of truth

- **Accepted product intent:** `/media/jer/Files/CCF/Orchestration/Multi-2D-RendererSeam-20261201/packet-IMPLEMENTER.md`, `Docs/Project/decision-log.md` (D-020, D-063), `Docs/Project/current-milestone.md`, `Docs/Project/game-brief.md`.
- **Implementation facts:** Inspected repository at `901a8b3f525159fa78da5daa7f762c6a0a646944` (`origin/integration/2d-sim`).
- **Supporting evidence:** `Tools/MultiRackSitkaP1Lab/build/2d-gate/s0c-renderer-callsite-map.json`, `module-graph.mjs`, `frozen-anchors.json`.
- **Spec authority:** Status starts `APPROVED` per task packet §7.1 and governs this task's bounded implementation scope subordinate to the project authority hierarchy.

## Evidence classification

Not ecological modelling — pure software architecture refactor and read-only geometric datum convention. The synthetic linear slope is explicitly labelled **synthetic test fixture only** (never empirical terrain or production forestry data).

## Save / backward compatibility

**No save impact** — `elevationM` is a read-only view/projection field excluded from save files. `src/Core/Phase1/**` is untouched, save schema remains unchanged, and the v2 golden save SHA-256 remains bit-identical.

## Security / write-back

No new write endpoints, no external network dependencies, and no changes to request validation or fencing. `CCF_TEST_SYNTHETIC_SLOPE` is a read-only process environment test seam (identical trust boundary to existing `CCF_TEST_MAX_VIEW_BYTES` in `MultiViewBudget.cs`), invalid values fall back safely or reject cleanly without mutating session state.

## Acceptance criteria

- **AC-1:** `dotnet build MultiRackSitkaP1Lab.sln` on SDK `8.0.133` succeeds with **0 warnings / 0 errors**.
- **AC-2:** `SitkaP1.Core.Tests` (including new elevation & synthetic-slope tests) and `Phase1Save.Tests` pass completely.
- **AC-3:** `node build/2d-gate/module-graph.mjs` passes with zero errors and unchanged module count (26 modules).
- **AC-4:** `tests/ui-smoke-multiarea.sh` passes completely, including updated `MAP_RENDERER_METHODS` and real contract behaviour assertions.
- **AC-5:** Static audit confirms: zero imports from `map/renderer-svg.js` in `store.js`, `panels/*`, `modes/*`, `dialogs/*`; `main.js` imports only `{ svgRenderer }` from `./map/renderer-svg.js` and has zero `getScreenCTM`, `DOMPoint`, `createElementNS`, `viewBox`, or `SVG_NS`; `s0c-renderer-callsite-map.json` records `directHelperCount: 0`.
- **AC-6:** All 9 frozen simulation baselines/hashes in `build/2d-gate/frozen-anchors.json` and the v2 golden save hash are unchanged.
- **AC-7:** Targeted browser checks at **1920×1080** and **1280×720** verify tree selection, tree inspection, Work Plan flow (draft → commit/execute), and one annual advance with zero console/page errors and zero visual regressions.
- **AC-8:** Forbidden paths (`Assets/**`, `Packages/**`, `ProjectSettings/**`, `src/Core/Phase1/**`, `Docs/Project/**`, `src/Ui/wwwroot/**`, `fixtures/**`, `2D_Simulator_Strategic_Roadmap.md`) have zero diff from `901a8b3f525159fa78da5daa7f762c6a0a646944`.

## Stop conditions

1. Any requirement appears to need a save-schema change, core forestry/ecology/economy math change, or frozen-baseline change.
2. Any change appears to require a new JS module across the four registries.
3. A gate fails in a way showing the seam cannot be cleaned without changing behaviour.
4. Unexpected local or remote changes appear in the worktree, or `origin/integration/2d-sim` moves in a conflicting way.

## Open product decisions

None — all scope defaults are settled by the task packet (`packet-IMPLEMENTER.md`).
