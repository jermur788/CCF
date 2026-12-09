# BUILD HANDOFF: Sitka spruce Pass 3 ("Crisp Tiers") in the 2.5D stand view

**Task:** `multi-2d-sitka-pass3-assets-v1` · **Date:** 2026-12-09 · **Builder:** Claude Opus 5.5 (local laptop session)

**Status:** BUILT, ready for independent review. Not merged and not integrated. Unity was not run.

| Field | Value |
|---|---|
| Repository / tool | `jermur788/CCF`, `Tools/MultiRackSitkaP1Lab` |
| Base | `origin/integration/2d-sim` @ `503556ee737b166789fbb439a58581877d40197c` (fetched; matched the packet's expected SHA) |
| Feature branch | `feat/multi-2d-sitka-pass3-assets-v1` (commit SHA: see the final report / `git log`) |
| Protected `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360`, untouched |
| `.p0ref` | copied from an existing worktree; `SitkaLab.Core.dll` SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged; `build-p0-core-ref.sh` not run) |
| Workshop source (read only) | `/media/jer/Videos/ZX20-Backup-20261207/data/CCF-Asset-Workshop/Realistic-Tree-Pilot-20261202/` (`reports/SITKA-PASS3-REPORT.md`, `exports/asset-manifest.json`); nothing was written there |

## 1. What changed

### 1.1 New offline packer and generated block

- **`src/Ui/multi/map/view25d/assets/pack-sitka3.py`** (new, Python stdlib only). It reuses the `pack-assets.py` GLB, quantise and dedup helpers and the strict `pack-trees.py` tree parser, both imported by path. It does the following:
  - pins the 9 interactive LOD GLBs and 6 textures by SHA-256;
  - cross-checks the workshop manifest: per-file hashes and triangles, `sitkaPass3.growthForms` dimensions, and visible p95 radii;
  - writes a new **`GENERATED SITKA3 PAYLOAD`** block in `geometry.js`, placed right after TREES and before HEDGEROW, with REGEN still last;
  - supports `--check`, which is reproducible.
- **`assets/sitka3-provenance.json`** (new): conversion command, all pins, the per-model table, materials, and what is not embedded.
- **Every existing generated block is byte-identical to base.** A SHA-256 comparison of each block against `503556ee` was IDENTICAL for ASSET, GROUND, PINE, TREES, HEDGEROW, DEADWOOD and REGEN. Oak, beech, pine, deadwood, regen and hedgerow data are therefore untouched.

### 1.2 Runtime (`geometry.js`, hand-written part)

**Payload wiring**

- `decodeSitka3Payload()` was added.
- SITKA3 models replace the TREES Sitka models in place, using the same keys `sitka-spruce:{mature,dominant,suppressed}:{0,1,2}`. All three art labels alias the interior form, as before.
- SITKA3 adds `sitka-spruce:{edge,open}:{0,1,2}`.
- The pass-3 needle atlas shadows the pass-1 atlas under the existing texture key `sitka-spruce-foliage`.
- The three impostor atlases join the CORE readiness group.
- The bark colour and normal maps are shared, not embedded again: they are byte-identical to TREES `sitka-spruce-bark` and PINE `scots-pine-bark-normal`.

**Fallbacks**

- If SITKA3 fails to decode, the TREES (pass-1) Sitka stays exactly as before.
- SITKA3 is only used when TREES decoded, because its bark image is the TREES image. A TREES failure therefore still yields the whole V2 fallback.

**Materials:** one per key, shared by every form, LOD and instance.

| Material | Use | Settings |
|---|---|---|
| `asset-sitka-spruce-realistic-bark` | Stem plus merged dead branches | GLB normal scale 3.2 |
| `asset-sitka-spruce-branch` | Crown branch tubes | Normal scale 2.0 |
| `asset-sitka-spruce-foliage` | Needle cards | Cut-out at the GLB MASK cutoff 0.45; `DoubleSide`; COLOR_0 vertex tint (pass-3 tier shading) × per-tree instance colour |
| `asset-sitka-spruce-impostor-{interior,edge,open}` | LOD2 impostors | Cut-out 0.5 (the GLB default) |

- The cut-out materials use **alpha-to-coverage**, because the stand canvas is created with `antialias: true`. Needle silhouettes resolve as anti-aliased edges instead of a stair-stepped or haloed cut.
- Oak, beech and pine materials are unchanged.

**Crown transparency toggle:** each cut-out scales its own cutoff (`userData.baseAlphaTest`). Alpha-to-coverage is switched off while see-through and restored afterwards. The impostors join `assets.foliageMaterials`, so the toggle reaches them too.

