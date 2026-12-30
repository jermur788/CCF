#!/usr/bin/env python3
"""Scots pine Pass 4 needles: replaces only the foliage of the PINE block (cards and the two foliage maps).

The Pass 3 trunk, upper stem and branches are carried byte for byte. The needle maps are drawn here from scratch and the
cards are placed here from scratch, so there is no outside source and nothing to download.

Why: a Pass 3 card was 0.6 m wide but used only about a quarter of its 512-texel cell, so on the Stand Map every needle was far below one pixel and
averaged into flat shards. Its cards also had one random normal each and almost no light-to-dark range (0.67 to 1.0; Sitka
0.01 to 0.96), so a crown had no form. Here every cell is filled with bold needle tufts, and the cards sit on rounded pads
(where the Pass 3 foliage sat) with smooth pad normals, light tops and dark undersides.

  python3 -I -B pack-pine-needles.py            rebuild foliage in geometry.js, packs/pine.bin and pine-provenance.json
  python3 -I -B pack-pine-needles.py --check    write nothing; exit 0 when the committed files are what this script makes
  python3 -I -B pack-pine-needles.py --pass3 <dir with the old geometry.js and packs/pine.bin>
                                                also measure the pads again from the Pass 3 foliage (pine-needle-pads.json)
Needs Pillow for the maps. Pillow versions may compress PNG differently, so --check compares the decoded pixels.
"""
import argparse
import base64
import hashlib
import importlib.util
import io
import json
import math
import os
import random
import re
import runpy
import struct
import sys

from PIL import Image, ImageChops, ImageDraw
import PIL

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
_spec = importlib.util.spec_from_file_location('ccf_pack_pine', os.path.join(HERE, 'pack-pine.py'))
pine = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pine)
pa = pine.pa
binary = runpy.run_path(os.path.join(HERE, 'binary_packs.py'))

GEOMETRY = os.path.normpath(os.path.join(HERE, '..', 'geometry.js'))
PROVENANCE = os.path.join(HERE, 'pine-provenance.json')
PADS = os.path.join(HERE, 'pine-needle-pads.json')
PASS3_BIN_SHA256 = 'e57437e13638207d330ac6602aba55a6f9324e2a3ef95318a88e4d6f44c8ac14'
CARRY_SHA256 = '3650e04ba9b10dfece1635bb873fc14f8fc0b458de8941acefd54c83b6a48298'  # every carried trunk / branch primitive and bark map (carry_hash below)
VARIANTS = ('mature', 'dominant', 'suppressed')
FOLIAGE = 'scots-pine-foliage'
SEED = 20261230

# ---- Reading the block ------------------------------------------------------------------------------------------------------


def read_block(geometry_path):
    text = binary['read'](geometry_path)
    block = text[text.index(pine.BEGIN_MARK):text.index(pine.END_MARK)]
    meta = json.loads(re.search(r'const PINE_PAYLOAD_META = (.*);', block)[1])
    lines = iter(block.splitlines(keepends=True))
    blob, textures = None, {}
    for line in lines:
        if '_PAYLOAD_BLOB_BASE64 = [' in line:
            blob = base64.b64decode(binary['read_chunks'](lines))
        elif line.endswith(', uri: [\n'):
            key = json.loads(line.split(':', 1)[0])
            m = json.loads(re.search(r'meta: (\{.*\}), uri', line)[1])
            textures[key] = {'meta': m, 'uri': binary['read_chunks'](lines)}
    return text, meta, blob, textures


def view_bytes(meta, blob, i):
    _, offset, length = meta['views'][i]
    return blob[offset:offset + length]


def carry_hash(meta, blob, textures):
    h = hashlib.sha256()
    for v in VARIANTS:
        for p in meta['models']['scots-pine:%s:0' % v]['primitives']:
            if p['texture'] == FOLIAGE:
                continue
            h.update(json.dumps({k: x for k, x in p.items() if k not in ('position', 'normal', 'uv', 'color', 'index')}, sort_keys=True).encode())
            for k in ('position', 'normal', 'uv', 'color', 'index'):
                h.update(view_bytes(meta, blob, p[k]))
    for key in sorted(textures):
        if not key.startswith(FOLIAGE):
            h.update(key.encode() + textures[key]['uri'].encode())
    return h.hexdigest()


