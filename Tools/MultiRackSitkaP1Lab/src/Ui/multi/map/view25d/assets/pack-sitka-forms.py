#!/usr/bin/env python3
"""Pack eleven Sitka display shapes from pinned B11/B13 and subtle workshop inputs.
Read the workshop without modifying it. Use --check to reproduce the binary, JS and provenance.
"""
import argparse
import base64
import hashlib
import importlib.util
import json
import os
import re
import runpy
import subprocess
import sys
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True


def _load(name, file):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, file))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


subtle = _load('ccf_sitka_subtle', 'sitka_subtle.py')
pa = _load('ccf_pack_assets', 'pack-assets.py')
fbx = _load('ccf_fbx_binary', 'fbx_binary.py')

COMMIT = '81f36cf9e09f58e2dfda72b3da1ecdae361f50f7'
ART = 'Assets/ForestPrototype/Art/SitkaVariationsB11/'
IMPORTER = 'Tools/Build/Woodland/ImportSitkaVariations.cs'
SELECTOR = 'Assets/ForestPrototype/Bridge/RackSitkaForms.cs'
SPRUCE = 'Assets/ForestPrototype/WoodlandSpruce.cs'
PINS = {
    ART + 'Models/sitka-crop-interior.fbx': '68942b59719a7ffec9dc857356c358816674eea047fea710c545d559fb5d645d',
    ART + 'Models/sitka-crop-interior-b.fbx': '863230ccf73a9e539fbb13018e308eebec8490cc2115272cd2f3d6d56b3bf879',
    ART + 'Models/sitka-crop-released.fbx': 'a43e3ca3dcb57d7520741f7a398bee8c969120c5ea65f482ba9a7b2cdcdd4aee',
    ART + 'Models/sitka-forked.fbx': 'd16d7dedccbedd51d4a17c8d6f3289d41f0d6053215f1f4e846b189929371556',
    ART + 'Models/sitka-forked-b.fbx': '38c67b458b6f4518f25bc89c3f7ed99e1043d416e781ed9f998e26fc7e5a27e1',
    ART + 'Models/sitka-wolf.fbx': '9f96fbd6d97cbdd7b0269d658e72d086f264e47ef3c0a85c1a0ac43464ab7f73',
    ART + 'Models/sitka-broken-top.fbx': '0185cb95eb84a14e22374e58d01569c51db928b90e3390cf9fbd61962f9fc407',
    ART + 'Models/sitka-habitat.fbx': '5e41b0e4d7aecbe17c247986181334f7d45aab737c831aa776d470021d16f8e8',
    ART + 'Textures/sitka_bark_albedo_1k.jpg': '3ac554927edc12d06951d56f97f13f3e62a68871ee250c2fef92b732b09cd7fc',
    ART + 'Textures/sitka_bark_nor_gl_1k.jpg': '7172a451bf6a84166cdf2a8b2adbfe701ae98a255f2cf87b2046191312d8384b',
    ART + 'Textures/sitka_foliage_albedo_1k.png': 'ed8c3c3f1c0cb0ece2d4c7a485ce44363d0ece485c8c6856e0701edf96f17278',
    ART + 'Textures/sitka_foliage_normal_1k.png': 'd82715a73f80fd7621cfd311bbbddc1945a349d2d5ebaa298c5ff847d1d4659d',
    IMPORTER: 'e0c1c085f14456c197218fe85777fa59d61d1762119cd27b39c4be7c9ccd2162',
    SELECTOR: '6f7551262379e165a916fff1bf6c0d47d5f6c07aa82f57e3435269e8305c6d75',
    SPRUCE: '386773bbaf052427aa33e73289830202e381934ae1519a0e43566e26bfb604e1',
}
# The eight approved forms, in the importer's order (prefab name -> FBX stem). Basal sweep is deliberately absent.
FORMS = ('CropInterior', 'CropReleased', 'Forked', 'Wolf', 'BrokenTop', 'CropInteriorB', 'ForkedB', 'Habitat')
# The four forms B13 (derive.py) left as the plain workshop conversions: checked against the workshop GLBs with --workshop.
WORKSHOP_UNCHANGED = {'CropInterior': 'sitka-crop-interior.glb', 'CropReleased': 'sitka-crop-released.glb',
                      'Wolf': 'sitka-wolf.glb', 'BrokenTop': 'sitka-broken-top.glb'}
# Workshop MANIFEST.md SHA-256s (Sitka-Variations-20261218, File integrity table).
WORKSHOP_GLB_SHA256 = {
    'sitka-crop-interior.glb': '6929bc1e942ace6353c3061798bb750aaa7e119285ec8214f2e51513863cfc19',
    'sitka-crop-released.glb': '466209cebaf19bac2a2bbe47830d37d153ab132dbf09d6a0b90a2b3fdc0a9e30',
    'sitka-wolf.glb': 'd7be68999685c7d7719ee7e11cc229a62d79255de6eb17a0819c48647cb71f3e',
    'sitka-broken-top.glb': 'f09a5e3b7f26721bd4f95154cfdda5af8d74bdc7ae15ac129d1d3db2e33d543e',
}
WORKSHOP_NOT_PACKED = {'sitka-basal-sweep.glb': '2386b02890a8722697f3502a71a0c52d999d4fcf7c840a13a428542681749098'}

