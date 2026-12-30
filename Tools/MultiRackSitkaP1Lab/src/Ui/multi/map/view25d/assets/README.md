# view25d realistic assets (V3) — offline conversion

The Angled 2.5D Stand View draws Sitka spruce, sessile oak and European beech (living trees, fresh stumps, snags and
fallen logs) from geometry and textures converted **offline** from the owner-supplied `CCF_Woodland_Asset_Pack_V2`.

The original converters still produce canonical blocks offline. Their provenance hashes and
carry pins describe those expanded blocks. Each converter now uses `binary_packs.py` to read
and write them losslessly as metadata in the JS module and raw bytes in `../packs/*.bin`.
Run `python3 -I -B binary_packs.py` here to check both modules and their
`*-packs-provenance.json` size and SHA-256 records. The converter refuses a lossy round trip.

Each pack starts with the original mesh bytes. The generated MESH ranges are half-open offsets
in the canonical mesh buffer. A texture descriptor gives its pack, byte offset, length and MIME
type. The three realistic tree species have separate packs. Oak and beech also supply the
surround. New pack names require a matching UI route and embedded resource. Older conversion
notes below refer to the expanded offline representation and the source passes at that time.

## Stand trees: close-up LOD0 only (2026-12-11)

Task `inspect-cleanup-and-closeup-trees-only`: every living stand tree (Sitka spruce, sessile oak, European beech, Scots
pine, and the V2 living fallback of the first three) is drawn with its **close-up LOD0 model at every zoom**. The stand view
has no mid / far tree models and no level-of-detail switching (`geometry.js` `ASSET_TREE_LOD = 0`, `assetTreeModelKey`).

* **TREES block** (`pack-trees.py`): ships LOD0 only. All LOD0 / LOD1 / LOD2 inputs are still verified against their pins;
  `lod0_only()` then drops the 24 LOD1 / LOD2 models, the Sitka impostor and oak crown-shell materials and their 5 textures,
  and re-encodes the blob. Block 21,253,312 -> 11,845,323 bytes. `trees-provenance.json` (`closeUpOnly`) lists what is dropped.
  The LOD0-only Sitka / oak portion is pinned by `SITKA_OAK_LOD0_CARRY_SHA256`, so `--check` works without the Sitka / oak
  workshop. The notes on Sitka LOD2 impostors, oak crown shells and LOD1 / LOD2 triangle counts below describe the verified
  workshop inputs, not what is shipped. Since 2026-12-12 (task `view25d-beech-single-lod0`) the beech has no LOD tiers at
  all: one interactive model (beech Pass 3), so only 14 Sitka / oak LOD1 / LOD2 models are dropped; the block is now
  10,885,532 bytes. Since the oak Pass 3 swap (task `view25d-oak-pass3-single-lod0`, 2026-12-12) the oak is read as LOD0 only
  (its LOD1 / LOD2 / master GLBs are never read), only the 6 Sitka LOD1 / LOD2 models and 3 Sitka impostor atlases are
  dropped, and each species is carried or rebuilt under its own content pin (`CARRY_SHA256`, which replaces
  `SITKA_OAK_CARRY_SHA256` / `SITKA_OAK_LOD0_CARRY_SHA256`); the block is now 13,082,674 bytes. Since the beech Pass 4 R6
  swap (task `view25d-beech-pass4-r6`, 2026-12-13) each beech form is one full-quality GLB (tier 0) with 2048 maps; the block
  is now 22,075,240 bytes. Since the Sitka Pass 6 + sessile oak Pass 4 swap (task `view25d-sitka-p6-oak-p4-20261214`,
  2026-12-14) all three species ship single-tier full-detail GLBs directly at tier 0 (no LOD1 / LOD2 or impostors at all),
  with 12 deduplicated Lambert textures (4 per species). That revision was 44,381,999 bytes.
* **V2 ASSET block** (`pack-assets.py`): its bytes still hold LOD1 / LOD2 living-tree models, because its pinned source
  (`CCF_Woodland_Asset_Pack_V2.zip`) was not available to repack it, and the block stays byte-identical to its provenance pin.
  The PINE block dropped its LOD1 / LOD2 on 2026-12-30 (see "Pass 4 needles"). The runtime never builds a
  living-tree model whose LOD is not 0 (`createAssetPrimitives`), so those tiers can never be drawn or swapped in.
