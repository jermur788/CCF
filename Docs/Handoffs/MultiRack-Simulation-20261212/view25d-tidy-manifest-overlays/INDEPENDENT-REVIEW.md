# INDEPENDENT REVIEW: view25d Tidy-Up (Manifest-Driven Tree Registry + Overlay Plug-In Seam)

## 1. Review Identity and Target

| Field | Value |
|---|---|
| Reviewer | `gemini-4-neon`, `thought_level: high` (via `antigravity_2`) |
| Freshness / Independence | Fresh read-only reviewer session, different model family from author (`claude-opus-5-5`); **freshness asserted, not cryptographically proven** |
| Reviewed Branch | `feat/multi-2d-view25d-tidy-manifest-overlays-20261212-v1` |
| Reviewed Feature HEAD | `44c4f7805121e005953d77d2ef12bb7e6f54c382` (code commit `3e835f03edc6c8ca38c3bf85c0eecdc138646ffc`) |
| Base Commit | `aa71ca9b7067f531e5ddf8cb88a615d739a0bbf0` (`origin/integration/2d-sim`; verified `git merge-base` equals base) |
| Protected Main | `bdeb6a324acaf4129c10fb0846faac8b64974360` (`origin/main`, untouched) |
| Review Branch | `review/multi-2d-view25d-tidy-manifest-overlays-20261212-v1` (branched from `44c4f7805121e005953d77d2ef12bb7e6f54c382`) |
| Isolated Workspace | `~/.ccf-orch/v25d-tidy-20261212/review` (`git clone --shared`, main checkout untouched) |
| `.p0ref` Pin (`SitkaLab.Core.dll`) | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged, gitignored) |
| Toolchain | Linux Node `v22.22.1` (`~/.local/node/bin/node`), .NET SDK `8.0.134` (`~/.dotnet/dotnet`) |
| Author Report Inspected | `Docs/Handoffs/MultiRack-Simulation-20261212/view25d-tidy-manifest-overlays/BUILD-HANDOFF.md` (claims verified independently) |

---

## 2. Requirements Grade Matrix

Every check below was executed inside `~/.ccf-orch/v25d-tidy-20261212/review/Tools/MultiRackSitkaP1Lab` (or repo root where stated) at `44c4f7805121e005953d77d2ef12bb7e6f54c382` with `PATH=~/.local/node/bin:~/.dotnet:$PATH DOTNET_ROOT=~/.dotnet NODE_OPTIONS=--no-warnings`.

