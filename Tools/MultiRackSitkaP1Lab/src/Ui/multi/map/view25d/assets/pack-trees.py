#!/usr/bin/env python3
"""Offline converter: realistic Sitka spruce (Pass 5), sessile oak (Pass 3, two forms, LOD0 only) and European beech (Pass 4 R6,
woodland and open-grown forms, one full-quality tier) -> generated TREES payload block in view25d/geometry.js (tasks
view25d-playtest-fixes-20261205, view25d-sitka-pass5-20261210, view25d-beech-pass2-20261211, view25d-beech-single-lod0-20261212,
view25d-oak-pass3-single-lod0-20261212 and view25d-beech-pass4-r6-20261213).

Standard library only. Nothing here runs in the browser. Reuses the GLB / quantisation / de-duplication helpers of
pack-assets.py (imported by path, like pack-pine.py) and writes its OWN generated block, between the PINE and HEDGEROW blocks,
so the V2 ASSET, GROUND, PINE, HEDGEROW, HEDGEBANK, DEADWOOD and REGEN blocks and their reproducibility checks stay
byte-identical (--check proves it against each block's own provenance pin).

SINGLE TIER (task inspect-cleanup-and-closeup-trees-only, 2026-12-11; Roadmap v1.58): the block ships one LOD0 model per growth
form and nothing else; the stand view draws it at every zoom level. lod0_only() drops any other tier a rebuilt input carried
(the Sitka Pass 5 LOD1 / LOD2 models and their impostor materials / atlases) and re-encodes the blob canonically, so the result
never depends on what the committed block held. The beech Pass 4 R6 GLBs are themselves the one full-detail tier (tier 0).

The TREES block replaces the legacy V2 living-tree models of these three species IN PLACE: it uses the same model keys
(<species>:<variant>:0), and the runtime (geometry.js createAssetPrimitives) lets these entries take precedence over the V2
ones while the TREES texture group is usable. The V2 block itself is kept byte-identical because it still supplies the V2
deadwood models (stump / snag / log fallbacks), the cut-end texture, the forest-floor composite and the V2 living fallback, and
because its committed bytes are pinned by provenance.json (test-workshop-payload.mjs).

Three owner workshops feed this block, one per species (each read only, never written). Every one is OPTIONAL: a species whose
workshop is not supplied is CARRIED OVER from the committed geometry.js (its models, runtime materials, vertex bytes, textures
and provenance records, byte for byte) after its content digest is checked against its own pin in CARRY_SHA256; a species
whose workshop is supplied is rebuilt from the pinned workshop files and must reproduce the same pin. Either way every
species' content is identical whichever mode packed it.
  --workshop        Realistic-Tree-Pilot-20261202 root: Sitka spruce Pass 5 (owner-locked 2026-12-10).
  --beech-workshop  European-Beech-Pass4-20261212 root: European beech Pass 4 R6 (owner approved + locked 2026-12-13).
  --oak-workshop    Sessile-Oak-Pass3-Workshop root: sessile oak Pass 3, interior and open-grown LOD0 GLBs only.

Inputs (each pinned by SHA-256; any mismatch stops the run)
  - Realistic-Tree-Pilot (when supplied): the nine Sitka spruce Pass 5 interactive LODs exports/sitka-spruce-mature{,-edge,-open}-
    lod{0,1,2}.glb (never the ~500k-triangle *-master.glb), their 1k textures textures/sitka/... and exports/asset-manifest.json
    (owner-LOCKED sitkaPass5). The LOD1 / LOD2 files are read and verified, never shipped.
  - European-Beech-Pass4-20261212 (when supplied): EXACTLY the two R6 exports exports/european-beech-pass4.glb (woodland /
    interior form) and exports/european-beech-pass4-open.glb (exposed open-grown form) and exports/asset-manifest.json (owner
    approved + locked R6, approval.locked). Nothing else in the workshop is read: the textures are the images EMBEDDED in the two
    GLBs (six 2048 images, byte-identical in both files and equal to the manifest's texture pins), not the workshop textures/ copies.
  - Sessile-Oak-Pass3-Workshop (when supplied): the two LOD0 GLBs exports/glb/sessile-oak-{interior,open}-lod0.glb ONLY (never the
    LOD1 / LOD2 files or the exports/glb/master/ GLBs, which are not read at all), the four shared 1024 textures
    exports/textures/oak_bark_{albedo,nor_gl}_1k.jpg + oak_foliage_{albedo,normal}_1k.png and exports/asset-manifest.json (read for
    the exact reference dimensions per form, triangle counts / budget, materials, measured re-import envelope and pins). Its
    manifest status reads 'WORKSHOP CANDIDATE - awaiting owner visual approval; not integrated' (OAK_WORKSHOP_STATUS); the
    integration was requested by the coordinating task packet and is recorded in OAK_INTEGRATION, not as an owner approval.
  Textures are embedded once each, byte-for-byte (no re-encode), and shared by every model, growth form and instance of their
  species; every embedded GLB image must be byte-identical to its pinned file (beech: to its pin, in BOTH R6 GLBs, so the
  identical bytes of the two forms are embedded once). The Sitka bark normal map is
  byte-identical to the Scots pine lower-bark normal map already embedded in the PINE block (pine_bark_lower_nor_gl_1k.jpg); it
  is therefore NOT embedded a second time: the runtime shares the pine texture.
  Every Realistic-Tree-Pilot input is located by its pin: first at its canonical workshop path, then at the archived copies listed
  in INPUT_FALLBACKS (none are needed for the current pins).

Deliberate choices (documented in assets/README.md and trees-provenance.json)
  - Variants: ASSET_TREE_VARIANTS mature / dominant / suppressed are art labels only. Sitka Pass 5 maps them deterministically to
    its three approved growth-form models: mature -> interior, dominant -> edge, suppressed -> open (presentation only; no forestry
    class is inferred). Oak Pass 3 has two growth forms: the three art variants all draw the interior / woodland-grown form, and
    the extra model key sessile-oak:open:0 carries the open-grown / edge form, which the stand view selects for oaks whose crown
    reaches an EXPOSED rack boundary (display rule in geometry.js; boundaries shared with an adjoining rack keep the interior form;
    the countryside hedgerow oaks keep the interior form). Beech Pass 4 R6 follows the oak pattern: the three art variants draw the
    woodland (interior) form and the extra key beech:open:0 carries the exposed open-grown form (same exposed-boundary rule; the
    countryside hedgerow beeches keep the woodland form, whose crown is the narrower of the two against the surround clearance).
  - Sitka reference dimensions per form: the form's design heightM / dbhM / crownBaseM and, as crownRadiusM, the MEASURED visible
    crown radius (master, top-view alpha, p95: interior 2.85 m, edge 3.99 m, open 4.24 m; owner-locked 2026-12-10), so the
    existing assetTreeTransforms formula maps the visible crown onto the engine crown radius.
  - Oak Pass 3 reference dimensions per form: EXACTLY the workshop manifest's forms.<form>.referenceDimensionsM (interior 20.0 /
    0.43 / 7.0 / 4.7 m, open 17.5 / 0.62 / 2.8 / 7.0 m as heightM / dbhM / crownBaseM / crownRadiusM). The Pass 3 crown geometry
    spans exactly crown base -> height with its maximum radius equal to the crown radius, so the packer also checks the parsed
    geometry against them (and against the manifest's measuredAfterReimportM) within OAK_ENVELOPE_TOLERANCE_M. All three oak GLB
    materials use normal scale 1.0: M_OakBark_1k (trunk) -> sessile-oak-bark; M_OakBranch_1k (crown limbs) -> sessile-oak-branch
    (same bark maps); M_OakFoliage_1k (MASK 0.45, double-sided) -> sessile-oak-foliage, which also samples the oak leaf-atlas
    normal map (sessile-oak-foliage-normal), like beech.
  - Beech Pass 4 R6 reference dimensions per form: MEASURED by this packer on the parsed geometry of each GLB (measure_beech_form)
    and pinned in BEECH_FORMS: heightM = highest Crown vertex; crownBaseM = 2nd percentile of the leaf-triangle centre heights;
    crownRadiusM = 95th percentile of the leaf-triangle centre distances from the stem axis; dbhM = area-equivalent diameter of the
    Trunk cross-section at 1.3 m. The workshop manifest measures height, crown base and crown radius the same way (export.measured
    height_m / crown_base_p02_m / foliage_radius_p95_m) and the packer checks them to 0.5 mm; dbhM is checked against the design
    DBH (dbh_design_m) to 5 mm. Beech_Bark (OPAQUE, GLB normal scale 1.0) is used by the Trunk and by the crown branches -> ONE
    material beech-bark; Beech_Leaf (MASK 0.45, double-sided) -> beech-foliage, which also samples the beech leaf normal map
    (beech-foliage-normal). Both forms share these two materials and their four textures. The leaf / bark metallic-roughness maps
    are verified (pins, identical in both GLBs) but not embedded (Lambert materials ignore them).
  - Sitka bark-like materials keep their authored normal scales: M_SitkaBark_1k (trunk stem, 3.2) -> material
    sitka-spruce-bark; M_SitkaBranch_1k (crown branch tubes) and M_SitkaDeadwood_1k (dead stubs below the crown), both 2.0 ->
    material sitka-spruce-branch. Both sample the same bark albedo + bark normal textures (no extra texture). The Sitka foliage
    normal map is not embedded (lean bundle; vertex normals are kept).
  - Every tree GLB has exactly two unparented mesh nodes Trunk and Crown (identity transforms, no root empty); the stand scales
    them independently from the engine heightM / dbhCm / crownBaseM / radiusM (tree-manifest.js treeTransforms).
  - Roughness / metallic / KHR_materials_specular are ignored: the stand view uses Lambert materials.
  - Draw-call budget: each GLB baseColorFactor is folded into the primitive's COLOR_0 tint and primitives of the same node and
    runtime material are merged, so each beech form draws at most three batches (trunk bark, crown branches, leaves), oak three (trunk bark,
    crown limbs, leaves) and Sitka four (trunk bark, trunk dead stubs, crown branches, needles).

Usage (Linux python3):
  python3 -I -B pack-trees.py [--oak-workshop <root>] [--beech-workshop <root>] [--workshop <Realistic-Tree-Pilot root>]
  python3 -I -B pack-trees.py [...] --check
                                # verify geometry.js / trees-provenance.json are reproducible and every non-TREES generated
                                # block still matches its own pin; write nothing
"""
import argparse
import base64
import importlib.util
import json
import math
import os
import struct
import sys
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True  # importing pack-assets.py must not leave __pycache__ in the repository
_spec = importlib.util.spec_from_file_location('ccf_pack_assets', os.path.join(HERE, 'pack-assets.py'))
pa = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pa)

MANIFEST = 'exports/asset-manifest.json'
# The owner-LOCKED Realistic-Tree-Pilot manifest (sitkaPass5.approval.locked; SHA-256 recorded in reports/OAK-PASS2-REPORT.md).
# Every Sitka Pass 5 value used below comes from it.
MANIFEST_SHA256 = '059bc2e17a368f6ce4ba973ba2c9b64ee4c4b395e178a2cf2b2267ca6076b9d5'
# European beech Pass 4 R6 workshop (its own root, passed as --beech-workshop; read only): the pinned manifest, its identity and the
# owner approval it records itself (approval.locked, 2026-12-13).
BEECH_WORKSHOP = 'European-Beech-Pass4-20261212'
BEECH_MANIFEST = 'exports/asset-manifest.json'
BEECH_MANIFEST_SHA256 = '080d4f61d38c81ff60d3d92fca106b8b803d6a766763c97d2591005d433bd072'
BEECH_ASSET = 'european-beech-pass4'
BEECH_REVISION = 'R6'
BEECH_WORKSHOP_STATUS = 'owner approved, locked (Pass 4 R6, 2026-12-13)'
# Sessile oak Pass 3 workshop (its own root, passed as --oak-workshop): the pinned manifest, the status it carries and how the
# integration was authorised. Nothing here claims an owner approval the workshop does not record.
OAK_WORKSHOP = 'Sessile-Oak-Pass3-Workshop'
OAK_MANIFEST = 'exports/asset-manifest.json'
OAK_MANIFEST_SHA256 = '891020768ca33568c32917ec8fc6bd5ea0b6bd9ab2d4175cbc3af83ecca6638a'
OAK_MANIFEST_VERSION = 'sessile-oak-pass3-candidate'
OAK_WORKSHOP_STATUS = 'WORKSHOP CANDIDATE - awaiting owner visual approval; not integrated'
OAK_INTEGRATION = {
    'status': 'INTEGRATED AT THE COORDINATOR\'S REQUEST (Pass 3, LOD0 of the interior and open-grown forms)',
    'date': '2026-12-12',
    'recordedBy': 'task packet view25d-oak-pass3-single-lod0-20261212 (the read-only workshop manifest still reads '
                  "'WORKSHOP CANDIDATE - awaiting owner visual approval; not integrated'; it was not edited)",
    'ownerVisualApproval': 'not recorded by the workshop or by this packer',
    'scope': 'the LOD0 model of the interior (woodland-grown) and open-grown / edge forms, drawn at every zoom level; no LOD1 / LOD2, '
             'no master GLB',
}
ALLOWED_EXTENSIONS = {'KHR_materials_specular'}
BEGIN_MARK = '// ==== BEGIN GENERATED TREES PAYLOAD'
END_MARK = '// ==== END GENERATED TREES PAYLOAD ==== //'
VARIANTS = ('mature', 'dominant', 'suppressed')
# Shared with the PINE block (identical bytes, verified against the pine pin): key in PINE_PAYLOAD_TEXTURES.
PINE_SHARED_TEXTURE = 'scots-pine-bark-normal'
PINE_SHARED_SHA256 = '7172a451bf6a84166cdf2a8b2adbfe701ae98a255f2cf87b2046191312d8384b'
# Every other generated block of geometry.js and the provenance file that pins its bytes (--check proves them unchanged).
OTHER_BLOCKS = (('ASSET', 'provenance.json'), ('GROUND', 'ground-provenance.json'), ('PINE', 'pine-provenance.json'),
                ('HEDGEROW', 'hedgerow-provenance.json'), ('HEDGEBANK', 'hedgebank-provenance.json'),
                ('DEADWOOD', 'deadwood-provenance.json'), ('REGEN', 'regen-provenance.json'))
# The one tier the block ships (lod0_only()).
SHIPPED_LODS = (0,)
# Per-species content pins (content_digest of one species' LOD0 portion of the TREES block: its models with every vertex / index
# buffer by kind + SHA-256 of its bytes (blob position independent), its runtime materials, textures and provenance model /
# texture records). A carried-over species must match its pin before it is used; a rebuilt species must reproduce it.
#   sitka-spruce  Pass 5 LOD0 as committed since view25d-oak-pass2-20261211 / inspect-cleanup-and-closeup-trees-only (it replaces
#                 the retired SITKA_OAK_CARRY_SHA256 / SITKA_OAK_LOD0_CARRY_SHA256 pins, which covered Sitka + oak Pass 2 together
#                 and depended on blob offsets).
#   beech         Pass 4 R6 woodland + open-grown forms as first packed by view25d-beech-pass4-r6-20261213.
#   sessile-oak   Pass 3 LOD0 (interior + open) as first packed by view25d-oak-pass3-single-lod0-20261212.
CARRY_SHA256 = {
    'sitka-spruce': '510169b4781f1152dec5a2187e8524c090d5caddb9acc6ee6a588babab5858fd',
    'beech': 'b8ede77f14947e0147e3a63bb7406b3c76341e12819f09add29a56d86bd3bc35',
    'sessile-oak': '9e22815a687ea9ad1ee17bc15e5901fdc0403687a443e8475f41e1b5cc34080a',
}

