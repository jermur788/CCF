# BUILD HANDOFF — Sessile Oak Pass 2 (R2, owner-locked) in the Angled 2.5D stand view

| | |
|---|---|
| Feature branch | `feat/multi-2d-oak-pass2-assets-v1` |
| Base | `origin/integration/2d-sim` = `17025bd3cf5bebcba1926284553d74c98d58a9aa` |
| Protected | `origin/main` = `bdeb6a324acaf4129c10fb0846faac8b64974360` (untouched); `integration/2d-sim` (untouched) |
| Builder | Claude Opus 5.5 (`claude-opus-5-5`), high effort; provenance in `routing-ledger.jsonl` |
| Status | **Independent review NEEDS CHANGES (`af429c36`). Repair 1 fixes R1; R2 stays open by owner decision. NOT merged.** |
| Unity | NOT RUN (not required: browser-lab change only) |
| Browser / CDP drivers | NOT RUN (skipped per packet: REV-B3/B4, `selftest.sh`, full `2d-gate.sh`) |

## 1. What changed

All changes are inside the packet's file fence: `src/Ui/multi/map/view25d/**` (packer, provenance, `geometry.js`, one line in
`adapter.js`, the assets README) and `tests/view25d-**`. **Zero** edits to `surround.js`, `turntable.js`, dialogs, tutorial,
lenses, panels, `multi.html`, `multi.css`, Core, wwwroot, Unity assets, `Docs/Project`, `MultiRoutes.cs` or the csproj.

1. **`assets/pack-trees.py`** packs the six owner-locked oak Pass 2 interactive GLBs (two forms × LOD0/1/2; never the masters)
   and the five oak textures from `textures/oak-pass2/`. The manifest pin is the locked
   `059bc2e17a368f6ce4ba973ba2c9b64ee4c4b395e178a2cf2b2267ca6076b9d5`. The pilot-oak archived fallback has been removed
   (`INPUT_FALLBACKS = {}`).
   - Interior (woodland-grown) form → keys `sessile-oak:{mature,dominant,suppressed}:<lod>`; all three aliases share one
     instance bucket group.
   - Open-grown / edge form → new key `sessile-oak:open:<lod>`.
   - Per-form reference uses the **measured R2 p95 visible crown radius** from the manifest:
     - interior: 22 m height / 0.46 m DBH / 9.0 m crown base / 4.11 m crown radius;
     - open: 18 / 0.80 / 3.4 / 8.30.
   - LOD2 is the workshop's opaque multi-lobe crown shell. Its materials (`M_OakImpostor`, `_Open`) are OPAQUE and
     double-sided, with their own keys `sessile-oak-impostor-<form>` and an `impostor` flag.
2. **TREES block regenerated.**
   - Block size: 18,792,705 B; block sha256 `b466e11e9610fbcdfe542e788d815ef159f76fce81a13bca5a1770918303334a`.
   - `geometry.js` grows by 1,574,825 B (45,158,734 → 46,733,559).
   - The **ASSET, GROUND, PINE, HEDGEROW, HEDGEBANK, DEADWOOD and REGEN blocks are byte-identical** (`--check` 10/10).
   - All 18 Sitka Pass 5 + beech TREES models decode to the same digest as on base (U28 A6).
3. **`geometry.js` code.**
   - **Growth-form rule** (as repaired in Repair 1, §6). New `oakGrowthFormAt` picks the open form for an oak whose engine
     crown reaches an **exposed** boundary of its rack: nearest exposed boundary portion ≤ max(3 m, engine `crownRadiusM`).
     A boundary shared with another shown rack is not exposed (`rackExposedEdges`). Every other oak gets the interior form.
     - Scaling stays engine-driven (`heightM`, `dbhCm`, `crownRadiusM`, `crownBaseHeightM`) through the existing
       `assetTreeTransforms`, against each form's own reference.
     - No forestry math was added: the rule is plain polygon geometry on the displayed racks.
   - **Cut-out path.** The TREES runtime routes the OPAQUE oak shells down the cut-out path
     (`cutout = alpha === 'MASK' || impostor`). The shells therefore get alphaTest 0.45 and DoubleSide, and the Crown
     Transparency toggle reaches them.
   - **Generic logic now covers the oak.** The LOD2 early-pop guard (drawn-geometry box) and `impostorStubTransform` apply to
     the oak; the oak stub lengthening is counted in its own diagnostics.
   - **Diagnostics.**
     - `buildStandScene(...).oak`: draws, textureGroups, forms, openRule, openSample, withoutPolygon, stub stats.
     - `assetLayer.stats().oak`: byForm per LOD, impostorTrees, trees.
     - `assets.diagnostics().trees.oak`: per-form × LOD source / pin / shell, five textures; reports `v2-fallback` on a TREES
       failure.
     - `tierOf()` reports growthForm / LOD / source GLB / shell.
   - **Hedgerow oak shell material.** Hedgerow oak reuse gets an owned `hedgerow-sessile-oak-impostor` material for the LOD2
     shell. Without it, the shell would have been drawn with the leaf atlas.
