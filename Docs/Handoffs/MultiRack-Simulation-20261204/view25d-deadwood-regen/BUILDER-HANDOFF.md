# Builder handoff — 2.5D workshop deadwood + regen packs, harness intro fix

| | |
|---|---|
| Task | `view25d-deadwood-regen-v1` |
| Branch | `feat/multi-2d-view25d-deadwood-regen-v1` |
| Base | `9ece9c519ce26366177fac5e228fdc935ee5b018` (`origin/integration/2d-sim`) |
| Status | Implementation, Linux gates and Linux Chromium (software WebGL) checks done. Not pushed or merged. Needs a non-author review. Native Windows Edge GPU checks are deferred (see the last section). |

## What changed

1. **Offline packing (A).** Three new Python files (standard library only) sit under `view25d/assets/`:
   - `pack-deadwood.py` and `pack-regen.py` describe the two locked workshop packs;
   - `pack-workshop-common.py` does the shared work and imports the `pack-assets.py` helpers by path, as `pack-pine.py`
     does.

   Each packer appends its own generated block after PINE (`GENERATED DEADWOOD PAYLOAD`, then `GENERATED REGEN PAYLOAD`)
   and writes `deadwood-provenance.json` / `regen-provenance.json`. Packer behaviour:
   - every GLB and texture is pinned by SHA-256 (mismatch = abort);
   - the manifest values used (triangle counts, hashes, reference dimensions) are cross-checked;
   - every image embedded in a GLB must be byte-identical to the standalone file of its set;
   - each shared texture is embedded **once per set**, byte-for-byte;
   - `--check` writes nothing. It exits 0 only if (a) the generated `geometry.js` block is reproduced byte-for-byte and
     (b) the committed provenance JSON, parsed, has values equal to the regenerated ones for the top-level fields
     `command`, `embeddedModels`, `embeddedTextures`, `generator`, `materialMapping`, `notEmbedded`, `output` and
     `source`. The generation-environment fields `python`, `zlib` and `manifestAtGeneration` are not compared
     (`pack-workshop-common.py`, `--check` branch). The JSON file is therefore not byte-compared.

   The V2 ASSET, GROUND and PINE blocks are byte-identical to before (`pack-pine.py --check` PASS, U08).
2. **Runtime wiring (B), `geometry.js`.** Presentation only. Two parts:
   - **Per-pack runtime** (`createWorkshopPack`):
     - its own decode, its own texture readiness group, and one `MeshStandardMaterial` per texture set (glTF
       metallic-roughness semantics);
     - a pack draws only once its state is `ready`; a decode or texture failure disables only that pack;
     - geometry, materials and textures are disposed exactly once.
   - **Wiring in `buildStandScene`** for stumps, brash, snags (with a LOD0/LOD1 layer), logs, saplings, seedling clusters,
     shelters and undergrowth. Instanced batches; read-only diagnostics (`build.workshop`, `workshopDiagnostics()`).
3. **`adapter.js` (minimal, needed for readiness):**
   - pack states added to the scene cache key;
   - each pack's settlement triggers one rebuild from the latest frame (new `packRebuilds` counter; the CORE / pine
     `assetRebuilds` contract is unchanged);
   - `getDiagnostics().workshop` added.

   No new modules, routes, engine fields or `MapFrame` fields.
4. **Harness (C), `tests/` only:**
   - `tests/shared/intro-opening.mjs` closes the Three-Page Opening Introduction through its real Next / Next / Begin
     buttons (CDP mouse input, no page internals).
   - `drive-view25d-slice.mjs` `wait2DReady()` closes the intro after every page load. On a blank start it starts the
     built-in MA-1 stand through the real **New** dialog. MA-1 has no recipe, so it never resumes after a reload, whereas
     recipe / preset woodlands do.
   - Stale selectors exposed once startup worked were updated, test-side only (listed under "Harness fix").
   - New Phase W (W01–W06) checks the packs on real engine records.
   - New native-Linux runner `run-view25d-slice-linux.sh`.
   - Production intro UX is unchanged.

## Files

