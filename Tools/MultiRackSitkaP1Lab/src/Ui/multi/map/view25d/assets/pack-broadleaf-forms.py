#!/usr/bin/env python3
"""Seven single-tier rack-walk forms per broadleaf. Read pinned Git blobs in memory, never import Unity assets."""
import argparse
import base64
from collections import Counter
import hashlib
import json
import math
from pathlib import Path
import re
import runpy
import subprocess

HERE = Path(__file__).resolve().parent
VIEW = HERE.parent
COMMIT = '81f36cf9e09f58e2dfda72b3da1ecdae361f50f7'
ART = 'Assets/ForestPrototype/Art/'
SOURCE = ART + 'OakBeechVariations/'
RIGHTS = 'Docs/Handoffs/Unity-OakBeech-Variations-20261218/PROVENANCE-AND-LICENCES.md'
IMPORTER = 'Tools/Build/Woodland/ImportOakBeechVariations.cs'
sitka = runpy.run_path(str(HERE / 'pack-sitka-forms.py'))
binary = runpy.run_path(str(HERE / 'binary_packs.py'))


def read(path):
    return subprocess.check_output(['git', 'show', COMMIT + ':' + path], cwd=HERE)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def stem_profile(mesh):
    """ImportOakBeechVariations.MainTrunk and Section. Ignore detached flares, fungi and branches."""
    xyz = mesh['positions']
    points = list(zip(xyz[::3], xyz[1::3], xyz[2::3]))
    faces = mesh['corners']
    triangles = list(zip(faces[::3], faces[1::3], faces[2::3]))
    first = {}
    parent = [first.setdefault(p, i) for i, p in enumerate(points)]

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for a, b, c in triangles:
        parent[root(b)] = root(a)
        parent[root(c)] = root(a)
    main = Counter(root(i) for i in faces).most_common(1)[0][0]
    edges = [(points[i], points[j]) for tri in triangles if root(tri[0]) == main
             for i, j in zip(tri, tri[1:] + tri[:1])]
    top = max(p[1] for p, _ in edges)
    widths = []
    for step in range(2, 11):
        h = step / 5
        if h >= top - .05:
            break
        hits = [(x + (u-x)*(h-y)/(v-y), z + (w-z)*(h-y)/(v-y))
                for (x, y, z), (u, v, w) in edges if (y < h) != (v < h)]
        widths.append([h, sum(max(axis) - min(axis) for axis in zip(*hits)) / 2])
    if len(widths) < 7 or min(d for _, d in widths) <= 0:
        raise ValueError('Missing lower bole sections')
    return widths


