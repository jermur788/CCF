#!/usr/bin/env python3
"""Offline converter: owner-approved Hawthorn Pass 2 (Native-Hedgerow-Trees-20261206 workshop)
-> generated HEDGEROW payload block in view25d/geometry.js (task MULTI-2D-HEDGEROW-HAWTHORN-OAK-BEECH-V1).

Standard library only. Nothing here runs in the browser. Reuses the GLB / quantisation / de-duplication helpers of
pack-assets.py (imported by path, like pack-trees.py) and writes its OWN generated block immediately after the TREES
block (keeping all tree blocks together and leaving ASSET, GROUND, PINE, TREES, DEADWOOD and REGEN byte-identical,
with REGEN last as required by test-workshop-payload.mjs).

Inputs (each pinned by SHA-256; any mismatch stops the run; workshop folder opened read-only):
  - four shipped hedgerow GLBs: exports/glb/hawthorn_seed_0{1,2}_lod{1,2}.glb
    (seed_01 = single-stem gnarled form; seed_02 = multi-stem gnarled form; LOD1 for near hedgerows, LOD2 for far);
  - one shared 1k texture set embedded ONCE byte-for-byte (no re-encode):
    exports/textures/hawthorn_bark_albedo.jpg, hawthorn_bark_normal.jpg, hawthorn_foliage_albedo.png;
  - exports/asset-manifest.json (pinned and cross-checked for hashes, triangles, reference dimensions and trunk burial).

Deliberate choices (documented in assets/README.md and hedgerow-provenance.json):
  - Shipped LODs: LOD1 (~2,008-2,186 tris) for near hedgerow / woodland-edge trees and LOD2 (~688-700 tris) for far
    field hedges and valley copses. LOD0 (~6,962-7,646 tris) is omitted: hedgerow trees sit outside the managed stand
    at surround distances where LOD1 already shows full gnarled branching and leaf cards while saving ~450 KB of base64
    geometry and ~3.5x per-tree triangle/fill cost. Masters (~102k-105k tris) are stills-only.
  - Foliage normal map (hawthorn_foliage_normal.png, 511 KB) is not embedded, matching the existing pack-trees.py
    convention (lean bundle; vertex normals are kept).
  - Roughness / metallic / KHR_materials_specular are ignored: the 2.5D surround uses Lambert materials.
  - Exact ground contact: model origin is stem centre at ground level with the trunk base authored 0.05 m below Z = 0
    (glTF Y = -0.05 m). Runtime places instances at drawn ground height with zero lift, preserving the 5 cm burial.
  - Draw-call budget: each GLB baseColorFactor is folded into COLOR_0 tint and primitives of the same node and texture
    key are merged (<= 3 primitives/model: Trunk bark, Crown bark, Crown foliage).

Usage (Linux python3):
  python3 -I -B pack-hedgerow.py --workshop /media/jer/Videos/ZX20-Backup-20261207/data/CCF-Asset-Workshop/Native-Hedgerow-Trees-20261206
  python3 -I -B pack-hedgerow.py --workshop <root> --check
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

DEFAULT_WORKSHOP = '/media/jer/Videos/ZX20-Backup-20261207/data/CCF-Asset-Workshop/Native-Hedgerow-Trees-20261206'
MANIFEST_REL = 'asset-manifest.json'
MANIFEST_SHA256 = '56cfb5eefba68bef6dc7f665c36264a454a10e565b12d47b2797bb77aa07faf1'
ALLOWED_EXTENSIONS = {'KHR_materials_specular'}
BEGIN_MARK = '// ==== BEGIN GENERATED HEDGEROW PAYLOAD'
END_MARK = '// ==== END GENERATED HEDGEROW PAYLOAD ==== //'
TREES_END_MARK = '// ==== END GENERATED TREES PAYLOAD ==== //'

# Shipped Hawthorn Pass 2 GLBs (relative to exports/).
MODELS = (
    {
        'key': 'hawthorn:seed-01:1',
        'manifestKey': 'hawthorn_seed_01_lod1',
        'variant': 'seed-01',
        'form': 'single',
        'lod': 1,
        'file': 'glb/hawthorn_seed_01_lod1.glb',
        'sha256': '794b828428e7cabda9c3801021e592ec82fea0378f44d33e6818ddadf60d3529',
        'triangles': {'Trunk': 84, 'Crown': 1924, 'Total': 2008},
    },
    {
        'key': 'hawthorn:seed-01:2',
        'manifestKey': 'hawthorn_seed_01_lod2',
        'variant': 'seed-01',
        'form': 'single',
        'lod': 2,
        'file': 'glb/hawthorn_seed_01_lod2.glb',
        'sha256': 'd03dd661c146ff37df430226f31902389ec97e5c1b5882f2729d0b375ac96f0a',
        'triangles': {'Trunk': 50, 'Crown': 650, 'Total': 700},
    },
    {
        'key': 'hawthorn:seed-02:1',
        'manifestKey': 'hawthorn_seed_02_lod1',
        'variant': 'seed-02',
        'form': 'multi',
        'lod': 1,
        'file': 'glb/hawthorn_seed_02_lod1.glb',
        'sha256': '0ca8897935c8166243adf5cfe3f031e0a7b4fe3844260958bf73a35ba12862af',
        'triangles': {'Trunk': 228, 'Crown': 1958, 'Total': 2186},
    },
    {
        'key': 'hawthorn:seed-02:2',
        'manifestKey': 'hawthorn_seed_02_lod2',
        'variant': 'seed-02',
        'form': 'multi',
        'lod': 2,
        'file': 'glb/hawthorn_seed_02_lod2.glb',
        'sha256': 'bac703b6e835f18902f476c7a940b43e08a9a11b4c30418378ae4b019fa36a92',
        'triangles': {'Trunk': 120, 'Crown': 568, 'Total': 688},
    },
)

# Shared 1k texture set (relative to exports/). Foliage normal is intentionally not embedded (matches pack-trees.py).
TEXTURES = {
    'hawthorn-bark': {
        'file': 'textures/hawthorn_bark_albedo.jpg',
        'manifestKey': 'hawthorn_bark_albedo.jpg',
        'role': 'color',
        'glbImage': 'hawthorn_bark_albedo',
        'sha256': '82e08fa338206eb19cbead91a585f812c6d8c11cb726268c05b54a39222a7d79',
    },
    'hawthorn-bark-normal': {
        'file': 'textures/hawthorn_bark_normal.jpg',
        'manifestKey': 'hawthorn_bark_normal.jpg',
        'role': 'normal',
        'glbImage': 'hawthorn_bark_normal',
        'sha256': '9ae2beda354bf64005e87efa8c6b6a3b7945c8a48cd3754cd2caba0ed58f43b2',
    },
    'hawthorn-foliage': {
        'file': 'textures/hawthorn_foliage_albedo.png',
        'manifestKey': 'hawthorn_foliage_albedo.png',
        'role': 'cutout',
        'glbImage': 'hawthorn_foliage_albedo',
        'sha256': '1ce1664366b5d7a6be8d8c513ee6e198c7950ae804552af8a8316f076dae8327',
    },
}

FOLIAGE_NORMAL_IMAGE = 'hawthorn_foliage_normal'

# GLB material name -> (allowed nodes, texture key)
GLB_MATERIALS = {
    'M_HawthornBark': (('Trunk', 'Crown'), 'hawthorn-bark'),
    'M_HawthornFoliage': (('Crown',), 'hawthorn-foliage'),
}


def die(msg):
    sys.stderr.write('PACK-HEDGEROW FAIL: ' + msg + '\n')
    sys.exit(1)


def resolve_exports_dir(workshop_arg):
    p = os.path.abspath(workshop_arg)
    if os.path.isfile(os.path.join(p, MANIFEST_REL)):
        return p
    sub = os.path.join(p, 'exports')
    if os.path.isfile(os.path.join(sub, MANIFEST_REL)):
        return sub
    die('cannot find %s under %s (or its exports/ subfolder)' % (MANIFEST_REL, p))


def read_inputs(exports_dir):
    data = {}
    pinned = {MANIFEST_REL: MANIFEST_SHA256}
    for m in MODELS:
        pinned[m['file']] = m['sha256']
    for t in TEXTURES.values():
        pinned[t['file']] = t['sha256']
    for rel, want in sorted(pinned.items()):
        path = os.path.join(exports_dir, rel)
        if not os.path.isfile(path):
            die('missing input ' + rel)
        with open(path, 'rb') as f:
            raw = f.read()
        got = pa.sha256(raw)
        if got != want:
            die('sha256 mismatch for %s: %s (pinned %s)' % (rel, got, want))
        data[rel] = raw
    return data


def check_manifest(manifest):
    if manifest.get('speciesId') != 'hawthorn':
        die('manifest speciesId %r != hawthorn' % (manifest.get('speciesId'),))
    if 'OWNER APPROVED' not in str(manifest.get('status', '')):
        die('manifest status is not owner approved: %r' % (manifest.get('status'),))
    variants = manifest.get('seed_variants', {})
    if variants.get('hawthorn_seed_01', {}).get('form') != 'single' or variants.get('hawthorn_seed_02', {}).get('form') != 'multi':
        die('unexpected seed_variants forms in manifest')
    shared_tex = manifest.get('shared_textures', {})
    for key, t in TEXTURES.items():
        mt = shared_tex.get(t['manifestKey'])
        if not mt or mt.get('sha256') != t['sha256'] or mt.get('file') != t['file']:
            die('manifest shared_textures mismatch for %s' % key)
    assets = manifest.get('assets', {})
    for m in MODELS:
        e = assets.get(m['manifestKey'])
        if not e:
            die('manifest missing asset ' + m['manifestKey'])
        if e.get('file') != m['file'] or e.get('sha256') != m['sha256']:
            die('manifest file/sha256 mismatch for ' + m['manifestKey'])
        if e.get('triangles') != m['triangles']:
            die('manifest triangles mismatch for %s: %r != %r' % (m['manifestKey'], e.get('triangles'), m['triangles']))
        meas = e.get('measured', {})
        if meas.get('trunk_base_z_m') != -0.05:
            die('manifest trunk_base_z_m for %s is %r (expected -0.05)' % (m['manifestKey'], meas.get('trunk_base_z_m')))
    return assets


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


def parse_hawthorn_glb(rel, raw):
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
            if mat['name'] not in GLB_MATERIALS:
                die('%s: unexpected material %s' % (rel, mat['name']))
            allowed_nodes, tex_key = GLB_MATERIALS[mat['name']]
            if node['name'] not in allowed_nodes:
                die('%s: material %s on node %s (allowed %r)' % (rel, mat['name'], node['name'], allowed_nodes))
            if set(mat.get('extensions', {})) - ALLOWED_EXTENSIONS:
                die('%s: material %s has unsupported extensions' % (rel, mat['name']))
            pbr = mat.get('pbrMetallicRoughness', {})
            if image_of(pbr['baseColorTexture']) != TEXTURES[tex_key]['glbImage']:
                die('%s: material %s does not sample %s' % (rel, mat['name'], TEXTURES[tex_key]['glbImage']))
            normal_image = image_of(mat['normalTexture']) if 'normalTexture' in mat else None
            if tex_key == 'hawthorn-bark':
                if normal_image != TEXTURES['hawthorn-bark-normal']['glbImage']:
                    die('%s: bark material %s does not sample hawthorn bark normal map' % (rel, mat['name']))
            elif normal_image not in (None, FOLIAGE_NORMAL_IMAGE):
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
                'node': node['name'],
                'glbMaterial': mat['name'],
                'texture': tex_key,
                'alpha': mat.get('alphaMode', 'OPAQUE'),
                'alphaCutoff': round(mat['alphaCutoff'], 6) if 'alphaCutoff' in mat else None,
                'doubleSided': bool(mat.get('doubleSided', False)),
                'normalScale': round(mat['normalTexture'].get('scale', 1.0), 6) if tex_key == 'hawthorn-bark' else None,
                'colorFactor': [round(c, 6) for c in factor[:3]],
                'pos': pos, 'nrm': nrm, 'uv': uv, 'col': col, 'idx': idx,
            })
    return prims, images


def merge_primitives(rel, prims):
    """Folds each primitive's GLB baseColorFactor into COLOR_0 and merges same-node/same-texture primitives."""
    out = {}
    for p in prims:
        key = (p['node'], p['texture'])
        g = out.get(key)
        if g is None:
            g = out[key] = {
                'node': p['node'], 'texture': p['texture'], 'alpha': p['alpha'],
                'alphaCutoff': p['alphaCutoff'], 'doubleSided': p['doubleSided'],
                'normalScale': p['normalScale'], 'glbMaterials': [],
                'pos': [], 'nrm': [], 'uv': [], 'col': [], 'idx': [],
            }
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
    merged = list(out.values())
    if len(merged) > 3:
        die('%s: %d merged primitives exceeds <= 3 primitive budget' % (rel, len(merged)))
    return merged