| File | Change |
|---|---|
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js` | runtime + two generated blocks (13,115,577 -> 20,743,382 bytes; see the size note under known limitations) |
| `.../view25d/adapter.js` | scene key, pack rebuild hook, diagnostics (+~25 lines) |
| `.../view25d/assets/pack-workshop-common.py`, `pack-deadwood.py`, `pack-regen.py` | new offline converters |
| `.../view25d/assets/deadwood-provenance.json`, `regen-provenance.json` | new provenance |
| `.../view25d/assets/README.md` | pack section |
| `tests/shared/intro-opening.mjs` | new shared intro helper |
| `tests/view25d-slice/drive-view25d-slice.mjs` | intro / blank-start fix, stale-selector updates, Phase W |
| `tests/view25d-slice/run-view25d-slice-linux.sh` | new Linux runner (U01–U12 + driver) |
| `tests/view25d-slice/run-view25d-slice-edge.sh` | U08–U12 registered |
| `tests/view25d-slice/test-workshop-payload.mjs` (U08), `test-workshop-deadwood.mjs` (U09), `test-workshop-regen.mjs` (U10), `test-workshop-readiness.mjs` (U11), `test-intro-opening-helper.mjs` (U12), `workshop-test-helpers.mjs` | new tests |
| `tests/view25d-slice/test-species-geometry.mjs`, `test-log-orientation.mjs` | legacy procedural checks build with the packs switched off (`withoutWorkshopPacks`) |
| `tests/view25d-slice/test-scots-pine-adapter-readiness.mjs` | pack images parked separately; new `packs` case |
| `tests/view25d-management-graphics/test-mg-units.mjs` | snag-top expectation: workshop snag = engine H (intentional change) |
| `Docs/Handoffs/MultiRack-Simulation-20261204/view25d-deadwood-regen/BUILDER-HANDOFF.md`, `PROVENANCE.md` | this handoff |

## Asset inventory (exact)

Triangle counts are from the GLBs and agree with the manifests. "Verts" are glTF vertices (the manifest lists Blender
vertices).

### Deadwood (block 4,145,506 bytes)

| Model | Source | Triangles | By material | Verts | GLB bytes |
|---|---|---|---|---|---|
| stump-conifer-fresh | stump_conifer_fresh.glb | 372 | Deadwood 372 | 468 | 1,362,352 |
| stump-broadleaf-fresh | stump_broadleaf_fresh.glb | 410 | Deadwood 410 | 502 | 1,363,668 |
| brash-patch-conifer-01 | brash_patch_conifer_01.glb | 406 | Brash 238 + Deadwood 168 | 631 | 2,997,108 |
| brash-patch-conifer-02 | brash_patch_conifer_02.glb | 386 | Brash 218 + Deadwood 168 | 594 | 2,995,808 |
| snag-conifer-01 LOD0 | snag_conifer_01.glb | 1,321 | Deadwood | 1,312 | 1,395,056 |
| snag-conifer-01 LOD1 | snag_conifer_01_lod1.glb | 432 | Deadwood | 525 | 1,364,532 |
| snag-broadleaf-01 LOD0 | snag_broadleaf_01.glb | 1,214 | Deadwood | 1,151 | 1,389,260 |
| snag-broadleaf-01 LOD1 | snag_broadleaf_01_lod1.glb | 374 | Deadwood | 454 | 1,361,912 |
| fallen-log-early (stages 0–1) | fallen_log_early.glb | 594 | Deadwood | 493 | 1,364,480 |
| fallen-log-weathered (stages 2–4) | fallen_log_weathered.glb | 564 | Deadwood | 406 | 1,361,512 |

**Deadwood packed sizes:**

- Geometry blob: 121,432 bytes (161,912 as base64).
- Textures: 2,971,367 bytes (3,961,963 as base64).
- Source GLBs total 16,955,688 bytes.

| Deadwood texture (embedded once) | Bytes | Referenced by |
|---|---|---|
| ccf-deadwood-albedo (JPEG, 1024², sRGB) | 389,594 | 10 GLBs |
| ccf-deadwood-normal (JPEG, OpenGL) | 461,427 | 10 |
| ccf-deadwood-orm (PNG; G = roughness) | 492,414 | 10 |
| ccf-brash-albedo (PNG RGBA, MASK 0.45) | 1,090,789 | 2 |
| ccf-brash-normal (JPEG) | 309,815 | 2 |
| ccf-brash-orm (PNG) | 227,328 | 2 |

### Regen (block 3,442,050 bytes)

| Model | Triangles | By material | Verts | GLB bytes |
|---|---|---|---|---|
| sapling-sitka | 1,096 | Foliage 748 + Wood 348 | 2,091 | 2,471,960 |
| sapling-pine | 820 | Foliage 556 + Wood 264 | 1,550 | 2,452,992 |
| sapling-oak | 660 | Foliage 464 + Wood 196 | 1,289 | 2,443,680 |
| sapling-beech | 748 | Foliage 520 + Wood 228 | 1,405 | 2,447,920 |
| seedling-cluster-conifer | 168 | Foliage | 368 | 1,583,388 |
| seedling-cluster-broadleaf | 140 | Foliage | 319 | 1,581,652 |
| tree-shelter-active | 244 | Wood | 308 | 839,596 |
| tree-shelter-expired | 300 | Wood | 306 | 839,868 |
| undergrowth-bramble-01 | 662 | Foliage 512 + Wood 150 | 1,539 | 2,451,712 |
| undergrowth-bracken-01 | 612 | Foliage 456 + Wood 156 | 1,316 | 2,444,276 |

**Regen packed sizes:**

- Geometry blob: 169,112 bytes (225,484 as base64).
- Textures: 2,395,360 bytes (3,193,953 as base64).
- Source GLBs total 19,557,044 bytes.

| Regen texture (embedded once) | Bytes | Referenced by |
|---|---|---|
| ccf-regen-wood-albedo (JPEG) | 128,750 | 8 GLBs |
| ccf-regen-wood-normal (PNG) | 560,812 | 8 |
| ccf-regen-wood-orm (PNG) | 136,989 | 8 |
| ccf-regen-foliage-albedo (PNG RGBA, MASK 0.45) | 852,512 | 8 |
| ccf-regen-foliage-normal (PNG) | 501,461 | 8 |
| ccf-regen-foliage-orm (PNG) | 214,836 | 8 |

**Dedup.** Embedding a copy per GLB would add 13,718,847 bytes (deadwood) and 16,767,520 bytes (regen). Hashes and block
SHA-256s are in `PROVENANCE.md`.

## Materials

| GLB material | Runtime material | Texture set | Alpha | Sides |
|---|---|---|---|---|
| M_CCF_Deadwood | `workshop-deadwood:M_CCF_Deadwood` | deadwood | opaque | front |
| M_CCF_Brash | `workshop-deadwood:M_CCF_Brash` | brash | alphaTest 0.45 | double |
| M_CCF_RegenWood | `workshop-regen:M_CCF_RegenWood` | regen-wood | opaque | front |
| M_CCF_RegenFoliage | `workshop-regen:M_CCF_RegenFoliage` | regen-foliage | alphaTest 0.45 | front (card pairs) |
| M_CCF_RegenWood (tree-shelter-active only, Repair R1) | `workshop-regen:M_CCF_RegenWood:tree-shelter-active` | regen-wood | opaque texture, drawn transparent: opacity 0.55, depthWrite false | front |

All four use the same settings:

- `MeshStandardMaterial`;
- `map` = albedo (sRGB);
- `normalMap` = normal (OpenGL convention, scale 1);
- `roughnessMap` = ORM (three.js samples its green channel = glTF roughness);
- `roughness` 1 and `metalness` 0;
- MASK materials keep depth write and use no blending.

The brash GLBs carry two primitives: the lopped limbs use the deadwood set and the needle sprays use the brash set.
Per-instance colour is used only for the existing decay shade on snags (1.0 / 0.92 / 0.84 / 0.76 / 0.68 by stage).

**Decision: MeshStandardMaterial, not Lambert.** The brief requires the ORM maps to be embedded, so they are actually
sampled. The V2 / pine assets use Lambert; at roughness 0.75–0.96 and metalness 0 the two shade very similarly in this
lighting. The Windows visual pass should confirm the match.

## Placement and scale rules

All inputs are engine records. Presentation constants are in `WORKSHOP_RULES` (`geometry.js`).

| Category | Engine fields consumed | Rule |
|---|---|---|
| Stumps | items: status `Felled`, speciesId, xM/zM/elevationM, stemDiameterM, else dbhCm | **Model:** conifer (Sitka spruce, Scots pine) or broadleaf (sessile oak, beech) fresh stump. **Scale:** X/Z = stem diameter / ref diameterM (0.30 / 0.34); Y = 0.48 m / ref heightM (0.30 / 0.32). **Cut height:** the existing 0.48 m convention is kept; the manifest scales Y by an input height and does not fix one. **Placement:** at the engine ground; the scaled 0.05 m skirt stays below ground (lowest vertex −0.075 to −0.080 m in U09). Stumps stay tree pick targets. |
| Brash | Felled conifer items only (treeId + stem position); standing stems of the rack | **Count:** one mat per stem. **Placement:** 1.2–1.8 m from the stump at a display-hash angle; up to 6 hashed candidates. A candidate must lie inside the rack polygon and keep ≥ 1.0 m + stem radius from every standing stem; if none fits, no mat (counted as `brashSkipped`). **Variant:** 01 / 02 by display hash only; no age, no recolour. **Scale:** uniform 0.8–1.2. Yaw by hash. **Ground:** sits on the drawn ground (relief skin where present) and tilts with the rack slope. Display only. |
| Snags | NaturalDead + standsAsSnag, speciesId, dbhCm, heightM, decayStageIndex | **Scale:** X/Z = dbhCm / ref dbhCm (28 / 32); Y = heightM / ref heightM (14 / 12). Base at the engine ground; the drawn top and pick top are groundY + H. The decay stage is a display shade only. **LOD:** LOD0 when the projected snag height (H × px per m) is ≥ 260 px; it drops to LOD1 below 220 px (hysteresis). Off-screen and pre-camera snags use LOD1. Both LOD batches are pick targets with aligned lookups. |
| Fallen logs | deadwoodLogs: decayStageIndex, lengthM, else heightM, dbhCm, else stemDiameterM, windBearing, xM/zM | **Model:** stage 0–1 → early; 2–4 → weathered. Stage −1 (lifecycle not recorded) or anything outside 0–4 keeps the existing V2 / procedural path. **Scale:** X = length / 6 m; Y/Z = diameter / ref diameterM (0.26 / 0.28). **Rotation:** `fallenLogYawRad(windBearing)` then the rack slope. **Placement:** AT the engine ground point, with no lift; the asset origin encodes the 0.02 / 0.05 m sunk seating. Both assets taper to the tip at +X, matching the bearing contract. |
| Saplings | planted: speciesId, heightM, u/v, juvenileId; shelters (isEffective) | **Model:** Sitka / pine / oak / beech sapling asset. **Scale:** uniform heightM / 1.5 m, so the top = engine height. **Sheltered juveniles:** a juvenile with an ACTIVE shelter and heightM ≤ 1.2 m tube height is drawn as the shelter only, because the opaque tube hides it and the asset is not clipped. **Fallback:** other species (birch, alder) keep the procedural marker. |
| Seedlings | pineRecruits (Scots pine); nativeRecruits: speciesId, heightM, u/v, recruitId | **Model:** conifer species → `seedling_cluster_conifer`; broadleaf → `seedling_cluster_broadleaf`; unknown species → procedural marker. **Scale:** uniform heightM / cluster model height (0.455 / 0.448 m), clamped to 0.5–2.0 for legibility; the clamped count is in the diagnostics. |
| Shelters | shelters: isEffective, u/v, shelterId | **Model:** `isEffective === true` → active, anything else → expired. `expiryYear` is never read. **Size:** fixed (scale 1). **Placement:** at the planted position, display-hash yaw. **Expired cues:** expired shelters keep the existing ground X and the "Expired" symbol. |
| Undergrowth | overlayCells (only supplied when overlay = undergrowth): polygon, brambleOpacity, brackenOpacity | **Count:** one patch per supplied cover > 0 per supplied cell. **Placement:** at the polygon vertex mean; a cell with both covers puts the two patches 0.45 m either side of it along a display-hash direction. **Scale:** uniform 0.85–1.15 from the opacity only (0.2 → 0.85, 0.95 → 1.15). **Guarantee:** no cell, no patch; overlay off means no patches. The existing draped overlay stays. Display only, no shadow. |

## Fallbacks and failure isolation

- **Pending.** While a pack is `pending`, its categories draw exactly as before (V2 asset or procedural).
- **Failure.** If a pack fails (texture decode) or is `unavailable` (payload decode), only that pack's categories fall back.
  CORE, pine and the other pack are untouched (U11 B–D).
- **Missing species or asset.** These take the existing path with no console error. Birch / alder stumps and snags, birch
  saplings and unknown recruit species are covered in U09 / U10.
- **Disposal.** Pack geometry, materials and textures belong to the mount and are disposed exactly once (U11 E: 44 objects
  at `c412c1c4`, 45 after Repair R1 with the active-shelter material clone; `dispose()` called twice). A scene rebuild disposes only its instance batches.

## Gates run (Linux, this machine)

| Gate | Command | Result |
|---|---|---|
| .NET | `cd Tools/MultiRackSitkaP1Lab && dotnet --version` | `8.0.133` |
| p0ref | `sha256sum .p0ref/SitkaLab.Core.dll` | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |
| Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | Build succeeded, **0 Warning(s), 0 Error(s)** |
| Module graph | `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` (worktree root) | `MODULE-GRAPH PASS: 32 modules, acyclic, all reachable from main.js` |
| Pack reproducibility | `python3 -I -B .../assets/pack-deadwood.py --check`; `pack-regen.py --check`; `pack-pine.py --workshop .../Realistic-Tree-Pilot-20261202 --check` | all PASS |
| Unit U01–U12 | `bash tests/view25d-slice/run-view25d-slice-linux.sh <ext dir>` (or each `node tests/view25d-slice/test-*.mjs`) | 12/12 PASS (assertions: U01 31, U02 13 cases, U03 30, U04 13, U05 17, U06 18, U07 10, U08 37, U09 28, U10 22, U11 15, U12 8) |
| MG units | `node tests/view25d-management-graphics/test-mg-units.mjs` | 116/118. The same 2 failures as on the base commit, see known limitations. |
| Browser (targeted) | `SKIP_UNIT=1 DRIVER_ARGS="--only-workshop 1" bash tests/view25d-slice/run-view25d-slice-linux.sh <ext>` | PASS (12/12; see below) |
| Browser (full driver) | `SKIP_UNIT=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <ext>` | see "Full driver run" |

Evidence (outside the repository): `/home/jer/.ccf-orch/ledgers/view25d-deadwood-regen-linux-20261204/browser/`.

### Targeted browser check (1920x1080, Chromium 156, SwiftShader software WebGL)

Original candidate `c412c1c4`. W02 and W03 below describe the behaviour the independent review rejected. See Repair R1 for
the current results.

- **H01.** The intro was closed via its real Next / Next / Begin buttons after every load (3 loads, 3 clicks each). H02:
  the blank start was opened via the real New dialog. No startup timeout.
- **W01.** Both packs are `ready` with 12/12 textures decoded (deadwood about 1.1 s, regen about 4.6 s after mount).
  `packRebuilds = 2`. Materials as listed above.
- **W02.** Six engine Felled stems drew 6 workshop stumps (4 conifer, 2 broadleaf). The 4 conifer stems got 4 brash mats
  (01: 1, 02: 3), each 1.2–1.8 m from its stump.
- **W03.** The planted Scots pine and oak (0.6 m) use their sapling assets at scale 0.4. The oak is inside its active
  shelter, so only the shelter is drawn. Shelter state = engine `isEffective`.
- **W04.** Undergrowth overlay: 312 bramble and 312 bracken patches, equal to the 312 / 312 engine cells with cover. Every
  patch is inside its cell.
- **W05.** Overlay off draws 0 patches.
- **W06.** Two 2D/2.5D switches gave identical GPU totals ([37 geometries, 24 textures]). `gl.getError() = 0`. Console 0,
  CSP 0, 404 / 5xx / external 0.
- **Z01.** Zero 404 / 5xx / external / CSP / console errors across the run.
- **Screenshots:** `targeted-workshop/W-workshop-stump-brash-undergrowth-1920x1080.png` and
  `W-workshop-sapling-shelter-1920x1080.png`.

### Full driver run

Two Linux Chromium runs of the existing driver after the fix. Evidence: `browser/full-1920x1080/` and
`browser/mixed-recheck-1920x1080/`.

**Startup timeout fixed.** "fresh 2D load" now passes. H01: the intro was closed via its real buttons on all 14 page loads.
H02: 5 blank starts were opened via the New dialog.

**Full run (all phases), 42 PASS / 6 FAIL:**

- **PASS:** A01–A09, A11, A13 (a real Scenario 1 fell draws the workshop stump), A14–A16, B01–B03, C01, D01, E01–E05,
  E08–E12, E14, W01–W06, H01 and Z01 (zero 404 / CSP / console / external errors over the whole run).
- **FAIL A03b and A10 / A12:** stale assertions, explained under known limitations.
- **FAIL E06 and E07:** stale assertions. Both were updated test-side and pass in the recheck:
  - E06 now counts which workshop snag LODs are in use as scene content. Snag LOD0 geometry is uploaded once, on first
    use; it is not a per-rebuild leak.
  - E07 accepts supplied snag / log assets in place of procedural branch stubs.
- **FAIL E13:** deferred Windows check, see below.

**Mixed-phase recheck (`--only-mixed 1`), 25 PASS / 1 FAIL:**

- E01–E12, E14, E08, E09, W01–W06, H01 and Z01 PASS.
- The only FAIL is **E13**. On Linux SwiftShader, the GPU geometry / texture counts went 75 / 13 at the baseline to 70 / 12
  after the first remount, then stayed constant through 3 orbit + toggle cycles. Counts fell; they did not grow. The cause is
  not established. E13 is one of the deferred Windows GPU checks and is not claimed here.

## Harness fix (C) — explanation

On a fresh `/multi` page, the Three-Page Opening Introduction (`#intro-screen`, modal) opens on every load. A fresh server
also shows a blank start: no woodland is drawn until New / Load. So `wait2DReady('fresh 2D load')`, which waits for
`#crowns use`, timed out, and later clicks would have hit the modal. The fix is in `tests/` only:

1. **Intro.** `tests/shared/intro-opening.mjs` `dismissIntroOpening(cdp)`:
   - waits for the dialog;
   - clicks the visible page's real Next, Next, Begin buttons with CDP mouse events;
   - waits until `!dialog.open` and `data-intro-active === 'false'`.

   It reads the DOM only. It never imports modules, never calls `close()` / `click()` and never writes datasets (U12
   asserts this). It returns `shown: false` when no intro appears.
2. **Blank start.** `wait2DReady` runs the helper after every page load. If the workspace is a blank start, it opens
   **New → built-in MA-1 → Start woodland** in the real dialog, confirming the discard prompt if it appears. MA-1 has no
   recipe, so a woodland created by the API and then reloaded stays blank by design; only recipe / preset woodlands resume.
3. **Stale steps exposed once startup worked.** These are test-side updates only:
   - A07 rack focus uses the visible minimap rack (`#woodland-minimap [data-minimap-lane]`); the old `#area-switch` was
     retired by the UI redesign.
   - The inspector heading now shows "Rack N · Tree M", so the checks map it back through the store's `treeTitle`.
   - The Work Plan overlay is closed before Advance.
   - The advance waits use 90 s (as the MG driver).

No production file under `src/Ui/multi/**` outside `view25d/` was changed. Production intro UX is unchanged (U12 also checks
that `intro.js` carries no test bypass).

