"""Run from the project root with blender -b --factory-startup --python Tools/Verification/SpeciesStumps/generate.py"""
from math import cos, sin, tau
from pathlib import Path
import random
import struct
import sys
import zlib

import bpy
import numpy as np

ROOT = Path('Assets/ForestPrototype/Art/Stumps')
N = 88
SIZE = 512


def texture(name, rgb):
    # Store sRGB bytes directly, independent of the scene colour transform.
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data))
    rows = b''.join(b'\0' + row.tobytes() for row in np.clip(rgb, 0, 255).astype('uint8'))
    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', rgb.shape[1], rgb.shape[0], 8, 2, 0, 0, 0))
    (ROOT / 'Textures' / (name + '.png')).write_bytes(data + chunk(b'IDAT', zlib.compress(rows, 9)) + chunk(b'IEND', b''))


def noise(rng, frequency, tiles=1):
    # Periodic interpolated noise, including across the cylindrical seam.
    grid = rng.normal(size=(frequency, frequency*tiles))
    y, x = np.indices((SIZE, SIZE*tiles)) * frequency / SIZE
    i, j = x.astype(int), y.astype(int)
    a, b = x - i, y - j
    u, v = (i + 1) % (frequency*tiles), (j + 1) % frequency
    return (grid[j, i]*(1-a) + grid[j, u]*a)*(1-b) + (grid[v, i]*(1-a) + grid[v, u]*a)*b


def unit(x):
    return np.clip(x, 0, 1)


def grain(name, species, old, seed, phase):
    rng = np.random.default_rng(seed)
    y, x = np.indices((SIZE, SIZE)) * (2 / SIZE) - 1
    edge = np.hypot(x, y)
    x = x + .054
    theta = np.arctan2(y, x)
    r = np.hypot(x, y) + noise(rng, 9)*.007 + noise(rng, 35)*.0015
    r *= 1 + .021*np.cos(5*theta) + .008*np.cos(8*theta)
    bands = r*[24, 28, 33][species] + .42*np.sin(21*r) + .18*np.sin(37*r)
    latewood = (.5 + .5*np.cos(tau*bands))**3
    heart = np.array([(207, 165, 109), (180, 119, 56), (225, 193, 148)][species])
    sap = np.array([(249, 224, 173), (239, 196, 132), (242, 217, 177)][species])
    wood = heart + (sap-heart)*unit((r-[.66, .76, .77][species])*21)[..., None]
    # Fine saw marks change direction beyond the hinge.
    d = x*np.cos(phase) - y*np.sin(phase)
    saw = np.where(d < .64, .93*y+.34*x, .76*x-.65*y)
    light = noise(rng, 512)*7 + noise(rng, 32)*4 + np.sin(saw*330+np.sin(x*12))*5
    light -= latewood*[51, 46, 34][species] + 30*np.exp(-((d-.64)/.016)**2)
    light += 10*unit((d-.65)*8)
    rays = (.5+.5*np.cos(113*theta + .4*np.sin(33*theta)+noise(rng, 14)*.3))**6
    light += rays*unit(r*3)*[5, 23, 18][species]
    if old:
        wood = wood*.29 + np.array([81, 76, 69])
        light = light*.74 + noise(rng, 8)*12 + noise(rng, 64)*7
        light -= 46*unit((edge-.61)*2.6+noise(rng, 12)*.15)
    for _ in range(13 if old else 3):
        angle = rng.uniform(-np.pi, np.pi) + .014*noise(rng, 16) + .004*noise(rng, 54)
        depth = rng.uniform(.26 if old else .78, .88)
        width = rng.uniform(.007, .019) if old else .006
        light -= 115*unit((r-depth)*9)*np.exp(-((theta-angle)/width)**2)
    light -= 49*unit((edge-.90)*17)
    texture(name, wood + light[..., None])


def root_profile(angle, t, roots):
    return sum(s*((1+np.cos(angle-b-t*twist))/2)**(width*4) for b, s, width, twist in roots)


def cushion_profile(angle, z, cushions):
    # The same rounded volumes drive radial displacement and the colour mask.
    return sum(h*np.exp((np.cos(angle-a)-1)*w - ((z-y)/scale)**2)
               for a, y, w, scale, h in cushions)


