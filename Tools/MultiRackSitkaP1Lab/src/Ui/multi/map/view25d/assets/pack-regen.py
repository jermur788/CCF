#!/usr/bin/env python3
"""Offline converter: locked Regen-Shelters-Undergrowth-20261204 workshop pack -> generated REGEN payload block in geometry.js.

Standard library only; nothing here runs in the browser. The shared logic lives in pack-workshop-common.py (imported by
path), which reuses the pack-assets.py GLB / quantisation / de-duplication helpers. This script only describes the pack.

Inputs (each pinned by SHA-256 below; any mismatch stops the run; the workshop folder is only read)
  - ten GLBs: four species saplings (Sitka spruce, Scots pine, sessile oak, beech), conifer / broadleaf natural seedling
    clusters, the active / expired tree shelter, one bramble and one bracken undergrowth patch;
  - two shared 1024 px texture sets, each embedded ONCE: ccf_regen_wood_{albedo.jpg, normal.png, orm.png} (M_CCF_RegenWood:
    stems, canes, stipes, shelter tubes, stakes and ties) and ccf_regen_foliage_{albedo.png, normal.png, orm.png}
    (M_CCF_RegenFoliage cards). Shelters embed only the wood set;
  - exports/asset-manifest.json (read, not pinned): triangle counts, hashes and reference dimensions are cross-checked.

Usage (Linux python3):
  python3 -I -B pack-regen.py [--workshop <exports>]   # default: $CCF_WORKSHOP_DIR/Regen-Shelters-Undergrowth-20261204/exports
  (provenance records the folder as <asset-workshop>/..., never the local path)
  python3 -I -B pack-regen.py --check     # verify geometry.js / regen-provenance.json are reproducible
Run pack-deadwood.py before pack-regen.py when both blocks are generated from scratch (blocks are appended in run order).
"""
import importlib.util
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
_spec = importlib.util.spec_from_file_location('ccf_pack_workshop_common', os.path.join(HERE, 'pack-workshop-common.py'))
common = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(common)

TEXTURE_SETS = {
    'regen-wood': {
        'keyPrefix': 'ccf-regen-wood',
        'albedo': {'file': 'textures/ccf_regen_wood_albedo.jpg', 'sha256': '88676ec0a653d40e70f9cc8555a67e13cd1444a1d49754772a398a7ce1d7c2d9', 'glbImage': 'ccf_regen_wood_albedo'},
        'normal': {'file': 'textures/ccf_regen_wood_normal.png', 'sha256': '636cc28be6f744e19c7b31b5a2f4648fef509b3f1970407d51eb7ebd80a0bed5', 'glbImage': 'ccf_regen_wood_normal'},
        'orm': {'file': 'textures/ccf_regen_wood_orm.png', 'sha256': '3b73385c3850cfb29e7285989eac4c1a27d404987181f686f4ae3d122a5cd5ee', 'glbImage': 'ccf_regen_wood_orm'},
    },
    'regen-foliage': {
        'keyPrefix': 'ccf-regen-foliage',
        'albedo': {'file': 'textures/ccf_regen_foliage_albedo.png', 'sha256': '7d8f04da8372d2573de61bfa701b6a6c21e3ec5fedf3ab943d450584b0be6fe6', 'glbImage': 'ccf_regen_foliage_albedo'},
        'normal': {'file': 'textures/ccf_regen_foliage_normal.png', 'sha256': 'dc3a95a01c66a3a90672e498dcc4be90d34abaf07054877a451f7413159fe05c', 'glbImage': 'ccf_regen_foliage_normal'},
        'orm': {'file': 'textures/ccf_regen_foliage_orm.png', 'sha256': '1598cd4878b61fb5ffcfacdf56e7b74e296d830d58b97aaa9c73d6fd864752e0', 'glbImage': 'ccf_regen_foliage_orm'},
    },
}

MATERIALS = {
    'M_CCF_RegenWood': {'textureSet': 'regen-wood', 'alpha': 'OPAQUE', 'alphaCutoff': None, 'doubleSided': False},
    # Single-sided on purpose: the cards are authored as back-to-back pairs, each with its own sky-biased normal.
    'M_CCF_RegenFoliage': {'textureSet': 'regen-foliage', 'alpha': 'MASK', 'alphaCutoff': 0.45, 'doubleSided': False},
}


