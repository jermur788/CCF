# Independent Review — view25d sessile oak Pass 3, single-tier LOD0

## 1. Reviewer & Scope

| Field | Value |
|---|---|
| Reviewer identity | provider `antigravity` / model `gemini-4-neon` / thought_level `high` |
| Review role | Independent cross-family reviewer (read-only on code and tests) |
| Feature branch | `feat/multi-2d-oak-pass3-single-lod0-20261212-v1` |
| Reviewed HEAD SHA | `7fcf23b933257dc64740e56d393246dcb1d2ed55` |
| Code commit SHA | `2649026c4562611c07df4800387992a72505c013` |
| Docs commits after code | `3bdb49d1758da256f01061b15d8645cb020e2226`, `7fcf23b933257dc64740e56d393246dcb1d2ed55` |
| Base (`origin/integration/2d-sim`) | `9986ea83a3b533ef6ac510b558f3c28fafe5506d` |
| Protected `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` (untouched) |
| Review branch | `review/multi-2d-oak-pass3-single-lod0-20261212-v1` |
| Environment | Linux WSL Ubuntu; `dotnet` 8.0.134 (`DOTNET_ROOT` `~/.dotnet`), Linux `node` v22.22.1 (`NODE_OPTIONS=--no-warnings`), `python3` 3.14.4 |

## 2. Independent Verification Results

All build, module-graph, packer, byte-identity, clean-state, and Node suite checks were independently reproduced on `7fcf23b933257dc64740e56d393246dcb1d2ed55` inside the isolated review worktree, with temporary outputs written only to the external evidence directory (`<EVIDENCE>`). The read-only workshop root (`<OAK_WORKSHOP>`) was never modified.

