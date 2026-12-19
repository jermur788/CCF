#!/usr/bin/env python3
"""Offline converter: approved Walking Path & Gravel Forest Road pack -> generated PATHS-ROAD payload block in view25d/paths-road.js.

Standard library only. Nothing here runs in the browser. Reuses the GLB / quantisation / de-duplication helpers of
pack-assets.py (imported by path, like pack-ground.py and pack-pine.py) and writes its OWN generated block at the end of the
separate served module view25d/paths-road.js, so geometry.js and its ASSET / GROUND / PINE blocks stay byte-identical.

Source: the owner workshop pack `Paths-And-Road-20261204/exports` (Stage 1 / Scenario 3 landscape features, Pack 2, owner
approved and locked 2026-12-04, grey-gravel candidate 2). Every input is pinned by SHA-256 against the workshop itself:
  - exports/asset-manifest.json (10,936 bytes, pinned) and exports/SHA256SUMS.txt (pinned; all 13 listed hashes must agree
    with the pins below, the manifest and the files on disk, previews included - previews are hashed, never embedded);
  - five GLBs: walking_path_straight_4m, walking_path_bend_30deg, forest_road_straight_4m, forest_road_bend_30deg,
    road_gravel_patch_01;
  - six textures: ccf_{path,road}_{albedo.jpg,normal.jpg,orm.png}. Embedded once each, byte for byte (no decoder).

What it does
  1. Parses each GLB: exactly one node (no transform, no children), one mesh, one primitive, mode 4 (triangles), no
     extensions, attributes exactly POSITION / NORMAL / TEXCOORD_0 / TANGENT, one material whose name and texture set match
     the manifest, and the three embedded images identical to the standalone texture files: albedo and normal JPEGs
     byte-identical; the ORM PNG is re-encoded by the workshop exporter inside every GLB (different zlib stream), so its
     decoded 8-bit pixels must be identical instead.
  2. Cross-checks the manifest: triangle counts, bbox (glTF Y-up -> authored Blender Z-up), size_m, corridor widths, the
     -25 mm skirt edge, the surface-above-floor minimum, both snap points (end row on the snap line, spanning the full
     corridor width) and the gravel patch footprint / peak. The bend angle of every corridor piece is MEASURED from the
     decoded geometry (the angle between its two end rows of vertices) and must equal the angle of the manifest snap
     directions and, for the two bends, the manifest's 30 deg ('turns LEFT 30 deg A->B'), each within BEND_TOL_DEG. Any
     mismatch stops the run.
  3. Quantises positions / UVs to uint16 against each mesh's own range, normals to int8, indices to uint16 (pack-assets.py
     Blob de-duplicates identical buffers). TANGENT is validated but not embedded: the stand view uses screen-space
     (derivative) tangents, exactly like the other embedded normal-mapped assets.
  4. Replaces (or appends) the block between the BEGIN/END GENERATED PATHS-ROAD PAYLOAD markers in paths-road.js and
     writes paths-road-provenance.json next to this script. The paths-road section of README.md is maintained by hand (like
     the other packers' sections); this script does not write it.

No routing, pathfinding, load-bearing or cost data exists in the pack or is derived here.

Usage (Linux python3):
  python3 -I pack-paths.py --exports "$CCF_WORKSHOP_DIR/Paths-And-Road-20261204/exports"
  (provenance records the folder as <asset-workshop>/..., never the local path)
  python3 -I pack-paths.py --exports <dir> --check     # verify paths-road.js / paths-road-provenance.json are reproducible
"""
import argparse
import base64
import importlib.util
import json
import os
import runpy
import math
import struct
import sys
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True  # importing pack-assets.py must not leave __pycache__ in the repository
_spec = importlib.util.spec_from_file_location('ccf_pack_assets', os.path.join(HERE, 'pack-assets.py'))
pa = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pa)

