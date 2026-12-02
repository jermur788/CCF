# IMPLEMENTATION HANDOFF — Angled 2.5D Stand View: realistic woodland assets V3

**Status: IMPLEMENTED.** The gates listed below were actually run. Not REVIEWED, VERIFIED, INTEGRATED or ACCEPTED.
One legacy procedural-specific assertion fails by design (E07 `deadwoodBranches >= 1`, see Gate 7b). The mixed-stand
mid-zoom frame time regresses against R2 (see Performance).

## Identity

| Item | Value |
|---|---|
| Task / decision / attempt | `Multi2D-View25D-RealisticAssetsV3` / `ord-v25d-v3-20261202-01` / `att-v25d-v3-A1` |
| Base SHA | `a1f7f7961e8762fd5bf80fb1498359192d1c5f3a` (`feat/multi-2d-threejs-25d-assets-v2`) |
| Implementation commit | `7bcadaba` (code, tests, asset artifacts); this handoff is the following docs-only commit on the same branch |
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
  * geometry.js grows from 86,798 to 3,479,360 bytes; final file SHA-256 `7cd3013e98b73d470eb77cea3673bdb6d33f65ca74f5118205208054d6b4ab64`.
  * Measured transfer on first 2.5D switch: 3,479,660 bytes. Fresh 2D sessions load none of it.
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
  * Hysteresis: LOD0 from 280 px (kept until below 240 px); LOD1 from 110 px (kept until below 90 px).
  * Budgets: at most 48 trees at LOD0 and 64 at LOD1. Off-screen trees use LOD2.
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
| 4 | File fence vs base | staged, unstaged, untracked and committed paths vs `a1f7f796` (script in evidence notes) | **PASS** (12 paths, all in the 3 allowed roots); LF-only, no BOM |
| 5 | Vendor hashes | `git hash-object` vs base blobs for `view25d/vendor/*` | **PASS** byte-identical |
| 5b | Payload reproducibility | `pack-assets.py --zip … --check` | **PASS** (block, provenance output and retained manifest identical) |
| 6 | Node unit tests | `node tests/view25d-assets/test-asset-geometry.mjs`; `node tests/view25d-assets/test-asset-log-orientation.mjs` | **PASS** 35 and 7 assertions |
| 6b | Legacy unit tests, unchanged | `node tests/view25d-slice/test-species-geometry.mjs`; `node tests/view25d-slice/test-log-orientation.mjs` | **PASS** 31 assertions; 8 bearings + 5 non-finite + slope |
| 7 | Asset browser suite, 1920×1080 and 1280×720, flat + `CCF_TEST_SYNTHETIC_SLOPE` | `PERF_GPU_MODES="swiftshader d3d12" R2_P1_ROOT=… tests/view25d-assets/run-view25d-assets-linux.sh <evidence>` → `drive-view25d-assets.mjs` V01–V16 | **PASS** 16/16 at 1920×1080, 15/15 at 1280×720 (no screenshots at 720) |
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
  translation layer. It is not native Windows Chrome. Headless Chromium only gets SwiftShader or llvmpipe.

Synced frame time = `benchmarkFrames(30)`: render plus a 1-pixel `readPixels`. Medians are shown; p90 in parentheses.

| Fixture / view | Backend | R2 (a1f7f796) | V3 |
|---|---|---|---|
| 0.64 ha pure Sitka, 538 visible, fit | D3D12 UHD 630 | 16.9 ms (21.3); 11 calls; 255,760 tris | **13.6 ms (15.5)**; 13 calls; 191,284 tris; LOD [0,0,538] |
| same, zoom 3.8 | D3D12 | 15.2 ms (17.3) | 15.6 ms (18.7); LOD [0,0,538] |
| mixed recipe, 125 visible, fit | D3D12 | 13.1 ms (15.1); 19 calls; 145,146 tris | 16.4 ms (24.9); 25 calls; 51,558 tris |
| same, zoom 3.8 | D3D12 | 22.6 ms (26.3) | **42.6 ms (49.4)**; 52 calls; 115,274 tris; LOD [0,64,61] — regression |
| 0.64 ha pure Sitka, fit | SwiftShader | 254.7 ms | 219.3 ms |
| same, zoom 3.8 | SwiftShader | 372.5 ms | 454.5 ms |
| mixed recipe, fit | SwiftShader | 181.0 ms | 157.6 ms |
| same, zoom 3.8 | SwiftShader | 360.6 ms | **911.8 ms** — regression |

