# TASK PACKET — Wire walking path & gravel forest road into the angled 2.5D view

| Field | Value |
|---|---|
| Task | `multi-2d-view25d-paths-road-v1` |
| Repository | `https://github.com/jermur788/CCF` |
| Feature branch | `feat/multi-2d-view25d-paths-road-v1` |
| Base | `origin/integration/2d-sim` @ `41453697c243e443cf00b69b54991f318b7f47d8` |
| Worktree | `/media/jer/Files/CCF-Multi-2D-View25dPathsRoad-20261204` |
| Workshop source (read-only) | `/media/jer/ZX20/CCF-Asset-Workshop/Paths-And-Road-20261204/` |
| Builder | Claude Opus 5.5 (`effort: high`) — sole author of code commits |
| Reviewer | fresh thread, Codex GPT-6.2 Sol (`reasoningEffort: medium`), review branch only |
| Merge | **STOP before merging.** Nothing is merged or pushed to `origin/integration/2d-sim` or `origin/main`. |

## 1. Objective

Add the finished **Walking Path & Gravel Forest Road** pack to the Angled 2.5D Stand View as a purely visual
ground/corridor layer. Simulation, routing, load-bearing and cost logic stay in the engine. The layer is derived from
authoritative frame geometry only (area polygons, shared boundaries, tree positions and ground elevations already in
`MapFrame`) and is never picked, never written back and never read by Core.

## 2. Hard fences

