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
   `paths-road-provenance.json`. `--check` writes nothing. (Corrected in Repair 2: the packer does **not** write the
   README section; that section is maintained by hand, like the other packers' sections.)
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
ground (slopes and the Sitka micro-relief): the road's lowest running surface sits a few millimetres above the floor and its
crown about 73 mm above it, the path tread a few millimetres above. They do not react to clicks (clicking them selects the
ground underneath as before) and never cast shadows. On the Rack 1 / Rack 2 extraction corridor the road replaces the rack
strip only where a road piece is drawn; the strip still shows across gaps (blocked road pieces, to within its 2.5 m grid),
where no road exists, or when the pack is unavailable, and a walking path never covers it (Repair 2).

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

## REPAIR 2 — independent review `INDEPENDENT-REVIEW.md` (reviewer codex/gpt-6.2-sol, on `0547f8e5`) and `CONTRACT-DISPOSITION.md`

Builder: claudeAgent/claude-opus-5-5/high (sole author, same as the original build and Repair 1, so this is not a review).
Base of the repair: `0547f8e5`. Fence unchanged: `view25d/**`, `MultiRoutes.cs`, `SitkaP1.Ui.csproj`, `tests/view25d-slice/**` and
this folder. **No visual check was done**: no browser, Edge, WSL or Unity run. Everything below comes from Node tests, the
packer and the build.

### F1 (Major) — footprint containment and stem scope: fixed

- **Fix.** The 1 cm six-probe test is gone. `rectInsideRegion(rect, region)` in `paths-road.js` accepts a module only when
  (1) its four corners, four edge mid-points and centre are inside or on the region, and (2) no boundary edge of the region
  passes through the rectangle's open interior (`segmentEntersRectInterior`, Liang-Barsky against the rect shrunk by 1 µm).
  (2) keeps the interior on one side of the boundary and (1) shows which side, so together they prove the whole rectangle is
  contained, including at concave notches. Edge contact (running along a side or touching a corner) still passes.
  `regionOfPolygons` builds the road's region as the pair's union: its boundary is every edge not shared, within 1 cm, with the
  other polygon. Stem scope follows the packet: the road gates on `standingStemsOf([pairA, pairB])` and the path on
  `standingStemsOf([itsArea])`. `stemsConsidered` is now `{ road, path, scope }`.
- **Evidence (U09).** The review's notch polygon: module 0 passes the old six probes, yet it contains (1.25, 3), which is outside
  the area. It is now skipped as `outside-area` and modules 1–9 stay. In a notched road union (B notched at x 41..42, z 0..6),
  modules 0–1 are skipped although the old probes pass. A narrow union (B 2 m wide) skips every module. A third area's stem at
  (40, 40.1), touching road module 9, does not gate the A/B road, while the same contact from a pair stem (B9) does. A stem in
  B that touches path module 9 gates only the road. The segment test also has unit cases. **Mutant:** with the boundary check
  disabled, U09 fails on the notch case.
- **Residual.** An edge the two areas only partly share remains a boundary edge. That can only reject a module (it is
  conservative) and never draws outside the areas.

### F2 (Major) — strip fallback by span; a path never removes strip: fixed

- **Fix.** `stripSpansAfterRoad(corridor, roadRects, 2.5)` in `paths-road.js` (pure) works on each clear strip module. It
  subtracts the Z intervals covered by drawn road rects inside the strip's 4 m width (a Sutherland-Hodgman clip of each rect to
  the strip band). Each remaining interval is drawn as a span, snapped **inward** onto the module's 2.5 m row grid
  (`RACK_MODULE_STEP_M`, the only lengths the strip mesh cuts cleanly). A span therefore never runs under the road. The
  uncovered remainder (`trimmedToGridM`) shows the relief skin, never a hole. `buildStandScene` draws those spans as strip
  pieces and keeps the old behaviour (one span per module) whenever no road is drawn. Path modules are gated against the
  strip spans that remain drawn (`derivePathsRoadLayout(..., { stripRectsFor })`) and are skipped as `strip-overlap`.
  Diagnostics: `ground.rackStrip` now reports `eligibleModules`, `plannedSpans`, `replacedSpans`, `uncoveredSpans`,
  `trimmedToGridM` and, as before, the actually drawn `modules` / `triangles` / `meshRects`. `ground.corridor.drawnModules` is
  now the drawn count, and `eligibleModules` keeps the trunk-clear count.
- **Evidence (U09).** (a) No road (racks x 0..20 / z 0..40 and x 20..40 / z 4..36, R1's east side first): the path skips its 8
  modules over the strip as `strip-overlap`, both strip modules stay drawn (2 meshes, `corridor.drawnModules` 2, nothing
  replaced) and no path vertex lies inside a drawn strip piece. (b) Partly blocked road (trunk (42.7, 18) blocks road module 4
  only): the replaced spans are 0–16 and 20–40, the uncovered span 16–20 is drawn as strip span `0.0` at z 17.5–20 (1.5 m
  trimmed to the grid) and lies wholly in the gap. A unit case confirms that a 20 m module partly covered (road 4–8) keeps
  0–2.5 and 10–20. In the full-cover Sitka frame, the replaced spans are 0–20 and 20–40, with 0 strip meshes and
  `corridor.drawnModules` 0. **Mutants:** the path ignoring strip fails (a); whole-module removal fails (b).
- **Residual.** Up to 2.5 m of each uncovered span is not strip-textured, because of the mesh's row grid. Drawing the strip at
  arbitrary lengths would need triangle clipping in `rackModuleGeometryData`, which I did not add. **Outside the fence:**
  `tests/view25d-management-graphics/test-mg-units.mjs` GR-U13 fails on this branch (it already failed at `0547f8e5`). Its
  frame has two racks sharing x = 20, so by contract the drawn road covers the one clear strip module end to end, while
  GR-U13 still expects that module drawn. On base `41453697`, mg-units fails 2 of 118 (GR-U01 and the asset-crown height,
  both pre-existing). On this branch it fails 3 of 118 (those two plus GR-U13). Updating GR-U13 needs a fence extension or a
  coordinator decision.

### F3 (Major) — heights from the drawn triangles: fixed

- **Fix.** `geometry.js` keeps `areaDrawnSurface`, which gives the height of the floor triangles each area actually draws. For a
  plain floor this is the new `createTriangleHeightQuery(positions)`: the same non-indexed triangles and per-vertex elevations
  `pushPolygonTriangles` built for the ground mesh, bucketed on a 2 m grid, interpolated barycentrically, and null off them.
  For a relief rack it is `reliefSkinSurfaceAt(skin, …)`. The layer's `terrainAt` tries the containing area, then the
  corridor's area, then any other area. Only off every drawn floor does it fall back to an area sampler. It never samples the
  fitted plane where a floor is drawn. Patches no longer add a fresh terrain sample to the undistorted host height. Each patch
  vertex finds the host model triangle under it in host-local plan (`modelSurfaceHit`) and interpolates the host's
  **conformed** vertex heights with the same weights, which a rigid placement preserves.
- **Evidence (U09).** The non-planar plain floor has cell vertices at 1.0–1.9 m, a 0.5 m bump node and cell centres at 0 m, so
  the sampler reads 0. All 6,817 corridor vertices sit on the drawn floor triangle at their point (worst 1.3e-7 m, tolerance
  1e-4 m, highest base 1.628 m). The floor is rebuilt independently from the ground mesh attribute. On the Sitka relief frame,
  all 6,817 corridor vertices equal the drawn skin (rebuilt from the skin mesh's own grid) plus their GLB local height
  (worst 1.8e-7 m). On both frames, 404 patch vertices sit on their host piece's drawn mesh within 1.5e-7 / 1.2e-7 m. On the
  supplied-terrain fixture, the patch match to the conformed host is exact to 1e-9. **Mutants:** sampler-only terrain fails
  the plain-floor case (worst 1.6 m); terrain-plus-local patch heights fail the host-mesh case.
- **Residual.** Open module ends and the retained 0.2 m skin band are still not seen on screen.

### F4 (Medium) — diagnostics truth: fixed

- **Fix.** `groundDiag.pathsRoad.drawn` is true only when a mesh was built. `drawnOutput` = `{ modules {road, path}, patches,
  patchRects, meshes, meshCount, triangles }` is zero unless the layer was built. `layoutEligible` = `{ road, path, patches }`
  is reported separately. In the layout summary, `drawnModules` is renamed `eligibleModules`. Every path candidate keeps its
  own `skipReasons`, and `rejectedCandidateSkipReasons` sums the rejected candidates. The unavailable stub also carries a
  zero `drawnOutput`.
- **Evidence (U09, checked against the scene meshes).** Pending textures give drawn false, zero output and no paths-road mesh;
  layoutEligible stays at 10 road and both strip modules remain the fallback. Failed textures give drawn false, zero output
  and no mesh. A ready layer with nothing eligible (2 m square) gives drawn false and no mesh. A fully blocked layer gives
  drawn false and no mesh, with `road:trunk` 10 and `rejectedCandidateSkipReasons {"path:trunk":30}` over 3 rejected edges.
  Pending and failed use fresh module instances so the page-level image cache cannot leak between cases.

### F5 — resolved by `CONTRACT-DISPOSITION.md`, applied

- D-5a: the packer still proves pixel equality, and now also **pins the GLB's re-encoded ORM copy** (`ORM_GLB_IMAGE_SHA256`,
  checked before the pixel comparison and recorded as `reencodedGlbImageSha256` in the provenance). U08 decodes every
  embedded `data:` URI (new export `pathsRoadTextureUri`) and hashes the **shipped bytes** against the workshop pin, the
  payload metadata and the provenance.
- D-5b: U09 asserts the exact rule against the drawn surface (F3 above) and quotes the per-asset local bounds from the decoded
  models: road [−25.0, 73.2] mm, path [−25.0, 24.7] mm, patch [−20.0, 28.4] mm. It also shows that the ±26 mm band holds only
  for the path.
- D-6: see F6.

### F6 (Medium) — one mesh per material: fixed

- `buildPathsRoadLayer` builds `paths-road:road` (road material: road pieces, then every gravel patch, including path-run
  patches, since the patch uses `M_CCF_RoadGravel`) and `paths-road:path` (path material). `mesh.userData.pieces` records
  each piece's vertex and index range. Patch diagnostics stay separate (`drawnOutput.patchRects`: corridor, run, end, host
  module, centre, half sizes, triangles, host misses).
