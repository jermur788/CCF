#!/usr/bin/env python3
"""Offline converter: Sitka floor + extraction rack pack -> generated GROUND payload block inside view25d/geometry.js.

Standard library only. Nothing here runs in the browser. Reuses the GLB / PNG / quantisation helpers of pack-assets.py
(imported by path) and writes its OWN generated block, so the CCF_Woodland_Asset_Pack_V2 block and its reproducibility check
are untouched. Pattern from the unmerged floor prototype (feat/multi-2d-floor-assets-v1, pack-floor.py), extended with the
extraction rack strip, its PBR overlay maps, the needle-moss tile and the two 16-bit micro-relief heightmaps.

Source: the owner's procedural workshop pack `Sitka-Ground-Litter-20261203/exports`, signed off 2026-12-04 (Blender 4.5.17
+ numpy, no third-party textures or models; see ground-provenance.json). Only the files in INPUTS are read, each pinned by
SHA-256 (the same values as the pack's PACKAGE-SHA256.txt).

What it embeds (one block, decoded once per page with atob / Image; no fetch, no new route, no binary file in the repo)
  - ground tiles, 4 m: needle litter albedo and needle-moss albedo (sRGB, 1024 -> 512 px);
  - five scatter props (two moss cushions, mossy hummock, dead branch, litter clump) + their cut-out atlas (256 px);
  - the floor micro-relief, 20 m tile, 16-bit -> uint16 samples (512 -> 256 px, 7.8 cm texels), decoded to metres with the
    manifest's h_min / h_max;
  - the extraction rack strip mesh (4 m x 20 m, 218 vertices, 336 triangles, ruts along glTF Z at x = -1 / +1 m), its
    overlay albedo (RGB; the material is OPAQUE), OpenGL normal and roughness maps (1024 -> 512 px, 4 m repeat), and the
    rack micro-relief (16-bit, 256 x 1280 -> 128 x 640 px) that carries the ruts pressed into the floor relief.
Cones and twigs are not embedded (sub-pixel at stand scale; see NOT_EMBEDDED).

Usage (WSL/Linux python3):
  python3 -I pack-ground.py --exports "$CCF_WORKSHOP_DIR/Sitka-Ground-Litter-20261203/exports"
  (provenance records the folder as <asset-workshop>/..., never the local path)
  python3 -I pack-ground.py --exports <dir> --check     # verify geometry.js / ground-provenance.json are reproducible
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

LITTER = 'textures/sitka_needle_litter/sitka_needle_litter_1024_albedo.png'
MOSS = 'textures/sitka_needle_moss/sitka_needle_moss_1024_albedo.png'
ATLAS = 'textures/sitka_floor_scatter_atlas/sitka_floor_scatter_atlas_1024_albedo.png'
SCATTER_GLB = 'glb/sitka_floor_scatter_pack.glb'
RACK_GLB = 'glb/sitka_extraction_rack_strip.glb'
RACK_ALBEDO = 'textures/sitka_rack_overlay_1024_albedo.png'
RACK_NORMAL = 'textures/sitka_rack_overlay_1024_normal.png'
RACK_ROUGH = 'textures/sitka_rack_overlay_1024_roughness.png'
FLOOR_RELIEF = 'textures/sitka_floor_microrelief_height_16bit.png'
RACK_RELIEF = 'textures/sitka_rack_microrelief_height.png'
INPUTS = {
    'asset-manifest.json': 'd3f10b75aca695de520948b79f743c7df836d2c6b9cd148218e5f3b29b087c2f',
    SCATTER_GLB: '1823f4410b25ad53ea0df6beafb3e4eaec651a45d9fb19698458753df299b65d',
    RACK_GLB: 'ca61a8a3076c484a7c785815830ef6232efa60142b19b48db231108584bc09a8',
    LITTER: '030b8fac4df0085fdb7cd4f16f5d93ded1e6e98fe3204bd938e8dc6518d6012a',
    MOSS: 'f4458af3db9f599ad4853b39d3e828b8a98b7f9acfcaf7009c0af8e77654a223',
    ATLAS: '3412fc87faa9a1299081248d6f3c7f42617c3e6b1dc23491eb26b7dc4b6af028',
    RACK_ALBEDO: '4d7aa1d86a3ff021ea7dc85c305b8838c36ce4aa44f221b55889747e9643d61e',
    RACK_NORMAL: 'e58c090833525487eae04227be4766a91fd03a06ddc8d694d3ab97a4b01984a1',
    RACK_ROUGH: '911cb157fcedd36a5f8778decf4075ba0230510c4cb18c4460a85879b076f259',
    FLOOR_RELIEF: '7ba57dd819b3a3e9ec387060fcca91054449b78db77783325700c0a25f06482d',
    RACK_RELIEF: '6008098dca5fc63210907b606f6c24697bc2c7ccbe92b1ab76eda4142d0b12c1',
}
# (key, source, downsample factor, role) -> embedded PNG textures.
TEXTURES = (
    ('sitka-floor', LITTER, 2, 'color'),
    ('sitka-floor-moss', MOSS, 2, 'color'),
    ('sitka-floor-scatter', ATLAS, 4, 'cutout'),
    ('sitka-rack-albedo', RACK_ALBEDO, 2, 'color'),
    ('sitka-rack-normal', RACK_NORMAL, 2, 'normal'),
    ('sitka-rack-roughness', RACK_ROUGH, 2, 'data'),
)
RELIEF_DOWNSAMPLE = 2  # 16-bit heightmaps: box-averaged 2 x 2 (floor 7.8 cm texels, rack 3.1 cm texels)

# Visual calibration (workshop render 01u), per square metre of stand floor. Not measured, not simulated, not tied to any
# engine state: presentation only.
PROPS = {
    'sitka_moss_a': 0.035,
    'sitka_moss_b': 0.035,
    'sitka_hummock_moss': 0.018,
    'sitka_branch_dead_a': 0.03,
    'sitka_litter_clump_a': 0.04,
}
NOT_EMBEDDED = {
    'cones-and-twigs': 'sitka_cone_a/b/c and sitka_twig_a/b/c are 5-38 cm long: sub-pixel at the angled stand view and about '
                       '1.5 cones/m2 would double the scene triangle count; the needle-litter texture already shows twig '
                       'fragments.',
    'ground-normal-roughness-height': 'the ground stays a diffuse MeshLambertMaterial; its shape comes from the engine '
                                      'elevations plus the display-only floor micro-relief, so per-texel height / normal '
                                      'maps of the litter tiles would add cost without changing what the stand view shows.',
    '2048-masters-and-webp': 'the 1024 web set is the source; 512 px is enough at stand scale and keeps the repository '
                             'footprint small. WebP copies are duplicates of the PNGs.',
    'rack-normal-directx': 'Three.js expects OpenGL (+Y) normal maps; the DirectX copy is the same data with green flipped.',
}
BEGIN_MARK = '// ==== BEGIN GENERATED GROUND PAYLOAD'
END_MARK = '// ==== END GENERATED GROUND PAYLOAD ==== //'


def die(msg):
    sys.stderr.write('PACK-GROUND FAIL: ' + msg + '\n')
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


def png_decode_any(data):
    """Non-interlaced PNG, 8-bit grey / RGB / RGBA or 16-bit grey. Returns (w, h, channels, depth, samples list)."""
    if data[:8] != b'\x89PNG\r\n\x1a\n':
        die('not a PNG')
    off, idat, hdr = 8, bytearray(), None
    while off < len(data):
        ln, = struct.unpack_from('>I', data, off)
        typ, body = data[off + 4:off + 8], data[off + 8:off + 8 + ln]
        off += 12 + ln
        if typ == b'IHDR':
            hdr = struct.unpack('>IIBBBBB', body)
        elif typ == b'IDAT':
            idat.extend(body)
        elif typ == b'IEND':
            break
    w, h, depth, ctype, _, _, interlace = hdr
    ch = {0: 1, 2: 3, 6: 4}.get(ctype)
    if interlace or ch is None or depth not in (8, 16) or (depth == 16 and ch != 1):
        die('unsupported PNG depth=%d ctype=%d interlace=%d' % (depth, ctype, interlace))
    bpp = ch * depth // 8
    stride = w * bpp
    raw = zlib.decompress(bytes(idat))
    out = bytearray(h * stride)
    prev = bytearray(stride)
    pos = 0
    for y in range(h):
        ft = raw[pos]
        line = bytearray(raw[pos + 1:pos + 1 + stride])
        pos += 1 + stride
        for i in range(stride):
            a = line[i - bpp] if i >= bpp else 0
            b = prev[i]
            if ft == 1:
                line[i] = (line[i] + a) & 255
            elif ft == 2:
                line[i] = (line[i] + b) & 255
            elif ft == 3:
                line[i] = (line[i] + ((a + b) >> 1)) & 255
            elif ft == 4:
                c = prev[i - bpp] if i >= bpp else 0
                p = a + b - c
                pa_, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                line[i] = (line[i] + (a if (pa_ <= pb and pa_ <= pc) else (b if pb <= pc else c))) & 255
        out[y * stride:(y + 1) * stride] = line
        prev = line
    if depth == 16:
        return w, h, 1, 16, list(struct.unpack('>%dH' % (w * h), bytes(out)))
    return w, h, ch, 8, out


def box16(w, h, samples, f):
    nw, nh = w // f, h // f
    out = []
    for y in range(nh):
        for x in range(nw):
            acc = 0
            for dy in range(f):
                row = (y * f + dy) * w + x * f
                acc += sum(samples[row:row + f])
            out.append(int(round(acc / (f * f))))
    return nw, nh, out


def glb_mesh(glb_bytes, name, want_tris=None):
    doc, blob = pa.parse_glb(glb_bytes)
    nodes = {n['name']: n for n in doc['nodes']}
    if name not in nodes:
        die('node %s not in GLB' % name)
    node = nodes[name]
    for key in ('matrix', 'translation', 'rotation', 'scale', 'children'):
        if key in node:
            die('node %s has %s; only identity node transforms are supported' % (name, key))
    mesh = doc['meshes'][node['mesh']]
    if len(mesh['primitives']) != 1 or mesh['primitives'][0].get('mode', 4) != 4:
        die('%s: expected one triangle primitive' % name)
    p = mesh['primitives'][0]
    pos, _ = pa.read_accessor(doc, blob, p['attributes']['POSITION'])
    nrm, _ = pa.read_accessor(doc, blob, p['attributes']['NORMAL'])
    uv, _ = pa.read_accessor(doc, blob, p['attributes']['TEXCOORD_0'])
    idx, _ = pa.read_accessor(doc, blob, p['indices'])
    if want_tris is not None and len(idx) // 3 != want_tris:
        die('%s triangle count %d != manifest %d' % (name, len(idx) // 3, want_tris))
    embedded = {}
    for im in doc.get('images', []):
        bv = doc['bufferViews'][im['bufferView']]
        embedded[im['name']] = blob[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
    return doc, {'pos': pos, 'nrm': nrm, 'uv': uv, 'idx': idx}, embedded


def add_mesh(blob, m):
    vc = len(m['pos']) // 3
    qpos, plo, phi = pa.quantise(m['pos'], 3)
    quv, ulo, uhi = pa.quantise(m['uv'], 2)
    return {'vertexCount': vc, 'indexCount': len(m['idx']),
            'position': blob.add('u16', qpos), 'positionMin': plo, 'positionMax': phi,
            'normal': blob.add('i8', pa.pack_normals(m['nrm'])),
            'uv': blob.add('u16', quv), 'uvMin': ulo, 'uvMax': uhi,
            'index': blob.add('u16', pa.pack_indices(m['idx'], vc))}


def scatter(data, manifest, blob):
    doc, _, embedded = glb_mesh(data[SCATTER_GLB], next(iter(PROPS)))
    if len(doc.get('materials', [])) != 1 or doc['materials'][0].get('alphaMode') != 'MASK':
        die('expected exactly one alpha-masked atlas material in the scatter pack')
    if pa.sha256(embedded.get(os.path.splitext(os.path.basename(ATLAS))[0], b'')) != INPUTS[ATLAS]:
        die('GLB-embedded atlas albedo is not byte-identical to ' + ATLAS)
    props, stats = {}, {}
    for name, density in PROPS.items():
        entry = manifest['scatter_props'][name]
        _, m, _ = glb_mesh(data[SCATTER_GLB], name, entry['triangles'])
        xs, ys, zs = m['pos'][0::3], m['pos'][1::3], m['pos'][2::3]
        dims = {'length_x': max(xs) - min(xs), 'width_z_gltf': max(zs) - min(zs), 'height_y_gltf': max(ys) - min(ys)}
        for k, v in dims.items():
            if abs(v - entry['dimensions_m'][k]) > 2e-3:
                die('%s %s %.4f does not match manifest %.4f' % (name, k, v, entry['dimensions_m'][k]))
        props[name] = dict(add_mesh(blob, m), densityPerM2=density, triangles=len(m['idx']) // 3,
                           dimensionsM={k: round(v, 4) for k, v in dims.items()},
                           footprintRadiusM=round(max(math.hypot(xs[i], zs[i]) for i in range(len(xs))), 4))
        stats[name] = {'triangles': props[name]['triangles'], 'densityPerM2': density, 'dimensionsM': props[name]['dimensionsM'],
                       'description': entry['description']}
    return props, stats


def rack(data, manifest, blob):
    rc = manifest['extraction_rack_corridor']
    _, m, embedded = glb_mesh(data[RACK_GLB], 'sitka_extraction_rack_strip', rc['mesh']['triangles'])
    if len(m['pos']) // 3 != rc['mesh']['vertices']:
        die('rack strip vertex count %d != manifest %d' % (len(m['pos']) // 3, rc['mesh']['vertices']))
    xs, zs = m['pos'][0::3], m['pos'][2::3]
    if abs(min(xs) + rc['dimensions_m']['width_x'] / 2) > 1e-4 or abs(max(xs) - rc['dimensions_m']['width_x'] / 2) > 1e-4:
        die('rack strip width does not match the manifest')
    if abs(max(zs) - min(zs) - rc['dimensions_m']['length_z_gltf']) > 1e-4:
        die('rack strip length does not match the manifest')
    # The GLB embeds the 1024 web overlay set. Albedo and normal must be the same bytes as the standalone PNGs packed below;
    # the GLB roughness is a glTF metallic-roughness image (roughness in G), so its G channel must equal the grey PNG.
    for src in (RACK_ALBEDO, RACK_NORMAL):
        if pa.sha256(embedded.get(os.path.splitext(os.path.basename(src))[0], b'')) != INPUTS[src]:
            die('GLB-embedded rack texture is not byte-identical to ' + src)
    gw, gh, gch, _, gpx = png_decode_any(embedded.get(os.path.splitext(os.path.basename(RACK_ROUGH))[0], b''))
    sw, sh, sch, _, spx = png_decode_any(data[RACK_ROUGH])
    green = gpx[1::gch] if gch > 1 else gpx
    if (gw, gh) != (sw, sh) or sch != 1 or bytes(green) != bytes(spx):
        die('GLB-embedded rack roughness (G channel) does not match ' + RACK_ROUGH)
    hm = rc['heightmap']
    w, h, _, _, samples = png_decode_any(data[RACK_RELIEF])
    if [w, h] != hm['size_px']:
        die('rack heightmap size %dx%d != manifest %s' % (w, h, hm['size_px']))
    rw, rh, rs = box16(w, h, samples, RELIEF_DOWNSAMPLE)
    return {
        'geometry': add_mesh(blob, m),
        'triangles': len(m['idx']) // 3,
        'widthM': rc['dimensions_m']['width_x'],
        'lengthM': rc['dimensions_m']['length_z_gltf'],
        'rutCentresM': rc['ruts']['centre_x_m'],
        'gaugeM': rc['ruts']['gauge_centre_to_centre_m'],
        'rutWidthM': rc['ruts']['width_m'],
        'corridorClearanceM': [3.5, 4.0],
        'edgeVertexSpacingM': rc['mesh']['layout']['edge_vertex_spacing_m'],
        'interiorRowSpacingM': rc['mesh']['layout']['interior_row_spacing_m'],
        'textureRepeatM': rc['textures']['repeat_m'],
        'textures': {'albedo': 'sitka-rack-albedo', 'normal': 'sitka-rack-normal', 'roughness': 'sitka-rack-roughness'},
        'relief': {'view': blob.add('u16', struct.pack('<%dH' % len(rs), *rs)), 'width': rw, 'height': rh,
                   'coversM': hm['covers_m'], 'hMinM': hm['h_min_m'], 'hMaxM': hm['h_max_m'],
                   'orientation': 'row 0 = glTF z -10 m (north end), column 0 = strip x -2 m'},
    }


def floor_relief(data, manifest, blob):
    mr = manifest['microrelief']
    w, h, _, _, samples = png_decode_any(data[FLOOR_RELIEF])
    if [w, h] != mr['size_px']:
        die('floor micro-relief size %dx%d != manifest %s' % (w, h, mr['size_px']))
    rw, rh, rs = box16(w, h, samples, RELIEF_DOWNSAMPLE)
    return {'view': blob.add('u16', struct.pack('<%dH' % len(rs), *rs)), 'width': rw, 'height': rh,
            'tileM': mr['tile_size_m'][0], 'hMinM': mr['h_min_m'], 'hMaxM': mr['h_max_m'], 'peakToPeakM': mr['peak_to_peak_m'],
            'reliefTone': mr['relief_tone'], 'orientation': 'row 0 = north edge of the tile, column 0 = west edge'}


def texture(data, key, src, factor, role):
    w0, h0, ch, _, px0 = png_decode_any(data[src])
    if ch == 1:  # grey roughness -> R = G = B (Three.js reads G)
        px0 = bytes(v for g in px0 for v in (g, g, g))
        ch = 3
    if role != 'cutout' and ch == 4:  # the rack material is OPAQUE: its albedo alpha is not used
        px0 = bytes(px0[i] for i in range(len(px0)) if i % 4 != 3)
        ch = 3
    w, h, ch, px = pa.downsample(w0, h0, ch, px0, factor, 'cutout' if role == 'cutout' else ('normal' if role == 'normal' else 'color'))
    if role == 'cutout':
        pa.dilate_transparent(w, h, px)
    png = pa.png_encode(w, h, ch, px)
    meta = {'width': w, 'height': h, 'channels': ch, 'meanHex': pa.mean_hex(w, h, ch, px),
            'colorSpace': 'srgb' if role in ('color', 'cutout') else 'linear', 'role': role, 'sha256': pa.sha256(png)}
    stat = {'key': key, 'role': role, 'size': '%dx%d' % (w, h), 'channels': ch, 'pngBytes': len(png), 'sha256': pa.sha256(png),
            'source': {'file': src, 'sha256': INPUTS[src]}, 'downsample': factor}
    return meta, 'data:image/png;base64,' + base64.b64encode(png).decode('ascii'), stat


def build(data):
    manifest = json.loads(data['asset-manifest.json'])
    blob = pa.Blob()
    props, prop_stats = scatter(data, manifest, blob)
    rack_meta = rack(data, manifest, blob)
    relief = floor_relief(data, manifest, blob)
    textures, tex_stats = {}, []
    for key, src, factor, role in TEXTURES:
        meta, uri, stat = texture(data, key, src, factor, role)
        textures[key] = {'meta': meta, 'uri': uri}
        tex_stats.append(stat)
    meta = {
        'format': 'ccf-view25d-ground/1',
        'source': {'pack': 'Sitka-Ground-Litter-20261203/exports', 'manifestSha256': INPUTS['asset-manifest.json'],
                   'files': {k: v for k, v in sorted(INPUTS.items())}},
        'ground': {'texture': 'sitka-floor', 'mossTexture': 'sitka-floor-moss', 'tileM': manifest['ground_materials']['tile_size_m'][0]},
        'scatter': {'texture': 'sitka-floor-scatter', 'alphaCutoff': 0.5, 'props': props},
        'relief': relief,
        'rack': rack_meta,
        'views': blob.views,
    }
    stats = {'textures': tex_stats, 'blobBytes': len(blob.data), 'dedupHits': blob.dedup_hits, 'props': prop_stats,
             'rack': {'triangles': rack_meta['triangles'], 'reliefSamples': '%dx%d' % (rack_meta['relief']['width'], rack_meta['relief']['height'])},
             'floorRelief': '%dx%d' % (relief['width'], relief['height'])}
    return meta, bytes(blob.data), textures, stats


def render_block(meta, blob_bytes, textures):
    lines = [BEGIN_MARK + ' (view25d/assets/pack-ground.py; regenerate, never edit by hand) ==== //',
             '// Offline conversion of the Sitka floor + extraction rack pack (manifest sha256 %s).' % meta['source']['manifestSha256'],
             '// Vertex data: positions/uvs uint16 quantised against per-mesh min/max, normals int8, indices uint16; heightmaps uint16.',
             'const GROUND_PAYLOAD_META = ' + json.dumps(meta, separators=(',', ':'), sort_keys=True) + ';']
    b64 = base64.b64encode(blob_bytes).decode('ascii')
    lines.append('const GROUND_PAYLOAD_BLOB_BASE64 = [')
    for i in range(0, len(b64), 4096):
        lines.append("  '" + b64[i:i + 4096] + "',")
    lines.append("].join('');")
    lines.append('const GROUND_PAYLOAD_TEXTURES = {')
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
    ap.add_argument('--exports', required=True)
    ap.add_argument('--geometry', default=os.path.join(HERE, '..', 'geometry.js'))
    ap.add_argument('--check', action='store_true', help='verify geometry.js and ground-provenance.json are reproducible; write nothing')
    args = ap.parse_args()

    data = read_inputs(args.exports)
    meta, blob_bytes, textures, stats = build(data)
    block = render_block(meta, blob_bytes, textures)
    geometry_path = os.path.normpath(args.geometry)
    # Isolated Python (-I) excludes the script directory from sys.path.
    binary = runpy.run_path(os.path.join(os.path.dirname(__file__), 'binary_packs.py'))
    old = binary['read'](geometry_path)
    new = splice(old, block)
    if '\r' in new or new.startswith('\ufeff'):
        die('CR/BOM in output')
    source_bytes = {k: len(v) for k, v in sorted(data.items())}
    provenance = {
        'generator': 'view25d/assets/pack-ground.py',
        'python': sys.version.split()[0],
        'zlib': zlib.ZLIB_VERSION,
        'command': 'python3 -I Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-ground.py --exports <Sitka-Ground-Litter-20261203/exports>',
        'source': {
            'pack': 'Sitka-Ground-Litter-20261203 (owner asset workshop; extraction rack approved 2026-12-04, sheets 06 / 07)',
            'exportsPath': '<asset-workshop>/Sitka-Ground-Litter-20261203/exports',
            'inputs': {k: v for k, v in sorted(INPUTS.items())},
            'inputBytes': source_bytes,
            'licenceNote': 'Original procedural work generated in Blender 4.5.17 LTS + numpy by the workshop scripts; no '
                           'third-party textures, models, HDRIs or scans (workshop reports/PROVENANCE-AND-LICENCES.md). '
                           'The owner reference photo used only for mean-colour calibration is NOT included here.',
        },
        'output': {
            'file': 'Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js (generated GROUND block only)',
            'generatedBlockBytes': len(block.encode('utf-8')),
            'generatedBlockSha256': pa.sha256(block.encode('utf-8')),
            'binaryBlobBytes': stats['blobBytes'],
            'embeddedTextureBytesPng': sum(t['pngBytes'] for t in stats['textures']),
        },
        'materialMapping': {
            'ground (Sitka-dominated racks)': 'MeshLambertMaterial map=sitka-floor blended with sitka-floor-moss by a slow '
                                              'presentation noise, one tile per 4 m; relief skin displaced by the floor '
                                              'micro-relief (display only, see geometry.js)',
            'scatter props': 'MeshLambertMaterial map=sitka-floor-scatter (sRGB), alphaTest 0.5, DoubleSide, instanced, not pickable',
            'extraction rack strip': 'MeshStandardMaterial map=sitka-rack-albedo (sRGB), normalMap=sitka-rack-normal (OpenGL), '
                                     'roughnessMap=sitka-rack-roughness, metalness 0, OPAQUE; 4 m texture repeat',
        },
        'scatterCalibration': 'Per-prop densities are visual calibration from workshop render 01u (not measured, not simulated).',
        'embeddedProps': stats['props'],
        'embeddedTextures': stats['textures'],
        'embeddedHeightmaps': {'floorRelief': stats['floorRelief'], 'rackRelief': stats['rack']['reliefSamples']},
        'rackStrip': {'triangles': stats['rack']['triangles']},
        'notEmbedded': NOT_EMBEDDED,
    }
    prov_path = os.path.join(HERE, 'ground-provenance.json')
    prov_text = json.dumps(provenance, indent=2, sort_keys=True) + '\n'
    if args.check:
        ok = new == old
        prov_ok = False
        if os.path.exists(prov_path):
            committed = json.loads(open(prov_path).read())
            prov_ok = all(committed.get(k) == provenance[k] for k in provenance if k not in ('python', 'zlib'))
        print('CHECK geometry.js generated GROUND block reproducible: %s' % ('PASS' if ok else 'FAIL'))
        print('CHECK ground-provenance.json matches (python/zlib ignored): %s' % ('PASS' if prov_ok else 'FAIL'))
        sys.exit(0 if (ok and prov_ok) else 1)
    binary['generate'](geometry_path, new)
    with open(prov_path, 'wb') as f:
        f.write(prov_text.encode('utf-8'))
    print('inputs verified: %d files' % len(INPUTS))
    for k, v in stats['props'].items():
        print('prop %-22s %3d tris  %.3f /m2  %s' % (k, v['triangles'], v['densityPerM2'], v['dimensionsM']))
    for t in stats['textures']:
        print('texture %-22s %s %7d bytes' % (t['key'], t['size'], t['pngBytes']))
    print('rack strip %d tris; rack relief %s; floor relief %s' % (stats['rack']['triangles'], stats['rack']['reliefSamples'], stats['floorRelief']))
    print('blob %d bytes; generated block %d bytes sha256 %s' % (stats['blobBytes'], provenance['output']['generatedBlockBytes'],
                                                             provenance['output']['generatedBlockSha256']))


if __name__ == '__main__':
    main()