# European beech Pass 4 R6: per growth form the GLB (manifest export / exportOpen), its variant key, the reference dimensions this
# packer MEASURES on the parsed geometry (measure_beech_form, rounded to 1 mm; a mismatch stops the run), the manifest's Trunk / Crown
# triangles and bytes. The three art variants draw the woodland (interior) form; 'open' is the exposed open-grown form. The engine
# heightM / dbhCm / crownBaseM / radiusM scale each form through assetTreeTransforms.
BEECH_FORMS = {
    'interior': {'file': 'exports/european-beech-pass4.glb', 'manifestKey': 'export', 'variant': 'mature',
                 'reference': {'heightM': 12.099, 'dbhM': 0.201, 'crownBaseM': 4.785, 'crownRadiusM': 2.959},
                 'triangles': {'Trunk': 2560, 'Crown': 25978, 'Total': 28538}, 'bytes': 11193084,
                 'crownTop': (11.5, 12.5), 'label': 'woodland (interior)'},
    'open': {'file': 'exports/european-beech-pass4-open.glb', 'manifestKey': 'exportOpen', 'variant': 'open',
             'reference': {'heightM': 11.676, 'dbhM': 0.282, 'crownBaseM': 4.683, 'crownRadiusM': 4.937},
             'triangles': {'Trunk': 1512, 'Crown': 46156, 'Total': 47668}, 'bytes': 12156920,
             'crownTop': (11.0, 12.0), 'label': 'exposed open-grown'},
}
# Manifest export.measured fields compared with the packer's own measurement (reference key -> (manifest key, tolerance m)).
BEECH_MEASURE_CHECKS = {'heightM': ('height_m', 0.0005), 'crownBaseM': ('crown_base_p02_m', 0.0005),
                        'crownRadiusM': ('foliage_radius_p95_m', 0.0005), 'dbhM': ('dbh_design_m', 0.005)}
BEECH_DBH_HEIGHT_M = 1.3
BEECH_CROWN_BASE_PERCENTILE = 0.02
BEECH_CROWN_RADIUS_PERCENTILE = 0.95
# Leaf cut-out threshold of the R6 Beech_Leaf material (GLB float32 0.45).
BEECH_LEAF_CUTOFF = 0.45

# Sessile oak Pass 3: per growth form the LOD0 file (stem + '-lod0.glb'), the EXACT workshop reference dimensions
# (forms.<form>.referenceDimensionsM, metres), the manifest's Trunk / Crown triangles, bytes and seed. The engine heightM / dbhCm /
# crownBaseM / radiusM scale each form through assetTreeTransforms.
OAK_FORMS = {
    'interior': {'stem': 'exports/glb/sessile-oak-interior', 'variant': 'mature',
                 'reference': {'heightM': 20.0, 'dbhM': 0.43, 'crownBaseM': 7.0, 'crownRadiusM': 4.7},
                 'triangles': {'Trunk': 492, 'Crown': 10108, 'Total': 10600}, 'bytes': 4028328, 'seed': 4107,
                 'label': 'interior (woodland-grown)'},
    'open': {'stem': 'exports/glb/sessile-oak-open', 'variant': 'open',
             'reference': {'heightM': 17.5, 'dbhM': 0.62, 'crownBaseM': 2.8, 'crownRadiusM': 7.0},
             'triangles': {'Trunk': 420, 'Crown': 10180, 'Total': 10600}, 'bytes': 4021304, 'seed': 5213,
             'label': 'open-grown / edge'},
}
OAK_TRIANGLE_BUDGET = (8000, 12000)
OAK_TRUNK_BURIAL_M = 0.05
# Parsed geometry vs reference / manifest measuredAfterReimportM (the workshop guarantees +-1 mm; float32 rounding margin).
OAK_ENVELOPE_TOLERANCE_M = 0.002
# Workshop files that exist but are never read or packed (single-tier standard).
OAK_NOT_PACKED = ('exports/glb/sessile-oak-interior-lod1.glb', 'exports/glb/sessile-oak-interior-lod2.glb',
                  'exports/glb/sessile-oak-open-lod1.glb', 'exports/glb/sessile-oak-open-lod2.glb',
                  'exports/glb/master/sessile-oak-interior-master.glb', 'exports/glb/master/sessile-oak-open-master.glb')


# Per species: owning workshop, variant -> (file stem, reference dims, sanity envelope, growth form), LOD slot -> file LOD,
# GLB material -> (node or nodes, runtime material key, texture key), texture key -> (file, role, GLB image name); the pins live
# in GLB_PINS / TEXTURE_PINS below.
SPECIES = {
    'sitka-spruce': {
        'workshop': 'pilot',
        'manifest': 'sitkaPass5',
        # Pass 5 growth forms (workshop sitkaPass5.growthForms). reference = design heightM / dbhM / crownBaseM + the measured
        # visible crown radius (master p95) as crownRadiusM. The edge form's open (light) side is glTF +X.
        'forms': {
            'mature': {'form': 'interior', 'stem': 'exports/sitka-spruce-mature', 'designCrownRadiusM': 2.8,
                       'reference': {'heightM': 22.0, 'dbhM': 0.34, 'crownBaseM': 8.0, 'crownRadiusM': 2.85},
                       'visibleCrownRadiusMaster': {'p95': 2.85, 'p99': 3.11, 'max': 3.44},
                       'impostorMaterial': 'M_SitkaImpostor', 'crownTop': (21.0, 23.0)},
            'dominant': {'form': 'edge', 'stem': 'exports/sitka-spruce-mature-edge', 'designCrownRadiusM': 3.6,
                         'reference': {'heightM': 22.0, 'dbhM': 0.38, 'crownBaseM': 1.7, 'crownRadiusM': 3.99},
                         'visibleCrownRadiusMaster': {'p95': 3.99, 'p99': 4.38, 'max': 4.93},
                         'impostorMaterial': 'M_SitkaImpostor_Edge', 'crownTop': (21.0, 23.0)},
            'suppressed': {'form': 'open', 'stem': 'exports/sitka-spruce-mature-open', 'designCrownRadiusM': 4.2,
                           'reference': {'heightM': 20.0, 'dbhM': 0.50, 'crownBaseM': 1.1, 'crownRadiusM': 4.24},
                           'visibleCrownRadiusMaster': {'p95': 4.24, 'p99': 4.59, 'max': 5.0},
                           'impostorMaterial': 'M_SitkaImpostor_Open', 'crownTop': (19.0, 21.0)},
        },
        'pass': 5,
        'designKey': 'crownRadiusM',
        'edgeOpenSide': '+X',
        'lodFiles': {0: 0, 1: 1, 2: 2},
        'impostorLod': 2,
        'impostorAlpha': 'MASK',
        'materials': {
            'M_SitkaBark_1k': ('Trunk', 'sitka-spruce-bark', 'sitka-spruce-bark'),
            'M_SitkaDeadwood_1k': ('Trunk', 'sitka-spruce-branch', 'sitka-spruce-bark'),
            'M_SitkaBranch_1k': ('Crown', 'sitka-spruce-branch', 'sitka-spruce-bark'),
            'M_SitkaFoliage_1k': ('Crown', 'sitka-spruce-foliage', 'sitka-spruce-foliage'),
            'M_SitkaImpostor': ('Crown', 'sitka-spruce-impostor-interior', 'sitka-spruce-impostor-interior'),
            'M_SitkaImpostor_Edge': ('Crown', 'sitka-spruce-impostor-edge', 'sitka-spruce-impostor-edge'),
            'M_SitkaImpostor_Open': ('Crown', 'sitka-spruce-impostor-open', 'sitka-spruce-impostor-open'),
        },
        'textures': {
            'sitka-spruce-bark': ('textures/sitka/sitka_bark_albedo_1k.jpg', 'color', 'sitka_bark_albedo_1k'),
            'sitka-spruce-bark-normal': ('textures/sitka/sitka_bark_nor_gl_1k.jpg', 'normal', 'sitka_bark_nor_gl_1k'),
            'sitka-spruce-foliage': ('textures/sitka/sitka_foliage_albedo_1k.png', 'cutout', 'sitka_foliage_albedo_1k'),
            'sitka-spruce-impostor-interior': ('textures/sitka/sitka_impostor_albedo.png', 'impostor', 'sitka_impostor_albedo'),
            'sitka-spruce-impostor-edge': ('textures/sitka/sitka_edge_impostor_albedo.png', 'impostor', 'sitka_edge_impostor_albedo'),
            'sitka-spruce-impostor-open': ('textures/sitka/sitka_open_impostor_albedo.png', 'impostor', 'sitka_open_impostor_albedo'),
        },
        'foliageNormalImage': 'sitka_foliage_normal_1k',
    },
    'sessile-oak': {
        # Sessile oak Pass 3, read from the --oak-workshop root: LOD0 of the interior and open-grown forms. The three art variants
        # draw the interior form; the extra variant key 'open' is the open-grown / edge form (geometry.js exposed-boundary rule).
        'workshop': 'oak',
        'pass': 3,
        'variants': VARIANTS + ('open',),
        'forms': dict({v: {'form': 'interior', 'stem': OAK_FORMS['interior']['stem'], 'reference': dict(OAK_FORMS['interior']['reference']),
                           'impostorMaterial': None, 'crownTop': (19.5, 20.5)} for v in VARIANTS},
                      open={'form': 'open', 'stem': OAK_FORMS['open']['stem'], 'reference': dict(OAK_FORMS['open']['reference']),
                            'impostorMaterial': None, 'crownTop': (17.0, 18.0)}),
        'lodFiles': {0: 0},
        'impostorLod': None,
        'materials': {
            'M_OakBark_1k': ('Trunk', 'sessile-oak-bark', 'sessile-oak-bark'),
            'M_OakBranch_1k': ('Crown', 'sessile-oak-branch', 'sessile-oak-bark'),
            'M_OakFoliage_1k': ('Crown', 'sessile-oak-foliage', 'sessile-oak-foliage'),
        },
        'textures': {
            'sessile-oak-bark': ('exports/textures/oak_bark_albedo_1k.jpg', 'color', 'oak_bark_albedo_1k'),
            'sessile-oak-bark-normal': ('exports/textures/oak_bark_nor_gl_1k.jpg', 'normal', 'oak_bark_nor_gl_1k'),
            'sessile-oak-foliage': ('exports/textures/oak_foliage_albedo_1k.png', 'cutout', 'oak_foliage_albedo_1k'),
            'sessile-oak-foliage-normal': ('exports/textures/oak_foliage_normal_1k.png', 'normal', 'oak_foliage_normal_1k'),
        },
        # The oak leaf-atlas normal map IS embedded and sampled by the oak foliage material (sessile-oak-foliage-normal).
        'foliageNormalImage': 'oak_foliage_normal_1k',
        'embedFoliageNormal': True,
    },
    'beech': {
        # European beech Pass 4 R6 (owner approved + locked 2026-12-13), read from the --beech-workshop root: the woodland (interior)
        # and exposed open-grown GLBs, one full-quality tier each. The three art variants draw the woodland form (one bucket group at
        # runtime); the extra variant key 'open' is the open-grown form (geometry.js exposed-boundary rule, as for oak).
        'workshop': 'beech',
        'pass': 4,
        'revision': BEECH_REVISION,
        'variants': VARIANTS + ('open',),
        'forms': dict({v: {'form': 'interior', 'stem': BEECH_FORMS['interior']['file'], 'reference': dict(BEECH_FORMS['interior']['reference']),
                           'impostorMaterial': None, 'crownTop': BEECH_FORMS['interior']['crownTop']} for v in VARIANTS},
                      open={'form': 'open', 'stem': BEECH_FORMS['open']['file'], 'reference': dict(BEECH_FORMS['open']['reference']),
                            'impostorMaterial': None, 'crownTop': BEECH_FORMS['open']['crownTop']}),
        # Each form is one GLB (its stem is the full file name): no LOD files.
        'singleFile': True,
        'lodFiles': {0: 0},
        'impostorLod': None,
        'materials': {
            # Beech_Bark serves the trunk AND the crown branches (one runtime material; merged per node).
            'Beech_Bark': (('Trunk', 'Crown'), 'beech-bark', 'beech-bark'),
            'Beech_Leaf': ('Crown', 'beech-foliage', 'beech-foliage'),
        },
        # Texture "files" are the images embedded in the two GLBs (BEECH_IMAGE_PREFIX + GLB image name), not workshop files.
        'textures': {
            'beech-bark': ('glb-image:beech_bark_basecolor_2k', 'color', 'beech_bark_basecolor_2k'),
            'beech-bark-normal': ('glb-image:beech_bark_normal_2k', 'normal', 'beech_bark_normal_2k'),
            'beech-foliage': ('glb-image:beech_leaf_basecolor_2k', 'cutout', 'beech_leaf_basecolor_2k'),
            'beech-foliage-normal': ('glb-image:beech_leaf_normal_2k', 'normal', 'beech_leaf_normal_2k'),
        },
        # The beech leaf normal map IS embedded and sampled by the beech foliage material (beech-foliage-normal).
        'foliageNormalImage': 'beech_leaf_normal_2k',
        'embedFoliageNormal': True,
    },
}