- U09 asserts exactly two corridor meshes. The pentagon fixture gives road 3×704 + 4×180 and path 9×576. The scene fixture gives
  road 10×704 + 4×180 and path 9×576. The Sitka frame gives road 7,040 + 720.

### F7 (Medium) — check receipts: fixed

- Bend angle: the packer and U08 both **measure** it from the decoded geometry, as the angle between the two end rows of
  vertices. The packer also requires it to match the manifest snap directions and the manifest's 30 deg (whose origin text
  must say "30 deg"), each within 0.05 deg, and emits `bendDeg` as the measured value rounded to 0.001. U08 measures path
  30.001 deg, road 29.999 deg and both straights 0.000 deg, against 30 deg ± 0.05 deg and the packer's value ± 0.01 deg. The
  model name is no longer read.
- U08 hashes the embedded texture bytes actually shipped (see F5).
- README ownership: the packer docstring, README and this file now say the README section is maintained by hand and not
  written by the packer. The earlier claim in "What changed" item 1 is corrected.
- Every `ok(true, …)` label in U08/U09 is replaced by an assertion on counted loop results (for example 5 models checked, 8
  patches, 1,173 road vertices, 3 orientations). Tolerance-based checks state their tolerance in the label.

### F8 (Minor) — provenance licence detail: fixed

- `paths-road-provenance.json` (`source.licenceNote` plus the new `source.thirdPartyCc0Sources`) and the README state that the
  geometry and cross-section blend masks are original workshop work (Blender Python, NumPy), while the six atlases composite
  nine CC0 scans: eight Poly Haven sets (`forest_ground_04`, `forrest_ground_01`, `gravel_floor_02`, `leafy_grass`,
  `mud_forest`, `pebble_ground_01`, `rock_ground_02`, `rocky_trail`) and one ambientCG set (`Moss002`). They reference the
  workshop `reports/PROVENANCE-AND-LICENCES.md` and `textures/src/SOURCES.sha256`. Owner publication and production
  licensing stay a separate gate. Authors and URLs are not copied; the report remains the source.

### Commands and actual results (worktree root, after the repair edits, before the repair commit)

| Command | Result |
|---|---|
| `dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release` | Build succeeded, **0 Warning(s), 0 Error(s)** |
| `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | exit 0, `MODULE-GRAPH PASS: 33 modules, acyclic, all reachable from main.js, 1 module script tag` |
| `node …/test-paths-road-assets.mjs` (U08) | exit 0, `PATHS-ROAD-ASSETS PASS: 29 assertions` (workshop present; SHA256SUMS and 3b ran) |
| `node …/test-paths-road-layout.mjs` (U09) | exit 0, `PATHS-ROAD-LAYOUT PASS: 67 assertions` |
| `node …/test-species-geometry.mjs` | exit 0, `SPECIES-GEOMETRY PASS: 31 assertions` |
| `node …/test-log-orientation.mjs` | exit 0, `LOG-ORIENTATION PASS: 8 finite bearings + 5 non-finite defaults + sloped normal …` |
| `node …/test-scots-pine-assets.mjs` | exit 0, `SCOTS-PINE-ASSETS PASS: 30 assertions` |
| `node …/test-scots-pine-picking.mjs` | exit 0, `SCOTS-PINE-PICKING PASS: 13 assertions` |
| `node …/test-scots-pine-readiness.mjs` | exit 0, `SCOTS-PINE-READINESS PASS: 17 assertions` |
| `node …/test-scots-pine-adapter-readiness.mjs` (U06) | exit 0, `SCOTS-PINE-ADAPTER-READINESS PASS: 23 assertions` |
| `node …/test-scots-pine-driver-guard.mjs` | exit 0, `SCOTS-PINE-DRIVER-GUARD PASS: 10 assertions` |
| `python3 -I -B …/pack-paths.py --exports /media/jer/ZX20/CCF-Asset-Workshop/Paths-And-Road-20261204/exports --check` | exit 0; block reproducible PASS; provenance matches PASS; block sha256 `a2acfe1d40fe4b52f19f047bc635698c92c822b29deed12b90a8c3529a4e10f1` (7,403,945 bytes; changed from `54aa3b37…` only by the measured `bendDeg` values `0.0` / `30.0`) |
| `git diff --name-only 41453697` | 16 paths, all inside the fence (unchanged set) |
| `git diff --check 41453697` | exit 0 |
| generated-tail check (`awk '/BEGIN GENERATED ASSET PAYLOAD/{p=1} p'` on base vs working `geometry.js`, sha256) | identical `695ffe0c…8ed7` (ASSET, GROUND and PINE blocks unchanged) |
| `node tests/view25d-management-graphics/test-mg-units.mjs` (outside the diet, run for regression) | 3 of 118 fail: GR-U01 and asset crowns (both also fail on base `41453697`, 2 of 118), plus GR-U13 (strip replaced by the road, see F2 residual) |
| mutation spot-checks on U09 (each applied, run, restored by file copy) | boundary check off, sampler terrain, path ignoring strip, terrain-plus-local patch, whole-module strip removal: **all 5 killed** |

`run-view25d-slice-edge.sh` was not run (it needs the Windows node / Edge driver).

### Files changed by this repair

```
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/paths-road.js          (hand-written part + regenerated block: bendDeg)
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js            (hand-written part only)
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-paths.py
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/paths-road-provenance.json
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/README.md
M  Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-paths-road-assets.mjs
M  Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-paths-road-layout.mjs
M  Docs/Handoffs/MultiRack-Simulation-20261204/view25d-paths-road/BUILDER-RESULT.md
```

`routing-ledger.jsonl` and the coordinator's `CONTRACT-DISPOSITION.md` stay untracked and unmodified. Whether to commit the
disposition is the coordinator's decision.

### Remaining risk after Repair 2

- **No visual check.** Gravel appearance, normal strength, open module ends, the 0.2 m skin band, strip/road junctions at span
  ends and loading cost have not been seen or measured on screen.
- GR-U13 (mg-units, outside the fence) fails by contract until it is updated; see F2.
- Strip spans are quantised to the 2.5 m grid (up to 2.5 m of an uncovered gap shows relief skin instead of strip).
- I wrote this repair myself, so it needs a non-author review.
- Earlier residuals stand: endpoint-only shared edges, logs not gating, no real MA-1 frame sampled, bends not placed.

## REPAIR 3 — GR-U13 test update (test-only, owner fence extension)

**Fence:** the owner extended the fence for exactly one file,
`Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/test-mg-units.mjs`. No production file and no other test changed.

**Why:** GR-U13's fixture puts two Sitka racks on the shared x = 20 m edge. Since Repair 2 (F2), the gravel road is centred on
that edge and its drawn modules replace the strip by Z span, so the old `strips === 1` expectation was stale, not a
production bug.

**GR-U13 now asserts (shared-edge fixture, unchanged racks):** `ground.pathsRoad.drawn === true`, road modules drawn > 0 and
road triangles > 0 (measured: 9 modules, 6,336 triangles); no strip mesh where the road covers it (`strips === 0`,
`rackStrip.modules === 0`, `rackStrip.triangles === 0`); `ground.corridor.drawnModules === 0`, which matches the drawn strip
count, with `eligibleModules === 1` (the trunk-clear module before the road takes over); 5 scatter batches, none casting
shadows and all receiving them.

**New GR-U13b (F2 fallback control):** same racks plus ten standing trunks (dbh 20 cm, r 0.1 m) at x = 22.5 m, one at the centre
of each 4 m road module (z = 2, 6, … 38). Each trunk's surface is 2.4 m from the centreline: inside the 5.6 m road (half-width
2.8 m), outside the 4 m strip (half-width 2.0 m). Asserted: 10 road modules, 0 eligible, all skipped for `trunk`, 0 road modules
or triangles drawn; the strip is drawn (`strips === 1`, `rackStrip.modules === 1`, 336 triangles, `corridor.drawnModules === 1`).
**Change from the brief:** the brief asked for *one* trunk. One trunk can block at most two 4 m road modules, and the road
modules still clear would replace the strip, so zero road modules (the contract the brief wanted shown) needs one blocker per
road module. The geometry is fixed (no randomness).

GR-U12 is unchanged and passes. GR-U01 and the asset-crown assertion were not touched.

### Commands and actual results (worktree root, before the Repair 3 commit)

| Command | Result |
|---|---|
| `node …/view25d-management-graphics/test-mg-units.mjs` | exit 1, `MG-UNITS FAIL: 2 of 119 assertions failed`: only GR-U01 (stale ground-block hash) and asset crowns (worst 1.7 m), the two failures already reported at base `41453697`. GR-U12, GR-U13, GR-U13b and GR-U14 PASS (`MG_UNITS_VERBOSE=1`). Before this edit: 3 of 118 failed (those two + GR-U13). |
| nine `node …/view25d-slice/test-*.mjs` | all exit 0: log-orientation PASS; paths-road-assets 29; paths-road-layout 67; scots-pine-adapter-readiness 23; scots-pine-assets 30; scots-pine-driver-guard 10; scots-pine-picking 13; scots-pine-readiness 17; species-geometry 31 |
| `/usr/bin/dotnet build …/SitkaP1.Ui.csproj -c Release` | Build succeeded, 0 Warning(s), 0 Error(s) |
| `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | exit 0, `MODULE-GRAPH PASS: 33 modules, acyclic, all reachable from main.js, 1 module script tag` |

