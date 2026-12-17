#!/usr/bin/env python3
"""Pack the locked Earth-and-Stone Pass 2 workshop into geometry.js (HEDGEBANK only).

python3 -I -B pack-hedgebank.py --exports <exports> [--check]

One Bank and one Shrub primitive per model, with the original colour channels.
The matte Lambert renderer samples bank colour + normal and shrub colour/alpha.
Verify all six maps against all five GLBs, embedding only those three, once each.
The source pins travel in the payload. The Foundation sidecar is historical.
"""
import argparse
import base64
import importlib.util
import json
import os
import runpy
import struct
import sys
from pathlib import Path

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True  # importing pack-assets.py must not leave __pycache__ in the repository
_spec = importlib.util.spec_from_file_location('ccf_pack_assets', os.path.join(HERE, 'pack-assets.py'))
pa = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pa)

WORKSHOP_NAME = 'Earth-Stone-Hedgerow-Banks-20261213'
MANIFEST_REL = 'asset-manifest.json'
MANIFEST_SHA256 = 'e82136450227d692a3cc17f23275d6270bd8fbf0761358ea3ee540005bea1010'
ALLOWED_EXTENSIONS = set()
BEGIN_MARK = '// ==== BEGIN GENERATED HEDGEBANK PAYLOAD'
END_MARK = '// ==== END GENERATED HEDGEBANK PAYLOAD ==== //'
MODULE_IDS = ('full_a', 'full_b', 'field_low', 'gappy', 'endcap')
MODULE_SPAN = {m: (0.0, 2.5) if m == 'endcap' else (-3.0, 3.0) for m in MODULE_IDS}
TEXTURES = {
    'hedgebank-bank': ('stonehedge_bank_basecolor_1k.jpg', 'color'),
    'hedgebank-bank-normal': ('stonehedge_bank_normal_1k.jpg', 'normal'),
    'hedgebank-foliage': ('stonehedge_shrub_basecolor_alpha_1k.png', 'cutout'),
}
GLB_MATERIALS = {
    'M_HedgeBank': ('Bank', 'hedgebank-bank', 'stonehedge_bank_normal_1k', ('OPAQUE', None, False)),
    'M_HedgeFoliage': ('Shrub', 'hedgebank-foliage', 'stonehedge_shrub_normal_1k', ('MASK', 0.45, True)),
}


def die(msg):
    sys.stderr.write('PACK-HEDGEBANK FAIL: ' + msg + '\n')
    sys.exit(1)


def read_inputs(root):
    def checked(rel, expected):
        data = (root / rel).read_bytes()
        if pa.sha256(data) != expected:
            die('SHA-256 mismatch: ' + rel)
        return data

    manifest = json.loads(checked(MANIFEST_REL, MANIFEST_SHA256))
    data = {}
    for name, entry in manifest['models'].items():
        rel = 'glb/' + name + '.glb'
        data[rel] = checked(rel, entry['sha256'])
    for name, entry in manifest['textures'].items():
        data[name] = checked('textures/' + name, entry['sha256'])
    return manifest, data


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


