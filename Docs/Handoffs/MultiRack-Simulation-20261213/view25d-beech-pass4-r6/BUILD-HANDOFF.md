# European beech Pass 4 R6 — build handoff

**Task:** `view25d-beech-pass4-r6-20261213` (builder attempt `view25d-beech-pass4-r6-20261213-builder-a3`)
**Status:** IMPLEMENTED — browser-free gates PASS; independent review, browser / Edge, frame-rate and Unity checks NOT TESTED.
**Branch:** `feat/multi-2d-beech-pass4-r6-assets-20261213` (local only: not pushed, not merged)
**Base:** `1684bee00dabf7cc0c605c0fdec3fe5dfdfefa15` (live `origin/integration/2d-sim` at start and at the end of the build;
`origin/main` `bdeb6a324acaf4129c10fb0846faac8b64974360`, untouched)
**Implementation commit:** `fb5b8f92b830cfd5c2cdb3a36a96d9c6ecdf2cea` (this handoff is a docs-only commit on top of it)
**Executed by (as observed in-session):** provider `claudeAgent` (Claude Code harness), model `claude-opus-5-5`, reasoning
effort **UNKNOWN** (not observable in-session). The requested route (claudeAgent / claude-opus-5-5 / high) is not repeated
here as an executed fact.

Paths below are repository-relative. `<workshop>` is the read-only sibling workshop
`CCF-Asset-Workshop/European-Beech-Pass4-20261212`; `<evidence>` is the builder's durable evidence directory on the Files
volume (outside the repository); `<node>` is native Linux Node v26.15.0.

## What changed

| File | Change |
|---|---|
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-trees.py` | Beech block now packs exactly the two R6 GLBs (+ manifest); embedded-image texture source with cross-form dedup; per-form references measured on the geometry (`measure_beech_form`); R6 manifest / owner-lock checks; `CARRY_SHA256[beech]` re-pinned; beech Pass 3 uint16-RGBA COLOR_0 branch removed (R6 is float) |
| `.../view25d/assets/trees-provenance.json` | Regenerated (`europeanBeechPass4` replaces `europeanBeechPass3`) |
| `.../view25d/geometry.js` | Generated TREES block regenerated; code: beech uses the oak exposed-boundary rule, beech diagnostics (pass4 R6, both forms), comments |
| `.../view25d/assets/README.md` | Beech section rewritten for R6 |
| `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-beech-pass4-r6.mjs` | New U29 (replaces `test-beech-single-lod0.mjs`), 29 assertions |
| `.../tests/view25d-slice/run-view25d-slice-linux.sh` | U29 entry + stale header (U01-U25 -> U01-U30, beech line) |
| `.../tests/view25d-slice/test-realistic-trees.mjs`, `test-oak-pass3.mjs`, `test-scots-pine-assets.mjs`, `test-sitka-pass5.mjs` | Beech pins / counts / comments for R6 |
| `.../tests/view25d-tidy/test-tree-manifest.mjs`, `.../tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | Beech R6 registry / hedgerow pins |
| `.../tests/view25d-beech-pass4-r6/check-beech-r6-byte-identity.py` | New base-vs-target byte-identity audit |
| `Docs/Handoffs/MultiRack-Simulation-20261213/view25d-beech-pass4-r6/BUILD-HANDOFF.md` | This file |

Not changed: `surround.js`, `turntable.js`, `adapter.js`, `tree-manifest.js`, `overlays/`, `MultiRoutes.cs`,
`SitkaP1.Ui.csproj`, every other UI surface, Core, wwwroot, Unity, `Docs/Project`, ledgers. No new module, package or
dependency. The packet's "unused Pass 2 packer layout path" was already removed at the base (commit `3e835f03`, REV-02);
nothing further existed to remove.

## Behaviour

* **Forms and keys.** `beech:mature:0`, `beech:dominant:0`, `beech:suppressed:0` = woodland (interior) form
  (`exports/european-beech-pass4.glb`); `beech:open:0` = exposed open-grown form (`exports/european-beech-pass4-open.glb`).
  One full-quality tier (0) per form at every zoom; no LOD1 / LOD2, no impostor, no edge key.