| Requirement / Gate | Grade | Exact Command(s) & Observed Counts |
|---|---|---|
| **Req 1a — Manifest-driven single-tier LOD0 tree registry (`tree-manifest.js`)** | **PASS** | `node tests/view25d-tidy/test-tree-manifest.mjs` → `TREE-MANIFEST PASS: 20 assertions` (20/20); `node tests/view25d-slice/test-beech-single-lod0.mjs` → `BEECH-SINGLE-LOD0 PASS: 24 assertions` (24/24); `node tests/view25d-slice/test-realistic-trees.mjs` → `REALISTIC-TREES PASS: 27 assertions` (27/27). Code review confirms `tree-manifest.js` (135 lines, zero imports, frozen outputs) supplies `TREE_LOD = 0`, `treeModelKey`, `isDroppedTier`, `isUsableReference`, `treeTransforms`, per-form references (`heightM`/`dbhM`/`crownBaseM`/`crownRadiusM`), `formOfVariant`, `variantForForm`, and safe fallbacks; `adapter.js` and `geometry.js` code region hold zero per-species reference-dimension tables; future species swap (e.g. Sessile Oak Pass 3) needs zero sizing edits in `adapter.js` or `geometry.js`. |
| **Req 1b — All packed asset blocks byte-identical to base** | **PASS** | Author check (repo root): `python3 Tools/MultiRackSitkaP1Lab/tests/view25d-tidy/check-payload-byte-identity.py aa71ca9b7067f531e5ddf8cb88a615d739a0bbf0 44c4f7805121e005953d77d2ef12bb7e6f54c382` → `BYTE-IDENTITY PASS: 9 payload blocks, 11143 embedded items compared` + `25 at base, 25 at 44c4f780, all git blobs equal: True`. Independent check (base64-decoding all 9 `*_PAYLOAD_BLOB_BASE64` blobs to raw bytes + comparing full `geometry.js` payload tail and `paths-road.js`): `INDEP_BLOBS_PASS: 9 decoded binary blobs identical (total 6800372 decoded bytes)`, `INDEP_METAS_PASS: 9 META JSON objects identical`, `INDEP_GEOMETRY_TAIL_PASS: 38359344 bytes sha256=ae0233f4fa277861`, `INDEP_PATHS_ROAD_PASS: 7461507 bytes sha256=7f7cd79a2b54b104`. |
| **Req 1c — Legacy Pass 2 file-layout path removed from `pack-trees.py` (nit REV-02)** | **PASS** (syntax only; execution **NOT TESTED**) | Diff inspection confirms `rootNode` / `root_name` root-empty traversal and `fileFormat` lookup removed cleanly from `model_file`, `tree_mesh_nodes`, `parse_tree_glb`, and `build`; `python3 -c "import ast; ast.parse(open('src/Ui/multi/map/view25d/assets/pack-trees.py', encoding='utf-8').read())"` → `PACK_TREES_AST_OK`. Packer runtime execution intentionally skipped (would regenerate TREES block). |
| **Req 2 — Overlay plug-in seam (`overlays/registry.js` + `extend-treatment-overlay.js`), framework-free** | **PASS** | `node tests/view25d-tidy/test-overlay-seam.mjs` → `OVERLAY-SEAM PASS: 17 assertions` (17/17); `node tests/extend-treatment/test-extend-preview-rings.mjs` → `EXTEND-PREVIEW-RINGS PASS: 17 assertions` (17/17). Code review confirms `sync(ctx)` / `clear()` / `dispose()` lifecycle, one-line registration in `STAND_OVERLAYS`, identical mesh names (`mg-extend-removal-ring`, `mg-extend-habitat-ring`, `mg-extend-crop-ring`), draw order (`removal`, `habitat`, `crop`), renderOrder `33`, radii (`1.8×` / `1.35×`), lift (`+0.07 m`), colours, shared `unitCandidateRing` geometry, 3 shared mount materials, Dismiss/Accept clean zero-ring behaviour, and identical `overlaySceneKey(frame)`. Plain ES modules; no build step, DI, classes, or event bus. |
| **Req 3a — Wave 2 shared material reuse & F-09 `sceneMaterial()` post-teardown guard** | **PASS** | `node tests/view25d-slice/test-scene-material-reuse.mjs` → `SCENE-MATERIAL-REUSE PASS: 17 assertions` (17/17); `node tests/view25d-tidy/test-scene-material-guard.mjs` → `SCENE-MATERIAL-GUARD PASS: 7 assertions` (7/7). `createSharedPrimitives().sceneMaterial()` returns `null` after `dispose()` without invoking `create()` or caching (matching `groundTexture` and `competitorBadgeMaterial`), and `buildStandScene` falls back to per-build materials disposed with the build. |
| **Req 3b — Stale U29 comment updated (nit REV-01)** | **PASS** | Diff inspection of `tests/view25d-slice/run-view25d-slice-linux.sh:10` confirms `U29 European beech Pass 2` updated to `U29 European beech Pass 3 (single LOD0 model)`. |
| **Req 3c — Zero behaviour change (engine scaling, Stand Inspection, picking, cold-mount deadwood, 1–5 badges, hedgerows, MapRenderer)** | **PASS** (offline/Node) | `SKIP_DRIVE=1 NODE=~/.local/node/bin/node bash tests/view25d-slice/run-view25d-slice-linux.sh <tmp>` → `OVERALL: PASS (30 passed, 0 failed)` (U01–U30); `node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` → `18 passed, 0 failed`; `node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` → `35 assertions` (35/35); `node tests/view25d-hedgerows/test-hedgerow-deblob.mjs` → `44 assertions` (44/44). Independent base-vs-HEAD `fingerprint-stand-scene.mjs` comparison: `preview` (`6043f539d8927b8e…`, 78 objects, 45 materials), `plain` (`8f1733d2988ec22a…`, 71 objects, 38 materials), `SCENE-MATERIALS` (11 keys), and `ASSET-DIAGNOSTICS` (`f8ae2b7f7b2fa5e3…`, 31,157 bytes) are **100% identical** between `aa71ca9b` and `44c4f780`. No forestry/financial math in JS; `geometry.js` exports are strictly additive (`treeManifest` added); `adapter.js` exports unchanged. |
| **Build & Module Graph** | **PASS** | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:UseSharedCompilation=false` → `Build succeeded. 0 Warning(s), 0 Error(s)` (all 3 new `LogicalName` embedded resources verified present in `src/Ui/bin/Release/net8.0/sitkap1-ui.dll`). `node build/2d-gate/module-graph.mjs` → `MODULE-GRAPH PASS: 44 modules, acyclic, all reachable from main.js, 1 module script tag`. |
| **Fence, Additive Registration, Hygiene & Pin** | **PASS** | `git diff --name-status aa71ca9b..44c4f780`: 22 files total, all within allowed fence (`surround.js` and `turntable.js` untouched; zero forbidden paths). `SitkaP1.Ui.csproj`, `MultiRoutes.cs`, `module-graph.mjs` are strictly additive (`+3 / -0` lines each). `git diff --check aa71ca9b..44c4f780` → clean (0 issues). Added-line grep for personal names / host account paths → 0 matches. `.p0ref/SitkaLab.Core.dll` SHA-256 unchanged. Stray `node`/`dotnet` processes → none. |
| **Real-Browser WebGL Render & Skipped Suites** | **NOT TESTED** | Per review scope, Edge/Chromium browser drivers (`SKIP_DRIVE=1`), `Core.Tests`, `Phase1Save.Tests`, `Demo1Rectangular.Tests`, `selftest.sh`, full `2d-gate.sh`, and Unity were not run. Real-browser WebGL rendering, Stand Inspection fly-in visuals, pointer picking, and on-screen `1`–`5` badges remain unverified in a live browser. |

---

## 3. Detailed Reproduction Counts

| # | Check | Observed Result |
|---|---|---|
| 1 | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:UseSharedCompilation=false` | **PASS** — 0 Warning(s), 0 Error(s); 3 new embedded resources verified in `sitkap1-ui.dll` |
| 2 | `node build/2d-gate/module-graph.mjs` | **PASS** — 44 modules, acyclic, all reachable from `main.js`, 1 module script tag |
| 3a | `node tests/view25d-tidy/test-tree-manifest.mjs` | **PASS** — 20/20 assertions |
| 3b | `node tests/view25d-tidy/test-overlay-seam.mjs` | **PASS** — 17/17 assertions |
| 3c | `node tests/view25d-tidy/test-scene-material-guard.mjs` | **PASS** — 7/7 assertions |
| 3d | `node tests/extend-treatment/test-extend-preview-rings.mjs` | **PASS** — 17/17 assertions |
| 3e | `node tests/view25d-slice/test-scene-material-reuse.mjs` | **PASS** — 17/17 assertions |
| 3f | `node tests/view25d-slice/test-beech-single-lod0.mjs` | **PASS** — 24/24 assertions |
| 3g | `node tests/view25d-slice/test-realistic-trees.mjs` | **PASS** — 27/27 assertions |
| 3h | `node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | **PASS** — 35/35 assertions |
| 3h' | `node tests/view25d-hedgerows/test-hedgerow-deblob.mjs` (extra) | **PASS** — 44/44 assertions |
| 3i | `node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | **PASS** — 18 passed, 0 failed |
| 3j | `SKIP_DRIVE=1 NODE=~/.local/node/bin/node bash tests/view25d-slice/run-view25d-slice-linux.sh <tmp>` | **PASS** — OVERALL: PASS (30 passed, 0 failed; U01–U30) |
| 4a | `python3 Tools/MultiRackSitkaP1Lab/tests/view25d-tidy/check-payload-byte-identity.py aa71ca9b 44c4f780` | **PASS** — 9 payload blocks, 11,143 embedded items, 25 `assets/`+`vendor/` files equal |
| 4b | Independent Python base64-decode + full-tail check | **PASS** — 9 decoded blobs (6,800,372 bytes), 9 META JSONs, 38,359,344-byte `geometry.js` tail, 7,461,507-byte `paths-road.js` byte-identical |
| 4c | Independent base (`aa71ca9b`) vs HEAD (`44c4f780`) `fingerprint-stand-scene.mjs` | **PASS** — `diff -u` empty (identical scene, material, and asset-diagnostic digests) |
| 5 | `git diff --check aa71ca9b..44c4f780`, fence audit, additive registrations, `.p0ref` SHA-256 | **PASS** — 0 whitespace/conflict issues, 22/22 paths in fence, +3/-0 per registration file, `.p0ref` SHA-256 exact |

