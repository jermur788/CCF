#!/usr/bin/env python3
"""Reproducible extraction of the /multi crown sprites and Sheet v2 icons (CCF-2D-CROWNUI-20261130).

Standard library only. Every crop rectangle lives in crops.json next to this script, so the output is fully determined
by (source PNG bytes, crops.json, this script). Running it twice gives byte-identical PNGs.

    python3 -I extract_sprites.py --sources <dir with the source boards> --out <src/Ui/multi/art> [--provenance <md>]

The source boards are NOT committed (owner concept art kept outside the repo); their SHA-256 values are pinned in
crops.json and checked before anything is written. A mismatch stops the run.

Three crop kinds:
  crown  circular straight-down crown: alpha = foliage colour key x soft circular rim fade, with NO opaque interior fill.
         The board is a dark teal (R ~ 0, G ~ B); foliage, branches and canopy shadow are warmer (R above the board, G
         above B) or brighter. So the board, its drop shadow and the gaps between twigs become transparent everywhere,
         while dark green foliage, bark and genuine canopy shadow stay. Partly keyed pixels have the board colour
         removed (un-mixed), so no teal fringe shows on a light ground.
  disc   circular icon container (Work Plan action icons): a soft-edged disc, everything outside it transparent.
  keyed  free-standing sheet marker (ecology / state markers): alpha from the colour distance to the local sheet
         background, limited to the crop box, so no caption text or panel border is included.
"""
import argparse
import hashlib
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pngio import Image, encode_png, read_png  # noqa: E402


def smoothstep(edge0, edge1, x):
    if edge1 == edge0:
        return 1.0 if x >= edge1 else 0.0
    t = (x - edge0) / (edge1 - edge0)
    t = 0.0 if t < 0.0 else 1.0 if t > 1.0 else t
    return t * t * (3.0 - 2.0 * t)


def luminance(r, g, b):
    return 0.299 * r + 0.587 * g + 0.114 * b


def crop(image, x, y, w, h):
    """Crop with the source clamped at its edges (crop boxes are always inside the boards; clamping is a guard)."""
    out = Image(w, h)
    src = image.rgba
    dst = out.rgba
    for j in range(h):
        sy = min(max(y + j, 0), image.height - 1)
        for i in range(w):
            sx = min(max(x + i, 0), image.width - 1)
            s = (sy * image.width + sx) * 4
            d = (j * w + i) * 4
            dst[d:d + 4] = src[s:s + 4]
    return out