* **Rack exposure.** A living beech draws the open-grown form only when its engine crown reaches a **true exposed** rack
  boundary — the existing oak rule (`oakGrowthFormAt` with `rackExposedEdges`: nearest exposed boundary within
  max(3 m, engine crownRadiusM); a boundary portion is exposed only when the ground 0.5 m outside lies in no other shown
  rack). Interior trees, trees beside a boundary shared with an adjoining shown rack and internal rack boundaries keep the
  woodland form. No beech-specific rule or constant was added.
* **Sizing.** Separate Trunk and Crown nodes stay driven only by engine `heightM`, `dbhCm`, `crownRadiusM` and crown base
  (`assetTreeTransforms` = `treeTransforms`, unchanged) against the form's measured reference. No JS forestry math, no new
  adapter dimensions.
* **Hedgerows.** Countryside hedgerow beeches (`beech-01/02/03`) keep the woodland form. Both R6 crowns are wider per metre of
  height than the surround clearance envelope; the open-grown one needs a fit of 0.4251 / 0.4430 / 0.4455 versus the woodland
  0.6281 / 0.6546 / 0.6584, so woodland is used and narrowed by the existing `hedgerowCrownFitXZ`. `surround.js` frozen.
* **Materials / lighting.** Both forms share the two existing runtime materials (`asset-beech-realistic-bark`,
  `asset-beech-foliage`) and their four textures; R6 vertex normals and the R6 `COLOR_0` overcast grade are passed through as
  authored (int8 / uint16 quantisation as for every TREES model); leaf cut-out 0.45 (equal to the GLB `alphaCutoff`); no global
  lighting change; Wave 2 per-mount shared WebGL materials unchanged (U30 17/17); beech deadwood still gates only on its own V2
  textures (cold mount, U29 D).
* **Diagnostics.** `build.beech` = `{ draws: 'pass4', textureGroups, trees, forms {interior, open}, models {interior, open},
  openRule, openSample, withoutPolygon }`; asset diagnostics `trees.beech` = `{ draws, pass 4, revision 'R6', formOfVariant,
  openVariant 'open', openEdgeMinM 3, forms, textures }`. Picking / `assetTierOf` report the drawn form, tier 0 and source GLB.
  The old `singleModel` / `retiredForms` / `model` fields are gone (no consumer outside the updated tests).
* **Player-facing copy:** none added or changed.

## Sources and provenance (workshop strictly read-only)

| Input (`<workshop>/…`) | Bytes | SHA-256 | Triangles (Trunk + Crown) |
|---|---:|---|---|
| `exports/european-beech-pass4.glb` (woodland) | 11,193,084 | `68b78df5f10d7f65fb1763be7cc645da0f4f8f60dcb51ab013e90cc5ab3813e1` | 2,560 + 25,978 = 28,538 |
| `exports/european-beech-pass4-open.glb` (open-grown) | 12,156,920 | `e5fdb708251050f822aa04a629a35fcf9dd5748b286b9315901796d9e2c5b064` | 1,512 + 46,156 = 47,668 |
| `exports/asset-manifest.json` | 47,311 | `080d4f61d38c81ff60d3d92fca106b8b803d6a766763c97d2591005d433bd072` | — |

Manifest identity checked by the packer: asset `european-beech-pass4`, revision `R6`, approval status
`owner approved, locked (Pass 4 R6, 2026-12-13)` with `approval.locked: true` (recorded in
`trees-provenance.json` `europeanBeechPass4.approval`). Nothing else in the workshop is read (no blend, `textures/`, renders,
reports, scripts or archive), and the exports were never regenerated. `reports/BEECH-PASS4-REPORT.md` was read by the
builder for context only. Licences per the workshop manifest inputs: leaf surface ambientCG LeafSet005 (CC0 1.0), bark
Poly Haven chinese_hackberry_bark (CC0 1.0); neither is a beech scan.

### Measured reference dimensions (metres)

Measured by `pack-trees.py` `measure_beech_form` on the parsed GLB geometry (rounded to 1 mm, pinned in `BEECH_FORMS`; a
mismatch stops the run) and checked against the workshop's own `export.measured` values:

