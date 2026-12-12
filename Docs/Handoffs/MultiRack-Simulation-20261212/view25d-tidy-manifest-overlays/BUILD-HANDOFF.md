# BUILD HANDOFF: Stand-View Tidy-Up (Manifest-Driven Tree Packs & Overlay Plug-In Seam)

| Field | Value |
|---|---|
| Task | `v25d-tidy-manifest-overlays-20261212-v1` |
| Branch | `feat/multi-2d-view25d-tidy-manifest-overlays-20261212-v1` |
| Base (context commit) | `aa71ca9b7067f531e5ddf8cb88a615d739a0bbf0` (= `origin/integration/2d-sim`) |
| Code commit | `3e835f03edc6c8ca38c3bf85c0eecdc138646ffc` |
| Final HEAD | the commit that adds this file. Its full SHA is in the worker's return message and on the pushed branch |
| Executed by | `claudeAgent/claude-opus-5-5/high` (sole worker, no sub-agents) |
| Workspace | `<orch-root>/build` (a `git clone --shared` of the main repo); base reference clone `<orch-root>/base-ref` (detached at `aa71ca9b`, read only) |
| Merge | **NOT merged.** Stopped before merge as instructed |
| Real-browser render | **NOT VERIFIED.** No Edge / Chromium driver was run (skipped per the packet) |

## 1. What changed (behaviour-preserving)

1. **Manifest-driven single-tier (LOD0) tree registry.** New `view25d/tree-manifest.js` (no imports; plain data in, frozen data out) builds a registry from the generated TREES metadata.
   - **Per species, per growth form:** the measured reference dims (`heightM`, `dbhM`, `crownBaseM`, `crownRadiusM`), the variant that draws the form, the LOD0 model key and the source GLB.
   - **Art variant → form map:** `interior` / `edge` / `open`, or a single form.
   - **Block facts:** pass, revision, `singleModel`, retired forms, the edge form's open side.
   - **The single tier:** `TREE_LOD = 0`.
   - **Safe fallbacks:** unknown species gives `null`; an unlisted variant gets the only form, else `interior`, else the first form; a missing meta gives an empty registry; `isUsableReference` rejects broken references.

   `geometry.js` now takes the following from it:
   - `ASSET_TREE_LOD`, `assetTreeModelKey` and the dropped-tier test (`isDroppedTier`);
   - the trunk / crown transform maths (`assetTreeTransforms` delegates to `treeTransforms`);
   - the TREES species list;
   - the per-species TREES diagnostics (Sitka / oak / beech `pass`, `revision`, `formOfVariant`, `forms`, `singleModel`, `retiredForms`, `edgeOpenSide`);
   - the oak open-grown variant (`variantForForm('sessile-oak', 'open')`, which equals `OAK_OPEN_VARIANT`).

   `geometry.js` exposes the registry as `treeManifest()`, built lazily because the generated block is declared at the end of the file.
2. **Overlay plug-in seam.**
   - `view25d/overlays/registry.js` holds the frozen `STAND_OVERLAYS` list (one line per overlay), `createStandOverlays()` with the `sync(ctx)` / `clear()` / `dispose()` lifecycle (plus optional `counts()` / `stats()`), and `overlaySceneKey(frame)`.
   - `view25d/overlays/extend-treatment-overlay.js` holds the Extend Treatment proposal rings, moved out of `buildStandScene`. Mesh names, draw order (removal, habitat, crop), render order 33, radii (1.8× / 1.35× the mark radius), lift (0.07 m), shared ring geometry and the three shared mount materials are all unchanged.
   - `buildStandScene` now:
     - collects one anchor per drawn standing living tree;
     - calls `overlays.sync(ctx)` once, at the same place in the canopy layer;
     - spreads `overlays.counts()` into `counts` at the same key position;
     - calls `overlays.dispose()` in its own `dispose()`;
     - exposes `build.overlays` (names plus read-only stats).
   - `adapter.js` takes the overlays' part of the scene cache key from `overlaySceneKey(frame)`. It is the same string as the old inline Extend Treatment key, at the same array position.
   - No framework, build step, DI or event bus.
