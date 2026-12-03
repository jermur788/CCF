# IMPLEMENTATION HANDOFF — Angled 2.5D Stand View (Three.js First Playable Slice)

```text
IMPLEMENTATION HANDOFF
Task: CCF First Playable Slice — Angled 2.5D Stand View (Three.js)
Worker: Implementation Sub-Agent (Gemini 4 Neon, High effort; thread 2ec4b503-f804-4ed5-bd56-a69c19078453)
Role: Primary
Branch: feat/multi-2d-threejs-25d-slice-v1
Base: 468079ddfcac2b69c1db000d5dcf739bfdf11fae
Context commit: cbf3a6185754a33f4a75b96f8fe775d0041b72a1
HEAD: <see final commit SHA in git log / coordinator report; implementation commit 78c6228b0b3b96a1ba637189e6668869d868d65d>
GITHUB HANDOFF PATH: Docs/Handoffs/MultiRack-Simulation-20261201/view25d-slice/IMPLEMENTATION-HANDOFF.md
GITHUB HANDOFF COMMIT: <this commit on feat/multi-2d-threejs-25d-slice-v1>
EXTERNAL EVIDENCE ARCHIVE: /home/jer/Development/CCF-Multi-2D-ThreeJs25D-Evidence-20261201
```

## WHAT CHANGED

- Authored and committed specification artifacts (`SPEC-multi-2d-functional-25d-v1-V1`, status reconciled to `VERIFYING` across all four files while under independent review) under `specs/multi-2d-functional-25d-v1/{spec.md,plan.md,tasks.md,checklists/requirements.md}` before any code edits.
- Vendored Three.js `0.180.0` (MIT) ES-module runtime (`three.core.min.js`, `three.module.min.js`) and `OrbitControls.js` (single-line relative import specifier patch `'three'` -> `'./three.module.min.js'` for importmap-free strict-CSP serving) with `LICENSE.txt` and `provenance.json` (version, license, byte sizes, SHA-256 hashes) under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/vendor/`. Zero CDN, zero npm build step, zero outbound network.
- Added isolated 2.5D procedural geometry builder (`map/view25d/geometry.js`) and 9-method `MapRenderer` adapter (`map/view25d/adapter.js`) implementing `mount`, `render`, `setSelection`, `focusArea`, `destroy`, `hitTestClientPoint`, `setCamera`, `getCameraState`, and `setLegendExpanded` — plus an additive read-only `getDiagnostics()` helper outside the 9-method `MapRenderer` contract (used by verification telemetry) — with zero `store.js` / `api.js` imports and zero forestry/economy math:
  - Angled orthographic management camera (`OrthographicCamera`, default 40° off vertical, 22° azimuth) preserving metric scale across racks, with `OrbitControls` orbit/rotate, ground-plane pan (`screenSpacePanning = false`), bounded zoom (`[0.45, 8.0]`), bounded polar angle (`0.08..0.44π`, never clips underground), and `focusArea` rack framing.
  - Exact 1:1 coordinate mapping (`xM -> X`, `zM -> Z`, `elevationOf(...) -> Y` up) onto a shared ground surface with rack dividers and 10 m metric grid reading authoritative `elevationM` (`0.0` default flat; verified with `CCF_TEST_SYNTHETIC_SLOPE`).
  - Instanced procedural geometry (`THREE.InstancedMesh`) scaled from authoritative engine dimensions (`dbhCm`, `heightM`, `crownBaseM` or documented species ratio, `radiusM`, `speciesId`, `lifeState`): tapered trunks, conifer cones (Sitka spruce, Scots pine), broadleaf ellipsoids (Sessile oak, European beech, Downy birch, Common alder) tinted to the 2D dark-woodland palette, standing deadwood snags, cut stumps with pale heartwood caps, fallen logs flat on the ground surface (oriented via `fallenLogYawRad(windBearing)` to match `map/renderer-svg.js`'s `rotate(windBearing - 90)` convention, defaulting to `yaw = 0` east-west when `windBearing` is non-finite, with zero ID-hashing), planted saplings, and unmistakable 3D silvicultural markers (selected-tree white/sky-blue ring, retained Crop Tree double gold ring, Pending dashed amber ring, Approved solid pale-blue ring; paired ground + canopy-top rings + trunk collars so markers remain readable even in 98%-cover Sitka stands). Explicit WebGL geometry/material `dispose()` on scene update and `destroy()`.
  - 3D raycast picking for crowns/trunks (`select-tree`) and bare ground (`propose-ground-point`) with a `<= 5 px` drag-vs-click threshold so orbit/pan drags never select.
- Added additive `MAP_INTENT_KINDS` (`SELECT_TREE`, `PROPOSE_GROUND_POINT`, `FOCUS_AREA`) in `map/contract.js` while keeping all 9 `MAP_RENDERER_METHODS` and all 4 existing SVG intent kinds unchanged.
- Added minimal, conflict-hygienic hook-ups in `multi.html` (+6 lines), `multi.css` (+12/-1 lines appended at bottom; no BOM, no CR, no trailing LF matching trunk-gate convention), and `main.js` (+140/-2 lines): top-bar `[ 2D Map | 2.5D Stand ]` toggle, on-demand lazy `import('./map/view25d/adapter.js')` (zero WebGL/Three.js loaded on fresh 2D sessions), in-place renderer swap preserving selection/drafts/simulation state, and automatic WebGL2-unavailable fallback to overhead SVG with quiet inline notice (`#view25d-notice`).
- Registered all 5 new `.js` modules in both `src/Ui/SitkaP1.Ui.csproj` (`SitkaP1.Ui.multi.map.view25d.*`) and `src/Ui/MultiRoutes.cs` (`MultiPageModules`), and extended `build/2d-gate/module-graph.mjs` to validate the bounded lazy-loaded `map/view25d/` subgraph and `map/view25d/vendor/` (including side-effect imports `import 'spec'`, bare/absolute/URL/data specifiers, vendor-containment, target existence, and route allow-list checks) while keeping all forbidden dynamic-import tamper checks active.
- Added real-Edge CDP verification suite and deterministic fallen-log orientation unit test under `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/{drive-view25d-slice.mjs,run-view25d-slice-edge.sh,test-log-orientation.mjs}`.

