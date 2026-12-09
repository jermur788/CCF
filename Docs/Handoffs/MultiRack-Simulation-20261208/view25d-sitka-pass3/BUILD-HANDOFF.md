# BUILD HANDOFF: Sitka spruce Pass 3 ("Crisp Tiers") in the 2.5D stand view

**Task:** `multi-2d-sitka-pass3-assets-v1` · **Date:** 2026-12-09 · **Builder:** Claude Opus 5.5 (local laptop session)

**Status:** REPAIR 2 BUILT (owner-authorised), ready for a fresh independent re-review. Not merged and not integrated. Unity was not run.

| Field | Value |
|---|---|
| Repository / tool | `jermur788/CCF`, `Tools/MultiRackSitkaP1Lab` |
| Base | `origin/integration/2d-sim` @ `503556ee737b166789fbb439a58581877d40197c` (fetched; matched the packet's expected SHA) |
| Feature branch | `feat/multi-2d-sitka-pass3-assets-v1`: round 0 `d4e275dd`, Repair 1 `7c33255e`, then the Repair 2 commit on top (SHA: see `git log` / the final report) |
| Reviews | GPT-6.2 Sol, `review/multi-2d-sitka-pass3-assets-v1`: `b55997d2` NEEDS CHANGES (R1–R5, repaired in section 7); delta re-review `0bf9b927` R1–R5 PASS, NEEDS CHANGES (R6–R8, repaired in section 8). |
| Protected `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360`, untouched |
| `.p0ref` | copied from an existing worktree; `SitkaLab.Core.dll` SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged; `build-p0-core-ref.sh` not run) |
| Workshop source (read only) | `<CCF-Asset-Workshop>/Realistic-Tree-Pilot-20261202/` (`reports/SITKA-PASS3-REPORT.md`, `exports/asset-manifest.json`). It is passed to the packer with `--workshop`; nothing was written there. |

## 1. What changed

### 1.1 New offline packer and generated block

- **`src/Ui/multi/map/view25d/assets/pack-sitka3.py`** (Python stdlib only). It reuses the `pack-assets.py` helpers and the strict `pack-trees.py` tree parser, both imported by path. It does the following:
  - pins the 9 interactive LOD GLBs and 6 textures by SHA-256;
  - cross-checks the workshop manifest: hashes, triangles, `sitkaPass3.growthForms` dimensions, and visible p95 radii;
  - writes a separate **`GENERATED SITKA3 PAYLOAD`** block placed right after TREES, so HEDGEROW and DEADWOOD keep their order and REGEN stays last;
  - supports `--check`, which is reproducible.
- **`assets/sitka3-provenance.json`**: all pins, per-model table, LOD slots, the derived far LOD and its approval note, and materials. No machine path is recorded.
- **Every existing generated block is byte-identical to base.** A per-block SHA-256 comparison against `503556ee` was IDENTICAL for ASSET, GROUND, PINE, TREES, HEDGEROW, DEADWOOD and REGEN.

**Sitka LOD slots, per growth form** (interior, edge, open):

| Slot | Model | When it is drawn |
|---|---|---|
| 0 | LOD0 GLB | close-up (unchanged LOD0 rules and budget) |
| 1 | LOD1 GLB | mid (unchanged LOD1 rules and budget) |
| 2 | **far LOD derived offline from LOD1** | normal stand zoom, and every budget-demoted tree |
| 3 | LOD2 GLB (120-triangle impostor) | **tiny only:** crowns under 40 px (hysteresis 48 px), on- or off-screen (Repair 2 removed the off-screen shortcut, R7) |

The slot-2 derivation is the method you approved for the pass-1 Sitka far LOD on 2026-12-06: trunk kept, crown branch tubes dropped, every 3rd foliage card kept and enlarged ×1.5. It yields 768 / 832 / 736 triangles (pass 1: 718). **The owner confirmed applying it to Pass 3 on 2026-12-09** (D-1; recorded in `sitka3-provenance.json` `derivedLodApproval`).

### 1.2 Runtime (`geometry.js`, hand-written part)

**Payload and models**

- `decodeSitka3Payload()`; SITKA3 is only used when TREES decoded, because it shares the TREES Sitka bark image.
- SITKA3 models live in their own table. `modelFor('sitka-spruce', …)` serves them (art labels = interior; `edge`; `open`; slots 0–3) while the SITKA3 group is usable. The TREES pass-1 Sitka models, materials and atlas stay intact as the fallback. `assets.models` remains the TREES-based table, with 45 models as on base.