# GLB pins (equal to each workshop's exports/SHA256SUMS.txt; cross-checked against its manifest at run time). Sitka: Pass 5,
# owner-locked 2026-12-10 (interactive LOD0 / LOD1 / LOD2 of the interior, edge and open-grown forms; no master).
GLB_SHA256 = {
    'exports/sitka-spruce-mature-lod0.glb': 'ef8dce5b27d718d9e1b57d7a914f3811e5c3fc8138f571872cd72172718df24b',
    'exports/sitka-spruce-mature-lod1.glb': '2ff6b9a324045aa54129c0f2891a87c7b265794c2523bdc3cb18d947dea0cc2d',
    'exports/sitka-spruce-mature-lod2.glb': '75e994014c78defe62ac8c05f6281ae8fbfb38b11a4218e65f359a842b50f64a',
    'exports/sitka-spruce-mature-edge-lod0.glb': '5e6c9d9be1ff9a8a1aa55d6415228ab3fff147075a62b91d8c0828ebe26c0b29',
    'exports/sitka-spruce-mature-edge-lod1.glb': '828d5640fd563d3cd4f017e439af6d190451bdd465fa0ff0f2a8e86408497f4a',
    'exports/sitka-spruce-mature-edge-lod2.glb': '965ae9b821b826213139e671fe96fbb0dbe57dda478efbf598ad9ddc8a619e36',
    'exports/sitka-spruce-mature-open-lod0.glb': '871f9375b519a5a8fe2ff0c8e49840765aa346d1f201823ea39a10b18e211a54',
    'exports/sitka-spruce-mature-open-lod1.glb': 'd31947a206c795cb809e9d26229fa046e4aa4591d8157aea0b9712ef2d2beb45',
    'exports/sitka-spruce-mature-open-lod2.glb': '47f08ee22c6cb4ebe949e3fe188c5977de480c22d384e7d91d79d8095a0cb4db',
}
# Texture pins (full SHA-256 of the standalone workshop files).
TEXTURE_SHA256 = {
    'textures/sitka/sitka_bark_albedo_1k.jpg': '3ac554927edc12d06951d56f97f13f3e62a68871ee250c2fef92b732b09cd7fc',
    'textures/sitka/sitka_bark_nor_gl_1k.jpg': PINE_SHARED_SHA256,
    'textures/sitka/sitka_foliage_albedo_1k.png': 'ed8c3c3f1c0cb0ece2d4c7a485ce44363d0ece485c8c6856e0701edf96f17278',
    'textures/sitka/sitka_impostor_albedo.png': '291521a72b940e6243a5cb5c66f8c9aa165b824ac69e666435e10cdd0f8ec318',
    'textures/sitka/sitka_edge_impostor_albedo.png': 'b6d630d914623580c8d8d7e1d1f31aede541e49225a6b413e6015da0d1b1a2f4',
    'textures/sitka/sitka_open_impostor_albedo.png': '29fe3d892e7dcc3453010a53f7efc57406b3dc0bb8d3cb0501ddc7531c9d2a52',
}
# European beech Pass 4 R6 pins (equal to the workshop manifest export / exportOpen sha256 and to reports/BEECH-PASS4-REPORT.md;
# cross-checked against the beech manifest at run time). The two R6 exports only.
BEECH_GLB_SHA256 = {
    BEECH_FORMS['interior']['file']: '68b78df5f10d7f65fb1763be7cc645da0f4f8f60dcb51ab013e90cc5ab3813e1',
    BEECH_FORMS['open']['file']: 'e5fdb708251050f822aa04a629a35fcf9dd5748b286b9315901796d9e2c5b064',
}
# The six 2048 images every R6 GLB embeds (byte-identical in both files): GLB image name -> (the workshop manifest's texture path,
# never read, and its SHA-256). Four are embedded in the TREES block (BEECH_EMBEDDED_IMAGES); the two metallic-roughness maps are
# verified only (Lambert materials ignore them).
BEECH_IMAGE_PREFIX = 'glb-image:'
BEECH_IMAGES = {
    'beech_bark_basecolor_2k': ('textures/beech_bark_basecolor_2k.jpg', 'fd6b8f11728c1495d5f0c9b43896bf2f25881902b6646d18b9ec5e4753be55bf'),
    'beech_bark_normal_2k': ('textures/beech_bark_normal_2k.jpg', '39524cd1ffbe02dce67ed81230aa5713beaef40c07dbf3886e4013ab895e1a97'),
    'beech_bark_mr_2k': ('textures/beech_bark_mr_2k.jpg', '366019adc1d4b3ff2f00e92ae2cba0e77b5c6a1d851c98e479cf295aa6f1ac76'),
    'beech_leaf_basecolor_2k': ('textures/beech_leaf_basecolor_2k.png', '4b80ef43f3800146cf80173200370a3e6cc5b56e2fa859fbbbd4102b712771be'),
    'beech_leaf_normal_2k': ('textures/beech_leaf_normal_2k.png', '6a394afc423deb8aa27d970c6e9b67916e0ac3749785c76dfe0c85d68a61f684'),
    'beech_leaf_mr_2k': ('textures/beech_leaf_mr_2k.png', '37eb57b82f0c7c56622672aca1c4207bc6c265bf8b0db15e53e1e2c4a83e7d38'),
}
BEECH_NOT_EMBEDDED_IMAGES = ('beech_bark_mr_2k', 'beech_leaf_mr_2k')
BEECH_TEXTURE_SHA256 = {BEECH_IMAGE_PREFIX + name: sha for name, (_, sha) in BEECH_IMAGES.items()}
# Sessile oak Pass 3 pins (equal to the workshop's exports/SHA256SUMS.txt, whose paths are relative to exports/; cross-checked against
# the oak manifest at run time). LOD0 of the two forms only: the LOD1 / LOD2 / master GLBs are not inputs.
OAK_GLB_SHA256 = {
    'exports/glb/sessile-oak-interior-lod0.glb': 'ce11bcdbda1096f497d675e578129f5a92ea2200225d819e476e4b8430c7b2e1',
    'exports/glb/sessile-oak-open-lod0.glb': 'cde68c56b865f4dfe7255a77231e7911fc60f2eb4bccebf6aa311ff85cfd7368',
}
# The four shared 1024 textures every oak GLB embeds byte-for-byte.
OAK_TEXTURE_SHA256 = {
    'exports/textures/oak_bark_albedo_1k.jpg': 'd4b984eb31af6278f72e3ff7db17aa430d07eaf38fe5ddec5ccd0bd4dd42c384',
    'exports/textures/oak_bark_nor_gl_1k.jpg': '7d25de83579be5be28d6f52fa0b8070cf88ce938065d6e14fd4f20e6144bb4e3',
    'exports/textures/oak_foliage_albedo_1k.png': '23e03ac7c5f73e6f907583b6d589e69de55fd390e07ce3c2b1343dc7bf309488',
    'exports/textures/oak_foliage_normal_1k.png': '3b416ec3b8bc84240cec5d3e98c710c4c1a43b205c7e17063b60cb1e3f75cbe9',
}
GLB_PINS = {'pilot': GLB_SHA256, 'beech': BEECH_GLB_SHA256, 'oak': OAK_GLB_SHA256}
TEXTURE_PINS = {'pilot': TEXTURE_SHA256, 'beech': BEECH_TEXTURE_SHA256, 'oak': OAK_TEXTURE_SHA256}
# Archived copies (identical bytes) tried, in order, when the canonical Realistic-Tree-Pilot workshop path no longer holds the pinned
# bytes. None are needed for the current pins.
INPUT_FALLBACKS = {}


def die(msg):
    sys.stderr.write('PACK-TREES FAIL: ' + msg + '\n')
    sys.exit(1)


def workshop_of(sp):
    return SPECIES[sp]['workshop']


def texture_pin(rel, sp):
    pin = TEXTURE_PINS[workshop_of(sp)].get(rel)
    if not pin:
        die('no SHA-256 pin for ' + rel)
    return pin


def glb_pin(sp, rel):
    pin = GLB_PINS[workshop_of(sp)].get(rel)
    if not pin:
        die('no SHA-256 pin for ' + rel)
    return pin


def species_variants(spec):
    """Variant keys packed for a species (the three art variants; oak adds 'open')."""
    return spec.get('variants', VARIANTS)


def variant_spec(spec, variant):
    """(file stem, reference dims, crown-top envelope, growth form, impostor GLB material or None) of one art variant."""
    form = spec['forms'][variant]
    return form['stem'], form['reference'], form['crownTop'], form['form'], form['impostorMaterial']


def model_file(spec, stem, lod):
    if spec.get('singleFile'):
        return stem  # beech Pass 4 R6: one GLB per growth form, no LOD files
    return '%s-lod%d.glb' % (stem, lod)


def read_pinned(root, rel, want):
    """Bytes of one pinned input: the canonical path if it holds the pinned bytes, else the first matching archived copy."""
    tried = []
    for loc in (rel,) + INPUT_FALLBACKS.get(rel, ()):
        path = os.path.join(root, loc)
        if not os.path.isfile(path):
            tried.append(loc + ' (missing)')
            continue
        raw = open(path, 'rb').read()
        got = pa.sha256(raw)
        if got == want:
            return raw, loc
        tried.append('%s (sha256 %s)' % (loc, got))
    die('no location holds the pinned bytes of %s (pinned %s); tried %s' % (rel, want, '; '.join(tried)))


def read_inputs(root):
    """The Realistic-Tree-Pilot Sitka Pass 5 GLBs, textures and manifest (canonical path or an archived copy)."""
    data = {}
    resolved = {}
    pinned = dict(GLB_SHA256)
    pinned.update(TEXTURE_SHA256)
    pinned[MANIFEST] = MANIFEST_SHA256
    for rel, want in sorted(pinned.items()):
        data[rel], resolved[rel] = read_pinned(root, rel, want)
    return data, resolved


def read_workshop_inputs(root, name, glbs, textures, manifest_rel, manifest_sha):
    """Every pinned input of one single-species workshop (canonical paths only)."""
    data = {}
    pinned = dict(glbs)
    pinned.update(textures)
    pinned[manifest_rel] = manifest_sha
    for rel, want in sorted(pinned.items()):
        path = os.path.join(root, rel)
        if not os.path.isfile(path):
            die('%s workshop input missing: %s' % (name, rel))
        raw = open(path, 'rb').read()
        if pa.sha256(raw) != want:
            die('%s workshop input %s sha256 %s differs from the pin %s' % (name, rel, pa.sha256(raw), want))
        data[rel] = raw
    return data


def check_manifest(manifest):
    """Cross-checks the owner-locked Realistic-Tree-Pilot manifest for every Sitka Pass 5 value used here."""
    entries = {'exports/' + a['file']: a for a in manifest['assets']}
    spec = SPECIES['sitka-spruce']
    section = manifest.get(spec['manifest'], {})
    if not (section.get('approval', {}).get('locked') is True):
        die('manifest %s is not owner-locked (approval.locked)' % spec['manifest'])
    for f in spec['forms'].values():
        g = section.get('growthForms', {}).get(f['form'], {})
        for k in ('heightM', 'dbhM', 'crownBaseM'):
            if g.get(k) != f['reference'][k]:
                die('manifest %s.growthForms.%s.%s = %r, expected %r' % (spec['manifest'], f['form'], k, g.get(k), f['reference'][k]))
        if g.get(spec['designKey']) != f['designCrownRadiusM']:
            die('manifest %s.growthForms.%s.%s = %r, expected %r' % (spec['manifest'], f['form'], spec['designKey'], g.get(spec['designKey']),
                                                                 f['designCrownRadiusM']))
        if g.get('visibleCrownRadiusMaster') != f['visibleCrownRadiusMaster']:
            die('manifest %s.growthForms.%s.visibleCrownRadiusMaster = %r, expected %r' % (
                spec['manifest'], f['form'], g.get('visibleCrownRadiusMaster'), f['visibleCrownRadiusMaster']))
        if f['reference']['crownRadiusM'] != f['visibleCrownRadiusMaster']['p95']:
            die('sitka-spruce %s reference crownRadiusM must be the measured p95 visible crown radius' % f['form'])
    for rel, want in GLB_SHA256.items():
        e = entries.get(rel)
        if not e or e.get('sha256') != want:
            die('manifest entry for %s missing or its sha256 differs from the pin' % rel)
    for f in spec['forms'].values():
        for lod in spec['lodFiles'].values():
            e = entries['%s-lod%d.glb' % (f['stem'], lod)]
            if e.get('growthForm') != f['form'] or e.get('level') != 'lod%d' % lod or e.get('speciesId') != 'sitka-spruce':
                die('manifest entry %s is not the %s lod%d Sitka model' % (e.get('file'), f['form'], lod))
    return entries


def check_beech_manifest(manifest):
    """Cross-checks the pinned beech Pass 4 R6 manifest: asset, revision and its owner lock, both export entries (path, pin, bytes,
    form, the two unparented Trunk / Crown nodes, triangles, both materials, the six embedded images) and the texture pins. Returns
    the two export entries keyed by path, with triangles as {'Trunk', 'Crown', 'Total'}."""
    approval = manifest.get('approval', {})
    if manifest.get('asset') != BEECH_ASSET or manifest.get('revision') != BEECH_REVISION or approval.get('revision') != BEECH_REVISION:
        die('beech manifest is not the %s %s manifest' % (BEECH_ASSET, BEECH_REVISION))
    if approval.get('status') != BEECH_WORKSHOP_STATUS or approval.get('locked') is not True:
        die('beech manifest approval is not %r with locked true' % BEECH_WORKSHOP_STATUS)
    want_images = sorted(BEECH_IMAGES)
    out = {}
    for form, f in BEECH_FORMS.items():
        e = manifest.get(f['manifestKey'], {})
        tri = e.get('triangles', {})
        if e.get('path') != f['file'] or e.get('sha256') != BEECH_GLB_SHA256[f['file']] or e.get('bytes') != f['bytes'] or \
                e.get('form') != form or e.get('nodes') != ['Trunk', 'Crown'] or 'unparented' not in str(e.get('orientation', '')) or \
                not str(e.get('orientation', '')).startswith('glTF +Y up'):
            die('beech manifest %s entry is not the pinned %s export' % (f['manifestKey'], form))
        if (tri.get('Trunk'), tri.get('Crown'), e.get('triangles_total')) != (f['triangles']['Trunk'], f['triangles']['Crown'], f['triangles']['Total']):
            die('beech manifest %s triangles %r differ from the pinned %r' % (f['manifestKey'], tri, f['triangles']))
        mats = {m['name']: m for m in e.get('materials', [])}
        bark, leaf = mats.get('Beech_Bark', {}), mats.get('Beech_Leaf', {})
        if set(mats) != {'Beech_Bark', 'Beech_Leaf'} or bark.get('alphaMode') != 'OPAQUE' or bark.get('doubleSided') is not False or \
                leaf.get('alphaMode') != 'MASK' or round(leaf.get('alphaCutoff') or 0, 6) != BEECH_LEAF_CUTOFF or leaf.get('doubleSided') is not True:
            die('beech manifest %s materials changed (Beech_Bark OPAQUE single-sided, Beech_Leaf MASK 0.45 double-sided expected)' % f['manifestKey'])
        if sorted(i.get('name') for i in e.get('images', [])) != want_images or not all(i.get('embedded') is True for i in e.get('images', [])):
            die('beech manifest %s does not embed exactly the six pinned images' % f['manifestKey'])
        out[f['file']] = dict(e, triangles=dict(f['triangles']))
    texs = {t['path']: t.get('sha256') for t in manifest.get('textures', [])}
    if texs != {path: sha for path, sha in BEECH_IMAGES.values()}:
        die('beech manifest textures %r differ from the six image pins' % sorted(texs))
    return out