def bark_map(label, species, old, seed, height, roots, cushions, phase):
    rng = np.random.default_rng(seed + 500)
    path = ['SitkaVariationsB11/Textures/sitka_bark_albedo_1k.jpg',
            'WoodlandUpgrade/Broadleaves/OakBarkColour.png',
            'WoodlandUpgrade/Broadleaves/BeechBarkColour.png'][species]
    image = bpy.data.images.load(str((ROOT.parent/path).resolve()))
    image.colorspace_settings.name = 'Non-Color'
    # Keep one metre per UV tile for the standing normal maps. Only the bottom
    # half of the tile is needed, with a gutter at both ends for mip filtering.
    image.scale(1024, 1024)
    pixels = np.empty(1024*1024*4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    source = pixels.reshape(1024, 1024, 4)[:512, :, :3]*255
    z, a = np.indices((512, 1024)) + .5
    a *= tau/1024
    z = z/1024 - .12
    t = unit(z/height)
    lobe = root_profile(a, t, roots)
    hollow = np.exp(-3.5*lobe)
    def field(f):
        return noise(rng, f, 2)
    fine = field(256)
    patches = field(11) + field(36)*.44 + fine*.24
    if species == 2:
        bark = (source-190)*1.12 + [156, 159, 151]
        # Short broken horizontal lenticels and pale olive lichen islands.
        lines = np.repeat(rng.normal(size=(512, 64)), 16, axis=1)
        lenticels = unit((lines + .32*fine - 1.94)*2)
        bark -= (lenticels*48 + fine*3)[..., None]
        lichen = unit((patches-1.08)*1.8)*.48
        bark += (np.array([164, 168, 130])-bark)*lichen[..., None]
    elif species == 1:
        # Preserve the standing oak's light and dark plates without amplifying
        # its red cast. The rack lighting adds a cool tint to the shaded flutes.
        relief = source[..., 1] - 112
        variation = source - [125, 112, 97] - relief[..., None]
        bark = [106, 98, 77] + 1.24*relief[..., None] + .55*variation
        bark += unit(patches*.6)[..., None]*[-6, 2, 1]
    else:
        bark = (source-[81, 71, 64])*1.14 + [96, 81, 62]
    shade = (.17+.40*hollow)*(1-t)**1.4 + .25*unit((.065-z+.009*patches)*15)
    shade += .24*unit((t-.93)*16)
    bark *= (1-shade[..., None])
    if old:
        tuft = cushion_profile(a, z, cushions)
        if species == 1:
            # The dark channels of the standing bark map line up with the
            # normal map. Spread them a few millimetres onto each shoulder.
            furrow = unit((-relief-6)/49)
            channel = sum(np.roll(furrow, dx, axis=1) for dx in range(-6, 7, 2))/7
            margin = -.048 + .085*hollow + .135*channel + .072*furrow
            mask = unit(.5+(margin-z+.033*patches+.009*field(92))/.064 + 1.65*tuft)
        else:
            margin = .055 + .056*hollow + .026*np.sin(5*a+phase) + .022*np.cos(9*a)
            mask = unit(.5+(margin-z+.023*patches+.007*field(92))/.052 + 1.9*tuft)
        mask = mask**2*(3-2*mask)
        value = field(24)*9 + field(90)*12 + fine*20 + rng.normal(size=z.shape)*10
        value += 26*unit(tuft) - 17*hollow - 20*unit((.04-z)*25)
        if species == 1:
            moss = [65, 83, 43] + (.72*value - 13*furrow)[..., None]*[.90, 1, .60]
        else:
            moss = np.array([71, 99, 40]) + value[..., None]*[.90, 1, .52]
        bark += (moss-bark)*mask[..., None]
    name = label+'Bark'+('Mossy' if old else '')
    texture(name, np.pad(bark, ((0,512),(0,0),(0,0)), mode='edge')[::-1])


def stump(label, species, diameter, height, lobes, flare, old):
    if OAK_BARK_ONLY and species != 1:
        return
    seed = 724 + 11*species + int(old)
    rng = random.Random(seed)
    name = 'Stump_' + label + ('_Mossy' if old else '_Clean')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    for slot in ['Bark', 'Grain']:
        mesh.materials.append(bpy.data.materials.new(slot))

    roots = [(tau*(k+rng.uniform(-.17, .17))/lobes, rng.uniform(.78, 1.16),
              rng.uniform(8, 15), rng.uniform(-.20, .20)) for k in range(lobes)]
    phase = rng.random()*tau
    cushions = []
    if old:
        for i, root in enumerate(roots):
            next_angle = roots[(i+1) % lobes][0] + (tau if i == lobes-1 else 0)
            hollow = (root[0]+next_angle)*.5
            for j in range(3):
                cushions.append((hollow + (j-1)*.19, rng.uniform(.03, .127),
                                 rng.uniform(45, 99), rng.uniform(.025, .049), rng.uniform(.57, 1.16)))
    bark_map(label, species, old, seed, height, roots, cushions, phase)
    if OAK_BARK_ONLY:
        return
    grain(name, species, old, seed, phase)
    vertices, faces, maps, slots = [], [], [], []
    angles = [tau*i/N for i in range(N)]
    ridges = [rng.uniform(-1, 1)*[.032, .077, .008][species] for _ in angles]
    levels = [-.07, 0, .024, .047, .072, .098, .125, .155, .201, height-.044, height-.007, height]

    def cut(a, fraction):
        # The outer edge drops on the face-cut side, leaving a raised hinge.
        x = fraction*cos(a-phase)
        return .005*fraction*cos(a+phase) - .019*max(0, (x-.67)/.33) + .006*np.exp(-((x-.65)/.10)**2)

    for j, z in enumerate(levels):
        for i, a in enumerate(angles):
            t = max(0, z/height)
            lobe = root_profile(a, t, roots)
            shape = 1 + .024*sin(3*a+phase) + .014*sin(7*a) + ridges[i]*(1-.5*t)
            radius = diameter*.5*(shape + (.09+flare*lobe)*(1-t)**2.12)
            radius += .033*cushion_profile(a, z, cushions)
            if j == len(levels)-1:
                radius *= .94
            zz = z + cut(a, 1)*t**4
            vertices.append((radius*cos(a), radius*sin(a), zz))

    def face(indices, uv, slot):
        faces.append(indices)
        maps.append(uv)
        slots.append(slot)

    for j in range(len(levels)-1):
        for i in range(N):
            k = (i+1) % N
            lo, hi = j*N, (j+1)*N
            u, v = i/N, (i+1)/N
            y0, y1 = levels[j]+.12, levels[j+1]+.12
            face([lo+i, lo+k, hi+k, hi+i], [(u,y0),(v,y0),(v,y1),(u,y1)], 0)

    top = (len(levels)-1)*N
    hinge = len(vertices)
    for i, a in enumerate(angles):
        x, y, _ = vertices[top+i]
        vertices.append((.66*x, .66*y, height+cut(a, .66)))

    def uv(index, fraction):
        return (.5+.48*fraction*cos(angles[index]), .5+.48*fraction*sin(angles[index]))

    centre = len(vertices)
    vertices.extend([(0, 0, height), (0, 0, -.07)])
    for i in range(N):
        k = (i+1) % N
        face([hinge+i, top+i, top+k, hinge+k], [uv(i,.66), uv(i,1), uv(k,1), uv(k,.66)], 1)
        face([centre, hinge+i, hinge+k], [(.5,.5), uv(i,.66), uv(k,.66)], 1)
        face([centre+1, k, i], [(.5,.5),(.1,.1),(.1,.9)], 0)

    mesh.from_pydata(vertices, [], faces)
    layer = mesh.uv_layers.new()
    for poly, coords, slot in zip(mesh.polygons, maps, slots):
        poly.material_index = slot
        poly.use_smooth = poly.index < (len(levels)-2)*N or slot == 1
        for loop, point in zip(poly.loop_indices, coords):
            layer.data[loop].uv = point
    mesh.update()
    assert not mesh.validate()
    # A single closed skin, including every tuft. No intersecting moss shells.
    from collections import Counter
    edges = Counter((a,b) for face in faces for a,b in zip(face, face[1:]+face[:1]))
    assert all(n == 1 and edges[b,a] == 1 for (a,b),n in edges.items())
    bpy.ops.export_scene.fbx(filepath=str(ROOT/'Models'/(name+'.fbx')), use_selection=True,
        axis_forward='-Z', axis_up='Y', bake_space_transform=True, apply_scale_options='FBX_SCALE_ALL',
        use_mesh_modifiers=False, bake_anim=False, use_triangles=True, path_mode='STRIP')
    print(name, 'triangles', len(mesh.loop_triangles), 'cushions', len(cushions), 'closed')


# Append -- --oak-bark-only to leave all FBX and cut-face bytes untouched.
OAK_BARK_ONLY = '--oak-bark-only' in sys.argv
for aged in (False, True):
    stump('Sitka', 0, .30, .32 if aged else .31, 6 if aged else 5, .61, aged)
    stump('Oak', 1, .34, .32 if aged else .35, 4 if aged else 5, 1.21, aged)
    stump('Beech', 2, .34, .30 if aged else .33, 8 if aged else 7, 1.04, aged)
