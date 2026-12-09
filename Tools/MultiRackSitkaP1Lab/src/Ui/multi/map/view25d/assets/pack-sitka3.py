#!/usr/bin/env python3
"""Offline converter: Sitka spruce Pass 3 "crisp tiers" (Realistic-Tree-Pilot workshop, three growth forms)
-> generated SITKA3 payload block in view25d/geometry.js (task multi-2d-sitka-pass3-assets-v1).

Standard library only. Nothing here runs in the browser. Reuses the GLB / quantisation / de-duplication helpers of
pack-assets.py and the strict tree-GLB parser of pack-trees.py (both imported by path) and writes its OWN generated block,
inserted right after the TREES block in geometry.js, so every existing block (V2 ASSET, GROUND, PINE, TREES, HEDGEROW, DEADWOOD, REGEN) and
its --check stays byte-identical.

The SITKA3 block supplies the Sitka model keys sitka-spruce:{mature,dominant,suppressed}:{0,1,2,3} (all three art labels
alias the interior form, as before) plus the growth-form keys sitka-spruce:{edge,open}:{0,1,2,3}. Runtime LOD slots:
  0 = LOD0 GLB, 1 = LOD1 GLB,
  2 = far LOD DERIVED offline from the LOD1 GLB with the method the owner approved for the pass-1 Sitka on 2026-12-06 (trunk
      kept, crown branch tubes dropped, every keepEvery-th foliage card kept and enlarged x cardScale about its centre),
  3 = the LOD2 GLB (120-triangle impostor), drawn only for tiny trees (runtime tiny-LOD rule), so its close-up
      tier slots never show at normal stand zoom.
The runtime (geometry.js createAssetPrimitives) uses these models while the SITKA3 texture group is ready; the TREES (pass-1)
Sitka models stay available as the fallback when SITKA3 fails to decode or its own texture group fails. Every SITKA3 texture
has its OWN key (sitka-spruce-pass3-foliage, sitka-spruce-impostor-<form>), so no cache entry or texture object is ever shared
between the pass-1 and pass-3 atlases.

Inputs (each pinned by SHA-256; any mismatch stops the run; the workshop folder is only read)
  - nine interactive GLBs: exports/sitka-spruce-mature{,-edge,-open}-lod{0,1,2}.glb (masters are never read);
  - textures/sitka/sitka_bark_albedo_1k.jpg and sitka_bark_nor_gl_1k.jpg: byte-identical to textures already embedded (the
    TREES 'sitka-spruce-bark' and the PINE 'scots-pine-bark-normal'), so they are SHARED, never embedded again;
  - textures/sitka/sitka_foliage_albedo_1k.png: the approved pass-2b/3 needle atlas (new bytes), embedded once,
    byte-for-byte, under its own key 'sitka-spruce-pass3-foliage';
  - textures/sitka/sitka{,_edge,_open}_impostor_albedo.png: the three LOD2 impostor atlases (2048 x 1024). Each is
    DOWNSAMPLED x2 to 1024 x 512 (alpha-weighted box filter, transparent texels edge-dilated) and re-encoded as PNG: the
    impostor is drawn only for tiny trees, so the full-size atlas would only cost bundle bytes;
  - exports/asset-manifest.json is read (not pinned: its status text changes at sign-off); every value used is cross-checked
    (per-file SHA-256 and triangles, the growth-form reference dimensions and the measured visible crown radius p95).

Deliberate choices (documented in sitka3-provenance.json and the build handoff)
  - Reference crownRadiusM per growth form = the measured visible crown radius p95 of the pass-3 master (interior 2.63 m,
    edge 3.42 m, open 3.94 m; SITKA-PASS3-REPORT.md section 4), so the engine radiusM maps to the visible crown edge.
  - Materials: one runtime material per material key, shared by every form / LOD / instance:
      sitka3-bark    trunk stem + its dead stubs/branches (GLB M_SitkaBark_1k normal scale 3.2; the dead-branch primitives,
                     GLB M_SitkaDeadwood_1k at normal scale 2.0, are merged into it: draw-call budget);
      sitka3-branch  crown branch tubes (GLB M_SitkaBranch_1k, normal scale 2.0), same bark textures;
      sitka3-foliage alpha cut-out needle cards (GLB MASK 0.45), COLOR_0 tier-shading tint kept;
      sitka3-impostor-<form>  LOD2 planes + crown shell (GLB MASK, default cutoff 0.5), COLOR_0 tint, custom normals.
    Each GLB baseColorFactor is folded into its primitive's COLOR_0 tint (Lambert colour x map x vertex colour: identical).
  - The pass-3 COLOR_0 (exportable tier shading: darker toward the stem inside each whorl) is quantised and kept.
  - Foliage normal maps are not embedded (as for TREES); roughness / metallic are ignored (Lambert materials).

Usage (Linux python3):
  python3 -I -B pack-sitka3.py --workshop <Realistic-Tree-Pilot-20261202>
  python3 -I -B pack-sitka3.py --workshop <root> --check   # verify geometry.js / sitka3-provenance.json are reproducible
"""
import argparse
import base64
import importlib.util
import json
import math
import os
import sys
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True  # importing the helpers must not leave __pycache__ in the repository