3. **F-09:** `createSharedPrimitives().sceneMaterial()` returns `null` after teardown and creates nothing, like its siblings `groundTexture` and `competitorBadgeMaterial`. `buildStandScene`'s wrapper then falls back to a per-build material that the build disposes, which is the same path as the bare-stub case. Live-mount behaviour (Wave 2 F-08 reuse) is unchanged.
4. **REV-02:** removed the unused beech Pass 2 root-empty (`rootNode` / `root_name`) and `fileFormat` file-layout path from `assets/pack-trees.py`. The packer was **not** run.
5. **REV-01:** the U29 line in the slice-runner header now reads "European beech Pass 3 (single LOD0 model)".
6. `createSharedPrimitives()` and its shared WebGL materials (including the three Extend Treatment ring materials) are untouched.

## 2. Module layout, before and after

Before (`aa71ca9b`), under `src/Ui/multi/map/view25d/`:

```
adapter.js            2726 lines  MapRenderer adapter (inline Extend Treatment scene key)
geometry.js          18090 lines  scene builder + generated payload blocks (Extend Treatment rings drawn inside buildStandScene;
                                   TREES meta read directly for species list / diagnostics; ASSET_TREE_LOD, model key,
                                   dropped-tier test and transform maths defined inline)
competitor-badges.js, paths-road.js, surround.js, turntable.js, vendor/, assets/
```

After (HEAD):

```
adapter.js            2726 lines  scene key asks overlays/registry.js (overlaySceneKey)
geometry.js          18094 lines  imports tree-manifest.js and overlays/registry.js; payload blocks byte-identical
tree-manifest.js       135 lines  NEW: data-driven LOD0 tree registry + transform maths
overlays/registry.js    57 lines  NEW: overlay list (one line per overlay), lifecycle, scene key
overlays/extend-treatment-overlay.js  91 lines  NEW: Extend Treatment proposal rings
competitor-badges.js, paths-road.js, surround.js (0 edits), turntable.js (0 edits), vendor/, assets/ (only pack-trees.py edited)
```

**`adapter.js` line count: 2726 at base, 2726 at HEAD (reduction 0).** At base, `adapter.js` contained neither a per-species reference-dimension table nor the Extend Treatment drawing (see section 6), so there was nothing to remove apart from the 3-line inline key. That became a 1-line import plus a 2-line comment. The geometry.js code region (before the first payload marker) went from 8574 to 8578 lines. The two new modules together add 148 lines, and the drawing and registry logic now live there.

## 3. Verification (all run inside `Tools/MultiRackSitkaP1Lab` unless noted; Linux node v22.22.1, .NET SDK 8.0.134)

Environment for node runs: `PATH=~/.local/node/bin:$PATH NODE_OPTIONS=--no-warnings`. For dotnet: `DOTNET_ROOT=~/.dotnet PATH=~/.dotnet:$PATH`.