---

## 4. Findings

No **blocking** or **non-blocking** (functional/correctness) defects were found. Three minor **nit** observations are recorded below for future cleanup:

### REV-F01 — `nit` — Missing `hasOwnProperty` guard on `formOfVariant` / `variantForForm` lookups
- **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/tree-manifest.js:107-114`
- **Evidence:** `entryFor` uses `Object.prototype.hasOwnProperty.call(entries, speciesId)` (line 102) so prototype keys resolve to `null`, whereas `variantForForm` (line 113) reads `e.forms[form]` directly and `formOfVariant` (lines 107–108) reads `e.formOfVariant[variant]` and `e.forms[form]` directly. Reproduced directly in Node: `treeManifest().variantForForm('sitka-spruce', 'toString')` returns `undefined` instead of `null`.
- **Impact:** Not reachable from current callers (which only pass literal form/variant names `'open'`, `'interior'`, `'edge'`, `'mature'`, `'dominant'`, `'suppressed'`).
- **Minimal correction:** Guard lookups on `e.forms` and `e.formOfVariant` with `Object.prototype.hasOwnProperty.call(...)` (or use `Object.create(null)` maps) to match `entryFor`.

### REV-F02 — `nit` — Oak diagnostic fields still report `OAK_OPEN_VARIANT` constant instead of manifest lookup
- **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:2916` and `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:8488`
- **Evidence:** `buildStandScene` (line 7126) now obtains the oak open-grown variant via `treeManifest().variantForForm(sid, 'open')`, so a future single-model Sessile Oak Pass 3 gracefully disables the open-grown rule with zero code edits. However, `diagnostics().trees.oak.openVariant` (line 2916) and `oakDiag.openRule.variant` (line 8488) still emit the constant `OAK_OPEN_VARIANT` (`'open'`).
- **Impact:** Zero behavioural impact today (for Pass 2 R2, `variantForForm('sessile-oak', 'open') === OAK_OPEN_VARIANT`). Only affects diagnostic metadata if a future oak pass retires the open-grown form.
- **Minimal correction:** Optionally derive those two diagnostic fields from `manifest.variantForForm(OAK_SPECIES_ID, 'open')` during the future oak pass.