**Engine-driven scaling:** `assetTreeTransforms` is unchanged. Each growth form carries its own reference dimensions; `crownRadiusM` is the measured visible p95.

| Form | Height | DBH | Crown base | Visible crown radius (p95) |
|---|---:|---:|---:|---:|
| Interior | 22 m | 0.34 m | 8.0 m | **2.63 m** |
| Edge | 22 m | 0.38 m | 1.7 m | **3.42 m** |
| Open-grown | 20 m | 0.50 m | 1.1 m | **3.94 m** |

The engine values `heightM`, `dbhCm`, `crownBaseM` and `radiusM` still drive trunk and crown independently. There is no forestry math in JS.

**Growth-form display rule** (`sitkaGrowthForm`, `nearestRackEdge`; exported constants). This is presentation only and never an ecological class.

- **Edge:** the stem is within `clamp(0.75 × engine crown radius, 1.5, 3.0)` m of its rack polygon boundary. The model's open side (glTF +X) is yawed to face out across the nearest boundary edge, plus a deterministic per-tree variation of ±15°. It is never a random 360° spin.
- **Open:** otherwise, if engine crown base / height ≤ 0.2.
- **Interior:** every other tree.

**Far-detail LOD rule** (`ASSET_LOD_RULES.farDetail*`, Sitka only via `assets.farDetailSpecies`). This keeps the 120-triangle LOD2 impostor and its close-up tier slots away from normal stand zoom:

- An on-screen Sitka crown below the LOD1 thresholds keeps the **LOD1** model while it is at least **56 px** wide. Hysteresis: an incumbent keeps it down to 46 px.
- At most **360** trees use this rule, chosen by the existing priority rule (size × centre weight, with the incumbent bonus).
- **LOD2** is used only for crowns under 56 px, trees over the budget, and off-screen trees.
- The regular LOD0 and LOD1 thresholds and budgets are unchanged for every species.

**Diagnostics:** `diagnostics().sitka3` (state, references, triangles by form, textures, materials) and `assetLayer.stats().farDetailTrees`.

### 1.3 `adapter.js` (one line)

The `assetTreeSample` test hook now also reports `growthForm`.

### 1.4 Tests (`tests/view25d-slice/`)

**New: `test-sitka-pass3-assets.mjs` (U25, 30 assertions), registered in `run-view25d-slice-linux.sh`.** It covers:

- block identity, position and decode, with 15 model keys from exactly the 9 interactive GLBs and no master;
- triangles and per-form references;
- the needle and impostor bytes, and the shared bark textures;
- materials: normal scales, cutoffs, alpha-to-coverage and COLOR_0, with oak untouched;
- the crown-transparency toggle;
- the edge band, outward yaw and open rule;
- a stand where every transform is exact (max error 2.4e-6) and every edge tree's +X faces out of the rack (worst cos 0.9685);
- the far-detail rule:
  - at 100 px: 360 Sitka trees at LOD1 and 40 at LOD2, with oak unchanged;
  - hysteresis at 50 px;
  - every tree at LOD2 at 40 px;
  - at 200 px: 28 regular plus 360 far-detail trees;
  - off-screen trees at LOD2;
- the SITKA3 and TREES decode-failure fallbacks, readiness, and exactly-once disposal (36 resources).

**Updated: assertions that pinned the replaced pass-1 Sitka.** Each change is commented in the test.

- `test-realistic-trees.mjs`:
  - Sitka `modelFor` now resolves to SITKA3; oak and beech still resolve to TREES, and the TREES block is still checked byte for byte;
  - the material and shared-normal counts were updated;
  - transforms use each record's own model reference;
  - batch counts are per growth-form group.
- `test-scots-pine-assets.mjs`: the Sitka LOD0 is now 8,118 triangles with normal scale 3.2; the models count went from 45 to 51.
- `test-scots-pine-adapter-readiness.mjs`: CORE now parks 19 images instead of 16 (the three impostor atlases).

## 2. Copied / packed files (masters were never read)