Not run: `run-view25d-slice-edge.sh` (needs the Windows node / Edge driver). No visual check. I wrote this repair myself, so it
needs a non-author review.

## REPAIR 4 — independent review round 2 (`INDEPENDENT-REVIEW-R2.md`, codex/gpt-6.2-sol, on `79f89ab8`)

Builder: `claudeAgent/claude-opus-5-5/high` (sole author). Base of this repair: `bd147906` (coordinator packet edit on top of
`79f89ab8`). Fence: production `paths-road.js` and `geometry.js` (hand-written parts only) and `test-paths-road-layout.mjs`.
`test-mg-units.mjs` was **not** touched this round (the owner's one-file extension was not needed).

### F1 (Major) — near-seam gap admitted the road: fixed

**Cause.** `regionOfPolygons` dropped every edge that matched another polygon's edge within the 1 cm pair tolerance. For racks
5 mm apart, both gap faces disappeared, and the nine probes all fell inside one polygon or the other.

**Fix (`paths-road.js`, footprint containment).** The 1 cm tolerance now only chooses the road pair and its edge
(`sameEdge`, unchanged). For containment, `regionOfPolygons` keeps **every** polygon edge as a potential blocker and records
its `seamCover`. That is the parameter intervals covered by collinear edges of **another** polygon in the set (both endpoints
within `SEAM_EPS_M` = 1e-6 m of the edge's line) whose interior lies on the **opposite** side. `rectInsideRegion` keeps the
corner/mid-point/centre probes. It then clips each boundary edge against the open rectangle interior (new
`segmentInteriorInterval`; `segmentEntersRectInterior` is now a wrapper) and rejects the module unless that clipped interval is
wholly inside the edge's seam cover. Edges that only touch the rectangle stay allowed. For the walking path (one polygon) there is
never a seam, so any edge inside the rectangle rejects. A seam split by a T-junction vertex is covered piecewise. Overlapping
same-side collinear edges are never seams.

**Evidence (`test-paths-road-layout.mjs`).**
- Separated racks A x 0..40 and B x 40.005..80: the pair (A, G) is still chosen, **0 of 10** road modules are clear (all
  `outside-area`) and the reason says blocked. (40.0025, 10) lies inside a module and in neither polygon. Both regions report no
  seam.
- Exact x = 40 seam: all 8 edges are kept; only the two shared faces carry a full `[0, 1]` seam cover, and the straddling road
  module is inside.
- T-junction (extra vertex (40, 17) on B): all 10 road footprints are inside; the 5 mm-gap union holds none.
- Same-side overlap: no seams.
- The notch, the concave road union, the narrow 2 m rack and the stem-scope assertions are unchanged and pass.
- Mutants: making the seam check always true kills the notch test; widening `SEAM_EPS_M` to 1 cm kills the separated-rack test;
  dropping the opposite-side test kills the overlap test.

**Residual.** Pair selection still needs whole edges matching within 1 cm, so a pair whose shared boundary is split by a
T-junction gets no road at all. That is conservative and was out of scope.

### F2 (Major) + new transverse finding (Medium) — strip coverage exact in 2D: fixed

**Cause.** `stripSpansAfterRoad` reduced every road overlap to a Z range across the full strip width, then snapped the kept
spans inward to the 2.5 m grid. A 4 m gap could vanish, and a transverse road removed strip it never covered.

**Fix, planning (`paths-road.js`).** `stripSpansAfterRoad` / `stripSpanRect` are replaced by `stripPiecesAfterRoad(corridor,
roadRects)` / `stripPieceRect(piece)`.
- Each clear strip module is the axis-aligned rectangle [centre ± 2] x [z0M, z1M]. Every drawn road rect is subtracted with an
  axis-aligned rectangle difference: full-width south and north pieces first, then west and east remnants, up to four pieces.
  This handles parallel, transverse and partial-width crossings alike.
- Each removal is recorded as an exact rectangle with its area.
- The planner reports `eligibleAreaM2 = keptAreaM2 + replacedAreaM2 + droppedSliverAreaM2` (slivers under 1 mm are not drawn).
- No grid snap is applied.
- An oblique road rect is only possible when the road follows a non-axis-aligned edge of another pair. Where it truly overlaps
  a piece (separating-axis test), its axis-aligned bounds are subtracted. This is conservative and flagged
  `approximation: 'aabb'` / `approximatedCuts`.

**Fix, geometry (`geometry.js`).**
- New `rackPieceGeometryData(rack, cx, module, piece, edgeAt, interiorAt)` builds any piece [x0, x1] x [z0, z1] in its module's
  own frame (local z = 10 − (zM − module.z0M), as `rackModuleGeometryData`).
  - It uses the GLB's ten columns and their row grids (long edges 0.5 m, interior 1.25 m), plus only the piece's own boundary
    columns and rows. Grid lines within 1 mm of a boundary are dropped; a boundary within 1e-6 m of a grid line is that line.
  - Heights: long-edge columns use `edgeAt`, every other vertex `interiorAt(x, zM, xl, zg)`.
  - UVs are the payload's per row, linear between rows and columns at cut lines.
  - Columns are zipped south to north exactly like the GLB. On a tie, edge bands advance west and interior bands advance east.
    This was derived from the decoded index.
- The scene now draws one mesh per planned piece (`rack-strip:<label>`, label `"m"` when whole, `"m.k"` when cut), with its
  own UV attribute. `inStrip` tests the piece rectangles. The skin's grid breaks include every piece's x/z boundaries and its
  long-edge 0.5 m rows. Without those rows, path/road hole breaks shifted the skin rows: my own probe found 148 of 164
  long-edge strip vertices with no coincident skin vertex in the no-road case. It is now 0.
- Only drawn road modules subtract (unchanged call site). Path modules over a retained piece are still skipped as
  `strip-overlap`.

**Diagnostics.**
- `ground.rackStrip` gains `plannedPieces` (exact x/z/area), `drawnPieces` (labels of the meshes built), `replacedRects` (exact,
  with area and approximation), `eligibleAreaM2`, `keptAreaM2`, `replacedAreaM2`, `droppedSliverAreaM2` and
  `approximatedCuts`. `meshRects` now carry the label.
- Removed: `plannedSpans`, `uncoveredSpans`, `trimmedToGridM` and `gridStepM`.
- `ground.corridor.drawnModules` (and a new `drawnPieces`) equal the strip meshes actually created.
- `pathsRoad.strip` reports `replacedRects`, `replacedAreaM2` and `plannedPieces`.

**Evidence (`test-paths-road-layout.mjs`, 67 → 82 assertions).**
- **Equivalence:** for two 20 m modules and one 7.5 m module, the whole-module piece reproduces `rackModuleGeometryData` with
  the same vertex set (worst position/height difference 0, UV difference 0), an identical triangle set (same diagonals and
  winding) and 336 triangles per 20 m. GR-U13b still passes at 336.
- **Parallel 4 m gap (planner):** a road over 8..12 leaves pieces 0..8 and 12..20 exactly (64 + 16 = 80 m², no 1 m loss). A road
  everywhere except 8..12 leaves the whole 8..12 piece.
- **Review fixture (scene):** with one blocker at (22.55, 10), 9 road modules are drawn. Planned piece `0.0` is
  [18, 22] x [8, 12] (16 m²), drawn as 1 mesh with mesh bounds z 8.000..12.000. Replaced 144 m², kept 16 m².
- **Transverse A/C/B (scene):** the road is on the A/C seam (5 modules). Only [18, 20] x [37.2, 40] (5.6 m²) is replaced.
  Pieces `0`, `1.0` [18, 22] x [20, 37.2] and `1.1` [20, 22] x [37.2, 40] give 3 meshes, which equals `corridor.drawnModules`.
  A strip triangle covers (21, 39) and (21.9, 39.9); (19, 39) under the road is not covered. 0 strip triangles lie inside a
  drawn road module. All 161 long-edge strip vertices coincide with a skin vertex at the same height. Strip UVs follow the
  payload mapping in the module frame within 4e-5. That is the payload's own quantisation: positions are snapped and UVs are
  not, exactly as before.
- **Cut-piece geometry:** for 4 m gap, transverse, 0..15.2 and an interior 1.8 x 0.8 m piece, mesh bounds equal the piece within
  1e-5 m, the triangles tile its area exactly, there is one winding and no row lies off its column's grid except the boundaries.
- **Full coverage (scene):** 10 exact 4 x 4 m rectangles, 160 of 160 m² replaced, 0 pieces, 0 meshes.
- **Partial block (scene, 16..20):** one exact 4 x 4 m piece `0.0`.
- **Fully blocked fallback:** the planner returns whole modules `"0"` and `"1"` with no road. GR-U13b (mg-units) still draws
  1 mesh / 336 triangles.
- **Partial-width middle cut:** gives the four surrounding pieces.
- **Oblique cut:** flagged `aabb`, and no kept piece overlaps it.
- **Mutants, each killed:** dropping the east remnant; full-width removal (the old Z-span behaviour); flipping the zipper tie;
  dropping the skin edge-row breaks; snapping boundaries back to the 1.25 m grid; zeroing the strip UV attribute (killed only
  after I added the UV assertion; it survived the first time).
- **Reviewer probes rerun inline:** blocker at (22.55, 18) gives piece [18, 22] x [16, 20] (previously 17.5..20). Ten blockers
  give 0 road modules and pieces `0`, `1` (2 meshes, 672 triangles). One blocker at (22.55, 10) gives [18, 22] x [8, 12]. The
  transverse case is as above. The 5 mm gap gives `road:outside-area` 10.

**Residual.** A cut face of a strip piece meets the skin (the 0.2 m road skirt band) with the strip's rut relief on one side and
floor relief on the other. This is the same kind of step as every strip module end and every old span end; it has not been
seen on screen. Oblique road crossings of the strip are removed by bounds (flagged), not exactly. The `drive-ui-controls.mjs`
UC-23 Edge driver reads `meshRects` / `strip.modules` (both kept). It was not run.

### F7 (Minor) — README ownership: resolved by the coordinator, no code change

Coordinator commit `bd147906` amends TASK-PACKET §3.1: the assets README section is hand-maintained (like the ground and pine
packs), not written by `pack-paths.py`. Nothing changed in code for F7 in this repair.

### Kept behaviour

Drawn-floor and patch heights, diagnostics truth (pending / failed / ready-empty / fully blocked), one mesh per material,
measured bend angles, texture hashing, CC0 provenance and readiness isolation are all unchanged; their assertions pass (see
below). The generated payload blocks are untouched.

### Commands and actual results (worktree root, after the Repair 4 edits, before the commit)

| Command | Result |
|---|---|
| `/usr/bin/dotnet --version` (from `Tools/MultiRackSitkaP1Lab`); `sha256sum .p0ref/SitkaLab.Core.dll` | 8.0.133; `9a99f78131a34803…` |
| `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | Build succeeded, 0 Warning(s), 0 Error(s) |
| `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | exit 0, `MODULE-GRAPH PASS: 33 modules, acyclic, all reachable from main.js, 1 module script tag` |
| nine `node Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-*.mjs` | all exit 0: log-orientation PASS (8 bearings + 5 defaults + sloped normal); paths-road-assets 29; **paths-road-layout 82**; scots-pine-adapter-readiness 23; scots-pine-assets 30; scots-pine-driver-guard 10; scots-pine-picking 13; scots-pine-readiness 17; species-geometry 31 |
| `MG_UNITS_VERBOSE=1 node Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/test-mg-units.mjs` | exit 1, `MG-UNITS FAIL: 2 of 119 assertions failed`: only the base failures GR-U01 (stale ground-block hash) and asset crowns (worst 1.7 m). GR-U12, GR-U13 (9 road modules, 6,336 triangles, strips 0) and GR-U13b (1 strip mesh, 336 triangles) PASS |
| `python3 -I -B …/assets/pack-paths.py --exports /media/jer/ZX20/CCF-Asset-Workshop/Paths-And-Road-20261204/exports --check` | exit 0; block reproducible PASS, provenance PASS; sha256 `a2acfe1d40fe4b52f19f047bc635698c92c822b29deed12b90a8c3529a4e10f1` (7,403,945 bytes) |
| `git diff --name-only 41453697` | 18 paths, the same set as at `79f89ab8`/`bd147906` (no new path) |
| `git diff --check` and `git diff --check 41453697` | both exit 0 |
| generated ASSET/GROUND/PINE tail of `geometry.js` (`BEGIN GENERATED ASSET PAYLOAD` to EOF), base vs checkout | `cmp` exit 0; both sha256 `695ffe0c2e9b76f278490006ecfe44aac8b77856aa0b8ba1f85002104eda8ed7` |

### Files changed by this repair

```
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/paths-road.js          (hand-written part only)
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js            (hand-written part only)
M  Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-paths-road-layout.mjs
M  Docs/Handoffs/MultiRack-Simulation-20261204/view25d-paths-road/BUILDER-RESULT.md
```

`routing-ledger.jsonl` stays untracked and unmodified (coordinator-owned).

### Remaining risk after Repair 4

- **No visual check.** Browser, Edge/WSL and Unity were not run. Gravel, strip cut faces against the road skirt band, open
  module ends and loading cost have not been seen or measured.
- GR-U13's code comment in `test-mg-units.mjs` still says the road takes over the strip "by Z span". Its assertions are
  correct under the exact rule. I left the file alone because the fence extension was not needed for behaviour.
- Oblique road-over-strip crossings are removed by bounds (flagged `aabb`).
- Pair selection still needs whole edges matching within 1 cm.
- No real MA-1 engine frame was sampled. D-5a/D-5b owner ratification is outstanding.
- I wrote this repair myself, so it needs a non-author review.

## REPAIR 5 — independent review round 3 (`INDEPENDENT-REVIEW-R3.md`, codex/gpt-6.2-sol, on `c5f78f9e`)

Builder: `claudeAgent/claude-opus-5-5/high` (sole author). Base of this repair: `c5f78f9e`. Fence: production `geometry.js`
(hand-written part only) and `paths-road.js` (hand-written part only), `test-paths-road-layout.mjs`, and one comment in
`test-mg-units.mjs` (owner extension; no assertion changed).

### F-R3-1 (Medium) — skin / strip and strip / strip seams: fixed by construction

**Cause (confirmed).** Each mesh interpolated its own edge subdivision. The skin's grid had rows the strip edge did not
(path / road hole breaks, other pieces' bounds, the 0.5 m subdivision), so a strip edge between two shared vertices ran
straight past a skin vertex at a different height. Cut faces were worse than the long edges: the strip's cut row kept the rut
relief while the skin beside it kept the floor relief. Module joins also stepped, because the rack relief map does not tile
exactly (v = 0 and v = 1 rows differ by up to 2.1 mm before the 0.5 display scale).

**Policy chosen.** The skin hole is **exactly the strip footprint**. There is no inset at the strip; the 0.2 m inset still
applies only to path / road holes, and the band of skin between a strip cut face and a road hole is ordinary skin. Every plan
boundary a strip piece shares uses **one vertex chain at the same heights on both sides**:

1. Both relief skins are built with grid lines through every native strip outline sample: every piece column x, and every
   row of each piece's west / east boundary columns (`stripPieceNatives`).
2. **Long edges and whole modules' end rows keep the strip's native (GLB) chain.** The skin re-triangulates its one column /
   row of drawn cells beside the line so the line carries only the strip's samples (`buildReliefSkin` `conform`: a two-point
   inner chain zipped against the outer grid line, same winding). A whole module keeps 336 triangles, so GR-U13b is
   unchanged. `reliefSkinSurfaceAt` follows the re-triangulated cells (barycentric over the run's own triangles), so the
   path / road conformation, stem diagnostics and strip edge heights still read the drawn surface.
3. **Cut faces (and cut pieces' rows) absorb the skin's grid points.** On every skin cell along the outline whose outside quad
   is drawn, the piece outline gains every skin grid point. Rows use a fan split of the one zipper triangle holding that
   band's boundary edge; boundary columns get extra rows (`stripSeamPlan` + `rackPieceGeometryData` `seam`).
4. **Adjoining pieces carry each other's samples** (`stripNeighbourSeams`: column x on a shared row, boundary-column rows on a
   shared column, corners).
5. **Heights.** Every strip outline vertex beside a drawn skin quad takes that skin vertex's stored float32 height. It is one,
   by construction. The skin drawn beside the point wins; on the corridor centre line that matters when a cut face borders
   only one rack. A strip-only vertex on a module join takes the northern module's south-row height, so both join rows agree.
   Other vertices keep their native heights.
6. **The one exception, quantified.** Where both racks' skins meet a *whole* module's end row at the corridor centre line,
   their shared corner lies on a strip edge, and the GLB has no column there. Sharing it would change the 336-triangle module.
   That corner (one per skin) is snapped onto the strip edge's own interpolated height, which makes it a collinear T-vertex
   (`rackStrip.seamSnappedCorners`, measured separation ≤ 9.3e-10 m below). Likewise, a strip vertex on the centre line with
   both skins drawn beside it sets the other skin's vertex to its height (`rackStrip.seamJunctionsMatched`). This only happens
   when the two racks' separately fitted planes differ there. `rackStrip.seamSnapMaxDeltaM` reports how far any skin vertex
   moved.

**New U09 assertion (`test-paths-road-layout.mjs` section 9e).** Boundary edges come from each mesh's own triangle indices: an
edge used by exactly one triangle. Each one is matched in plan with every collinear boundary edge of the other mesh. Both
piecewise-linear profiles are evaluated at the breakpoints of **both** sides over each shared interval. T-vertices are listed.
Coverage is checked both ways:

- strip outline with drawn relief skin outside it must be matched;
- skin outline with strip outside it must be matched.

A synthetic self-test shows the checker reports a 10 mm open seam that the old vertex-only check passes. Tolerance:
**1e-4 m** (stated). The old vertex-only long-edge assertion is kept.

**Measured maxima (production on this repair; "before" = `c5f78f9e` with the same probe):**

| Scene | Before | After: skin/strip | After: strip/strip | T-vertices (= snapped corners) | Strip triangles |
|---|---|---|---|---|---|
| Transverse A/C/B (reviewer's scene) | long edge **3.874 mm** at (22, 39.6805), reproducing the review exactly; any outline 38.03 mm at the z = 37.2 cut face; strip/strip 0.309 mm at the z = 20 join | 0 m (173 intervals, 82.00 m) | 0 m (6.00 m) | 0 | 673 |
| Ten blocked road modules, ten path modules (reviewer's scene) | **9.652 mm**, reproducing the review exactly | 0 m (160 intervals, 80.00 m) | 0 m (4.00 m) | 0 | 672 (2 × 336) |
| One road blocker, gap piece 8..12 | 51.37 mm (cut face z = 8) | 0 m (44 intervals) | — | 0 | 90 |
| Whole module beside a blocked module (GR-U13b scene) | — | 0 m (90 intervals) | — | 2 (corner moved 5.31 mm) | 336 |
| Unequal racks (open strip end beside B's skin) | — | 9.31e-10 m (165 intervals) | 0 m | 1 (moved 5.16 mm) | 672 |
| Full-width transverse cut | — | 0 m (168 intervals) | — | 0 | 598 |
| Cut corner on a whole module's row | — | 0 m (182 intervals) | 0 m | 0 | 662 |
| Sloped racks, 3 cm plane step: transverse / gap / whole module | — | 0 m / 0 m / 0 m | 0 m | 0 / 0 / 2 | 673 / 90 / 336 |

The skin conform is also checked as a unit: `reliefSkinSurfaceAt` equals the drawn triangles at 768 probes (worst 6.6e-9 m),
the area is tiled exactly with one winding, and the conformed lines carry only chain points. The strip piece with seam extras
is checked the same way: 80 native + 9 fan triangles, tiled with one winding, outline heights from `boundaryHeightAt`, rows
carry exactly native + extras. Grid breakpoints closer than 1e-6 m merge into one line. The test's own skin height helper now
reads the skin mesh's triangles, falling back to the grid split under holes, where production conforms the same way.

**Mutants (each killed by the new assertions unless noted):**
- no skin conform (also fails GR-U13b: 347 triangles);
- no strip fans;
- no outline height override (37.9 mm);
- no module-join canonical height (0.309 mm);
- no corner snap (5.31 mm);
- no neighbour samples, in the plan or in the conform chains (3.62 mm);
- surface ignores conformed runs (3.4 mm);
- no skin grid points on cut faces;
- skin breaks without the strip natives;
- skin choice ignoring the drawn side (30 mm with a 3 cm plane step);
- no centre-line junction matching (30 mm);
- grid breakpoint merge off (killed once I added the merge unit check);
- my first "no neighbour samples" mutant survived only because it removed the south side alone; the all-sides version is killed.

### F-R3-2 (Medium) — split seam through the normal entry point: fixed

`paths-road.js` adds `coalescedEdgesOf(polygon)`. It merges contiguous polygon edges on one straight line into one logical
segment: every intermediate vertex within `PATHS_ROAD_EDGE_TOLERANCE_M` (1 cm) of the line through the run's ends, strictly
advancing along it, with wrap-around handled. Each segment keeps its first raw edge index. `derivePathsRoadLayout` uses these
segments to choose the road pair and edge (`sameEdge`, same 1 cm endpoint tolerance, either winding) and to tell the path which
edges are outer. Footprint containment still uses the raw edges and their seam cover, so the round-two gap fix is unchanged.

**Evidence.** End to end through `derivePathsRoadLayout`, the pair is chosen on the 40 m seam with all **10** modules clear and
footprints identical to the unsplit pair. Cases:
- the review's split (extra vertex (40, 17) on B);
- the split vertex listed first, so the run wraps;
- both sides split at different points;
- reversed winding.

In each case the path keeps A's own outer edge. `buildStandScene` with the split seam draws **10** road modules. Still no pair:
only partial collinear overlap; a 2 cm kink beyond the tolerance; a seam that runs back on itself. The existing 9b partial-edge
fixture still gives no road. Mutants killed: raw edges for selection; a 5 cm coalesce tolerance; ignoring reversal.

**Behaviour note.** The walking path also sees logical segments, so an outer edge split by collinear vertices is one candidate
of its full length. This was the intent of "longest outer edge"; no existing fixture changed.

### Cosmetic

`test-mg-units.mjs` GR-U13 comment: "by Z span" now says the drawn modules take over exactly the strip rectangles they cover. It
is a comment only; no assertion changed.

### Kept behaviour

The following are unchanged and their assertions pass:
- gap containment;
- exact strip rectangles and the whole-module equivalence (unit, no seam: identical vertices / triangles, 336);
- drawn-floor and patch heights;
- diagnostics truth;
- one mesh per material;
- bend angles;
- texture hashing;
- CC0 provenance;
- readiness / disposal / pickability.

The generated payload blocks are untouched. New diagnostics fields are additive: `rackStrip.seamSnappedCorners`,
`seamJunctionsMatched`, `seamSnapMaxDeltaM`.

### Commands and actual results (worktree root unless noted, after the Repair 5 edits, before the commit)

| Command | Result |
|---|---|
| `/usr/bin/dotnet --version`; `sha256sum .p0ref/SitkaLab.Core.dll` (from `Tools/MultiRackSitkaP1Lab`) | 8.0.133; `9a99f78131a34803…` |
| `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | Build succeeded, 0 Warning(s), 0 Error(s) |
| `node build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 33 modules, acyclic, all reachable from main.js, 1 module script tag` |
| nine `node tests/view25d-slice/test-*.mjs` (Node v26.14.0) | all exit 0: log-orientation PASS; paths-road-assets 29; **paths-road-layout 101** (was 82); scots-pine-adapter-readiness 23; scots-pine-assets 30; scots-pine-driver-guard 10; scots-pine-picking 13; scots-pine-readiness 17; species-geometry 31 |
| `MG_UNITS_VERBOSE=1 node tests/view25d-management-graphics/test-mg-units.mjs` | exit 1, `MG-UNITS FAIL: 2 of 119`: only the base failures GR-U01 (ground-block hash) and asset crowns (worst 1.7 m). GR-U12 PASS, GR-U13 PASS (9 road modules, 6,336 triangles), GR-U13b PASS (1 strip mesh, **336** triangles) |
| `python3 -I -B …/assets/pack-paths.py --exports /media/jer/ZX20/CCF-Asset-Workshop/Paths-And-Road-20261204/exports --check` | exit 0; block reproducible PASS, provenance PASS; sha256 `a2acfe1d…e10f1` (7,403,945 bytes) |
| `git diff --check`; `git diff --check 41453697` | both exit 0 |
| `git diff --name-only 41453697` | 18 paths (unchanged set); the only path outside the original fence is `test-mg-units.mjs` (owner extension; this round a comment only) |
| generated ASSET/GROUND/PINE tail of `geometry.js` vs `41453697` | `cmp` exit 0; both sha256 `695ffe0c2e9b76f278490006ecfe44aac8b77856aa0b8ba1f85002104eda8ed7` |

### Files changed by this repair

```
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js            (hand-written part only)
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/paths-road.js          (hand-written part only)
M  Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-paths-road-layout.mjs
M  Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/test-mg-units.mjs  (GR-U13 comment only)
M  Docs/Handoffs/MultiRack-Simulation-20261204/view25d-paths-road/BUILDER-RESULT.md
```

`routing-ledger.jsonl` stays untracked and unmodified (coordinator-owned).

### Remaining risk after Repair 5

- **No visual check.** Browser, Edge/WSL and Unity were not run. Whether the closed seams, the rut-to-floor ramp at cut faces
  and the re-triangulated skin cells look right under the intended camera is unverified.
- **Cut faces now ramp.** A cut piece's outline vertices take the floor (skin) height, so its outermost row band ramps from
  rut to floor instead of ending in a rut-height step. That is the watertight choice. On a whole module's open end row, the
  skin conforms to the strip's native chain instead.
- **Snapped skin vertices move after scatter placement.** The worst move is 5.31 mm on a common plane and 30 mm with a 3 cm
  rack-plane step. Props are placed on the pre-snap surface, and they are kept clear of the strip by their reach. A stem
  pinned exactly at a snapped corner would also move. No fixture has one.
- **The skin-to-skin step on the corridor centre line is pre-existing and not fixed.** The two racks' planes are fitted
  separately, and a 3 cm step in my sloped fixture persists along x = 20 away from the strip. It is closed only where it meets
  the strip.
- **Whole-module fallback.** If a skin row beside a whole module's end could not be conformed (a cell in the run not drawn,
  which no current layout produces), the strip absorbs those points instead and that module's topology grows.
- Oblique road crossings are still removed by bounds (`aabb`, unchanged). Seam checks cover axis-aligned outlines, which is
  every piece.
- D-5a / D-5b owner ratification is outstanding. Edge's UC-23 driver was not run (fields it reads are kept).
- I wrote this repair myself, so it needs a non-author review.

## REPAIR 6 — independent review round 4 (`INDEPENDENT-REVIEW-R4.md`, codex/gpt-6.2-sol, on `d7773760`)

Builder: `claudeAgent/claude-opus-5-5/high` (sole author). Base of this repair: `d7773760`. Fence: production `geometry.js`
(hand-written part only) and `test-paths-road-layout.mjs`. `test-mg-units.mjs` and `paths-road.js` are unchanged. F-R3-2
(split seam) is untouched, and its assertions still pass. The seam policy is unchanged. The whole-module 336-triangle budget
is kept in every scene, including the two new ones.

All three findings reproduced exactly on `d7773760` before any edit, using a scratch probe (`/tmp/ccf-r6-probe/probe.mjs`,
not committed). It extracts indexed boundary edges, compares both profiles at both sides' breakpoints, and casts final-mesh
rays at the stems and scatter origins.

### F-R4-1 (Medium) — reversed rack IDs left the transverse cut seam open: fixed

**Cause (confirmed).** `stripSeamPlan` received the `knownAreaIds` order as west / east. Its lattice filters (west skin
`x <= centre`, east skin `x >= centre`) then read each cut face from the wrong skin: **6.045 mm** at (18.381, 37.2000), and
670 instead of 673 triangles. The edge heights and the interior sampler had the same ID-order assumption.

**Fix.** `rackCorridorOf` resolves `westAreaId` / `eastAreaId` from the rack rectangles. The new fields are additive;
`rack1` / `rack2` are unchanged. The strip's edge heights, the interior sampler and the seam plan's two corridor skins all
use the resolved IDs. `stripSeamPlan` no longer filters a merged lattice by the centre line. Each skin contributes its own
grid points on the cells it draws beside the outline. Rack interiors are disjoint, so this needs neither the ID order nor the
centre line.

### F-R4-2 (Medium) — post-build snapping moved the skin away from a pinned stem: fixed

**Cause (confirmed).** The reviewer's stem at (19.96, 19.65) sits in the cell under A's corner at (20, 20). That corner lies
on whole module 1's south row and is snapped onto the strip edge after the strip is built. The pin had set the corner to the
engine height, and the snap moved it **41.624 mm**. The final skin at the stem was 6.387565346 m against hidden ground
6.391000094 m (**3.435 mm**). The diagnostic still reported 5.60e-8 m because it measured before the snap.

**Fix.**
1. **The pin holds in the final mesh.** After the strip is built, the seam step moves a skin vertex only where the skin's own
   rectangle edge meets a strip piece outline: a snapped corner, or a vertex another skin is also drawn beside. Before each
   skin is built, `pinSeparationBreaks` lists those points. For every stem pin whose quads could reach one of them (quads are
   at most 0.5 m wide), it adds one grid line half-way across the wider axis gap between the pin box (radius + 1 cm pad) and
   the point. The pinned quads under the trunk then end on that line, and the seam step never moves them. In the reviewer's
   scene, A and B each gain one z line, at about 19.88 m. `buildReliefSkin` now returns per-vertex `pinned` flags. The seam
   step counts any pinned vertex it would still move in `rackStrip.seamStemPinConflicts`; if that happens the seam wins and the
   diagnostic reports the true offset. The count is 0 in every scene.
2. **Stem-relative output is computed from the finished skin.** The stem-contact diagnostic (`stemBaseMaxOffsetM`), the
   relief displacement maximum and the floor scatter records are now computed after the seam step. The strip block moved
   ahead of the scatter batches, so scatter instance matrices are composed from final heights. The path / road layer already
   ran after the strip.

### F-R4-3 (Medium) — a third rack's skin at the strip end was left out of height and corner matching: fixed

**Cause (confirmed).** C's skin was conformed to the strip's end-row chain, but only the first two racks' skins were used for
outline heights, T-corner snapping and junction matching. The strip's north row beside C kept its native heights:
**41.568 mm** at (19.21999, 40).

**Fix.** Every other drawn relief skin is passed to `stripSeamPlan` (`otherSkins`) and takes part in the following:
- the lattice;
- `skinAdjacent` / `skinY` (corridor racks first, then others);
- the snap loop: C's own corner at (20, 40) is snapped onto the strip edge.

Junction matching is no longer restricted to the centre line. Every strip outline vertex with more than one skin drawn beside
it sets the skins it did not take its height from. For example, at the A / C / strip corner (18, 40) C follows A when their
planes differ. Both whole modules keep 336 triangles (672).

### New U09 assertions (`test-paths-road-layout.mjs`, 101 → 126)

- **Seam scenes.** Five new seam scenes go through the existing indexed-edge profile check, which covers both directions,
  T-vertices equal to snapped corners, and coverage:
  - reversed IDs (flat);
  - reversed IDs (3 cm step);
  - third rack (flat);
  - third rack with C's plane 2 cm higher;
  - the pinned stem beside the snapped corner.
- **West / east.** Every seam scene asserts that the corridor's west / east are A / B.
- **Reversed IDs:** identical triangles (673), interval count and shared length to the normal order, and a 0 m seam.
- **Third rack:** 0 m seam, 672 triangles, C's corner snapped.
- **Every seam scene, now 16:**
  - an index-edge raycast through the final skin at every stem centre against the hidden pick ground (≤ 1e-6 m);
  - the reported `stemBaseMaxOffsetM` equal to that final-mesh maximum (≤ 1e-6 m);
  - every scatter origin on the final skin (≤ 1e-6 m);
  - `seamStemPinConflicts` = 0.
- **Pinned stem:**
  - stem contact ≤ 1e-6 m;
  - a corner snapped by more than 30 mm;
  - module 0 blocked and module 1 whole (336 triangles);
  - at least one separating line in A;
  - a 0 m seam.

**Mutants (all killed; each was applied with a `MUTANT` marker that I checked was present, then restored with `cmp`):**

| Mutant | Effect |
|---|---|
| West / east from ID order | the reversed-ID seam scene fails |
| No pin separation lines | stem contact **3.43e-3 m**; the final-mesh diagnostic correctly reports 3.43e-3 m, 2 pin conflicts |
| Third skin excluded from the seam plan | **4.16e-2 m** seam |
| No separation, and diagnostics / scatter computed before the seam step | the diagnostic reports 5.6e-8 m against a 3.43 mm final mesh; the "matches the final mesh" assertion fails (gap 3.43e-3 m) |

### Measured maxima after Repair 6

Production, probe run in **both** directions (strip→skin and skin→strip gave identical values). "Stem" is the worst
final-mesh ray at any stem centre against the hidden ground. "Scatter" is the worst scatter origin against the final skin.

| Scene | Before (`d7773760`) | Seam, both directions | Strip/strip | Triangles | Stem | Scatter |
|---|---|---|---|---|---|---|
| Transverse A/C/B, reversed IDs | **6.045 mm**, 670 | 0 m (173 intervals) | 0 m | 673 | 0 m | 1.72e-7 m |
| Stepped transverse, reversed IDs | 6.045 mm, 670 | 0 m | 0 m | 673 | 3.58e-7 m | 4.06e-7 m |
| Pinned stem beside the snapped corner | stem **3.435 mm** (diag 5.60e-8) | 0 m (90 intervals) | — | **336** | pin stem: skin 6.391000093 vs ground 6.391000094 (**7.4e-10 m**); diag 1.31e-7 m; all stems ≤ 3.24e-7 m | 3.28e-7 m |
| Third rack at the strip end | **41.568 mm** | 0 m (165 intervals) | 0 m | 672 | 0 m | 1.48e-7 m |
| Third rack, C plane +2 cm | 61.57 mm | 0 m | 0 m | 672 | 3.58e-7 m | 3.28e-7 m |
| Transverse A/C/B | 0 m | 0 m (173) | 0 m | 673 | 0 m | 1.72e-7 m |
| Stepped transverse (30 mm plane step) | 0 m | 0 m | 0 m | 673 | 3.58e-7 m | 4.06e-7 m |
| Ten blocked road modules | 0 m | 0 m (160) | 0 m | 672 | 0 m | 9.5e-8 m |
| Gap piece 8..12 / stepped | 0 m | 0 m / 0 m | — | 90 / 90 | 0 / 2.03e-7 m | 9.6e-8 / 3.59e-7 m |
| GR-U13b whole module / stepped | 0 m | 0 m / 0 m | — | 336 / 336 | 0 / 2.62e-7 m | 9.5e-8 / 3.28e-7 m |
| Unequal lengths / with 3 cm step | 9.3e-10 / 2.4e-7 m | 9.3e-10 / 2.4e-7 m | 0 m | 672 / 672 | 0 / 3.43e-7 m | 1.34e-7 / 3.67e-7 m |
| Full-width cut | 0 m | 0 m (168) | — | 598 | 0 m | 8.8e-8 m |
| Half-width cut at the module join | 0 m | 0 m (182) | 0 m | 662 | 0 m | 9.5e-8 m |

In every scene, 0 stem-pinned vertices were moved and 0 separation lines were added outside the pinned-stem scene, so the
previously green scenes keep their exact triangle counts.

### Commands and actual results (worktree root unless noted, after the Repair 6 edits, before the commit)

| Command | Result |
|---|---|
| `/usr/bin/dotnet --version`; `(cd .p0ref && sha256sum -c SitkaLab.Core.dll.sha256)` (from `Tools/MultiRackSitkaP1Lab`) | 8.0.133; `SitkaLab.Core.dll: OK` |
| `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 Warning(s), 0 Error(s) |
| `node build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 33 modules, acyclic, all reachable from main.js, 1 module script tag` |
| nine `node tests/view25d-slice/test-*.mjs` (Node v26.14.0) | all exit 0: log-orientation PASS; paths-road-assets 29; **paths-road-layout 126** (was 101); scots-pine-adapter-readiness 23; scots-pine-assets 30; scots-pine-driver-guard 10; scots-pine-picking 13; scots-pine-readiness 17; species-geometry 31 |
| `MG_UNITS_VERBOSE=1 node tests/view25d-management-graphics/test-mg-units.mjs` | exit 1, `MG-UNITS FAIL: 2 of 119`: only the base failures GR-U01 (ground-block hash) and asset crowns (worst 1.7 m). GR-U12 PASS (15 stem raycasts within 0 m, diagnostic 0 m), GR-U13 PASS (9 road modules, 6,336 triangles, 5 scatter batches), GR-U13b PASS (1 strip mesh, **336** triangles) |
| `python3 -I -B …/assets/pack-paths.py --exports /media/jer/ZX20/CCF-Asset-Workshop/Paths-And-Road-20261204/exports --check` | exit 0; block reproducible PASS, provenance PASS; sha256 `a2acfe1d…e10f1` (7,403,945 bytes) |
| `git diff --check` | exit 0 |
| `git diff --quiet d7773760 -- …/test-mg-units.mjs` | unchanged since Repair 5 (only the earlier GR-U13 comment differs from base) |
| `git diff --name-status 41453697` | the same 18 paths as round 4; no new path |
| generated ASSET/GROUND/PINE tail of `geometry.js` vs `41453697` | both sha256 `695ffe0c2e9b76f278490006ecfe44aac8b77856aa0b8ba1f85002104eda8ed7` |

### Files changed by this repair

```
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js            (hand-written part only)
M  Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-paths-road-layout.mjs
M  Docs/Handoffs/MultiRack-Simulation-20261204/view25d-paths-road/BUILDER-RESULT.md
```

`routing-ledger.jsonl` stays untracked and unmodified (coordinator-owned).

### Remaining risk after Repair 6

- **No visual check.** Browser, Edge/WSL and Unity were not run. Shading near the snapped corners, the separating grid line
  and the third rack's re-triangulated end row are unverified on screen.
- **Pin separation has a 2 mm floor.** If a trunk's pin box (radius + 1 cm pad) comes within 2 mm of a movable skin point in
  both axes, no line is added. The trunk would then nearly touch a strip outline: the strip gate blocks a module at contact,
  so only that 1 cm pad band remains. If the seam step then moves a pinned vertex, `seamStemPinConflicts` counts it and the
  final-mesh diagnostic reports the real offset. No fixture reaches this.
- **Conformed cells under a stem.** A stem inside a conformed row / column beside a long edge sits in fan triangles whose
  chain points may lie outside its pin box. This is pre-existing. The diagnostic now measures the final mesh, so such a case
  would show up as a non-zero `stemBaseMaxOffsetM`; every tested scene reports ≤ 3.6e-7 m.
- **Third-rack junctions follow the corridor rack.** Where a third rack's plane differs, its skin vertex at the shared strip
  corner is set to the corridor rack's height (20 mm in my fixture). The pre-existing skin-to-skin step between the two racks
  is unchanged away from the strip.
- **Draw order changed.** The strip meshes are now added before the scatter batches. All are opaque and depth-tested, so the
  render result should not depend on it, but no render was checked.
- **Unchanged from earlier rounds:** oblique road crossings are still removed by bounds (`aabb`); D-5a / D-5b owner
  ratification is outstanding; Edge's UC-23 driver was not run.
- I wrote this repair myself, so it needs a non-author review.

## REPAIR 7 — independent review round 5 (`INDEPENDENT-REVIEW-R5.md`, codex/gpt-6.2-sol, on `a22c81ca`)

Builder: `claudeAgent/claude-opus-5-5/high` (sole author). Base of this repair: `a22c81ca`. Fence: production `geometry.js`
(hand-written part only) and `test-paths-road-layout.mjs`. `test-mg-units.mjs` and `paths-road.js` are unchanged. The seam
policy and the strip triangle budget are unchanged. Round-5 findings 1 (reversed IDs) and 3 (third rack) stay fixed; their
U09 assertions are unchanged and pass.

Before any edit I reproduced the reviewer's guard-boundary table on `a22c81ca` with a scratch probe
(`/tmp/ccf-r7-probe/guard.mjs`, not committed): 5.770 / 5.771 / 5.821 mm with 2 pin conflicts at z = 19.8880 / 19.8881 /
19.8950, and 0.320 / 0.409 mm with 0 conflicts at (19.69, 19.85) / (19.72, 19.87).

### F-R5-1 (Medium) — stem contact still depended on the 2 mm separation guard and on fan shape: fixed by construction

**Cause (confirmed).** Contact relied on every vertex of the triangle under a trunk staying at the engine height.
`pinSeparationBreaks` cannot add a line when the gap is ≤ 2 mm. The seam step then moves two pinned grid vertices: the corner
moves 37.4 mm, and the stem centre ends up 5.77 mm off. Where a conformed fan spans the pin box, its triangle interpolates
chain points outside the box (0.3–0.4 mm).

**Support-vertex design.** `addStemSupportVertices(skin, stems, engineY, skip)` is new in `geometry.js`, and
`buildStandScene` calls it right after `buildReliefSkin`.
- **Where.** Every stem centre that lies on a drawn skin triangle becomes a vertex of the final tessellation, at that rack's
  engine height. Stems are taken from the same pin list: every stem whose trunk reaches the rack.
- **How the split works.** It runs on the drawn index list, so regular quads and conformed fans are treated the same:
  - a centre inside a triangle splits it into three;
  - a centre on an edge splits both triangles sharing that edge into two each;
  - a centre on an existing vertex sets that vertex to the engine height.
  The winding is kept.
- **What stays fixed.** Grid vertices keep their indices, and support vertices are appended after `nx × nz`. The strip
  outline, the conformed chains, `skinVertexIndex`, the seam plan and the strip meshes therefore see the same grid. The strip
  keeps its 336-triangle whole modules.
- **What is skipped.** Centres under the rack strip or a path / road hole: the skin is not the drawn floor there.
- **Why it holds after the seam.** The seam step only moves grid vertices on the strip outline, and a support vertex is never
  one of them. The finished mesh therefore passes through the engine height at every trunk centre, independent of the 2 mm
  guard and of the fan shape.
- **Separation lines** are kept as a quality aid for the ground around the trunk.
- **Surface queries.** `reliefSkinSurfaceAt` follows the split triangles through `skin.cellTris`: drawn cell → the triangles
  drawn over it. Hole cells keep the grid's own split, as before.

**Diagnostics.**
- **`stemBaseOverTolerance`** (new, per rack): stems whose final centre is more than 1e-6 m off the engine ground.
- **`stemRimMaxOffsetM` / `stemRimSamples`** (new, per rack): the final surface at 8 points on each trunk rim, at radius DBH/2.
- **`stemSupportVertices` / `stemSupportOnVertex`** (new, per rack): how many support vertices were added, and how many
  centres were already a vertex.
- **`rackStrip.seamStemPinConflicts`** keeps its meaning: the raw count of pinned grid vertices moved by the seam step. It is
  not suppressed, and it reads 2 inside the guard band.
- The skin mesh's `userData.gridVertices` lets tests recover the grid.

### Guard-boundary table (round-5 fixture; final mesh after Repair 7)

All values come from the committed U09 run. The centre is a ray through the final indexed skin against the hidden engine
ground. In every row, module 0 is blocked, module 1 has 336 triangles, there are 90 shared seam intervals, and
`stemBaseOverTolerance` = 0.

| A stem position(s) | `a22c81ca` centre / conflicts | R7 centre (final ray) | Seam strip→skin / skin→strip | Raw pinned moved | Separation lines | Trunk rim (reported = final within) |
|---|---|---|---|---:|---:|---|
| (19.96, 19.8879) | 2.954e-8 m / 0 | 1.15e-7 m | 2.38e-7 / 2.38e-7 m | 0 | 1 | 3.59e-7 m (1.7e-7) |
| (19.96, 19.8880) | **5.770 mm** / 2 | **1.24e-7 m** | 2.38e-7 / 2.38e-7 m | 2 | 0 | 8.32 mm (9.5e-8) |
| (19.96, 19.8881) | **5.771 mm** / 2 | **2.13e-7 m** | 2.38e-7 / 2.38e-7 m | 2 | 0 | 8.32 mm (9.5e-8) |
| (19.96, 19.8950) | **5.821 mm** / 2 | **4.12e-7 m** | 0 / 0 m | 2 | 0 | 8.44 mm (9.5e-8) |
| (19.69, 19.85) | **0.320 mm** / 0 | **3.62e-7 m** | 0 / 0 m | 0 | 1 | 0.425 mm (9.5e-8) |
| (19.72, 19.87) | **0.409 mm** / 0 | **1.15e-7 m** | 0 / 0 m | 0 | 1 | 0.524 mm (9.5e-8) |
| (19.96, 19.65), (19.68, 19.88), (18.85, 19.80) | ≤ 1.77e-7 m / 0 | ≤ 2.46e-7 m | 2.38e-7 / 2.38e-7 m | 0 | 2 | 7.17e-5 m (1.5e-7) |
| (19.999, 19.8879) | 2.954e-8 m / 0 | 1.71e-7 m | 2.38e-7 / 2.38e-7 m | 0 | 1 | 3.59e-7 m (1.7e-7) |

In each scene the reported `stemBaseMaxOffsetM` matches the final-mesh maximum over all of A's stems within 1.48e-7 m. The
remaining 1e-7 m is float32 storage at about 6 m elevation.

### Timing coverage (round 5: diagnostics / scatter before the seam with separation intact still passed)

The centre can no longer tell timing apart, because a support vertex reads the engine height both before and after the seam.
The trunk rim can: inside the guard band, the seam moves pinned grid vertices beside the trunk. A new U09 assertion checks the
three guard-band scenes:
- the corner moves more than 30 mm;
- the final-mesh rim is more than 1 mm off;
- the reported `stemRimMaxOffsetM` matches the final-mesh rays within 1e-6 m.

Every seam scene also asserts rim diagnostic = final-mesh rays and equal sample counts.

### New / changed U09 assertions (`test-paths-road-layout.mjs`, 126 → 136)

- **Eight guard-boundary scenes**, one per table row. Each asserts:
  - final-mesh centre contact ≤ 1e-4 m (measured ≤ 4.2e-7 m);
  - every A stem ≤ 1e-6 m;
  - reported stem offset equal to the final mesh within 1e-6 m;
  - `stemBaseOverTolerance` = 0;
  - seam ≤ 1e-4 m in **both** directions;
  - strip/strip seam within tolerance;
  - 1 strip mesh, 336 triangles, modules `false,true`;
  - the exact raw `seamStemPinConflicts` (0 / 2 / 2 / 2 / 0 / 0 / 0 / 0);
  - support vertices ≥ A's stems;
  - rim diagnostic = final mesh;
  - zero unmatched outline.
- **One timing assertion** (above).
- **One unit test of `addStemSupportVertices`.** It uses no pins, so every grid vertex carries relief. It covers centres
  inside a triangle, on a shared grid line, on a quad diagonal, on a grid vertex, inside a conformed fan, under a hole and
  outside the rect. It asserts:
  - contact ≤ 1e-6 m;
  - the expected vertex and triangle counts;
  - unchanged area, a single winding and the same boundary-edge count (no T-vertex);
  - no edge in 3+ triangles;
  - `reliefSkinSurfaceAt` equal to the triangles.
- **Every existing seam scene** now also asserts the skin→strip direction, `stemBaseOverTolerance` = 0 and rim diagnostic =
  final mesh.
- `skinGridOf` reads `userData.gridVertices`.

**Mutants.** Each was applied with a `MUTANT` marker, which I confirmed was present, and restored with `cmp`. Every mutant
except the last fails U09.

| Mutant | U09 result |
|---|---|
| Diagnostics / scatter run before the seam, separation and support intact | exit 1: guard band (19.96, 19.8880), rim diagnostic ≠ final mesh |
| The same, with the guard loop's rim check removed (the timing assertion alone) | exit 1: **timing**, reported rim within 5.87e-3 m of the 8.32 mm final mesh |
| No support vertices | exit 1: guard band (19.8879), support count |
| No support vertices, support-count check removed (contact alone) | exit 1: guard band (19.8880), centre **5.77e-3 m**, 1 stem over tolerance |
| Support vertices skipped in conformed-fan cells | exit 1: guard band (19.8880), centre 5.77e-3 m |
| Edge split leaves the neighbouring triangle unsplit | exit 1: support-vertex unit test |
| Edge split with the wrong winding | exit 1: support-vertex unit test |
| Support vertices found but the mesh never rebuilt | exit 1: guard band (19.8879) |
| (before the unit test was added) edge split leaves the neighbour unsplit | exit 0: survived, which is why the unit test was added |

### Round-5 green scenes after Repair 7 (U09 run, both directions)

| Scene | Seam strip→skin / skin→strip | Intervals | Strip/strip | Triangles | Stems (final ray) | Scatter | Rim |
|---|---|---:|---|---:|---|---|---|
| Transverse A/C/B / reversed IDs | 0 / 0 m | 173 | 0 m | 673 | 0 m | 1.33e-7 m | 0 m |
| Stepped transverse / reversed IDs | 0 / 0 m | 173 | 0 m | 673 | 3.58e-7 m | 3.28e-7 m | 3.29e-7 m |
| Third rack at the strip end / C +2 cm | 0 / 0 m | 165 | 0 m | 672 | 0 / 3.81e-7 m | 1.44e-7 / 3.28e-7 m | 0 / 3.39e-7 m |
| Ten blocked road modules | 0 / 0 m | 160 | 0 m | 672 | 0 m | 9.52e-8 m | 5.25e-4 m |
| Gap 8..12 / stepped | 0 / 0 m | 44 | 0 m | 90 | 0 / 3.58e-7 m | 1.13e-7 / 3.52e-7 m | 0 / 3.34e-7 m |
| GR-U13b whole module / stepped | 0 / 0 m | 90 | 0 m | 336 | 0 / 3.58e-7 m | 9.52e-8 / 3.28e-7 m | 0 / 2.78e-7 m |
| Pinned stem beside the snapped corner | 0 / 0 m | 90 | 0 m | 336 | 3.58e-7 m | 3.28e-7 m | 3.53e-7 m |
| Unequal lengths | 9.31e-10 / 9.31e-10 m | 165 | 0 m | 672 | 0 m | 1.41e-7 m | 0 m |
| Full-width cut | 0 / 0 m | 168 | 0 m | 598 | 0 m | 7.67e-8 m | 0 m |
| Half-width cut at the module join | 0 / 0 m | 182 | 0 m | 662 | 0 m | 9.52e-8 m | 0 m |

`seamStemPinConflicts` = 0 in all of these. GR-U12 (15 stems at 0 m), GR-U13 and GR-U13b (336) pass.

**Cost.** On a dense two-rack scene (697 stems, scratch `/tmp/ccf-r7-probe/perf.mjs`), the build takes 161 ms instead of
128 ms on `a22c81ca`. That is +350 support vertices and about +700 triangles per rack, with stem max 0 m.

### Commands and actual results (worktree root unless noted, after the Repair 7 edits, before the commit)

| Command | Result |
|---|---|
| `/usr/bin/dotnet --version`; `(cd .p0ref && sha256sum -c SitkaLab.Core.dll.sha256)` (from `Tools/MultiRackSitkaP1Lab`) | 8.0.133; `SitkaLab.Core.dll: OK` |
| `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 Warning(s), 0 Error(s) |
| `node build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 33 modules, acyclic, all reachable from main.js, 1 module script tag` |
| nine `node tests/view25d-slice/test-*.mjs` (Node v26.14.0) | all exit 0: log-orientation PASS; paths-road-assets 29; **paths-road-layout 136** (was 126); scots-pine-adapter-readiness 23; scots-pine-assets 30; scots-pine-driver-guard 10; scots-pine-picking 13; scots-pine-readiness 17; species-geometry 31 |
| `MG_UNITS_VERBOSE=1 node tests/view25d-management-graphics/test-mg-units.mjs` | exit 1, `MG-UNITS FAIL: 2 of 119`: only the base failures GR-U01 (ground-block hash) and asset crowns (worst 1.7 m). GR-U11/11b PASS, GR-U12 PASS (15 stems, 0 m), GR-U13 PASS (9 modules, 6,336 triangles, 5 scatter batches), GR-U13b PASS (**336**) |
| `python3 -I -B …/assets/pack-paths.py --exports /media/jer/ZX20/CCF-Asset-Workshop/Paths-And-Road-20261204/exports --check` | exit 0; block reproducible PASS, provenance PASS; sha256 `a2acfe1d…e10f1` (7,403,945 bytes) |
| `git diff --check`; `git diff --check 41453697` | exit 0; exit 0 |
| `git diff --name-status 41453697` vs `git diff --name-status 41453697 a22c81ca` | identical: the same 18 paths, no new path |
| generated tail of `geometry.js` from `BEGIN GENERATED ASSET PAYLOAD` vs `41453697` | `cmp` identical, 12,861,637 bytes, sha256 `695ffe0c…eda8ed7` |

### Files changed by this repair

```
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js            (hand-written part only)
M  Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-paths-road-layout.mjs
M  Docs/Handoffs/MultiRack-Simulation-20261204/view25d-paths-road/BUILDER-RESULT.md
```

`routing-ledger.jsonl` stays untracked and unmodified (coordinator-owned).

### Remaining risk after Repair 7

- **Centre contact only, not the whole trunk footprint.** Inside the 2 mm guard band, the seam step still moves two pinned
  grid vertices beside the trunk, as the unchanged seam policy requires. The ground at the trunk rim nearest the strip is up
  to **8.4 mm** off the engine height. This is reported in `stemRimMaxOffsetM`, and the guard-band scenes show it. A trunk
  mesh whose base is wider than a point could show a small gap or overlap there. Elsewhere the rim is ≤ 0.53 mm, the largest
  being beside conformed fans (ten-blocked 0.525 mm, (19.72, 19.87) 0.524 mm).
- **Slivers.** A centre within about 1e-9 of an edge is treated as on that edge. Centres slightly further away split a
  triangle into a thin sliver. That is harmless to the surface, but it can affect vertex normals locally. Not checked on
  screen.
- **No visual check.** Browser, Edge/WSL and Unity were not run. Shading around support vertices, the separation lines and the
  snapped corners is unverified on screen.
- **Cost.** About 25 % more build time on a dense 697-stem scene (161 vs 128 ms). Not profiled in the browser.
- **Unchanged from earlier rounds:** skin-to-skin plane step away from the strip; third-rack junctions follow the corridor
  rack; oblique road crossings removed by bounds (`aabb`); D-5a / D-5b owner ratification outstanding; Edge's UC-23 driver not
  run.
- I wrote this repair myself, so it needs a non-author review.