## Known limitations / risks

- **Served size.** `geometry.js` grows by about 7.6 MB, to about 20.7 MB. It is loaded only when the player switches to
  2.5D, and the pack textures decode asynchronously after mount (regen about 4.6 s under SwiftShader). Halving the textures
  to 512 px would need a JPEG decoder (not in the standard library); that is left as an owner decision.
- **Sheltered saplings (updated in Repair R1).** Every planted sapling with a species asset is drawn whole, as exported,
  at any height and in any shelter state. The active shelter tube is translucent (opacity 0.55), so the sapling reads
  through it, and its branches can extend past the 0.11 m tube wall. Branch hiding inside shelters was declared "the
  engine/shader's job" by the owner and is not attempted here.
- **Brash (updated in Repair R1).** A Felled conifer shows one mat only while its felling is fresh: engine `deathYear` in
  the current or previous ecological year. Older fellings, or a frame without `deathYear` / `ecologicalYear`, show none.
  No browning over time is implied (variant choice is a hash). Broadleaf fellings get no brash: the pack has none.
- **Logs.** Logs with no recorded lifecycle (stage −1) keep the existing path. Stage 5 (complete breakdown) is never drawn
  (Repair R1). Log length uses the disclosed height proxy (`lengthM` = pre-fall height), so whole-tree-length logs are
  expected.