**Own texture readiness group `sitka3`**

- The group holds the pass-3 needle atlas and the three impostor atlases. Each has its **own key** (`sitka-spruce-pass3-foliage`, `sitka-spruce-impostor-{interior,edge,open}`), so no key or decoded-image cache entry is shared with the pass-1 atlas.
- While the group is pending, only Sitka is hidden (pick proxies only, no flash). Oak, beech and the ground follow CORE as before.
- If SITKA3 fails, Sitka draws the TREES pass-1 models, and CORE is never affected.
- New API: `sitka3State`, `whenSitka3Ready`, and the getters `sitkaGrowthForms` and `tinyLodSpecies`.
- The adapter adds `s3-<state>` to the scene key and rebuilds once when the group settles (only if CORE is ready and the key changed).

**Materials:** one per key, shared by every form, LOD and instance.

| Material | Use | Settings |
|---|---|---|
| `asset-sitka-spruce-pass3-bark` | Stem plus merged dead branches | GLB normal scale 3.2 |
| `asset-sitka-spruce-pass3-branch` | Crown branch tubes | Normal scale 2.0 |
| `asset-sitka-spruce-pass3-foliage` | Needle cards | Cut-out 0.45 = GLB MASK; `DoubleSide`; COLOR_0 tier-shading tint × per-tree instance colour |
| `asset-sitka-spruce-impostor-{interior,edge,open}` | Tiny-tree impostors | Cut-out 0.5 = GLB default |

- The cut-outs use **alpha-to-coverage**, because the stand canvas has MSAA on.
- The crown-transparency toggle scales each cut-out's own cutoff (`userData.baseAlphaTest`), switches alpha-to-coverage off while see-through, and restores both.
- Oak, beech and pine materials are unchanged.

**Engine-driven scaling:** `assetTreeTransforms` is unchanged. Each form carries its own reference; `crownRadiusM` is the measured visible p95.

| Form | Height | DBH | Crown base | Visible crown radius (p95) |
|---|---:|---:|---:|---:|
| Interior | 22 m | 0.34 m | 8.0 m | **2.63 m** |
| Edge | 22 m | 0.38 m | 1.7 m | **3.42 m** |
| Open-grown | 20 m | 0.50 m | 1.1 m | **3.94 m** |

The engine values `heightM`, `dbhCm`, `crownBaseM` and `radiusM` still drive trunk and crown independently. There is no forestry math in JS.

**Growth-form display rule** (`sitkaGrowthForm`, `nearestRackEdge`). This is presentation only.

- **Edge:** the stem is within `clamp(0.75 × engine crown radius, 1.5, 3.0)` m of its rack polygon boundary. The model's open +X side is yawed to face out across the nearest boundary edge, plus a deterministic ±15° variation per tree.
- **Open:** otherwise, if engine crown base / height ≤ 0.2.
- **Interior:** every other tree.

**LOD:** `ASSET_LOD_RULES` keeps every existing threshold and budget, and adds `tinyEnterPx` 40 and `tinyExitPx` 48.

- The tiny LOD 3 is applied after the budgets, and only by projected size (on- or off-screen). Budgets only ever demote to the far LOD 2, so a large crown never shows the impostor; off-screen large Sitka keep LOD 2, like every species.
- Buckets for LOD 3 exist only for groups whose models have it. `stats()` arrays now have 4 entries.
- `setUniformLod(3)` and `forceAssetLod(3)` map species without LOD 3 to LOD 2.

**Picking:** Sitka joins `PICKABLE_ASSET_BARK_SPECIES`, so opaque bark batches are tree pick targets with the pine lookup contract. Alpha cut-out cards (needles, impostors) are never pick targets.

### 1.3 `adapter.js`

- The SITKA3 readiness rebuild and its scene-key part.
- `forceAssetLod` accepts 3.
- `assetTreeSample` reports `growthForm`.

### 1.4 Tests (`tests/view25d-slice/`)

**New: `test-sitka-pass3-assets.mjs` (U25, 39 assertions), registered in `run-view25d-slice-linux.sh`.** It covers:

- block identity and position, and the 24 model keys from exactly the 9 GLBs;
- the slot mapping and triangles, per-form references, the derived-LOD disclosure;
- the own-key atlases and their bytes, the shared bark, and no machine path;
- materials, alpha-to-coverage, the transparency toggle, the growth-form rule, exact transforms and edge orientation;
- **R1** LOD behaviour at 100 / 44 / 36 / 44 / 50 / 200 / 300 px, off-screen and uniform, plus the cost ratio;
- **R4** picking grid;
- **R2** single impostor failure, the pending group, **R3** remount, the SITKA3 and TREES decode fallbacks, and exactly-once disposal (49 resources).

**Updated: assertions tied to the replaced pass-1 Sitka or to the new contract.** Each change is commented in the test.

| Test | Change |
|---|---|
| `test-realistic-trees.mjs` | Sitka `modelFor` serves SITKA3 while oak and beech serve TREES, and the TREES block is still checked byte for byte. Shared-normal count is 4 (adds the kept pass-1 bark). Transforms use each record's own reference. Batches are counted per growth-form group. |
| `test-scots-pine-assets.mjs` | The Sitka LOD0 is pass 3: `asset-sitka-spruce-pass3-bark`, normal scale 3.2, 8,118 triangles. |
| `test-scots-pine-adapter-readiness.mjs` | The cold mount parks 20 "core-bucket" images: 16 CORE plus 4 SITKA3, which this test does not classify separately. |
| `test-scots-pine-picking.mjs` | The pick list also holds 6 Sitka bark batches (trunk and branch at LOD 0/1; trunk at LOD 2/3). Pine counts are unchanged; Sitka lookups are checked for alignment too. |

## 2. Copied / packed files (masters were never read)

| GLB | Form | Runtime slot(s) | Triangles | Bytes | SHA-256 |
|---|---|---|---:|---:|---|
| `sitka-spruce-mature-lod0.glb` | interior | 0 | 8,118 | 3,516,300 | `c032a4c9a36c2f6e7c8df63dd36a2d2601243678a06013f91af42945875d1ff3` |
| `sitka-spruce-mature-lod1.glb` | interior | 1, and 2 derived (768) | 2,230 | 3,058,728 | `e73912c874795983c39f6f76ce1e19d67df3f30be7002a8b4380f7d996da091b` |
| `sitka-spruce-mature-lod2.glb` | interior | 3 (tiny) | 120 | 2,208,748 | `074e4f56580c7199bf850c725c1af15e4224954de6c845a32c28d58fba073632` |
| `sitka-spruce-mature-edge-lod0.glb` | edge | 0 | 10,276 | 3,690,464 | `4ac172b73da7f6434c7a7340ee073dc0941ef9b0273d5c9bda3da3dc6603813c` |
| `sitka-spruce-mature-edge-lod1.glb` | edge | 1, and 2 derived (832) | 2,726 | 3,097,068 | `bfe0a990f1b5a04e0e8e3aa6834cf03c9ff89923b148113c7d4ca27bffb4f8f8` |
| `sitka-spruce-mature-edge-lod2.glb` | edge | 3 (tiny) | 120 | 2,847,680 | `132a868523efe06df87d4488f6c145240befb7d55daaded4055faae1f9c5056f` |
| `sitka-spruce-mature-open-lod0.glb` | open | 0 | 10,600 | 3,656,756 | `20e1d98080a256bb1b6bc355e8a65640d8b74ceca22a9401a3015995443e59a5` |
| `sitka-spruce-mature-open-lod1.glb` | open | 1, and 2 derived (736) | 2,862 | 3,099,428 | `e1479f8a1929eb18b612ed69ffd6131c12849caa156698933f61ad77d117b662` |
| `sitka-spruce-mature-open-lod2.glb` | open | 3 (tiny) | 120 | 2,598,624 | `3aae53d59f0a8a9a7e6a51fec05890ecf133e57b8a5bd058a3713acf022ec05d` |

The GLB byte sizes include their own embedded images; only geometry and the four atlases below are packed.

| Texture key | Source | Embedded |
|---|---|---|
| `sitka-spruce-pass3-foliage` | `sitka_foliage_albedo_1k.png` `c10de6b0…` | byte-for-byte, 1,088,404 B |
| `sitka-spruce-impostor-interior` | `sitka_impostor_albedo.png` `56c1d30c…` (2048×1024) | 1024×512, 382,939 B, `ed20786d…` |
| `sitka-spruce-impostor-edge` | `sitka_edge_impostor_albedo.png` `16c3dafa…` | 1024×512, 560,714 B, `37f4fb5b…` |
| `sitka-spruce-impostor-open` | `sitka_open_impostor_albedo.png` `7a920b7b…` | 1024×512, 507,793 B, `a85147c9…` |
| `sitka-spruce-bark` | `sitka_bark_albedo_1k.jpg` `3ac55492…` | shared with the TREES key, not embedded |
| `sitka-spruce-bark-normal` | `sitka_bark_nor_gl_1k.jpg` `7172a451…` | shared with PINE `scots-pine-bark-normal`, not embedded |

