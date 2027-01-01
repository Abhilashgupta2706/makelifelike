"""blender -b --factory-startup --python-exit-code 1 -P tests/test_wear.py   (or python with pip bpy)"""
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scripts"))
try:
    import bpy
except ImportError:  # plain unittest discovery without Blender
    import unittest
    raise unittest.SkipTest("needs Blender")
from wear_audit import audit, vary, wear

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
scene = bpy.context.scene


def cube(name, at, colour):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    o = bpy.context.object
    o.name = name
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = colour
    o.data.materials.append(m)
    return o


cube("ground", (0, 0, -0.5), (0.3, 0.3, 0.3, 1))
hover = cube("hover", (3, 0, 2), (0.5, 0.1, 0.1, 1))
bpy.data.objects["ground"].scale = (20, 20, 1)
rock = cube("Rock", (-2, 0, 0.5), (0.4, 0.4, 0.4, 1))
for i in range(2):
    c = rock.copy()
    c.location.y = 2 + i * 2
    scene.collection.objects.link(c)

r = audit(scene)
assert r["floating"] == ["hover"], r["floating"]
assert len(r["identical_copies"]) == 1 and len(r["identical_copies"][0]) == 3, r["identical_copies"]
assert "hover" in r["flat_materials"]
assert vary(scene, ["rock*"]) == 3
assert audit(scene)["identical_copies"] == []
assert len(wear(scene)) == 3 and wear(scene) == []          # once only
after = audit(scene)["flat_materials"]
assert after == [], after

scene.render.engine = "CYCLES"
scene.cycles.samples = 8
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
scene.collection.objects.link(cam)
scene.camera = cam
cam.location, cam.rotation_euler = (0, -9, 2), (1.45, 0, 0)
sun = bpy.data.objects.new("s", bpy.data.lights.new("s", "SUN"))
sun.rotation_euler = (0.6, 0.4, 0)
sun.data.energy = 3
scene.collection.objects.link(sun)
scene.render.resolution_x, scene.render.resolution_y = 320, 200
scene.render.filepath = os.path.join(os.environ.get("TEMP", "/tmp"), "mll-wear-test.png")
bpy.ops.render.render(write_still=True)
print("WEAR OK", scene.render.filepath)