BLOCK = 'SITKAFORMS'
PACK = 'sitkaforms'
BEGIN_MARK = '// ==== BEGIN GENERATED SITKAFORMS PAYLOAD'
END_MARK = '// ==== END GENERATED SITKAFORMS PAYLOAD ==== //'
AFTER_MARK = '// ==== END GENERATED TREES PAYLOAD ==== //'
SPECIES = 'sitka-spruce'

# Texture keys (all start with the pack name, so binary_packs.py files them in packs/sitkaforms.bin).
TEXTURES = {
    'sitkaforms-bark': (ART + 'Textures/sitka_bark_albedo_1k.jpg', 'color', 'srgb'),
    'sitkaforms-bark-normal': (ART + 'Textures/sitka_bark_nor_gl_1k.jpg', 'normal', 'linear'),
    'sitkaforms-foliage': (ART + 'Textures/sitka_foliage_albedo_1k.png', 'cutout', 'srgb'),
    'sitkaforms-foliage-normal': (ART + 'Textures/sitka_foliage_normal_1k.png', 'normal', 'linear'),
}
GLB_IMAGES = {'sitka_bark_albedo_1k': 'sitkaforms-bark', 'sitka_bark_nor_gl_1k': 'sitkaforms-bark-normal',
              'sitka_foliage_albedo_1k': 'sitkaforms-foliage', 'sitka_foliage_normal_1k': 'sitkaforms-foliage-normal'}

# The five Unity materials (ImportSitkaVariations.Run). Colour factors are the workshop glTF values (linear); the importer's
# extra x2.4 / x2.0 brightening is a Unity B10-light calibration and is recorded, not applied (view25d has its own light).
# map: the colour map key or None; normal: the normal map key; FBX: the material name in the FBX slot list.
MATERIALS = {
    'sitkaforms-bark': {'fbx': 'M_SitkaBark_1k', 'map': 'sitkaforms-bark', 'normal': 'sitkaforms-bark-normal', 'normalScale': 3.2,
                        'colorFactor': [1.0, 1.0, 1.0], 'unityCalibration': 2.4, 'alpha': 'OPAQUE', 'alphaCutoff': None, 'doubleSided': False},
    'sitkaforms-deadwood': {'fbx': 'M_SitkaDeadwood_1k', 'map': 'sitkaforms-bark', 'normal': 'sitkaforms-bark-normal', 'normalScale': 2.0,
                            'colorFactor': [0.55, 0.539, 0.528], 'unityCalibration': 2.0, 'alpha': 'OPAQUE', 'alphaCutoff': None, 'doubleSided': False},
    'sitkaforms-fracture': {'fbx': ('M_SitkaFracture', 'M_Fracture'), 'map': None, 'normal': 'sitkaforms-bark-normal', 'normalScale': 0.53,
                            'colorFactor': [0.48, 0.326, 0.191], 'unityCalibration': 1.0, 'alpha': 'OPAQUE', 'alphaCutoff': None, 'doubleSided': False},
    'sitkaforms-branch': {'fbx': 'M_SitkaBranch_1k', 'map': 'sitkaforms-bark', 'normal': 'sitkaforms-bark-normal', 'normalScale': 2.0,
                          'colorFactor': [0.62, 0.6076, 0.5952], 'unityCalibration': 2.4, 'alpha': 'OPAQUE', 'alphaCutoff': None, 'doubleSided': False},
    'sitkaforms-foliage': {'fbx': 'M_SitkaFoliage_1k', 'map': 'sitkaforms-foliage', 'normal': 'sitkaforms-foliage-normal', 'normalScale': 0.8,
                           'colorFactor': [1.0, 1.0, 1.0], 'unityCalibration': 2.0, 'alpha': 'MASK', 'alphaCutoff': 0.45, 'doubleSided': True},
}
MATERIALS['sitkaforms-rind'] = dict(MATERIALS['sitkaforms-bark'], fbx='Bark', map='sitkaforms-rind',
                                    normal='sitkaforms-rind-normal', normalScale=.65, unityCalibration=1)
MATERIALS['sitkaforms-spruce'] = dict(MATERIALS['sitkaforms-foliage'], fbx='Needle', map='sitkaforms-spruce',
                                      normal=None, normalScale=0, alphaCutoff=.4, unityCalibration=1)
TEXTURES.update({
    'sitkaforms-rind': ('textures/Rind.png', 'color', 'srgb'),
    'sitkaforms-rind-normal': ('textures/Rind_N.png', 'normal', 'linear'),
    'sitkaforms-spruce': ('textures/Spruce.png', 'cutout', 'srgb'),
})

