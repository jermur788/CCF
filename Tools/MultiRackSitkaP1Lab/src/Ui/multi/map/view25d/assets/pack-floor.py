#!/usr/bin/env python3
"""Offline converter: Sitka closed-canopy forest-floor pack -> generated FLOOR payload block inside view25d/geometry.js.

Standard library only. Nothing here runs in the browser. Reuses the GLB / PNG / quantisation helpers of pack-assets.py
(imported by path) and writes its OWN generated block, so the CCF_Woodland_Asset_Pack_V2 block and its reproducibility
check are untouched.

Source: the owner's procedural workshop pack `Sitka-Ground-Litter-20261203/exports` (Blender 4.5.17 + numpy, no third-party
textures or models; see floor-provenance.json). Only these files are read, each pinned by SHA-256:
  asset-manifest.json                                    sizes / densities cross-checked against the GLB
  glb/sitka_floor_scatter_pack.glb                       geometry of the scatter props (11 nodes, identity transforms)
  textures/sitka_needle_litter/..._1024_albedo.png       ground albedo (downsampled to 512, seamless 4 m tile)
  textures/sitka_floor_scatter_atlas/..._1024_albedo.png scatter atlas albedo + alpha (downsampled to 256, cut-out)

What it embeds
  - 'sitka-floor' ground texture (sRGB, 512 x 512, one tile = 4 m as authored).
  - Five scatter props large enough to read in the angled 2.5D view: two moss cushions, a mossy hummock, a dead branch
    and a litter clump. Cones and twigs (5-38 cm) are not embedded: at stand scale they are sub-pixel and the needle
    texture already carries twig fragments (see NOT_EMBEDDED).
  - Per-prop scatter densities: VISUAL CALIBRATION from the workshop render 01u (not measured, not simulated).

Usage (WSL/Linux python3):
  python3 -I pack-floor.py --exports /mnt/c/Users/hp/CCF-Asset-Workshop/Sitka-Ground-Litter-20261203/exports
  python3 -I pack-floor.py --exports <dir> --check     # verify geometry.js / floor-provenance.json are reproducible
"""
import argparse
import base64
import importlib.util
import json
import math
import os
import sys
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True  # importing pack-assets.py must not leave __pycache__ in the repository
_spec = importlib.util.spec_from_file_location('ccf_pack_assets', os.path.join(HERE, 'pack-assets.py'))
pa = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pa)

INPUTS = {
    'asset-manifest.json': 'a519b16da4b05b965fce086b2b8b61d2baf4066f431e63cd640ba424b16809eb',
    'glb/sitka_floor_scatter_pack.glb': '1823f4410b25ad53ea0df6beafb3e4eaec651a45d9fb19698458753df299b65d',
    'textures/sitka_needle_litter/sitka_needle_litter_1024_albedo.png': '030b8fac4df0085fdb7cd4f16f5d93ded1e6e98fe3204bd938e8dc6518d6012a',
    'textures/sitka_floor_scatter_atlas/sitka_floor_scatter_atlas_1024_albedo.png': '3412fc87faa9a1299081248d6f3c7f42617c3e6b1dc23491eb26b7dc4b6af028',
}
GROUND_SRC = 'textures/sitka_needle_litter/sitka_needle_litter_1024_albedo.png'
ATLAS_SRC = 'textures/sitka_floor_scatter_atlas/sitka_floor_scatter_atlas_1024_albedo.png'
GLB_SRC = 'glb/sitka_floor_scatter_pack.glb'
GROUND_DOWNSAMPLE = 2   # 1024 -> 512 (7.8 mm texels on the 4 m tile: needles still read as texture at the closest zoom)
ATLAS_DOWNSAMPLE = 4    # 1024 -> 256 (props are 0.3-1.0 m; at the closest zoom they cover well under 256 px)

