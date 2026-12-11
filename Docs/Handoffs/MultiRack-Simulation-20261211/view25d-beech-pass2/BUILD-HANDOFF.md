# BUILD HANDOFF — European Beech Pass 2 (owner-locked) in the Angled 2.5D stand view

| | |
|---|---|
| Feature branch | `feat/multi-2d-beech-pass2-assets-v1` |
| Base | `origin/integration/2d-sim` = `66d0efe3a234ea62125fb4d5253810961e58eb07` |
| Code commit | `039b83ac84503969370f6f2cbfa63a191161c5d5` (all source + tests); this handoff + the ledger land in the next commit |
| Protected | `origin/main`, `integration/2d-sim`: untouched (nothing merged, no PR) |
| Builder | Claude Opus 5.5 (`claude-opus-5-5`), high effort; provenance in `routing-ledger.jsonl` (seq 4 started, last line completed) |
| Status | **Built and verified in Node; awaiting independent review. NOT merged.** |
| Unity | NOT RUN (not required: browser-lab change only) |
| Browser / Edge / CDP / Unity / `selftest.sh` / full `2d-gate.sh` | NOT RUN (forbidden by the packet) |

The owner will judge the look live (playtest). Nothing here claims a visual check.

## 1. What changed

All edits are inside the packet's file fence: `src/Ui/multi/map/view25d/**` (packer, provenance, README, `geometry.js`, two lines in
`adapter.js`) and `tests/view25d-**`, plus this handoff folder. **Zero** edits to `surround.js`, `turntable.js`, dialogs, tutorial,
lenses, panels, `multi.html`, `multi.css`, Core, wwwroot, Unity assets, `Docs/Project`, `MultiRoutes.cs`, the csproj or
`module-graph.mjs` (no new module).

1. **`assets/pack-trees.py`**
   - It now reads a second workshop, `--beech-workshop <WORKSHOP_ROOT>/European-Beech-Pass2-LOCKED`, given on the command line.
     No account path is hard-coded.
   - It packs the nine interactive GLBs `exports/glb/beech_{interior,edge,open}_lod{0,1,2}.glb` and the four textures in
     `exports/textures/`. It never reads any `*_master.glb`, `.blend`, `sources/`, `references/`, `comparisons/` or scripts.
   - Every input is pinned by SHA-256 (the `SHA256SUMS.txt` / `LOCKED-PASS2.json` values). The manifest is pinned to
     `27be661c…dfb29` and cross-checked: the owner approval string, the coordinate contract, the master measurements used as
     references, every LOD entry (pin, root node, mesh nodes, budget) and the texture pins.
   - Beech GLBs have a root empty `Beech_<form>_LOD<n>` with the two mesh children `Trunk` / `Crown`. The parser accepts exactly
     that, with identity transforms. `COLOR_0` is normalized uint16 RGBA with alpha 1 everywhere; it is read as an RGB tint.
   - **Sitka / oak carry-over (deviation, see §5.1).** The Realistic-Tree-Pilot workshop (the Sitka Pass 5 / oak Pass 2 sources) is
     not on this host. `--workshop` is therefore optional:
     - Without it, the Sitka / oak portion of the committed TREES block is carried over byte-for-byte: models, runtime materials,
       the leading 210 blob views (2,677,590 B), textures and provenance records. It is checked first against
       `SITKA_OAK_CARRY_SHA256 = bf04f900…7215`, computed from base `66d0efe3`.
     - With it, that portion is rebuilt from the GLBs and must reproduce the same pin.
     - Beech is packed after Sitka / oak, so their bytes and offsets do not move.
   - The pilot beech (`exports/beech-mature{,-s11,-s17}`, `textures/beech/`) is gone.
2. **TREES block regenerated.**
   - Size: 18,792,705 B → **21,253,312 B**. sha256 `b466e11e…334a` → **`9eafefa0c1e7e358b1e647f2c1817634c0677cf5e6eeb278a8be5867c7db4357`**.
   - `geometry.js` grows from 46,737,259 to 49,211,801 B.
   - ASSET, GROUND, PINE, HEDGEROW, HEDGEBANK, DEADWOOD and REGEN are **byte-identical** (table in §3).
   - All **21 Sitka + oak models decode to the base digests** (U29 A6; U27 pins the 12 oak keys, U28 the 9 Sitka).