def _load(name, file):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, file))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


pa = _load('ccf_pack_assets', 'pack-assets.py')
pt = _load('ccf_pack_trees', 'pack-trees.py')

MANIFEST = 'exports/asset-manifest.json'
BEGIN_MARK = '// ==== BEGIN GENERATED SITKA3 PAYLOAD'
END_MARK = '// ==== END GENERATED SITKA3 PAYLOAD ==== //'
TREES_END_MARK = '// ==== END GENERATED TREES PAYLOAD ==== //'
SPECIES_ID = 'sitka-spruce'
ART_VARIANTS = ('mature', 'dominant', 'suppressed')
FORMS = ('interior', 'edge', 'open')
IMPOSTOR_DOWNSAMPLE = 2

# Growth form -> GLB stem, LOD2 impostor material / texture, reference dimensions (= manifest sitkaPass3.growthForms, with
# crownRadiusM = measured visible p95), and a sanity envelope for the crown top.
FORM_SPEC = {
    'interior': {'stem': 'exports/sitka-spruce-mature', 'impostorMaterial': 'M_SitkaImpostor',
                 'impostor': ('textures/sitka/sitka_impostor_albedo.png', 'sitka_impostor_albedo'),
                 'reference': {'heightM': 22.0, 'dbhM': 0.34, 'crownBaseM': 8.0, 'crownRadiusM': 2.63}, 'crownTop': (21.0, 23.0)},
    'edge': {'stem': 'exports/sitka-spruce-mature-edge', 'impostorMaterial': 'M_SitkaImpostor_Edge',
             'impostor': ('textures/sitka/sitka_edge_impostor_albedo.png', 'sitka_edge_impostor_albedo'),
             'reference': {'heightM': 22.0, 'dbhM': 0.38, 'crownBaseM': 1.7, 'crownRadiusM': 3.42}, 'crownTop': (21.0, 23.0)},
    'open': {'stem': 'exports/sitka-spruce-mature-open', 'impostorMaterial': 'M_SitkaImpostor_Open',
             'impostor': ('textures/sitka/sitka_open_impostor_albedo.png', 'sitka_open_impostor_albedo'),
             'reference': {'heightM': 20.0, 'dbhM': 0.50, 'crownBaseM': 1.1, 'crownRadiusM': 3.94}, 'crownTop': (19.0, 21.0)},
}

