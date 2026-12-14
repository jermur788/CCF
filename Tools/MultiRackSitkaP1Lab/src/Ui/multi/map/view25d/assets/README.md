# view25d realistic assets (V3) — offline conversion

The Angled 2.5D Stand View draws Sitka spruce, sessile oak and European beech (living trees, fresh stumps, snags and
fallen logs) from geometry and textures converted **offline** from the owner-supplied `CCF_Woodland_Asset_Pack_V2`.

Nothing in this folder is loaded at runtime. The UI host serves only explicitly registered modules
(`SitkaP1.Ui.csproj` embedded resources + the `MultiRoutes.cs` allow-list), so copying GLB/PNG files here would do
nothing. Instead `pack-assets.py` writes a generated block at the end of `../geometry.js`:

```
// ==== BEGIN GENERATED ASSET PAYLOAD (...) ==== //
const ASSET_PAYLOAD_META = {...};             // models, primitives, reference dimensions, buffer views
const ASSET_PAYLOAD_BLOB_BASE64 = [...].join('');   // one packed binary (uint16 positions/uvs, int8 normals, uint16 indices)
const ASSET_PAYLOAD_TEXTURES = {...};         // data:image/png;base64 URIs for the textures the renderer samples
// ==== END GENERATED ASSET PAYLOAD ==== //
```

`geometry.js` decodes the blob once per page with `atob` (no `fetch`, no object URLs, no new imports or routes) and
decodes each texture from its `data:` URI with an `Image`. Never edit the generated block by hand.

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
  with 12 deduplicated Lambert textures (4 per species); the block is now 44,381,999 bytes.
* **V2 ASSET block** (`pack-assets.py`) and **PINE block** (`pack-pine.py`): their bytes still hold LOD1 / LOD2 living-tree
  models, because their pinned sources (`CCF_Woodland_Asset_Pack_V2.zip`, the `Realistic-Tree-Pilot-20261202` workshop) were
  not available to repack them, and those blocks stay byte-identical to their provenance pins. The runtime never builds a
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

## Realistic Sitka spruce / sessile oak / European beech (`pack-trees.py`, TREES block)