| # | Check | Exact command | Base `aa71ca9b` | HEAD |
|---|---|---|---|---|
| 1 | UI build | `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:UseSharedCompilation=false` | n/a | **Build succeeded, 0 Warning(s), 0 Error(s)**; the 3 new LogicalNames are present in `sitkap1-ui.dll` |
| 2 | Module graph | `node build/2d-gate/module-graph.mjs` | PASS, **41 modules**, acyclic, 1 module script tag | **PASS, 44 modules**, acyclic, all reachable from main.js, 1 module script tag |
| 3a | NEW registry test | `node tests/view25d-tidy/test-tree-manifest.mjs` | n/a | **20/20** (`TREE-MANIFEST PASS: 20 assertions`) |
| 3b | NEW overlay-seam test | `node tests/view25d-tidy/test-overlay-seam.mjs` | n/a | **17/17** (`OVERLAY-SEAM PASS: 17 assertions`) |
| 3c | NEW F-09 guard test | `node tests/view25d-tidy/test-scene-material-guard.mjs` | fails at assertion 2 (expected: no guard at base) | **7/7** (`SCENE-MATERIAL-GUARD PASS: 7 assertions`) |
| 3d | Extend Treatment 2.5D highlight | `node tests/extend-treatment/test-extend-preview-rings.mjs` | 17/17 | **17/17** (unchanged file) |
| 3e | U30 material reuse | `node tests/view25d-slice/test-scene-material-reuse.mjs` | 17/17 | **17/17** |
| 3f | Beech Pass 3 (U29) | `node tests/view25d-slice/test-beech-single-lod0.mjs` | 24/24 | **24/24** |
| 3g | Realistic trees (U18) | `node tests/view25d-slice/test-realistic-trees.mjs` | 27/27 | **27/27** |
| 3h | Hedgerow | `node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | 35/35 | **35/35** |
| 3h' | Hedgerow de-blob (extra) | `node tests/view25d-hedgerows/test-hedgerow-deblob.mjs` | 44/44 | **44/44** |
| 3i | Stand Inspection / Wave 2 | `node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | 18 passed, 0 failed | **18 passed, 0 failed** |
| 3j | 2.5D slice runner (units only) | `SKIP_DRIVE=1 NODE=~/.local/node/bin/node bash tests/view25d-slice/run-view25d-slice-linux.sh <evidence dir>` | OVERALL PASS 30/30 | **OVERALL PASS 30/30**; every `PASS Uxx` line, including its assertion count, is identical to base (1213 `UNIT PASS` lines in both) |
| 3k | Behaviour fingerprint (extra) | `node tests/view25d-tidy/fingerprint-stand-scene.mjs [<lab root>]` | `preview 6043f539…` (78 objects, 45 materials); `plain 8f1733d2…` (71 / 38); asset diagnostics `f8ae2b7f…` | **identical digests** (`evidence/fingerprint-base.txt` = `evidence/fingerprint-head.txt`) |
| 3l | Pre-existing reds (extra, for comparison) | `node tests/view25d-management-graphics/test-mg-units.mjs`; `node tests/view25d-assets/test-asset-geometry.mjs`; `node tests/view25d-assets/test-asset-log-orientation.mjs` | 4 of 115 fail (GR-U01, asset crowns × 3 LODs, SP-U14, UC-U10); 20 PASS then an assertion; 3 PASS then an assertion | **identical PASS / FAIL lines to base** (pre-existing, not caused by this task) |
| 4 | Payload byte identity | from the repo root: `python3 Tools/MultiRackSitkaP1Lab/tests/view25d-tidy/check-payload-byte-identity.py aa71ca9b HEAD` | n/a | **BYTE-IDENTITY PASS: 9 payload blocks, 11143 embedded items, all SHA-256 equal**; 25 `assets/` + `vendor/` files (except `pack-trees.py`) git-blob equal |
| 5a | Whitespace | `git diff --check aa71ca9b..HEAD` | n/a | **clean** |
| 5b | `.p0ref` pin | `sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` | `9a99f781…34b3` | **`9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`** (unchanged; ignored, not tracked) |
| 5c | Stray processes | `pgrep -af "node\|dotnet"` | n/a | **none** after every run |
| extra | HTTP route check (real server, no browser) | `<orch-root>/scripts/serve-check.sh <lab>` (Release DLL on a scratch fixture copy) | n/a | `tree-manifest.js`, `overlays/registry.js`, `overlays/extend-treatment-overlay.js`, `adapter.js`, `geometry.js` all **200 `text/javascript`, byte-identical to source**; unregistered module **404**; server stopped on SIGINT with exit 0 (`evidence/serve-check.log`) |

The byte-identity checker covers ASSET (V2), GROUND, PINE (Scots pine), TREES (Sitka Pass 5, sessile oak Pass 2 R2, European beech Pass 3), HEDGEROW, HEDGEBANK, DEADWOOD and REGEN in `geometry.js`, plus PATHS-ROAD in `paths-road.js`. For each block it compares the whole region, its META line, every base64 blob chunk and every texture entry (`evidence/byte-identity.log`). Negative control: run against `d1412f02~1` (before the beech Pass 3 repack), it reports `FAIL TREES` plus the two changed provenance files and exits 1, so a real drift is detected.

The fingerprint (3k) builds two deterministic two-rack frames with all six species (open-grown edge oaks, Sitka edge / open forms, pine), Work Plan states, a selection, candidate halos and an Extend Treatment preview. It hashes every scene object in order: name, kind, render order, visibility, instance count, material names and sharing pattern, material parameters, matrices, every instance matrix and colour byte, and line / draped vertex bytes. It also hashes counts, the species list, the mesh catalogue, management diagnostics, Sitka / oak / beech diagnostics, asset-layer stats, ground and bounds. Equal digests mean rendered sizes, scales and positions are **numerically identical** to base.

