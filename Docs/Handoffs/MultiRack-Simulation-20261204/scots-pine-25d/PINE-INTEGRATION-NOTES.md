# Scots pine 2.5D integration notes

Task `mrk-multi-2d-scots-pine-25d-v1`. Notes on the asset inputs and the integration choices. The builder handoff is in
`BUILDER-HANDOFF.md`.

## Source and hashes

Workshop: `/media/jer/ZX20/CCF-Asset-Workshop/Realistic-Tree-Pilot-20261202` (Scots pine polish pass 3). `pack-pine.py`
pins every input below and stops with `PACK-PINE FAIL` if any hash differs.

| Input | SHA-256 |
|---|---|
| `exports/scots-pine-mature-lod0.glb` | `747a1651b546f17a35cc9f0be6c3cae4720e167934c74d7c91d6a056dc12e666` |
| `exports/scots-pine-mature-lod1.glb` | `100ec967e23f68cb254f6339966648c75c01bd28ee533bfcad28a644464d7686` |
| `exports/scots-pine-mature-lod2.glb` | `988e2f3586c7cb45ad44e9f3cb2baf65e3f33c149926bb08a7a896e8892a5156` |
| `exports/scots-pine-mature-seed02-lod0.glb` | `d4a624d7482a246c0f4fb08b77bfcafdd341f54631e34563280f4430a57cd5e3` |
| `exports/scots-pine-mature-seed02-lod1.glb` | `273b4cf111825d31e18aea429ff905e6a28c385617f38a03c2edb9813e0a3f4d` |
| `exports/scots-pine-mature-seed02-lod2.glb` | `ac8d6872cca9c52b5135d9e28e2535f8a95c57a48dc3e7a1b7b7ae33de3ba98b` |
| `exports/scots-pine-mature-seed03-lod0.glb` | `3332f776fad7437be383e6f474707dcad549bf600b39b1a2e20a706bb66cdc1f` |
| `exports/scots-pine-mature-seed03-lod1.glb` | `e41449b2467e49e2c813b317c3b3812ce4db0aa7c9ba662f15e7a82c5762a1bd` |
| `exports/scots-pine-mature-seed03-lod2.glb` | `d15d969c15ed9bc42858e9bfed696b246441e1221f54bb7761553db2e5dfa457` |
| `textures/pine/pine_bark_lower_albedo_1k.jpg` | `1ce5360af8970dace873950fd6df348b02f6d659eb2a7e47e0ee10333770f377` |
| `textures/pine/pine_bark_lower_nor_gl_1k.jpg` | `7172a451bf6a84166cdf2a8b2adbfe701ae98a255f2cf87b2046191312d8384b` |
| `textures/pine/pine_bark_upper_albedo_1k.jpg` | `cbc9422669a12cd807f49e160c29c7a173401d583464856d7a8bb88333fdaf59` |
| `textures/pine/pine_bark_upper_nor_gl_1k.jpg` | `0ab2722da68651710c22fee5f02a6f633e53137d3983c15ce58bb371e13aa9bd` |
| `textures/pine/pine_foliage_albedo_1k.png` | `6db8c90ce2f7f609fde5aa59bbbe02957ce41808310d0da7efb035f2e48546a3` |
| `textures/pine/pine_foliage_normal_1k.png` | `70292c2aba593e30dc8bd1b3274b098b9203f16e7f36ca427563ccb3de98a3db` |

Consistency checks:
- The nine GLB hashes match both `exports/asset-manifest.json` (`assets[]`, speciesId `scots-pine`) and
  `exports/SHA256SUMS.txt` (`sha256sum --check`: 9/9 OK).
- `reports/pine-pass3-baseline.sha256` lists different pine hashes, for example LOD0 `41dd57…` and upper albedo `152285…`.
  This is expected: `reports/PINE-REPORT.md` says that file is the checksum of everything present **before** pass 3 ran. It is not a
  record of the pass 3 output.
- All nine GLBs embed the same six images. Each embedded image is byte-identical to its standalone 1k file; the converter
  checks this for every GLB and records `byteIdenticalToGlbImageIn: 9` in `pine-provenance.json`.
- The manifest's own bytes are not pinned because its status text changes at owner sign-off. Its values are
  cross-checked instead: `scotsPine.referenceDimensions` must equal the constants, and every pine asset entry's sha256 must
  equal the pin. The hash at generation time (`dad7b2cd…`) is recorded under `manifestAtGeneration`, which `--check`
  ignores.
- Licence: workshop `reports/PROVENANCE-AND-LICENCES.md` §15–16. The geometry and needle atlas are original. The lower
  bark comes from Poly Haven `pine_bark` (CC0) and the upper bark/branch from Poly Haven `japanese_zelkova_bark` (CC0),
  both regraded. Publication and licensing acceptance remain a separate owner gate.

## Seed → art variant mapping

| Workshop seed | Generator seed | Files | Art variant label | LOD0 / LOD1 / LOD2 triangles |
|---|---|---|---|---|
| `pine_seed_01` | 3 | `scots-pine-mature-lod{0,1,2}.glb` | `mature` | 9,628 / 2,794 / 410 |
| `pine_seed_02` | 9 | `scots-pine-mature-seed02-lod{0,1,2}.glb` | `dominant` | 8,280 / 2,460 / 358 |
| `pine_seed_03` | 14 | `scots-pine-mature-seed03-lod{0,1,2}.glb` | `suppressed` | 9,664 / 2,752 / 402 |