`pack-trees.py` (stdlib, imports the `pack-assets.py` helpers by path) converts the owner-approved Sitka spruce Pass 6
(workshop `sitka-spruce-pass6`), the locked sessile oak Pass 4 masters (workshop `sessile-oak-pass4`) and the European beech
Pass 5 woodland and open-grown models (workshop `../CCF-Workshops/european-beech-pass5-browser`; the locked Pass 4 R6 pair stays
the explicit `--beech-pass 4` fallback) into its own
`GENERATED TREES PAYLOAD` block (`TREES_PAYLOAD_META`, `TREES_PAYLOAD_BLOB_BASE64`, `TREES_PAYLOAD_TEXTURES`), inserted right
after the PINE block (DEADWOOD and REGEN stay last). Every other block stays byte-identical (`--check` proves it against each
block's own provenance pin). **It ships one full-quality tier-0 model per growth form** (zero LOD1 / LOD2 or impostor models).
The TREES block **replaces the V2 living-tree models of these three species in place**: it uses the same
model keys (`<species>:<variant>:0`), and `geometry.js` serves them while the TREES texture group is usable. Its textures
are their **own readiness group** (loaded under their own cache keys, never in place of the V2 textures of the same key
names), so the V2 deadwood fallbacks, the V2 living fallback and the ground never wait for them. While the TREES group is
pending the living trees of these species are hidden (pick proxies only, no flash); if it fails they fall back to the V2
living models; if TREES fails to decode, the V2 living models and textures are used exactly as before.

* Sitka spruce is the **owner-locked Pass 6** set (workshop `sitka-spruce-pass6`, locked 2026-12-14): three full-detail
  single-tier GLBs (`exports/sitka-spruce-interior-pass6.glb` 27,882 tris, `exports/sitka-spruce-edge-pass6.glb` 30,316 tris,
  `exports/sitka-spruce-open-pass6.glb` 36,460 tris; Pass 5 LOD1 / LOD2 and impostors retired). The art variants map
  deterministically to the growth forms (presentation only, no forestry class): `mature` = interior, `dominant` = edge,
  `suppressed` = open-grown. Per-form reference dimensions come verbatim from `exports/asset-manifest.json` (`height`, `dbh`,
  `visibleBase`, `crownRadius` at 0.45 cutoff): interior 22.0 / 0.3922 / 8.4548 / 3.3333, edge 22.0 / 0.4503 / 1.7883 / 4.2363,
  open 20.0 / 0.5855 / 0.3072 / 4.9823 m. Each GLB has two unparented nodes `Trunk` (`Sitka scales`, OPAQUE, normal scale 1.12)
  and `Crown` (`Sitka needles`, MASK 0.45, double-sided, normal scale 0.84) with linear normalised uint8 RGBA `COLOR_0`
  (alpha 255, converted to float RGB). All three GLBs embed the same six PNGs byte-for-byte (42.62 MB duplicated across
  49.18 MB of GLBs); the four Lambert maps (1k `plate-color` / `plate-normal`, 2k `spray-color` / `spray-normal`, 12,480,067
  bytes) are deduplicated and embedded ONCE, while `plate-mr` and `spray-mr` are verified only.
* The Sitka edge form's open (light) side is glTF `+X`: the stand view yaws edge trees so `+X` points out of their rack across
  the nearest boundary edge, with a subtle deterministic yaw variation (at most 15 degrees either way).
* Sessile oak is **Pass 4 master tier, single-tier** (workshop `sessile-oak-pass4`; task `view25d-sitka-p6-oak-p4-20261214`,
  2026-12-14). Only `exports/sessile-oak-woodland-pass4.glb` (6,834,176 bytes, Trunk 1,206 + Crown 16,794 = 18,000 triangles)
  and `exports/sessile-oak-open-pass4.glb` (7,158,204 bytes, Trunk 882 + Crown 21,117 = 21,999 triangles) are read; the
  optional 12,000-triangle GLBs under `exports/candidates/` are ignored (`OAK_NOT_PACKED`). Woodland (interior) serves the art
  variants `mature` / `dominant` / `suppressed` (one instance bucket group); open-grown has its own key `sessile-oak:open:0`.
  Per-form reference = **exactly** the workshop manifest's `glbs[].referenceDimensionsM`: woodland 20.0 / 0.40 / 8.0 / 3.2 m,
  open 16.0 / 0.68 / 3.0 / 6.0 m (height / DBH / crown base / crown radius). The Pass 4 crown spans crown base -> height and
  its maximum radius equals crown radius (checked within 2 mm; trunk buried 5 cm). The stand view draws open-grown only at true
  exposed outer boundaries (`oakGrowthFormAt` / `rackExposedEdges`); adjoining / internal rack boundaries and hedgerow oaks
  keep the woodland form (`crownFitXZ` = 1; `surround.js` untouched). Owner Ruling Option (a): open-grown oak instances apply
  display-layer crown stretch harmonisation (`OPEN_OAK_MAX_CROWN_STRETCH = 1.25` in `tree-manifest.js` / `geometry.js`) so
  their trunk stays anchored to engine height/DBH and their crown to engine crown base..height without stretching into a narrow
  column when engine crown radius is small. Oak materials (all normal scale 1.0): `M_OakBark` -> `sessile-oak-bark` (Trunk),
  `M_OakBranch` -> `sessile-oak-branch` (Crown boughs, same bark maps), `M_OakFoliage` -> `sessile-oak-foliage` (MASK 0.50,
  double-sided, `sessile-oak-foliage-normal`). RGB float `COLOR_0` tints (which calibrate the bright leaf atlas down to
  overcast Irish green and darken interior shade / boughs) are preserved intact and active via `vertexColors: true`. Both GLBs
  embed the same six images byte-for-byte (11.04 MB across 13.99 MB of GLBs); the four Lambert maps (5,460,389 bytes) are
  deduplicated and embedded ONCE, while `oak_bark_mr_1k` and `oak_leaf_mr_1k` are verified only. Supersedes oak Pass 3.
* European beech is **Pass 5: woodland + open-grown, one full-quality tier** (workshop
  `../CCF-Workshops/european-beech-pass5-browser`; task `view25d-beech-pass5-20261214`, owner-approved 2.5D wiring 2026-12-14,
  recorded in `BEECH_P5_INTEGRATION` / `trees-provenance.json europeanBeechPass5.integration` because the read-only workshop
  report still reads "decision pending"). Read: `exports/european-beech-woodland-pass5.glb` (1,068,564 bytes, Trunk 15,166 +
  Crown 6,544 = 21,710 triangles), `exports/european-beech-open-pass5.glb` (1,607,416 bytes, 20,306 + 11,116 = 31,422), the
  four PNGs under `exports/textures/` that both GLBs reference by relative URI, and `exports/asset-manifest.json` (all pinned;
  equal to the workshop's `SHA256SUMS.txt`). The packer resolves the four PNGs ONCE for the species (`BEECH_P5_IMAGES`; 1k
  `silver` bark + `silver-normal`, 2k `summer` sprays + `summer-normal`; 7,248,034 bytes) and embeds each once. Each GLB has two
  unparented nodes: `Trunk` (`Silver bark`, OPAQUE: the stem AND every branch) and `Crown` (`Summer sprays`, MASK 0.45,
  double-sided: leaf sprays only), +Y up, stem buried 5 cm, float `COLOR_0` RGB, UVs and normals kept as authored. Display
  reference per form (`measure_beech_p5_form`): height = the manifest height above soil (boundsM max Y = highest Crown vertex),
  crown radius = the manifest's visible crown radius ((X + Z span) / 4), crown base = p02 height of the spray-triangle centres,
  DBH = Trunk section at 1.3 m: woodland 12.1 / 0.427 / 5.284 / 3.5, open 11.7 / 0.634 / 3.837 / 5.5 (height / DBH / crown base
  / crown radius). Engine `heightM` / `dbhCm` / `crownBaseM` / `radiusM` stay authoritative (unchanged `treeTransforms`). Form
  rule, rack exposure and hedgerow use are unchanged from Pass 4 R6 (oak rule; hedgerow beeches draw the woodland form with the
  sprays narrowed by `hedgerowCrownFitXZ` 0.5914 / 0.6163 / 0.6199). Known limitation: because all wood is in `Trunk`, the
  trunk transform (`[D/d, H/h, D/d]`) scales the branches while the crown transform scales the sprays, and the hedgerow layer
  narrows only the sprays (branches reach 0.30 x h against a 0.22 x h envelope); see the Pass 5 build handoff.
* European beech Pass 4 R6 fallback (`--beech-pass 4 --beech-workshop <European-Beech-Pass4-20261212>`): the owner-locked R6
  pins, measured references (12.099 / 0.201 / 4.785 / 2.959 and 11.676 / 0.282 / 4.683 / 4.937), manifest checks and provenance
  text are kept unchanged in `pack-trees.py`; its content pin is `CARRY_SHA256_BEECH[4]`, and against the geometry.js /
  trees-provenance.json of commit 11d7467f the fallback `--check` reproduces that TREES block byte for byte
  (`trees-provenance.json europeanBeechPass4Fallback`).
* Per-species carry-over: every workshop is optional (`--workshop` Sitka, `--beech-workshop` beech, `--oak-workshop` oak).
  A species whose workshop is not supplied is carried over byte-for-byte from the committed TREES block (its models with
  their vertex / index bytes, runtime materials, textures and provenance records) after its **content digest** is checked
  against its own pin in `CARRY_SHA256`; a species whose workshop is supplied is rebuilt from the pinned files and must
  reproduce the same pin. The content digest names each vertex / index buffer by kind + SHA-256 of its bytes, so it does not
  depend on where the species sits in the blob. The Sitka and beech pins were computed from the base block before the oak
  swap, so the oak Pass 3 repack provably left every Sitka and beech model, material, texture and provenance record identical;
  likewise the Sitka and oak pins prove the beech Pass 4 R6 and Pass 5 repacks left every Sitka and oak record identical
  (`tests/view25d-beech-pass4-r6/check-beech-r6-byte-identity.py` compared the R6 swap per packer model against its base).
  `lod0_only()` re-encodes the blob canonically (models in sorted key order), so the bytes are the same in every mode.
* Other inputs (pinned by SHA-256): the Sitka 1k bark albedo / bark normal / foliage albedo textures and three impostor atlases,
  the owner-locked pilot manifest (`MANIFEST_SHA256`); the four oak Pass 3 textures
  `exports/textures/oak_bark_{albedo,nor_gl}_1k.jpg` + `oak_foliage_{albedo,normal}_1k.png` and the oak manifest
  (`OAK_MANIFEST_SHA256`); the beech Pass 5 textures are the four shared PNG files (`BEECH_P5_IMAGES`); the R6 fallback textures are the six 2048 images embedded in BOTH R6 GLBs (`BEECH_IMAGES`, pinned by
  SHA-256 and equal to the manifest's texture pins; their texture "files" are `glb-image:<name>`): bark base colour / normal /
  metallic-roughness (JPEG) and leaf base colour / normal / metallic-roughness (PNG). Every pilot input is located by its pin at
  the canonical workshop path (`INPUT_FALLBACKS` is empty); every beech / oak input at its workshop's canonical path.
* Variants: aliased variants share one instance bucket group at runtime (no extra draw calls); each Sitka form, each oak form
  and each beech form is its own group.
* Materials: beech one bark material (Pass 5 `Silver bark`: the Trunk node incl. its branches, normal scale 1.0) and one foliage
  material (`Summer sprays`: alpha cut-out 0.45, double-sided, `COLOR_0` tint, plus the spray normal map `beech-foliage-normal`
  at the GLB scale 1.0), shared by both beech forms (two batches per form); vertex normals and `COLOR_0` kept as authored; oak one foliage material with its leaf-atlas normal map (`sessile-oak-foliage-normal`, scale 1.0), shared by
  both forms; each GLB `baseColorFactor`
  is folded into that primitive's `COLOR_0` tint offline (identical Lambert result). Sitka keeps its authored normal scales:
  `sitka-spruce-bark` (trunk stem, 3.2) and `sitka-spruce-branch` (crown branches + dead stubs, 2.0) on the same bark maps, one
  needle material and three impostor materials. At most three batches per model for beech / oak, four for Sitka.
* Textures: 12 embedded once each, byte-for-byte (4 Lambert maps per species: Sitka Pass 6 12,480,067 bytes, Oak Pass 4
  5,460,389 bytes, Beech Pass 5 7,248,034 bytes). Every species embeds its own bark basecolour / normal and foliage
  basecolour / normal once across all forms and instances; the four Sitka / oak metallic-roughness maps are verified against
  their pins and not embedded (Lambert materials ignore them); beech Pass 5 has none.
* Not embedded: the four Sitka / oak metallic-roughness maps, oak Pass 4 `exports/candidates/*-12k.glb`, and all workshop sources.

```
python3 -I -B pack-trees.py [--oak-workshop <sessile-oak-pass4 root>] [--beech-workshop <european-beech-pass5-browser root>] [--workshop <sitka-spruce-pass6 root>]
python3 -I -B pack-trees.py --beech-pass 4 --beech-workshop <European-Beech-Pass4-20261212 root> [...]   # Pass 4 R6 fallback
python3 -I -B pack-trees.py [same options] --check   # proves geometry.js / trees-provenance.json reproducible + other blocks unchanged
```

Bundle note: the V2 block keeps its V2 living-tree geometry and species textures (about 2.7 MB of base64). It supplies the
V2 deadwood fallbacks, the V2 living fallback, the cut-end texture and the forest-floor composite, its bytes are pinned by
`provenance.json` (test-workshop-payload.mjs) and regenerating it needs the V2 archive, so it was not touched. The TREES
block (Sitka Pass 6 + oak Pass 4 masters + beech Pass 5) is 42,308,968 bytes (12 deduplicated Lambert textures across 7
unique GLBs; 6,463,120-byte quantised vertex/index blob); with beech Pass 4 R6 it was 44,381,999 bytes.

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