def median(values):
    ordered = sorted(values)
    return ordered[len(ordered) // 2]


def ring_background(image, cx, cy, r0, r1):
    """Median colour of the board in the annulus r0..r1 around (cx, cy): the local dark background."""
    rs, gs, bs = [], [], []
    for y in range(image.height):
        for x in range(image.width):
            d = math.hypot(x + 0.5 - cx, y + 0.5 - cy)
            if r0 <= d <= r1:
                i = (y * image.width + x) * 4
                rs.append(image.rgba[i]); gs.append(image.rgba[i + 1]); bs.append(image.rgba[i + 2])
    return median(rs), median(gs), median(bs)


def border_background(image):
    rs, gs, bs = [], [], []
    w, h = image.width, image.height
    for y in range(h):
        for x in range(w):
            if x < 3 or y < 3 or x >= w - 3 or y >= h - 3:
                i = (y * w + x) * 4
                rs.append(image.rgba[i]); gs.append(image.rgba[i + 1]); bs.append(image.rgba[i + 2])
    return median(rs), median(gs), median(bs)


def crown_key(rgb, bg):
    """How far a pixel is from the teal board, towards foliage: brighter than the board, or warmer (more red, or green
    above blue). Board, its drop shadow and dark teal gaps score <= 0; dark green foliage and orange/white bark score high."""
    r, g, b = rgb
    brighter = luminance(r, g, b) - luminance(*bg)
    warmer = max(0.0, r - bg[0]) + max(0.0, (g - b) - (bg[1] - bg[2]))
    return max(brighter, warmer)


def alpha_crown(image, params):
    """Alpha for a straight-down crown cut out as a circle of radius R = width / 2 (no opaque interior fill)."""
    w = image.width
    cx = cy = w / 2.0
    radius = w / 2.0
    # The square's corners outside the circle are pure board background (the panel is uniformly dark there).
    bg = ring_background(image, cx, cy, radius * 1.02, radius * 1.42)
    # Board pixels within colour distance 6 of the board median (its noise) score at most 10 on every board, so keyLo = 10
    # keeps all of them transparent; dark green foliage such as (17, 34, 16) scores about 30 and stays opaque.
    key_lo, key_hi = params.get("keyLo", 10.0), params.get("keyHi", 26.0)
    edge = params.get("edgeFraction", 0.955)
    alpha = [0.0] * (w * w)
    p = image.rgba
    for y in range(w):
        for x in range(w):
            i = (y * w + x) * 4
            d = math.hypot(x + 0.5 - cx, y + 0.5 - cy) / radius
            if d >= 1.0:
                continue
            key = smoothstep(key_lo, key_hi, crown_key((p[i], p[i + 1], p[i + 2]), bg))
            rim = 1.0 - smoothstep(edge, 1.0, d)
            alpha[y * w + x] = key * rim
    return alpha, bg


def unmix_background(image, alpha, bg, floor):
    """Remove the board colour from partly keyed pixels: observed = a * foreground + (1 - a) * board."""
    p = image.rgba
    for k, a in enumerate(alpha):
        if a <= 0.0 or a >= 1.0:
            continue
        a_eff = max(a, floor)
        for c in range(3):
            v = (p[k * 4 + c] - (1.0 - a_eff) * bg[c]) / a_eff
            p[k * 4 + c] = int(round(min(255.0, max(0.0, v))))
    return image


def alpha_disc(image, params):
    w = image.width
    c = w / 2.0
    r = c * params.get("discFraction", 0.985)
    feather = params.get("featherPx", 1.6)
    alpha = [0.0] * (w * w)
    for y in range(w):
        for x in range(w):
            d = math.hypot(x + 0.5 - c, y + 0.5 - c)
            alpha[y * w + x] = 1.0 - smoothstep(r - feather, r, d)
    return alpha


def alpha_keyed(image, params):
    w, h = image.width, image.height
    bg = border_background(image)
    lo, hi = params.get("keyLo", 14.0), params.get("keyHi", 44.0)
    alpha = [0.0] * (w * h)
    p = image.rgba
    edge = params.get("edgePx", 2.0)
    for y in range(h):
        for x in range(w):
            i = (y * w + x) * 4
            dist = math.sqrt((p[i] - bg[0]) ** 2 + (p[i + 1] - bg[1]) ** 2 + (p[i + 2] - bg[2]) ** 2)
            fade = min(1.0, (x + 0.5) / edge, (y + 0.5) / edge, (w - x - 0.5) / edge, (h - y - 0.5) / edge)
            alpha[y * w + x] = smoothstep(lo, hi, dist) * max(0.0, fade)
    return alpha


def _taps(src_len, out_len):
    """Area-average taps: for each output index, the (source index, weight) pairs covering its interval."""
    scale = src_len / out_len
    taps = []
    for o in range(out_len):
        a, b = o * scale, (o + 1) * scale
        row = []
        k = int(math.floor(a))
        while k < b and k < src_len:
            overlap = min(b, k + 1) - max(a, k)
            if overlap > 1e-12:
                row.append((k, overlap / scale))
            k += 1
        taps.append(row)
    return taps


def resample_premultiplied(image, alpha, out_w, out_h):
    """Premultiply, area-average resample (downscale or 1:1), un-premultiply. Returns an RGBA Image."""
    w, h = image.width, image.height
    planes = [[0.0] * (w * h) for _ in range(4)]
    p = image.rgba
    for k in range(w * h):
        a = alpha[k]
        planes[0][k] = p[k * 4] * a
        planes[1][k] = p[k * 4 + 1] * a
        planes[2][k] = p[k * 4 + 2] * a
        planes[3][k] = a
    tx, ty = _taps(w, out_w), _taps(h, out_h)
    mid = [[0.0] * (out_w * h) for _ in range(4)]
    for c in range(4):
        src, dst = planes[c], mid[c]
        for y in range(h):
            base = y * w
            for o in range(out_w):
                dst[y * out_w + o] = sum(src[base + k] * wt for k, wt in tx[o])
    out = Image(out_w, out_h)
    for y in range(out_h):
        for x in range(out_w):
            acc = [0.0, 0.0, 0.0, 0.0]
            for k, wt in ty[y]:
                idx = k * out_w + x
                for c in range(4):
                    acc[c] += mid[c][idx] * wt
            a = acc[3]
            d = (y * out_w + x) * 4
            alpha8 = int(round(min(1.0, max(0.0, a)) * 255))
            if alpha8 == 0:
                continue
            for c in range(3):
                out.rgba[d + c] = int(round(min(255.0, max(0.0, acc[c] / a))))
            out.rgba[d + 3] = alpha8
    return out


def quantise(image, bits):
    """Optionally drop low colour bits of opaque pixels (smaller PNG, visually lossless at map scale)."""
    if bits <= 0:
        return image
    step = 1 << bits
    p = image.rgba
    for k in range(0, len(p), 4):
        if p[k + 3] == 0:
            continue
        for c in range(3):
            v = p[k + c]
            p[k + c] = min(255, ((v + step // 2) // step) * step)
    return image


def build(entry, sources):
    src = sources[entry["source"]]
    x, y, w, h = entry["box"]
    piece = crop(src, x, y, w, h)
    kind = entry["kind"]
    params = entry.get("params", {})
    if kind == "crown":
        alpha, bg = alpha_crown(piece, params)
        piece = unmix_background(piece, alpha, bg, params.get("unmixFloor", 0.25))
    elif kind == "disc":
        alpha = alpha_disc(piece, params)
    elif kind == "keyed":
        alpha = alpha_keyed(piece, params)
    else:
        raise ValueError("unknown kind " + kind)
    out_w, out_h = entry["size"]
    image = resample_premultiplied(piece, alpha, out_w, out_h)
    return quantise(image, params.get("quantBits", 0))


def sha256_file(path):
    with open(path, "rb") as handle:
        return hashlib.sha256(handle.read()).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--sources", required=True, help="directory holding the source PNG boards named in crops.json")
    parser.add_argument("--out", required=True, help="output art directory (src/Ui/multi/art)")
    parser.add_argument("--crops", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "crops.json"))
    parser.add_argument("--provenance", help="write the provenance Markdown table to this path")
    parser.add_argument("--only", help="comma-separated output names to build (default: all)")
    args = parser.parse_args()

    config = json.load(open(args.crops, encoding="utf-8"))
    sources = {}
    for key, info in config["sources"].items():
        path = os.path.join(args.sources, info["file"])
        actual = sha256_file(path)
        if actual != info["sha256"]:
            sys.exit("source %s (%s) sha256 %s does not match pinned %s" % (key, path, actual, info["sha256"]))
        sources[key] = read_png(path)

    only = set(args.only.split(",")) if args.only else None
    rows = []
    total = 0
    for entry in config["sprites"]:
        if only and entry["name"] not in only:
            continue
        image = build(entry, sources)
        data = encode_png(image)
        path = os.path.join(args.out, entry["name"])
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as handle:
            handle.write(data)
        digest = hashlib.sha256(data).hexdigest()
        total += len(data)
        rows.append((entry, len(data), digest))
        print("%-34s %7d B  %s" % (entry["name"], len(data), digest))
    print("TOTAL %d bytes in %d files" % (total, len(rows)))

    if args.provenance:
        lines = [
            "| Output | Source file | Source SHA-256 | Crop x,y,w,h (px) | Kind | Size | Bytes | Output SHA-256 |",
            "|---|---|---|---|---|---|---|---|",
        ]
        for entry, size, digest in rows:
            info = config["sources"][entry["source"]]
            lines.append("| `%s` | %s | `%s` | %s | %s | %dx%d | %d | `%s` |" % (
                entry["name"], info["originalName"], info["sha256"], ",".join(str(v) for v in entry["box"]),
                entry["kind"], entry["size"][0], entry["size"][1], size, digest))
        lines.append("")
        lines.append("Total: %d bytes in %d files." % (total, len(rows)))
        with open(args.provenance, "w", encoding="utf-8", newline="\n") as handle:
            handle.write("\n".join(lines) + "\n")


if __name__ == "__main__":
    main()
