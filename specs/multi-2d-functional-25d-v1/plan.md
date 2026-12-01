# Multi-2D Functional Angled 2.5D Stand View Implementation Plan

- **Spec ID:** SPEC-multi-2d-functional-25d-v1-V1
- **Spec status:** VERIFYING
- **Plan owner:** Implementation Sub-Agent (for Coordinator `5031c575-3b02-4356-acae-62af131f5a8b`)
- **Created:** 2026-12-01
- **Last updated:** 2026-12-01

## Architecture / current-state findings

Inspected at base `468079ddfcac2b69c1db000d5dcf739bfdf11fae` (`origin/integration/2d-sim`):

1. **`src/Ui/multi/map/contract.js`:** Exports the 9-method `MAP_RENDERER_METHODS`, `MAP_INTENT_KINDS` (`point-click`, `juvenile-pick`, `rank-toggle`, `camera-change`), `MAP_CAMERA_COMMANDS`, `createMapFrame`, `createMapSelection`, `createMapIntent`, `assertMapRenderer`, `assertMapIntent`, `DEFAULT_ELEVATION_M`, and `elevationOf`.
2. **`src/Ui/multi/main.js`:** Composition root assembling a frozen `MapFrame` via `buildMapFrame()` and routing intents in `handleMapIntent()`. Currently binds `mapRenderer = assertMapRenderer(svgRenderer)` directly. Tree items in `MapAreaFrame` carry `treeId, u, v, radiusM, status, isCrop, paintOrder, speciesId, prunePlanState, standsAsSnag, lifeKey, decayStageIndex, decayStage`; authoritative `xm, zm, dbhCm, heightM, elevationM` live on `area.trees` / `sceneOf(aid)` and `crownBaseHeightM` / `lifeState` live on `s4Tree(aid, treeId)` — all already present in the server payload with zero backend changes required.
3. **`src/Ui/PlayerApi.cs` & `src/Ui/MultiRoutes.cs`:** Enforces strict CSP (`default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; connect-src 'self'`). All JS modules are embedded via `SitkaP1.Ui.csproj` (`SitkaP1.Ui.multi.*`) and explicitly allow-listed in `MultiRoutes.cs` (`MultiPageModules`).
4. **`build/2d-gate/module-graph.mjs`:** Validates all `.js` files under `src/Ui/multi/` for LF-only/no-BOM/no-CR, `MultiRoutes.cs` + `SitkaP1.Ui.csproj` parity, layer ordering, acyclicity, reachability from `main.js`, and 1 `<script type="module">` tag in `multi.html`. Currently rejects all `import(` and requires strict single-line named imports everywhere; updating it to explicitly support the lazy-loaded `map/view25d/` subgraph and `map/view25d/vendor/` preserves all existing tamper guards (including `selftest.sh` C27).
5. **Local Three.js MIT source:** `three@0.180.0` MIT ES-module builds (`three.core.min.js`, `three.module.min.js`, `examples/jsm/controls/OrbitControls.js`, `LICENSE`) are available locally with zero `eval`/`new Function` and LF-only encoding.

## Proposed technical approach

1. **Offline vendoring (`src/Ui/multi/map/view25d/vendor/`):**
   - Copy `three.core.min.js`, `three.module.min.js`, `OrbitControls.js` (1-line relative import specifier `'three'` -> `'./three.module.min.js'`), and `LICENSE.txt`.
   - Record version, license, byte sizes, SHA-256 hashes, and the 1-line specifier patch in `provenance.json`.
   - Register all `.js` files in `SitkaP1.Ui.csproj` and `MultiRoutes.cs`.
2. **Additive contract extensions (`src/Ui/multi/map/contract.js`):**
   - Keep all 9 `MAP_RENDERER_METHODS` unchanged.
   - Add additive `MAP_INTENT_KINDS`: `SELECT_TREE: 'select-tree'`, `PROPOSE_GROUND_POINT: 'propose-ground-point'`, `FOCUS_AREA: 'focus-area'` (preserving all 4 existing intent kinds so `svgRenderer` and `ui-smoke-multiarea.sh` stay 100% intact).
3. **Pure 2.5D procedural geometry module (`src/Ui/multi/map/view25d/geometry.js`):**
   - Zero `store.js` / `api.js` imports, zero forestry math, zero decorative RNG.
   - Ground surface per rack: merges triangulated authoritative ground cells from `area.groundElevations` (with fallback to `area.polygon` at `DEFAULT_ELEVATION_M = 0.0`) into one `BufferGeometry` per rack using 1:1 right-handed Three.js `(xM, elevationM, -zM)` coordinates (`xM -> +X` East, `zM -> -Z` North, `elevationM -> +Y` Up, avoiding right-handed Three.js reflection), plus elevated rack divider outlines and metric grid lines.
   - Tree instanced rendering (`THREE.InstancedMesh`) using shared unit geometries (tapered trunk cylinder, conifer cone, broadleaf ellipsoid, snag trunk, stump + heartwood cap, fallen log cylinder, planted sapling) for ~10–15 draw calls even on 1,344-tree multi-rack stands.
   - Unmistakable 3D ground markers: selected-tree white/cyan ring, retained Crop Tree double gold ring (+ lower-trunk gold collar), Pending dashed amber ring, Approved solid pale-blue ring, draft ring, and provisional ground-point preview ring.
   - Explicit disposal helper guaranteeing every dynamically rebuilt geometry and material is `.dispose()`d on update and `destroy()`.
