# INDEPENDENT REVIEW — European Beech Pass 3 Single Interactive Model (`view25d-beech-single-lod0-20261212`)

| Field | Value |
|---|---|
| Reviewed HEAD SHA | `919a4fd95558b79ffddf81a7ed74c53eaee14802` (`origin/feat/multi-2d-beech-single-lod0-assets-20261212-v1`) |
| Code Commit SHA | `d1412f029500257576750a6c59e406f906f6d781` |
| Base SHA | `40a2d7f534fda0c7ccddd7f19d9d48700ca66dea` (`origin/integration/2d-sim`) |
| Review Branch | `review/multi-2d-beech-single-lod0-assets-20261212-v1` |
| Reviewer | Independent Reviewer (Gemini 4 Neon, high effort) |
| Review Scope | Diff `40a2d7f5..919a4fd9` (14 files changed), external Pass 3 workshop (read-only), local build & deterministic verification gates |
| Evidence Logs | `<EVIDENCE_ROOT>/view25d-beech-single-lod0-20261212/review/` |

## Verdict

INTEGRATION DECISION: APPROVE

Zero `BLOCKER`, zero `MAJOR`, and zero `MINOR` findings; two non-blocking `NIT` documentation/cleanup observations are logged below. Every claim in `BUILD-HANDOFF.md` that falls within deterministic build/code/asset/unit scope was independently reproduced and verified.

---

## 1. Gate Results (Independently Reproduced)

Toolchain: `.NET SDK 8.0.133` (via `global.json`), Linux `node v26.15.0` with `NODE_OPTIONS=--no-warnings`, `python3 -I -B`. No stray processes or untracked files left in the worktree; workshop drive read-only.