**Block size:** generated block 5,292,259 B, SHA-256 `2b56ef287907273c06c14263f7ef20df7fae468a86102162af1e29a5e87947b9`. Inside it: geometry blob 1,390,808 B and embedded textures 2,539,850 B, before base64. `geometry.js` is now 37,872,768 B, about 5.3 MB more than base.

## 3. Decisions for the reviewer and owner

| ID | Decision | Why / alternative |
|---|---|---|
| D-1 | **Far LOD 2 = derived from each form's Pass 3 LOD1** (every 3rd card ×1.5). The impostor is kept for tiny trees only. **CONFIRMED by the owner 2026-12-09.** | This replaces the round-0 far-detail budget, which review R1 showed put the impostor on large crowns and cost 2.4–2.6× base. The derivation uses only the LOD1 GLB (within the "interactive LOD0/1/2 only" rule). It is the owner-approved 2026-12-06 method, with milder parameters to keep the tiers crisper than pass 1's every 4th card ×1.8. The owner confirmed applying it to Pass 3 in the Repair 2 authorisation (2026-12-09). |
| D-2 | The growth-form rule treats the rack polygon boundary as "open space / racks", and crown base / height ≤ 0.2 as open-grown. | These are the only display-side signals. Every rack boundary counts as open, including a stocked neighbouring plot. Thresholds are presentation constants. |
| D-3 | The Trunk dead-branch primitive (normal scale 2.0) is merged into the stem bark material (3.2). | One Trunk batch per LOD, as TREES does. |
| D-4 | Impostor atlases are downsampled ×2 to 1024×512. | They are tiny-tree only; this saves about 3.9 MB of base64. |
| D-5 | Alpha-to-coverage on the Sitka cut-outs only. | MSAA anti-aliased needle edges; the other species are out of scope. |
| D-6 | The foliage normal map is not embedded; roughness is ignored. | Lambert materials, as TREES. |
| D-7 | The pass-1 Sitka foliage image still loads with CORE, as on base. | It keeps the R2 fallback immediate. The cost is one extra 1k texture in memory. |

## 4. Verification (Linux laptop; exact commands)

**Toolchain substitution:** the packet names `~/.dotnet/dotnet` and `~/.local/node/bin/node`, which do not exist here. I used `/usr/bin/dotnet` (`global.json` selects SDK **8.0.133**) and node **v26.14.0** (`~/.local/share/vite-plus/bin/node`) with `NODE_OPTIONS=--no-warnings`, because of the known MODULE_TYPELESS warning in checkouts under `/home/jer`.

| # | Check | Result (Repair 2; Repair 1 was the same apart from U25 39/39) |
|---|---|---|
| 1 | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS**: 0 warnings, 0 errors |
| 2 | `node build/2d-gate/module-graph.mjs` | **PASS**: 41 modules, acyclic, 1 module script tag (no new module) |
| 3 | `python3 -I -B src/Ui/multi/map/view25d/assets/pack-sitka3.py --workshop <workshop> --check` | **PASS** |
| 3b | Existing blocks: per-block SHA-256 against base | **IDENTICAL**: all seven |
| 4 | Every unit suite in `view25d-slice`, `view25d-assets`, `view25d-management-graphics/test-mg-units.mjs`, `view25d-hedgerows`, plus `crop-turntable/turntable.test.mjs` | **28 PASS, 3 FAIL**; the 3 are the same failures as base `503556ee`, at the same assertion |
| 5 | `git diff --check` / `.p0ref` SHA-256 / ports `:33767`, `:43649`, `:46593` | **PASS** / unchanged / free |

Detail for check 4:

| Suite | Result |
|---|---|
| U25 | 45/45 (Repair 1: 39/39) |
| realistic-trees | 23/23 |
| scots-pine-assets | 32/32 |
| scots-pine-adapter-readiness | 27/27 |
| scots-pine-picking | 13/13 |
| turntable | 30/30 |
| competitor badges | 22/22 |
| camera controls | 48/48 |

The three base failures are `test-asset-geometry.mjs`, `test-asset-log-orientation.mjs` and `test-mg-units.mjs` (4/119).