- **Seedling clusters.** A clamped recruit (heightM < 0.23 m or > 0.91 m) is drawn at the clamp size, not its exact height.
- **Shading.** `MeshStandardMaterial` vs the Lambert V2 / pine shading needs the Windows GPU visual pass.
- **Pre-existing, not caused by this change.**
  - Confirmed on base `9ece9c51` before any edit:
    - `test-mg-units.mjs`: GR-U01 "ground block ends the file" (stale since the PINE block) and "asset crowns never rise
      above H". Same 2 failures, 116/118.
    - `tests/view25d-assets/test-asset-geometry.mjs` and `test-asset-log-orientation.mjs` already failed after the pine
      plug-in. They are outside this task's runner and were left unchanged.
  - Could not run on base, because the driver timed out at startup, but not attributable to this change:
    - Full-driver A03b compares 2D SVG screen coordinates; the 2D renderer and layout are untouched here.
    - A10 / A12 expect trunk collars and older ring counts. The base code documents collars as "retired by MG-01..MG-05
      ... always 0".

## Repair R1 (after the independent review that rejected `c412c1c4`)

Bounded repair of review findings M1, M2 and m1 and the provenance wording nit. The assets, provenance pins, packing,
harness intro fix and unrelated behaviour are unchanged.

### M1: active shelter no longer hides the sapling