| # | Check | Exact Command | Result |
|---|---|---|---|
| 1 | Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:UseSharedCompilation=false` (in `Tools/MultiRackSitkaP1Lab`) | **PASS** — 0 Warning(s), 0 Error(s) |
| 2 | Module graph | `NODE_OPTIONS=--no-warnings ~/.local/node/bin/node build/2d-gate/module-graph.mjs` (in `Tools/MultiRackSitkaP1Lab`) | **PASS** — 44 modules, acyclic, all reachable from `main.js`, 1 module script tag |
| 3a | Packer check (oak rebuilt, Sitka & beech carried) | `python3 -I -B src/Ui/multi/map/view25d/assets/pack-trees.py --oak-workshop <OAK_WORKSHOP> --check` | **PASS** — 13/13 CHECK PASS (3 species `CARRY_SHA256`, TREES block reproducible `9c17b443...` / 13,082,674 B, provenance match, 7 non-TREES blocks byte-identical, block order) |
| 3b | Packer check (carry-only) | `python3 -I -B src/Ui/multi/map/view25d/assets/pack-trees.py --check` | **PASS** — 13/13 CHECK PASS |
| 3c | Two-run packer reproducibility (isolated evidence copies) | Run `python3 -I -B <EVIDENCE>/repro-run{1,2}/assets/pack-trees.py --oak-workshop <OAK_WORKSHOP> --geometry <EVIDENCE>/repro-run{1,2}/geometry.js` twice and `cmp` / `sha256sum` against committed HEAD | **PASS** — `run1 == run2 == committed HEAD` byte-for-byte (`geometry.js` sha256 `4783caacd2073c08fa1b89bdd13e59a1af73d501b2c245923ae0d1945f1661f6`, `trees-provenance.json` sha256 `621f14ac38b776c4d310318b537d545fbba6a8655137964d6399308e23f855f7`) |
| 3d | Base-to-HEAD rebuild reproducibility | Copy `9986ea83` `geometry.js` + `trees-provenance.json` into `<EVIDENCE>/repro-from-base`, run HEAD `pack-trees.py --oak-workshop <OAK_WORKSHOP>`, compare TREES block against HEAD | **PASS** — regenerated TREES block byte-identical to committed HEAD (`9c17b44311ef3a7c25d501c82410c147940d44a8ba02aaa40a85f9f58a153801`, 13,082,674 B) |
| 3e | Builder byte-identity audit | `python3 -I -B Tools/MultiRackSitkaP1Lab/tests/view25d-oak-pass3/check-oak-pass3-byte-identity.py 9986ea83 --worktree` (from repo root) | **PASS** — OVERALL PASS (`9986ea83 vs worktree`): 7 `geometry.js` blocks + `PATHS-ROAD` match, 18 `assets/` + 5 `vendor/` files identical, Sitka & beech content digests identical, oak changed |
| 3f | Independent byte-identity & payload audit | `python3 -I -B <EVIDENCE>/independent_byte_audit.py` (parses `9986ea83` and `7fcf23b9` directly via `git show`, independent of `pack-trees.py`) | **PASS** — all 7 non-TREES blocks in `geometry.js` identical; inside TREES, Sitka (3 models, 3 materials, 3 textures) and beech (3 models, 2 materials, 4 textures) have byte-identical decoded vertex/normal/UV/color/index buffers and metadata; oak has exact 4 LOD0 keys (`mature`/`dominant`/`suppressed` share deduplicated views, `open` is distinct), 0 LOD1/LOD2/master keys, 4 oak textures 1024x1024 byte-identical to workshop files; non-block `geometry.js` diff is 211 lines (only 4 runtime code lines changed) |
| 4a | Tree manifest registry suite | `NODE_OPTIONS=--no-warnings ~/.local/node/bin/node tests/view25d-tidy/test-tree-manifest.mjs` | **PASS** — 21 assertions |
| 4b | Overlay seam suite | `NODE_OPTIONS=--no-warnings ~/.local/node/bin/node tests/view25d-tidy/test-overlay-seam.mjs` | **PASS** — 17 assertions |
| 4c | Post-teardown material guard suite | `NODE_OPTIONS=--no-warnings ~/.local/node/bin/node tests/view25d-tidy/test-scene-material-guard.mjs` | **PASS** — 7 assertions |
| 4d | Realistic trees suite (U18) | `NODE_OPTIONS=--no-warnings ~/.local/node/bin/node tests/view25d-slice/test-realistic-trees.mjs` | **PASS** — 28 assertions |
| 4e | Oak Pass 3 suite (U28) | `NODE_OPTIONS=--no-warnings ~/.local/node/bin/node tests/view25d-slice/test-oak-pass3.mjs` | **PASS** — 26 assertions |
| 4f | Beech Pass 3 suite (U29) | `NODE_OPTIONS=--no-warnings ~/.local/node/bin/node tests/view25d-slice/test-beech-single-lod0.mjs` | **PASS** — 24 assertions |
| 4g | Hedgerow oak/beech/hawthorn suite | `NODE_OPTIONS=--no-warnings ~/.local/node/bin/node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | **PASS** — 35 assertions |
| 4h | Hedgerow deblob suite | `NODE_OPTIONS=--no-warnings ~/.local/node/bin/node tests/view25d-hedgerows/test-hedgerow-deblob.mjs` | **PASS** — 44 assertions |
| 4i | U30 scene material reuse suite | `NODE_OPTIONS=--no-warnings ~/.local/node/bin/node tests/view25d-slice/test-scene-material-reuse.mjs` | **PASS** — 17 assertions |
| 4j | Wave 2 Stand Inspection suite | `NODE_OPTIONS=--no-warnings ~/.local/node/bin/node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | **PASS** — 18 passed, 0 failed |
| 4k | 2.5D slice Linux runner (`SKIP_DRIVE=1`) | `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <EVIDENCE>/slice-tmp` | **PASS** — OVERALL: PASS (30 passed, 0 failed; U01–U30 including U06=27, U18=28, U21=25, U27=32, U28=26, U29=24, U30=17) |
| 5a | Whitespace / conflict check | `git diff --check 9986ea83..7fcf23b9` | **PASS** — exit 0, no output |
| 5b | `.p0ref` integrity | `sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` | **PASS** — `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (exact match) |
| 5c | File fence audit | `git diff --name-status 9986ea83 7fcf23b9` | **PASS** — 16 files total (14 in code commit + 2 in docs commits), all inside allowed paths; `adapter.js`, `surround.js`, `turntable.js`, `overlays/**`, `Assets/`, `Packages/`, `ProjectSettings/`, `Docs/Project/`, `src/Core/`, `src/Ui/wwwroot/` untouched |
| 5d | Workshop SHA-256 verification | `cd <OAK_WORKSHOP>/exports && sha256sum -c SHA256SUMS.txt` | **PASS** — 13/13 OK (`sessile-oak-interior-lod0.glb` = `ce11bcdb...`, `sessile-oak-open-lod0.glb` = `cde68c56...`, `asset-manifest.json` = `89102076...`) |
| 5e | Privacy & wording audit | Case-insensitive grep across non-geometry diff, non-block `geometry.js`, and `TREES_PAYLOAD_META` | **PASS** — 0 host-path / personal-name leaks (`test-oak-pass3.mjs:191` contains only the generic negative-assertion regex `/\/(home\|media\|mnt\|Users)\//`); no player-facing copy altered |