def top_check(top, low):
    def check(env):
        if abs(env['max'][1] - top) > 0.003 or not (low - 0.006 <= env['min'][1] <= 0.0):
            return 'expected glTF Y top %.3f m and a buried base near %.3f m' % (top, low)
        return None
    return check


def sapling(key, file, sha, tris, crown):
    return {'key': key, 'file': file, 'sha256': sha, 'node': 'Sapling', 'kind': 'sapling', 'group': key.split('-', 1)[1],
            'triangles': tris, 'reference': {'heightM': 1.5, 'crownWidthM': crown, 'modelHeightM': 1.5},
            'envelopeCheck': top_check(1.5, -0.026)}


GLBS = [
    sapling('sapling-sitka', 'glb/sapling_sitka.glb', '349332ca068e911832485f917b45db8d6c3a02e97a11159ae6d5c77e097094ec', 1096, 0.6),
    sapling('sapling-pine', 'glb/sapling_pine.glb', '3c0a122cc9d7b3941cf4e6287ae9c10b78344150b179ddf6e185fc9020bc539a', 820, 0.65),
    sapling('sapling-oak', 'glb/sapling_oak.glb', 'be287b1b5b16a70a6c40c55e8191ace8ef9ac65fdc28564e54fe522df46eb82f', 660, 0.75),
    sapling('sapling-beech', 'glb/sapling_beech.glb', '79a6e8cc361d43ebe5af5904407b59ad1cb34a9fb2ded8799572bc709e02c618', 748, 0.8),
    {'key': 'seedling-cluster-conifer', 'file': 'glb/seedling_cluster_conifer.glb', 'sha256': '20f659bfe97c84255a426eb96d25509ad6f80b888ffc08d3e44430ead3ca080b',
     'node': 'SeedlingCluster', 'kind': 'seedling-cluster', 'group': 'conifer', 'triangles': 168,
     'reference': {'heightRangeM': [0.25, 0.45], 'footprintM': [0.8, 0.8], 'plants': 6, 'modelHeightM': 0.455},
     'envelopeCheck': top_check(0.4545, -0.035)},
    {'key': 'seedling-cluster-broadleaf', 'file': 'glb/seedling_cluster_broadleaf.glb', 'sha256': '8da2370e944ed5f3dc37b4b363cc6b1ed51f7bd32c13d05b2a682eb5abe96b00',
     'node': 'SeedlingCluster', 'kind': 'seedling-cluster', 'group': 'broadleaf', 'triangles': 140,
     'reference': {'heightRangeM': [0.25, 0.45], 'footprintM': [0.8, 0.8], 'plants': 5, 'modelHeightM': 0.448},
     'envelopeCheck': top_check(0.4477, -0.035)},
    {'key': 'tree-shelter-active', 'file': 'glb/tree_shelter_active.glb', 'sha256': '50e7ccb02fc845d9e28ba64f52841864bbb6dbbe2618c04fcb42c494aeb42b2b',
     'node': 'TreeShelter', 'kind': 'tree-shelter', 'group': 'active', 'triangles': 244,
     'reference': {'heightM': 1.2, 'tubeDiameterM': 0.11, 'stakeHeightM': 1.35, 'state': 'active', 'modelHeightM': 1.2},
     'envelopeCheck': top_check(1.35, -0.03)},
    {'key': 'tree-shelter-expired', 'file': 'glb/tree_shelter_expired.glb', 'sha256': 'ddb68b30077dc779d9af810ad5304f58555ef75e71c979b4856f619667a8f9c3',
     'node': 'TreeShelter', 'kind': 'tree-shelter', 'group': 'expired', 'triangles': 300,
     'reference': {'heightM': 1.2, 'tubeDiameterM': 0.11, 'stakeHeightM': 1.35, 'state': 'expired', 'leanDeg': 9.0, 'modelHeightM': 1.2},
     'envelopeCheck': top_check(1.35, -0.03)},
    {'key': 'undergrowth-bramble-01', 'file': 'glb/undergrowth_bramble_01.glb', 'sha256': 'fd408cb4f2230f048c176a154323ead9ec9ea0253529eaa45d7cd733fad85945',
     'node': 'Undergrowth', 'kind': 'undergrowth', 'group': 'bramble', 'triangles': 662,
     'reference': {'peakHeightM': 0.65, 'footprintM': [1.8, 1.8], 'species': 'bramble', 'modelHeightM': 0.65},
     'envelopeCheck': top_check(0.6899, -0.028)},
    {'key': 'undergrowth-bracken-01', 'file': 'glb/undergrowth_bracken_01.glb', 'sha256': '8448ba3442bb247c5e368ae523d453a0233293e63dfdae384f30dd92c13fb477',
     'node': 'Undergrowth', 'kind': 'undergrowth', 'group': 'bracken', 'triangles': 612,
     'reference': {'peakHeightM': 0.85, 'footprintM': [1.8, 1.8], 'species': 'bracken', 'modelHeightM': 0.85},
     'envelopeCheck': top_check(0.8461, -0.028)},
]


