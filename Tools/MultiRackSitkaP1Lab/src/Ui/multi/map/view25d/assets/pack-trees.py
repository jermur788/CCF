#!/usr/bin/env python3
"""Offline converter: owner-approved realistic Sitka spruce (Pass 5), sessile oak (Pass 2 R2) and European beech (Pass 2) ->
generated TREES payload block in view25d/geometry.js (tasks view25d-playtest-fixes-20261205, view25d-sitka-pass5-20261210,
view25d-oak-pass2-20261211 and view25d-beech-pass2-20261211).

Standard library only. Nothing here runs in the browser. Reuses the GLB / quantisation / de-duplication helpers of
pack-assets.py (imported by path, like pack-pine.py) and writes its OWN generated block, between the PINE and HEDGEROW blocks,
so the V2 ASSET, GROUND, PINE, HEDGEROW, HEDGEBANK, DEADWOOD and REGEN blocks and their reproducibility checks stay
byte-identical (--check proves it against each block's own provenance pin).

CLOSE-UP ONLY (task inspect-cleanup-and-closeup-trees-only, 2026-12-11): the block ships each form's LOD0 model and nothing else.
Every pinned LOD0 / LOD1 / LOD2 input below is still read and verified exactly as before; lod0_only() then drops the LOD1 / LOD2
models, the Sitka impostor and oak crown-shell materials and their textures, and re-encodes the blob canonically. The LOD0-only
Sitka / oak portion is pinned by SITKA_OAK_LOD0_CARRY_SHA256, so carrying it over from the committed LOD0-only block (no
--workshop) reproduces the block byte for byte. Where the notes below describe LOD1 / LOD2 they describe the verified inputs.

The TREES block replaces the legacy V2 living-tree models of these three species IN PLACE: it uses the same model keys
(<species>:<variant>:<lod>), and the runtime (geometry.js createAssetPrimitives) lets these entries take precedence over the V2
ones while the TREES texture group is usable. The V2 block itself is kept byte-identical because it still supplies the V2
deadwood models (stump / snag / log fallbacks), the cut-end texture, the forest-floor composite and the V2 living fallback, and
because its committed bytes are pinned by provenance.json (test-workshop-payload.mjs).

Two owner workshops feed this block (each read only, never written):
  --workshop        the Realistic-Tree-Pilot-20261202 workshop root (Sitka spruce Pass 5 + sessile oak Pass 2 R2). OPTIONAL: when
                    it is not supplied, the Sitka / oak portion of the TREES block is CARRIED OVER from the committed geometry.js
                    (its models, materials, blob views, textures and provenance records, byte for byte) after checking it against
                    the SITKA_OAK_CARRY_SHA256 pin; when it is supplied, that portion is rebuilt from the pinned GLBs and must
                    reproduce the same pin. Either way the Sitka / oak models are byte-identical to the base block.
  --beech-workshop  the European-Beech-Pass2-LOCKED workshop root (owner approved + locked 2026-12-11). REQUIRED.

Inputs (each pinned by SHA-256; any mismatch stops the run)
  - Realistic-Tree-Pilot (when supplied): the nine Sitka spruce Pass 5 interactive LODs exports/sitka-spruce-mature{,-edge,-open}-
    lod{0,1,2}.glb (never the ~500k-triangle *-master.glb), the six sessile oak Pass 2 R2 interactive LODs
    exports/sessile-oak-mature{,-open}-lod{0,1,2}.glb (interior / woodland-grown and open-grown / edge forms; never the masters),
    their 1k textures textures/{sitka,oak-pass2}/... and exports/asset-manifest.json (owner-LOCKED sitkaPass5 + sessileOakPass2);
  - European-Beech-Pass2-LOCKED: the nine interactive LODs exports/glb/beech_{interior,edge,open}_lod{0,1,2}.glb (never the
    *_master.glb, the .blend sources, references, comparisons or scripts), the four 1024 textures exports/textures/beech_bark_
    {basecolor,normal}_1024.jpg + beech_leaf_atlas_{basecolor,normal}_1024.png and exports/asset-manifest.json (pinned; owner
    approval 'OWNER APPROVED + LOCKED (Pass 2)'; read for the measured reference dimensions, triangle counts / budgets and pins).
  Textures are embedded once each, byte-for-byte (no re-encode), and shared by every model, LOD, growth form and instance of their
  species. The Sitka bark normal map is byte-identical to the Scots pine lower-bark normal map already embedded in the PINE block
  (pine_bark_lower_nor_gl_1k.jpg); it is therefore NOT embedded a second time: the runtime shares the pine texture.
  Every Realistic-Tree-Pilot input is located by its pin: first at its canonical workshop path, then at the archived copies listed
  in INPUT_FALLBACKS (none are needed for the current pins).

Deliberate choices (documented in assets/README.md and trees-provenance.json)
  - Variants: ASSET_TREE_VARIANTS mature / dominant / suppressed are art labels only. Sitka Pass 5 maps them deterministically to
    its three approved growth-form models: mature -> interior, dominant -> edge, suppressed -> open (presentation only; no forestry
    class is inferred). Oak Pass 2 R2 has two approved growth forms: the three art variants all draw the interior / woodland-grown
    form, and the extra model key sessile-oak:open:<lod> carries the open-grown / edge form, which the stand view selects for oaks
    whose crown reaches an exposed rack boundary (display rule in geometry.js; the countryside hedgerow oaks keep the interior form).
    Beech Pass 2 has three approved growth forms: the three art variants all draw the interior (woodland-grown) form, and the extra
    model keys beech:edge:<lod> (woodland margin; open side glTF +X) and beech:open:<lod> (open-grown / released) carry the other two,
    selected by the stand view's exposed-boundary display rule (geometry.js); the countryside hedgerow beeches keep the interior form.
  - Sitka reference dimensions per form: the form's design heightM / dbhM / crownBaseM and, as crownRadiusM, the MEASURED visible
    crown radius (master, top-view alpha, p95: interior 2.85 m, edge 3.99 m, open 4.24 m; owner-locked 2026-12-10), so the
    existing assetTreeTransforms formula maps the visible crown onto the engine crown radius.
  - Oak reference dimensions per form: the form's design heightM / dbhM / crownBaseM (manifest sessileOakPass2.growthForms) and, as
    crownRadiusM, the MEASURED visible crown radius (master, white-sky top bake, p95: interior 4.11 m, open 8.30 m; owner-locked
    2026-12-10). Oak bark materials keep their authored normal scales: M_OakBark_1k (trunk, 2.6) -> sessile-oak-bark; M_OakBranch_1k
    (crown limbs, 1.6) -> sessile-oak-branch (same bark maps). The oak LOD2 is the workshop's opaque multi-lobe crown shell
    (M_OakImpostor / _Open: OPAQUE, double-sided, own texture keys sessile-oak-impostor-<form>); like the Sitka impostors it is an
    impostor material at runtime (alpha test 0.45 on an opaque RGB texture = fully opaque), so the crown-opacity aid reaches it.
  - Beech reference dimensions per form: the Pass 2 MEASURED dimensions of the form's master (manifest files[].measured of
    exports/glb/beech_<form>_master.glb: heightM, dbhM, crownRadiusM = mean over 16 azimuth sectors of the 99th-percentile
    horizontal spray-card distance, crownBaseM; interior 19.998 / 0.4291 / 4.536 / 6.641, edge 19.774 / 0.43 / 4.853 / 5.06, open
    17.526 / 0.43 / 7.616 / 2.284), one reference for all three LODs of a form, as for oak. Beech Pass 2 GLBs have a root empty
    Beech_<form>_LOD<n> (identity transform) with exactly the two mesh children Trunk and Crown. Beech_Bark (OPAQUE, GLB normal
    scale 1.0) is used by the Trunk and by the crown branches -> ONE material beech-bark; Beech_Leaf (MASK, double-sided) ->
    beech-foliage, which also samples the beech leaf-atlas normal map (beech-foliage-normal, the only TREES foliage normal map). The
    beech LOD2 is a simplified 3D leaf-card silhouette on the same two materials (no impostor material, no crown shell).
  - Sitka LOD slot 2 is the workshop's own 120-triangle Pass 5 LOD2 (4 vertical impostor planes + opaque crown shell, Trunk 16 +
    Crown 104 triangles). It replaces the far LOD previously derived offline from LOD1 (718 triangles, owner-approved 2026-12-06
    for the pass-1 model) and the rule that the workshop impostor is not shipped (task packet view25d-sitka-pass5).
  - Sitka bark-like materials keep their authored normal scales: M_SitkaBark_1k (trunk stem, 3.2) -> material
    sitka-spruce-bark; M_SitkaBranch_1k (crown branch tubes) and M_SitkaDeadwood_1k (dead stubs below the crown), both 2.0 ->
    material sitka-spruce-branch. Both sample the same bark albedo + bark normal textures (no extra texture).
  - The impostor materials M_SitkaImpostor / _Edge / _Open (alphaMode MASK, double-sided, no normal map, no authored alphaCutoff
    = glTF default 0.5) get their own material + texture keys sitka-spruce-impostor-<form>, distinct from the LOD0/LOD1 needle
    atlas; the runtime cuts them out at ASSET_FOLIAGE_ALPHA_TEST 0.45 (the Pass 5 mipmap verification value), not at 0.5.
  - Sitka / oak foliage normal maps are not embedded (the V2 species had none either): lean bundle; vertex normals are kept.
  - Roughness / metallic / KHR_materials_specular are ignored: the stand view uses Lambert materials.
  - Draw-call budget: each GLB baseColorFactor is folded into the primitive's COLOR_0 tint and primitives of the same node and
    runtime material are merged, so beech draws at most three batches per LOD (trunk bark, crown branches, leaves), oak at most
    three (trunk bark, crown limbs, leaves; LOD2: trunk + crown shell) and Sitka at most four (trunk bark, trunk dead stubs, crown
    branches, needles; LOD2: trunk + impostor).

Usage (Linux python3):
  python3 -I -B pack-trees.py --beech-workshop <European-Beech-Pass2-LOCKED root> [--workshop <Realistic-Tree-Pilot root>]
  python3 -I -B pack-trees.py --beech-workshop <root> [--workshop <root>] --check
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
# The owner-LOCKED manifest after the sessile oak Pass 2 R2 lock (sessileOakPass2.approval.locked = true, 2026-12-10; SHA-256 recorded
# in reports/OAK-PASS2-REPORT.md). It keeps the locked Sitka Pass 5 section unchanged (sitkaPass5.approval.locked), so every Sitka
# Pass 5 and oak Pass 2 value used below comes from it.
MANIFEST_SHA256 = '059bc2e17a368f6ce4ba973ba2c9b64ee4c4b395e178a2cf2b2267ca6076b9d5'
# European beech Pass 2 workshop (its own root, passed as --beech-workshop): the owner-LOCKED manifest (2026-12-11) and the owner
# approval status it must carry.
BEECH_WORKSHOP = 'European-Beech-Pass2-LOCKED'
BEECH_MANIFEST = 'exports/asset-manifest.json'
BEECH_MANIFEST_SHA256 = '27be661c648d5ba56e840d61238ac047b896965c052da7271176ad91986dfb29'
BEECH_APPROVAL = 'OWNER APPROVED + LOCKED (Pass 2)'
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
# Species packed from the Realistic-Tree-Pilot workshop (or carried over from the committed block without it).
CARRIED_SPECIES = ('sitka-spruce', 'sessile-oak')
# SHA-256 of the Sitka spruce Pass 5 + sessile oak Pass 2 R2 portion of the TREES block (carry_digest: their models, runtime
# materials, blob views + bytes, textures and provenance model / texture records), as committed by view25d-oak-pass2-20261211
# (TREES block sha256 b466e11e9610fbcdfe542e788d815ef159f76fce81a13bca5a1770918303334a). A carried-over or rebuilt Sitka / oak
# portion must reproduce it exactly.
SITKA_OAK_CARRY_SHA256 = 'bf04f900c84102347faebc8d00f7bca1fbe5690c9b029d0cebb90164112d7215'
# Stand trees ship their close-up LOD0 model ONLY (task inspect-cleanup-and-closeup-trees-only, 2026-12-11): every pinned input
# (LOD0 / LOD1 / LOD2 of every form) is still read and verified as before, but lod0_only() drops the LOD1 / LOD2 models (and
# the Sitka impostor / oak crown-shell materials and textures only they used) before the block is written, and re-encodes the
# blob canonically so the result does not depend on what the committed block held.
SHIPPED_LODS = (0,)
# SHA-256 (carry_digest) of the Sitka / oak portion of the LOD0-only TREES block. Once the committed block is LOD0-only, a
# carried-over Sitka / oak portion is verified against this pin instead of SITKA_OAK_CARRY_SHA256 (which covers all three LODs
# and can then only be re-proved with --workshop).
SITKA_OAK_LOD0_CARRY_SHA256 = '4e00dd03a8870dee15a23096b208b4560e54a2b09562eb7610de2e9f62a6f458'

# Beech Pass 2 per-form reference = the measured dimensions of the form's master (manifest files[].measured, metres).
BEECH_REFERENCE = {
    'interior': {'heightM': 19.998, 'dbhM': 0.4291, 'crownBaseM': 6.641, 'crownRadiusM': 4.536},
    'edge': {'heightM': 19.774, 'dbhM': 0.43, 'crownBaseM': 5.06, 'crownRadiusM': 4.853},
    'open': {'heightM': 17.526, 'dbhM': 0.43, 'crownBaseM': 2.284, 'crownRadiusM': 7.616},
}
BEECH_NOMINAL = {  # manifest forms.<form> (design values; recorded, not used for scaling)
    'interior': {'heightM': 20.0, 'dbhM': 0.43, 'crownRadiusM': 4.6, 'crownBaseM': 6.1},
    'edge': {'heightM': 19.6, 'dbhM': 0.43, 'crownRadiusM': 4.85, 'crownBaseM': 6.4},
    'open': {'heightM': 17.2, 'dbhM': 0.43, 'crownRadiusM': 8.3, 'crownBaseM': 3.0},
}
BEECH_LABEL = {'interior': 'Interior (woodland-grown)', 'edge': 'Edge (woodland margin, +X = open side)', 'open': 'Open-grown (released)'}
BEECH_LOD_BUDGET = {0: (8000, 12000), 1: (2400, 3400), 2: (600, 900)}


def beech_form(form, crown_top):
    return {'form': form, 'stem': 'exports/glb/beech_' + form, 'reference': dict(BEECH_REFERENCE[form]), 'impostorMaterial': None,
            'crownTop': crown_top, 'nominal': dict(BEECH_NOMINAL[form])}


# Per species: manifest section, variant -> (file stem, reference dims, sanity envelope[, growth form]), LOD slot -> file LOD,
# GLB material -> (node or nodes, runtime material key, texture key), texture key -> (file, role, GLB image name); the texture pins
# live in TEXTURE_SHA256 / BEECH_TEXTURE_SHA256 below.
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
        # European beech Pass 2 (owner approved + locked 2026-12-11), read from the --beech-workshop root. The three art variants all
        # draw the interior / woodland-grown form; the extra variant keys 'edge' (woodland margin, open side glTF +X) and 'open'
        # (open-grown / released) carry the other two growth forms, selected by the stand view's exposed-boundary display rule
        # (geometry.js); the countryside hedgerow beeches keep the interior form.
        'workshop': 'beech',
        'pass': 2,
        'variants': VARIANTS + ('edge', 'open'),
        'forms': dict({v: beech_form('interior', (19.0, 20.5)) for v in VARIANTS},
                      edge=beech_form('edge', (19.0, 20.0)), open=beech_form('open', (16.5, 18.0))),
        'fileFormat': '%s_lod%d.glb',
        'rootNode': 'Beech_%s_LOD%d',
        'edgeOpenSide': '+X',
        'lodFiles': {0: 0, 1: 1, 2: 2},
        'impostorLod': None,
        'materials': {
            # Beech_Bark serves the trunk AND the crown branches (one runtime material; merged per node).
            'Beech_Bark': (('Trunk', 'Crown'), 'beech-bark', 'beech-bark'),
            'Beech_Leaf': ('Crown', 'beech-foliage', 'beech-foliage'),
        },
        'textures': {
            'beech-bark': ('exports/textures/beech_bark_basecolor_1024.jpg', 'color', 'beech_bark_basecolor_1024'),
            'beech-bark-normal': ('exports/textures/beech_bark_normal_1024.jpg', 'normal', 'beech_bark_normal_1024'),
            'beech-foliage': ('exports/textures/beech_leaf_atlas_basecolor_1024.png', 'cutout', 'beech_leaf_atlas_basecolor_1024'),
            'beech-foliage-normal': ('exports/textures/beech_leaf_atlas_normal_1024.png', 'normal', 'beech_leaf_atlas_normal_1024'),
        },
        # The beech leaf atlas normal map IS embedded and sampled by the beech foliage material (beech-foliage-normal).
        'foliageNormalImage': 'beech_leaf_atlas_normal_1024',
        'embedFoliageNormal': True,
        # COLOR_0 is exported as normalized uint16 RGBA (alpha 1): read as RGB floats like the other species' VEC3 tint.
        'colorVec4': True,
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
}
# European beech Pass 2 pins (equal to the workshop's exports/SHA256SUMS.txt and LOCKED-PASS2.json lockedFilesSha256; cross-checked
# against the beech manifest at run time). Interactive LOD0 / LOD1 / LOD2 of the three forms only; never a *_master.glb.
BEECH_GLB_SHA256 = {
    'exports/glb/beech_interior_lod0.glb': 'd30ab2053602113d1729553599bbf9e35673284b886462e18060a89cfbe882cc',
    'exports/glb/beech_interior_lod1.glb': 'b66edc7c2fe8dd0abb8c1c54b80b7e4099da573849684e0bb05ed61011287bcf',
    'exports/glb/beech_interior_lod2.glb': '61e115998c3802215ff7c33870c60d97406ddafd9dde5a569c62cc890d8ae194',
    'exports/glb/beech_edge_lod0.glb': '9bc94936cdc848fb92953beba3464bdd57c9be6cbef0e1c5490a0a394faf6a37',
    'exports/glb/beech_edge_lod1.glb': 'eddd0b6aeec63237969ae5ba6c74eb4b92169064d0615bda26d4e65296385f2a',
    'exports/glb/beech_edge_lod2.glb': 'e3fceb3a5bd819081acdc2d420665a9f9836b6554a10e44e5c051f44ade21b28',
    'exports/glb/beech_open_lod0.glb': 'c89c3792745fb88ef221de72302d07bcca8d3179fb419262db24991f08dab0e1',
    'exports/glb/beech_open_lod1.glb': '3251af166d59e063d22e2b05f4d9a3accbd185ae0f514628d17d92eb52079919',
    'exports/glb/beech_open_lod2.glb': '4e7af5eb3d179af1e9c62d8804fe27d2d0396982bc768eb23e686ae9c45ee950',
}
BEECH_TEXTURE_SHA256 = {
    'exports/textures/beech_bark_basecolor_1024.jpg': 'ae511d03fb82d114a078d1855c32f2d6d0b56a0a14624c59f2a92b5ec4fcc8fe',
    'exports/textures/beech_bark_normal_1024.jpg': 'f598100450dc262523b60a7663809080425bc41bae0dee3da0fe49c86e969f7b',
    'exports/textures/beech_leaf_atlas_basecolor_1024.png': '3adcf8b7dded85adcc8433ab437ef6436adb77147ed8ddd146e9875899ce2a9f',
    'exports/textures/beech_leaf_atlas_normal_1024.png': '1211cfa7868a8ea65f1b40aac6ff74c9fd712a853398301da4bcd35879bc2f2a',
}
# Archived copies (identical bytes) tried, in order, when the canonical Realistic-Tree-Pilot workshop path no longer holds the pinned
# bytes. None are needed for the current pins: Sitka Pass 5 and oak Pass 2 R2 are owner-locked at their canonical paths (the pilot
# oak this block used to read from archive/oak-pilot-20261203/ is superseded by Pass 2 R2).
INPUT_FALLBACKS = {}


def die(msg):
    sys.stderr.write('PACK-TREES FAIL: ' + msg + '\n')
    sys.exit(1)


def is_beech(sp):
    return SPECIES[sp].get('workshop') == 'beech'


def texture_pin(rel, sp=None):
    pin = (BEECH_TEXTURE_SHA256 if sp is not None and is_beech(sp) else TEXTURE_SHA256).get(rel)
    if not pin:
        die('no SHA-256 pin for ' + rel)
    return pin


def glb_pin(sp, rel):
    pin = (BEECH_GLB_SHA256 if is_beech(sp) else GLB_SHA256).get(rel)
    if not pin:
        die('no SHA-256 pin for ' + rel)
    return pin


def species_variants(spec):
    """Variant keys packed for a species (the three art variants; oak Pass 2 adds 'open', beech Pass 2 'edge' and 'open')."""
    return spec.get('variants', VARIANTS)


def variant_spec(spec, variant):
    """(file stem, reference dims, crown-top envelope, growth form, impostor GLB material or None) of one art variant."""
    form = spec['forms'][variant]
    return form['stem'], form['reference'], form['crownTop'], form['form'], form['impostorMaterial']


def model_file(spec, stem, lod):
    return spec.get('fileFormat', '%s-lod%d.glb') % (stem, lod)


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


def read_beech_inputs(root):
    """The beech Pass 2 interactive GLBs, textures and manifest from the --beech-workshop root (canonical paths only)."""
    data = {}
    pinned = dict(BEECH_GLB_SHA256)
    pinned.update(BEECH_TEXTURE_SHA256)
    pinned[BEECH_MANIFEST] = BEECH_MANIFEST_SHA256
    for rel, want in sorted(pinned.items()):
        path = os.path.join(root, rel)
        if not os.path.isfile(path):
            die('beech workshop input missing: ' + rel)
        raw = open(path, 'rb').read()
        if pa.sha256(raw) != want:
            die('beech workshop input %s sha256 %s differs from the pin %s' % (rel, pa.sha256(raw), want))
        data[rel] = raw
    return data


def check_manifest(manifest):
    entries = {'exports/' + a['file']: a for a in manifest['assets']}
    for sp, spec in SPECIES.items():
        if sp not in CARRIED_SPECIES:
            continue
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
                die('%s %s reference crownRadiusM must be the measured p95 visible crown radius' % (sp, f['form']))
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


def check_beech_manifest(manifest):
    """Cross-checks the locked beech Pass 2 manifest: owner approval, coordinate contract, the master measurements used as
    references, and every interactive LOD entry (pin, bytes, root node, mesh nodes, triangle budget). Returns the file entries
    keyed by path, with triangles as {'Trunk', 'Crown', 'Total'} like the Realistic-Tree-Pilot manifest."""
    if manifest.get('ownerApproval', {}).get('status') != BEECH_APPROVAL:
        die('beech manifest ownerApproval.status is not %r' % BEECH_APPROVAL)
    contract = manifest.get('coordinateContract', {})
    if not str(contract.get('openSideAxis', '')).startswith('+X') or not str(contract.get('glTFUp', '')).startswith('+Y'):
        die('beech manifest coordinate contract changed (open side +X, glTF +Y up expected)')
    files = {e['file']: e for e in manifest.get('files', [])}
    entries = {}
    for form, ref in BEECH_REFERENCE.items():
        master = files.get('exports/glb/beech_%s_master.glb' % form)
        if not master:
            die('beech manifest has no %s master entry' % form)
        for k, v in ref.items():
            if master['measured'].get(k) != v:
                die('beech manifest %s master measured.%s = %r, expected %r' % (form, k, master['measured'].get(k), v))
        nominal = manifest.get('forms', {}).get(form, {})
        for k, v in BEECH_NOMINAL[form].items():
            if nominal.get('nominal' + k[0].upper() + k[1:]) != v:
                die('beech manifest forms.%s nominal %s = %r, expected %r' % (form, k, nominal.get('nominal' + k[0].upper() + k[1:]), v))
        if nominal.get('label') != BEECH_LABEL[form]:
            die('beech manifest forms.%s label %r' % (form, nominal.get('label')))
        for lod in (0, 1, 2):
            rel = 'exports/glb/beech_%s_lod%d.glb' % (form, lod)
            e = files.get(rel)
            if not e or e.get('sha256') != BEECH_GLB_SHA256[rel] or e.get('form') != form or e.get('lod') != 'lod%d' % lod or \
                    e.get('rootNode') != 'Beech_%s_LOD%d' % (form, lod) or e.get('meshNodes') != ['Trunk', 'Crown']:
                die('beech manifest entry for %s missing or not the pinned %s lod%d model' % (rel, form, lod))
            lo, hi = BEECH_LOD_BUDGET[lod]
            if list(e.get('triangleBudget', [])) != [lo, hi] or not (lo <= e['triangles']['total'] <= hi):
                die('beech %s: triangles %r outside the manifest budget %r' % (rel, e['triangles'], e.get('triangleBudget')))
            entries[rel] = dict(e, triangles={'Trunk': e['triangles']['trunk'], 'Crown': e['triangles']['crown'], 'Total': e['triangles']['total']})
    for t in manifest.get('textures', []):
        if BEECH_TEXTURE_SHA256.get(t['file']) != t.get('sha256'):
            die('beech manifest texture %s sha256 differs from the pin' % t['file'])
    if len(manifest.get('textures', [])) != len(BEECH_TEXTURE_SHA256):
        die('beech manifest lists %d textures, expected %d' % (len(manifest.get('textures', [])), len(BEECH_TEXTURE_SHA256)))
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


def tree_mesh_nodes(rel, doc, root_name):
    """The Trunk + Crown mesh nodes of a tree GLB. Without root_name the file holds exactly those two nodes (Sitka / oak); with it
    (beech Pass 2) the scene root is an empty named root_name with exactly the two mesh children, and no node transform anywhere."""
    for node in doc['nodes']:
        for key in ('matrix', 'translation', 'rotation', 'scale'):
            if key in node:
                die('%s node %s has %s; only identity node transforms are supported' % (rel, node.get('name'), key))
    if root_name is None:
        mesh_nodes = doc['nodes']
        for node in mesh_nodes:
            if 'children' in node:
                die('%s node %s has children; only identity node transforms are supported' % (rel, node.get('name')))
    else:
        roots = [i for i, n in enumerate(doc['nodes']) if 'mesh' not in n]
        if len(roots) != 1 or doc['nodes'][roots[0]].get('name') != root_name:
            die('%s: expected one root empty %s, found %r' % (rel, root_name, [doc['nodes'][i].get('name') for i in roots]))
        scene = doc['scenes'][doc.get('scene', 0)]
        if scene.get('nodes') != roots:
            die('%s: the scene root is not %s' % (rel, root_name))
        mesh_nodes = [doc['nodes'][i] for i in doc['nodes'][roots[0]].get('children', [])]
        if len(mesh_nodes) != len(doc['nodes']) - 1 or any('children' in n or 'mesh' not in n for n in mesh_nodes):
            die('%s: %s must have exactly the mesh children Trunk and Crown' % (rel, root_name))
    names = [n.get('name') for n in mesh_nodes]
    if sorted(names) != ['Crown', 'Trunk']:
        die('%s nodes %r (expected Trunk + Crown)' % (rel, names))
    return mesh_nodes


def parse_tree_glb(rel, raw, spec, impostor_material, root_name=None):
    """Strict local parse: Trunk + Crown nodes, identity transforms, triangle lists, COLOR_0 tint, known materials only. Returns
    the primitives and the bytes of every embedded image the file's materials sample (base colour and normal maps)."""
    doc, blob = pa.parse_glb(raw)
    used = set(doc.get('extensionsUsed', []))
    if used - ALLOWED_EXTENSIONS:
        die('%s uses unsupported extensions %r' % (rel, sorted(used - ALLOWED_EXTENSIONS)))
    if doc.get('extensionsRequired'):
        die('%s requires extensions %r' % (rel, doc['extensionsRequired']))
    mesh_nodes = tree_mesh_nodes(rel, doc, root_name)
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
                # Beech Pass 2: the leaf atlas normal map is embedded and sampled at the GLB normal scale.
                if spec['textures'].get(tex_key + '-normal', (None, None, None))[2] != normal_image:
                    die('%s: foliage material %s normal map %s has no texture key' % (rel, mat['name'], normal_image))
                sampled[tex_key + '-normal'] = normal_image
                foliage_normal = True
            # Cut-outs (MASK) and impostors are double-sided; the impostor's GLB alpha mode is per species (Sitka MASK planes, oak
            # OPAQUE crown shell).
            cutout = role == 'cutout' or (impostor and spec.get('impostorAlpha') == 'MASK')
            if (mat.get('alphaMode', 'OPAQUE') == 'MASK') != cutout or (cutout or impostor) != bool(mat.get('doubleSided', False)):
                die('%s: material %s alpha mode / sidedness do not match its %s role' % (rel, mat['name'], role))
            col_type = doc['accessors'][p['attributes']['COLOR_0']]['type'] if 'COLOR_0' in p['attributes'] else None
            if col_type != 'VEC3' and not (col_type == 'VEC4' and spec.get('colorVec4')):
                die('%s: expected an RGB COLOR_0 tint on %s' % (rel, mat['name']))
            factor = pbr.get('baseColorFactor', [1.0, 1.0, 1.0, 1.0])
            pos, _ = pa.read_accessor(doc, blob, p['attributes']['POSITION'])
            nrm, _ = pa.read_accessor(doc, blob, p['attributes']['NORMAL'])
            uv, _ = pa.read_accessor(doc, blob, p['attributes']['TEXCOORD_0'])
            col, _ = pa.read_accessor(doc, blob, p['attributes']['COLOR_0'])
            idx, _ = pa.read_accessor(doc, blob, p['indices'])
            if spec.get('colorVec4'):
                # Beech Pass 2: float positions / normals / uvs; COLOR_0 is normalized uint16 RGBA with alpha 1 everywhere -> RGB floats.
                for name in ('POSITION', 'NORMAL', 'TEXCOORD_0'):
                    if doc['accessors'][p['attributes'][name]]['componentType'] != 5126:
                        die('%s: %s of %s is not float' % (rel, name, mat['name']))
                acc = doc['accessors'][p['attributes']['COLOR_0']]
                if acc['componentType'] == 5123 and acc.get('normalized'):
                    col = [c / 65535.0 for c in col]
                elif acc['componentType'] != 5126:
                    die('%s: COLOR_0 of %s has an unsupported component type' % (rel, mat['name']))
                if col_type == 'VEC4':
                    if any(a != 1.0 for a in col[3::4]):
                        die('%s: COLOR_0 of %s carries alpha below 1' % (rel, mat['name']))
                    col = [c for i, c in enumerate(col) if i % 4 != 3]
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


