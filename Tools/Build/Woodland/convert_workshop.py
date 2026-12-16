"""Convert locked workshop GLBs to metre-scale FBXs. No material or source edits.

Run in a disposable Blender 4.0.2 process with --background --factory-startup
--python-exit-code 1 --python convert_workshop.py -- OUTPUT_DIRECTORY FILE.glb ...
Use a fresh output directory. Original UVs, shading normals, linear vertex
colours and material slots travel with the meshes. Unity supplies the maps.
"""
import sys
from pathlib import Path

import bpy


def simplify_wood(obj, ratio):
    bpy.context.view_layer.objects.active = obj
    modifier = obj.modifiers.new("Reduce wood", "DECIMATE")
    modifier.ratio = ratio
    modifier.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=modifier.name)


def reduce_spruce(mid_distance):
    """Thin complete connected sprays, never individual triangles within a spray."""
    from random import Random
    import bmesh

    crown = bpy.data.objects["Crown"]
    foliage = crown.copy()
    foliage.data = crown.data.copy()
    bpy.context.collection.objects.link(foliage)
    for obj, slot in ((crown, 0), (foliage, 1)):
        mesh = bmesh.new()
        mesh.from_mesh(obj.data)
        remove = {v for f in mesh.faces if f.material_index != slot for v in f.verts}
        if slot == 1:
            # The far set is a subset of the middle set. Preserve the silhouette
            # with a small increase in projected area as density falls.
            rng = Random(727)
            for vertex in mesh.verts:
                if vertex in remove or vertex.tag:
                    continue
                connected = [vertex]
                vertex.tag = True
                for item in connected:
                    for edge in item.link_edges:
                        other = edge.other_vert(item)
                        if not other.tag:
                            other.tag = True
                            connected.append(other)
                assert len(connected) in (6, 9), "Unrecognised Pass 7 spray"
                if rng.random() > (.22 if mid_distance else .052):
                    remove.update(connected)
                else:
                    centre = sum((v.co for v in connected), vertex.co * 0) / len(connected)
                    for v in connected:
                        v.co = centre + (v.co - centre) * (1.12 if mid_distance else 1.40)
        bmesh.ops.delete(mesh, geom=list(remove), context="VERTS")
        mesh.to_mesh(obj.data)
        mesh.free()

    simplify_wood(bpy.data.objects["Trunk"], .32 if mid_distance else .11)
    simplify_wood(crown, .18 if mid_distance else .042)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in (crown, foliage):
        obj.select_set(True)
    bpy.context.view_layer.objects.active = crown
    bpy.ops.object.join()


def convert(source, output, detail=""):
    target = output / (source.stem + detail + ".fbx")
    if target.exists() or source.suffix.lower() != ".glb":
        raise ValueError(f"Expected a GLB and a new destination for {source.name}")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(source), import_shading="NORMALS")
    if detail:
        reduce_spruce(detail == "-mid")
    meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
    if not meshes:
        raise ValueError(source.name)
    # Omit the texture graph (and any local source paths) from the FBX.
    for material in bpy.data.materials:
        material.use_nodes = False
    for obj in meshes:
        obj.data.name = obj.name
        print("WORKSHOP", source.stem, obj.name, len(obj.data.polygons),
              tuple(round(n, 3) for n in obj.dimensions),
              [slot.name for slot in obj.material_slots])
    bpy.ops.export_scene.fbx(
        filepath=str(target), object_types={"MESH"}, axis_forward="-Z", axis_up="Y",
        apply_unit_scale=True, apply_scale_options="FBX_SCALE_ALL",
        bake_space_transform=True, bake_anim=False, use_mesh_modifiers=False,
        use_triangles=True, colors_type="LINEAR", path_mode="STRIP",
        use_custom_props=False, use_metadata=False)


if __name__ == "__main__":
    folder, *sources = [Path(p).resolve() for p in sys.argv[sys.argv.index("--") + 1:]]
    folder.mkdir(parents=True, exist_ok=True)
    for path in sources:
        convert(path, folder)
        if path.name.startswith("sitka-spruce-"):
            for level in ("-mid", "-far"):
                convert(path, folder, level)