# ---- Pads: where the Pass 3 foliage sat --------------------------------------------------------------------------------------


def measure_pads(meta, blob):
    """Groups the Pass 3 card centres into rounded pads: [x, y, z, horizontal radius, half height]."""
    out = {}
    for v in VARIANTS:
        p = next(p for p in meta['models']['scots-pine:%s:0' % v]['primitives'] if p['texture'] == FOLIAGE)
        q = struct.unpack('<%dH' % (p['vertexCount'] * 3), view_bytes(meta, blob, p['position'])[:p['vertexCount'] * 6])
        pos = [p['positionMin'][i % 3] + n / 65535 * (p['positionMax'][i % 3] - p['positionMin'][i % 3]) for i, n in enumerate(q)]
        cards = [tuple(sum(pos[c * 12 + k * 3 + a] for k in range(4)) / 4 for a in range(3)) for c in range(len(pos) // 12)]
        rnd = random.Random(SEED + VARIANTS.index(v))
        # Farthest-point start, then k-means. Height counts more, so a pad is a flat cloud and not a ball.
        dist = lambda a, b: (a[0] - b[0]) ** 2 + (1.5 * (a[1] - b[1])) ** 2 + (a[2] - b[2]) ** 2
        centres = [cards[rnd.randrange(len(cards))]]
        near = [dist(c, centres[0]) for c in cards]
        while len(centres) < PAD_COUNT:
            centres.append(cards[max(range(len(cards)), key=near.__getitem__)])
            near = [min(n, dist(c, centres[-1])) for n, c in zip(near, cards)]
        for _ in range(30):
            groups = [[] for _ in centres]
            for c in cards:
                groups[min(range(len(centres)), key=lambda i: dist(c, centres[i]))].append(c)
            centres = [tuple(sum(c[a] for c in g) / len(g) for a in range(3)) if g else centres[i] for i, g in enumerate(groups)]
        pads = []
        for (x, y, z), g in zip(centres, groups):
            if len(g) < 12:
                continue
            spread = math.sqrt(sum((c[0] - x) ** 2 + (c[2] - z) ** 2 for c in g) / len(g))
            tall = math.sqrt(sum((c[1] - y) ** 2 for c in g) / len(g))
            pads.append([round(n, 3) for n in (x, y, z, min(1.05, max(0.55, spread * 1.2)), min(0.46, max(0.28, tall * 1.2)))])
        out[v] = sorted(pads)
    return out


PAD_COUNT = 40
CARDS_PER_M2 = 30      # cards per square metre of a pad's plan circle
TOP_M, LOW_M = 20.0, 10.95   # the crown stays inside the reference height and the Pass 3 foliage base
RADIUS_M = 3.45        # no card corner further out (Pass 3: 3.6 to 4.0)

norm = lambda v: (lambda n: (v[0] / n, v[1] / n, v[2] / n))(math.sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2) or 1)
cross = lambda a, b: (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
clamp = lambda x, lo=0.0, hi=1.0: min(hi, max(lo, x))


def build_cards(pads, seed):
    """Quads on the pads: tufts seen from their tips over the dome, and side sprays that point out round the rim."""
    rnd = random.Random(seed)
    pos, nrm, uv, col, idx = [], [], [], [], []
    axis_y = sum(p[1] for p in pads) / len(pads)
    for px, py, pz, r, h in pads:
        count = round(math.pi * r * r * CARDS_PER_M2)
        turn, lobe = rnd.random() * math.tau, rnd.random() * math.tau
        for i in range(count):
            t = (i + 0.5) / count
            up = 1 - 1.40 * t                            # dome from the top (1) to a little under the rim (-0.4)
            a = turn + i * 2.399963 + rnd.uniform(-0.25, 0.25)
            flat = math.sqrt(max(0.0, 1 - up * up))
            d = (math.cos(a) * flat, up, math.sin(a) * flat)
            rim = up < 0.42
            size = rnd.uniform(0.66, 0.90) * (0.92 if rim else 1.0)
            depth = rnd.uniform(0.78, 1.08) if rim else rnd.uniform(0.62, 1.0)
            depth *= 1 + 0.20 * math.sin(2 * a + lobe) + 0.16 * math.sin(3 * a - lobe)   # uneven outline, not a ball
            c = (px + d[0] * r * depth, py + d[1] * h * depth, pz + d[2] * r * depth)
            if rim:
                # Spray: the card's top edge points outwards, its face looks up and out.
                out = norm((math.cos(a), rnd.uniform(-0.05, 0.4), math.sin(a)))
                face = norm((math.cos(a) * 0.55 + rnd.uniform(-0.35, 0.35), 1.0, math.sin(a) * 0.55 + rnd.uniform(-0.35, 0.35)))
                right = norm(cross(out, face))
                top = norm(cross(face, right))
                cell = (rnd.randrange(2), 1)
            else:
                face = norm((d[0] + rnd.uniform(-0.45, 0.45), d[1] + 0.35, d[2] + rnd.uniform(-0.45, 0.45)))
                roll = rnd.random() * math.tau
                side = norm(cross((0.0, 0.0, 1.0) if abs(face[2]) < 0.8 else (1.0, 0.0, 0.0), face))
                other = cross(face, side)
                right = tuple(side[k] * math.cos(roll) + other[k] * math.sin(roll) for k in range(3))
                top = cross(face, right)
                cell = (rnd.randrange(2), 0)
            flip = rnd.random() < 0.5
            corners = [[c[k] + (right[k] * sx + top[k] * sy) * size / 2 for k in range(3)] for sx, sy in ((-1, 1), (1, 1), (-1, -1), (1, -1))]
            reach = max(math.hypot(q[0], q[2]) for q in corners)
            pull = min(1.0, RADIUS_M / reach)
            drop = min(0.0, TOP_M - max(q[1] for q in corners)) + max(0.0, LOW_M - min(q[1] for q in corners))
            base = len(pos) // 3
            tone = rnd.uniform(0.66, 1.0)
            for k, q in enumerate(corners):
                q = (q[0] * pull, q[1] + drop, q[2] * pull)
                pos += q
                local = ((q[0] - px) / r, (q[1] - py) / h, (q[2] - pz) / r)
                # Smooth pad normal, leaning up: neighbouring cards share the light and the pad reads as one rounded cloud.
                nrm += norm((local[0] * 0.75 + face[0] * 0.25, max(local[1], -0.6) * 0.8 + 0.55 + face[1] * 0.25, local[2] * 0.75 + face[2] * 0.25))
                lit = clamp((local[1] + 0.75) / 1.75)     # dark under the pad, light on top
                lit = lit * lit * (3 - 2 * lit)
                outer = clamp((math.hypot(q[0], q[2]) / 2.6 + max(0.0, q[1] - axis_y) / 4.5))
                shade = (0.10 + 0.90 * lit) * (0.45 + 0.55 * outer) * tone
                col += (clamp(shade * 0.98), clamp(shade), clamp(shade * (0.96 + 0.04 * lit)))
                u, v = (k % 2), (k // 2)
                uv += ((cell[0] + (1 - u if flip else u)) / 2, (cell[1] + v) / 2)
            # Front faces look along `face` so the outside of a pad is lit as a front.
            idx += (base, base + 2, base + 1, base + 1, base + 2, base + 3)
    return pos, nrm, uv, col, idx


# ---- Needle maps ------------------------------------------------------------------------------------------------------------

CELL, SS, MARGIN = 512, 4, 12
NEEDLE_DARK, NEEDLE_MID, NEEDLE_LIGHT = (26, 38, 30), (84, 107, 80), (178, 198, 154)
TWIG, BUD = (128, 84, 54), (150, 98, 62)
mix = lambda a, b, t: tuple(a[k] + (b[k] - a[k]) * t for k in range(3))


def needle_colour(t, rnd):
    c = mix(NEEDLE_DARK, NEEDLE_MID, t * 2) if t < 0.5 else mix(NEEDLE_MID, NEEDLE_LIGHT, t * 2 - 1)
    warm = rnd.uniform(-0.05, 0.05)
    return (c[0] * (1 + warm), c[1], c[2] * (1 - warm))


def tuft(strokes, rnd, tip, axis, length, reach, twig=True):
    """One pine shoot: needles in small bundles all round the last part of a twig, longest pointing forward.
    Coordinates are cell units (0..1, y up) with z towards the viewer."""
    axis = norm(axis)
    side = norm(cross(axis, (0.0, 0.0, 1.0) if abs(axis[2]) < 0.9 else (1.0, 0.0, 0.0)))
    other = cross(axis, side)
    if twig:
        strokes.append((tip[2] - length - 0.02, 'twig', tuple(tip[k] - axis[k] * length for k in range(3)), tip, 0.008, 0.45))
    bundles = 30
    for i in range(bundles):
        s = i / (bundles - 1)                                   # 0 = back of the shoot, 1 = its tip
        a = i * 2.399963 + rnd.uniform(-0.2, 0.2)
        spread = math.radians(74 - 52 * s + rnd.uniform(-7, 7))
        radial = tuple(side[k] * math.cos(a) + other[k] * math.sin(a) for k in range(3))
        d = tuple(axis[k] * math.cos(spread) + radial[k] * math.sin(spread) for k in range(3))
        root = tuple(tip[k] - axis[k] * length * (1 - s) for k in range(3))
        size = reach * (0.80 + 0.2 * math.sin(math.pi * s)) * rnd.uniform(0.85, 1.12)
        luck = rnd.random()
        for _ in range(3):                                      # a bundle: needles that nearly touch, so it holds when small
            e = norm(tuple(d[k] + rnd.uniform(-0.045, 0.045) for k in range(3)))
            end = tuple(root[k] + e[k] * size for k in range(3))
            strokes.append((root[2] * 0.4 + end[2] * 0.6, 'needle', root, end, rnd.uniform(0.010, 0.013), luck))


def cell_strokes(kind, seed):
    rnd = random.Random(seed)
    strokes, tufts = [], []
    if kind == 'dome':     # a pad seen from its shoot tips: a ring of tufts round higher ones
        for ring, count, z in ((0.235, 4, 0.0), (0.03, 1, 0.16)):
            for i in range(count):
                a = (i + rnd.uniform(-0.22, 0.22)) / count * math.tau + seed + ring * 9
                k = ring * rnd.uniform(0.9, 1.06)
                x, y = math.cos(a) * k, math.sin(a) * k
                tufts.append(((0.5 + x, 0.5 + y, z), (x * 2.6 + rnd.uniform(-0.2, 0.2), y * 2.6 + rnd.uniform(-0.2, 0.2), 0.62), 0.12, 0.262))
    else:                  # a spray seen from the side and above: forked shoots reaching up the cell
        strokes.append((-0.4, 'twig', (0.5, 0.02, -0.4), (0.5 + rnd.uniform(-0.05, 0.05), 0.46, -0.1), 0.014, 0.6))
        for x, y, lean, z in ((0.5, 0.72, 0.0, 0.14), (0.27, 0.56, -0.6, 0.0), (0.73, 0.54, 0.6, 0.02), (0.47, 0.38, -0.1, 0.06)):
            x, y = x + rnd.uniform(-0.03, 0.03), y + rnd.uniform(-0.03, 0.03)
            strokes.append((-0.35, 'twig', (0.5, max(0.06, y - 0.34), -0.35), (x, y - 0.03, z - 0.05), 0.008, 0.5))
            tufts.append(((x, y, z), (lean, 1.0 - abs(lean) * 0.35, 0.45), 0.15, 0.262))
    for tip, axis, length, reach in tufts:
        tuft(strokes, rnd, tip, axis, length, reach)
    strokes.sort(key=lambda s: s[0])
    return strokes, rnd


def draw_cell(kind, seed):
    n = CELL * SS
    colour, normal, alpha = Image.new('RGB', (n, n)), Image.new('RGB', (n, n), (128, 128, 255)), Image.new('L', (n, n))
    inks = [ImageDraw.Draw(i) for i in (colour, normal, alpha)]
    strokes, rnd = cell_strokes(kind, seed)
    lo, hi = strokes[0][0], strokes[-1][0]
    span, m = n - 2 * MARGIN * SS, MARGIN * SS
    for depth, part, a, b, width, luck in strokes:
        ax, ay, bx, by = m + a[0] * span, m + (1 - a[1]) * span, m + b[0] * span, m + (1 - b[1]) * span
        l = math.hypot(bx - ax, by - ay)
        w = width * span
        if l < 1:
            continue
        px, py = -(by - ay) / l * w / 2, (bx - ax) / l * w / 2
        high = clamp((depth - lo) / (hi - lo))
        for half in (1, -1):                                    # two halves: a lit and a shaded side, and a rounded normal
            if part == 'needle':
                t = clamp(0.04 + 0.84 * high ** 1.3 + 0.34 * (luck - 0.5) + 0.07 * half * (1 if py * half < 0 else -1))
                c = needle_colour(t, rnd)
                # Dark at the root, light towards the end: a tuft reads as a star with a dark heart.
                pieces = ((0.0, 0.42, 0.62, 0.95, 0.72), (0.42, 1.0, 0.95, 0.22, 1.12))
            else:
                c = mix(mix(TWIG, (40, 30, 24), 0.55), BUD, high)
                pieces = ((0.0, 1.0, 1.0, 0.75, 1.0),)
            for s0, s1, w0, w1, k in pieces:
                x0, y0, x1, y1 = ax + (bx - ax) * s0, ay + (by - ay) * s0, ax + (bx - ax) * s1, ay + (by - ay) * s1
                quad = [(x0, y0), (x0 + px * half * w0, y0 + py * half * w0), (x1 + px * half * w1, y1 + py * half * w1), (x1, y1)]
                nx, ny = (px * half / w * 1.1 + (b[0] - a[0]) * 1.6), (-py * half / w * 1.1 + (b[1] - a[1]) * 1.6)
                nn = norm((nx, ny, 1.0))
                inks[0].polygon(quad, fill=tuple(int(clamp(c[j] * k, 0, 255)) for j in range(3)))
                inks[1].polygon(quad, fill=tuple(int(round(128 + 127 * v)) for v in nn))
                inks[2].polygon(quad, fill=255)
    return colour, normal, alpha


def shrink(image, alpha):
    """Box-filters the drawn pixels only, then lets their colour spread under the clear ones so small mips stay clean."""
    rgba = image.copy()
    rgba.putalpha(alpha)
    rgba = rgba.convert('RGBa').resize((CELL, CELL), Image.BOX)
    levels = [rgba]
    while levels[-1].width > 1:
        levels.append(levels[-1].resize((levels[-1].width // 2,) * 2, Image.BOX))
    fill = levels[-1].convert('RGBA').convert('RGB')
    for level in reversed(levels[:-1]):
        fill = fill.resize(level.size, Image.BILINEAR)
        fill.paste(level.convert('RGBA').convert('RGB'), mask=level.getchannel('a').point(lambda v: min(255, v * 3)))
    return fill, rgba.getchannel('a')


def draw_maps():
    size = CELL * 2
    albedo, normals = Image.new('RGBA', (size, size)), Image.new('RGB', (size, size), (128, 128, 255))
    for i, (kind, seed) in enumerate((('dome', 1), ('dome', 2), ('spray', 3), ('spray', 4))):
        colour, normal, alpha = draw_cell(kind, SEED + seed)
        rgb, a = shrink(colour, alpha)
        rgb.putalpha(a)
        at = (i % 2 * CELL, i // 2 * CELL)
        albedo.paste(rgb, at)
        normals.paste(shrink(normal, alpha)[0], at)
    return {FOLIAGE: albedo, FOLIAGE + '-normal': normals}


def png(image):
    out = io.BytesIO()
    image.save(out, 'PNG', optimize=True)
    return out.getvalue()


# ---- Writing ----------------------------------------------------------------------------------------------------------------


def percentile(values, q):
    s = sorted(values)
    return round(s[min(len(s) - 1, int(q * len(s)))], 3)


def build(meta, blob, textures, pads, maps):
    out, models, stats = pa.Blob(), {}, []
    for number, v in enumerate(VARIANTS):
        key = 'scots-pine:%s:0' % v
        model = dict(meta['models'][key])
        prims = []
        for p in model['primitives']:
            q = dict(p)
            if p['texture'] != FOLIAGE:
                for k, kind in (('position', 'u16'), ('normal', 'i8'), ('uv', 'u16'), ('color', 'u16'), ('index', 'u16')):
                    q[k] = out.add(kind, view_bytes(meta, blob, p[k]))
            else:
                pos, nrm, uv, col, idx = build_cards(pads[v], SEED + 100 + number)
                qpos, plo, phi = pa.quantise(pos, 3)
                quv, ulo, uhi = pa.quantise(uv, 2)
                qcol, clo, chi = pa.quantise(col, 3)
                q.update(vertexCount=len(pos) // 3, indexCount=len(idx), position=out.add('u16', qpos), positionMin=plo, positionMax=phi,
                         normal=out.add('i8', pa.pack_normals(nrm)), uv=out.add('u16', quv), uvMin=ulo, uvMax=uhi,
                         color=out.add('u16', qcol), colorMin=clo, colorMax=chi, index=out.add('u16', pa.pack_indices(idx, len(pos) // 3)))
                stats.append({'key': key, 'pads': len(pads[v]), 'cards': len(idx) // 6, 'foliageYMin': round(min(pos[1::3]), 3), 'foliageYMax': round(max(pos[1::3]), 3),
                              'foliageRadiusP99': percentile([math.hypot(pos[i], pos[i + 2]) for i in range(0, len(pos), 3)], 0.99),
                              'foliageRadiusMax': round(max(math.hypot(pos[i], pos[i + 2]) for i in range(0, len(pos), 3)), 3)})
            prims.append(q)
        model['primitives'] = prims
        model['triangles'] = sum(p['indexCount'] for p in prims) // 3
        models[key] = model
        stats[-1]['triangles'] = model['triangles']
    meta = dict(meta, views=out.views, models=models, source=dict(meta['source'], needles='Pass 4 (pack-pine-needles.py)'))
    textures = dict(textures)
    for key, raw in maps.items():
        w, h, ch, px = pa.png_decode(raw)
        textures[key] = {'meta': dict(textures[key]['meta'], sha256=pa.sha256(raw), meanHex=pa.mean_hex(w, h, ch, px), width=w, height=h, channels=ch),
                         'uri': 'data:image/png;base64,' + base64.b64encode(raw).decode()}
    return meta, bytes(out.data), textures, stats


def provenance_of(old, stats, textures, blob, block):
    p = {k: v for k, v in old.items() if k != 'needles'}
    p['generator'] = 'view25d/assets/pack-pine.py (bark, stem, branches), then view25d/assets/pack-pine-needles.py (foliage)'
    p['embeddedModels'] = [m for m in old['embeddedModels'] if m['key'].endswith(':0')]
    p['materialMapping'] = dict(old['materialMapping'], **{'Crown/M_PineFoliage_1k': 'scots-pine-foliage: the Pass 4 needle maps; same material settings (alphaTest 0.45, '
                                'normal scale 0.8, DoubleSide, vertexColors) with the daylight balance in geometry.js'})
    p['notEmbedded'] = dict(old['notEmbedded'], lod1And2='Never drawn (close-up LOD0 only) and tied to the Pass 3 foliage map, so Pass 4 drops them.')
    raw = {k: base64.b64decode(t['uri'].split(',', 1)[1]) for k, t in textures.items()}
    p['embeddedTextures'] = [t for t in old['embeddedTextures'] if not t['key'].startswith(FOLIAGE)] + [
        {'key': k, 'file': 'drawn by pack-pine-needles.py', 'sha256': pa.sha256(raw[k]), 'bytes': len(raw[k]), 'size': '1024x1024',
         'channels': textures[k]['meta']['channels'], 'role': textures[k]['meta']['role'], 'mime': 'image/png'} for k in (FOLIAGE, FOLIAGE + '-normal')]
    p['needles'] = {
        'pass': 'Scots pine Pass 4 needles, 2026-12-30',
        'command': 'python3 -I -B pack-pine-needles.py   (--check to verify)',
        'licence': 'Original work made in this repository: maps drawn and cards placed by pack-pine-needles.py. No outside image, model or download.',
        'pads': 'pine-needle-pads.json: where the Pass 3 foliage (owner workshop, original work) sat, as rounded pads',
        'carriedSha256': CARRY_SHA256,
        'models': stats,
    }
    p['output'] = {'file': old['output']['file'], 'generatedBlockBytes': len(block.encode()), 'generatedBlockSha256': pa.sha256(block.encode()),
                   'binaryBlobBytes': len(blob), 'embeddedTextureBytes': sum(len(r) for r in raw.values())}
    return p


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--check', action='store_true')
    ap.add_argument('--pass3', help='folder with the Pass 3 geometry.js and packs/pine.bin')
    ap.add_argument('--preview', help='also save the two maps in this folder')
    args = ap.parse_args()
    if args.pass3:
        if pa.sha256(open(os.path.join(args.pass3, 'packs', 'pine.bin'), 'rb').read()) != PASS3_BIN_SHA256:
            pine.die('that pine.bin is not the pinned Pass 3 pack')
        _, meta3, blob3, _ = read_block(os.path.join(args.pass3, 'geometry.js'))
        measured = json.dumps(measure_pads(meta3, blob3)).replace('], [', '],\n  [').replace('"dominant"', '\n"dominant"').replace('"suppressed"', '\n"suppressed"') + '\n'
        if args.check:
            if open(PADS).read() != measured:
                pine.die('pine-needle-pads.json is not what the Pass 3 foliage gives')
            print('CHECK pine-needle-pads.json from Pass 3: PASS')
        else:
            open(PADS, 'w').write(measured)
    pads = json.load(open(PADS))
    text, meta, blob, textures = read_block(GEOMETRY)
    carried = carry_hash(meta, blob, textures)
    if carried != CARRY_SHA256:
        pine.die('carried trunk, branch or bark data changed: ' + carried)
    images = draw_maps()
    maps = {k: png(i) for k, i in images.items()}
    if args.preview:
        for k, i in images.items():
            i.save(os.path.join(args.preview, k + '.png'))
    if args.check:
        for k, image in images.items():
            raw = base64.b64decode(textures[k]['uri'].split(',', 1)[1])
            if pa.sha256(raw) != textures[k]['meta']['sha256']:
                pine.die(k + ' does not match its recorded hash')
            kept = Image.open(io.BytesIO(raw))
            if kept.mode != image.mode or ImageChops.difference(kept, image).getbbox(alpha_only=False):
                pine.die('%s pixels differ from the ones drawn here (Pillow %s)' % (k, PIL.__version__))
            maps[k] = raw
    meta, blob, textures, stats = build(meta, blob, textures, pads, maps)
    block = pine.render_block(meta, blob, textures).replace('(view25d/assets/pack-pine.py; regenerate, never edit by hand)', '(view25d/assets/pack-pine.py + pack-pine-needles.py; regenerate, never edit by hand)') \
        .replace('// Offline conversion of the approved Pass 3 Scots pine (nine GLBs + six 1k textures, each pinned by SHA-256).',
                 '// Pass 3 Scots pine stem, branches and bark (three LOD0 models) with the Pass 4 needles (cards and foliage maps).')
    old = json.load(open(PROVENANCE))
    prov = json.dumps(provenance_of(old, stats, textures, blob, block), indent=2, sort_keys=True) + '\n'
    new = pine.splice(text, block)
    if args.check:
        binary['generate'](GEOMETRY, new, check=True)
        if open(PROVENANCE).read() != prov:
            pine.die('pine-provenance.json is stale')
        print('CHECK carried stem, branches and bark; needle maps; cards; pine.bin; provenance: PASS')
        return
    binary['generate'](GEOMETRY, new)
    open(PROVENANCE, 'w').write(prov)
    for s in stats:
        print(json.dumps(s))
    print('pine.bin %d bytes; maps %s' % (len(blob) + sum(len(base64.b64decode(t['uri'].split(',', 1)[1])) for t in textures.values()), {k: len(v) for k, v in maps.items()}))


if __name__ == '__main__':
    main()