4. **`adapter.js`**: one line, `oak: currentBuild ? currentBuild.oak || null : null`, in the diagnostics object.
5. **Tests.**
   - New U28 `tests/view25d-slice/test-oak-pass2.mjs` (25 assertions), registered in the slice runner.
   - Count pins updated where the TREES block legitimately grew:
     - U03: 48 models;
     - U06: 30 core / 13 TREES images;
     - U18: oak pins / forms / 13 textures;
     - U27: TREES lens set 13, shell mats 5, oak digests moved to U28.
   - Hedgerow suite updated: oak shell material check, plus a scale-correct envelope check replacing the old oak refHeight pin.
6. **`assets/README.md`**: oak Pass 2 section.

## 2. Packed GLBs and textures

Workshop: `/media/<user>/Videos/ZX20-Backup-20261207/data/CCF-Asset-Workshop/Realistic-Tree-Pilot-20261202`. It was read only:
`sha256sum -c exports/SHA256SUMS.txt` gives 40/40 OK, the manifest still hashes `059bc2e1…`, and no workshop file has an mtime
after the packet arrived (23:57:45Z).

| Key | GLB | Trunk + Crown = tris | Bytes | SHA-256 |
|---|---|---|---|---|
| `sessile-oak:mature:0` (interior) | `exports/sessile-oak-mature-lod0.glb` | 312 + 11,424 = 11,736 | 3,147,800 | `63a6d90771adf5f6b3ea74dd0200544e09585ddf139000b2283c7753f1283167` |
| `sessile-oak:mature:1` | `exports/sessile-oak-mature-lod1.glb` | 84 + 3,238 = 3,322 | 2,454,576 | `e424031495271199706b46a20d183698380cfa7e5c51e769649cbd11a70db707` |
| `sessile-oak:mature:2` (shell) | `exports/sessile-oak-mature-lod2.glb` | 16 + 180 = 196 | 1,081,436 | `448af11e76b6b562ceb1321d3f9b627d5f91d3062b5fa7d917ff0aefbc94b337` |
| `sessile-oak:open:0` (open-grown) | `exports/sessile-oak-mature-open-lod0.glb` | 276 + 11,498 = 11,774 | 2,930,260 | `db685440a3ecebafdbd947e24becff6c03850131029550f306bccae12fe14562` |
| `sessile-oak:open:1` | `exports/sessile-oak-mature-open-lod1.glb` | 84 + 3,292 = 3,376 | 2,365,664 | `65246369eae6d18f97e7c9dda0c32cf554167ea2dca15a68fb2e0dddd2c69bbf` |
| `sessile-oak:open:2` (shell) | `exports/sessile-oak-mature-open-lod2.glb` | 16 + 210 = 226 | 1,091,608 | `72a0176d3f4724e0b902b061c26261380a5ec99da32455da6720bc0d5385d142` |

Budgets: LOD0 8k–12k ✔, LOD1 ≤ 3,400 ✔, LOD2 120–240 ✔.

| Texture key | File | Bytes | SHA-256 |
|---|---|---|---|
| `sessile-oak-bark` | `textures/oak-pass2/oak_bark_albedo_1k.jpg` | 338,280 | `17f57db17d000ccee78f6ed21d3da3ca0ba25502d9169e40b93457a7a7a21000` |
| `sessile-oak-bark-normal` | `textures/oak-pass2/oak_bark_nor_gl_1k.jpg` | 434,257 | `a58506e9ef0920de43a0183be7f24d8a459e483a8ac96139e5e4c3224171f9e8` |
| `sessile-oak-foliage` | `textures/oak-pass2/oak_foliage_albedo_1k.png` | 730,911 | `3c3340947fc8ed54d5b7abc5febad436c77bee8a847001dd2b78acbc2b2a76e0` |
| `sessile-oak-impostor-interior` | `textures/oak-pass2/oak_impostor_albedo.png` | 297,500 | `8b9a22d9caf3be4de892e13af31d94dd70022e2c6c4d859851f37357490c73a5` |
| `sessile-oak-impostor-open` | `textures/oak-pass2/oak_open_impostor_albedo.png` | 306,397 | `3de820fa59ad322ee3434a33fa61249e816e1e1d67b0fdd0ebeb95008d6b9022` |

Each texture is embedded once and shared by both forms and the hedgerow reuse. The trunk material (normal scale 2.6) and the
limb material (1.6) use the same bark maps.

## 3. Verification (run `run3` on `01961e6e`; Repair 1 re-run in §6)

