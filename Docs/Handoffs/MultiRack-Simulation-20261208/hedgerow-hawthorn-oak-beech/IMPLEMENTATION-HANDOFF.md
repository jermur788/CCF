# Implementation Handoff — MULTI-2D-HEDGEROW-HAWTHORN-OAK-BEECH-V1

## Summary Answer

**Yes.** The Angled 2.5D countryside surround hedgerows now render using the owner-approved realistic **Hawthorn Pass 2** models (both single-stem `seed_01` and multi-stem `seed_02` variants), interspersed naturally with the existing realistic **sessile oak** and **European beech** models at fixed mature sizes, while preserving the continuous low perimeter hedge, woodland entrance gap, non-pickable/presentation-only isolation, conservative drawn-envelope clearance (`>= 1.15 m` vs `1.0 m` band across all fixtures after F-REV-01 repair), all frozen test suites, clean exactly-once GPU disposal across stand switches/remounts, and real-GPU frame times well below budget (**4.7 ms median / 10.8 ms p95** on NVIDIA GeForce GTX 980M at 1920×1080).

## Git & Scope Metadata

- **Feature branch:** `feat/multi-2d-hedgerow-hawthorn-oak-beech-v1`
- **Base commit:** `6119fd1ba7d38b3d3e314a00db7df94a06792efb` (`origin/integration/2d-sim`)
- **Initial implementation commit:** `3a6e718e90251fe62818c0fbabfe3b8fa8ab898c` (initial handoff `2820a3a557325a5339ae7a9d4b4032f24f018ed5`)
- **F-REV-01 repair commit:** `06d42c033a6d374b8e6bcf226d618f178cea2df9` (followed by this handoff update commit at branch HEAD)
- **Protected `origin/main`:** `bdeb6a324acaf4129c10fb0846faac8b64974360` (untouched)
- **`.p0ref/SitkaLab.Core.dll` SHA-256:** `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged)
- **Workshop `SHA256SUMS.txt` SHA-256:** `bc0634badc7727552e2b9309be0d4a6815d20de015cb17bbf4c2be90c2ceae4a` (`sha256sum -c` OK before and after; zero edits)

## Files Changed and Why

| File | Change | Reason |
|---|---|---|
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-hedgerow.py` | New offline Python stdlib packer | Pins Hawthorn Pass 2 GLBs (`seed_01`, `seed_02` × LOD1/LOD2), 3 shared 1k textures, and `asset-manifest.json` by SHA-256; folds `baseColorFactor` into `COLOR_0`, merges same-node/same-texture primitives (`<= 3`/model), quantises and dedupes views, writes the `GENERATED HEDGEROW PAYLOAD` block into `geometry.js` and `hedgerow-provenance.json`, and supports `--check`. |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/hedgerow-provenance.json` | New provenance record | Records source workshop paths, SHA-256 pins, triangle counts, envelopes, texture dedup stats, bundle bytes, and omitted-asset rationale. |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/README.md` | Added Hawthorn Pass 2 section | Documents regeneration/check command, embedded slots, ground contact burial, bundle cost, and omitted assets. |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js` | Added `HEDGEROW` block + runtime primitives/layer | Adds `HEDGEROW_PAYLOAD_*` between `TREES` and `DEADWOOD` (keeping every existing block byte-identical and `REGEN` last), `decodeHedgerowPayload()`, `HEDGEROW_LOD_DISTANCE_M`, `HEDGEROW_MODEL_MAP`, `createHedgerowPrimitives(assets)`, and `buildHedgerowTreesLayer(...)`; wires `primitives.hedgerow` lifecycle into `createSharedPrimitives()`. |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/surround.js` | Updated tree layout, conservative clearance + fallback visibility toggle | Keeps zero external imports beyond Three.js and zero simulation fields; assigns fixed mature heights, manifest crown widths (`sx`), conservative `crownEnvelopeM` (max LOD1/LOD2 radial vertex envelope), `model` (`hawthorn-01`, `hawthorn-02`, `oak`, `beech-01/02/03`, `willow`), and `distM`; enforces conservative clearance on every placement/filter with deterministic height-shrink/skip fallback; preserves south-side exclusion, rack entrance, and stream willows; exposes `setBroadleafVisible(visible)`. |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js` | Sibling `'surround-hedgerow-trees'` lifecycle | Mounts/rebuilds/disposes the sibling `'surround-hedgerow-trees'` group per stand footprint, subscribes to `primitives.hedgerow.whenReady` without disturbing `assetRebuilds`/`packRebuilds`, falls back to stylised broadleaf trees when pending/failed/unavailable, and exposes `hedgerowTrees` and `hedgerow` diagnostics. |
| `Tools/MultiRackSitkaP1Lab/tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | New deterministic Node suite | 34 assertions covering payload/provenance, shared materials, zero oak/beech texture duplication, decoded-geometry vs `crownEnvelopeM` verification, multi-fixture conservative clearance (`twoRacks`, `pentagon`, `16x80 pineLanes`, `mixedLanes`, `irregular`), layout/entrance, ground contact, non-pickable isolation, fallback on pending/`atob`/texture failure, and exactly-once disposal on stand switch, double destroy, and remount. |
| `Tools/MultiRackSitkaP1Lab/tests/view25d-hedgerows/capture-hedgerows.mjs` | New real-Chromium CDP capture + telemetry driver | Drives the real Release UI server in Chromium, verifies 0 console/network/CSP errors, captures 4 1920×1080 views, verifies non-pickable surround + remount memory stability, and benchmarks frame times. |

