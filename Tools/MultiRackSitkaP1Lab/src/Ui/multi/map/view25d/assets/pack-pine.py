#!/usr/bin/env python3
"""Offline converter, first step of two: pack-pine-needles.py then replaces the foliage with the Pass 4 needles, so run it
straight after this script (alone, this script brings back the Pass 3 foliage and LOD1 / LOD2, and its --check compares with
that older state).

Approved Pass 3 Scots pine (Realistic-Tree-Pilot workshop) -> generated PINE payload block in view25d/geometry.js.

Standard library only. Nothing here runs in the browser. Reuses the GLB / quantisation / de-duplication helpers of
pack-assets.py (imported by path, like pack-ground.py) and writes its OWN generated block, appended after the existing V2
ASSET and GROUND blocks, so those blocks and their reproducibility checks stay byte-identical.

Inputs (each pinned by SHA-256; any mismatch stops the run)
  - nine living-tree GLBs: exports/scots-pine-mature{,-seed02,-seed03}-lod{0,1,2}.glb (seeds 01/02/03 -> art variants
    mature / dominant / suppressed; art labels only, never ecological classes);
  - six 1k textures shared by every LOD: textures/pine/pine_bark_{lower,upper}_{albedo,nor_gl}_1k.jpg and
    pine_foliage_{albedo,normal}_1k.png. They are embedded once each, byte-for-byte (JPEG stays JPEG; no decoder).
  - exports/asset-manifest.json is read for the reference dimensions (scotsPine.referenceDimensions) and the per-file
    triangle counts / hashes; its own bytes are not pinned (its status text changes at owner sign-off), but every value
    used is cross-checked against the constants below.

What it does
  1. Parses each GLB (glTF 2.0 binary). Allows the harmless KHR_materials_specular material extension that the pine
     exports declare; rejects any other extension, extensionsRequired, node transforms/children and non-triangle modes.
  2. Extracts the Trunk and Crown primitives: POSITION / NORMAL / TEXCOORD_0 / COLOR_0 / indices. Positions, UVs and the
     COLOR_0 tint are quantised to uint16 against each primitive's own range, normals to int8, indices to uint16;
     identical buffers are stored once (pack-assets.py Blob).
  3. Maps the four GLB materials to shared texture keys: M_PineBarkLower -> scots-pine-bark; M_PineBarkUpper (upper
     Trunk) AND M_PineBranch (Crown limbs) -> one shared scots-pine-bark-upper pair; M_PineFoliage -> scots-pine-foliage.
  4. Verifies the standalone 1k files are byte-identical to the images embedded in every GLB.
  5. Replaces (or appends) the block between the BEGIN/END GENERATED PINE PAYLOAD markers in geometry.js and writes
     pine-provenance.json next to this script.

Usage (Linux python3; --workshop is the workshop root, --exports is accepted as an alias):
  python3 -I pack-pine.py --workshop "$CCF_WORKSHOP_DIR/Realistic-Tree-Pilot-20261202"
  (provenance records the folder as <asset-workshop>/..., never the local path)
  python3 -I pack-pine.py --workshop <root> --check     # verify geometry.js / pine-provenance.json are reproducible
"""
import argparse
import base64
import importlib.util
import json
import math
import os
import runpy
import struct
import sys
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True  # importing pack-assets.py must not leave __pycache__ in the repository
_spec = importlib.util.spec_from_file_location('ccf_pack_assets', os.path.join(HERE, 'pack-assets.py'))
pa = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pa)