# The importer lines these material values come from (exact text, so a changed importer cannot silently disagree).
IMPORTER_LINES = (
    'const float Wood = 2.4f, Needles = 2f, Dead = 2f;',
    'var bark = Surface("SitkaB11Bark", barkColour, barkNormal, 3.2f, Linear(Wood, Wood, Wood), .15f);',
    'var branch = Surface("SitkaB11Branch", barkColour, barkNormal, 2f, Linear(.62f * Wood, .6076f * Wood, .5952f * Wood), .15f);',
    'var deadwood = Surface("SitkaB11Deadwood", barkColour, barkNormal, 2f, Linear(.55f * Dead, .539f * Dead, .528f * Dead), .15f);',
    'var fracture = Surface("SitkaB11Fracture", null, barkNormal, .53f, Linear(.48f, .326f, .191f), .08f);',
    'var foliage = Surface("SitkaB11Foliage", needles, needleNormal, .8f, Linear(Needles, Needles, Needles), .14f, .45f);',
    'const float RadiusPerHalfWidth = 3.42f / 3.152f;',
    "Material[] wood = trunkSlots.Length == 3 ? new[] { bark, deadwood, fracture } : new[] { bark, deadwood };",
    'var needlesPart = Part(root.transform, crown, new[] { branch, foliage }, crownSlots);',
    'fit.sourceHeight = all.max.y;',
    'fit.sourceRadius = (all.size.x + all.size.z) / 4 * RadiusPerHalfWidth;',
)
TRUNK_MATERIALS = ('sitkaforms-bark', 'sitkaforms-deadwood', 'sitkaforms-fracture')
CROWN_MATERIALS = ('sitkaforms-branch', 'sitkaforms-foliage')
# The selector lines the JS port follows (RackSitkaForms.Pick and WoodlandSpruce.Variation / Create / Fit / FitStem).
SELECTOR_LINES = (
    'if (habitatTree) return "Habitat";',
    'if (cropTree) return "CropInterior";',
    'foreach (char c in id) hash = unchecked((hash ^ c) * 16777619u);',
    'switch (hash % 3u)',
    'case 1: return "CropReleased"; // dominant -> edge',
    'case 2: return "Wolf";         // suppressed -> open',
    'int bucket = (int)(WoodlandSpruce.Variation(id + "/form") % 100u);',
    'float turn = ((WoodlandSpruce.Variation(id) >> 8) & 255) / 255f;',
)
SPRUCE_LINES = (
    'foreach (char c in id ?? string.Empty) value = unchecked((value ^ c) * 16777619u);',
    'value = unchecked((value ^ (value >> 16)) * 0x7feb352du);',
    'return value ^ (value >> 15);',
    'float height = heightM / sourceHeight;',
    'float crown = Mathf.Max(.001f, radiusM / sourceRadius);',
    'float stem = dbhCm * .01f / stemDiameter.Evaluate(1.3f / height);',
)


class PackError(Exception):
    pass


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def repo_root():
    return subprocess.run(['git', '-C', HERE, 'rev-parse', '--show-toplevel'], check=True, capture_output=True, text=True).stdout.strip()


def read_inputs(unity_dir):
    data = {}
    root = None if unity_dir else repo_root()
    for rel, want in sorted(PINS.items()):
        if unity_dir:
            path = os.path.join(unity_dir, rel)
            if not os.path.isfile(path):
                raise PackError('missing input ' + rel)
            with open(path, 'rb') as f:
                raw = f.read()
        else:
            done = subprocess.run(['git', '-C', root, 'show', COMMIT + ':' + rel], capture_output=True)
            if done.returncode:
                raise PackError('cannot read %s at %s (fetch the commit or pass --unity)' % (rel, COMMIT[:8]))
            raw = done.stdout
        if sha256(raw) != want:
            raise PackError('sha256 mismatch for %s: %s (pinned %s)' % (rel, sha256(raw), want))
        data[rel] = raw
    return data


def importer_forms(text):
    """Form(...) calls of ImportSitkaVariations.Run: {form: (fbx stem, crown slots, trunk slots, [(h, d)])}."""
    for line in IMPORTER_LINES:
        if line not in text:
            raise PackError('ImportSitkaVariations.cs no longer contains: ' + line)
    forms = {}
    pattern = re.compile(r'Form\("(\w+)", "([\w-]+)", new\[\] \{ ([\d, ]+) \}, new\[\] \{ ([\d, ]+) \},\s*((?:\([\d.]+f,\s*[\d.]+f\),?\s*)+)\);')
    for m in pattern.finditer(text):
        name, model, crown, trunk, profile = m.groups()
        points = [(float(h), float(d)) for h, d in re.findall(r'\(([\d.]+)f,\s*([\d.]+)f\)', profile)]
        forms[name] = (model, [int(v) for v in crown.split(',')], [int(v) for v in trunk.split(',')], points)
    if tuple(sorted(forms)) != tuple(sorted(FORMS)):
        raise PackError('importer forms %r != the eight approved forms' % sorted(forms))
    return forms