Allowed writable paths only:

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/**`
- `Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs` and `Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj`
  (**only** to register the one new served module)
- `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/**`
- `Docs/Handoffs/MultiRack-Simulation-20261204/view25d-paths-road/**`

Zero edits anywhere else. In particular: `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`,
`origin/main`, `src/Core/**`, `src/Ui/multi/tutorial/**`, `src/Ui/multi/dialogs/woodland.js`, `src/Ui/multi/multi.css`,
`src/Ui/multi/multi.html`, `build/**`, all tests outside `tests/view25d-slice/**`, and the 9 frozen simulation
baselines. Do not hand-edit any generated block: it must be reproduced by its packer.

## 3. Pre-settled design (implementation contract)

### 3.1 Asset pipeline — new `view25d/assets/pack-paths.py`

Follow `pack-ground.py` / `pack-pine.py` exactly in style: Python 3 stdlib only, imports the shared helpers from
`pack-assets.py` by path, `--check` proves the committed output reproduces byte-for-byte, and it writes
`view25d/assets/paths-road-provenance.json` plus a section in `view25d/assets/README.md`.

Input: `--exports /media/jer/ZX20/CCF-Asset-Workshop/Paths-And-Road-20261204/exports`.

Pin against the workshop, not against a copy:

- `exports/asset-manifest.json`, 10,936 bytes, SHA-256 `b0e100947bea168d2f2fcc962ec988e1417d1efb8aabedf795c867d247e74c22`
- `exports/SHA256SUMS.txt` (all 13 file hashes)
- five GLBs (`glb/walking_path_straight_4m.glb`, `glb/walking_path_bend_30deg.glb`,
  `glb/forest_road_straight_4m.glb`, `glb/forest_road_bend_30deg.glb`, `glb/road_gravel_patch_01.glb`)
- six textures (`textures/ccf_path_albedo.jpg`, `ccf_path_normal.jpg`, `ccf_path_orm.png`,
  `ccf_road_albedo.jpg`, `ccf_road_normal.jpg`, `ccf_road_orm.png`). Previews are **not** embedded.
- cross-check every GLB triangle count, `size_m` bounds, corridor widths, surface/skirt heights and snap points in the
  manifest; refuse on any mismatch.

GLBs are single-node / single-mesh / single-primitive, mode 4, no extensions, attributes `POSITION`, `NORMAL`,
`TEXCOORD_0`, `TANGENT`, with textures embedded in the GLB. Verify the standalone texture files are byte-identical to
the GLB-embedded images (as `pack-pine.py` does) before embedding once each.

Output: a generated block appended to the **new module** `view25d/paths-road.js`
(`PATHROAD_PAYLOAD_META`, `PATHROAD_PAYLOAD_BLOB_BASE64`, `PATHROAD_PAYLOAD_TEXTURES`) using the same quantisation as
the ground/pine blocks (u16 positions/uvs, i8 normals, u16 indices, de-duplicated buffers). Do not append to
`geometry.js` and do not touch the existing ASSET / GROUND / PINE blocks.

### 3.2 New served module — `view25d/paths-road.js`

Register it in `SitkaP1.Ui.csproj` (`EmbeddedResource` + `LogicalName`) and in `MultiRoutes.cs`
(`("multi/map/view25d/paths-road.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.view25d.paths-road.js"), "text/javascript; charset=utf-8")`),
mirroring the existing `view25d/geometry.js` entries. `geometry.js` imports it statically.

Exports (names are a suggestion; keep them clear):

- `decodePathsRoadPayload()` — cached, pure, `atob` only, no `fetch`/object URLs/`GLTFLoader`.
- `createPathsRoadAssets()` — per-mount GPU resources: one `BufferGeometry` per model, a path material and a road
  material (`map`, `normalMap`, `roughnessMap` = the pack ORM, `metalness 0`, `roughness 1`, `flipY false`), six
  textures. Node-safe (no `Image` → untextured materials, exactly like `createAssetPrimitives`). `dispose()` is
  idempotent and disposes geometry, materials and textures exactly once.
- `derivePathsRoadLayout(...)` — pure layout function (see 3.3), unit-testable without WebGL.
- `buildPathsRoadLayer(...)` — builds merged, terrain-conforming meshes and diagnostics.

### 3.3 Layout rules (authoritative-geometry derivation, not routing)

The view has no engine route data. The corridor geometry is therefore derived from the polygons already in the frame,
the same way `rackCorridorOf` derives the extraction-rack corridor from Rack 1 / Rack 2. Document this explicitly in
comments and the handoff: it is a presentation derivation with engine references, never a route plan, pathfinder,
fetch-cost or load-bearing calculation.

1. **Gravel forest road (5.6 m corridor, 4 m straight modules).** For the first pair of displayed areas that share a
   boundary edge (within 1 cm, either winding order), take the **longest shared edge** as the road centreline,
   running north-south or any orientation. Corridor is **centred** on the edge (2.8 m into each area). Each 4 m module
   is drawn only when the full 5.6 m x 4 m module footprint is free of every standing trunk (living, standing snag, and
   planted/planned stems that the frame exposes) of both areas. Felled stumps are driven over and never block. Use the
   existing circle-vs-rectangle rule (`circleTouchesRectXZ`, touching counts as blocking) with the trunk radius from
   recorded DBH. If no pair shares an edge, draw no road and say why in diagnostics. Do not draw two roads.
2. **Walking path (3.6 m corridor, 4 m straight modules).** On the same first area, take its **longest outer boundary
   edge** (an edge not shared with another displayed area) and draw the path corridor **inside** the area, from the edge
   inward 3.6 m. Same 4 m modules, same standing-trunk gate using that area's stems. If the longest outer edge is fully
   blocked, fall back deterministically to the next-longest outer edge; if every edge is fully blocked, draw no path and
   report it. Do not draw more than one path.
3. **Gravel patches (1.6 m x 1.0 m).** Place one patch at each end of each drawn contiguous run of road modules
   (runs >= 2 modules) and one at each end of each drawn contiguous run of path modules (runs >= 2 modules). Orientation
   follows the corridor tangent, offset no more than the corridor half-width, and never outside the drawn corridor
   footprint. Positions are a pure function of the drawn module geometry (no random seed, no clock).
4. **Bend pieces.** Decode, price and unit-test `walking_path_bend_30deg` and `forest_road_bend_30deg`, but place no
   bends in this pass: the current view exposes no authoritative curved corridor, and inventing one would be routing.
   State this in the handoff.
5. **Determinism.** Layout depends only on the frame (area order, polygon vertices, stem positions/DBH/status). No
   `Math.random`, no `Date`, no DOM measurement. Two builds of the same frame produce identical vertices.

### 3.4 Ground contact and orientation

- Preserve **North-up**: `zM -> -Z`, East -> `+X`, elevation -> `+Y`. Do not rotate or mirror the corridors.
- Conform each module vertex to the ground: world `y = terrainHeightAt(x, zM) + localY`, where `localY` is the GLB's
  own local height (surface ~4.5-5.9 mm above the floor, 25 mm skirt below). The piece therefore bends with the
  terrain, its surface stays just above the ground and its skirt is buried — no floor cutting and no raised slab.
- `terrainHeightAt` must be the same surface the viewer sees: the existing `reliefHeightAt` for a rack that draws the
  Sitka relief skin, otherwise that area's engine sampler. Extend the relief-skin hole test so the skin is omitted under
  the drawn road / path / patch footprints (the same mechanism the rack strip already uses) so the skin cannot poke
  through.
- On a corridor that overlaps the existing extraction rack strip (Rack 1 / Rack 2 shared edge), the road **replaces**
  the strip: do not draw strip modules that the road covers. The strip stays as the fallback when the road pack is
  unavailable or no road module is clear.
- Corridor meshes are merged per material, `receiveShadow = true`, never cast, `raycast = () => {}` (never pickable),
  and carry a `userData.role` such as `paths-road:road` / `paths-road:path` / `paths-road:patch`.
- Dispose every per-build geometry on update/unmount (push to `dynamicGeometries`); dispose materials and textures once
  per mount in `createSharedPrimitives().dispose()`.

### 3.5 Diagnostics

Add a `pathsRoad` block to `groundDiag` (and therefore to the adapter diagnostics) reporting: availability, source
hashes, corridor count, module totals, drawn modules, skip reasons, patch count, triangles, texture/material names and
`displayOnly: true`. The adapter's diagnostics must keep working when the pack fails to decode (layer absent, trees
unaffected).

## 4. Tests (new, under `tests/view25d-slice/`)

Add two focused Node test files and wire them into `run-view25d-slice-edge.sh` as `U08` / `U09` in the existing style
(unit-test detail lines prefixed `UNIT `):
`test-paths-road-assets.mjs` and `test-paths-road-layout.mjs`. Cover at least:

- payload integrity: manifest hash/bytes, per-file hashes, provenance block hash == the block in `paths-road.js`,
  five models with manifest triangle counts and bounds, six textures, no `fetch`/`GLTFLoader`/`objectURL`;
- decode: attribute lengths, index counts, exact manifest size/corridor-width/surface-height reproduction;
- materials: separate path and road materials, ORM roughness, normal maps, `flipY false`, colour spaces;
- layout: rectangle frame and the real MA-1-style pentagon frame (shared edge `(36,2)-(40,18)`), deterministic output,
  road centred on the shared edge, path inside the longest outer edge, trunk gating (a synthetic trunk in a module
  removes exactly that module), no road for a single area, no path when every edge is blocked;
- ground contact: every vertex within `[terrain - 0.026, terrain + 0.026]`, module footprint inside its corridor,
  A-entry / B-exit oriented along the corridor (North-up preserved), merged triangle totals equal to
  modules x manifest triangles;
- an integration check that `buildStandScene` on a synthetic two-area frame reports `groundDiag.pathsRoad` with drawn
  modules and that the corridor meshes are never pickable;
- dispose: assets disposed exactly once, textures disposed, per-build geometries disposed.

## 5. Verification diet (exactly these, nothing else)

```
dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release          # 0 warnings, 0 errors
node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs                       # PASS, acyclic, all reachable
node Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-paths-road-assets.mjs
node Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-paths-road-layout.mjs
node Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-species-geometry.mjs        # regression
node Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-log-orientation.mjs         # regression
python3 -I .../view25d/assets/pack-paths.py --exports <workshop>/exports --check     # reproducible, writes nothing
git diff --name-only <base> && git status --porcelain                               # allowed paths only, clean tree
```

Skip Core/Corridors/Save suites, tutorial suites, `compact-frame`, `selftest.sh` and Unity. Do not run the Unity
Editor. Do not run the Edge/WSL driver (no Windows node in this environment); say so rather than claiming a visual
check.

## 6. Commit and reporting rules

- Commit only inside the worktree, on `feat/multi-2d-view25d-paths-road-v1`. **Do not push. Do not merge. Do not create
  or touch `review/multi-2d-view25d-paths-road-v1`.**
- Every commit ends with the trailer `Executed-By: claudeAgent/claude-opus-5-5/high`.
- Write `Docs/Handoffs/MultiRack-Simulation-20261204/view25d-paths-road/BUILDER-RESULT.md` with: what changed, files,
  exact commands and results, player-facing result, what was *not* verified, residual risks, and the final commit SHA.
- Report actual files changed, actual test counts and actual output. Never claim a check you did not run.
