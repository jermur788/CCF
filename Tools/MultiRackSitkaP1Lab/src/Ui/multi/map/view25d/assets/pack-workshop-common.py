#!/usr/bin/env python3
"""Shared offline converter for the locked owner workshop GLB packs (deadwood + regen) -> generated blocks in geometry.js.

Standard library only. Nothing here runs in the browser. pack-deadwood.py and pack-regen.py each pass ONE pack
description (pinned files, material -> texture-set mapping, model list) to run(); each writes its OWN generated block and
provenance JSON, so a problem in one pack never touches the other pack's block or any existing block (V2 ASSET, GROUND,
PINE). The GLB parsing, quantisation and de-duplication reuse pack-assets.py (imported by path, like pack-pine.py).

What run() does
  1. Reads every pinned input (GLB + standalone texture) from the workshop exports folder and checks its SHA-256 against
     the pin; any mismatch stops the run. The workshop folder is opened read-only; nothing is written there.
  2. Reads exports/asset-manifest.json (not pinned: its status text can change at sign-off) and cross-checks every value
     the pack uses (per-file SHA-256, triangle count, reference dimensions) against the constants in the pack script.
  3. Parses each GLB strictly: exactly the expected node, identity node transforms, no extensions, triangle lists only,
     only the expected materials; each material must sample exactly its texture set (base colour / normal / metallic-
     roughness images) and every embedded image must be byte-identical to the standalone file of that set.
  4. Quantises POSITION and TEXCOORD_0 to uint16 against each primitive's own range, NORMAL to int8, indices to uint16;
     identical buffers are stored once (pack-assets.Blob).
  5. Embeds each shared texture ONCE per texture set, byte-for-byte (JPEG stays JPEG, PNG stays PNG; no re-encode), no
     matter how many GLBs reference it.
  6. Replaces (or appends at the end) the block between the pack's BEGIN/END markers and writes the provenance JSON.
     --check writes nothing and exits 0 only if geometry.js and the provenance JSON are reproducible.
"""
import argparse
import base64
import importlib.util
import json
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

TEXTURE_ROLES = ('albedo', 'normal', 'orm')


class PackError(Exception):
    pass


def jpeg_info(data):
    if data[:2] != b'\xff\xd8':
        raise PackError('not a JPEG')
    off = 2
    while off < len(data):
        if data[off] != 0xFF:
            raise PackError('bad JPEG marker')
        marker = data[off + 1]
        ln, = struct.unpack_from('>H', data, off + 2)
        if marker in (0xC0, 0xC1, 0xC2):
            _, h, w, comps = struct.unpack_from('>BHHB', data, off + 4)
            return w, h, comps
        off += 2 + ln
    raise PackError('JPEG without SOF')


def png_info(data):
    if data[:8] != b'\x89PNG\r\n\x1a\n' or data[12:16] != b'IHDR':
        raise PackError('not a PNG')
    w, h, depth, ctype = struct.unpack_from('>IIBB', data, 16)
    channels = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}.get(ctype)
    return w, h, depth, channels


def read_inputs(root, pack):
    data = {}
    pinned = {g['file']: g['sha256'] for g in pack['glbs']}
    for tset in pack['textureSets'].values():
        for role in TEXTURE_ROLES:
            pinned[tset[role]['file']] = tset[role]['sha256']
    for rel, want in sorted(pinned.items()):
        path = os.path.join(root, rel)
        if not os.path.isfile(path):
            raise PackError('missing input ' + rel)
        with open(path, 'rb') as f:
            raw = f.read()
        got = pa.sha256(raw)
        if got != want:
            raise PackError('sha256 mismatch for %s: %s (pinned %s)' % (rel, got, want))
        data[rel] = raw
    mpath = os.path.join(root, 'asset-manifest.json')
    if not os.path.isfile(mpath):
        raise PackError('missing asset-manifest.json')
    with open(mpath, 'rb') as f:
        data['asset-manifest.json'] = f.read()
    return data


