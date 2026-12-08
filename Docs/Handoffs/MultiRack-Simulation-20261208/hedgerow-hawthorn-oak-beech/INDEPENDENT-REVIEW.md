# Independent Review: MULTI-2D-HEDGEROW-HAWTHORN-OAK-BEECH-V1

| Item | Value |
|---|---|
| Candidate | `feat/multi-2d-hedgerow-hawthorn-oak-beech-v1` at `04e7ec1fdf994641f78274bd4e9f82d68ab51205` (confirmed equal to `origin/feat/...` after `git fetch --prune`) |
| Base | `6119fd1ba7d38b3d3e314a00db7df94a06792efb` (merge-base of candidate and `origin/integration/2d-sim`) |
| Protected `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360`, unchanged |
| Reviewer | Anthropic Claude Opus 5.5 (`claude-opus-5-5`), a different model family from the builder (Gemini/Neon); fresh context; did not author any of the reviewed code |
| Date | 2026-12-08 |
| Review branch | `review/multi-2d-hedgerow-hawthorn-oak-beech-v1` (this document is the only commit) |
| Unity | Not applicable. This is a browser/Node lab; Unity was not run |

`origin/integration/2d-sim` has moved to `b2c487e2` since the base (multi-cycle skip: Core/MultiApi/MultiRoutes/api.js/multi.html/time-history.js plus tests). None of those files overlap the candidate, and `git merge-tree --write-tree origin/integration/2d-sim HEAD` merges cleanly. I did not run the gates on that merge result.

## 1. Scope inspected

