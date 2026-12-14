# European Beech Pass 4 R6 — Independent Cross-Family Review

**Task:** `view25d-beech-pass4-r6-20261213`
**Review branch:** `review/multi-2d-beech-pass4-r6-assets-20261213`
**Base SHA:** `1684bee00dabf7cc0c605c0fdec3fe5dfdfefa15` (`origin/integration/2d-sim`; protected `origin/main` `bdeb6a324acaf4129c10fb0846faac8b64974360`, untouched)
**Implementation SHA:** `fb5b8f92b830cfd5c2cdb3a36a96d9c6ecdf2cea`
**Feature HEAD SHA:** `21379e94ad04d15ba3af4543b5c992da17ac1080`
**Builder provenance:** Anthropic Claude Opus 5.5 (`claudeAgent/claude-opus-5-5`, implementation commit `fb5b8f92` + `BUILD-HANDOFF.md`; fallback coordinator `antigravity/gemini-4-neon/medium` committed `BUILD-HANDOFF.md` and `routing-ledger.jsonl` at `21379e94`)
**Reviewer provenance:** `antigravity/gemini-4-neon/high` (independent cross-family review; read-only on all code, assets, tests, `BUILD-HANDOFF.md`, read-only workshop, and `.p0ref`)

INTEGRATION DECISION: APPROVE

---

## 1. File-Fence, Byte-Identity, and Privacy Audit

### File-fence compliance (`1684bee00dabf7cc0c605c0fdec3fe5dfdfefa15..21379e94ad04d15ba3af4543b5c992da17ac1080`)
- **PASS — 16 paths touched across 2 commits, 0 forbidden paths modified.**
  - Implementation commit `fb5b8f92` (14 paths):
    - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/README.md` (M)
    - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-trees.py` (M)
    - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/trees-provenance.json` (M)
    - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js` (M)
    - `Tools/MultiRackSitkaP1Lab/tests/view25d-beech-pass4-r6/check-beech-r6-byte-identity.py` (A)
    - `Tools/MultiRackSitkaP1Lab/tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` (M)
    - `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/run-view25d-slice-linux.sh` (M)
    - `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-beech-pass4-r6.mjs` (A)
    - `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-beech-single-lod0.mjs` (D)
    - `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-oak-pass3.mjs` (M)
    - `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-realistic-trees.mjs` (M)
    - `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-scots-pine-assets.mjs` (M)
    - `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-sitka-pass5.mjs` (M)
    - `Tools/MultiRackSitkaP1Lab/tests/view25d-tidy/test-tree-manifest.mjs` (M)
  - Handoff commit `21379e94` (2 paths):
    - `Docs/Handoffs/MultiRack-Simulation-20261213/view25d-beech-pass4-r6/BUILD-HANDOFF.md` (A)
    - `Docs/Handoffs/MultiRack-Simulation-20261213/view25d-beech-pass4-r6/routing-ledger.jsonl` (A)
  - Confirmed untouched: `surround.js`, `turntable.js`, `adapter.js`, `tree-manifest.js`, `MultiRoutes.cs`, `SitkaP1.Ui.csproj`, `encyclopedia/**`, `tutorial/**`, `dialogs/**`, `lenses/**`, `panels/**`, `multi.html`, `multi.css`, `main.js`, `store.js`, `Core/**`, `Core.Tests/**`, `wwwroot/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `2D_Simulator_Strategic_Roadmap.md`.

### Byte-identity and pin checks
- **PASS — `check-beech-r6-byte-identity.py` (`1684bee0..21379e94`):** `OVERALL PASS` (23 PASS lines):
  - All 8 non-TREES generated payload blocks (`ASSET`, `DEADWOOD`, `GROUND`, `HEDGEBANK`, `HEDGEROW`, `PINE`, `REGEN` in `geometry.js`; `PATHS-ROAD` in `paths-road.js`) are byte-identical to base `1684bee0`.
  - All 18 non-edited files under `view25d/assets/` and all 5 files under `view25d/vendor/` have identical git blobs; `surround.js` (`sha256 26b1aa9e32b2bad4c48914790d475befe308f85b5d2f14eca0bc2216db4a0bf6`) and `turntable.js` (`sha256 1b8b745c2abb6b4c91a6712dc90027d2eeacda8518b4c32ef3543bb0a4cbbf60`) are unchanged.
  - Inside the `TREES` block: Sitka spruce (3 models, 3 runtime materials, 3 texture entries, 6 provenance records; digest `510169b4781f1152dec5a2187e8524c090d5caddb9acc6ee6a588babab5858fd`) and sessile oak (4 models, 3 runtime materials, 4 texture entries, 8 provenance records; digest `9e22815a687ea9ad1ee17bc15e5901fdc0403687a443e8475f41e1b5cc34080a`) are identical per packer model to base `1684bee0`. Only beech changed (`173c9477980cdef6 -> b8ede77f14947e01`).
- **PASS — `.p0ref/SitkaLab.Core.dll` SHA-256:** `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (exact match; `build-p0-core-ref.sh` not run).
- **PASS — Read-only workshop SHA-256 spot check:**
  - `exports/european-beech-pass4.glb`: `68b78df5f10d7f65fb1763be7cc645da0f4f8f60dcb51ab013e90cc5ab3813e1`
  - `exports/european-beech-pass4-open.glb`: `e5fdb708251050f822aa04a629a35fcf9dd5748b286b9315901796d9e2c5b064`
  - `exports/asset-manifest.json`: `080d4f61d38c81ff60d3d92fca106b8b803d6a766763c97d2591005d433bd072`