# ---- Sitka / oak carry-over (committed TREES block) ---------------------------------------------------------------------------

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
        die('geometry.js has no TREES block to carry the Sitka / oak models from')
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


def carried_portion(models, views):
    """(Sitka / oak models, number of leading blob views they use, blob bytes those views span). The Sitka / oak models are packed
    first, so their views are exactly the leading views of the blob."""
    keep = {k: v for k, v in models.items() if v['speciesId'] in CARRIED_SPECIES}
    refs = sorted({p[a] for m in keep.values() for p in m['primitives'] for a in VIEW_ATTRS if isinstance(p.get(a), int)})
    if refs != list(range(len(refs))):
        die('the Sitka / oak models do not use exactly the leading blob views')
    last = views[len(refs) - 1]
    return keep, len(refs), last[1] + last[2]


def carry_digest(models, materials, views, blob_bytes, textures, prov_models, prov_textures):
    """SHA-256 of the Sitka spruce Pass 5 + sessile oak Pass 2 portion of the TREES block and of its provenance records."""
    keep, n_views, n_bytes = carried_portion(models, views)
    doc = {
        'models': keep,
        'materials': {k: v for k, v in materials.items() if species_of_key(k) in CARRIED_SPECIES},
        'views': views[:n_views],
        'textures': {k: v for k, v in textures.items() if species_of_key(k) in CARRIED_SPECIES},
        'provenanceModels': [m for m in prov_models if species_of_key(m['key']) in CARRIED_SPECIES],
        'provenanceTextures': [t for t in prov_textures if species_of_key(t['key']) in CARRIED_SPECIES],
    }
    raw = json.dumps(doc, sort_keys=True, separators=(',', ':')).encode('utf-8') + b'\0' + bytes(blob_bytes[:n_bytes])
    return pa.sha256(raw)