### Presentation fallbacks (display-only, never simulation)

All hard-coded fallbacks in `map/view25d/geometry.js` are strictly display-only presentation defaults used only when authoritative engine fields are absent (or for schematic 3D proportioning) — they never feed back into simulation, ecology, or save state:

- Standing/felled tree fallbacks when engine fields are missing or non-positive: DBH `18 cm`, height `14 m`, crown radius `1.5 m`, species crown-base ratio `0.30–0.45 × H` (when `crownBaseM` is absent).
- Standing snag height: `0.78 × H` (clamped `>= 1.8 m`).
- Fallen log fallbacks & schematic proportions: log DBH `18 cm`, log height `10 m` (used only when `log.heightM` is absent; tree fallback height is `14 m`), log length `0.52 × H` (clamped `2.2–12.0 m`), log radius `0.48 × DBH` (clamped `>= 0.09 m`).
- Planted sapling fallback when `heightM` is absent: `0.6 m`.

## FILES CHANGED

- `specs/multi-2d-functional-25d-v1/spec.md` (new)
- `specs/multi-2d-functional-25d-v1/plan.md` (new)
- `specs/multi-2d-functional-25d-v1/tasks.md` (new)
- `specs/multi-2d-functional-25d-v1/checklists/requirements.md` (new)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/contract.js` (modified)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js` (new)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js` (new)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/vendor/LICENSE.txt` (new)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/vendor/OrbitControls.js` (new)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/vendor/provenance.json` (new)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/vendor/three.core.min.js` (new)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/vendor/three.module.min.js` (new)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js` (modified — minimal hook-up)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html` (modified — +6 lines)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css` (modified — +12/-1 lines appended)
- `Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs` (modified — 5 allow-listed module routes)
- `Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj` (modified — 5 EmbeddedResources)
- `Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` (modified — bounded lazy-load + vendor validation)
- `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/drive-view25d-slice.mjs` (new)
- `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/run-view25d-slice-edge.sh` (new)
- `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-log-orientation.mjs` (new)
- `Docs/Handoffs/MultiRack-Simulation-20261201/view25d-slice/IMPLEMENTATION-HANDOFF.md` (new)

## SERIALIZED UNITY FILES TOUCHED

- None. **No C# Core, Save, or Unity (`Assets/**`, `Packages/**`, `ProjectSettings/**`) work was done.**

## PLAYER-FACING RESULT

- Players see a clean `[ 2D Map | 2.5D Stand ]` toggle in the `/multi` top bar.
- Default 2D sessions load zero WebGL/Three.js and behave identically to baseline.
- Switching to **2.5D Stand** swaps in an angled orthographic WebGL2 view of the stand with tapered trunks, species-shaped conifer cones and broadleaf ellipsoids, snags, cut stumps, fallen logs, rack dividers, and unmistakable selected/Crop/Pending/Approved markers, supporting orbit, ground-plane pan, bounded zoom, rack focus, and accurate 3D crown/trunk and ground picking — with clean automatic fallback to 2D Map if WebGL2 is unavailable.

## SIMULATION / SAVE IMPACT

- **Zero.** No edits under `src/Core/**`, no save-schema changes, no forestry/ecology/economy math in JS, no Core/Save/Unity work performed.

## ASSETS ADDED OR MODIFIED

- Offline MIT vendored Three.js `0.180.0` ES-module files under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/vendor/` (~759 KB total, text JS/JSON/TXT, no Git LFS, zero Unity assets).

## MUST-NOT-CHANGE HASHES / ANCHORS

- All 9 frozen simulation anchors, `src/Core/**`, `src/Ui/wwwroot/**`, `.p0ref/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, and `2D_Simulator_Strategic_Roadmap.md` are completely untouched (verified by file-boundary diff against `468079dd`).

## INTENTIONALLY CHANGED HASHES / ANCHORS

- None.

## VERIFICATION RUN

1. `export PATH="$HOME/.dotnet:$PATH" && dotnet build src/Ui/SitkaP1.Ui.csproj`
2. Vendor SHA-256 & byte-size integrity verification against `src/Ui/multi/map/view25d/vendor/provenance.json`
3. File-boundary check: `git diff --name-only 468079dd..HEAD`
4. `node build/2d-gate/module-graph.mjs`
5. `bash tests/ui-smoke-multiarea.sh /home/jer/Development/CCF-Multi-2D-ThreeJs25D-Evidence-20261201`
6. `bash tests/view25d-slice/run-view25d-slice-edge.sh /home/jer/Development/CCF-Multi-2D-ThreeJs25D-Evidence-20261201` (runs `drive-view25d-slice.mjs` at both `1920x1080` and `1280x720` against flat and `CCF_TEST_SYNTHETIC_SLOPE="slopeX=0.15,slopeZ=0.05,base=10"` servers)
7. Visual inspection of all 3 rendered PNG screenshots in `/home/jer/Development/CCF-Multi-2D-ThreeJs25D-Evidence-20261201/`

## VERIFICATION RESULTS

- `dotnet build src/Ui/SitkaP1.Ui.csproj`: **PASS** (0 Warning(s), 0 Error(s), .NET SDK 8.0.134).
- Vendor SHA-256 integrity: **PASS** (all 4 files match `provenance.json` byte sizes and SHA-256 digests).
- File-boundary check (`468079dd..HEAD`): **PASS** (zero edits under `Assets/`, `Packages/`, `ProjectSettings/`, `src/Core/`, `src/Ui/wwwroot/`, `.p0ref/`, or `2D_Simulator_Strategic_Roadmap.md`).
- `node build/2d-gate/module-graph.mjs`: **PASS** (`31 modules, acyclic, all reachable from main.js, 1 module script tag`).
- `tests/ui-smoke-multiarea.sh`: **PASS** (`377 passed, 0 failed`).
- `tests/view25d-slice/run-view25d-slice-edge.sh`: **PASS** (`48 passed, 0 failed` across 1920×1080 and 1280×720):
  - Lazy-load: `0` view25d/Three.js requests in 2D; `5` self-origin requests on switch to 2.5D; zero 404/5xx/external/CSP/console/WebGL errors.
  - Scenario 1 loop on 0.16 ha / 2-rack Sitka plot (256 living): orbit/pan/bounded zoom/rack focus, 3D raycast tree pick matching inspector (`MA-A-0127`, Sitka spruce, DBH 19.7 cm, Height 14.2 m), Crop Tree double gold ring, competitor (`MA-A-0120`) dashed amber Pending ring, Approve solid pale-blue ring, Execute cut stump (`stumps=1`), Advance 1 Year (`year=1`, `stumps=1`, `snags=7`, `logs=7`), switch back to 2D Map with identical state.
  - Ground-pick accuracy: flat `err=0.000 m, elev=0.000 m`; `CCF_TEST_SYNTHETIC_SLOPE` `xzErr=0.000 m, yErr=0.000 m` with bit-identical horizontal metrics.
  - WebGL2 fallback: clean fallback to 2D SVG with inline notice and preserved selection (`MA-A-001`).
  - View-switch disposal: WebGL `memory.geometries` stayed constant (`[15, 15, 15]`) across 3 repeated 2D <-> 2.5D switches and scene rebuilds. Because each 2D -> 2.5D toggle creates a fresh `WebGLRenderer` instance after `destroy()`, this evidence establishes geometry-count stability alongside explicit `dispose()` code review (not object-identity reuse across toggles).
  - 0.64 ha / 5-rack stand telemetry (the full stand contains **1,344 trees**, of which the 2.5D view rendered **538** across the active and neighbouring racks, matching the 2D multi-rack viewport contract; all browser runs used software WebGL via SwiftShader and no hardware-GPU profile was taken):
    - 1920×1080: render median `0.2 ms` (max `1.0 ms`), pick median `1.2 ms` (max `4.1 ms`), geometries `8`, draw calls `8`, triangles `28,808`.
    - 1280×720: render median `0.2 ms` (max `0.6 ms`), pick median `0.7 ms` (max `3.1 ms`), geometries `8`, draw calls `8`, triangles `28,808`.
- External evidence artifacts:
  - `/home/jer/Development/CCF-Multi-2D-ThreeJs25D-Evidence-20261201/25d-two-rack-overview.png` (236,637 bytes)
  - `/home/jer/Development/CCF-Multi-2D-ThreeJs25D-Evidence-20261201/25d-selected-crop-and-pending.png` (284,280 bytes)
  - `/home/jer/Development/CCF-Multi-2D-ThreeJs25D-Evidence-20261201/25d-after-fell-and-advance.png` (263,537 bytes)
  - `/home/jer/Development/CCF-Multi-2D-ThreeJs25D-Evidence-20261201/view25d-slice-edge.log`
  - `/home/jer/Development/CCF-Multi-2D-ThreeJs25D-Evidence-20261201/ui-smoke-multiarea.txt`
  - `/home/jer/Development/CCF-Multi-2D-ThreeJs25D-Evidence-20261201/telemetry-1920x1080.json`
  - `/home/jer/Development/CCF-Multi-2D-ThreeJs25D-Evidence-20261201/telemetry-1280x720.json`

## SPEC CONFORMANCE (SPEC REQUIRED only)

- **SPEC CONFORMANCE:** PASS (`specs/multi-2d-functional-25d-v1/checklists/requirements.md`)

## REMAINING VERIFICATION GATES

- Independent review (G2) and integration into `integration/2d-sim` (G4) alongside the parallel Full-Screen Map-First Layout lane.
- `build/2d-gate/selftest.sh`, Unity, Core/Save test suites, and unrelated legacy drivers were intentionally skipped per dispatch scope (no C# Core, Save, or Unity files were touched).

## KNOWN LIMITATIONS

- Analytical overlays (Light Guide, Undergrowth, Natural Seedlings, soil-moisture brush), high-poly 3D art, Custom Woodland polygon builder UI, and MapLibre 3D are explicitly out of scope for this First Playable Slice.
- In 2.5D mode, `#rank-layer` 2D DOM competitor buttons are hidden (competitor selection and drafting continue cleanly in the side panel or via direct 3D tree picking).
- Multi-rack stands of 5+ racks contain 1,344 total stems on the 0.64 ha 5-rack stand, while the 2.5D view renders the engine's focused rack plus its neighbouring racks (538 stems visible), matching the 2D multi-lane viewport contract.
- The adapter exposes an additive read-only `getDiagnostics()` helper on the returned renderer object outside the 9-method `MapRenderer` contract (used for telemetry and test diagnostics).
- All automated Edge CDP browser runs used software WebGL (SwiftShader: `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`); no hardware-GPU profile was taken.

## UNRELATED WORK PRESERVED

- Primary checkout `/home/jer/Development/CCF-HP` untouched; work confined strictly to `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-ThreeJs25D-Slice-20261201`.

## DECISIONS NEEDED

- None.

## WORKER ASSESSMENT

- Ready for review: **Yes**

## RECOMMENDED NEXT STEP

- Coordinator / independent reviewer inspects `feat/multi-2d-threejs-25d-slice-v1` and screenshots in `/home/jer/Development/CCF-Multi-2D-ThreeJs25D-Evidence-20261201`, then integrates with the parallel Map-First Layout lane into `integration/2d-sim`.
