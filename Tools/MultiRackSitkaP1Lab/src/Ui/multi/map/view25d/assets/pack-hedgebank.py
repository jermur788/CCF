#!/usr/bin/env python3
"""Offline converter: owner-approved Hedgerow Foundation kit (Hedgerow-Foundation-20261209 workshop, OWNER APPROVED and
LOCKED 2026-12-09) -> generated HEDGEBANK payload block in view25d/geometry.js (task MULTI-2D-HEDGEROW-FOUNDATION-V1).

Standard library only. Nothing here runs in the browser. Reuses the GLB / quantisation / de-duplication helpers of
pack-assets.py (imported by path, like pack-hedgerow.py) and writes its OWN generated block immediately after the HEDGEROW
block and before DEADWOOD, so ASSET, GROUND, PINE, TREES, SITKA3, HEDGEROW, DEADWOOD and REGEN stay byte-identical and
REGEN stays last (test-workshop-payload.mjs).

Inputs (each pinned by SHA-256; any mismatch stops the run; the workshop folder is only read):
  - the 15 interactive GLBs exports/glb/hedge_base_{full_a,full_b,field_low,gappy,endcap}_lod{0,1,2}.glb, each with two
    root nodes: Bank (sod bank + 10 cm buried skirt, M_HedgeBank) and Shrub (stems / stakes on M_HedgeBank + leaf, bramble,
    ivy, grass and fern cards on M_HedgeFoliage);
  - one shared 1k texture set embedded ONCE byte-for-byte (no re-encode): exports/textures/hedgerow_bank_albedo.jpg,
    hedgerow_bank_normal.jpg and hedgerow_foliage_albedo.png. Every GLB's embedded images are checked byte-identical to the
    standalone files (hedgerow_foliage_normal.png too, although it is not embedded);
  - exports/asset-manifest.json (pinned; cross-checked for status, hashes, triangle counts, module lengths and X extents).

Deliberate choices (documented in assets/README.md and hedgebank-provenance.json):
  - Masters (hedge_base_*_master.glb) are offline stills only and are never embedded.
  - The foliage normal map (763 KB) is not embedded, matching the TREES and HEDGEROW convention (vertex normals kept). The
    bank normal map IS embedded: the sod relief is what the bank shows at close range.
  - Roughness / metallic factors and KHR_materials_specular are ignored: the 2.5D surround uses Lambert materials.
  - COLOR_0 (the rim-to-core shading tint) is kept (uint16 quantised); each GLB baseColorFactor is folded into it.
  - Primitives of the same node and texture are merged (<= 3 per model: Bank/bank, Shrub/bank (stems), Shrub/foliage).

Usage (Linux python3):
  python3 -I -B pack-hedgebank.py --workshop <CCF-Asset-Workshop>/Hedgerow-Foundation-20261209
  python3 -I -B pack-hedgebank.py --workshop <root> --check   # proves geometry.js and hedgebank-provenance.json reproduce
"""
import argparse
import base64
import importlib.util
import json
import os
import struct
import sys
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True  # importing pack-assets.py must not leave __pycache__ in the repository
_spec = importlib.util.spec_from_file_location('ccf_pack_assets', os.path.join(HERE, 'pack-assets.py'))
pa = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pa)

WORKSHOP_NAME = 'Hedgerow-Foundation-20261209'
MANIFEST_REL = 'asset-manifest.json'
MANIFEST_SHA256 = '761bc94526197d306137e7676b8ceefa22edf6c81dfb61701d69af7eaba949ba'
ALLOWED_EXTENSIONS = {'KHR_materials_specular'}
BEGIN_MARK = '// ==== BEGIN GENERATED HEDGEBANK PAYLOAD'
END_MARK = '// ==== END GENERATED HEDGEBANK PAYLOAD ==== //'
HEDGEROW_END_MARK = '// ==== END GENERATED HEDGEROW PAYLOAD ==== //'
DEADWOOD_BEGIN_MARK = '// ==== BEGIN GENERATED DEADWOOD PAYLOAD'

