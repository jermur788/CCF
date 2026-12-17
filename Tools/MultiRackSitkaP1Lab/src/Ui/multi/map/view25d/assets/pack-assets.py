#!/usr/bin/env python3
"""Offline converter: CCF_Woodland_Asset_Pack_V2 -> generated payload block inside view25d/geometry.js.

Standard library only (zipfile, json, struct, zlib, hashlib, base64). Nothing here runs in the browser.

What it does
  1. Verifies the archive SHA-256, the manifest SHA-256 and every manifest-listed file hash (51 GLB + 18 PNG).
  2. Parses the GLB files (glTF 2.0 binary: JSON chunk + BIN chunk) and extracts, per primitive, POSITION / NORMAL /
     TEXCOORD_0 / indices plus the node name (Trunk, Crown, ...) and material (texture name, alpha mode, sidedness).
     Node transforms are checked to be identity (they are, in V2) so vertex data is used as authored.
  3. Quantises vertex data (positions and UVs to 16-bit against a per-primitive range, normals to signed 8-bit) and
     de-duplicates identical buffers (e.g. index buffers and foliage UVs shared by the mature/dominant/suppressed
     variants, deadwood geometry shared across species).
  4. Decodes the PNG textures that the renderer actually samples, downsamples them (box filter; alpha-weighted colour
     with edge dilation for cut-out foliage so mipmaps do not bleed dark fringes; renormalised normal maps), builds one
     seamless forest-floor composite from the four supplied ground textures, and re-encodes them as PNG.
  5. Replaces the block between the BEGIN/END GENERATED ASSET PAYLOAD markers at the end of geometry.js and writes
     provenance.json + a retained copy of asset-manifest.json next to this script.

Usage (run from anywhere; WSL/Linux python3):
  python3 -I pack-assets.py --zip /path/CCF_Woodland_Asset_Pack_V2.zip            # regenerate in place
  python3 -I pack-assets.py --zip /path/CCF_Woodland_Asset_Pack_V2.zip --check    # verify geometry.js is reproducible
  python3 -I pack-assets.py --zip ... --stage-out /home/jer/.ccf-orch/staging/ccf-woodland-v2   # also stage models/textures
"""
import argparse
import base64
import hashlib
import io
import json
import math
import os
import runpy
import struct
import sys
import zipfile
import zlib

EXPECTED_ZIP_SHA256 = '652f108c6744117670db1ba4ee777e93a5e6a36103559561738c1aa0c80a1e24'
EXPECTED_ZIP_SIZE = 83371440
EXPECTED_MANIFEST_SHA256 = 'e755ea9e494674a555377bcef1c80d7e714c2f8f2d186682a645faac1cdf2b9c'
ROOT_PREFIX = 'CCF_Woodland_Asset_Pack_V2/'

SPECIES = ['sitka-spruce', 'sessile-oak', 'beech']
TREE_VARIANTS = ['mature', 'dominant', 'suppressed']  # stable visual variants only; not ecological classes
LODS = [0, 1, 2]
DEADWOOD_KINDS = ['stump-fresh', 'snag', 'fallen-log']
NOT_EMBEDDED = {
    'juvenile': 'MapFrame planted saplings carry height only (no DBH / crown radius / crown base), so the juvenile '
                'trunk/crown transform cannot be driven from existing state; existing sapling markers are kept.',
    'stump-decayed': 'Felled items expose no stump age/decay signal, so every stump uses the fresh asset.',
    'understorey': 'fern/bracken/bramble: existing frames carry understorey only as overlay-cell cover fractions; '
                   'mapping cover to plant instances would be a new presentation rule, so it is deferred.',
}

# Texture outputs: key -> (source file(s), kind, downsample factor)
TEXTURE_PLAN = {}
for _sp in SPECIES:
    TEXTURE_PLAN[_sp + '-bark'] = (['textures/%s-bark.png' % _sp], 'color', 3)
    TEXTURE_PLAN[_sp + '-bark-normal'] = (['textures/%s-bark-normal.png' % _sp], 'normal', 6)
    TEXTURE_PLAN[_sp + '-foliage'] = (['textures/%s-foliage.png' % _sp], 'cutout', 2)
TEXTURE_PLAN['cut-end'] = (['textures/cut-end.png'], 'color', 4)
TEXTURE_PLAN['forest-floor'] = (['textures/needle-litter.png', 'textures/moss.png', 'textures/leaf-litter.png',
                                 'textures/exposed-soil.png'], 'floor', 1)

BEGIN_MARK = '// ==== BEGIN GENERATED ASSET PAYLOAD'
END_MARK = '// ==== END GENERATED ASSET PAYLOAD ==== //'


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def die(msg):
    sys.stderr.write('PACK-ASSETS FAIL: ' + msg + '\n')
    sys.exit(1)


# ------------------------------------------------------------------------------------------------------------------
# Archive access + verification
# ------------------------------------------------------------------------------------------------------------------

