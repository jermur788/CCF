#!/usr/bin/env python3
"""Offline converter: owner-approved realistic Sitka spruce (Pass 5), sessile oak (Pass 2 R2) and European beech
(Realistic-Tree-Pilot workshop) -> generated TREES payload block in view25d/geometry.js (tasks view25d-playtest-fixes-20261205,
view25d-sitka-pass5-20261210 and view25d-oak-pass2-20261211).

Standard library only. Nothing here runs in the browser. Reuses the GLB / quantisation / de-duplication helpers of
pack-assets.py (imported by path, like pack-pine.py) and writes its OWN generated block, between the PINE and HEDGEROW blocks,
so the V2 ASSET, GROUND, PINE, HEDGEROW, HEDGEBANK, DEADWOOD and REGEN blocks and their reproducibility checks stay
byte-identical (--check proves it against each block's own provenance pin).

The TREES block replaces the legacy V2 living-tree models of these three species IN PLACE: it uses the same model keys
(<species>:<variant>:<lod>), and the runtime (geometry.js createAssetPrimitives) lets these entries take precedence over the V2
ones while the TREES texture group is usable. The V2 block itself is kept byte-identical because it still supplies the V2
deadwood models (stump / snag / log fallbacks), the cut-end texture, the forest-floor composite and the V2 living fallback, and
because its committed bytes are pinned by provenance.json (test-workshop-payload.mjs).

Inputs (each pinned by SHA-256; any mismatch stops the run)
  - 24 living-tree GLBs: the nine Sitka spruce Pass 5 interactive LODs exports/sitka-spruce-mature{,-edge,-open}-lod{0,1,2}.glb
    (never the ~500k-triangle *-master.glb), the six sessile oak Pass 2 R2 interactive LODs
    exports/sessile-oak-mature{,-open}-lod{0,1,2}.glb (interior / woodland-grown and open-grown / edge forms; never the masters)
    and exports/beech-mature{,-s11,-s17}-lod{0,1,2}.glb;
  - 1k textures shared by every LOD of a species: textures/{sitka,oak-pass2,beech}/<sp>_bark_albedo_1k.jpg, <sp>_bark_nor_gl_1k.jpg
    and <sp>_foliage_albedo_1k.png, plus the three Sitka Pass 5 impostor atlases textures/sitka/sitka{,_edge,_open}_impostor_albedo.png
    and the two oak Pass 2 LOD2 crown-shell textures textures/oak-pass2/oak{,_open}_impostor_albedo.png.
    They are embedded once each, byte-for-byte (no re-encode). The Sitka bark normal map is byte-identical to the Scots pine
    lower-bark normal map already embedded in the PINE block (pine_bark_lower_nor_gl_1k.jpg); it is therefore NOT embedded a
    second time: the runtime shares the pine texture;
  - exports/asset-manifest.json, pinned to the owner-LOCKED manifest that carries both the locked Sitka Pass 5
    (sitkaPass5.approval.locked) and the locked sessile oak Pass 2 R2 (sessileOakPass2.approval.locked, 2026-12-10) and read for the
    reference dimensions, the measured visible crown radii and the per-file triangle counts / hashes (every value used is
    cross-checked against the constants below).
  Every input is located by its pin: first at its canonical workshop path, then at the archived copies listed in
  INPUT_FALLBACKS (identical bytes written by the workshop's own archive step; none are needed for the current pins). The
  canonical path stays the model's recorded source.

Deliberate choices (documented in assets/README.md and trees-provenance.json)
  - Variants: ASSET_TREE_VARIANTS mature / dominant / suppressed are art labels only. Sitka Pass 5 maps them deterministically to
    its three approved growth-form models: mature -> interior, dominant -> edge, suppressed -> open (presentation only; no forestry
    class is inferred). Oak Pass 2 R2 has two approved growth forms: the three art variants all draw the interior / woodland-grown
    form, and the extra model key sessile-oak:open:<lod> carries the open-grown / edge form, which the stand view selects for oaks
    whose crown reaches their rack boundary (display rule in geometry.js; the countryside hedgerow oaks keep the interior form).
    Beech uses mature / s11 / s17.
  - Sitka reference dimensions per form: the form's design heightM / dbhM / crownBaseM and, as crownRadiusM, the MEASURED visible
    crown radius (master, top-view alpha, p95: interior 2.85 m, edge 3.99 m, open 4.24 m; owner-locked 2026-12-10), so the
    existing assetTreeTransforms formula maps the visible crown onto the engine crown radius.
  - Oak reference dimensions per form: the form's design heightM / dbhM / crownBaseM (manifest sessileOakPass2.growthForms) and, as
    crownRadiusM, the MEASURED visible crown radius (master, white-sky top bake, p95: interior 4.11 m, open 8.30 m; owner-locked
    2026-12-10). Oak bark materials keep their authored normal scales: M_OakBark_1k (trunk, 2.6) -> sessile-oak-bark; M_OakBranch_1k
    (crown limbs, 1.6) -> sessile-oak-branch (same bark maps). The oak LOD2 is the workshop's opaque multi-lobe crown shell
    (M_OakImpostor / _Open: OPAQUE, double-sided, own texture keys sessile-oak-impostor-<form>); like the Sitka impostors it is an
    impostor material at runtime (alpha test 0.45 on an opaque RGB texture = fully opaque), so the crown-opacity aid reaches it.
  - Sitka LOD slot 2 is the workshop's own 120-triangle Pass 5 LOD2 (4 vertical impostor planes + opaque crown shell, Trunk 16 +
    Crown 104 triangles). It replaces the far LOD previously derived offline from LOD1 (718 triangles, owner-approved 2026-12-06
    for the pass-1 model) and the rule that the workshop impostor is not shipped (task packet view25d-sitka-pass5).
  - Sitka bark-like materials keep their authored normal scales: M_SitkaBark_1k (trunk stem, 3.2) -> material
    sitka-spruce-bark; M_SitkaBranch_1k (crown branch tubes) and M_SitkaDeadwood_1k (dead stubs below the crown), both 2.0 ->
    material sitka-spruce-branch. Both sample the same bark albedo + bark normal textures (no extra texture).
  - The impostor materials M_SitkaImpostor / _Edge / _Open (alphaMode MASK, double-sided, no normal map, no authored alphaCutoff
    = glTF default 0.5) get their own material + texture keys sitka-spruce-impostor-<form>, distinct from the LOD0/LOD1 needle
    atlas; the runtime cuts them out at ASSET_FOLIAGE_ALPHA_TEST 0.45 (the Pass 5 mipmap verification value), not at 0.5.
  - Foliage normal maps are not embedded (the V2 species had none either): lean bundle; vertex normals are kept.
  - Roughness / metallic / KHR_materials_specular are ignored: the stand view uses Lambert materials.
  - Draw-call budget: each GLB baseColorFactor is folded into the primitive's COLOR_0 tint and primitives of the same node and
    runtime material are merged, so beech draws at most three batches per LOD, oak at most three (trunk bark, crown limbs, leaves;
    LOD2: trunk + crown shell) and Sitka at most four (trunk bark, trunk dead stubs, crown branches, needles; LOD2: trunk + impostor).

Usage (Linux python3):
  python3 -I -B pack-trees.py --workshop <Realistic-Tree-Pilot-20261202 workshop root>
  python3 -I -B pack-trees.py --workshop <root> --check     # verify geometry.js / trees-provenance.json are reproducible and
                                                            # every non-TREES generated block still matches its own pin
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
# The owner-LOCKED manifest after the sessile oak Pass 2 R2 lock (sessileOakPass2.approval.locked = true, 2026-12-10; SHA-256 recorded
# in reports/OAK-PASS2-REPORT.md). It keeps the locked Sitka Pass 5 section unchanged (sitkaPass5.approval.locked), so every Sitka
# Pass 5 and oak Pass 2 value used below comes from it.
MANIFEST_SHA256 = '059bc2e17a368f6ce4ba973ba2c9b64ee4c4b395e178a2cf2b2267ca6076b9d5'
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

# Per species: manifest section, variant -> (file stem, reference dims, sanity envelope[, growth form]), LOD slot -> file LOD,
# GLB material -> (node, runtime material key, texture key), texture key -> (file, role, GLB image name); the texture pins live
# in TEXTURE_SHA256 below.
SPECIES = {
    'sitka-spruce': {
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
        'manifest': 'sessileOakPass2',
        'pass': 2,
        # Pass 2 R2 growth forms (workshop sessileOakPass2.growthForms). reference = design heightM / dbhM / crownBaseM + the measured
        # visible crown radius (master p95, white-sky top bake) as crownRadiusM. The three art variants all draw the interior /
        # woodland-grown form; the extra variant key 'open' is the open-grown / edge form (selected by the display rule in
        # geometry.js for oaks whose crown reaches their rack boundary; the countryside hedgerow oaks keep the interior form).
        'variants': VARIANTS + ('open',),
        'designKey': 'crownRadiusParameterM',
        'forms': dict({v: {'form': 'interior', 'stem': 'exports/sessile-oak-mature', 'designCrownRadiusM': 3.75,
                           'reference': {'heightM': 22.0, 'dbhM': 0.46, 'crownBaseM': 9.0, 'crownRadiusM': 4.11},
                           'visibleCrownRadiusMaster': {'p50': 2.76, 'p95': 4.11, 'p99': 4.55, 'max': 4.89},
                           'impostorMaterial': 'M_OakImpostor', 'crownTop': (20.5, 23.5)} for v in VARIANTS},
                      open={'form': 'open', 'stem': 'exports/sessile-oak-mature-open', 'designCrownRadiusM': 7.0,
                            'reference': {'heightM': 18.0, 'dbhM': 0.80, 'crownBaseM': 3.4, 'crownRadiusM': 8.30},
                            'visibleCrownRadiusMaster': {'p50': 5.58, 'p95': 8.30, 'p99': 9.12, 'max': 9.88},
                            'impostorMaterial': 'M_OakImpostor_Open', 'crownTop': (16.0, 19.5)}),
        'lodFiles': {0: 0, 1: 1, 2: 2},
        'impostorLod': 2,
        # The oak LOD2 crown shell is OPAQUE in the GLB (Sitka's impostor planes are MASK cut-outs).
        'impostorAlpha': 'OPAQUE',
        'materials': {
            'M_OakBark_1k': ('Trunk', 'sessile-oak-bark', 'sessile-oak-bark'),
            'M_OakBranch_1k': ('Crown', 'sessile-oak-branch', 'sessile-oak-bark'),
            'M_OakFoliage_1k': ('Crown', 'sessile-oak-foliage', 'sessile-oak-foliage'),
            'M_OakImpostor': ('Crown', 'sessile-oak-impostor-interior', 'sessile-oak-impostor-interior'),
            'M_OakImpostor_Open': ('Crown', 'sessile-oak-impostor-open', 'sessile-oak-impostor-open'),
        },
        'textures': {
            'sessile-oak-bark': ('textures/oak-pass2/oak_bark_albedo_1k.jpg', 'color', 'oak_bark_albedo_1k'),
            'sessile-oak-bark-normal': ('textures/oak-pass2/oak_bark_nor_gl_1k.jpg', 'normal', 'oak_bark_nor_gl_1k'),
            'sessile-oak-foliage': ('textures/oak-pass2/oak_foliage_albedo_1k.png', 'cutout', 'oak_foliage_albedo_1k'),
            'sessile-oak-impostor-interior': ('textures/oak-pass2/oak_impostor_albedo.png', 'impostor', 'oak_impostor_albedo'),
            'sessile-oak-impostor-open': ('textures/oak-pass2/oak_open_impostor_albedo.png', 'impostor', 'oak_open_impostor_albedo'),
        },
        'foliageNormalImage': 'oak_foliage_normal_1k',
    },
    'beech': {
        'manifest': 'europeanBeech',
        'reference': {'heightM': 23.0, 'dbhM': 0.40, 'crownBaseM': 8.0, 'crownRadiusM': 4.1},
        'stems': {'mature': 'exports/beech-mature', 'dominant': 'exports/beech-mature-s11', 'suppressed': 'exports/beech-mature-s17'},
        'lodFiles': {0: 0, 1: 1, 2: 2},
        'materials': {
            'M_BeechBark_1k': ('Trunk', 'beech-bark', 'beech-bark'),
            'M_BeechBranch_1k': ('Crown', 'beech-bark', 'beech-bark'),
            'M_BeechFoliage_1k': ('Crown', 'beech-foliage', 'beech-foliage'),
        },
        'textures': {
            'beech-bark': ('textures/beech/beech_bark_albedo_1k.jpg', 'color', 'beech_bark_albedo_1k'),
            'beech-bark-normal': ('textures/beech/beech_bark_nor_gl_1k.jpg', 'normal', 'beech_bark_nor_gl_1k'),
            'beech-foliage': ('textures/beech/beech_foliage_albedo_1k.png', 'cutout', 'beech_foliage_albedo_1k'),
        },
        'foliageNormalImage': 'beech_foliage_normal_1k',
        'envelope': {'crownTop': (22.0, 24.5)},
    },
}

# GLB pins (equal to exports/SHA256SUMS.txt; cross-checked against the manifest at run time). Sitka: Pass 5, owner-locked
# 2026-12-10 (interactive LOD0 / LOD1 / LOD2 of the interior, edge and open-grown forms; no master).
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
    # Sessile oak Pass 2 R2, owner-locked 2026-12-10 (interactive LOD0 / LOD1 / LOD2 of the interior and open-grown forms; no master).
    'exports/sessile-oak-mature-lod0.glb': '63a6d90771adf5f6b3ea74dd0200544e09585ddf139000b2283c7753f1283167',
    'exports/sessile-oak-mature-lod1.glb': 'e424031495271199706b46a20d183698380cfa7e5c51e769649cbd11a70db707',
    'exports/sessile-oak-mature-lod2.glb': '448af11e76b6b562ceb1321d3f9b627d5f91d3062b5fa7d917ff0aefbc94b337',
    'exports/sessile-oak-mature-open-lod0.glb': 'db685440a3ecebafdbd947e24becff6c03850131029550f306bccae12fe14562',
    'exports/sessile-oak-mature-open-lod1.glb': '65246369eae6d18f97e7c9dda0c32cf554167ea2dca15a68fb2e0dddd2c69bbf',
    'exports/sessile-oak-mature-open-lod2.glb': '72a0176d3f4724e0b902b061c26261380a5ec99da32455da6720bc0d5385d142',
    'exports/beech-mature-lod0.glb': 'c886702e01ac82851b7a6c175ab4ebaa382525430eeb451e3f07f319c552f952',
    'exports/beech-mature-lod1.glb': 'ebe45f99fd627e6c05a9096f1b79df078aaf55a74f2c361550d7fa243f0b3dc3',
    'exports/beech-mature-lod2.glb': '8e8a8a442cca21ab3e23e786ef5afa814bbd069f7148a4f8e7340e9929a09174',
    'exports/beech-mature-s11-lod0.glb': 'd8a62acd3830b4b6bb78b7c3cdc0b082b772fa037780b46cd9e238cafdc8d916',
    'exports/beech-mature-s11-lod1.glb': '6c64a52175d8f0dfd3921d3e4eea4bffef19c23c3faa38c33ebdbd67f66e6fbc',
    'exports/beech-mature-s11-lod2.glb': '767acbdabf7dee774ffcbb8d7685806edb828aae7bc15fcf0880d5a38818fb14',
    'exports/beech-mature-s17-lod0.glb': '85343ff08c5d5451c50278e4ec0e49c29779bdc22756d30a9f2ca27baab07eb1',
    'exports/beech-mature-s17-lod1.glb': '13d2888699e5f16d95ee5a6f5d7bdabc132e994bd3d87b02fe65bd099bd642af',
    'exports/beech-mature-s17-lod2.glb': '97ef08a42fe225ee450c796556c71fb509d4c147292a073b5f032b644012e571',
}
# Texture pins (full SHA-256 of the standalone workshop files).
TEXTURE_SHA256 = {
    'textures/sitka/sitka_bark_albedo_1k.jpg': '3ac554927edc12d06951d56f97f13f3e62a68871ee250c2fef92b732b09cd7fc',
    'textures/sitka/sitka_bark_nor_gl_1k.jpg': PINE_SHARED_SHA256,
    'textures/sitka/sitka_foliage_albedo_1k.png': 'ed8c3c3f1c0cb0ece2d4c7a485ce44363d0ece485c8c6856e0701edf96f17278',
    'textures/sitka/sitka_impostor_albedo.png': '291521a72b940e6243a5cb5c66f8c9aa165b824ac69e666435e10cdd0f8ec318',
    'textures/sitka/sitka_edge_impostor_albedo.png': 'b6d630d914623580c8d8d7e1d1f31aede541e49225a6b413e6015da0d1b1a2f4',
    'textures/sitka/sitka_open_impostor_albedo.png': '29fe3d892e7dcc3453010a53f7efc57406b3dc0bb8d3cb0501ddc7531c9d2a52',
    'textures/oak-pass2/oak_bark_albedo_1k.jpg': '17f57db17d000ccee78f6ed21d3da3ca0ba25502d9169e40b93457a7a7a21000',
    'textures/oak-pass2/oak_bark_nor_gl_1k.jpg': 'a58506e9ef0920de43a0183be7f24d8a459e483a8ac96139e5e4c3224171f9e8',
    'textures/oak-pass2/oak_foliage_albedo_1k.png': '3c3340947fc8ed54d5b7abc5febad436c77bee8a847001dd2b78acbc2b2a76e0',
    'textures/oak-pass2/oak_impostor_albedo.png': '8b9a22d9caf3be4de892e13af31d94dd70022e2c6c4d859851f37357490c73a5',
    'textures/oak-pass2/oak_open_impostor_albedo.png': '3de820fa59ad322ee3434a33fa61249e816e1e1d67b0fdd0ebeb95008d6b9022',
    'textures/beech/beech_bark_albedo_1k.jpg': 'a32627640ae04db05d072cecd0e87b3e03c478fc615da74664689aca7bbc26af',
    'textures/beech/beech_bark_nor_gl_1k.jpg': '280714d737155c2b5d0002845afe43be49f6a36c3b6d00a81985e16710a5ceef',
    'textures/beech/beech_foliage_albedo_1k.png': '800445a4b162cbcf9341cc7b716da72067beaf52675a0b7e7ba3ca563b5edbb4',
}
# Archived copies (identical bytes) tried, in order, when the canonical workshop path no longer holds the pinned bytes. None are
# needed for the current pins: Sitka Pass 5 and oak Pass 2 R2 are owner-locked at their canonical paths (the pilot oak this block
# used to read from archive/oak-pilot-20261203/ is superseded by Pass 2 R2).
INPUT_FALLBACKS = {}


def die(msg):
    sys.stderr.write('PACK-TREES FAIL: ' + msg + '\n')
    sys.exit(1)


def texture_pin(rel):
    pin = TEXTURE_SHA256.get(rel)
    if not pin:
        die('no SHA-256 pin for ' + rel)
    return pin


def species_variants(spec):
    """Variant keys packed for a species (the three art variants; oak Pass 2 adds its 'open' growth-form key)."""
    return spec.get('variants', VARIANTS)


def variant_spec(spec, variant):
    """(file stem, reference dims, crown-top envelope, growth form or None, impostor GLB material or None) of one art variant."""
    form = spec.get('forms', {}).get(variant)
    if form:
        return form['stem'], form['reference'], form['crownTop'], form['form'], form['impostorMaterial']
    return spec['stems'][variant], spec['reference'], spec['envelope']['crownTop'], None, None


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
    data = {}
    resolved = {}
    pinned = dict(GLB_SHA256)
    pinned.update({rel: texture_pin(rel) for rel in TEXTURE_SHA256})
    pinned[MANIFEST] = MANIFEST_SHA256
    for rel, want in sorted(pinned.items()):
        data[rel], resolved[rel] = read_pinned(root, rel, want)
    return data, resolved


def check_manifest(manifest):
    entries = {'exports/' + a['file']: a for a in manifest['assets']}
    for sp, spec in SPECIES.items():
        section = manifest.get(spec['manifest'], {})
        if 'forms' in spec:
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
                    die('%s %s reference crownRadiusM must be the measured p95 visible crown radius' % (sp, f['form']))
            continue
        ref = section.get('referenceDimensions', {})
        for k, v in spec['reference'].items():
            if ref.get(k) != v:
                die('manifest %s referenceDimensions.%s = %r, expected %r' % (spec['manifest'], k, ref.get(k), v))
    for rel, want in GLB_SHA256.items():
        e = entries.get(rel)
        if not e or e.get('sha256') != want:
            die('manifest entry for %s missing or its sha256 differs from the pin' % rel)
    for f in SPECIES['sitka-spruce']['forms'].values():
        for lod in SPECIES['sitka-spruce']['lodFiles'].values():
            e = entries['%s-lod%d.glb' % (f['stem'], lod)]
            if e.get('growthForm') != f['form'] or e.get('level') != 'lod%d' % lod or e.get('speciesId') != 'sitka-spruce':
                die('manifest entry %s is not the %s lod%d Sitka model' % (e.get('file'), f['form'], lod))
    # Oak Pass 2 R2 entries: the manifest labels the forms 'interior (woodland-grown)' and 'open-grown / edge' (variants mature /
    # mature-open); the measured visible radius of every LOD is recorded there too.
    oak_label = {'interior': ('interior (woodland-grown)', 'mature'), 'open': ('open-grown / edge', 'mature-open')}
    for f in SPECIES['sessile-oak']['forms'].values():
        for lod in SPECIES['sessile-oak']['lodFiles'].values():
            e = entries['%s-lod%d.glb' % (f['stem'], lod)]
            if (e.get('growthForm'), e.get('variant')) != oak_label[f['form']] or e.get('level') != 'lod%d' % lod or e.get('speciesId') != 'sessile-oak':
                die('manifest entry %s is not the %s lod%d oak Pass 2 model' % (e.get('file'), f['form'], lod))
    return entries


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


def parse_tree_glb(rel, raw, spec, impostor_material):
    """Strict local parse: Trunk + Crown nodes, identity transforms, triangle lists, COLOR_0 tint, known materials only. Returns
    the primitives and the bytes of every embedded image the file's materials sample (base colour and bark normal maps)."""
    doc, blob = pa.parse_glb(raw)
    used = set(doc.get('extensionsUsed', []))
    if used - ALLOWED_EXTENSIONS:
        die('%s uses unsupported extensions %r' % (rel, sorted(used - ALLOWED_EXTENSIONS)))
    if doc.get('extensionsRequired'):
        die('%s requires extensions %r' % (rel, doc['extensionsRequired']))
    names = [n.get('name') for n in doc['nodes']]
    if sorted(names) != ['Crown', 'Trunk']:
        die('%s nodes %r (expected Trunk + Crown)' % (rel, names))
    for node in doc['nodes']:
        for key in ('matrix', 'translation', 'rotation', 'scale', 'children'):
            if key in node:
                die('%s node %s has %s; only identity node transforms are supported' % (rel, node.get('name'), key))
    images = {}
    for im in doc.get('images', []):
        bv = doc['bufferViews'][im['bufferView']]
        images[im['name']] = blob[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]

    def image_of(tex_ref):
        return doc['images'][doc['textures'][tex_ref['index']]['source']]['name']

    sampled = {}
    prims = []
    for node in doc['nodes']:
        for p in doc['meshes'][node['mesh']]['primitives']:
            if p.get('mode', 4) != 4:
                die('%s: only triangle primitives are supported' % rel)
            mat = doc['materials'][p['material']]
            if mat['name'] not in spec['materials']:
                die('%s: unexpected material %s' % (rel, mat['name']))
            want_node, mat_key, tex_key = spec['materials'][mat['name']]
            role = spec['textures'][tex_key][1]
            impostor = role == 'impostor'
            if impostor and mat['name'] != impostor_material:
                die('%s: impostor material %s belongs to another growth form (expected %s)' % (rel, mat['name'], impostor_material))
            if node['name'] != want_node:
                die('%s: material %s on node %s (expected %s)' % (rel, mat['name'], node['name'], want_node))
            if set(mat.get('extensions', {})) - ALLOWED_EXTENSIONS:
                die('%s: material %s has unsupported extensions' % (rel, mat['name']))
            pbr = mat.get('pbrMetallicRoughness', {})
            base_image = image_of(pbr['baseColorTexture'])
            if base_image != spec['textures'][tex_key][2]:
                die('%s: material %s does not sample %s' % (rel, mat['name'], spec['textures'][tex_key][2]))
            sampled[tex_key] = base_image
            normal_image = image_of(mat['normalTexture']) if 'normalTexture' in mat else None
            if role == 'color':
                if normal_image != spec['textures'][tex_key + '-normal'][2]:
                    die('%s: bark material %s does not sample the %s normal map' % (rel, mat['name'], tex_key))
                sampled[tex_key + '-normal'] = normal_image
            elif normal_image not in (None, spec['foliageNormalImage']) or (impostor and normal_image is not None):
                die('%s: cut-out material %s samples unexpected normal map %s' % (rel, mat['name'], normal_image))
            # Cut-outs (MASK) and impostors are double-sided; the impostor's GLB alpha mode is per species (Sitka MASK planes, oak
            # OPAQUE crown shell).
            cutout = role == 'cutout' or (impostor and spec.get('impostorAlpha') == 'MASK')
            if (mat.get('alphaMode', 'OPAQUE') == 'MASK') != cutout or (cutout or impostor) != bool(mat.get('doubleSided', False)):
                die('%s: material %s alpha mode / sidedness do not match its %s role' % (rel, mat['name'], role))
            if 'COLOR_0' not in p['attributes'] or doc['accessors'][p['attributes']['COLOR_0']]['type'] != 'VEC3':
                die('%s: expected an RGB COLOR_0 tint on %s' % (rel, mat['name']))
            factor = pbr.get('baseColorFactor', [1.0, 1.0, 1.0, 1.0])
            pos, _ = pa.read_accessor(doc, blob, p['attributes']['POSITION'])
            nrm, _ = pa.read_accessor(doc, blob, p['attributes']['NORMAL'])
            uv, _ = pa.read_accessor(doc, blob, p['attributes']['TEXCOORD_0'])
            col, _ = pa.read_accessor(doc, blob, p['attributes']['COLOR_0'])
            idx, _ = pa.read_accessor(doc, blob, p['indices'])
            prims.append({
                'node': node['name'], 'glbMaterial': mat['name'], 'material': mat_key, 'texture': tex_key, 'impostor': impostor,
                'alpha': mat.get('alphaMode', 'OPAQUE'),
                'alphaCutoff': round(mat['alphaCutoff'], 6) if 'alphaCutoff' in mat else None,
                'doubleSided': bool(mat.get('doubleSided', False)),
                'normalScale': round(mat['normalTexture'].get('scale', 1.0), 6) if role == 'color' else None,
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
    (oak / beech: material = texture key, as before; Sitka branch tubes + dead stubs share a material but not a node), keeping
    first-seen order. Vertex data is concatenated unchanged."""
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


def build(data):
    manifest = json.loads(data[MANIFEST])
    entries = check_manifest(manifest)
    blob = pa.Blob()
    models = {}
    model_stats = []
    glb_images_match = {}
    glb_material_params = {}
    materials = {}
    for sp, spec in SPECIES.items():
        parsed = {}
        for variant in species_variants(spec):
            stem, reference, crown_top, form, impostor_material = variant_spec(spec, variant)
            for slot in (0, 1, 2):
                rel = '%s-lod%d.glb' % (stem, spec['lodFiles'][slot])
                if rel not in parsed:
                    prims, used_images = parse_tree_glb(rel, data[rel], spec, impostor_material)
                    for tex_key, (img_name, img_bytes) in used_images.items():
                        f = spec['textures'][tex_key][0]
                        if pa.sha256(img_bytes) != texture_pin(f):
                            die('%s: embedded image %s is not byte-identical to %s' % (rel, img_name, f))
                        glb_images_match.setdefault(img_name, set()).add(rel)
                    glb_materials = {}
                    for p in prims:
                        params = {'node': p['node'], 'material': p['material'], 'texture': p['texture'], 'alpha': p['alpha'],
                                  'alphaCutoff': p['alphaCutoff'], 'doubleSided': p['doubleSided'], 'normalScale': p['normalScale'],
                                  'colorFactor': p['colorFactor'], 'impostor': p['impostor']}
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
                            shared['texture'] = group[0]['texture']  # e.g. sitka-spruce-branch samples the sitka-spruce-bark maps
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
                    parsed[rel] = {'tri': tri, 'encoded': encoded, 'vertices': sum(len(p['pos']) // 3 for p in prims), 'impostor': impostor,
                                   'primitives': ['%s/%s->%s' % (p['node'], '+'.join(p['glbMaterials']), p['material']) for p in merged],
                                   'envelope': {'crownYMin': round(min(crown_y), 4), 'crownYMax': round(max(crown_y), 4),
                                                'crownGeometryMaxRadius': round(crown_r, 4), 'trunkYMin': round(min(trunk_y), 4)}}
                info = parsed[rel]
                key = '%s:%s:%d' % (sp, variant, slot)
                models[key] = {'kind': 'living-tree', 'speciesId': sp, 'variant': variant, 'lod': slot, 'source': rel,
                               'sourceSha256': GLB_SHA256[rel], 'reference': dict(reference),
                               'triangles': info['tri']['Total'], 'primitives': info['encoded']}
                stat = {'key': key, 'source': rel, 'sha256': GLB_SHA256[rel], 'bytes': len(data[rel]), 'triangles': info['tri'],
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
        for key, (f, role, img_name) in sorted(spec['textures'].items()):
            raw = data[f]
            h = texture_pin(f)
            shared = h == PINE_SHARED_SHA256
            if f.endswith('.jpg'):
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
    meta = {
        'format': 'ccf-view25d-trees/2',
        'source': {'workshop': 'Realistic-Tree-Pilot-20261202', 'files': {k: v for k, v in sorted(GLB_SHA256.items())}},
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
            'impostorLod': sitka['impostorLod'],
        },
        # Sessile oak Pass 2 R2: variant key -> growth form (the three art variants draw the interior form; 'open' is the open-grown /
        # edge form chosen by the stand view's display rule), per-form references and the LOD2 crown-shell slot. Presentation only.
        'oak': {
            'pass': oak['pass'],
            'revision': 'R2',
            'formOfVariant': {v: f['form'] for v, f in oak['forms'].items()},
            'forms': {f['form']: {'variant': v, 'reference': dict(f['reference']), 'designCrownRadiusM': f['designCrownRadiusM'],
                                  'visibleCrownRadiusMaster': dict(f['visibleCrownRadiusMaster'])}
                      for v, f in oak['forms'].items() if v in ('mature', 'open')},
            'impostorLod': oak['impostorLod'],
        },
        'views': blob.views,
        'models': models,
    }
    stats = {'models': model_stats, 'textures': tex_stats, 'blobBytes': len(blob.data), 'dedupHits': blob.dedup_hits,
             'dedupBytesSaved': blob.dedup_bytes}
    return meta, bytes(blob.data), textures, stats, manifest


def render_block(meta, blob_bytes, textures):
    lines = [BEGIN_MARK + ' (view25d/assets/pack-trees.py; regenerate, never edit by hand) ==== //',
             '// Offline conversion of the approved realistic Sitka spruce Pass 5 (interior / edge / open-grown x LOD0/1/2, LOD2 = the',
             '// 120-triangle impostor) / sessile oak Pass 2 R2 (interior / open-grown x LOD0/1/2, LOD2 = the multi-lobe crown shell) /',
             '// European beech (%d GLBs + %d embedded textures, each pinned by SHA-256).' % (len(GLB_SHA256), sum(1 for t in textures.values() if t['uri'])),
             '// Replaces the V2 living-tree models of these species in place (same keys; oak adds sessile-oak:open:<lod>).',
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


def build_provenance(data, resolved, block, stats, manifest):
    sitka = SPECIES['sitka-spruce']
    oak = SPECIES['sessile-oak']
    statuses = {sp: manifest.get(spec['manifest'], {}).get('status') for sp, spec in SPECIES.items()}
    tex_by_key = {t['key']: t for t in stats['textures']}
    model_by_source = {m['source']: m for m in stats['models']}

    def form_file(f, lod):  # Sitka Pass 5 / oak Pass 2 form file record
        rel = '%s-lod%d.glb' % (f['stem'], lod)
        return {'file': rel, 'sha256': GLB_SHA256[rel], 'bytes': len(data[rel]), 'triangles': model_by_source[rel]['triangles']}

    return {
        'generator': 'view25d/assets/pack-trees.py',
        'python': sys.version.split()[0],
        'zlib': zlib.ZLIB_VERSION,
        'manifestAtGeneration': {'sha256': pa.sha256(data[MANIFEST]), 'status': statuses, 'location': resolved[MANIFEST]},
        # Inputs read from an archived copy because the canonical workshop path no longer holds the pinned bytes.
        'inputsFromArchivedCopies': {rel: loc for rel, loc in sorted(resolved.items()) if loc != rel},
        'command': 'python3 -I -B Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-trees.py --workshop <Realistic-Tree-Pilot-20261202>',
        'source': {
            'workshop': 'Realistic-Tree-Pilot-20261202 (owner asset workshop; exports/ + textures/{sitka,oak-pass2,beech}/)',
            'workshopRoot': 'passed as --workshop (the owner asset-workshop root; read only, never written)',
            'glbSha256': {k: v for k, v in sorted(GLB_SHA256.items())},
            'textureSha256': {f: texture_pin(f) for f in sorted(TEXTURE_SHA256)},
            'manifestSha256': MANIFEST_SHA256,
            'inputFallbacks': {k: list(v) for k, v in sorted(INPUT_FALLBACKS.items())},
            'referenceDimensions': {sp: ({f['form']: dict(f['reference']) for f in spec['forms'].values()} if 'forms' in spec else dict(spec['reference']))
                                    for sp, spec in SPECIES.items()},
            'referenceNote': 'Beech: the workshop manifest referenceDimensions (europeanBeech), the same values as the V2 mature model. '
                             'Sitka Pass 5 and oak Pass 2 R2: per growth form, the design heightM / dbhM / crownBaseM (manifest '
                             'sitkaPass5.growthForms / sessileOakPass2.growthForms) with the MEASURED visible crown radius (master p95) '
                             'as crownRadiusM. The existing trunk/crown scaling formula (assetTreeTransforms) applies unchanged with the '
                             'engine heightM / dbhCm / crownBaseM / radiusM. Art calibration only, not engine data.',
            'statusNote': 'Sitka spruce Pass 5 is OWNER APPROVED + LOCKED (manifest sitkaPass5.approval.locked, 2026-12-10). Sessile oak '
                          'Pass 2 R2 is OWNER APPROVED + LOCKED (manifest sessileOakPass2.approval.locked, 2026-12-10); it supersedes the '
                          'pilot oak. Beech keeps its earlier approved files.',
            'licenceNote': 'Workshop reports/PROVENANCE-AND-LICENCES.md and reports/OAK-PASS2-PROVENANCE.md: geometry, foliage atlases '
                           'and the oak crown-shell bakes original (procedural, Blender); bark from Poly Haven CC0 scans, regraded (Sitka '
                           'keeps the deepened pine-bark stand-in by owner ruling; oak Pass 2 bark is CC0 tree_bark_03 regraded). '
                           'Publication/licensing acceptance is a separate owner gate.',
        },
        'variantMapping': {sp: {v: variant_spec(spec, v)[0] for v in species_variants(spec)} for sp, spec in SPECIES.items()},
        'lodSlots': {sp: {str(k): (('lod%d (120-triangle impostor: 4 vertical planes + opaque crown shell)' if sp == 'sitka-spruce'
                                    else 'lod%d (opaque multi-lobe crown shell, 196 / 226 triangles)') % v
                                   if 'forms' in spec and k == spec['impostorLod'] else 'lod%d' % v) for k, v in spec['lodFiles'].items()}
                     for sp, spec in SPECIES.items()},
        'sessileOakPass2': {
            'status': manifest['sessileOakPass2'].get('status'),
            'approval': {k: manifest['sessileOakPass2']['approval'].get(k) for k in ('date', 'by', 'locked')},
            'revision': manifest['sessileOakPass2'].get('revision', {}).get('current'),
            'formOfVariant': {v: f['form'] for v, f in oak['forms'].items()},
            'formRule': 'The three art variants mature / dominant / suppressed (display hash) all draw the interior / woodland-grown form; '
                        'the model key sessile-oak:open:<lod> is the open-grown / edge form. The stand view draws a living oak with the '
                        'open form when its engine crown reaches its rack boundary (nearest rack-boundary distance <= '
                        'max(OAK_OPEN_EDGE_MIN_M, engine crownRadiusM); OAK_OPEN_EDGE_MIN_M in geometry.js). The countryside hedgerow '
                        'oaks keep the interior form: the surround clearance envelope (surround.js, another lane) fits it and not the '
                        'open form. Presentation only: engine heightM / dbhCm / crownBaseM / radiusM still scale every form and nothing '
                        'flows back to the engine.',
            'forms': {f['form']: {
                'variant': v,
                'files': {'lod%d' % lod: form_file(f, lod) for lod in (0, 1, 2)},
                'reference': dict(f['reference']),
                'designCrownRadiusM': f['designCrownRadiusM'],
                'visibleCrownRadiusMaster': dict(f['visibleCrownRadiusMaster']),
            } for v, f in oak['forms'].items() if v in ('mature', 'open')},
            'lod2': {
                'lodSlot': oak['impostorLod'],
                'geometry': 'opaque multi-lobe crown shell (6 / 7 lobes) in the Crown node, textured from a top bake of the master crown; '
                            'a 16-triangle bark stub in the Trunk node',
                'materials': {f['impostorMaterial']: 'sessile-oak-impostor-' + f['form'] for v, f in oak['forms'].items() if v in ('mature', 'open')},
                'glbMaterial': 'alphaMode OPAQUE, doubleSided true, no normal map',
                'runtime': 'an impostor material like the Sitka LOD2: alpha test ASSET_FOLIAGE_ALPHA_TEST 0.45 on an opaque RGB texture (fully '
                           'opaque), double-sided, COLOR_0 tint; listed with the crown cut-out materials so the crown-opacity aid reaches it',
            },
            'barkMaterials': 'M_OakBark_1k (trunk, GLB normal scale 2.6) -> sessile-oak-bark; M_OakBranch_1k (crown limbs, 1.6) -> '
                             'sessile-oak-branch; both sample the sessile-oak-bark albedo + normal maps',
            'supersedes': 'the pilot oak (archive/oak-pilot-20261203/) previously packed here from archived copies',
        },
        'sitkaPass5': {
            'status': manifest['sitkaPass5'].get('status'),
            'approval': {k: manifest['sitkaPass5']['approval'].get(k) for k in ('date', 'by', 'locked')},
            'formOfVariant': {v: f['form'] for v, f in sitka['forms'].items()},
            'formMappingRule': 'Deterministic art-variant mapping (presentation only, no forestry class): the stand view picks the art '
                               'variant mature / dominant / suppressed from the stable display hash of the tree ID, exactly as for the '
                               'other species, and the variant selects the growth-form model: mature -> interior, dominant -> edge, '
                               'suppressed -> open. Engine heightM / dbhCm / crownBaseM / radiusM still scale every form.',
            'forms': {f['form']: {
                'variant': v,
                'files': {'lod%d' % lod: form_file(f, lod) for lod in (0, 1, 2)},
                'reference': dict(f['reference']),
                'designCrownRadiusM': f['designCrownRadiusM'],
                'visibleCrownRadiusMaster': dict(f['visibleCrownRadiusMaster']),
            } for v, f in sitka['forms'].items()},
            'edgeOrientation': 'The edge form\'s open (light) side is glTF +X. The stand view yaws every edge-form tree so +X points out of '
                               'its rack, along the outward normal of the nearest rack boundary edge (toward open ground, the neighbouring '
                               'rack or the extraction rack between racks), plus a subtle deterministic per-tree yaw variation from the '
                               'display hash (SITKA_EDGE_YAW_JITTER_RAD in geometry.js). Interior and open-grown forms keep the display-hash '
                               'yaw (no preferred facing).',
            'impostor': {
                'lodSlot': sitka['impostorLod'],
                'triangles': {'Trunk': 16, 'Crown': 104, 'Total': 120},
                'geometry': '4 vertical impostor planes + opaque crown shell in the Crown node; a 16-triangle bark trunk in the Trunk node',
                'materials': {f['impostorMaterial']: 'sitka-spruce-impostor-' + f['form'] for f in sitka['forms'].values()},
                'glbMaterial': 'alphaMode MASK, doubleSided true, no normal map, no authored alphaCutoff (glTF default 0.5)',
                'runtimeAlphaTest': 'ASSET_FOLIAGE_ALPHA_TEST 0.45 (the Pass 5 mipmap verification value); the glTF default 0.5 is not used',
                'atlases': {k: {'file': tex_by_key[k]['file'], 'bytes': tex_by_key[k]['bytes'], 'sha256': tex_by_key[k]['sha256']}
                            for k in sorted(sitka['textures']) if sitka['textures'][k][1] == 'impostor'},
            },
            'replaces': 'the far LOD derived offline from the pass-1 LOD1 (718 triangles, owner-approved 2026-12-06) and the rule that '
                        'the workshop LOD2 impostor is not shipped: the Pass 5 task packet requires the workshop 120-triangle LOD2',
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
            'bark': 'Beech: ONE MeshLambertMaterial shared by trunk bark and crown branches: map=beech-bark (sRGB JPEG), '
                    'normalMap=beech-bark-normal (OpenGL), GLB normal scale, vertexColors. Oak Pass 2: sessile-oak-bark (trunk, 2.6) '
                    'and sessile-oak-branch (crown limbs, 1.6), both on the sessile-oak-bark maps. Sitka: two bark '
                    'materials sampling the same maps (sitka-spruce-bark map + the Scots pine lower-bark normal, shared): '
                    'sitka-spruce-bark (trunk stem, GLB normal scale 3.2) and sitka-spruce-branch (crown branch tubes + dead stubs, '
                    'GLB normal scale 2.0). Each GLB baseColorFactor (Sitka branch 0.62, deadwood 0.55) is folded into that '
                    'primitive\'s COLOR_0 tint offline (identical Lambert result), and primitives of the same node + material are '
                    'merged, to keep draw calls within budget',
            'foliage': 'one MeshLambertMaterial per species: map=<species>-foliage (sRGB PNG, alpha cut-out alphaTest 0.45 = GLB '
                       'MASK cutoff), DoubleSide, vertexColors (COLOR_0 per-card tint); no foliage normal map',
            'oakShell': 'Oak LOD2: one MeshLambertMaterial per growth form, map=sessile-oak-impostor-<form> (opaque RGB crown-shell bake, '
                        'its own key), alphaTest 0.45 (no effect on the opaque texture), DoubleSide, vertexColors, no normal map',
            'impostor': 'Sitka LOD2: one MeshLambertMaterial per growth form, map=sitka-spruce-impostor-<form> (its own key, distinct '
                        'from the LOD0/LOD1 needle atlas), alpha cut-out alphaTest 0.45, DoubleSide, vertexColors, no normal map',
            'ignored': 'roughness/metallic factors and KHR_materials_specular (Lambert materials like the other species)',
        },
        'embeddedModels': stats['models'],
        'embeddedTextures': stats['textures'],
        'notEmbedded': {
            'masters': '*-master.glb (~0.5M triangles) are for offline renders, not mass instancing.',
            'foliage-normal-maps': '<species>_foliage_normal_1k.png are not embedded (lean bundle; the V2 species had none).',
            '2k-textures': 'the 1k set is what every LOD references; 2k / disp / roughness maps are master-only.',
        },
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--workshop', '--exports', dest='workshop', required=True, help='Realistic-Tree-Pilot workshop root')
    ap.add_argument('--geometry', default=os.path.join(HERE, '..', 'geometry.js'))
    ap.add_argument('--check', action='store_true', help='verify geometry.js and trees-provenance.json are reproducible; write nothing')
    args = ap.parse_args()

    data, resolved = read_inputs(args.workshop)
    meta, blob_bytes, textures, stats, manifest = build(data)
    block = render_block(meta, blob_bytes, textures)
    geometry_path = os.path.normpath(args.geometry)
    old = open(geometry_path, 'rb').read().decode('utf-8')
    if 'const PINE_PAYLOAD_TEXTURES' not in old or '"%s": { meta: {' % PINE_SHARED_TEXTURE not in old or \
            '"sha256":"%s"' % PINE_SHARED_SHA256 not in old:
        die('geometry.js has no PINE block texture %s with sha256 %s to share' % (PINE_SHARED_TEXTURE, PINE_SHARED_SHA256))
    new = splice(old, block)
    if '\r' in new or new.startswith('﻿'):
        die('CR/BOM in output')
    provenance = build_provenance(data, resolved, block, stats, manifest)
    prov_path = os.path.join(HERE, 'trees-provenance.json')
    prov_text = json.dumps(provenance, indent=2, sort_keys=True) + '\n'
    archived = [(rel, loc) for rel, loc in sorted(resolved.items()) if loc != rel]
    if args.check:
        ok = new == old
        prov_ok = False
        if os.path.exists(prov_path):
            committed = json.loads(open(prov_path).read())
            ignored = ('python', 'zlib', 'manifestAtGeneration', 'inputsFromArchivedCopies')
            prov_ok = all(committed.get(k) == provenance[k] for k in provenance if k not in ignored) and \
                set(committed) - set(ignored) == set(provenance) - set(ignored)
        others, ordered = check_other_blocks(old)
        others_ok = ordered and all(r[2] for r in others)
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
    print('inputs verified: %d GLB + %d textures + manifest' % (len(GLB_SHA256), len(TEXTURE_SHA256)))
    for rel, loc in archived:
        print('input %s read from archived copy %s (pinned bytes)' % (rel, loc))
    seen = set()
    for m in stats['models']:
        if m['source'] in seen:
            continue
        seen.add(m['source'])
        print('model %-26s %-44s tris %5d (trunk %3d) env %s' % (m['key'], m['source'], m['triangles']['Total'], m['triangles']['Trunk'], json.dumps(m['measuredEnvelopeM'])))
    for t in stats['textures']:
        print('texture %-31s %s %7d bytes %s%s' % (t['key'], t['size'], t['bytes'], t['mime'], '' if t['embedded'] else ' (shared with ' + t['sharedWith'] + ')'))
    print('blob %d bytes (dedup saved %d over %d views); generated block %d bytes sha256 %s' % (
        stats['blobBytes'], stats['dedupBytesSaved'], stats['dedupHits'], provenance['output']['generatedBlockBytes'],
        provenance['output']['generatedBlockSha256']))


if __name__ == '__main__':
    main()