# module id, LOD, GLB sha256, Bank triangles, Shrub triangles (values from the locked exports/asset-manifest.json).
PIN_TABLE = (
    ('full_a', 0, '788ebad8addfbdada8cdd407f51e7b09c7bea43842a6867f0bfb0c2c1ecbf372', 720, 3054),
    ('full_a', 1, '5dd94e4508867cbdaeb249bc2013c852df9346fb7f52404295a84f9a5033705a', 200, 1222),
    ('full_a', 2, 'f3268aaaa7c961e9ef8db8453f31eaf9e0b74869501dc7ea0f993b73df9feef7', 84, 392),
    ('full_b', 0, 'e838ff4f9cdb1539d5cbe2b8a3b29de4e6a837dcabc0742bfce5147925f27c3a', 720, 2868),
    ('full_b', 1, 'e7171433a50f1b953da2d515bc5182c391fa4ff0eabb7f0944ceabbcc889ed68', 200, 1218),
    ('full_b', 2, 'bc3d88b8992a2c183da771ac089f71902467089b85d5be848eac0248c69aa3a2', 84, 426),
    ('field_low', 0, 'fbbc97eed43c32852850ff8eaa0ce435aaa2098d3162745b59f042cd1651f198', 720, 3098),
    ('field_low', 1, '52924822446f8ab6f6cb18e3c9420816731e8a24260919f6279f875ebbfd4427', 200, 1020),
    ('field_low', 2, 'fc809271e8296b1bc2fb8bf066887d89a12d369277ffc24036750a0c9e0ed386', 84, 446),
    ('gappy', 0, '8a52103a8ef779cde174287b5c75f8f78e69534c8eb8c7724c64685b899c7b0f', 720, 2896),
    ('gappy', 1, 'a7bbc3f6339ca911a7c813ad7553a2c248bf60270e8561739f7342d6d3b98f59', 200, 1256),
    ('gappy', 2, '0d05e9dd7cf0512bbdc3acad73f1245a303f22b9cd094ee4b010fe9430c52fab', 84, 562),
    ('endcap', 0, 'f9419081d381127a1eeba4e96df91916b3f8b23d67a2f96587d60f0b6227abd3', 324, 1594),
    ('endcap', 1, '8157b68e1de390d8a632f4679ed11e2c401a008080588cd82a6f7e2ef945a2f1', 100, 620),
    ('endcap', 2, 'df0fa1f78cdacad2e6c4a05464c41bfdcb1db6a1de786288a4fb9753831c2d58', 48, 218),
)
MODULE_IDS = ('full_a', 'full_b', 'field_low', 'gappy', 'endcap')
LODS = (0, 1, 2)
# Authored module span along +X (manifest module_length_m / x_extent_m). Shrub cards may overhang a 6 m module end by up to
# 0.30 m; the end-cap's cards reach only back into its neighbour (X >= -0.25), never past the nose.
MODULE_SPAN = {'full_a': (-3.0, 3.0), 'full_b': (-3.0, 3.0), 'field_low': (-3.0, 3.0), 'gappy': (-3.0, 3.0), 'endcap': (0.0, 2.5)}

MODELS = tuple({
    'key': '%s:%d' % (mod, lod),
    'module': mod,
    'lod': lod,
    'manifestKey': 'hedge_base_%s_lod%d' % (mod, lod),
    'file': 'glb/hedge_base_%s_lod%d.glb' % (mod, lod),
    'sha256': sha,
    'triangles': {'Bank': bank, 'Shrub': shrub, 'Total': bank + shrub},
} for mod, lod, sha, bank, shrub in PIN_TABLE)