3. **`geometry.js` code** (surgical, WSL patcher, each anchor asserted unique, generated blocks hashed before and after):
   - **Growth-form rule `beechGrowthFormAt`.** It reuses the oak R1 exposed-boundary test `rackExposedEdges`, which gained an
     optional `probesM` argument (the oak keeps its single 0.5 m probe), and returns the outward normal of each portion.
     - Beech probes `[0.5, 5.5]` m: a boundary portion is exposed only when neither probe lands in another shown rack. So a boundary
       shared with an adjoining rack, directly or across an extraction-rack strip up to 5 m wide (`ExtractionRackMaxWidthM`), is
       inside continuous woodland.
     - No exposed portion within max(3 m, engine `crownRadiusM`) → **interior**.
     - Exposed portions within that band facing one way → **edge**: the root is yawed so the open side +X points exactly along the
       outward normal of the nearest exposed portion. There is no jitter.
     - Exposed portions ≥ 60° apart (outer corner, or a rack narrower than the band) → **open-grown**, keeping the display yaw.
     - Only plain polygon geometry on the displayed racks; no forestry math.
   - **Scaling** stays engine-driven (`heightM`, `dbhCm`, `crownRadiusM`, `crownBaseM`) through the unchanged `assetTreeTransforms`,
     with each form's own reference.
   - **Leaf normal map.** The beech leaf material (`asset-beech-foliage`, one for all forms / LODs / trees) attaches the leaf atlas
     normal map `beech-foliage-normal` at the GLB scale 1.0. The Sitka / oak cut-outs carry none, as before.
   - **Diagnostics.**
     - `buildStandScene(...).beech`: draws, textureGroups, forms, formRule, edgeSample (with normal and yaw), openSample,
       withoutPolygon.
     - `assetLayer.stats().beech.byForm`.
     - `assets.diagnostics().trees.beech`: draws `pass2` / `v2-fallback` / `hidden`, per form × LOD source / pin / triangles /
       materials, the four textures.
     - `tierOf()` reports form / LOD / GLB / pin. `beech: { draws }` appears in the TREES-unavailable branch.
   - **Hedgerow beeches** keep the interior form. Their crowns are narrowed horizontally to the surround clearance envelope:
     `HEDGEROW_MODEL_MAP[...].crownEnvelopeRatio` with `hedgerowCrownFitXZ`, crown matrices only (see §4.2).
   - **Sitka-only counters.** The Sitka edge-facing sample is now explicitly restricted to Sitka. Behaviour is unchanged: only Sitka
     had an edge form before.
4. **`adapter.js`**: one diagnostics line plus its comment: `beech: currentBuild ? currentBuild.beech || null : null`.
5. **Tests.**
   - New **U29 `tests/view25d-slice/test-beech-pass2.mjs`** (29 assertions), registered in `run-view25d-slice-linux.sh`.
   - Count pins updated only where the TREES block legitimately changed:
     - U03: 54 models, and the edge-beech variant rule;
     - U06: 31 'core'-bucket / 14 TREES images;
     - U18: 36 models, beech references / sources / LOD0 triangles, 14 embedded textures, beech aliased into one interior group;
     - U27: 14 TREES images; the pilot-beech digests are replaced by the base oak digests;
     - U28: 14 TREES images; the pilot-beech digests are dropped, Sitka kept;
     - hedgerow suite: beech reference 19.998 m, the drawn reach uses `crownFitXZ`, and `crownEnvelopeRatio` must equal the
       surround numbers.
6. **`assets/README.md`**: beech Pass 2 and carry-over documentation. Five pre-existing example command lines contained account
   paths; they were anonymised to `<WORKSHOP_ROOT>/…` / `<STAGING_DIR>/…`, as the packet's anonymisation rule requires for
   changed files.

## 2. Packed GLBs and textures

Workshop: `<WORKSHOP_ROOT>/European-Beech-Pass2-LOCKED`, read only.
- `cd exports && sha256sum -c SHA256SUMS.txt` gives 17/17 OK before and after. The file lists the manifest, 12 GLBs and 4 textures;
  the coordinator's "16/16" counted only the GLBs and textures.
- The manifest still hashes `27be661c…dfb29`.
- `find -printf '%T@ %s %p'` over all 73 workshop files is identical before and after: no mtime or size changed.