**R1 cost probe:** the reviewer's own script, 432 interior Sitka with a real orthographic camera.

| Crown size | Base LOD counts | Repaired LOD counts | Base triangles | Repaired triangles | Repaired ÷ base | Round 0 triangles |
|---|---|---|---:|---:|---:|---:|
| 100 px | `[0,0,432]` | `[0,0,432,0]` | 310,176 | 331,776 | 1.07× | 811,440 |
| 200 px | `[0,28,404]` | `[0,28,404,0]` | 368,080 | 372,712 | 1.01× | 870,520 |

**Skipped per the packet:** full `2d-gate.sh`, screenshot matrices, `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, Unity.

## 5. Not verified / open items

1. **No browser render or screenshot, and no FPS, overdraw or GPU-memory measurement.** Alpha-to-coverage, the derived far LOD's look and the real-time tint are untested in Chromium or Edge. Triangle counts above are submitted counts, not frame time.
2. **Crowns will look darker than the pass-1 Sitka.** The mean foliage COLOR_0 luminance of the pass-3 LODs is 0.45–0.53, against 0.73–0.79 for pass 1. That is the pass-3 tier shading plus its 0.82 LOD tint, as designed in the workshop. The runtime composes it exactly as before (instance colour × vertex tint × map) and adds no extra darkening. It needs an **owner visual check**.
3. ~~D-1 needs owner confirmation~~ **resolved:** the owner confirmed the derived far LOD for Pass 3 on 2026-12-09.
4. **Workshop status:** the manifest still reads "PILOT CANDIDATE, stopped for owner visual sign-off". The packet (owner) directs this wiring. This is disclosed.
5. **Bundle size:** the bundle grows by about 5.3 MB.
6. **Process deviation:** I (the Claude Opus 5.5 builder) did the read-only coordination for round 0, Repair 1 and Repair 2; no separate DeepSeek coordinator ran.

## 6. Next step

A fresh independent re-review of Repair 2 by GPT-6.2 Sol (or Gemini 4 Neon), on a new thread, appending to `INDEPENDENT-REVIEW.md` on `review/multi-2d-sitka-pass3-assets-v1`. Stop before merge (single-integrator combine).

## 7. Repair 1: review findings and how each was resolved

| Finding | Resolution | Evidence |
|---|---|---|
| **R1** (major): budget overflow put the slot-prone impostor on large on-screen crowns; cost 2.4–2.6× base | The far-detail budget is removed. Far trees and budget-demoted trees use the derived far LOD 2 (768/832/736 triangles). The impostor moved to LOD 3, used only for crowns under 40 px (hysteresis 48 px) or off-screen, and applied after the budgets. | U25 section 5: no LOD 3 at 200 or 300 px with full budgets, LOD 3 only at 36 px, hysteresis, off-screen. Reviewer probe: same LOD counts as base, 1.07× and 1.01× base triangles. |
| **R2** (major): one failed Sitka atlas downgraded the whole CORE scene | The SITKA3 atlases form their own readiness group. A failure falls back to the TREES pass-1 Sitka; CORE, oak, beech and the ground are unaffected. A pending group hides only Sitka. | U25 section 7: edge-impostor failure leaves CORE ready, all species drawable, Sitka on pass-1 models and atlas; the pending group hides only Sitka. |
| **R3** (minor): a remount could pair Pass 3 geometry with the cached pass-1 atlas | The pass-3 atlas has its own key `sitka-spruce-pass3-foliage`. No SITKA3 key coincides with another block's key, so cache entries can no longer cross. | U25 section 7: the first mount (SITKA3 decode failed) shows the pass-1 atlas; the remount attaches `c10de6b0…`, the pass-3 bytes. |
| **R4** (major): rays hit opaque Sitka branches that the picker missed | Sitka is in `PICKABLE_ASSET_BARK_SPECIES`; bark batches carry the aligned lookup. Cut-out cards are excluded. | U25 section 6: 1,533 of 1,533 bark-hit rays resolve, and the review's ray resolves. Picking test: 6 Sitka batches with aligned lookups. |
| **R5** (minor): the provenance embedded a machine-specific account path | The provenance `workshopPath` is now `<CCF-Asset-Workshop>/Realistic-Tree-Pilot-20261202`, and the handoff uses the same form. | U25 asserts that neither `sitka3-provenance.json` nor `pack-sitka3.py` contains `/media/`, `/home/` or `/Users/`. |

## 8. Repair 2: delta re-review findings and how each was resolved

Owner authorisation (2026-12-09): one bounded Repair 2 limited to R7, R6, R8 and targeted tests; D-1 confirmed. Files touched: `geometry.js` (hand-written part only), `pack-sitka3.py` (two provenance strings and three comments), `sitka3-provenance.json` (regenerated: the SITKA3 block is unchanged at `2b56ef28…`, 5,292,259 B), and U25.

| Finding | Resolution | Evidence |
|---|---|---|
| **R7** (major): the off-screen shortcut put a large, partly visible crown on the impostor | The shortcut is removed. LOD 3 is chosen by projected size alone (under 40 px, hysteresis 48 px), on- or off-screen. A large crown just past the crown-radius + 1 m on-screen margin now keeps the far LOD 2, the same off-screen LOD every species uses on base. The off-screen-only flag array is gone. | U25: the review's geometry (edge tree, 410.4 px crown, centre 1.01 m past the margin) keeps LOD 2 while 2 far-LOD card vertices are still inside the viewport (max NDC x −0.9807); far off-screen it stays LOD 2; back on screen LOD0. Off-screen 200 px crowns are LOD 2; off-screen 35 px crowns are LOD 3. |
| **R6** (minor): a pending SITKA3 group sent Sitka stumps, snags and logs down the procedural path | `usesCoreAssets` restores the base CORE-only rule; `usesDeadwoodAsset` uses it. Only living Sitka (`usesAssets`) still waits for SITKA3. | U25: with SITKA3 parked, CORE ready and the workshop deadwood pack absent, a Sitka + oak stand draws stumps / snags / logs / living asset trees `[2,2,2,1]` (base `2,2,2`; Repair 1 gave `[1,1,1,1]`), and living Sitka is hidden. |
| **R8** (minor): `sitka3.inUse` reported selection, not drawing; `trianglesPerTree` showed the pass-1 table | `sitka3.inUse` is true only when living Sitka draws Pass 3. New fields: `sitka3.selected` (SITKA3 table chosen), `sitka3.draws` (`pass3`, `pass1`, `hidden`, `procedural`), and `sitka3.pass1FallbackTriangles`. `trianglesPerTree.sitka-spruce` lists the Pass 3 slots 0–3 while SITKA3 is selected, and `trianglesPerTreeTable` names each species' table. | U25: pending → `hidden`, inUse false; ready → `pass3`, inUse true, `[8118,2230,768,120]`, fallback `[10414,2786,718]` labelled; SITKA3 failed → `pass1`, inUse false; CORE failed + SITKA3 ready → `procedural`, inUse false. |

**The new assertions catch the old code:** with the Repair 1 `geometry.js` swapped back in, all 7 new or changed R6/R7/R8 assertions fail. With the Repair 2 file, all 45 pass.

**Not changed (pre-existing on base):** a partly visible crown just past the margin uses the off-screen LOD 2, not LOD0/1. That is base behaviour for every species and is unchanged here; no impostor is involved. The reviewer's note that a forced LOD is lost across scene rebuilds is also base behaviour and stays out of scope.

**Repair 2 gates** (same toolchain as section 4):

| # | Check | Result |
|---|---|---|
| 1 | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS**: 0 warnings, 0 errors |
| 2 | `node build/2d-gate/module-graph.mjs` | **PASS**: 41 modules, acyclic, 1 module script tag |
| 3 | `pack-sitka3.py --workshop <workshop> --check` | **PASS**; SITKA3 block `2b56ef28…` unchanged; nothing written in the workshop |
| 3b | Existing blocks: per-block SHA-256 against base `503556ee` | **IDENTICAL**: ASSET, GROUND, PINE, TREES, HEDGEROW, DEADWOOD, REGEN |
| 4 | The same 31 unit suites as section 4 | **28 PASS, 3 FAIL**. The 3 failures (`test-asset-geometry`, `test-asset-log-orientation`, `test-mg-units` 4/119) produce identical failure output with base `geometry.js` swapped in. U25 45/45. |
| 5 | `git diff --check` / `.p0ref` `SitkaLab.Core.dll` SHA-256 / ports `:33767`, `:43649`, `:46593` | clean / `9a99f781…34b3` unchanged / free |

Skipped per the packet: full `2d-gate.sh`, screenshot matrices, `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, Unity.

Still open for the owner: the visual check of the darker Pass 3 crowns (section 5 item 2) and the workshop pass-3 visual sign-off.