def selector_rule(text, spruce_text):
    for line in SELECTOR_LINES:
        if line not in text:
            raise PackError('RackSitkaForms.cs no longer contains: ' + line)
    for line in SPRUCE_LINES:
        if line not in spruce_text:
            raise PackError('WoodlandSpruce.cs no longer contains: ' + line)
    block = re.search(r'Interior = \{(.*?)\};', text, re.S)
    shares = [[name, int(share)] for name, share in re.findall(r'\("(\w+)", (\d+)\)', block.group(1))]
    if sum(s for _, s in shares) != 100:
        raise PackError('interior shares do not total 100')
    return {
        'habitat': 'Habitat',
        'crop': 'CropInterior',
        'variantForms': {'1': 'CropReleased', '2': 'Wolf'},
        'interiorShares': shares,
        'interiorFallback': 'CropInterior',
        'formSalt': '/form',
        'yaw': 'turn = ((Variation(id) >> 8) & 255) / 255; Unity yaw = turn * 360 deg',
    }


def build_primitive(mesh, slot, material, blob, materials=MATERIALS):
    """One FBX material slot -> one encoded primitive (unwelded on position, normal, UV and colour, in corner order)."""
    spec = materials[material]
    lookup = {}
    pos, nrm, uv, col, idx = [], [], [], [], []
    for t, s in enumerate(mesh['slots']):
        if s != slot:
            continue
        for k in range(3):
            c = t * 3 + k
            v = mesh['corners'][c]
            p = tuple(mesh['positions'][v * 3:v * 3 + 3])
            n = tuple(mesh['normals'][c * 3:c * 3 + 3])
            # FBX stores V from the bottom; glTF / Three.js (flipY false) from the top.
            u = (mesh['uvs'][c * 2], 1.0 - mesh['uvs'][c * 2 + 1])
            rgb = tuple(mesh['colors'][c * 4:c * 4 + 3])
            # Weld corners that encode identically (int8 normal, ~1e-6 UV / colour): the FBX repeats per-corner doubles with
            # rounding noise, and the output quantisation cannot tell such corners apart anyway.
            ln = sum(x * x for x in n) ** 0.5 or 1.0
            key = (v, tuple(round(x / ln * 127.0) for x in n), tuple(round(x, 6) for x in u), tuple(round(x, 5) for x in rgb))
            if key not in lookup:
                lookup[key] = len(pos) // 3
                pos.extend(p)
                nrm.extend(n)
                uv.extend(u)
                col.extend(rgb)
            idx.append(lookup[key])
    vc = len(pos) // 3
    qpos, plo, phi = pa.quantise(pos, 3)
    quv, ulo, uhi = pa.quantise(uv, 2)
    qcol, clo, chi = pa.quantise(col, 3)
    return {
        'node': None, 'material': material, 'texture': spec['map'], 'alpha': spec['alpha'], 'alphaCutoff': spec['alphaCutoff'],
        'doubleSided': spec['doubleSided'], 'normalScale': spec['normalScale'], 'vertexCount': vc, 'indexCount': len(idx),
        'position': blob.add('u16', qpos), 'positionMin': plo, 'positionMax': phi,
        'normal': blob.add('i8', pa.pack_normals(nrm)),
        'uv': blob.add('u16', quv), 'uvMin': ulo, 'uvMax': uhi,
        'color': blob.add('u16', qcol), 'colorMin': clo, 'colorMax': chi,
        'index': blob.add('u16', pa.pack_indices(idx, vc)),
    }, pos


def evaluate_profile(points, h):
    # Unity AnimationCurve with linear tangents: piecewise linear, clamped to the end keys.
    if h <= points[0][0]:
        return points[0][1]
    for (h0, d0), (h1, d1) in zip(points, points[1:]):
        if h <= h1:
            return d0 + (d1 - d0) * (h - h0) / (h1 - h0)
    return points[-1][1]


