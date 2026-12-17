#!/usr/bin/env python3
"""Offline TREES converter. One tier per form at every zoom, including Stand Inspection.
Run with python3 -I -B. Each optional workshop is read only, from exports/ only.
Omitted species are carried from geometry.js under their active SHA-256 content pin.
--check verifies the payload and provenance without writing. See assets/README.md.

Defaults: --oak-workshop <WORKSHOP_ROOT>/sessile-oak-pass5-browser
          --sitka-workshop <WORKSHOP_ROOT>/sitka-spruce-pass7-browser
          --beech-workshop <WORKSHOP_ROOT>/european-beech-pass5-browser
Each species references four shared PNGs. Oak and Sitka split their stems across
Trunk and Crown. Beech holds all wood in Trunk. The locked embedded-image profiles
remain available with --oak-pass 4, --sitka-pass 6 and --beech-pass 4.
"""
import argparse
import base64
import importlib.util
import json
import math
import os
import runpy
import posixpath
import struct
import sys
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True  # importing pack-assets.py must not leave __pycache__ in the repository
_spec = importlib.util.spec_from_file_location('ccf_pack_assets', os.path.join(HERE, 'pack-assets.py'))
pa = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pa)

# Sitka spruce Pass 6 workshop (passed as --workshop / --sitka-workshop; read only): the pinned manifest, status and
# three locked full-detail GLBs (no LOD1 / LOD2, no impostors).
SITKA_WORKSHOP = 'sitka-spruce-pass6'
MANIFEST = 'exports/asset-manifest.json'
MANIFEST_SHA256 = '2a9a17c3eb096a060efd582bf41417a360ceff7b965e2b0a3596a9617d356b31'
SITKA_WORKSHOP_STATUS = 'owner approved, locked (Pass 6, 2026-12-14)'
SITKA_SPECIES_LATIN = 'Picea sitchensis'
SITKA_PASS_NUMBER = 6
SITKA_LEAF_CUTOFF = 0.45
# European beech Pass 5 workshop (its own root, passed as --beech-workshop; read only): the pinned manifest and its identity. Its
# manifest records no approval, so the owner decision is recorded here from the task packet (the workshop is never edited).
BEECH_P5_WORKSHOP = 'european-beech-pass5-browser'
BEECH_P5_WORKSHOP_PATH = '../CCF-Workshops/' + BEECH_P5_WORKSHOP  # relative to the repository root's parent; host paths never recorded
BEECH_P5_MANIFEST_SHA256 = '4c70e10fef65b160714b87feb031558d833d99d9b876d5fb5abb6cd4abd09344'
BEECH_P5_SPECIES_LATIN = 'Fagus sylvatica'
BEECH_P5_INTEGRATION = {
    'status': 'OWNER APPROVED FOR 2.5D STAND VIEW WIRING (European beech Pass 5 woodland + open-grown, single tier)',
    'date': '2026-12-14',
    'recordedBy': 'task packet view25d-beech-pass5-20261214 (the read-only workshop report still reads "Owner review candidate / '
                  'decision pending" because the workshop is never edited)',
    'scope': 'the two Pass 5 GLBs and their four shared PNG maps at tier 0 across all zoom levels; the Pass 4 R6 pair stays the '
             'explicit fallback (--beech-pass 4)',
}
# The two pass profiles this packer can build for beech: 5 (default) and the Pass 4 R6 fallback.
BEECH_PASSES = (4, 5)
BEECH_DEFAULT_PASS = 5
# European beech Pass 4 R6 workshop (FALLBACK; its own root, passed as --beech-workshop with --beech-pass 4; read only): the pinned
# manifest, its identity and the owner approval it records itself (approval.locked, 2026-12-13).
BEECH_WORKSHOP = 'European-Beech-Pass4-20261212'
BEECH_MANIFEST = 'exports/asset-manifest.json'
BEECH_MANIFEST_SHA256 = '080d4f61d38c81ff60d3d92fca106b8b803d6a766763c97d2591005d433bd072'
BEECH_ASSET = 'european-beech-pass4'
BEECH_REVISION = 'R6'
BEECH_WORKSHOP_STATUS = 'owner approved, locked (Pass 4 R6, 2026-12-13)'
# Sessile oak Pass 4 workshop (its own root, passed as --oak-workshop; read only): the pinned manifest, the two locked master
# GLBs (18,000 and 21,999 tris; exports/candidates/*-12k.glb ignored) and the owner integration ruling.
OAK_WORKSHOP = 'sessile-oak-pass4'
OAK_MANIFEST = 'exports/asset-manifest.json'
OAK_MANIFEST_SHA256 = 'd70a2c490248d1b2c33ec25ad0216a2a5e285403d808a76905cfe813e1f5a501'
OAK_MANIFEST_ASSET = 'Sessile oak (Quercus petraea) Pass 4 hero/master models'
OAK_WORKSHOP_STATUS = 'WORKSHOP CANDIDATE - awaiting owner visual sign-off; not integrated, not copied into the repository'
OAK_LEAF_CUTOFF = 0.5
OAK_INTEGRATION = {
    'status': 'OWNER APPROVED + LOCKED FOR SINGLE-TIER INTEGRATION (Pass 4 master woodland + open-grown GLBs)',
    'date': '2026-12-14',
    'recordedBy': 'task packet view25d-sitka-p6-oak-p4-20261214 (the read-only workshop manifest still reads its pre-sign-off '
                  'WORKSHOP CANDIDATE string because the workshop is never edited)',
    'ownerSignOff': 'owner approved and locked Pass 4 master GLBs + Option (a) open-grown crown stretch harmonisation (2026-12-14)',
    'scope': 'the two master GLBs (woodland 18,000 tris, open 21,999 tris) at tier 0 across all zoom levels; exports/candidates/ '
             '12k GLBs ignored',
}
ALLOWED_EXTENSIONS = {'KHR_materials_specular'}
BEGIN_MARK = '// ==== BEGIN GENERATED TREES PAYLOAD'
END_MARK = '// ==== END GENERATED TREES PAYLOAD ==== //'
VARIANTS = ('mature', 'dominant', 'suppressed')
GLB_IMAGE_PREFIX = 'glb-image:'
BEECH_IMAGE_PREFIX = GLB_IMAGE_PREFIX
# The Foundation hedgebank sidecar predates the locked Pass 2 workshop. Pin its replacement independently here.
HEDGEBANK_PASS2 = {
    'generatedBlockBytes': 4983018,
    'generatedBlockSha256': 'f6ebdc6f2014ec06dddd25367addddb222251fdeab22d401c52a5b148766ebcf',
}

# The historical hedgerow sidecar describes the retired Pass 2 trees.
HAWTHORN_SPRING = {
    'generatedBlockBytes': 6511637,
    'generatedBlockSha256': '7d9b7d1a004f5d1bc5c44055e5d831ba1ab02e80f447dd470f4c2417d75bea94',
}

# Every other generated block of geometry.js and the source of its byte pin.
OTHER_BLOCKS = (('ASSET', 'provenance.json'), ('GROUND', 'ground-provenance.json'), ('PINE', 'pine-provenance.json'),
                ('HEDGEROW', 'pack-trees.py (Spring)'), ('HEDGEBANK', 'pack-trees.py (Pass 2)'),
                ('DEADWOOD', 'deadwood-provenance.json'), ('REGEN', 'regen-provenance.json'))
# The one tier the block ships (lod0_only()).
SHIPPED_LODS = (0,)
# Per-species content pins (content_digest of one species' LOD0 portion of the TREES block: its models with every vertex / index
# buffer by kind + SHA-256 of its bytes (blob position independent), its runtime materials, textures and provenance model /
# texture records). A carried-over species must match its pin before it is used; a rebuilt species must reproduce it.
#   sitka-spruce  Pass 6 (interior / edge / open-grown, single full-quality tier) as packed by view25d-sitka-p6-oak-p4-20261214.
#   beech         the active beech pass (select_beech_pass): Pass 5 woodland + open-grown as first packed by
#                 view25d-beech-pass5-20261214, or the Pass 4 R6 fallback as first packed by view25d-beech-pass4-r6-20261213.
#   sessile-oak   Pass 4 (woodland + open-grown masters, single full-quality tier) as packed by view25d-sitka-p6-oak-p4-20261214.
CARRY_SHA256_BEECH = {
    4: 'b8ede77f14947e0147e3a63bb7406b3c76341e12819f09add29a56d86bd3bc35',
    5: 'df2ade1f4fa6cad3d0d44695d6a653ef8294e52e461e89a5bb3c99aa4707ae28',
}
LOCKED_CARRY_SHA256 = {
    'sitka-spruce': '0b7417224e8dcd51e3153b671abc140b323ab335befe43c55d09e086ee3d0b28',
    'beech': CARRY_SHA256_BEECH[BEECH_DEFAULT_PASS],
    'sessile-oak': '6d23f997e5a0e8576fbab7d60698e4e498d9cab7696b5a4164d87202f0f1cd8a',
}
CARRY_SHA256 = dict(LOCKED_CARRY_SHA256)
# Where the Pass 4 R6 fallback bytes live in the repository: the last TREES block packed with them (geometry.js at this commit) and
# that block's provenance pin, recorded in trees-provenance.json europeanBeechPass4Fallback.
BEECH_P4_PACKED_AT = {'commit': '11d7467fe5ff89c5af345b418d0a4a2e293ddc67',
                      'treesBlockSha256': 'f608761f7c8884e13e0926a7d1c698e3a77be72e25b646e91f29cdabc94a2cf2',
                      'treesBlockBytes': 44381999}