def load_carry(old_text, prov_path):
    """The Sitka / oak portion of the committed TREES block and trees-provenance.json, verified against SITKA_OAK_CARRY_SHA256."""
    meta, blob_bytes, textures = parse_trees_block(old_text)
    prov = json.loads(open(prov_path, 'rb').read())
    models, n_views, n_bytes = carried_portion(meta['models'], meta['views'])
    # The committed block holds either every LOD (before the LOD0-only pass) or LOD0 only (after it).
    slots = tuple(sorted({m['lod'] for m in models.values()}))
    pin = SITKA_OAK_LOD0_CARRY_SHA256 if slots == SHIPPED_LODS else SITKA_OAK_CARRY_SHA256
    for k, m in models.items():
        if GLB_SHA256.get(m['source']) != m['sourceSha256']:
            die('carried model %s source %s is not pinned' % (k, m['source']))
    tex = {k: v for k, v in textures.items() if species_of_key(k) in CARRIED_SPECIES}
    prov_textures = [t for t in prov['embeddedTextures'] if species_of_key(t['key']) in CARRIED_SPECIES]
    for t in prov_textures:
        entry = tex.get(t['key'])
        if entry is None or TEXTURE_SHA256.get(t['file']) != t['sha256'] or entry['meta'].get('sha256') != t['sha256']:
            die('carried texture %s is not pinned' % t['key'])
        if entry['uri'] is not None and pa.sha256(base64.b64decode(entry['uri'][entry['uri'].index(',') + 1:])) != t['sha256']:
            die('carried texture %s bytes differ from its pin' % t['key'])
    prov_models = [m for m in prov['embeddedModels'] if species_of_key(m['key']) in CARRIED_SPECIES]
    materials = {k: v for k, v in meta['materials'].items() if species_of_key(k) in CARRIED_SPECIES}
    got = carry_digest(models, materials, meta['views'], blob_bytes, tex, prov_models, prov_textures)
    if got != pin:
        die('the committed Sitka / oak TREES portion has sha256 %s, not the pinned %s' % (got, pin))
    # Blob de-duplication counters of the carried views, replayed in packing order (each primitive adds its five views; a view
    # already referenced earlier was a de-duplication hit).
    seen = set()
    hits = saved = 0
    order = []
    for sp in CARRIED_SPECIES:
        spec = SPECIES[sp]
        for variant in species_variants(spec):
            for slot in slots:
                src = model_file(spec, variant_spec(spec, variant)[0], spec['lodFiles'][slot])
                if src not in order:
                    order.append(src)
    by_source = {m['source']: m for m in models.values()}
    for src in order:
        for p in by_source[src]['primitives']:
            for a in VIEW_ATTRS:
                v = p[a]
                if v in seen:
                    hits += 1
                    saved += meta['views'][v][2]
                seen.add(v)
    manifest_info = {
        'sitkaPass5': {'status': prov['sitkaPass5']['status'], 'approval': dict(prov['sitkaPass5']['approval'])},
        'sessileOakPass2': {'status': prov['sessileOakPass2']['status'], 'approval': dict(prov['sessileOakPass2']['approval']),
                            'revision': {'current': prov['sessileOakPass2']['revision']}},
    }
    return {'models': models, 'materials': materials, 'views': [list(v) for v in meta['views'][:n_views]],
            'blob': bytes(blob_bytes[:n_bytes]), 'textures': tex, 'provModels': prov_models, 'provTextures': prov_textures,
            'dedupHits': hits, 'dedupBytes': saved, 'manifest': manifest_info, 'pin': pin}