| Key (form) | GLB | Trunk + Crown = tris | Budget | Bytes | Source SHA-256 | Packed model digest (U29 / modelDigest) |
|---|---|---|---|---|---|---|
| `beech:mature:0` (interior) | `exports/glb/beech_interior_lod0.glb` | 400 + 10,400 = 10,800 | 8k–12k ✔ | 3,792,396 | `d30ab2053602113d1729553599bbf9e35673284b886462e18060a89cfbe882cc` | `dd3cf3cc…7278` |
| `beech:mature:1` | `exports/glb/beech_interior_lod1.glb` | 140 + 3,050 = 3,190 | 2.4k–3.4k ✔ | 3,244,424 | `b66edc7c2fe8dd0abb8c1c54b80b7e4099da573849684e0bb05ed61011287bcf` | `86e2c74c…8776` |
| `beech:mature:2` | `exports/glb/beech_interior_lod2.glb` | 72 + 790 = 862 | 600–900 ✔ | 3,066,636 | `61e115998c3802215ff7c33870c60d97406ddafd9dde5a569c62cc890d8ae194` | `f0a84c10…d5cb` |
| `beech:edge:0` (edge) | `exports/glb/beech_edge_lod0.glb` | 400 + 10,400 = 10,800 | ✔ | 3,758,824 | `9bc94936cdc848fb92953beba3464bdd57c9be6cbef0e1c5490a0a394faf6a37` | `efda5e03…6fd9` |
| `beech:edge:1` | `exports/glb/beech_edge_lod1.glb` | 140 + 3,050 = 3,190 | ✔ | 3,238,168 | `eddd0b6aeec63237969ae5ba6c74eb4b92169064d0615bda26d4e65296385f2a` | `bb7ca2cd…f1e0` |
| `beech:edge:2` | `exports/glb/beech_edge_lod2.glb` | 72 + 790 = 862 | ✔ | 3,066,628 | `e3fceb3a5bd819081acdc2d420665a9f9836b6554a10e44e5c051f44ade21b28` | `96604034…cbe6` |
| `beech:open:0` (open-grown) | `exports/glb/beech_open_lod0.glb` | 340 + 10,400 = 10,740 | ✔ | 3,596,304 | `c89c3792745fb88ef221de72302d07bcca8d3179fb419262db24991f08dab0e1` | `1683d1c3…60c2` |
| `beech:open:1` | `exports/glb/beech_open_lod1.glb` | 126 + 3,050 = 3,176 | ✔ | 3,215,448 | `3251af166d59e063d22e2b05f4d9a3accbd185ae0f514628d17d92eb52079919` | `13b1bfe9…c4d1` |
| `beech:open:2` | `exports/glb/beech_open_lod2.glb` | 60 + 790 = 850 | ✔ | 3,066,280 | `4e7af5eb3d179af1e9c62d8804fe27d2d0396982bc768eb23e686ae9c45ee950` | `206f75f7…fcb9` |

The art variants `dominant` / `suppressed` alias the interior files (one bucket group). Each GLB is about 3 MB because it embeds the
four images; only the geometry is packed, and the images are embedded once (below).

| Texture key | File | Bytes | SHA-256 | Role |
|---|---|---|---|---|
| `beech-bark` | `exports/textures/beech_bark_basecolor_1024.jpg` | 182,111 | `ae511d03fb82d114a078d1855c32f2d6d0b56a0a14624c59f2a92b5ec4fcc8fe` | colour (sRGB) |
| `beech-bark-normal` | `exports/textures/beech_bark_normal_1024.jpg` | 310,202 | `f598100450dc262523b60a7663809080425bc41bae0dee3da0fe49c86e969f7b` | normal (linear) |
| `beech-foliage` | `exports/textures/beech_leaf_atlas_basecolor_1024.png` | 1,174,900 | `3adcf8b7dded85adcc8433ab437ef6436adb77147ed8ddd146e9875899ce2a9f` | cut-out (sRGB) |
| `beech-foliage-normal` | `exports/textures/beech_leaf_atlas_normal_1024.png` | 1,324,930 | `1211cfa7868a8ea65f1b40aac6ff74c9fd712a853398301da4bcd35879bc2f2a` | normal (linear) |

- Each texture is byte-identical to the image inside all 9 GLBs and embedded **once**. They are shared by every form, LOD and tree,
  and the beech hedgerow reuse.