# Sitka spruce Pass 6: per growth form the locked GLB, its variant key, exact measured reference dimensions from
# exports/asset-manifest.json (height, dbh, visibleBase, crownRadius), Trunk / Crown triangles and file bytes.
SITKA_FORMS = {
    'interior': {
        'file': 'exports/sitka-spruce-interior-pass6.glb', 'variant': 'mature',
        'reference': {'heightM': 22.0, 'dbhM': 0.39222668855121967, 'crownBaseM': 8.454825424585316, 'crownRadiusM': 3.333264023972867},
        'visibleHeightM': 21.98916204121975,
        'triangles': {'Trunk': 7208, 'Crown': 20674, 'Total': 27882}, 'bytes': 16112772,
        'crownTop': (21.5, 22.5), 'label': 'interior',
    },
    'edge': {
        'file': 'exports/sitka-spruce-edge-pass6.glb', 'variant': 'dominant',
        'reference': {'heightM': 22.0, 'dbhM': 0.4502943915347926, 'crownBaseM': 1.7883357260658452, 'crownRadiusM': 4.236278300884675},
        'visibleHeightM': 21.98916204121975,
        'triangles': {'Trunk': 6652, 'Crown': 23664, 'Total': 30316}, 'bytes': 16318028,
        'crownTop': (21.5, 22.5), 'label': 'edge (+X open side)',
    },
    'open': {
        'file': 'exports/sitka-spruce-open-pass6.glb', 'variant': 'suppressed',
        'reference': {'heightM': 20.0, 'dbhM': 0.5854623345719586, 'crownBaseM': 0.3072122310785335, 'crownRadiusM': 4.98229095428533},
        'visibleHeightM': 19.989162041219746,
        'triangles': {'Trunk': 7592, 'Crown': 28868, 'Total': 36460}, 'bytes': 16747576,
        'crownTop': (19.5, 20.5), 'label': 'open-grown',
    },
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

# European beech Pass 5: per growth form the GLB, its variant key, the display reference (heightM = manifest boundsM max Y, i.e. the
# height above soil; crownRadiusM = the manifest's measured visible crown radius, half the mean of its X and Z spans
# (dimensionsXYZM); crownBaseM / dbhM measured on the parsed geometry by measure_beech_p5_form; all rounded to 1 mm and checked on
# every run), the manifest's Trunk / Crown triangles and file bytes. The three art variants draw the woodland form; 'open' is the
# exposed open-grown form. The engine heightM / dbhCm / crownBaseM / radiusM scale each form through assetTreeTransforms.
BEECH_P5_FORMS = {
    'interior': {'file': 'exports/european-beech-woodland-pass5.glb', 'variant': 'mature',
                 'reference': {'heightM': 12.1, 'dbhM': 0.427, 'crownBaseM': 5.284, 'crownRadiusM': 3.5},
                 'triangles': {'Trunk': 15166, 'Crown': 6544, 'Total': 21710}, 'bytes': 1068564,
                 'crownTop': (11.5, 12.5), 'label': 'woodland (interior)'},
    'open': {'file': 'exports/european-beech-open-pass5.glb', 'variant': 'open',
             'reference': {'heightM': 11.7, 'dbhM': 0.634, 'crownBaseM': 3.837, 'crownRadiusM': 5.5},
             'triangles': {'Trunk': 20306, 'Crown': 11116, 'Total': 31422}, 'bytes': 1607416,
             'crownTop': (11.2, 12.2), 'label': 'exposed open-grown'},
}
BEECH_P5_BARK = 'Silver bark'
BEECH_P5_LEAF = 'Summer sprays'
BEECH_P5_LEAF_CUTOFF = 0.45
BEECH_P5_TRUNK_BURIAL_M = 0.05
# The four PNGs both Pass 5 GLBs reference by relative URI (exports/textures/, shared): GLB image name -> (workshop path, size px,
# SHA-256). Each is read and embedded ONCE for the species.
BEECH_P5_IMAGES = {
    'silver': ('exports/textures/dbdc4375a9546d36b6b5.png', 1024, 'dbdc4375a9546d36b6b57df870b00d7d145abe0c150c7200a0178a3422c3656d'),
    'silver-normal': ('exports/textures/0c5d595e6079a5465edf.png', 1024, '0c5d595e6079a5465edf7769a26fb6b44b949a9f6a1519932e4a37d2a7911f95'),
    'summer': ('exports/textures/db91a05fe39e64084241.png', 2048, 'db91a05fe39e64084241b6bd61edb63f84b0eb9ad7d91f97f56e5b2e462ca951'),
    'summer-normal': ('exports/textures/f3f3a95b0f961d4ed349.png', 2048, 'f3f3a95b0f961d4ed3499910d28bb29dd611c1eb8ba612a81334d0fc1f04e772'),
}
BEECH_P5_GLB_SHA256 = {
    BEECH_P5_FORMS['interior']['file']: '02b182cecbded88bb5109f61c5eaf462782288877a8d018cc995813ddd7c2bb2',
    BEECH_P5_FORMS['open']['file']: '540b27914184bfd78162294ed2bfbf17948aabab1939dd486452507e81db0ae4',
}
BEECH_P5_TEXTURE_SHA256 = {path: sha for path, _, sha in BEECH_P5_IMAGES.values()}

# Sessile oak Pass 4: per growth form the locked master GLB, its manifest growthForm name, variant key, EXACT workshop reference
# dimensions (glbs[].referenceDimensionsM, metres), Trunk / Crown triangles, bytes and seed. The three art variants draw the
# woodland (interior) form; 'open' is the exposed open-grown form.
OAK_FORMS = {
    'interior': {'file': 'exports/sessile-oak-woodland-pass4.glb', 'manifestForm': 'woodland', 'variant': 'mature',
                 'reference': {'heightM': 20.0, 'dbhM': 0.4, 'crownBaseM': 8.0, 'crownRadiusM': 3.2},
                 'triangles': {'Trunk': 1206, 'Crown': 16794, 'Total': 18000}, 'bytes': 6834176, 'seed': 41023,
                 'crownTop': (19.5, 20.5), 'label': 'woodland-grown (interior)'},
    'open': {'file': 'exports/sessile-oak-open-pass4.glb', 'manifestForm': 'open', 'variant': 'open',
             'reference': {'heightM': 16.0, 'dbhM': 0.68, 'crownBaseM': 3.0, 'crownRadiusM': 6.0},
             'triangles': {'Trunk': 882, 'Crown': 21117, 'Total': 21999}, 'bytes': 7158204, 'seed': 52133,
             'crownTop': (15.5, 16.5), 'label': 'open-grown / edge'},
}
OAK_TRIANGLE_BUDGET = (12000, 24000)
OAK_TRUNK_BURIAL_M = 0.05
# Parsed geometry vs reference / manifest measuredAfterReimport (the workshop guarantees +-1 mm; float32 rounding margin).
OAK_ENVELOPE_TOLERANCE_M = 0.002
# Optional 12k candidate GLBs in the workshop that are NEVER read or packed.
OAK_NOT_PACKED = ('exports/candidates/sessile-oak-woodland-pass4-12k.glb',
                  'exports/candidates/sessile-oak-open-pass4-12k.glb')


# Per species: owning workshop, variant -> (file stem, reference dims, sanity envelope, growth form), LOD slot -> file LOD,
# GLB material -> (node or nodes, runtime material key, texture key), texture key -> (file, role, GLB image name); the pins live
# in GLB_PINS / TEXTURE_PINS below.
SPECIES = {
    'sitka-spruce': {
        'workshop': 'pilot',
        'pass': SITKA_PASS_NUMBER,
        # Sitka spruce Pass 6 (owner approved + locked 2026-12-14): three single-tier full-detail GLBs. The edge form's open
        # (light) side is glTF +X.
        'forms': {
            f['variant']: {'form': form, 'stem': f['file'], 'reference': dict(f['reference']),
                           'impostorMaterial': None, 'crownTop': f['crownTop']}
            for form, f in SITKA_FORMS.items()
        },
        'singleFile': True,
        'edgeOpenSide': '+X',
        'lodFiles': {0: 0},
        'impostorLod': None,
        'materials': {
            'Sitka scales': ('Trunk', 'sitka-spruce-bark', 'sitka-spruce-bark'),
            'Sitka needles': ('Crown', 'sitka-spruce-foliage', 'sitka-spruce-foliage'),
        },
        # Texture "files" are the four Lambert PNGs embedded identically in all three Pass 6 GLBs (deduplicated once).
        'textures': {
            'sitka-spruce-bark': (GLB_IMAGE_PREFIX + 'plate-color', 'color', 'plate-color'),
            'sitka-spruce-bark-normal': (GLB_IMAGE_PREFIX + 'plate-normal', 'normal', 'plate-normal'),
            'sitka-spruce-foliage': (GLB_IMAGE_PREFIX + 'spray-color', 'cutout', 'spray-color'),
            'sitka-spruce-foliage-normal': (GLB_IMAGE_PREFIX + 'spray-normal', 'normal', 'spray-normal'),
        },
        'foliageNormalImage': 'spray-normal',
        'embedFoliageNormal': True,
    },
    'sessile-oak': {
        # Sessile oak Pass 4, read from the --oak-workshop root: the two locked master GLBs (woodland 18k and open 22k). The three
        # art variants draw the woodland (interior) form; the extra variant key 'open' is the open-grown / edge form.
        'workshop': 'oak',
        'pass': 4,
        'variants': VARIANTS + ('open',),
        'forms': dict({v: {'form': 'interior', 'stem': OAK_FORMS['interior']['file'], 'reference': dict(OAK_FORMS['interior']['reference']),
                           'impostorMaterial': None, 'crownTop': OAK_FORMS['interior']['crownTop']} for v in VARIANTS},
                      open={'form': 'open', 'stem': OAK_FORMS['open']['file'], 'reference': dict(OAK_FORMS['open']['reference']),
                            'impostorMaterial': None, 'crownTop': OAK_FORMS['open']['crownTop']}),
        'singleFile': True,
        'lodFiles': {0: 0},
        'impostorLod': None,
        'materials': {
            'M_OakBark': ('Trunk', 'sessile-oak-bark', 'sessile-oak-bark'),
            'M_OakBranch': ('Crown', 'sessile-oak-branch', 'sessile-oak-bark'),
            'M_OakFoliage': ('Crown', 'sessile-oak-foliage', 'sessile-oak-foliage'),
        },
        # Texture "files" are the four Lambert maps embedded identically in both Pass 4 master GLBs (deduplicated once).
        'textures': {
            'sessile-oak-bark': (GLB_IMAGE_PREFIX + 'oak_bark_basecolor_1k', 'color', 'oak_bark_basecolor_1k'),
            'sessile-oak-bark-normal': (GLB_IMAGE_PREFIX + 'oak_bark_normal_1k', 'normal', 'oak_bark_normal_1k'),
            'sessile-oak-foliage': (GLB_IMAGE_PREFIX + 'oak_leaf_basecolor_2k', 'cutout', 'oak_leaf_basecolor_2k'),
            'sessile-oak-foliage-normal': (GLB_IMAGE_PREFIX + 'oak_leaf_normal_2k', 'normal', 'oak_leaf_normal_2k'),
        },
        'foliageNormalImage': 'oak_leaf_normal_2k',
        'embedFoliageNormal': True,
    },
    # European beech: the active pass profile (BEECH_SPECIES_BY_PASS, set by select_beech_pass; Pass 5 unless --beech-pass 4).
    'beech': None,
}

BEECH_SPECIES_BY_PASS = {
    5: {
        # European beech Pass 5 (owner-approved 2.5D wiring 2026-12-14), read from the --beech-workshop root: the woodland (interior)
        # and exposed open-grown GLBs, one full-quality tier each. The three art variants draw the woodland form; the extra variant
        # key 'open' is the open-grown form (geometry.js exposed-boundary rule, as for oak).
        'workshop': 'beech',
        'pass': 5,
        'variants': VARIANTS + ('open',),
        'forms': dict({v: {'form': 'interior', 'stem': BEECH_P5_FORMS['interior']['file'], 'reference': dict(BEECH_P5_FORMS['interior']['reference']),
                           'impostorMaterial': None, 'crownTop': BEECH_P5_FORMS['interior']['crownTop']} for v in VARIANTS},
                      open={'form': 'open', 'stem': BEECH_P5_FORMS['open']['file'], 'reference': dict(BEECH_P5_FORMS['open']['reference']),
                            'impostorMaterial': None, 'crownTop': BEECH_P5_FORMS['open']['crownTop']}),
        'singleFile': True,
        'lodFiles': {0: 0},
        'impostorLod': None,
        'materials': {
            # Silver bark is on the Trunk node only: the stem and every branch (Pass 5 keeps all wood in Trunk).
            BEECH_P5_BARK: ('Trunk', 'beech-bark', 'beech-bark'),
            BEECH_P5_LEAF: ('Crown', 'beech-foliage', 'beech-foliage'),
        },
        # Texture "files" are the four shared PNGs under exports/textures/ (each referenced by both GLBs, read and embedded once).
        'textures': {
            'beech-bark': (BEECH_P5_IMAGES['silver'][0], 'color', 'silver'),
            'beech-bark-normal': (BEECH_P5_IMAGES['silver-normal'][0], 'normal', 'silver-normal'),
            'beech-foliage': (BEECH_P5_IMAGES['summer'][0], 'cutout', 'summer'),
            'beech-foliage-normal': (BEECH_P5_IMAGES['summer-normal'][0], 'normal', 'summer-normal'),
        },
        'foliageNormalImage': 'summer-normal',
        'embedFoliageNormal': True,
        # glTF images are external files (relative URIs resolved beside the GLB), not GLB buffer views.
        'externalImages': True,
    },
    4: {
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

# Sitka spruce Pass 6 GLB pins (equal to sitka-spruce-pass6 exports/SHA256SUMS.txt and exports/asset-manifest.json).
GLB_SHA256 = {
    SITKA_FORMS['interior']['file']: '01465d7f935f970fe2454e9fee4149785942caac00d2c2b6ca4cbd9ec7bcbac5',
    SITKA_FORMS['edge']['file']: '8c25c94b9966b57958ae64bea1b28092252bf568cb7bfd7742635923e630c38f',
    SITKA_FORMS['open']['file']: 'f08c8c91d6164e7103713772e81ec14bcf3a04362efa613c0e93459ad9718eba',
}
# The six PNGs every Sitka Pass 6 GLB embeds byte-for-byte: GLB image name -> (size px, SHA-256). Four Lambert maps are embedded
# ONCE in TREES; the two metallic-roughness maps are verified against their pins only.
SITKA_IMAGES = {
    'plate-color': (1024, 'f1107950453c2715fe00f4f8f58301ae95e19f11ecb7009c465a85ba801a3631'),
    'plate-normal': (1024, '3c5c5b1e870980aede9bda340624b40d9a2c930c0e13eb7e7d76e6ed631c0c33'),
    'plate-mr': (1024, '8c409039792e98d997b496a7f2adf7653555690bb1ecdb5f1ff5cd5abc4a3cff'),
    'spray-color': (2048, '1dc64d06ca050da5dd578dd44a80de05dcada394fab0ad2dd60fb65df78861e6'),
    'spray-normal': (2048, '7024b5fdb8f7b0d9a4f4e67f1a397dc41a4305eae7fdf8ed7206b2f07f1a3593'),
    'spray-mr': (2048, '2c5755cb62b659695ed42b99f65a0e0d8c1418e5b98d8c8f87d7c68d43510372'),
}
SITKA_NOT_EMBEDDED_IMAGES = ('plate-mr', 'spray-mr')
TEXTURE_SHA256 = {GLB_IMAGE_PREFIX + name: sha for name, (_, sha) in SITKA_IMAGES.items()}
# European beech Pass 4 R6 pins (equal to the workshop manifest export / exportOpen sha256 and to reports/BEECH-PASS4-REPORT.md;
# cross-checked against the beech manifest at run time). The two R6 exports only.
BEECH_GLB_SHA256 = {
    BEECH_FORMS['interior']['file']: '68b78df5f10d7f65fb1763be7cc645da0f4f8f60dcb51ab013e90cc5ab3813e1',
    BEECH_FORMS['open']['file']: 'e5fdb708251050f822aa04a629a35fcf9dd5748b286b9315901796d9e2c5b064',
}
# The six 2048 images every R6 GLB embeds (byte-identical in both files): GLB image name -> (the workshop manifest's texture path,
# never read, and its SHA-256). Four are embedded in the TREES block (BEECH_EMBEDDED_IMAGES); the two metallic-roughness maps are
# verified only (Lambert materials ignore them).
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
# Sessile oak Pass 4 pins (equal to sessile-oak-pass4 exports/SHA256SUMS.txt and exports/asset-manifest.json). The two master
# GLBs only: exports/candidates/*-12k.glb are ignored.
OAK_GLB_SHA256 = {
    OAK_FORMS['interior']['file']: '092cd7c69c6946dccb1e80dee7f0ac875a88632f31828c46c5962fd7b73d7e72',
    OAK_FORMS['open']['file']: '2da6c72a1b917932b6be45fa679ed62839b84024d1f3df3d1a6679d038f24768',
}
# The six shared images every Oak Pass 4 master GLB embeds byte-for-byte: GLB image name -> (manifest texture path, size px,
# SHA-256). Four Lambert maps are embedded ONCE in TREES; the two metallic-roughness maps are verified only.
OAK_IMAGES = {
    'oak_bark_basecolor_1k': ('exports/textures/oak_bark_basecolor_1k.jpg', 1024, '35e4a3cd8abed2b3060dc33fdc678366fab84e15ae11980cd336b37878169fee'),
    'oak_bark_normal_1k': ('exports/textures/oak_bark_normal_1k.jpg', 1024, '2ba45a8c31ccf1c372060506d74910bad729f1b9fbc0e7fe4a570af8728e6997'),
    'oak_bark_mr_1k': ('exports/textures/oak_bark_mr_1k.jpg', 1024, '0cdab28ceb4d46357f8ed5cfb8e3bf6e977feb3cecbe43bcb7552fde8237c9e6'),
    'oak_leaf_basecolor_2k': ('exports/textures/oak_leaf_basecolor_2k.png', 2048, 'b9ddd1b006b12bcd0a167fccba30a5a763616397eda2794f2396f5eb6f4d1c35'),
    'oak_leaf_normal_2k': ('exports/textures/oak_leaf_normal_2k.jpg', 2048, 'abdc94a647565a7397f54615ba63b0845208e0fe4c5ba276ff890a05088053b5'),
    'oak_leaf_mr_1k': ('exports/textures/oak_leaf_mr_1k.jpg', 1024, 'd578afd2cfc313e9d277630b8ef6ab8e300b97b968b09f179a796821387d5239'),
}
OAK_NOT_EMBEDDED_IMAGES = ('oak_bark_mr_1k', 'oak_leaf_mr_1k')
OAK_TEXTURE_SHA256 = {GLB_IMAGE_PREFIX + name: sha for name, (_, _, sha) in OAK_IMAGES.items()}
GLB_PINS = {'pilot': GLB_SHA256, 'beech': None, 'oak': OAK_GLB_SHA256}
TEXTURE_PINS = {'pilot': TEXTURE_SHA256, 'beech': None, 'oak': OAK_TEXTURE_SHA256}
# Beech pins per pass profile (the 'beech' entries above are filled by select_beech_pass).
BEECH_GLB_PINS_BY_PASS = {4: BEECH_GLB_SHA256, 5: BEECH_P5_GLB_SHA256}
BEECH_TEXTURE_PINS_BY_PASS = {4: BEECH_TEXTURE_SHA256, 5: BEECH_P5_TEXTURE_SHA256}
# Archived copies (identical bytes) tried, in order, when a canonical path no longer holds the pinned bytes. None needed.
INPUT_FALLBACKS = {}
# The beech pass profile this run builds (select_beech_pass).
BEECH_PASS = None


def select_beech_pass(beech_pass):
    """Makes one beech pass profile active for this run: its species spec, GLB / texture pins and content pin. Pass 5 is the default;
    Pass 4 is the locked R6 fallback, whose code paths below are unchanged from the R6 lane."""
    global BEECH_PASS
    if beech_pass not in BEECH_PASSES:
        raise ValueError('unknown beech pass %r' % (beech_pass,))
    BEECH_PASS = beech_pass
    SPECIES['beech'] = BEECH_SPECIES_BY_PASS[beech_pass]
    GLB_PINS['beech'] = BEECH_GLB_PINS_BY_PASS[beech_pass]
    TEXTURE_PINS['beech'] = BEECH_TEXTURE_PINS_BY_PASS[beech_pass]
    CARRY_SHA256['beech'] = CARRY_SHA256_BEECH[beech_pass]


select_beech_pass(BEECH_DEFAULT_PASS)


# The previous exports have embedded maps and their own manifest formats. Keep those readers and pins
# for --oak-pass 4 / --sitka-pass 6. The current workshops share the browser export format.
LOCKED_PACK = {'commit': '3d5777d3fef1e70a89c59ba29d0dbd10b640d04d',
               'treesBlockSha256': 'a6199bae92172b5d9435d3962d96141052d47e479c6a9b3e72196ccd859445bc'}
BROWSER_TREES = {
    'sessile-oak': {
        'label': 'Oak', 'latin': 'Quercus petraea', 'pass': 5, 'workshop': 'sessile-oak-pass5-browser',
        'manifest': '51ef6de92e0152170c6d4381a685fea825e7d4e3cf3df31030524b3748e2453f',
        'digest': 'c8c94cb78570aa16a288031d751d5d39fb541cb71bc9e06d387277fc9fbcb772',
        'forms': {
            'interior': {
                'variant': 'mature', 'file': 'exports/sessile-oak-woodland-pass5.glb',
                'sha256': '5c0adf5cf002f454e5b6dcd63a16d1d342e5e20cf8a089cbc127d06c3ff9259f',
                'reference': {'heightM': 19.46, 'dbhM': 0.594, 'crownBaseM': 6.75, 'crownRadiusM': 4.262},
            },
            'open': {
                'variant': 'open', 'file': 'exports/sessile-oak-open-pass5.glb',
                'sha256': '80127243d44c2cfb0bfc08e9213175e3adde2651e0a5a1a553bee949916686af',
                'reference': {'heightM': 15.67, 'dbhM': 0.931, 'crownBaseM': 1.938, 'crownRadiusM': 7.525},
            },
        },
        'bark': 'rind', 'leaf': 'petraea',
        'images': {
            'rind': ('exports/textures/5f3565ac74e1e15eb986.png', 1280,
                              '5f3565ac74e1e15eb98665c99624373cfb74abbbb4d0951a63ef7d7e6e351ba6'),
            'petraea': ('exports/textures/8fe83c830766edbe20d6.png', 2048,
                              '8fe83c830766edbe20d6e84d8d3c1fe9c5983823893e4a76a3574132e787793d'),
            'rind-normal': ('exports/textures/dd824e01068495d6b19c.png', 1280,
                              'dd824e01068495d6b19c4ec43f965e01853fac0ada1166113f1dd9c9b36b5c88'),
            'petraea-normal': ('exports/textures/0566191adb776805c3e0.png', 2048,
                              '0566191adb776805c3e05b02cbdcb01585d166c9ecf878f306ab6b1147ffbd22'),
        },
    },
    'sitka-spruce': {
        'label': 'Sitka', 'latin': 'Picea sitchensis', 'pass': 7, 'workshop': 'sitka-spruce-pass7-browser',
        'manifest': '6a3c87ab691691efb070c25ae8e784dae8b96de27307fe80ec0f92a39e51a833',
        'digest': '318e14df6678786f2c7fb58a6c22dd99df92eef41c4824da4a21d134d8d5499e',
        'forms': {
            'interior': {
                'variant': 'mature', 'file': 'exports/sitka-spruce-interior-pass7.glb',
                'sha256': '1050c33761ba5ccf500eb4960bea82f9a4dff509d43b11a996de370b8ce4524c',
                'reference': {'heightM': 22.0, 'dbhM': 0.381, 'crownBaseM': 8.1, 'crownRadiusM': 3.42},
            },
            'edge': {
                'variant': 'dominant', 'file': 'exports/sitka-spruce-edge-pass7.glb',
                'sha256': '02c5d8c18fc208bd4b7f12c9c7c2fe798598d34655773c0d89a20301cee0d6a7',
                'reference': {'heightM': 22.0, 'dbhM': 0.473, 'crownBaseM': 1.68, 'crownRadiusM': 4.29},
            },
            'open': {
                'variant': 'suppressed', 'file': 'exports/sitka-spruce-open-pass7.glb',
                'sha256': '8e3e6ffac2aa32f139c745a106469f2b25f1210f09675660b2dac1827f0625b0',
                'reference': {'heightM': 20.0, 'dbhM': 0.487, 'crownBaseM': 0.29, 'crownRadiusM': 5.06},
            },
        },
        'bark': 'sitka-scale', 'leaf': 'sitka-spray',
        'images': {
            'sitka-scale': ('exports/textures/8669df11e68c63dd4c95.png', 1024,
                              '8669df11e68c63dd4c95f4191934fbdc66986c7294794b43ec47cc4f18e77325'),
            'sitka-spray': ('exports/textures/6920c5973e27e74fe868.png', 2048,
                              '6920c5973e27e74fe8683f7915175001796c42922d5f821411d30af9ab095168'),
            'sitka-scale-normal': ('exports/textures/d5eecc857f0f44bdc50f.png', 1024,
                              'd5eecc857f0f44bdc50fe929771278d19eedba18c0a6a5bb5376fbc34ce4328d'),
            'sitka-spray-normal': ('exports/textures/1fd0123aee98afe803bb.png', 2048,
                              '1fd0123aee98afe803bb783817624b279d2790899ff27986b6cdcd7e0849fc4e'),
        },
    },
}


def select_browser_tree(sp):
    profile = BROWSER_TREES[sp]
    spec = SPECIES[sp]
    workshop = spec['workshop']
    CARRY_SHA256[sp] = profile['digest']
    GLB_PINS[workshop] = {f['file']: f['sha256'] for f in profile['forms'].values()}
    TEXTURE_PINS[workshop] = {path: sha for path, _, sha in profile['images'].values()}
    for f in spec['forms'].values():
        form = profile['forms'][f['form']]
        h = form['reference']['heightM']
        f.update(stem=form['file'], reference=form['reference'], crownTop=(h - 0.001, h + 0.001))
    bark, leaf = sp + '-bark', sp + '-foliage'
    label = profile['label']
    spec.update({
        'pass': profile['pass'], 'externalImages': True, 'splitStem': True,
        'materials': {
            label + ' bark': ('Trunk', bark, bark),
            label + ' branches': ('Crown', sp + '-branch' if workshop == 'oak' else bark, bark),
            label + ' foliage': ('Crown', leaf, leaf),
        },
        'textures': {
            key: (profile['images'][image][0], role, image)
            for key, role, image in [(bark, 'color', profile['bark']), (leaf, 'cutout', profile['leaf']),
                                     (bark + '-normal', 'normal', profile['bark'] + '-normal'),
                                     (leaf + '-normal', 'normal', profile['leaf'] + '-normal')]
        },
        'foliageNormalImage': profile['leaf'] + '-normal',
    })


def browser_entries(sp, files):
    profile = BROWSER_TREES[sp]
    manifest = json.loads(files[MANIFEST])
    if (manifest['species'], manifest['tier'], manifest['up'], manifest['originM']) != (profile['latin'], 0, '+Y', [0, 0, 0]):
        die('%s expected tier 0, +Y up, ground origin' % sp)
    textures = {'exports/' + t['uri']: (t['sha256'], t['pixels'], t['bytes']) for t in manifest['textures']}
    if textures != {path: (sha, [px, px], len(files[path])) for path, px, sha in profile['images'].values()}:
        die('%s manifest texture pins differ' % sp)
    entries = {}
    for entry in manifest['models']:
        rel = 'exports/' + entry['file']
        if entry['sha256'] != glb_pin(sp, rel) or entry['bytes'] != len(files[rel]) or \
                {'exports/' + uri for uri in entry['images']} != set(textures):
            die('%s manifest pins differ' % rel)
        parts = entry['parts']
        if [(p['node'], p['alpha']) for p in parts] != [('Trunk', 'OPAQUE'), ('Crown', 'OPAQUE'), ('Crown', 'MASK')] or \
                any(p['inverted'] or p['degenerate'] for p in parts):
            die('%s expected sound trunk, branch and foliage geometry' % rel)
        tri = {node: sum(p['triangles'] for p in parts if p['node'] == node) for node in ('Trunk', 'Crown')}
        entries[rel] = dict(entry, triangles=dict(tri, Total=entry['triangles']))
    if set(entries) != set(GLB_PINS[workshop_of(sp)]):
        die('%s manifest models differ' % sp)
    return entries


def measure_split_stem(prims):
    """The two wood meshes share exactly one ring. Follow only its connected stem tube at breast height,
    excluding crossing branches and roots. Open Sitka's breast-height section is in Crown."""
    trunk, branches = [p for p in prims if p['alpha'] == 'OPAQUE']

    def points(p):
        pos = p['pos']
        return zip(pos[0::3], pos[1::3], pos[2::3])

    ring = set(points(trunk)) & set(points(branches))
    if len(ring) < 8 or len({y for x, y, z in ring}) != 1:
        die('expected a single horizontal stem joint')
    joint = next(iter(ring))[1]
    wood = trunk if joint > 1.3 else branches
    edges = {}
    idx = wood['idx']
    for i in range(0, len(idx), 3):
        triangle = idx[i:i + 3]
        for v in triangle:
            edges.setdefault(v, set()).update(triangle)
    stem = {i for i, point in enumerate(points(wood)) if point in ring}
    todo = list(stem)
    while todo:
        for i in edges[todo.pop()] - stem:
            stem.add(i)
            todo.append(i)
    tube = dict(wood, idx=[i for i in idx if i in stem])
    return round(trunk_section_diameter([tube], 1.3, wood['node']), 3), joint


def check_split_stem(sp, rel, prims, entry, reference):
    dbh, joint = measure_split_stem(prims)
    dims = entry['dimensionsXYZM']
    radius = entry.get('sprayRadiusM', (dims[0] + dims[2]) / 4)
    measured = dict(heightM=round(entry['heightAboveGroundM'], 3), dbhM=dbh,
                    crownBaseM=round(entry['crownBaseM'], 3), crownRadiusM=round(radius, 3))
    if measured != reference:
        die('%s measured reference %r differs from %r' % (rel, measured, reference))
    if len(prims) != len(entry['parts']):
        die('%s primitive count differs from manifest' % rel)
    for p, part in zip(prims, entry['parts']):
        if p['glbMaterial'] != part['material'] or len(p['idx']) != 3 * part['triangles'] or \
                min(p['pos'][1::3]) != part['minY'] or max(p['pos'][1::3]) != part['maxY']:
            die('%s parsed geometry differs from manifest' % rel)
    cutoff = OAK_LEAF_CUTOFF if sp == 'sessile-oak' else SITKA_LEAF_CUTOFF
    if prims[-1]['alphaCutoff'] != cutoff or abs(entry['boundsM'][0][1] + 0.05) > 1e-5:
        die('%s unexpected foliage cutoff or stem burial' % rel)
    return joint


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
    """The Sitka spruce Pass 6 GLBs and manifest (canonical paths only; textures are extracted from the GLBs)."""
    data = {}
    resolved = {}
    pinned = dict(GLB_SHA256)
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


def glb_embedded_images(files, form_files, image_pins, label):
    """Verifies that every GLB in form_files embeds exactly the pinned images byte-identically, populates
    files[GLB_IMAGE_PREFIX + name] = bytes, and returns {name: {'bytes', 'sha256', 'mime', 'inFiles'}} for provenance."""
    seen = {}
    want_names = sorted(image_pins)
    for rel in form_files:
        doc, blob = pa.parse_glb(files[rel])
        names = sorted(im.get('name') for im in doc.get('images', []))
        if names != want_names:
            die('%s embeds images %r, expected the %d pinned %s images' % (rel, names, len(want_names), label))
        for im in doc['images']:
            bv = doc['bufferViews'][im['bufferView']]
            raw = bytes(blob[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']])
            sha = pa.sha256(raw)
            if sha != image_pins[im['name']]:
                die('%s image %s sha256 %s differs from its pin' % (rel, im['name'], sha))
            entry = seen.setdefault(im['name'], {'bytes': len(raw), 'sha256': sha, 'mime': im.get('mimeType'), 'inFiles': []})
            if entry['sha256'] != sha:
                die('image %s differs between %s GLBs' % (im['name'], label))
            entry['inFiles'].append(rel)
            files[GLB_IMAGE_PREFIX + im['name']] = raw
    return seen


def check_manifest(manifest):
    """Cross-checks the owner-locked Sitka spruce Pass 6 manifest: species, passNumber, owner-locked status, +X edge axis,
    cutoff 0.45, all six shared textures (sizes + pins) and the three locked GLBs (pins, bytes, per-node triangles and exact
    measured reference dimensions). Returns entries keyed by file path."""
    if manifest.get('species') != SITKA_SPECIES_LATIN or manifest.get('passNumber') != SITKA_PASS_NUMBER:
        die('sitka manifest is not %s Pass %d' % (SITKA_SPECIES_LATIN, SITKA_PASS_NUMBER))
    if manifest.get('status') != SITKA_WORKSHOP_STATUS:
        die('sitka manifest status is %r, expected %r' % (manifest.get('status'), SITKA_WORKSHOP_STATUS))
    if round(manifest.get('cutoff') or 0, 6) != SITKA_LEAF_CUTOFF or '+X' not in str(manifest.get('axes', '')):
        die('sitka manifest cutoff / axes changed (0.45 and +X expected)')
    shared_tex = manifest.get('sharedTextures', {})
    if set(shared_tex) != set(SITKA_IMAGES):
        die('sitka manifest sharedTextures %r differ from the six pinned images' % sorted(shared_tex))
    for name, (sz, sha) in SITKA_IMAGES.items():
        t = shared_tex[name]
        if t.get('size') != sz or t.get('sha256') != sha:
            die('sitka manifest sharedTextures.%s differs from pin (%dx%d, %s)' % (name, sz, sz, sha))
    by_form = {g.get('form'): g for g in manifest.get('glbs', [])}
    if set(by_form) != set(SITKA_FORMS):
        die('sitka manifest forms %r differ from %r' % (sorted(by_form), sorted(SITKA_FORMS)))
    out = {}
    for form, f in SITKA_FORMS.items():
        g = by_form[form]
        ref = f['reference']
        meshes = g.get('meshes', {})
        tri = {'Trunk': meshes.get('Trunk', {}).get('triangles'),
               'Crown': meshes.get('Crown', {}).get('triangles'),
               'Total': g.get('triangles')}
        if g.get('file') != f['file'] or g.get('sha256') != GLB_SHA256[f['file']] or g.get('bytes') != f['bytes']:
            die('sitka manifest %s entry differs from pinned file / sha256 / bytes' % form)
        if tri != f['triangles']:
            die('sitka manifest %s triangles %r differ from pinned %r' % (form, tri, f['triangles']))
        if (g.get('height'), g.get('dbh'), g.get('visibleBase'), g.get('crownRadius'), g.get('visibleHeight')) != \
                (ref['heightM'], ref['dbhM'], ref['crownBaseM'], ref['crownRadiusM'], f['visibleHeightM']):
            die('sitka manifest %s measured dimensions differ from pinned reference' % form)
        out[f['file']] = dict(g, triangles=dict(f['triangles']))
    return out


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
    """The six images of the two R6 GLBs: every GLB embeds exactly the six pinned images, byte-identical in both files."""
    return glb_embedded_images(files, [f['file'] for _, f in sorted(BEECH_FORMS.items())],
                               {name: sha for name, (_, sha) in BEECH_IMAGES.items()}, 'beech')


def shared_images(files, forms, images):
    """The four shared PNGs of the browser GLBs: each GLB names exactly the four pinned images by relative URI (the same URI per
    image name in all forms). Returns {name: {'file', 'bytes', 'sha256', 'size', 'mime', 'referencedBy'}} for provenance."""
    seen = {}
    for _, f in sorted(forms.items()):
        doc, _ = pa.parse_glb(files[f['file']])
        names = sorted(im.get('name') for im in doc.get('images', []))
        if names != sorted(images):
            die('%s names images %r, expected the four pinned shared images' % (f['file'], names))
        for im in doc['images']:
            path, px, sha = images[im['name']]
            if posixpath.normpath(posixpath.join(posixpath.dirname(f['file']), im.get('uri', ''))) != path or im.get('mimeType') != 'image/png':
                die('%s image %s does not reference %s' % (f['file'], im['name'], path))
            raw = files[path]
            w, h, _, _ = png_info(raw)
            if pa.sha256(raw) != sha or (w, h) != (px, px):
                die('%s differs from its pin (%dx%d, %s)' % (path, px, px, sha))
            entry = seen.setdefault(im['name'], {'file': path, 'bytes': len(raw), 'sha256': sha, 'size': '%dx%d' % (w, h),
                                                 'mime': 'image/png', 'referencedBy': []})
            entry['referencedBy'].append(f['file'])
    return seen


def sitka_embedded_images(files):
    """The six PNGs of the three Pass 6 Sitka GLBs: every GLB embeds the exact same six pinned PNGs byte-for-byte."""
    return glb_embedded_images(files, [f['file'] for _, f in sorted(SITKA_FORMS.items())],
                               {name: sha for name, (_, sha) in SITKA_IMAGES.items()}, 'sitka')


def oak_embedded_images(files):
    """The six images of the two Pass 4 Oak master GLBs: both GLBs embed the exact same six pinned images byte-for-byte."""
    return glb_embedded_images(files, [f['file'] for _, f in sorted(OAK_FORMS.items())],
                               {name: sha for name, (_, _, sha) in OAK_IMAGES.items()}, 'oak')


def percentile(values, q):
    """Linear-interpolation percentile (q in 0..1) of a non-empty list, as numpy.percentile's default."""
    v = sorted(values)
    k = (len(v) - 1) * q
    lo = int(math.floor(k))
    hi = min(lo + 1, len(v) - 1)
    return v[lo] + (v[hi] - v[lo]) * (k - lo)


def trunk_section_diameter(prims, height, node='Trunk'):
    """Area-equivalent diameter of the stem cross-section at the given height in metres: the triangle edges crossing that plane, ordered by
    angle around their centroid (the stem section is star-shaped about its centre)."""
    pts = set()
    for p in prims:
        if p['node'] != node:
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
        die('Stem has no usable cross-section at %.2f m' % height)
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


def check_beech_p5_manifest(manifest):
    """Cross-checks the pinned beech Pass 5 manifest: species, tier 0, +Y up, ground origin, both GLB entries (name, pin, bytes,
    triangles, the Trunk 'Silver bark' / Crown 'Summer sprays' parts with zero inverted / degenerate triangles, the four shared
    image URIs) and the four texture records (URI, pixels, bytes, pin). Returns the two entries keyed by workshop path, with
    triangles as {'Trunk', 'Crown', 'Total'}."""
    if manifest.get('species') != BEECH_P5_SPECIES_LATIN or manifest.get('tier') != 0 or manifest.get('up') != '+Y' or \
            manifest.get('originM') != [0, 0, 0]:
        die('beech Pass 5 manifest is not the %s tier-0, +Y up, ground-origin manifest' % BEECH_P5_SPECIES_LATIN)
    want_uris = sorted(path[len('exports/'):] for path, _, _ in BEECH_P5_IMAGES.values())
    by_file = {m.get('file'): m for m in manifest.get('models', [])}
    if set(by_file) != {os.path.basename(f['file']) for f in BEECH_P5_FORMS.values()}:
        die('beech Pass 5 manifest models %r differ from the two pinned GLBs' % sorted(by_file))
    out = {}
    for form, f in BEECH_P5_FORMS.items():
        e = by_file[os.path.basename(f['file'])]
        parts = {p.get('node'): p for p in e.get('parts', [])}
        tri = {'Trunk': parts.get('Trunk', {}).get('triangles'), 'Crown': parts.get('Crown', {}).get('triangles'), 'Total': e.get('triangles')}
        if e.get('sha256') != BEECH_P5_GLB_SHA256[f['file']] or e.get('bytes') != f['bytes'] or tri != f['triangles']:
            die('beech Pass 5 manifest %s entry differs from the pinned %s export (sha256 / bytes / triangles)' % (f['file'], form))
        if set(parts) != {'Trunk', 'Crown'} or parts['Trunk'].get('material') != BEECH_P5_BARK or parts['Crown'].get('material') != BEECH_P5_LEAF or \
                any(p.get('inverted') != 0 or p.get('degenerate') != 0 for p in parts.values()):
            die('beech Pass 5 manifest %s parts changed (Trunk %r + Crown %r, no inverted / degenerate triangles expected)' % (
                f['file'], BEECH_P5_BARK, BEECH_P5_LEAF))
        if sorted(e.get('images', [])) != want_uris:
            die('beech Pass 5 manifest %s does not reference exactly the four shared PNGs' % f['file'])
        out[f['file']] = dict(e, triangles=dict(f['triangles']))
    texs = {t.get('uri'): (t.get('pixels'), t.get('sha256')) for t in manifest.get('textures', [])}
    if texs != {path[len('exports/'):]: ([px, px], sha) for path, px, sha in BEECH_P5_IMAGES.values()}:
        die('beech Pass 5 manifest textures %r differ from the four image pins' % sorted(texs))
    return out


def measure_beech_p5_form(rel, prims, entry):
    """Display reference of one Pass 5 beech GLB (metres, rounded to 1 mm): heightM = the manifest height above soil (boundsM max Y,
    which must be the highest Crown vertex); crownRadiusM = the manifest's measured visible crown radius, half the mean of its X and
    Z spans (dimensionsXYZM); crownBaseM = 2nd-percentile height of the leaf-triangle centres; dbhM = area-equivalent Trunk section at
    1.3 m. The parsed geometry must reproduce the manifest bounds. Also returns the leaf extent facts recorded in the provenance."""
    lo, hi = entry['boundsM']
    xs = [x for p in prims for x in p['pos'][0::3]]
    ys = [y for p in prims for y in p['pos'][1::3]]
    zs = [z for p in prims for z in p['pos'][2::3]]
    got = ([min(xs), min(ys), min(zs)], [max(xs), max(ys), max(zs)])
    if any(abs(g - w) > 1e-5 for a, b in zip(got, (lo, hi)) for g, w in zip(a, b)):
        die('%s parsed bounds %r differ from the manifest boundsM %r' % (rel, got, entry['boundsM']))
    crown_y = [y for p in prims if p['node'] == 'Crown' for y in p['pos'][1::3]]
    if abs(max(crown_y) - hi[1]) > 0.0005:
        die('%s highest Crown vertex %.4f is not the manifest height %.4f' % (rel, max(crown_y), hi[1]))
    if abs(min(ys) + BEECH_P5_TRUNK_BURIAL_M) > 1e-4:
        die('%s stem foot %.4f is not buried %.2f m' % (rel, min(ys), BEECH_P5_TRUNK_BURIAL_M))
    centres = []
    for p in prims:
        if p['glbMaterial'] != BEECH_P5_LEAF:
            continue
        pos, idx = p['pos'], p['idx']
        for t in range(0, len(idx), 3):
            a, b, c = idx[t:t + 3]
            centres.append(((pos[3 * a] + pos[3 * b] + pos[3 * c]) / 3, (pos[3 * a + 1] + pos[3 * b + 1] + pos[3 * c + 1]) / 3,
                            (pos[3 * a + 2] + pos[3 * b + 2] + pos[3 * c + 2]) / 3))
    if not centres:
        die('%s has no %s triangles' % (rel, BEECH_P5_LEAF))
    dims = entry['dimensionsXYZM']
    reference = {
        'heightM': round(hi[1], 3),
        'dbhM': round(trunk_section_diameter(prims, BEECH_DBH_HEIGHT_M), 3),
        'crownBaseM': round(percentile([y for _, y, _ in centres], BEECH_CROWN_BASE_PERCENTILE), 3),
        'crownRadiusM': round((dims[0] + dims[2]) / 4.0, 3),
    }
    radii = [math.hypot(x, z) for x, _, z in centres]
    leaf = {
        'leafTriangles': len(centres),
        'leafCentreLowestM': round(min(y for _, y, _ in centres), 4),
        'leafCentreRadiusP95M': round(percentile(radii, BEECH_CROWN_RADIUS_PERCENTILE), 4),
        'leafCentreRadiusMaxM': round(max(radii), 4),
        'manifestBoundsM': [[round(v, 4) for v in lo], [round(v, 4) for v in hi]],
        'manifestDimensionsXYZM': [round(v, 4) for v in dims],
        'trunkYMaxM': round(max(y for p in prims if p['node'] == 'Trunk' for y in p['pos'][1::3]), 4),
    }
    return reference, leaf


def check_oak_manifest(manifest):
    """Cross-checks the pinned sessile oak Pass 4 manifest: asset, status, contract, both master GLBs (woodland 18,000 tris and
    open 21,999 tris; ignoring exports/candidates/*-12k.glb), reference dimensions, three materials (M_OakBark, M_OakBranch,
    M_OakFoliage MASK 0.5 double-sided), six shared embedded images and re-import envelope. Returns entries keyed by file path."""
    if manifest.get('asset') != OAK_MANIFEST_ASSET:
        die('oak manifest asset is %r, expected %r' % (manifest.get('asset'), OAK_MANIFEST_ASSET))
    if manifest.get('status') != OAK_WORKSHOP_STATUS:
        die('oak manifest status is not %r' % OAK_WORKSHOP_STATUS)
    contract = manifest.get('contract', {})
    if 'Y-up' not in str(contract.get('format', '')) or 'Trunk + Crown' not in str(contract.get('nodes', '')):
        die('oak manifest contract changed (Y-up, Trunk + Crown expected)')
    want_mats = {
        'M_OakBark': ('oak_bark_basecolor_1k', 'oak_bark_normal_1k', 'OPAQUE', None, False),
        'M_OakBranch': ('oak_bark_basecolor_1k', 'oak_bark_normal_1k', 'OPAQUE', None, False),
        'M_OakFoliage': ('oak_leaf_basecolor_2k', 'oak_leaf_normal_2k', 'MASK', OAK_LEAF_CUTOFF, True),
    }
    texs = {t['file']: t for t in manifest.get('textures', [])}
    want_texs = {path: (sz, sha) for _, (path, sz, sha) in OAK_IMAGES.items()}
    if set(texs) != set(want_texs):
        die('oak manifest textures %r differ from the six pinned images' % sorted(texs))
    for rel, (sz, sha) in want_texs.items():
        if texs[rel].get('sha256') != sha or texs[rel].get('size') != [sz, sz]:
            die('oak manifest texture %s differs from pin (%dx%d, %s)' % (rel, sz, sz, sha))
    by_form = {g.get('growthForm'): g for g in manifest.get('glbs', [])}
    lo, hi = OAK_TRIANGLE_BUDGET
    out = {}
    for form, f in OAK_FORMS.items():
        e = by_form.get(f['manifestForm'], {})
        rel = f['file']
        ref = f['reference']
        tri_m = e.get('triangles', {})
        tri = {'Trunk': tri_m.get('Trunk'), 'Crown': tri_m.get('Crown'), 'Total': tri_m.get('total')}
        if e.get('file') != rel or e.get('sha256') != OAK_GLB_SHA256[rel] or e.get('bytes') != f['bytes'] or \
                e.get('seed') != f['seed'] or e.get('reimportResult') != 'PASS':
            die('oak manifest %s entry is not the pinned Pass 4 master GLB' % form)
        if tri != f['triangles'] or not (lo <= f['triangles']['Total'] <= hi):
            die('oak manifest %s triangles %r outside pinned %r / budget %r' % (rel, tri, f['triangles'], OAK_TRIANGLE_BUDGET))
        ref_m = e.get('referenceDimensionsM', {})
        if any(ref_m.get(k) != ref[k] for k in ('heightM', 'dbhM', 'crownBaseM', 'crownRadiusM')):
            die('oak manifest %s referenceDimensionsM %r differ from pinned %r' % (rel, ref_m, ref))
        mats = {m['name']: m for m in e.get('materials', [])}
        if set(mats) != set(want_mats):
            die('oak manifest %s materials %r differ from %r' % (rel, sorted(mats), sorted(want_mats)))
        for name, (base, nrm, alpha, cutoff, double) in want_mats.items():
            m = mats[name]
            if (m.get('baseColorTexture'), m.get('normalTexture'), m.get('alphaMode'), m.get('alphaCutoff'),
                    m.get('doubleSided')) != (base, nrm, alpha, cutoff, double):
                die('oak manifest %s material %s changed' % (rel, name))
        imgs = {i['name']: i for i in e.get('embeddedImages', [])}
        if set(imgs) != set(OAK_IMAGES) or any(imgs[n].get('sha256') != sha or imgs[n].get('size') != [sz, sz] for n, (_, sz, sha) in OAK_IMAGES.items()):
            die('oak manifest %s embeddedImages differ from the six pinned oak images' % rel)
        measured = e.get('measuredAfterReimport', {})
        checks = ((measured.get('trunkZMin'), -OAK_TRUNK_BURIAL_M), (measured.get('crownZMin'), ref['crownBaseM']),
                  (measured.get('crownZMax'), ref['heightM']), (measured.get('crownRadiusMax'), ref['crownRadiusM']))
        if any(g is None or abs(g - w) > OAK_ENVELOPE_TOLERANCE_M for g, w in checks):
            die('oak manifest %s measuredAfterReimport %r differs from reference' % (rel, measured))
        out[rel] = dict(e, triangles=dict(f['triangles']))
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
    """The Trunk + Crown mesh nodes of a tree GLB: exactly those two nodes, with no children or transforms."""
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


def parse_tree_glb(rel, raw, spec, impostor_material, files=None):
    """Strict local parse: Trunk + Crown nodes, identity transforms, triangle lists, COLOR_0 tint, known materials only. Returns
    the primitives and the bytes of every image the file's materials sample (base colour and normal maps): embedded buffer views,
    or (spec['externalImages']) the pinned workshop files its relative image URIs name, taken from `files`."""
    doc, blob = pa.parse_glb(raw)
    used = set(doc.get('extensionsUsed', []))
    if used - ALLOWED_EXTENSIONS:
        die('%s uses unsupported extensions %r' % (rel, sorted(used - ALLOWED_EXTENSIONS)))
    if doc.get('extensionsRequired'):
        die('%s requires extensions %r' % (rel, doc['extensionsRequired']))
    mesh_nodes = tree_mesh_nodes(rel, doc)
    images = {}
    for im in doc.get('images', []):
        if spec.get('externalImages'):
            # A relative URI beside the GLB (e.g. textures/<sha>.png -> exports/textures/<sha>.png); only pinned inputs resolve.
            uri = im.get('uri', '')
            path = posixpath.normpath(posixpath.join(posixpath.dirname(rel), uri))
            if 'bufferView' in im or not uri or ':' in uri or uri.startswith('/') or path.startswith('..') or path not in (files or {}):
                die('%s image %s is not a relative URI to a pinned workshop file' % (rel, im.get('name')))
            images[im['name']] = files[path]
            continue
        if 'bufferView' not in im:
            die('%s image %s is not embedded' % (rel, im.get('name')))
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
                # The leaf normal map is embedded and sampled at the GLB normal scale.
                if spec['textures'].get(tex_key + '-normal', (None, None, None))[2] != normal_image:
                    die('%s: foliage material %s normal map %s has no texture key' % (rel, mat['name'], normal_image))
                sampled[tex_key + '-normal'] = normal_image
                foliage_normal = True
            # Cut-outs (MASK) and impostors are double-sided (the Sitka impostor planes are MASK).
            cutout = role == 'cutout' or (impostor and spec.get('impostorAlpha') == 'MASK')
            if (mat.get('alphaMode', 'OPAQUE') == 'MASK') != cutout or (cutout or impostor) != bool(mat.get('doubleSided', False)):
                die('%s: material %s alpha mode / sidedness do not match its %s role' % (rel, mat['name'], role))
            if 'COLOR_0' not in p['attributes']:
                die('%s: missing COLOR_0 tint on %s' % (rel, mat['name']))
            col_acc = doc['accessors'][p['attributes']['COLOR_0']]
            col_type = col_acc['type']
            col_comp = col_acc['componentType']
            for name in ('POSITION', 'NORMAL', 'TEXCOORD_0'):
                if doc['accessors'][p['attributes'][name]]['componentType'] != 5126:
                    die('%s: %s of %s is not float' % (rel, name, mat['name']))
            if col_type == 'VEC3' and col_comp == 5126:
                col, _ = pa.read_accessor(doc, blob, p['attributes']['COLOR_0'])
            elif col_type == 'VEC4' and col_comp == 5121 and col_acc.get('normalized') is True:
                # Sitka spruce Pass 6: linear normalised uint8 RGBA COLOR_0 (alpha 255) -> float RGB [0, 1].
                raw_col, _ = pa.read_accessor(doc, blob, p['attributes']['COLOR_0'])
                if any(raw_col[i] != 255 for i in range(3, len(raw_col), 4)):
                    die('%s: non-opaque alpha in VEC4 COLOR_0 on %s' % (rel, mat['name']))
                col = [raw_col[i + c] / 255.0 for i in range(0, len(raw_col), 4) for c in range(3)]
            else:
                die('%s: unsupported COLOR_0 accessor (%s / %d) on %s' % (rel, col_type, col_comp, mat['name']))
            factor = pbr.get('baseColorFactor', [1.0, 1.0, 1.0, 1.0])
            pos, _ = pa.read_accessor(doc, blob, p['attributes']['POSITION'])
            nrm, _ = pa.read_accessor(doc, blob, p['attributes']['NORMAL'])
            uv, _ = pa.read_accessor(doc, blob, p['attributes']['TEXCOORD_0'])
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
    for sp, key in [('sessile-oak', 'sessileOakPass5'), ('sitka-spruce', 'sitkaPass7')]:
        if key in prov:
            facts[workshop_of(sp)] = {'status': prov[key]['status'], 'images': prov[key]['images']}
    if 'sitkaPass6' in prov:
        s = prov['sitkaPass6']
        facts['pilot'] = {'status': s['status'], 'images': json.loads(json.dumps(s['glbImages']))}
    if BEECH_PASS == 5 and 'europeanBeechPass5' in prov:
        b = prov['europeanBeechPass5']
        facts['beech'] = {'status': b['status'], 'images': json.loads(json.dumps(b['images'])),
                          'workshopMeasured': json.loads(json.dumps(b['workshopMeasured']))}
    if BEECH_PASS == 4 and 'europeanBeechPass4' in prov:
        b = prov['europeanBeechPass4']
        facts['beech'] = {'approval': dict(b['approval']), 'workshopMeasured': json.loads(json.dumps(b['workshopMeasured'])),
                          'images': json.loads(json.dumps(b['glbImages']))}
    if 'sessileOakPass4' in prov:
        o = prov['sessileOakPass4']
        facts['oak'] = {'workshopStatus': o['workshopStatus'], 'asset': o['workshopAsset'],
                        'images': json.loads(json.dumps(o['glbImages']))}
    return facts


# ---- Build ------------------------------------------------------------------------------------------------------------------

def beech_meta_block(beech):
    """The TREES_PAYLOAD_META.beech block of the active beech pass (the Pass 4 R6 fallback keeps its exact R6 shape)."""
    if BEECH_PASS == 4:
        return {
            'pass': beech['pass'],
            'revision': beech['revision'],
            'formOfVariant': {v: f['form'] for v, f in beech['forms'].items()},
            'forms': {form: {'variant': f['variant'], 'reference': dict(f['reference'])} for form, f in sorted(BEECH_FORMS.items())},
        }
    return {
        'pass': beech['pass'],
        'formOfVariant': {v: f['form'] for v, f in beech['forms'].items()},
        'forms': {form: {'variant': f['variant'], 'reference': dict(f['reference'])} for form, f in sorted(BEECH_P5_FORMS.items())},
    }


def build(inputs, carries, facts):
    """inputs: {'pilot' | 'beech' | 'oak': workshop files or None}; carries: {species: load_carry() result} for every species whose
    workshop is not supplied; facts: per-workshop provenance facts (filled here from each supplied manifest)."""
    entries = {}
    if inputs['beech'] is not None and BEECH_PASS == 5:
        beech_manifest = json.loads(inputs['beech'][BEECH_MANIFEST])
        entries.update(check_beech_p5_manifest(beech_manifest))
        facts['beech'] = {
            'status': BEECH_P5_INTEGRATION['status'],
            'workshopMeasured': {form: {'boundsM': entries[f['file']]['boundsM'], 'dimensionsXYZM': entries[f['file']]['dimensionsXYZM']}
                                 for form, f in sorted(BEECH_P5_FORMS.items())},
            'images': shared_images(inputs['beech'], BEECH_P5_FORMS, BEECH_P5_IMAGES),
        }
    elif inputs['beech'] is not None:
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
    for sp, profile in BROWSER_TREES.items():
        w = workshop_of(sp)
        if SPECIES[sp].get('splitStem') and inputs[w] is not None:
            entries.update(browser_entries(sp, inputs[w]))
            facts[w] = {'status': 'Owner-approved for stand wiring, visual review pending',
                        'images': shared_images(inputs[w], profile['forms'], profile['images'])}
    if inputs['oak'] is not None and not SPECIES['sessile-oak'].get('splitStem'):
        oak_manifest = json.loads(inputs['oak'][OAK_MANIFEST])
        entries.update(check_oak_manifest(oak_manifest))
        facts['oak'] = {
            'workshopStatus': oak_manifest['status'],
            'asset': oak_manifest['asset'],
            'images': oak_embedded_images(inputs['oak']),
        }
    if inputs['pilot'] is not None and not SPECIES['sitka-spruce'].get('splitStem'):
        manifest = json.loads(inputs['pilot'][MANIFEST])
        entries.update(check_manifest(manifest))
        facts['pilot'] = {
            'status': manifest['status'],
            'images': sitka_embedded_images(inputs['pilot']),
        }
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
            for slot in sorted(spec['lodFiles']):
                rel = model_file(spec, stem, spec['lodFiles'][slot])
                if rel not in parsed:
                    prims, used_images = parse_tree_glb(rel, files[rel], spec, impostor_material, files)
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
                    joint = None
                    if spec.get('splitStem'):
                        joint = check_split_stem(sp, rel, prims, entries[rel], reference)
                    elif workshop_of(sp) == 'oak':
                        # Locked oak Pass 4 uses a maximum-radius reference.
                        got = (min(crown_y), max(crown_y), crown_r, min(trunk_y))
                        want = (reference['crownBaseM'], reference['heightM'], reference['crownRadiusM'], -OAK_TRUNK_BURIAL_M)
                        if any(abs(g - w) > OAK_ENVELOPE_TOLERANCE_M for g, w in zip(got, want)):
                            die('%s geometry envelope %r differs from the reference %r' % (rel, got, want))
                    beech_measured = None
                    if workshop_of(sp) == 'beech' and BEECH_PASS == 5:
                        # Beech Pass 5: the display reference (manifest height and visible crown radius, crown base and DBH measured
                        # on the parsed geometry) must equal the pinned BEECH_P5_FORMS reference exactly.
                        beech_measured, beech_leaf = measure_beech_p5_form(rel, prims, entries[rel])
                        if beech_measured != reference:
                            die('%s measured reference %r differs from the pinned %r' % (rel, beech_measured, reference))
                    elif workshop_of(sp) == 'beech':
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
                                   'envelope': envelope, 'joint': joint}
                info = parsed[rel]
                key = '%s:%s:%d' % (sp, variant, slot)
                models[key] = {'kind': 'living-tree', 'speciesId': sp, 'variant': variant, 'lod': slot, 'source': rel,
                               'sourceSha256': glb_pin(sp, rel), 'reference': dict(reference),
                               'triangles': info['tri']['Total'], 'primitives': info['encoded']}
                stat = {'key': key, 'source': rel, 'sha256': glb_pin(sp, rel), 'bytes': len(files[rel]), 'triangles': info['tri'],
                        'vertices': info['vertices'], 'primitives': info['primitives'], 'measuredEnvelopeM': info['envelope']}
                if spec.get('splitStem'):
                    models[key]['stemJointM'] = info['joint']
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
            if raw[:2] == b'\xff\xd8':  # JPEG (embedded GLB image without an extension)
                w, ht, ch = jpeg_info(raw)
                mime, mean = 'image/jpeg', None  # no stdlib JPEG decoder: the runtime guards a null meanHex
            else:
                png_info(raw)
                pw, ph, ch, px = pa.png_decode(raw)
                w, ht = pw, ph
                mime, mean = 'image/png', pa.mean_hex(pw, ph, ch, px)
            meta = {'width': w, 'height': ht, 'channels': ch, 'colorSpace': 'linear' if role == 'normal' else 'srgb',
                    'meanHex': mean, 'role': role, 'sha256': h, 'mime': mime}
            textures[key] = {'meta': meta, 'uri': 'data:%s;base64,%s' % (mime, base64.b64encode(raw).decode('ascii'))}
            tex_stats.append({'key': key, 'file': f, 'sha256': h, 'bytes': len(raw), 'size': '%dx%d' % (w, ht), 'channels': ch,
                              'role': role, 'mime': mime, 'glbImage': img_name, 'embedded': True,
                              'sharedWith': None,
                              'byteIdenticalToGlbImageIn': len(glb_images_match.get(img_name, ()))})
    sitka = SPECIES['sitka-spruce']
    oak = SPECIES['sessile-oak']
    beech = SPECIES['beech']
    files_pins = {}
    for pins in GLB_PINS.values():
        files_pins.update(pins)
    meta = {
        'format': 'ccf-view25d-trees/2',
        'source': {'workshop': SITKA_WORKSHOP, 'beechWorkshop': BEECH_P5_WORKSHOP if BEECH_PASS == 5 else BEECH_WORKSHOP, 'oakWorkshop': OAK_WORKSHOP,
                   'files': {k: v for k, v in sorted(files_pins.items())}},
        'species': sorted(SPECIES),
        'materials': {k: v for k, v in sorted(materials.items())},
        # Sitka Pass 7 and its locked Pass 6 fallback share the art variant -> growth form map
        # and the edge form's open side (+X). Single full-quality tier, no impostor. Presentation data only.
        'sitka': {
            'pass': sitka['pass'],
            'formOfVariant': {v: f['form'] for v, f in sitka['forms'].items()},
            'forms': {form: {'variant': f['variant'], 'reference': dict(f['reference']), 'visibleHeightM': f['visibleHeightM']}
                      for form, f in sorted(SITKA_FORMS.items())},
            'edgeOpenSide': sitka['edgeOpenSide'],
        },
        # Sessile oak Pass 5 and its locked Pass 4 fallback: variant key -> growth form (the three art variants draw the woodland / interior form; 'open' is the
        # open-grown / edge form chosen by the stand view's exposed-boundary rule) and the measured reference per form.
        # Single full-quality tier, no impostor. Presentation only.
        'oak': {
            'pass': oak['pass'],
            'formOfVariant': {v: f['form'] for v, f in oak['forms'].items()},
            'forms': {form: {'variant': f['variant'], 'reference': dict(f['reference']), 'seed': f['seed']} for form, f in OAK_FORMS.items()},
            'trunkBurialM': OAK_TRUNK_BURIAL_M,
        },
        # European beech (Pass 5, or the Pass 4 R6 fallback): variant key -> growth form (the three art variants draw the woodland /
        # interior form; 'open' is the exposed open-grown form chosen by the stand view's exposed-boundary rule, as for oak) and the
        # display reference of each form. One full-quality tier, no impostor. Presentation only.
        'beech': beech_meta_block(beech),
        # The LOD tiers shipped for every species: LOD0 only (SHIPPED_LODS; lod0_only()).
        'treeLods': list(SHIPPED_LODS),
        'views': blob.views,
        'models': models,
    }
    for sp, key, source in [('sessile-oak', 'oak', 'oakWorkshop'), ('sitka-spruce', 'sitka', 'workshop')]:
        if SPECIES[sp].get('splitStem'):
            profile = BROWSER_TREES[sp]
            meta['source'][source] = profile['workshop']
            meta[key]['forms'] = {name: {'variant': f['variant'], 'reference': f['reference']}
                                  for name, f in profile['forms'].items()}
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
             '// Offline conversion of the realistic Sitka spruce Pass %d (interior / edge / open-grown), sessile oak Pass %d (woodland /'
             % (SPECIES['sitka-spruce']['pass'], SPECIES['sessile-oak']['pass']),
             '// open-grown) and European beech %s (woodland / open-grown) stand trees: ONE full-quality model (tier 0) per growth' % (
                 'Pass 4 R6' if BEECH_PASS == 4 else 'Pass 5'),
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
    """Every non-TREES generated block still matches the SHA-256 / size pinned for it (byte-identical), and
    the blocks keep their order (REGEN last)."""
    results = []
    for name, prov_file in OTHER_BLOCKS:
        if name == 'HEDGEBANK':
            pin = HEDGEBANK_PASS2
        elif name == 'HEDGEROW':
            pin = HAWTHORN_SPRING
        else:
            pin = json.loads(open(os.path.join(HERE, prov_file), 'rb').read())['output']
        block = block_text(text, name)
        raw = block.encode('utf-8') if block is not None else b''
        good = block is not None and pa.sha256(raw) == pin['generatedBlockSha256'] and len(raw) == pin['generatedBlockBytes']
        results.append((name, prov_file, good, pa.sha256(raw), len(raw)))
    order = [text.find('// ==== BEGIN GENERATED %s PAYLOAD' % n) for n in ('ASSET', 'GROUND', 'PINE', 'TREES', 'HEDGEROW', 'HEDGEBANK', 'DEADWOOD', 'REGEN')]
    ordered = all(a >= 0 for a in order) and order == sorted(order) and text.endswith('// ==== END GENERATED REGEN PAYLOAD ==== //\n')
    return results, ordered


def beech_p5_provenance(prov, facts, rebuilt, file_record):
    """Pass 5 build: rewrites the beech wording of the shared provenance fields and adds europeanBeechPass5 plus the
    europeanBeechPass4Fallback record (the R6 pins, content pin and where its packed bytes live)."""
    beech = SPECIES['beech']
    src = prov['source']

    def swap(text, old, new):
        if old not in text:
            die('provenance text to rewrite for Pass 5 not found: %r' % old[:60])
        return text.replace(old, new)

    prov['manifestAtGeneration']['sha256']['beech'] = BEECH_P5_MANIFEST_SHA256 if 'beech' in rebuilt else None
    prov['command'] = ('python3 -I -B Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-trees.py '
                       '[--oak-workshop <sessile-oak-pass4>] [--beech-workshop <european-beech-pass5-browser>] '
                       '[--workshop <sitka-spruce-pass6>]  (Pass 4 R6 fallback: --beech-pass 4 --beech-workshop '
                       '<European-Beech-Pass4-20261212>)')
    src['beechWorkshop'] = (BEECH_P5_WORKSHOP_PATH + ' (owner asset workshop; exports/ only: the two Pass 5 GLBs, the four PNGs '
                            'under exports/textures/ they reference, and asset-manifest.json): European beech Pass 5, woodland and '
                            'exposed open-grown forms')
    src['beechWorkshopRoot'] = ('passed as --beech-workshop (read only, never written). Optional: without it the beech portion is '
                                'carried over under CARRY_SHA256[beech]')
    src['beechManifestSha256'] = BEECH_P5_MANIFEST_SHA256
    src['referenceNote'] = swap(src['referenceNote'],
        'Beech Pass 4 R6: per form, heightM / dbhM / crownBaseM / crownRadiusM MEASURED by this packer on the parsed geometry '
        '(europeanBeechPass4.referenceMethod).',
        'Beech Pass 5: per form, heightM = the manifest height above soil and crownRadiusM = the manifest\'s measured visible '
        'crown radius; crownBaseM / dbhM measured by this packer on the parsed geometry (europeanBeechPass5.referenceMethod).')
    src['statusNote'] = swap(src['statusNote'],
        'European beech Pass 4 R6 (woodland + open-grown) is OWNER APPROVED + LOCKED in its own workshop manifest (approval.locked, '
        '2026-12-13; europeanBeechPass4.approval).',
        'European beech Pass 5 (woodland + open-grown) is owner-approved for 2.5D wiring by task packet (2026-12-14; '
        'europeanBeechPass5.integration; the read-only workshop report still reads "decision pending"); the owner-locked Pass 4 R6 '
        'pair is kept as the explicit fallback (europeanBeechPass4Fallback).')
    src['licenceNote'] = swap(src['licenceNote'],
        'Beech Pass 4 R6: the beech workshop manifest inputs (own Blender Python growth / spray scripts; leaf surface from ambientCG '
        'LeafSet005, CC0 1.0, redrawn as beech outlines; bark from Poly Haven chinese_hackberry_bark, CC0 1.0, regraded; neither '
        'source is a beech scan).',
        'Beech Pass 5: european-beech-pass5-browser reports/PROVENANCE-AND-LICENCES.md (meshes, bark, leaf outlines, veins and '
        'normal maps are original procedural work: Blender Python build plus NumPy / Pillow painted PNGs; no scanned or third-party '
        'inputs; no public distribution licence is granted by that document).')
    prov['closeUpOnly']['rule'] = swap(prov['closeUpOnly']['rule'],'beech Pass 4 R6 (2 forms)', 'beech Pass 5 (2 forms)')
    prov['materialMapping']['bark'] = swap(prov['materialMapping']['bark'],
        'Beech Pass 4 R6: ONE MeshLambertMaterial beech-bark shared by trunk and crown branches of both forms (2k bark maps, normal '
        'scale 1.0, vertexColors).',
        'Beech Pass 5: ONE MeshLambertMaterial beech-bark (Silver bark: the Trunk node, i.e. stem and every branch) shared by both '
        'forms (1k bark PNG maps, normal scale 1.0, vertexColors).')
    prov['notEmbedded']['metallic-roughness-maps'] = (
        'the four MR maps of Sitka (plate-mr / spray-mr) and Oak (oak_bark_mr_1k / oak_leaf_mr_1k) are verified against their pins '
        'and not embedded (Lambert materials ignore roughness / metallic); Beech Pass 5 has no MR maps.')
    prov['materialMapping']['ignored'] = ('roughness/metallic maps and KHR_materials_specular (Lambert materials ignore them; the four '
                                          'Sitka / oak MR maps are verified against their pins and omitted from the bundle; beech '
                                          'Pass 5 has none)')
    prov['notEmbedded']['lod1-lod2'] = 'none exist for Sitka Pass 6, Oak Pass 4 or Beech Pass 5 (single full-quality tier 0 only).'
    prov['notEmbedded']['workshop-sources'] = (
        'workshop blend / blender, sources, refs / references, comparisons, renders, reports, scripts, work, browser-preview and '
        'archive files are never read or packed (only exports/ GLBs + asset-manifest.json, and for beech Pass 5 its four '
        'exports/textures/ PNGs, are read).')
    prov['europeanBeechPass5'] = {
        'workshop': BEECH_P5_WORKSHOP_PATH,
        'species': BEECH_P5_SPECIES_LATIN,
        'status': facts['beech']['status'],
        'integration': dict(BEECH_P5_INTEGRATION),
        'formOfVariant': {v: f['form'] for v, f in beech['forms'].items()},
        'formRule': 'Unchanged from Pass 4 R6: the three art variants mature / dominant / suppressed (display hash) draw the woodland '
                    '(interior) form; the model key beech:open:0 is the exposed open-grown form, drawn when the nearest EXPOSED '
                    'boundary of the tree\'s rack is within max(OAK_OPEN_EDGE_MIN_M, engine crownRadiusM) (geometry.js oakGrowthFormAt '
                    '/ rackExposedEdges, the oak rule). Countryside hedgerow beeches draw the woodland form narrowed to the surround '
                    'clearance envelope (surround.js unchanged). Presentation only: engine heightM / dbhCm / crownBaseM / radiusM '
                    'scale both forms and nothing flows back to the engine.',
        'forms': {form: {
            'variant': f['variant'],
            'label': f['label'],
            'file': file_record(f['file']),
            'reference': dict(f['reference']),
            'workshopMeasured': json.loads(json.dumps(facts['beech']['workshopMeasured'][form])),
        } for form, f in sorted(BEECH_P5_FORMS.items())},
        'referenceMethod': 'display reference per form, metres rounded to 1 mm (measure_beech_p5_form): heightM = the workshop manifest '
                           'boundsM max Y (height above soil; equal to the highest Crown vertex); crownRadiusM = the manifest\'s '
                           'measured visible crown radius, (dimensionsXYZM X + Z) / 4; crownBaseM = 2nd percentile of the Summer sprays '
                           'triangle-centre heights; dbhM = area-equivalent diameter of the Trunk cross-section at 1.3 m. The parsed '
                           'geometry must reproduce the manifest boundsM (1e-5 m) and the 5 cm stem burial.',
        'workshopMeasured': json.loads(json.dumps(facts['beech']['workshopMeasured'])),
        'images': json.loads(json.dumps(facts['beech']['images'])),
        'sharedTextures': 'both GLBs reference the same four PNGs under exports/textures/ by relative URI (images[].referencedBy). '
                          'The packer reads each PNG ONCE for the species and embeds it once (beech-bark, beech-bark-normal, '
                          'beech-foliage, beech-foliage-normal), shared by both forms and every beech instance through the two runtime '
                          'materials beech-bark and beech-foliage. There are no metallic-roughness maps.',
        'woodInTrunk': 'All beech wood (stem and every branch) is in the Trunk node; the Crown node holds only the leaf sprays. The two '
                       'nodes stay separate and are scaled independently by engine values (trunk [D/d, H/h, D/d]; crown spans crown '
                       'base -> height at R/r), exactly as for every other TREES species.',
        'tier': 'one full-quality tier (tier 0) per form, drawn at every zoom level; no LOD1 / LOD2 exists',
        'trunkBurialM': BEECH_P5_TRUNK_BURIAL_M,
        'materials': 'Silver bark (Trunk, OPAQUE, normal scale 1.0) -> beech-bark; Summer sprays (Crown, MASK cutoff 0.45, double-sided) '
                     '-> beech-foliage, cut out at 0.45 like every TREES beech cut-out, with the spray normal map beech-foliage-normal at '
                     'the GLB normal scale 1.0. The authored GLB UVs, vertex normals and float COLOR_0 shading are kept (vertexColors: '
                     'true); no lighting or engine change.',
        'supersedes': 'European beech Pass 4 R6 (woodland + open-grown, owner approved + locked 2026-12-13), kept as the explicit '
                      'fallback (europeanBeechPass4Fallback)',
    }
    prov['europeanBeechPass4Fallback'] = {
        'workshop': 'CCF-Asset-Workshop/' + BEECH_WORKSHOP,
        'asset': BEECH_ASSET,
        'revision': BEECH_REVISION,
        'status': BEECH_WORKSHOP_STATUS,
        'manifestSha256': BEECH_MANIFEST_SHA256,
        'glbSha256': dict(sorted(BEECH_GLB_SHA256.items())),
        'imageSha256': {name: sha for name, (_, sha) in sorted(BEECH_IMAGES.items())},
        'references': {form: dict(f['reference']) for form, f in sorted(BEECH_FORMS.items())},
        'contentSha256': CARRY_SHA256_BEECH[4],
        'packedAt': dict(BEECH_P4_PACKED_AT),
        'rebuild': 'python3 -I -B Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-trees.py --beech-pass 4 '
                   '--beech-workshop <European-Beech-Pass4-20261212>: rebuilds the R6 beech portion under contentSha256; with the '
                   'geometry.js / trees-provenance.json of packedAt.commit, --check reproduces that TREES block byte for byte.',
        'runtimeFallback': 'unchanged: if the TREES textures fail to decode, living beech falls back to the V2 living beech models '
                           '(geometry.js createAssetPrimitives; diagnostics draws=v2-fallback).',
    }


def browser_provenance(prov, facts, rebuilt, file_record):
    """Update shared descriptions only for builds with new forms. Locked builds reproduce the old provenance."""
    src = prov['source']
    oak = SPECIES['sessile-oak']
    sitka = SPECIES['sitka-spruce']
    for sp, key, old_key, source, pin, old_glbs in (
            ('sessile-oak', 'sessileOakPass5', 'sessileOakPass4', 'oakWorkshop', 'oakManifestSha256', OAK_GLB_SHA256),
            ('sitka-spruce', 'sitkaPass7', 'sitkaPass6', 'workshop', 'manifestSha256', GLB_SHA256)):
        spec = SPECIES[sp]
        if not spec.get('splitStem'):
            continue
        profile = BROWSER_TREES[sp]
        w = workshop_of(sp)
        del prov[old_key]
        src[source] = '<WORKSHOP_ROOT>/' + profile['workshop']
        src[pin] = profile['manifest']
        generation = prov['manifestAtGeneration']
        generation['sha256'][sp] = profile['manifest'] if sp in rebuilt else None
        generation['status'][sp] = facts[w]['status']
        prov[key] = {
            'workshop': src[source], 'status': facts[w]['status'],
            'forms': {form: {'variant': f['variant'], 'reference': f['reference'], 'file': file_record(f['file'])}
                      for form, f in profile['forms'].items()},
            'formOfVariant': {v: f['form'] for v, f in spec['forms'].items()},
            'trunkBurialM': 0.05, 'images': facts[w]['images'],
            'sharedTextures': 'Four pinned relative PNGs shared across all forms, embedded once per species.',
            'licence': 'Original procedural meshes and maps. See reports/PROVENANCE-AND-LICENCES.md. No public licence granted.',
        }
        if w == 'pilot':
            prov[key]['edgeOpenSide'] = '+X toward the nearest rack boundary, with bounded yaw variation'
        else:
            prov[key]['formRule'] = 'Open on exposed rack boundaries, woodland in the interior and hedgerows.'
        prov[old_key + 'Fallback'] = {
            'packedAt': LOCKED_PACK, 'contentSha256': LOCKED_CARRY_SHA256[sp], 'glbSha256': old_glbs,
            'check': 'With geometry.js and trees-provenance.json from packedAt.commit, run pack-trees.py --oak-pass 4 --sitka-pass 6 --check',
        }
    prov['command'] = ('python3 -I -B pack-trees.py --oak-pass %d --sitka-pass %d --beech-pass %d '
                       '[--oak-workshop <root>] [--sitka-workshop <root>] [--beech-workshop <root>]'
                       % (oak['pass'], sitka['pass'], BEECH_PASS))
    src['referenceNote'] = ('Oak P5 and Sitka P7 use manifest heightAboveGroundM and crownBaseM, Sitka sprayRadiusM and '
                            'oak (X + Z span) / 4. DBH is the area-equivalent diameter of the connected stem tube at 1.3 m. '
                            'Display references rounded to 1 mm. stemJointM is the shared wood ring in the source meshes. '
                            'See the beech record for its separate measurements.')
    src['statusNote'] = 'Stand wiring only. See each species record for its approval and fallback.'
    src['licenceNote'] = 'See species records and workshop reports. Publication requires separate owner approval.'
    prov['closeUpOnly'].update(rule='One full-quality tier per form at every zoom, including Stand Inspection.',
                               performanceNote='Runtime cost requires separate profiling.')
    prov['materialMapping'] = {
        'bark': 'Lambert with vertex colours. Oak branches have a separate multiplier on the same bark maps. Sitka shares bark.',
        'foliage': 'Double-sided Lambert with vertex colours and normal maps. Oak cutoff 0.50, Sitka and beech 0.45.',
    }
    prov['notEmbedded'] = {'workshop-sources': 'Only pinned exports are read. No lower tiers or metallic-roughness maps shipped.'}


def build_provenance(resolved, block, stats, facts, rebuilt):
    sitka = SPECIES['sitka-spruce']
    oak = SPECIES['sessile-oak']
    beech = SPECIES['beech']
    beech_status = facts['beech']['status'] if BEECH_PASS == 5 else facts['beech']['approval']['status']
    statuses = {'sitka-spruce': facts['pilot']['status'], 'beech': beech_status, 'sessile-oak': OAK_INTEGRATION['status']}
    model_by_source = {m['source']: m for m in stats['models']}

    def file_record(rel):
        m = model_by_source[rel]
        return {'file': rel, 'sha256': m['sha256'], 'bytes': m['bytes'], 'triangles': m['triangles']}

    glb_pins = {}
    tex_pins = {}
    for w in ('pilot', 'beech', 'oak'):
        glb_pins.update(GLB_PINS[w])
        tex_pins.update(TEXTURE_PINS[w])
    prov = {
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
                   '[--oak-workshop <sessile-oak-pass4>] [--beech-workshop <European-Beech-Pass4-20261212>] '
                   '[--workshop <sitka-spruce-pass6>]',
        'source': {
            'workshop': SITKA_WORKSHOP + ' (owner asset workshop; exports/ only: three Pass 6 GLBs and asset-manifest.json): Sitka spruce Pass 6',
            'workshopRoot': 'passed as --workshop / --sitka-workshop (read only, never written). Optional: without it the Sitka portion of the '
                            'TREES block is carried over byte-for-byte from the committed geometry.js under CARRY_SHA256[sitka-spruce]',
            'beechWorkshop': 'CCF-Asset-Workshop/' + BEECH_WORKSHOP + ' (owner asset workshop; exports/ only: the two R6 GLBs and '
                             'asset-manifest.json): European beech Pass 4 R6, woodland and exposed open-grown forms',
            'beechWorkshopRoot': 'passed as --beech-workshop (read only, never written). Optional: without it the beech portion is '
                                 'carried over under CARRY_SHA256[beech]',
            'oakWorkshop': OAK_WORKSHOP + ' (owner asset workshop; exports/ only: the two master Pass 4 GLBs and asset-manifest.json; '
                           'exports/candidates/ ignored): sessile oak Pass 4, woodland and open-grown forms',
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
            'referenceNote': 'Sitka Pass 6: per growth form, exact measured dimensions from exports/asset-manifest.json (height, dbh, '
                             'visibleBase, crownRadius at 0.45 alpha cutoff). Oak Pass 4: EXACTLY the workshop manifest '
                             'glbs[].referenceDimensionsM (the crown geometry spans crown base -> height and reaches crown radius; '
                             'checked on the parsed geometry). Beech Pass 4 R6: per form, heightM / dbhM / crownBaseM / crownRadiusM '
                             'MEASURED by this packer on the parsed geometry (europeanBeechPass4.referenceMethod). Trunk / crown '
                             'scaling (tree-manifest.js treeTransforms) is driven strictly by engine heightM / dbhCm / crownBaseM / '
                             'radiusM, with open-grown oak crown aspect harmonisation in the display layer only. Art calibration only, '
                             'not engine data.',
            'statusNote': 'Sitka spruce Pass 6 is OWNER APPROVED + LOCKED (2026-12-14; three full-detail forms). European beech '
                          'Pass 4 R6 (woodland + open-grown) is OWNER APPROVED + LOCKED in its own workshop manifest (approval.locked, '
                          '2026-12-13; europeanBeechPass4.approval). Sessile oak Pass 4 master GLBs (woodland 18,000 tris + open 21,999 '
                          'tris) are owner-approved and locked for single-tier integration (2026-12-14; sessileOakPass4.integration); '
                          'the read-only workshop manifest still carries its pre-sign-off WORKSHOP CANDIDATE string.',
            'licenceNote': 'Sitka Pass 6: sitka-spruce-pass6 reports/SITKA-PASS6-REPORT.md (all geometry and 1k/2k bark + needle maps '
                           'original, procedural Blender). Oak Pass 4: sessile-oak-pass4 reports/PASS4-REPORT.md (own Blender Python '
                           'growth + leaf-spray scripts; foliage from ambientCG LeafSet016 CC0 1.0 regraded; bark from Poly Haven '
                           'jolcham_oak_bark_01 CC0 1.0). Beech Pass 4 R6: the beech workshop manifest inputs (own Blender Python growth / '
                           'spray scripts; leaf surface from ambientCG LeafSet005, CC0 1.0, redrawn as beech outlines; bark from Poly '
                           'Haven chinese_hackberry_bark, CC0 1.0, regraded; neither source is a beech scan). Publication/licensing '
                           'acceptance is a separate owner gate.',
        },
        'variantMapping': {sp: {v: variant_spec(spec, v)[0] for v in species_variants(spec)} for sp, spec in SPECIES.items()},
        'lodSlots': {sp: {str(k): 'lod%d' % spec['lodFiles'][k] for k in SHIPPED_LODS} for sp, spec in SPECIES.items()},
        'closeUpOnly': {
            'task': 'inspect-cleanup-and-closeup-trees-only (2026-12-11); single-tier standard (Roadmap v1.58)',
            'rule': 'Every stand tree is drawn with its single full-quality tier-0 model at every zoom; the stand view has no LOD '
                    'switching. Sitka Pass 6 (3 forms), sessile oak Pass 4 (2 master forms; 12k candidates ignored) and European '
                    'beech Pass 4 R6 (2 forms) each ship one full-detail GLB per growth form (tier 0) with zero LOD1 / LOD2 or '
                    'impostor assets.',
            'droppedModels': stats['droppedModels'],
            'droppedMaterials': stats['droppedMaterials'],
            'droppedTextures': stats['droppedTextures'],
            'performanceNote': 'single-tier highest-quality models are the owner\'s choice; high alpha-cutout overdraw on Sitka Pass 6 '
                               'and live GPU frame cost are profiled separately in Edge rather than by this packer.',
        },
        # The Pass 4 R6 section exactly as the R6 lane wrote it (fallback builds only; Pass 5 builds record
        # europeanBeechPass5 and europeanBeechPass4Fallback instead, see beech_p5_provenance).
        'europeanBeechPass4': None if BEECH_PASS == 5 else {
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
        'sessileOakPass4': None if oak.get('splitStem') else {
            'workshop': OAK_WORKSHOP,
            'workshopAsset': facts['oak']['asset'],
            'workshopStatus': facts['oak']['workshopStatus'],
            'status': OAK_INTEGRATION['status'],
            'integration': dict(OAK_INTEGRATION),
            'formOfVariant': {v: f['form'] for v, f in oak['forms'].items()},
            'formRule': 'The three art variants mature / dominant / suppressed (display hash) all draw the woodland (interior) form; '
                        'the model key sessile-oak:open:0 is the open-grown / edge form. The stand view draws a living oak with the open '
                        'form when the nearest EXPOSED boundary of its rack is within max(OAK_OPEN_EDGE_MIN_M, engine crownRadiusM) '
                        '(geometry.js oakGrowthFormAt / rackExposedEdges): a boundary shared with an adjoining shown rack lies inside '
                        'continuous woodland, so oaks beside it keep the woodland form. The countryside hedgerow oaks keep the woodland '
                        'form so surround clearance stays untouched. Presentation only: engine heightM / dbhCm / crownBaseM / radiusM '
                        'drive trunk and crown scaling, with Option (a) open-grown crown aspect harmonisation preventing extreme vertical '
                        'stretch on open-grown oak instances.',
            'forms': {form: {
                'variant': f['variant'],
                'label': f['label'],
                'file': file_record(f['file']),
                'reference': dict(f['reference']),
                'seed': f['seed'],
            } for form, f in sorted(OAK_FORMS.items())},
            'triangleBudget': list(OAK_TRIANGLE_BUDGET),
            'trunkBurialM': OAK_TRUNK_BURIAL_M,
            'referenceSource': 'oak manifest glbs[].referenceDimensionsM (woodland 20.0 / 0.40 / 8.0 / 3.2 m; open 16.0 / 0.68 / 3.0 / '
                               '6.0 m), matching measuredAfterReimport (crownZMin = crown base, crownZMax = height, crownRadiusMax = '
                               'crown radius, trunkZMin = -0.05); the parsed geometry is checked against them within %.3f m' % OAK_ENVELOPE_TOLERANCE_M,
            'glbImages': json.loads(json.dumps(facts['oak']['images'])),
            'notEmbeddedImages': list(OAK_NOT_EMBEDDED_IMAGES),
            'notPacked': list(OAK_NOT_PACKED),
            'tier': 'one full-quality master tier (tier 0) per form, drawn at every zoom level; 12k candidates ignored',
            'materials': 'M_OakBark (Trunk, OPAQUE, normal scale 1.0) -> sessile-oak-bark; M_OakBranch (Crown boughs, OPAQUE, 1.0) -> '
                         'sessile-oak-branch on the same bark maps; M_OakFoliage (Crown, MASK cutoff 0.5, double-sided) -> '
                         'sessile-oak-foliage with oak_leaf_normal_2k (normal scale 1.0). RGB float COLOR_0 tints (calibrated overcast '
                         'Irish green and interior AO / shade darkening) are preserved intact and active via vertexColors: true.',
            'sharedTextures': 'both master GLBs embed the same six images byte-for-byte (glbImages). The four Lambert maps (1k bark '
                              'basecolor/normal, 2k leaf basecolor/normal) are embedded ONCE and shared by both forms and every oak '
                              'instance; the two metallic-roughness maps are verified only.',
            'supersedes': 'sessile oak Pass 3 (interior / open-grown LOD0, integrated 2026-12-12)',
        },
        'sitkaPass6': None if sitka.get('splitStem') else {
            'workshop': SITKA_WORKSHOP,
            'status': facts['pilot']['status'],
            'formOfVariant': {v: f['form'] for v, f in sitka['forms'].items()},
            'formMappingRule': 'Deterministic art-variant mapping (presentation only, no forestry class): the stand view picks the art '
                               'variant mature / dominant / suppressed from the stable display hash of the tree ID, exactly as for the '
                               'other species, and the variant selects the growth-form model: mature -> interior, dominant -> edge, '
                               'suppressed -> open. Engine heightM / dbhCm / crownBaseM / radiusM scale every form.',
            'forms': {form: {
                'variant': f['variant'],
                'label': f['label'],
                'file': file_record(f['file']),
                'reference': dict(f['reference']),
                'visibleHeightM': f['visibleHeightM'],
            } for form, f in sorted(SITKA_FORMS.items())},
            'glbImages': json.loads(json.dumps(facts['pilot']['images'])),
            'notEmbeddedImages': list(SITKA_NOT_EMBEDDED_IMAGES),
            'sharedTextures': 'all three Pass 6 GLBs embed the same six PNGs byte-for-byte (glbImages). The four Lambert maps (1k '
                              'plate-color, 1k plate-normal, 2k spray-color, 2k spray-normal) are embedded ONCE and shared by all three '
                              'forms and every Sitka instance; the two metallic-roughness maps (plate-mr, spray-mr) are verified only.',
            'tier': 'one full-quality tier (tier 0) per form, drawn at every zoom level; Pass 5 LOD1 / LOD2 and impostors retired',
            'edgeOrientation': 'The edge form\'s open (light) side is glTF +X. The stand view yaws every edge-form tree so +X points out of '
                               'its rack, along the outward normal of the nearest rack boundary edge (toward open ground, the neighbouring '
                               'rack or the extraction rack between racks), plus a subtle deterministic per-tree yaw variation from the '
                               'display hash (SITKA_EDGE_YAW_JITTER_RAD in geometry.js). Interior and open-grown forms keep the display-hash '
                               'yaw (no preferred facing).',
            'materials': 'Sitka scales (Trunk, OPAQUE, normal scale 1.12) -> sitka-spruce-bark (plate-color + plate-normal); Sitka '
                         'needles (Crown, MASK cutoff 0.45, double-sided, normal scale 0.84) -> sitka-spruce-foliage (spray-color + '
                         'spray-normal). Linear uint8-normalised RGBA COLOR_0 (alpha 255) is preserved as RGB vertex colours.',
            'supersedes': 'Sitka spruce Pass 5 (LOD0/LOD1/LOD2 + impostors, Realistic-Tree-Pilot-20261202)',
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
            'bark': 'Sitka Pass 6: ONE MeshLambertMaterial sitka-spruce-bark (Sitka scales, 1k plate-color + plate-normal, GLB normal '
                    'scale 1.12, vertexColors). Oak Pass 4: sessile-oak-bark (M_OakBark, Trunk) and sessile-oak-branch (M_OakBranch, '
                    'Crown boughs), both sampling the shared 1k oak bark maps at normal scale 1.0 with vertexColors. Beech Pass 4 R6: '
                    'ONE MeshLambertMaterial beech-bark shared by trunk and crown branches of both forms (2k bark maps, normal scale 1.0, '
                    'vertexColors).',
            'foliage': 'one MeshLambertMaterial per species: map=<species>-foliage (sRGB 2k PNG, DoubleSide, vertexColors) + leaf/spray '
                       'normal map (<species>-foliage-normal): Sitka alphaTest 0.45 / normal scale 0.84, Oak alphaTest 0.50 / normal '
                       'scale 1.0, Beech alphaTest 0.45 / normal scale 1.0.',
            'ignored': 'roughness/metallic maps and KHR_materials_specular (Lambert materials ignore them; all six MR maps are verified '
                       'against their pins and omitted from the bundle)',
        },
        'embeddedModels': stats['models'],
        'embeddedTextures': stats['textures'],
        'notEmbedded': {
            'candidates-12k': 'sessile-oak-pass4 exports/candidates/*-12k.glb are never read or packed (sessileOakPass4.notPacked).',
            'metallic-roughness-maps': 'all six MR maps (Sitka plate-mr / spray-mr, Oak oak_bark_mr_1k / oak_leaf_mr_1k, Beech '
                                       'beech_bark_mr_2k / beech_leaf_mr_2k) are verified against their pins and not embedded (Lambert '
                                       'materials ignore roughness / metallic).',
            'lod1-lod2': 'none exist for Sitka Pass 6, Oak Pass 4 or Beech Pass 4 R6 (single full-quality tier 0 only).',
            'workshop-sources': 'workshop blend / blender, sources, refs / references, comparisons, renders, reports, scripts, work, '
                                'archive and textures/ working copies (only exports/ GLBs + asset-manifest.json are read) are never '
                                'read or packed.',
        },
    }
    if BEECH_PASS == 5:
        del prov['europeanBeechPass4']
        beech_p5_provenance(prov, facts, rebuilt, file_record)
    if oak.get('splitStem') or sitka.get('splitStem'):
        browser_provenance(prov, facts, rebuilt, file_record)
    return prov


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--oak-pass', type=int, choices=(4, 5), default=5)
    ap.add_argument('--sitka-pass', type=int, choices=(6, 7), default=7)
    ap.add_argument('--workshop', '--sitka-workshop', '--exports', dest='workshop', default=None,
                    help='Sitka workshop root (optional: without it Sitka is carried over, pinned)')
    ap.add_argument('--beech-workshop', dest='beech_workshop', default=None,
                    help='european-beech-pass5-browser root, or with --beech-pass 4 the European-Beech-Pass4-20261212 root '
                         '(optional: without it beech is carried over, pinned)')
    ap.add_argument('--beech-pass', dest='beech_pass', type=int, choices=BEECH_PASSES, default=BEECH_DEFAULT_PASS,
                    help='beech profile: 5 (default) or 4 (the locked Pass 4 R6 fallback)')
    ap.add_argument('--oak-workshop', dest='oak_workshop', default=None,
                    help='oak workshop root (optional: without it the oak is carried over, pinned)')
    ap.add_argument('--geometry', default=os.path.join(HERE, '..', 'geometry.js'))
    ap.add_argument('--check', action='store_true', help='verify geometry.js and trees-provenance.json are reproducible; write nothing')
    args = ap.parse_args()
    select_beech_pass(args.beech_pass)

    geometry_path = os.path.normpath(args.geometry)
    # Isolated Python (-I) excludes the script directory from sys.path.
    binary = runpy.run_path(os.path.join(os.path.dirname(__file__), 'binary_packs.py'))
    old = binary['read'](geometry_path)
    prov_path = os.path.join(HERE, 'trees-provenance.json')
    committed_prov = json.loads(open(prov_path, 'rb').read())
    inputs = {'pilot': None, 'beech': None, 'oak': None}
    resolved = {}
    for sp, number, root in [('sessile-oak', args.oak_pass, args.oak_workshop),
                             ('sitka-spruce', args.sitka_pass, args.workshop)]:
        profile = BROWSER_TREES[sp]
        if number == profile['pass']:
            select_browser_tree(sp)
            w = workshop_of(sp)
            if root:
                inputs[w] = read_workshop_inputs(root, w, GLB_PINS[w], TEXTURE_PINS[w], MANIFEST, profile['manifest'])
    if args.workshop and args.sitka_pass == 6:
        inputs['pilot'], resolved = read_inputs(args.workshop)
    if args.beech_workshop and BEECH_PASS == 5:
        # The two GLBs, the four shared PNGs they reference (exports/textures/) and the manifest, each pinned.
        inputs['beech'] = read_workshop_inputs(args.beech_workshop, 'beech', BEECH_P5_GLB_SHA256, BEECH_P5_TEXTURE_SHA256,
                                               BEECH_MANIFEST, BEECH_P5_MANIFEST_SHA256)
    elif args.beech_workshop:
        inputs['beech'] = read_workshop_inputs(args.beech_workshop, 'beech', BEECH_GLB_SHA256, {}, BEECH_MANIFEST,
                                               BEECH_MANIFEST_SHA256)
    if args.oak_workshop and args.oak_pass == 4:
        inputs['oak'] = read_workshop_inputs(args.oak_workshop, 'oak', OAK_GLB_SHA256, {}, OAK_MANIFEST, OAK_MANIFEST_SHA256)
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
    binary['generate'](geometry_path, new)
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
