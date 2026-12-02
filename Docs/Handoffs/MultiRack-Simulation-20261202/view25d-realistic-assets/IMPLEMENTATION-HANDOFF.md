# IMPLEMENTATION HANDOFF — Angled 2.5D Stand View: realistic woodland assets V3

**Status: IMPLEMENTED, REVIEWED — independent delta re-review APPROVED on `91ea9a59` (0 blocking, 0 major, 1 minor).**
The gates listed below were actually run; nothing beyond them is VERIFIED. Not INTEGRATED and not ACCEPTED.
The one minor finding (N1: stale size/LOD numbers in this handoff) is corrected in this docs-only commit. No code
changed, so the approved code tree is still exactly `91ea9a59`.

* Legacy E07 `deadwoodBranches >= 1` is procedural-specific and is **superseded, not weakened**. It still fails, at both
  viewports, by design; its asset-derived equivalent is unit section 7b + driver V12b (see "Repair round 1").
* The mixed-stand mid-zoom frame-time regression against R2 is **reduced but not eliminated** (see Performance).

## Identity

| Item | Value |
|---|---|
| Task / decision / attempt | `Multi2D-View25D-RealisticAssetsV3` / `ord-v25d-v3-20261202-01` / `att-v25d-v3-A1` |
| Base SHA | `a1f7f7961e8762fd5bf80fb1498359192d1c5f3a` (`feat/multi-2d-threejs-25d-assets-v2`) |
| Implementation commit | `7bcadaba` (code, tests, asset artifacts) |
| Repair round 1 commits | `178dd616` (F2 LOD retune), `dfdb67ed` (M1 packer guards), `27a9b5e3` (F1 E07 equivalent + M2 deadwood framing); this handoff update is the following docs-only commit |
| Branch | `feat/multi-2d-threejs-25d-realistic-assets-v3` — https://github.com/jermur788/CCF/tree/feat/multi-2d-threejs-25d-realistic-assets-v3 |
| Implementation commit URL | https://github.com/jermur788/CCF/commit/7bcadaba |
| Builder | Claude Opus 5.5 (`claude-opus-5-5`), Claude Code harness inside T3 Code, delegated by the coordinator thread `28d4d924-9f36-459a-a762-7f4c184d3f84`. Own thread/run id: `UNKNOWN`. Commit author name "Claude Opus 5.5 (builder)": the repository's configured `user.name` belongs to the orchestrator, so it was overridden per commit. |
| Coordinator | DeepSeek V4.1 Flash (read-only on production source) |

## Worktrees

* The harness worktree `C:\Users\hp\.t3\worktrees\CCF-HP\t3-216f2b8e-6baf70cd0148c1ad` was **not used and not modified**.
  Its `.git` points at a `//wsl.localhost/...` gitdir: Windows git refuses it (dubious ownership) and WSL git cannot
  resolve it. In `git worktree list` it shows as `cbf3a618 [t3/216f2b8e] prunable`.
* All work happened in a WSL-native worktree created from the exact base SHA, as the packet allows:
  `/home/jer/ccf-worktrees/multi-2d-view25d-realistic-assets-v3`.
* Preflight (read-only): `git show origin/main:Docs/Project/coordination/active-tasks.md | grep -i -E 'view25d|realistic-assets'`
  returned nothing. The base-lane worktree `CCF-Multi-2D-ThreeJs25D-Assets-D091-20261202` was clean at `a1f7f796`.

## Repair round 1 (review of `287b1075`: 0 blocking, 2 major, 2 minor)

