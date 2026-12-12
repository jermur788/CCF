# BUILD HANDOFF — European Beech Pass 3: one interactive model at every zoom in the Angled 2.5D stand view

| | |
|---|---|
| Feature branch | `feat/multi-2d-beech-single-lod0-assets-20261212-v1` |
| Base | `origin/integration/2d-sim` = `40a2d7f534fda0c7ccddd7f19d9d48700ca66dea` (Wave 2 Stand Inspection combine) |
| Code commit | `d1412f029500257576750a6c59e406f906f6d781` (all source + tests); this handoff and the ledger land in the next commit |
| Protected | `origin/main`, `integration/2d-sim`: untouched (nothing merged, no PR, no tag) |
| Builder | Claude Opus 5.5 (`claude-opus-5-5`), high effort; provenance in `routing-ledger.jsonl` |
| Status | **Built and verified in Node; awaiting independent review. NOT merged.** |
| Unity / browser / CDP / `selftest.sh` / full `2d-gate.sh` | NOT RUN (out of scope per the packet) |

No visual check is claimed. The owner judges the look live.

## 0. Owner approval

The owner approved European Beech Pass 3 (single interactive model) on **2026-12-12** in the coordinating session.
- The workshop drive is read only. Its `exports/asset-manifest.json` still reads `"approval": {"status": "AWAITING OWNER VISUAL APPROVAL"}`, and `reports/BEECH-REPORT.md` says the same.
- The drive was **not** edited.
- The approval is recorded in the repository instead:
  - `pack-trees.py`: `BEECH_OWNER_APPROVAL`, status `OWNER APPROVED (Pass 3, single interactive model)`, date `2026-12-12`.
  - `trees-provenance.json`: `europeanBeechPass3.approval`. `europeanBeechPass3.workshopStatus` keeps the manifest's own string for honesty.
- The packer still checks that the pinned manifest carries its original status, and the manifest SHA-256 pin covers it.

## 1. What changed

All edits are inside the file fence. Paths are under `Tools/MultiRackSitkaP1Lab/`.

1. **`src/Ui/multi/map/view25d/assets/pack-trees.py`**
   - `--beech-workshop` now takes the `European-Beech-Pass3-Workshop` root. No account path is hard-coded; provenance cites it as `CCF-Asset-Workshop/European-Beech-Pass3-Workshop`.
   - Pinned inputs:
     - the one GLB `exports/glb/beech_interior.glb`;
     - the four textures in `exports/textures/`: the bark pair is new in Pass 3, the leaf atlas pair is byte-identical to Pass 2;
     - the manifest (`88739af2…45cb9`).
   - Nothing else on the drive is read: blend/, sources/, references/, comparisons/, reports/, scripts/ and textures/ are skipped.
   - `check_beech_manifest` was rewritten for the Pass 3 manifest. It checks:
     - the pre-review status and the single-model scope;
     - the coordinate contract (+Y up, two unparented nodes);
     - the model entry (pin, bytes, nodes, label, triangles 672 / 11,000 / 11,672 inside the 8k–12k budget);
     - `measured` = the reference, and `nominal`;
     - both materials (bark OPAQUE single-sided; leaf MASK 0.5 double-sided);
     - the texture pins.
   - The beech spec has `singleFile`, `lodFiles {0: 0}`, the three art variants only (no `edge` / `open` key) and no root empty. Pass 3 has unparented Trunk + Crown nodes, so it goes through the same parser path as Sitka / oak.
   - `build()` loops over each species' own `lodFiles`: Sitka / oak still verify LOD 0–2 when their workshop is given; beech has slot 0 only. No beech LOD1 / LOD2 key, pin or dropped entry exists anywhere.
   - `meta.beech` holds `{pass: 3, singleModel: true, formOfVariant: {mature/dominant/suppressed: interior}, forms: {interior: {reference, nominal}}, retiredForms: [edge, open]}`.
   - Provenance: `europeanBeechPass3` replaces `europeanBeechPass2`. It holds the approval record, model record, reference source, hedgerow note, licence note (ambientCG Bark005 CC0; the watermarked reference photo is never shipped) and the supersession note.