def build(data):
    manifest = json.loads(data[MANIFEST_REL])
    manifest_assets = check_manifest(manifest)
    blob = pa.Blob()
    models = {}
    model_stats = []
    glb_images_match = {}
    materials = {}

    for spec in MODELS:
        rel = spec['file']
        prims, images = parse_hawthorn_glb(rel, data[rel])
        for key, t in TEXTURES.items():
            if pa.sha256(images.get(t['glbImage'], b'')) != t['sha256']:
                die('%s: embedded image %s is not byte-identical to %s' % (rel, t['glbImage'], t['file']))
            glb_images_match.setdefault(t['glbImage'], set()).add(rel)

        for p in prims:
            shared = {k: p[k] for k in ('alpha', 'alphaCutoff', 'doubleSided', 'normalScale')}
            entry = materials.setdefault(p['texture'], dict(shared, glbMaterials=[]))
            if {k: entry[k] for k in shared} != shared:
                die('%s: material parameters for %s differ across files' % (rel, p['texture']))
            if p['glbMaterial'] not in entry['glbMaterials']:
                entry['glbMaterials'].append(p['glbMaterial'])

        tri = {
            'Trunk': sum(len(p['idx']) for p in prims if p['node'] == 'Trunk') // 3,
            'Crown': sum(len(p['idx']) for p in prims if p['node'] == 'Crown') // 3,
        }
        tri['Total'] = tri['Trunk'] + tri['Crown']
        if tri != spec['triangles']:
            die('%s triangles %r != pinned %r' % (rel, tri, spec['triangles']))

        crown_y = [y for p in prims if p['node'] == 'Crown' for y in p['pos'][1::3]]
        trunk_y = [y for p in prims if p['node'] == 'Trunk' for y in p['pos'][1::3]]
        crown_r = max(math.hypot(p['pos'][i], p['pos'][i + 2]) for p in prims if p['node'] == 'Crown' for i in range(0, len(p['pos']), 3))
        if not (5.8 <= max(crown_y) <= 6.8 and -0.06 <= min(trunk_y) <= -0.04):
            die('%s envelope out of range: crown y max %.4f trunk y min %.4f' % (rel, max(crown_y), min(trunk_y)))

        merged = merge_primitives(rel, prims)
        encoded = []
        for p in merged:
            vc = len(p['pos']) // 3
            qpos, plo, phi = pa.quantise(p['pos'], 3)
            quv, ulo, uhi = pa.quantise(p['uv'], 2)
            qcol, clo, chi = pa.quantise(p['col'], 3)
            encoded.append({
                'node': p['node'],
                'texture': p['texture'],
                'material': p['texture'],
                'alpha': p['alpha'],
                'alphaCutoff': p['alphaCutoff'],
                'doubleSided': p['doubleSided'],
                'normalScale': p['normalScale'],
                'vertexCount': vc,
                'indexCount': len(p['idx']),
                'position': blob.add('u16', qpos), 'positionMin': plo, 'positionMax': phi,
                'normal': blob.add('i8', pa.pack_normals(p['nrm'])),
                'uv': blob.add('u16', quv), 'uvMin': ulo, 'uvMax': uhi,
                'color': blob.add('u16', qcol), 'colorMin': clo, 'colorMax': chi,
                'index': blob.add('u16', pa.pack_indices(p['idx'], vc)),
            })

        meas = manifest_assets[spec['manifestKey']]['measured']
        ref = {
            'heightM': meas['height_m'],
            'dbhM': meas['dbh_m'],
            'crownRadiusM': meas['visible_crown_radius_p95_m'],
            'crownWidthM': meas['crown_width_m'],
            'trunkBaseZM': meas['trunk_base_z_m'],
        }
        env = {
            'crownYMin': round(min(crown_y), 4),
            'crownYMax': round(max(crown_y), 4),
            'crownGeometryMaxRadius': round(crown_r, 4),
            'trunkYMin': round(min(trunk_y), 4),
        }
        models[spec['key']] = {
            'kind': 'hedgerow-tree',
            'speciesId': 'hawthorn',
            'variant': spec['variant'],
            'form': spec['form'],
            'lod': spec['lod'],
            'source': rel,
            'sourceSha256': spec['sha256'],
            'reference': ref,
            'triangles': tri['Total'],
            'primitives': encoded,
        }
        model_stats.append({
            'key': spec['key'],
            'variant': spec['variant'],
            'form': spec['form'],
            'lod': spec['lod'],
            'source': rel,
            'sha256': spec['sha256'],
            'glbBytes': len(data[rel]),
            'triangles': tri,
            'vertices': sum(len(p['pos']) // 3 for p in prims),
            'primitives': ['%s/%s->%s' % (p['node'], '+'.join(p['glbMaterials']), p['texture']) for p in merged],
            'reference': ref,
            'measuredEnvelopeM': env,
        })

    textures = {}
    tex_stats = []
    for key, t in sorted(TEXTURES.items()):
        raw = data[t['file']]
        if t['file'].endswith('.jpg'):
            w, ht, ch = jpeg_info(raw)
            mime, mean = 'image/jpeg', None
        else:
            png_info(raw)
            w, ht, ch, px = pa.png_decode(raw)
            mime, mean = 'image/png', pa.mean_hex(w, ht, ch, px)
        uri = 'data:%s;base64,%s' % (mime, base64.b64encode(raw).decode('ascii'))
        meta_tex = {
            'width': w, 'height': ht, 'channels': ch,
            'colorSpace': 'linear' if t['role'] == 'normal' else 'srgb',
            'meanHex': mean, 'role': t['role'], 'sha256': t['sha256'], 'mime': mime,
        }
        textures[key] = {'meta': meta_tex, 'uri': uri}
        tex_stats.append({
            'key': key,
            'file': t['file'],
            'sha256': t['sha256'],
            'bytes': len(raw),
            'base64Bytes': len(uri),
            'size': '%dx%d' % (w, ht),
            'channels': ch,
            'role': t['role'],
            'mime': mime,
            'glbImage': t['glbImage'],
            'embeddedCopies': 1,
            'byteIdenticalToGlbImageIn': len(glb_images_match.get(t['glbImage'], ())),
        })

    meta = {
        'format': 'ccf-view25d-hedgerow/1',
        'source': {
            'workshop': 'Native-Hedgerow-Trees-20261206',
            'manifestSha256': MANIFEST_SHA256,
            'files': {m['file']: m['sha256'] for m in MODELS},
        },
        'species': ['hawthorn'],
        'variants': ['seed-01', 'seed-02'],
        'lods': [1, 2],
        'materials': {k: v for k, v in sorted(materials.items())},
        'views': blob.views,
        'models': models,
    }
    stats = {
        'models': model_stats,
        'textures': tex_stats,
        'blobBytes': len(blob.data),
        'dedupHits': blob.dedup_hits,
        'dedupBytesSaved': blob.dedup_bytes,
    }
    return meta, bytes(blob.data), textures, stats, manifest


def render_block(meta, blob_bytes, textures):
    lines = [
        BEGIN_MARK + ' (view25d/assets/pack-hedgerow.py; regenerate, never edit by hand) ==== //',
        '// Offline conversion of owner-approved Hawthorn Pass 2 (Native-Hedgerow-Trees-20261206: seed_01 single form +',
        '// seed_02 multi form at LOD1 + LOD2, one shared 1k texture set: bark albedo + bark normal + foliage cutout).',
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


def splice(text, block):
    start = text.find(BEGIN_MARK)
    if start < 0:
        # First run: insert right after the TREES block (all tree blocks stay together; DEADWOOD and REGEN keep their
        # frozen positions with REGEN last as asserted by test-workshop-payload.mjs).
        at = text.find(TREES_END_MARK)
        if at < 0:
            die('no TREES block in geometry.js')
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
    ap.add_argument('--workshop', '--exports', dest='workshop', default=DEFAULT_WORKSHOP,
                    help='Native-Hedgerow-Trees workshop root or exports/ folder (read-only)')
    ap.add_argument('--geometry', default=os.path.join(HERE, '..', 'geometry.js'))
    ap.add_argument('--check', action='store_true',
                    help='verify geometry.js and hedgerow-provenance.json are reproducible; write nothing')
    args = ap.parse_args()

    exports_dir = resolve_exports_dir(args.workshop)
    data = read_inputs(exports_dir)
    meta, blob_bytes, textures, stats, manifest = build(data)
    block = render_block(meta, blob_bytes, textures)
    geometry_path = os.path.normpath(args.geometry)
    with open(geometry_path, 'rb') as f:
        old = f.read().decode('utf-8')
    new = splice(old, block)
    if '\r' in new or new.startswith('\ufeff'):
        die('CR/BOM in output')

    glb_bytes = sum(m['glbBytes'] for m in stats['models'])
    tex_bytes = sum(t['bytes'] for t in stats['textures'])
    naive_tex = sum(t['bytes'] * t['byteIdenticalToGlbImageIn'] for t in stats['textures'])
    provenance = {
        'generator': 'view25d/assets/pack-hedgerow.py (+ pack-assets.py helpers)',
        'python': sys.version.split()[0],
        'zlib': zlib.ZLIB_VERSION,
        'manifestAtGeneration': {
            'sha256': pa.sha256(data[MANIFEST_REL]),
            'status': manifest.get('status'),
        },
        'command': 'python3 -I -B Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-hedgerow.py --workshop <Native-Hedgerow-Trees-20261206>',
        'source': {
            'workshop': 'Native-Hedgerow-Trees-20261206 (owner asset workshop; Hawthorn Pass 2 OWNER APPROVED + LOCKED 2026-12-08; read-only input)',
            'workshopPath': DEFAULT_WORKSHOP,
            'manifestSha256': MANIFEST_SHA256,
            'glbSha256': {m['file']: m['sha256'] for m in MODELS},
            'textureSha256': {t['file']: t['sha256'] for t in sorted(TEXTURES.values(), key=lambda x: x['file'])},
            'groundContactNote': 'Origin (0, 0, 0) = stem centre at ground level; trunk base continues 0.05 m below Z = 0 (glTF Y = -0.05 m). Placed at drawn ground height with zero lift.',
            'licenceNote': 'Workshop reports/PROVENANCE-AND-LICENCES.md: geometry and foliage spray atlas original (procedural, Blender); bark from Poly Haven CC0 bark_willow_02, regraded. Publication/licensing acceptance is a separate owner gate.',
        },
        'lodPolicy': {
            'shipped': ['lod1 (near hedgerow / woodland-edge trees)', 'lod2 (far field hedges and valley copses)'],
            'omittedLod0Reason': 'Hawthorn hedgerow trees sit outside the managed stand at surround distances where LOD1 (2,008-2,186 tris) already displays gnarled limbs and dense foliage cards; omitting LOD0 (6,962-7,646 tris) avoids ~450 KB of extra base64 geometry and ~3.5x per-tree triangle/fill cost.',
        },
        'output': {
            'file': 'Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js (generated HEDGEROW block only)',
            'blockPlacement': 'immediately after TREES block and before DEADWOOD block (REGEN stays last)',
            'generatedBlockBytes': len(block.encode('utf-8')),
            'generatedBlockSha256': pa.sha256(block.encode('utf-8')),
            'binaryBlobBytes': stats['blobBytes'],
            'binaryBlobBase64Bytes': len(base64.b64encode(blob_bytes)),
            'embeddedTextureBytes': tex_bytes,
            'embeddedTextureBase64Bytes': sum(t['base64Bytes'] for t in stats['textures']),
            'sourceGlbBytes': glb_bytes,
            'textureDedup': {
                'textureFilesEmbedded': len(stats['textures']),
                'glbImageReferences': sum(t['byteIdenticalToGlbImageIn'] for t in stats['textures']),
                'bytesIfEmbeddedPerGlb': naive_tex,
                'bytesEmbedded': tex_bytes,
                'bytesSaved': naive_tex - tex_bytes,
            },
            'geometryDedupHits': stats['dedupHits'],
            'geometryDedupBytesSaved': stats['dedupBytesSaved'],
        },
        'materialMapping': {
            'bark': 'one shared MeshLambertMaterial for hawthorn trunk + crown branches: map=hawthorn-bark (1k sRGB JPEG), normalMap=hawthorn-bark-normal (1k OpenGL linear JPEG, normalScale 1.5), vertexColors (COLOR_0 tint), surround mist fade',
            'foliage': 'one shared MeshLambertMaterial for hawthorn leaf cards: map=hawthorn-foliage (1k sRGB PNG cutout, alphaTest 0.45 = GLB MASK cutoff), DoubleSide, vertexColors (COLOR_0 tint), surround mist fade; no foliage normal map',
            'oakAndBeech': 'reuses the existing realistic sessile-oak and European-beech geometries and 1k texture sets already packed in the TREES block (zero texture duplication)',
            'ignored': 'roughness/metallic factors, KHR_materials_specular and hawthorn_foliage_normal.png (matches pack-trees.py)',
        },
        'embeddedModels': stats['models'],
        'embeddedTextures': stats['textures'],
        'notEmbedded': {
            'masters': 'hawthorn_seed_0{1,2}_master.glb (~102k-105k tris) are offline stills only.',
            'lod0': 'hawthorn_seed_0{1,2}_lod0.glb (~7.0k-7.6k tris) omitted: surround hedgerows sit outside the stand where LOD1 is already crisp and far leaner.',
            'foliage-normal-map': 'textures/hawthorn_foliage_normal.png (511,108 bytes) not embedded, matching the existing TREES block convention.',
        },
    }
    prov_path = os.path.join(HERE, 'hedgerow-provenance.json')
    prov_text = json.dumps(provenance, indent=2, sort_keys=True) + '\n'
    if args.check:
        ok = new == old
        prov_ok = False
        if os.path.exists(prov_path):
            with open(prov_path, 'rb') as f:
                committed = json.loads(f.read().decode('utf-8'))
            ignored = ('python', 'zlib', 'manifestAtGeneration')
            prov_ok = all(committed.get(k) == provenance[k] for k in provenance if k not in ignored)
        print('CHECK geometry.js generated HEDGEROW block reproducible: %s' % ('PASS' if ok else 'FAIL'))
        print('CHECK hedgerow-provenance.json matches (python/zlib/manifestAtGeneration ignored): %s' % ('PASS' if prov_ok else 'FAIL'))
        print('generated block sha256 %s (%d bytes)' % (provenance['output']['generatedBlockSha256'], provenance['output']['generatedBlockBytes']))
        sys.exit(0 if (ok and prov_ok) else 1)

    with open(geometry_path, 'wb') as f:
        f.write(new.encode('utf-8'))
    with open(prov_path, 'wb') as f:
        f.write(prov_text.encode('utf-8'))
    print('inputs verified: %d GLB + %d textures + manifest (sha256 pinned)' % (len(MODELS), len(TEXTURES)))
    for m in stats['models']:
        print('model %-22s %-34s tris %5d (trunk %3d) env %s' % (
            m['key'], m['source'], m['triangles']['Total'], m['triangles']['Trunk'], json.dumps(m['measuredEnvelopeM'])))
    for t in stats['textures']:
        print('texture %-22s %s %7d bytes (base64 %7d) %s, verified in %d GLBs, embedded once' % (
            t['key'], t['size'], t['bytes'], t['base64Bytes'], t['mime'], t['byteIdenticalToGlbImageIn']))
    print('blob %d bytes (dedup saved %d over %d views); generated block %d bytes sha256 %s' % (
        stats['blobBytes'], stats['dedupBytesSaved'], stats['dedupHits'],
        provenance['output']['generatedBlockBytes'], provenance['output']['generatedBlockSha256']))


if __name__ == '__main__':
    main()
