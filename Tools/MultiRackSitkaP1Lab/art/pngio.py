"""Minimal, dependency-free PNG reader/writer for the CCF 2D sprite pipeline (Python standard library only).

Reads 8-bit RGB / RGBA (colour types 2 and 6, non-interlaced) and writes 8-bit RGBA. Output is deterministic: the
same pixels always produce the same bytes (fixed per-row filter heuristic, zlib level 9, no timestamps or text chunks).
"""
import struct
import zlib

PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"


class Image:
    """A plain RGBA float-free image: width, height and a flat bytearray of RGBA bytes (row-major)."""

    def __init__(self, width, height, rgba=None):
        self.width = width
        self.height = height
        self.rgba = rgba if rgba is not None else bytearray(width * height * 4)


def _paeth(a, b, c):
    p = a + b - c
    pa = abs(p - a)
    pb = abs(p - b)
    pc = abs(p - c)
    if pa <= pb and pa <= pc:
        return a
    return b if pb <= pc else c


def read_png(path):
    with open(path, "rb") as handle:
        data = handle.read()
    if data[:8] != PNG_SIGNATURE:
        raise ValueError(path + ": not a PNG file")
    pos = 8
    idat = []
    width = height = depth = colour = interlace = None
    while pos < len(data):
        length, kind = struct.unpack(">I4s", data[pos:pos + 8])
        body = data[pos + 8:pos + 8 + length]
        pos += 12 + length
        if kind == b"IHDR":
            width, height, depth, colour, _comp, _filt, interlace = struct.unpack(">IIBBBBB", body)
        elif kind == b"IDAT":
            idat.append(body)
        elif kind == b"IEND":
            break
    if depth != 8 or colour not in (2, 6) or interlace != 0:
        raise ValueError(path + ": only 8-bit non-interlaced RGB/RGBA PNG is supported")
    channels = 3 if colour == 2 else 4
    stride = width * channels
    raw = zlib.decompress(b"".join(idat))
    out = bytearray(height * stride)
    prev = bytearray(stride)
    src = 0
    for y in range(height):
        ftype = raw[src]
        line = bytearray(raw[src + 1:src + 1 + stride])
        src += 1 + stride
        if ftype == 1:
            for i in range(channels, stride):
                line[i] = (line[i] + line[i - channels]) & 0xFF
        elif ftype == 2:
            for i in range(stride):
                line[i] = (line[i] + prev[i]) & 0xFF
        elif ftype == 3:
            for i in range(stride):
                left = line[i - channels] if i >= channels else 0
                line[i] = (line[i] + ((left + prev[i]) >> 1)) & 0xFF
        elif ftype == 4:
            for i in range(stride):
                left = line[i - channels] if i >= channels else 0
                upleft = prev[i - channels] if i >= channels else 0
                line[i] = (line[i] + _paeth(left, prev[i], upleft)) & 0xFF
        elif ftype != 0:
            raise ValueError(path + ": bad filter type %d" % ftype)
        out[y * stride:(y + 1) * stride] = line
        prev = line
    image = Image(width, height)
    if channels == 4:
        image.rgba[:] = out
    else:
        rgba = image.rgba
        for i in range(width * height):
            rgba[i * 4] = out[i * 3]
            rgba[i * 4 + 1] = out[i * 3 + 1]
            rgba[i * 4 + 2] = out[i * 3 + 2]
            rgba[i * 4 + 3] = 255
    return image


def _filter_row(kind, line, prev, bpp):
    n = len(line)
    out = bytearray(n)
    if kind == 0:
        out[:] = line
    elif kind == 1:
        for i in range(n):
            out[i] = (line[i] - (line[i - bpp] if i >= bpp else 0)) & 0xFF
    elif kind == 2:
        for i in range(n):
            out[i] = (line[i] - prev[i]) & 0xFF
    elif kind == 3:
        for i in range(n):
            left = line[i - bpp] if i >= bpp else 0
            out[i] = (line[i] - ((left + prev[i]) >> 1)) & 0xFF
    else:
        for i in range(n):
            left = line[i - bpp] if i >= bpp else 0
            upleft = prev[i - bpp] if i >= bpp else 0
            out[i] = (line[i] - _paeth(left, prev[i], upleft)) & 0xFF
    return out


def _chunk(kind, body):
    return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body) & 0xFFFFFFFF)


def encode_png(image):
    """Encode an RGBA Image deterministically (minimum-sum-of-absolute-differences row filter, zlib level 9)."""
    stride = image.width * 4
    prev = bytearray(stride)
    rows = []
    for y in range(image.height):
        line = image.rgba[y * stride:(y + 1) * stride]
        best = None
        best_score = None
        for kind in range(5):
            filtered = _filter_row(kind, line, prev, 4)
            score = sum(b if b < 128 else 256 - b for b in filtered)
            if best_score is None or score < best_score:
                best, best_score = (kind, filtered), score
        rows.append(bytes([best[0]]) + bytes(best[1]))
        prev = line
    ihdr = struct.pack(">IIBBBBB", image.width, image.height, 8, 6, 0, 0, 0)
    compressor = zlib.compressobj(9, zlib.DEFLATED, 15, 9, zlib.Z_DEFAULT_STRATEGY)
    body = compressor.compress(b"".join(rows)) + compressor.flush()
    return PNG_SIGNATURE + _chunk(b"IHDR", ihdr) + _chunk(b"IDAT", body) + _chunk(b"IEND", b"")