- Runtime materials: one `asset-beech-realistic-bark` (trunk + crown branches, normal scale 1.0) and one `asset-beech-foliage`
  (alphaTest 0.45, double-sided, `COLOR_0`, leaf normal 1.0).
- **Per-form reference** (manifest `files[].measured` of the form master; height / DBH / crown base / crown radius):
  - interior 19.998 / 0.4291 / 6.641 / 4.536;
  - edge 19.774 / 0.43 / 5.06 / 4.853;
  - open 17.526 / 0.43 / 2.284 / 7.616.
  - One reference for all three LODs of a form, as for oak.
- **LOD2** follows the manifest's material data: it is a simplified leaf-card silhouette on the same `Beech_Bark` / `Beech_Leaf`
  materials. The manifest has no impostor material, so there is no OPAQUE shell. Beech LOD2 takes the normal cut-out path.
- Provenance: `trees-provenance.json` sha256 `923fb59b…3a32`, section `europeanBeechPass2`. The blob is 4,274,024 B (dedup
  22 views / 14,100 B). Embedded texture bytes total 11,568,153.

## 3. Verification (final run on `039b83ac`)

Evidence (outside the repo): `<EVIDENCE_ROOT>/` (`base/`, `pack/`, `final/`, `final-slice/`, `final-check/`,
`mutants/`). sha256 prefixes:

| File | sha256 prefix |
|---|---|
| `final/env.txt` | `40ce57480db78293` |
| `final/pack-trees-check.txt` | `a1c6ff2dad63999d` |
| `final/build-release.txt` | `9f34de53d5677c48` |
| `final/module-graph.txt` | `6e43ad75e8733d0f` |
| `final-slice/slice/view25d-slice-linux.log` | `9c33b27515c57d3e` |
| `final/suites/suites-summary.txt` | `aa1bbef1a64c9505` |
| `final/workshop-sha256sum-c.txt` | `72c544f63a408c75` |
| `final/blocks.txt` | `3299cc8d10554911` |
| `base/blocks.txt` | `816c7a00434976da` |
| `base/trees-model-digests.json` | `3f29dbe6e14857df` |
| `final-check/trees-model-digests.json` | `88a306124402a014` |
| `pack/run1.txt` | `70f2c4d2c905e3e7` |

Toolchain:
- Node: `$HOME/.local/node/bin/node` v22.22.1 linux-x64 (Linux build, never the Windows `node.exe`), run with
  `NODE_OPTIONS=--no-warnings`.
- dotnet: `$HOME/.dotnet/dotnet` SDK 8.0.134 (`global.json` 8.0.133 + latestPatch).
- Python: 3.14.4 `python3 -I -B`. No `__pycache__` was left behind.

| Check | Base `66d0efe3` | Feature `039b83ac` |
|---|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | — | **0 warnings / 0 errors** |
| `node build/2d-gate/module-graph.mjs <out>` | 41 modules (oak handoff) | **PASS, 41 modules**, acyclic, 1 module script tag |
| `pack-trees.py --beech-workshop <root> --check` | — | **PASS** (TREES reproducible, provenance matches, 7 other blocks byte-identical to their pins, order OK, carry pin matched) |
| Packer run twice | — | identical block sha `9eafefa0…` on both runs |
| Slice runner `SKIP_DRIVE=1` | 28/28 units | **29/29 units, OVERALL PASS** (U01–U28 counts identical to base; U29 new = 29) |
| U18 `test-realistic-trees` | 25 | 25 |
| U27 `test-sitka-pass5` | 38 | 38 |
| U28 `test-oak-pass2` | 27 | 27 |
| U25 `test-instand-inspection` (Stand Inspector fly-in) | 84 | 84 |
| U22 `test-light-overlay` / U24 `test-camera-controls` / U21 `test-competitor-badges` | 18 / 48 / 22 | 18 / 48 / 22 |
| `tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` (not in the runner) | 35 | 35 |
| `tests/view25d-hedgerows/test-hedgerow-deblob.mjs` | 44 | 44 |
| `tests/crop-turntable/turntable.test.mjs` | 48 checks | 48 checks |
| `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | 42 checks | 42 checks |
| `git diff --check 66d0efe3 HEAD` | — | clean; no mode changes; no CR |
| `.p0ref/SitkaLab.Core.dll` | `9a99f781…34b3` | unchanged `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |

Base counts come from a `git archive 66d0efe3` copy outside the repo, run with the same Linux node.