- **PASS — `git diff --check 1684bee00dabf7cc0c605c0fdec3fe5dfdfefa15..21379e94ad04d15ba3af4543b5c992da17ac1080`:** clean (exit 0, zero whitespace/conflict-marker issues).

### Privacy, host-path, and naming audit
- **PASS — Zero host account paths, personal names, or credentials** in any committed source, asset, test, provenance, ledger, or commit message across `1684bee0..21379e94`.
  - Both commits use neutral author/committer identity `CCF Agent <agent@ccf.local>`.
  - `trees-provenance.json` and `TREES_PAYLOAD_META` record only relative workshop identifiers (`CCF-Asset-Workshop/European-Beech-Pass4-20261212`).
  - `routing-ledger.jsonl` uses `<user-home>` redaction and neutral metadata.
  - Note: line 168 of `BUILD-HANDOFF.md` cites generic path-prefix patterns solely to describe the builder's own negative scan; no real host path or account name appears anywhere.
  - No player-facing copy was added or modified (extraction rack terminology preserved).

---

## 2. Substantive Code & Asset Audit

All implementation requirements were audited directly against `pack-trees.py`, the non-generated diff of `geometry.js`, `tree-manifest.js`, `trees-provenance.json`, `assets/README.md`, and `test-beech-pass4-r6.mjs`:

1. **Single full-quality tier (tier 0) for both owner-locked R6 forms:**
   - `beech:mature:0`, `beech:dominant:0`, `beech:suppressed:0` alias `exports/european-beech-pass4.glb` (woodland / interior, 2,560 Trunk + 25,978 Crown = 28,538 triangles, 11,193,084 bytes).
   - `beech:open:0` maps to `exports/european-beech-pass4-open.glb` (exposed open-grown, 1,512 Trunk + 46,156 Crown = 47,668 triangles, 12,156,920 bytes).
   - No LOD1/LOD2 models, no `beech:edge` key, no impostors; `check_beech_manifest` enforces `asset == 'european-beech-pass4'`, `revision == 'R6'`, and `approval.locked is True`.
2. **Texture deduplication and sharing:**
   - `beech_embedded_images()` parses both R6 GLBs, verifies all 6 embedded 2048 images against pinned SHA-256 hashes and confirms byte-identity across both files.
   - Only the 4 Lambert maps (`beech-bark`, `beech-bark-normal`, `beech-foliage`, `beech-foliage-normal`; 8,295,486 raw bytes) are embedded once into `TREES_PAYLOAD_TEXTURES` and shared across both forms and all instances through the 2 runtime materials (`asset-beech-realistic-bark`, `asset-beech-foliage`).
   - The 2 metallic-roughness maps (`beech_bark_mr_2k`, `beech_leaf_mr_2k`) are verified against pins and excluded from the bundle.