SPECIES = 'scots-pine'
# seed -> (export file stem, art variant label). Art variants only: no dominance or suppression is implied.
SEEDS = (
    ('pine_seed_01', 'exports/scots-pine-mature', 'mature'),
    ('pine_seed_02', 'exports/scots-pine-mature-seed02', 'dominant'),
    ('pine_seed_03', 'exports/scots-pine-mature-seed03', 'suppressed'),
)
LODS = (0, 1, 2)
MANIFEST = 'exports/asset-manifest.json'
GLB_SHA256 = {
    'exports/scots-pine-mature-lod0.glb': '747a1651b546f17a35cc9f0be6c3cae4720e167934c74d7c91d6a056dc12e666',
    'exports/scots-pine-mature-lod1.glb': '100ec967e23f68cb254f6339966648c75c01bd28ee533bfcad28a644464d7686',
    'exports/scots-pine-mature-lod2.glb': '988e2f3586c7cb45ad44e9f3cb2baf65e3f33c149926bb08a7a896e8892a5156',
    'exports/scots-pine-mature-seed02-lod0.glb': 'd4a624d7482a246c0f4fb08b77bfcafdd341f54631e34563280f4430a57cd5e3',
    'exports/scots-pine-mature-seed02-lod1.glb': '273b4cf111825d31e18aea429ff905e6a28c385617f38a03c2edb9813e0a3f4d',
    'exports/scots-pine-mature-seed02-lod2.glb': 'ac8d6872cca9c52b5135d9e28e2535f8a95c57a48dc3e7a1b7b7ae33de3ba98b',
    'exports/scots-pine-mature-seed03-lod0.glb': '3332f776fad7437be383e6f474707dcad549bf600b39b1a2e20a706bb66cdc1f',
    'exports/scots-pine-mature-seed03-lod1.glb': 'e41449b2467e49e2c813b317c3b3812ce4db0aa7c9ba662f15e7a82c5762a1bd',
    'exports/scots-pine-mature-seed03-lod2.glb': 'd15d969c15ed9bc42858e9bfed696b246441e1221f54bb7761553db2e5dfa457',
}
# texture key -> (standalone file, sha256, role, GLB image name)
TEXTURES = {
    'scots-pine-bark': ('textures/pine/pine_bark_lower_albedo_1k.jpg', '1ce5360af8970dace873950fd6df348b02f6d659eb2a7e47e0ee10333770f377', 'color', 'pine_bark_lower_albedo_1k'),
    'scots-pine-bark-normal': ('textures/pine/pine_bark_lower_nor_gl_1k.jpg', '7172a451bf6a84166cdf2a8b2adbfe701ae98a255f2cf87b2046191312d8384b', 'normal', 'pine_bark_lower_nor_gl_1k'),
    'scots-pine-bark-upper': ('textures/pine/pine_bark_upper_albedo_1k.jpg', 'cbc9422669a12cd807f49e160c29c7a173401d583464856d7a8bb88333fdaf59', 'color', 'pine_bark_upper_albedo_1k'),
    'scots-pine-bark-upper-normal': ('textures/pine/pine_bark_upper_nor_gl_1k.jpg', '0ab2722da68651710c22fee5f02a6f633e53137d3983c15ce58bb371e13aa9bd', 'normal', 'pine_bark_upper_nor_gl_1k'),
    'scots-pine-foliage': ('textures/pine/pine_foliage_albedo_1k.png', '6db8c90ce2f7f609fde5aa59bbbe02957ce41808310d0da7efb035f2e48546a3', 'cutout', 'pine_foliage_albedo_1k'),
    'scots-pine-foliage-normal': ('textures/pine/pine_foliage_normal_1k.png', '70292c2aba593e30dc8bd1b3274b098b9203f16e7f36ca427563ccb3de98a3db', 'normal', 'pine_foliage_normal_1k'),
}
# GLB material name -> (node it must sit on, shared texture key). Upper trunk bark and crown branches share one pair.
MATERIALS = {
    'M_PineBarkLower_1k': ('Trunk', 'scots-pine-bark'),
    'M_PineBarkUpper_1k': ('Trunk', 'scots-pine-bark-upper'),
    'M_PineBranch_1k': ('Crown', 'scots-pine-bark-upper'),
    'M_PineFoliage_1k': ('Crown', 'scots-pine-foliage'),
}
# Pass 3 manifest scotsPine.referenceDimensions (owner brief calibration, not engine data; crown radius uses the p99
# visible-spread definition). The manifest is read and must agree.
REFERENCE = {'heightM': 20.0, 'dbhM': 0.36, 'crownBaseM': 11.8, 'crownRadiusM': 3.1}
ALLOWED_EXTENSIONS = {'KHR_materials_specular'}
BEGIN_MARK = '// ==== BEGIN GENERATED PINE PAYLOAD'
END_MARK = '// ==== END GENERATED PINE PAYLOAD ==== //'


def die(msg):
    sys.stderr.write('PACK-PINE FAIL: ' + msg + '\n')
    sys.exit(1)


