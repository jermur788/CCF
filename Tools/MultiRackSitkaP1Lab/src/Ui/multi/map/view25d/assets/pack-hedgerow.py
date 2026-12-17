#!/usr/bin/env python3
"""Pack the pinned seasonal Spring exports into only the HEDGEROW block.

Run with --workshop <seasonal directory or its exports directory> [--check].
The original Pass 2 provenance file is historical and is never rewritten.
"""
import argparse
import base64
import importlib.util
import json
import math
import os
import runpy
from pathlib import Path
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True  # importing pack-assets.py must not leave __pycache__ in the repository
_spec = importlib.util.spec_from_file_location('ccf_pack_assets', os.path.join(HERE, 'pack-assets.py'))
pa = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pa)


MANIFEST_SHA256 = '47f43e033faef520f614262ca215208989ab99de48b615c6951e3be174cb0faa'
BEGIN_MARK = '// ==== BEGIN GENERATED HEDGEROW PAYLOAD'
END_MARK = '// ==== END GENERATED HEDGEROW PAYLOAD ==== //'
VARIANTS = ('a', 'b', 'gnarled_c')
TEXTURES = {'hawthorn-bark': 'textures/hawthorn_bark.png', 'hawthorn-foliage': 'textures/hawthorn_spring.png'}


def verified(root, name, digest):
    raw = (root / name).read_bytes()
    if pa.sha256(raw) != digest:
        sys.exit('Workshop SHA-256 mismatch for ' + name)
    return raw


def encode_part(doc, data, blob, node, key):
    part, = doc['meshes'][node['mesh']]['primitives']
    mat = doc['materials'][part['material']]
    tex = mat['pbrMetallicRoughness']['baseColorTexture']['index']
    image = doc['images'][doc['textures'][tex]['source']]
    leaf = node['name'] == 'Crown'
    if (image['uri'] != TEXTURES[key] or part.get('mode', 4) != 4 or
            mat.get('alphaMode', 'OPAQUE') != ('MASK' if leaf else 'OPAQUE') or
            mat.get('doubleSided', False) != leaf or (leaf and mat['alphaCutoff'] != 0.45)):
        sys.exit('Unexpected Spring material or topology for ' + key)

    def attribute(name, components):
        values, size = pa.read_accessor(doc, data, part['attributes'][name])
        if size != components:
            sys.exit('Unexpected attribute size for ' + name)
        return values

    pos = attribute('POSITION', 3)
    vc = len(pos) // 3
    qpos, plo, phi = pa.quantise(pos, 3)
    quv, ulo, uhi = pa.quantise(attribute('TEXCOORD_0', 2), 2)
    qcol, clo, chi = pa.quantise(attribute('COLOR_0', 3), 3)
    idx, _ = pa.read_accessor(doc, data, part['indices'])
    return {
        'node': node['name'], 'texture': key, 'material': key,
        'alpha': mat.get('alphaMode', 'OPAQUE'), 'alphaCutoff': mat.get('alphaCutoff'),
        'doubleSided': leaf, 'vertexCount': vc, 'indexCount': len(idx),
        'position': blob.add('u16', qpos), 'positionMin': plo, 'positionMax': phi,
        'normal': blob.add('i8', pa.pack_normals(attribute('NORMAL', 3))),
        'uv': blob.add('u16', quv), 'uvMin': ulo, 'uvMax': uhi,
        'color': blob.add('u16', qcol), 'colorMin': clo, 'colorMax': chi,
        'index': blob.add('u16', pa.pack_indices(idx, vc)),
    }, pos