MANIFEST = 'asset-manifest.json'
MANIFEST_BYTES = 10936
MANIFEST_SHA256 = 'b0e100947bea168d2f2fcc962ec988e1417d1efb8aabedf795c867d247e74c22'
SUMS = 'SHA256SUMS.txt'
SUMS_SHA256 = '1640daa9022ae07a9eb3212f135d380d57a74d8f4815fec26774e32afd55a8b0'
# model key -> (GLB, sha256, material key). Material key 'path' = M_CCF_PathVerge / ccf_path_*, 'road' = M_CCF_RoadGravel.
MODELS = {
    'walking_path_straight_4m': ('glb/walking_path_straight_4m.glb', '2c9764780f46b6cec24e0cd24d84a52dc8b32b84af062aa869719e26a14d4914', 'path'),
    'walking_path_bend_30deg': ('glb/walking_path_bend_30deg.glb', '43bc8b83728b4c06c065c12ab4f8fa7a27476a7265d2ec3d58188b0da691c369', 'path'),
    'forest_road_straight_4m': ('glb/forest_road_straight_4m.glb', 'f12205841f78ece857b918417db15f97a394763ea8c80f6355ff3bac962e2a87', 'road'),
    'forest_road_bend_30deg': ('glb/forest_road_bend_30deg.glb', '16c02b29a273e4a625769e3ab4ecc57224f2125152c7bc0d0c126eb0414ea224', 'road'),
    'road_gravel_patch_01': ('glb/road_gravel_patch_01.glb', 'f9d1ac1ed1729ec498e6d4ff9aee761ef3cbb7a662a17f107b194377a3cb6674', 'road'),
}
MATERIALS = {
    'path': {'glbMaterial': 'M_CCF_PathVerge', 'textureSet': 'ccf_path_*', 'prefix': 'ccf_path'},
    'road': {'glbMaterial': 'M_CCF_RoadGravel', 'textureSet': 'ccf_road_*', 'prefix': 'ccf_road'},
}
# texture key -> (file, sha256, role, GLB image name). role: color (sRGB), normal (linear, OpenGL +Y), orm (linear; G = roughness).
TEXTURES = {
    'ccf-path-albedo': ('textures/ccf_path_albedo.jpg', '35660ae7680af805bf3073e56b6242e5f71e20e56e25fdecb9d737f2da95f7a4', 'color', 'ccf_path_albedo'),
    'ccf-path-normal': ('textures/ccf_path_normal.jpg', '5d317c6d3e17042d82291e8832eb35f0ee30a0d31780f6f7a16863387a1ffe62', 'normal', 'ccf_path_normal'),
    'ccf-path-orm': ('textures/ccf_path_orm.png', '1575c3e67b500e331de87fe6244b27337662ec66869b4e61ec5a3eb362e7e031', 'orm', 'ccf_path_orm'),
    'ccf-road-albedo': ('textures/ccf_road_albedo.jpg', '299a98c0e491a194768831f9899f4ba17e77da5645f25a251167966f77bfbe70', 'color', 'ccf_road_albedo'),
    'ccf-road-normal': ('textures/ccf_road_normal.jpg', '3c286fc9767b573c6b6bc10cdee67fbabfd9f8532e1a7668ed6a6e176fb8a59a', 'normal', 'ccf_road_normal'),
    'ccf-road-orm': ('textures/ccf_road_orm.png', 'fe1f5c43098827d10bf08794e47bb03a34df7355b56f20b91ecb92d5b864b72d', 'orm', 'ccf_road_orm'),
}
# Hashed (SHA256SUMS + manifest agreement) but never embedded.
PREVIEWS = {
    'textures/ccf_path_preview.jpg': '1438684e5f658f3d45cdef0a55d9909a6a2707d6e3df89528c4749466dc49373',
    'textures/ccf_road_preview.jpg': 'e78d095ade7936569ea224c3b56223aa5b89bb7c6dc80303ea0fec26ad34ae48',
}
ATTRIBUTES = {'POSITION', 'NORMAL', 'TEXCOORD_0', 'TANGENT'}
# D-5a (contract disposition, accepted): the workshop exporter re-encodes each ORM PNG inside the GLBs (same pixels, other
# bytes). Both copies are pinned: the standalone export (embedded here, TEXTURES above) and the GLB copy (pixel-checked only).
ORM_GLB_IMAGE_SHA256 = {
    'ccf-path-orm': 'e397749a613095be93ea2d2951baa1535f25334ba7f0e1fbf2a5878809c150b0',
    'ccf-road-orm': 'f321b9125a901409d87431aba4b1d6fe486c2fb26830aba70f024b1824c2ac9d',
}
# The pack's bends turn 30 deg (manifest origin text 'turns LEFT 30 deg A->B'; snap directions +/-15 deg off the axis).
BEND_DEG = 30.0
BEND_TOL_DEG = 0.05
BEGIN_MARK = '// ==== BEGIN GENERATED PATHS-ROAD PAYLOAD'
END_MARK = '// ==== END GENERATED PATHS-ROAD PAYLOAD ==== //'


