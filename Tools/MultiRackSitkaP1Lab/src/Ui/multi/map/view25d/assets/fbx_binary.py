"""Minimal reader for binary FBX 7.x meshes (standard library only; offline packers only, never in the browser).

It reads what the tree form packers need from the project-owned Unity FBXs: each Geometry's vertices, triangle corners,
per-corner normals / UVs / colours, per-triangle material slot, the Model it belongs to and that Model's material names in
slot order. Anything it does not understand (non-triangle polygons, unexpected mapping modes, node transforms, a unit scale
other than the one the caller expects) raises FbxError instead of guessing.
"""
import struct
import zlib


class FbxError(Exception):
    pass


_SCALAR = {'Y': '<h', 'C': '<?', 'I': '<i', 'F': '<f', 'D': '<d', 'L': '<q'}
_ARRAY = {'f': 'f', 'd': 'd', 'l': 'q', 'i': 'i', 'b': '?'}


def parse(data):
    """Returns (version, top-level nodes); a node is (name, [properties], [children])."""
    if data[:21] != b'Kaydara FBX Binary  \x00':
        raise FbxError('not a binary FBX')
    version = struct.unpack_from('<I', data, 23)[0]
    wide = version >= 7500

    def node(pos):
        if wide:
            end, count, _ = struct.unpack_from('<QQQ', data, pos)
            pos += 24
        else:
            end, count, _ = struct.unpack_from('<III', data, pos)
            pos += 12
        name_len = data[pos]
        pos += 1
        name = data[pos:pos + name_len].decode('ascii')
        pos += name_len
        if end == 0:
            return None, pos
        props = []
        for _ in range(count):
            kind = chr(data[pos])
            pos += 1
            if kind in _SCALAR:
                fmt = _SCALAR[kind]
                props.append(struct.unpack_from(fmt, data, pos)[0])
                pos += struct.calcsize(fmt)
            elif kind in _ARRAY:
                n, encoding, size = struct.unpack_from('<III', data, pos)
                pos += 12
                raw = data[pos:pos + size]
                pos += size
                if encoding == 1:
                    raw = zlib.decompress(raw)
                elif encoding != 0:
                    raise FbxError('unknown array encoding')
                props.append(list(struct.unpack('<%d%s' % (n, _ARRAY[kind]), raw)))
            elif kind in 'SR':
                n = struct.unpack_from('<I', data, pos)[0]
                pos += 4
                raw = data[pos:pos + n]
                pos += n
                props.append(raw.decode('utf-8') if kind == 'S' else raw)
            else:
                raise FbxError('unknown property type ' + kind)
        children = []
        while pos < end:
            child, pos = node(pos)
            if child is None:
                break
            children.append(child)
        return (name, props, children), end

    nodes = []
    pos = 27
    while pos < len(data):
        top, pos = node(pos)
        if top is None:
            break
        nodes.append(top)
    return version, nodes


def _child(node, name):
    for c in node[2]:
        if c[0] == name:
            return c
    return None


def _children(node, name):
    return [c for c in node[2] if c[0] == name]


def _short(name):
    # Object names are stored as 'Name\x00\x01Class'.
    return name.split('\x00')[0]


def _properties70(node):
    p70 = _child(node, 'Properties70')
    return {p[1][0]: p[1][4:] for p in (p70[2] if p70 else [])}


def _layer(geometry, element, values_key, index_key):
    el = _child(geometry, element)
    if el is None:
        return None, None
    mapping = _child(el, 'MappingInformationType')[1][0]
    reference = _child(el, 'ReferenceInformationType')[1][0]
    values = _child(el, values_key)[1][0]
    index = None
    # The material layer stores its slot numbers directly in Materials (IndexToDirect without a separate index array).
    if reference == 'IndexToDirect':
        if index_key is not None:
            index = _child(el, index_key)[1][0]
    elif reference != 'Direct':
        raise FbxError('%s reference %s' % (element, reference))
    return (mapping, values, index), el