2. **TREES block regenerated** by `pack-trees.py`:

   | Measure | Base `40a2d7f5` | Feature | Delta |
   |---|---|---|---|
   | TREES block | 11,845,323 B, sha `29e819ed6be9521ac0ca2c93ca12b67dd7d376692db57c83d8ba6b80e71c199b` | **10,885,532 B**, sha **`974cbc1a2e2250507ac32ead6f2cf4bb120f039a22d36aebe5e1e89e67cc1c58`** | **−959,791 B** |
   | binary blob | 3,147,092 B | 2,450,788 B | −696,304 B |
   | embedded texture bytes | 5,692,206 B | 5,674,207 B | −17,999 B |
   | TREES models | 12 | 10 (7 Sitka / oak + 3 beech keys aliasing one model) | −2 |
   | embedded TREES textures | 9 | 9 | 0 |
   | `geometry.js` | 39,792,438 B | 38,826,621 B | −965,817 B, incl. code edits |
   | `trees-provenance.json` | 44,324 B | 38,477 B | −5,847 B |

3. **`src/Ui/multi/map/view25d/geometry.js`** (code above the generated blocks only; the non-TREES blocks are hashed unchanged before and after the edit):
   - **Retired:** `beechGrowthFormAt`, `BEECH_EDGE_VARIANT`, `BEECH_OPEN_VARIANT`, `BEECH_EDGE_MIN_M`, `BEECH_EXPOSURE_PROBES_M`, `BEECH_OPEN_SIDES_COS`, the per-rack beech exposed-edge cache, the beech branch of the build loop and the beech edge yaw. `rackExposedEdges` is kept unchanged for the oak.
   - Every beech draws the single model on its display-hash art variant with the display yaw. The separate Trunk / Crown matrices come from `assetTreeTransforms(reference, heightM, dbhM, crownRadiusM, crownBaseM)`, so the engine dims drive everything and no forestry math was added.
   - **Diagnostics:**
     - `buildStandScene().beech` = `{draws: 'pass3' | 'v2-fallback' | 'hidden' | …, textureGroups, singleModel: true, trees, forms: {interior: trees}, model: {lod, source, sourceSha256, triangles} | null}`;
     - `assets.diagnostics().trees.beech` = `{draws, pass: 3, singleModel, formOfVariant, retiredForms, model, forms, textures}`;
     - `assetLayer.stats().beech.byForm` = `{interior: n}`;
     - `tierOf` reports `growthForm 'interior'`, `lod 0` and the Pass 3 GLB / pin.
   - **Kept unchanged:** shared materials, alphaTest 0.45 cut-outs, the leaf-atlas normal map, the crown-opacity aid, the cold-mount deadwood gate and lighting.
   - Comments were updated: header, HEDGEROW_MODEL_MAP (Pass 3 crown 5.35 m at 19.57 m = 0.273 × h), and the burial notes (beech 5 cm).
   - The literal string `surround.js` does not appear anywhere in the code (U16 and U29 check this).
4. **`adapter.js`**: one comment line, which now describes the Pass 3 diagnostics.
5. **`assets/README.md`**: the beech Pass 3 section, the block size and the regenerate command.
6. **Tests**:
   - **U29**: `test-beech-pass2.mjs` was `git mv`'d to **`test-beech-single-lod0.mjs`** and rewritten (24 assertions); `run-view25d-slice-linux.sh` was updated to match.
   - **U03** `test-scots-pine-assets.mjs`: 24 → 22 models; every beech keeps its art-variant key.
   - **U18** `test-realistic-trees.mjs`: 12 → 10 models, beech reference / triangles / source, 14 dropped models.
   - **Hedgerow suite**: beech reference 19.571 m and the Pass 3 source.
   - `test-sitka-pass5.mjs`: one comment.

### Hedgerow beech vs the woodland border (no `surround.js` edit)

- The existing `HEDGEROW_MODEL_MAP.crownEnvelopeRatio` and `hedgerowCrownFitXZ` measure the decoded Pass 3 model.
- They narrow only the hedgerow beech crown horizontally: `crownFitXZ` 0.7927 / 0.8261 / 0.8309 for beech-01 / -02 / -03.
- The drawn reach is 4.980 / 5.190 / 5.220 m at the 23 m layout reference, against an envelope of 4.98 / 5.19 / 5.22 m.
- All five hedgerow fixtures keep every tree at least 1 m clear (hedgerow suite, 35 / 35).

### Packed model