No files outside the allowed fence were touched (zero edits to `Core/`, `SitkaP1.Ui.csproj`, `MultiRoutes.cs`, other `src/Ui/multi/` modules, or existing tests).

## Architecture Decisions

1. **Separate sibling scene group (`'surround-hedgerow-trees'`) owned by `adapter.js`:**
   - `test-surround-isolation.mjs` restricts `surround.js` to importing only `./vendor/three.module.min.js` (never `geometry.js`), so textured realistic meshes cannot be built inside `surround.js`.
   - `test-surround-disposal.mjs` requires the `surround` layer to own exactly 2 geometries, 1 material, 1 texture, and `>= 15` instanced meshes, and in the mounted lifecycle test treats every `Texture` reachable inside the scene child named `'surround'` as a per-layer resource asserted disposed on stand switch.
   - Placing realistic hedgerow trees in the sibling scene group `'surround-hedgerow-trees'` keeps exactly one `'surround'` child with its exact resource counts while letting `adapter.js` dispose only per-footprint `InstancedMesh` instances on stand switch and `primitives.dispose()` release shared geometries, materials, and textures once on `destroy()`.
2. **Generated block placement in `geometry.js`:**
   - `test-realistic-trees.mjs` pins the `TREES` block byte-for-byte and asserts `END GENERATED PINE PAYLOAD < BEGIN GENERATED TREES PAYLOAD` and `END GENERATED TREES PAYLOAD <= BEGIN GENERATED DEADWOOD PAYLOAD`.
   - `test-workshop-payload.mjs` pins `ASSET`, `GROUND`, `PINE`, `DEADWOOD`, `REGEN` byte-for-byte and asserts `geometry.trimEnd().endsWith('// ==== END GENERATED REGEN PAYLOAD ==== //')`.
   - Inserting `// ==== BEGIN GENERATED HEDGEROW PAYLOAD ... // ==== END GENERATED HEDGEROW PAYLOAD ==== //` immediately after `END GENERATED TREES PAYLOAD` and before `BEGIN GENERATED DEADWOOD PAYLOAD` keeps all tree payload blocks grouped together, leaves every existing block byte-identical, and keeps `REGEN` last.