GLB_SHA256 = {
    'exports/sitka-spruce-mature-lod0.glb': 'c032a4c9a36c2f6e7c8df63dd36a2d2601243678a06013f91af42945875d1ff3',
    'exports/sitka-spruce-mature-lod1.glb': 'e73912c874795983c39f6f76ce1e19d67df3f30be7002a8b4380f7d996da091b',
    'exports/sitka-spruce-mature-lod2.glb': '074e4f56580c7199bf850c725c1af15e4224954de6c845a32c28d58fba073632',
    'exports/sitka-spruce-mature-edge-lod0.glb': '4ac172b73da7f6434c7a7340ee073dc0941ef9b0273d5c9bda3da3dc6603813c',
    'exports/sitka-spruce-mature-edge-lod1.glb': 'bfe0a990f1b5a04e0e8e3aa6834cf03c9ff89923b148113c7d4ca27bffb4f8f8',
    'exports/sitka-spruce-mature-edge-lod2.glb': '132a868523efe06df87d4488f6c145240befb7d55daaded4055faae1f9c5056f',
    'exports/sitka-spruce-mature-open-lod0.glb': '20e1d98080a256bb1b6bc355e8a65640d8b74ceca22a9401a3015995443e59a5',
    'exports/sitka-spruce-mature-open-lod1.glb': 'e1479f8a1929eb18b612ed69ffd6131c12849caa156698933f61ad77d117b662',
    'exports/sitka-spruce-mature-open-lod2.glb': '3aae53d59f0a8a9a7e6a51fec05890ecf133e57b8a5bd058a3713acf022ec05d',
}
BARK_FILE = 'textures/sitka/sitka_bark_albedo_1k.jpg'
BARK_NORMAL_FILE = 'textures/sitka/sitka_bark_nor_gl_1k.jpg'
FOLIAGE_FILE = 'textures/sitka/sitka_foliage_albedo_1k.png'
TEXTURE_SHA256 = {
    BARK_FILE: '3ac554927edc12d06951d56f97f13f3e62a68871ee250c2fef92b732b09cd7fc',
    BARK_NORMAL_FILE: pt.PINE_SHARED_SHA256,
    FOLIAGE_FILE: 'c10de6b0610385696bd8d5e8580ae9e50ca6e223ffaca54d5d1d831065ffeb27',
    'textures/sitka/sitka_impostor_albedo.png': '56c1d30cb633b4525974993bee9041b88ea58d11149434372c6ce9ef7c7a439c',
    'textures/sitka/sitka_edge_impostor_albedo.png': '16c3dafae7072cd6816df5d8482c1703e594332b6772160989b56dc66de80205',
    'textures/sitka/sitka_open_impostor_albedo.png': '7a920b7b87cd57209bace695fe7dbe9009e68d9289710e3877cbccc626bc4255',
}
# Shared textures: key -> (key in another block whose bytes are identical, the pinned SHA-256 that must appear in geometry.js).
SHARED = {
    'sitka-spruce-bark': ('sitka-spruce-bark', TEXTURE_SHA256[BARK_FILE]),
    'sitka-spruce-bark-normal': (pt.PINE_SHARED_TEXTURE, pt.PINE_SHARED_SHA256),
}
# (node, texture key) after merging -> runtime material key.
FOLIAGE_KEY = 'sitka-spruce-pass3-foliage'   # own key: never shadows (or is shadowed by) the TREES pass-1 atlas
MATERIAL_KEY = {('Trunk', 'sitka-spruce-bark'): 'sitka3-bark', ('Crown', 'sitka-spruce-bark'): 'sitka3-branch',
                ('Crown', FOLIAGE_KEY): 'sitka3-foliage'}
# Runtime LOD slots: 0 = LOD0, 1 = LOD1, 2 = far LOD DERIVED offline from the LOD1 file (the 2026-12-06 owner-approved method
# of the pass-1 build: trunk kept, crown branch tubes dropped, every keepEvery-th foliage card kept and enlarged x cardScale),
# 3 = the 120-triangle LOD2 impostor, drawn only for tiny trees (runtime tiny-LOD rule).
DERIVE_FAR = {'from': 1, 'keepEvery': 3, 'cardScale': 1.5}
SLOTS = ((0, 0, None), (1, 1, None), (2, 1, DERIVE_FAR), (3, 2, None))   # (runtime slot, file LOD, derivation)


def die(msg):
    sys.stderr.write('PACK-SITKA3 FAIL: ' + msg + '\n')
    sys.exit(1)


def impostor_key(form):
    return 'sitka-spruce-impostor-' + form


def impostor_material(form):
    return 'sitka3-impostor-' + form


def parse_spec(form):
    """pack-trees.parse_tree_glb spec for one growth form (material -> (node, texture key); texture key -> file/image)."""
    f = FORM_SPEC[form]
    return {
        'materials': {
            'M_SitkaBark_1k': ('Trunk', 'sitka-spruce-bark'),
            'M_SitkaDeadwood_1k': ('Trunk', 'sitka-spruce-bark'),
            'M_SitkaBranch_1k': ('Crown', 'sitka-spruce-bark'),
            'M_SitkaFoliage_1k': ('Crown', FOLIAGE_KEY),
            f['impostorMaterial']: ('Crown', impostor_key(form)),
        },
        'textures': {
            'sitka-spruce-bark': (BARK_FILE, 'color', 'sitka_bark_albedo_1k'),
            'sitka-spruce-bark-normal': (BARK_NORMAL_FILE, 'normal', 'sitka_bark_nor_gl_1k'),
            FOLIAGE_KEY: (FOLIAGE_FILE, 'cutout', 'sitka_foliage_albedo_1k'),
            impostor_key(form): (f['impostor'][0], 'cutout', f['impostor'][1]),
        },
        'foliageNormalImage': 'sitka_foliage_normal_1k',
    }