| Item | Resolution |
|---|---|
| **F2** mid-zoom regression | `ASSET_LOD_RULES`: LOD1 enter/exit 110/90 → **160/132 px**, `lod1Budget` 64 → **28**. When a budget is exceeded, trees are demoted by priority = projected size × (1 − 0.6 × normalised distance from the viewport centre), with a ×1.15 bonus for trees already at that detail; ties break by index. This is deterministic. No per-frame instance sorting was added, and pointer movement still never rewrites instance data (V08 re-bucket count unchanged). Preserved: overview all-LOD2 (screenshot byte-identical to before), close-ups promote (Sitka close-up LOD0/1 present, oak+beech LOD1), 1280×720 zoom 7.45 promotes to LOD1 [0,28,97], hysteresis unit test. **Target (D3D12 mixed mid-zoom ≤ 25–28 ms) not reliably reached:** 34.3 ms in the matched run (27.4 and 35.8 ms in two same-build probes) vs R2 18.3 ms. See Performance for the trade-off. |
| **F1** E07 equivalent | `test-asset-geometry.mjs` §7b asserts three things. (1) The headline snag and fallen-log bark primitives extend beyond the stem/butt radius: snag 1.34 m vs stem r 0.18 m; log 0.61 m vs butt r 0.21 m. So the model carries its own branch geometry. (2) Asset snags add 0 procedural stubs. (3) A fallback-species (Scots pine) snag still emits procedural `deadwoodBranches >= 1` (5). Driver **V12b** asserts, after Execute: halos ≥ 1, assetSnags ≥ 1, assetLogs ≥ 1, assetStumps ≥ compIds, deadwoodBranches === 0, webglErrors 0, and that live `stump-fresh:*`, `snag:*` and `fallen-log:*` meshes are present. It passes at both viewports. Legacy E07 is left unedited and recorded as procedural-specific. |
| **M1** packer guards | The deadwood loop now has the manifest triangle check. `--check` compares every provenance section (output, source, embeddedModels, embeddedTextures, materialMapping, notEmbedded, glbImagesMatchTexturePngs, unusedTextures, command, generator) and ignores only `python`/`zlib`. PASS. The block is unchanged: 3,359,718 bytes, `a6cc013c…`. |
| **M2** deadwood over-claim | The previous capture had `snagPoints: 0` for snag MA-A-0048, so the earlier "snags are readable" wording was wrong. The framing now tries up to three snags within 14 m, samples lower stem points (12/25/40/55 %) and penalises hidden-snag frames. New capture: snag **MA-A-0043 4/4 points unoccluded**, log 5/5, stumps 5, ground ring 6/6, canopy halo in frame. |

## Changed files (all inside the fence)

```
M Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js
M Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js          (runtime + generated payload block)
A Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/{pack-assets.py, provenance.json, asset-manifest.json, README.md}
A Tools/MultiRackSitkaP1Lab/tests/view25d-assets/{test-asset-geometry.mjs, test-asset-log-orientation.mjs,
                                                 drive-view25d-assets.mjs, perf-view25d-assets.mjs, run-view25d-assets-linux.sh}
A Docs/Handoffs/MultiRack-Simulation-20261202/view25d-realistic-assets/IMPLEMENTATION-HANDOFF.md
```

These were not touched: `multi.html`, `multi.css`, `main.js`, `panels/`, `tutorial/`, `renderer-svg.js`, `contract.js`,
Core, wwwroot, csproj, `MultiRoutes.cs`, `tests/view25d-slice/`, `build/`, Unity folders, `Docs/Project/`, fixtures.
`view25d/vendor/*` (Three.js 0.180.0) is byte-identical to base:

| SHA-256 | file |
|---|---|
| `bfe119ea4fd413f5f7ca3fcd63adb0c4a073ed39daa2fe7d3e6b769e21272601` | vendor/LICENSE.txt |
| `6c860c6b342200f8aef65493319c12bfb2d652107355b1d25eb2154371128391` | vendor/OrbitControls.js |
| `4591ecc04603f2347aeea9565ff21b16f3f38ed265256ac371fdb27be0ba28b4` | vendor/provenance.json |
| `61ba0df005b05991361d040d8ff670e1aadfd0ce7aeebd1fdb0725957a8957de` | vendor/three.core.min.js |
| `e2b5ee6bccd38fd6d8a2428546b83c5f2426d84b152ef82be8055556e3b40eb6` | vendor/three.module.min.js |