4. **2.5D renderer adapter (`src/Ui/multi/map/view25d/adapter.js`):**
   - Exports `createView25dRenderer()` conforming strictly to `MAP_RENDERER_METHODS`.
   - WebGL2 probe + clean error propagation on init failure so `main.js` falls back automatically to `svgRenderer` with inline notice.
   - `THREE.OrthographicCamera` defaulting to ~40° off vertical, `OrbitControls` with bounded polar angle (`0.08`..`0.44π`), ground-plane pan (`screenSpacePanning = false`), bounded zoom (`minZoom`/`maxZoom`), target clamped to woodland bounds & terrain elevation.
   - Render-on-demand (redraw on frame/selection/camera/orbit/resize) with zero idle GPU spin.
   - Pointer drag-vs-click threshold (`<= 5 px`) triggering `THREE.Raycaster` over tree instanced meshes (`select-tree`) and ground meshes (`propose-ground-point`).
   - Read-only telemetry snapshot (`getDiagnostics()`) reporting last frame render ms, last raycast pick ms, and `renderer.info.memory` / `renderer.info.render` counts.
5. **Minimal composition-root hook-up (`main.js`, `multi.html`, `multi.css`):**
   - Minimal 6-line HTML addition: `[ 2D Map | 2.5D Stand ]` toggle in `.top-actions`, `#view25d-host` and `#view25d-notice` in `#map-pane`.
   - Compact appended CSS block at the bottom of `multi.css`.
   - Surgical `main.js` additions: enrich `MapAreaFrame` items/logs/ground with already-present authoritative engine fields; lazy-load `./map/view25d/adapter.js` on switch to 2.5D; swap renderers in place with automatic WebGL2 fallback; handle `select-tree`, `propose-ground-point`, and `focus-area` intents.

## Integration boundaries

- **Allowed edits:** `specs/multi-2d-functional-25d-v1/**`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/**`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/contract.js`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css`, `Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs`, `Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj`, `Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs`, `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/**`, `Docs/Handoffs/MultiRack-Simulation-20261201/view25d-slice/IMPLEMENTATION-HANDOFF.md`.
- **Forbidden (zero edits):** `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Tools/MultiRackSitkaP1Lab/src/Core/**`, `Tools/MultiRackSitkaP1Lab/src/Ui/wwwroot/**`, `Docs/Handoffs/MultiRack-Simulation-20261116/2D_Simulator_Strategic_Roadmap.md`, `.p0ref/**`, frozen anchors.

## Affected systems / files

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/vendor/{three.core.min.js,three.module.min.js,OrbitControls.js,LICENSE.txt,provenance.json}` (new)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/{geometry.js,adapter.js}` (new)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/contract.js` (additive intent kinds)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/{main.js,multi.html,multi.css}` (minimal surgical hook-up)
- `Tools/MultiRackSitkaP1Lab/src/Ui/{MultiRoutes.cs,SitkaP1.Ui.csproj}` (route + EmbeddedResource registration)
- `Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` (bounded lazy-load + vendor subgraph support)
- `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/{drive-view25d-slice.mjs,run-view25d-slice-edge.sh}` (new verification driver)
- `Docs/Handoffs/MultiRack-Simulation-20261201/view25d-slice/IMPLEMENTATION-HANDOFF.md` (new handoff)

## Ownership / concurrency considerations

A parallel Full-Screen Map-First Layout lane edits `main.js`, `multi.html`, and `multi.css`. Keep diffs in those three files strictly minimal, localised, and free of unrelated reformatting so later integration merges cleanly.

## Migration / save implications

None — pure client presentation slice, zero save/Core changes.

## Verification strategy

- **Implementation correctness:** `dotnet build src/Ui/SitkaP1.Ui.csproj` (0 warnings/errors), vendor SHA-256 verification, `node build/2d-gate/module-graph.mjs`, `tests/ui-smoke-multiarea.sh`, and real Edge CDP driver `tests/view25d-slice/drive-view25d-slice.mjs` at 1920×1080 and 1280×720 covering Scenario 1 loop, flat & sloped ground picking, WebGL2 fallback, and 0.64 ha / ~1,344-tree telemetry + 3 real screenshots.
- **Spec conformance:** Checklist verification in `specs/multi-2d-functional-25d-v1/checklists/requirements.md` and boundary diff check against `468079dd`.
- **Verification tier:** Tier 1–2 targeted UI/browser feature qualification (skipping Unity, Core/Save reruns, `selftest.sh`, and unrelated legacy drivers per dispatch packet).

## Risks

- **Headless Edge WebGL2 availability:** Software WebGL2 in headless Edge on Windows may require explicit ANGLE/SwiftShader flags or GPU flags; the driver will verify real WebGL2 rendering (and separately test WebGL2-unavailable fallback by overriding `HTMLCanvasElement.prototype.getContext`).
- **InstancedMesh raycasting bounds:** Must call `computeBoundingBox()` / `computeBoundingSphere()` (and disable premature culling) after updating instance matrices so raycasting hits every crown/trunk reliably.
- **Parallel layout merge conflicts:** Mitigated by keeping edits in `main.js`, `multi.html`, and `multi.css` minimal and appended/isolated.

## Implementation sequence

1. Commit approved spec/plan/tasks/checklist (`T-01`).
2. Vendor Three.js `0.180.0` MIT + `OrbitControls` + `LICENSE.txt` + `provenance.json` (`T-02`).
3. Extend `map/contract.js` and implement `map/view25d/geometry.js` + `map/view25d/adapter.js` (`T-03`).
4. Wire minimal toggle/lazy-load/fallback in `main.js`, `multi.html`, `multi.css`, register assets in `SitkaP1.Ui.csproj` and `MultiRoutes.cs`, and update `build/2d-gate/module-graph.mjs` (`T-04`).
5. Author and execute `tests/view25d-slice/drive-view25d-slice.mjs` and all targeted checks; capture 3 screenshots and telemetry (`T-05`).
6. Complete requirements checklist and `IMPLEMENTATION-HANDOFF.md`, commit, and push (`T-06`).