def build(data, profiles):
    forms = importer_forms(data[IMPORTER].decode('utf-8'))
    selection = selector_rule(data[SELECTOR].decode('utf-8'), data[SPRUCE].decode('utf-8'))
    blob = pa.Blob()
    models, fit, stats = {}, {}, []
    sets = fbx.read_meshes(data[subtle.SET], 100.0)
    names = FORMS + ('GentleSweep', 'HeavySide', 'HighFork')
    for name in names:
        if name in subtle.EXPORTS:
            stem = subtle.EXPORTS[name]
            rel = 'exports/' + stem + '.fbx'
            rings = profiles[stem]['stem_centre_x_z_and_diameter_by_height']
            profile = [(float(h), ring[2]) for h, ring in rings.items()]
        else:
            stem, crown_slots, trunk_slots, profile = forms[name]
            rel = ART + 'Models/' + stem + '.fbx'
        meshes = fbx.read_meshes(data[rel], 100.0)
        if sorted(meshes) != ['Crown', 'Trunk']:
            raise PackError('%s models %r' % (rel, sorted(meshes)))
        trunk, crown = meshes['Trunk'], meshes['Crown']
        if name not in subtle.EXPORTS:
            for node, counts in ((trunk, trunk_slots), (crown, crown_slots)):
                if [node['slots'].count(i) for i in range(len(counts))] != counts:
                    raise PackError('Unexpected source slots in ' + rel)
        attachment = subtle.bake(name, trunk, sets)
        wood = TRUNK_MATERIALS[:len(trunk['materials'])]
        green = CROWN_MATERIALS
        if name == 'Wolf':
            wood = ('sitkaforms-rind',)
            green = ('sitkaforms-rind', 'sitkaforms-spruce')
        encoded, triangles, bounds = [], {}, [[1e9] * 3, [-1e9] * 3]
        for node, materials in (('Trunk', wood), ('Crown', green)):
            mesh = meshes[node]
            # Unity binds slots by position; the FBX names only confirm the order (BrokenTop calls its fracture slot
            # M_SitkaFracture, Habitat M_Fracture; both get SitkaB11Fracture).
            fbx_names = [MATERIALS[m]['fbx'] for m in materials]
            if len(mesh['materials']) != len(fbx_names) or any(
                    got not in (want if isinstance(want, tuple) else (want,)) for got, want in zip(mesh['materials'], fbx_names)):
                raise PackError('%s %s materials %r != %r' % (rel, node, mesh['materials'], fbx_names))
            got = [mesh['slots'].count(s) for s in range(len(materials))]
            if not all(got) or sum(got) + mesh['slots'].count(-1) != len(mesh['slots']):
                raise PackError('Unexpected empty or unbound material in ' + rel)
            for k in range(3):
                values = mesh['positions'][k::3]
                bounds[0][k] = min(bounds[0][k], min(values))
                bounds[1][k] = max(bounds[1][k], max(values))
            if node == 'Trunk' and abs(min(mesh['positions'][1::3]) + (.018 if name == 'Wolf' else .2)) > .002:
                raise PackError('%s unexpected root overlap' % rel)
            for slot, material in enumerate(materials):
                prim, _ = build_primitive(mesh, slot, material, blob)
                prim['node'] = node
                encoded.append(prim)
                triangles[node + '/' + material] = got[slot]
            if node == 'Crown':
                foliage = [y for t, s in enumerate(mesh['slots']) if s == 1 for y in
                           (mesh['positions'][mesh['corners'][t * 3 + k] * 3 + 1] for k in range(3))]
                lowest_needle = min(foliage)
        if not 19 <= bounds[1][1] <= 23:
            raise PackError('%s top %.3f outside the importer check' % (rel, bounds[1][1]))
        source_height = bounds[1][1]
        source_radius = ((bounds[1][0] - bounds[0][0]) + (bounds[1][2] - bounds[0][2])) / 4 * (3.42 / 3.152)
        if name == 'Wolf':
            # sheets.py uses the coarse model's own radius calibration.
            source_radius = profiles[stem]['sourceRadius']
        if attachment and attachment['highest'] >= lowest_needle:
            raise PackError('Dead branches reach foliage on ' + name)
        dbh = evaluate_profile(profile, 1.3)
        key = SPECIES + ':form:' + name
        total = sum(triangles.values())
        models[key] = {
            'kind': 'living-tree', 'speciesId': SPECIES, 'variant': 'form:' + name, 'lod': 0, 'growthForm': name,
            'source': rel, 'sourceSha256': sha256(data[rel]), 'triangles': total,
            # Display reference of the unscaled model (diagnostics): height to the top, Unity's crown radius, stem diameter at
            # 1.3 m from the importer profile and the lowest needle-card corner (an approximate visible crown base).
            'reference': {'heightM': round(source_height, 4), 'dbhM': round(dbh, 4), 'crownBaseM': round(lowest_needle, 4),
                          'crownRadiusM': round(source_radius, 4)},
            'primitives': encoded,
        }
        fit[name] = {'sourceHeightM': source_height, 'sourceRadiusM': source_radius, 'stemProfile': [list(p) for p in profile]}
        stats.append({'form': name, 'source': rel, 'attachment': attachment, 'sha256': sha256(data[rel]), 'fbxBytes': len(data[rel]), 'triangles': total,
                      'trianglesBySlot': triangles, 'vertices': sum(p['vertexCount'] for p in encoded),
                      'bounds': {'min': [round(v, 4) for v in bounds[0]], 'max': [round(v, 4) for v in bounds[1]]},
                      'sourceHeightM': round(source_height, 4), 'sourceRadiusM': round(source_radius, 4),
                      'dbhAt1p3M': round(dbh, 4), 'lowestNeedleM': round(lowest_needle, 4)})
    textures, tex_stats = {}, []
    for key, (rel, role, space) in sorted(TEXTURES.items()):
        raw = data[rel]
        coarse = rel.startswith('textures/')
        if coarse:
            w, h, ch, pixels = pa.downsample(*pa.png_decode(raw), 2 if role == 'cutout' else 4, role)
            if role == 'cutout':
                pa.dilate_transparent(w, h, pixels)
            raw = pa.png_encode(w, h, ch, pixels)
        if rel.endswith('.jpg'):
            w, h, ch = pa_jpeg_info(raw)
            mime = 'image/jpeg'
        else:
            w, h, ch = pa_png_info(raw)
            mime = 'image/png'
        meta = {'width': w, 'height': h, 'channels': ch, 'colorSpace': space, 'meanHex': None, 'role': role, 'sha256': sha256(raw), 'mime': mime}
        textures[key] = {'meta': meta, 'uri': 'data:%s;base64,%s' % (mime, base64.b64encode(raw).decode('ascii'))}
        tex_stats.append({'key': key, 'file': rel, 'sha256': sha256(raw), 'bytes': len(raw), 'size': '%dx%d' % (w, h), 'mime': mime,
                          'role': role, 'referencedByForms': 1 if coarse else len(names)-1, 'embeddedCopies': 1})
    meta = {
        'format': 'ccf-view25d-sitka-forms/1',
        'source': {'workshopManifest': subtle.MANIFEST, 'commit': COMMIT, 'files': {rel: PINS[rel] for rel in sorted(PINS)}},
        'species': SPECIES,
        'forms': names,
        'materials': {k: {kk: vv for kk, vv in v.items() if kk != 'fbx'} for k, v in sorted(MATERIALS.items())},
        'fit': fit,
        'selection': selection,
        'views': blob.views,
        'models': models,
    }
    stats.append({'dedupHits': blob.dedup_hits, 'dedupBytesSaved': blob.dedup_bytes})
    return meta, bytes(blob.data), textures, stats, tex_stats