def read_meshes(data, unit_scale=None):
    """Mesh models of one FBX: {model name: {'materials': [names in slot order], 'positions', 'corners', 'normals', 'uvs',
    'colors', 'slots'}}. positions is a flat xyz list; corners lists the vertex index of each triangle corner (3 per triangle);
    normals / uvs / colors are flat per-corner lists (3 / 2 / 4 floats); slots is the material slot of each triangle."""
    _, nodes = parse(data)
    top = {n[0]: n for n in nodes}
    settings = _properties70(top['GlobalSettings'])
    axes = tuple(settings[k][0] for k in ('UpAxis', 'UpAxisSign', 'FrontAxis', 'FrontAxisSign', 'CoordAxis', 'CoordAxisSign'))
    if axes != (1, 1, 2, 1, 0, 1):
        raise FbxError('unexpected axis system %r (expected Y up, Z front, X right)' % (axes,))
    if unit_scale is not None and settings['UnitScaleFactor'][0] != unit_scale:
        raise FbxError('unit scale %r (expected %r)' % (settings['UnitScaleFactor'][0], unit_scale))
    objects = {o[1][0]: o for o in top['Objects'][2] if o[1]}
    parents = {}
    material_links = {}
    for c in top['Connections'][2]:
        # Broadleaf FBXs also bind textures to material properties. The importer assigns
        # shared maps by slot, so never follow embedded texture paths.
        if (c[1][0] == 'OP' and objects[c[1][1]][0] == 'Texture' and objects[c[1][2]][0] == 'Material'
                and c[1][3] in ('DiffuseColor', 'TransparencyFactor', 'NormalMap')):
            continue
        if c[1][0] != 'OO':
            raise FbxError('unexpected connection type ' + str(c[1][0]))
        child, parent = c[1][1], c[1][2]
        kind = objects[child][0] if child in objects else None
        if kind == 'Material':
            material_links.setdefault(parent, []).append(_short(objects[child][1][1]))
        else:
            parents[child] = parent
    meshes = {}
    for oid, obj in objects.items():
        if obj[0] != 'Geometry':
            continue
        model = objects.get(parents.get(oid))
        if model is None or model[0] != 'Model':
            raise FbxError('geometry without model')
        model_id = model[1][0]
        if parents.get(model_id) != 0:
            raise FbxError('model %s is parented' % _short(model[1][1]))
        props = _properties70(model)
        for key in ('Lcl Translation', 'Lcl Rotation', 'Lcl Scaling', 'GeometricTranslation', 'GeometricRotation', 'GeometricScaling',
                    'PreRotation', 'PostRotation', 'RotationOffset', 'ScalingOffset'):
            if key in props:
                want = [1.0, 1.0, 1.0] if 'Scaling' in key else [0.0, 0.0, 0.0]
                if [float(v) for v in props[key][-3:]] != want:
                    raise FbxError('model %s has a non-identity %s' % (_short(model[1][1]), key))
        positions = _child(obj, 'Vertices')[1][0]
        polygon = _child(obj, 'PolygonVertexIndex')[1][0]
        corners = []
        count = 0
        for i in polygon:
            count += 1
            corners.append(~i if i < 0 else i)
            if i < 0:
                if count != 3:
                    raise FbxError('non-triangle polygon')
                count = 0
        if count:
            raise FbxError('unterminated polygon')
        n_corners = len(corners)
        n_tris = n_corners // 3

        def per_corner(element, values_key, index_key, width):
            layer, _ = _layer(obj, element, values_key, index_key)
            if layer is None:
                raise FbxError('missing ' + element)
            mapping, values, index = layer
            if mapping != 'ByPolygonVertex':
                raise FbxError('%s mapping %s' % (element, mapping))
            out = []
            for k in range(n_corners):
                j = index[k] if index is not None else k
                out.extend(values[j * width:(j + 1) * width])
            return out

        mat_layer, _ = _layer(obj, 'LayerElementMaterial', 'Materials', None)
        mapping, mat_values, _ = mat_layer
        if mapping == 'AllSame':
            slots = [mat_values[0]] * n_tris
        elif mapping == 'ByPolygon' and len(mat_values) == n_tris:
            slots = list(mat_values)
        else:
            raise FbxError('material mapping %s' % mapping)
        name = _short(model[1][1])
        if name in meshes:
            raise FbxError('duplicate model ' + name)
        meshes[name] = {
            'materials': material_links.get(model_id, []),
            'positions': [float(v) for v in positions],
            'corners': corners,
            'normals': per_corner('LayerElementNormal', 'Normals', 'NormalsIndex', 3),
            'uvs': per_corner('LayerElementUV', 'UV', 'UVIndex', 2),
            'colors': per_corner('LayerElementColor', 'Colors', 'ColorIndex', 4),
            'slots': slots,
        }
    return meshes
