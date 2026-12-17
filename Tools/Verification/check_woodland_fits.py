"""Cross-check the walk probe against the three original, full-detail Pass 7 meshes.

Usage: python3 check_woodland_fits.py EXPORTS_DIRECTORY fits.csv
Read-only. Uses the original stem vertices, independently of Unity's fitted curves.
"""
import argparse
import csv
import hashlib
import json
import math
import statistics
import struct
from pathlib import Path


def source_dimensions(path):
    data = path.read_bytes()
    magic, version, length, size, kind = struct.unpack_from("<4sIII4s", data)
    if (magic, version, length, kind) != (b"glTF", 2, len(data), b"JSON"):
        raise ValueError(f"Unexpected workshop file {path.name}")
    scene = json.loads(data[20:20 + size])
    print(path.name, hashlib.sha256(data).hexdigest())

    def vertices(primitive):
        position = scene["accessors"][primitive["attributes"]["POSITION"]]
        view = scene["bufferViews"][position["bufferView"]]
        if (position["componentType"], position["type"], view.get("byteStride", 12)) != (5126, "VEC3", 12):
            raise ValueError("Expected packed float3 positions")
        offset = 28 + size + view.get("byteOffset", 0) + position.get("byteOffset", 0)
        return list(struct.iter_unpack("<fff", data[offset:offset + 12 * position["count"]]))

    # Trunk and Crown both start with the bark tube, which has 24 sides and a UV seam.
    # Take the long edges only. Buttresses, knots and lower branches are outside DBH.
    sections = []
    top = radius = 0
    for mesh in scene["meshes"]:
        bark = vertices(mesh["primitives"][0])
        for offset in range(0, len(bark) - 24, 25):
            if math.dist(bark[offset], bark[offset + 24]) > .001:
                break
            if offset:
                sections.append((bark[offset - 25:offset - 1], bark[offset:offset + 24]))
        for piece in mesh["primitives"]:
            for x, y, z in vertices(piece):
                top = max(top, y)
                if mesh["name"] == "Crown":
                    radius = max(radius, math.hypot(x, z))
    return top, radius, sections


def breast_height(sections, y):
    points = []
    for a, b in sections:
        for (x1, y1, z1), (x2, y2, z2) in zip(a, b):
            if y1 <= y < y2:
                # The shader scales the inner 35 cm of this portion uniformly.
                if max(math.hypot(x1, z1), math.hypot(x2, z2)) > .35:
                    raise ValueError("Section overlaps the shader's bough transition")
                fraction = (y - y1) / (y2 - y1)
                points.append((x1 + fraction * (x2 - x1), z1 + fraction * (z2 - z1)))
    if len(points) != 24:
        raise ValueError(f"Expected 24 stem intersections at {y:.4f} m, got {len(points)}")
    centre = tuple(statistics.mean(axis) for axis in zip(*points))
    diameter = 2 * statistics.mean(math.dist(centre, point) for point in points)
    return diameter, math.hypot(*centre)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("exports", type=Path)
    parser.add_argument("fits", type=Path)
    args = parser.parse_args()
    models = {}
    for form in ("Interior", "Edge", "Open"):
        models[f"Sitka{form}(Clone)"] = source_dimensions(
            args.exports / f"sitka-spruce-{form.lower()}-pass7.glb")

    with args.fits.open(encoding="utf-8-sig") as stream:
        samples = list(csv.DictReader(stream))
    if len(samples) != 1344 or len({row["tree"] for row in samples}) != len(samples):
        raise ValueError("Expected one row for every tree in a fresh Enlarged80")
    errors = []
    for row in samples:
        height, radius, sections = models[row["form"]]
        vertical, horizontal = float(row["scale_y"]), float(row["scale_x"])
        stem = horizontal * float(row["stem_fit"])
        diameter, offset = breast_height(sections, 1.3 / vertical)
        dbh = float(row["dbh_cm"]) * .01
        errors.append((abs(height * vertical - float(row["height_m"])),
                       abs(radius * horizontal - float(row["crown_m"])),
                       abs(diameter * stem - dbh), abs(diameter * stem / dbh - 1), offset * stem))
    h, r, d, relative, lean = (max(column) for column in zip(*errors))
    print(f"Maximum absolute errors over {len(samples)} live records, LOD0")
    print(f"Height {h * 1000:.4f} mm, crown radius {r * 1000:.4f} mm, mean DBH {d * 1000:.4f} mm ({relative:.3%})")
    print(f"Maximum natural stem-centre offset at breast height {lean * 1000:.2f} mm")
    if h > .001 or r > .001 or relative > .01:
        raise ValueError("Check geometry units, taper and assigned render scale")
    print("WOODLAND_GEOMETRY_PASS")


if __name__ == "__main__":
    main()