def seeded_blob(carry):
    """A pa.Blob holding exactly the carried views (same offsets, same de-duplication index and counters)."""
    blob = pa.Blob()
    blob.data = bytearray(carry['blob'])
    for i, (kind, off, ln) in enumerate(carry['views']):
        blob.views.append([kind, off, ln])
        blob.by_hash.setdefault(kind + ':' + pa.sha256(carry['blob'][off:off + ln]), i)
    blob.dedup_hits = carry['dedupHits']
    blob.dedup_bytes = carry['dedupBytes']
    return blob


# ---- Build ------------------------------------------------------------------------------------------------------------------

def build(data, beech_data, carry):
    """data: the Realistic-Tree-Pilot inputs (None when the Sitka / oak portion is carried over); beech_data: the beech Pass 2 inputs."""
    beech_manifest = json.loads(beech_data[BEECH_MANIFEST])
    entries = check_beech_manifest(beech_manifest)
    manifest = None
    if data is not None:
        manifest = json.loads(data[MANIFEST])
        entries.update(check_manifest(manifest))
    blob = seeded_blob(carry) if carry is not None else pa.Blob()
    models = {}
    model_stats = []
    glb_images_match = {}
    glb_material_params = {}
    materials = {}
    if carry is not None:
        models.update(carry['models'])
        materials.update(carry['materials'])
        model_stats.extend(carry['provModels'])
    for sp, spec in SPECIES.items():
        if carry is not None and sp in CARRIED_SPECIES:
            continue
        files = beech_data if is_beech(sp) else data
        parsed = {}
        for variant in species_variants(spec):
            stem, reference, crown_top, form, impostor_material = variant_spec(spec, variant)
            for slot in (0, 1, 2):
                rel = model_file(spec, stem, spec['lodFiles'][slot])
                if rel not in parsed:
                    root_name = spec['rootNode'] % (form, spec['lodFiles'][slot]) if spec.get('rootNode') else None
                    prims, used_images = parse_tree_glb(rel, files[rel], spec, impostor_material, root_name)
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
                    envelope = {'crownYMin': round(min(crown_y), 4), 'crownYMax': round(max(crown_y), 4),
                                'crownGeometryMaxRadius': round(crown_r, 4), 'trunkYMin': round(min(trunk_y), 4)}
                    if is_beech(sp):
                        # The edge form's one-sided crown: its reach toward the open side (+X) and away from it (-X).
                        envelope['crownReachPlusXM'] = round(max(x for p in prims if p['node'] == 'Crown' for x in p['pos'][0::3]), 4)
                        envelope['crownReachMinusXM'] = round(-min(x for p in prims if p['node'] == 'Crown' for x in p['pos'][0::3]), 4)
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
        if carry is not None and sp in CARRIED_SPECIES:
            textures.update(carry['textures'])
            tex_stats.extend(t for t in carry['provTextures'] if species_of_key(t['key']) == sp)
            continue
        files = beech_data if is_beech(sp) else data
        for key, (f, role, img_name) in sorted(spec['textures'].items()):
            raw = files[f]
            h = texture_pin(f, sp)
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
    pin = carry['pin'] if carry is not None else SITKA_OAK_CARRY_SHA256
    digest = carry_digest(models, materials, blob.views, blob.data, textures, model_stats, tex_stats)
    if digest != pin:
        die('the Sitka / oak TREES portion has sha256 %s, not the pinned %s (%s)' % (
            digest, pin, 'carried over' if carry is not None else 'rebuilt from the Realistic-Tree-Pilot workshop'))
    sitka = SPECIES['sitka-spruce']
    oak = SPECIES['sessile-oak']
    beech = SPECIES['beech']
    files_pins = dict(GLB_SHA256)
    files_pins.update(BEECH_GLB_SHA256)
    meta = {
        'format': 'ccf-view25d-trees/2',
        'source': {'workshop': 'Realistic-Tree-Pilot-20261202', 'beechWorkshop': BEECH_WORKSHOP, 'files': {k: v for k, v in sorted(files_pins.items())}},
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
        # Sessile oak Pass 2 R2: variant key -> growth form (the three art variants draw the interior form; 'open' is the open-grown /
        # edge form chosen by the stand view's display rule), per-form references and the LOD2 crown-shell slot. Presentation only.
        'oak': {
            'pass': oak['pass'],
            'revision': 'R2',
            'formOfVariant': {v: f['form'] for v, f in oak['forms'].items()},
            'forms': {f['form']: {'variant': v, 'reference': dict(f['reference']), 'designCrownRadiusM': f['designCrownRadiusM'],
                                  'visibleCrownRadiusMaster': dict(f['visibleCrownRadiusMaster'])}
                      for v, f in oak['forms'].items() if v in ('mature', 'open')},
        },
        # European beech Pass 2: variant key -> growth form (the three art variants draw the interior form; 'edge' and 'open' are
        # chosen by the stand view's exposed-boundary display rule), per-form references (master measured) and the edge form's
        # open side. No impostor LOD. Presentation only.
        'beech': {
            'pass': beech['pass'],
            'formOfVariant': {v: f['form'] for v, f in beech['forms'].items()},
            'forms': {f['form']: {'variant': v, 'reference': dict(f['reference']), 'nominal': dict(f['nominal'])}
                      for v, f in beech['forms'].items() if v in ('mature', 'edge', 'open')},
            'edgeOpenSide': beech['edgeOpenSide'],
        },
        # The LOD tiers shipped for every species: the close-up LOD0 model only (SHIPPED_LODS; lod0_only()).
        'treeLods': list(SHIPPED_LODS),
        'views': blob.views,
        'models': models,
    }
    stats = {'models': model_stats, 'textures': tex_stats, 'blobBytes': len(blob.data), 'dedupHits': blob.dedup_hits,
             'dedupBytesSaved': blob.dedup_bytes}
    manifest_info = carry['manifest'] if carry is not None else manifest
    return meta, bytes(blob.data), textures, stats, manifest_info, beech_manifest


