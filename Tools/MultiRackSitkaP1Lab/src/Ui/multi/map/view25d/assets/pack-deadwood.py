#!/usr/bin/env python3
"""Offline converter: locked Deadwood-Stumps-Brash-20261204 workshop pack -> generated DEADWOOD payload block in geometry.js.

Standard library only; nothing here runs in the browser. The shared logic lives in pack-workshop-common.py (imported by
path), which reuses the pack-assets.py GLB / quantisation / de-duplication helpers. This script only describes the pack.

Inputs (each pinned by SHA-256 below; any mismatch stops the run; the workshop folder is only read)
  - ten GLBs: fresh conifer / broadleaf stumps, two conifer brash patches, conifer / broadleaf snags (LOD0 + LOD1) and
    the early (decay stages 0-1) / weathered (stages 2-4) fallen logs;
  - two shared 1024 px texture sets, each embedded ONCE: ccf_deadwood_{albedo.jpg, normal.jpg, orm.png} (M_CCF_Deadwood,
    sampled by every GLB, including the lopped limbs of the brash patches) and ccf_brash_{albedo.png, normal.jpg, orm.png}
    (M_CCF_Brash, the brash cards only);
  - exports/asset-manifest.json (read, not pinned): triangle counts, hashes and referenceDimensions are cross-checked.

Usage (Linux python3):
  python3 -I -B pack-deadwood.py [--workshop <exports>]   # default: $CCF_WORKSHOP_DIR/Deadwood-Stumps-Brash-20261204/exports
  (provenance records the folder as <asset-workshop>/..., never the local path)
  python3 -I -B pack-deadwood.py --check     # verify geometry.js / deadwood-provenance.json are reproducible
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
    'deadwood': {
        'keyPrefix': 'ccf-deadwood',
        'albedo': {'file': 'textures/ccf_deadwood_albedo.jpg', 'sha256': '33fd5932d564bd34b3ce1996de8caa4ddbb3bc5245e73707b00bd4bd567238cb', 'glbImage': 'ccf_deadwood_albedo'},
        'normal': {'file': 'textures/ccf_deadwood_normal.jpg', 'sha256': '5f13cea0adc6bdebd8ffd899392ba10a1a9b79a748728f530ccd7b4d7a7594f1', 'glbImage': 'ccf_deadwood_normal'},
        'orm': {'file': 'textures/ccf_deadwood_orm.png', 'sha256': 'd9c6b3ad900832ffa4f7db65b8f794aff0685f32df3cf88b5b9805a39e374352', 'glbImage': 'ccf_deadwood_orm'},
    },
    'brash': {
        'keyPrefix': 'ccf-brash',
        'albedo': {'file': 'textures/ccf_brash_albedo.png', 'sha256': 'd7d744bd5ffafdfacfbfa06cd7f8688c89b56dbcea2cf1ae6d3b34e43f2c6992', 'glbImage': 'ccf_brash_albedo'},
        'normal': {'file': 'textures/ccf_brash_normal.jpg', 'sha256': '4059af6e683d84d5f01ece75e18d4e3b21d9586268672900fddfcd6e6c528253', 'glbImage': 'ccf_brash_normal'},
        'orm': {'file': 'textures/ccf_brash_orm.png', 'sha256': '181781a0eb8891ff56b1e44b736931bd2f7520b9a59c07a823b4c31756ab325b', 'glbImage': 'ccf_brash_orm'},
    },
}

# GLB material -> texture set and the exact material semantics the manifest states (alpha cutoff rounded to 4 places).
MATERIALS = {
    'M_CCF_Deadwood': {'textureSet': 'deadwood', 'alpha': 'OPAQUE', 'alphaCutoff': None, 'doubleSided': False},
    'M_CCF_Brash': {'textureSet': 'brash', 'alpha': 'MASK', 'alphaCutoff': 0.45, 'doubleSided': True},
}


def skirt_check(depth):
    def check(env):
        if abs(env['min'][1] + depth) > 0.002:
            return 'lowest glTF Y %.4f, expected the %.3f m buried skirt' % (env['min'][1], -depth)
        return None
    return check


def brash_check(env):
    return None if -0.01 <= env['min'][1] <= 0.0 and env['max'][1] < 0.5 else 'brash mat must sit on the ground (Y -0.01..0.5)'


def log_check(sunk):
    def check(env):
        if abs(env['min'][1] + sunk) > 0.003 or abs(env['max'][0] - env['min'][0] - 6.0) > 0.01:
            return 'log must be 6 m along X with its underside sunk %.2f m' % sunk
        return None
    return check


GLBS = [
    {'key': 'stump-conifer-fresh', 'file': 'glb/stump_conifer_fresh.glb', 'sha256': 'f6f507566f147f2acf15fd34bfc9a992c352130a5b1c6776b37177c6d3ba9a23',
     'node': 'Stump', 'kind': 'stump', 'group': 'conifer', 'triangles': 372,
     'reference': {'diameterM': 0.3, 'heightM': 0.3, 'buriedSkirtM': 0.05}, 'envelopeCheck': skirt_check(0.05)},
    {'key': 'stump-broadleaf-fresh', 'file': 'glb/stump_broadleaf_fresh.glb', 'sha256': 'd8402801f10c623c4590d20c22ae6b5c4197058ca9d2df4124155a9f7ded0fc1',
     'node': 'Stump', 'kind': 'stump', 'group': 'broadleaf', 'triangles': 410,
     'reference': {'diameterM': 0.34, 'heightM': 0.32, 'buriedSkirtM': 0.05}, 'envelopeCheck': skirt_check(0.05)},
    {'key': 'brash-patch-conifer-01', 'file': 'glb/brash_patch_conifer_01.glb', 'sha256': 'a3252d8d6cb218aff86f1a9de93a1d95f9d8841c275d86652ecd949b56057732',
     'node': 'BrashPatch', 'kind': 'brash', 'group': 'conifer', 'triangles': 406,
     'reference': {'footprintM': [2.0, 1.4], 'peakHeightM': 0.27}, 'envelopeCheck': brash_check},
    {'key': 'brash-patch-conifer-02', 'file': 'glb/brash_patch_conifer_02.glb', 'sha256': 'a6e37a23d2ed6f2c8e2578e827acf0396faac369e79a1f31a9bd365e375f1373',
     'node': 'BrashPatch', 'kind': 'brash', 'group': 'conifer', 'triangles': 386,
     'reference': {'footprintM': [2.0, 1.4], 'peakHeightM': 0.24}, 'envelopeCheck': brash_check},
    {'key': 'snag-conifer-01:lod0', 'file': 'glb/snag_conifer_01.glb', 'sha256': 'c541c185d00f4bd9c2f9ddb15fa34e44361098a024186da947f08f6c6444258b',
     'node': 'Snag', 'kind': 'snag', 'group': 'conifer', 'lod': 0, 'triangles': 1321,
     'reference': {'heightM': 14.0, 'dbhM': 0.28, 'dbhCm': 28.000000000000004, 'buriedSkirtM': 0.15}, 'envelopeCheck': skirt_check(0.15)},
    {'key': 'snag-conifer-01:lod1', 'file': 'glb/snag_conifer_01_lod1.glb', 'sha256': 'fb1e54fb64b7a506974aba2e786d59c7b9676859c63910bf96e4175fe0883f1f',
     'node': 'Snag', 'kind': 'snag', 'group': 'conifer', 'lod': 1, 'triangles': 432,
     'reference': {'heightM': 14.0, 'dbhM': 0.28, 'dbhCm': 28.000000000000004, 'buriedSkirtM': 0.15}, 'envelopeCheck': skirt_check(0.15)},
    {'key': 'snag-broadleaf-01:lod0', 'file': 'glb/snag_broadleaf_01.glb', 'sha256': '95bbf1bcd4ea54f28ff32ab7e0970b3b0240f64e7ac157ca2a7fdc19178b09b6',
     'node': 'Snag', 'kind': 'snag', 'group': 'broadleaf', 'lod': 0, 'triangles': 1214,
     'reference': {'heightM': 12.0, 'dbhM': 0.32, 'dbhCm': 32.0, 'buriedSkirtM': 0.15}, 'envelopeCheck': skirt_check(0.15)},
    {'key': 'snag-broadleaf-01:lod1', 'file': 'glb/snag_broadleaf_01_lod1.glb', 'sha256': 'd51fec7807304f08988fd148fe5e59af5439476cd74f9aa2ec85fb50625e2e5a',
     'node': 'Snag', 'kind': 'snag', 'group': 'broadleaf', 'lod': 1, 'triangles': 374,
     'reference': {'heightM': 12.0, 'dbhM': 0.32, 'dbhCm': 32.0, 'buriedSkirtM': 0.15}, 'envelopeCheck': skirt_check(0.15)},
    {'key': 'fallen-log-early', 'file': 'glb/fallen_log_early.glb', 'sha256': 'c2d1f2d07607072126b9caace1a9307f18be929ce530aef6c679e12627ff70a7',
     'node': 'Log', 'kind': 'fallen-log', 'group': 'decay-0-1', 'triangles': 594,
     'reference': {'lengthM': 6.0, 'diameterM': 0.26, 'sunkIntoLitterM': 0.02}, 'envelopeCheck': log_check(0.02)},
    {'key': 'fallen-log-weathered', 'file': 'glb/fallen_log_weathered.glb', 'sha256': '6d315b85fb7a6125512059746b3c9ab9d32d74f9428134a37ab948ff14c69dd9',
     'node': 'Log', 'kind': 'fallen-log', 'group': 'decay-2-4', 'triangles': 564,
     'reference': {'lengthM': 6.0, 'diameterM': 0.28, 'sunkIntoLitterM': 0.05}, 'envelopeCheck': log_check(0.05)},
]

PACK = {
    'doc': __doc__,
    'script': 'pack-deadwood.py',
    'failTag': 'PACK-DEADWOOD',
    'format': 'ccf-view25d-deadwood/1',
    'blockName': 'DEADWOOD',
    'beginMark': '// ==== BEGIN GENERATED DEADWOOD PAYLOAD',
    'endMark': '// ==== END GENERATED DEADWOOD PAYLOAD ==== //',
    'provenanceFile': 'deadwood-provenance.json',
    'workshopName': 'Deadwood-Stumps-Brash-20261204',
    'defaultExports': '<asset-workshop>/Deadwood-Stumps-Brash-20261204/exports',
    'textureSets': TEXTURE_SETS,
    'materials': MATERIALS,
    'glbs': GLBS,
    'reference': lambda e: dict(e['referenceDimensions']),
    'licenceNote': 'Workshop reports/PROVENANCE-AND-LICENCES.md: all geometry, end-grain discs and the brash card atlas are '
                   'original work made in the workshop (Blender Python + NumPy); bark/wood/moss bands derive from CC0 scans '
                   '(Poly Haven pine_bark, jolcham_oak_bark_01, rough_wood; ambientCG Moss002), regraded and resampled. No '
                   'commercial, EcoViz or AI-generated material. Publication/licensing acceptance is a separate owner gate.',
    'materialNotes': {
        'M_CCF_Deadwood (OPAQUE, single-sided)': 'texture set "deadwood": MeshStandardMaterial map=ccf-deadwood-albedo (sRGB JPEG), '
                                                'normalMap=ccf-deadwood-normal (OpenGL +Y, scale 1), roughnessMap=ccf-deadwood-orm '
                                                '(glTF metallic-roughness packing: G = roughness), metalness 0, FrontSide',
        'M_CCF_Brash (MASK 0.45, double-sided)': 'texture set "brash": MeshStandardMaterial map=ccf-brash-albedo (sRGB PNG with alpha, '
                                                'alphaTest 0.45), normalMap=ccf-brash-normal, roughnessMap=ccf-brash-orm, metalness 0, DoubleSide',
        'brash GLBs': 'two primitives each: the lopped limbs use M_CCF_Deadwood (deadwood set), the needle sprays M_CCF_Brash (brash set)',
        'ignored': 'the ORM R channel (unused per the manifest) and the preview JPEGs',
    },
    'notEmbedded': {
        'previews': 'textures/ccf_deadwood_preview.jpg and ccf_brash_preview.jpg are review images, not runtime maps.',
        'per-GLB texture copies': 'every GLB embeds byte-identical copies of its texture set; only one copy per set is embedded.',
        'decayed stumps / broadleaf brash': 'the pack has neither; broadleaf felled stems get no brash, all stumps use the fresh assets.',
    },
}

if __name__ == '__main__':
    # pack-workshop-common.py records defaultExports in the provenance, so it stays a placeholder; the real folder
    # comes from --workshop or, when that is not given, from $CCF_WORKSHOP_DIR.
    if os.environ.get('CCF_WORKSHOP_DIR') and not any(a.split('=')[0] in ('--workshop', '--exports') for a in sys.argv[1:]):
        sys.argv[1:1] = ['--workshop', os.path.join(os.environ['CCF_WORKSHOP_DIR'], PACK['workshopName'], 'exports')]
    common.run(PACK)