def reference_of(e):
    ref = dict(e['reference'])
    ref['modelHeightM'] = e['heightM']
    return ref


PACK = {
    'doc': __doc__,
    'script': 'pack-regen.py',
    'failTag': 'PACK-REGEN',
    'format': 'ccf-view25d-regen/1',
    'blockName': 'REGEN',
    'beginMark': '// ==== BEGIN GENERATED REGEN PAYLOAD',
    'endMark': '// ==== END GENERATED REGEN PAYLOAD ==== //',
    'provenanceFile': 'regen-provenance.json',
    'workshopName': 'Regen-Shelters-Undergrowth-20261204',
    'defaultExports': '<asset-workshop>/Regen-Shelters-Undergrowth-20261204/exports',
    'textureSets': TEXTURE_SETS,
    'materials': MATERIALS,
    'glbs': GLBS,
    'reference': reference_of,
    'licenceNote': 'Workshop reports/PROVENANCE-AND-LICENCES.md: all geometry, the foliage atlas (16 modelled plant parts baked '
                   'to cards) and the procedural wood/shelter atlas are original work made in the workshop; the only '
                   'third-party image in any GLB is the CC0 Poly Haven rough_wood scan (weathered-stake band), regraded. No '
                   'commercial, EcoViz or AI-generated material. Publication/licensing acceptance is a separate owner gate.',
    'materialNotes': {
        'M_CCF_RegenWood (OPAQUE, single-sided)': 'texture set "regen-wood": MeshStandardMaterial map=ccf-regen-wood-albedo (sRGB JPEG), '
                                                 'normalMap=ccf-regen-wood-normal (OpenGL +Y, scale 1), roughnessMap=ccf-regen-wood-orm '
                                                 '(G = roughness), metalness 0, FrontSide',
        'M_CCF_RegenFoliage (MASK 0.45, single-sided)': 'texture set "regen-foliage": MeshStandardMaterial map=ccf-regen-foliage-albedo '
                                                       '(sRGB PNG with alpha, alphaTest 0.45), normalMap=ccf-regen-foliage-normal, '
                                                       'roughnessMap=ccf-regen-foliage-orm, metalness 0, FrontSide (back-to-back card pairs)',
        'ignored': 'the ORM R channel and the preview JPEGs',
    },
    'notEmbedded': {
        'previews': 'textures/ccf_regen_wood_preview.jpg and ccf_regen_foliage_preview.jpg are review images, not runtime maps.',
        'per-GLB texture copies': 'every GLB embeds byte-identical copies of its texture sets; only one copy per set is embedded.',
        'birch / alder saplings': 'the pack has no birch or alder sapling; such planted juveniles keep the procedural sapling marker.',
    },
}

if __name__ == '__main__':
    # pack-workshop-common.py records defaultExports in the provenance, so it stays a placeholder; the real folder
    # comes from --workshop or, when that is not given, from $CCF_WORKSHOP_DIR.
    if os.environ.get('CCF_WORKSHOP_DIR') and not any(a.split('=')[0] in ('--workshop', '--exports') for a in sys.argv[1:]):
        sys.argv[1:1] = ['--workshop', os.path.join(os.environ['CCF_WORKSHOP_DIR'], PACK['workshopName'], 'exports')]
    common.run(PACK)