def lod0_only(meta, blob_bytes, textures, stats):
    """Keeps only the SHIPPED_LODS (LOD0) models of the built block: drops every LOD1 / LOD2 model and its provenance record, the
    runtime materials no kept primitive uses (the Sitka impostor and oak crown-shell materials) and the textures no kept material
    or primitive samples (their atlases), then re-encodes the blob canonically: the kept models in sorted key order, Sitka / oak
    (CARRIED_SPECIES) first so they keep the leading views, each primitive's views in VIEW_ATTRS order, identical bytes stored
    once. Returns (meta, blob_bytes, textures, stats) and the Sitka / oak carry digest of the result."""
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
    order = sorted(models, key=lambda k: (models[k]['speciesId'] not in CARRIED_SPECIES, k))
    new_models = {}
    for k in order:
        m = json.loads(json.dumps(models[k]))
        for p in m['primitives']:
            for a in VIEW_ATTRS:
                if isinstance(p.get(a), int):
                    kind, off, ln = old_views[p[a]]
                    p[a] = blob.add(kind, bytes(blob_bytes[off:off + ln]))
        new_models[k] = m
    out = dict(meta)
    out['models'] = {k: new_models[k] for k in sorted(new_models)}
    out['materials'] = {k: materials[k] for k in sorted(materials)}
    out['views'] = blob.views
    kept_keys = set(new_models)
    out_stats = dict(stats)
    out_stats['models'] = [m for m in stats['models'] if m['key'] in kept_keys]
    out_stats['textures'] = [t for t in stats['textures'] if t['key'] in textures]
    out_stats['blobBytes'] = len(blob.data)
    out_stats['dedupHits'] = blob.dedup_hits
    out_stats['dedupBytesSaved'] = blob.dedup_bytes
    # What is left out, from the species spec (the same whether the Sitka / oak portion was carried from an all-LOD or a LOD0-only
    # block): every LOD1 / LOD2 model key, and the impostor-role textures with their same-named runtime materials.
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
    digest = carry_digest(out['models'], out['materials'], out['views'], blob.data, textures, out_stats['models'], out_stats['textures'])
    return out, bytes(blob.data), textures, out_stats, digest