## Asset archive and generated payload

* Archive `/mnt/c/Users/hp/Downloads/CCF_Woodland_Asset_Pack_V2.zip`: 83,371,440 bytes, SHA-256
  `652f108c6744117670db1ba4ee777e93a5e6a36103559561738c1aa0c80a1e24`. `testzip` was clean.
* Manifest SHA-256 `e755ea9e494674a555377bcef1c80d7e714c2f8f2d186682a645faac1cdf2b9c`. All 69 per-file hashes match.
  Inventory: 51 GLB and 18 texture PNG (plus 4 reference and 3 preview PNGs). Every GLB node transform is identity and no
  extensions are used. The images embedded in the GLBs are byte-identical to `textures/*.png`.
* Staged outside the repository: `/home/jer/.ccf-orch/staging/ccf-woodland-v2/assets/{models,textures}` (pack layout)
  and `/home/jer/.ccf-orch/staging/ccf-woodland-v2-extract/`.
* Generated block in geometry.js: **3,359,718 bytes**, SHA-256 `a6cc013cd73d69545c36d3a3c3ade6278a2940203a1cc798d6cec3d4d66384b0`.
  * Binary blob: 1,305,348 bytes before base64. De-duplication removed 616,125 bytes over 139 views.
  * Embedded textures: 1,169,956 PNG bytes, 1,560,190 bytes as base64 `data:` URIs.
  * geometry.js grows from 86,798 to 3,480,110 bytes; final file SHA-256 `3df4650396ac1e13c90ff0165fc99a65e91d7458eff376c83a3c1d8acad2cf91`.
  * That module body is what the browser fetches on the first 2.5D switch: it is the registered route itself, with no
    separate asset request. Fresh 2D sessions load none of it.
* Embedded content:
  * 27 living-tree models: 3 species × `mature`/`dominant`/`suppressed` × LOD 0/1/2.
  * 9 deadwood models: `stump-fresh`, `snag`, `fallen-log` per species.
  * 11 textures:
    * bark colour: 256 px, sRGB;
    * bark normal: 128 px, linear;
    * foliage cut-out: 512 px, edge-dilated;
    * `cut-end`: 128 px;
    * `forest-floor`: seamless 512 px composite of needle litter, moss, leaf litter and exposed soil.
* Per-model vertex/triangle counts, material mapping and texture hashes are in `view25d/assets/provenance.json`.

### Regeneration

```bash
python3 -I Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-assets.py --zip <CCF_Woodland_Asset_Pack_V2.zip>
python3 -I Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-assets.py --zip <...> --check   # exit 0 = reproducible
```

The script uses the Python standard library only, and needs no runtime dependency. Output bytes depend on the zlib
version recorded in provenance.json (Python 3, zlib 1.3).

## What the renderer does now

* **Living Sitka spruce, sessile oak and European beech** are drawn from the asset `Trunk` and `Crown` primitives.
  * Trunk and crown are scaled independently from authoritative H, D, R and B:
    `trunk = [D/d, H/h, D/d]`, `sy = (H-B)/(h-b)`, `crown = [R/r, sy, R/r]`, lifted by `B - b*sy`.
  * The existing missing-field fallbacks and the crown-base clamp are unchanged.
  * The variant (mature/dominant/suppressed) is chosen as `visualHash(treeId) % 3`. This is a display-only art label,
    never an ecological class.
  * Yaw and tint are unchanged. The PendingFell/ApprovedFell crown tints still apply to the foliage.
* **Batching.** One `InstancedMesh` per species/variant/LOD/primitive, with shared geometry, materials and textures.
  Each batch's capacity covers every tree of its species/variant, so an LOD change only rewrites instance data.