## 3. Packet Compliance & Architectural Judgements

1. **LOD0-only oak Pass 3 integration:** Both forms (`interior`: 4,028,328 B / 492 Trunk + 10,108 Crown = 10,600 tris; `open`: 4,021,304 B / 420 Trunk + 10,180 Crown = 10,600 tris) are packed at LOD0 only and drawn at every zoom (`meta.treeLods = [0]`). Neither LOD1/LOD2 nor master GLBs are opened or pinned (`OAK_NOT_PACKED` lists all 6).
2. **Judgement on the 10th TREES texture (`sessile-oak-foliage-normal`):** **Acceptable.** The packet requires sharing the four 1024x1024 oak textures once across all oak instances, and the workshop manifest specifies `oak_foliage_normal_1k.png` on `M_OakFoliage_1k`. Embedding it once and binding it via the existing `geometry.js:2501-2505` path (matching beech Pass 3) is consistent with both the workshop contract and the packet. All four oak textures are verified byte-identical to the workshop files and embedded once with zero per-form or per-tree duplication.
3. **Judgement on the `pack-trees.py` per-species carry restructure:** **Acceptable.** Base `9986ea83` required `--beech-workshop` and coupled Sitka + oak under an offset-dependent carry hash. Replacing that with per-species, offset-independent `content_digest()` pins (`CARRY_SHA256`) and canonical sorted re-encoding in `lod0_only()` is the sound design when only the oak workshop is present. Pin-strength inspection confirms `content_digest()` hashes all model fields, all 5 buffer attributes (`position`, `normal`, `uv`, `color`, `index`) by `(kind, sha256(bytes))`, runtime materials, textures (metadata + data URI), and provenance model/texture records, checked both on `load_carry()` and post-`lod0_only()` for all three species. Our independent base-to-HEAD rebuild test and buffer-level audit prove Sitka Pass 5 and beech Pass 3 are byte-identical to `9986ea83`.
4. **Exact manifest reference dimensions & zero sizing edits:** `TREES_PAYLOAD_META.oak.forms`, decoded models, `treeManifest()`, and `trees-provenance.json` all carry exact workshop references (`interior`: 20.0 / 0.43 / 7.0 / 4.7 m; `open`: 17.5 / 0.62 / 2.8 / 7.0 m), verified against parsed geometry within 2 mm. `adapter.js` and `surround.js` are untouched; separate `Trunk`/`Crown` scaling uses only engine dimensions through `treeTransforms()`; adjoining-rack interior rule (`oakGrowthFormAt`/`rackExposedEdges`) and hedgerow oak clearance (`crownFitXZ === 1`, decoded reach 4.700 m <= 6.87 m envelope) are preserved.
5. **REV-F02:** Both remaining oak open-form diagnostics lines (`geometry.js:2916` `diagnostics().trees.oak.openVariant` and `geometry.js:8491` `oakDiag.openRule.variant`) now query `variantForForm(OAK_SPECIES_ID, 'open')` via `tree-manifest.js`, and oak `draws` reads `passLabel(OAK_SPECIES_ID)` (`tree-manifest.js:122-125`), returning `'pass3'`. No diagnostics line reads `OAK_OPEN_VARIANT` anymore.
6. **Test diff integrity:** Comparing deleted/renamed `test-oak-pass2.mjs` against `test-oak-pass3.mjs` (23 -> 26 assertions) and all updated test files confirms **no tests were weakened**. Coverage was expanded for exact Pass 3 references and 2 mm geometry envelopes, 4-texture sharing, REV-F02 manifest routing, beech unchanged digests, oak Pass 3 material checks in U18, `passLabel` in `test-tree-manifest.mjs`, and exact `crownFitXZ === 1` in the hedgerow suite. No stale references to `test-oak-pass2.mjs` remain in code, tests, or `build/2d-gate/`.