What the new tests assert:
- **Registry** (`test-tree-manifest.mjs`):
  - no `heightM:` / `dbhM:` / `crownBaseM:` / `crownRadiusM:` table literal and no measured reference number in `adapter.js` or the geometry.js code region;
  - for all 10 TREES models, the registry reference and form equal the decoded model's own, and the drawn model carries the registry reference;
  - LOD0 resolution works and `isDroppedTier` behaves correctly;
  - every fallback listed in section 1;
  - a repacked oak block changes the registry with no code edit.
- **Overlay seam** (`test-overlay-seam.mjs`):
  - one-line registration, checked with a probe overlay;
  - the scene key equals the old adapter formula for six preview shapes;
  - 25 syncs over changing previews keep at most 3 batches on the 3 shared materials, never disposed;
  - `clear()` and `dispose()` work, and nothing is drawn after dispose;
  - inside `buildStandScene`: names, order, colours, radii, lift, layer position and counts are as before;
  - Dismiss / Accept draws nothing;
  - the mount releases each ring material exactly once.
- **F-09** (`test-scene-material-guard.mjs`):
  - parity with the sibling helpers;
  - no `create()` call and no caching after teardown;
  - a build against a torn-down mount draws with real per-build materials and releases them;
  - a live mount still reuses its materials.

Import paths of moved symbols: none changed. `EXTEND_PREVIEW_COLOURS`, `buildStandScene`, `createSharedPrimitives`, `assetTreeTransforms`, `ASSET_TREE_LOD`, `assetTreeModelKey` and `OAK_OPEN_VARIANT` are still exported from `geometry.js`. No existing test was edited.

## 4. Fence audit

`git diff --name-status aa71ca9b..HEAD` (code commit), plus this handoff folder in the final commit:

```
M  Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs          registration (+3 / -0)
M  Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs                   registration (+3 / -0)
M  Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj                registration (+3 / -0)
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-trees.py
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js
A  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/overlays/extend-treatment-overlay.js
A  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/overlays/registry.js
A  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/tree-manifest.js
M  Tools/MultiRackSitkaP1Lab/tests/view25d-slice/run-view25d-slice-linux.sh   (one comment line, REV-01)
A  Tools/MultiRackSitkaP1Lab/tests/view25d-tidy/{check-payload-byte-identity.py, fingerprint-stand-scene.mjs,
   test-overlay-seam.mjs, test-scene-material-guard.mjs, test-tree-manifest.mjs}
A  Docs/Handoffs/MultiRack-Simulation-20261212/view25d-tidy-manifest-overlays/** (this file, evidence/, routing-ledger.jsonl)
```

Every path is inside the allowed fence. `surround.js` and `turntable.js` have zero edits. Nothing changed under `src/Core/**`, `MultiApi*.cs`, `wwwroot/**`, `dialogs/**`, `tutorial/**`, `panels/**`, `intro/**`, `store.js`, `api.js`, `commands.js`, `main.js`, `multi.html`, `multi.css`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, the roadmap or `.p0ref`. No packages, dependencies or LFS were added. File modes are unchanged.

Registration-line diff (additive only, `evidence/registration-diff.txt`):

```
module-graph.mjs  @@ -54,0 +55,3 @@ const LAYER = {
+  'map/view25d/tree-manifest.js': 3,
+  'map/view25d/overlays/registry.js': 3,
+  'map/view25d/overlays/extend-treatment-overlay.js': 3,
MultiRoutes.cs    @@ -84,0 +85,3 @@
+        ("multi/map/view25d/tree-manifest.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.view25d.tree-manifest.js")),
+        ("multi/map/view25d/overlays/registry.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.view25d.overlays.registry.js")),
+        ("multi/map/view25d/overlays/extend-treatment-overlay.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.view25d.overlays.extend-treatment-overlay.js")),
SitkaP1.Ui.csproj @@ -53,0 +54,3 @@
+    <EmbeddedResource Include="multi/map/view25d/tree-manifest.js" LogicalName="SitkaP1.Ui.multi.map.view25d.tree-manifest.js" />
+    <EmbeddedResource Include="multi/map/view25d/overlays/registry.js" LogicalName="SitkaP1.Ui.multi.map.view25d.overlays.registry.js" />
+    <EmbeddedResource Include="multi/map/view25d/overlays/extend-treatment-overlay.js" LogicalName="SitkaP1.Ui.multi.map.view25d.overlays.extend-treatment-overlay.js" />
```