| Form | heightM (highest Crown vertex) | dbhM (Trunk section at 1.3 m, area-equivalent) | crownBaseM (p02 leaf-triangle centre height) | crownRadiusM (p95 leaf-triangle centre distance) |
|---|---:|---:|---:|---:|
| woodland | 12.099 (manifest 12.099) | 0.201 (design 0.20) | 4.785 (manifest 4.785) | 2.959 (manifest 2.959) |
| open-grown | 11.676 (manifest 11.676) | 0.282 (design 0.28) | 4.683 (manifest 4.683) | 4.937 (manifest 4.937) |

Also recorded per model (`embeddedModels[].measuredEnvelopeM`): crown y range, max crown radius (woodland 4.1702,
open 5.947), trunk foot (-0.0204 / -0.0203), crown reach ±X (no preferred side), leaf-centre extent.

## Textures and dedup

Both GLBs embed the same six 2048 images byte for byte (12 copies, 2 × 9,844,276 bytes). Packed:

| TREES key | Embedded GLB image | Bytes | SHA-256 | Embedded |
|---|---|---:|---|---|
| `beech-bark` | `beech_bark_basecolor_2k` (JPEG) | 812,958 | `fd6b8f11728c1495d5f0c9b43896bf2f25881902b6646d18b9ec5e4753be55bf` | once |
| `beech-bark-normal` | `beech_bark_normal_2k` (JPEG) | 1,110,539 | `39524cd1ffbe02dce67ed81230aa5713beaef40c07dbf3886e4013ab895e1a97` | once |
| `beech-foliage` | `beech_leaf_basecolor_2k` (PNG) | 3,901,566 | `4b80ef43f3800146cf80173200370a3e6cc5b56e2fa859fbbbd4102b712771be` | once |
| `beech-foliage-normal` | `beech_leaf_normal_2k` (PNG) | 2,470,423 | `6a394afc423deb8aa27d970c6e9b67916e0ac3749785c76dfe0c85d68a61f684` | once |
| — | `beech_bark_mr_2k` (JPEG) | 735,212 | `366019adc1d4b3ff2f00e92ae2cba0e77b5c6a1d851c98e479cf295aa6f1ac76` | verified, not embedded |
| — | `beech_leaf_mr_2k` (PNG) | 813,578 | `37eb57b82f0c7c56622672aca1c4207bc6c265bf8b0db15e53e1e2c4a83e7d38` | verified, not embedded |

Dedup summary: 19,688,552 bytes of images in the two GLBs -> 8,295,486 bytes embedded once (11,060,742 data-URI chars);
both forms and every instance share these four texture objects and two materials. Vertex data: the three woodland art-variant
keys alias one set of views (30 unique beech views for 4 keys; whole TREES blob dedup 62 hits / 2,052,932 bytes saved).

## Payload

| Item | Base `1684bee0` | Candidate `fb5b8f92` |
|---|---:|---:|
| TREES generated block bytes | 13,082,674 | 22,075,240 |
| TREES block SHA-256 (provenance pin) | `9c17b44311ef3a7c25d501c82410c147940d44a8ba02aaa40a85f9f58a153801` | `d74005015dabea2c2a3563d5b169b7ff9d96e5802a3618bf812670eaad60c697` |
| TREES binary blob bytes | 2,295,124 | 3,703,964 |
| Beech portion (texture data URIs + base64 vertex views, approx.) | 4,536,610 | 13,510,174 |
| Beech texture raw bytes | 2,974,144 (4 × 1024) | 8,295,486 (4 × 2048) |
| Beech vertex / index view bytes | 428,239 | 1,837,073 |
| `geometry.js` bytes | 41,027,565 | 50,022,436 |
| `geometry.js` SHA-256 | `4783caacd2073c08fa1b89bdd13e59a1af73d501b2c245923ae0d1945f1661f6` | `09fc47dd6b6af66119294b06ccee8627558a8e98995dec2dad1f81e4eaa9bb8e` |
| `trees-provenance.json` SHA-256 | — | `c9c8a8e26d9ea5026e4a14a7f1591015d163a808a5e258de8c1fb19c0918effb` |
| Per-species content digest (`CARRY_SHA256`) | beech `173c9477…` | beech `b8ede77f14947e0147e3a63bb7406b3c76341e12819f09add29a56d86bd3bc35`; Sitka `510169b4…` and oak `9e22815a…` unchanged |