- `geometry.js` always instances the species sapling for a planted juvenile, at any height and in any shelter state. The
  old `inside` skip (active shelter and height <= 1.2 m) is gone. `saplingsInsideActiveShelter` now counts drawn saplings
  that stand in an active shelter (diagnostic only). The shelter/sapling relationship is still only read from the engine
  (`isEffective`, `juvenileId`).
- The active tube is translucent. `WORKSHOP_MODEL_MATERIAL_OVERRIDES['tree-shelter-active']` makes `createWorkshopPack`
  clone the shared `M_CCF_RegenWood` material once per mount for that model only: `transparent: true`, `opacity: 0.55`,
  `depthWrite: false`, with the same maps, alphaTest and side. Its name is
  `workshop-regen:M_CCF_RegenWood:tree-shelter-active`. The shared material, which the expired shelter and the saplings
  use, stays opaque. The clone is exposed as `pack.modelMaterials()` and in diagnostics (`modelMaterials`). Pack
  `dispose()` disposes it exactly once (U11 E now tracks 45 objects). The active shelter GLB is a single primitive, so the
  stake shares the tube's translucency.

### M2: brash only for fresh fellings

- **Minimal read-only hook in `main.js` (approved fence exception).** `buildAreaFrame` adds one field to each frozen
  MapFrame item: `deathYear: Number.isFinite(item.deathYear) ? item.deathYear : null`.
  - **Why it is needed:** the view25d frame had no freshness signal. The engine's felling year already reaches the page
    on every scene item (`MultiProjectedMapItemDto.DeathYear`, camelCase `deathYear`; `store.js` already reads it for
    status text). Editing the engine is forbidden.
  - **What it does not change:** the SCENES schema ignores extra fields, and the SVG renderer does not read the field.
    Nothing is computed. No rendering or engine behaviour changes.