Every new import is single-line. `main.js` lazy imports are untouched (`ALLOWED_LAZY_IMPORTS` unchanged); `adapter.js` and `geometry.js` import the registry statically.

## 5. Unverified

- **The real-browser render was NOT verified.** No Edge / Chromium / CDP driver was run (`SKIP_DRIVE=1`, per the packet), so WebGL output, Stand Inspection fly-in, picking and the `1`–`5` badges were not seen on screen. They are covered only by the Node suites above and the identical scene fingerprint.
- Not run (skipped per the packet): Core.Tests, Phase1Save.Tests, Demo1Rectangular.Tests, `selftest.sh`, full `2d-gate.sh`, Unity.
- `pack-trees.py` was syntax-checked only (`ast.parse`). It was not executed, because running it would regenerate the TREES block. The removed branch had no reachable caller: no species spec sets `rootNode` or `fileFormat`.

## 6. Deviations from the brief (stated plainly)

1. **The Extend Treatment drawing was not in `adapter.js`.** At `aa71ca9b` it lived in `geometry.js` (`buildStandScene`: key sets, ring records, three `addOverhead` calls, counts). `adapter.js` only built the scene cache key. I moved the drawing out of `geometry.js` into the overlay and moved the key to the registry. As a result **`adapter.js` stays at 2726 lines** instead of shrinking.
2. **`adapter.js` had no hardcoded per-species reference-dimension table at base.** The stand already scaled every asset tree by `model.reference`, which the packer embedded in the payload metadata. The tidy-up therefore centralises the remaining TREES-metadata reads, the form map, the tier and the transform maths in `tree-manifest.js`. `test-tree-manifest.mjs` locks in that `adapter.js` and the geometry.js code hold no sizing table or measured reference number.
3. `geometry.js` still contains the countryside hedgerow clearance ratios in `HEDGEROW_MODEL_MAP` (`crownEnvelopeRatio` 6.87/20, 4.98/23, 5.19/23, 5.22/23) and the hedgerow `refH` fallback of 6.2 m. These are the countryside layout's clearance envelope, mirrored from `surround.js` (zero-edit fence), not model reference dimensions, so they were left as they were.
4. The three new unit tests are **not** added to the slice runner, so the runner keeps its expected 30/30. They run on their own (commands above).
5. Small additive API: `treeManifest()` (geometry.js) and `build.overlays` (`names`, `stats()`). Nothing existing was renamed or removed. The internal `isDroppedTreeTier` became the manifest's `isDroppedTier`.
6. Extra checks beyond the brief: the behaviour fingerprint, the HTTP route check, the base/HEAD comparison of three pre-existing red suites, and a negative control for the byte-identity script.

## 7. Residual risks

- `buildStandScene` now allocates one small anchor object per drawn standing living tree on every rebuild, even when no preview is open. This is linear and cheap next to the rest of the build, but frame time was not measured in a browser.
- `overlay.clear()` called by hand after a build returned removes the meshes from the scene, but not from the build's frozen `meshes` catalogue or `overheadObjects` snapshot. Inside `buildStandScene`, sync runs once per build, so this does not arise today.
- The registry finds a species' metadata block by naming convention: the species id or one of its hyphen parts (`sitka`, `oak`, `beech`). A future packer that names a block differently gets a `null` entry, so diagnostics report `null` and the oak open-grown rule finds no variant. The test suite covers that fallback.
- With a second overlay registered, the scene key gains a `|` separator, so all keys change once. That is harmless: it causes one rebuild.
- The real-browser behaviour is unverified, as stated in section 5.

## 8. Routing ledger

`routing-ledger.jsonl` in this folder is a verbatim copy of `<orch-root>/routing-ledger.jsonl` taken at final-commit time (not edited).