The labels reuse `ASSET_TREE_VARIANTS` and are art variants only. They never express dominance, suppression or any
ecological class. Each pine picks its seed with `visualHash(treeId) % 3`, the same stable display hash used for yaw and
tint. A special case is needed because the procedural pine crown has one variant (`CROWN_KINDS.pine.variants = 1`), so
the V2 expression `variant % 3` would put every pine on `mature`. Sitka, oak and beech still use `variant % 3`, and their
choice is unchanged.

## Reference dimensions

All nine models use the Pass 3 manifest reference: height `h = 20.0 m`, DBH `d = 0.36 m`, crown base `b = 11.8 m`,
crown radius `r = 3.1 m`. The radius uses the p99 visible-spread definition; Sitka, oak and beech use p95. The existing
`assetTreeTransforms` formula is applied unchanged: trunk `[D/d, H/h, D/d]`, crown `[R/r, (H−B)/(h−b), R/r]`, lifted by
`B − b·sy`. The reference values come from the manifest, not from measured bounding boxes.

Unlike V2, the pine geometry does not end exactly at the reference envelope. This is an art calibration: card tips and
hanging pads extend past it. Measured envelopes, also stored in `pine-provenance.json`:

| Model | Crown y min | Crown y max | Max card radius |
|---|---|---|---|
| mature LOD0 / 1 / 2 | 10.93 / 10.63 / 10.24 | 20.61 / 20.75 / 21.01 | 4.03 / 4.09 / 4.69 |
| dominant LOD0 / 1 / 2 | 11.41 / 11.38 / 11.01 | 20.30 / 20.52 / 20.80 | 3.83 / 3.96 / 4.60 |
| suppressed LOD0 / 1 / 2 | 10.87 / 10.84 / 10.64 | 20.65 / 20.83 / 20.92 | 3.59 / 3.73 / 4.35 |

So the reference landmarks land exactly on the authoritative H/D/R/B (U03, max error 2.1e-6). The drawn foliage tips
reach about (geometry max − 20)·sy above H: roughly 0.3–1.0 m for a 20 m tree and up to about 1.7 m for a tall
long-crowned tree at LOD2. That is above the 0.5 m `OVERHEAD_CLEARANCE_M` for the canopy-height marks. See the known
limitations in the handoff.

## LOD2 decision

LOD2 is embedded. It belongs to the same approved Pass 3 export and keeps the three-LOD contract that
`createAssetTreeLayer` requires, because every species/variant/LOD must resolve. It has no impostor atlas: LOD2 reuses the
atlas "cluster" cell, as the workshop manifest describes. `ASSET_LOD_RULES` and the budgets are unchanged.

## Material / texture key mapping

| GLB material (node) | Shared texture key | Runtime material (one per mount) |
|---|---|---|
| `M_PineBarkLower_1k` (Trunk) | `scots-pine-bark` + `scots-pine-bark-normal` | `asset-scots-pine-bark`: Lambert, map (sRGB JPEG), normalMap scale 1.4, `vertexColors` |
| `M_PineBarkUpper_1k` (Trunk) **and** `M_PineBranch_1k` (Crown) | `scots-pine-bark-upper` + `scots-pine-bark-upper-normal` | **one shared** `asset-scots-pine-bark-upper`: Lambert, normalMap scale 1.0, `vertexColors` |
| `M_PineFoliage_1k` (Crown) | `scots-pine-foliage` + `scots-pine-foliage-normal` | `asset-scots-pine-foliage`: Lambert, alphaTest 0.45 (= GLB MASK cutoff), DoubleSide, opaque pass, normalMap scale 0.8, `vertexColors` |

- `pack-pine.py` checks that the upper-bark and branch materials sample the same image pair with identical parameters in
  all nine GLBs, then emits one texture key for both.
- **COLOR_0:** every pine primitive carries an RGB `COLOR_0` tint (about 0.39–1.0). The manifest defines the pine materials
  as "baseColor × COLOR_0 tint": it dulls the orange just above the bark transition, darkens fine twigs, and darkens the
  underside of each foliage pad. The tint is quantised to uint16 like the UVs and multiplied in through `vertexColors`.
  Three r180 multiplies vertex colour by `instanceColor`, so the per-tree tint, dim and selection shade still apply. Only
  the pine materials enable `vertexColors`.
- Roughness/metallic factors and `KHR_materials_specular` are ignored. The stand view uses Lambert materials for every
  asset species.
- Six pine textures are embedded once each (about 2.9 MB raw, 5.7 MB generated block including geometry). The runtime
  creates one `Texture` per key per mount and one material per texture key. Every pine instance and LOD shares them, with
  no per-tree copies.
- The JPEG textures have `meanHex: null` because there is no stdlib JPEG decoder; the species-summary reads are
  null-safe. The PNG foliage mean is `#4e5b45`.

## Pre-existing test correction

`tests/view25d-slice/test-species-geometry.mjs` failed at base `610d9296` on `built.counts.cropHalos === 2` (actual 1).

- The fixture has exactly one living `isCrop` tree (`MA-A-0005`, sessile oak k = 0). The felled `MA-A-9001` is
  `isCrop: false`.
- The production code pushes one `cropHalos` entry per crop tree (`if (item.isCrop) cropHalos.push(...)`).
- History: the expectation `=== 2` came from `00131597` (asset v2), when each crop tree pushed **two** halos, one at the
  ground and one floating at the canopy. `05c4356a` (MG-01, owner-approved management graphics) deliberately retired the
  floating canopy halo ("trunk collars and floating canopy halos retired"). From then on one crop tree draws one halo, and
  the test was not updated.

So this was a stale expectation, not a regression. The test now expects `1`, with a two-line comment. Crop-halo
production behaviour was not changed.