- **Freshness rule in `geometry.js`.** `workshopBrashIsFresh(deathYear, ecologicalYear)` is true only when both values
  are finite and `deathYear >= ecologicalYear - WORKSHOP_RULES.brashFreshYears` (1), which means the current or previous
  ecological year. It uses the existing `frame.ecologicalYear`. A missing `deathYear` or `ecologicalYear` draws no brash.
  Placement and model choice are still deterministic from the tree ID and position.
- **Diagnostics.** New `workshop.deadwood.brashHistorical` counter. New `samples.brashOmitted` records
  (`treeId`, `deathYear`, `frameYear`, `reason`: `historical` / `no-death-year` / `no-ecological-year`). Brash samples now
  carry `deathYear`.
- **`adapter.js` rebuild key.** The scene cache key now includes `frame.ecologicalYear`, so freshness re-evaluates when the
  year changes even if `sceneRevision` did not.
- **Guard update in `test-mg-units.mjs` (reviewer attention).** The existing static guard banned the token
  `ecologicalYear` anywhere in the handwritten renderer, and the packet-required comparison tripped it.
  - The guard now allows exactly three things: the one comparison inside `workshopBrashIsFresh`, which may have only one
    call site; the single frame read in `buildStandScene`; and the adapter key.
  - Any other code use still fails the guard. Mutation check: an extra `f.ecologicalYear + 1` in `adapter.js` turns it
    red.
  - **If the reviewer prefers no year comparison in the renderer, the alternative is an engine-supplied freshness flag.**
    That needs an engine change, which this task cannot make.

### m1: stage-5 logs omitted

The log loop skips `decayStageIndex === 5` before anything else, with or without the deadwood pack: no mesh, no
procedural fallback, no deadwood position. New counter `workshop.deadwood.logStage5Omitted` and new samples
`samples.logsOmitted` (`reason: complete-breakdown`). Stage -1 keeps the legacy path exactly as before.

### Provenance wording

`PROVENANCE.md` and the packer bullet above now say what `--check` actually compares. The generated block is compared
byte-for-byte. The provenance JSON is compared field by field (`command`, `embeddedModels`, `embeddedTextures`,
`generator`, `materialMapping`, `notEmbedded`, `output`, `source`); `python`, `zlib` and `manifestAtGeneration` are ignored.

### Tests changed

- **U09 `test-workshop-deadwood.mjs`** (35 assertions):
  - fresh fellings in the current and the previous year draw mats;
  - fellings at current - 3 and current - 2, a missing `deathYear` and a missing `ecologicalYear` draw none (with
    reasons), while every stump stays;
  - in a mixed rack only the fresh fellings get mats, at the same deterministic positions;
  - stage 5 is omitted with and without the pack, and -1 stays on the legacy path.