Other measurements:
* Raycast median 0.1–0.5 ms, max ≤ 3.3 ms, both builds.
* WebGL errors: 0.
* Payload decode ~16 ms. Textures ready 0.24–0.82 s after mount. Switch-to-assets 1.5–5.4 s on SwiftShader (shader compiles).
* GPU resources per mount are constant across 4 switch cycles: pure stand 17 geometries / 6 textures (R2: 11/2);
  mixed stand 37–64 geometries / 12 textures (R2: 19/2).
* Run-to-run variance on this shared machine is noticeable: the same V3 mixed zoom measured 31–44 ms on D3D12 across runs.

Tuning done: foliage `receiveShadow` off (D3D12 mixed fit 13.9 → 9.7 ms, zoom 39 → 32 ms in an A/B), stricter LOD
thresholds and budgets. A forced-LOD sweep at the mixed zoom view (D3D12) gave LOD2 16–18 ms, LOD1 28 ms, LOD0 43–52 ms.
The remaining cost is alpha-tested foliage-card fill, not triangles. Remaining levers, not applied:
* a lower `lod1Budget` or a higher `lod1EnterPx` in `ASSET_LOD_RULES` (one-line tunables; trades away mid-zoom detail);
* front-to-back instance sorting.

The 60 FPS target is not claimed.

## Visual captures (genuine 1920×1080 browser screenshots, real UI, SwiftShader)

Recipe: seed 20261202, 60 × 48 m, three racks, age 40, 650 stems/ha, 20 % oak / 20 % beech, standing deadwood on.
The deadwood shot follows the real Year-12 sequence: 12 × Advance, Mark Crop Tree, 5 competitors through Add to plan →
Approve → Execute. The framing searches use real raycast visibility, carried over from R2.

| File | SHA-256 | LOD counts |
|---|---|---|
| `mixed-sitka-oak-beech-overview-1920x1080.png` | `b5df5f9e0bc56bde7e1b8db186656c0477bc0d585113020a1bfd146720861ec8` | mostly LOD2 |
| `sitka-spruce-closeup-1920x1080.png` | `50ad7278b3c613f7671141a23b0590bfd7c4b4fefd4638afe09930f158647eb6` | LOD0/1 near the centre |
| `oak-and-beech-closeup-1920x1080.png` | `9d4842418bfb4a864d0bda45444e126fc9098fe2aade46571eabd3d89e4da348` | mixed LOD |
| `stumps-deadwood-and-crop-ring-1920x1080.png` | `b8c9744546d308d4fe558b0e9fb4d2a112c3487702036a2fc70c8788c0439b30` | Year 12, after Execute |

Honest assessment:
* Polygonality is clearly reduced. The trees read as textured, branching crowns with visible tapered trunks, bark, shadows
  and a natural litter/moss floor. There are no rectangular alpha artefacts or dark card fringes.
* The three species are distinguishable mainly by tone and foliage texture: Sitka blue-green, oak darker olive, beech
  brighter. In a closed canopy seen from above, oak vs beech architecture is hard to read.
* Sitka boughs read as dense needle cards rather than distinctly layered whorls.
* Stumps, the crop halo and ring, and the snags are readable. Fallen logs are thin at the framing zoom.
* This is stylised procedural art, **not photorealism**.

## Limitations and deferred work

* Legacy E07 `deadwoodBranches >= 1`: procedural branch stubs are not added on top of asset snags/logs, which model their
  own branches. To make the legacy check pass, the coordinator must either accept it as procedural-specific or authorise
  re-adding the procedural stubs (that would double the branches).
* The mixed-stand mid-zoom frame-time regression is described under Performance.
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
| Fence result | PASS: 12 changed paths, all in the 3 allowed roots; vendor byte-identical; LF-only |
| External evidence | `/home/jer/.ccf-orch/evidence/view25d-realistic-assets-v3/` (logs, telemetry, perf JSON, legacy/, PNGs) |
| R2 baseline build | `git archive a1f7f796` → `/home/jer/.ccf-orch/staging/r2-base-a1f7f796/` (outside the repo) |

## Final worktree cleanliness

After the docs commit, `git status --porcelain` is empty. Git-ignored build outputs only: `.p0ref/`, `src/*/bin`, `src/*/obj`.
No temporary scripts are in the repository; scratch scripts live in `C:\Users\hp\AppData\Local\Temp\ccf-v25d-v3\`.
The tokenised server capability URLs are sanitised in all logs (`/s/<capability>/`).