TEXTURES = {
    'hedgebank-bank': {
        'file': 'textures/hedgerow_bank_albedo.jpg',
        'manifestKey': 'hedgerow_bank_albedo.jpg',
        'role': 'color',
        'glbImage': 'hedgerow_bank_albedo',
        'sha256': '3af0665d0568d4efeffecb3d303619ff6aec690a2fa61f6dfa5b541540e6b189',
    },
    'hedgebank-bank-normal': {
        'file': 'textures/hedgerow_bank_normal.jpg',
        'manifestKey': 'hedgerow_bank_normal.jpg',
        'role': 'normal',
        'glbImage': 'hedgerow_bank_normal',
        'sha256': '8066028047a06ecad93fee632adee07863d2eeb74a886e4be5a324a89b1afd2f',
    },
    'hedgebank-foliage': {
        'file': 'textures/hedgerow_foliage_albedo.png',
        'manifestKey': 'hedgerow_foliage_albedo.png',
        'role': 'cutout',
        'glbImage': 'hedgerow_foliage_albedo',
        'sha256': '845a65fb286d73714ae0e28f86f34e4c66aea2024b81d1dee18a0db99df6908e',
    },
}
# Checked byte-identical in every GLB, but not embedded (TREES / HEDGEROW convention: vertex normals on leaf cards).
FOLIAGE_NORMAL = {
    'file': 'textures/hedgerow_foliage_normal.png',
    'manifestKey': 'hedgerow_foliage_normal.png',
    'glbImage': 'hedgerow_foliage_normal',
    'sha256': '4e109cc056efbadd2336d52320a877b16eec1fafb085c9e32fda6ffab570f831',
}

# GLB material name -> (allowed nodes, texture key, expected normal image, expected alpha mode / cutoff / double-sided)
GLB_MATERIALS = {
    'M_HedgeBank': (('Bank', 'Shrub'), 'hedgebank-bank', 'hedgerow_bank_normal', ('OPAQUE', None, False)),
    'M_HedgeFoliage': (('Shrub',), 'hedgebank-foliage', 'hedgerow_foliage_normal', ('MASK', 0.45, True)),
}


def die(msg):
    sys.stderr.write('PACK-HEDGEBANK FAIL: ' + msg + '\n')
    sys.exit(1)


def resolve_exports_dir(workshop_arg):
    p = os.path.abspath(workshop_arg)
    for cand in (p, os.path.join(p, 'exports')):
        if os.path.isfile(os.path.join(cand, MANIFEST_REL)):
            return cand
    die('cannot find %s under the --workshop folder (or its exports/ subfolder)' % MANIFEST_REL)


def read_inputs(exports_dir):
    data = {}
    pinned = {MANIFEST_REL: MANIFEST_SHA256, FOLIAGE_NORMAL['file']: FOLIAGE_NORMAL['sha256']}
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
    if 'owner approved' not in str(manifest.get('status', '')).lower():
        die('manifest status is not owner approved: %r' % (manifest.get('status'),))
    if list(manifest.get('modules', {}).keys()) != ['hedge_base_' + m for m in MODULE_IDS]:
        die('manifest modules %r' % (list(manifest.get('modules', {}).keys()),))
    shared = manifest.get('shared_textures', {})
    for t in list(TEXTURES.values()) + [FOLIAGE_NORMAL]:
        mt = shared.get(t['manifestKey'])
        if not mt or mt.get('sha256') != t['sha256'] or mt.get('file') != t['file']:
            die('manifest shared_textures mismatch for %s' % t['manifestKey'])
    assets = manifest.get('assets', {})
    for m in MODELS:
        e = assets.get(m['manifestKey'])
        if not e:
            die('manifest missing asset ' + m['manifestKey'])
        if e.get('file') != m['file'] or e.get('sha256') != m['sha256']:
            die('manifest file/sha256 mismatch for ' + m['manifestKey'])
        if e.get('triangles') != m['triangles']:
            die('manifest triangles mismatch for %s: %r != %r' % (m['manifestKey'], e.get('triangles'), m['triangles']))
        span = MODULE_SPAN[m['module']]
        if [round(v, 4) for v in e.get('x_extent_m', [])] != [span[0], span[1]] or abs(e.get('module_length_m', 0) - (span[1] - span[0])) > 1e-9:
            die('manifest module span mismatch for %s' % m['manifestKey'])
        if e.get('bank', {}).get('skirt_depth_m') != 0.1:
            die('manifest skirt depth for %s is not 0.10 m' % m['manifestKey'])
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
            allowed_nodes, tex_key, normal_image, alpha_spec = GLB_MATERIALS[mat['name']]
            if node['name'] not in allowed_nodes:
                die('%s: material %s on node %s (allowed %r)' % (rel, mat['name'], node['name'], allowed_nodes))
            if set(mat.get('extensions', {})) - ALLOWED_EXTENSIONS:
                die('%s: material %s has unsupported extensions' % (rel, mat['name']))
            pbr = mat.get('pbrMetallicRoughness', {})
            if image_of(pbr['baseColorTexture']) != TEXTURES[tex_key]['glbImage']:
                die('%s: material %s does not sample %s' % (rel, mat['name'], TEXTURES[tex_key]['glbImage']))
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