- **U10 `test-workshop-regen.mjs`** (27 assertions):
  - 0.4 / 0.6 / 1.2 / 1.6 m oaks in active shelters and a 0.6 m oak in an expired shelter all have drawn instances in
    every oak sapling batch;
  - the active tube material is a transparent clone (opacity 0.55, depthWrite false, same maps / alphaTest), and the
    expired tube uses the unchanged opaque shared material;
  - there is one override material per mount, and rebuilds reuse it.
- **U11 `test-workshop-readiness.mjs`:** exactly-once disposal now also tracks the override material.
- **Browser driver `drive-view25d-slice.mjs`:**
  - W03 asserts drawn sapling batch instance counts (mesh catalog `workshop-sapling:<model>:p0`) against the engine's
    planted juveniles, plus the sheltered sapling's batch and the translucent tube material;
  - new W02b (fresh brash with the frame `deathYear` equal to the engine scene `deathYear`);
  - new W07 (advance until the fellings are 3 years old: no brash, stumps kept);
  - new W08 (real-browser synthetic frame: stage 5 omitted, 0 workshop, -1 legacy);
  - new W09 (no console / CSP / 404 after W07–W08).
- **MG `test-mg-units.mjs`:** the narrowed `ecologicalYear` guard above.

### R1 gates (Linux, this machine)

| Gate | Result |
|---|---|
| `dotnet --version` | `8.0.133` |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | Build succeeded, 0 Warning(s), 0 Error(s) (Debug also 0 / 0) |
| `.p0ref/SitkaLab.Core.dll` sha256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |
| `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | PASS: 32 modules, acyclic, all reachable from main.js |
| Unit U01–U12 (`SKIP_DRIVE=1 ... run-view25d-slice-linux.sh`) | 12/12 PASS (U01 31, U02 13 cases, U03 30, U04 13, U05 17, U06 18, U07 10, U08 37, U09 35, U10 27, U11 15, U12 8) |
| `pack-deadwood.py --check` / `pack-regen.py --check` | PASS / PASS (blocks c74beb35... 4,145,506 bytes and 863f72b6... 3,442,050 bytes, unchanged) |
| MG units | 116/118: the same 2 failures as the base (GR-U01, asset crowns above H); the narrowed year guard passes |
| Targeted Chromium (`SKIP_UNIT=1 DRIVER_ARGS="--only-workshop 1" SAVE_SCREENSHOTS=0`) | OVERALL PASS, 16 passed / 0 failed |

Targeted Chromium details (Chromium 156, 1920x1080, SwiftShader):

- **W01:** 12/12 textures decoded.
- **W02 / W02b:** 4 conifer fellings in Year 0 drew 4 mats, each with `deathYear` 0 equal to the engine scene value.
- **W03:** drawn batches `sapling-oak` 1 and `sapling-pine` 1 equal the engine's planted juveniles. The 0.6 m oak inside
  its active shelter is drawn, and the tube material is `...:tree-shelter-active` (opacity 0.55, depthWrite false).
- **W04 / W05:** 312 / 312 patches; overlay off draws 0.
- **W07:** at Year 3, 0 mats, 4 omitted as `historical`, all 6 stumps still drawn.
- **W06:** remount totals identical ([35, 21, 6] twice), `gl.getError()` 0.
- **W08:** stage 5 omitted; `W8-0` (workshop) and `W8--1` (legacy) drawn.
- **W09, Z01:** console 0, CSP 0, 404 / 5xx / external 0.
- **H01 / H02:** real intro buttons and the New dialog.

Evidence: under the durable CCF storage root, `Verification/view25d-deadwood-regen-r1-20261205/` (`unit/`, `targeted/`,
`targeted-console.log`).

Not run in R1: the full driver (its pre-existing A03b / A10 / A12 failures are unchanged by this repair), screenshots, and
the deferred Windows Edge GPU checks. **Not verified:** how the translucent tube looks to a player. W03 checks the drawn
instance and the material state, not a rendered image.

## Deferred to the Windows combine pass (NOT claimed here)

These native Windows Edge GPU checks are deferred: **E08** and **E10, E11, E12, E13, E14** (Scots pine supplied-asset path,
picking, per-LOD visuals and frame time, orbit and view-toggle leak checks with real GPU). Also deferred: rendered player
review of the new assets on a hardware GPU and a frame-time profile with the packs present. All browser evidence here is
Linux Chromium with SwiftShader software WebGL.