def die(msg):
    sys.stderr.write('PACK-PATHS FAIL: ' + msg + '\n')
    sys.exit(1)


def pinned_files():
    out = {f: h for f, h, _ in MODELS.values()}
    out.update({f: h for f, h, _, _ in TEXTURES.values()})
    out.update(PREVIEWS)
    return out


def read_inputs(exports):
    data = {}
    for rel, want in sorted(dict(pinned_files(), **{MANIFEST: MANIFEST_SHA256, SUMS: SUMS_SHA256}).items()):
        path = os.path.join(exports, rel)
        if not os.path.isfile(path):
            die('missing input ' + rel)
        raw = open(path, 'rb').read()
        got = pa.sha256(raw)
        if got != want:
            die('sha256 mismatch for %s: %s (pinned %s)' % (rel, got, want))
        data[rel] = raw
    if len(data[MANIFEST]) != MANIFEST_BYTES:
        die('manifest is %d bytes (pinned %d)' % (len(data[MANIFEST]), MANIFEST_BYTES))
    return data


def check_sums(data, manifest):
    listed = {}
    for line in data[SUMS].decode('ascii').splitlines():
        if not line.strip():
            continue
        h, rel = line.split(None, 1)
        listed[rel.strip()] = h
    want = pinned_files()
    want[MANIFEST] = MANIFEST_SHA256
    if set(listed) != set(want):
        die('SHA256SUMS.txt lists %r, expected %r' % (sorted(listed), sorted(want)))
    for rel, h in want.items():
        if listed[rel] != h:
            die('SHA256SUMS.txt hash for %s is %s (pinned %s)' % (rel, listed[rel], h))
    if len([r for r in listed if r != MANIFEST]) != 13:
        die('SHA256SUMS.txt must list 13 pack files')
    for key, (rel, h, _) in MODELS.items():
        a = manifest['assets'].get(key)
        if not a or a.get('file') != rel or a.get('sha256') != h or a.get('bytes') != len(data[rel]):
            die('manifest entry for %s disagrees with the pinned GLB' % key)
    for rel, h in [(f, h) for f, h, _, _ in TEXTURES.values()] + list(PREVIEWS.items()):
        t = manifest['textures'].get(os.path.basename(rel))
        if not t or t.get('sha256') != h or t.get('bytes') != len(data[rel]):
            die('manifest texture entry for %s disagrees with the pin' % rel)
        if t.get('used_by_assets') != (rel not in PREVIEWS):
            die('manifest used_by_assets for %s is unexpected' % rel)
    return listed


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
    return w, h, depth, {0: 1, 2: 3, 4: 2, 6: 4}.get(ctype, 0)


_png_pixels_cache = {}


def png_pixels(raw):
    """Decoded 8-bit pixels of a non-interlaced RGB/RGBA PNG (pack-assets.py decoder), cached by content hash."""
    key = pa.sha256(raw)
    if key not in _png_pixels_cache:
        _, _, depth, _ = png_info(raw)
        if depth != 8:
            die('only 8-bit ORM PNGs are supported')
        w, h, ch, px = pa.png_decode(raw)
        _png_pixels_cache[key] = (w, h, ch, bytes(px))
    return _png_pixels_cache[key]


def same_png_pixels(a, b):
    return a[:8] == b'\x89PNG\r\n\x1a\n' and png_pixels(a) == png_pixels(b)