class Pack:
    def __init__(self, zip_path):
        raw = open(zip_path, 'rb').read()
        self.zip_size = len(raw)
        self.zip_sha = sha256(raw)
        if self.zip_size != EXPECTED_ZIP_SIZE or self.zip_sha != EXPECTED_ZIP_SHA256:
            die('archive mismatch: size %d sha256 %s' % (self.zip_size, self.zip_sha))
        self.zf = zipfile.ZipFile(io.BytesIO(raw))
        bad = self.zf.testzip()
        if bad is not None:
            die('corrupt member ' + bad)
        self.manifest_bytes = self.read('asset-manifest.json')
        self.manifest_sha = sha256(self.manifest_bytes)
        if self.manifest_sha != EXPECTED_MANIFEST_SHA256:
            die('manifest sha256 mismatch ' + self.manifest_sha)
        self.manifest = json.loads(self.manifest_bytes)
        self.hash_entries = 0
        for entry in self.manifest['textures'] + self.manifest['assets']:
            got = sha256(self.read(entry['file']))
            if got != entry['sha256']:
                die('hash mismatch ' + entry['file'])
            self.hash_entries += 1
        names = self.zf.namelist()
        self.glb_count = sum(1 for n in names if n.endswith('.glb'))
        self.texture_png_count = sum(1 for n in names if n.startswith(ROOT_PREFIX + 'textures/') and n.endswith('.png'))
        if self.glb_count != 51 or self.texture_png_count != 18 or self.hash_entries != 69:
            die('inventory mismatch: %d GLB, %d texture PNG, %d hashed entries' % (self.glb_count, self.texture_png_count, self.hash_entries))
        self.assets = {e['file']: e for e in self.manifest['assets']}

    def read(self, rel):
        return self.zf.read(ROOT_PREFIX + rel)


# ------------------------------------------------------------------------------------------------------------------
# GLB parsing
# ------------------------------------------------------------------------------------------------------------------

COMP = {5126: ('f', 4), 5125: ('I', 4), 5123: ('H', 2), 5121: ('B', 1)}
NCOMP = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def parse_glb(data):
    magic, version, length = struct.unpack_from('<III', data, 0)
    if magic != 0x46546C67 or version != 2 or length != len(data):
        die('bad GLB header')
    off = 12
    doc = None
    blob = None
    while off < len(data):
        clen, ctype = struct.unpack_from('<II', data, off)
        off += 8
        if ctype == 0x4E4F534A:
            doc = json.loads(data[off:off + clen])
        elif ctype == 0x004E4942:
            blob = data[off:off + clen]
        off += clen
    return doc, blob


def read_accessor(doc, blob, index):
    acc = doc['accessors'][index]
    view = doc['bufferViews'][acc['bufferView']]
    fmt, size = COMP[acc['componentType']]
    n = NCOMP[acc['type']]
    stride = view.get('byteStride', 0)
    if stride and stride != size * n:
        die('interleaved buffers are not supported')
    start = view.get('byteOffset', 0) + acc.get('byteOffset', 0)
    vals = struct.unpack_from('<%d%s' % (acc['count'] * n, fmt), blob, start)
    return list(vals), n


def material_info(doc, mi):
    mat = doc['materials'][mi]
    tex_name = mat['name'].replace('.png', '')
    info = {
        'texture': tex_name,
        'alphaMode': mat.get('alphaMode', 'OPAQUE'),
        'alphaCutoff': mat.get('alphaCutoff'),
        'doubleSided': bool(mat.get('doubleSided', False)),
        'normalScale': mat['normalTexture'].get('scale', 1.0) if 'normalTexture' in mat else None,
        'roughness': mat.get('pbrMetallicRoughness', {}).get('roughnessFactor'),
    }
    return info