| Key(s) | GLB | Trunk + Crown | Bytes | SHA-256 |
|---|---|---|---|---|
| `beech:mature:0`, `beech:dominant:0`, `beech:suppressed:0` (one bucket group, same blob views) | `exports/glb/beech_interior.glb` | 672 + 11,000 = **11,672** | **3,802,752** | `149fad5b2c222a37959bf0129349d447756bb9df0c6e05f82e7d8b734c45b11b` |

Reference (manifest `model.measured`): heightM 19.571, dbhM 0.43, crownBaseM 6.835, crownRadiusM 4.605.
Measured on decode:
- crown y 5.5175–19.5709 m;
- maximum crown radius 5.3456 m;
- reach +X 5.2079 m, −X 5.1927 m (a centred crown);
- trunk foot at −0.05 m.

| Texture key | File | Bytes | SHA-256 |
|---|---|---|---|
| `beech-bark` | `exports/textures/beech_bark_basecolor_1024.jpg` | 175,436 | `7ab1c94548a0f62dc95e5cea0cbdb73a9595c7ea086c66d4bb4672fb36672b20` |
| `beech-bark-normal` | `exports/textures/beech_bark_normal_1024.jpg` | 298,878 | `f9a6d73d4ce768a7e27b274ee7489cbe106b8c338bdca2d72682d4f6afccad62` |
| `beech-foliage` | `exports/textures/beech_leaf_atlas_basecolor_1024.png` | 1,174,900 | `3adcf8b7dded85adcc8433ab437ef6436adb77147ed8ddd146e9875899ce2a9f` |
| `beech-foliage-normal` | `exports/textures/beech_leaf_atlas_normal_1024.png` | 1,324,930 | `1211cfa7868a8ea65f1b40aac6ff74c9fd712a853398301da4bcd35879bc2f2a` |

- Each texture is embedded **once** and is byte-identical to the image inside the GLB.
- All beech instances, the three art-variant keys and the hedgerow beeches share them; there is zero per-tree duplication.
- Runtime materials: one `asset-beech-realistic-bark` and one `asset-beech-foliage`.

## 2. Verification (final run on the code commit's tree)

Toolchain:
- `/usr/bin/dotnet` with SDK 8.0.133 (`global.json`);
- Linux node v26.15.0 with `NODE_OPTIONS=--no-warnings`;
- `python3 -I -B` (3.12.3); no `__pycache__` was left behind.

Evidence lives outside the repo, under `<EVIDENCE_ROOT>/view25d-beech-single-lod0-20261212/builder/`: `base/`, `pack/`, `final/`, `audit/`, `mutants/`.

| Gate | Base `40a2d7f5` | Feature |
|---|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | — | **0 warnings / 0 errors** |
| `node build/2d-gate/module-graph.mjs` | — | **PASS**: 41 modules, acyclic, 1 module script tag |
| `pack-trees.py --beech-workshop <root> --check` | — | **PASS, 10 / 10 CHECK lines**: TREES reproducible; provenance matches; ASSET / GROUND / PINE / HEDGEROW / HEDGEBANK / DEADWOOD / REGEN byte-identical to their pins; block order; Sitka / oak `SITKA_OAK_LOD0_CARRY_SHA256` matched |
| Base-vs-HEAD byte audit (`audit/audit-blocks.py`, external) | — | **AUDIT PASS, 0 failures**: 7 non-TREES blocks identical; 7 Sitka / oak models identical (fields + vertex bytes, view indices); leading 88 views / 2,022,544 blob bytes identical; 6 Sitka / oak materials + `meta.sitka` / `meta.oak` identical; 6 Sitka / oak texture entries identical line for line; 4 beech textures once each; 3 beech keys alias one model |
| Slice runner `SKIP_DRIVE=1` | 30 / 30 units | **30 / 30 units, OVERALL PASS** |
| U29 beech | 26 (`test-beech-pass2`) | **24** (`test-beech-single-lod0`) |
| U18 / U03 / U27 / U28 | 27 / 33 / 32 / 23 | 27 / 33 / 32 / 23 |
| U30 material reuse (Wave 2 F-08) | 17 | **17** |
| U25 in-stand inspection / U21 competitor badges (`1`–`5`) | 88 / 25 | 88 / 25 |
| U16 surround isolation | 41 | 41 |
| `tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | 35 | **35** |
| `tests/view25d-hedgerows/test-hedgerow-deblob.mjs` | 44 | 44 |
| `tests/crop-turntable/turntable.test.mjs` | 48 | 48 |
| `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | 44 | 44 |
| `tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | 18 | 18 |
| U29 mutants (scratch copy outside the repo) | — | **4 / 4 killed**: build draws label, beech count, forced beech yaw, approval date |
| `git diff --check` | — | clean |
| `.p0ref/SitkaLab.Core.dll` | `9a99f781…34b3` | unchanged: `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |
| Workshop `cd exports && sha256sum -c SHA256SUMS.txt` (read only) | — | **6 / 6 OK** (manifest, GLB, 4 textures) |