def render_block(meta, blob_bytes, textures):
    lines = [BEGIN_MARK + ' (view25d/assets/pack-trees.py; regenerate, never edit by hand) ==== //',
             '// Offline conversion of the approved realistic Sitka spruce Pass 5 (interior / edge / open-grown) / sessile oak Pass 2 R2',
             '// (interior / open-grown) / European beech Pass 2 (interior / edge / open-grown): the close-up LOD0 model of each form ONLY',
             '// (no LOD1 / LOD2, no impostor or crown shell; all %d pinned GLBs verified, %d embedded textures, each pinned by SHA-256).' % (
                 len(GLB_SHA256) + len(BEECH_GLB_SHA256), sum(1 for t in textures.values() if t['uri'])),
             '// Replaces the V2 living-tree models of these species in place (same keys <species>:<variant>:0; oak adds',
             '// sessile-oak:open:0, beech adds beech:edge:0 and beech:open:0).',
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


def build_provenance(resolved, block, stats, manifest, beech_manifest, carried):
    sitka = SPECIES['sitka-spruce']
    oak = SPECIES['sessile-oak']
    beech = SPECIES['beech']
    statuses = {sp: (beech_manifest['ownerApproval']['status'] if is_beech(sp) else manifest.get(spec['manifest'], {}).get('status'))
                for sp, spec in SPECIES.items()}
    tex_by_key = {t['key']: t for t in stats['textures']}
    model_by_source = {m['source']: m for m in stats['models']}

    def form_file(spec, f, lod):  # Sitka Pass 5 / oak Pass 2 / beech Pass 2 form file record (shipped LOD0 only)
        rel = model_file(spec, f['stem'], lod)
        m = model_by_source[rel]
        return {'file': rel, 'sha256': m['sha256'], 'bytes': m['bytes'], 'triangles': m['triangles']}

    def form_files(spec, f):
        out = {'lod%d' % lod: form_file(spec, f, lod) for lod in SHIPPED_LODS}
        out['notShipped'] = {'lod%d' % lod: {'file': model_file(spec, f['stem'], spec['lodFiles'][lod]),
                                             'sha256': glb_pin(sp_of(spec), model_file(spec, f['stem'], spec['lodFiles'][lod]))}
                             for lod in (1, 2)}
        return out

    def sp_of(spec):
        return next(sp for sp, s in SPECIES.items() if s is spec)

    return {
        'generator': 'view25d/assets/pack-trees.py',
        'python': sys.version.split()[0],
        'zlib': zlib.ZLIB_VERSION,
        'manifestAtGeneration': {'sha256': None if carried else MANIFEST_SHA256, 'status': statuses,
                                 'location': 'carried over (Realistic-Tree-Pilot workshop not supplied)' if carried else resolved[MANIFEST],
                                 'beechSha256': BEECH_MANIFEST_SHA256},
        # Inputs read from an archived copy because the canonical workshop path no longer holds the pinned bytes.
        'inputsFromArchivedCopies': {rel: loc for rel, loc in sorted(resolved.items()) if loc != rel},
        'command': 'python3 -I -B Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-trees.py '
                   '--beech-workshop <WORKSHOP_ROOT>/European-Beech-Pass2-LOCKED [--workshop <Realistic-Tree-Pilot-20261202>]',
        'source': {
            'workshop': 'Realistic-Tree-Pilot-20261202 (owner asset workshop; exports/ + textures/{sitka,oak-pass2}/): Sitka spruce Pass 5 '
                        'and sessile oak Pass 2 R2',
            'workshopRoot': 'passed as --workshop (the owner asset-workshop root; read only, never written). Optional: without it the '
                            'Sitka / oak portion of the TREES block is carried over byte-for-byte from the committed geometry.js under '
                            'the SITKA_OAK_CARRY_SHA256 pin (pack-trees.py); with it that portion is rebuilt and must reproduce the pin',
            'beechWorkshop': BEECH_WORKSHOP + ' (owner asset workshop; exports/glb/ + exports/textures/): European beech Pass 2',
            'beechWorkshopRoot': 'passed as --beech-workshop (<WORKSHOP_ROOT>/European-Beech-Pass2-LOCKED; read only, never written)',
            'sitkaOakCarrySha256': SITKA_OAK_CARRY_SHA256,
            # Pins of both workshops in one map each (the beech paths, exports/glb/beech_* and exports/textures/beech_*, are
            # relative to the beech workshop root).
            'glbSha256': {k: v for k, v in sorted(list(GLB_SHA256.items()) + list(BEECH_GLB_SHA256.items()))},
            'textureSha256': {f: v for f, v in sorted([(f, texture_pin(f)) for f in TEXTURE_SHA256] + list(BEECH_TEXTURE_SHA256.items()))},
            'manifestSha256': MANIFEST_SHA256,
            'beechManifestSha256': BEECH_MANIFEST_SHA256,
            'inputFallbacks': {k: list(v) for k, v in sorted(INPUT_FALLBACKS.items())},
            'referenceDimensions': {sp: {f['form']: dict(f['reference']) for f in spec['forms'].values()} for sp, spec in SPECIES.items()},
            'referenceNote': 'Sitka Pass 5 and oak Pass 2 R2: per growth form, the design heightM / dbhM / crownBaseM (manifest '
                             'sitkaPass5.growthForms / sessileOakPass2.growthForms) with the MEASURED visible crown radius (master p95) '
                             'as crownRadiusM. Beech Pass 2: per growth form, the MEASURED heightM / dbhM / crownRadiusM / crownBaseM of '
                             'the form master (beech manifest files[].measured). The existing trunk/crown scaling formula '
                             '(assetTreeTransforms) applies unchanged with the engine heightM / dbhCm / crownBaseM / radiusM. Art '
                             'calibration only, not engine data.',
            'statusNote': 'Sitka spruce Pass 5 is OWNER APPROVED + LOCKED (manifest sitkaPass5.approval.locked, 2026-12-10). Sessile oak '
                          'Pass 2 R2 is OWNER APPROVED + LOCKED (manifest sessileOakPass2.approval.locked, 2026-12-10); it supersedes the '
                          'pilot oak. European beech Pass 2 is OWNER APPROVED + LOCKED (beech manifest ownerApproval, 2026-12-11); it '
                          'supersedes the pilot beech (exports/beech-mature{,-s11,-s17}-lod*.glb and textures/beech/).',
            'licenceNote': 'Workshop reports/PROVENANCE-AND-LICENCES.md and reports/OAK-PASS2-PROVENANCE.md: geometry, foliage atlases '
                           'and the oak crown-shell bakes original (procedural, Blender); bark from Poly Haven CC0 scans, regraded (Sitka '
                           'keeps the deepened pine-bark stand-in by owner ruling; oak Pass 2 bark is CC0 tree_bark_03 regraded). Beech '
                           'Pass 2: the beech workshop reports/PROVENANCE-AND-LICENCES.md (own Blender Python growth + spray scripts, no '
                           'commercial add-ons). Publication/licensing acceptance is a separate owner gate.',
        },
        'variantMapping': {sp: {v: variant_spec(spec, v)[0] for v in species_variants(spec)} for sp, spec in SPECIES.items()},
        'lodSlots': {sp: {str(k): 'lod%d' % spec['lodFiles'][k] for k in SHIPPED_LODS} for sp, spec in SPECIES.items()},
        'closeUpOnly': {
            'task': 'inspect-cleanup-and-closeup-trees-only (2026-12-11)',
            'rule': 'Every stand tree is drawn with its close-up LOD0 model at every zoom; the stand view has no LOD switching. The '
                    'LOD1 / LOD2 GLBs of every form are still read and verified against their pins (and, for beech, the manifest '
                    'triangle counts), but are NOT shipped: their models, the Sitka Pass 5 LOD2 impostor materials / atlases and the oak '
                    'Pass 2 LOD2 crown-shell materials / textures are left out of the block (pack-trees.py lod0_only()).',
            'droppedModels': stats['droppedModels'],
            'droppedMaterials': stats['droppedMaterials'],
            'droppedTextures': stats['droppedTextures'],
            'lod0CarrySha256': SITKA_OAK_LOD0_CARRY_SHA256,
            'performanceNote': 'the previous LOD policy capped LOD0 at 48 trees because all-LOD0 frames were the slowest measured '
                               '(43-52 ms on an Intel UHD 630, R2 fixtures); close-up-only is the owner\'s choice and its frame cost is '
                               'not re-measured by this packer.',
        },
        'europeanBeechPass2': {
            'status': beech_manifest['ownerApproval']['status'],
            'approval': {'date': beech_manifest['ownerApproval'].get('date'), 'scope': beech_manifest['ownerApproval'].get('scope')},
            'acceptedCaveats': list(beech_manifest['ownerApproval'].get('acceptedCaveats', [])),
            'formOfVariant': {v: f['form'] for v, f in beech['forms'].items()},
            'formRule': 'The three art variants mature / dominant / suppressed (display hash) all draw the interior / woodland-grown form; '
                        'the model keys beech:edge:<lod> and beech:open:<lod> are the woodland-margin and open-grown forms. The stand view '
                        '(geometry.js beechGrowthFormAt) measures from the stem to the EXPOSED portions of its rack boundary (no other shown '
                        'rack just beyond them, nor across an extraction-rack strip up to 5 m wide): none within max(BEECH_EDGE_MIN_M, '
                        'engine crownRadiusM) -> interior; exposed only on one side -> edge, its open side (+X) turned along the outward '
                        'normal of the nearest exposed portion; exposed on two sides at least 60 degrees apart (an outer corner, or a rack '
                        'narrower than the crown band) -> open-grown. The countryside hedgerow beeches keep the interior form (see '
                        'hedgerow). Presentation only: engine heightM / dbhCm / crownBaseM / radiusM still scale every form and nothing '
                        'flows back to the engine.',
            'forms': {f['form']: {
                'variant': v,
                'label': BEECH_LABEL[f['form']],
                'files': form_files(beech, f),
                'reference': dict(f['reference']),
                'nominal': dict(f['nominal']),
            } for v, f in beech['forms'].items() if v in ('mature', 'edge', 'open')},
            'triangleBudgets': {'lod%d' % k: list(v) for k, v in sorted(BEECH_LOD_BUDGET.items())},
            'lod2': 'not shipped (close-up LOD0 only); the workshop LOD2 is a simplified 3D leaf-card silhouette (600-900 triangles), '
                    'verified against its pin only',
            'materials': 'Beech_Bark (OPAQUE, normal scale 1.0, trunk + crown branches) -> beech-bark; Beech_Leaf (MASK, glTF default '
                         'cutoff 0.5, double-sided) -> beech-foliage, cut out at ASSET_FOLIAGE_ALPHA_TEST 0.45 like every TREES cut-out, with '
                         'the leaf atlas normal map beech-foliage-normal at the GLB normal scale 1.0',
            'orientation': 'Root empty Beech_<form>_LOD<n> with identity transform; glTF +Y up; origin at the stem base; the edge form '
                           'opens toward glTF +X (yawed out of the rack at display time).',
            'hedgerow': 'Countryside hedgerow beeches (beech-01 / -02 / -03) draw the interior form at LOD0 (the only shipped model). '
                        'It does not fit the hedgerow beech clearance envelope of the countryside surround module (crownEnvelopeM '
                        '4.98-5.22 m at refHeightM 23 m), so the hedgerow layer narrows only the beech crown horizontally to that '
                        'envelope (HEDGEROW_MODEL_MAP crownEnvelopeRatio and hedgerowCrownFitXZ in geometry.js, measured on LOD0).',
            'supersedes': 'the pilot beech (Realistic-Tree-Pilot exports/beech-mature{,-s11,-s17}-lod{0,1,2}.glb, textures/beech/)',
        },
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
                'files': form_files(oak, f),
                'reference': dict(f['reference']),
                'designCrownRadiusM': f['designCrownRadiusM'],
                'visibleCrownRadiusMaster': dict(f['visibleCrownRadiusMaster']),
            } for v, f in oak['forms'].items() if v in ('mature', 'open')},
            'lod2': 'not shipped (close-up LOD0 only): the workshop LOD2 opaque multi-lobe crown shell and its sessile-oak-impostor-<form> '
                    'materials / textures are verified against their pins only',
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
                'files': form_files(sitka, f),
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
            'bark': 'Beech Pass 2: ONE MeshLambertMaterial beech-bark shared by the trunk and the crown branches: map=beech-bark (sRGB '
                    'JPEG), normalMap=beech-bark-normal (OpenGL), GLB normal scale 1.0, vertexColors. Oak Pass 2: sessile-oak-bark (trunk, '
                    '2.6) and sessile-oak-branch (crown limbs, 1.6), both on the sessile-oak-bark maps. Sitka: two bark '
                    'materials sampling the same maps (sitka-spruce-bark map + the Scots pine lower-bark normal, shared): '
                    'sitka-spruce-bark (trunk stem, GLB normal scale 3.2) and sitka-spruce-branch (crown branch tubes + dead stubs, '
                    'GLB normal scale 2.0). Each GLB baseColorFactor (Sitka branch 0.62, deadwood 0.55) is folded into that '
                    'primitive\'s COLOR_0 tint offline (identical Lambert result), and primitives of the same node + material are '
                    'merged, to keep draw calls within budget',
            'foliage': 'one MeshLambertMaterial per species: map=<species>-foliage (sRGB PNG, alpha cut-out alphaTest 0.45; the GLB MASK '
                       'cutoff is 0.45 for Sitka / oak and the glTF default 0.5 for beech), DoubleSide, vertexColors (COLOR_0 per-card tint); '
                       'no foliage normal map except beech Pass 2 (normalMap=beech-foliage-normal, the GLB leaf atlas normal, scale 1.0)',
            'ignored': 'roughness/metallic factors and KHR_materials_specular (Lambert materials like the other species)',
        },
        'embeddedModels': stats['models'],
        'embeddedTextures': stats['textures'],
        'notEmbedded': {
            'masters': '*-master.glb / *_master.glb (65k-500k triangles) are for offline renders, not mass instancing.',
            'foliage-normal-maps': 'Sitka / oak <species>_foliage_normal_1k.png are not embedded (lean bundle; the V2 species had none). The '
                                   'beech Pass 2 leaf atlas normal map IS embedded (beech-foliage-normal).',
            '2k-textures': 'the 1k set is what every LOD references; 2k / disp / roughness maps are master-only.',
            'lod1-lod2': 'every LOD1 / LOD2 model, the Sitka impostor and oak crown-shell materials and their textures (closeUpOnly).',
            'beech-workshop-sources': 'the beech workshop blend/, sources/, references/, comparisons/, scripts/ and *_master.glb are never read '
                                      'or packed.',
        },
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--workshop', '--exports', dest='workshop', default=None,
                    help='Realistic-Tree-Pilot workshop root (optional: without it the Sitka / oak portion is carried over, pinned)')
    ap.add_argument('--beech-workshop', dest='beech_workshop', required=True, help='European-Beech-Pass2-LOCKED workshop root')
    ap.add_argument('--geometry', default=os.path.join(HERE, '..', 'geometry.js'))
    ap.add_argument('--check', action='store_true', help='verify geometry.js and trees-provenance.json are reproducible; write nothing')
    args = ap.parse_args()

    geometry_path = os.path.normpath(args.geometry)
    old = open(geometry_path, 'rb').read().decode('utf-8')
    prov_path = os.path.join(HERE, 'trees-provenance.json')
    beech_data = read_beech_inputs(args.beech_workshop)
    if args.workshop:
        data, resolved = read_inputs(args.workshop)
        carry = None
    else:
        data, resolved = None, {}
        carry = load_carry(old, prov_path)
    meta, blob_bytes, textures, stats, manifest_info, beech_manifest = build(data, beech_data, carry)
    meta, blob_bytes, textures, stats, lod0_digest = lod0_only(meta, blob_bytes, textures, stats)
    if lod0_digest != SITKA_OAK_LOD0_CARRY_SHA256:
        die('the LOD0-only Sitka / oak TREES portion has sha256 %s, not the pinned SITKA_OAK_LOD0_CARRY_SHA256 %s' % (
            lod0_digest, SITKA_OAK_LOD0_CARRY_SHA256))
    block = render_block(meta, blob_bytes, textures)
    if 'const PINE_PAYLOAD_TEXTURES' not in old or '"%s": { meta: {' % PINE_SHARED_TEXTURE not in old or \
            '"sha256":"%s"' % PINE_SHARED_SHA256 not in old:
        die('geometry.js has no PINE block texture %s with sha256 %s to share' % (PINE_SHARED_TEXTURE, PINE_SHARED_SHA256))
    new = splice(old, block)
    if '\r' in new or new.startswith('﻿'):
        die('CR/BOM in output')
    provenance = build_provenance(resolved, block, stats, manifest_info, beech_manifest, carry is not None)
    prov_text = json.dumps(provenance, indent=2, sort_keys=True) + '\n'
    archived = [(rel, loc) for rel, loc in sorted(resolved.items()) if loc != rel]
    mode = 'Sitka / oak carried over (pinned)' if carry is not None else 'Sitka / oak rebuilt from the Realistic-Tree-Pilot workshop'
    if args.check:
        ok = new == old
        prov_ok = False
        if os.path.exists(prov_path):
            committed = json.loads(open(prov_path).read())
            ignored = ('python', 'zlib', 'manifestAtGeneration', 'inputsFromArchivedCopies')
            prov_ok = all(committed.get(k) == provenance[k] for k in provenance if k not in ignored) and \
                set(committed) - set(ignored) == set(provenance) - set(ignored)
            for k in sorted(set(committed) | set(provenance)):
                if k not in ignored and committed.get(k) != provenance.get(k):
                    print('provenance key differs: %s' % k)
        others, ordered = check_other_blocks(old)
        others_ok = ordered and all(r[2] for r in others)
        print('MODE %s; Sitka / oak portion matches %s; LOD0-only portion matches SITKA_OAK_LOD0_CARRY_SHA256 %s' % (
            mode, 'SITKA_OAK_LOD0_CARRY_SHA256' if carry is not None and carry['pin'] == SITKA_OAK_LOD0_CARRY_SHA256 else 'SITKA_OAK_CARRY_SHA256',
            SITKA_OAK_LOD0_CARRY_SHA256))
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
    print('inputs verified: %d beech GLB + %d beech textures + beech manifest%s' % (
        len(BEECH_GLB_SHA256), len(BEECH_TEXTURE_SHA256),
        '' if carry is not None else '; %d GLB + %d textures + manifest' % (len(GLB_SHA256), len(TEXTURE_SHA256))))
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
    print('LOD0 only: dropped %d models, materials %s, textures %s' % (len(stats['droppedModels']), stats['droppedMaterials'], stats['droppedTextures']))
    print('blob %d bytes (dedup saved %d over %d views); generated block %d bytes sha256 %s' % (
        stats['blobBytes'], stats['dedupBytesSaved'], stats['dedupHits'], provenance['output']['generatedBlockBytes'],
        provenance['output']['generatedBlockSha256']))


if __name__ == '__main__':
    main()