def parse_kit_glb(rel, raw):
    doc, blob = pa.parse_glb(raw)
    used = set(doc.get('extensionsUsed', []))
    if used - ALLOWED_EXTENSIONS:
        die('%s uses unsupported extensions %r' % (rel, sorted(used - ALLOWED_EXTENSIONS)))
    if doc.get('extensionsRequired'):
        die('%s requires extensions %r' % (rel, doc['extensionsRequired']))
    names = [n.get('name') for n in doc['nodes']]
    if names != ['Bank', 'Shrub']:
        die('%s nodes %r (expected Bank + Shrub)' % (rel, names))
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
            if mat['name'] not in GLB_MATERIALS:
                die('%s: unexpected material %s' % (rel, mat['name']))
            expected_node, tex_key, normal_image, alpha_spec = GLB_MATERIALS[mat['name']]
            if node['name'] != expected_node:
                die('%s: material %s on node %s (allowed %r)' % (rel, mat['name'], node['name'], expected_node))
            if set(mat.get('extensions', {})) - ALLOWED_EXTENSIONS:
                die('%s: material %s has unsupported extensions' % (rel, mat['name']))
            pbr = mat.get('pbrMetallicRoughness', {})
            if image_of(pbr['baseColorTexture']) != Path(TEXTURES[tex_key][0]).stem:
                die('%s: material %s does not sample %s' % (rel, mat['name'], Path(TEXTURES[tex_key][0]).stem))
            if 'normalTexture' not in mat or image_of(mat['normalTexture']) != normal_image:
                die('%s: material %s does not sample normal map %s' % (rel, mat['name'], normal_image))
            alpha = mat.get('alphaMode', 'OPAQUE')
            cutoff = round(mat['alphaCutoff'], 4) if 'alphaCutoff' in mat else None
            double = bool(mat.get('doubleSided', False))
            if (alpha, cutoff, double) != alpha_spec:
                die('%s: material %s is %r, expected %r' % (rel, mat['name'], (alpha, cutoff, double), alpha_spec))
            attrs = p['attributes']
            if 'COLOR_0' not in attrs or doc['accessors'][attrs['COLOR_0']]['type'] != 'VEC3':
                die('%s: expected an RGB COLOR_0 tint on %s/%s' % (rel, node['name'], mat['name']))
            factor = pbr.get('baseColorFactor', [1.0, 1.0, 1.0, 1.0])
            pos, _ = pa.read_accessor(doc, blob, attrs['POSITION'])
            nrm, _ = pa.read_accessor(doc, blob, attrs['NORMAL'])
            uv, _ = pa.read_accessor(doc, blob, attrs['TEXCOORD_0'])
            col, _ = pa.read_accessor(doc, blob, attrs['COLOR_0'])
            idx, _ = pa.read_accessor(doc, blob, p['indices'])
            prims.append({
                'node': node['name'], 'glbMaterial': mat['name'], 'texture': tex_key,
                'alpha': alpha, 'alphaCutoff': cutoff, 'doubleSided': double,
                'normalScale': round(mat['normalTexture'].get('scale', 1.0), 6) if tex_key == 'hedgebank-bank' else None,
                'colorFactor': [round(c, 6) for c in factor[:3]],
                'pos': pos, 'nrm': nrm, 'uv': uv, 'col': col, 'idx': idx,
            })
    return prims, images


def envelope_of(spec, prims):
    """glTF axes: +X along the hedge, +Y up, Z across (= -Blender Y). Checks the authored span, burial and width."""
    xs = [v for p in prims for v in p['pos'][0::3]]
    ys = [v for p in prims for v in p['pos'][1::3]]
    zs = [v for p in prims for v in p['pos'][2::3]]
    bank_y = [v for p in prims if p['node'] == 'Bank' for v in p['pos'][1::3]]
    bank_x = [v for p in prims if p['node'] == 'Bank' for v in p['pos'][0::3]]
    lo, hi = MODULE_SPAN[spec['module']]
    if abs(min(bank_x) - lo) > 1e-3 or abs(max(bank_x) - hi) > 1e-3:
        die('%s: bank X span %.4f..%.4f (expected %.1f..%.1f)' % (spec['file'], min(bank_x), max(bank_x), lo, hi))
    if abs(min(bank_y) + 0.12) > 2e-3:
        die('%s: bank skirt bottom %.4f m (expected -0.12 m below ground)' % (spec['file'], min(bank_y)))
    overhang = 0.70 if spec['module'] != 'endcap' else 0.60
    if min(xs) < lo - overhang - 1e-3 or max(xs) > hi + (0.70 if spec['module'] != 'endcap' else 0.0) + 1e-3:
        die('%s: X envelope %.4f..%.4f exceeds the authored overhang' % (spec['file'], min(xs), max(xs)))
    return {
        'xMin': round(min(xs), 4), 'xMax': round(max(xs), 4),
        'yMin': round(min(ys), 4), 'yMax': round(max(ys), 4),
        'halfWidthM': round(max(abs(min(zs)), abs(max(zs))), 4),
        'bankYMin': round(min(bank_y), 4), 'bankYMax': round(max(bank_y), 4),
    }


