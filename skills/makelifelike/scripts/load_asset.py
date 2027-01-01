"""Blender: place downloaded models (fetch_assets.py get polyhaven:ID) in your scene.
    sys.path.insert(0, "<this folder>"); from load_asset import load_asset, scatter
    rocks = load_asset("assets_cc0", "polyhaven:boulder_01")           # list of objects, origin at the base
    scatter(rocks, count=40, area=(-10, -4, 10, 12), on=ground_object, avoid=[house, path], seed=1)
Sizes are real metres. A file with several variants (rocks, grass) gives one object per variant."""
import json, math, os, random

import bpy
from mathutils import Vector

_CACHE = {}


def load_asset(out, key, res="1k"):
    out = os.path.abspath(out)
    full = "%s@%s" % (key, res)
    if (out, full) not in _CACHE:
        with open(os.path.join(out, "manifest.json"), encoding="utf-8") as f:
            entry = json.load(f)["assets"].get(full)
        if not entry:
            raise ValueError("load_asset: %s not downloaded; run fetch_assets.py get %s --res %s" % (full, key, res))
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(out, entry["files"]["model"]))
        new = [o for o in bpy.data.objects if o not in before]
        meshes = []
        bpy.context.view_layer.update()
        for o in new:
            if o.type != "MESH":
                continue
            me = o.data.copy()
            me.transform(o.matrix_world)
            xs, ys, zs = zip(*(v.co for v in me.vertices))
            shift = Vector((-(min(xs) + max(xs)) / 2, -(min(ys) + max(ys)) / 2, -min(zs)))
            for v in me.vertices:
                v.co += shift
            me.name = o.name
            meshes.append(me)
        for o in new:
            bpy.data.objects.remove(o)
        _CACHE[(out, full)] = meshes
    objs = []
    for me in _CACHE[(out, full)]:
        o = bpy.data.objects.new(me.name, me)   # copies share the mesh, so hundreds stay cheap
        bpy.context.scene.collection.objects.link(o)
        objs.append(o)
    return objs


def ground(out, key, size=400.0, res="2k", roll=0.25, seed=0):
    """A ground plane that reaches the horizon, with a downloaded texture at its real scale and gentle
    unevenness (`roll` metres). key: "polyhaven:<texture id>". Returns the object; scatter(on=...) onto it."""
    from mathutils import noise
    out = os.path.abspath(out)
    with open(os.path.join(out, "manifest.json"), encoding="utf-8") as f:
        entry = json.load(f)["assets"].get("%s@%s" % (key, res))
    if not entry or "color" not in entry["files"]:
        raise ValueError("ground: %s texture not downloaded at %s" % (key, res))
    tile = (entry.get("dimensions_m") or [2.0])[0]
    # fine cells near the middle, where the camera is; a few big ones out to the horizon
    steps, x = [0.0], 0.0
    while x < size / 2:
        x += max(0.25, x * 0.06)
        steps.append(x)
    line = [-v for v in reversed(steps[1:])] + steps
    off = Vector((seed * 17.3, seed * 5.1, 0))
    n = len(line)
    verts = [(a, b, roll * noise.noise(Vector((a, b, 0)) * 0.18 + off) + 0.25 * roll * noise.noise(Vector((a, b, 0)) * 0.9 + off))
             for b in line for a in line]
    faces = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(n - 1) for i in range(n - 1)]
    me = bpy.data.meshes.new("ground")
    me.from_pydata(verts, [], faces)
    me.polygons.foreach_set("use_smooth", [True] * len(faces))
    uv = me.uv_layers.new(name="UVMap")
    for loop in me.loops:
        co = me.vertices[loop.vertex_index].co
        uv.data[loop.index].uv = (co.x / tile, co.y / tile)
    mat = bpy.data.materials.new(key)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next(x for x in nt.nodes if x.type == "BSDF_PRINCIPLED")

    def tex(role, colour=False):
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(os.path.join(out, entry["files"][role]), check_existing=True)
        t.image.colorspace_settings.name = "sRGB" if colour else "Non-Color"
        return t.outputs["Color"]

    # large tone patches hide the repeat of the tile
    patch = nt.nodes.new("ShaderNodeTexNoise")
    patch.inputs["Scale"].default_value, patch.inputs["Detail"].default_value = 0.23, 6
    nt.links.new(nt.nodes.new("ShaderNodeNewGeometry").outputs["Position"], patch.inputs["Vector"])
    tone = nt.nodes.new("ShaderNodeMapRange")
    tone.inputs["From Min"].default_value, tone.inputs["From Max"].default_value = 0.35, 0.65
    tone.inputs["To Min"].default_value, tone.inputs["To Max"].default_value = 0.65, 1.2
    nt.links.new(patch.outputs["Fac"], tone.inputs["Value"])
    mul = nt.nodes.new("ShaderNodeVectorMath")
    mul.operation = "SCALE"
    nt.links.new(tex("color", True), mul.inputs[0])
    nt.links.new(tone.outputs["Result"], mul.inputs["Scale"])
    nt.links.new(mul.outputs["Vector"], bsdf.inputs["Base Color"])
    if "roughness" in entry["files"]:
        nt.links.new(tex("roughness"), bsdf.inputs["Roughness"])
    if "normal" in entry["files"]:
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nt.links.new(tex("normal"), nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    me.materials.append(mat)
    o = bpy.data.objects.new("ground", me)
    bpy.context.scene.collection.objects.link(o)
    return o


def scatter(objects, count, area, on=None, avoid=(), seed=0, size=(0.7, 1.3), spacing=0.0, z=0.0):
    """Copies of `objects` at random places in area=(x0, y0, x1, y1), each turned and sized differently.
    on: a ground object to sit on (ray cast straight down); without it, height z. avoid: objects to keep clear of.
    spacing: least distance between copies. The originals are removed. Returns the placed objects."""
    rng, placed = random.Random(seed), []
    bpy.context.view_layer.update()
    boxes = []
    for a in avoid:
        pts = [a.matrix_world @ Vector(c) for c in a.bound_box]
        boxes.append((min(p.x for p in pts), min(p.y for p in pts), max(p.x for p in pts), max(p.y for p in pts)))
    inv = on.matrix_world.inverted() if on else None
    for _ in range(count * 20):
        if len(placed) >= count:
            break
        x, y = rng.uniform(area[0], area[2]), rng.uniform(area[1], area[3])
        if any(b[0] <= x <= b[2] and b[1] <= y <= b[3] for b in boxes):
            continue
        if any(math.hypot(x - o.location.x, y - o.location.y) < spacing for o in placed):
            continue
        height = z
        if on:
            down = inv.to_3x3() @ Vector((0, 0, -1))
            hit, loc, _n, _i = on.ray_cast(inv @ Vector((x, y, 10000)), down.normalized())
            if not hit:
                continue
            height = (on.matrix_world @ loc).z
        src = objects[rng.randrange(len(objects))]
        o = src.copy()
        bpy.context.scene.collection.objects.link(o)
        o.location = (x, y, height)
        o.rotation_euler = (0, 0, rng.uniform(0, 2 * math.pi))
        s = rng.uniform(*size)
        o.scale = (s, s, s)
        placed.append(o)
    for o in objects:
        bpy.data.objects.remove(o)
    return placed
