"""Run from the project root with blender -b --factory-startup --python Tools/Verification/SpeciesStumps/generate.py"""
from math import cos, sin, tau
from pathlib import Path
import random
import struct
import zlib

import bpy
import numpy as np

ROOT = Path('Assets/ForestPrototype/Art/Stumps')
N = 64
SIZE = 256


def texture(name, rgb):
    # Store sRGB bytes directly, independent of the scene colour transform.
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data))
    rows = b''.join(b'\0' + row.tobytes() for row in np.clip(rgb, 0, 255).astype('uint8'))
    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', SIZE, SIZE, 8, 2, 0, 0, 0))
    (ROOT / 'Textures' / (name + '.png')).write_bytes(data + chunk(b'IDAT', zlib.compress(rows, 9)) + chunk(b'IEND', b''))


def noise(rng, frequency):
    # Periodic interpolated noise, including across the cylindrical seam.
    grid = rng.normal(size=(frequency, frequency))
    y, x = np.indices((SIZE, SIZE)) * frequency / SIZE
    i, j = x.astype(int), y.astype(int)
    a, b = x - i, y - j
    u, v = (i + 1) % frequency, (j + 1) % frequency
    return (grid[j, i]*(1-a) + grid[j, u]*a)*(1-b) + (grid[v, i]*(1-a) + grid[v, u]*a)*b


def grain(name, species, old, seed):
    rng = np.random.default_rng(seed)
    y, x = np.indices((SIZE, SIZE)) * (2 / SIZE) - 1
    x = x + .045
    r = np.hypot(x, y) + noise(rng, 9)*.005
    theta = np.arctan2(y, x)
    r *= 1 + .016*np.cos(5*theta) + .008*np.cos(8*theta)
    bands = r*[29, 33, 42][species] + .36*np.sin(21*r) + .21*np.sin(39*r)
    latewood = (.5 + .5*np.cos(tau*bands))**5
    colour = np.array([(222, 193, 145), (181, 130, 77), (219, 184, 146)][species])
    wood = colour + (np.clip((r-.77)*19, 0, 1)*[6, 43, 9][species])[..., None]
    light = noise(rng, 256)*6 + noise(rng, 24)*4 + np.sin(y*370+x*19)*2
    light -= latewood*[23, 28, 14][species]
    if old:
        wood = wood*.61 + np.array([53, 49, 45])
        light += noise(rng, 8)*9 - 18*r**5
    for _ in range(7 if old else 3):
        angle = rng.uniform(-np.pi, np.pi) + .012*noise(rng, 16)
        depth = rng.uniform(.32 if old else .72, .9)
        light -= 95*np.clip((r-depth)*9, 0, 1)*np.exp(-((theta-angle)/.008)**2)
    texture(name, wood + light[..., None])


def stump(label, species, diameter, height, lobes, flare, old):
    seed = 724 + 11*species + int(old)
    rng = random.Random(seed)
    name = 'Stump_' + label + ('_Mossy' if old else '_Clean')
    grain(name, species, old, seed)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    for slot in ['Bark', 'Grain', 'Moss'][:3 if old else 2]:
        mesh.materials.append(bpy.data.materials.new(slot))

    # Each buttress has its own bearing, breadth, reach and gentle twist.
    roots = [(tau*(k+rng.uniform(-.24, .24))/lobes, rng.uniform(.72, 1.18),
              rng.uniform(5, 11), rng.uniform(-.21, .21)) for k in range(lobes)]
    vertices, faces, maps, slots = [], [], [], []
    angles = [tau*(i+rng.uniform(-.15, .15))/N for i in range(N)]
    ridges = [rng.uniform(-1, 1)*[.026, .055, .007][species] for _ in angles]
    phase = rng.random()*tau
    levels = [-.07, .0, .032, .063, .095, .13, .17, .219, height-.025, height-.004, height]
    for j, z in enumerate(levels):
        for i, a in enumerate(angles):
            t = max(0, z/height)
            lobe = sum(s*((1+cos(a-b-t*twist))/2)**(width*4) for b, s, width, twist in roots)
            shape = 1 + .025*sin(3*a+phase) + .014*sin(7*a) + ridges[i]*(1-.6*t)
            radius = diameter*.5*(shape + (.13+flare*lobe)*(1-t)**2.8)
            if j == len(levels)-1:
                radius *= .94
            # Slight saw slope, plus uneven levels to break up moss margins.
            zz = z + t*.006*cos(a+phase)
            if 1 <= j <= 7:
                zz += rng.uniform(-.004, .004)
            vertices.append((radius*cos(a), radius*sin(a), zz))

    def face(indices, uv, slot):
        faces.append(indices)
        maps.append(uv)
        slots.append(slot)

    for j in range(len(levels)-1):
        for i, a in enumerate(angles):
            k = (i+1) % N
            lo, hi = j*N, (j+1)*N
            moss = old and 0 < j < 7 and j < 3 + 2*sin(3*a+phase) + 1.4*cos(7*a) + rng.uniform(-1, 1)
            u, v = i/N, (i+1)/N
            y0, y1 = levels[j], levels[j+1]
            face([lo+i, lo+k, hi+k, hi+i], [(u,y0),(v,y0),(v,y1),(u,y1)], 2 if moss else 0)

    # The cut face shares the bevel's edge. No overlapping decals or caps.
    top = (len(levels)-1)*N
    for start, z in [(0, -.07), (top, height)]:
        centre = len(vertices)
        vertices.append((0, 0, z))
        for i, a in enumerate(angles):
            k = (i+1) % N
            if start:
                uv = [(.5+.48*cos(b), .5+.48*sin(b)) for b in (a, angles[k])]
                face([centre, top+i, top+k], [(.5,.5)] + uv, 1)
            else:
                face([centre, k, i], [(.5,.5),(.1,.1),(.1,.9)], 0)

    mesh.from_pydata(vertices, [], faces)
    layer = mesh.uv_layers.new()
    for poly, uv, slot in zip(mesh.polygons, maps, slots):
        poly.material_index = slot
        poly.use_smooth = poly.index < (len(levels)-2)*N
        for loop, point in zip(poly.loop_indices, uv):
            layer.data[loop].uv = point
    mesh.update()
    assert not mesh.validate()
    bpy.ops.export_scene.fbx(filepath=str(ROOT/'Models'/(name+'.fbx')), use_selection=True,
        axis_forward='-Z', axis_up='Y', bake_space_transform=True, apply_scale_options='FBX_SCALE_ALL',
        use_mesh_modifiers=False, bake_anim=False, use_triangles=True, path_mode='STRIP')
    print(name, 'triangles', len(mesh.loop_triangles), 'moss panels', slots.count(2))


for aged in (False, True):
    stump('Sitka', 0, .30, .32 if aged else .31, 6 if aged else 5, .47, aged)
    stump('Oak', 1, .34, .32 if aged else .35, 4 if aged else 5, 1.02, aged)
    stump('Beech', 2, .34, .30 if aged else .33, 8 if aged else 7, .74, aged)
rng = np.random.default_rng(108)
tufts = sum(noise(rng, f)*power for f, power in [(8, 11), (24, 13), (64, 15), (128, 12), (256, 14)])
texture('Moss', np.array([73, 97, 46]) + tufts[..., None]*np.array([.88, 1, .47]))