| Gate | Result | Exact Counts / Evidence |
|---|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** | `0 Warning(s)`, `0 Error(s)` (SDK `8.0.133`) |
| `node build/2d-gate/module-graph.mjs` | **PASS** | `41 modules`, acyclic, all reachable from `main.js`, `1 module script tag` |
| `python3 -I -B src/Ui/multi/map/view25d/assets/pack-trees.py --beech-workshop <WORKSHOP_ROOT>/European-Beech-Pass3-Workshop --check` | **PASS** | `10 / 10 CHECK` lines PASS; TREES block reproducible (`10,885,532 B`, sha256 `974cbc1a2e2250507ac32ead6f2cf4bb120f039a22d36aebe5e1e89e67cc1c58`); provenance matches; all 7 non-TREES blocks byte-identical to pins; block order PASS; Sitka/oak carry matches `SITKA_OAK_LOD0_CARRY_SHA256` (`4e00dd03...`) |
| Independent base-vs-HEAD byte-identity audit (`40a2d7f5` vs `919a4fd9`) | **PASS** | All 7 non-TREES blocks (`ASSET`, `GROUND`, `PINE`, `HEDGEROW`, `HEDGEBANK`, `DEADWOOD`, `REGEN`) byte-identical; inside `TREES`: all 7 Sitka/oak models (metadata, view indices `0..87`, raw decoded blob bytes), 6 Sitka/oak materials, `meta.sitka`, `meta.oak`, and 6 non-beech texture entries byte-identical; 3 beech keys alias exact same primitives/views; 4 beech textures embedded once each |
| `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <review-evidence-dir>` | **PASS** | `30 / 30` units PASS (`0 failed`) |
| — U03 `test-scots-pine-assets.mjs` | **PASS** | `33 assertions` (22 models, beech single-model keys) |
| — U16 `test-surround-isolation.mjs` | **PASS** | `41 assertions` |
| — U18 `test-realistic-trees.mjs` | **PASS** | `27 assertions` (10 TREES models, 14 dropped Sitka/oak LOD1/LOD2 models) |
| — U21 `test-competitor-badges.mjs` | **PASS** | `25 assertions` |
| — U25 `test-instand-inspection.mjs` | **PASS** | `88 assertions` |
| — U27 `test-sitka-pass5.mjs` | **PASS** | `32 assertions` |
| — U28 `test-oak-pass2.mjs` | **PASS** | `23 assertions` |
| — U29 `test-beech-single-lod0.mjs` | **PASS** | `24 assertions` |
| — U30 `test-scene-material-reuse.mjs` | **PASS** | `17 assertions` |
| `tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | **PASS** | `35 assertions` |
| `tests/view25d-hedgerows/test-hedgerow-deblob.mjs` | **PASS** | `44 assertions` |
| `tests/crop-turntable/turntable.test.mjs` | **PASS** | `48 checks` |
| `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | **PASS** | `44 checks` |
| `tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | **PASS** | `18 passed, 0 failed` |
| `git diff --check 40a2d7f5..919a4fd9` | **PASS** | Clean (0 whitespace/conflict issues) |
| `.p0ref/SitkaLab.Core.dll` SHA-256 | **PASS** | Unchanged (`9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`) |
| Workshop `sha256sum -c exports/SHA256SUMS.txt` (read-only) | **PASS** | `6 / 6 OK` (`asset-manifest.json`, `beech_interior.glb`, 4 textures) |

### Skipped / Not Verified (Per Task Scope)
- `Core.Tests`, `Phase1Save.Tests`, `Demo1Rectangular.Tests`, `selftest.sh`, full `2d-gate.sh`, Unity Editor/playtest: skipped per packet.
- Live Chromium / WebGL / GPU visual inspection and frame-time profiling for all-LOD0 beech (`11,672` triangles per tree at every zoom): not run in this review; remains an owner live playtest gate (flagged honestly in both `BEECH-REPORT.md` and `BUILD-HANDOFF.md`).

---

## 2. Acceptance Criteria Audit

1. **Single Pass 3 LOD0 model only; no LOD1/LOD2/Master/edge/open beech remains live; every beech maps to the single model at every zoom.** — **PASS**
   - `TREES_PAYLOAD_META.models` contains exactly 10 models: 7 Sitka/oak LOD0 keys + 3 beech art-variant keys (`beech:mature:0`, `beech:dominant:0`, `beech:suppressed:0`), all aliasing the exact same primitives/views from `exports/glb/beech_interior.glb` (`3,802,752 B`, sha256 `149fad5b2c222a37959bf0129349d447756bb9df0c6e05f82e7d8b734c45b11b`, `672` trunk + `11,000` crown = `11,672` tris).
   - No `beech:edge:*`, `beech:open:*`, `beech:*:1`, `beech:*:2`, or `*_master.glb` key, pin, or `droppedModels` entry remains in `pack-trees.py`, `trees-provenance.json`, or `geometry.js`.
   - `beechGrowthFormAt`, `BEECH_EDGE_*`, `BEECH_OPEN_*`, `BEECH_EXPOSURE_PROBES_M`, `beechExposedEdgeCache`, and beech edge-facing yaw are fully removed from `geometry.js`. Every stand and hedgerow beech resolves to the single model at every zoom with no LOD switching.

2. **Separate `Trunk` and `Crown` nodes scaled strictly by engine `heightM`, `dbhCm`, `crownRadiusM`, `crownBaseHeightM` (no forestry math in JS), with reference dimensions from manifest `model.measured` (`19.571 / 0.43 / 4.605 / 6.835`).** — **PASS**
   - Direct read-only inspection of `beech_interior.glb` JSON chunk confirms two unparented top-level mesh nodes (`Crown`, `Trunk`) with identity transforms.
   - Manifest `exports/asset-manifest.json` `model.measured` reads `heightM: 19.571`, `dbhM: 0.43`, `crownRadiusM: 4.605`, `crownBaseM: 6.835`. `pack-trees.py` (`BEECH_REFERENCE`), `trees-provenance.json`, and `TREES_PAYLOAD_META` match those exact four numbers. (Observation: the GLB's own `scenes[0].extras.crownBaseM` is `6.816`, whereas manifest `model.measured.crownBaseM` is `6.835`; `pack-trees.py` correctly pins the manifest `model.measured` value as required.)
   - `geometry.js` `assetTreeTransforms` (lines 4357–4364) scales trunk `[D/d, H/h, D/d]` and crown `[R/r, (H-B)/(h-b), R/r]` with Y offset `B - b * sy`; no forestry math was introduced in JS. U29 verifies transform matrices across 20 varied beech items (`maxErr < 1e-5`).

3. **Non-beech asset blocks byte-identical to `40a2d7f5`; beech block reproducible via `pack-trees.py --check`; beech 1024² textures embedded once and shared.** — **PASS**
   - `pack-trees.py --check` passes 10/10 checks against the external drive workshop.
   - Independent Python diff against `git show 40a2d7f5` confirms all 7 non-TREES blocks (`ASSET`, `GROUND`, `PINE`, `HEDGEROW`, `HEDGEBANK`, `DEADWOOD`, `REGEN`) and the entire Sitka/oak portion of `TREES` (7 models, views `0..87`, decoded blob slices, 6 materials, `meta.sitka`/`meta.oak`, 6 texture entries) are byte-identical to `40a2d7f5`.
   - All four 1024² beech textures (`beech-bark`, `beech-bark-normal`, `beech-foliage`, `beech-foliage-normal`) are embedded once each, match `exports/SHA256SUMS.txt` and the GLB images byte-for-byte, and are shared across all stand and hedgerow beech instances (one `asset-beech-realistic-bark` and one `asset-beech-foliage` runtime material).

4. **Hedgerow beech clear of woodland border with `surround.js` untouched.** — **PASS**
   - `surround.js` is untouched in `git diff --name-status 40a2d7f5..919a4fd9`; U16 (`test-surround-isolation.mjs`) passes 41/41.
   - `HEDGEROW_MODEL_MAP` and `hedgerowCrownFitXZ` narrow only the hedgerow beech crown horizontally (`crownFitXZ` 0.7927 / 0.8261 / 0.8309) to stay inside `SURROUND_HEDGEROW_MODELS.crownEnvelopeM` (4.98 / 5.19 / 5.22 m at 23 m reference height) and clear of the woodland border across all fixtures (`test-hedgerow-hawthorn-oak-beech.mjs` 35/35, `test-hedgerow-deblob.mjs` 44/44, U29 hedgerow reach assertion).

5. **Matte shading / `alphaTest` preserved, no global lighting change; cold-mount deadwood guard intact; Wave 2 shared WebGL material reuse intact (U30); Stand Inspection picking, `1`–`5` badges, diagnostics accurate.** — **PASS**
   - Code diff in `geometry.js` makes zero lighting, material shading, `alphaTest` (`0.45`), `DoubleSide`, or leaf-atlas normal map changes.
   - Cold-mount deadwood guard verified in U29 §D (beech stumps/snags/logs wait only on V2 `beech-bark`, `beech-bark-normal`, `cut-end` and draw from V2 while the 9 TREES images are held; living beech hidden with no procedural flash).
   - U30 (17), U25 (88), U21 (25), `inspect-stand-clarity` (44), `wave2-stand-inspection` (18), and `crop-turntable` (48) all pass. Diagnostics (`buildStandScene().beech`, `assets.diagnostics().trees.beech`, `assetLayer.stats().beech`, `tierOf`, `adapter.js`) accurately report `draws: 'pass3'`, `singleModel: true`, `forms: { interior: N }`, `retiredForms: ['edge', 'open']`, and the Pass 3 GLB pin.

6. **File fence; no personal names or host account-name paths; extraction corridors called "racks" in player copy.** — **PASS**
   - All 14 modified/added/deleted files lie strictly inside the allowed fence (`view25d/**` excluding `surround.js` and `turntable.js`, `tests/view25d-**`, `Docs/Handoffs/MultiRack-Simulation-20261212/view25d-beech-single-lod0/**`).
   - Grep across the entire diff, `geometry.js` code section, `trees-provenance.json`, `BUILD-HANDOFF.md`, and `routing-ledger.jsonl` found zero personal names, zero host account paths, and zero player-copy corridor regressions.

7. **Test quality (`test-beech-single-lod0.mjs` replacing `test-beech-pass2.mjs` and updated count pins).** — **PASS**
   - Line-by-line comparison against `40a2d7f5:.../test-beech-pass2.mjs` confirms the 26 → 24 assertion change reflects only the retired Pass 2 edge/open facing rules; replacement checks actively assert single-model wiring across edges, corners, narrow racks, and extraction-rack strips, plus explicit negative assertions against retired symbols/keys/LODs.
   - Updated count pins in U03 (`24 → 22` models), U18 (`12 → 10` TREES models, `24 → 14` dropped LOD1/LOD2 models, `10800 → 11672` beech tris), and the hedgerow suite (`19.998 → 19.571`, `beech_interior.glb`) match the Pass 3 specification without weakening test strength.

---

## 3. Findings

| ID | Severity | Location | Finding & Failure Scenario |
|---|---|---|---|
| `REV-01` | `NIT` | `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/run-view25d-slice-linux.sh:10` | **Stale header comment.** Line 10 still says `U29 European beech Pass 2`, whereas lines 86–89 were updated to `European beech Pass 3` and `test-beech-single-lod0.mjs`. *Failure scenario:* Documentation drift only for engineers reading the script header; no runtime or test-execution failure. |
| `REV-02` | `NIT` | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-trees.py:526-548` | **Retained dead root-empty parser branch.** `tree_mesh_nodes()` keeps the `else:` branch (`root_name` not `None`, lines 538–547) for the retired beech Pass 2 root-empty GLB layout even though no active species sets `rootNode`. *Failure scenario:* Minor maintenance clutter only; all current species pass `root_name=None` and take the strict unparented `Trunk` + `Crown` validation branch. |