def parse_glb(key, rel, raw, mat_key):
    doc, blob = pa.parse_glb(raw)
    if doc.get('extensionsUsed') or doc.get('extensionsRequired'):
        die('%s declares extensions' % rel)
    if len(doc.get('nodes', [])) != 1 or len(doc.get('meshes', [])) != 1:
        die('%s must hold exactly one node and one mesh' % rel)
    node = doc['nodes'][0]
    for k in ('matrix', 'translation', 'rotation', 'scale', 'children'):
        if k in node:
            die('%s node has %s; only an identity node is supported' % (rel, k))
    prims = doc['meshes'][0]['primitives']
    if len(prims) != 1:
        die('%s must hold exactly one primitive' % rel)
    p = prims[0]
    if p.get('mode', 4) != 4 or p.get('extensions'):
        die('%s: primitive must be plain triangles' % rel)
    if set(p['attributes']) != ATTRIBUTES:
        die('%s attributes %r != %r' % (rel, sorted(p['attributes']), sorted(ATTRIBUTES)))
    if len(doc.get('materials', [])) != 1 or p.get('material') != 0:
        die('%s must use exactly one material' % rel)
    mat = doc['materials'][0]
    m = MATERIALS[mat_key]
    if mat.get('name') != m['glbMaterial'] or mat.get('extensions'):
        die('%s material %r (expected %s, no extensions)' % (rel, mat.get('name'), m['glbMaterial']))
    pbr = mat.get('pbrMetallicRoughness', {})
    if pbr.get('metallicFactor', 1) != 0 or pbr.get('roughnessFactor', 1) != 1:
        die('%s: expected metallicFactor 0 and roughnessFactor 1' % rel)

    def image_of(ref):
        return doc['images'][doc['textures'][ref['index']]['source']]['name']
    wanted = {'albedo': image_of(pbr['baseColorTexture']), 'normal': image_of(mat['normalTexture']),
              'orm': image_of(pbr['metallicRoughnessTexture'])}
    for slot, name in wanted.items():
        if name != m['prefix'] + '_' + slot:
            die('%s samples %s for %s (expected %s_%s)' % (rel, name, slot, m['prefix'], slot))
    images = {}
    for im in doc.get('images', []):
        bv = doc['bufferViews'][im['bufferView']]
        images[im['name']] = blob[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
    pos, _ = pa.read_accessor(doc, blob, p['attributes']['POSITION'])
    nrm, _ = pa.read_accessor(doc, blob, p['attributes']['NORMAL'])
    uv, _ = pa.read_accessor(doc, blob, p['attributes']['TEXCOORD_0'])
    tan, ntan = pa.read_accessor(doc, blob, p['attributes']['TANGENT'])
    idx, _ = pa.read_accessor(doc, blob, p['indices'])
    if ntan != 4 or len(tan) // 4 != len(pos) // 3:
        die('%s: TANGENT must be VEC4 per vertex' % rel)
    return {'pos': pos, 'nrm': nrm, 'uv': uv, 'idx': idx, 'images': images, 'node': node.get('name')}


def close(a, b, tol):
    return abs(a - b) <= tol


def row_direction(xs, zs, row, P, D):
    """Unit (x, z) direction of an end row of vertices: the line through its two lateral extremes."""
    lat = sorted(((xs[i] - P[0]) * -D[2] + (zs[i] - P[2]) * D[0], i) for i in row)
    lo, hi = lat[0][1], lat[-1][1]
    dx, dz = xs[hi] - xs[lo], zs[hi] - zs[lo]
    n = math.hypot(dx, dz)
    return dx / n, dz / n


def angle_deg(u, v):
    return math.degrees(math.acos(max(-1.0, min(1.0, u[0] * v[0] + u[1] * v[1]))))


def check_model(key, a, g):
    tris = len(g['idx']) // 3
    if tris != a['triangles'] or tris > a['budget']:
        die('%s triangles %d != manifest %d (budget %d)' % (key, tris, a['triangles'], a['budget']))
    if g['node'] != a['node']:
        die('%s node %r != manifest %r' % (key, g['node'], a['node']))
    xs, ys, zs = g['pos'][0::3], g['pos'][1::3], g['pos'][2::3]
    # Authored Blender Z-up (x, y, z) = glTF (x, -z, y).
    bmin = [min(xs), -max(zs), min(ys)]
    bmax = [max(xs), -min(zs), max(ys)]
    for i in range(3):
        if not close(bmin[i], a['bbox_blender_zup']['min'][i], 1e-3) or not close(bmax[i], a['bbox_blender_zup']['max'][i], 1e-3):
            die('%s bbox %r..%r != manifest %r' % (key, bmin, bmax, a['bbox_blender_zup']))
        if not close(bmax[i] - bmin[i], a['size_m'][i], 2e-3):
            die('%s size %.4f != manifest size_m[%d] %.4f' % (key, bmax[i] - bmin[i], i, a['size_m'][i]))
    out = {'sizeM': a['size_m'], 'bboxGltf': {'min': [min(xs), min(ys), min(zs)], 'max': [max(xs), max(ys), max(zs)]}}
    if 'corridor_width_m' in a:
        w = a['corridor_width_m']
        if not close(2 * max(xs), w, 1e-3):
            die('%s corridor half-width %.4f != manifest corridor_width_m / 2' % (key, max(xs)))
        skirt = a['heights_m']['skirt_edge']
        if not close(min(ys), skirt, 1e-4):
            die('%s lowest vertex %.4f != manifest skirt_edge %.4f' % (key, min(ys), skirt))
        surface_min = min(y for y in ys if y > skirt + 0.005)
        if not close(surface_min, a['heights_m']['surface_above_floor_min'], 1e-4):
            die('%s surface minimum %.4f != manifest %.4f' % (key, surface_min, a['heights_m']['surface_above_floor_min']))
        snaps, rows = {}, {}
        for name, sp in sorted(a['snap_points'].items()):
            P, D = sp['position_gltf_yup'], sp['outward_dir_gltf_yup']
            if abs(P[1]) > 1e-9 or abs(D[1]) > 1e-9 or not close(D[0] ** 2 + D[2] ** 2, 1.0, 1e-3):
                die('%s snap %s must lie on the floor with a horizontal unit direction' % (key, name))
            row = [i for i in range(len(xs)) if abs((xs[i] - P[0]) * D[0] + (zs[i] - P[2]) * D[2]) < 2e-3]
            lat = [(xs[i] - P[0]) * -D[2] + (zs[i] - P[2]) * D[0] for i in row]
            if len(row) < 3 or not close(min(lat), -w / 2, 2e-3) or not close(max(lat), w / 2, 2e-3):
                die('%s snap %s end row does not span the corridor (%d vertices)' % (key, name, len(row)))
            snaps[name] = {'position': P, 'outward': D, 'rowVertices': len(row)}
            rows[name] = row_direction(xs, zs, row, P, D)
        # Bend angle from the decoded geometry: the two end rows run across the corridor, so the angle between them is the turn.
        measured = angle_deg(rows['A_entry'], rows['B_exit'])
        if measured > 90:
            measured = 180 - measured
        dA, dB = snaps['A_entry']['outward'], snaps['B_exit']['outward']
        from_snaps = angle_deg((-dA[0], -dA[2]), (dB[0], dB[2]))  # travel direction in at A vs out at B
        declared = BEND_DEG if key.endswith('bend_30deg') else 0.0
        if key.endswith('bend_30deg') and '30 deg' not in a.get('origin', ''):
            die('%s manifest origin does not state the 30 deg turn' % key)
        if not close(measured, from_snaps, BEND_TOL_DEG) or not close(measured, declared, BEND_TOL_DEG):
            die('%s measured bend %.4f deg != snap directions %.4f / declared %.1f deg' % (key, measured, from_snaps, declared))
        if key.endswith('straight_4m'):
            if snaps['A_entry']['position'] != [0.0, 0.0, 2.0] or snaps['B_exit']['position'] != [0.0, 0.0, -2.0]:
                die('%s straight snap points must be (0, 0, +2) / (0, 0, -2)' % key)
        out.update({'corridorWidthM': w, 'lengthM': 4.0 if key.endswith('straight_4m') else None,
                    'surfaceWidthM': a['surface_width_m'], 'skirtEdgeM': skirt,
                    'surfaceAboveFloorMinM': a['heights_m']['surface_above_floor_min'], 'snapPoints': snaps,
                    'bendDeg': round(measured, 3)})
    else:
        if not close(max(ys), a['peak_m'], 1e-4):
            die('%s peak %.4f != manifest peak_m %.4f' % (key, max(ys), a['peak_m']))
        if not close(max(xs) - min(xs), a['footprint_m'][0], 2e-3) or not close(max(zs) - min(zs), a['footprint_m'][1], 2e-3):
            die('%s footprint does not match manifest footprint_m' % key)
        out.update({'footprintM': a['footprint_m'], 'peakM': a['peak_m'], 'skirtEdgeM': round(min(ys), 6)})
    return out


def build(data):
    manifest = json.loads(data[MANIFEST])
    listed = check_sums(data, manifest)
    blob = pa.Blob()
    models, stats, images_ok, images_pixel_ok = {}, [], {}, {}
    for key, (rel, h, mat_key) in MODELS.items():
        a = manifest['assets'][key]
        if a['material'] != MATERIALS[mat_key]['glbMaterial'] or a['texture_set'] != MATERIALS[mat_key]['textureSet']:
            die('%s manifest material / texture set mismatch' % key)
        g = parse_glb(key, rel, data[rel], mat_key)
        for tkey, (f, th, role, img) in TEXTURES.items():
            if img.startswith(MATERIALS[mat_key]['prefix'] + '_'):
                embedded = g['images'].get(img, b'')
                if pa.sha256(embedded) == th:
                    images_ok.setdefault(tkey, []).append(rel)
                elif role == 'orm' and pa.sha256(embedded) == ORM_GLB_IMAGE_SHA256[tkey] and same_png_pixels(embedded, data[f]):
                    # The workshop exporter re-encodes the ORM PNG inside each GLB (other zlib stream, same pixels). The
                    # standalone file is embedded once; the GLB copy must decode to exactly the same 8-bit pixels.
                    images_pixel_ok.setdefault(tkey, []).append(rel)
                else:
                    die('%s: embedded image %s is not identical to %s' % (rel, img, f))
        facts = check_model(key, a, g)
        vc = len(g['pos']) // 3
        qpos, plo, phi = pa.quantise(g['pos'], 3)
        quv, ulo, uhi = pa.quantise(g['uv'], 2)
        models[key] = dict(facts, **{
            'material': mat_key, 'source': rel, 'sourceSha256': h, 'triangles': len(g['idx']) // 3,
            'vertexCount': vc, 'indexCount': len(g['idx']),
            'position': blob.add('u16', qpos), 'positionMin': plo, 'positionMax': phi,
            'normal': blob.add('i8', pa.pack_normals(g['nrm'])),
            'uv': blob.add('u16', quv), 'uvMin': ulo, 'uvMax': uhi,
            'index': blob.add('u16', pa.pack_indices(g['idx'], vc)),
        })
        stats.append({'key': key, 'source': rel, 'sha256': h, 'triangles': len(g['idx']) // 3, 'vertices': vc,
                      'material': MATERIALS[mat_key]['glbMaterial'], 'sizeM': a['size_m']})
    textures, tex_stats = {}, []
    for key, (f, h, role, img) in sorted(TEXTURES.items()):
        raw = data[f]
        if f.endswith('.jpg'):
            w, ht, ch = jpeg_info(raw)
            mime = 'image/jpeg'
        else:
            w, ht, depth, ch = png_info(raw)
            mime = 'image/png'
        meta = {'width': w, 'height': ht, 'channels': ch, 'colorSpace': 'srgb' if role == 'color' else 'linear', 'role': role,
                'sha256': h, 'mime': mime, 'material': 'path' if key.startswith('ccf-path') else 'road'}
        textures[key] = {'meta': meta, 'uri': 'data:%s;base64,%s' % (mime, base64.b64encode(raw).decode('ascii'))}
        tex_stats.append({'key': key, 'file': f, 'sha256': h, 'bytes': len(raw), 'size': '%dx%d' % (w, ht), 'channels': ch,
                          'role': role, 'mime': mime, 'glbImage': img, 'byteIdenticalToGlbImageIn': sorted(images_ok.get(key, [])),
                          'pixelIdenticalReencodedGlbImageIn': sorted(images_pixel_ok.get(key, [])),
                          'reencodedGlbImageSha256': ORM_GLB_IMAGE_SHA256.get(key) if images_pixel_ok.get(key) else None,
                          'shippedBytes': 'the standalone export file (sha256 above), base64 in the data: URI'})
        if not images_ok.get(key) and not images_pixel_ok.get(key):
            die('texture %s is not embedded in any GLB' % key)
    meta = {
        'format': 'ccf-view25d-paths-road/1',
        'source': {'pack': 'Paths-And-Road-20261204/exports', 'manifestSha256': MANIFEST_SHA256, 'manifestBytes': MANIFEST_BYTES,
                   'sha256SumsSha256': SUMS_SHA256, 'files': {k: v for k, v in sorted(listed.items())}},
        'materials': {k: {'glbMaterial': v['glbMaterial'], 'textureSet': v['textureSet'], 'albedo': 'ccf-%s-albedo' % k,
                          'normal': 'ccf-%s-normal' % k, 'orm': 'ccf-%s-orm' % k} for k, v in sorted(MATERIALS.items())},
        'ormPacking': manifest['texture_sets']['orm_packing'],
        'views': blob.views,
        'models': models,
    }
    st = {'models': stats, 'textures': tex_stats, 'blobBytes': len(blob.data), 'dedupHits': blob.dedup_hits,
          'dedupBytesSaved': blob.dedup_bytes}
    return meta, bytes(blob.data), textures, st, manifest


def render_block(meta, blob_bytes, textures):
    lines = [BEGIN_MARK + ' (view25d/assets/pack-paths.py; regenerate, never edit by hand) ==== //',
             '// Offline conversion of the Walking Path & Gravel Forest Road pack (manifest sha256 %s).' % meta['source']['manifestSha256'],
             '// Vertex data: positions/uvs uint16 quantised against per-mesh min/max, normals int8, indices uint16.',
             'const PATHROAD_PAYLOAD_META = ' + json.dumps(meta, separators=(',', ':'), sort_keys=True) + ';']
    b64 = base64.b64encode(blob_bytes).decode('ascii')
    lines.append('const PATHROAD_PAYLOAD_BLOB_BASE64 = [')
    for i in range(0, len(b64), 4096):
        lines.append("  '" + b64[i:i + 4096] + "',")
    lines.append("].join('');")
    lines.append('const PATHROAD_PAYLOAD_TEXTURES = {')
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
        die('BEGIN marker without END marker in paths-road.js')
    end += len(END_MARK)
    if text[end:end + 1] == '\n':
        end += 1
    return text[:start] + block + text[end:]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--exports', required=True, help='Paths-And-Road-20261204/exports directory')
    ap.add_argument('--module', default=os.path.join(HERE, '..', 'paths-road.js'))
    ap.add_argument('--check', action='store_true', help='verify paths-road.js and paths-road-provenance.json are reproducible; write nothing')
    args = ap.parse_args()

    data = read_inputs(args.exports)
    meta, blob_bytes, textures, stats, manifest = build(data)
    block = render_block(meta, blob_bytes, textures)
    module_path = os.path.normpath(args.module)
    # Isolated Python (-I) excludes the script directory from sys.path.
    binary = runpy.run_path(os.path.join(os.path.dirname(__file__), 'binary_packs.py'))
    old = binary['read'](module_path)
    new = splice(old, block)
    if '\r' in new or new.startswith('﻿'):
        die('CR/BOM in output')
    provenance = {
        'generator': 'view25d/assets/pack-paths.py',
        'python': sys.version.split()[0],
        'zlib': zlib.ZLIB_VERSION,
        'command': 'python3 -I Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-paths.py --exports <Paths-And-Road-20261204/exports>',
        'source': {
            'pack': 'Walking Path & Gravel Forest Road Pack (Stage 1 / Scenario 3 landscape features, Pack 2); owner approved and '
                    'locked 2026-12-04 (candidate 2, grey gravel)',
            'exportsPath': '<asset-workshop>/Paths-And-Road-20261204/exports',
            'manifest': {'file': MANIFEST, 'bytes': MANIFEST_BYTES, 'sha256': MANIFEST_SHA256, 'status': manifest.get('status')},
            'sha256Sums': {'file': SUMS, 'sha256': SUMS_SHA256, 'entries': 14},
            'glbSha256': {f: h for f, h, _ in sorted(MODELS.values())},
            'textureSha256': {f: h for f, h, _, _ in sorted(TEXTURES.values())},
            'previewsHashedNotEmbedded': dict(sorted(PREVIEWS.items())),
            'acceptedCaveats': manifest['approval']['accepted_caveats'],
            'licenceNote': 'Geometry (path and road corridors, gravel patch) and the cross-section blend masks are original work '
                           'made in the owner asset workshop (Blender Python, NumPy). The six atlas textures composite nine CC0 '
                           'photo-scanned source textures (eight Poly Haven, one ambientCG), regraded, resampled and composed '
                           'into atlas strips. Per-source authors, URLs and hashes: workshop reports/PROVENANCE-AND-LICENCES.md '
                           'and textures/src/SOURCES.sha256 (not copied here). Publication and production licensing acceptance '
                           'remain separate owner gates.',
            'thirdPartyCc0Sources': {
                'reference': '<asset-workshop>/Paths-And-Road-20261204/reports/PROVENANCE-AND-LICENCES.md',
                'polyHaven': ['forest_ground_04', 'forrest_ground_01', 'gravel_floor_02', 'leafy_grass', 'mud_forest',
                              'pebble_ground_01', 'rock_ground_02', 'rocky_trail'],
                'ambientCG': ['Moss002'],
                'licence': 'CC0 (all nine)',
            },
        },
        'output': {
            'file': 'Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/paths-road.js (generated PATHS-ROAD block only)',
            'generatedBlockBytes': len(block.encode('utf-8')),
            'generatedBlockSha256': pa.sha256(block.encode('utf-8')),
            'binaryBlobBytes': stats['blobBytes'],
            'embeddedTextureBytes': sum(t['bytes'] for t in stats['textures']),
            'dedupHits': stats['dedupHits'], 'dedupBytesSaved': stats['dedupBytesSaved'],
        },
        'materialMapping': {
            'M_CCF_PathVerge': 'paths-road-path: MeshStandardMaterial map=ccf-path-albedo (sRGB JPEG), normalMap=ccf-path-normal (OpenGL, '
                               'derivative tangents), roughnessMap=ccf-path-orm (G = roughness), metalness 0, roughness 1, flipY false',
            'M_CCF_RoadGravel': 'paths-road-road: same layout with the ccf-road-* maps; shared by both road pieces and the gravel patch',
        },
        'embeddedModels': stats['models'],
        'embeddedTextures': stats['textures'],
        'notEmbedded': {
            'previews': 'ccf_*_preview.jpg are review renders, not runtime art (hashed only).',
            'tangents': 'TANGENT is validated in every GLB but not embedded; the view uses derivative tangents.',
            'bends-placement': 'both 30 deg bends are decoded and tested, but the current view exposes no authoritative curved '
                               'corridor, so none is placed (placing one would be routing).',
        },
        'presentationOnly': 'No routing, pathfinding, load-bearing or cost data is in the pack or derived from it.',
    }
    prov_path = os.path.join(HERE, 'paths-road-provenance.json')
    prov_text = json.dumps(provenance, indent=2, sort_keys=True) + '\n'
    if args.check:
        ok = new == old
        prov_ok = False
        if os.path.exists(prov_path):
            committed = json.loads(open(prov_path).read())
            prov_ok = all(committed.get(k) == provenance[k] for k in provenance if k not in ('python', 'zlib'))
        print('CHECK paths-road.js generated PATHS-ROAD block reproducible: %s' % ('PASS' if ok else 'FAIL'))
        print('CHECK paths-road-provenance.json matches (python/zlib ignored): %s' % ('PASS' if prov_ok else 'FAIL'))
        print('generated block sha256 %s (%d bytes)' % (provenance['output']['generatedBlockSha256'], provenance['output']['generatedBlockBytes']))
        sys.exit(0 if (ok and prov_ok) else 1)
    binary['generate'](module_path, new)
    with open(prov_path, 'wb') as f:
        f.write(prov_text.encode('utf-8'))
    print('inputs verified: manifest + SHA256SUMS + %d GLB + %d textures + %d previews (hash only)' % (len(MODELS), len(TEXTURES), len(PREVIEWS)))
    for m in stats['models']:
        print('model %-26s tris %4d verts %4d %s size %s' % (m['key'], m['triangles'], m['vertices'], m['material'], m['sizeM']))
    for t in stats['textures']:
        print('texture %-18s %s %8d bytes %s' % (t['key'], t['size'], t['bytes'], t['mime']))
    print('blob %d bytes (dedup saved %d over %d views); generated block %d bytes sha256 %s' % (
        stats['blobBytes'], stats['dedupBytesSaved'], stats['dedupHits'], provenance['output']['generatedBlockBytes'],
        provenance['output']['generatedBlockSha256']))


if __name__ == '__main__':
    main()
