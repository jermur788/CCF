# Multi-2D Functional Angled 2.5D Stand View Specification (First Playable Slice)

- **Spec ID:** SPEC-multi-2d-functional-25d-v1-V1
- **Status:** VERIFYING
- **Owner:** Product Owner / T3 Coordinator (`5031c575-3b02-4356-acae-62af131f5a8b`)
- **Created:** 2026-12-01
- **Last updated:** 2026-12-01
- **Decision log references:** D-020 (presentation authority — renderers compute zero forestry/ecology/economy), D-063 (selective SDD)
- **Milestone:** Multi-2D Simulator — First Playable Slice: Angled 2.5D Stand View (Three.js)
- **Related evidence:** `specs/multi-2d-renderer-seam-v1/spec.md`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/contract.js`
- **Supersedes / superseded by:** None (builds directly on the `MapRenderer` contract and read-only `elevationM` convention delivered by `SPEC-multi-2d-renderer-seam-v1-V1`)

## Authority note

**owner-approved 2026-12-01 dispatch; no new product scope.**

## Product intent

Deliver the **First Playable Slice** of an angled 2.5D Stand View inside `/multi` using an offline-vendored MIT Three.js WebGL2 renderer plugged cleanly into the `MapRenderer` contract (`src/Ui/multi/map/contract.js`). Players can toggle seamlessly between **2D Map** and **2.5D Stand** in place without losing selection, pending Work Plan drafts, or simulation state, while inspecting realistic scaled stems, canopies, snags, cut stumps, fallen logs, and silvicultural markers on a shared ground surface that honours authoritative engine `elevationM`.

## Problem

The overhead inline SVG map provides a clear planimetric view of crowns and rack boundaries, and `SPEC-multi-2d-renderer-seam-v1-V1` established a clean `MapRenderer` contract and read-only `elevationM` datum. However, players cannot yet inspect stand vertical structure (trunk DBH, tree height, crown base height, vertical canopy stratification, standing deadwood snags vs cut stumps and fallen logs, or ground elevation) from an angled 2.5D management viewpoint.

## Goals

- Add an isolated Three.js 2.5D renderer adapter under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/` using an offline-vendored MIT Three.js ES-module build and `OrbitControls` (no npm build step, no CDN, zero outbound network, strict-CSP safe).
- Lazy-load `map/view25d/adapter.js` (and Three.js) only when the player switches to **2.5D Stand**, leaving fresh 2D sessions with zero WebGL/Three.js loads and untouched baseline overhead SVG behaviour.
- Implement the exact 9-method `MapRenderer` contract (`mount`, `render`, `setSelection`, `focusArea`, `destroy`, `hitTestClientPoint`, `setCamera`, `getCameraState`, `setLegendExpanded`), consuming frozen `MapFrame` snapshots and emitting neutral `MapIntent` values.
- Provide an angled orthographic management camera (~35–45° off vertical) preserving metric scale across racks, with orbit/rotate, ground-plane pan, bounded scroll zoom (never clipping underground), and rack focus via `focusArea`.
- Map engine coordinates 1:1 with right-handed Three.js handedness (`xM -> +X` East, `zM -> -Z` North, `elevationM` via `elevationOf` `-> +Y` Up, avoiding north-south reflection relative to the 2D map) onto a shared ground surface with rack dividers reading authoritative `elevationM` (`0.0` default flat, working seamlessly with `CCF_TEST_SYNTHETIC_SLOPE`).
- Render lightweight procedural tree geometry strictly from authoritative engine dimensions (`dbhCm`, `heightM`, `crownBaseM` or species ratio, `radiusM`, `species`, `lifeState`) with zero decorative simulation RNG and zero invented stem quality/taper defects/branching.
- Render unmistakable 3D silvicultural markers (selected-tree ground ring, retained Crop Tree double gold ring, Pending dashed/amber Work Plan ring, Approved solid pale-blue Work Plan ring).
- Provide accurate 3D raycast picking for crowns/trunks (`select-tree`) and bare ground (`propose-ground-point`) with a `<= 5 px` drag-vs-click threshold so orbit/pan drags never select.
- Add a clean `[ 2D Map | 2.5D Stand ]` toggle in the top bar that swaps renderers in place, with automatic fallback to overhead SVG (quiet inline notice, zero lost selection) if WebGL2 is unavailable or init fails.
- Dispose all WebGL geometries and materials on scene update and `destroy()` with zero resource leaks.