| GLB | Form | Key (LOD) | Triangles | Bytes | SHA-256 |
|---|---|---|---:|---:|---|
| `sitka-spruce-mature-lod0.glb` | interior | `sitka-spruce:mature:0` (+ dominant / suppressed) | 8,118 | 3,516,300 | `c032a4c9a36c2f6e7c8df63dd36a2d2601243678a06013f91af42945875d1ff3` |
| `sitka-spruce-mature-lod1.glb` | interior | `sitka-spruce:mature:1` | 2,230 | 3,058,728 | `e73912c874795983c39f6f76ce1e19d67df3f30be7002a8b4380f7d996da091b` |
| `sitka-spruce-mature-lod2.glb` | interior | `sitka-spruce:mature:2` | 120 | 2,208,748 | `074e4f56580c7199bf850c725c1af15e4224954de6c845a32c28d58fba073632` |
| `sitka-spruce-mature-edge-lod0.glb` | edge | `sitka-spruce:edge:0` | 10,276 | 3,690,464 | `4ac172b73da7f6434c7a7340ee073dc0941ef9b0273d5c9bda3da3dc6603813c` |
| `sitka-spruce-mature-edge-lod1.glb` | edge | `sitka-spruce:edge:1` | 2,726 | 3,097,068 | `bfe0a990f1b5a04e0e8e3aa6834cf03c9ff89923b148113c7d4ca27bffb4f8f8` |
| `sitka-spruce-mature-edge-lod2.glb` | edge | `sitka-spruce:edge:2` | 120 | 2,847,680 | `132a868523efe06df87d4488f6c145240befb7d55daaded4055faae1f9c5056f` |
| `sitka-spruce-mature-open-lod0.glb` | open | `sitka-spruce:open:0` | 10,600 | 3,656,756 | `20e1d98080a256bb1b6bc355e8a65640d8b74ceca22a9401a3015995443e59a5` |
| `sitka-spruce-mature-open-lod1.glb` | open | `sitka-spruce:open:1` | 2,862 | 3,099,428 | `e1479f8a1929eb18b612ed69ffd6131c12849caa156698933f61ad77d117b662` |
| `sitka-spruce-mature-open-lod2.glb` | open | `sitka-spruce:open:2` | 120 | 2,598,624 | `3aae53d59f0a8a9a7e6a51fec05890ecf133e57b8a5bd058a3713acf022ec05d` |

The GLB byte sizes include the GLBs' own embedded images. Only geometry, the needle atlas and the impostor atlases are packed; the bark images are shared.

| Texture key | Source | Embedded |
|---|---|---|
| `sitka-spruce-foliage` | `sitka_foliage_albedo_1k.png` `c10de6b0…` | byte-for-byte, 1,088,404 B |
| `sitka-spruce-impostor-interior` | `sitka_impostor_albedo.png` `56c1d30c…` (2048×1024) | 1024×512, 382,939 B, `ed20786d…` |
| `sitka-spruce-impostor-edge` | `sitka_edge_impostor_albedo.png` `16c3dafa…` | 1024×512, 560,714 B, `37f4fb5b…` |
| `sitka-spruce-impostor-open` | `sitka_open_impostor_albedo.png` `7a920b7b…` | 1024×512, 507,793 B, `a85147c9…` |
| `sitka-spruce-bark` | `sitka_bark_albedo_1k.jpg` `3ac55492…` | shared with the TREES key, not embedded |
| `sitka-spruce-bark-normal` | `sitka_bark_nor_gl_1k.jpg` `7172a451…` | shared with PINE `scots-pine-bark-normal`, not embedded |

**Block size:** generated block 5,194,192 B, SHA-256 `87044739a0ce334635f2c7defd04bae1406fa12d4ca7cd3c59cdb02adccce334`. Inside it: geometry blob 1,323,664 B and embedded textures 2,539,850 B, before base64. `geometry.js` grows by about 5.2 MB.

## 3. Decisions for the reviewer

| ID | Decision | Why / alternative |
|---|---|---|
| D-1 | **Far-detail tier instead of a derived far LOD.** The pass-1 build drew far trees with an owner-approved 718-triangle LOD derived from LOD1 (cards enlarged ×1.8). | The packet allows only the interactive LOD0/1/2 GLBs, and keeps LOD2 for tiny trees. Enlarged cards would also undo "crisp tiers". So normal-zoom far trees now keep LOD1 (2.2–2.9k triangles) under a 360-tree budget. **Performance cost: NOT MEASURED.** The worst case is 28 + 360 trees at LOD1, about 1 M triangles, plus more fill than the old 718-triangle LOD. Tuning dials: `farDetailEnterPx`, `farDetailBudget`. |
| D-2 | The growth-form rule uses the rack polygon boundary as "open space / racks", and crown base / height ≤ 0.2 for open-grown. | The only display-side signals available. It treats every rack boundary as open, including a boundary shared with a neighbouring rack. Thresholds are presentation constants (`SITKA_EDGE_BAND`, `SITKA_OPEN_CROWN_BASE_RATIO`). |
| D-3 | The Trunk dead-branch primitive (GLB normal scale 2.0) is merged into the stem bark material (3.2). | Keeps one Trunk batch per LOD (the draw-call budget), as the TREES packer did. The visual effect on thin dead twigs is negligible. |
| D-4 | Impostor atlases are downsampled ×2 to 1024×512. | LOD2 is now tiny-tree only; this saves about 3.9 MB of base64. |
| D-5 | Alpha-to-coverage on the Sitka cut-outs only. | Crisp anti-aliased needle edges with MSAA. Oak, beech and pine are left byte-for-byte as they were, by scope. |
| D-6 | The foliage normal map is not embedded; roughness is ignored. | Same as TREES: Lambert materials. The packet's "matte roughness" request is moot under Lambert (already fully matte); crispness is handled by alpha-to-coverage and the GLB cutoff. |