3. **Engine-driven separate Trunk / Crown scaling (zero JS forestry math):**
   - `measure_beech_form()` measures each GLB's reference dimensions offline (`heightM` max Crown vertex, `dbhM` area-equivalent Trunk section at 1.3 m, `crownBaseM` p02 leaf-triangle centre height, `crownRadiusM` p95 leaf-triangle centre radius), verifies exact match to `BEECH_FORMS` pins (woodland `12.099 / 0.201 / 4.785 / 2.959`, open-grown `11.676 / 0.282 / 4.683 / 4.937`), and cross-checks against the workshop manifest's `export.measured` (within 0.5 mm for height / crown base / crown radius; 5 mm against design DBH).
   - Runtime scaling remains purely `assetTreeTransforms` (`tree-manifest.js` `treeTransforms`) driven by engine `heightM`, `dbhCm`, `crownBaseM`, `radiusM`; zero reference literals appear in `geometry.js` code or `adapter.js`.
4. **Adjoining-racks exposed-edge rule:**
   - `geometry.js` shares the existing oak rule directly (`const exposedFormSpecies = sid === OAK_SPECIES_ID || sid === BEECH_SPECIES_ID;` calling `oakGrowthFormAt` with `rackExposedEdgesOf(area)`). No duplicate beech rule or constant was introduced.
   - Open-grown is selected only when the nearest true exposed rack boundary is within `max(3 m, engine crownRadiusM)`; interior trees, boundaries shared with adjoining shown racks, and internal rack boundaries stay woodland. V2 fallback degrades cleanly (`treeAssets.modelFor(sid, openVariant)` is `null`, keeping woodland art variants).
5. **Hedgerow clearance rule:**
   - Countryside hedgerow beeches (`beech-01`, `beech-02`, `beech-03`) keep the woodland form (`surround.js` untouched), narrowed horizontally by `hedgerowCrownFitXZ` (`0.6281 / 0.6546 / 0.6584`) so drawn crowns stay inside the surround clearance envelope (open-grown would require `0.4251 / 0.4430 / 0.4455`).
6. **R6 shading, Wave 2 material reuse, cold-mount deadwood guard, picking, and diagnostics:**
   - The retired Pass 3 `colorVec4` uint16-RGBA path is removed; `pack-trees.py` asserts float32 `POSITION`, `NORMAL`, `TEXCOORD_0`, and VEC3 `COLOR_0` for R6.
   - Leaf cut-out `alphaTest: 0.45` matches GLB `alphaCutoff: 0.45`, double-sided, with leaf normal map at scale 1.0; no global lighting change.
   - Wave 2 per-mount material reuse is preserved (U30 17/17); cold-mount beech deadwood gates only on V2 textures (`beech-bark`, `beech-bark-normal`, `cut-end`); picking and diagnostics report `pass4` R6, both forms, tier 0, and source GLBs. A grep across `src/` and `tests/` confirmed zero stale references to the retired Pass 3 `beech.singleModel` / `beech.retiredForms` / `beech.model` fields.

---

## 3. Independently Reproduced Browser-Free Gates

All required browser-free gates were executed independently from `Tools/MultiRackSitkaP1Lab` (with `NODE_OPTIONS=--no-warnings`, `python3 -I -B`, native Linux Node `v26.15.0`, Python `3.12.3`, .NET SDK `8.0.133` resolved via `global.json`). Protected ports `:33767`, `:43649`, `:46593` were not touched.

