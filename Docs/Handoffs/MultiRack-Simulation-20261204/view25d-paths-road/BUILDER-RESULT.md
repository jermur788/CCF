# BUILDER RESULT — multi-2d-view25d-paths-road-v1

| Field | Value |
|---|---|
| Task | `multi-2d-view25d-paths-road-v1` (Wire walking path & gravel forest road into the angled 2.5D view) |
| Builder | claudeAgent / claude-opus-5-5 / high |
| Branch | `feat/multi-2d-view25d-paths-road-v1` (local only: **not pushed, not merged**) |
| Base | `41453697c243e443cf00b69b54991f318b7f47d8` |
| Implementation commit | `956c4945` (all code, tests, packer, provenance) |
| Docs commit | the commit that adds this file on top of `956c4945` (SHA reported in the builder's reply; a file cannot name its own commit) |
| Unity | not run (not needed, not available for this task) |
| Browser / Edge / WSL driver | **not run** (no Windows node here). No screenshot or visual check was made. |

## What changed

1. **New packer `view25d/assets/pack-paths.py`** (Python 3 stdlib, imports the `pack-assets.py` helpers by path, same style
   as `pack-ground.py` / `pack-pine.py`). It pins the workshop itself, not a copy: `asset-manifest.json` (10,936 bytes,
   `b0e10094…4c22`), `SHA256SUMS.txt` (`1640daa9…a8b0`; all 13 pack hashes, previews included, must agree with the pins,
   the manifest and the files on disk), the five GLBs and the six textures. It refuses on any mismatch of GLB structure
   (one node without transform, one mesh, one primitive, mode 4, no extensions, attributes exactly
   `POSITION/NORMAL/TEXCOORD_0/TANGENT`, one material with the manifest name / texture set, metallic 0, roughness 1),
   triangle counts, `bbox_blender_zup`, `size_m`, corridor widths, the −25 mm skirt edge, `surface_above_floor_min`, both
   snap points (end row on the snap line spanning the full corridor width) and the patch footprint / peak. It writes the
   generated block `PATHROAD_PAYLOAD_META` / `PATHROAD_PAYLOAD_BLOB_BASE64` / `PATHROAD_PAYLOAD_TEXTURES` at the end of the
   new module `paths-road.js` (u16 positions/uvs, i8 normals, u16 indices, de-duplicated buffers), plus
   `paths-road-provenance.json` and a README section. `--check` writes nothing.
2. **New served module `view25d/paths-road.js`**, registered in `SitkaP1.Ui.csproj` (EmbeddedResource + LogicalName) and
   `MultiRoutes.cs` (one line, mirroring `geometry.js`; see deviation D-3), imported statically by `geometry.js`. It imports
   only the vendored Three.js (module graph stays acyclic). Exports:
   - `decodePathsRoadPayload()` — cached, `atob` only.
   - `createPathsRoadAssets()` — per mount: one `BufferGeometry` per model, `paths-road-path` and `paths-road-road`
     `MeshStandardMaterial`s (`map`, `normalMap`, `roughnessMap` = ORM, metalness 0, roughness 1), six textures
     (`flipY false`, albedo sRGB, normal / ORM linear). Node without `Image`: untextured, ready at once. Own texture group:
     `state` pending → ready / failed; decode failure → `unavailable` stub. `dispose()` idempotent.
   - `derivePathsRoadLayout(areas)` — pure layout (below). `buildPathsRoadLayer(...)` — merged terrain-conforming meshes.
3. **`geometry.js`** (hand-written part only; the ASSET / GROUND / PINE generated tail is byte-identical to base):
   `createSharedPrimitives()` owns `pathsRoad` and disposes it once; `buildStandScene()` derives the layout, removes rack
   strip modules overlapped by a drawn road/path module, omits relief-skin quads under each drawn run (inset 0.2 m, with
   grid breakpoints so the hole follows the footprint exactly), keeps floor scatter off the corridors, builds the meshes and
   reports `groundDiag.pathsRoad`.
4. **`adapter.js`**: the paths-road state is part of the scene key, and one rebuild happens when its textures settle (not
   counted in `assetRebuilds`). Diagnostics already pass `currentBuild.ground`, so `ground.pathsRoad` reaches them unchanged.
5. **Tests**: `test-paths-road-assets.mjs` (26 assertions) and `test-paths-road-layout.mjs` (44 assertions), wired into
   `run-view25d-slice-edge.sh` as `U08` / `U09`.

### Layout rules as built (presentation derivation, not routing)

Derived only from the frame (area order, polygon vertices, stem positions / DBH / status), like `rackCorridorOf`. No route,
pathfinder, fetch cost, access or load-bearing logic; nothing is read by Core, picked or written back. No `Math.random`,
`Date` or DOM measurement; two builds give identical vertices (tested).

- **Road (5.6 m, 4 m straight modules)**: the first pair of displayed areas (display order) sharing an edge (endpoints within
  1 cm, either winding); the longest shared edge; corridor centred on it (2.8 m each side); canonical direction south → north
  (west → east for an east-west edge). Modules tile the edge centred (slack split at both ends). A module is drawn only when
  no standing stem touches its full 5.6 × 4 m footprint (inclusive circle-vs-rectangle rule, identical to
  `circleTouchesRectXZ`, tested on 2,500 cases) and the footprint lies inside the two areas. One road at most.
- **Walking path (3.6 m)**: inside the first area of that pair (or the first displayed area), along its longest outer edge,
  from the edge inward 3.6 m; ties keep polygon edge order; next-longest fallback when an edge is fully blocked; no path if
  every edge is blocked. Path modules overlapping a drawn road module are skipped (`road-overlap`), so there is never a
  path / road overlap. One path at most.
- **Blocking stems**: every displayed area's living / planned items, standing snags, planted saplings and natural recruits
  (radius from DBH, else the 0.15 m stand-in). Felled stumps and dead trees lying down never block.
- **Gravel patches**: one at each end of each drawn run of ≥ 2 modules, centred across, long axis along the corridor, centre
  1.0 m inside the run end, so the whole patch lies inside its host module. The patch rides on the host piece: each vertex is
  lifted by the host's own local surface height (as the manifest asks: "on the road surface itself the engine must lift it
  by the local road height").
- **Bends**: `walking_path_bend_30deg` and `forest_road_bend_30deg` are decoded and tested (triangles, size, corridor width,
  snap rows, 30°) but **not placed**: the view exposes no authoritative curved corridor, and inventing one would be routing.

### Ground contact and orientation

North-up preserved (xM → +X, zM → −Z, elevation → +Y; local +X = across, local −Z = along; a proper rotation, tested for
handedness). Each vertex: `y = terrainAt(x, zM) + GLB local y` (+ host surface for a patch). `terrainAt` is the **drawn
relief-skin surface** on a rack that shows the Sitka relief skin (the same triangle surface the viewer sees, rather than the
continuous `reliefHeightAt`, so the skin and the piece agree at the hole edge; see D-4), otherwise the area's engine
sampler; the area is the displayed one containing the point. Normals are rotated with the piece and tilted by the terrain
gradient (central difference ±0.25 m). Meshes: one per role (`paths-road:road`, `paths-road:path`, `paths-road:patch`; road
and patch share the road material), `receiveShadow` true, never cast, `raycast = () => {}`, per-build geometries pushed to
`dynamicGeometries`.

## Files

```
M  Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs                          (+1, module registration)
M  Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj                       (+1, module registration)
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/README.md
A  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-paths.py
A  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/paths-road-provenance.json
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js
A  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/paths-road.js          (7,442,877 bytes; generated block 7,403,937)
M  Tools/MultiRackSitkaP1Lab/tests/view25d-slice/run-view25d-slice-edge.sh
A  Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-paths-road-assets.mjs
A  Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-paths-road-layout.mjs
A  Docs/Handoffs/MultiRack-Simulation-20261204/view25d-paths-road/TASK-PACKET.md   (coordinator packet, committed unchanged)
A  Docs/Handoffs/MultiRack-Simulation-20261204/view25d-paths-road/BUILDER-RESULT.md
```

`routing-ledger.jsonl` was not written.

## Commands and actual results (worktree root, before the docs commit)

| Command | Result |
|---|---|
| `/usr/bin/dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release` | Build succeeded, **0 Warning(s), 0 Error(s)** |
| `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 33 modules, acyclic, all reachable from main.js` (`paths-road.js` before `geometry.js` in topo order; base had 32) |
| `node …/tests/view25d-slice/test-paths-road-assets.mjs` | exit 0, `PATHS-ROAD-ASSETS PASS: 26 assertions` |
| `node …/tests/view25d-slice/test-paths-road-layout.mjs` | exit 0, `PATHS-ROAD-LAYOUT PASS: 44 assertions` |
| `node …/tests/view25d-slice/test-species-geometry.mjs` | exit 0, `SPECIES-GEOMETRY PASS: 31 assertions` |
| `node …/tests/view25d-slice/test-log-orientation.mjs` | exit 0, `LOG-ORIENTATION PASS: 8 finite bearings + 5 non-finite defaults + sloped normal …` |
| `python3 -I …/view25d/assets/pack-paths.py --exports /media/jer/ZX20/CCF-Asset-Workshop/Paths-And-Road-20261204/exports --check` | exit 0; `CHECK … PATHS-ROAD block reproducible: PASS`; `CHECK paths-road-provenance.json matches: PASS`; block sha256 `54aa3b37da5a9bd12bbbbd08ae4bca1afc77f7c63e1ab8b94c5d5d6fa0afb8cc` |
| `git diff --name-only 41453697 && git status --porcelain` | 13 paths, all allowed (list above). Porcelain after the docs commit shows only `?? …/view25d-paths-road/routing-ledger.jsonl`: the coordinator's ledger, deliberately left untracked and unmodified by the builder |
| generated-tail check: `awk '/BEGIN GENERATED ASSET PAYLOAD/{p=1} p'` on base vs working `geometry.js`, sha256 | identical (`695ffe0c…8ed7`) |

Packer output (generation run): 5 models: path straight 576 tris / 323 verts, path bend 576 / 323, road straight 704 / 391,
road bend 704 / 391, patch 180 / 101; six 1024 px textures 5,509,486 bytes in total; blob 25,804 bytes.

## Player-facing result (expected, not visually verified)

In the Angled 2.5D view, when two displayed racks share an edge, a grey crushed-stone forest road runs along that edge
(5.6 m wide, 4 m pieces), dropping out where a standing tree would be in the way, with a gravel spill patch near each end of
every continuous stretch. Inside the first rack, a worn-earth walking path runs along its longest outer edge. Both follow the
ground (slopes and the Sitka micro-relief), sit a few millimetres above it, do not react to clicks (clicking them selects the
ground underneath as before) and never cast shadows. On the Rack 1 / Rack 2 extraction corridor the road replaces the rack
strip; the strip still shows where no road piece can be drawn or when the pack is unavailable.

## Not verified

- **No rendered / visual check**: no browser, Edge CDP driver or screenshot was run (no Windows node here). Texture
  appearance, normal-map direction, seams between modules, the hole edges against the relief skin, and the open module ends
  are unverified on screen.
- Suites outside the packet's diet were **not run**: U03–U07 (Scots pine suites), Core / Corridors / Save, tutorial,
  compact-frame, `selftest.sh`, Unity. In particular U05 / U06 mount with a mock `Image`; the new paths-road texture group
  also loads through that mock and, in U06, adds one rebuild when it settles (not counted in `assetRebuilds`). I believe this
  is harmless but did not run them.
- `pack-assets.py` / `pack-ground.py` / `pack-pine.py --check` were not run; instead the generated tail of `geometry.js` was
  shown byte-identical to base.
- No real MA-1 frame from the engine was used; the pentagon test frame is synthetic, built around the packet's shared edge
  `(36,2)-(40,18)`.

## Deviations from the packet (deliberate, please review)

- **D-1 ORM texture identity.** The packet asks for the standalone textures to be byte-identical to the GLB-embedded ones.
  That holds for all four JPEGs, but the workshop exporter re-encoded the ORM PNG inside every GLB (path: 804,949 bytes
  standalone vs 978,066 embedded; road: 778,317 vs 960,794). Decoded 8-bit pixels are identical (1024×1024 RGB), so the packer
  requires byte identity for albedo / normal and decoded-pixel identity for ORM, and records which applied in the provenance.
  The standalone (pinned) ORM files are what is embedded.
- **D-2 vertex height band.** The packet's test bullet asks for every vertex within terrain ± 0.026 m. The approved road's crown
  is 73.2 mm above its floor and the patch peaks at 28.4 mm, so that band only fits the walking path. The test asserts the exact
  rule (vertex y − terrain == the GLB local height), the literal ± 26 mm band for the path, and [−26 mm, manifest max + 1 mm]
  for the road and patch.
- **D-3 route entry shape.** The packet sketches a 3-tuple with a content type; the real `MultiPageModules` table is
  `(Route, Asset)` 2-tuples served as `text/javascript; charset=utf-8` by its loop, so the entry mirrors `geometry.js` exactly.
- **D-4 relief terrain.** On relief racks the layer follows the drawn relief-skin triangle surface (via the existing
  `reliefSkinSurfaceAt`) rather than the continuous `reliefHeightAt`; it is the surface the viewer actually sees and matches
  the skin exactly at the hole edge.
- **D-5 hole inset.** The skin is omitted under each drawn run inset by 0.2 m, not to the full footprint: the outer 0.18 m of
  each piece is its skirt (down to −25 mm at the edge) and the module ends are open, so a full-footprint hole would open a slot
  onto the hidden pick ground. The kept band covers the buried skirt.
- **D-6 broader stem gate.** Trunks of every displayed area block (a superset of "both areas" / "that area"), and planted
  saplings and natural recruits use the 0.15 m stand-in radius.
- **D-7 strip replacement granularity.** A rack strip module (up to 20 m) is hidden when any drawn road or path module overlaps
  it, so part of a hidden strip module next to a blocked road module shows relief skin instead of strip.
- **D-8 one mesh per role.** "Merged per material" is implemented as one merged mesh per role (road, path, patch); the patch
  shares the road material, so there are three draw calls, not two, to keep the distinct `userData.role`s.

## Residual risks

- Normal-map green-axis sign: the materials use `normalScale (1, −1)`, matching what Three's GLTFLoader does for a glTF mesh
  without tangents (from my knowledge of GLTFLoader, not checked against the r180 source here). If the gravel looks lit from
  the wrong side, flip to `(1, 1)`.
- Footprint: `paths-road.js` adds 7.4 MB (textures embedded byte for byte at 1024 px, about 5.5 MB raw) to the embedded
  resources and the page download. No Git LFS / storage policy change was made.
- Shared edges are matched by endpoints only (per the packet); racks whose edges only partly overlap get no road (the reason is
  reported in diagnostics).
- Fallen logs (`deadwoodLogs`) do not gate modules; a log lying across the corridor would intersect the gravel.
- On a non-planar area whose sampler falls back to nearest-sample heights, the pieces follow that stepped sampler, not the
  cell-polygon ground mesh.
- The open module ends (accepted pack caveat: no end caps) can show a lip of up to about 7 cm at the end of a road run.

---

## REPAIR 1 — coordinator verification findings 1 and 2

| Field | Value |
|---|---|
| Builder | claudeAgent / claude-opus-5-5 / high (sole author) |
| Repairs on top of | `c18640f3` |
| Repair commit | the commit that adds this section (SHA reported in the builder's reply) |
| Browser / Edge / visual check | **not run** (no Windows node here). No screenshot or rendered check. |

This section **supersedes** two statements above: the "Not verified" bullet saying U03–U07 were not run (and my guess that U06
was unaffected, which was wrong), and the first "Residual risks" bullet about the normal-map sign, which is now proved
(finding 2).

### Finding 1 — `test-scots-pine-adapter-readiness.mjs` (U06) failed on its first assertion (regression, fixed)

**Cause.** The adapter now starts the six paths-road textures on cold mount. The test's mock `Image` put every non-pine image in
CORE, so cold mount parked 23 "CORE" images instead of 17. Also, `paths-road.js` was shared between the test's cases (only
`adapter.js` / `geometry.js` got a per-case URL), so its page-level image cache would have carried parked paths-road images
from one case into the next.

**Fix (test only, `tests/view25d-slice/test-scots-pine-adapter-readiness.mjs`; no product code changed for this finding).**
- New parked group `paths`. Its data-URI lengths come from `assets/paths-road-provenance.json` the same way the test already
  derives pine's. The test also checks that there are six of them, all distinct, and none equal to a pine length.
- The load hook now gives each case its own `paths-road.js` too (it rewrites geometry.js's `from './paths-road.js'` with the
  case query and asserts that anchor is there).
- `state()` now reports the paths-road state, `drawn` and error from `ground.pathsRoad`. It also reports the `paths-road:*`
  meshes in the scene the fake renderer actually drew, and uses the `ground` diagnostics object's identity to tell whether a
  rebuild happened.
- Cold mount is now asserted honestly: **17 CORE + 6 pine + 6 paths-road** parked, path/road layer pending and absent.
- The PATHS group stays held through the original cases. `staggered` now also asserts that CORE and pine both switch while
  paths-road is still pending. Releasing it last adds the layer with exactly one scene rebuild, leaves `assetRebuilds` at 2,
  and leaves `readyAfterMountMs` and the tree/ground render paths unchanged.
- New case **`paths-first`**: paths-road settles alone. The layer is drawn (`paths-road:path`, `paths-road:patch` meshes in the
  drawn scene). V2 stays procedural, ground stays procedural, pine stays hidden/pending, `assetRebuilds` = 0 and the mount is
  not settled. Then CORE switches (rebuilds 1) and pine switches (rebuilds 2, settled) exactly as without the layer.
- New case **`paths-fail`**: all paths-road textures fail. The failure is recorded (`embedded paths-road texture
  ccf-path-albedo failed to decode`), the layer is absent, and there is no tree/ground readiness rebuild. CORE and pine then
  switch normally (rebuilds 2, settled).
- `unmounted` also releases the paths-road group after destroy (still no render).
- What "no tree/ground rebuild" means here: settling the paths-road group **does** rebuild the stand scene once. That is how
  the layer gets added (its state is part of the scene key). It does not count as a tree/ground readiness rebuild, does not
  change the V2/ground/pine render path, and does not block or delay CORE or pine. The test asserts exactly this.
- Mutation checks, both run on a temporary copy of `adapter.js` and then restored; the committed `adapter.js` is unchanged:
  (a) removing the paths-road state from the scene key makes U06 fail (`staggered … layer ()`); (b) counting the paths-road
  settle in `assetRebuilds` makes U06 fail (`assetRebuilds stays 3`).

Result: `SCOTS-PINE-ADAPTER-READINESS PASS: 23 assertions` (base 14 + 9 new).

### Finding 2 — `normalScale (1, -1)` in `paths-road.js` (resolved with evidence: **kept (1, −1)**; comment corrected)

The coordinator was right that my original comment was unsupported. There is no GLTFLoader in this repository, and I had cited
it from memory. The value itself is correct for these meshes, for the following reasons.

**Evidence.**
1. **Vendored Three.js r180** (`view25d/vendor/three.module.min.js`, provenance `0.180.0`, unpatched, sha256 `e2b5ee6b…0eb6`):
   - The default is `normalScale:{value:new t(1,1)}`, so nothing upstream negates green for us.
   - `normal_fragment_begin`: `#ifdef USE_TANGENT  tbn = mat3(vTangent, vBitangent, normal)  #else  tbn = getTangentFrame(
     - vViewPosition, normal, vNormalMapUv )`. Our geometries have **no tangent attribute** (the payload drops TANGENT; U08
     asserts `!geometry.getAttribute('tangent')`), so the `getTangentFrame` branch runs.
   - `getTangentFrame`: `B = q1perp * st0.y + q0perp * st1.y`. This is the cotangent frame, so B is the surface gradient of v
     and always satisfies `dot(B, ∂P/∂v) > 0`. In other words, B follows **+∂P/∂v** in the sampled UV space.
   - `normal_fragment_maps`: `mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0; mapN.xy *= normalScale; normal =
     normalize(tbn * mapN)`. Green therefore tilts the normal along +∂P/∂v times `normalScale.y`.
2. **UVs reach the shader unflipped.** `pack-paths.py` reads `TEXCOORD_0` and quantises it linearly (`quantise(g['uv'], 2)`,
   decoded as `lo + q/65535·(hi−lo)`). `buildPathsRoadLayer` copies the UVs as they are. Every texture has `flipY false`. So
   the shader samples glTF UVs, with V pointing down the image.
3. **The authored tangents fix the map's +Y direction.** glTF 2.0 defines the normal texture's +Y (green) axis by the
   bitangent `cross(N, T.xyz) · T.w`. The workshop states the maps are OpenGL (`scripts/make_atlases.py`: "_normal.jpg
   (OpenGL)"; the moss source is ambientCG `…_NormalGL.jpg`). I compared that authored bitangent with ∂P/∂v at every triangle
   corner of the five pinned workshop GLBs:

   | GLB | corners | bitangent · ∂P/∂v < 0 | cos max | tangent · ∂P/∂u > 0 | T.w |
   |---|---|---|---|---|---|
   | forest_road_straight_4m | 2112 | 2112 | −0.9715 | 2112 | −1 |
   | forest_road_bend_30deg | 2112 | 2112 | −0.9698 | 2112 | −1 |
   | walking_path_straight_4m | 1728 | 1728 | −0.8732 | 1728 | −1 |
   | walking_path_bend_30deg | 1728 | 1728 | −0.8302 | 1728 | −1 |
   | road_gravel_patch_01 | 540 | 540 | −0.9435 | 540 | +1 |

   On **all 8,220 corners** the map's +Y points along **−∂P/∂v**, never along +∂P/∂v. (The patch has the opposite T.w because
   its UVs are mirrored relative to the corridor pieces. The conclusion is the same, and the derivative frame handles the mirror
   by itself.)

**Conclusion.** With derivative tangents, `normalScale.y = +1` would tilt the green component along +∂P/∂v, the opposite of
what the map encodes. `(1, −1)` is what makes the shader match the authored glTF tangent frame. It is **not** a DirectX
conversion: the maps are OpenGL, and the negation compensates for glTF's downward V axis in a frame built from derivatives.
If tangents are ever added to these geometries, the value must go back to `(1, 1)`.

**Changes.**
- `paths-road.js`: comment rewritten to give the actual reasoning (vendored shader branch, glTF V down, authored-bitangent
  evidence, and the `(1, 1)` caveat if tangents are added). The value is unchanged, so the generated block is untouched.
- `test-paths-road-assets.mjs`: new section 3b. When the read-only workshop is present it parses the five GLBs (POSITION,
  NORMAL, TEXCOORD_0, TANGENT, indices) and asserts the table above: 8,220 corners, all anti-parallel, all tangents along
  +∂P/∂u. When the workshop is absent it prints a `NOTE` and skips, like the existing SHA256SUMS cross-check. The material
  assertion message now points to 3b. U08 is now 27 assertions.
- `normal-green-sign-check.py` + `normal-green-sign-check.json` (this folder): an independent Python cross-check of the same
  comparison and its output. It agrees with the Node test (max cos −0.8302, 8,220 corners).

### Commands and actual results (worktree root, after the repair edits, before the repair commit)

| Command | Result |
|---|---|
| `/usr/bin/dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release` | Build succeeded, **0 Warning(s), 0 Error(s)** |
| `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | exit 0, `MODULE-GRAPH PASS: 33 modules, acyclic, all reachable from main.js, 1 module script tag` |
| `node …/tests/view25d-slice/test-paths-road-assets.mjs` | exit 0, `PATHS-ROAD-ASSETS PASS: 27 assertions` (workshop present, 3b ran) |
| `node …/tests/view25d-slice/test-paths-road-layout.mjs` | exit 0, `PATHS-ROAD-LAYOUT PASS: 44 assertions` |
| `node …/tests/view25d-slice/test-species-geometry.mjs` | exit 0, `SPECIES-GEOMETRY PASS: 31 assertions` |
| `node …/tests/view25d-slice/test-log-orientation.mjs` | exit 0, `LOG-ORIENTATION PASS: 8 finite bearings + 5 non-finite defaults + sloped normal verified under right-handed FR-7` |
| `node …/tests/view25d-slice/test-scots-pine-adapter-readiness.mjs` | exit 0, `SCOTS-PINE-ADAPTER-READINESS PASS: 23 assertions` (was FAIL on assertion 1) |
| `node …/tests/view25d-slice/test-scots-pine-assets.mjs` | exit 0, `SCOTS-PINE-ASSETS PASS: 30 assertions` |
| `node …/tests/view25d-slice/test-scots-pine-picking.mjs` | exit 0, `SCOTS-PINE-PICKING PASS: 13 assertions` |
| `node …/tests/view25d-slice/test-scots-pine-readiness.mjs` | exit 0, `SCOTS-PINE-READINESS PASS: 17 assertions` |
| `node …/tests/view25d-slice/test-scots-pine-driver-guard.mjs` | exit 0, `SCOTS-PINE-DRIVER-GUARD PASS: 10 assertions` (vm + mocked CDP; no browser) |
| `python3 -I -B …/view25d/assets/pack-paths.py --exports /media/jer/ZX20/CCF-Asset-Workshop/Paths-And-Road-20261204/exports --check` | exit 0; block reproducible PASS; provenance matches PASS; block sha256 `54aa3b37…b8cc` (7,403,937 bytes, unchanged) |
| `python3 -I -B Docs/Handoffs/…/view25d-paths-road/normal-green-sign-check.py <workshop>/exports/glb` | exit 0; output committed as `normal-green-sign-check.json` |

These are all nine `test-*.mjs` files in `tests/view25d-slice` (U01–U09). `run-view25d-slice-edge.sh` itself was not run,
because it needs the Windows node / Edge driver.

### Files changed by this repair

```
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/paths-road.js                       (comment only)
M  Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-paths-road-assets.mjs
M  Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-scots-pine-adapter-readiness.mjs
M  Docs/Handoffs/MultiRack-Simulation-20261204/view25d-paths-road/BUILDER-RESULT.md
A  Docs/Handoffs/MultiRack-Simulation-20261204/view25d-paths-road/normal-green-sign-check.py
A  Docs/Handoffs/MultiRack-Simulation-20261204/view25d-paths-road/normal-green-sign-check.json
```

`routing-ledger.jsonl` stays untracked and was not modified by the builder.

### Remaining risk after the repair

- No rendered check. The sign is now proved analytically and from the authored tangents, but how the gravel actually looks
  (strength, seams, lighting) has still not been seen on screen.
- U08's section 3b, like the SHA256SUMS cross-check, runs only where the read-only workshop exists. Elsewhere it is skipped
  with a `NOTE`, and the committed `normal-green-sign-check.json` remains the record.
- The other residual risks above still apply unchanged (footprint, endpoint-only shared edges, logs not gating, stepped
  sampler, open module ends).