def parse_glb(rel, raw, pack):
    """Strict parse of one workshop GLB. Returns (primitives, images by name)."""
    doc, blob = pa.parse_glb(raw)
    if doc.get('extensionsUsed') or doc.get('extensionsRequired'):
        raise PackError('%s uses glTF extensions %r' % (rel, doc.get('extensionsUsed')))
    for node in doc['nodes']:
        for key in ('matrix', 'translation', 'rotation', 'scale', 'children'):
            if key in node:
                raise PackError('%s node %s has %s; only identity node transforms are supported' % (rel, node.get('name'), key))
    images = {}
    for im in doc.get('images', []):
        bv = doc['bufferViews'][im['bufferView']]
        images[im['name']] = blob[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]

    def image_of(tex_ref):
        if not tex_ref:
            return None
        return doc['images'][doc['textures'][tex_ref['index']]['source']]['name']

    prims = []
    for node in doc['nodes']:
        for p in doc['meshes'][node['mesh']]['primitives']:
            if p.get('mode', 4) != 4:
                raise PackError('%s: only triangle primitives are supported' % rel)
            mat = doc['materials'][p['material']]
            spec = pack['materials'].get(mat['name'])
            if not spec:
                raise PackError('%s: unexpected material %s' % (rel, mat['name']))
            tset = pack['textureSets'][spec['textureSet']]
            pbr = mat.get('pbrMetallicRoughness', {})
            sampled = (image_of(pbr.get('baseColorTexture')), image_of(mat.get('normalTexture')), image_of(pbr.get('metallicRoughnessTexture')))
            wanted = tuple(tset[r]['glbImage'] for r in TEXTURE_ROLES)
            if sampled != wanted:
                raise PackError('%s: material %s samples %r, expected the %s set %r' % (rel, mat['name'], sampled, spec['textureSet'], wanted))
            alpha = mat.get('alphaMode', 'OPAQUE')
            cutoff = mat.get('alphaCutoff')
            cutoff = round(cutoff, 4) if cutoff is not None else None
            double = bool(mat.get('doubleSided', False))
            if (alpha, cutoff, double) != (spec['alpha'], spec['alphaCutoff'], spec['doubleSided']):
                raise PackError('%s: material %s is %r, expected %r' % (rel, mat['name'], (alpha, cutoff, double),
                                                                         (spec['alpha'], spec['alphaCutoff'], spec['doubleSided'])))
            if 'COLOR_0' in p['attributes']:
                raise PackError('%s: unexpected COLOR_0 (the workshop materials use no vertex colours)' % rel)
            pos, _ = pa.read_accessor(doc, blob, p['attributes']['POSITION'])
            nrm, _ = pa.read_accessor(doc, blob, p['attributes']['NORMAL'])
            uv, _ = pa.read_accessor(doc, blob, p['attributes']['TEXCOORD_0'])
            idx, _ = pa.read_accessor(doc, blob, p['indices'])
            prims.append({
                'node': node['name'], 'glbMaterial': mat['name'], 'textureSet': spec['textureSet'],
                'alpha': alpha, 'alphaCutoff': cutoff, 'doubleSided': double,
                'normalScale': round(mat.get('normalTexture', {}).get('scale', 1.0), 6),
                'pos': pos, 'nrm': nrm, 'uv': uv, 'idx': idx,
            })
    return [n.get('name') for n in doc['nodes']], prims, images


def envelope(prims):
    xs = [v for p in prims for v in p['pos'][0::3]]
    ys = [v for p in prims for v in p['pos'][1::3]]
    zs = [v for p in prims for v in p['pos'][2::3]]
    return {'min': [round(min(xs), 4), round(min(ys), 4), round(min(zs), 4)],
            'max': [round(max(xs), 4), round(max(ys), 4), round(max(zs), 4)]}