* **LOD.** Chosen from the projected crown diameter in pixels (orthographic camera, so zoom × radius, not distance).
  * Hysteresis: LOD0 from 280 px (kept until below 240 px); LOD1 from 160 px (kept until below 132 px).
  * Budgets: at most 48 trees at LOD0 and 28 at LOD1. When a budget is exceeded, trees are demoted by projected size
    weighted towards the viewport centre (×1.15 for trees already at that detail; index breaks ties). Off-screen trees use LOD2.
  * The evaluation runs per draw and costs O(n). Instance data is rewritten only when an assignment changes.
  * A changed assignment refreshes the shadow map once.
* **Materials.**
  * Bark: Lambert with an sRGB map and a linear normal map (scale 0.7 from the GLB).
  * Foliage: Lambert with alpha cut-out (`alphaTest 0.45`, `transparent:false`, `depthWrite:true`, DoubleSide).
    It casts shadows but does not receive them; this was measured, see Performance.
  * The converted foliage alpha has hard edges, so coverage is identical anywhere in 0.35–0.50 (provenance.json).
    Transparent texels are colour-dilated, so there are no dark fringes.
* **Ground.** The supplied forest-floor composite is applied to the existing ground, rack-divider and elevation geometry
  through the existing UVs. The procedural canvas floor is created only while the asset textures are still decoding.
* **Deadwood** (headline species):
  * Fresh-stump asset, with the existing stump footprint and height.
  * Snag asset, with authoritative DBH at the asset's 1.3 m ring and the existing snag-height convention. The existing
    decay stage is applied as a shade step.
  * Fallen-log asset, with the bearing/slope contract unchanged: yaw `(90-B)·π/180`, non-finite bearing → 0, local +X
    tip, midpoint origin, 6 m reference length, slope quaternion, rest offset = butt radius × 0.92.
  * Fallback species keep the procedural deadwood and its branch stubs. The snag and log assets model their own branches.
* **Picking.**
  * The existing procedural crowns and trunks stay in the scene as **invisible pick proxies** with the same transforms
    and tree-ID/area-ID lookup, so picking and occlusion work as before.
  * Asset tree batches (the foliage cards) are never pickable.
  * Asset stumps and snags are solid and pickable, like the procedural ones they replace.
  * Unchanged: the 5 px drag threshold, the intent routing, and ground/slope picking.
* **Fallbacks.** Scots pine, Downy birch, Common alder and unknown species keep the procedural render path.
  Planted saplings keep the existing markers.
* **Lifecycle.**
  * Payload buffers are decoded once per page (about 16 ms). Textures decode asynchronously from `data:` URIs through `Image`.
  * Asset readiness is part of the scene-cache key. A mount-generation guard stops a late decode from rebuilding a
    destroyed or remounted scene, and the asset-ready rebuild always uses the latest `MapFrame`.
  * Scene dispose releases its instance batches. Shared asset resources are disposed exactly once (idempotent).
  * On re-mount, the cached images make assets ready synchronously.
  * The context-loss fallback is unchanged.
  * Diagnostics report the asset payload, models, textures and live LOD distribution. The procedural catalog is labelled
    as "fallback species render path + invisible raycast proxies".
* **Unchanged contracts.** All nine MapRenderer methods; frozen MapFrame input and neutral MapIntent output; no
  store/api imports, no RNG and no state mutation (checked against a deep-frozen frame and a byte-identical store digest).

## Gates

Toolchain: WSL Ubuntu, .NET SDK 8.0.134, native node v26.14.0, Chrome for Testing 159.0.8154.6
(Playwright `chromium-1255`). Evidence directory: `/home/jer/.ccf-orch/evidence/view25d-realistic-assets-v3/`.