def build(prefix, species, folder, importer, rights, module):
    oak = prefix == 'Oak'
    name = prefix.lower() + 'forms'
    bark, leaf = species + '-bark', species + '-foliage'
    materials = {}
    pins = {}
    # All four PNGs already ship for the hedgerow. Check the actual packed bytes before sharing GPU textures.
    existing = (VIEW / 'packs' / (species + '.bin')).read_bytes()
    for key, tint, relief, cutoff in [(bark, 1.1 if oak else .95, .85 if oak else 1, None),
                                      (leaf, 1, .8, .5 if oak else .45)]:
        materials[key] = dict(map=key, normal=key+'-normal', normalScale=relief, colorFactor=[tint]*3,
                              alpha='MASK' if cutoff else 'OPAQUE', alphaCutoff=cutoff, doubleSided=bool(cutoff))
        for normal in (False, True):
            texture = key + ('-normal' if normal else '')
            path = (SOURCE + folder + '/Textures/' + texture + '.png' if cutoff else
                    ART + 'WoodlandUpgrade/Broadleaves/' + prefix + ('BarkNormal.png' if normal else 'BarkColour.png'))
            raw = read(path)
            pins[path] = sha(raw)
            line = next(s for s in module.splitlines() if s.startswith('  "' + texture + '":') and
                        '"pack": "' + species + '"' in s)
            desc = json.loads(line.split(', file: ')[1].split(' },')[0])
            start = desc['offset']
            if pins[path] not in rights or pins[path] not in line or existing[start:start+desc['bytes']] != raw:
                raise ValueError('Shared texture mismatch: ' + path)

    blob = sitka['pa'].Blob()
    models, fits, counts = {}, {}, {}
    forms = ['crop_a', 'crop_b', 'forked', 'wolf', 'swept',
             'habitat_cavity' if oak else 'habitat_rot_fungi', 'habitat_broken']
    for form in forms:
        rel = f'{folder}/Models/{prefix}_{form}.fbx'
        path = SOURCE + rel
        raw = read(path)
        pins[path] = sha(raw)
        if pins[path] not in rights:
            raise ValueError('Unpinned input: ' + path)
        meshes = sitka['fbx'].read_meshes(raw, 100)
        trunk, crown = meshes['Trunk'], meshes['Crown']
        expected = next(line for line in importer.splitlines() if 'Form("' in line and rel in line)
        tris = [int(n) for n in re.findall(r'\{ (\d+) \}', expected)]
        if oak:
            tris.append(int(re.search(re.escape(rel) + r'"\] = (\d+)', importer)[1]))
        if tris != [len(trunk['slots']), len(crown['slots'])]:
            raise ValueError('Importer triangle mismatch: ' + rel)
        primitives = []
        for node, keys in [('Trunk', [bark]), ('Crown', [bark, leaf] if oak else [leaf])]:
            mesh = meshes[node]
            if mesh['materials'] != [prefix + '_' + k.split('-')[-1].title() for k in keys]:
                raise ValueError('Unexpected slots: ' + rel)
            for slot, key in enumerate(keys):
                prim, pos = sitka['build_primitive'](mesh, slot, key, blob, materials)
                prim['node'] = node
                primitives.append(prim)
                if key == leaf:
                    lowest = min(pos[1::3])
        height = max(max(m['positions'][1::3]) for m in meshes.values())
        if not (-.051 <= min(trunk['positions'][1::3]) <= -.04 and 11 <= height <= 21):
            raise ValueError('Unexpected pivot or units: ' + rel)
        p = crown['positions']
        radius = max(map(math.hypot, p[::3], p[2::3]))
        profile = stem_profile(trunk)
        fits[form] = dict(sourceHeightM=height, sourceRadiusM=radius, stemProfile=profile)
        counts[form] = [p['indexCount']//3 for p in primitives]
        models[species + ':form:' + form] = dict(
            kind='living-tree', speciesId=species, variant='form:' + form, growthForm=form, lod=0,
            source=path, sourceSha256=pins[path], triangles=sum(tris), primitives=primitives,
            reference=dict(heightM=height, dbhM=sitka['evaluate_profile'](profile, 1.3), crownBaseM=lowest, crownRadiusM=radius))
    meta = dict(format='ccf-view25d-broadleaf-forms/1', species=species, source=dict(commit=COMMIT),
                materials=materials, models=models, fit=fits, views=blob.views)
    if len(blob.data) >= 50_000_000:
        raise ValueError('Pack too large: ' + name)
    stats = dict(bytes=len(blob.data), sha256=sha(blob.data), inputs=pins, trianglesBySlot=counts,
                 fit=fits, sharedTexturePack=species + '.bin', materials=materials)
    block = name.upper()
    start = f'// ==== BEGIN GENERATED {block} PAYLOAD'
    end = f'// ==== END GENERATED {block} PAYLOAD ==== //'
    data = base64.b64encode(blob.data).decode()
    text = (start + ' (view25d/assets/pack-broadleaf-forms.py) ==== //\n'
            + f'const {block}_PAYLOAD_META = ' + json.dumps(meta, sort_keys=True, separators=(',', ':')) + ';\n'
            + f'const {block}_PAYLOAD_BLOB_BASE64 = [\n' + binary['chunks'](data, 2) + "].join('');\n" + end)
    return name, stats, start, end, text


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    check = parser.parse_args().check
    path = VIEW / 'geometry.js'
    module = path.read_text()
    expanded = binary['read'](path)
    importer = read(IMPORTER).decode()
    rights = read(RIGHTS).decode()
    report = dict(commit=COMMIT, importer=IMPORTER, provenance=RIGHTS,
                  source=rights.split('## Source\n')[1].split('## Files')[0].strip(), packs={})
    for args in [('Oak', 'sessile-oak', 'SessileOak'), ('Beech', 'beech', 'EuropeanBeech')]:
        name, stats, start, end, text = build(*args, importer, rights, module)
        report['packs'][name] = stats
        if start in expanded:
            expanded = expanded[:expanded.index(start)] + text + expanded[expanded.index(end) + len(end):]
        else:
            at = expanded.index('// ==== BEGIN GENERATED HEDGEROW PAYLOAD')
            expanded = expanded[:at] + text + '\n\n' + expanded[at:]
        print(name, len(stats['fit']), 'forms,', stats['bytes'], 'bytes')
    binary['generate'](path, expanded, check)
    prov = HERE / 'broadleaf-forms-provenance.json'
    output = json.dumps(report, indent=2, sort_keys=True) + '\n'
    if check:
        if prov.read_text() != output:
            raise ValueError('Stale provenance')
        print('BROADLEAF-FORMS PASS: 14 models, 8 shared PNGs, 2 packs and provenance')
    else:
        prov.write_text(output)


if __name__ == '__main__':
    main()