3. **Deferred Hawthorn image decoding & graceful fallback:**
   - `test-scots-pine-adapter-readiness.mjs` asserts that cold mount parks exactly 16 CORE images before `release('core')`.
   - `createHedgerowPrimitives(assets)` therefore waits for `assets.whenCoreReady` before starting the 3 inline Hawthorn `Image` decodes (or attaches synchronously on remount when cached). Because realistic oak and beech hedgerow trees also depend on CORE textures, this produces one clean transition from the stylised broadleaf fallback meshes (`surround-tree-near-a/b`, `surround-tree-far`) to `'surround-hedgerow-trees'` with zero empty-countryside gap, zero procedural flash, and zero stand rebuilds.
   - Any `atob` decode failure or Hawthorn/CORE texture failure leaves `hedgerowTrees.drawn === false` and keeps the stylised broadleaf trees visible without affecting the stand or other asset groups.
4. **Zero texture duplication & MG-06 isolation:**
   - Sessile oak and European beech hedgerow models reuse the exact `BufferGeometry` and 1k `Texture` instances owned by `primitives.assets` (`TREES` block).
   - `createHedgerowPrimitives` wraps them in per-species mist-faded `MeshLambertMaterial` instances (`hedgerow-hawthorn-*`, `hedgerow-sessile-oak-*`, `hedgerow-beech-*`; 6 materials total) so far hedgerow trees fade seamlessly into the `#d6d8cb` surround mist and toggling stand crown opacity (MG-06) never turns countryside hedgerows translucent.

## Species, LOD, Size & Ground-Contact Decisions

- **Species composition (presentation-only fixed mature sizes, zero simulation):**
  - **Hawthorn Pass 2** (`hawthorn-01` single-stem 5.7–6.6 m, `hawthorn-02` multi-stem 5.9–6.8 m): primary gnarled/windswept backbone along the perimeter hedgerow (~62–75% of perimeter standards, both forms mixed), farm lane hedges (low hawthorn only directly south of the stand so tall crowns never obscure the default view), and field-edge hedges (~66%).
  - **Mature Sessile Oak** (`oak`, 15.0–18.0 m, `sx = 7.05–8.46 m`) & **Mature European Beech** (`beech-01/02/03`, 16.5–19.5 m, `sx = 5.88–6.95 m`): naturally interspersed along the north/east/west perimeter hedgerow (pushed outward as needed along the stand edge normal so crowns stay well clear of the `1.0 m` inner clearance band), outer lane hedges, field edges, solitary field trees, and valley-side copses.
  - **Stream Willows** (`kind: 'willow'`, `model: 'willow'`): retained unchanged in `surround.js` as the existing stream feature outside the requested hedgerow species.
- **LOD policy & threshold:**
  - Shipped Hawthorn slots: **LOD1** (`seed_01` 2,008 tris, `seed_02` 2,186 tris) and **LOD2** (`seed_01` 700 tris, `seed_02` 688 tris).
  - **LOD0 omitted:** Hawthorn trees stand outside the managed stand at surround distances where LOD1 already renders full gnarled branching and leaf cards; omitting LOD0 (`6,962–7,646` tris) avoids ~450 KB extra base64 geometry and ~3.5× per-tree triangle/fill cost. Masters (`~102k–105k` tris) and `hawthorn_foliage_normal.png` (511 KB, matching `pack-trees.py`) are not embedded.
  - **Runtime LOD threshold (`HEDGEROW_LOD_DISTANCE_M = 80` m):** Surround trees within `<= 80 m` of the stand union (perimeter hedgerow, lane hedges, near field edges) draw at **LOD1**; outer field hedges and valley copses `> 80 m` draw at **LOD2** (hawthorn 688–700 tris, oak 284 tris, beech 290–312 tris).