* `asset-manifest.json` is the verbatim manifest of the V2 archive (byte-checked by `pack-assets.py --check`), so it still
  lists the archive's LOD1 / LOD2 GLBs; it describes the source pack, not what the stand view draws.
* Unchanged: the ground, rack, deadwood (incl. the workshop snags' own LOD0 / LOD1), regeneration, hedgebank and hawthorn
  hedgerow blocks. The countryside hedgerow oaks / beeches share the stand's interior / woodland LOD0 model (narrowed to the
  surround's crown envelope by `hedgerowCrownFitXZ`).
* Performance: the old LOD policy capped LOD0 at 48 trees because all-LOD0 frames were the slowest measured (43-52 ms on an
  Intel UHD 630, R2 fixtures). Close-up-only is the owner's choice; its frame cost has not been re-measured.

## Files

| File | Purpose |
|---|---|
| `pack-assets.py` | Offline converter, Python 3 standard library only. Verifies the archive, parses GLB, quantises, de-duplicates, downsamples PNG, writes the block. |
| `asset-manifest.json` | Byte-identical retained copy of the pack's manifest (SHA-256 `e755ea9e494674a555377bcef1c80d7e714c2f8f2d186682a645faac1cdf2b9c`). |
| `provenance.json` | Conversion command, source hashes, output hash and size, material mapping, per-model vertex/triangle counts, embedded texture list, what is not embedded and why. |
| `README.md` | This file. |

The 83 MB pack itself, its reference/concept images and the staged copies stay **outside** the repository
(archive: `CCF_Woodland_Asset_Pack_V2.zip`, 83,371,440 bytes, SHA-256
`652f108c6744117670db1ba4ee777e93a5e6a36103559561738c1aa0c80a1e24`).

## Regenerate / verify

From a WSL or Linux shell (any working directory):

```bash
python3 -I Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-assets.py --zip /path/to/CCF_Woodland_Asset_Pack_V2.zip
# verify the committed block is reproducible (writes nothing, exit 0 = identical):
python3 -I Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-assets.py --zip /path/to/CCF_Woodland_Asset_Pack_V2.zip --check
# optionally stage the pack's models/textures to an external folder for inspection:
python3 -I .../pack-assets.py --zip ... --stage-out <STAGING_DIR>/ccf-woodland-v2
```

The script stops with `PACK-ASSETS FAIL` if the archive size/hash, the manifest hash, any of the 69 per-file hashes,
the 51 GLB / 18 PNG inventory, a living-tree crown envelope (base/top/radius vs manifest reference dimensions) or a
triangle count does not match. Output bytes depend on the zlib version recorded in `provenance.json`.

## What is embedded

* 27 living-tree models: 3 species × 3 stable visual variants (`mature`, `dominant`, `suppressed` — art labels only,
  never ecological classes) × LOD 0/1/2. Each keeps its `Trunk` node and its `Crown` node primitives (crown bark +
  alpha-cut-out foliage) with separate materials. Since 2026-12-11 only the 9 LOD0 models are ever built at runtime (see
  "Stand trees: close-up LOD0 only" above); the LOD1 / LOD2 bytes remain only because the block is pinned to its archive.
* 9 deadwood models: 3 species × `stump-fresh`, `snag`, `fallen-log`.
* 11 textures: 3 bark colour (256 px, sRGB), 3 bark normal (128 px, linear), 3 foliage cut-out (512 px, edge-dilated),
  `cut-end` (128 px), and `forest-floor`, a seamless 512 px composite made from the four supplied ground textures
  (needle litter base with moss / leaf-litter / exposed-soil patches).

Positions and UVs are quantised to 16 bits against each primitive's own range (sub-millimetre error); identical buffers
(index buffers and foliage UVs shared by the variants, deadwood geometry shared by species) are stored once.

## Not embedded (and why)

* **Juvenile** models: existing frames give planted saplings a height only (no DBH, crown radius or crown base), so the
  independent trunk/crown transform cannot be driven from existing state. The existing sapling markers are kept.
* **Decayed stumps** (`stump-decayed`, `cut-end-decayed`): felled items expose no stump age/decay signal; all stumps use
  the fresh asset. Snags and logs keep their existing decay stages as a shade step.
* **Understorey** (`fern`, `bracken`, `bramble`): existing frames carry understorey only as overlay-cell cover fractions;
  turning cover into plant instances would be a new presentation rule, so it is deferred.
* Reference/concept PNGs and the pack previews are AI/CPU visual targets, not runtime art.

## Licence / provenance note

The pack README states the GLB geometry and PNG textures were generated procedurally from its included Python source
with no downloaded model, library texture or third-party image, and makes no representation about exclusive copyright
or a signed licence disposition. Public publication and production licensing acceptance are separate owner gates.

## Sitka floor + extraction rack pack (`pack-ground.py`, second generated block)

`pack-ground.py` (stdlib, imports the helpers above by path) converts the owner workshop pack
`Sitka-Ground-Litter-20261203/exports` (signed off 2026-12-04) into its own `GENERATED GROUND PAYLOAD` block, appended
after the V2 block, which stays byte-identical. It pins 11 input files by SHA-256 and embeds: the 4 m needle-litter and
needle-moss ground tiles (512 px), five scatter props with their 256 px cut-out atlas, the floor micro-relief (20 m tile,
16-bit, 256 x 256 uint16 samples), the 4 x 20 m extraction rack strip mesh (218 vertices, 336 triangles) with its
albedo / OpenGL normal / roughness maps (512 px) and the rack micro-relief (16-bit, 128 x 640 uint16). Sources, sizes,
hashes, the licence note and what is not embedded are in `ground-provenance.json`.

```
python3 -I pack-ground.py --exports <WORKSHOP_ROOT>/Sitka-Ground-Litter-20261203/exports
python3 -I pack-ground.py --exports <dir> --check   # proves geometry.js and ground-provenance.json are reproducible
```

In the 2.5D view (geometry.js) the pack is presentation only: racks with >= 75 % Sitka standing stems get the needle floor
(moss blended in by a slow display noise), a display-only relief skin (micro-relief at half amplitude, faded to zero at
every stem so trunk bases stay on the engine ground; the flat engine-elevation ground stays as the pick surface) and the
scatter. The rack strip is drawn on the Rack 1 / Rack 2 shared edge, module by module, only where no standing trunk lies
inside the 3.5 m clearance band.

## Scots pine (`pack-pine.py`, third generated block)

`pack-pine.py` (stdlib, imports the `pack-assets.py` helpers by path) converts the approved Pass 3 Scots pine from the owner
workshop `Realistic-Tree-Pilot-20261202` into its own `GENERATED PINE PAYLOAD` block (`PINE_PAYLOAD_META`,
`PINE_PAYLOAD_BLOB_BASE64`, `PINE_PAYLOAD_TEXTURES`), appended after the V2 and GROUND blocks, which stay byte-identical. It
pins nine GLBs and six 1k textures by SHA-256, reads the reference dimensions from the workshop manifest (20.0 m height,
0.36 m DBH, 11.8 m crown base, 3.1 m crown radius = p99 visible spread) and embeds:

* nine living-tree models: seeds 01 / 02 / 03 as the art variants `mature` / `dominant` / `suppressed` (labels only, never
  ecological classes) x LOD 0/1/2, each with its `Trunk` and `Crown` primitives and the GLB `COLOR_0` tint (since 2026-12-11
  the runtime builds only the three LOD0 models; LOD1 / LOD2 stay in the pinned bytes, never drawn);
* six 1k textures, embedded once each byte-for-byte (JPEG bark stays JPEG): `scots-pine-bark` (+`-normal`, lower plated
  trunk), `scots-pine-bark-upper` (+`-normal`, shared by the upper trunk AND the crown branches) and `scots-pine-foliage`
  (+`-normal`).

```
python3 -I pack-pine.py --workshop <WORKSHOP_ROOT>/Realistic-Tree-Pilot-20261202
python3 -I pack-pine.py --workshop <root> --check   # proves geometry.js and pine-provenance.json are reproducible
```

Sources, hashes, the material mapping, per-model measured envelopes and what is not embedded (master, 2k maps, deadwood)
are in `pine-provenance.json`. Scots pine has no deadwood assets, so its stumps / snags / logs keep the procedural path.

### Pass 4 needles (`pack-pine-needles.py`, 2026-12-30)

The Pass 3 needles looked smudgy on the Stand Map. Each 0.6 m card used only about a quarter of its 512-texel atlas cell, so
the needles were far smaller than a pixel and averaged into flat shards. The cards also had one random normal each and almost
no range from light to dark. `pack-pine-needles.py` replaces the foliage only:

* two new 1k maps (`scots-pine-foliage` and its normal map), drawn by the script itself with every cell filled by bold needle tufts;
* new cards on rounded pads. The pads sit where the Pass 3 foliage sat (`pine-needle-pads.json`), with smooth pad normals, light
  tops and dark undersides. The crown ends at the 20 m reference height and keeps the 3.1 m reference radius;
* the Pass 3 trunk, upper stem, branches and four bark maps are carried byte for byte (`CARRY_SHA256`). LOD1 / LOD2, which were
  never drawn, are dropped. Triangles per tree fall from 8,280-9,664 to 4,348-4,796.

The maps and cards are original work made here, with no outside image or model. `PINE_NEEDLE_DAYLIGHT_BALANCE` in `geometry.js` sets
their brightness. `pack-pine.py` is now only the first step: if it is ever run again, run this script straight after it.

```
python3 -I -B pack-pine-needles.py            # needs Pillow
python3 -I -B pack-pine-needles.py --check    # writes nothing; add --pass3 <old view25d folder> to check the pad positions too
```

## Realistic Sitka spruce / sessile oak / European beech (`pack-trees.py`, TREES block)

The stand and Stand Inspection draw one full-detail tier per form at every zoom. The generated TREES block
contains seven GLBs and twelve PNGs in 58,145,551 bytes. The packer reads only pinned files under each
workshop's `exports/`. Each species shares four relative PNGs across all forms and instances. The packer
embeds each map once, preserving UVs, normals and linear vertex colours. See `trees-provenance.json` for hashes
and each workshop's `reports/PROVENANCE-AND-LICENCES.md` for source terms. These workshops use original
procedural art and grant no public distribution licence.

| Species and form | Triangles | Height (m) | DBH (m) | Crown base (m) | Crown radius (m) |
|---|---:|---:|---:|---:|---:|
| Sitka spruce P7 interior | 32,655 | 22 | 0.381 | 8.10 | 3.42 |
| Sitka spruce P7 edge | 36,320 | 22 | 0.473 | 1.68 | 4.29 |
| Sitka spruce P7 open | 41,989 | 20 | 0.487 | 0.29 | 5.06 |
| Sessile oak P5 woodland | 29,316 | 19.46 | 0.594 | 6.75 | 4.262 |
| Sessile oak P5 open | 35,232 | 15.67 | 0.931 | 1.938 | 7.525 |
| European beech P5 woodland | 21,710 | 12.1 | 0.427 | 5.284 | 3.5 |
| European beech P5 open | 31,422 | 11.7 | 0.634 | 3.837 | 5.5 |

These are display references rounded to millimetres. Engine dimensions drive the stand. Oak and Sitka use
manifest height above soil and crown base. Sitka uses the manifest spray radius. Oak and beech use one quarter
of the sum of the horizontal spans. Beech uses the second percentile of leaf triangle centre heights for crown
base. DBH is the area-equivalent stem diameter at 1.3 m. Oak and Sitka use the connected stem tube only,
excluding side branches. The stem section for open Sitka lies in `Crown`.

* Sitka maps mature, dominant and suppressed art variants to interior, edge and open. Edge faces local +X
  toward the nearest rack boundary with up to 15 degrees of yaw variation. Bark and branches share one
  material with normal scale 1.12. Needles use normal scale 0.84 and cutoff 0.45.
* Oak and beech use woodland for all three variants and the extra open form at exposed rack boundaries.
  Internal boundaries and hedgerows keep woodland. Oak trunk and branch materials share bark maps with
  normal scale 1.0 and distinct daylight multipliers. Leaves use normal scale 0.88 and cutoff 0.50.
  Open oak retains its 1.25 crown stretch ceiling and opaque bough picking.
* Both oak and Sitka split a continuous stem between Trunk and Crown. The packer measures the shared ring.
  Three.js relative morph targets fit the trunk to that ring after independent scaling, including the inspection
  colour and outline passes. The stem foot stays fixed. Uniformly scaled hedgerow oaks use neutral weights.
* Beech keeps all wood in Trunk. Its sprays use cutoff 0.45. Both materials use normal scale 1.0. Hedgerow
  beeches narrow both wood and sprays to fit the layout envelope.
* Living trees wait for the TREES texture group independently of ground and deadwood. A failed TREES load
  selects the existing V2 living models. The locked previous workshop passes are separate offline references.

Run from this directory. Set `WORKSHOP_ROOT` to the parent of the workshop directories. An omitted species is
carried from the existing payload and checked against its content hash. Omit `--check` to regenerate the block
and provenance.

```sh
python3 -I -B pack-trees.py --oak-workshop "$WORKSHOP_ROOT/sessile-oak-pass5-browser" --sitka-workshop "$WORKSHOP_ROOT/sitka-spruce-pass7-browser" --check
python3 -I -B pack-trees.py --check
```

For the locked oak P4 and Sitka P6 pair, run `python3 -I -B pack-trees.py --oak-pass 4 --sitka-pass 6 --check`
against a scratch copy of the packer and its inputs with `geometry.js` and `trees-provenance.json` from
`3d5777d3fef1e70a89c59ba29d0dbd10b640d04d`. The two flags also select the legacy embedded-image readers
when the corresponding workshops are supplied. The beech R6 reader remains available with `--beech-pass 4`
and its original workshop. For its historical whole-block check at `11d7467f`, select all three legacy passes.

## Realistic hedgerow Hawthorn Pass 2 (`pack-hedgerow.py`, HEDGEROW block)

`pack-hedgerow.py` (stdlib, imports the `pack-assets.py` helpers by path) converts the owner-approved Hawthorn Pass 2
models from the workshop `Native-Hedgerow-Trees-20261206` (locked 2026-12-08) into its own `GENERATED HEDGEROW PAYLOAD`
block (`HEDGEROW_PAYLOAD_META`, `HEDGEROW_PAYLOAD_BLOB_BASE64`, `HEDGEROW_PAYLOAD_TEXTURES`), inserted right after the
TREES block and before DEADWOOD (keeping all tree blocks together and leaving ASSET, GROUND, PINE, TREES, DEADWOOD and
REGEN byte-identical, with REGEN last). It is a presentation-only countryside surround asset and never enters
`ASSET_SPECIES` or stand simulation.

* Inputs (pinned by SHA-256 and cross-checked with `exports/asset-manifest.json`): 4 shipped GLBs
  (`hawthorn_seed_01_lod1.glb` 2,008 tris, `hawthorn_seed_01_lod2.glb` 700 tris, `hawthorn_seed_02_lod1.glb` 2,186 tris,
  `hawthorn_seed_02_lod2.glb` 688 tris) plus one shared 1k texture set embedded once byte-for-byte
  (`hawthorn_bark_albedo.jpg` 459,133 B, `hawthorn_bark_normal.jpg` 847,260 B, `hawthorn_foliage_albedo.png` 649,164 B).
  `seed_01` is the single-stem gnarled form (6.185 m height, 6.132 m visible crown width); `seed_02` is the multi-stem
  gnarled form (6.39 m height, 6.154 m visible crown width).
* Ground contact: origin `(0, 0, 0)` is stem centre at ground level with the trunk base authored 0.05 m below `Z = 0`
  (glTF `Y = -0.05 m`). The runtime places hedgerow trees at the drawn countryside ground height with zero lift, preserving
  the 5 cm burial.
* Materials: one shared `MeshLambertMaterial` for hawthorn bark (trunk + crown branches; `COLOR_0` tint, bark normal map at
  scale 1.5, surround mist fade) and one shared `MeshLambertMaterial` for hawthorn foliage (`alphaTest: 0.45`, double-sided,
  `COLOR_0` tint, surround mist fade). Sessile oak and European beech hedgerow trees reuse the realistic geometries and
  texture sets already packed in the TREES block (zero texture duplication).
* Bundle cost: 2,863,586 bytes added to `geometry.js` (179,300 B quantised geometry blob + 3 shared 1k textures in base64).
* Not embedded: masters (~102k-105k tris, offline stills only), LOD0 (~7.0k-7.6k tris, omitted because surround hedgerows
  sit outside the managed stand where LOD1 is already crisp and avoids ~450 KB extra base64 and ~3.5x per-tree cost), and
  `hawthorn_foliage_normal.png` (511,108 B, matching the existing TREES block convention).

```
python3 -I -B pack-hedgerow.py --workshop <WORKSHOP_ROOT>/Native-Hedgerow-Trees-20261206
python3 -I -B pack-hedgerow.py --workshop <root> --check   # proves geometry.js and hedgerow-provenance.json are reproducible
```

Sources, hashes, triangle counts, envelopes and the licence note are in `hedgerow-provenance.json`.

## Hedgerow Foundation banks (`pack-hedgebank.py`, HEDGEBANK block)

`pack-hedgebank.py` (stdlib, imports the `pack-assets.py` helpers by path) converts the owner-approved Hedgerow Foundation
kit from the workshop `Hedgerow-Foundation-20261209` (OWNER APPROVED + LOCKED 2026-12-09) into its own
`GENERATED HEDGEBANK PAYLOAD` block (`HEDGEBANK_PAYLOAD_META`, `HEDGEBANK_PAYLOAD_BLOB_BASE64`, `HEDGEBANK_PAYLOAD_TEXTURES`),
inserted right after the HEDGEROW block and before DEADWOOD. ASSET, GROUND, PINE, TREES, HEDGEROW, DEADWOOD and REGEN
stay byte-identical (each still matches its own provenance pin) and REGEN stays last. It is a presentation-only countryside
surround asset: a modular sod bank with a thorny shrub layer, never simulated, picked or saved.

* Inputs (pinned by SHA-256 and cross-checked with the pinned `exports/asset-manifest.json`): the 15 interactive GLBs
  `hedge_base_{full_a,full_b,field_low,gappy,endcap}_lod{0,1,2}.glb` (6 m modules span X -3..+3, the end-cap X 0..+2.5 with its
  nose at +2.5; each has a `Bank` node with a 10 cm buried skirt and a `Shrub` node) plus one shared 1k texture set embedded
  once byte-for-byte (`hedgerow_bank_albedo.jpg`, `hedgerow_bank_normal.jpg`, `hedgerow_foliage_albedo.png`).
* Materials: one shared `MeshLambertMaterial` for the bank and the shrub stems / stakes (map + normal map + `COLOR_0`, opaque,
  single-sided) and one for every leaf / bramble / ivy / grass / fern card (`alphaTest: 0.45`, **`alphaToCoverage: true`**,
  double-sided, `COLOR_0` rim-to-core tint). Alpha-to-coverage is the owner's engine requirement for the kit; it relies on the
  antialiased (MSAA) WebGL2 context the 2.5D view already creates. Both materials get the surround mist fade.
* Not embedded: the five `*_master.glb` stills and `hedgerow_foliage_normal.png` (checked byte-identical in every GLB; omitted
  like the TREES / HEDGEROW foliage normal maps).
* Runtime: `surround.js` plans where the modules go (`layout.hedgerowBanks`: perimeter bank through the hedgerow standards,
  lane and field banks, end-caps at gaps and the woodland entrance) and `geometry.js` draws them as instanced meshes in the
  sibling `surround-hedgerow-banks` group (LOD0 within 10 m of the stand, LOD1 within 40 m, LOD2 to 170 m, nothing beyond).

```
python3 -I -B pack-hedgebank.py --workshop <CCF-Asset-Workshop>/Hedgerow-Foundation-20261209
python3 -I -B pack-hedgebank.py --workshop <root> --check   # proves geometry.js and hedgebank-provenance.json are reproducible
```

Sources, hashes, triangle counts, envelopes and the licence note are in `hedgebank-provenance.json`.

## Grass round the stand (`paintSward` in `surround.js`, no pack)

The pasture, field and lane-verge grass is one 512 x 512 picture drawn in code when the view opens. Nothing is downloaded and
there is no third-party source. Red = light and dark, green = soft patches, blue = dry stalks. `withMist` lays it over the
painted field map twice, at 6.1 m and (turned 34 degrees) at 23.7 m, so no tile shows. Check:
`node --test tests/wave3-25d-visuals-20261230/sward.test.mjs`.

## Workshop deadwood + regen packs (`pack-deadwood.py`, `pack-regen.py`; fourth and fifth generated blocks)

Two locked owner workshops (OWNER APPROVED 2026-12-04) are converted by small pack descriptions that share
`pack-workshop-common.py` (stdlib; it imports the `pack-assets.py` GLB / quantisation / de-duplication helpers by path). Each
writes its own block after PINE (`GENERATED DEADWOOD PAYLOAD`, then `GENERATED REGEN PAYLOAD`) and its own provenance file;
the V2, GROUND and PINE blocks stay byte-identical.

* `Deadwood-Stumps-Brash-20261204/exports`: fresh conifer / broadleaf stumps, two conifer brash mats, conifer / broadleaf
  snags (LOD0 + LOD1), early (decay stages 0-1) and weathered (2-4) fallen logs. Texture sets `ccf_deadwood_*`
  (M_CCF_Deadwood, OPAQUE) and `ccf_brash_*` (M_CCF_Brash, MASK 0.45, double-sided).
* `Regen-Shelters-Undergrowth-20261204/exports`: Sitka / pine / oak / beech saplings, conifer / broadleaf seedling clusters,
  active / expired tree shelters, bramble and bracken patches. Texture sets `ccf_regen_wood_*` (M_CCF_RegenWood, OPAQUE)
  and `ccf_regen_foliage_*` (M_CCF_RegenFoliage, MASK 0.45, single-sided card pairs).

Every GLB and texture is pinned by SHA-256 (cross-checked with the workshop manifest). Each shared 1024 px texture is
embedded ONCE per set, byte-for-byte (JPEG/PNG as supplied), although every GLB carries its own copy. The workshop folders
are only read.

```
python3 -I -B pack-deadwood.py [--workshop <Deadwood-Stumps-Brash-20261204/exports>]
python3 -I -B pack-regen.py [--workshop <Regen-Shelters-Undergrowth-20261204/exports>]
python3 -I -B pack-deadwood.py --check && python3 -I -B pack-regen.py --check   # reproducibility, writes nothing
```

At runtime (geometry.js) each pack has its own decode, MeshStandardMaterial per texture set (map, OpenGL normal map,
roughness from the ORM green channel, metalness 0) and texture readiness group; a pack is drawn only once ready, and a
failure disables only that pack (its categories keep the existing V2 / procedural path). Placement and scale come only
from MapFrame records (see `deadwood-provenance.json` / `regen-provenance.json` and the builder handoff).

## Walking path & gravel forest road (`pack-paths.py`, separate module `paths-road.js`)

`pack-paths.py` (stdlib, imports the `pack-assets.py` helpers by path) converts the owner workshop pack
`Paths-And-Road-20261204/exports` (Stage 1 / Scenario 3 landscape features, Pack 2; owner approved and locked 2026-12-04,
grey-gravel candidate 2) into the `GENERATED PATHS-ROAD PAYLOAD` block (`PATHROAD_PAYLOAD_META`,
`PATHROAD_PAYLOAD_BLOB_BASE64`, `PATHROAD_PAYLOAD_TEXTURES`) at the end of the **separate served module** `../paths-road.js`
(registered in `SitkaP1.Ui.csproj` and `MultiRoutes.cs`, imported statically by `geometry.js`). `geometry.js` and its
ASSET / GROUND / PINE blocks are untouched by it.

Playtest fix (view25d-playtest-fixes-20261205): the corridor laid out on the shared edge between the two plots is the
**central extraction rack**, so `geometry.js` keeps its geometry, seams and ground contact but draws it with the
`paths-rack-earth` material (the ground pack rack overlay: damp humus / compressed needle litter with two wheel ruts, UVs
locked to the rack strip frame) plus brash feathering along both edges, never with the gravel material. The approved grey
gravel maps are used only on the outside access road (`surround.js`, from the farm lane through the hedge entrance).

It pins the workshop itself: `asset-manifest.json` (10,936 bytes, SHA-256 `b0e10094...4c22`), `SHA256SUMS.txt` (all 13 pack
file hashes, previews included, must agree with the pins and the manifest), the five GLBs and the six textures. It refuses on
any mismatch of the GLB structure (one node / mesh / primitive, mode 4, no extensions, `POSITION` / `NORMAL` / `TEXCOORD_0` /
`TANGENT`), triangle counts, bbox / `size_m`, corridor widths, the -25 mm skirt, the surface-above-floor minimum, both snap
points or the patch footprint / peak. The bend angle of each corridor piece is measured from the decoded end rows of vertices
and must match the manifest snap directions and the pack's 30 deg within 0.05 deg. Albedo and normal JPEGs must be
byte-identical to the GLB-embedded images; the ORM PNGs are re-encoded inside every GLB by the workshop exporter, so their
decoded pixels must be identical instead, and both ORM copies are pinned by hash (contract disposition D-5a: the standalone
export is what ships). It embeds five models (walking path straight 4 m and 30 deg bend, forest road straight 4 m and 30 deg
bend, gravel patch) and the six 1024 px textures once each, byte for byte; previews and tangents are not embedded.

```
python3 -I pack-paths.py --exports <WORKSHOP_ROOT>/Paths-And-Road-20261204/exports
python3 -I pack-paths.py --exports <dir> --check   # proves paths-road.js and paths-road-provenance.json are reproducible
```

`pack-paths.py` writes only the generated block and `paths-road-provenance.json`. This README section is maintained by hand,
like the other packers' sections; `--check` does not cover it.

Sources and licence: the geometry (path and road corridors, gravel patch) and the cross-section blend masks are original work
made in the owner asset workshop (Blender Python, NumPy). The six atlas textures composite nine CC0 photo-scanned source
textures (eight Poly Haven sets: `forest_ground_04`, `forrest_ground_01`, `gravel_floor_02`, `leafy_grass`, `mud_forest`,
`pebble_ground_01`, `rock_ground_02`, `rocky_trail`; one ambientCG set: `Moss002`), regraded, resampled and composed into
atlas strips. Authors, download URLs and source hashes are in the workshop's `reports/PROVENANCE-AND-LICENCES.md` and
`textures/src/SOURCES.sha256` (not copied here). Owner publication and production licensing acceptance remain separate gates.

In the 2.5D view the layer is presentation only (`paths-road.js`): a 5.6 m gravel road centred on the longest boundary edge two
displayed areas share, a 3.6 m walking path inside the longest outer edge of the first of those areas, 4 m straight modules
drawn only where no standing trunk touches the module footprint, and a gravel patch at each end of every run of two or more
modules. This is a derivation from the area polygons and stems (like the extraction rack corridor), never a route plan,
pathfinder, cost or load-bearing calculation. A module is drawn only if its whole footprint lies inside the road's pair of
areas (or the path's own area) and no standing stem of that pair (or area) touches it. Vertices sit on the floor triangles the
viewer sees (relief skin or the plain ground mesh) plus the piece's own local height, and each gravel patch sits on its host
piece's drawn surface. The relief skin is omitted under each drawn run. Only a drawn road module replaces the rack strip, and
only over the span it covers (the strip stays across blocked road modules, snapped inward to its 2.5 m row grid); a walking
path never removes strip (its modules over the strip are skipped). Road pieces and patches are one road-material mesh, path
pieces one path-material mesh, and neither is ever picked. Bends are decoded and tested but not placed (the view has no authoritative curved corridor). Sources, hashes,
the material mapping and what is not embedded are in `paths-road-provenance.json`.