# Visual calibration (workshop render 01u / PROVENANCE-AND-LICENCES.md), per square metre of stand floor. Not measured,
# not simulated, not tied to any engine state: presentation only.
PROPS = {
    'sitka_moss_a': 0.035,
    'sitka_moss_b': 0.035,
    'sitka_hummock_moss': 0.018,
    'sitka_branch_dead_a': 0.03,
    'sitka_litter_clump_a': 0.04,
}
NOT_EMBEDDED = {
    'cones-and-twigs': 'sitka_cone_a/b/c and sitka_twig_a/b/c are 5-38 cm long: sub-pixel at the angled stand view and '
                       'about 1.5 cones/m2 would double the scene triangle count; the needle-litter texture already shows '
                       'twig fragments.',
    'sitka_needle_moss': 'moss-variant ground tile: blending it inside one 4 m tile would repeat every 4 m; moss is shown by '
                         'the scatter cushions and hummocks instead.',
    'normal-roughness-height-microrelief': 'the ground is a MeshLambertMaterial (diffuse only) and is shaped by the '
                                           'engine elevations; the 29 cm micro-relief would contradict the authoritative '
                                           'ground and is not applied.',
}
BEGIN_MARK = '// ==== BEGIN GENERATED FLOOR PAYLOAD'
END_MARK = '// ==== END GENERATED FLOOR PAYLOAD ==== //'


def die(msg):
    sys.stderr.write('PACK-FLOOR FAIL: ' + msg + '\n')
    sys.exit(1)


def read_inputs(exports):
    data = {}
    for rel, want in INPUTS.items():
        path = os.path.join(exports, rel)
        if not os.path.isfile(path):
            die('missing input ' + rel)
        raw = open(path, 'rb').read()
        got = pa.sha256(raw)
        if got != want:
            die('sha256 mismatch for %s: %s (pinned %s)' % (rel, got, want))
        data[rel] = raw
    return data


