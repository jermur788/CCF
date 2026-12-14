# Sitka Spruce Pass 6 & Sessile Oak Pass 4 (+ Option (a) Scaling Fix) — Build Handoff

**Task:** `view25d-sitka-p6-oak-p4-20261214`
**Status:** IMPLEMENTED — all required browser-free gates PASS; live Edge / WebGL rendering, frame-time / overdraw profiling, independent review, and Unity checks NOT TESTED.
**Branch:** `feat/multi-2d-sitka-p6-oak-p4-assets-20261214` (pushed to `origin`; **STOPPED BEFORE MERGE**)
**Base:** `35b967416fe14af67156080b1656db720947715b` (`origin/integration/2d-sim`, untouched; `origin/main` `bdeb6a324acaf4129c10fb0846faac8b64974360`, untouched)
**Executed by:** `antigravity_2/gemini-4-neon/high` (authorised primary-builder backup; see `routing-ledger.jsonl`)

Paths below are repository-relative. `<sitka-workshop>` denotes the read-only local `sitka-spruce-pass6` workshop and `<oak-workshop>` denotes the read-only local `sessile-oak-pass4` workshop (neither modified, moved, nor committed).

## What changed

| File | Change |
|---|---|
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-trees.py` | Updated Sitka spruce to Pass 6 (3 locked single-tier GLBs, embedded-image dedup of 4 Lambert PNGs, `VEC4` uint8 normalised `COLOR_0` -> RGB float, exact measured manifest dims, 2 MR PNGs verified/omitted) and sessile oak to Pass 4 (2 locked master GLBs 18k/22k, `exports/candidates/*-12k.glb` ignored, embedded-image dedup of 4 Lambert maps, float `COLOR_0` preserved, exact manifest dims, `alphaCutoff 0.5`, 2 MR maps verified/omitted); European beech Pass 4 R6 carried byte-identically under `CARRY_SHA256['beech']` |
| `.../view25d/assets/trees-provenance.json` | Regenerated (`sitkaPass6` and `sessileOakPass4` replace `sitkaPass5` and `sessileOakPass3`; `europeanBeechPass4` preserved) |
| `.../view25d/assets/README.md` | Updated Sitka Pass 6 and Sessile Oak Pass 4 documentation |
| `.../view25d/tree-manifest.js` | Added `OPEN_OAK_MAX_CROWN_STRETCH = 1.25` and optional `options.maxCrownStretch` to `treeTransforms` (Owner Ruling Option (a), display layer only) |
| `.../view25d/geometry.js` | Regenerated `TREES` block; data-driven Sitka `passLabel` (`pass6`); authored `p.alphaCutoff` + `baseAlphaTest` for MG-06 crown opacity (`0.45` Sitka/beech/pine, `0.50` oak); consistent cutout `normalScale`; wired `OPEN_OAK_MAX_CROWN_STRETCH` only for `sessile-oak` open-grown instances |
| `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-sitka-pass6.mjs` | New U27 (replaces `test-sitka-pass5.mjs`), 19 assertions |
| `.../tests/view25d-slice/test-oak-pass4.mjs` | New U28 (replaces `test-oak-pass3.mjs`), 22 assertions (incl. `COLOR_0` preservation / `vertexColors: true` and Option (a) scaling across 6 25-year & mature scenarios + non-open controls) |
| `.../tests/view25d-slice/run-view25d-slice-linux.sh` | Updated U27 and U28 entries |
| `.../tests/view25d-slice/test-realistic-trees.mjs`, `test-beech-pass4-r6.mjs`, `test-scots-pine-assets.mjs`, `test-scots-pine-adapter-readiness.mjs` | Updated TREES texture count (10 -> 12), Sitka Pass 6 / Oak Pass 4 pins, normal scales, and pass labels while retaining all Beech R6 digests |
| `.../tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | Updated hedgerow oak source GLB pin (`exports/sessile-oak-woodland-pass4.glb`) |
| `.../tests/view25d-tidy/test-tree-manifest.mjs` | Updated Sitka/Oak pass labels (`pass6` / `pass4`) and added `treeTransforms` Option (a) assertion |
| `.../tests/view25d-sitka-p6-oak-p4/check-sitka-p6-oak-p4-byte-identity.py` | Base (`35b96741`) vs candidate byte-identity audit confirming Beech R6 and all non-`TREES` blocks/files are byte-identical |
| `Docs/Handoffs/MultiRack-Simulation-20261214/view25d-sitka-p6-oak-p4/BUILD-HANDOFF.md` & `routing-ledger.jsonl` | This handoff and routing decision ledger |

Not changed: `surround.js`, `turntable.js`, `adapter.js`, `MultiRoutes.cs`, `SitkaP1.Ui.csproj`, `Core/**`, `wwwroot/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `.p0ref`, or any other UI surface. Zero new packages or dependencies.

## Packed Assets & Reference Dimensions

### Sitka Spruce Pass 6 (single full-quality tier 0; Pass 5 LOD1/LOD2 & impostors retired)

| Form (Variant) | Source GLB (`<sitka-workshop>/…`) | Triangles (Trunk + Crown) | Bytes | SHA-256 | Reference (`heightM / dbhM / crownBaseM / crownRadiusM`) |
|---|---|---:|---:|---|---|
| `interior` (`mature`) | `exports/sitka-spruce-interior-pass6.glb` | 27,882 (7,208 + 20,674) | 16,112,772 | `01465d7f935f970fe2454e9fee4149785942caac00d2c2b6ca4cbd9ec7bcbac5` | `22.0 / 0.39222668855121967 / 8.454825424585316 / 3.333264023972867` |
| `edge` (`dominant`) | `exports/sitka-spruce-edge-pass6.glb` | 30,316 (6,652 + 23,664) | 16,318,028 | `8c25c94b9966b57958ae64bea1b28092252bf568cb7bfd7742635923e630c38f` | `22.0 / 0.4502943915347926 / 1.7883357260658452 / 4.236278300884675` |
| `open` (`suppressed`) | `exports/sitka-spruce-open-pass6.glb` | 36,460 (7,592 + 28,868) | 16,747,576 | `f08c8c91d6164e7103713772e81ec14bcf3a04362efa613c0e93459ad9718eba` | `20.0 / 0.5854623345719586 / 0.3072122310785335 / 4.98229095428533` |

- Edge `+X` outward orientation with bounded deterministic jitter (`SITKA_EDGE_YAW_JITTER_RAD`, ±15°) preserved.
- Materials: `Sitka scales` -> `sitka-spruce-bark` (OPAQUE, normalScale `1.12`, `vertexColors: true`), `Sitka needles` -> `sitka-spruce-foliage` (MASK `0.45`, double-sided, normalScale `0.84`, `vertexColors: true`).

### Sessile Oak Pass 4 (single full-quality master tier 0; `exports/candidates/*-12k.glb` ignored)

| Form (Variant) | Source GLB (`<oak-workshop>/…`) | Triangles (Trunk + Crown) | Bytes | SHA-256 | Reference (`heightM / dbhM / crownBaseM / crownRadiusM`) |
|---|---|---:|---:|---|---|
| `interior` / woodland (`mature`, `dominant`, `suppressed`) | `exports/sessile-oak-woodland-pass4.glb` | 18,000 (1,206 + 16,794) | 6,834,176 | `092cd7c69c6946dccb1e80dee7f0ac875a88632f31828c46c5962fd7b73d7e72` | `20.0 / 0.4 / 8.0 / 3.2` |
| `open` (`open`) | `exports/sessile-oak-open-pass4.glb` | 21,999 (882 + 21,117) | 7,158,204 | `2da6c72a1b917932b6be45fa679ed62839b84024d1f3df3d1a6679d038f24768` | `16.0 / 0.68 / 3.0 / 6.0` |

- **Vertex-colour (`COLOR_0`) preservation:** Both master GLBs carry float VEC3 `COLOR_0` darkening the bright leaf atlas to overcast Irish green (leaf mean `~0.07–0.09`, min `< 0.02`, max `> 0.72`; crown boughs mean `< 0.07`). `pack-trees.py` preserves `COLOR_0` intact and both stand and hedgerow Three.js oak materials enforce `vertexColors: true`.
- Materials: `M_OakBark` -> `sessile-oak-bark` (OPAQUE, normalScale `1.0`), `M_OakBranch` -> `sessile-oak-branch` (OPAQUE, shared bark maps, normalScale `1.0`), `M_OakFoliage` -> `sessile-oak-foliage` (MASK `0.50`, double-sided, normalScale `1.0`).
- Adjoining-racks exposed-boundary rule (`oakGrowthFormAt` / `rackExposedEdges`) preserved; countryside hedgerow oaks remain on the woodland form (`crownFitXZ = 1`, `3.200 <= 6.87 m`, `surround.js` untouched).

### Texture Deduplication & Payload Summary

| Species | Raw GLB Images (on disk) | Embedded Lambert Maps (once in `TREES`) | Verified & Omitted MR Maps | Raw Image Savings |
|---|---:|---:|---|---:|
| Sitka Spruce Pass 6 (3 GLBs, 49,178,376 B) | 42,622,836 B (3 × 6 PNGs) | 12,480,067 B (4 PNGs: 1k `plate-color`/`normal`, 2k `spray-color`/`normal`) | `plate-mr`, `spray-mr` (1,727,545 B × 3) | 30,142,769 B (70.7%) |
| Sessile Oak Pass 4 (2 GLBs, 13,992,380 B) | 11,042,688 B (2 × 6 images) | 5,460,389 B (1k bark JPEG × 2, 2k leaf PNG + JPEG normal) | `oak_bark_mr_1k`, `oak_leaf_mr_1k` (60,955 B × 2) | 5,582,299 B (50.6%) |
| European Beech Pass 4 R6 (carried byte-identical) | 19,688,552 B (2 × 6 images) | 8,295,486 B (4 × 2k maps, unchanged) | `beech_bark_mr_2k`, `beech_leaf_mr_2k` | 11,393,066 B (57.9%) |

- **`TREES` generated block:** `44,381,999` bytes, SHA-256 `f608761f7c8884e13e0926a7d1c698e3a77be72e25b646e91f29cdabc94a2cf2`.
- **`TREES` binary blob:** `6,965,932` bytes (view dedup saved `2,607,986` bytes across `60` views).
- **`geometry.js`:** `72,330,239` bytes (`cc6228d2e352c627d211f5c618f92ee3d4903949d1d3f91b6e3c38fbc1db6b4b`).
- **`trees-provenance.json`:** `48,198` bytes (`1ad2531caebb67e9508ffc38909c13ce22878f2750d539c4834f7764f31d12dc`).
- **Per-species `CARRY_SHA256`:**
  - `sitka-spruce`: `0b7417224e8dcd51e3153b671abc140b323ab335befe43c55d09e086ee3d0b28`
  - `sessile-oak`: `6d23f997e5a0e8576fbab7d60698e4e498d9cab7696b5a4164d87202f0f1cd8a`
  - `beech`: `b8ede77f14947e0147e3a63bb7406b3c76341e12819f09add29a56d86bd3bc35` (**byte-identical to base**)

## Owner Ruling Option (a) — Open-Grown Oak Display-Layer Scaling Fix

Implemented strictly in `tree-manifest.js` (`OPEN_OAK_MAX_CROWN_STRETCH = 1.25`, optional `options.maxCrownStretch` on `treeTransforms`) and `geometry.js` (applied only when `speciesId === 'sessile-oak' && growthForm === 'open'`):

- Trunk scale stays strictly engine-driven: `[D / d, H / h, D / d]`.
- Crown vertical scale stays strictly engine-driven: `sy = (H - B) / (h - b)`, with `crownYOffset = B - b * sy` so the drawn crown spans exactly `B..H` with zero trunk/crown detachment.
- Crown radial scale: `sx = max(R / r, sy / OPEN_OAK_MAX_CROWN_STRETCH)`.
  - At Year-25 (`H = 10.79, B = 4.10, R = 1.23`): raw stretch `2.51×` -> capped at `1.25×` (drawn radius `2.47 m`, natural spreading dome aspect `2.71` vs ref `2.17`).
  - At native / wide mature open oak (`H = 16, B = 3, R = 6` or `H = 18, B = 3.4, R = 8`): `sy / (R / r) <= 1.25` -> `sx = R / r` untouched.
- Woodland oak, Sitka spruce (all 3 forms), European beech (both forms), Scots pine, and V2 fallbacks are completely untouched. Zero engine math changes.

## Verification Summary (Observed Results)

Protected ports `:33767`, `:43649`, `:46593` untouched; no servers or browsers launched.

| Gate | Command / Scope | Result |
|---|---|---|
| Build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` (SDK 8.0.133) | **PASS** — 0 Warning(s), 0 Error(s) |
| Module graph | `node build/2d-gate/module-graph.mjs` | **PASS** — 46 modules, acyclic, all reachable from `main.js`, 1 module script tag |
| Packer `--check` (workshop rebuild) | `pack-trees.py --workshop <sitka-workshop> --oak-workshop <oak-workshop> --check` | **PASS** — 13/13 CHECK PASS (Sitka/Oak rebuilt, Beech carried byte-identical, all 7 non-TREES blocks byte-identical) |
| Packer `--check` (all-carry) | `pack-trees.py --check` | **PASS** — 13/13 CHECK PASS |
| Byte-identity audit | `check-sitka-p6-oak-p4-byte-identity.py 35b967416fe14af67156080b1656db720947715b --worktree` | **PASS** — 19/19 PASS (8 non-TREES blocks, 18 `assets/` + 5 `vendor/` blobs, `surround.js`, `turntable.js`, Beech 4 models / 2 materials / 4 textures / 8 provenance records / digest `b8ede77f14947e01...`) |
| `test-realistic-trees.mjs` (U18) | Targeted Node suite | **PASS** — 28 assertions |
| `test-beech-pass4-r6.mjs` (U29) | Targeted Node suite | **PASS** — 29 assertions |
| `test-sitka-pass6.mjs` (U27) | Targeted Node suite | **PASS** — 19 assertions |
| `test-oak-pass4.mjs` (U28) | Targeted Node suite | **PASS** — 22 assertions |
| `test-scene-material-reuse.mjs` (U30) | Targeted Node suite | **PASS** — 17 assertions |
| `test-hedgerow-hawthorn-oak-beech.mjs` | Targeted Node suite | **PASS** — 35 assertions |
| `test-hedgerow-deblob.mjs` | Targeted Node suite (Linux Node) | **PASS** — 44 assertions |
| `test-tree-manifest.mjs` | Targeted Node suite | **PASS** — 22 assertions |
| 2.5D slice runner (`SKIP_DRIVE=1`) | `run-view25d-slice-linux.sh` U01–U30 (28/30 Windows Node + U22 18 & U24 48 on Linux Node) | **PASS** — 30/30 units passing |
| `.p0ref` integrity | `SitkaLab.Core.dll` SHA-256 | **PASS** — `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` unchanged (`build-p0-core-ref.sh` never run) |
| Workshop read-only integrity | Before/after recursive SHA-256 inventory (431 files across both workshops) | **PASS** — `5df2f5fe2114d59208203f6f13c5853cd4c63838fbf21552ddc61205b9b49cff` byte-identical |
| Diff / fence / privacy | `git diff --check`, file-fence audit, privacy scan | **PASS** — clean, zero forbidden edits, zero personal names or host paths |

**Explicitly skipped (per task packet):** Live browser/Edge launch, `js-reconstruct.mjs`, `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, full `2d-gate.sh`, and Unity.

## Known Unverified Items

1. Live WebGL / Edge rendering, Sitka Pass 6 alpha-cutout overdraw (`28.1×–41.2×`) in a 200–300 tree stand, normal-map tangent handling on backfaces, and visual calibration beside Oak Pass 4 and Beech Pass 4 R6 remain to be profiled/verified in Edge.
2. Independent cross-family review has not yet run on this branch head.