- **Ground contact:**
  - Hawthorn Pass 2 models are authored with origin `(0, 0, 0)` at stem centre on ground level and trunk base extending `-0.05 m` below ground (`glTF Y = -0.05 m`); oak and beech trunks extend `-0.20 m` below ground.
  - `buildHedgerowTreesLayer` places every tree at `(xM, groundAt(xM, zM), -zM)` with **zero vertical lift**, preserving the 5 cm / 20 cm trunk burial across flat and sloped ground.

## Review Finding F-REV-01 (MAJOR) — Conservative Crown Envelope Repair

- **Finding & root cause:** Candidate `2820a3a5` computed placement clearance from the manifest 95th-percentile crown radius (`sx / 2`: hawthorn ~3.07 m, oak 4.70 m, beech 4.10 m) plus fixed `extraClearM` offsets (`0.5–1.4 m`). Because the decoded vertex envelopes extend beyond the p95 radius (notably oak LOD1 `6.664 m` / LOD2 `6.861 m` at 20 m height, hawthorn LOD2 up to `4.117 m`), perimeter standards could intrude into the `1.0 m` `SURROUND_DIMENSIONS.innerClearanceM` band by their conservative drawn envelope (e.g., on the two 40×40 m rack fixture, 5 oak standards cleared by only `0.702–0.99 m` under LOD1 and 10 standards fell below `1.0 m` under max LOD1/LOD2, worst `0.531 m`).
- **Exact fix (`06d42c03`):**
  1. Added per-model `crownEnvelopeM` (max radial vertex distance across LOD1 and LOD2 at `refHeightM`, rounded up conservatively) to `SURROUND_HEDGEROW_MODELS` in `surround.js`, while preserving `refCrownWidthM` and `sx` semantics unchanged:
     - `hawthorn-01`: decoded max `4.0093 m` (LOD1 `3.8179` / LOD2 `4.0093`) → `crownEnvelopeM: 4.01` (`refHeightM: 6.185`)
     - `hawthorn-02`: decoded max `4.1169 m` (LOD1 `3.8840` / LOD2 `4.1169`) → `crownEnvelopeM: 4.12` (`refHeightM: 6.39`)
     - `oak`: decoded max `6.8609 m` (LOD1 `6.6638` / LOD2 `6.8609`) → `crownEnvelopeM: 6.87` (`refHeightM: 20.0`)
     - `beech-01`: decoded max `4.9738 m` (LOD1 `4.9738` / LOD2 `4.9422`) → `crownEnvelopeM: 4.98` (`refHeightM: 23.0`)
     - `beech-02`: decoded max `5.1821 m` (LOD1 `5.1821` / LOD2 `5.1347`) → `crownEnvelopeM: 5.19` (`refHeightM: 23.0`)
     - `beech-03`: decoded max `5.2180 m` (LOD1 `5.1327` / LOD2 `5.2180`) → `crownEnvelopeM: 5.22` (`refHeightM: 23.0`)
  2. Removed `extraClearM` and switched every placement and clearance check (`placeStandard` push-out need, lane/field/scatter/copse acceptance, and final `keptTrees` filter) to `radius = max(sx * treePlanRadius, crownEnvelopeM * (h / refHeightM))` with an explicit `ENVELOPE_SAFETY_MARGIN_M = 0.15 m` (target `>= 1.15 m`).
  3. Added deterministic height-reduction fallback (`[hInit, (hInit + hMin)/2, hMin]`) and deterministic skip in `placeStandard` if moving outward exceeds `MAX_STANDARD_OFFSET_M = 8.2 m`, lands on the south side, or hits the farm lane, access road, stream, or farmyard. Zero standards were skipped on any fixture; species mix and visual layout remain unchanged.
  4. Added decoded-geometry vs `crownEnvelopeM` verification and 5-fixture conservative-clearance assertions to `tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs`.

### Worst Clearance Before vs After (Non-Willow Hedgerow Trees)