def pa_jpeg_info(data):
    if data[:2] != b'\xff\xd8':
        raise PackError('not a JPEG')
    off = 2
    while off < len(data):
        marker = data[off + 1]
        length = int.from_bytes(data[off + 2:off + 4], 'big')
        if marker in (0xC0, 0xC1, 0xC2):
            return int.from_bytes(data[off + 7:off + 9], 'big'), int.from_bytes(data[off + 5:off + 7], 'big'), data[off + 9]
        off += 2 + length
    raise PackError('JPEG without SOF')


def pa_png_info(data):
    if data[:8] != b'\x89PNG\r\n\x1a\n':
        raise PackError('not a PNG')
    w, h = int.from_bytes(data[16:20], 'big'), int.from_bytes(data[20:24], 'big')
    return w, h, {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[data[25]]


def check_workshop(workshop, data):
    """Cross-check the four unchanged forms against the workshop GLBs (read-only); returns a provenance record."""
    report = {'checked': [], 'notPacked': []}
    for name, glb in sorted(WORKSHOP_UNCHANGED.items(), key=lambda kv: kv[1]):
        with open(os.path.join(workshop, 'Models', glb), 'rb') as f:
            raw = f.read()
        if sha256(raw) != WORKSHOP_GLB_SHA256[glb]:
            raise PackError('workshop %s does not match its MANIFEST SHA-256' % glb)
        doc, bin_chunk = pa.parse_glb(raw)
        images = {}
        for im in doc.get('images', []):
            bv = doc['bufferViews'][im['bufferView']]
            images[im['name']] = bin_chunk[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
        for image, key in GLB_IMAGES.items():
            if sha256(images.get(image, b'')) != PINS[TEXTURES[key][0]]:
                raise PackError('%s image %s differs from the Unity map' % (glb, image))
        for mat in doc['materials']:
            spec = next(v for v in MATERIALS.values() if mat['name'] in (v['fbx'] if isinstance(v['fbx'], tuple) else (v['fbx'],)))
            factor = mat.get('pbrMetallicRoughness', {}).get('baseColorFactor', [1, 1, 1, 1])[:3]
            if any(abs(a - b) > 1e-6 for a, b in zip(factor, spec['colorFactor'])) or \
                    abs(mat['normalTexture']['scale'] - spec['normalScale']) > 1e-6 or \
                    (mat.get('alphaMode', 'OPAQUE'), mat.get('doubleSided', False)) != (spec['alpha'], spec['doubleSided']):
                raise PackError('%s material %s differs from the importer values' % (glb, mat['name']))
        meshes = fbx.read_meshes(data[ART + 'Models/' + glb.replace('.glb', '.fbx')], 100.0)
        worst = {'position': 0.0, 'uv': 0.0, 'color': 0.0}
        for node in doc['nodes']:
            mesh = meshes[node['name']]
            for slot, p in enumerate(doc['meshes'][node['mesh']]['primitives']):
                pos, _ = pa.read_accessor(doc, bin_chunk, p['attributes']['POSITION'])
                uv, _ = pa.read_accessor(doc, bin_chunk, p['attributes']['TEXCOORD_0'])
                col, _ = pa.read_accessor(doc, bin_chunk, p['attributes']['COLOR_0'])
                idx, _ = pa.read_accessor(doc, bin_chunk, p['indices'])
                corners = [t * 3 + k for t, s in enumerate(mesh['slots']) if s == slot for k in range(3)]
                if len(corners) != len(idx):
                    raise PackError('%s %s slot %d triangle count differs from the FBX' % (glb, node['name'], slot))
                for c, i in zip(corners, idx):
                    v = mesh['corners'][c]
                    worst['position'] = max(worst['position'], *(abs(pos[i * 3 + k] - mesh['positions'][v * 3 + k]) for k in range(3)))
                    worst['uv'] = max(worst['uv'], abs(uv[i * 2] - mesh['uvs'][c * 2]), abs(uv[i * 2 + 1] - (1 - mesh['uvs'][c * 2 + 1])))
                    worst['color'] = max(worst['color'], *(abs(col[i * 4 + k] / 65535 - mesh['colors'][c * 4 + k]) for k in range(3)))
        if worst['position'] > 1e-5 or worst['uv'] > 1e-5 or worst['color'] > 1e-4:
            raise PackError('%s differs from its FBX: %r' % (glb, worst))
        report['checked'].append({'form': name, 'glb': 'Models/' + glb, 'sha256': WORKSHOP_GLB_SHA256[glb],
                                  'maxAbsDifference': {k: float('%.3g' % v) for k, v in worst.items()}})
    for glb, pin in sorted(WORKSHOP_NOT_PACKED.items()):
        with open(os.path.join(workshop, 'Models', glb), 'rb') as f:
            if sha256(f.read()) != pin:
                raise PackError('workshop %s does not match its MANIFEST SHA-256' % glb)
        report['notPacked'].append({'glb': 'Models/' + glb, 'sha256': pin,
                                    'reason': 'basal sweep dropped by the owner on 2026-12-18 (B11 Repair 1); not one of the eight Unity forms'})
    return report


def render_block(meta, blob_bytes, textures):
    lines = ['%s (view25d/assets/pack-sitka-forms.py; regenerate, never edit by hand) ==== //' % BEGIN_MARK,
             '// Eleven Sitka shapes from the subtle workshop and B11/B13 at %s.' % COMMIT[:8],
             '// Vertex data: positions/uvs/linear COLOR_0 uint16 quantised against per-primitive min/max, normals int8, indices uint16.',
             '// Four shared 1k maps and three coarse-only maps, each stored once.',
             'const %s_PAYLOAD_META = ' % BLOCK + json.dumps(meta, separators=(',', ':'), sort_keys=True) + ';']
    b64 = base64.b64encode(blob_bytes).decode('ascii')
    lines.append('const %s_PAYLOAD_BLOB_BASE64 = [' % BLOCK)
    for i in range(0, len(b64), 4096):
        lines.append("  '" + b64[i:i + 4096] + "',")
    lines.append("].join('');")
    lines.append('const %s_PAYLOAD_TEXTURES = {' % BLOCK)
    for key in sorted(textures):
        t = textures[key]
        lines.append('  ' + json.dumps(key) + ': { meta: ' + json.dumps(t['meta'], separators=(',', ':'), sort_keys=True) + ', uri: [')
        for i in range(0, len(t['uri']), 4096):
            lines.append("    '" + t['uri'][i:i + 4096] + "',")
        lines.append("  ].join('') },")
    lines.append('};')
    lines.append(END_MARK)
    return '\n'.join(lines) + '\n'


def splice(text, block):
    start = text.find(BEGIN_MARK)
    if start >= 0:
        end = text.find(END_MARK, start)
        if end < 0:
            raise PackError('BEGIN marker without END marker')
        end += len(END_MARK)
        if text[end:end + 1] == '\n':
            end += 1
        return text[:start] + block + text[end:]
    # A new block goes right after the TREES block (all tree blocks together; HEDGEROW .. REGEN keep their order, REGEN last).
    at = text.find(AFTER_MARK)
    if at < 0:
        raise PackError('TREES block not found')
    at += len(AFTER_MARK) + 1
    return text[:at] + '\n' + block + text[at:]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--subtle', default=os.path.expanduser('~/CCF-Asset-Workshop/Sitka-Subtle-Variations-20261230'),
                    help='read-only subtle workshop directory')
    ap.add_argument('--unity', default=None, help='extracted copy of the pinned paths (default: read them from Git at the pinned commit)')
    ap.add_argument('--workshop', default=None, help='read-only Sitka-Variations-20261218 folder: cross-check the unchanged forms')
    ap.add_argument('--geometry', default=os.path.join(HERE, '..', 'geometry.js'))
    ap.add_argument('--check', action='store_true', help='verify geometry.js, the pack and the provenance are reproducible; write nothing')
    args = ap.parse_args()
    try:
        data = read_inputs(args.unity)
        additions, profiles = subtle.read(args.subtle)
        data.update(additions)
        meta, blob_bytes, textures, stats, tex_stats = build(data, profiles)
        workshop = check_workshop(args.workshop, data) if args.workshop else None
    except (PackError, fbx.FbxError, OSError, ValueError) as err:
        sys.stderr.write('PACK-SITKA-FORMS FAIL: %s\n' % err)
        sys.exit(1)
    block = render_block(meta, blob_bytes, textures)
    geometry_path = os.path.normpath(args.geometry)
    binary = runpy.run_path(os.path.join(HERE, 'binary_packs.py'))
    old = binary['read'](geometry_path)
    new = splice(old, block)
    tex_bytes = sum(t['bytes'] for t in tex_stats)
    dedup = stats.pop()
    provenance = {
        'generator': 'view25d/assets/pack-sitka-forms.py (+ fbx_binary.py, pack-assets.py helpers)',
        'python': sys.version.split()[0],
        'zlib': zlib.ZLIB_VERSION,
        'command': 'python3 -I -B Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-sitka-forms.py --subtle <Sitka-Subtle-Variations-20261230>',
        'source': {
            'commit': COMMIT,
            'branch': 'feat/unity-oak-beech-variations-20261218',
            'approval': 'the eight Unity rack-walk Sitka forms (B11 import 2026-12-18, B11 Repair 1 drops the basal sweep, B13 derive.py lowers '
                        'both forks, adds Crop B dead whorls and the Habitat bracket fungi)',
            'sha256': {rel: PINS[rel] for rel in sorted(PINS)},
            'habitatDerivation': 'sitka-habitat.fbx at the pinned commit is the approved Habitat mesh: B13 derive.py (workshop '
                                 'Sitka-EyeLevel-20261218, derive.py SHA-256 08e5a72d...) took crop-interior.fbx, recentred the lower bole and '
                                 'added nine bracket shelves (1,260 triangles) in a third Trunk slot that Unity draws with SitkaB11Fracture. '
                                 'Crown and brackets retained. Replaced the deadwood slot.',
            'workshopCrossCheck': workshop,
            'subtleManifest': subtle.MANIFEST,
            'subtleInputs': {k: sha256(v) for k, v in additions.items()},
            'coarseMaps': 'Original project procedural Rind and Rind_N at 512, Spruce alpha cutout at 1024.',
            'licenceNote': 'Original CCF procedural geometry; bark is the colour-adjusted CC0 Poly Haven pine_bark stand-in and the needle '
                           'atlas is original procedural work (workshop MANIFEST). Public distribution remains an owner gate.',
        },
        'output': {
            'file': 'Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js (generated SITKAFORMS block) + packs/sitkaforms.bin',
            'binaryBlobBytes': len(blob_bytes),
            'embeddedTextureBytes': tex_bytes,
            'packBytes': len(blob_bytes) + tex_bytes,
            'textureDedup': {'textureFilesEmbedded': len(tex_stats), 'bytesIfEmbeddedPerForm': sum(t['bytes']*t['referencedByForms'] for t in tex_stats), 'bytesEmbedded': tex_bytes},
            'geometryDedupHits': dedup['dedupHits'],
            'geometryDedupBytesSaved': dedup['dedupBytesSaved'],
        },
        'materials': {k: v for k, v in sorted(MATERIALS.items())},
        'fitRule': 'WoodlandSpruce.Fit at the pinned commit: scale (R / sourceRadius, H / sourceHeight, R / sourceRadius) about the ground '
                   'pivot; FitStem narrows object-space xz by lerp(fit, 1, smoothstep(0.35, 1.15, |xz|)) with fit = stem / crown and '
                   'stem = DBH / profile(1.3 / heightScale). Engine crown base unused. Attached limbs scale together to preserve joints. GentleSweep and ForkedB fade DBH correction above 2.8 model metres.',
        'embeddedModels': stats,
        'embeddedTextures': tex_stats,
        'notEmbedded': [
            {'what': 'sitka-basal-sweep (workshop GLB / former B11 FBX)', 'why': 'dropped by the owner on 2026-12-18 (B11 Repair 1)'},
            {'what': 'Unity prefabs and .mat files', 'why': 'their values are read from ImportSitkaVariations.cs (pinned); view25d builds its own materials'},
        ],
    }
    prov_path = os.path.join(HERE, 'sitka-forms-provenance.json')
    prov_text = json.dumps(provenance, indent=2, sort_keys=True) + '\n'
    if args.check:
        ok = new == old
        with open(prov_path, 'rb') as f:
            committed = json.loads(f.read().decode('utf-8'))
        provenance = json.loads(prov_text)  # compare as JSON (tuples become lists)
        ignored = ('python', 'zlib', 'source')
        prov_ok = all(committed.get(k) == provenance[k] for k in provenance if k not in ignored) and \
            all(committed['source'].get(k) == provenance['source'][k] for k in provenance['source'] if k != 'workshopCrossCheck')
        print('CHECK geometry.js SITKAFORMS block and packs/sitkaforms.bin reproducible: %s' % ('PASS' if ok else 'FAIL'))
        print('CHECK sitka-forms-provenance.json matches (python/zlib/workshop cross-check ignored): %s' % ('PASS' if prov_ok else 'FAIL'))
        if workshop:
            print('CHECK workshop cross-check: PASS (%d unchanged forms, sweep present and not packed)' % len(workshop['checked']))
        sys.exit(0 if ok and prov_ok else 1)
    binary['generate'](geometry_path, new)
    with open(prov_path, 'wb') as f:
        f.write(prov_text.encode('utf-8'))
    for s in stats:
        print('form %-14s tris %6d verts %6d height %.3f radius %.3f dbh@1.3 %.4f lowest needle %.3f' % (
            s['form'], s['triangles'], s['vertices'], s['sourceHeightM'], s['sourceRadiusM'], s['dbhAt1p3M'], s['lowestNeedleM']))
    for t in tex_stats:
        print('texture %-26s %s %8d bytes %s (embedded once for %d forms)' % (t['key'], t['size'], t['bytes'], t['mime'], t['referencedByForms']))
    print('geometry %d bytes + textures %d bytes = pack %d bytes' % (len(blob_bytes), tex_bytes, len(blob_bytes) + tex_bytes))
    if workshop:
        print('workshop cross-check PASS:', json.dumps(workshop['checked']))


if __name__ == '__main__':
    main()