## 4. Findings

**Zero BLOCKER findings. Zero MAJOR findings. Zero MINOR findings.** Four non-blocking NIT observations:

1. **[NIT] Stale material comments in `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:2476-2477` and `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:2502`**
   - Lines 2476–2477 state `Oak / beech: one per species (asset-<species>-realistic-bark)`, whereas sessile oak creates two bark-map materials (`asset-sessile-oak-realistic-bark` and `asset-sessile-oak-realistic-branch`).
   - Line 2502 states `// Beech leaf atlas normal map (the GLB Beech_Leaf normalTexture); the Sitka / oak cut-outs carry none.`, whereas oak Pass 3 now also attaches `sessile-oak-foliage-normal` through lines 2501–2505.
2. **[NIT] Pre-existing foliage `normalScale` reporting in `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:2890`**
   - `diagnostics().trees.materials` sets `normalScale: m.alphaTest > 0 ? null : m.normalScale.x`, so `asset-sessile-oak-foliage` (like `asset-beech-foliage`) reports `normalScale: null` in that diagnostics array even though its runtime `MeshLambertMaterial` has `normalMap` (`asset:trees:sessile-oak-foliage-normal`) and `normalScale` `(1, 1)` attached. Pre-existing from beech Pass 3; not a regression.
3. **[NIT] Stale Pass 2 comment in untouched `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js:2593`**
   - Reads `// Sessile oak Pass 2 build diagnostics: ...`. Intentionally and appropriately left untouched to preserve zero edits to `adapter.js`.
4. **[NIT] Working-directory detail in `Docs/Handoffs/MultiRack-Simulation-20261212/view25d-oak-pass3-single-lod0/BUILD-HANDOFF.md:134`**
   - Lists `tests/view25d-oak-pass3/check-oak-pass3-byte-identity.py 9986ea83 --worktree` in the `Tools/MultiRackSitkaP1Lab` command table, whereas the script expects execution from the repository root (`Tools/MultiRackSitkaP1Lab/tests/view25d-oak-pass3/check-oak-pass3-byte-identity.py`).

## 5. Verified vs Unverified

### Verified
- Release C# build (0 warnings, 0 errors) and ES module graph (44 modules, acyclic, 1 script tag).
- Packer `--check` in both oak-rebuild and carry-only modes (13/13 each), two-run byte-for-byte reproducibility, and base-to-HEAD rebuild reproducibility.
- Independent byte-identity audit of all generated blocks, all untouched asset/vendor files, and decoded Sitka/beech buffers inside TREES against `9986ea83`.
- Workshop SHA-256 checksums (13/13 OK, workshop untouched) and `.p0ref/SitkaLab.Core.dll` hash unchanged.
- All 10 targeted Node suites and the 30/30 `SKIP_DRIVE=1` Linux 2.5D slice unit runner.
- File fence, `git diff --check`, privacy grep, REV-F02 manifest routing, and non-weakening of test assertions.

### Unverified (out of scope per packet / host constraints)
- Visual rendering, GPU shading, alpha cut-out solidity at distance, leaf-atlas normal-map appearance, hedgerow visual fit, and all-LOD0 frame rate (10,600 tris/oak at every zoom) in Edge/Chromium (`SKIP_DRIVE=1`, no browser/GPU driver run).
- `pack-trees.py` rebuild paths for `--workshop` (Sitka Pass 5) and `--beech-workshop` (beech Pass 3), because those two workshops are not present on this host (their carried outputs were independently proven byte-identical to `9986ea83` and their `byteIdenticalToGlbImageIn` provenance counts match rebuild-loop semantics).
- Owner visual approval for sessile oak Pass 3: the workshop manifest still states `WORKSHOP CANDIDATE - awaiting owner visual approval; not integrated`, and `trees-provenance.json` truthfully records that owner visual approval is not recorded.
- Skipped per packet: `Core.Tests`, `Phase1Save.Tests`, `Demo1Rectangular.Tests`, `selftest.sh`, full `2d-gate.sh`, and Unity.

## 6. Integration Decision

INTEGRATION DECISION: APPROVE