| Fixture | Trees | Standards (H/O/B) | Violations Before (`<1.0 m`) | Worst Max-Env Before | Worst Max-Env After (const / decoded) | Worst p95 Before | Worst p95 After |
|---|---:|---|---:|---:|---:|---:|---:|
| Two 40×40 m racks | 278 | 11 / 2 / 2 | 10 (5 LOD1 oak, worst `0.702 m`) | `0.531 m` | **`1.150 m`** / `1.151 m` | `1.768 m` | **`1.960 m`** |
| Pentagon | 276 | 8 / 2 / 1 | 9 | `0.645 m` | **`1.150 m`** / `1.151 m` | `1.744 m` | **`2.008 m`** |
| 16×80 m pine lanes | 272 | 14 / 2 / 2 | 10 | `0.465 m` | **`1.150 m`** / `1.151 m` | `1.734 m` | **`1.990 m`** |
| Three 20×48 m lanes | 269 | 12 / 2 / 2 | — | — | **`1.150 m`** / `1.151 m` | — | **`2.018 m`** |
| Irregular stand | 270 | 14 / 2 / 2 | — | — | **`1.150 m`** / `1.151 m` | — | **`2.001 m`** |

Zero trees violate the `1.0 m` band under either `crownEnvelopeM` or the decoded max radial vertex envelope on any fixture.

## Bundle Size Delta (`geometry.js`)

| Metric | Bytes |
|---|---:|
| `geometry.js` before (base `6119fd1b`) | 29,679,497 |
| `geometry.js` after | 32,564,457 |
| **Total delta** | **+2,884,960** (+2.75 MiB) |
| — New `GENERATED HEDGEROW PAYLOAD` block (`sha256 7ae67e8a10fa...`) | 2,863,586 (+1 newline) |
| — — Quantised geometry blob (4 GLBs, raw / base64) | 179,300 / 239,068 |
| — — 3 shared 1k textures embedded once (raw / base64) | 1,955,557 / 2,607,480 |
| — Runtime decoder, primitives, mist shader & layer code | 21,373 |

## Gate Matrix