def read_inputs(root):
    data = {}
    pinned = dict(GLB_SHA256)
    pinned.update({f: h for f, h, _, _ in TEXTURES.values()})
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
    ref = manifest.get('scotsPine', {}).get('referenceDimensions', {})
    for k, v in REFERENCE.items():
        if ref.get(k) != v:
            die('manifest scotsPine.referenceDimensions.%s = %r, expected %r' % (k, ref.get(k), v))
    entries = {'exports/' + a['file']: a for a in manifest['assets'] if a.get('speciesId') == SPECIES}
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


def parse_pine_glb(rel, raw):
    """Tolerant local parse: like pack-assets.glb_primitives but allows KHR_materials_specular and reads COLOR_0."""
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
            if mat['name'] not in MATERIALS:
                die('%s: unexpected material %s' % (rel, mat['name']))
            want_node, key = MATERIALS[mat['name']]
            if node['name'] != want_node:
                die('%s: material %s on node %s (expected %s)' % (rel, mat['name'], node['name'], want_node))
            if set(mat.get('extensions', {})) - ALLOWED_EXTENSIONS:
                die('%s: material %s has unsupported extensions' % (rel, mat['name']))
            # The shared texture key must name exactly the images this material samples.
            if image_of(mat['pbrMetallicRoughness']['baseColorTexture']) != TEXTURES[key][3] or \
               image_of(mat['normalTexture']) != TEXTURES[key + '-normal'][3]:
                die('%s: material %s does not sample the %s pair' % (rel, mat['name'], key))
            if 'COLOR_0' not in p['attributes'] or doc['accessors'][p['attributes']['COLOR_0']]['type'] != 'VEC3':
                die('%s: expected an RGB COLOR_0 tint on %s' % (rel, mat['name']))
            pos, _ = pa.read_accessor(doc, blob, p['attributes']['POSITION'])
            nrm, _ = pa.read_accessor(doc, blob, p['attributes']['NORMAL'])
            uv, _ = pa.read_accessor(doc, blob, p['attributes']['TEXCOORD_0'])
            col, _ = pa.read_accessor(doc, blob, p['attributes']['COLOR_0'])
            idx, _ = pa.read_accessor(doc, blob, p['indices'])
            prims.append({
                'node': node['name'], 'glbMaterial': mat['name'], 'texture': key,
                'alpha': mat.get('alphaMode', 'OPAQUE'), 'alphaCutoff': mat.get('alphaCutoff'),
                'doubleSided': bool(mat.get('doubleSided', False)),
                'normalScale': round(mat['normalTexture'].get('scale', 1.0), 6),
                'pos': pos, 'nrm': nrm, 'uv': uv, 'col': col, 'idx': idx,
            })
    return prims, images