| # | Gate | Command | Result |
|---|---|---|---|
| 0 | P0 Core reference | `build/build-p0-core-ref.sh` produced `bcbdbf05…`, which does not match the csproj pin `9a99f781…`. The pinned DLL was copied read-only from the base-lane worktree's git-ignored `.p0ref/` (every worktree on this machine uses it). The csproj re-verifies the hash. | prerequisite only |
| 1 | Clean Debug build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` (bin/obj removed first) | **PASS** 0 warnings, 0 errors |
| 2 | Clean Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** 0 warnings, 0 errors |
| 3 | Module graph | `node build/2d-gate/module-graph.mjs` | **PASS** (31 modules, acyclic) |
| 4 | File fence vs base | staged, unstaged, untracked and committed paths vs `a1f7f796` (incl. repair commits) | **PASS** (12 paths, all in the 3 allowed roots); LF-only, no BOM |
| 5 | Vendor hashes | `git hash-object` vs base blobs for `view25d/vendor/*` | **PASS** byte-identical |
| 5b | Payload reproducibility | `pack-assets.py --zip … --check` | **PASS** with the M1 full-provenance comparison; block 3,359,718 bytes, `a6cc013c…` (unchanged) |
| 6 | Node unit tests | `node tests/view25d-assets/test-asset-geometry.mjs`; `node tests/view25d-assets/test-asset-log-orientation.mjs` | **PASS** 38 (was 35) and 7 assertions |
| 6b | Legacy unit tests, unchanged | `node tests/view25d-slice/test-species-geometry.mjs`; `node tests/view25d-slice/test-log-orientation.mjs` | **PASS** 31 assertions; 8 bearings + 5 non-finite + slope |
| 7 | Asset browser suite, 1920×1080 and 1280×720, flat + `CCF_TEST_SYNTHETIC_SLOPE` | `PERF_GPU_MODES="swiftshader d3d12" R2_P1_ROOT=… tests/view25d-assets/run-view25d-assets-linux.sh <evidence>` → `drive-view25d-assets.mjs` V01–V16 + V12b | **PASS** 17/17 at 1920×1080, 16/16 at 1280×720 (no screenshots at 720) |
| 7b | Legacy driver `tests/view25d-slice/drive-view25d-slice.mjs`, **unchanged**, same runner (Chromium via an `EDGE` wrapper), both viewports | as above | **FAIL** — 1 check per viewport: E07 sub-condition `deadwoodBranches >= 1` (0, by design: procedural stub count). All other A/B/C/D/E/Z checks PASS (A01–A16, B01–B03, C01, D01, E01–E06, E08, E09, Z01). |
| 8 | Servers | Z01/Z02 for the flat, slope and r2 servers | **PASS** (clean SIGINT, empty stderr) |
| 9 | Large-stand perf + disposal | `perf-view25d-assets.mjs` (via runner) for V3 and R2 on SwiftShader and D3D12 | run; numbers below |

The asset suite V01–V16 covers:
* fresh 2D: zero view25d/geometry.js/Three.js requests and no canvas;
* all three species drawn from asset geometry: 125/125 visible living trees;
* 11/11 textures decoded, and the payload archive hash checked in-page;
* per-species bark/foliage materials, and 12 invisible proxies;
* asset instances at the authoritative xm/elevation/−zm (max 1.9e-6 m) with authoritative height/DBH;
* real clicks on a Sitka, an oak and a beech crown select the matching tree;
* a 48-point pick grid identical with every tree forced to LOD0, LOD1 and LOD2;
* projected-size LOD in use, and no re-bucketing on redraws without camera change;
* raycast < 50 ms;
* no mutation of authoritative state;
* Year 1–12 growth and mortality on the asset path with constant textures and bounded geometry
  (tallest tree 26.4 → 29.8 m, 21 snags and 9 logs from assets);
* Crop Tree halo → pending amber dashed (10) → approved pale-blue solid (13) → Execute turns 5 competitors into asset stumps;
* four 1920×1080 screenshots;
* 4 view-switch cycles with identical GPU resources per mount (34 geometries / 12 textures);
* the slope server's asset trees on their authoritative elevations (min 10.46 m);
* gl.getError 0, 0 console errors, 0 CSP issues, 0 external requests, 0 404s.

**Not run, per the packet:** `selftest.sh`, broad Core/save suites, Unity, Windows builds, the legacy Edge runner.

## Performance (same machine, same Chromium binary and flags, 1920×1080, same fixtures and method)

GPU backends identified via `WEBGL_debug_renderer_info`:
* **SwiftShader:** `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)`. Software; headless.
* **Integrated GPU:** `ANGLE (Microsoft Corporation, D3D12 (Intel(R) UHD Graphics 630), OpenGL 4.1)`.
  This is headful Chromium on WSLg X11, ANGLE→GL over Mesa's d3d12 Gallium driver: the real Intel UHD 630 through a WSL
  translation layer. It is not native Windows Chrome.

Synced frame time = `benchmarkFrames(30)`: render plus a 1-pixel `readPixels`, after 3 warm-up frames.
Cells show median / p90 / max ms; draw calls; triangles; LOD [0,1,2].

* "R2" and "V3 repaired" come from the same matched run (`perf-*.json` in the evidence directory).
* "V3 prev" (287b1075) comes from the previous matched run (`prev-287b1075/perf-V3-*.json`).
* The R2 cells of that previous run were 16.9 / 15.2 / 13.1 / 22.6 ms (D3D12) and 254.7 / 372.5 / 181.0 / 360.6 ms
  (SwiftShader) for the same four rows.

### D3D12 Intel UHD 630

| Fixture / view | R2 (a1f7f796) | V3 prev (287b1075) | V3 repaired |
|---|---|---|---|
| 0.64 ha pure Sitka (538 visible), fit | 13.4 / 14.6 / 17.9; 11; 255,760 | 13.6 / 15.5 / 15.6; 13; 191,284; [0,0,538] | 17.9 / 20.3 / 28.3; 13; 191,284; [0,0,538] |
| same, zoom 3.815 | 16.3 / 16.6 / 17.4; 11; 255,760 | 15.6 / 18.7 / 19.5; 13; 191,284; [0,0,538] | 15.0 / 15.6 / 16.3; 13; 191,284; [0,0,538] |
| mixed recipe (125 visible), fit | 11.4 / 12.0 / 22.6; 19; 145,146 | 16.4 / 24.9 / 30.7; 25; 51,558; [0,0,125] | 11.2 / 14.6 / 21.0; 25; 51,558; [0,0,125] |
| same, zoom 3.815 | 18.3 / 18.8 / 19.0; 19; 145,146 | 42.6 / 49.4 / 75.2; 52; 115,274; [0,64,61] | **34.3 / 39.7 / 41.1; 52; 78,690; [0,28,97]** |

### SwiftShader

| Fixture / view | R2 (a1f7f796) | V3 prev (287b1075) | V3 repaired |
|---|---|---|---|
| 0.64 ha pure Sitka, fit | 209.1 / 227.7 / 236.8; 11; 255,760 | 219.3 / 268.2 / 395.3; 13; 191,284; [0,0,538] | 231.9 / 270.2 / 312.9; 13; 191,284; [0,0,538] |
| same, zoom 3.815 | 318.7 / 417.5 / 456.2; 11; 255,760 | 454.5 / 574.9 / 853.8; 13; 191,284; [0,0,538] | 671.0 / 879.3 / 884.9; 13; 191,284; [0,0,538] |
| mixed recipe, fit | 203.8 / 268.0 / 298.7; 19; 145,146 | 157.6 / 189.6 / 237.4; 25; 51,558; [0,0,125] | 216.0 / 276.0 / 348.3; 25; 51,558; [0,0,125] |
| same, zoom 3.815 | 526.0 / 706.4 / 828.4; 19; 145,146 | 911.8 / 982.6 / 1114.1; 52; 115,274; [0,64,61] | **979.4 / 1257.5 / 1412.5; 52; 78,690; [0,28,97]** |

Both builds: raycast median 0.2–0.4 ms; gl.getError 0. Resources per mount are constant over 4 switch cycles
(V3: 13 geometries / 5 textures for the pure stand, 25 / 11 for the mixed stand; R2: 11/2 and 19/2).

**Variance.** The pure-Sitka V3 rows did not change between builds (identical LOD [0,0,538], calls and triangles), yet
they moved by ±30–50 % between runs: for example D3D12 fit 13.6 → 17.9 ms and SwiftShader zoom 454 → 671 ms. Absolute
cells on this shared machine are therefore only indicative.

**Same-session D3D12 sweep at the mixed zoom-3.815 view** (repaired build, `perf-view25d-assets.mjs --lod-sweep 1`):

| Assignment | Median |
|---|---|
| auto [0,28,97] | 27.4 ms |
| all-LOD1 | 23.7 ms |
| all-LOD2 | 15.1 ms |
| all-LOD0 | 37.8 ms |

Three same-build D3D12 samples of the auto case: 35.8, 27.4 and 34.3 ms.

**F2 trade-off (honest).**
* The budget cut LOD1 trees from 64 to 28 and triangles from 115k to 79k, and lowered the median (previous 42.6 ms).
* The auto (mixed-LOD) state still costs more than all-LOD1. With LOD1 and LOD2 both live, every species/variant draws
  two batch sets: 52 draw calls vs ~25. Under this WSL GL→D3D12 translation layer, draw-call overhead dominates more than
  fill does.
* The thresholds cannot remove that without breaking an acceptance case. At zoom 3.8 the crowns project to about
  160–260 px, the same range as the zoom 4.6–6.0 close-up hero trees that must still promote. So a threshold that keeps
  mid-zoom all-LOD2 (about 15 ms, at R2 parity) would also stop the close-ups promoting.
* Achieved: about 27–36 ms vs R2 about 18 ms on D3D12; about 1.9× R2 on SwiftShader.
* Remaining options, not applied (they need an owner decision or broader change):
  * accept LOD2 at close-up zooms;
  * merge variants into fewer batches;
  * profile on native Windows, where per-draw overhead is far lower.

The 60 FPS target is not claimed.

## Visual captures (genuine 1920×1080 browser screenshots, real UI, SwiftShader)

Recipe: seed 20261202, 60 × 48 m, three racks, age 40, 650 stems/ha, 20 % oak / 20 % beech, standing deadwood on.
The deadwood shot follows the real Year-12 sequence: 12 × Advance, Mark Crop Tree, 5 competitors through Add to plan →
Approve → Execute. The framing searches use real raycast visibility, carried over from R2.

| File | SHA-256 | LOD counts |
|---|---|---|
| `mixed-sitka-oak-beech-overview-1920x1080.png` | `b5df5f9e0bc56bde7e1b8db186656c0477bc0d585113020a1bfd146720861ec8` | all LOD2 (byte-identical to the previous capture) |
| `sitka-spruce-closeup-1920x1080.png` | `2ba5ddac8c2371c3e4b89c23c33908e961bfba96497a479a38f7df4d71344f7e` | LOD0/1 near the centre |
| `oak-and-beech-closeup-1920x1080.png` | `cbc398ff57acb76cccd056d2763b4350e2a2674d6b91829ec73caa634ebb0e61` | LOD1 within budget, rest LOD2 |
| `stumps-deadwood-and-crop-ring-1920x1080.png` | `48a0402e09566feddfcca2c3c456d3bcf680d8ea322cb61a1219941ca33c2a4e` | Year 12, after Execute; snag MA-A-0043 4/4 visible |

All four were re-captured after the repair; the previous captures are kept in `prev-287b1075/`.

Honest assessment:
* Polygonality is clearly reduced. The trees read as textured, branching crowns with visible tapered trunks, bark, shadows
  and a natural litter/moss floor. There are no rectangular alpha artefacts or dark card fringes.
* The three species are distinguishable mainly by tone and foliage texture: Sitka blue-green, oak darker olive, beech
  brighter. In a closed canopy seen from above, oak vs beech architecture is hard to read.
* Sitka boughs read as dense needle cards rather than distinctly layered whorls.
* In the deadwood capture, stumps (5/5), the crop halo and ground ring (6/6), fallen-log points (5/5) and snag MA-A-0043
  (4/4 stem points unoccluded per telemetry) are visible. Fallen logs remain thin at the framing zoom.
* This is stylised procedural art, **not photorealism**.

## Limitations and deferred work

* Legacy E07 `deadwoodBranches >= 1` keeps failing at both viewports by design. It is superseded by unit §7b and driver
  V12b (repair round 1); the legacy test is unedited.
* The mixed-stand mid-zoom frame-time regression is reduced but open (F2 trade-off under Performance).
* Deferred, with no existing state to drive them:
  * juvenile assets — planted saplings have a height only;
  * decayed stumps — there is no stump decay signal;
  * fern/bracken/bramble — understorey exists only as overlay cover fractions.
* Fallen-log asset taper (tip radius 0.36 × butt) with the existing rest offset leaves the narrow end slightly above the
  ground.
* The legacy driver's E02/E03 run immediately after mount, before the textures finish decoding. At 1920×1080 it therefore
  observed the procedural path and at 1280×720 the asset path. Both pass. The asset suite explicitly waits for asset readiness.
* D3D12 measurements are WSL-translated. Native Windows/iGPU frame rates are UNKNOWN.

## Orchestration Evidence Appendix V2

| Field | Value |
|---|---|
| Task id | `Multi2D-View25D-RealisticAssetsV3` |
| Decision id | `ord-v25d-v3-20261202-01` |
| Attempt | `att-v25d-v3-A1` |
| Coordinator | DeepSeek V4.1 Flash (thread `28d4d924-9f36-459a-a762-7f4c184d3f84`) |
| Builder | Claude Opus 5.5 `claude-opus-5-5`; run id `UNKNOWN` |
| Base SHA | `a1f7f7961e8762fd5bf80fb1498359192d1c5f3a` |
| Lane / branch | `feat/multi-2d-threejs-25d-realistic-assets-v3` (pushed; no merge, rebase, force-push or PR; no write to main or integration/2d-sim) |
| Worktree | `/home/jer/ccf-worktrees/multi-2d-view25d-realistic-assets-v3` (harness worktree untouched) |
| Fence result | PASS: 12 changed paths, all in the 3 allowed roots; vendor byte-identical; LF-only (re-checked after repair round 1) |
| Repair round | 1: F2/F1/M1/M2 from the independent review of `287b1075` |
| Independent review 1 | `287b1075` → **NEEDS CHANGES** (0 blocking / 2 major / 2 minor); reviewer `antigravity_2 / gemini-4-neon`, fresh read-only thread |
| Independent review 2 (delta) | `91ea9a59` → **APPROVED** (0 blocking / 0 major / 1 minor = N1, corrected here); same reviewer route, fresh read-only thread |
| Final code SHA | `91ea9a5956a5de3c046fa19f0ddaafe1dd1c9831`; this handoff update is docs-only on top of it |
| External evidence | `/home/jer/.ccf-orch/evidence/view25d-realistic-assets-v3/` (logs, telemetry, perf JSON, legacy/, PNGs) |
| R2 baseline build | `git archive a1f7f796` → `/home/jer/.ccf-orch/staging/r2-base-a1f7f796/` (outside the repo) |

## Final worktree cleanliness

After the docs commit, `git status --porcelain` is empty. Git-ignored build outputs only: `.p0ref/`, `src/*/bin`, `src/*/obj`.
No temporary scripts are in the repository; scratch scripts live in `C:\Users\hp\AppData\Local\Temp\ccf-v25d-v3\`.
The tokenised server capability URLs are sanitised in all logs (`/s/<capability>/`).