def scatter_geometry(glb_bytes, manifest):
    doc, blob = pa.parse_glb(glb_bytes)
    for node in doc['nodes']:
        for key in ('matrix', 'translation', 'rotation', 'scale', 'children'):
            if key in node:
                die('node %s has %s; only identity node transforms are supported' % (node.get('name'), key))
    if len(doc.get('materials', [])) != 1 or doc['materials'][0].get('alphaMode') != 'MASK':
        die('expected exactly one alpha-masked atlas material')
    embedded = {}
    for im in doc.get('images', []):
        bv = doc['bufferViews'][im['bufferView']]
        embedded[im['name']] = blob[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
    nodes = {n['name']: n for n in doc['nodes']}
    out = {}
    for name in PROPS:
        if name not in nodes:
            die('prop %s not in GLB' % name)
        mesh = doc['meshes'][nodes[name]['mesh']]
        if len(mesh['primitives']) != 1:
            die('prop %s: expected one primitive' % name)
        p = mesh['primitives'][0]
        if p.get('mode', 4) != 4:
            die('only triangle primitives are supported')
        pos, _ = pa.read_accessor(doc, blob, p['attributes']['POSITION'])
        nrm, _ = pa.read_accessor(doc, blob, p['attributes']['NORMAL'])
        uv, _ = pa.read_accessor(doc, blob, p['attributes']['TEXCOORD_0'])
        idx, _ = pa.read_accessor(doc, blob, p['indices'])
        entry = manifest['scatter_props'][name]
        tri = len(idx) // 3
        if tri != entry['triangles']:
            die('%s triangle count %d != manifest %d' % (name, tri, entry['triangles']))
        xs, ys, zs = pos[0::3], pos[1::3], pos[2::3]
        # The manifest's height includes the part sunk below ground (pivot at ground contact, rim skirted below Y = 0).
        dims = {'length_x': max(xs) - min(xs), 'width_z_gltf': max(zs) - min(zs), 'height_y_gltf': max(ys) - min(ys)}
        for k, v in dims.items():
            if abs(v - entry['dimensions_m'][k]) > 2e-3:
                die('%s %s %.4f does not match manifest %.4f' % (name, k, v, entry['dimensions_m'][k]))
        if min(ys) < -entry['embedded_below_ground_m'] - 2e-3:
            die('%s sinks %.4f m, manifest says %.4f m' % (name, -min(ys), entry['embedded_below_ground_m']))
        out[name] = {'pos': pos, 'nrm': nrm, 'uv': uv, 'idx': idx, 'triangles': tri, 'dims': dims,
                     'footprintRadiusM': max(math.hypot(xs[i], zs[i]) for i in range(len(xs))),
                     'description': entry['description']}
    return out, embedded


def build(data):
    manifest = json.loads(data['asset-manifest.json'])
    geom, embedded = scatter_geometry(data[GLB_SRC], manifest)
    atlas_name = os.path.splitext(os.path.basename(ATLAS_SRC))[0]
    glb_atlas_matches = pa.sha256(embedded.get(atlas_name, b'')) == INPUTS[ATLAS_SRC]
    if not glb_atlas_matches:
        die('GLB-embedded atlas albedo is not byte-identical to ' + ATLAS_SRC)

    blob = pa.Blob()
    props = {}
    for name, g in geom.items():
        vc = len(g['pos']) // 3
        qpos, plo, phi = pa.quantise(g['pos'], 3)
        quv, ulo, uhi = pa.quantise(g['uv'], 2)
        props[name] = {
            'densityPerM2': PROPS[name],
            'triangles': g['triangles'],
            'dimensionsM': {k: round(v, 4) for k, v in g['dims'].items()},
            'footprintRadiusM': round(g['footprintRadiusM'], 4),
            'vertexCount': vc, 'indexCount': len(g['idx']),
            'position': blob.add('u16', qpos), 'positionMin': plo, 'positionMax': phi,
            'normal': blob.add('i8', pa.pack_normals(g['nrm'])),
            'uv': blob.add('u16', quv), 'uvMin': ulo, 'uvMax': uhi,
            'index': blob.add('u16', pa.pack_indices(g['idx'], vc)),
        }

    textures = {}
    tex_stats = []
    for key, src, factor, kind in (('sitka-floor', GROUND_SRC, GROUND_DOWNSAMPLE, 'color'),
                                   ('sitka-floor-scatter', ATLAS_SRC, ATLAS_DOWNSAMPLE, 'cutout')):
        w0, h0, ch, px0 = pa.png_decode(data[src])
        w, h, ch, px = pa.downsample(w0, h0, ch, px0, factor, kind)
        if kind == 'cutout':
            pa.dilate_transparent(w, h, px)
        png = pa.png_encode(w, h, ch, px)
        textures[key] = {'width': w, 'height': h, 'channels': ch, 'meanHex': pa.mean_hex(w, h, ch, px),
                         'colorSpace': 'srgb', 'role': kind, 'sha256': pa.sha256(png),
                         'uri': 'data:image/png;base64,' + base64.b64encode(png).decode('ascii')}
        tex_stats.append({'key': key, 'role': kind, 'size': '%dx%d' % (w, h), 'channels': ch, 'pngBytes': len(png),
                          'sha256': pa.sha256(png), 'source': {'file': src, 'sha256': INPUTS[src]}, 'downsample': factor})

    gm = manifest['ground_materials']
    meta = {
        'format': 'ccf-view25d-floor/1',
        'source': {'pack': 'Sitka-Ground-Litter-20261203/exports', 'manifestSha256': INPUTS['asset-manifest.json'],
                   'files': {k: v for k, v in sorted(INPUTS.items())}},
        'ground': {'texture': 'sitka-floor', 'tileM': gm['tile_size_m'][0]},
        'scatter': {'texture': 'sitka-floor-scatter', 'alphaCutoff': 0.5, 'props': props},
        'views': blob.views,
    }
    stats = {'textures': tex_stats, 'blobBytes': len(blob.data), 'dedupHits': blob.dedup_hits,
             'props': {k: {'triangles': v['triangles'], 'densityPerM2': v['densityPerM2'], 'dimensionsM': v['dimensionsM'],
                           'description': geom[k]['description']} for k, v in props.items()}}
    return meta, bytes(blob.data), textures, stats


def render_block(meta, blob_bytes, textures):
    lines = [BEGIN_MARK + ' (view25d/assets/pack-floor.py; regenerate, never edit by hand) ==== //',
             '// Offline conversion of the Sitka closed-canopy forest-floor pack (manifest sha256 %s).' % meta['source']['manifestSha256'],
             '// Scatter vertex data: positions/uvs uint16 quantised against per-prop min/max, normals int8, indices uint16.',
             'const FLOOR_PAYLOAD_META = ' + json.dumps(meta, separators=(',', ':'), sort_keys=True) + ';']
    b64 = base64.b64encode(blob_bytes).decode('ascii')
    lines.append('const FLOOR_PAYLOAD_BLOB_BASE64 = [')
    for i in range(0, len(b64), 4096):
        lines.append("  '" + b64[i:i + 4096] + "',")
    lines.append("].join('');")
    lines.append('const FLOOR_PAYLOAD_TEXTURES = {')
    for key in sorted(textures):
        t = textures[key]
        head = {k: t[k] for k in ('width', 'height', 'channels', 'colorSpace', 'meanHex', 'role', 'sha256')}
        lines.append('  ' + json.dumps(key) + ': { meta: ' + json.dumps(head, separators=(',', ':'), sort_keys=True) + ', uri: [')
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
    ap.add_argument('--exports', required=True)
    ap.add_argument('--geometry', default=os.path.join(HERE, '..', 'geometry.js'))
    ap.add_argument('--check', action='store_true', help='verify geometry.js and floor-provenance.json are reproducible; write nothing')
    args = ap.parse_args()

    data = read_inputs(args.exports)
    meta, blob_bytes, textures, stats = build(data)
    block = render_block(meta, blob_bytes, textures)
    geometry_path = os.path.normpath(args.geometry)
    old = open(geometry_path, 'rb').read().decode('utf-8')
    new = splice(old, block)
    if '\r' in new or new.startswith('﻿'):
        die('CR/BOM in output')
    provenance = {
        'generator': 'view25d/assets/pack-floor.py',
        'python': sys.version.split()[0],
        'zlib': zlib.ZLIB_VERSION,
        'command': 'python3 -I Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-floor.py --exports <Sitka-Ground-Litter-20261203/exports>',
        'source': {
            'pack': 'Sitka-Ground-Litter-20261203 (owner asset workshop, Polish Pass 2, 2026-12-03)',
            'inputs': {k: v for k, v in sorted(INPUTS.items())},
            'licenceNote': 'Original procedural work generated in Blender 4.5.17 LTS + numpy by the workshop scripts; no '
                           'third-party textures, models, HDRIs or scans (workshop reports/PROVENANCE-AND-LICENCES.md). '
                           'The owner reference photo used only for mean-colour calibration is NOT included here.',
        },
        'output': {
            'file': 'Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js (generated FLOOR block only)',
            'generatedBlockBytes': len(block.encode('utf-8')),
            'generatedBlockSha256': pa.sha256(block.encode('utf-8')),
            'binaryBlobBytes': stats['blobBytes'],
            'embeddedTextureBytesPng': sum(t['pngBytes'] for t in stats['textures']),
        },
        'materialMapping': {
            'ground (Sitka-dominated racks)': 'MeshLambertMaterial map=sitka-floor (sRGB), one tile per 4 m, existing per-vertex tone',
            'scatter props': 'MeshLambertMaterial map=sitka-floor-scatter (sRGB), alphaTest 0.5, DoubleSide, instanced, not pickable',
        },
        'scatterCalibration': 'Per-prop densities are visual calibration from workshop render 01u (not measured, not simulated).',
        'embeddedProps': stats['props'],
        'embeddedTextures': stats['textures'],
        'notEmbedded': NOT_EMBEDDED,
    }
    prov_path = os.path.join(HERE, 'floor-provenance.json')
    prov_text = json.dumps(provenance, indent=2, sort_keys=True) + '\n'
    if args.check:
        ok = new == old
        prov_ok = False
        if os.path.exists(prov_path):
            committed = json.loads(open(prov_path).read())
            prov_ok = all(committed.get(k) == provenance[k] for k in provenance if k not in ('python', 'zlib'))
        print('CHECK geometry.js generated FLOOR block reproducible: %s' % ('PASS' if ok else 'FAIL'))
        print('CHECK floor-provenance.json matches (python/zlib ignored): %s' % ('PASS' if prov_ok else 'FAIL'))
        sys.exit(0 if (ok and prov_ok) else 1)
    with open(geometry_path, 'wb') as f:
        f.write(new.encode('utf-8'))
    with open(prov_path, 'wb') as f:
        f.write(prov_text.encode('utf-8'))
    print('inputs verified: %d files' % len(INPUTS))
    for k, v in stats['props'].items():
        print('prop %-22s %3d tris  %.3f /m2  %s' % (k, v['triangles'], v['densityPerM2'], v['dimensionsM']))
    for t in stats['textures']:
        print('texture %-20s %s %7d bytes' % (t['key'], t['size'], t['pngBytes']))
    print('blob %d bytes; generated block %d bytes sha256 %s' % (stats['blobBytes'], provenance['output']['generatedBlockBytes'],
                                                             provenance['output']['generatedBlockSha256']))


if __name__ == '__main__':
    main()