**Known base failures.** These are disclosed and unchanged: the normalised failure lines hash identically on base and feature.
- `tests/view25d-assets/test-asset-geometry.mjs` fails on its "Sitka/oak/beech report the asset render path…" assertion.
- `tests/view25d-assets/test-asset-log-orientation.mjs` throws a TypeError reading `reference` of null.
- `tests/view25d-management-graphics/test-mg-units.mjs` reports 4 of 115 failed (GR-U01, asset crowns × 3 LODs, SP-U14, UC-U10).

None of these suites is in the slice runner or the packet's gate list.

**U29 coverage** (`test-beech-single-lod0.mjs`, 24 assertions):
- single-tier wiring: 3 art keys → 1 GLB; no beech edge / open / LOD1 / LOD2 key, pin or dropped entry; `lodSlots.beech = {0: lod0}`; no form-rule code;
- reference dimensions, the budget, a centred crown and the 5 cm burial;
- textures embedded once each;
- the approval record, and no host path in the provenance;
- the 7 Sitka / oak model digests;
- every beech at rack edges, corners, the old 3 m band, adjoining racks, extraction-rack strips and narrow racks draws the single model with the display yaw;
- engine-driven Trunk / Crown transforms (maximum error 2.4e-6);
- one bucket group (3 batches);
- no LOD switch while panning or zooming;
- picking via the pick proxy, with `tierOf`;
- asset, build and adapter diagnostics (`pass3`);
- the crown-opacity aid, then alphaTest 0.45 restored;
- the hedgerow envelope;
- the cold-mount deadwood guard: beech stump / snag / log wait only on `beech-bark`, `beech-bark-normal` and `cut-end`, and draw from V2 while the 9 TREES images are held, never procedural and never a TREES texture;
- the leaf normal map attaches once TREES decodes;
- the mounted adapter going from hidden to `pass3`;
- the TREES failure going to the V2 fallback.

## 3. Deviations and notes

1. **Owner approval is recorded in the repo, not in the workshop** (see §0). The drive's manifest status was not changed.
2. **U29 renamed.** `test-beech-pass2.mjs` was `git mv`'d to `test-beech-single-lod0.mjs` (the runner still calls it U29). Historical handoffs and logs that name the old file were not edited.
3. **Assertion count.** U29 dropped from 26 to 24 because the edge / open form, facing and extraction-strip rule assertions no longer apply. They are replaced by single-model assertions at the same positions.
4. **Model keys.** Only the three art-variant keys are packed; `modelFor(beech, 'edge' | 'open')` returns `null`. No caller outside `geometry.js` asked for those keys (grep of `src/` and `tests/`). Every beech "class" (dominant, edge, mature, open, suppressed, hedgerow) therefore resolves to the single model.
5. **Performance is not measured.** The single model is about 11.7k triangles at every zoom. The workshop report flags about 11.7 M triangles for a 1,000-tree beech stand. No frame-rate check was run: browser and GPU work was out of scope.
6. **Pre-existing untracked files.** During the base suite run I invoked `drive-wave2.mjs` without arguments by mistake. It wrote `wave2-driver.json` / `.log` into the lab root; I moved both into the external evidence folder (`base/suites/`). That driver had failed at server start (no Release build at the time), so no server or browser ran, and no stray process remains.

## 4. Not verified

- Live browser, GPU or visual look: matte shading, alpha solidity at distance, the eye-level underside darkness the workshop flags, the hedgerow beech narrowing.
- Frame time with all-LOD0 beech.
- Unity, `selftest.sh`, full `2d-gate.sh`, Core.Tests, Phase1Save.Tests, Demo1Rectangular.Tests: skipped per the packet.
- `pack-trees.py --workshop` full-rebuild mode: the Realistic-Tree-Pilot workshop is not on this host. The Sitka / oak carry pin covers it.