## Non-goals (Out of scope for this First Playable Slice)

- Custom Woodland polygon builder UI or geometry changes.
- Soil-moisture brush or dense analytical overlays in 2.5D.
- High-poly 3D art, GLTF models, or external asset pipelines.
- MapLibre 3D integration.
- Any C# Core simulation, save-schema, Unity (`Assets/**`, `Packages/**`, `ProjectSettings/**`), `src/Ui/wwwroot/**`, or protected 3D stand changes.
- Any forestry, ecological, spacing, canopy, light, or financial math in JS.

## User / player workflows

1. **Default 2D startup:** Player opens `/multi` -> overhead 2D SVG map renders identically to baseline; zero 2.5D/Three.js modules are fetched; `[ 2D Map | 2.5D Stand ]` toggle in the top bar shows `2D Map` active.
2. **Switch to 2.5D Stand:** Player clicks **2.5D Stand** -> `map/view25d/adapter.js` and vendored Three.js lazy-load from `'self'` -> WebGL2 canvas mounts in place inside `#map-pane` -> current selection, rack focus, and pending Work Plan drafts stay intact.
3. **Camera navigation:** Player orbits with left-drag, pans across the ground plane with right-drag (or Shift+drag / dock compass buttons), zooms with bounded mouse wheel (or dock `- / Fit / +`), and focuses racks via the rack tabs/switcher without ever clipping underground.
4. **Scenario 1 silvicultural loop in 2.5D:**
   - Click a tree crown or trunk (`<= 5 px` pointer travel) -> Inspector displays matching species, DBH, and height; selected-tree ground ring appears.
   - Mark Crop Tree -> unmistakable double gold ring appears around the retained Crop Tree.
   - Select a competitor -> Add to Work Plan -> dashed amber Pending ring appears.
   - Open Work Plan -> Approve -> solid pale-blue Approved ring appears -> Execute -> felled competitor transitions in 3D to cut stump (and fallen log when present).
   - Advance 1 Year -> 3D stand updates cleanly with zero WebGL errors.
5. **Ground picking:** In bare-ground or placement modes (`Inspect Cell`, `Plant`, `Spot Clear`), clicking ground in 2.5D (both flat stands and `CCF_TEST_SYNTHETIC_SLOPE`) resolves accurate `(xM, zM)` and `elevationM` without altering horizontal engine metrics.
6. **Switch back to 2D Map:** Clicking **2D Map** disposes WebGL resources and remounts the overhead SVG renderer in place with identical tree IDs, marks, drafts, and woodland state.
7. **WebGL2 fallback:** If WebGL2 context creation fails or is unavailable, the UI stays in overhead 2D SVG automatically, preserves selection/drafts, and shows a quiet non-blocking inline notice.

## Functional requirements