## 4. Verification (Linux laptop; exact commands)

**Toolchain substitution:** the packet names `~/.dotnet/dotnet` and `~/.local/node/bin/node`, which **do not exist on this machine**. I used `/usr/bin/dotnet` (`global.json` selects SDK **8.0.133**) and node **v26.14.0** (`~/.local/share/vite-plus/bin/node`). The checkout is under `/home/jer`, so I set `NODE_OPTIONS=--no-warnings` to silence the known MODULE_TYPELESS warning.

| # | Check | Result |
|---|---|---|
| 1 | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` (in `Tools/MultiRackSitkaP1Lab`) | **PASS**: 0 warnings, 0 errors |
| 2 | `node build/2d-gate/module-graph.mjs` | **PASS**: 41 modules, acyclic, 1 module script tag (no new module; checks not relaxed) |
| 3 | `python3 -I -B src/Ui/multi/map/view25d/assets/pack-sitka3.py --workshop <workshop> --check` | **PASS**: block reproducible and provenance matches |
| 3b | Existing blocks: per-block SHA-256 against base `503556ee` | **IDENTICAL**: ASSET, GROUND, PINE, TREES, HEDGEROW, DEADWOOD, REGEN |
| 4 | Every unit suite in `tests/view25d-slice`, `view25d-assets`, `view25d-management-graphics/test-mg-units.mjs` and `view25d-hedgerows` | **27 PASS, 3 FAIL**; the same 3 fail on base `503556ee` at the same assertion |
| 5 | `git diff --check` | **PASS**: clean |
| 5b | `.p0ref` SHA-256 | **PASS**: `9a99f781…34b3` unchanged |
| 5c | Ports `:33767`, `:43649`, `:46593` | **PASS**: free (`ss -ltn`) |

Detail for check 4:

- New U25 `test-sitka-pass3-assets.mjs`: 30/30.
- Updated U18 `test-realistic-trees.mjs`: 23/23.
- `test-scots-pine-assets.mjs`: 32/32.
- `test-scots-pine-adapter-readiness.mjs`: 27/27.
- The three base failures:
  - `test-asset-geometry.mjs` ("Sitka/oak/beech report the asset render path…");
  - `test-asset-log-orientation.mjs` (null `reference`);
  - `test-mg-units.mjs` (4/119; identical FAIL list).

**Skipped per the packet:** full `2d-gate.sh`, screenshot matrices, `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, Unity.

## 5. Not verified / open items

1. **No browser render or screenshot, and no FPS, overdraw or GPU-memory measurement.** Alpha-to-coverage, the far-detail cost (D-1) and the real-time look are untested in Chromium or Edge.
2. **Crowns will look darker than the pass-1 Sitka.** This comes from the asset, not the integration. The mean foliage COLOR_0 luminance of the pass-3 LODs is 0.45–0.53, against 0.73–0.79 for pass 1. That is the pass-3 tier shading (dark tier cores) plus the LOD tint of 0.82, as designed in the workshop. The runtime composes it exactly as before (instance colour × vertex tint × map) and adds no extra darkening. Whether it reads too dark under the stand's Lambert lighting needs an **owner visual check**.
3. **Workshop status.** The manifest status still reads "PILOT CANDIDATE, stopped for owner visual sign-off". The packet (owner) directs this wiring. This is disclosed in the provenance and not resolved here.
4. **Bundle size.** The bundle grows by about 5.2 MB (`geometry.js` is now about 37.8 MB).
5. **Selection-tier and felling tints** compose with the vertex tint by multiplication, as for every realistic species. This was not visually verified.
6. **Process deviation.** The packet routes coordination to a DeepSeek V4.1 Flash coordinator. I (Claude Opus 5.5, the builder) did the read-only coordination myself: worktree setup, gate reproduction and this record. No separate coordinator agent ran.

## 6. Next step

An independent read-only review by GPT-6.2 Sol (or Gemini 4 Neon) on a fresh thread. The result goes to `review/multi-2d-sitka-pass3-assets-v1`, at `Docs/Handoffs/MultiRack-Simulation-20261208/view25d-sitka-pass3/INDEPENDENT-REVIEW.md`, with a verbatim `INTEGRATION DECISION: APPROVE` or `NEEDS CHANGES`. Stop before merge.