def build(manifest, data):
    blob = pa.Blob()
    models, materials, sources = {}, {}, {}
    atlas = {Path(name).stem: data[name] for name in manifest['textures']}
    for module in MODULE_IDS:
        name = 'stone_hedge_' + module
        rel = 'glb/' + name + '.glb'
        e = manifest['models'][name]
        sources[rel] = e['sha256']
        prims, images = parse_kit_glb(rel, data[rel])
        if images != atlas:
            die(rel + ': GLB images differ from the shared atlases')
        if [p['node'] for p in prims] != ['Bank', 'Shrub']:
            die(rel + ': expected one Bank and one Shrub primitive')
        encoded = []
        for p in prims:
            if len(p['idx']) != 3 * e['triangles'][p['node']]:
                die(rel + ': triangle count mismatch')
            if p['colorFactor'] != [1, 1, 1]:
                die(rel + ': unexpected colour multiplier')
            shared = {k: p[k] for k in ('alpha', 'alphaCutoff', 'doubleSided', 'normalScale')}
            if materials.setdefault(p['texture'], shared) != shared:
                die(rel + ': inconsistent material')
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

        lo, hi = MODULE_SPAN[module]
        models[module + ':0'] = {
            'kind': 'hedgerow-bank', 'speciesId': None, 'variant': module, 'lod': 0,
            'source': rel, 'sourceSha256': e['sha256'],
            'reference': {
                'module': name, 'moduleLengthM': hi - lo, 'xExtentM': [lo, hi],
                'bankWidthM': e['bankBodyBaseWidthM'], 'bankHeightM': e['bankBodyHeightM'],
                'skirtDepthM': -e['skirtZM'], 'envelope': envelope_of({'module': module, 'file': rel}, prims),
            },
            'triangles': e['triangles']['Total'], 'primitives': encoded,
        }

    textures = {}
    for key, (filename, role) in TEXTURES.items():
        raw = data[filename]
        if filename.endswith('.jpg'):
            w, ht, ch = jpeg_info(raw)
            mime, mean = 'image/jpeg', None
        else:
            w, ht, ch, px = pa.png_decode(raw)
            mime, mean = 'image/png', pa.mean_hex(w, ht, ch, px)
        uri = 'data:%s;base64,%s' % (mime, base64.b64encode(raw).decode('ascii'))
        textures[key] = {'meta': {'width': w, 'height': ht, 'channels': ch,
                                  'colorSpace': 'linear' if role == 'normal' else 'srgb',
                                  'meanHex': mean, 'role': role, 'sha256': pa.sha256(raw), 'mime': mime}, 'uri': uri}

    meta = {
        'format': 'ccf-view25d-hedgebank/1',
        'source': {'workshop': WORKSHOP_NAME, 'manifestSha256': MANIFEST_SHA256, 'files': sources},
        'modules': list(MODULE_IDS), 'lods': [0], 'materials': materials,
        'views': blob.views, 'models': models,
    }
    return meta, bytes(blob.data), textures


def render_block(meta, blob_bytes, textures):
    lines = [
        BEGIN_MARK + ' (view25d/assets/pack-hedgebank.py; regenerate, never edit by hand) ==== //',
        '// Earth-and-Stone Pass 2: five single-tier modules, one shared bank colour/normal and shrub cutout set.',
        '// Vertex data: positions/uvs/COLOR_0 uint16 quantised against per-primitive min/max, normals int8, indices uint16.',
        '// Presentation-only countryside surround asset (stone bank + shrub layer); never simulated, picked or saved.',
        'const HEDGEBANK_PAYLOAD_META = ' + json.dumps(meta, separators=(',', ':'), sort_keys=True) + ';',
    ]
    b64 = base64.b64encode(blob_bytes).decode('ascii')
    lines.append('const HEDGEBANK_PAYLOAD_BLOB_BASE64 = [')
    for i in range(0, len(b64), 4096):
        lines.append("  '" + b64[i:i + 4096] + "',")
    lines.append("].join('');")
    lines.append('const HEDGEBANK_PAYLOAD_TEXTURES = {')
    for key in sorted(textures):
        t = textures[key]
        lines.append('  ' + json.dumps(key) + ': { meta: ' + json.dumps(t['meta'], separators=(',', ':'), sort_keys=True) + ', uri: [')
        for i in range(0, len(t['uri']), 4096):
            lines.append("    '" + t['uri'][i:i + 4096] + "',")
        lines.append("  ].join('') },")
    lines.append('};')
    lines.append(END_MARK)
    return '\n'.join(lines) + '\n'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--exports', '--workshop', type=Path, required=True)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    root = args.exports
    if not (root / MANIFEST_REL).is_file():
        root = root / 'exports'
    block = render_block(*build(*read_inputs(root))).encode('ascii')
    path = Path(HERE).parent / 'geometry.js'
    # Isolated Python (-I) excludes the script directory from sys.path.
    binary = runpy.run_path(os.path.join(os.path.dirname(__file__), 'binary_packs.py'))
    old = binary['read'](path).encode()
    if old.count(BEGIN_MARK.encode()) != 1 or old.count(END_MARK.encode()) != 1:
        die('expected a single HEDGEBANK block')
    start = old.index(BEGIN_MARK.encode())
    end = old.index(END_MARK.encode() + b'\n', start) + len(END_MARK) + 1
    if old[start:end] != block:
        if args.check:
            die('geometry.js HEDGEBANK payload differs')
        binary['generate'](path, (old[:start] + block + old[end:]).decode())
    print('PASS HEDGEBANK', len(block), 'bytes', pa.sha256(block))


if __name__ == '__main__':
    main()