def build(data):
    manifest = json.loads(data[MANIFEST])
    entries = check_manifest(manifest)
    blob = pa.Blob()
    models = {}
    model_stats = []
    glb_images_match = {}
    shared_params = {}
    for seed, stem, variant in SEEDS:
        for lod in LODS:
            rel = '%s-lod%d.glb' % (stem, lod)
            prims, images = parse_pine_glb(rel, data[rel])
            for key, (f, h, _, img_name) in TEXTURES.items():
                ok = pa.sha256(images.get(img_name, b'')) == h
                if not ok:
                    die('%s: embedded image %s is not byte-identical to %s' % (rel, img_name, f))
                glb_images_match.setdefault(img_name, []).append(rel)
            # Upper bark and crown branch share one material: their material parameters must agree everywhere.
            for p in prims:
                params = (p['alpha'], p['alphaCutoff'], p['doubleSided'], p['normalScale'])
                if shared_params.setdefault(p['texture'], params) != params:
                    die('%s: %s parameters %r differ from %r' % (rel, p['texture'], params, shared_params[p['texture']]))
            tri = {'Trunk': sum(len(p['idx']) for p in prims if p['node'] == 'Trunk') // 3,
                   'Crown': sum(len(p['idx']) for p in prims if p['node'] == 'Crown') // 3}
            tri['Total'] = tri['Trunk'] + tri['Crown']
            if tri != entries[rel]['triangles']:
                die('%s triangles %r != manifest %r' % (rel, tri, entries[rel]['triangles']))
            crown_y = [y for p in prims if p['node'] == 'Crown' for y in p['pos'][1::3]]
            trunk_y = [y for p in prims if p['node'] == 'Trunk' for y in p['pos'][1::3]]
            crown_r = max(math.hypot(p['pos'][i], p['pos'][i + 2]) for p in prims if p['node'] == 'Crown' for i in range(0, len(p['pos']), 3))
            # Sanity envelope only: the pine reference is an art calibration (crown base = lowest live limb, foliage pads
            # hang ~0.5-1 m lower; crown radius = p99 visible spread, card tips reach further), so no exact match is
            # expected, but a gross mismatch means the wrong file or orientation.
            if not (9.5 <= min(crown_y) <= 12.5 and 19.0 <= max(crown_y) <= 21.5 and -0.5 <= min(trunk_y) <= 0.0 and 2.5 <= crown_r <= 5.0):
                die('%s envelope out of range: crown y %.3f..%.3f r %.3f trunk y min %.3f' % (rel, min(crown_y), max(crown_y), crown_r, min(trunk_y)))
            encoded = []
            for p in prims:
                vc = len(p['pos']) // 3
                qpos, plo, phi = pa.quantise(p['pos'], 3)
                quv, ulo, uhi = pa.quantise(p['uv'], 2)
                qcol, clo, chi = pa.quantise(p['col'], 3)
                encoded.append({
                    'node': p['node'], 'texture': p['texture'], 'alpha': p['alpha'], 'alphaCutoff': p['alphaCutoff'],
                    'doubleSided': p['doubleSided'], 'normalScale': p['normalScale'],
                    'vertexCount': vc, 'indexCount': len(p['idx']),
                    'position': blob.add('u16', qpos), 'positionMin': plo, 'positionMax': phi,
                    'normal': blob.add('i8', pa.pack_normals(p['nrm'])),
                    'uv': blob.add('u16', quv), 'uvMin': ulo, 'uvMax': uhi,
                    'color': blob.add('u16', qcol), 'colorMin': clo, 'colorMax': chi,
                    'index': blob.add('u16', pa.pack_indices(p['idx'], vc)),
                })
            key = '%s:%s:%d' % (SPECIES, variant, lod)
            models[key] = {'kind': 'living-tree', 'speciesId': SPECIES, 'variant': variant, 'lod': lod, 'seed': seed,
                           'source': rel, 'sourceSha256': GLB_SHA256[rel], 'reference': dict(REFERENCE),
                           'triangles': tri['Total'], 'primitives': encoded}
            model_stats.append({'key': key, 'seed': seed, 'source': rel, 'sha256': GLB_SHA256[rel], 'triangles': tri,
                                'vertices': sum(len(p['pos']) // 3 for p in prims),
                                'primitives': ['%s/%s->%s' % (p['node'], p['glbMaterial'], p['texture']) for p in prims],
                                'measuredEnvelopeM': {'crownYMin': round(min(crown_y), 4), 'crownYMax': round(max(crown_y), 4),
                                                      'crownGeometryMaxRadius': round(crown_r, 4), 'trunkYMin': round(min(trunk_y), 4)}})
    textures = {}
    tex_stats = []
    for key, (f, h, role, img_name) in sorted(TEXTURES.items()):
        raw = data[f]
        if f.endswith('.jpg'):
            w, ht, ch = jpeg_info(raw)
            mime, mean = 'image/jpeg', None  # no stdlib JPEG decoder: the runtime guards a null meanHex
        else:
            w, ht, depth, ctype = png_info(raw)
            pw, ph, ch, px = pa.png_decode(raw)
            mime, mean = 'image/png', pa.mean_hex(pw, ph, ch, px)
        meta = {'width': w, 'height': ht, 'channels': ch, 'colorSpace': 'linear' if role == 'normal' else 'srgb',
                'meanHex': mean, 'role': role, 'sha256': h, 'mime': mime}
        textures[key] = {'meta': meta, 'uri': 'data:%s;base64,%s' % (mime, base64.b64encode(raw).decode('ascii'))}
        tex_stats.append({'key': key, 'file': f, 'sha256': h, 'bytes': len(raw), 'size': '%dx%d' % (w, ht), 'channels': ch,
                          'role': role, 'mime': mime, 'glbImage': img_name,
                          'byteIdenticalToGlbImageIn': len(glb_images_match[img_name])})
    meta = {
        'format': 'ccf-view25d-pine/1',
        'source': {'workshop': 'Realistic-Tree-Pilot-20261202', 'pass': 'Scots pine polish pass 3',
                   'files': {k: v for k, v in sorted(GLB_SHA256.items())}},
        'species': SPECIES,
        'materials': {k: {'alpha': v[0], 'alphaCutoff': v[1], 'doubleSided': v[2], 'normalScale': v[3]}
                      for k, v in sorted(shared_params.items())},
        'views': blob.views,
        'models': models,
    }
    stats = {'models': model_stats, 'textures': tex_stats, 'blobBytes': len(blob.data), 'dedupHits': blob.dedup_hits,
             'dedupBytesSaved': blob.dedup_bytes}
    return meta, bytes(blob.data), textures, stats, manifest


def render_block(meta, blob_bytes, textures):
    lines = [BEGIN_MARK + ' (view25d/assets/pack-pine.py; regenerate, never edit by hand) ==== //',
             '// Offline conversion of the approved Pass 3 Scots pine (nine GLBs + six 1k textures, each pinned by SHA-256).',
             '// Vertex data: positions/uvs/COLOR_0 uint16 quantised against per-primitive min/max, normals int8, indices uint16.',
             'const PINE_PAYLOAD_META = ' + json.dumps(meta, separators=(',', ':'), sort_keys=True) + ';']
    b64 = base64.b64encode(blob_bytes).decode('ascii')
    lines.append('const PINE_PAYLOAD_BLOB_BASE64 = [')
    for i in range(0, len(b64), 4096):
        lines.append("  '" + b64[i:i + 4096] + "',")
    lines.append("].join('');")
    lines.append('const PINE_PAYLOAD_TEXTURES = {')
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
    if start < 0:
        if not text.endswith('\n'):
            text += '\n'
        return text + '\n' + block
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
    ap.add_argument('--check', action='store_true', help='verify geometry.js and pine-provenance.json are reproducible; write nothing')
    args = ap.parse_args()

    data = read_inputs(args.workshop)
    meta, blob_bytes, textures, stats, manifest = build(data)
    block = render_block(meta, blob_bytes, textures)
    geometry_path = os.path.normpath(args.geometry)
    # Isolated Python (-I) excludes the script directory from sys.path.
    binary = runpy.run_path(os.path.join(os.path.dirname(__file__), 'binary_packs.py'))
    old = binary['read'](geometry_path)
    new = splice(old, block)
    if '\r' in new or new.startswith('﻿'):
        die('CR/BOM in output')
    provenance = {
        'generator': 'view25d/assets/pack-pine.py',
        'python': sys.version.split()[0],
        'zlib': zlib.ZLIB_VERSION,
        'manifestAtGeneration': {'sha256': pa.sha256(data[MANIFEST]), 'status': manifest['scotsPine'].get('status')},
        'command': 'python3 -I Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-pine.py --workshop <Realistic-Tree-Pilot-20261202>',
        'source': {
            'workshop': 'Realistic-Tree-Pilot-20261202 (owner asset workshop; Scots pine polish pass 3, exports/ + textures/pine/)',
            'workshopPath': '<asset-workshop>/Realistic-Tree-Pilot-20261202',
            'glbSha256': {k: v for k, v in sorted(GLB_SHA256.items())},
            'textureSha256': {f: h for f, h, _, _ in sorted(TEXTURES.values())},
            'referenceDimensions': dict(REFERENCE),
            'referenceNote': 'From the Pass 3 manifest scotsPine.referenceDimensions (owner brief art calibration: 20 m height, '
                             '0.36 m DBH, 11.8 m crown base = lowest live limb, 3.1 m crown radius = p99 visible spread). Not '
                             'engine data; the renderer applies the existing V2 trunk/crown scaling formula with these values.',
            'licenceNote': 'Workshop reports/PROVENANCE-AND-LICENCES.md sections 15-16: geometry and needle atlas original '
                           '(procedural, Blender); lower bark from Poly Haven pine_bark (CC0), upper bark / branch from Poly '
                           'Haven japanese_zelkova_bark (CC0), both regraded. Publication/licensing acceptance is a separate owner gate.',
        },
        'seedVariants': {seed: {'variant': variant, 'files': ['%s-lod%d.glb' % (stem, lod) for lod in LODS]} for seed, stem, variant in SEEDS},
        'output': {
            'file': 'Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js (generated PINE block only)',
            'generatedBlockBytes': len(block.encode('utf-8')),
            'generatedBlockSha256': pa.sha256(block.encode('utf-8')),
            'binaryBlobBytes': stats['blobBytes'],
            'embeddedTextureBytes': sum(t['bytes'] for t in stats['textures']),
            'dedupHits': stats['dedupHits'], 'dedupBytesSaved': stats['dedupBytesSaved'],
        },
        'materialMapping': {
            'Trunk/M_PineBarkLower_1k': 'scots-pine-bark: MeshLambertMaterial map=scots-pine-bark (sRGB JPEG) normalMap=scots-pine-bark-normal '
                                        '(OpenGL, scale 1.4 from GLB), vertexColors (COLOR_0 tint)',
            'Trunk/M_PineBarkUpper_1k + Crown/M_PineBranch_1k': 'ONE shared scots-pine-bark-upper material: map=scots-pine-bark-upper (sRGB '
                                                                'JPEG) normalMap=scots-pine-bark-upper-normal (OpenGL, scale 1.0), vertexColors',
            'Crown/M_PineFoliage_1k': 'scots-pine-foliage: MeshLambertMaterial map=scots-pine-foliage (sRGB PNG, alpha cut-out alphaTest 0.45 '
                                      '= GLB MASK cutoff), normalMap=scots-pine-foliage-normal (scale 0.8), DoubleSide, vertexColors',
            'ignored': 'roughness/metallic factors and KHR_materials_specular (the stand view uses Lambert materials like the V2 species)',
        },
        'embeddedModels': stats['models'],
        'embeddedTextures': stats['textures'],
        'notEmbedded': {
            'master': 'scots-pine-mature-master.glb (96k triangles, 2k textures) is for offline renders, not mass instancing.',
            '2k-textures': 'the 1k set is what every LOD references; 2k/disp/roughness maps are master-only.',
            'deadwood': 'the pine pass has no stump/snag/log assets; Scots pine deadwood keeps the procedural render path.',
        },
    }
    prov_path = os.path.join(HERE, 'pine-provenance.json')
    prov_text = json.dumps(provenance, indent=2, sort_keys=True) + '\n'
    if args.check:
        ok = new == old
        prov_ok = False
        if os.path.exists(prov_path):
            committed = json.loads(open(prov_path).read())
            ignored = ('python', 'zlib', 'manifestAtGeneration')
            prov_ok = all(committed.get(k) == provenance[k] for k in provenance if k not in ignored)
        print('CHECK geometry.js generated PINE block reproducible: %s' % ('PASS' if ok else 'FAIL'))
        print('CHECK pine-provenance.json matches (python/zlib/manifestAtGeneration ignored): %s' % ('PASS' if prov_ok else 'FAIL'))
        print('generated block sha256 %s (%d bytes)' % (provenance['output']['generatedBlockSha256'], provenance['output']['generatedBlockBytes']))
        sys.exit(0 if (ok and prov_ok) else 1)
    binary['generate'](geometry_path, new)
    with open(prov_path, 'wb') as f:
        f.write(prov_text.encode('utf-8'))
    print('inputs verified: %d GLB + %d textures' % (len(GLB_SHA256), len(TEXTURES)))
    for m in stats['models']:
        print('model %-26s %-44s tris %5d (trunk %3d) env %s' % (m['key'], m['source'], m['triangles']['Total'], m['triangles']['Trunk'], json.dumps(m['measuredEnvelopeM'])))
    for t in stats['textures']:
        print('texture %-30s %s %7d bytes %s' % (t['key'], t['size'], t['bytes'], t['mime']))
    print('blob %d bytes (dedup saved %d over %d views); generated block %d bytes sha256 %s' % (
        stats['blobBytes'], stats['dedupBytesSaved'], stats['dedupHits'], provenance['output']['generatedBlockBytes'],
        provenance['output']['generatedBlockSha256']))


if __name__ == '__main__':
    main()
