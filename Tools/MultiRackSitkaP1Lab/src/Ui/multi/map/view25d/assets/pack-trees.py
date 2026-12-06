#!/usr/bin/env python3
"""Offline converter: owner-approved realistic Sitka spruce, sessile oak and European beech (Realistic-Tree-Pilot workshop)
-> generated TREES payload block in view25d/geometry.js (task view25d-playtest-fixes-20261205).

Standard library only. Nothing here runs in the browser. Reuses the GLB / quantisation / de-duplication helpers of
pack-assets.py (imported by path, like pack-pine.py) and writes its OWN generated block, appended after every existing
block, so the V2 ASSET, GROUND, PINE, DEADWOOD and REGEN blocks and their reproducibility checks stay byte-identical.

The TREES block replaces the legacy V2 living-tree models of these three species IN PLACE: it uses the same model keys
(<species>:<variant>:<lod>) and the same texture key names (<species>-bark, <species>-bark-normal, <species>-foliage), and
the runtime (geometry.js createAssetPrimitives) lets these entries take precedence over the V2 ones. The V2 block itself is
kept byte-identical because it still supplies the V2 deadwood models (stump / snag / log fallbacks), the cut-end texture
and the forest-floor composite, and because its committed bytes are pinned by provenance.json (test-workshop-payload.mjs).

Inputs (each pinned by SHA-256; any mismatch stops the run)
  - sixteen living-tree GLBs: exports/sitka-spruce-mature-lod{0,1}.glb, exports/sessile-oak-mature-lod{0,1,2}.glb,
    exports/beech-mature{,-s11,-s17}-lod{0,1,2}.glb;
  - 1k textures shared by every LOD of a species: textures/{sitka,oak,beech}/<sp>_bark_albedo_1k.jpg,
    <sp>_bark_nor_gl_1k.jpg and <sp>_foliage_albedo_1k.png. They are embedded once each, byte-for-byte (no re-encode).
    The Sitka bark normal map is byte-identical to the Scots pine lower-bark normal map already embedded in the PINE block
    (pine_bark_lower_nor_gl_1k.jpg); it is therefore NOT embedded a second time: the runtime shares the pine texture.
  - exports/asset-manifest.json is read for the reference dimensions and the per-file triangle counts / hashes; its own
    bytes are not pinned (its status text changes at owner sign-off), but every value used is cross-checked.

Deliberate choices (documented in assets/README.md and trees-provenance.json)
  - Variants: ASSET_TREE_VARIANTS mature / dominant / suppressed are art labels only. Sitka and oak have one approved
    model each, so all three variants alias the mature files; beech uses mature / s11 / s17.
  - Sitka LOD slot 2 is a far LOD DERIVED from the LOD1 file (derive_far_lod: trunk kept, crown branch tubes dropped, every 4th
    foliage card kept and enlarged x1.8 about its centre): the workshop LOD2 is a 22-triangle crossed-plane impostor that its
    own handoff reports looks poor from the simulator's 48-degree view (reports/HANDOFF.md known issue 6), and the full LOD1 on
    every far tree cost ~4x the frame time of the old far LOD in the 1,344-tree telemetry stand. The owner explicitly approved
    this derived 718-triangle far LOD for the simulator's 48-degree view on 2026-12-06 (review round 2 decision on finding B5);
    it replaces the workshop's 22-triangle LOD2 impostor, which is therefore not shipped.
  - Foliage normal maps are not embedded (the V2 species had none either): lean bundle; vertex normals are kept.
  - Roughness / metallic / KHR_materials_specular are ignored: the stand view uses Lambert materials.
  - Draw-call budget: each GLB baseColorFactor is folded into the primitive's COLOR_0 tint and primitives of the same node
    and texture key are merged, so every species draws at most three batches per LOD (trunk bark, crown bark, foliage).

Usage (Linux python3):
  python3 -I -B pack-trees.py --workshop /media/jer/ZX20/CCF-Asset-Workshop/Realistic-Tree-Pilot-20261202
  python3 -I -B pack-trees.py --workshop <root> --check     # verify geometry.js / trees-provenance.json are reproducible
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
ALLOWED_EXTENSIONS = {'KHR_materials_specular'}
BEGIN_MARK = '// ==== BEGIN GENERATED TREES PAYLOAD'
END_MARK = '// ==== END GENERATED TREES PAYLOAD ==== //'
VARIANTS = ('mature', 'dominant', 'suppressed')
# Shared with the PINE block (identical bytes, verified against the pine pin): key in PINE_PAYLOAD_TEXTURES.
PINE_SHARED_TEXTURE = 'scots-pine-bark-normal'
PINE_SHARED_SHA256 = '7172a451bf6a84166cdf2a8b2adbfe701ae98a255f2cf87b2046191312d8384b'

# Per species: manifest section (None = the top-level Sitka section), reference dims (must equal the manifest),
# variant -> file stem, LOD slot -> file LOD, GLB material -> (node, texture key),
# texture key -> (file, role, GLB image name); the texture pins live in TEXTURE_SHA256 below.
SPECIES = {
    'sitka-spruce': {
        'manifest': None,
        'reference': {'heightM': 22.0, 'dbhM': 0.34, 'crownBaseM': 8.0, 'crownRadiusM': 2.8},
        'stems': {v: 'exports/sitka-spruce-mature' for v in VARIANTS},
        'lodFiles': {0: 0, 1: 1, 2: 1},
        # LOD slot 2 is DERIVED offline from the approved LOD1 (see derive_far_lod): the workshop LOD2 crossed-plane impostor
        # looks poor at the 48-degree view, and the full LOD1 at every far tree costs ~4x the frame time of the old far LOD.
        'derived': {2: {'from': 1, 'keepEvery': 4, 'cardScale': 1.8}},
        'materials': {
            'M_SitkaBark_1k': ('Trunk', 'sitka-spruce-bark'),
            'M_SitkaDeadwood_1k': ('Trunk', 'sitka-spruce-bark'),
            'M_SitkaBranch_1k': ('Crown', 'sitka-spruce-bark'),
            'M_SitkaFoliage_1k': ('Crown', 'sitka-spruce-foliage'),
        },
        'textures': {
            'sitka-spruce-bark': ('textures/sitka/sitka_bark_albedo_1k.jpg', 'color', 'sitka_bark_albedo_1k'),
            'sitka-spruce-bark-normal': ('textures/sitka/sitka_bark_nor_gl_1k.jpg', 'normal', 'sitka_bark_nor_gl_1k'),
            'sitka-spruce-foliage': ('textures/sitka/sitka_foliage_albedo_1k.png', 'cutout', 'sitka_foliage_albedo_1k'),
        },
        'foliageNormalImage': 'sitka_foliage_normal_1k',
        'envelope': {'crownTop': (21.0, 23.0)},
    },
    'sessile-oak': {
        'manifest': 'sessileOak',
        'reference': {'heightM': 20.0, 'dbhM': 0.43, 'crownBaseM': 7.0, 'crownRadiusM': 4.7},
        'stems': {v: 'exports/sessile-oak-mature' for v in VARIANTS},
        'lodFiles': {0: 0, 1: 1, 2: 2},
        'materials': {
            'M_OakBark_1k': ('Trunk', 'sessile-oak-bark'),
            'M_OakBranch_1k': ('Crown', 'sessile-oak-bark'),
            'M_OakFoliage_1k': ('Crown', 'sessile-oak-foliage'),
        },
        'textures': {
            'sessile-oak-bark': ('textures/oak/oak_bark_albedo_1k.jpg', 'color', 'oak_bark_albedo_1k'),
            'sessile-oak-bark-normal': ('textures/oak/oak_bark_nor_gl_1k.jpg', 'normal', 'oak_bark_nor_gl_1k'),
            'sessile-oak-foliage': ('textures/oak/oak_foliage_albedo_1k.png', 'cutout', 'oak_foliage_albedo_1k'),
        },
        'foliageNormalImage': 'oak_foliage_normal_1k',
        'envelope': {'crownTop': (19.0, 21.5)},
    },
    'beech': {
        'manifest': 'europeanBeech',
        'reference': {'heightM': 23.0, 'dbhM': 0.40, 'crownBaseM': 8.0, 'crownRadiusM': 4.1},
        'stems': {'mature': 'exports/beech-mature', 'dominant': 'exports/beech-mature-s11', 'suppressed': 'exports/beech-mature-s17'},
        'lodFiles': {0: 0, 1: 1, 2: 2},
        'materials': {
            'M_BeechBark_1k': ('Trunk', 'beech-bark'),
            'M_BeechBranch_1k': ('Crown', 'beech-bark'),
            'M_BeechFoliage_1k': ('Crown', 'beech-foliage'),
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

# GLB pins (equal to exports/SHA256SUMS.txt; cross-checked against the manifest at run time).
GLB_SHA256 = {
    'exports/sitka-spruce-mature-lod0.glb': 'f1f669587987a980c07de913cb2f80e96e76d773cee0415cc322194591a10e9c',
    'exports/sitka-spruce-mature-lod1.glb': '8a835444b6c1095170d8509319371d2ad377b153b122223e0334c1c88fefae94',
    'exports/sessile-oak-mature-lod0.glb': 'a810c39f8d6b1d5eabc110139cf57e1da601c4b8b99083ef9e3c572f4c627627',
    'exports/sessile-oak-mature-lod1.glb': 'efcadf1f5fa3490663af1914d3ae8aa570ca00c3290d839659e984ccd605e615',
    'exports/sessile-oak-mature-lod2.glb': '3c299f008f03427bcdf097fd736163c0752ce51a29f974e5c350a9fa38e21759',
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
    'textures/sitka/sitka_foliage_albedo_1k.png': '1407c527852b16018364517fd97e7071d398272fd08a2c7f235516ea9ca1fdbd',
    'textures/oak/oak_bark_albedo_1k.jpg': '4eeb12b2af85c896687326fa5280e6e1009c055d4be55c6c7d00114857036da7',
    'textures/oak/oak_bark_nor_gl_1k.jpg': 'c86b7018fa2e24e6681fee2d3ce77f5d2ee0ea19bbc97737f89bab8350c9662f',
    'textures/oak/oak_foliage_albedo_1k.png': 'a8591f3b5ba23040dbe55f07581fa31a10421b7cc8a04da1029788df94a5ad92',
    'textures/beech/beech_bark_albedo_1k.jpg': 'a32627640ae04db05d072cecd0e87b3e03c478fc615da74664689aca7bbc26af',
    'textures/beech/beech_bark_nor_gl_1k.jpg': '280714d737155c2b5d0002845afe43be49f6a36c3b6d00a81985e16710a5ceef',
    'textures/beech/beech_foliage_albedo_1k.png': '800445a4b162cbcf9341cc7b716da72067beaf52675a0b7e7ba3ca563b5edbb4',
}


def die(msg):
    sys.stderr.write('PACK-TREES FAIL: ' + msg + '\n')
    sys.exit(1)


def texture_pin(rel):
    pin = TEXTURE_SHA256.get(rel)
    if not pin:
        die('no SHA-256 pin for ' + rel)
    return pin


def read_inputs(root):
    data = {}
    pinned = dict(GLB_SHA256)
    pinned.update({rel: texture_pin(rel) for rel in TEXTURE_SHA256})
    for rel, want in sorted(pinned.items()):
        path = os.path.join(root, rel)
        if not os.path.isfile(path):
            die('missing input ' + rel)
        raw = open(path, 'rb').read()
        got = pa.sha256(raw)
        if got != want:
            die('sha256 mismatch for %s: %s (pinned %s)' % (rel, got, want))
        data[rel] = raw
    mpath = os.path.join(root, MANIFEST)
    if not os.path.isfile(mpath):
        die('missing ' + MANIFEST)
    data[MANIFEST] = open(mpath, 'rb').read()
    return data


def check_manifest(manifest):
    entries = {'exports/' + a['file']: a for a in manifest['assets']}
    for sp, spec in SPECIES.items():
        section = manifest if spec['manifest'] is None else manifest.get(spec['manifest'], {})
        ref = section.get('referenceDimensions', {})
        for k, v in spec['reference'].items():
            if ref.get(k) != v:
                die('manifest %s referenceDimensions.%s = %r, expected %r' % (spec['manifest'] or 'top-level', k, ref.get(k), v))
    for rel, want in GLB_SHA256.items():
        e = entries.get(rel)
        if not e or e.get('sha256') != want:
            die('manifest entry for %s missing or its sha256 differs from the pin' % rel)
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


def parse_tree_glb(rel, raw, spec):
    """Strict local parse: Trunk + Crown nodes, identity transforms, triangle lists, COLOR_0 tint, known materials only."""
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

    prims = []
    for node in doc['nodes']:
        for p in doc['meshes'][node['mesh']]['primitives']:
            if p.get('mode', 4) != 4:
                die('%s: only triangle primitives are supported' % rel)
            mat = doc['materials'][p['material']]
            if mat['name'] not in spec['materials']:
                die('%s: unexpected material %s' % (rel, mat['name']))
            want_node, key = spec['materials'][mat['name']]
            if node['name'] != want_node:
                die('%s: material %s on node %s (expected %s)' % (rel, mat['name'], node['name'], want_node))
            if set(mat.get('extensions', {})) - ALLOWED_EXTENSIONS:
                die('%s: material %s has unsupported extensions' % (rel, mat['name']))
            pbr = mat.get('pbrMetallicRoughness', {})
            if image_of(pbr['baseColorTexture']) != spec['textures'][key][2]:
                die('%s: material %s does not sample %s' % (rel, mat['name'], spec['textures'][key][2]))
            normal_image = image_of(mat['normalTexture']) if 'normalTexture' in mat else None
            if key.endswith('-bark'):
                if normal_image != spec['textures'][key + '-normal'][2]:
                    die('%s: bark material %s does not sample the %s normal map' % (rel, mat['name'], key))
            elif normal_image not in (None, spec['foliageNormalImage']):
                die('%s: foliage material %s samples unexpected normal map %s' % (rel, mat['name'], normal_image))
            if 'COLOR_0' not in p['attributes'] or doc['accessors'][p['attributes']['COLOR_0']]['type'] != 'VEC3':
                die('%s: expected an RGB COLOR_0 tint on %s' % (rel, mat['name']))
            factor = pbr.get('baseColorFactor', [1.0, 1.0, 1.0, 1.0])
            pos, _ = pa.read_accessor(doc, blob, p['attributes']['POSITION'])
            nrm, _ = pa.read_accessor(doc, blob, p['attributes']['NORMAL'])
            uv, _ = pa.read_accessor(doc, blob, p['attributes']['TEXCOORD_0'])
            col, _ = pa.read_accessor(doc, blob, p['attributes']['COLOR_0'])
            idx, _ = pa.read_accessor(doc, blob, p['indices'])
            prims.append({
                'node': node['name'], 'glbMaterial': mat['name'], 'texture': key,
                'alpha': mat.get('alphaMode', 'OPAQUE'),
                'alphaCutoff': round(mat['alphaCutoff'], 6) if 'alphaCutoff' in mat else None,
                'doubleSided': bool(mat.get('doubleSided', False)),
                'normalScale': round(mat['normalTexture'].get('scale', 1.0), 6) if key.endswith('-bark') else None,
                'colorFactor': [round(c, 6) for c in factor[:3]],
                'pos': pos, 'nrm': nrm, 'uv': uv, 'col': col, 'idx': idx,
            })
    return prims, images


def derive_description(d):
    return ('far LOD derived offline from the approved LOD%d: trunk kept, crown branch tubes dropped (hidden inside the foliage '
            'at far distance), every %dth foliage card kept (deterministic, file order) and enlarged x%.1f about its own centre'
            % (d['from'], d['keepEvery'], d['cardScale']))


def derive_far_lod(rel, prims, d):
    """Far LOD from an approved LOD: keeps Trunk primitives, drops Crown bark (branch tubes), and keeps every keepEvery-th
    foliage card (a card = one connected group of triangles, in order of first appearance) scaled by cardScale about its
    vertex centroid. UVs, normals and COLOR_0 are kept, so the cards sample the same approved atlas."""
    out = []
    for p in prims:
        if p['node'] == 'Crown' and p['texture'].endswith('-bark'):
            continue
        if not (p['node'] == 'Crown' and p['texture'].endswith('-foliage')):
            out.append(p)
            continue
        vc = len(p['pos']) // 3
        parent = list(range(vc))

        def find(a):
            while parent[a] != a:
                parent[a] = parent[parent[a]]
                a = parent[a]
            return a
        idx = p['idx']
        for t in range(0, len(idx), 3):
            a = find(idx[t])
            for v in (idx[t + 1], idx[t + 2]):
                b = find(v)
                if b != a:
                    parent[b] = a
        order, tris = [], {}
        for t in range(0, len(idx), 3):
            r = find(idx[t])
            if r not in tris:
                tris[r] = []
                order.append(r)
            tris[r].append(t)
        q = {k: [] for k in ('pos', 'nrm', 'uv', 'col', 'idx')}
        for n, r in enumerate(order):
            if n % d['keepEvery']:
                continue
            verts = sorted({idx[t + k] for t in tris[r] for k in range(3)})
            cx = sum(p['pos'][v * 3] for v in verts) / len(verts)
            cy = sum(p['pos'][v * 3 + 1] for v in verts) / len(verts)
            cz = sum(p['pos'][v * 3 + 2] for v in verts) / len(verts)
            remap = {}
            for v in verts:
                remap[v] = len(q['pos']) // 3
                x, y, z = p['pos'][v * 3:v * 3 + 3]
                s = d['cardScale']
                q['pos'].extend([cx + (x - cx) * s, cy + (y - cy) * s, cz + (z - cz) * s])
                q['nrm'].extend(p['nrm'][v * 3:v * 3 + 3])
                q['uv'].extend(p['uv'][v * 2:v * 2 + 2])
                q['col'].extend(p['col'][v * 3:v * 3 + 3])
            for t in tris[r]:
                q['idx'].extend(remap[idx[t + k]] for k in range(3))
        if not q['idx']:
            die('%s: far LOD derivation kept no foliage card' % rel)
        out.append(dict(p, **q))
    return out


def merge_primitives(rel, prims):
    """Folds each primitive's GLB baseColorFactor into its COLOR_0 tint and merges primitives of the same node and texture
    key (e.g. Sitka Trunk bark + deadwood) into one, keeping first-seen order. Vertex data is concatenated unchanged."""
    out = {}
    for p in prims:
        key = (p['node'], p['texture'])
        g = out.get(key)
        if g is None:
            g = out[key] = {'node': p['node'], 'texture': p['texture'], 'alpha': p['alpha'], 'alphaCutoff': p['alphaCutoff'],
                            'doubleSided': p['doubleSided'], 'normalScale': p['normalScale'], 'glbMaterials': [],
                            'pos': [], 'nrm': [], 'uv': [], 'col': [], 'idx': []}
        base = len(g['pos']) // 3
        g['pos'].extend(p['pos'])
        g['nrm'].extend(p['nrm'])
        g['uv'].extend(p['uv'])
        f = p['colorFactor']
        g['col'].extend(c * f[i % 3] for i, c in enumerate(p['col']))
        g['idx'].extend(i + base for i in p['idx'])
        g['glbMaterials'].append(p['glbMaterial'])
        if len(g['pos']) // 3 > 65535:
            die('%s: merged %s/%s exceeds uint16 indices' % (rel, p['node'], p['texture']))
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
        for variant in VARIANTS:
            for slot in (0, 1, 2):
                rel = '%s-lod%d.glb' % (spec['stems'][variant], spec['lodFiles'][slot])
                derive = spec.get('derived', {}).get(slot)
                pkey = rel + ('#far' if derive else '')
                if pkey not in parsed:
                    prims, images = parse_tree_glb(rel, data[rel], spec)
                    for key, (f, _, img_name) in spec['textures'].items():
                        if pa.sha256(images.get(img_name, b'')) != texture_pin(f):
                            die('%s: embedded image %s is not byte-identical to %s' % (rel, img_name, f))
                        glb_images_match.setdefault(img_name, set()).add(rel)
                    glb_materials = {}
                    for p in prims:
                        params = {'node': p['node'], 'texture': p['texture'], 'alpha': p['alpha'], 'alphaCutoff': p['alphaCutoff'],
                                  'doubleSided': p['doubleSided'], 'normalScale': p['normalScale'], 'colorFactor': p['colorFactor']}
                        if glb_material_params.setdefault(p['glbMaterial'], params) != params:
                            die('%s: %s parameters %r differ from %r' % (rel, p['glbMaterial'], params, glb_material_params[p['glbMaterial']]))
                        glb_materials.setdefault(p['texture'], []).append(p['glbMaterial'])
                    # One runtime material per texture key (draw-call budget): every primitive sampling the same texture with
                    # the same alpha / sidedness / normal scale may share a material once its GLB baseColorFactor is folded
                    # into its COLOR_0 tint (Lambert diffuse = colour x map x vertex colour, so the result is identical).
                    for tex_key, names in glb_materials.items():
                        group = [glb_material_params[n] for n in names]
                        shared = {k: group[0][k] for k in ('alpha', 'alphaCutoff', 'doubleSided', 'normalScale')}
                        if any({k: g[k] for k in shared} != shared for g in group):
                            die('%s: materials %r sampling %s differ in alpha / sidedness / normal scale' % (rel, names, tex_key))
                        entry = materials.setdefault(tex_key, dict(shared, glbMaterials=[]))
                        if {k: entry[k] for k in shared} != shared:
                            die('%s: %s parameters differ between files' % (rel, tex_key))
                        for n in names:
                            if n not in entry['glbMaterials']:
                                entry['glbMaterials'].append(n)
                    tri = {'Trunk': sum(len(p['idx']) for p in prims if p['node'] == 'Trunk') // 3,
                           'Crown': sum(len(p['idx']) for p in prims if p['node'] == 'Crown') // 3}
                    tri['Total'] = tri['Trunk'] + tri['Crown']
                    if tri != entries[rel]['triangles']:
                        die('%s triangles %r != manifest %r' % (rel, tri, entries[rel]['triangles']))
                    if derive:
                        prims = derive_far_lod(rel, prims, derive)
                        tri = {'Trunk': sum(len(p['idx']) for p in prims if p['node'] == 'Trunk') // 3,
                               'Crown': sum(len(p['idx']) for p in prims if p['node'] == 'Crown') // 3}
                        tri['Total'] = tri['Trunk'] + tri['Crown']
                    crown_y = [y for p in prims if p['node'] == 'Crown' for y in p['pos'][1::3]]
                    trunk_y = [y for p in prims if p['node'] == 'Trunk' for y in p['pos'][1::3]]
                    crown_r = max(math.hypot(p['pos'][i], p['pos'][i + 2]) for p in prims if p['node'] == 'Crown' for i in range(0, len(p['pos']), 3))
                    lo, hi = spec['envelope']['crownTop']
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
                        encoded.append({
                            'node': p['node'], 'texture': p['texture'], 'material': p['texture'], 'alpha': p['alpha'],
                            'alphaCutoff': p['alphaCutoff'], 'doubleSided': p['doubleSided'], 'normalScale': p['normalScale'],
                            'vertexCount': vc, 'indexCount': len(p['idx']),
                            'position': blob.add('u16', qpos), 'positionMin': plo, 'positionMax': phi,
                            'normal': blob.add('i8', pa.pack_normals(p['nrm'])),
                            'uv': blob.add('u16', quv), 'uvMin': ulo, 'uvMax': uhi,
                            'color': blob.add('u16', qcol), 'colorMin': clo, 'colorMax': chi,
                            'index': blob.add('u16', pa.pack_indices(p['idx'], vc)),
                        })
                    parsed[pkey] = {'tri': tri, 'encoded': encoded, 'vertices': sum(len(p['pos']) // 3 for p in prims),
                                    'derived': derive_description(derive) if derive else None,
                                   'primitives': ['%s/%s->%s' % (p['node'], '+'.join(p['glbMaterials']), p['texture']) for p in merged],
                                   'envelope': {'crownYMin': round(min(crown_y), 4), 'crownYMax': round(max(crown_y), 4),
                                                'crownGeometryMaxRadius': round(crown_r, 4), 'trunkYMin': round(min(trunk_y), 4)}}
                info = parsed[pkey]
                key = '%s:%s:%d' % (sp, variant, slot)
                models[key] = {'kind': 'living-tree', 'speciesId': sp, 'variant': variant, 'lod': slot, 'source': rel,
                               'sourceSha256': GLB_SHA256[rel], 'reference': dict(spec['reference']),
                               'triangles': info['tri']['Total'], 'primitives': info['encoded']}
                if info['derived']:
                    models[key]['derived'] = info['derived']
                model_stats.append({'key': key, 'source': rel, 'sha256': GLB_SHA256[rel], 'derived': info['derived'], 'triangles': info['tri'],
                                    'vertices': info['vertices'], 'primitives': info['primitives'], 'measuredEnvelopeM': info['envelope']})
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
    meta = {
        'format': 'ccf-view25d-trees/1',
        'source': {'workshop': 'Realistic-Tree-Pilot-20261202', 'files': {k: v for k, v in sorted(GLB_SHA256.items())}},
        'species': sorted(SPECIES),
        'materials': {k: v for k, v in sorted(materials.items())},
        'views': blob.views,
        'models': models,
    }
    stats = {'models': model_stats, 'textures': tex_stats, 'blobBytes': len(blob.data), 'dedupHits': blob.dedup_hits,
             'dedupBytesSaved': blob.dedup_bytes}
    return meta, bytes(blob.data), textures, stats, manifest


def render_block(meta, blob_bytes, textures):
    lines = [BEGIN_MARK + ' (view25d/assets/pack-trees.py; regenerate, never edit by hand) ==== //',
             '// Offline conversion of the approved realistic Sitka spruce / sessile oak / European beech (14 GLBs + 8 embedded 1k',
             '// textures, each pinned by SHA-256). Replaces the V2 living-tree models of these species in place (same keys).',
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


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--workshop', '--exports', dest='workshop', required=True, help='Realistic-Tree-Pilot workshop root')
    ap.add_argument('--geometry', default=os.path.join(HERE, '..', 'geometry.js'))
    ap.add_argument('--check', action='store_true', help='verify geometry.js and trees-provenance.json are reproducible; write nothing')
    args = ap.parse_args()

    data = read_inputs(args.workshop)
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
    statuses = {sp: (manifest if spec['manifest'] is None else manifest.get(spec['manifest'], {})).get('status') for sp, spec in SPECIES.items()}
    provenance = {
        'generator': 'view25d/assets/pack-trees.py',
        'python': sys.version.split()[0],
        'zlib': zlib.ZLIB_VERSION,
        'manifestAtGeneration': {'sha256': pa.sha256(data[MANIFEST]), 'status': statuses},
        'command': 'python3 -I -B Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-trees.py --workshop <Realistic-Tree-Pilot-20261202>',
        'source': {
            'workshop': 'Realistic-Tree-Pilot-20261202 (owner asset workshop; exports/ + textures/{sitka,oak,beech}/)',
            'workshopPath': '/media/jer/ZX20/CCF-Asset-Workshop/Realistic-Tree-Pilot-20261202',
            'glbSha256': {k: v for k, v in sorted(GLB_SHA256.items())},
            'textureSha256': {f: texture_pin(f) for f in sorted(TEXTURE_SHA256)},
            'referenceDimensions': {sp: dict(spec['reference']) for sp, spec in SPECIES.items()},
            'referenceNote': 'From the workshop manifest (top-level Sitka, sessileOak, europeanBeech referenceDimensions); the same '
                             'values as the V2 mature models, so the existing V2 trunk/crown scaling formula applies unchanged with '
                             'the engine heightM / dbhCm / crownBaseM / radiusM. Art calibration only, not engine data.',
            'statusNote': 'The workshop manifest status text still reads PILOT CANDIDATE / awaiting sign-off for Sitka and oak; the '
                          'task packet (Manager authority) states the models are owner-approved. Disclosed, not resolved here.',
            'licenceNote': 'Workshop reports/PROVENANCE-AND-LICENCES.md: geometry and foliage atlases original (procedural, Blender); '
                           'bark from Poly Haven CC0 scans, regraded. Publication/licensing acceptance is a separate owner gate.',
        },
        'variantMapping': {sp: {v: spec['stems'][v] for v in VARIANTS} for sp, spec in SPECIES.items()},
        'lodSlots': {sp: {str(k): ('lod%d (derived far LOD)' % v if k in spec.get('derived', {}) else 'lod%d' % v) for k, v in spec['lodFiles'].items()}
                     for sp, spec in SPECIES.items()},
        'derivedLods': {sp: {str(k): derive_description(d) for k, d in spec.get('derived', {}).items()} for sp, spec in SPECIES.items() if spec.get('derived')},
        'derivedLodApproval': {
            'sitka-spruce': {
                'lodSlot': 2,
                'derivedFrom': 'exports/sitka-spruce-mature-lod1.glb (approved workshop LOD1, 2,786 triangles, SHA-256 '
                               '8a835444b6c1095170d8509319371d2ad377b153b122223e0334c1c88fefae94)',
                'triangles': 718,
                'approval': 'Owner explicitly approved the derived 718-triangle Sitka far LOD for this simulator view on 2026-12-06 '
                            '("Approve derived 718-tri LOD"), the approval option named by the independent review (round 1, B5).',
                'notShipped': 'exports/sitka-spruce-mature-lod2.glb (22-triangle crossed-plane impostor) and its atlas',
            },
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
            'bark': 'ONE MeshLambertMaterial per species shared by trunk bark, crown branches and (Sitka) deadwood: '
                    'map=<species>-bark (sRGB JPEG), normalMap=<species>-bark-normal (OpenGL; Sitka shares the Scots pine '
                    'lower-bark texture), GLB normal scale, vertexColors. Each GLB baseColorFactor (Sitka branch 0.62, deadwood '
                    '0.55) is folded into that primitive\'s COLOR_0 tint offline (identical Lambert result), and primitives of the '
                    'same node + texture are merged (Sitka Trunk bark + deadwood), to keep draw calls within budget',
            'foliage': 'one MeshLambertMaterial per species: map=<species>-foliage (sRGB PNG, alpha cut-out alphaTest 0.45 = GLB '
                       'MASK cutoff), DoubleSide, vertexColors (COLOR_0 per-card tint); no foliage normal map',
            'ignored': 'roughness/metallic factors and KHR_materials_specular (Lambert materials like the other species)',
        },
        'embeddedModels': stats['models'],
        'embeddedTextures': stats['textures'],
        'notEmbedded': {
            'masters': '*-master.glb are for offline renders, not mass instancing.',
            'sitka-lod2-impostor': 'sitka-spruce-mature-lod2.glb (22-triangle crossed planes + 1.1 MB impostor atlas) looks poor at the '
                                   'simulator 48-degree view (workshop HANDOFF known issue 6); Sitka LOD slot 2 is a far LOD derived from '
                                   'the LOD1 file instead (derivedLods).',
            'foliage-normal-maps': '<species>_foliage_normal_1k.png are not embedded (lean bundle; the V2 species had none).',
            '2k-textures': 'the 1k set is what every LOD references; 2k / disp / roughness maps are master-only.',
        },
    }
    prov_path = os.path.join(HERE, 'trees-provenance.json')
    prov_text = json.dumps(provenance, indent=2, sort_keys=True) + '\n'
    if args.check:
        ok = new == old
        prov_ok = False
        if os.path.exists(prov_path):
            committed = json.loads(open(prov_path).read())
            ignored = ('python', 'zlib', 'manifestAtGeneration')
            prov_ok = all(committed.get(k) == provenance[k] for k in provenance if k not in ignored)
        print('CHECK geometry.js generated TREES block reproducible: %s' % ('PASS' if ok else 'FAIL'))
        print('CHECK trees-provenance.json matches (python/zlib/manifestAtGeneration ignored): %s' % ('PASS' if prov_ok else 'FAIL'))
        print('generated block sha256 %s (%d bytes)' % (provenance['output']['generatedBlockSha256'], provenance['output']['generatedBlockBytes']))
        sys.exit(0 if (ok and prov_ok) else 1)
    with open(geometry_path, 'wb') as f:
        f.write(new.encode('utf-8'))
    with open(prov_path, 'wb') as f:
        f.write(prov_text.encode('utf-8'))
    print('inputs verified: %d GLB + %d textures' % (len(GLB_SHA256), len(TEXTURE_SHA256)))
    seen = set()
    for m in stats['models']:
        if m['source'] in seen:
            continue
        seen.add(m['source'])
        print('model %-28s %-44s tris %5d (trunk %3d) env %s' % (m['key'], m['source'], m['triangles']['Total'], m['triangles']['Trunk'], json.dumps(m['measuredEnvelopeM'])))
    for t in stats['textures']:
        print('texture %-26s %s %7d bytes %s%s' % (t['key'], t['size'], t['bytes'], t['mime'], '' if t['embedded'] else ' (shared with ' + t['sharedWith'] + ')'))
    print('blob %d bytes (dedup saved %d over %d views); generated block %d bytes sha256 %s' % (
        stats['blobBytes'], stats['dedupBytesSaved'], stats['dedupHits'], provenance['output']['generatedBlockBytes'],
        provenance['output']['generatedBlockSha256']))


if __name__ == '__main__':
    main()