def build(data, pack):
    manifest = json.loads(data['asset-manifest.json'])
    entries = {a['file']: a for a in manifest['assets']}
    blob = pa.Blob()
    models = {}
    model_stats = []
    glb_image_refs = {}
    for g in pack['glbs']:
        rel = g['file']
        e = entries.get(rel)
        if not e:
            raise PackError('manifest has no entry for ' + rel)
        if e.get('sha256') != g['sha256']:
            raise PackError('manifest sha256 for %s differs from the pin' % rel)
        node_names, prims, images = parse_glb(rel, data[rel], pack)
        if node_names != [g['node']]:
            raise PackError('%s nodes %r (expected [%r])' % (rel, node_names, g['node']))
        # Every embedded image must be the standalone file of its set, byte for byte (so one embedded copy serves all).
        used_sets = sorted({p['textureSet'] for p in prims})
        for sname in used_sets:
            for role in TEXTURE_ROLES:
                t = pack['textureSets'][sname][role]
                if pa.sha256(images.get(t['glbImage'], b'')) != t['sha256']:
                    raise PackError('%s: embedded image %s is not byte-identical to %s' % (rel, t['glbImage'], t['file']))
                glb_image_refs.setdefault(t['file'], []).append(rel)
        extra_images = set(images) - {pack['textureSets'][s][r]['glbImage'] for s in used_sets for r in TEXTURE_ROLES}
        if extra_images:
            raise PackError('%s embeds images no material samples: %r' % (rel, sorted(extra_images)))
        tri = sum(len(p['idx']) for p in prims) // 3
        if tri != e['triangles'] or tri != g['triangles']:
            raise PackError('%s triangles %d != manifest %r / pin %r' % (rel, tri, e['triangles'], g['triangles']))
        tri_by_material = {}
        for p in prims:
            tri_by_material[p['glbMaterial']] = tri_by_material.get(p['glbMaterial'], 0) + len(p['idx']) // 3
        ref = pack['reference'](e)
        if ref != g['reference']:
            raise PackError('%s manifest reference %r != pinned %r' % (rel, ref, g['reference']))
        env = envelope(prims)
        check = g.get('envelopeCheck')
        if check:
            problem = check(env)
            if problem:
                raise PackError('%s envelope check failed: %s (%r)' % (rel, problem, env))
        encoded = []
        for p in prims:
            vc = len(p['pos']) // 3
            qpos, plo, phi = pa.quantise(p['pos'], 3)
            quv, ulo, uhi = pa.quantise(p['uv'], 2)
            encoded.append({
                'node': p['node'], 'texture': p['textureSet'], 'material': p['glbMaterial'], 'alpha': p['alpha'],
                'alphaCutoff': p['alphaCutoff'], 'doubleSided': p['doubleSided'], 'normalScale': p['normalScale'],
                'vertexCount': vc, 'indexCount': len(p['idx']),
                'position': blob.add('u16', qpos), 'positionMin': plo, 'positionMax': phi,
                'normal': blob.add('i8', pa.pack_normals(p['nrm'])),
                'uv': blob.add('u16', quv), 'uvMin': ulo, 'uvMax': uhi,
                'index': blob.add('u16', pa.pack_indices(p['idx'], vc)),
            })
        models[g['key']] = {'kind': g['kind'], 'speciesId': g.get('group'), 'lod': g.get('lod'), 'source': rel,
                            'sourceSha256': g['sha256'], 'reference': ref, 'triangles': tri, 'envelope': env,
                            'primitives': encoded}
        model_stats.append({'key': g['key'], 'source': rel, 'sha256': g['sha256'], 'glbBytes': len(data[rel]),
                            'triangles': tri, 'trianglesByMaterial': tri_by_material,
                            'vertices': sum(len(p['pos']) // 3 for p in prims),
                            'manifestVertices': e.get('vertices'),
                            'primitives': ['%s/%s->%s (%s%s%s)' % (p['node'], p['glbMaterial'], p['textureSet'], p['alpha'],
                                                                     ' %s' % p['alphaCutoff'] if p['alphaCutoff'] is not None else '',
                                                                     ', double-sided' if p['doubleSided'] else '') for p in prims],
                            'reference': ref, 'measuredEnvelopeGltf': env})
    textures = {}
    tex_stats = []
    for sname, tset in sorted(pack['textureSets'].items()):
        for role in TEXTURE_ROLES:
            t = tset[role]
            raw = data[t['file']]
            if t['file'].endswith('.jpg'):
                w, h, ch = jpeg_info(raw)
                mime = 'image/jpeg'
            else:
                w, h, _, ch = png_info(raw)
                mime = 'image/png'
            key = tset['keyPrefix'] + '-' + role
            meta = {'width': w, 'height': h, 'channels': ch, 'colorSpace': 'srgb' if role == 'albedo' else 'linear',
                    'meanHex': None, 'role': role, 'set': sname, 'sha256': t['sha256'], 'mime': mime}
            uri = 'data:%s;base64,%s' % (mime, base64.b64encode(raw).decode('ascii'))
            textures[key] = {'meta': meta, 'uri': uri}
            tex_stats.append({'key': key, 'set': sname, 'role': role, 'file': t['file'], 'sha256': t['sha256'],
                              'bytes': len(raw), 'base64Bytes': len(uri), 'size': '%dx%d' % (w, h), 'channels': ch,
                              'mime': mime, 'glbImage': t['glbImage'],
                              'referencedByGlbs': len(glb_image_refs.get(t['file'], [])),
                              'embeddedCopies': 1})
    meta = {
        'format': pack['format'],
        'source': {'workshop': pack['workshopName'], 'files': {g['file']: g['sha256'] for g in pack['glbs']}},
        'materials': {k: {'textureSet': v['textureSet'], 'alpha': v['alpha'], 'alphaCutoff': v['alphaCutoff'],
                          'doubleSided': v['doubleSided']} for k, v in sorted(pack['materials'].items())},
        'textureSets': {s: {r: t['keyPrefix'] + '-' + r for r in TEXTURE_ROLES} for s, t in sorted(pack['textureSets'].items())},
        'views': blob.views,
        'models': models,
    }
    stats = {'models': model_stats, 'textures': tex_stats, 'blobBytes': len(blob.data), 'dedupHits': blob.dedup_hits,
             'dedupBytesSaved': blob.dedup_bytes, 'glbImageRefs': glb_image_refs}
    return meta, bytes(blob.data), textures, stats, manifest


def render_block(pack, meta, blob_bytes, textures):
    name = pack['blockName']
    lines = ['%s (view25d/assets/%s; regenerate, never edit by hand) ==== //' % (pack['beginMark'], pack['script']),
             '// Offline conversion of the locked %s workshop pack (every GLB and texture pinned by SHA-256).' % pack['workshopName'],
             '// Vertex data: positions/uvs uint16 quantised against per-primitive min/max, normals int8, indices uint16.',
             '// Each shared texture is embedded ONCE per texture set, byte-for-byte, however many models sample it.',
             'const %s_PAYLOAD_META = ' % name + json.dumps(meta, separators=(',', ':'), sort_keys=True) + ';']
    b64 = base64.b64encode(blob_bytes).decode('ascii')
    lines.append('const %s_PAYLOAD_BLOB_BASE64 = [' % name)
    for i in range(0, len(b64), 4096):
        lines.append("  '" + b64[i:i + 4096] + "',")
    lines.append("].join('');")
    lines.append('const %s_PAYLOAD_TEXTURES = {' % name)
    for key in sorted(textures):
        t = textures[key]
        lines.append('  ' + json.dumps(key) + ': { meta: ' + json.dumps(t['meta'], separators=(',', ':'), sort_keys=True) + ', uri: [')
        for i in range(0, len(t['uri']), 4096):
            lines.append("    '" + t['uri'][i:i + 4096] + "',")
        lines.append("  ].join('') },")
    lines.append('};')
    lines.append(pack['endMark'])
    return '\n'.join(lines) + '\n'


def splice(text, block, pack):
    start = text.find(pack['beginMark'])
    if start < 0:
        if not text.endswith('\n'):
            text += '\n'
        return text + '\n' + block
    end = text.find(pack['endMark'], start)
    if end < 0:
        raise PackError('BEGIN marker without END marker in geometry.js')
    end += len(pack['endMark'])
    if text[end:end + 1] == '\n':
        end += 1
    return text[:start] + block + text[end:]


def run(pack):
    tag = pack['failTag']
    ap = argparse.ArgumentParser(description=pack['doc'], formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--workshop', '--exports', dest='workshop', default=pack['defaultExports'],
                    help='workshop exports folder (read-only), default %(default)s')
    ap.add_argument('--geometry', default=os.path.join(HERE, '..', 'geometry.js'))
    ap.add_argument('--check', action='store_true', help='verify geometry.js and the provenance JSON are reproducible; write nothing')
    args = ap.parse_args()
    try:
        exports = os.path.abspath(args.workshop)
        data = read_inputs(exports, pack)
        meta, blob_bytes, textures, stats, manifest = build(data, pack)
    except PackError as err:
        sys.stderr.write('%s FAIL: %s\n' % (tag, err))
        sys.exit(1)
    block = render_block(pack, meta, blob_bytes, textures)
    geometry_path = os.path.normpath(args.geometry)
    # Isolated Python (-I) excludes the script directory from sys.path.
    binary = runpy.run_path(os.path.join(os.path.dirname(__file__), 'binary_packs.py'))
    old = binary['read'](geometry_path)
    try:
        new = splice(old, block, pack)
    except PackError as err:
        sys.stderr.write('%s FAIL: %s\n' % (tag, err))
        sys.exit(1)
    if '\r' in new or new.startswith('﻿'):
        sys.stderr.write('%s FAIL: CR/BOM in output\n' % tag)
        sys.exit(1)
    glb_bytes = sum(m['glbBytes'] for m in stats['models'])
    tex_bytes = sum(t['bytes'] for t in stats['textures'])
    naive_tex = sum(t['bytes'] * t['referencedByGlbs'] for t in stats['textures'])
    provenance = {
        'generator': 'view25d/assets/' + pack['script'] + ' (+ pack-workshop-common.py, pack-assets.py helpers)',
        'python': sys.version.split()[0],
        'zlib': zlib.ZLIB_VERSION,
        'manifestAtGeneration': {'sha256': pa.sha256(data['asset-manifest.json']), 'status': manifest.get('status'),
                                 'version': manifest.get('version')},
        'command': 'python3 -I -B Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/%s --workshop <%s/exports>' % (pack['script'], pack['workshopName']),
        'source': {
            'workshop': pack['workshopName'] + ' (owner asset workshop; OWNER APPROVED and locked 2026-12-04; read-only input)',
            'exportsPath': pack['defaultExports'],
            'glbSha256': {g['file']: g['sha256'] for g in pack['glbs']},
            'textureSha256': {pack['textureSets'][s][r]['file']: pack['textureSets'][s][r]['sha256']
                              for s in sorted(pack['textureSets']) for r in TEXTURE_ROLES},
            'licenceNote': pack['licenceNote'],
            'ecologyBoundary': manifest.get('ecologyBoundary'),
        },
        'output': {
            'file': 'Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js (generated %s block only)' % pack['blockName'],
            'generatedBlockBytes': len(block.encode('utf-8')),
            'generatedBlockSha256': pa.sha256(block.encode('utf-8')),
            'binaryBlobBytes': stats['blobBytes'],
            'binaryBlobBase64Bytes': len(base64.b64encode(blob_bytes)),
            'embeddedTextureBytes': tex_bytes,
            'embeddedTextureBase64Bytes': sum(t['base64Bytes'] for t in stats['textures']),
            'sourceGlbBytes': glb_bytes,
            'textureDedup': {
                'textureFilesEmbedded': len(stats['textures']),
                'glbImageReferences': sum(t['referencedByGlbs'] for t in stats['textures']),
                'bytesIfEmbeddedPerGlb': naive_tex,
                'bytesEmbedded': tex_bytes,
                'bytesSaved': naive_tex - tex_bytes,
            },
            'geometryDedupHits': stats['dedupHits'], 'geometryDedupBytesSaved': stats['dedupBytesSaved'],
        },
        'materialMapping': pack['materialNotes'],
        'embeddedModels': stats['models'],
        'embeddedTextures': stats['textures'],
        'notEmbedded': pack['notEmbedded'],
    }
    prov_path = os.path.join(HERE, pack['provenanceFile'])
    prov_text = json.dumps(provenance, indent=2, sort_keys=True) + '\n'
    if args.check:
        ok = new == old
        prov_ok = False
        if os.path.exists(prov_path):
            with open(prov_path, 'rb') as f:
                committed = json.loads(f.read().decode('utf-8'))
            ignored = ('python', 'zlib', 'manifestAtGeneration')
            prov_ok = all(committed.get(k) == provenance[k] for k in provenance if k not in ignored)
        print('CHECK geometry.js generated %s block reproducible: %s' % (pack['blockName'], 'PASS' if ok else 'FAIL'))
        print('CHECK %s matches (python/zlib/manifestAtGeneration ignored): %s' % (pack['provenanceFile'], 'PASS' if prov_ok else 'FAIL'))
        print('generated block sha256 %s (%d bytes)' % (provenance['output']['generatedBlockSha256'], provenance['output']['generatedBlockBytes']))
        sys.exit(0 if (ok and prov_ok) else 1)
    binary['generate'](geometry_path, new)
    with open(prov_path, 'wb') as f:
        f.write(prov_text.encode('utf-8'))
    print('inputs verified: %d GLB + %d textures (sha256 pinned)' % (len(pack['glbs']), len(stats['textures'])))
    for m in stats['models']:
        print('model %-28s %-40s tris %5d verts %5d glb %8d bytes env %s' % (m['key'], m['source'], m['triangles'], m['vertices'], m['glbBytes'], json.dumps(m['measuredEnvelopeGltf'])))
    for t in stats['textures']:
        print('texture %-26s %s %8d bytes (base64 %8d) %s, referenced by %d GLBs, embedded once' % (t['key'], t['size'], t['bytes'], t['base64Bytes'], t['mime'], t['referencedByGlbs']))
    print('blob %d bytes (geometry dedup saved %d over %d views); textures %d bytes (dedup saved %d); generated block %d bytes sha256 %s' % (
        stats['blobBytes'], stats['dedupBytesSaved'], stats['dedupHits'], tex_bytes, naive_tex - tex_bytes,
        provenance['output']['generatedBlockBytes'], provenance['output']['generatedBlockSha256']))