---

```
IMPLEMENTATION HANDOFF
Task: view25d-beech-single-lod0-20261212 — European Beech Pass 3 single interactive model at every zoom in the 2.5D stand view
Worker: Claude Opus 5.5 (claude-opus-5-5), high effort
Role: builder
Branch: feat/multi-2d-beech-single-lod0-assets-20261212-v1
Base: 40a2d7f534fda0c7ccddd7f19d9d48700ca66dea (origin/integration/2d-sim)
Context commit: 40a2d7f534fda0c7ccddd7f19d9d48700ca66dea
HEAD: code d1412f029500257576750a6c59e406f906f6d781; this handoff commit follows it
GITHUB HANDOFF PATH: Docs/Handoffs/MultiRack-Simulation-20261212/view25d-beech-single-lod0/BUILD-HANDOFF.md
EXTERNAL EVIDENCE ARCHIVE: <EVIDENCE_ROOT>/view25d-beech-single-lod0-20261212/builder/ (base, pack, final, audit, mutants)
WHAT CHANGED:
- TREES beech = one Pass 3 model (beech_interior.glb, 11,672 tris, 3,802,752 B) on the 3 art-variant keys; textures once each
- geometry.js beech form rule / edge yaw retired; single-model diagnostics (pass3); hedgerow envelope fit kept
- U29 rewritten (test-beech-single-lod0, 24); U03 / U18 / hedgerow pins updated
FILES CHANGED:
- src/Ui/multi/map/view25d/{geometry.js, adapter.js (1 comment), assets/pack-trees.py, assets/trees-provenance.json, assets/README.md}
- tests/view25d-slice/{test-beech-single-lod0.mjs (renamed from test-beech-pass2.mjs), run-view25d-slice-linux.sh,
  test-realistic-trees.mjs, test-scots-pine-assets.mjs, test-sitka-pass5.mjs (comment)}; tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs
SERIALIZED UNITY FILES TOUCHED:
- none
PLAYER-FACING RESULT:
- every beech (stand and hedgerow) is the owner-approved Pass 3 woodland beech at every zoom; no edge / open-grown beech variant
SIMULATION / SAVE IMPACT:
- none (presentation only; no engine, Core, store or save change)
ASSETS ADDED OR MODIFIED:
- TREES generated block only (embedded data); no repo binaries, packages or LFS
MUST-NOT-CHANGE HASHES / ANCHORS:
- ASSET a6cc013c, GROUND 027ab0af, PINE da4c3138, HEDGEROW 7ae67e8a, HEDGEBANK 02188226, DEADWOOD c74beb35, REGEN 863f72b6: identical;
  Sitka / oak carry 4e00dd03 matched; 7 Sitka / oak model digests identical; .p0ref 9a99f781 unchanged
INTENTIONALLY CHANGED HASHES / ANCHORS:
- TREES block 29e819ed (11,845,323 B) -> 974cbc1a (10,885,532 B); trees-provenance.json; geometry.js
VERIFICATION RUN:
- dotnet build Release; module-graph; pack-trees --check; base audit; slice runner SKIP_DRIVE=1; hedgerow x2, turntable,
  inspect-stand-clarity, wave2 unit; 4 mutants; git diff --check; .p0ref; workshop sha256sum -c
VERIFICATION RESULTS:
- 0 warn / 0 err; 41 modules PASS; 10/10 CHECK PASS; AUDIT PASS 0 failures; 30/30 units (U29 24, U30 17); 35 / 44 / 48 / 44 / 18;
  4/4 killed; clean; unchanged; 6/6 OK; 3 known base failures identical
REMAINING VERIFICATION GATES:
- independent review; owner live playtest (look, frame time with all-LOD0 beech)
KNOWN LIMITATIONS:
- no browser / GPU / frame-time verification; workshop manifest still reads AWAITING OWNER VISUAL APPROVAL (drive read-only)
UNRELATED WORK PRESERVED:
- workshop read only (sha256sum -c 6/6 OK); no other worktree written; surround.js / turntable.js untouched
WORKER ASSESSMENT:
Ready for review: Yes
RECOMMENDED NEXT STEP:
- dispatch the independent reviewer on feat/multi-2d-beech-single-lod0-assets-20261212-v1; then owner playtest
```