def merge_primitives(rel, prims):
    """Folds each primitive's GLB baseColorFactor into COLOR_0 and merges same-node / same-texture primitives."""
    out = {}
    for p in prims:
        key = (p['node'], p['texture'])
        g = out.get(key)
        if g is None:
            g = out[key] = {
                'node': p['node'], 'texture': p['texture'], 'alpha': p['alpha'], 'alphaCutoff': p['alphaCutoff'],
                'doubleSided': p['doubleSided'], 'normalScale': p['normalScale'], 'glbMaterials': [],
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
        die('%s: %d merged primitives exceeds the <= 3 primitive budget' % (rel, len(merged)))
    return merged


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
    if abs(min(bank_y) + 0.10) > 2e-3:
        die('%s: bank skirt bottom %.4f m (expected -0.10 m below ground)' % (spec['file'], min(bank_y)))
    overhang = 0.30 if spec['module'] != 'endcap' else 0.25
    if min(xs) < lo - overhang - 1e-3 or max(xs) > hi + (0.30 if spec['module'] != 'endcap' else 0.0) + 1e-3:
        die('%s: X envelope %.4f..%.4f exceeds the authored overhang' % (spec['file'], min(xs), max(xs)))
    return {
        'xMin': round(min(xs), 4), 'xMax': round(max(xs), 4),
        'yMin': round(min(ys), 4), 'yMax': round(max(ys), 4),
        'halfWidthM': round(max(abs(min(zs)), abs(max(zs))), 4),
        'bankYMin': round(min(bank_y), 4), 'bankYMax': round(max(bank_y), 4),
    }


def build(data):
    manifest = json.loads(data[MANIFEST_REL])
    manifest_assets = check_manifest(manifest)
    blob = pa.Blob()
    models = {}
    model_stats = []
    glb_images_match = {}
    materials = {}
    all_images = list(TEXTURES.values()) + [FOLIAGE_NORMAL]

    for spec in MODELS:
        rel = spec['file']
        prims, images = parse_kit_glb(rel, data[rel])
        for t in all_images:
            if pa.sha256(images.get(t['glbImage'], b'')) != t['sha256']:
                die('%s: embedded image %s is not byte-identical to %s' % (rel, t['glbImage'], t['file']))
            glb_images_match.setdefault(t['glbImage'], set()).add(rel)
        extra = set(images) - {t['glbImage'] for t in all_images}
        if extra:
            die('%s embeds unexpected images %r' % (rel, sorted(extra)))

        for p in prims:
            shared = {k: p[k] for k in ('alpha', 'alphaCutoff', 'doubleSided', 'normalScale')}
            entry = materials.setdefault(p['texture'], dict(shared, glbMaterials=[]))
            if {k: entry[k] for k in shared} != shared:
                die('%s: material parameters for %s differ across files' % (rel, p['texture']))
            if p['glbMaterial'] not in entry['glbMaterials']:
                entry['glbMaterials'].append(p['glbMaterial'])

        tri = {'Bank': sum(len(p['idx']) for p in prims if p['node'] == 'Bank') // 3,
               'Shrub': sum(len(p['idx']) for p in prims if p['node'] == 'Shrub') // 3}
        tri['Total'] = tri['Bank'] + tri['Shrub']
        if tri != spec['triangles']:
            die('%s triangles %r != pinned %r' % (rel, tri, spec['triangles']))
        env = envelope_of(spec, prims)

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

        e = manifest_assets[spec['manifestKey']]
        lo, hi = MODULE_SPAN[spec['module']]
        ref = {
            'module': 'hedge_base_' + spec['module'],
            'moduleLengthM': round(hi - lo, 4),
            'xExtentM': [lo, hi],
            'bankWidthM': e['bank']['width_m'],
            'bankHeightM': e['bank']['height_m'],
            'skirtDepthM': e['bank']['skirt_depth_m'],
            'use': e.get('use'),
        }
        models[spec['key']] = {
            'kind': 'hedgerow-bank',
            'speciesId': None,
            'variant': spec['module'],
            'lod': spec['lod'],
            'source': rel,
            'sourceSha256': spec['sha256'],
            'reference': dict(ref, envelope=env),
            'triangles': tri['Total'],
            'primitives': encoded,
        }
        model_stats.append({
            'key': spec['key'], 'module': spec['module'], 'lod': spec['lod'], 'source': rel, 'sha256': spec['sha256'],
            'glbBytes': len(data[rel]), 'triangles': tri, 'vertices': sum(len(p['pos']) // 3 for p in prims),
            'primitives': ['%s/%s->%s' % (p['node'], '+'.join(p['glbMaterials']), p['texture']) for p in merged],
            'reference': ref, 'measuredEnvelopeGltf': env,
        })

    textures = {}
    tex_stats = []
    for key, t in sorted(TEXTURES.items()):
        raw = data[t['file']]
        if t['file'].endswith('.jpg'):
            w, ht, ch = jpeg_info(raw)
            mime, mean = 'image/jpeg', None
        else:
            w, ht, ch, px = pa.png_decode(raw)
            mime, mean = 'image/png', pa.mean_hex(w, ht, ch, px)
        uri = 'data:%s;base64,%s' % (mime, base64.b64encode(raw).decode('ascii'))
        textures[key] = {'meta': {'width': w, 'height': ht, 'channels': ch,
                                  'colorSpace': 'linear' if t['role'] == 'normal' else 'srgb',
                                  'meanHex': mean, 'role': t['role'], 'sha256': t['sha256'], 'mime': mime}, 'uri': uri}
        tex_stats.append({'key': key, 'file': t['file'], 'sha256': t['sha256'], 'bytes': len(raw), 'base64Bytes': len(uri),
                          'size': '%dx%d' % (w, ht), 'channels': ch, 'role': t['role'], 'mime': mime,
                          'glbImage': t['glbImage'], 'embeddedCopies': 1,
                          'byteIdenticalToGlbImageIn': len(glb_images_match.get(t['glbImage'], ()))})

    meta = {
        'format': 'ccf-view25d-hedgebank/1',
        'source': {'workshop': WORKSHOP_NAME, 'manifestSha256': MANIFEST_SHA256, 'files': {m['file']: m['sha256'] for m in MODELS}},
        'modules': list(MODULE_IDS),
        'lods': list(LODS),
        'materials': {k: v for k, v in sorted(materials.items())},
        'views': blob.views,
        'models': models,
    }
    stats = {'models': model_stats, 'textures': tex_stats, 'blobBytes': len(blob.data), 'dedupHits': blob.dedup_hits,
             'dedupBytesSaved': blob.dedup_bytes, 'foliageNormalVerifiedIn': len(glb_images_match.get(FOLIAGE_NORMAL['glbImage'], ()))}
    return meta, bytes(blob.data), textures, stats, manifest


def render_block(meta, blob_bytes, textures):
    lines = [
        BEGIN_MARK + ' (view25d/assets/pack-hedgebank.py; regenerate, never edit by hand) ==== //',
        '// Offline conversion of the owner-approved Hedgerow Foundation kit (Hedgerow-Foundation-20261209: full_a, full_b,',
        '// field_low, gappy 6 m modules + 2.5 m endcap at LOD0/1/2, one shared 1k set: bank albedo + bank normal + foliage cutout).',
        '// Vertex data: positions/uvs/COLOR_0 uint16 quantised against per-primitive min/max, normals int8, indices uint16.',
        '// Presentation-only countryside surround asset (sod bank + shrub layer); never simulated, picked or saved.',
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


def splice(text, block):
    start = text.find(BEGIN_MARK)
    if start < 0:
        # First run: insert right after the HEDGEROW block (DEADWOOD and REGEN keep their positions; REGEN stays last).
        at = text.find(HEDGEROW_END_MARK)
        if at < 0:
            die('no HEDGEROW block in geometry.js')
        at = text.index('\n', at) + 1
        if not text[at:].lstrip('\n').startswith(DEADWOOD_BEGIN_MARK):
            die('HEDGEROW block is not followed by the DEADWOOD block')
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
    ap.add_argument('--workshop', '--exports', dest='workshop', required=True,
                    help='Hedgerow-Foundation-20261209 workshop root or its exports/ folder (read only)')
    ap.add_argument('--geometry', default=os.path.join(HERE, '..', 'geometry.js'))
    ap.add_argument('--check', action='store_true', help='verify geometry.js and hedgebank-provenance.json reproduce; write nothing')
    args = ap.parse_args()

    exports_dir = resolve_exports_dir(args.workshop)
    data = read_inputs(exports_dir)
    meta, blob_bytes, textures, stats, manifest = build(data)
    block = render_block(meta, blob_bytes, textures)
    geometry_path = os.path.normpath(args.geometry)
    with open(geometry_path, 'rb') as f:
        old = f.read().decode('utf-8')
    new = splice(old, block)
    if '\r' in new or new.startswith('﻿'):
        die('CR/BOM in output')

    glb_bytes = sum(m['glbBytes'] for m in stats['models'])
    tex_bytes = sum(t['bytes'] for t in stats['textures'])
    naive_tex = sum(t['bytes'] * t['byteIdenticalToGlbImageIn'] for t in stats['textures'])
    provenance = {
        'generator': 'view25d/assets/pack-hedgebank.py (+ pack-assets.py helpers)',
        'python': sys.version.split()[0],
        'zlib': zlib.ZLIB_VERSION,
        'manifestAtGeneration': {'sha256': pa.sha256(data[MANIFEST_REL]), 'status': manifest.get('status')},
        'command': 'python3 -I -B Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-hedgebank.py --workshop <CCF-Asset-Workshop>/' + WORKSHOP_NAME,
        'source': {
            'workshop': WORKSHOP_NAME + ' (owner asset workshop; Hedgerow Foundation kit OWNER APPROVED + LOCKED 2026-12-09; read-only input)',
            'workshopPath': '<CCF-Asset-Workshop>/' + WORKSHOP_NAME + ' (passed with --workshop; no machine path recorded)',
            'manifestSha256': MANIFEST_SHA256,
            'glbSha256': {m['file']: m['sha256'] for m in MODELS},
            'textureSha256': {t['file']: t['sha256'] for t in sorted(list(TEXTURES.values()) + [FOLIAGE_NORMAL], key=lambda x: x['file'])},
            'groundContactNote': 'Origin (0, 0, 0) = bank centreline at ground level; 6 m modules span X -3..+3, the end-cap X 0..+2.5 '
                                 '(nose at +2.5); the bank skirt continues 0.10 m below Z = 0 (glTF Y = -0.10 m). Placed at drawn '
                                 'ground height with zero lift.',
            'licenceNote': 'Workshop reports/PROVENANCE-AND-LICENCES.md: geometry and the foliage atlas are original (Blender Python); '
                           'the bank atlas is built from CC0 Poly Haven / ambientCG scans. No EcoViz or generative-AI material. '
                           'Publication/licensing acceptance is a separate owner gate.',
            'engineRequirements': manifest.get('approval', {}).get('engine_requirements'),
        },
        'lodPolicy': {
            'shipped': ['lod0 (near: perimeter hedgebank)', 'lod1 (mid)', 'lod2 (far field and lane hedges)'],
            'omittedMasterReason': 'hedge_base_*_master.glb are offline stills (Cycles renders) only.',
        },
        'output': {
            'file': 'Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js (generated HEDGEBANK block only)',
            'blockPlacement': 'immediately after the HEDGEROW block and before the DEADWOOD block (REGEN stays last)',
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
            'bank': 'one shared MeshLambertMaterial for the sod bank AND the shrub stems / stakes (GLB M_HedgeBank): map=hedgebank-bank '
                    '(1k sRGB JPEG), normalMap=hedgebank-bank-normal (1k OpenGL linear JPEG, normalScale 1), vertexColors (COLOR_0 '
                    'tint), OPAQUE, FrontSide (matte), surround mist fade',
            'foliage': 'one shared MeshLambertMaterial for every leaf / bramble / ivy / grass / fern card (GLB M_HedgeFoliage): '
                       'map=hedgebank-foliage (1k sRGB PNG cutout), alphaTest 0.45 (= GLB MASK cutoff), alphaToCoverage true '
                       '(owner engine requirement; needs the antialiased / MSAA WebGL context the 2.5D view already creates), '
                       'DoubleSide, vertexColors (COLOR_0 rim-to-core tint), surround mist fade; no foliage normal map',
            'ignored': 'roughness/metallic factors, KHR_materials_specular, TANGENT attributes and hedgerow_foliage_normal.png',
        },
        'embeddedModels': stats['models'],
        'embeddedTextures': stats['textures'],
        'notEmbedded': {
            'masters': 'hedge_base_{full_a,full_b,field_low,gappy,endcap}_master.glb (offline stills only).',
            'foliage-normal-map': 'textures/hedgerow_foliage_normal.png (%d bytes) checked byte-identical in %d GLBs but not embedded '
                                  '(TREES / HEDGEROW convention).' % (len(data[FOLIAGE_NORMAL['file']]), stats['foliageNormalVerifiedIn']),
        },
    }
    prov_path = os.path.join(HERE, 'hedgebank-provenance.json')
    prov_text = json.dumps(provenance, indent=2, sort_keys=True) + '\n'
    if args.check:
        ok = new == old
        prov_ok = False
        if os.path.exists(prov_path):
            with open(prov_path, 'rb') as f:
                committed = json.loads(f.read().decode('utf-8'))
            ignored = ('python', 'zlib', 'manifestAtGeneration')
            prov_ok = all(committed.get(k) == provenance[k] for k in provenance if k not in ignored)
        print('CHECK geometry.js generated HEDGEBANK block reproducible: %s' % ('PASS' if ok else 'FAIL'))
        print('CHECK hedgebank-provenance.json matches (python/zlib/manifestAtGeneration ignored): %s' % ('PASS' if prov_ok else 'FAIL'))
        print('generated block sha256 %s (%d bytes)' % (provenance['output']['generatedBlockSha256'], provenance['output']['generatedBlockBytes']))
        sys.exit(0 if (ok and prov_ok) else 1)

    with open(geometry_path, 'wb') as f:
        f.write(new.encode('utf-8'))
    with open(prov_path, 'wb') as f:
        f.write(prov_text.encode('utf-8'))
    print('inputs verified: %d GLB + %d textures (+ foliage normal) + manifest (sha256 pinned)' % (len(MODELS), len(TEXTURES)))
    for m in stats['models']:
        print('model %-12s %-36s tris %5d (bank %3d) env %s' % (
            m['key'], m['source'], m['triangles']['Total'], m['triangles']['Bank'], json.dumps(m['measuredEnvelopeGltf'])))
    for t in stats['textures']:
        print('texture %-22s %s %7d bytes (base64 %7d) %s, verified in %d GLBs, embedded once' % (
            t['key'], t['size'], t['bytes'], t['base64Bytes'], t['mime'], t['byteIdenticalToGlbImageIn']))
    print('blob %d bytes (dedup saved %d over %d views); generated block %d bytes sha256 %s' % (
        stats['blobBytes'], stats['dedupBytesSaved'], stats['dedupHits'],
        provenance['output']['generatedBlockBytes'], provenance['output']['generatedBlockSha256']))


if __name__ == '__main__':
    main()
