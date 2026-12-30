"""Read the approved exports and bake one dead-branch set per form, offline."""
from hashlib import sha256
import json
from math import hypot
from pathlib import Path

MANIFEST = 'f186405b3f468bedf76a08a36ee1bcc042468a4cadc54bae43dd05c49f70e204'
EXPORTS = {
    'CropInterior': 'Sitka_Crop_ThinDead',
    'CropInteriorB': 'Sitka_CropB_ThinDead',
    'Wolf': 'Sitka_Habitat_Coarse_ThinDead',
    'Forked': 'Sitka_Habitat_LowFork_ThinDead',
    'GentleSweep': 'Sitka_Subtle_A_GentleSweep',
    'HeavySide': 'Sitka_Subtle_B_HeavySide',
    'HighFork': 'Sitka_Subtle_C_HighFork',
}
SET = 'exports/Sitka_ThinDeadBranches.fbx'
PROFILES = 'reports/wiring_profiles.json'
# Model metres. The lowest point clears 2.3 m even on the shortest starting interior.
# Keep the entire set below the first needle. The coarse crown and low fork leave
# no clear span for an axial set. Their workshop stubs are already on the right limbs.
PLACEMENT = {
    'CropInterior': ('W04_V1', 5.1, 9.2),
    'CropInteriorB': ('W04_V2', 5.1, 8.9),
    'GentleSweep': ('W04_V4', 5.1, 8.8),
    'HighFork': ('W04_V7', 5.1, 9.2),
    'HeavySide': ('W04_V3', 5.1, 7.5),
    'CropReleased': ('W04_V6', 5.1, 7.5),
    'Habitat': ('W04_V0', 5.1, 9.2),
    'BrokenTop': ('W02_V3', 4.5, 6.4),
    'ForkedB': ('W02_V0', 4.2, 5.5),
}


def read(folder):
    root = Path(folder)
    manifest = (root / 'SHA256SUMS').read_bytes()
    if sha256(manifest).hexdigest() != MANIFEST:
        raise ValueError('Unexpected Sitka workshop manifest')
    pins = {path: digest for digest, path in (line.split(None, 1) for line in manifest.decode().splitlines())}
    files = [SET, PROFILES, *('exports/' + n + '.fbx' for n in EXPORTS.values()),
             'textures/Rind.png', 'textures/Rind_N.png', 'textures/Spruce.png']
    data = {}
    for path in files:
        data[path] = (root / path).read_bytes()
        if sha256(data[path]).hexdigest() != pins[path]:
            raise ValueError('Unapproved input ' + path)
    return data, json.loads(data[PROFILES])


def section(mesh, height, leg):
    """Cut the retained bark, ignoring the old deadwood, fracture and fungus slots."""
    xyz, indices = mesh['positions'], mesh['corners']
    hits = []
    for t, slot in enumerate(mesh['slots']):
        if slot != 0:
            continue
        tri = [xyz[v*3:v*3+3] for v in indices[t*3:t*3+3]]
        for (x, y, z), (u, v, w) in zip(tri, tri[1:] + tri[:1]):
            if (y < height) != (v < height):
                a = (height-y) / (v-y)
                hits.append((x + a*(u-x), z + a*(w-z)))
    if leg:
        # ForkedB splits below the paint band. Follow one leg, never the gap.
        axis = max(range(2), key=lambda k: max(p[k] for p in hits) - min(p[k] for p in hits))
        mid = sum(p[axis] for p in hits) / len(hits)
        hits = [p for p in hits if (p[axis] - mid)*leg > 0]
    return [(min(a)+max(a))/2 for a in zip(*hits)]


def bake(name, trunk, sets):
    if name not in PLACEMENT:
        return None
    key, low, high = PLACEMENT[name]
    branch = sets['ThinDead_' + key]
    xyz = branch['positions']
    points = list(zip(xyz[::3], xyz[1::3], xyz[2::3]))
    # The pinned export writes a tube's seam twice, then its child tubes.
    # Only main tubes begin on the axis. Move all children with their parent
    # so the first segment still crosses the parent after fitting.
    starts = [i for i, (x, y, z) in enumerate(points[:-4]) if hypot(x, z) < .02
              and points[i] in points[i+3:i+5]]
    if not starts or starts[0] != 0:
        raise ValueError('Unexpected whorl topology')
    limbs = []
    for i, end in zip(starts, starts[1:] + [len(points)]):
        sides = 3 if points[i] == points[i+3] else 4
        y = sum(p[1] for p in points[i:i+sides])/sides
        diameter = 2*hypot(points[i][0], points[i][1]-y, points[i][2])
        # Preserve the taper. Bound the collar before DBH and height scaling.
        scale = max(.017, min(.021, diameter*1.35))/diameter
        limbs.append((i, end, y, scale))
    # Spread the whorls vertically without stretching the branch cross sections.
    bottom = min(y for _, _, y, _ in limbs)
    top = max(y for _, _, y, _ in limbs)
    offsets = [(p[1]-y)*s for i, end, y, s in limbs for p in points[i:end]]
    base, tip = low-min(offsets), high-max(offsets)
    if base >= tip:
        raise ValueError('No space below crown')
    out = []
    for i, end, y, scale in limbs:
        h = base + (tip-base)*(y-bottom)/(top-bottom)
        cx, cz = section(trunk, h, 1 if name == 'ForkedB' else 0)
        for x, v, z in points[i:end]:
            out.extend((cx+x*scale, h+(v-y)*scale, cz+z*scale))
    if name not in EXPORTS:
        # B11/B13: all separate pegs are in slot 1. Leave slot 2 (fracture
        # or brackets) and the entire crown untouched. Skip old triangles
        # during encoding. Unreferenced vertices never enter the binary.
        trunk['slots'] = [-1 if s == 1 else s for s in trunk['slots']]
    first = trunk['slots'].count(1)
    offset = len(trunk['positions'])//3
    trunk['positions'].extend(out)
    trunk['corners'].extend(v+offset for v in branch['corners'])
    trunk['slots'].extend([1]*len(branch['slots']))
    for attr in ('normals', 'uvs', 'colors'):
        trunk[attr].extend(branch[attr])
    return dict(mesh='ThinDead_' + key, firstTriangle=first, limbs=len(limbs),
                lowest=min(out[1::3]), highest=max(out[1::3]))