**Generated blocks** (bytes, sha256):

| Block | Base | Feature |
|---|---|---|
| ASSET | 3,359,718 `a6cc013c…84b0` | identical |
| GROUND | 3,767,686 `027ab0af…91cc` | identical |
| PINE | 5,734,231 `da4c3138…5892` | identical |
| **TREES** | 18,792,705 `b466e11e…334a` | **21,253,312 `9eafefa0…4357`** |
| HEDGEROW | 2,863,586 `7ae67e8a…c4a` | identical |
| HEDGEBANK | 4,161,028 `02188226…fce8` | identical |
| DEADWOOD | 4,145,506 `c74beb35…8cd7` | identical |
| REGEN | 3,442,050 `863f72b6…dc4e` | identical |

**Other `pack-*.py --check`.**
- `pack-assets` / `-ground` / `-pine` / `-hedgerow` / `-hedgebank` / `-deadwood` / `-regen` / `-paths` each need their own workshop
  or zip inputs. None of these is on this host, so they were **not run**.
- Substitute evidence:
  - the table above, base vs feature;
  - `pack-trees --check`, which proves each block equals the size + sha256 pinned in its own provenance file;
  - U08 `test-workshop-payload` (35) and U13 `test-paths-road-assets` (27), both PASS.

**Known base failures, disclosed and unchanged.** Each fails exactly as on base: the normalised failure lines of base and feature
hash identically.
- `tests/view25d-assets/test-asset-geometry.mjs` (exit 1; "Sitka/oak/beech report the asset render path; Scots pine, … keep the
  procedural fallback", a stale expectation);
- `tests/view25d-assets/test-asset-log-orientation.mjs` (exit 1; `TypeError: Cannot read properties of null (reading 'reference')`);
- `tests/view25d-management-graphics/test-mg-units.mjs`: 4 of 119 fail (GR-U01 "ground block follows the V2 block…", "asset crowns
  never rise above H", SP-U14, UC-U10).

**Mutation sanity check of U29.** Each mutant was applied temporarily to `geometry.js`, then restored from a byte copy and confirmed
with `cmp`. **8 / 8 killed**:
1. the 5.5 m strip probe dropped;
2. the open-grown two-sides rule disabled;
3. neighbour racks ignored at the call site;
4. the beech facing replaced by the Sitka (jittered, any-edge) facing;
5. band `<=` changed to `<`;
6. the leaf normal map not attached;
7. the LOD2 early-pop drawn-geometry box guard disabled;
8. the hedgerow crown fit not applied to the drawn matrices. This mutant survived the first U29 draft, so a drawn-instance check
   was added.

### What U29 covers (29 assertions)
- **A. Payload.**
  - The nine pins / bytes / per-node triangles / manifest budgets / per-form references, and no master or pilot beech.
  - The art variants alias the interior form.
  - Every LOD (LOD2 included) is 3 primitives on one bark and one leaf material, with no impostor.
  - The edge form opens toward +X: crown reach +X / −X is 7.24 / 2.83, 7.31 / 2.99 and 7.71 / 3.29 m.
  - The four textures are embedded once, byte-identical to the images in all 9 GLBs.
  - The 21 Sitka + oak models equal base.
- **B. Form rule.**
  - Edge on one exposed side, open-grown at outer corners, interior otherwise; the exact 3 m band edge.
  - Edge yaw error 0 against the outward normal; drawn +X · outward ≥ 0.9999 with lean.
  - Engine transforms per form, max error 2.28e-6.
  - Interior / open keep the display yaw.
  - Build and layer form diagnostics; one interior bucket group.
- **B2. Racks.**
  - Adjoining racks: seam beeches stay interior. Outer sides are edge, outer corners open, and the middle rack's exposed side beyond
    its neighbours is edge.
  - **A 4 m extraction-rack strip between two racks stays interior** (exposed 120 of 200 m). An 8 m gap is an opening, and so is a
    rack shown alone.
  - The oak's single-probe behaviour is unchanged.
  - A 6 m rack exposed on both flanks gives open-grown beeches.
- **C. LOD2 early-pop guard.**
  - Three 571 px edge beeches whose old estimate is off-screen keep LOD0 while their cards reach 4.1 m into view.
  - Beyond the drawn-geometry box they drop to LOD2.
  - No flicker when panning back.
- **D. Cold-mount deadwood.**
  - Beech stump / snag / log gate on exactly `beech-bark`, `beech-bark-normal`, `cut-end`.
  - Nothing procedural is drawn meanwhile.
  - With the 14 TREES images held they draw V2 and never a TREES texture; the living beech is hidden.
  - After release the shared leaf material carries the leaf normal map; the oak leaves carry none.
- **E. Picking, diagnostics and hedgerow.**
  - Exact ray pick through the pick proxy reports `{edge, LOD2, beech_edge_lod2.glb, pin}`, and the tier follows LOD changes.
  - One bark and one leaf material across all 15 keys × 3 LODs.
  - Asset diagnostics report per form × LOD pins and draws `pass2`, next to oak `pass2` / Sitka `pass5`.
  - The Crown Transparency toggle reaches and restores the beech leaves.
  - Hedgerow beeches are interior with `crownFitXZ` 0.7735 / 0.8061 / 0.8108, and the drawn instance reach stays inside the
    envelope.
- **E2. Mounted adapter.** `diagnostics.beech` goes hidden → pass2 (forms interior 1 / edge 1), and `assetTierOf` reports both tiers.
- **F. TREES failure.** V2 fallback: no edge / open keys, no facing, `draws: 'v2-fallback'`.

Still intact, by the unchanged code plus the existing suites above:
- Stand Inspector fly-in (U25, inspect-stand-clarity);
- exact ray picking (U04, U29);
- Floor Light (U22) and Sun Shafts (inspect-stand-clarity, 42 checks);
- the `1`–`5` badges (U21);
- camera controls (U24);
- solid canopy.

They were **not** re-driven in a browser.

## 4. Decisions (with numbers)

### 4.1 Form selection (requirement 4)
- Interior, edge and open-grown are selected by the exposed-boundary rule in §1.3, built on the oak R1 `rackExposedEdges` from the
  start. The R1 bug is not repeated: shared boundaries are interior (U29 B2).
- The beech adds a 5.5 m second probe. Live Demo 1 draws the extraction-rack strip **over** the shared Rack 1 / Rack 2 boundary
  (`rackCorridorOf`: the polygons adjoin), which the single probe already handles. The second probe also covers racks separated by a
  strip gap of up to 5 m (`CorridorKindRules.ExtractionRackMaxWidthM`).
- Edge vs open:
  - one exposed direction within the band → edge, facing outward without jitter (a margin tree faces its open side);
  - two directions ≥ 60° apart → open-grown.
- The oak rule itself is unchanged.

### 4.2 Hedgerow beech clearance (requirement 5)
- The envelope is the countryside surround module's `SURROUND_HEDGEROW_MODELS` (read only, not edited).
  - beech-01 / -02 / -03: `crownEnvelopeM` 4.98 / 5.19 / 5.22 at `refHeightM` 23, i.e. **0.2165 / 0.2257 / 0.2270 × h**.
  - It is used with `innerClearanceM` 1.0 + 0.15 m margin.
- **Open form**: LOD1 / LOD2 max radial reach 9.64 m at 17.526 m = **0.550 × h**, far outside. The edge form is 7.78 m at 19.774 m
  = 0.393 × h.
- So the hedgerow beeches **keep the Pass 2 interior form**, as the packet requires.
- **Finding:** even the interior form does not fit. It reaches 5.597 m at 19.998 m = **0.280 × h**. Drawn unchanged, hedgerow beech
  crowns would intrude up to about 1.0–1.2 m into the 1.15 m clearance band, and the existing hedgerow envelope assertion would fail.
- **What I did** (inside the fence, `geometry.js` only):
  - The hedgerow layer narrows **only the beech crown horizontally** by `crownFitXZ` = 0.7735 / 0.8061 / 0.8108.
  - The factor is computed from the decoded LOD1 / LOD2 geometry, floored to 1e-4, and is the same for both LODs.
  - The drawn reach then sits exactly at the envelope: 0.2165 / 0.2256 / 0.2269 × h.
  - Height, trunk, textures and the layout are unchanged, and the oak / hawthorn are not narrowed.
- **Deferred to the surround polish lane:** widen the beech envelope (for the interior form about `crownEnvelopeM` 6.44 at
  `refHeightM` 23, i.e. 0.28 × h). Then `crownEnvelopeRatio` in `HEDGEROW_MODEL_MAP` follows the new numbers and the fit becomes 1.
- The hedgerow suite asserts that `crownEnvelopeRatio` equals the surround numbers, so they cannot drift silently.

### 4.3 Look (requirement 6)
- Solid canopy is preserved. Global lighting is not touched and no per-tree tint is added: the existing display tint path is
  unchanged.
- The beech green is the approved leaf atlas.
- The leaf normal map is the authored `Beech_Leaf` normal; it affects shading only, not colour.
- The eye-level underside darkness (52–60%) is an **accepted caveat** in `LOCKED-PASS2.json`; the owner judges it live.
- The other accepted caveats are carried, not "fixed":
  - a small +X flank gap on edge LOD0;
  - smooth-oval solo outlines;
  - the repeating bark scar column;
  - LOD2 lumpy-blob silhouette, about 9% smaller;
  - uniform green in demo renders.

## 5. Deviations and open risks

1. **Carry-over instead of a full rebuild.**
   - Sitka / oak could not be rebuilt from source here: the Realistic-Tree-Pilot workshop is absent from this host. A deep search
     found none.
   - The packer carries the committed Sitka / oak portion under a SHA-256 pin instead, and U27 / U28 / U29 prove the decoded models
     are byte-identical to base.
   - The full-rebuild path (`--workshop`) keeps the original parsing code and must reproduce the same pin, but it was **not
     exercised** on this host.
2. **Leaf normal map embedded and used.** The packet lists the four textures, so the leaf atlas normal (1.32 MB, about 1.77 MB of
   base64) is embedded and attached. It is the only TREES foliage normal map. It is a GLB-authored material input, not a new look,
   but the owner should confirm it live.
3. **Hedgerow beech crowns narrowed** (§4.2). This is a presentation compromise until the surround lane widens the envelope.
4. **Ledger lines 2–3** (written by the coordinator, not edited by me) contain worktree paths that include an account-like name. The
   packet forbids editing existing ledger lines, so the coordinator should decide whether to redact them.
5. **Anonymisation grep false positives.** The packet's literal account-name `git grep` (§2 of the packet) over the changed files
   reports 56 lines in `geometry.js`. All of them are base64 data (base already had 52; 4 more arise by chance in the new beech base64).
   The other hits are the 2 coordinator ledger lines. No code, comment, provenance, README, test, handoff or commit text contains an
   account or personal name.
6. Runtime performance (draw calls / FPS) on real GPUs was not measured. Beech now uses 3 groups (interior / edge / open) × at most
   3 batches per LOD. The pilot used 3 seeds × 3, so the count is no higher.

## 6. Not verified

- Any browser rendering, Edge, CDP drivers, screenshots: not run (forbidden). **The owner will playtest live.**
- Unity, `Core.Tests`, `Phase1Save.Tests`, full `2d-gate.sh`, `selftest.sh`: not run (out of scope / forbidden).
- The other packers' `--check` (inputs absent; substitute evidence in §3). `pack-trees.py --workshop` full-rebuild mode (pilot
  workshop absent).
- Visual quality of the edge orientation, the open-grown spread, the leaf normal map and the narrowed hedgerow beech crowns.

## 7. Repair 1 (ledger redaction)

At the coordinator's request, the account-name worktree paths in the coordinator's ledger lines (seq 2 and 3) were redacted to the placeholders `<WORKTREES>/` and `<MAIN_CHECKOUT>`. This is the one sanctioned exception to "never edit existing ledger lines"; no other field changed, and every line still parses as JSON. Seq 6 records it with the ledger sha256 before (`542b164e1167a772c119ca0b2aa2414905e59d13c3ae77190715ac56882071a8`) and after (`42706ab69f7e2034dfabc302214127ee35e215c738e828b1d1df62328325c7a2`). The external evidence folder is cited as `<EVIDENCE_ROOT>` (it was written as a home-relative path). No code, asset or test changed, so the suites were not rerun.

---

```
IMPLEMENTATION HANDOFF
Task: view25d-beech-pass2-20261211 — wire European Beech Pass 2 (owner-locked) into the 2.5D stand view
Worker: Claude Opus 5.5 (claude-opus-5-5), high effort
Role: builder
Branch: feat/multi-2d-beech-pass2-assets-v1
Base: 66d0efe3a234ea62125fb4d5253810961e58eb07 (origin/integration/2d-sim)
Context commit: 66d0efe3a234ea62125fb4d5253810961e58eb07
HEAD: code 039b83ac84503969370f6f2cbfa63a191161c5d5; the handoff commit follows it (see git ls-remote in the builder reply)
GITHUB HANDOFF PATH: Docs/Handoffs/MultiRack-Simulation-20261211/view25d-beech-pass2/BUILD-HANDOFF.md
GITHUB HANDOFF COMMIT: the commit adding this file (feature branch tip)
EXTERNAL EVIDENCE ARCHIVE: <EVIDENCE_ROOT>/ (base, pack, final, final-slice, final-check, mutants)
WHAT CHANGED:
- Beech Pass 2 interior / edge / open-grown x LOD0/1/2 packed into the TREES block (Sitka / oak carried over byte-identical, pinned)
- Exposed-boundary beech form rule (shared boundaries and <= 5 m extraction-rack strips interior; edge faces outward; corners open)
- Beech diagnostics, leaf normal map, hedgerow beech interior form fitted to the surround envelope; U29 + count pins
FILES CHANGED:
- src/Ui/multi/map/view25d/{geometry.js, adapter.js (2 lines), assets/pack-trees.py, assets/trees-provenance.json, assets/README.md}
- tests/view25d-slice/{test-beech-pass2.mjs (new), run-view25d-slice-linux.sh, test-realistic-trees.mjs, test-sitka-pass5.mjs,
  test-oak-pass2.mjs, test-scots-pine-assets.mjs, test-scots-pine-adapter-readiness.mjs}; tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs
SERIALIZED UNITY FILES TOUCHED:
- none
PLAYER-FACING RESULT:
- All three Demo 1 species are live in the 2.5D view: Sitka Pass 5, sessile oak Pass 2, European beech Pass 2 (interior inside the
  woodland, edge form facing out on exposed stand edges, open-grown at exposed corners); hedgerow beeches interior
SIMULATION / SAVE IMPACT:
- none (presentation only; no engine, Core or save change)
ASSETS ADDED OR MODIFIED:
- TREES generated block only (embedded data); no repo binary assets, no packages, no LFS
MUST-NOT-CHANGE HASHES / ANCHORS:
- ASSET a6cc013c, GROUND 027ab0af, PINE da4c3138, HEDGEROW 7ae67e8a, HEDGEBANK 02188226, DEADWOOD c74beb35, REGEN 863f72b6: identical;
  21 Sitka / oak decoded model digests identical; .p0ref 9a99f781 unchanged
INTENTIONALLY CHANGED HASHES / ANCHORS:
- TREES block b466e11e (18,792,705 B) -> 9eafefa0 (21,253,312 B); trees-provenance.json; geometry.js 0c5b1344 -> d9404eee
VERIFICATION RUN:
- dotnet build Release; module-graph; pack-trees --check; slice runner SKIP_DRIVE=1; hedgerow x2, turntable, inspect-stand-clarity,
  view25d-assets, mg-units; git diff --check; workshop sha256sum -c + mtimes; 8 mutants
VERIFICATION RESULTS:
- 0 warn / 0 err; 41 modules PASS; check PASS; 29/29 units PASS (U29 29); 35 / 44 / 48 / 42 PASS; known base failures identical;
  clean; 17/17 OK and unchanged; 8/8 mutants killed
SPEC CONFORMANCE (SPEC REQUIRED only): NOT VERIFIED (packet-only task; requirements 1-7 mapped in sections 1-4 above)
REMAINING VERIFICATION GATES:
- independent review; owner live playtest (look, edge orientation, leaf normal, underside brightness, hedgerow beech width)
KNOWN LIMITATIONS:
- Sitka / oak carried over (pilot workshop absent; --workshop mode unexercised); hedgerow beech crowns narrowed until the surround
  lane widens the envelope; no browser / GPU verification
UNRELATED WORK PRESERVED:
- main checkout untouched; no other worktree written; workshop read only (mtimes unchanged)
DECISIONS NEEDED:
- surround lane: widen the beech hedgerow envelope (about 0.28 x h) or accept the narrowed hedgerow crowns; coordinator: redact
  ledger lines 2-3 paths if required; owner: keep the leaf normal map
WORKER ASSESSMENT:
Ready for review: Yes
RECOMMENDED NEXT STEP:
- dispatch the independent reviewer on feat/multi-2d-beech-pass2-assets-v1; then owner playtest; no merge before both
```