- `git diff --name-status 6119fd1..04e7ec1f` lists 9 files, all inside the fence:
  - `Docs/Handoffs/MultiRack-Simulation-20261208/hedgerow-hawthorn-oak-beech/IMPLEMENTATION-HANDOFF.md` (A)
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js` (M), `surround.js` (M), `geometry.js` (M), `assets/README.md` (M), `assets/hedgerow-provenance.json` (A), `assets/pack-hedgerow.py` (A)
  - `Tools/MultiRackSitkaP1Lab/tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` (A), `capture-hedgerows.mjs` (A)
- No changes to Core, csproj, MultiRoutes, other `src/Ui/multi` modules, existing tests, Assets, Packages, ProjectSettings or Docs/Project. `git diff --quiet 6119fd1..HEAD -- tests/ ':!tests/view25d-hedgerows'` exits 0.
- Repair commits: `06d42c03` touches only `surround.js` and the new test. `04e7ec1f` touches only the handoff.
- Author/committer on all 4 commits is `CCF Agent <agent@ccf.local>`. No personal name appears in any commit message. The added `/media/jer/...` workshop paths follow the convention already used at base by `pack-deadwood.py`, `deadwood-provenance.json` and `assets/README.md`.
- `git diff --check 6119fd1..HEAD` is clean (exit 0).
- I read the full non-generated diff: `adapter.js`, `surround.js`, the runtime part of `geometry.js` (`createHedgerowPrimitives`, `buildHedgerowTreesLayer`, decoder wiring, dispose wiring), the header and write paths of `pack-hedgerow.py`, the provenance, the new test, the capture driver's I/O, and the handoff.

## 2. Commands run and results

All commands ran from `Tools/MultiRackSitkaP1Lab` in this worktree unless stated otherwise.

| # | Command | Result |
|---|---|---|
| F1 | `cp -p /media/jer/Files/CCF-Integration-2d-sim/.../.p0ref/* .p0ref/` then `sha256sum .p0ref/SitkaLab.Core.dll` | PASS: `9a99f781...1934b3` |
| F2 | `sha256sum <workshop>/exports/SHA256SUMS.txt` and `sha256sum -c` there | PASS: `bc0634ba...ceae4a`, 13/13 OK. The packet's root-level path has no `SHA256SUMS.txt`; the pinned file is `exports/SHA256SUMS.txt` |
| F3 | `git rev-parse origin/main` | PASS: `bdeb6a32...`, unchanged |
| F4 | `stat` of `geometry.js` at base and HEAD | PASS: 29,679,497 to 32,564,457 bytes, +2,884,960, matches the claim |
| B1 | `node tests/view25d-slice/test-surround-layout.mjs` | PASS (150) |
| B2 | `node tests/view25d-slice/test-surround-isolation.mjs` | PASS (40) |
| B3 | `node tests/view25d-slice/test-surround-disposal.mjs` | PASS (24) |
| B4 | `node tests/view25d-slice/test-hedge-entrance.mjs` | PASS (26) |
| B5 | `node tests/view25d-slice/test-realistic-trees.mjs` | PASS (23) |
| B6 | `node tests/view25d-slice/test-workshop-payload.mjs` | PASS (35) |
| B7 | `node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | PASS (34) |
| B8 | `python3 -I -B src/Ui/multi/map/view25d/assets/pack-hedgerow.py --workshop <workshop> --check` | PASS: block reproducible (sha256 `7ae67e8a...`, 2,863,586 B), provenance matches, worktree still clean |
| B9 | All 24 `tests/view25d-slice/test-*.mjs` and both `tests/view25d-assets/test-*.mjs` | 23/24 slice PASS. Failures: `test-workshop-readiness.mjs`, `test-asset-geometry.mjs`, `test-asset-log-orientation.mjs` |
| B10 | Ran the same 3 failing tests on base `6119fd1` (checked out in this worktree, then switched back to `04e7ec1f`) | All 3 fail identically at base, so they predate the candidate. `test-workshop-readiness` fails only because its "no console errors" check catches Node's `MODULE_TYPELESS_PACKAGE_JSON` warning (a `package.json` without `"type"` in the home directory). I confirmed this with a load hook that prints the captured console error, at both base and HEAD |
| C1 | `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` (SDK 8.0.133) | PASS: 0 warnings, 0 errors |
| C2 | `node build/2d-gate/module-graph.mjs` | PASS: 40 modules, acyclic, 1 module script tag |
| D1 | Independent drawn-vertex clearance check (my own script, outside the repo), at HEAD and at pre-repair `3a6e718e` | See section 4. HEAD: 0 trees inside 1.0 m on 10 fixtures, minimum 1.237 m. Pre-repair: 2 trees inside, minimum 0.786 m |
| D2 | Determinism: `deriveSurroundLayout` run twice per fixture, plus a `Math.random`/`Date`/`performance.now` grep over added lines | PASS: identical trees on all 10 fixtures. `Date` appears only in capture-driver timeouts and profile naming |
| E1 | Release `sitkap1-ui.dll` on a scratch copy of `fixtures/derived` under `/tmp` (separate `XDG_DATA_HOME`), then `DISPLAY=:0 node tests/view25d-hedgerows/capture-hedgerows.mjs --url <server>/multi --out /media/jer/Files/CCF/Verification/MultiRack2D-HedgerowHawthornOakBeech-Review-20261208 --angle gl` | PASS: exit 0. Renderer `ANGLE (NVIDIA GeForce GTX 980M, OpenGL 4.5.0)`. 0 console, 0 network and 0 CSP errors. Surround pick `null`. Memory 65 geometries / 21 textures before, 62 / 20 after remount. Server stopped and scratch deleted afterwards |

The driver launches Chromium with the GPU flags in its own source (`--ozone-platform=x11 --use-gl=angle --use-angle=gl --ignore-gpu-blocklist --enable-gpu --no-sandbox`). I read it before running it. It writes only to `--out` and a temporary Chromium profile, which it deletes. It does not touch `forest-save.json` or any repository path.

## 3. Findings

**BLOCKER: none. MAJOR: none.**

**MINOR: none.**

**NIT**

- **N-1: surround diagnostics overcount after the swap.** File: `surround.js`, `buildSurroundLayer` summary (`drawCalls`, `trees`). When the realistic layer mounts, `setBroadleafVisible(false)` hides the 3 stylised broadleaf meshes, but `surround.summary.drawCalls` still counts them. `surround.summary.trees` also still counts trees that the sibling `hedgerowTrees` summary now draws. This affects diagnostics only, not rendering.
- **N-2: one hawthorn texture failure removes the realistic oak and beech too.** File: `geometry.js`, `createHedgerowPrimitives`. If any hawthorn texture fails to decode, the whole realistic layer falls back to stylised trees, including oak and beech whose textures loaded fine. The fallback is clean (no hole, stand unaffected), so this is a design choice. A partial fallback was not required.
- **N-3: LOD depends on distance from the stand, not from the camera.** File: `geometry.js`, `HEDGEROW_LOD_DISTANCE_M` / `buildHedgerowTreesLayer`. Trees more than 80 m from the stand always draw at LOD2 (oak 284 tris, beech about 290–312), even when the camera zooms close to a far copse. This matches the brief ("mid/far LODs on outer hedges") and is invisible at the default and wide views. I did not check close zooms on far trees.
- **N-4: workshop pin path in the packet.** The task packet refers to the workshop `SHA256SUMS.txt` without a subfolder. The pinned file is at `exports/SHA256SUMS.txt`. The handoff is right about the hash, but neither document names the subfolder.

### Observations (not defects in this candidate)

- A thin pale line runs along the stand boundary and the rack lines in the screenshots. It belongs to the stand geometry, which this diff does not touch. The same line is visible in earlier evidence (`view25d-playtest-fixes-combine-20261206/.../c-hedge-entrance-gap-1920x1080.png`). The surround itself draws no survey line or pegs (`entrance.surveyLine === false`, `pegs === false`).
- Stream willows stay stylised (pale blobs in the wide view). They are not hedgerow trees, and keeping them is documented.

## 4. F-REV-01: clearance before and after the repair

**What I measured.** I wrote my own script (`/tmp`, not committed). For each fixture it:

1. builds `deriveSurroundLayout`, `buildSurroundLayer` and `buildHedgerowTreesLayer` from the module under test;
2. takes every instanced mesh and transforms every decoded geometry vertex by its instance matrix, giving the actual drawn LOD1/LOD2 vertices;
3. measures the plan distance of each vertex to the real rack polygons with my own point-in-polygon and edge-distance code, not `distanceOutsideFootprint`.

**Model envelopes.** Decoded maximum plan radius at reference height, LOD1 and LOD2 combined, against the declared `crownEnvelopeM`:

| Model | Decoded max (m) | Declared `crownEnvelopeM` (m) | `sx/2` at ref height (m) | Reference height (m), layout = asset |
|---|---|---|---|---|
| hawthorn-01 | 4.0093 | 4.01 | 3.066 | 6.185 = 6.185 |
| hawthorn-02 | 4.1169 | 4.12 | 3.077 | 6.39 = 6.39 |
| oak | 6.8609 | 6.87 | 4.700 | 20 = 20 |
| beech-01 | 4.9738 | 4.98 | 4.100 | 23 = 23 |
| beech-02 | 5.1821 | 5.19 | 4.100 | 23 = 23 |
| beech-03 | 5.2180 | 5.22 | 4.100 | 23 = 23 |

Every declared envelope is at or above the decoded maximum. `sx/2` equals the manifest crown radius (`refCrownWidthM/2`), and the runtime scale `h/reference.heightM` uses the same reference heights as the layout.

**Drawn-vertex clearance per fixture.**

| Fixture | Trees (H / O / B) | Pre-repair `3a6e718e`: min (m), trees < 1.0 m | HEAD `04e7ec1f`: min (m), trees < 1.0 m |
|---|---|---|---|
| Two 40×40 m racks + entrance | 278 (126 / 87 / 65) | 1.240, 0 | 1.596, 0 |
| Two 40×40 m racks, no entrance | 278 | 1.240, 0 | 1.596, 0 |
| Single 40×40 m | 273 | 1.121, 0 | 1.436, 0 |
| Pentagon | 276 | 1.350, 0 | 1.494, 0 |
| 16×80 m lanes + entrance | 272 | 1.188, 0 | 1.237, 0 |
| Three 20×48 m lanes | 269 | **0.786, 1 (oak LOD1)** | 1.337, 0 |
| Irregular stand | 270 | **0.862, 1 (oak LOD1)** | 1.388, 0 |
| Rotated quad | 271 | 1.242, 0 | 1.358, 0 |
| Two separated stands | 269 | 1.159, 0 | 1.454, 0 |
| Triangle | 265 | 1.169, 0 | 1.394, 0 |
| **Overall** | | **0.786 m, 2 violating trees** | **1.237 m, 0 violating trees** |

**Conclusion.** The pre-repair defect was real. Under the conservative envelope rule the brief requires, oak standards reached into the band, and at the exact-vertex level two oak crowns actually crossed 1.0 m on my fixtures. The repair fixes it: placement and the final filter both use `max(sx·0.5, crownEnvelopeM·h/refHeightM)` plus a 0.15 m margin, and `placeStandard` pushes trees out along the edge normal with a deterministic shrink-or-skip fallback.

Two more checks on the entrance fixtures: no non-willow crown envelope overlaps the access-road corridor within 12 m of the stand, and the entrance stays clear (`clearWidthM` 4.632, `stemsInside` 0).

## 5. Requirement-by-requirement assessment

1. **Realistic models replace the stylised hedgerow trees: MET.**
   - Both Hawthorn Pass 2 seeds at LOD1 and LOD2 are decoded from SHA-pinned GLBs, and the provenance agrees.
   - Oak and beech reuse the exact `BufferGeometry` and `Texture` objects from TREES. The test asserts this and the mounted group reaches only 9 textures.
   - Heights are fixed mature values: hawthorn 5.7–6.8 m, oak 15–18 m, beech 16.5–19.5 m.
   - The stylised broadleaf meshes are hidden once the realistic layer is drawn. The screenshots show realistic gnarled hawthorn plus oak and beech crowns.
2. **Hawthorn backbone, determinism, no simulation: MET.**
   - Hawthorn is the clear majority of perimeter standards (pattern 6/8) and of field-edge hedge trees (66%). Oak and beech dominate only the solitary field trees and valley copses.
   - Placement uses the seeded `mulberry32(3100)` and `hash2`, and yaw and height come from seeded draws. No `Math.random` or `Date` in runtime code. Layouts are identical across runs.
   - Tree records carry only presentation fields. Every object is non-pickable with `raycast` a no-op, and `simulatedTrees` is 0. Picking still targets only `currentBuild.pickableTreeMeshes`.
3. **Entrance, no survey lines, mist: MET.**
   - The entrance gap is preserved (`test-hedge-entrance` passes; 0 stems inside; no crown overhang).
   - The surround has no survey line or pegs. The pale stand outline predates this change (see Observations).
   - The hedgerow materials use the same mist colour (`#d6d8cb`), range (0.3 / 25 / 150 / 330) and footprint box as the surround, and the wide view fades smoothly.
4. **Performance and bundle: MET.**
   - Shared materials: 6 in total (bark and foliage for each of 3 species). Drawing is instanced in 33 draw calls for 270 trees and 194,556 triangles. LOD2 is used beyond 80 m.
   - My GPU run (1920×1080): combined median 4.6 ms, p95 6.8 ms. Default fit 6.3 / 7.3 ms, wide 2.8 / 3.2 ms, entrance 4.8 / 5.0 ms. All are far inside 33.3 / 50 ms.
   - Frame time is measured by `benchmarkFrames`, which does `renderer.render` followed by a 1×1 `gl.readPixels` sync per frame. This method already existed at base, not bare `requestAnimationFrame`. It measures render plus GPU sync for one frame, not full page compositing.
   - The bundle delta (+2,884,960 B) is documented and adds up: 2,863,586 B block + newline + 21,373 B code.
5. **Hawthorn LOD, textures, ground contact, disposal: MET.**
   - LOD1 and LOD2 ship. Leaving out LOD0 is justified by surround viewing distance and is documented.
   - There is one 1k texture set (bark albedo, bark normal, foliage cutout), each embedded once and byte-identical to its workshop pin. No foliage normal is embedded.
   - Ground contact: instance Y equals `groundAt(x, z)` with zero lift (test max delta below 1e-4 m), and the authored trunk base sits at −0.05 m.
   - Disposal: a stand switch disposes only the per-footprint `InstancedMesh` objects; shared resources are disposed once on destroy, including a double destroy; a remount followed by destroy leaks nothing. This is shown by the test's dispose-event counters and by the browser remount memory counts.
6. **File fence: MET.** All changes are inside the allowed paths, with no edits to existing tests and no workshop writes. The packer opens the workshop read-only and writes only `geometry.js` and the provenance, and `--check` writes nothing. `.p0ref`, the workshop pins and `origin/main` are unchanged.
7. **Nothing inside the 1.0 m band: MET after the repair** (section 4). Exact drawn vertices are at least 1.237 m away on 10 fixtures, and declared envelopes are at least 1.150 m away.

**Is the new test meaningful?** Yes. It checks declared envelopes against envelopes measured from the decoded geometry, and checks clearance on 5 fixtures using both. If `crownEnvelopeM` were under-declared, or the clearance logic regressed to `sx·0.5` only, the measured-envelope assertion would fail; my pre-repair numbers show such failures happen.

It also covers:

- pending, `atob`-failure and texture-failure fallbacks, each with the stand and CORE unaffected;
- exactly-once disposal across stand switch, double destroy and remount;
- non-pickability, checked with the stock raycast and with the scene raycast;
- ground contact for every instance.

## 6. Residual risks and what was not tested

**NOT TESTED**

- Gates on the merge with the current `origin/integration/2d-sim` (`b2c487e2`). It merges cleanly and does not overlap the candidate, but I ran nothing on it.
- SwiftShader or software rendering, HiDPI, viewports other than 1920×1080, and close zooms on LOD2 far trees.
- Visual checks of ground contact on steep relief (Node checks only).
- `Core.Tests`, save tests, tutorial suites and `build/2d-gate/selftest.sh`. These are outside the packet's required gates, and the candidate touches no code they cover.

**Risks**

- `geometry.js` grows by 2.88 MB, so cold-load parse and transfer cost rises.
- Hawthorn decoding starts only after CORE is ready, so stylised trees show briefly before the swap.
- The layout LOD uses distance from the stand (N-3).
- Hawthorn Pass 2 keeps its locked workshop caveats (summer foliage only; recoloured willow bark stand-in).

**Ecology.** This is a presentation-only surround with fixed sizes. The heights are within plausible mature ranges for hedgerow hawthorn and for oak and beech field or hedgerow standards. No ecological rule or simulation was added.

## 7. Decision

INTEGRATION DECISION: APPROVE

**Justification.** The candidate meets all seven requirements, and I checked each one directly rather than relying on the builder's prose:

- every gate the packet requires passes: Release build, module graph, the 6 frozen surround/payload suites, the new 34-assertion suite, and the reproducible packer check;
- the 3 tests that fail also fail identically at base;
- the scope stays inside the file fence and all pins are unchanged;
- a real-GPU browser run shows 0 console, network and CSP errors and frame times far within budget;
- the earlier MAJOR finding F-REV-01 is fixed: my own exact-vertex measurement of every drawn LOD1/LOD2 vertex, on 10 fixtures including both 40×40 m rack layouts, the pentagon and the 16×80 m lanes, shows the closest crown at 1.237 m from the rack polygons with no tree inside 1.0 m, against 0.786 m and two oak crowns inside the band before the repair.

The remaining items are four NITs: diagnostic overcounting, an all-or-nothing fallback, LOD by distance from the stand, and a documentation path. None of them affects correctness, isolation, disposal or the brief.
