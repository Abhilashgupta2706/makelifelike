"""Blender: place a scanned person (fetch_assets.py get person:ID) in your scene.
    sys.path.insert(0, "<this folder>"); from load_person import load_person
    load_person("assets_cc0/people/ID/ID_LOD1.obj", at=(x, y, ground_z), facing=angle)   # facing: radians from +X
Real size in metres, feet at the origin, fully textured. A frozen pose: it cannot be animated."""
import glob, math, os

import bpy

_CACHE = {}


def load_person(obj_path, at=(0, 0, 0), facing=0.0, height=None):
    obj_path = os.path.abspath(obj_path)
    if obj_path not in _CACHE:
        tex = glob.glob(glob.escape(obj_path[:-4]) + "*diffuse.png")
        if not tex:
            raise ValueError("load_person: no *diffuse.png beside " + obj_path)
        before = set(bpy.data.objects)
        bpy.ops.wm.obj_import(filepath=obj_path, forward_axis="Y", up_axis="Z")   # the file is already Z-up
        o = (set(bpy.data.objects) - before).pop()
        m = bpy.data.materials.new("scan")
        m.use_nodes = True
        t = m.node_tree.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(tex[0])
        b = m.node_tree.nodes["Principled BSDF"]
        m.node_tree.links.new(t.outputs["Color"], b.inputs["Base Color"])
        b.inputs["Roughness"].default_value = 0.75
        o.data.materials.clear()
        o.data.materials.append(m)
        _CACHE[obj_path] = (o.data, max(v.co.z for v in o.data.vertices))
        bpy.data.objects.remove(o)
    data, tall = _CACHE[obj_path]
    o = bpy.data.objects.new("person", data)   # repeats share the mesh
    bpy.context.scene.collection.objects.link(o)
    o.location = at
    o.rotation_euler.z = facing - math.pi / 2   # the scan faces +Y
    if height:
        o.scale = (height / tall,) * 3
    return o