def glb_primitives(data):
    doc, blob = parse_glb(data)
    for node in doc['nodes']:
        for key in ('matrix', 'translation', 'rotation', 'scale', 'children'):
            if key in node:
                die('node %s has %s; only identity node transforms are supported' % (node.get('name'), key))
    if doc.get('extensionsUsed'):
        die('GLB extensions are not supported: %r' % doc['extensionsUsed'])
    images = {}
    for im in doc.get('images', []):
        bv = doc['bufferViews'][im['bufferView']]
        images[im['name'].replace('.png', '')] = blob[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
    prims = []
    for node in doc['nodes']:
        mesh = doc['meshes'][node['mesh']]
        for p in mesh['primitives']:
            if p.get('mode', 4) != 4:
                die('only triangle primitives are supported')
            pos, _ = read_accessor(doc, blob, p['attributes']['POSITION'])
            nrm, _ = read_accessor(doc, blob, p['attributes']['NORMAL'])
            uv, _ = read_accessor(doc, blob, p['attributes']['TEXCOORD_0'])
            idx, _ = read_accessor(doc, blob, p['indices'])
            prims.append({'node': node['name'], 'material': material_info(doc, p['material']),
                          'pos': pos, 'nrm': nrm, 'uv': uv, 'idx': idx})
    return prims, images


# ------------------------------------------------------------------------------------------------------------------
# Binary blob with de-duplicated views
# ------------------------------------------------------------------------------------------------------------------

class Blob:
    def __init__(self):
        self.data = bytearray()
        self.views = []
        self.by_hash = {}
        self.dedup_hits = 0
        self.dedup_bytes = 0

    def add(self, kind, payload):
        key = kind + ':' + sha256(payload)
        if key in self.by_hash:
            self.dedup_hits += 1
            self.dedup_bytes += len(payload)
            return self.by_hash[key]
        while len(self.data) % 4:
            self.data.append(0)
        view = len(self.views)
        self.views.append([kind, len(self.data), len(payload)])
        self.data.extend(payload)
        self.by_hash[key] = view
        return view


def quantise(values, comps):
    lo = [min(values[c::comps]) for c in range(comps)]
    hi = [max(values[c::comps]) for c in range(comps)]
    out = bytearray(len(values) * 2)
    for i, v in enumerate(values):
        c = i % comps
        span = hi[c] - lo[c]
        q = 0 if span <= 0 else int(round((v - lo[c]) / span * 65535.0))
        struct.pack_into('<H', out, i * 2, max(0, min(65535, q)))
    return bytes(out), lo, hi


def pack_normals(values):
    out = bytearray(len(values))
    for i in range(0, len(values), 3):
        x, y, z = values[i:i + 3]
        ln = math.sqrt(x * x + y * y + z * z) or 1.0
        for k, v in enumerate((x / ln, y / ln, z / ln)):
            q = int(round(v * 127.0))
            struct.pack_into('<b', out, i + k, max(-127, min(127, q)))
    return bytes(out)


def pack_indices(values, vertex_count):
    if vertex_count > 65535 or max(values) >= vertex_count:
        die('index range %d / %d' % (max(values), vertex_count))
    return struct.pack('<%dH' % len(values), *values)


# ------------------------------------------------------------------------------------------------------------------
# PNG codec (8-bit RGB/RGBA, non-interlaced)
# ------------------------------------------------------------------------------------------------------------------

def png_decode(data):
    if data[:8] != b'\x89PNG\r\n\x1a\n':
        die('not a PNG')
    off = 8
    idat = bytearray()
    w = h = ch = None
    while off < len(data):
        ln, = struct.unpack_from('>I', data, off)
        typ = data[off + 4:off + 8]
        body = data[off + 8:off + 8 + ln]
        off += 12 + ln
        if typ == b'IHDR':
            w, h, depth, ctype, _, _, interlace = struct.unpack('>IIBBBBB', body)
            if depth != 8 or interlace != 0 or ctype not in (2, 6):
                die('unsupported PNG format depth=%d ctype=%d interlace=%d' % (depth, ctype, interlace))
            ch = 3 if ctype == 2 else 4
        elif typ == b'IDAT':
            idat.extend(body)
        elif typ == b'IEND':
            break
    raw = zlib.decompress(bytes(idat))
    stride = w * ch
    out = bytearray(h * stride)
    prev = bytearray(stride)
    pos = 0
    for y in range(h):
        ft = raw[pos]
        line = bytearray(raw[pos + 1:pos + 1 + stride])
        pos += 1 + stride
        if ft == 1:
            for i in range(ch, stride):
                line[i] = (line[i] + line[i - ch]) & 255
        elif ft == 2:
            for i in range(stride):
                line[i] = (line[i] + prev[i]) & 255
        elif ft == 3:
            for i in range(stride):
                left = line[i - ch] if i >= ch else 0
                line[i] = (line[i] + ((left + prev[i]) >> 1)) & 255
        elif ft == 4:
            for i in range(stride):
                a = line[i - ch] if i >= ch else 0
                b = prev[i]
                c = prev[i - ch] if i >= ch else 0
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                pr = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                line[i] = (line[i] + pr) & 255
        elif ft != 0:
            die('bad PNG filter %d' % ft)
        out[y * stride:(y + 1) * stride] = line
        prev = line
    return w, h, ch, out


def png_encode(w, h, ch, px):
    stride = w * ch
    raw = bytearray()
    prev = bytearray(stride)
    for y in range(h):
        line = px[y * stride:(y + 1) * stride]
        best = None
        for ft in (0, 1, 2, 4):
            if ft == 0:
                f = bytes(line)
            elif ft == 1:
                f = bytes(line[i] if i < ch else (line[i] - line[i - ch]) & 255 for i in range(stride))
            elif ft == 2:
                f = bytes((line[i] - prev[i]) & 255 for i in range(stride))
            else:
                buf = bytearray(stride)
                for i in range(stride):
                    a = line[i - ch] if i >= ch else 0
                    b = prev[i]
                    c = prev[i - ch] if i >= ch else 0
                    p = a + b - c
                    pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                    pr = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                    buf[i] = (line[i] - pr) & 255
                f = bytes(buf)
            score = sum(v if v < 128 else 256 - v for v in f)
            if best is None or score < best[0]:
                best = (score, ft, f)
        raw.append(best[1])
        raw.extend(best[2])
        prev = line

    def chunk(t, body):
        return struct.pack('>I', len(body)) + t + body + struct.pack('>I', zlib.crc32(t + body) & 0xffffffff)
    ctype = 2 if ch == 3 else 6
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, ctype, 0, 0, 0)) +
            chunk(b'IDAT', zlib.compress(bytes(raw), 9)) + chunk(b'IEND', b''))