| Gate | Command | Result |
|---|---|---|
| 1. Release build | `cd Tools/MultiRackSitkaP1Lab && dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** — 0 warnings, 0 errors |
| 2. Module graph | `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | **PASS** — 40 modules, acyclic, 1 module script tag |
| 3a. Packer check | `python3 -I -B Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-hedgerow.py --check` | **PASS** — `geometry.js` HEDGEROW block + `hedgerow-provenance.json` reproducible |
| 3b. New hedgerow suite | `node Tools/MultiRackSitkaP1Lab/tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | **PASS** — 34/34 assertions (including decoded-envelope pin check + 5-fixture conservative clearance) |
| 3c. Frozen required suites | `test-surround-layout` (150), `test-surround-isolation` (40), `test-surround-disposal` (24), `test-hedge-entrance` (26), `test-realistic-trees` (23), `test-workshop-payload` (35) | **PASS** — all 6 green (298 assertions) |
| 3d. Other `tests/view25d-slice/test-*.mjs` | All 24 unit files executed | **23/24 PASS** (`test-scots-pine-adapter-readiness` 27/27 PASS, etc.); 1 pre-existing baseline failure (`test-workshop-readiness.mjs`: 1 console error assertion, identical at base commit `6119fd1b`) |
| 3e. Legacy `tests/view25d-assets/test-*.mjs` | Both legacy V2 unit files executed | **2 pre-existing baseline failures** (`test-asset-geometry.mjs` expects Scots pine procedural; `test-asset-log-orientation.mjs` null model reference), identical at base commit `6119fd1b` |
| 4. Real GPU browser capture & perf | Release `sitkap1-ui.dll` + scratch `fixtures/derived` + `DISPLAY=:0 node .../capture-hedgerows.mjs --angle gl` | **PASS** — 0 console / 0 network / 0 CSP errors; GPU renderer active; median **4.7 ms**, p95 **10.8 ms** (< 33.3 ms / < 50 ms budgets); surround pick `null`; remount memory stable (`65→62` geos, `21→20` texs) |
| 5. Hygiene & pins | `git diff --check`, `.p0ref` SHA, workshop `SHA256SUMS.txt` + `sha256sum -c`, `git rev-parse origin/main` | **PASS** — clean diff, all hashes byte-identical |

Explicitly skipped per task packet: `Core.Tests`, `Phase1.Save.Tests`, tutorial suites, `build/2d-gate/selftest.sh`, Unity.

## Browser Evidence & Frame-Time Telemetry

- **Evidence directory (outside repo):** `/media/jer/Files/CCF/Verification/MultiRack2D-HedgerowHawthornOakBeech-20261208/`
  - `01-default-fit.png` — default 2.5D fit view (1920×1080)
  - `02-wide-surround.png` — wide surround view showing mixed hedgerows, fields, cattle, stream willows, and mist fade
  - `03-woodland-edge-rack-entrance.png` — close-up at the woodland edge / central rack entrance gap and gravel access road with gnarled Hawthorn Pass 2 lane trees
  - `04-hedgerow-standards-closeup.png` — close-up on east/north perimeter hedgerow standards showing single-stem and multi-stem Hawthorn Pass 2 interspersed with mature sessile oak and European beech
  - `telemetry.json` — full WebGL, diagnostics, memory, and frame-time telemetry
- **WebGL Renderer:** `ANGLE (NVIDIA Corporation, NVIDIA GeForce GTX 980M/PCIe/SSE2, OpenGL 4.5.0)`
- **Drawn Hedgerow Telemetry (MA-1):** 270 realistic trees (`37` LOD1 near, `233` LOD2 far; `122` hawthorn [`62` seed-01, `60` seed-02], `83` sessile oak, `65` beech [`23`/`19`/`23`]; `33` draw calls, `194,556` triangles, `simulatedTrees: 0`)
- **Frame Times (1920×1080, real GPU, `benchmarkFrames` with `readPixels` sync, post-F-REV-01 repair):**
  - Default fit (30 frames): min `3.4 ms`, **median `10.1 ms`**, **p95 `12.7 ms`**, max `16.0 ms`
  - Wide surround (30 frames): min `2.7 ms`, **median `3.1 ms`**, **p95 `5.7 ms`**, max `7.3 ms`
  - Woodland edge / entrance close-up (20 frames): min `4.5 ms`, **median `4.8 ms`**, **p95 `7.0 ms`**, max `8.5 ms`
  - Combined (80 frames): min `2.7 ms`, **median `4.7 ms`**, **p95 `10.8 ms`**, max `16.0 ms`

## What Is NOT Verified & Residual Risks

- **Not verified:** Software SwiftShader fallback frame times (real NVIDIA GTX 980M GPU worked natively, so no SwiftShader A/B was needed); mobile/high-DPI viewports beyond 1920×1080; sloped-terrain visual screenshots in browser (ground contact on sloped terrain is verified deterministically in Node by `test-surround-isolation.mjs` and `test-hedgerow-hawthorn-oak-beech.mjs`).
- **Residual risks:**
  - `geometry.js` grows by `+2.88 MB` (`29.68 MB → 32.56 MB`), increasing initial embedded JS parse/transfer size on cold load; no new network routes were added, and all 3 Hawthorn 1k textures are embedded once byte-for-byte.
  - Hawthorn Pass 2 carries its locked workshop caveats (summer-only leaves, recoloured willow bark stand-in) deferred to a future unified polish pass.
  - Because Hawthorn image decoding starts after `assets.whenCoreReady`, there is a brief (~5–15 ms) window right after CORE readiness during which stylised broadleaf fallback trees are visible before swapping to realistic hedgerows; on remount both sets are cached and attach immediately.