def beech_embedded_images(files):
    """The six images of the two R6 GLBs: every GLB embeds exactly the six pinned images, byte-identical in both files. Adds
    files[BEECH_IMAGE_PREFIX + name] = bytes (the TREES block embeds the four Lambert maps once) and returns
    {name: {'bytes', 'sha256', 'mime', 'inFiles'}} for the provenance."""
    seen = {}
    for form, f in sorted(BEECH_FORMS.items()):
        doc, blob = pa.parse_glb(files[f['file']])
        names = sorted(im.get('name') for im in doc.get('images', []))
        if names != sorted(BEECH_IMAGES):
            die('%s embeds images %r, expected the six pinned beech images' % (f['file'], names))
        for im in doc['images']:
            bv = doc['bufferViews'][im['bufferView']]
            raw = bytes(blob[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']])
            sha = pa.sha256(raw)
            if sha != BEECH_IMAGES[im['name']][1]:
                die('%s image %s sha256 %s differs from its pin' % (f['file'], im['name'], sha))
            entry = seen.setdefault(im['name'], {'bytes': len(raw), 'sha256': sha, 'mime': im.get('mimeType'), 'inFiles': []})
            if entry['sha256'] != sha:
                die('image %s differs between the two beech GLBs' % im['name'])
            entry['inFiles'].append(f['file'])
            files[BEECH_IMAGE_PREFIX + im['name']] = raw
    return seen


def percentile(values, q):
    """Linear-interpolation percentile (q in 0..1) of a non-empty list, as numpy.percentile's default."""
    v = sorted(values)
    k = (len(v) - 1) * q
    lo = int(math.floor(k))
    hi = min(lo + 1, len(v) - 1)
    return v[lo] + (v[hi] - v[lo]) * (k - lo)


def trunk_section_diameter(prims, height):
    """Area-equivalent diameter of the Trunk cross-section at `height` (m): the Trunk triangle edges crossing that plane, ordered by
    angle around their centroid (the stem section is star-shaped about its centre)."""
    pts = set()
    for p in prims:
        if p['node'] != 'Trunk':
            continue
        pos, idx = p['pos'], p['idx']
        for t in range(0, len(idx), 3):
            tri = idx[t:t + 3]
            for a, b in ((tri[0], tri[1]), (tri[1], tri[2]), (tri[2], tri[0])):
                ya, yb = pos[3 * a + 1], pos[3 * b + 1]
                if (ya - height) * (yb - height) < 0:
                    s = (height - ya) / (yb - ya)
                    pts.add((round(pos[3 * a] + s * (pos[3 * b] - pos[3 * a]), 6), round(pos[3 * a + 2] + s * (pos[3 * b + 2] - pos[3 * a + 2]), 6)))
    if len(pts) < 8:
        die('Trunk has no usable cross-section at %.2f m' % height)
    cx = sum(x for x, _ in pts) / len(pts)
    cz = sum(z for _, z in pts) / len(pts)
    ring = sorted(pts, key=lambda q: math.atan2(q[1] - cz, q[0] - cx))
    area = 0.5 * abs(sum(ring[i][0] * ring[i - 1][1] - ring[i - 1][0] * ring[i][1] for i in range(len(ring))))
    return 2.0 * math.sqrt(area / math.pi)


def measure_beech_form(rel, prims):
    """Reference dimensions of one R6 beech GLB measured on its parsed geometry (metres, rounded to 1 mm): heightM = highest Crown
    vertex; crownBaseM / crownRadiusM = 2nd-percentile height / 95th-percentile stem-axis distance of the leaf-triangle centres;
    dbhM = Trunk cross-section at 1.3 m. Also returns the leaf extent facts recorded in the provenance."""
    centres = []
    for p in prims:
        if p['glbMaterial'] != 'Beech_Leaf':
            continue
        pos, idx = p['pos'], p['idx']
        for t in range(0, len(idx), 3):
            a, b, c = idx[t:t + 3]
            centres.append(((pos[3 * a] + pos[3 * b] + pos[3 * c]) / 3, (pos[3 * a + 1] + pos[3 * b + 1] + pos[3 * c + 1]) / 3,
                            (pos[3 * a + 2] + pos[3 * b + 2] + pos[3 * c + 2]) / 3))
    if not centres:
        die('%s has no Beech_Leaf triangles' % rel)
    crown_y = [y for p in prims if p['node'] == 'Crown' for y in p['pos'][1::3]]
    radii = [math.hypot(x, z) for x, _, z in centres]
    reference = {
        'heightM': round(max(crown_y), 3),
        'dbhM': round(trunk_section_diameter(prims, BEECH_DBH_HEIGHT_M), 3),
        'crownBaseM': round(percentile([y for _, y, _ in centres], BEECH_CROWN_BASE_PERCENTILE), 3),
        'crownRadiusM': round(percentile(radii, BEECH_CROWN_RADIUS_PERCENTILE), 3),
    }
    leaf = {
        'leafTriangles': len(centres),
        'leafCentreLowestM': round(min(y for _, y, _ in centres), 4),
        'leafCentreRadiusMaxM': round(max(radii), 4),
        'leafCentreWidthXM': round(max(x for x, _, _ in centres) - min(x for x, _, _ in centres), 4),
        'leafCentreWidthZM': round(max(z for _, _, z in centres) - min(z for _, _, z in centres), 4),
    }
    return reference, leaf


def check_oak_manifest(manifest):
    """Cross-checks the pinned oak Pass 3 manifest: version, species, status, the three materials (alpha mode, cutoff, sidedness,
    sampled images), the EXACT reference dimensions per form, the four shared textures (pins, 1024 px, GLB image names) and both
    LOD0 entries (pin, bytes, nodes, triangles within the budget, reference fields, 5 cm burial, re-import check and measured
    envelope). Returns the LOD0 entries keyed by path."""
    if manifest.get('version') != OAK_MANIFEST_VERSION or manifest.get('speciesId') != 'sessile-oak':
        die('oak manifest is not the %s sessile-oak manifest' % OAK_MANIFEST_VERSION)
    if manifest.get('status') != OAK_WORKSHOP_STATUS:
        die('oak manifest status is not %r' % OAK_WORKSHOP_STATUS)
    if 'unparented' not in str(manifest.get('format', '')) or '+Y up' not in str(manifest.get('format', '')):
        die('oak manifest format changed (+Y up, two unparented Trunk / Crown nodes expected)')
    want_mats = {
        'M_OakBark_1k': ('Trunk', 'oak_bark_albedo_1k', 'oak_bark_nor_gl_1k', 'OPAQUE', None, False),
        'M_OakBranch_1k': ('Crown', 'oak_bark_albedo_1k', 'oak_bark_nor_gl_1k', 'OPAQUE', None, False),
        'M_OakFoliage_1k': ('Crown', 'oak_foliage_albedo_1k', 'oak_foliage_normal_1k', 'MASK', 0.45, True),
    }
    mats = manifest.get('materials', {})
    if set(mats) != set(want_mats):
        die('oak manifest materials %r, expected %r' % (sorted(mats), sorted(want_mats)))
    for name, (node, base, nrm, alpha, cutoff, double) in want_mats.items():
        m = mats[name]
        if (m.get('node'), m.get('baseColorTexture'), m.get('normalTexture'), m.get('alphaMode'), m.get('alphaCutoff'),
                m.get('doubleSided')) != (node, base, nrm, alpha, cutoff, double):
            die('oak manifest material %s changed' % name)
    for form, f in OAK_FORMS.items():
        got = manifest.get('forms', {}).get(form, {})
        if got.get('referenceDimensionsM') != f['reference'] or got.get('seed') != f['seed']:
            die('oak manifest forms.%s = %r, expected reference %r seed %r' % (form, got, f['reference'], f['seed']))
    texs = {'exports/' + t['file']: t for t in manifest.get('textures', [])}
    if set(texs) != set(OAK_TEXTURE_SHA256):
        die('oak manifest textures %r, expected %r' % (sorted(texs), sorted(OAK_TEXTURE_SHA256)))
    images = {f: img for f, _, img in SPECIES['sessile-oak']['textures'].values()}
    for rel, t in texs.items():
        if t.get('sha256') != OAK_TEXTURE_SHA256[rel] or t.get('px') != [1024, 1024] or t.get('glbImageName') != images[rel]:
            die('oak manifest texture %s differs from the pin / 1024 px / GLB image name' % rel)
    entries = {'exports/' + a['file']: a for a in manifest.get('assets', [])}
    lo, hi = OAK_TRIANGLE_BUDGET
    out = {}
    for form, f in OAK_FORMS.items():
        rel = f['stem'] + '-lod0.glb'
        e = entries.get(rel, {})
        ref = f['reference']
        measured = e.get('measuredAfterReimportM', {})
        if e.get('sha256') != OAK_GLB_SHA256[rel] or e.get('bytes') != f['bytes'] or e.get('kind') != 'living-tree' or \
                e.get('speciesId') != 'sessile-oak' or e.get('variant') != form or e.get('lod') != 0 or e.get('nodes') != ['Trunk', 'Crown']:
            die('oak manifest entry %s is not the pinned %s LOD0 model' % (rel, form))
        if e.get('triangles') != f['triangles'] or list(e.get('triangleBudget', [])) != [lo, hi] or not (lo <= f['triangles']['Total'] <= hi):
            die('oak manifest %s triangles %r / budget %r differ from the pinned model' % (rel, e.get('triangles'), e.get('triangleBudget')))
        if (e.get('referenceHeightM'), e.get('referenceDbhM'), e.get('referenceCrownBaseM'), e.get('referenceCrownRadiusM')) != \
                (ref['heightM'], ref['dbhM'], ref['crownBaseM'], ref['crownRadiusM']):
            die('oak manifest %s reference fields differ from forms.%s.referenceDimensionsM' % (rel, form))
        if e.get('trunkBurialM') != OAK_TRUNK_BURIAL_M or e.get('reimportCheck') != 'PASS' or \
                (measured.get('trunkZMin'), measured.get('crownZMin'), measured.get('crownZMax'), measured.get('crownRadiusMax')) != \
                (-OAK_TRUNK_BURIAL_M, ref['crownBaseM'], ref['heightM'], ref['crownRadiusM']):
            die('oak manifest %s burial / re-import check / measured envelope differ from the reference' % rel)
        out[rel] = e
    return out


def jpeg_info(data):
    if data[:2] != b'\xff\xd8':
        die('not a JPEG')
    off = 2
    while off < len(data):
        if data[off] != 0xFF:
            die('bad JPEG marker')
        marker = data[off + 1]
        ln, = struct.unpack_from('>H', data, off + 2)
        if marker in (0xC0, 0xC1, 0xC2):
            _, h, w, comps = struct.unpack_from('>BHHB', data, off + 4)
            return w, h, comps
        off += 2 + ln
    die('JPEG without SOF')


def png_info(data):
    if data[:8] != b'\x89PNG\r\n\x1a\n' or data[12:16] != b'IHDR':
        die('not a PNG')
    w, h, depth, ctype = struct.unpack_from('>IIBB', data, 16)
    return w, h, depth, ctype


def tree_mesh_nodes(rel, doc):
    """The Trunk + Crown mesh nodes of a tree GLB: the file holds exactly those two nodes (Sitka Pass 5 / oak Pass 3 / beech
    Pass 4 R6), with no child node and no node transform anywhere."""
    for node in doc['nodes']:
        for key in ('matrix', 'translation', 'rotation', 'scale'):
            if key in node:
                die('%s node %s has %s; only identity node transforms are supported' % (rel, node.get('name'), key))
    mesh_nodes = doc['nodes']
    for node in mesh_nodes:
        if 'children' in node:
            die('%s node %s has children; only identity node transforms are supported' % (rel, node.get('name')))
    names = [n.get('name') for n in mesh_nodes]
    if sorted(names) != ['Crown', 'Trunk']:
        die('%s nodes %r (expected Trunk + Crown)' % (rel, names))
    return mesh_nodes


def parse_tree_glb(rel, raw, spec, impostor_material):
    """Strict local parse: Trunk + Crown nodes, identity transforms, triangle lists, COLOR_0 tint, known materials only. Returns
    the primitives and the bytes of every embedded image the file's materials sample (base colour and normal maps)."""
    doc, blob = pa.parse_glb(raw)
    used = set(doc.get('extensionsUsed', []))
    if used - ALLOWED_EXTENSIONS:
        die('%s uses unsupported extensions %r' % (rel, sorted(used - ALLOWED_EXTENSIONS)))
    if doc.get('extensionsRequired'):
        die('%s requires extensions %r' % (rel, doc['extensionsRequired']))
    mesh_nodes = tree_mesh_nodes(rel, doc)
    images = {}
    for im in doc.get('images', []):
        bv = doc['bufferViews'][im['bufferView']]
        images[im['name']] = blob[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]

    def image_of(tex_ref):
        return doc['images'][doc['textures'][tex_ref['index']]['source']]['name']

    sampled = {}
    prims = []
    for node in mesh_nodes:
        for p in doc['meshes'][node['mesh']]['primitives']:
            if p.get('mode', 4) != 4:
                die('%s: only triangle primitives are supported' % rel)
            mat = doc['materials'][p['material']]
            if mat['name'] not in spec['materials']:
                die('%s: unexpected material %s' % (rel, mat['name']))
            want_node, mat_key, tex_key = spec['materials'][mat['name']]
            multi_node = isinstance(want_node, tuple)
            role = spec['textures'][tex_key][1]
            impostor = role == 'impostor'
            if impostor and mat['name'] != impostor_material:
                die('%s: impostor material %s belongs to another growth form (expected %s)' % (rel, mat['name'], impostor_material))
            if node['name'] not in (want_node if multi_node else (want_node,)):
                die('%s: material %s on node %s (expected %s)' % (rel, mat['name'], node['name'], want_node))
            if set(mat.get('extensions', {})) - ALLOWED_EXTENSIONS:
                die('%s: material %s has unsupported extensions' % (rel, mat['name']))
            pbr = mat.get('pbrMetallicRoughness', {})
            base_image = image_of(pbr['baseColorTexture'])
            if base_image != spec['textures'][tex_key][2]:
                die('%s: material %s does not sample %s' % (rel, mat['name'], spec['textures'][tex_key][2]))
            sampled[tex_key] = base_image
            normal_image = image_of(mat['normalTexture']) if 'normalTexture' in mat else None
            foliage_normal = False
            if role == 'color':
                if normal_image != spec['textures'][tex_key + '-normal'][2]:
                    die('%s: bark material %s does not sample the %s normal map' % (rel, mat['name'], tex_key))
                sampled[tex_key + '-normal'] = normal_image
            elif normal_image not in (None, spec['foliageNormalImage']) or (impostor and normal_image is not None):
                die('%s: cut-out material %s samples unexpected normal map %s' % (rel, mat['name'], normal_image))
            elif normal_image is not None and spec.get('embedFoliageNormal'):
                # Beech Pass 4 R6 / oak Pass 3: the leaf normal map is embedded and sampled at the GLB normal scale.
                if spec['textures'].get(tex_key + '-normal', (None, None, None))[2] != normal_image:
                    die('%s: foliage material %s normal map %s has no texture key' % (rel, mat['name'], normal_image))
                sampled[tex_key + '-normal'] = normal_image
                foliage_normal = True
            # Cut-outs (MASK) and impostors are double-sided (the Sitka impostor planes are MASK).
            cutout = role == 'cutout' or (impostor and spec.get('impostorAlpha') == 'MASK')
            if (mat.get('alphaMode', 'OPAQUE') == 'MASK') != cutout or (cutout or impostor) != bool(mat.get('doubleSided', False)):
                die('%s: material %s alpha mode / sidedness do not match its %s role' % (rel, mat['name'], role))
            col_type = doc['accessors'][p['attributes']['COLOR_0']]['type'] if 'COLOR_0' in p['attributes'] else None
            if col_type != 'VEC3':
                die('%s: expected an RGB COLOR_0 tint on %s' % (rel, mat['name']))
            if spec['workshop'] == 'beech':
                # Beech Pass 4 R6: float positions / normals / uvs / COLOR_0 (read as is; an integer type would need normalising).
                for name in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'COLOR_0'):
                    if doc['accessors'][p['attributes'][name]]['componentType'] != 5126:
                        die('%s: %s of %s is not float' % (rel, name, mat['name']))
            factor = pbr.get('baseColorFactor', [1.0, 1.0, 1.0, 1.0])
            pos, _ = pa.read_accessor(doc, blob, p['attributes']['POSITION'])
            nrm, _ = pa.read_accessor(doc, blob, p['attributes']['NORMAL'])
            uv, _ = pa.read_accessor(doc, blob, p['attributes']['TEXCOORD_0'])
            col, _ = pa.read_accessor(doc, blob, p['attributes']['COLOR_0'])
            idx, _ = pa.read_accessor(doc, blob, p['indices'])
            prims.append({
                'node': node['name'], 'glbMaterial': mat['name'], 'material': mat_key, 'texture': tex_key, 'impostor': impostor,
                'multiNode': multi_node,
                'alpha': mat.get('alphaMode', 'OPAQUE'),
                'alphaCutoff': round(mat['alphaCutoff'], 6) if 'alphaCutoff' in mat else None,
                'doubleSided': bool(mat.get('doubleSided', False)),
                'normalScale': round(mat['normalTexture'].get('scale', 1.0), 6) if (role == 'color' or foliage_normal) else None,
                'colorFactor': [round(c, 6) for c in factor[:3]],
                'pos': pos, 'nrm': nrm, 'uv': uv, 'col': col, 'idx': idx,
            })
    used_images = {}
    for tex_key, img_name in sampled.items():
        if img_name not in images:
            die('%s: material image %s is not embedded' % (rel, img_name))
        used_images[tex_key] = (img_name, images[img_name])
    return prims, used_images


def merge_primitives(rel, prims):
    """Folds each primitive's GLB baseColorFactor into its COLOR_0 tint and merges primitives of the same node and runtime material
    (oak / beech: material = texture key; Sitka branch tubes + dead stubs share a material but not a node), keeping first-seen
    order. Vertex data is concatenated unchanged."""
    out = {}
    for p in prims:
        key = (p['node'], p['material'])
        g = out.get(key)
        if g is None:
            g = out[key] = {'node': p['node'], 'material': p['material'], 'texture': p['texture'], 'impostor': p['impostor'],
                            'alpha': p['alpha'], 'alphaCutoff': p['alphaCutoff'], 'doubleSided': p['doubleSided'],
                            'normalScale': p['normalScale'], 'glbMaterials': [], 'pos': [], 'nrm': [], 'uv': [], 'col': [], 'idx': []}
        base = len(g['pos']) // 3
        g['pos'].extend(p['pos'])
        g['nrm'].extend(p['nrm'])
        g['uv'].extend(p['uv'])
        f = p['colorFactor']
        g['col'].extend(c * f[i % 3] for i, c in enumerate(p['col']))
        g['idx'].extend(i + base for i in p['idx'])
        g['glbMaterials'].append(p['glbMaterial'])
        if len(g['pos']) // 3 > 65535:
            die('%s: merged %s/%s exceeds uint16 indices' % (rel, p['node'], p['material']))
    return list(out.values())


# ---- Per-species carry-over (committed TREES block) ---------------------------------------------------------------------------

def species_of_key(key):
    """Species owning a material / texture / model key (keys are '<species>-...' or '<species>:...')."""
    for sp in SPECIES:
        if key == sp or key.startswith(sp + '-') or key.startswith(sp + ':'):
            return sp
    return None


def parse_trees_block(text):
    """The committed TREES block of geometry.js: (meta dict, blob bytes, {key: {'meta', 'uri'}})."""
    start = text.find(BEGIN_MARK)
    end = text.find(END_MARK, start)
    if start < 0 or end < 0:
        die('geometry.js has no TREES block to carry species from')
    lines = text[start:end].split('\n')
    meta = None
    b64 = []
    textures = {}
    mode = None
    cur = None
    for line in lines:
        if line.startswith('const TREES_PAYLOAD_META = '):
            meta = json.loads(line[len('const TREES_PAYLOAD_META = '):-1])
        elif line == 'const TREES_PAYLOAD_BLOB_BASE64 = [':
            mode = 'blob'
        elif line == "].join('');" and mode == 'blob':
            mode = None
        elif line == 'const TREES_PAYLOAD_TEXTURES = {':
            mode = 'textures'
        elif mode == 'blob':
            b64.append(line.strip()[1:-2])
        elif mode == 'textures' and line.startswith('  "'):
            key = json.loads(line[2:line.index(': { meta: ')])
            rest = line[line.index(': { meta: ') + len(': { meta: '):]
            if rest.endswith(', uri: null },'):
                textures[key] = {'meta': json.loads(rest[:-len(', uri: null },')]), 'uri': None}
            elif rest.endswith(', uri: ['):
                cur = textures[key] = {'meta': json.loads(rest[:-len(', uri: [')]), 'uri': []}
            else:
                die('unexpected TREES texture line for %s' % key)
        elif mode == 'textures' and line.startswith("    '"):
            cur['uri'].append(line.strip()[1:-2])
        elif mode == 'textures' and line == "  ].join('') },":
            cur['uri'] = ''.join(cur['uri'])
            cur = None
    if meta is None:
        die('TREES block without TREES_PAYLOAD_META')
    return meta, base64.b64decode(''.join(b64)), textures


VIEW_ATTRS = ('position', 'normal', 'uv', 'color', 'index')  # blob.add order of one encoded primitive


def content_digest(sp, models, materials, views, blob_bytes, textures, prov_models, prov_textures):
    """SHA-256 of one species' portion of a TREES block: its models with every view index replaced by the view's kind and the
    SHA-256 of its bytes (so the digest does not depend on where the species sits in the blob), its runtime materials, textures and
    provenance model / texture records."""
    keep = {}
    for k, m in models.items():
        if m['speciesId'] != sp:
            continue
        m = json.loads(json.dumps(m))
        for p in m['primitives']:
            for a in VIEW_ATTRS:
                if isinstance(p.get(a), int):
                    kind, off, ln = views[p[a]]
                    p[a] = [kind, pa.sha256(bytes(blob_bytes[off:off + ln]))]
        keep[k] = m
    doc = {
        'models': keep,
        'materials': {k: v for k, v in materials.items() if species_of_key(k) == sp},
        'textures': {k: v for k, v in textures.items() if species_of_key(k) == sp},
        'provenanceModels': [m for m in prov_models if species_of_key(m['key']) == sp],
        'provenanceTextures': [t for t in prov_textures if species_of_key(t['key']) == sp],
    }
    return pa.sha256(json.dumps(doc, sort_keys=True, separators=(',', ':')).encode('utf-8'))


def load_carry(sp, meta, blob_bytes, textures, prov):
    """One species' portion of the committed TREES block and trees-provenance.json, verified against its CARRY_SHA256 pin. The
    models keep their decoded view bytes (models[key]['primitives'][i][attr] = (kind, bytes)) so build() can re-add them."""
    models = {k: m for k, m in meta['models'].items() if m['speciesId'] == sp}
    if not models:
        die('the committed TREES block has no %s models to carry' % sp)
    if any(m['lod'] not in SHIPPED_LODS for m in models.values()):
        die('the committed %s models are not LOD0-only' % sp)
    for k, m in models.items():
        if GLB_PINS[workshop_of(sp)].get(m['source']) != m['sourceSha256']:
            die('carried model %s source %s is not a pinned %s input' % (k, m['source'], workshop_of(sp)))
    tex = {k: v for k, v in textures.items() if species_of_key(k) == sp}
    prov_textures = [t for t in prov['embeddedTextures'] if species_of_key(t['key']) == sp]
    for t in prov_textures:
        entry = tex.get(t['key'])
        if entry is None or TEXTURE_PINS[workshop_of(sp)].get(t['file']) != t['sha256'] or entry['meta'].get('sha256') != t['sha256']:
            die('carried texture %s is not pinned' % t['key'])
        if entry['uri'] is not None and pa.sha256(base64.b64decode(entry['uri'][entry['uri'].index(',') + 1:])) != t['sha256']:
            die('carried texture %s bytes differ from its pin' % t['key'])
    prov_models = [m for m in prov['embeddedModels'] if species_of_key(m['key']) == sp]
    materials = {k: v for k, v in meta['materials'].items() if species_of_key(k) == sp}
    got = content_digest(sp, models, materials, meta['views'], blob_bytes, tex, prov_models, prov_textures)
    if got != CARRY_SHA256[sp]:
        die('the committed %s TREES portion has content sha256 %s, not the pinned %s' % (sp, got, CARRY_SHA256[sp]))
    carried = {}
    for k, m in models.items():
        m = json.loads(json.dumps(m))
        for p in m['primitives']:
            for a in VIEW_ATTRS:
                if isinstance(p.get(a), int):
                    kind, off, ln = meta['views'][p[a]]
                    p[a] = (kind, bytes(blob_bytes[off:off + ln]))
        carried[k] = m
    return {'models': carried, 'materials': materials, 'textures': tex, 'provModels': prov_models, 'provTextures': prov_textures}


def committed_facts(prov):
    """Per-workshop facts the provenance reports, as recorded in the committed trees-provenance.json (carry mode)."""
    facts = {}
    if 'sitkaPass5' in prov:
        facts['pilot'] = {'status': prov['sitkaPass5']['status'], 'approval': dict(prov['sitkaPass5']['approval'])}
    if 'europeanBeechPass4' in prov:
        b = prov['europeanBeechPass4']
        facts['beech'] = {'approval': dict(b['approval']), 'workshopMeasured': json.loads(json.dumps(b['workshopMeasured'])),
                          'images': json.loads(json.dumps(b['glbImages']))}
    if 'sessileOakPass3' in prov:
        facts['oak'] = {'workshopStatus': prov['sessileOakPass3']['workshopStatus'], 'version': prov['sessileOakPass3']['workshopVersion']}
    return facts


# ---- Build ------------------------------------------------------------------------------------------------------------------

def build(inputs, carries, facts):
    """inputs: {'pilot' | 'beech' | 'oak': workshop files or None}; carries: {species: load_carry() result} for every species whose
    workshop is not supplied; facts: per-workshop provenance facts (filled here from each supplied manifest)."""
    entries = {}
    if inputs['beech'] is not None:
        beech_manifest = json.loads(inputs['beech'][BEECH_MANIFEST])
        entries.update(check_beech_manifest(beech_manifest))
        approval = beech_manifest['approval']
        facts['beech'] = {
            'approval': {k: approval.get(k) for k in ('status', 'locked', 'revision', 'date', 'baseline', 'acceptedVisualCaveats',
                                                      'runtimeTrial', 'independentAudit')},
            'workshopMeasured': {form: dict(beech_manifest[f['manifestKey']]['measured']) for form, f in sorted(BEECH_FORMS.items())},
            # Adds the embedded image bytes to inputs['beech'] (the texture "files" of the beech species).
            'images': beech_embedded_images(inputs['beech']),
        }
    if inputs['oak'] is not None:
        oak_manifest = json.loads(inputs['oak'][OAK_MANIFEST])
        entries.update(check_oak_manifest(oak_manifest))
        facts['oak'] = {'workshopStatus': oak_manifest['status'], 'version': oak_manifest['version']}
    if inputs['pilot'] is not None:
        manifest = json.loads(inputs['pilot'][MANIFEST])
        entries.update(check_manifest(manifest))
        facts['pilot'] = {'status': manifest['sitkaPass5'].get('status'),
                          'approval': {k: manifest['sitkaPass5']['approval'].get(k) for k in ('date', 'by', 'locked')}}
    blob = pa.Blob()
    models = {}
    model_stats = []
    glb_images_match = {}
    glb_material_params = {}
    materials = {}
    for sp, spec in SPECIES.items():
        if sp in carries:
            c = carries[sp]
            for k in sorted(c['models']):
                m = json.loads(json.dumps({**c['models'][k], 'primitives': []}))
                for p in c['models'][k]['primitives']:
                    q = dict(p)
                    for a in VIEW_ATTRS:
                        if isinstance(q.get(a), tuple):
                            q[a] = blob.add(q[a][0], q[a][1])
                    m['primitives'].append(q)
                models[k] = m
            materials.update(c['materials'])
            model_stats.extend(c['provModels'])
            continue
        files = inputs[workshop_of(sp)]
        parsed = {}
        for variant in species_variants(spec):
            stem, reference, crown_top, form, impostor_material = variant_spec(spec, variant)
            for slot in sorted(spec['lodFiles']):  # Sitka: 0, 1, 2 (verified; lod0_only() keeps 0); oak / beech: 0 only
                rel = model_file(spec, stem, spec['lodFiles'][slot])
                if rel not in parsed:
                    prims, used_images = parse_tree_glb(rel, files[rel], spec, impostor_material)
                    for tex_key, (img_name, img_bytes) in used_images.items():
                        f = spec['textures'][tex_key][0]
                        if pa.sha256(img_bytes) != texture_pin(f, sp):
                            die('%s: embedded image %s is not byte-identical to %s' % (rel, img_name, f))
                        glb_images_match.setdefault(img_name, set()).add(rel)
                    glb_materials = {}
                    for p in prims:
                        params = {'node': p['node'], 'material': p['material'], 'texture': p['texture'], 'alpha': p['alpha'],
                                  'alphaCutoff': p['alphaCutoff'], 'doubleSided': p['doubleSided'], 'normalScale': p['normalScale'],
                                  'colorFactor': p['colorFactor'], 'impostor': p['impostor']}
                        if p['multiNode']:
                            del params['node']  # one GLB material serving several nodes (beech bark: trunk + crown branches)
                        if glb_material_params.setdefault(p['glbMaterial'], params) != params:
                            die('%s: %s parameters %r differ from %r' % (rel, p['glbMaterial'], params, glb_material_params[p['glbMaterial']]))
                        glb_materials.setdefault(p['material'], []).append(p['glbMaterial'])
                    # One runtime material per material key (draw-call budget): every primitive of the same material key samples
                    # the same texture with the same alpha / sidedness / normal scale, so it may share a material once its GLB
                    # baseColorFactor is folded into its COLOR_0 tint (Lambert diffuse = colour x map x vertex colour).
                    for mat_key, names in glb_materials.items():
                        group = [glb_material_params[n] for n in names]
                        shared = {k: group[0][k] for k in ('alpha', 'alphaCutoff', 'doubleSided', 'normalScale', 'impostor')}
                        if any({k: g[k] for k in shared} != shared for g in group) or any(g['texture'] != group[0]['texture'] for g in group):
                            die('%s: materials %r of %s differ in texture / alpha / sidedness / normal scale' % (rel, names, mat_key))
                        if group[0]['texture'] != mat_key:
                            shared['texture'] = group[0]['texture']  # e.g. sessile-oak-branch samples the sessile-oak-bark maps
                        entry = materials.setdefault(mat_key, dict(shared, glbMaterials=[]))
                        if {k: entry.get(k) for k in shared} != shared:
                            die('%s: %s parameters differ between files' % (rel, mat_key))
                        for n in names:
                            if n not in entry['glbMaterials']:
                                entry['glbMaterials'].append(n)
                    tri = {'Trunk': sum(len(p['idx']) for p in prims if p['node'] == 'Trunk') // 3,
                           'Crown': sum(len(p['idx']) for p in prims if p['node'] == 'Crown') // 3}
                    tri['Total'] = tri['Trunk'] + tri['Crown']
                    if tri != entries[rel]['triangles']:
                        die('%s triangles %r != manifest %r' % (rel, tri, entries[rel]['triangles']))
                    impostor = any(p['impostor'] for p in prims)
                    if impostor != (form is not None and slot == spec.get('impostorLod')):
                        die('%s: impostor primitives %s in LOD slot %d' % (rel, 'present' if impostor else 'missing', slot))
                    crown_y = [y for p in prims if p['node'] == 'Crown' for y in p['pos'][1::3]]
                    trunk_y = [y for p in prims if p['node'] == 'Trunk' for y in p['pos'][1::3]]
                    crown_r = max(math.hypot(p['pos'][i], p['pos'][i + 2]) for p in prims if p['node'] == 'Crown' for i in range(0, len(p['pos']), 3))
                    lo, hi = crown_top
                    # Sanity envelope only (a gross mismatch means the wrong file or orientation): crown top near the
                    # reference height, stem foot at or just below the ground origin.
                    if not (lo <= max(crown_y) <= hi and -0.5 <= min(trunk_y) <= 0.0):
                        die('%s envelope out of range: crown y max %.3f trunk y min %.3f' % (rel, max(crown_y), min(trunk_y)))
                    if workshop_of(sp) == 'oak':
                        # Oak Pass 3: the crown spans exactly crown base -> height with its maximum radius equal to the crown radius,
                        # and the trunk is buried 5 cm (the reference dimensions are the geometry's own).
                        got = (min(crown_y), max(crown_y), crown_r, min(trunk_y))
                        want = (reference['crownBaseM'], reference['heightM'], reference['crownRadiusM'], -OAK_TRUNK_BURIAL_M)
                        if any(abs(g - w) > OAK_ENVELOPE_TOLERANCE_M for g, w in zip(got, want)):
                            die('%s geometry envelope %r differs from the reference %r' % (rel, got, want))
                    beech_measured = None
                    if workshop_of(sp) == 'beech':
                        # Beech Pass 4 R6: the reference dimensions are MEASURED here on the parsed geometry and must equal the
                        # pinned BEECH_FORMS reference exactly; the workshop manifest's own measurements must agree with them.
                        beech_measured, beech_leaf = measure_beech_form(rel, prims)
                        if beech_measured != reference:
                            die('%s measured reference %r differs from the pinned %r' % (rel, beech_measured, reference))
                        workshop_measured = facts['beech']['workshopMeasured'][form]
                        for k, (mk, tol) in BEECH_MEASURE_CHECKS.items():
                            if abs(beech_measured[k] - workshop_measured[mk]) > tol:
                                die('%s measured %s %.4f differs from the manifest %s %.4f by more than %.4f m' % (
                                    rel, k, beech_measured[k], mk, workshop_measured[mk], tol))
                    merged = merge_primitives(rel, prims)
                    encoded = []
                    for p in merged:
                        vc = len(p['pos']) // 3
                        qpos, plo, phi = pa.quantise(p['pos'], 3)
                        quv, ulo, uhi = pa.quantise(p['uv'], 2)
                        qcol, clo, chi = pa.quantise(p['col'], 3)
                        enc = {
                            'node': p['node'], 'texture': p['texture'], 'material': p['material'], 'alpha': p['alpha'],
                            'alphaCutoff': p['alphaCutoff'], 'doubleSided': p['doubleSided'], 'normalScale': p['normalScale'],
                            'vertexCount': vc, 'indexCount': len(p['idx']),
                            'position': blob.add('u16', qpos), 'positionMin': plo, 'positionMax': phi,
                            'normal': blob.add('i8', pa.pack_normals(p['nrm'])),
                            'uv': blob.add('u16', quv), 'uvMin': ulo, 'uvMax': uhi,
                            'color': blob.add('u16', qcol), 'colorMin': clo, 'colorMax': chi,
                            'index': blob.add('u16', pa.pack_indices(p['idx'], vc)),
                        }
                        if p['impostor']:
                            enc['impostor'] = True
                        encoded.append(enc)
                    envelope = {'crownYMin': round(min(crown_y), 4), 'crownYMax': round(max(crown_y), 4),
                                'crownGeometryMaxRadius': round(crown_r, 4), 'trunkYMin': round(min(trunk_y), 4)}
                    if beech_measured is not None:
                        # Crown reach toward glTF +X and -X (the R6 forms have no preferred side), the measured reference and the
                        # leaf-centre extent it was measured from.
                        envelope['crownReachPlusXM'] = round(max(x for p in prims if p['node'] == 'Crown' for x in p['pos'][0::3]), 4)
                        envelope['crownReachMinusXM'] = round(-min(x for p in prims if p['node'] == 'Crown' for x in p['pos'][0::3]), 4)
                        envelope['measuredReference'] = dict(beech_measured)
                        envelope.update(beech_leaf)
                    parsed[rel] = {'tri': tri, 'encoded': encoded, 'vertices': sum(len(p['pos']) // 3 for p in prims), 'impostor': impostor,
                                   'primitives': ['%s/%s->%s' % (p['node'], '+'.join(p['glbMaterials']), p['material']) for p in merged],
                                   'envelope': envelope}
                info = parsed[rel]
                key = '%s:%s:%d' % (sp, variant, slot)
                models[key] = {'kind': 'living-tree', 'speciesId': sp, 'variant': variant, 'lod': slot, 'source': rel,
                               'sourceSha256': glb_pin(sp, rel), 'reference': dict(reference),
                               'triangles': info['tri']['Total'], 'primitives': info['encoded']}
                stat = {'key': key, 'source': rel, 'sha256': glb_pin(sp, rel), 'bytes': len(files[rel]), 'triangles': info['tri'],
                        'vertices': info['vertices'], 'primitives': info['primitives'], 'measuredEnvelopeM': info['envelope']}
                if form:
                    models[key]['growthForm'] = form
                    stat['growthForm'] = form
                    if info['impostor']:
                        models[key]['impostor'] = True
                        stat['impostor'] = True
                model_stats.append(stat)
    textures = {}
    tex_stats = []
    for sp, spec in SPECIES.items():
        if sp in carries:
            textures.update(carries[sp]['textures'])
            tex_stats.extend(carries[sp]['provTextures'])
            continue
        files = inputs[workshop_of(sp)]
        for key, (f, role, img_name) in sorted(spec['textures'].items()):
            raw = files[f]
            h = texture_pin(f, sp)
            shared = h == PINE_SHARED_SHA256
            if raw[:2] == b'\xff\xd8':  # JPEG (a beech texture "file" is an embedded GLB image without an extension)
                w, ht, ch = jpeg_info(raw)
                mime, mean = 'image/jpeg', None  # no stdlib JPEG decoder: the runtime guards a null meanHex
            else:
                png_info(raw)
                pw, ph, ch, px = pa.png_decode(raw)
                w, ht = pw, ph
                mime, mean = 'image/png', pa.mean_hex(pw, ph, ch, px)
            meta = {'width': w, 'height': ht, 'channels': ch, 'colorSpace': 'linear' if role == 'normal' else 'srgb',
                    'meanHex': mean, 'role': role, 'sha256': h, 'mime': mime}
            if shared:
                meta['sharedWith'] = PINE_SHARED_TEXTURE
            textures[key] = {'meta': meta, 'uri': None if shared else 'data:%s;base64,%s' % (mime, base64.b64encode(raw).decode('ascii'))}
            tex_stats.append({'key': key, 'file': f, 'sha256': h, 'bytes': len(raw), 'size': '%dx%d' % (w, ht), 'channels': ch,
                              'role': role, 'mime': mime, 'glbImage': img_name, 'embedded': not shared,
                              'sharedWith': PINE_SHARED_TEXTURE if shared else None,
                              'byteIdenticalToGlbImageIn': len(glb_images_match.get(img_name, ()))})
    sitka = SPECIES['sitka-spruce']
    oak = SPECIES['sessile-oak']
    beech = SPECIES['beech']
    files_pins = {}
    for pins in GLB_PINS.values():
        files_pins.update(pins)
    meta = {
        'format': 'ccf-view25d-trees/2',
        'source': {'workshop': 'Realistic-Tree-Pilot-20261202', 'beechWorkshop': BEECH_WORKSHOP, 'oakWorkshop': OAK_WORKSHOP,
                   'files': {k: v for k, v in sorted(files_pins.items())}},
        'species': sorted(SPECIES),
        'materials': {k: v for k, v in sorted(materials.items())},
        # Sitka spruce Pass 5: the art variant -> growth form map, per-form references and the edge form's open side (display
        # orientation rule in geometry.js). Presentation data only.
        'sitka': {
            'pass': 5,
            'formOfVariant': {v: f['form'] for v, f in sitka['forms'].items()},
            'forms': {f['form']: {'variant': v, 'reference': dict(f['reference']), 'designCrownRadiusM': f['designCrownRadiusM'],
                                  'visibleCrownRadiusMaster': dict(f['visibleCrownRadiusMaster'])} for v, f in sitka['forms'].items()},
            'edgeOpenSide': sitka['edgeOpenSide'],
        },
        # Sessile oak Pass 3: variant key -> growth form (the three art variants draw the interior form; 'open' is the open-grown /
        # edge form chosen by the stand view's exposed-boundary rule) and the EXACT workshop reference per form. LOD0 only, no
        # impostor. Presentation only.
        'oak': {
            'pass': oak['pass'],
            'formOfVariant': {v: f['form'] for v, f in oak['forms'].items()},
            'forms': {form: {'variant': f['variant'], 'reference': dict(f['reference']), 'seed': f['seed']} for form, f in OAK_FORMS.items()},
            'trunkBurialM': OAK_TRUNK_BURIAL_M,
        },
        # European beech Pass 4 R6: variant key -> growth form (the three art variants draw the woodland / interior form; 'open' is
        # the exposed open-grown form chosen by the stand view's exposed-boundary rule, as for oak) and the reference MEASURED on
        # each form's geometry. One full-quality tier, no impostor. Presentation only.
        'beech': {
            'pass': beech['pass'],
            'revision': beech['revision'],
            'formOfVariant': {v: f['form'] for v, f in beech['forms'].items()},
            'forms': {form: {'variant': f['variant'], 'reference': dict(f['reference'])} for form, f in sorted(BEECH_FORMS.items())},
        },
        # The LOD tiers shipped for every species: LOD0 only (SHIPPED_LODS; lod0_only()).
        'treeLods': list(SHIPPED_LODS),
        'views': blob.views,
        'models': models,
    }
    stats = {'models': model_stats, 'textures': tex_stats, 'blobBytes': len(blob.data), 'dedupHits': blob.dedup_hits,
             'dedupBytesSaved': blob.dedup_bytes}
    return meta, bytes(blob.data), textures, stats


def lod0_only(meta, blob_bytes, textures, stats):
    """Keeps only the SHIPPED_LODS (LOD0) models of the built block: drops every LOD1 / LOD2 model a rebuilt Sitka input carried and
    its provenance record, the runtime materials no kept primitive uses (the Sitka impostor materials) and the textures no kept
    material or primitive samples (their atlases), then re-encodes the blob canonically: the kept models in sorted key order, each
    primitive's views in VIEW_ATTRS order, identical bytes stored once. Returns (meta, blob_bytes, textures, stats)."""
    models = {k: m for k, m in meta['models'].items() if m['lod'] in SHIPPED_LODS}
    used_tex = set()
    used_mat = set()
    for m in models.values():
        for p in m['primitives']:
            used_mat.add(p['material'])
            used_tex.add(p['texture'])
    materials = {k: v for k, v in meta['materials'].items() if k in used_mat}
    for k, v in materials.items():
        t = v.get('texture', k)
        used_tex.update((t, t + '-normal'))
    textures = {k: v for k, v in textures.items() if k in used_tex}
    old_views = meta['views']
    blob = pa.Blob()
    new_models = {}
    for k in sorted(models):
        m = json.loads(json.dumps(models[k]))
        for p in m['primitives']:
            for a in VIEW_ATTRS:
                if isinstance(p.get(a), int):
                    kind, off, ln = old_views[p[a]]
                    p[a] = blob.add(kind, bytes(blob_bytes[off:off + ln]))
        new_models[k] = m
    out = dict(meta)
    out['models'] = new_models
    out['materials'] = {k: materials[k] for k in sorted(materials)}
    out['views'] = blob.views
    kept_keys = set(new_models)
    out_stats = dict(stats)
    out_stats['models'] = [m for m in stats['models'] if m['key'] in kept_keys]
    out_stats['textures'] = [t for t in stats['textures'] if t['key'] in textures]
    out_stats['blobBytes'] = len(blob.data)
    out_stats['dedupHits'] = blob.dedup_hits
    out_stats['dedupBytesSaved'] = blob.dedup_bytes
    # What is left out, from the species spec (the same whether a species was carried or rebuilt): every LOD1 / LOD2 model key,
    # and the impostor-role textures with their same-named runtime materials.
    dropped_models = sorted('%s:%s:%d' % (sp, v, lod) for sp, spec in SPECIES.items() for v in species_variants(spec)
                            for lod in spec['lodFiles'] if lod not in SHIPPED_LODS)
    dropped_tex = sorted(k for spec in SPECIES.values() for k, (f, role, img) in spec['textures'].items() if role == 'impostor')
    if any(k not in dropped_models for k in meta['models'] if k not in kept_keys) or any(m['lod'] not in SHIPPED_LODS for m in new_models.values()):
        die('LOD0-only pass left a model outside SHIPPED_LODS or dropped an unexpected model')
    if any(k in materials or k in textures for k in dropped_tex) or any(k not in dropped_tex for k in meta['materials'] if k not in materials):
        die('LOD0-only pass kept an impostor material / texture or dropped an unexpected material')
    out_stats['droppedModels'] = dropped_models
    out_stats['droppedMaterials'] = dropped_tex
    out_stats['droppedTextures'] = dropped_tex
    return out, bytes(blob.data), textures, out_stats


def species_digests(meta, blob_bytes, textures, stats):
    return {sp: content_digest(sp, meta['models'], meta['materials'], meta['views'], blob_bytes, textures, stats['models'], stats['textures'])
            for sp in SPECIES}


def render_block(meta, blob_bytes, textures):
    n_glb = sum(len(p) for p in GLB_PINS.values())
    lines = [BEGIN_MARK + ' (view25d/assets/pack-trees.py; regenerate, never edit by hand) ==== //',
             '// Offline conversion of the realistic Sitka spruce Pass 5 (interior / edge / open-grown), sessile oak Pass 3 (interior /',
             '// open-grown) and European beech Pass 4 R6 (woodland / open-grown) stand trees: ONE full-quality model (tier 0) per growth',
             '// form, drawn at every zoom (no LOD1 / LOD2, no impostor). %d pinned GLBs, %d embedded textures, each pinned by SHA-256.' % (
                 n_glb, sum(1 for t in textures.values() if t['uri'])),
             '// Replaces the V2 living-tree models of these species in place (same keys <species>:<variant>:0; oak and beech add',
             '// <species>:open:0).',
             '// Vertex data: positions/uvs/COLOR_0 uint16 quantised against per-primitive min/max, normals int8, indices uint16.',
             'const TREES_PAYLOAD_META = ' + json.dumps(meta, separators=(',', ':'), sort_keys=True) + ';']
    b64 = base64.b64encode(blob_bytes).decode('ascii')
    lines.append('const TREES_PAYLOAD_BLOB_BASE64 = [')
    for i in range(0, len(b64), 4096):
        lines.append("  '" + b64[i:i + 4096] + "',")
    lines.append("].join('');")
    lines.append('const TREES_PAYLOAD_TEXTURES = {')
    for key in sorted(textures):
        t = textures[key]
        head = '  ' + json.dumps(key) + ': { meta: ' + json.dumps(t['meta'], separators=(',', ':'), sort_keys=True)
        if t['uri'] is None:
            # Byte-identical to a PINE block texture: shared, never embedded twice (the runtime uses the pine texture).
            lines.append(head + ', uri: null },')
            continue
        lines.append(head + ', uri: [')
        for i in range(0, len(t['uri']), 4096):
            lines.append("    '" + t['uri'][i:i + 4096] + "',")
        lines.append("  ].join('') },")
    lines.append('};')
    lines.append(END_MARK)
    return '\n'.join(lines) + '\n'


PINE_END_MARK = '// ==== END GENERATED PINE PAYLOAD ==== //'


def splice(text, block):
    start = text.find(BEGIN_MARK)
    if start < 0:
        # First run: insert right after the PINE block (the tree blocks stay together; the workshop DEADWOOD / REGEN blocks
        # keep their place, REGEN last). Nothing references the TREES constants at module evaluation time.
        at = text.find(PINE_END_MARK)
        if at < 0:
            die('no PINE block in geometry.js')
        at = text.index('\n', at) + 1
        return text[:at] + '\n' + block + text[at:]
    end = text.find(END_MARK, start)
    if end < 0:
        die('BEGIN marker without END marker in geometry.js')
    end += len(END_MARK)
    if text[end:end + 1] == '\n':
        end += 1
    return text[:start] + block + text[end:]


def block_text(text, name):
    """One generated block exactly as its packer hashes it: from its BEGIN line through its END line and newline."""
    begin = text.find('// ==== BEGIN GENERATED %s PAYLOAD' % name)
    end_mark = '// ==== END GENERATED %s PAYLOAD ==== //' % name
    end = text.find(end_mark, begin) if begin >= 0 else -1
    if begin < 0 or end < 0:
        return None
    return text[begin:end + len(end_mark) + 1]


def check_other_blocks(text):
    """Every non-TREES generated block still matches the SHA-256 / size pinned in its own provenance file (byte-identical), and
    the blocks keep their order (REGEN last)."""
    results = []
    for name, prov_file in OTHER_BLOCKS:
        prov = json.loads(open(os.path.join(HERE, prov_file), 'rb').read())
        block = block_text(text, name)
        raw = block.encode('utf-8') if block is not None else b''
        good = block is not None and pa.sha256(raw) == prov['output']['generatedBlockSha256'] and len(raw) == prov['output']['generatedBlockBytes']
        results.append((name, prov_file, good, pa.sha256(raw), len(raw)))
    order = [text.find('// ==== BEGIN GENERATED %s PAYLOAD' % n) for n in ('ASSET', 'GROUND', 'PINE', 'TREES', 'HEDGEROW', 'HEDGEBANK', 'DEADWOOD', 'REGEN')]
    ordered = all(a >= 0 for a in order) and order == sorted(order) and text.endswith('// ==== END GENERATED REGEN PAYLOAD ==== //\n')
    return results, ordered


def build_provenance(resolved, block, stats, facts, rebuilt):
    sitka = SPECIES['sitka-spruce']
    oak = SPECIES['sessile-oak']
    beech = SPECIES['beech']
    statuses = {'sitka-spruce': facts['pilot']['status'], 'beech': facts['beech']['approval']['status'], 'sessile-oak': OAK_INTEGRATION['status']}
    model_by_source = {m['source']: m for m in stats['models']}

    def file_record(rel):
        m = model_by_source[rel]
        return {'file': rel, 'sha256': m['sha256'], 'bytes': m['bytes'], 'triangles': m['triangles']}

    def sitka_files(f):  # Sitka Pass 5 form file record (shipped LOD0 only; LOD1 / LOD2 verified when rebuilt)
        out = {'lod0': file_record(model_file(sitka, f['stem'], 0))}
        out['notShipped'] = {'lod%d' % lod: {'file': model_file(sitka, f['stem'], lod), 'sha256': GLB_SHA256[model_file(sitka, f['stem'], lod)]}
                             for lod in (1, 2)}
        return out

    glb_pins = {}
    tex_pins = {}
    for w in ('pilot', 'beech', 'oak'):
        glb_pins.update(GLB_PINS[w])
        tex_pins.update(TEXTURE_PINS[w])
    return {
        'generator': 'view25d/assets/pack-trees.py',
        'python': sys.version.split()[0],
        'zlib': zlib.ZLIB_VERSION,
        'manifestAtGeneration': {'status': statuses, 'rebuiltSpecies': sorted(rebuilt),
                                 'sha256': {'sitka-spruce': MANIFEST_SHA256 if 'sitka-spruce' in rebuilt else None,
                                            'beech': BEECH_MANIFEST_SHA256 if 'beech' in rebuilt else None,
                                            'sessile-oak': OAK_MANIFEST_SHA256 if 'sessile-oak' in rebuilt else None},
                                 'location': resolved.get(MANIFEST)},
        # Inputs read from an archived copy because the canonical workshop path no longer holds the pinned bytes.
        'inputsFromArchivedCopies': {rel: loc for rel, loc in sorted(resolved.items()) if loc != rel},
        'command': 'python3 -I -B Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-trees.py '
                   '[--oak-workshop <Sessile-Oak-Pass3-Workshop>] [--beech-workshop <European-Beech-Pass4-20261212>] '
                   '[--workshop <Realistic-Tree-Pilot-20261202>]',
        'source': {
            'workshop': 'Realistic-Tree-Pilot-20261202 (owner asset workshop; exports/ + textures/sitka/): Sitka spruce Pass 5',
            'workshopRoot': 'passed as --workshop (read only, never written). Optional: without it the Sitka portion of the TREES block '
                            'is carried over byte-for-byte from the committed geometry.js under CARRY_SHA256[sitka-spruce]',
            'beechWorkshop': 'CCF-Asset-Workshop/' + BEECH_WORKSHOP + ' (owner asset workshop; exports/ only: the two R6 GLBs and '
                             'asset-manifest.json): European beech Pass 4 R6, woodland and exposed open-grown forms',
            'beechWorkshopRoot': 'passed as --beech-workshop (read only, never written). Optional: without it the beech portion is '
                                 'carried over under CARRY_SHA256[beech]',
            'oakWorkshop': OAK_WORKSHOP + ' (owner asset workshop; exports/glb/*-lod0.glb + exports/textures/): sessile oak Pass 3, LOD0 '
                           'of the interior and open-grown forms',
            'oakWorkshopRoot': 'passed as --oak-workshop (read only, never written). Optional: without it the oak portion is carried '
                               'over under CARRY_SHA256[sessile-oak]',
            'carrySha256': dict(CARRY_SHA256),
            # Pins of every workshop in one map each (paths are relative to their own workshop root).
            'glbSha256': {k: v for k, v in sorted(glb_pins.items())},
            'textureSha256': {k: v for k, v in sorted(tex_pins.items())},
            'manifestSha256': MANIFEST_SHA256,
            'beechManifestSha256': BEECH_MANIFEST_SHA256,
            'oakManifestSha256': OAK_MANIFEST_SHA256,
            'inputFallbacks': {k: list(v) for k, v in sorted(INPUT_FALLBACKS.items())},
            'referenceDimensions': {sp: {f['form']: dict(f['reference']) for f in spec['forms'].values()} for sp, spec in SPECIES.items()},
            'referenceNote': 'Sitka Pass 5: per growth form, the design heightM / dbhM / crownBaseM (manifest sitkaPass5.growthForms) '
                             'with the MEASURED visible crown radius (master p95) as crownRadiusM. Oak Pass 3: EXACTLY the workshop '
                             'manifest forms.<form>.referenceDimensionsM (the crown geometry spans crown base -> height and reaches the '
                             'crown radius; checked on the parsed geometry). Beech Pass 4 R6: per form, heightM / dbhM / crownBaseM / '
                             'crownRadiusM MEASURED by this packer on the parsed geometry (europeanBeechPass4.referenceMethod). The trunk / '
                             'crown scaling formula '
                             '(tree-manifest.js treeTransforms) applies unchanged with the engine heightM / dbhCm / crownBaseM / radiusM. '
                             'Art calibration only, not engine data.',
            'statusNote': 'Sitka spruce Pass 5 is OWNER APPROVED + LOCKED (manifest sitkaPass5.approval.locked, 2026-12-10). European beech '
                          'Pass 4 R6 (woodland + open-grown) is OWNER APPROVED + LOCKED in its own workshop manifest (approval.locked, '
                          '2026-12-13; europeanBeechPass4.approval). Sessile oak Pass 3 was integrated at the coordinator\'s request on 2026-12-12 (sessileOakPass3.integration); '
                          'its workshop manifest reads \'WORKSHOP CANDIDATE - awaiting owner visual approval; not integrated\' and no '
                          'owner visual approval is recorded. It supersedes the owner-locked oak Pass 2 R2.',
            'licenceNote': 'Sitka: Realistic-Tree-Pilot reports/PROVENANCE-AND-LICENCES.md (geometry and foliage atlas original, procedural '
                           'Blender; bark is the deepened Poly Haven CC0 pine-bark stand-in by owner ruling). Oak Pass 3: the oak workshop '
                           'reports/PROVENANCE-AND-LICENCES.md (own Blender Python growth + leaf-spray scripts; bark from ambientCG Bark '
                           '001, CC0, regraded). Beech Pass 4 R6: the beech workshop manifest inputs (own Blender Python growth / spray '
                           'scripts; leaf surface from ambientCG LeafSet005, CC0 1.0, redrawn as beech outlines; bark from Poly Haven '
                           'chinese_hackberry_bark, CC0 1.0, regraded; neither source is a beech scan). '
                           'Publication/licensing acceptance is a separate owner gate.',
        },
        'variantMapping': {sp: {v: variant_spec(spec, v)[0] for v in species_variants(spec)} for sp, spec in SPECIES.items()},
        'lodSlots': {sp: {str(k): 'lod%d' % spec['lodFiles'][k] for k in SHIPPED_LODS} for sp, spec in SPECIES.items()},
        'closeUpOnly': {
            'task': 'inspect-cleanup-and-closeup-trees-only (2026-12-11); single-tier standard (Roadmap v1.58)',
            'rule': 'Every stand tree is drawn with its LOD0 model at every zoom; the stand view has no LOD switching. The Sitka LOD1 / '
                    'LOD2 GLBs are still read and verified against their pins when their workshop is supplied, but are NOT shipped: '
                    'their models and the Sitka Pass 5 LOD2 impostor materials / atlases are left out of the block (pack-trees.py '
                    'lod0_only()). Oak Pass 3 ships LOD0 of each form and never reads its LOD1 / LOD2 / master GLBs. Beech Pass 4 R6 has '
                    'no LOD tiers at all: each form is one full-detail GLB (tier 0).',
            'droppedModels': stats['droppedModels'],
            'droppedMaterials': stats['droppedMaterials'],
            'droppedTextures': stats['droppedTextures'],
            'performanceNote': 'the previous LOD policy capped LOD0 at 48 trees because all-LOD0 frames were the slowest measured '
                               '(43-52 ms on an Intel UHD 630, R2 fixtures); close-up-only is the owner\'s choice and its frame cost is '
                               'not re-measured by this packer.',
        },
        'europeanBeechPass4': {
            'workshop': BEECH_WORKSHOP,
            'asset': BEECH_ASSET,
            'revision': BEECH_REVISION,
            'status': facts['beech']['approval']['status'],
            # The workshop manifest's own approval record (approval.locked is the owner lock of R6).
            'approval': dict(facts['beech']['approval']),
            'formOfVariant': {v: f['form'] for v, f in beech['forms'].items()},
            'formRule': 'The three art variants mature / dominant / suppressed (display hash) all draw the woodland (interior) form; the '
                        'model key beech:open:0 is the exposed open-grown form. The stand view draws a living beech with the open-grown '
                        'form when the nearest EXPOSED boundary of its rack is within max(OAK_OPEN_EDGE_MIN_M, engine crownRadiusM) '
                        '(geometry.js oakGrowthFormAt / rackExposedEdges, the same rule as oak): interior trees, trees beside a boundary '
                        'shared with an adjoining shown rack and internal rack boundaries keep the woodland form. The countryside '
                        'hedgerow beeches draw the woodland form: the open-grown crown exceeds the surround clearance envelope even more '
                        'than the woodland crown does (surround.js unchanged). Presentation only: engine heightM / dbhCm / crownBaseM / '
                        'radiusM scale both forms and nothing flows back to the engine.',
            'forms': {form: {
                'variant': f['variant'],
                'label': f['label'],
                'file': file_record(f['file']),
                'reference': dict(f['reference']),
                'workshopMeasured': dict(facts['beech']['workshopMeasured'][form]),
            } for form, f in sorted(BEECH_FORMS.items())},
            'referenceMethod': 'measured by pack-trees.py on the parsed GLB geometry (measure_beech_form), metres rounded to 1 mm: heightM '
                               '= highest Crown vertex; crownBaseM = 2nd percentile of the Beech_Leaf triangle-centre heights; '
                               'crownRadiusM = 95th percentile of the Beech_Leaf triangle-centre distances from the stem axis; dbhM = '
                               'area-equivalent diameter of the Trunk cross-section at 1.3 m. Checked against the workshop manifest '
                               'export.measured height_m / crown_base_p02_m / foliage_radius_p95_m (0.5 mm) and dbh_design_m (5 mm).',
            'workshopMeasured': json.loads(json.dumps(facts['beech']['workshopMeasured'])),
            'glbImages': json.loads(json.dumps(facts['beech']['images'])),
            'sharedTextures': 'both GLBs embed the same six 2048 images byte for byte (glbImages). The four Lambert maps (bark base '
                              'colour, bark normal, leaf base colour, leaf normal) are embedded ONCE (beech-bark, beech-bark-normal, '
                              'beech-foliage, beech-foliage-normal) and shared by both forms and every beech instance through the two '
                              'runtime materials beech-bark and beech-foliage; the two metallic-roughness maps are verified only.',
            'notEmbeddedImages': list(BEECH_NOT_EMBEDDED_IMAGES),
            'tier': 'one full-quality tier (tier 0) per form, drawn at every zoom level; no LOD1 / LOD2 exists',
            'materials': 'Beech_Bark (OPAQUE, normal scale 1.0, trunk + crown branches) -> beech-bark; Beech_Leaf (MASK cutoff 0.45, '
                         'double-sided) -> beech-foliage, cut out at ASSET_FOLIAGE_ALPHA_TEST 0.45 like every TREES cut-out, with the leaf '
                         'normal map beech-foliage-normal at the GLB normal scale 1.0. The authored GLB vertex normals and COLOR_0 tint '
                         '(the R6 overcast grade) are kept; no lighting change.',
            'hedgerow': 'Countryside hedgerow beeches (beech-01 / -02 / -03) draw the woodland form. Its crown is wider than the hedgerow '
                        'beech clearance envelope of the countryside surround module (crownEnvelopeM 4.98-5.22 m at refHeightM 23 m), so '
                        'the hedgerow layer narrows only the beech crown horizontally to that envelope (HEDGEROW_MODEL_MAP '
                        'crownEnvelopeRatio and hedgerowCrownFitXZ in geometry.js, measured on the decoded model).',
            'supersedes': 'European beech Pass 3 (single woodland model, exports/glb/beech_interior.glb, owner approved 2026-12-12)',
        },
        'sessileOakPass3': {
            'workshopVersion': facts['oak']['version'],
            'workshopStatus': facts['oak']['workshopStatus'],
            'status': OAK_INTEGRATION['status'],
            'integration': dict(OAK_INTEGRATION),
            'formOfVariant': {v: f['form'] for v, f in oak['forms'].items()},
            'formRule': 'The three art variants mature / dominant / suppressed (display hash) all draw the interior / woodland-grown form; '
                        'the model key sessile-oak:open:0 is the open-grown / edge form. The stand view draws a living oak with the open '
                        'form when the nearest EXPOSED boundary of its rack is within max(OAK_OPEN_EDGE_MIN_M, engine crownRadiusM) '
                        '(geometry.js oakGrowthFormAt / rackExposedEdges): a boundary shared with an adjoining shown rack lies inside '
                        'continuous woodland, so oaks beside it keep the interior form. The countryside hedgerow oaks keep the interior '
                        'form: the surround clearance envelope (surround.js, another lane) fits it and not the open form. Presentation '
                        'only: engine heightM / dbhCm / crownBaseM / radiusM scale every form and nothing flows back to the engine.',
            'forms': {form: {
                'variant': f['variant'],
                'label': f['label'],
                'file': file_record(f['stem'] + '-lod0.glb'),
                'reference': dict(f['reference']),
                'seed': f['seed'],
            } for form, f in OAK_FORMS.items()},
            'triangleBudget': list(OAK_TRIANGLE_BUDGET),
            'trunkBurialM': OAK_TRUNK_BURIAL_M,
            'referenceSource': 'oak manifest forms.<form>.referenceDimensionsM, equal to every LOD0 entry\'s reference fields and '
                               'measuredAfterReimportM (crownZMin = crown base, crownZMax = height, crownRadiusMax = crown radius, trunkZMin '
                               '= -0.05); the parsed geometry is checked against them within %.3f m' % OAK_ENVELOPE_TOLERANCE_M,
            'notPacked': list(OAK_NOT_PACKED),
            'materials': 'M_OakBark_1k (trunk, OPAQUE, normal scale 1.0) -> sessile-oak-bark; M_OakBranch_1k (crown limbs, OPAQUE, 1.0) -> '
                         'sessile-oak-branch, on the same sessile-oak-bark maps; M_OakFoliage_1k (MASK cutoff 0.45, double-sided) -> '
                         'sessile-oak-foliage with the leaf atlas normal map sessile-oak-foliage-normal at the GLB normal scale 1.0',
            'sharedTextures': 'the four 1024 textures (bark albedo, bark normal, leaf atlas, leaf atlas normal) are embedded ONCE and shared '
                              'by both forms and every oak instance; every oak GLB embeds them byte-identically (checked)',
            'supersedes': 'sessile oak Pass 2 R2 (interior / open-grown, owner-locked 2026-12-10; its LOD0 models, textures and the '
                          'Realistic-Tree-Pilot oak pins are no longer packed)',
        },
        'sitkaPass5': {
            'status': facts['pilot']['status'],
            'approval': dict(facts['pilot']['approval']),
            'formOfVariant': {v: f['form'] for v, f in sitka['forms'].items()},
            'formMappingRule': 'Deterministic art-variant mapping (presentation only, no forestry class): the stand view picks the art '
                               'variant mature / dominant / suppressed from the stable display hash of the tree ID, exactly as for the '
                               'other species, and the variant selects the growth-form model: mature -> interior, dominant -> edge, '
                               'suppressed -> open. Engine heightM / dbhCm / crownBaseM / radiusM still scale every form.',
            'forms': {f['form']: {
                'variant': v,
                'files': sitka_files(f),
                'reference': dict(f['reference']),
                'designCrownRadiusM': f['designCrownRadiusM'],
                'visibleCrownRadiusMaster': dict(f['visibleCrownRadiusMaster']),
            } for v, f in sitka['forms'].items()},
            'edgeOrientation': 'The edge form\'s open (light) side is glTF +X. The stand view yaws every edge-form tree so +X points out of '
                               'its rack, along the outward normal of the nearest rack boundary edge (toward open ground, the neighbouring '
                               'rack or the extraction rack between racks), plus a subtle deterministic per-tree yaw variation from the '
                               'display hash (SITKA_EDGE_YAW_JITTER_RAD in geometry.js). Interior and open-grown forms keep the display-hash '
                               'yaw (no preferred facing).',
            'impostor': 'not shipped (close-up LOD0 only): the workshop 120-triangle LOD2 impostor, its sitka-spruce-impostor-<form> '
                        'materials and atlases are verified against their pins only',
        },
        'output': {
            'file': 'Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js (generated TREES block only)',
            'generatedBlockBytes': len(block.encode('utf-8')),
            'generatedBlockSha256': pa.sha256(block.encode('utf-8')),
            'binaryBlobBytes': stats['blobBytes'],
            'embeddedTextureBytes': sum(t['bytes'] for t in stats['textures'] if t['embedded']),
            'sharedTextureBytesNotEmbedded': sum(t['bytes'] for t in stats['textures'] if not t['embedded']),
            'dedupHits': stats['dedupHits'], 'dedupBytesSaved': stats['dedupBytesSaved'],
        },
        'materialMapping': {
            'bark': 'Beech Pass 4 R6: ONE MeshLambertMaterial beech-bark shared by the trunk and the crown branches of both forms: map=beech-bark (sRGB '
                    'JPEG), normalMap=beech-bark-normal (OpenGL), GLB normal scale 1.0, vertexColors. Oak Pass 3: sessile-oak-bark (trunk) '
                    'and sessile-oak-branch (crown limbs), both on the sessile-oak-bark maps at GLB normal scale 1.0. Sitka: two bark '
                    'materials sampling the same maps (sitka-spruce-bark map + the Scots pine lower-bark normal, shared): '
                    'sitka-spruce-bark (trunk stem, GLB normal scale 3.2) and sitka-spruce-branch (crown branch tubes + dead stubs, '
                    'GLB normal scale 2.0). Each GLB baseColorFactor (Sitka branch 0.62, deadwood 0.55) is folded into that '
                    'primitive\'s COLOR_0 tint offline (identical Lambert result), and primitives of the same node + material are '
                    'merged, to keep draw calls within budget',
            'foliage': 'one MeshLambertMaterial per species: map=<species>-foliage (sRGB PNG, alpha cut-out alphaTest 0.45; the GLB MASK '
                       'cutoff is 0.45 for Sitka, oak and beech), DoubleSide, vertexColors (COLOR_0 per-card tint); '
                       'oak and beech also sample their leaf atlas normal map (sessile-oak-foliage-normal / beech-foliage-normal, GLB scale '
                       '1.0); Sitka has none',
            'ignored': 'roughness/metallic factors and KHR_materials_specular (Lambert materials like the other species)',
        },
        'embeddedModels': stats['models'],
        'embeddedTextures': stats['textures'],
        'notEmbedded': {
            'masters': '*-master.glb are for offline renders, not mass instancing (beech Pass 4 R6 exports none; the oak Pass 3 masters '
                       'are never read).',
            'foliage-normal-maps': 'The Sitka sitka_foliage_normal_1k.png is not embedded (lean bundle). The oak and beech leaf atlas normal '
                                   'maps ARE embedded (sessile-oak-foliage-normal, beech-foliage-normal).',
            '2k-textures': 'Sitka / oak: the 1k set is what every shipped model references; 2k / disp / roughness maps are master-only. '
                           'Beech Pass 4 R6: its GLBs reference 2048 maps, embedded as is; the two metallic-roughness maps are not '
                           'embedded (europeanBeechPass4.notEmbeddedImages).',
            'lod1-lod2': 'every Sitka LOD1 / LOD2 model with its impostor materials and atlases (closeUpOnly); the oak Pass 3 LOD1 / LOD2 '
                         'GLBs (never read: sessileOakPass3.notPacked).',
            'workshop-sources': 'the beech and oak workshop blend / blender, sources, refs / references, comparisons, renders, reports, '
                                'scripts, work, archive and textures/ working copies (exports/ is read) are never read or packed.',
        },
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--workshop', '--exports', dest='workshop', default=None,
                    help='Realistic-Tree-Pilot workshop root (optional: without it Sitka is carried over, pinned)')
    ap.add_argument('--beech-workshop', dest='beech_workshop', default=None,
                    help='European-Beech-Pass4-20261212 root (optional: without it beech is carried over, pinned)')
    ap.add_argument('--oak-workshop', dest='oak_workshop', default=None,
                    help='Sessile-Oak-Pass3-Workshop root (optional: without it the oak is carried over, pinned)')
    ap.add_argument('--geometry', default=os.path.join(HERE, '..', 'geometry.js'))
    ap.add_argument('--check', action='store_true', help='verify geometry.js and trees-provenance.json are reproducible; write nothing')
    args = ap.parse_args()

    geometry_path = os.path.normpath(args.geometry)
    old = open(geometry_path, 'rb').read().decode('utf-8')
    prov_path = os.path.join(HERE, 'trees-provenance.json')
    committed_prov = json.loads(open(prov_path, 'rb').read())
    inputs = {'pilot': None, 'beech': None, 'oak': None}
    resolved = {}
    if args.workshop:
        inputs['pilot'], resolved = read_inputs(args.workshop)
    if args.beech_workshop:
        inputs['beech'] = read_workshop_inputs(args.beech_workshop, 'beech', BEECH_GLB_SHA256, {}, BEECH_MANIFEST,
                                               BEECH_MANIFEST_SHA256)
    if args.oak_workshop:
        inputs['oak'] = read_workshop_inputs(args.oak_workshop, 'oak', OAK_GLB_SHA256, OAK_TEXTURE_SHA256, OAK_MANIFEST, OAK_MANIFEST_SHA256)
    carried = [sp for sp in SPECIES if inputs[workshop_of(sp)] is None]
    rebuilt = [sp for sp in SPECIES if sp not in carried]
    carries = {}
    if carried:
        old_meta, old_blob, old_textures = parse_trees_block(old)
        for sp in carried:
            carries[sp] = load_carry(sp, old_meta, old_blob, old_textures, committed_prov)
    facts = committed_facts(committed_prov)
    meta, blob_bytes, textures, stats = build(inputs, carries, facts)
    meta, blob_bytes, textures, stats = lod0_only(meta, blob_bytes, textures, stats)
    digests = species_digests(meta, blob_bytes, textures, stats)
    bad = {sp: d for sp, d in digests.items() if d != CARRY_SHA256[sp]}
    if bad:
        die('species content digests differ from CARRY_SHA256: %s' % json.dumps(bad, sort_keys=True))
    block = render_block(meta, blob_bytes, textures)
    if 'const PINE_PAYLOAD_TEXTURES' not in old or '"%s": { meta: {' % PINE_SHARED_TEXTURE not in old or \
            '"sha256":"%s"' % PINE_SHARED_SHA256 not in old:
        die('geometry.js has no PINE block texture %s with sha256 %s to share' % (PINE_SHARED_TEXTURE, PINE_SHARED_SHA256))
    new = splice(old, block)
    if '\r' in new or new.startswith('﻿'):
        die('CR/BOM in output')
    provenance = build_provenance(resolved, block, stats, facts, rebuilt)
    prov_text = json.dumps(provenance, indent=2, sort_keys=True) + '\n'
    archived = [(rel, loc) for rel, loc in sorted(resolved.items()) if loc != rel]
    mode = 'rebuilt %s; carried (pinned) %s' % (','.join(rebuilt) or '-', ','.join(carried) or '-')
    if args.check:
        ok = new == old
        ignored = ('python', 'zlib', 'manifestAtGeneration', 'inputsFromArchivedCopies')
        prov_ok = all(committed_prov.get(k) == provenance[k] for k in provenance if k not in ignored) and \
            set(committed_prov) - set(ignored) == set(provenance) - set(ignored)
        for k in sorted(set(committed_prov) | set(provenance)):
            if k not in ignored and committed_prov.get(k) != provenance.get(k):
                print('provenance key differs: %s' % k)
        others, ordered = check_other_blocks(old)
        others_ok = ordered and all(r[2] for r in others)
        print('MODE %s' % mode)
        for sp in SPECIES:
            print('CHECK %-12s content digest matches CARRY_SHA256 %s: PASS' % (sp, CARRY_SHA256[sp]))
        print('CHECK geometry.js generated TREES block reproducible: %s' % ('PASS' if ok else 'FAIL'))
        print('CHECK trees-provenance.json matches (python/zlib/manifestAtGeneration/inputsFromArchivedCopies ignored): %s' % ('PASS' if prov_ok else 'FAIL'))
        for name, prov_file, good, h, n in others:
            print('CHECK %-9s block byte-identical to its pin in %-26s %s (%d bytes, sha256 %s)' % (name, prov_file, 'PASS' if good else 'FAIL', n, h))
        print('CHECK block order ASSET GROUND PINE TREES HEDGEROW HEDGEBANK DEADWOOD REGEN, REGEN last: %s' % ('PASS' if ordered else 'FAIL'))
        print('generated block sha256 %s (%d bytes)' % (provenance['output']['generatedBlockSha256'], provenance['output']['generatedBlockBytes']))
        for rel, loc in archived:
            print('input %s read from archived copy %s (pinned bytes)' % (rel, loc))
        sys.exit(0 if (ok and prov_ok and others_ok) else 1)
    with open(geometry_path, 'wb') as f:
        f.write(new.encode('utf-8'))
    with open(prov_path, 'wb') as f:
        f.write(prov_text.encode('utf-8'))
    print('MODE ' + mode)
    for rel, loc in archived:
        print('input %s read from archived copy %s (pinned bytes)' % (rel, loc))
    seen = set()
    for m in stats['models']:
        if m['source'] in seen:
            continue
        seen.add(m['source'])
        print('model %-26s %-44s tris %5d (trunk %3d) bytes %8d env %s' % (m['key'], m['source'], m['triangles']['Total'], m['triangles']['Trunk'],
                                                                          m['bytes'], json.dumps(m['measuredEnvelopeM'])))
    for t in stats['textures']:
        print('texture %-31s %s %7d bytes %s%s' % (t['key'], t['size'], t['bytes'], t['mime'], '' if t['embedded'] else ' (shared with ' + t['sharedWith'] + ')'))
    for sp in SPECIES:
        print('species %-12s content sha256 %s' % (sp, digests[sp]))
    print('blob %d bytes (dedup saved %d over %d views); generated block %d bytes sha256 %s' % (
        stats['blobBytes'], stats['dedupBytesSaved'], stats['dedupHits'], provenance['output']['generatedBlockBytes'],
        provenance['output']['generatedBlockSha256']))


if __name__ == '__main__':
    main()