def pack(root):
    manifest = json.loads(verified(root, 'asset-manifest.json', MANIFEST_SHA256))
    files = {m['file']: m for m in manifest['models'] if m['season'] == 'spring'}
    pins = {t['uri']: t['sha256'] for t in manifest['sharedTextures']}
    textures = {}
    for key, name in TEXTURES.items():
        raw = verified(root, name, pins[name])
        w, h, ch, pixels = pa.png_decode(raw)
        meta = {'width': w, 'height': h, 'channels': ch, 'colorSpace': 'srgb', 'role': 'color',
                'meanHex': pa.mean_hex(w, h, ch, pixels), 'sha256': pins[name], 'mime': 'image/png'}
        textures[key] = {'meta': meta, 'uri': 'data:image/png;base64,' + base64.b64encode(raw).decode('ascii')}

    blob = pa.Blob()
    models = {}
    for variant in VARIANTS:
        name = 'hawthorn_hedgerow_' + variant + '_spring.glb'
        source = files[name]
        doc, data = pa.parse_glb(verified(root, name, source['sha256']))
        if doc['nodes'] != [{'name': 'Trunk', 'mesh': 0}, {'name': 'Crown', 'mesh': 1}]:
            sys.exit('Expected identity Trunk and Crown in ' + name)
        (trunk, stem), (crown, foliage) = [encode_part(doc, data, blob, node, key)
                                           for node, key in zip(doc['nodes'], TEXTURES)]
        triangles = (trunk['indexCount'] + crown['indexCount']) // 3
        height = round(max(foliage[1::3]), 3)
        if min(stem[1::3]) != 0 or height != source['heightM'] or triangles != source['triangles']:
            sys.exit('Unexpected dimensions or triangles in ' + name)
        radii = sorted(math.hypot(x, z) for x, z in zip(foliage[0::3], foliage[2::3]))
        radius = radii[int(len(radii) * 0.95)]
        ref = {'heightM': height, 'crownRadiusM': round(radius, 4), 'crownWidthM': round(2 * radius, 3),
               'trunkBaseZM': 0, 'crownEnvelopeM': math.ceil(radii[-1] * 100) / 100}
        models['hawthorn:' + variant + ':0'] = {
            'kind': 'hedgerow-tree', 'speciesId': 'hawthorn', 'variant': variant, 'lod': 0,
            'source': name, 'sourceSha256': source['sha256'], 'reference': ref,
            'triangles': triangles, 'primitives': [trunk, crown],
        }
        print(name, triangles, ref)
    meta = {
        'format': 'ccf-view25d-hedgerow/1',
        'source': {'workshop': 'Hawthorn-Hedgerow-Upgrade-20261216/seasonal', 'manifestSha256': MANIFEST_SHA256,
                   'files': {name: m['sha256'] for name, m in files.items()}},
        'species': ['hawthorn'], 'variants': VARIANTS, 'lods': [0], 'views': blob.views, 'models': models,
    }
    return render_block(meta, bytes(blob.data), textures)


def render_block(meta, blob_bytes, textures):
    lines = [
        BEGIN_MARK + ' (view25d/assets/pack-hedgerow.py; regenerate, never edit by hand) ==== //',
        '// Spring blossom Hawthorn A, B and gnarled C. One interactive tier and two shared 1k textures.',
        '// Vertex data: positions/uvs/COLOR_0 uint16 quantised against per-primitive min/max, normals int8, indices uint16.',
        '// Presentation-only countryside surround asset; never enters ASSET_SPECIES or stand simulation.',
        'const HEDGEROW_PAYLOAD_META = ' + json.dumps(meta, separators=(',', ':'), sort_keys=True) + ';',
    ]
    b64 = base64.b64encode(blob_bytes).decode('ascii')
    lines.append('const HEDGEROW_PAYLOAD_BLOB_BASE64 = [')
    for i in range(0, len(b64), 4096):
        lines.append("  '" + b64[i:i + 4096] + "',")
    lines.append("].join('');")
    lines.append('const HEDGEROW_PAYLOAD_TEXTURES = {')
    for key in sorted(textures):
        t = textures[key]
        head = '  ' + json.dumps(key) + ': { meta: ' + json.dumps(t['meta'], separators=(',', ':'), sort_keys=True)
        lines.append(head + ', uri: [')
        for i in range(0, len(t['uri']), 4096):
            lines.append("    '" + t['uri'][i:i + 4096] + "',")
        lines.append("  ].join('') },")
    lines.append('};')
    lines.append(END_MARK)
    return '\n'.join(lines) + '\n'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--workshop', type=Path, required=True)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    root = args.workshop
    block = pack(root / 'exports' if (root / 'exports').is_dir() else root).encode()
    path = Path(HERE).parent / 'geometry.js'
    # Isolated Python (-I) excludes the script directory from sys.path.
    binary = runpy.run_path(os.path.join(os.path.dirname(__file__), 'binary_packs.py'))
    old = binary['read'](path).encode()
    if old.count(BEGIN_MARK.encode()) != 1 or old.count(END_MARK.encode()) != 1:
        sys.exit('Expected exactly one HEDGEROW payload')
    start = old.index(BEGIN_MARK.encode())
    end = old.index(b'\n', old.index(END_MARK.encode(), start)) + 1
    print('HEDGEROW', len(block), pa.sha256(block))
    if block != old[start:end]:
        if args.check:
            sys.exit('Stale HEDGEROW payload')
        binary['generate'](path, (old[:start] + block + old[end:]).decode())
    print('PASS')


if __name__ == '__main__':
    main()