def downsample(w, h, ch, px, f, kind):
    nw, nh = w // f, h // f
    out = bytearray(nw * nh * ch)
    area = f * f
    for y in range(nh):
        for x in range(nw):
            acc = [0.0] * ch
            wsum = 0.0
            for dy in range(f):
                base = ((y * f + dy) * w + x * f) * ch
                for dx in range(f):
                    o = base + dx * ch
                    if kind == 'cutout':
                        a = px[o + 3]
                        acc[0] += px[o] * a
                        acc[1] += px[o + 1] * a
                        acc[2] += px[o + 2] * a
                        acc[3] += a
                        wsum += a
                    else:
                        for c in range(ch):
                            acc[c] += px[o + c]
            o = (y * nw + x) * ch
            if kind == 'cutout':
                if wsum > 0:
                    for c in range(3):
                        out[o + c] = int(round(acc[c] / wsum))
                out[o + 3] = int(round(acc[3] / area))
            elif kind == 'normal':
                v = [acc[c] / area / 255.0 * 2.0 - 1.0 for c in range(3)]
                ln = math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) or 1.0
                for c in range(3):
                    out[o + c] = max(0, min(255, int(round((v[c] / ln * 0.5 + 0.5) * 255.0))))
                if ch == 4:
                    out[o + 3] = 255
            else:
                for c in range(ch):
                    out[o + c] = int(round(acc[c] / area))
    return nw, nh, ch, out