- **FR-1 (Offline Vendored Three.js):** Three.js MIT ES-module build (`three.core.min.js`, `three.module.min.js`) and `OrbitControls.js` MUST be vendored under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/vendor/` alongside `LICENSE.txt` and `provenance.json` (version, license, byte sizes, SHA-256 hashes, and any minimal relative-import patch record). Zero CDN URLs, zero npm build step, zero outbound network, strict-CSP safe.
- **FR-2 (EmbeddedResource & Route Registration):** Every `.js` module added under `src/Ui/multi/map/view25d/` (including vendor modules) MUST be registered both as an `<EmbeddedResource>` in `src/Ui/SitkaP1.Ui.csproj` (`SitkaP1.Ui.multi.map.view25d.*`) and in the `MultiPageModules` allow-list table in `src/Ui/MultiRoutes.cs`.
- **FR-3 (Lazy Loading & Zero 2D Regression):** `main.js` MUST lazy-load `./map/view25d/adapter.js` only when the player activates **2.5D Stand**. Fresh 2D sessions MUST fetch zero `view25d` or Three.js modules and create zero WebGL contexts.
- **FR-4 (MapRenderer Contract Conformance):** The 2.5D adapter MUST implement the exact 9 methods in `MAP_RENDERER_METHODS` (`mount`, `render`, `setSelection`, `focusArea`, `destroy`, `hitTestClientPoint`, `setCamera`, `getCameraState`, `setLegendExpanded`), pass `assertMapRenderer`, consume frozen `MapFrame` snapshots without importing `store.js`, and emit neutral `MapIntent` objects (`select-tree`, `propose-ground-point`, `focus-area`, `camera-change`).
- **FR-5 (Graceful WebGL2 Fallback):** If WebGL2 is unavailable or initialisation fails, switching to 2.5D MUST fall back cleanly to the overhead SVG renderer with a quiet non-blocking inline notice and zero lost selection or draft state.
- **FR-6 (Angled Orthographic Camera & Controls):** The 2.5D renderer MUST use an orthographic camera defaulting to ~35–45° off vertical (preserving metric scale across racks) with orbit/rotate, ground-plane pan, bounded zoom (never clipping underground), and rack focus via `focusArea`.
- **FR-7 (1:1 Coordinate Mapping & Authoritative Ground Surface):** Engine coordinates MUST map 1:1 with right-handed Three.js handedness (`xM -> +X` East, `zM -> -Z` North, `elevationOf(...) -> +Y` Up) so the 2.5D stand is never mirrored relative to the 2D overhead map or geography (mapping `zM -> +Z` in right-handed Three.js reflects the stand north-to-south). The ground surface and rack dividers MUST read authoritative `elevationM` (`0.0` default flat) and render sloped surfaces accurately under `CCF_TEST_SYNTHETIC_SLOPE` without inventing private terrain.
- **FR-8 (Authoritative Procedural Tree Geometry & Silvicultural Markers):**
  - Living trunks: tapered cylinders scaled to `dbhCm` and trunk height.
  - Living crowns: conifer cones (`sitka-spruce`, `scots-pine`) and broadleaf ellipsoids (`sessile-oak`, `beech`, `downy-birch`, `common-alder`) scaled strictly from `radiusM`, `heightM`, and `crownBaseM` (or documented species ratio when absent), tinted to the 2D dark-woodland species palette.
  - Standing deadwood (snags), cut stumps (`Felled`), and fallen logs (`deadwoodLogs` flat on the ground surface, matching the 2D SVG `renderer-svg.js` orientation convention under the right-handed `X=East, -Z=North` frame: `yaw = ((90 - windBearing) * π / 180)` when `windBearing` is finite so the east-aligned log's narrow tip points along `(sin B, -cos B)` and its butt opposite, and `yaw = 0` east-west default with zero ID-hashing when `windBearing` is not finite).
  - Unmistakable 3D ground markers: selected-tree ring, retained Crop Tree double gold ring, Pending dashed/amber ring, and Approved solid pale-blue ring.
  - Zero decorative simulation RNG; never invent stem quality, taper defects, or branching not in engine data.
  - All WebGL geometries and materials MUST be disposed cleanly on scene update and `destroy()`.
- **FR-9 (Raycast Picking & Drag Threshold):** Pointer clicks MUST raycast crowns/trunks (`select-tree`) and bare ground (`propose-ground-point`) using a drag-vs-click threshold of `<= 5 px` so orbit/pan drags never trigger selection.
- **FR-10 (Minimal Top-Bar View Switcher & Conflict Hygiene):** A `[ 2D Map | 2.5D Stand ]` toggle in the top bar swaps renderers in place with minimal, surgical diffs to `multi.html`, `multi.css`, and `main.js`. Player-facing copy uses "rack" everywhere.

## Authority / source of truth

- **Accepted product intent:** Owner-approved 2026-12-01 dispatch (`5031c575-3b02-4356-acae-62af131f5a8b`), `Docs/Project/decision-log.md` (D-020, D-063), `Docs/Project/current-milestone.md`, `Docs/Project/game-brief.md`.
- **Implementation facts:** Inspected worktree at base `468079ddfcac2b69c1db000d5dcf739bfdf11fae` (`origin/integration/2d-sim`), context commit `cbf3a6185754a33f4a75b96f8fe775d0041b72a1`.
- **Supporting evidence:** `specs/multi-2d-renderer-seam-v1/spec.md`, `Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs`, `Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs`, `Tools/MultiRackSitkaP1Lab/src/Ui/PlayerApi.cs`.
- **Spec authority:** Owner-approved 2026-12-01 dispatch; currently `VERIFYING` under independent review; governs this First Playable Slice subordinate to the project authority hierarchy.

## Evidence classification

Pure presentation and interaction geometry slice (zero ecological modelling changes). Species crown shapes (conifer cone vs broadleaf ellipsoid) and fallback crown-base ratios (used only when Core does not supply `crownBaseHeightM`) are simplified presentation abstractions, not empirical allometric models. `CCF_TEST_SYNTHETIC_SLOPE` is a test-only synthetic linear slope fixture.

## Save / backward compatibility

**No save impact** — zero changes to `src/Core/**`, save schemas, or persistence. View mode (`2D Map` vs `2.5D Stand`) is transient client presentation state only; switching views or saving/loading leaves all simulation state and save bytes untouched.

## Security / write-back

Strict existing CSP (`default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`) remains unchanged. All vendored Three.js files are served from embedded server memory on explicit allow-listed routes with zero `eval`, zero inline scripts/styles, and zero outbound network requests. No new write endpoints are added.

## Acceptance criteria

- **AC-1:** `dotnet build src/Ui/SitkaP1.Ui.csproj` on SDK `8.0.133` succeeds with **0 warnings / 0 errors**.
- **AC-2:** Vendor SHA-256 integrity check passes: every file in `map/view25d/vendor/provenance.json` matches its exact on-disk byte size and SHA-256 hash.
- **AC-3:** File-boundary check (`git diff --name-only 468079dd..HEAD`) shows zero changes under `Assets/`, `Packages/`, `ProjectSettings/`, `src/Core/`, `src/Ui/wwwroot/`, and `2D_Simulator_Strategic_Roadmap.md`.
- **AC-4:** `node build/2d-gate/module-graph.mjs` passes with zero errors (enforcing LF-only, no BOM/CR, EmbeddedResource & MultiRoutes parity, acyclic graph, reachability, and bounded lazy-import allow-list).
- **AC-5:** `tests/ui-smoke-multiarea.sh <evidence-dir>` passes completely.
- **AC-6:** Real Edge CDP driver `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/drive-view25d-slice.mjs` passes at both **1920×1080** and **1280×720**, verifying:
  - End-to-end Scenario 1 loop on a 0.16 ha / 2-rack Sitka plot (lazy-load 2.5D with zero console/CSP/404/external requests, orbit/pan/zoom/rack focus, tree pick -> matching inspector dims, Mark Crop -> gold ring, competitor -> Pending Work Plan -> amber ring, Approve -> Execute -> cut stump/fallen log in 3D, Advance 1 Year -> clean update, switch back to 2D Map -> identical state).
  - Ground-pick accuracy on flat ground and on `CCF_TEST_SYNTHETIC_SLOPE` with horizontal metrics unchanged.
  - Automatic fallback to overhead SVG when WebGL2 context creation is unavailable.
  - Telemetry: render frame time, raycast pick latency, WebGL geometry/buffer counts across view switches and on a 0.64 ha / ~1,344-tree multi-rack stand.
- **AC-7:** Three real PNG screenshots saved to the evidence folder root: `25d-two-rack-overview.png`, `25d-selected-crop-and-pending.png`, and `25d-after-fell-and-advance.png`.

## Stop conditions

1. Any requirement appears to require editing a protected path (`Assets/**`, `Packages/**`, `ProjectSettings/**`, `src/Core/**`, `src/Ui/wwwroot/**`, frozen anchors, or roadmap).
2. Any requirement appears to require weakening strict CSP or adding external network/CDN/npm build dependencies.
3. A genuine product ambiguity not settled by this approved spec arises.

## Open product decisions

None — all scope and acceptance boundaries are settled by the owner-approved 2026-12-01 dispatch.