### REV-F03 — `nit` — `meshCatalog` / `overheadObjects` snapshots do not prune if `overlay.clear()` is called post-build
- **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/overlays/extend-treatment-overlay.js:36-43` and `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:8028-8048`
- **Evidence:** `addOverhead` appends to `meshCatalog` and `overheadObjects`, while `extend-treatment-overlay.js`'s `clear()` removes meshes from `rootGroup` and disposes their instance buffers (and leaves `ctx.management.extendPreview` untouched until the next `sync`).
- **Impact:** Unreachable in production because `buildStandScene` calls `overlays.sync()` once per build and `build.overlays` only exposes `{ names, stats }` (already documented transparently by the author in `BUILD-HANDOFF.md` §7).
- **Minimal correction:** None needed today; keep in mind if a future interactive overlay re-syncs in-place without rebuilding the stand scene.

---

## 5. Assessment of Author Deviations (a)–(d)

- **(a) Extend Treatment drawing lived in `geometry.js`, not `adapter.js` (`adapter.js` 2726 → 2726 lines):** **Acceptable.** Independently verified at base `aa71ca9b`: `adapter.js` only built the 3-line `extendKey` string (lines 563–565), whereas all ring collection, `addOverhead` batch creation, and counts lived inside `geometry.js` (`buildStandScene`). Moving the drawing out of `geometry.js` and the scene-key computation out of `adapter.js` into `overlays/` achieves the actual architectural goal; the unchanged line count in `adapter.js` reflects the base file's structure, not missing work.
- **(b) `adapter.js` had no per-species sizing tables at base:** **Acceptable.** Independently verified across `adapter.js` at `aa71ca9b`: no per-species `heightM`/`dbhM`/`crownBaseM`/`crownRadiusM` table existed there (the only `crownRadiusM` read is `pick.crownRadiusM || 1` at line 926 for screen-space hit radius from engine pick records). Centralising the TREES metadata reads, growth-form map, single LOD0 tier, and transform maths in `tree-manifest.js` (and adding static assertions in `test-tree-manifest.mjs`) cleanly fulfills Requirement 1.
- **(c) Two hedgerow numbers (`HEDGEROW_MODEL_MAP` clearance ratios and `6.2 m` `refH` fallback) remain in `geometry.js`:** **Acceptable.** Verified at `geometry.js:3017-3024,3482`: the four `crownEnvelopeRatio` constants (`6.87/20`, `4.98/23`, `5.19/23`, `5.22/23`) mirror `surround.js`'s countryside clearance envelope (`surround.js` is explicitly frozen under the zero-edit fence), and `6.2` is solely a defensive fallback in `buildHedgerowTreesLayer` when `model.reference.heightM` is missing. Leaving them intact respects the `surround.js` fence and preserves exact hedgerow geometry.
- **(d) F-09 fallback creates per-build materials after teardown and releases them with the build:** **Acceptable.** Verified all callers of `primitives.sceneMaterial` (`geometry.js:6215-6222` is the sole caller). Returning `null` after `dispose()` prevents caching un-disposable materials on a released mount (matching `groundTexture` and `competitorBadgeMaterial`), and falling back to `dynamicMaterials` in `buildStandScene` ensures a late build still receives valid materials that are cleanly disposed in `build.dispose()` without leaking or crashing Three.js.

---

## 6. Unverified Scope

- Real-browser WebGL render (Edge/Chromium driver skipped with `SKIP_DRIVE=1`), Stand Inspection visual fly-in, live pointer picking, and on-screen `1`–`5` competitor badges.
- Skipped suites per packet: `Core.Tests`, `Phase1Save.Tests`, `Demo1Rectangular.Tests`, `selftest.sh`, full `2d-gate.sh`, Unity.
- Runtime execution of `pack-trees.py` (syntax-checked only).

---

## 7. Decision

All offline/unit/build/module-graph/slice/byte-identity/fingerprint/fence checks pass with exact expected counts, all four deviations are factually verified and justified, and no blocking or non-blocking defects were found (3 minor nits only). Real-browser rendering remains unverified per the agreed skip scope.

INTEGRATION DECISION: APPROVE