| Gate | Command | Exit | Observed Result |
|---|---|---:|---|
| .NET Release build | `DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1 dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 | `Build succeeded. 0 Warning(s), 0 Error(s)` |
| Module graph | `NODE_OPTIONS=--no-warnings node build/2d-gate/module-graph.mjs` | 0 | `MODULE-GRAPH PASS: 46 modules, acyclic, all reachable from main.js, 1 module script tag` |
| Packer check (rebuild beech) | `python3 -I -B src/Ui/multi/map/view25d/assets/pack-trees.py --beech-workshop <workshop> --check` | 0 | `13 / 13 CHECK PASS` (`MODE rebuilt beech; carried (pinned) sitka-spruce,sessile-oak`; TREES `d74005015dabea2c2a3563d5b169b7ff9d96e5802a3618bf812670eaad60c697`, 22,075,240 bytes) |
| Packer check (carry all) | `python3 -I -B src/Ui/multi/map/view25d/assets/pack-trees.py --check` | 0 | `13 / 13 CHECK PASS` (`MODE rebuilt -; carried (pinned) sitka-spruce,sessile-oak,beech`; identical SHA-256 and byte size) |
| Byte-identity audit | `python3 -I -B Tools/MultiRackSitkaP1Lab/tests/view25d-beech-pass4-r6/check-beech-r6-byte-identity.py 1684bee00dabf7cc0c605c0fdec3fe5dfdfefa15 21379e94ad04d15ba3af4543b5c992da17ac1080` | 0 | `OVERALL PASS` (23 PASS lines) |
| Realistic trees suite | `NODE_OPTIONS=--no-warnings node tests/view25d-slice/test-realistic-trees.mjs` | 0 | `REALISTIC-TREES PASS: 28 assertions` |
| Beech Pass 4 R6 suite | `NODE_OPTIONS=--no-warnings node tests/view25d-slice/test-beech-pass4-r6.mjs` | 0 | `BEECH-PASS4-R6 PASS: 29 assertions` |
| Hedgerow suite | `NODE_OPTIONS=--no-warnings node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | 0 | `HEDGEROW-HAWTHORN-OAK-BEECH PASS: 35 assertions` |
| Tree manifest suite | `NODE_OPTIONS=--no-warnings node tests/view25d-tidy/test-tree-manifest.mjs` | 0 | `TREE-MANIFEST PASS: 21 assertions` |
| Full 2.5D slice units (U01–U30) | `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <external-scratch-dir>` | 0 | `OVERALL: PASS (30 passed, 0 failed)` — includes U18 (28), U27 (32), U28 (26), U29 (29), U30 material reuse (17) |

### Explicitly skipped (per review scope)
- Live browser / Edge / Chromium rendering and GPU frame-time checks (`SKIP_DRIVE=1`), `js-reconstruct.mjs`, `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, full `2d-gate.sh`, and Unity.

---

## 4. Findings and Non-Blocking Notes

- **Blocking findings:** None.
- **Non-blocking notes & unverified risks:**
  1. **Unverified runtime GPU cost and payload growth (browser skipped):** `geometry.js` grows by ~9.0 MB (`41.03 MB -> 50.02 MB`, TREES block `13.08 MB -> 22.08 MB`), beech textures move from 4 × 1024² to 4 × 2048², and per-tree geometry rises to 28,538 triangles (woodland) and 47,668 triangles (open-grown), lifting the countryside hedgerow layer to 2,962,882 triangles across 272 hedgerow trees (70 woodland beech standards). Load/parse latency, foliage overdraw, GPU memory, and frame rate remain unverified until live browser testing.
  2. **Low crown limbs / fork geometry (disclosed in `BUILD-HANDOFF.md`):** Open-grown `Crown` extends down to `1.9604 m` against `crownBaseM = 4.683 m` (woodland to `3.8646 m` vs `4.785 m`). Under the unchanged `treeTransforms` formula, trees with engine `crownBaseM / heightM` below ~`0.280` (open-grown) or ~`0.112` (woodland) could project lower fork/limb vertices near or below ground or show visible trunk/limb overlap or gap. Worth inspecting visually in live browser fixtures.
  3. **Minor `trunk_section_diameter` plane-crossing detail (`pack-trees.py`):** The crossing predicate `(ya - height) * (yb - height) < 0` strictly excludes vertices lying at exact `y = 1.3 m`. It executes cleanly on both pinned R6 GLBs (verified via `--beech-workshop --check`) and guards against sparse rings (`len(pts) < 8`); non-blocking.
  4. **Minor handoff wording lag (`BUILD-HANDOFF.md:165-166`):** `BUILD-HANDOFF.md` notes it is the only file under the handoff directory because it was authored immediately prior to the fallback coordinator adding `routing-ledger.jsonl` in `21379e94`. Benign and accurately explained in the `21379e94` commit message.

---

INTEGRATION DECISION: APPROVE