def read_inputs(root):
    data = {}
    for rel, want in sorted(list(GLB_SHA256.items()) + list(TEXTURE_SHA256.items())):
        path = os.path.join(root, rel)
        if not os.path.isfile(path):
            die('missing input ' + rel)
        with open(path, 'rb') as fh:
            raw = fh.read()
        got = pa.sha256(raw)
        if got != want:
            die('sha256 mismatch for %s: %s (pinned %s)' % (rel, got, want))
        data[rel] = raw
    mpath = os.path.join(root, MANIFEST)
    if not os.path.isfile(mpath):
        die('missing ' + MANIFEST)
    with open(mpath, 'rb') as fh:
        data[MANIFEST] = fh.read()
    return data


def check_manifest(manifest):
    entries = {'exports/' + a['file']: a for a in manifest['assets']}
    for rel, want in GLB_SHA256.items():
        e = entries.get(rel)
        if not e or e.get('sha256') != want:
            die('manifest entry for %s missing or its sha256 differs from the pin' % rel)
    forms = manifest.get('sitkaPass3', {}).get('growthForms')
    if not forms:
        die('manifest has no sitkaPass3.growthForms')
    for form, f in FORM_SPEC.items():
        g = forms.get(form) or {}
        ref = f['reference']
        for k in ('heightM', 'dbhM', 'crownBaseM'):
            if g.get(k) != ref[k]:
                die('manifest sitkaPass3.growthForms.%s.%s = %r, expected %r' % (form, k, g.get(k), ref[k]))
        p95 = (g.get('visibleCrownRadiusMaster') or {}).get('p95')
        if p95 != ref['crownRadiusM']:
            die('manifest sitkaPass3.growthForms.%s visible crown radius p95 = %r, expected %r' % (form, p95, ref['crownRadiusM']))
    return entries


def impostor_png(raw):
    """2048 x 1024 RGBA atlas -> 1024 x 512: alpha-weighted box filter, transparent texels dilated from opaque neighbours."""
    w, h, ch, px = pa.png_decode(raw)
    if ch != 4:
        die('impostor atlas is not RGBA')
    nw, nh, ch, out = pa.downsample(w, h, ch, px, IMPOSTOR_DOWNSAMPLE, 'cutout')
    pa.dilate_transparent(nw, nh, out)
    return pa.png_encode(nw, nh, ch, out), (w, h), (nw, nh), out