Evidence: `/media/<user>/Files/CCF/Verification/view25d-oak-pass2-20261211/` (`base/`, `run1/`, `run2/`, `run3/`, the
hedgerow logs, model digests, `gates.sh`).

Toolchain:
- Node: `~/.local/share/vite-plus/js_runtime/node/26.15.0/bin/node`, v26.15.0, linux-x64, run with
  `NODE_OPTIONS=--no-warnings`. The packet's suggested node path was absent on this machine, so this is the real Linux node
  that exists here.
- dotnet: `/usr/bin/dotnet` 8.0.133 (`global.json`); not SDK 10.
- Python: `python3 -I -B`.

| Check | Base `17025bd3` | Feature |
|---|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings / 0 errors | **0 warnings / 0 errors** |
| `node build/2d-gate/module-graph.mjs` | PASS, 41 modules | **PASS, 41 modules** |
| `pack-trees.py --check` | 10/10 PASS | **10/10 PASS** (TREES reproducible, every other block byte-identical) |
| Slice runner `SKIP_DRIVE=1` | 27/27 units | **28/28 units** (U01–U27 counts unchanged; U28 new) |
| U18 `test-realistic-trees` | 25 | 25 |
| U27 `test-sitka-pass5` (Sitka no-regression) | 38 | 38 |
| U28 `test-oak-pass2` (new) | — | 25 at `01961e6e`; **27** after Repair 1 |
| `turntable.test.mjs` | 47 PASS | 47 PASS |
| `tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` (not in the runner) | 34 | 35 |
| `git diff --check` | clean | clean |
| `.p0ref` sha256 | `9a99f781…34b3` | unchanged, `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |

**Known base failures, disclosed and unchanged.** Each fails exactly as on base, with identical failure lines:
- `test-asset-geometry` (exit 1);
- `test-asset-log-orientation` (exit 1);
- `test-mg-units`: 4 of 119 fail.

**Mutation sanity check of U28.** Each mutant was applied temporarily to `geometry.js`, then restored and confirmed with `cmp`.
All three were killed:
- form-rule `<=` → `<`;
- LOD2 early-pop box guard disabled;
- oak shell excluded from the cut-out path.

**Run history.**
- run1 (before the test-pin updates) failed U03 / U06 / U18 / U27 on the expected count pins.
- run2 failed U16 `test-surround-isolation`. A new comment in `geometry.js` named the surround module's file name, and U16
  text-scans for it. The comment was reworded and U16 is back to 41/41.
- run3 is all green.

**Other checks.**
- File-fence audit: `git diff --name-only 17025bd3` lists only paths under `src/Ui/multi/map/view25d/**` and `tests/view25d-**`
  (plus this handoff folder).
- No stray servers or browsers: builds used `--disable-build-servers`, no VBCSCompiler or Chromium was left running, and
  protected ports :33767 / :43649 / :46593 were never touched.

### What U28 covers
- **A. Payload.**
  - The six pins / bytes / per-node triangles / budgets / per-form references equal the locked manifest's p95 radii.
  - LOD2 is the OPAQUE double-sided shell with its own key.
  - Five oak textures are embedded once each; no pilot textures and no masters.
  - The 18 Sitka + beech models are identical to base.
- **B. Form rule.**
  - Edge oaks draw open and interior oaks draw interior; the 3 m band boundary is exact.
  - Engine-driven transforms against each form's reference: max error 2.25e-6.
  - Display yaw is kept.
  - Build and layer form diagnostics; the three art variants share one interior bucket group.
- **C. LOD2 early-pop guard.**
  - Three 571 px open oaks partly panned past the viewport edge keep LOD0; the old test would have popped them to the shell.
  - A tree beyond its drawn-geometry box still drops to the far LOD.
  - Panning into view never flickers.
  - The oak stub is lengthened under a high crown base (Sitka counter untouched).
- **D. Cold-mount deadwood guard.**
  - The oak stump, snag and log gate on exactly `cut-end`, `sessile-oak-bark` and `sessile-oak-bark-normal`.
  - Nothing procedural is drawn meanwhile.
  - With TREES held, they draw from V2 and never from a TREES texture; the living oak is hidden.
- **E. Picking and diagnostics.**
  - Picking via the pick proxy reports form / LOD / GLB / shell.
  - The LOD change follows.
  - `assets.diagnostics().trees.oak` is correct.
  - Mounted adapter `diagnostics.oak` goes hidden → pass2, with the drawn tier.
  - Crown Transparency reaches both oak shells and restores them exactly.
- **F. TREES failure.** Falls back to the V2 oak: no open key, growthForm null, `draws: 'v2-fallback'`.

Still intact (by unchanged code plus the existing U14 / U15 / U20–U27 and turntable suites): Stand Inspector fly-in,
crown/bark picking, 1–5 badges, Crown Transparency toggle, camera controls. They were **not** re-driven in a browser.

## 4. Decisions and deviations for the coordinator / owner

1. **Hedgerow oak reuse keeps the interior form (packet deviation).** The packet asks for the hedgerow oak reuse to use the
   open-grown form. The countryside surround module (forbidden file) sizes hedgerow-oak clearance as
   `crownEnvelopeM / refHeightM = 6.87 / 20 = 0.34 × tree height`.
   - The interior form fits: max LOD1/2 radial reach 6.03 m at 22 m = 0.27×.
   - The open form does not: 11.62 m at 18 m = 0.65×. It would push crowns into the clearance band.
   - Switching needs a clearance change in the surround module (the Demo 1 Woodland Builder lane). It is a one-line map change
     in `geometry.js` (`HEDGEROW_MODEL_MAP.oak.variant = 'open'`) once that lane widens the envelope.
2. **"3-Rack Mixed Showcase" outer-edge oaks.** The scenario data has no showcase flag, so they are handled by the general
   rule: a mature oak within max(3 m, crown radius) of an exposed (outer-perimeter) rack boundary draws open-grown. Oaks
   beside boundaries shared between adjoining racks stay interior (Repair 1). No scenario-specific code was added. The live
   preset was not run.
3. **Summer green, per-tree variation, felling tints.** The R2 foliage atlas is used as approved, and the existing per-tree
   `COLOR_0` / instance tint and felling tints are unchanged. These were **not** visually checked in a browser in this run;
   recommend an owner visual pass.
4. The packet's suggested node path was absent on this machine. The real Linux node above was used and recorded in each
   `env.txt`.

## 5. Not verified

- Browser rendering and CDP drivers: skipped per packet.
- Unity, `Core.Tests`, `Phase1Save.Tests`, full `2d-gate.sh`, `selftest.sh`: skipped per packet.
- Runtime performance (draw calls / FPS) on real GPUs: not measured.

## 6. Independent review and Repair 1

Review: GPT-6.1 Sol (high), on its own fresh worktree. Commit `af429c3615e0977b2e0817fc0998366848a1053b` on
`review/multi-2d-oak-pass2-assets-v1`. Verdict: `INTEGRATION DECISION: NEEDS CHANGES`, with 0 blocker / 2 major / 0 minor / 0 nit.

- **R1 (major): an internal rack boundary selected open-grown oaks. FIXED in Repair 1.**
  - Before: the rule measured to every edge of the oak's own rack polygon.
  - Now: `rackExposedEdges(polygon, otherShownRackPolygons)` keeps only the boundary portions with no other shown rack just
    beyond them (0.5 m cells, 0.5 m outward probe). `oakGrowthFormAt` measures to those portions only. The result is cached
    once per rack per build.
  - A boundary shared between adjoining racks lies inside continuous woodland, so oaks beside it stay interior. The 4 m
    extraction-rack strip drawn over the Rack 1 / Rack 2 boundary is not treated as an opening.
  - A rack with no exposed boundary gives interior oaks, and they are not counted as `withoutPolygon`.
  - Diagnostics `openRule` now states the exposed-boundary rule and the sampling constants.
  - New U28 section B2 uses three adjoining racks, with the middle one longer than its neighbours:
    - seam oaks 1 m from a shared boundary stay interior;
    - outer-perimeter oaks are open;
    - the exposed side beyond the neighbours' extent is open;
    - the middle rack's exposed boundary is exactly 80 m of 240 m;
    - plus enclosed-rack and no-polygon cases.
  - Two extra mutants are killed: neighbours ignored at the call site, and every cell forced exposed.
- **R2 (major): the hedgerow oak reuse keeps the interior form. OPEN, by owner decision.** The reviewer confirmed the
  clearance measurement independently: the open form reaches 12.91 m at the 20 m layout reference, against a 6.87 m envelope.
  The owner chose to leave R2 blocked rather than amend the packet or lift the `surround.js` fence. It needs routing to the
  surround lane: widen the hedgerow-oak envelope there, then set `HEDGEROW_MODEL_MAP.oak.variant = 'open'` in `geometry.js`.
- The reviewer noted that the 1,161 aggregate in §3 mixed U02's non-numeric summary into the total. The table now reports per-unit
  results only.

Repair 1 gates (`run4-r1`, evidence under `run4-r1/`):

| Check | Result |
|---|---|
| Release build | 0 warnings / 0 errors |
| Module graph | 41 modules |
| `pack-trees --check` | 10/10 |
| Slice | 28/28 units; U01–U27 counts identical to run3; U28 27 |
| Turntable | 47 |
| Hedgerow suite | 35 |
| Known base failures | 3, identical to base |
| `git diff --check` | clean |
| `.p0ref` | unchanged |
| Fence | unchanged: `geometry.js`, U28 and this handoff only |

No delta review was requested: per the owner, work stops here with R2 open.