def dilate_transparent(w, h, px, passes=6):
    # Fill RGB of fully transparent texels from opaque neighbours so bilinear/mipmap sampling near card edges blends
    # towards foliage colour instead of black. Alpha is untouched.
    filled = bytearray(1 if px[i * 4 + 3] > 0 else 0 for i in range(w * h))
    for _ in range(passes):
        nxt = bytearray(filled)
        for y in range(h):
            for x in range(w):
                i = y * w + x
                if filled[i]:
                    continue
                r = g = b = n = 0
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    xx, yy = x + dx, y + dy
                    if 0 <= xx < w and 0 <= yy < h and filled[yy * w + xx]:
                        j = (yy * w + xx) * 4
                        r += px[j]; g += px[j + 1]; b += px[j + 2]; n += 1
                if n:
                    o = i * 4
                    px[o] = r // n; px[o + 1] = g // n; px[o + 2] = b // n
                    nxt[i] = 1
        filled = nxt
    tot = [0, 0, 0]
    cnt = 0
    for i in range(w * h):
        if px[i * 4 + 3] >= 128:
            for c in range(3):
                tot[c] += px[i * 4 + c]
            cnt += 1
    mean = [t // max(1, cnt) for t in tot]
    for i in range(w * h):
        if not filled[i]:
            px[i * 4:i * 4 + 3] = bytes(mean)


def mean_hex(w, h, ch, px):
    # Alpha-weighted mean colour (diagnostics only: lets tests confirm the three species read as distinct tones).
    tot = [0.0, 0.0, 0.0]
    wsum = 0.0
    for i in range(w * h):
        a = px[i * ch + 3] / 255.0 if ch == 4 else 1.0
        for c in range(3):
            tot[c] += px[i * ch + c] * a
        wsum += a
    return '#%02x%02x%02x' % tuple(int(round(t / max(wsum, 1e-9))) for t in tot)


def alpha_coverage(w, h, px, threshold):
    t = threshold * 255.0
    return sum(1 for i in range(w * h) if px[i * 4 + 3] >= t) / float(w * h)


def periodic_noise(size, cells, seed):
    # Tileable value noise: lattice of cells x cells wrapped at the edges, smoothstep interpolation, deterministic hash.
    def lattice(ix, iy):
        h = (ix % cells) * 374761393 + (iy % cells) * 668265263 + seed * 1442695041
        h = (h ^ (h >> 13)) * 1274126177 & 0xffffffff
        return ((h ^ (h >> 16)) & 0xffff) / 65535.0
    out = [0.0] * (size * size)
    for y in range(size):
        fy = y * cells / size
        iy = int(fy)
        ty = fy - iy
        ty = ty * ty * (3 - 2 * ty)
        for x in range(size):
            fx = x * cells / size
            ix = int(fx)
            tx = fx - ix
            tx = tx * tx * (3 - 2 * tx)
            a = lattice(ix, iy) + (lattice(ix + 1, iy) - lattice(ix, iy)) * tx
            b = lattice(ix, iy + 1) + (lattice(ix + 1, iy + 1) - lattice(ix, iy + 1)) * tx
            out[y * size + x] = a + (b - a) * ty
    return out


def make_seamless(size, ch, px):
    # Blend the texture with a half-offset copy using a weight that is 1 in the centre and 0 at the borders: the
    # copy's own seam sits in the centre (hidden by weight 1) and its borders are the original's continuous interior.
    out = bytearray(len(px))
    half = size // 2
    for y in range(size):
        wy = 1.0 - abs((y + 0.5) / size * 2.0 - 1.0)
        for x in range(size):
            wx = 1.0 - abs((x + 0.5) / size * 2.0 - 1.0)
            wgt = min(1.0, 2.2 * min(wx, wy))
            o = (y * size + x) * ch
            s = (((y + half) % size) * size + (x + half) % size) * ch
            for c in range(ch):
                out[o + c] = int(round(px[o + c] * wgt + px[s + c] * (1.0 - wgt)))
    return out


def build_floor(pack):
    srcs = {}
    for name in ('needle-litter', 'moss', 'leaf-litter', 'exposed-soil'):
        w, h, ch, px = png_decode(pack.read('textures/%s.png' % name))
        if (w, h, ch) != (512, 512, 3):
            die('unexpected floor texture shape ' + name)
        srcs[name] = make_seamless(512, 3, px)
    size = 512
    moss_n = periodic_noise(size, 4, 11)
    leaf_n = periodic_noise(size, 5, 23)
    soil_n = periodic_noise(size, 9, 37)
    fine = periodic_noise(size, 16, 41)

    def ramp(v, a, b):
        t = (v - a) / (b - a)
        return 0.0 if t < 0 else 1.0 if t > 1 else t * t * (3 - 2 * t)
    out = bytearray(size * size * 3)
    for i in range(size * size):
        m = ramp(moss_n[i] * 0.8 + fine[i] * 0.2, 0.52, 0.70) * 0.85
        l = ramp(leaf_n[i] * 0.8 + fine[i] * 0.2, 0.60, 0.78) * 0.7
        s = ramp(soil_n[i], 0.80, 0.92) * 0.6
        o = i * 3
        for c in range(3):
            v = srcs['needle-litter'][o + c]
            v = v + (srcs['moss'][o + c] - v) * m
            v = v + (srcs['leaf-litter'][o + c] - v) * l
            v = v + (srcs['exposed-soil'][o + c] - v) * s
            out[o + c] = max(0, min(255, int(round(v))))
    return size, size, 3, out


# ------------------------------------------------------------------------------------------------------------------
# Payload assembly
# ------------------------------------------------------------------------------------------------------------------

def build_payload(pack):
    blob = Blob()
    models = {}
    model_stats = []
    embedded_images = {}

    def encode_prims(prims):
        out = []
        for p in prims:
            vc = len(p['pos']) // 3
            qpos, plo, phi = quantise(p['pos'], 3)
            quv, ulo, uhi = quantise(p['uv'], 2)
            out.append({
                'node': p['node'],
                'texture': p['material']['texture'],
                'alpha': p['material']['alphaMode'],
                'alphaCutoff': p['material']['alphaCutoff'],
                'doubleSided': p['material']['doubleSided'],
                'normalScale': p['material']['normalScale'],
                'vertexCount': vc,
                'indexCount': len(p['idx']),
                'position': blob.add('u16', qpos), 'positionMin': plo, 'positionMax': phi,
                'normal': blob.add('i8', pack_normals(p['nrm'])),
                'uv': blob.add('u16', quv), 'uvMin': ulo, 'uvMax': uhi,
                'index': blob.add('u16', pack_indices(p['idx'], vc)),
            })
        return out

    def measure_crown(prims):
        ys = [y for p in prims if p['node'] == 'Crown' for y in p['pos'][1::3]]
        rr = max(math.hypot(p['pos'][i], p['pos'][i + 2]) for p in prims if p['node'] == 'Crown' for i in range(0, len(p['pos']), 3))
        return min(ys), max(ys), rr

    for sp in SPECIES:
        for var in TREE_VARIANTS:
            for lod in LODS:
                rel = 'models/%s-%s-lod%d.glb' % (sp, var, lod)
                entry = pack.assets[rel]
                data = pack.read(rel)
                prims, images = glb_primitives(data)
                embedded_images.update({k: sha256(v) for k, v in images.items()})
                lo, hi, rr = measure_crown(prims)
                ref = {'heightM': entry['referenceHeightM'], 'dbhM': entry['referenceDbhM'],
                       'crownRadiusM': entry['referenceCrownRadiusM'], 'crownBaseM': entry['referenceCrownBaseM']}
                # The renderer's transform relies on these envelope facts; fail loudly if the art ever stops matching.
                if abs(lo - ref['crownBaseM']) > 1e-3 or abs(hi - ref['heightM']) > 1e-3 or abs(rr - ref['crownRadiusM']) > 1e-3:
                    die('%s crown envelope %.4f..%.4f r=%.4f does not match manifest %r' % (rel, lo, hi, rr, ref))
                tri = sum(len(p['idx']) for p in prims) // 3
                if tri != entry['triangles']:
                    die('%s triangle count %d != manifest %d' % (rel, tri, entry['triangles']))
                key = '%s:%s:%d' % (sp, var, lod)
                models[key] = {'kind': 'living-tree', 'speciesId': sp, 'variant': var, 'lod': lod, 'source': rel,
                               'sourceSha256': entry['sha256'], 'reference': ref, 'triangles': tri,
                               'primitives': encode_prims(prims)}
                model_stats.append({'key': key, 'source': rel, 'triangles': tri,
                                    'vertices': sum(len(p['pos']) // 3 for p in prims),
                                    'primitives': ['%s/%s' % (p['node'], p['material']['texture']) for p in prims]})
        for kind in DEADWOOD_KINDS:
            rel = 'models/%s-%s.glb' % (sp, kind)
            entry = pack.assets[rel]
            prims, images = glb_primitives(pack.read(rel))
            embedded_images.update({k: sha256(v) for k, v in images.items()})
            bark = prims[0]['pos']
            cut = prims[1]['pos']
            if kind == 'fallen-log':
                xs = bark[0::3]
                butt = max(math.hypot(bark[i + 1], bark[i + 2]) for i in range(0, len(bark), 3) if bark[i] < -2.99)
                tip = max(math.hypot(bark[i + 1], bark[i + 2]) for i in range(0, len(bark), 3) if bark[i] > 2.99)
                ref = {'lengthM': max(xs) - min(xs), 'buttRadiusM': butt, 'tipRadiusM': tip,
                       'midpointX': (max(xs) + min(xs)) / 2}
            elif kind == 'snag':
                ys = bark[1::3]
                ring = [math.hypot(bark[i] - 0.03, bark[i + 2]) for i in range(0, len(bark), 3) if abs(bark[i + 1] - 1.3) < 1e-4]
                ref = {'heightM': max(ys), 'dbhM': 2 * max(ring) if ring else None}
            else:
                top = max(cut[1::3])
                cut_r = max(math.hypot(cut[i] - 0.012, cut[i + 2]) for i in range(0, len(cut), 3))
                ref = {'cutHeightM': top, 'cutDiameterM': 2 * cut_r}
            tri = sum(len(p['idx']) for p in prims) // 3
            if tri != entry['triangles']:
                die('%s triangle count %d != manifest %d' % (rel, tri, entry['triangles']))
            key = '%s:%s' % (sp, kind)
            models[key] = {'kind': kind, 'speciesId': sp, 'source': rel, 'sourceSha256': entry['sha256'],
                           'reference': {k: (round(v, 6) if isinstance(v, float) else v) for k, v in ref.items()},
                           'triangles': tri, 'primitives': encode_prims(prims)}
            model_stats.append({'key': key, 'source': rel, 'triangles': tri,
                                'vertices': sum(len(p['pos']) // 3 for p in prims),
                                'primitives': ['%s/%s' % (p['node'], p['material']['texture']) for p in prims]})

    # Textures actually sampled by the renderer.
    used_textures = set()
    for m in models.values():
        for p in m['primitives']:
            used_textures.add(p['texture'])
            if p['normalScale'] is not None:
                used_textures.add(p['texture'] + '-normal')
    used_textures.add('forest-floor')
    textures = {}
    tex_stats = []
    for key in sorted(used_textures):
        if key not in TEXTURE_PLAN:
            die('no texture plan for ' + key)
        files, kind, factor = TEXTURE_PLAN[key]
        if kind == 'floor':
            w, h, ch, px = build_floor(pack)
        else:
            w0, h0, ch, px0 = png_decode(pack.read(files[0]))
            w, h, ch, px = downsample(w0, h0, ch, px0, factor, kind)
            if kind == 'cutout':
                cov_src = alpha_coverage(w0, h0, px0, 0.35)
                dilate_transparent(w, h, px)
        png = png_encode(w, h, ch, px)
        textures[key] = {'width': w, 'height': h, 'channels': ch, 'meanHex': mean_hex(w, h, ch, px),
                         'colorSpace': 'linear' if kind == 'normal' else 'srgb',
                         'role': kind, 'sources': files, 'sha256': sha256(png),
                         'uri': 'data:image/png;base64,' + base64.b64encode(png).decode('ascii')}
        stat = {'key': key, 'role': kind, 'size': '%dx%d' % (w, h), 'channels': ch, 'pngBytes': len(png),
                'sha256': sha256(png), 'sources': [{'file': f, 'sha256': sha256(pack.read(f))} for f in files]}
        if kind == 'cutout':
            stat['alphaCoverage'] = {'source@0.35': round(cov_src, 4),
                                     'output@0.35': round(alpha_coverage(w, h, px, 0.35), 4),
                                     'output@0.40': round(alpha_coverage(w, h, px, 0.40), 4),
                                     'output@0.45': round(alpha_coverage(w, h, px, 0.45), 4),
                                     'output@0.50': round(alpha_coverage(w, h, px, 0.50), 4)}
        tex_stats.append(stat)

    # Cross-check: images embedded in the GLBs are byte-identical to the standalone texture PNGs.
    glb_vs_png = {}
    for name, digest in sorted(embedded_images.items()):
        glb_vs_png[name] = digest == sha256(pack.read('textures/%s.png' % name))

    meta = {
        'format': 'ccf-view25d-assets/1',
        'source': {'archive': 'CCF_Woodland_Asset_Pack_V2.zip', 'archiveSha256': pack.zip_sha,
                   'archiveBytes': pack.zip_size, 'manifestSha256': pack.manifest_sha},
        'views': blob.views,
        'models': models,
    }
    return meta, bytes(blob.data), textures, {
        'models': model_stats, 'textures': tex_stats, 'blobBytes': len(blob.data),
        'dedupHits': blob.dedup_hits, 'dedupBytesSaved': blob.dedup_bytes, 'glbImagesMatchTexturePngs': glb_vs_png,
    }


def render_block(meta, blob_bytes, textures):
    lines = []
    lines.append(BEGIN_MARK + ' (view25d/assets/pack-assets.py; regenerate, never edit by hand) ==== //')
    lines.append('// Offline conversion of CCF_Woodland_Asset_Pack_V2 (archive sha256 %s, manifest sha256 %s).'
                 % (meta['source']['archiveSha256'], meta['source']['manifestSha256']))
    lines.append('// Vertex data: positions/uvs uint16 quantised against per-primitive min/max, normals int8, indices uint16.')
    lines.append('const ASSET_PAYLOAD_META = ' + json.dumps(meta, separators=(',', ':'), sort_keys=True) + ';')
    b64 = base64.b64encode(blob_bytes).decode('ascii')
    lines.append('const ASSET_PAYLOAD_BLOB_BASE64 = [')
    for i in range(0, len(b64), 4096):
        lines.append("  '" + b64[i:i + 4096] + "',")
    lines.append("].join('');")
    lines.append('const ASSET_PAYLOAD_TEXTURES = {')
    for key in sorted(textures):
        t = textures[key]
        head = {k: t[k] for k in ('width', 'height', 'channels', 'colorSpace', 'meanHex', 'role', 'sha256')}
        lines.append('  ' + json.dumps(key) + ': { meta: ' + json.dumps(head, separators=(',', ':'), sort_keys=True) + ', uri: [')
        uri = t['uri']
        for i in range(0, len(uri), 4096):
            lines.append("    '" + uri[i:i + 4096] + "',")
        lines.append("  ].join('') },")
    lines.append('};')
    lines.append(END_MARK)
    return '\n'.join(lines) + '\n'


def splice(geometry_text, block):
    start = geometry_text.find(BEGIN_MARK)
    if start < 0:
        if not geometry_text.endswith('\n'):
            geometry_text += '\n'
        return geometry_text + '\n' + block
    end = geometry_text.find(END_MARK, start)
    if end < 0:
        die('BEGIN marker without END marker in geometry.js')
    end += len(END_MARK)
    if geometry_text[end:end + 1] == '\n':
        end += 1
    return geometry_text[:start] + block + geometry_text[end:]


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--zip', required=True)
    ap.add_argument('--geometry', default=os.path.join(here, '..', 'geometry.js'))
    ap.add_argument('--check', action='store_true', help='verify geometry.js and provenance.json are reproducible; write nothing')
    ap.add_argument('--stage-out', default=None, help='optional external dir: write assets/models + assets/textures copies')
    args = ap.parse_args()

    pack = Pack(args.zip)
    meta, blob_bytes, textures, stats = build_payload(pack)
    block = render_block(meta, blob_bytes, textures)
    geometry_path = os.path.normpath(args.geometry)
    # Isolated Python (-I) excludes the script directory from sys.path.
    binary = runpy.run_path(os.path.join(os.path.dirname(__file__), 'binary_packs.py'))
    old = binary['read'](geometry_path)
    new = splice(old, block)
    if '\r' in new or new.startswith('﻿'):
        die('CR/BOM in output')

    provenance = {
        'generator': 'view25d/assets/pack-assets.py',
        'python': sys.version.split()[0],
        'zlib': zlib.ZLIB_VERSION,
        'command': 'python3 -I Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-assets.py --zip <CCF_Woodland_Asset_Pack_V2.zip>',
        'source': {
            'archive': 'CCF_Woodland_Asset_Pack_V2.zip', 'archiveBytes': pack.zip_size, 'archiveSha256': pack.zip_sha,
            'manifestSha256': pack.manifest_sha, 'verifiedHashEntries': pack.hash_entries,
            'glbCount': pack.glb_count, 'texturePngCount': pack.texture_png_count,
            'licenceNote': 'Owner-supplied procedural art candidate (pack README: generated from the included Python '
                           'source; no downloaded models/textures; no exclusive-copyright or licence disposition '
                           'represented). Publication/licensing acceptance is a separate owner gate.',
        },
        'output': {
            'file': 'Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js (generated block only)',
            'generatedBlockBytes': len(block.encode('utf-8')),
            'generatedBlockSha256': sha256(block.encode('utf-8')),
            'binaryBlobBytes': stats['blobBytes'],
            'embeddedTextureBytesPng': sum(t['pngBytes'] for t in stats['textures']),
            'embeddedTextureBytesBase64': sum(len(textures[k]['uri']) for k in textures),
            'dedupHits': stats['dedupHits'], 'dedupBytesSaved': stats['dedupBytesSaved'],
        },
        'materialMapping': {
            'Trunk/<species>-bark': 'MeshLambertMaterial map=<species>-bark (sRGB) normalMap=<species>-bark-normal (linear, scale from GLB 0.7)',
            'Crown/<species>-bark': 'same bark material as Trunk (shared per species)',
            'Crown/<species>-foliage': 'MeshLambertMaterial map=<species>-foliage (sRGB), alpha cut-out (alphaTest), transparent=false, depthWrite=true, DoubleSide',
            '<deadwood>/<species>-bark': 'shared per-species bark material',
            '<deadwood>/cut-end': 'MeshLambertMaterial map=cut-end (sRGB)',
            'ground': 'MeshLambertMaterial map=forest-floor composite (needle-litter base + moss/leaf-litter/exposed-soil patches, made seamless offline)',
        },
        'embeddedModels': stats['models'],
        'embeddedTextures': stats['textures'],
        'glbImagesMatchTexturePngs': stats['glbImagesMatchTexturePngs'],
        'notEmbedded': NOT_EMBEDDED,
        'unusedTextures': sorted(set(e['file'] for e in pack.manifest['textures']) -
                                 set(f for k in textures for f in TEXTURE_PLAN[k][0])),
    }
    prov_path = os.path.join(here, 'provenance.json')
    prov_text = json.dumps(provenance, indent=2, sort_keys=True) + '\n'
    manifest_copy = os.path.join(here, 'asset-manifest.json')

    if args.check:
        ok = new == old
        # Everything except the runtime-dependent python/zlib version strings must match the committed provenance.
        prov_ok = False
        if os.path.exists(prov_path):
            committed = json.loads(open(prov_path).read())
            prov_ok = all(committed.get(k) == provenance[k] for k in provenance if k not in ('python', 'zlib'))
        man_ok = os.path.exists(manifest_copy) and sha256(open(manifest_copy, 'rb').read()) == pack.manifest_sha
        print('CHECK geometry.js generated block reproducible: %s' % ('PASS' if ok else 'FAIL'))
        print('CHECK provenance.json matches (output, source, embeddedModels, embeddedTextures, materialMapping, notEmbedded, ...; python/zlib ignored): %s' % ('PASS' if prov_ok else 'FAIL'))
        print('CHECK retained asset-manifest.json matches archive manifest: %s' % ('PASS' if man_ok else 'FAIL'))
        print('generated block sha256 %s (%d bytes)' % (provenance['output']['generatedBlockSha256'], provenance['output']['generatedBlockBytes']))
        sys.exit(0 if (ok and prov_ok and man_ok) else 1)

    binary['generate'](geometry_path, new)
    with open(prov_path, 'wb') as f:
        f.write(prov_text.encode('utf-8'))
    with open(manifest_copy, 'wb') as f:
        f.write(pack.manifest_bytes)
    if args.stage_out:
        for entry in pack.manifest['assets'] + pack.manifest['textures']:
            dst = os.path.join(args.stage_out, 'assets', entry['file'])
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            with open(dst, 'wb') as f:
                f.write(pack.read(entry['file']))
        with open(os.path.join(args.stage_out, 'asset-manifest.json'), 'wb') as f:
            f.write(pack.manifest_bytes)
    print('archive OK %s (%d bytes); manifest OK %s; %d hashed entries verified' % (pack.zip_sha, pack.zip_size, pack.manifest_sha, pack.hash_entries))
    print('models %d, blob %d bytes (dedup saved %d bytes over %d views)' % (len(stats['models']), stats['blobBytes'], stats['dedupBytesSaved'], stats['dedupHits']))
    for t in stats['textures']:
        print('texture %-26s %s %6d bytes %s' % (t['key'], t['size'], t['pngBytes'], json.dumps(t.get('alphaCoverage', ''))))
    print('generated block %d bytes sha256 %s' % (provenance['output']['generatedBlockBytes'], provenance['output']['generatedBlockSha256']))


if __name__ == '__main__':
    main()