def build(data):
    manifest = json.loads(data[MANIFEST])
    entries = check_manifest(manifest)
    blob = pa.Blob()
    models = {}
    model_stats = []
    materials = {}
    parsed = {}
    for form in FORMS:
        spec = parse_spec(form)
        for slot, file_lod, derive in SLOTS:
            rel = '%s-lod%d.glb' % (FORM_SPEC[form]['stem'], file_lod)
            prims, images = pt.parse_tree_glb(rel, data[rel], spec)
            for p in prims:
                img = spec['textures'][p['texture']]
                if pa.sha256(images.get(img[2], b'')) != TEXTURE_SHA256[img[0]]:
                    die('%s: embedded image %s is not byte-identical to %s' % (rel, img[2], img[0]))
            tri = {'Trunk': sum(len(p['idx']) for p in prims if p['node'] == 'Trunk') // 3,
                   'Crown': sum(len(p['idx']) for p in prims if p['node'] == 'Crown') // 3}
            tri['Total'] = tri['Trunk'] + tri['Crown']
            if tri != entries[rel]['triangles']:
                die('%s triangles %r != manifest %r' % (rel, tri, entries[rel]['triangles']))
            if derive:
                prims = pt.derive_far_lod(rel, prims, derive)
                tri = {'Trunk': sum(len(p['idx']) for p in prims if p['node'] == 'Trunk') // 3,
                       'Crown': sum(len(p['idx']) for p in prims if p['node'] == 'Crown') // 3}
                tri['Total'] = tri['Trunk'] + tri['Crown']
            crown_y = [y for p in prims if p['node'] == 'Crown' for y in p['pos'][1::3]]
            trunk_y = [y for p in prims if p['node'] == 'Trunk' for y in p['pos'][1::3]]
            crown_r = max(math.hypot(p['pos'][i], p['pos'][i + 2]) for p in prims if p['node'] == 'Crown' for i in range(0, len(p['pos']), 3))
            lo, hi = FORM_SPEC[form]['crownTop']
            if not (lo <= max(crown_y) <= hi and -0.5 <= min(trunk_y) <= 0.0):
                die('%s envelope out of range: crown y max %.3f trunk y min %.3f' % (rel, max(crown_y), min(trunk_y)))
            merged = pt.merge_primitives(rel, prims)
            encoded = []
            for p in merged:
                mkey = impostor_material(form) if p['texture'] == impostor_key(form) else MATERIAL_KEY.get((p['node'], p['texture']))
                if not mkey:
                    die('%s: no runtime material for %s/%s' % (rel, p['node'], p['texture']))
                cutoff = p['alphaCutoff'] if p['alphaCutoff'] is not None else (0.5 if p['alpha'] == 'MASK' else None)
                params = {'texture': p['texture'], 'alpha': p['alpha'], 'alphaCutoff': cutoff, 'doubleSided': p['doubleSided'],
                          'normalScale': p['normalScale']}
                entry = materials.setdefault(mkey, dict(params, glbMaterials=[]))
                if {k: entry[k] for k in params} != params:
                    die('%s: material %s parameters %r differ from %r' % (rel, mkey, params, {k: entry[k] for k in params}))
                for n in p['glbMaterials']:
                    if n not in entry['glbMaterials']:
                        entry['glbMaterials'].append(n)
                vc = len(p['pos']) // 3
                qpos, plo, phi = pa.quantise(p['pos'], 3)
                quv, ulo, uhi = pa.quantise(p['uv'], 2)
                qcol, clo, chi = pa.quantise(p['col'], 3)
                encoded.append({
                    'node': p['node'], 'texture': p['texture'], 'material': mkey, 'alpha': p['alpha'], 'alphaCutoff': cutoff,
                    'doubleSided': p['doubleSided'], 'normalScale': p['normalScale'], 'vertexCount': vc, 'indexCount': len(p['idx']),
                    'position': blob.add('u16', qpos), 'positionMin': plo, 'positionMax': phi,
                    'normal': blob.add('i8', pa.pack_normals(p['nrm'])),
                    'uv': blob.add('u16', quv), 'uvMin': ulo, 'uvMax': uhi,
                    'color': blob.add('u16', qcol), 'colorMin': clo, 'colorMax': chi,
                    'index': blob.add('u16', pa.pack_indices(p['idx'], vc)),
                })
            parsed[(form, slot)] = {
                'rel': rel, 'tri': tri, 'encoded': encoded, 'vertices': sum(len(p['pos']) // 3 for p in prims),
                'derived': pt.derive_description(derive) if derive else None,
                'primitives': ['%s/%s->%s' % (p['node'], '+'.join(p['glbMaterials']),
                                              impostor_material(form) if p['texture'] == impostor_key(form) else MATERIAL_KEY.get((p['node'], p['texture'])))
                               for p in merged],
                'envelope': {'crownYMin': round(min(crown_y), 4), 'crownYMax': round(max(crown_y), 4),
                             'crownGeometryMaxRadius': round(crown_r, 4), 'trunkYMin': round(min(trunk_y), 4)},
            }
    # Model keys: the three art labels alias the interior form (one approved interior model, as in TREES); edge / open are
    # the growth-form keys the runtime selects by its display rule.
    for form in FORMS:
        for variant in (ART_VARIANTS if form == 'interior' else (form,)):
            for slot, _, _ in SLOTS:
                info = parsed[(form, slot)]
                key = '%s:%s:%d' % (SPECIES_ID, variant, slot)
                models[key] = {'kind': 'living-tree', 'speciesId': SPECIES_ID, 'variant': variant, 'growthForm': form, 'lod': slot,
                               'source': info['rel'], 'sourceSha256': GLB_SHA256[info['rel']],
                               'reference': dict(FORM_SPEC[form]['reference']), 'triangles': info['tri']['Total'],
                               'primitives': info['encoded']}
                if info['derived']:
                    models[key]['derived'] = info['derived']
                model_stats.append({'key': key, 'growthForm': form, 'source': info['rel'], 'sha256': GLB_SHA256[info['rel']],
                                    'bytes': len(data[info['rel']]), 'derived': info['derived'], 'triangles': info['tri'],
                                    'vertices': info['vertices'], 'primitives': info['primitives'], 'measuredEnvelopeM': info['envelope']})
    textures = {}
    tex_stats = []
    tex_files = {'sitka-spruce-bark': BARK_FILE, 'sitka-spruce-bark-normal': BARK_NORMAL_FILE, FOLIAGE_KEY: FOLIAGE_FILE}
    tex_files.update({impostor_key(f): FORM_SPEC[f]['impostor'][0] for f in FORMS})
    for key, f in sorted(tex_files.items()):
        raw = data[f]
        role = 'normal' if key.endswith('-normal') else ('color' if key == 'sitka-spruce-bark' else 'cutout')
        if key in SHARED:
            w, ht, ch = pt.jpeg_info(raw)
            meta = {'width': w, 'height': ht, 'channels': ch, 'colorSpace': 'linear' if role == 'normal' else 'srgb', 'meanHex': None,
                    'role': role, 'sha256': TEXTURE_SHA256[f], 'mime': 'image/jpeg', 'sharedWith': SHARED[key][0]}
            textures[key] = {'meta': meta, 'uri': None}
            tex_stats.append({'key': key, 'file': f, 'sha256': TEXTURE_SHA256[f], 'bytes': len(raw), 'size': '%dx%d' % (w, ht),
                              'embedded': False, 'sharedWith': SHARED[key][0], 'role': role})
            continue
        if key.startswith('sitka-spruce-impostor-'):
            out, (sw, sh), (w, ht), px = impostor_png(raw)
            ch = 4
            note = 'downsampled x%d from %dx%d (alpha-weighted box filter, dilated), re-encoded PNG' % (IMPOSTOR_DOWNSAMPLE, sw, sh)
        else:
            out = raw
            w, ht, ch, px = pa.png_decode(raw)
            note = 'byte-for-byte'
        meta = {'width': w, 'height': ht, 'channels': ch, 'colorSpace': 'srgb', 'meanHex': pa.mean_hex(w, ht, ch, px), 'role': role,
                'sha256': pa.sha256(out), 'sourceSha256': TEXTURE_SHA256[f], 'mime': 'image/png'}
        textures[key] = {'meta': meta, 'uri': 'data:image/png;base64,' + base64.b64encode(out).decode('ascii')}
        tex_stats.append({'key': key, 'file': f, 'sourceSha256': TEXTURE_SHA256[f], 'sourceBytes': len(raw), 'embeddedSha256': pa.sha256(out),
                          'embeddedBytes': len(out), 'size': '%dx%d' % (w, ht), 'embedded': True, 'conversion': note, 'role': role})
    meta = {
        'format': 'ccf-view25d-sitka3/1',
        'source': {'workshop': 'Realistic-Tree-Pilot-20261202', 'pass': 'Sitka Pass 3 crisp tiers (2026-12-08)',
                   'files': {k: v for k, v in sorted(GLB_SHA256.items())}},
        'species': [SPECIES_ID],
        'growthForms': {f: {'reference': dict(FORM_SPEC[f]['reference']), 'models': ['%s:%s:%d' % (SPECIES_ID, ART_VARIANTS[0] if f == 'interior' else f, l) for l, _, _ in SLOTS]}
                        for f in FORMS},
        'edgeOpenSide': '+X',
        'materials': {k: v for k, v in sorted(materials.items())},
        'views': blob.views,
        'models': models,
    }
    stats = {'models': model_stats, 'textures': tex_stats, 'blobBytes': len(blob.data), 'dedupHits': blob.dedup_hits,
             'dedupBytesSaved': blob.dedup_bytes}
    return meta, bytes(blob.data), textures, stats, manifest


def render_block(meta, blob_bytes, textures):
    lines = [BEGIN_MARK + ' (view25d/assets/pack-sitka3.py; regenerate, never edit by hand) ==== //',
             '// Offline conversion of the Sitka spruce Pass 3 "crisp tiers" interactive LODs (3 growth forms x LOD 0/1/2 = 9 GLBs,',
             '// each pinned by SHA-256). Replaces the TREES Sitka models in place (same keys) and adds the edge / open forms.',
             '// Vertex data: positions/uvs/COLOR_0 uint16 quantised against per-primitive min/max, normals int8, indices uint16.',
             'const SITKA3_PAYLOAD_META = ' + json.dumps(meta, separators=(',', ':'), sort_keys=True) + ';']
    b64 = base64.b64encode(blob_bytes).decode('ascii')
    lines.append('const SITKA3_PAYLOAD_BLOB_BASE64 = [')
    for i in range(0, len(b64), 4096):
        lines.append("  '" + b64[i:i + 4096] + "',")
    lines.append("].join('');")
    lines.append('const SITKA3_PAYLOAD_TEXTURES = {')
    for key in sorted(textures):
        t = textures[key]
        head = '  ' + json.dumps(key) + ': { meta: ' + json.dumps(t['meta'], separators=(',', ':'), sort_keys=True)
        if t['uri'] is None:
            lines.append(head + ', uri: null },')  # byte-identical to another block's texture: shared, never embedded twice
            continue
        lines.append(head + ', uri: [')
        for i in range(0, len(t['uri']), 4096):
            lines.append("    '" + t['uri'][i:i + 4096] + "',")
        lines.append("  ].join('') },")
    lines.append('};')
    lines.append(END_MARK)
    return '\n'.join(lines) + '\n'


def splice(text, block):
    start = text.find(BEGIN_MARK)
    if start < 0:
        # First run: insert right after the TREES block (the tree blocks stay together; HEDGEROW / DEADWOOD keep their order and
        # REGEN stays last, as the existing block-order tests require). Nothing references the SITKA3 constants at module
        # evaluation time.
        at = text.find(TREES_END_MARK)
        if at < 0:
            die('no TREES block in geometry.js')
        at = text.index('\n', at) + 1
        return text[:at] + '\n' + block + text[at:]
    end = text.find(END_MARK, start)
    if end < 0:
        die('BEGIN marker without END marker in geometry.js')
    end += len(END_MARK)
    if text[end:end + 1] == '\n':
        end += 1
    return text[:start] + block + text[end:]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--workshop', required=True, help='Realistic-Tree-Pilot workshop root (read only)')
    ap.add_argument('--geometry', default=os.path.join(HERE, '..', 'geometry.js'))
    ap.add_argument('--check', action='store_true', help='verify geometry.js and sitka3-provenance.json are reproducible; write nothing')
    args = ap.parse_args()

    data = read_inputs(args.workshop)
    meta, blob_bytes, textures, stats, manifest = build(data)
    block = render_block(meta, blob_bytes, textures)
    geometry_path = os.path.normpath(args.geometry)
    with open(geometry_path, 'rb') as fh:
        old = fh.read().decode('utf-8')
    for key, (other, sha) in SHARED.items():
        if '"%s": { meta: {' % other not in old or '"sha256":"%s"' % sha not in old:
            die('geometry.js has no texture %s with sha256 %s to share for %s' % (other, sha, key))
    new = splice(old, block)
    if '\r' in new or new.startswith('﻿'):
        die('CR/BOM in output')
    provenance = {
        'generator': 'view25d/assets/pack-sitka3.py',
        'python': sys.version.split()[0],
        'zlib': zlib.ZLIB_VERSION,
        'manifestAtGeneration': {'sha256': pa.sha256(data[MANIFEST]), 'status': manifest.get('sitkaPass3', {}).get('status')},
        'command': 'python3 -I -B Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-sitka3.py --workshop <Realistic-Tree-Pilot-20261202>',
        'source': {
            'workshop': 'Realistic-Tree-Pilot-20261202 (owner asset workshop; exports/ + textures/sitka/), read only',
            'workshopPath': '<CCF-Asset-Workshop>/Realistic-Tree-Pilot-20261202 (passed with --workshop; no machine path recorded)',
            'report': 'reports/SITKA-PASS3-REPORT.md',
            'glbSha256': {k: v for k, v in sorted(GLB_SHA256.items())},
            'textureSha256': {k: v for k, v in sorted(TEXTURE_SHA256.items())},
            'referenceDimensions': {f: dict(FORM_SPEC[f]['reference']) for f in FORMS},
            'referenceNote': 'heightM / dbhM / crownBaseM from the workshop manifest sitkaPass3.growthForms; crownRadiusM = the '
                             'measured visible crown radius p95 of each pass-3 master (SITKA-PASS3-REPORT.md section 4), so the '
                             'engine radiusM maps to the visible crown edge. Art calibration only, not engine data.',
            'statusNote': 'The workshop manifest status reads PILOT CANDIDATE / stopped for owner visual sign-off; the task packet '
                          '(owner) directs wiring Pass 3 into the 2.5D view. Disclosed, not resolved here.',
            'licenceNote': 'Workshop reports/PROVENANCE-AND-LICENCES.md: geometry and needle atlas original (procedural, Blender); bark '
                           'from a Poly Haven CC0 scan (pine-bark stand-in, owner ruling). Publication/licensing is a separate owner gate.',
        },
        'modelKeys': {'interior': ['%s:%s:{0,1,2,3}' % (SPECIES_ID, v) for v in ART_VARIANTS],
                      'edge': ['%s:edge:{0,1,2,3}' % SPECIES_ID], 'open': ['%s:open:{0,1,2,3}' % SPECIES_ID]},
        'lodSlots': {'0': 'lod0', '1': 'lod1', '2': 'lod1 (derived far LOD)', '3': 'lod2 (120-triangle impostor; tiny trees only: projected crown under 40 px, on- or off-screen)'},
        'derivedLods': {'2': pt.derive_description(DERIVE_FAR) + ' (per growth form)'},
        'derivedLodApproval': 'The owner approved this derivation method for the pass-1 Sitka far LOD on 2026-12-06 (trees-provenance.json '
                              'derivedLodApproval). Its application to Pass 3 (every 3rd card x1.5, chosen to keep the tiers crisper than '
                              'the pass-1 every 4th x1.8) was confirmed by the owner on 2026-12-09 (Repair 2 authorisation, decision D-1).',
        'edgeOrientation': 'edge form: open (light) side faces glTF +X (three.js +X); the display layer yaws edge trees so +X points '
                           'out of their rack across the nearest rack boundary, with a small deterministic yaw variation.',
        'output': {
            'file': 'Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js (generated SITKA3 block only)',
            'generatedBlockBytes': len(block.encode('utf-8')),
            'generatedBlockSha256': pa.sha256(block.encode('utf-8')),
            'binaryBlobBytes': stats['blobBytes'],
            'embeddedTextureBytes': sum(t['embeddedBytes'] for t in stats['textures'] if t['embedded']),
            'dedupHits': stats['dedupHits'], 'dedupBytesSaved': stats['dedupBytesSaved'],
        },
        'materialMapping': {k: dict(v) for k, v in sorted(meta['materials'].items())},
        'materialNotes': {
            'deadwoodMerge': 'GLB M_SitkaDeadwood_1k (Trunk dead branches/stubs, normal scale 2.0, baseColorFactor 0.55 folded into '
                             'COLOR_0) is merged into the Trunk bark primitive and so drawn with the stem bark normal scale 3.2 '
                             '(draw-call budget: one Trunk batch per LOD).',
            'ignored': 'roughness / metallic factors and the foliage normal map (Lambert materials, like the other realistic species).',
        },
        'embeddedModels': stats['models'],
        'embeddedTextures': stats['textures'],
        'notEmbedded': {
            'masters': '*-master.glb are offline / close-up / bake sources, never read by this packer.',
            'foliage-normal-maps': 'sitka_foliage_normal_1k.png (as for TREES: lean bundle, vertex normals kept).',
            '2k-textures': 'the 1k set is what every interactive LOD references.',
            'impostor-full-size': 'the 2048 x 1024 impostor atlases are embedded downsampled x2 (LOD2 is a tiny / distant tree LOD).',
        },
    }
    prov_path = os.path.join(HERE, 'sitka3-provenance.json')
    prov_text = json.dumps(provenance, indent=2, sort_keys=True) + '\n'
    if args.check:
        ok = new == old
        prov_ok = False
        if os.path.exists(prov_path):
            with open(prov_path) as fh:
                committed = json.loads(fh.read())
            ignored = ('python', 'zlib', 'manifestAtGeneration')
            prov_ok = all(committed.get(k) == provenance[k] for k in provenance if k not in ignored)
        print('CHECK geometry.js generated SITKA3 block reproducible: %s' % ('PASS' if ok else 'FAIL'))
        print('CHECK sitka3-provenance.json matches (python/zlib/manifestAtGeneration ignored): %s' % ('PASS' if prov_ok else 'FAIL'))
        print('generated block sha256 %s (%d bytes)' % (provenance['output']['generatedBlockSha256'], provenance['output']['generatedBlockBytes']))
        sys.exit(0 if (ok and prov_ok) else 1)
    with open(geometry_path, 'wb') as fh:
        fh.write(new.encode('utf-8'))
    with open(prov_path, 'wb') as fh:
        fh.write(prov_text.encode('utf-8'))
    print('inputs verified: %d GLB + %d textures' % (len(GLB_SHA256), len(TEXTURE_SHA256)))
    seen = set()
    for m in stats['models']:
        if m['source'] in seen:
            continue
        seen.add(m['source'])
        print('model %-28s %-44s tris %5d (trunk %3d) env %s' % (m['key'], m['source'], m['triangles']['Total'], m['triangles']['Trunk'], json.dumps(m['measuredEnvelopeM'])))
    for t in stats['textures']:
        print('texture %-34s %s %s' % (t['key'], t['size'], ('embedded %d bytes (%s)' % (t['embeddedBytes'], t['conversion'])) if t['embedded'] else 'shared with ' + t['sharedWith']))
    print('blob %d bytes (dedup saved %d over %d views); generated block %d bytes sha256 %s' % (
        stats['blobBytes'], stats['dedupBytesSaved'], stats['dedupHits'], provenance['output']['generatedBlockBytes'],
        provenance['output']['generatedBlockSha256']))


if __name__ == '__main__':
    main()