Every other generated block is byte-identical to its provenance pin (ASSET 3,359,718, GROUND 3,767,686, PINE 5,734,231,
HEDGEROW 2,863,586, HEDGEBANK 4,161,028, DEADWOOD 4,145,506, REGEN 3,442,050 bytes; PATHS-ROAD in `paths-road.js` equal to
base), and `geometry.js` is byte-identical to the base outside the TREES block apart from the edited code lines.

## Browser-free verification (all on the committed implementation tree `fb5b8f92`, clean status before and after)

Run from `Tools/MultiRackSitkaP1Lab` unless stated. Python always `python3 -I -B` (no `__pycache__`); Node with
`NODE_OPTIONS=--no-warnings`. .NET: system `dotnet` resolving SDK **8.0.133** through the repository `global.json`
(`rollForward: latestPatch`; no user-level SDK used). Runner side effects inspected first: `module-graph.mjs` writes only with
`--out` (not used); the slice runner writes only its log into the external evidence directory, and with `SKIP_DRIVE=1` starts
no server and no browser. Protected ports 33767 / 43649 / 46593 were not used (no listener on them, nothing started).

| Gate | Command | Exit | Result |
|---|---|---:|---|
| G1 build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 | 0 Warning(s), 0 Error(s) |
| G2 module graph | `NODE_OPTIONS=--no-warnings <node> build/2d-gate/module-graph.mjs` | 0 | `MODULE-GRAPH PASS: 46 modules, acyclic, all reachable from main.js, 1 module script tag` |
| G3 packer (rebuild beech) | `python3 -I -B src/Ui/multi/map/view25d/assets/pack-trees.py --beech-workshop <workshop> --check` | 0 | 13 / 13 CHECK PASS (`MODE rebuilt beech; carried (pinned) sitka-spruce,sessile-oak`; TREES reproducible; provenance matches; 7 other blocks byte-identical; block order) |
| G3b packer (carry all) | `python3 -I -B src/Ui/multi/map/view25d/assets/pack-trees.py --check` | 0 | 13 / 13 CHECK PASS (all three species carried under their pins) |
| G4 slice units | `SKIP_DRIVE=1 NODE=<node> NODE_OPTIONS=--no-warnings bash tests/view25d-slice/run-view25d-slice-linux.sh <evidence>/G4-slice` | 0 | `OVERALL: PASS (30 passed, 0 failed)` — U01-U30, incl. U18 realistic trees 28, U29 beech R6 29, U30 material reuse 17 assertions |
| G5 focused | `<node> tests/view25d-slice/test-realistic-trees.mjs` | 0 | 28 assertions |
| | `<node> tests/view25d-slice/test-beech-pass4-r6.mjs` | 0 | 29 assertions (both forms, tier 0, measured dimensions, shared textures / materials, rack exposure incl. adjoining + five-rack internal boundaries, transforms, no LOD switching, cold-mount deadwood, picking, diagnostics, hedgerow, fallback) |
| | `<node> tests/view25d-slice/test-scene-material-reuse.mjs` (U30) | 0 | 17 assertions |
| | `<node> tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | 0 | 35 assertions |
| | `<node> tests/view25d-hedgerows/test-hedgerow-deblob.mjs` | 0 | 44 assertions |
| | `<node> tests/view25d-tidy/test-tree-manifest.mjs` | 0 | 21 assertions |
| G6 byte identity (repo root) | `python3 -I -B Tools/MultiRackSitkaP1Lab/tests/view25d-beech-pass4-r6/check-beech-r6-byte-identity.py 1684bee00dabf7cc0c605c0fdec3fe5dfdfefa15 fb5b8f92b830cfd5c2cdb3a36a96d9c6ecdf2cea` | 0 | `OVERALL PASS`, 23 PASS lines: 8 non-TREES blocks, 18 assets + 5 vendor files identical, surround.js / turntable.js unchanged, Sitka 3 models / 3 materials / 3 texture entries / 6 provenance records and oak 4 / 3 / 4 / 8 identical per packer model, Sitka + oak digests unchanged, beech digest changed |
| `git diff --check 1684bee0 fb5b8f92` | (repo root) | 0 | clean |
| `.p0ref` pin | `sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` | — | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged before / after; `build-p0-core-ref.sh` never run) |

Baseline on the unmodified base (same commands): G2 46 modules PASS; G3b 13 / 13 PASS; G4 30 / 30 PASS (U29 was then
`test-beech-single-lod0.mjs`, 24 assertions).

Additional, not required: `tests/view25d-tidy/test-overlay-seam.mjs` 17 and `test-scene-material-guard.mjs` 7 PASS. Four
non-required suites fail **identically on the base and the candidate** (same failure lines, pre-existing, unrelated):
`tests/view25d-assets/test-asset-geometry.mjs`, `tests/view25d-assets/test-asset-log-orientation.mjs`,
`tests/view25d-management-graphics/test-mg-units.mjs` (4 / 115), `tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs`
(2 / 18).

### Fence, names and paths

* File fence: 14 changed paths in the implementation commit, all inside `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/**`
  (excluding `surround.js` / `turntable.js`) or `Tools/MultiRackSitkaP1Lab/tests/view25d-**`; this handoff is the only file
  under `Docs/Handoffs/MultiRack-Simulation-20261213/view25d-beech-pass4-r6/**`. No forbidden surface touched.
* Name / host-path / credential scan of every added non-base64 line of the implementation diff (1,619 lines): 0 matches for
  host-path prefixes (`/home/`, `/media/`, `/mnt/`, `/Users/`, drive letters), account names, or credential words. Commits use
  the repository's neutral `CCF Agent` identity.
* Workshop inventory (`cd <workshop> && find -P . -type f -print0 | LC_ALL=C sort -z | xargs -0 -r sha256sum`): 5,528 files,
  listing byte-identical to the coordinator's `workshop-before.sha256` both before and after the build (listing SHA-256
  `1d094ad22296a9bad7da89fb7965a78f3e8044bcdbae22f570c7461efb285a53`); no addition, deletion or change.

### Explicitly skipped (per packet)

Browser / Edge / Chromium drive (`SKIP_DRIVE=1`), `js-reconstruct.mjs`, Core.Tests, Phase1Save.Tests, `selftest.sh`, full
`2d-gate.sh`, Unity. No server or browser was started.

## Limitations and risks (unverified)

1. **No rendered check.** Live Edge lighting, overcast / art-normal appearance, foliage overdraw and frame rate are untested
   (owner review after combination). Each woodland beech is 28,538 triangles and each open-grown beech 47,668 (base 11,672).
2. **Payload / memory.** `geometry.js` grows by about 9.0 MB (TREES 13.08 -> 22.08 MB). Four 2048² beech maps replace four
   1024² maps (about 4× GPU texture memory for beech); load / parse time and GPU memory are unmeasured.
3. **Crown limbs below the reference crown base.** As for earlier passes, the Crown node includes wood below the reference
   crown base (woodland leaf cards from 3.86 m vs base 4.785 m; open-grown fork limbs from 1.96 m vs base 4.683 m). With the
   unchanged crown transform these parts sit below ground if the engine crown base / height ratio is below about **0.112**
   (woodland) or **0.280** (open-grown); the open-grown trunk top (2.25 m in the model) and the lowest limbs may also visibly
   separate or overlap for some engine crown bases. The engine crown-base ratios of edge beeches were not sampled offline.
4. **DBH reference** is the packer's measured section at 1.3 m (0.201 / 0.282 m), not the workshop design DBH (0.20 / 0.28 m);
   the 1 mm / 2 mm difference is recorded in provenance.
5. Mock images in Node tests decode at a nominal 1024 px; real 2048 decode was not exercised.
6. The historical audit `tests/view25d-oak-pass3/check-oak-pass3-byte-identity.py` (oak-swap lane) pins the beech digest at
   its own base and would now report the intended beech change if pointed at this candidate; it was not run or edited.
7. Independent review has not happened; this handoff is builder evidence only.

## Next authorized step

Coordinator: route the independent reviewer (fresh context, different model family) to this exact branch head, then publish
only the two named branches after review. No push or merge was done by the builder.
