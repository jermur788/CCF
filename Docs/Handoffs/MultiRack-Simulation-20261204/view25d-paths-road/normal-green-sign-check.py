"""For each paths-road GLB: compare the authored glTF bitangent B = cross(N, T.xyz) * T.w (glTF 2.0: the +Y / green axis of
the normal texture) with dP/dv in the glTF UV space (V down; what three.js samples with flipY=false and what the vendored
r180 getTangentFrame() uses as its B column when the geometry has no tangent attribute). Also checks T against dP/du."""
import json, struct, sys, math, os

def read_glb(path):
    b = open(path, 'rb').read()
    magic, ver, length = struct.unpack_from('<III', b, 0)
    assert magic == 0x46546C67
    off = 12; js = None; binc = None
    while off < length:
        clen, ctype = struct.unpack_from('<II', b, off); off += 8
        chunk = b[off:off + clen]; off += clen
        if ctype == 0x4E4F534A: js = json.loads(chunk)
        elif ctype == 0x004E4942: binc = chunk
    return js, binc

COMP = {5126: ('f', 4), 5123: ('H', 2), 5125: ('I', 4), 5121: ('B', 1)}
NCOMP = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

def accessor(js, binc, i):
    a = js['accessors'][i]; bv = js['bufferViews'][a['bufferView']]
    fmt, size = COMP[a['componentType']]; n = NCOMP[a['type']]
    stride = bv.get('byteStride', size * n); base = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    assert not a.get('normalized'), 'normalized accessor not expected'
    return [struct.unpack_from('<' + fmt * n, binc, base + k * stride) for k in range(a['count'])]

sub = lambda a, b: tuple(x - y for x, y in zip(a, b))
dot = lambda a, b: sum(x * y for x, y in zip(a, b))
cross = lambda a, b: (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])
def unit(a):
    l = math.sqrt(dot(a, a)); return tuple(x / l for x in a) if l > 0 else a

glbdir = sys.argv[1]
report = {}
for name in sorted(os.listdir(glbdir)):
    if not name.endswith('.glb'): continue
    js, binc = read_glb(os.path.join(glbdir, name))
    prim = js['meshes'][0]['primitives'][0]; at = prim['attributes']
    P = accessor(js, binc, at['POSITION']); N = accessor(js, binc, at['NORMAL'])
    UV = accessor(js, binc, at['TEXCOORD_0']); T = accessor(js, binc, at['TANGENT'])
    idx = [i[0] for i in accessor(js, binc, prim['indices'])]
    neg = pos = skip = 0; tneg = tpos = 0; cos_b = []; wsigns = set(t[3] for t in T)
    for k in range(0, len(idx), 3):
        i0, i1, i2 = idx[k:k+3]
        e1, e2 = sub(P[i1], P[i0]), sub(P[i2], P[i0])
        du1, dv1 = UV[i1][0]-UV[i0][0], UV[i1][1]-UV[i0][1]
        du2, dv2 = UV[i2][0]-UV[i0][0], UV[i2][1]-UV[i0][1]
        det = du1*dv2 - du2*dv1
        if abs(det) < 1e-12: skip += 1; continue
        r = 1.0 / det
        dpdu = unit(tuple((e1[c]*dv2 - e2[c]*dv1)*r for c in range(3)))
        dpdv = unit(tuple((e2[c]*du1 - e1[c]*du2)*r for c in range(3)))
        for i in (i0, i1, i2):
            Bg = unit(tuple(x * T[i][3] for x in cross(N[i], T[i][:3])))
            c = dot(Bg, dpdv); cos_b.append(c)
            if c < 0: neg += 1
            else: pos += 1
            if dot(T[i][:3], dpdu) < 0: tneg += 1
            else: tpos += 1
    cos_b.sort()
    report[name] = {
        'corners': neg + pos, 'degenerateUvTriangles': skip, 'tangentW': sorted(wsigns),
        'glTFBitangent_vs_dPdv': {'antiParallel': neg, 'parallel': pos, 'cosMin': round(cos_b[0], 4), 'cosMedian': round(cos_b[len(cos_b)//2], 4), 'cosMax': round(cos_b[-1], 4)},
        'glTFTangent_vs_dPdu': {'agree': tpos, 'oppose': tneg},
    }
print(json.dumps(report, indent=1))
