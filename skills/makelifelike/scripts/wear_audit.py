"""Blender: wear and variety on an existing scene, and a list of what still gives it away.
Used by blender_realism.py (--wear, --vary, --audit); or import wear(), vary(), audit() from a scene script."""
import fnmatch, random

import bpy
from mathutils import Vector

GRIME = (0.09, 0.07, 0.05, 1)


def _clear(bsdf):
    """Glass and lamps stay clean."""
    t, e = bsdf.inputs.get('Transmission Weight'), bsdf.inputs.get('Emission Strength')
    emits = e and (e.is_linked or e.default_value > 0) and any(bsdf.inputs['Emission Color'].default_value[:3])
    return (t and (t.is_linked or t.default_value > 0.5)) or emits


def wear(scene, amount=0.5, ground=None):
    """Crevice dirt, splash grime near the ground, large soft patches and uneven gloss. Returns material names."""
    meshes = [o for o in scene.objects if o.type == 'MESH' and not o.hide_render]
    if ground is None:
        ground = min(((o.matrix_world @ Vector(c)).z for o in meshes for c in o.bound_box), default=0.0)
    done = []
    for mat in {s.material for o in meshes for s in o.material_slots if s.material}:
        nt = mat.node_tree
        bsdf = nt and next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not bsdf or mat.get('worn') or _clear(bsdf):
            continue
        new, link = nt.nodes.new, nt.links.new

        def math(op, a, b):
            n = new('ShaderNodeMath')
            n.operation, n.use_clamp = op, True
            for i, v in enumerate((a, b)):
                if isinstance(v, (int, float)):
                    n.inputs[i].default_value = v
                else:
                    link(v, n.inputs[i])
            return n.outputs[0]

        pos = new('ShaderNodeNewGeometry').outputs['Position']
        noise = new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value, noise.inputs['Detail'].default_value = 1.7, 8
        link(pos, noise.inputs['Vector'])
        patch = noise.outputs['Fac']
        ao = new('ShaderNodeAmbientOcclusion')
        ao.inputs['Distance'].default_value = 0.15
        crevice = math('MULTIPLY', math('SUBTRACT', 1.0, ao.outputs['AO']), 1.4)
        z = new('ShaderNodeSeparateXYZ')
        link(pos, z.inputs[0])
        low = math('SUBTRACT', 1.0, math('DIVIDE', math('SUBTRACT', z.outputs['Z'], ground), 0.35))
        dirt = math('ADD', crevice, math('MULTIPLY', low, 0.5))
        dirt = math('ADD', dirt, math('MULTIPLY', math('SUBTRACT', patch, 0.5), 1.2))
        dirt = math('MULTIPLY', math('MULTIPLY', dirt, math('ADD', patch, 0.3)), amount)

        # rain streaks: noise squeezed sideways and stretched downwards, on upright faces only
        squeeze = new('ShaderNodeMapping')
        squeeze.inputs['Scale'].default_value = (9, 9, 0.35)
        link(pos, squeeze.inputs['Vector'])
        runs = new('ShaderNodeTexNoise')
        runs.inputs['Scale'].default_value, runs.inputs['Detail'].default_value = 1.0, 4
        link(squeeze.outputs['Vector'], runs.inputs['Vector'])
        n = new('ShaderNodeSeparateXYZ')
        link(new('ShaderNodeNewGeometry').outputs['True Normal'], n.inputs[0])
        upright = math('SUBTRACT', 1.0, math('ABSOLUTE', n.outputs['Z'], 0.0))
        streak = math('MULTIPLY', math('SUBTRACT', runs.outputs['Fac'], 0.52), 5.0)
        streak = math('MULTIPLY', math('MULTIPLY', streak, upright), math('MULTIPLY', patch, 1.1 * amount))
        dirt = math('ADD', dirt, streak)

        base = bsdf.inputs['Base Color']
        mix = new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        link(dirt, mix.inputs['Factor'])
        a, b = mix.inputs[6], mix.inputs[7]   # the colour sockets
        if base.is_linked:
            link(base.links[0].from_socket, a)
        else:
            a.default_value = base.default_value
        b.default_value = GRIME
        link(mix.outputs[2], base)

        rough = bsdf.inputs['Roughness']
        src = rough.links[0].from_socket if rough.is_linked else rough.default_value
        uneven = math('ADD', src, math('MULTIPLY', math('SUBTRACT', patch, 0.5), 0.6 * amount))
        link(math('ADD', uneven, math('MULTIPLY', dirt, 0.3)), rough)
        mat['worn'] = True
        done.append(mat.name)
    return sorted(done)


def vary(scene, patterns, seed=0, size=0.15):
    """Random turn and size for copies of plants, rocks and the like. Their origin must be at the base."""
    rng, count = random.Random(seed), 0
    for o in scene.objects:
        if any(fnmatch.fnmatch(o.name.lower(), p.lower()) for p in patterns):
            o.rotation_mode = 'XYZ'
            o.rotation_euler.z += rng.uniform(-3.14159, 3.14159)
            o.scale = o.scale * rng.uniform(1 - size, 1 + size)
            count += 1
    return count


def audit(scene):
    """What usually gives a render away. Each entry is a thing to look at, not proof of a fault."""
    bpy.context.view_layer.update()
    meshes = [o for o in scene.objects if o.type == 'MESH' and not o.hide_render]
    out = {}

    flat = set()
    for m in {s.material for o in meshes for s in o.material_slots if s.material}:
        b = m.node_tree and next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if b and not _clear(b) and not any(b.inputs[i].is_linked for i in ('Base Color', 'Roughness', 'Normal')):
            flat.add(m.name)
    out['flat_materials'] = sorted(flat)
    out['no_material'] = sorted(o.name for o in meshes if not any(s.material for s in o.material_slots))

    copies = {}
    for o in meshes:
        r, s = o.matrix_world.to_euler(), o.matrix_world.to_scale()
        copies.setdefault((o.data.name, tuple(round(v, 2) for v in (*r, *s))), []).append(o.name)
    out['identical_copies'] = sorted(sorted(v) for v in copies.values() if len(v) >= 3)

    # shortcut: bounding boxes, not surfaces, so a thing inside one big merged mesh is missed. Ray casts
    # are exact but took over 10 minutes on a street scene.
    boxes = []
    for o in meshes:
        xs, ys, zs = zip(*(o.matrix_world @ Vector(c) for c in o.bound_box))
        boxes.append((min(xs) - 0.015, max(xs) + 0.015, min(ys) - 0.015, max(ys) + 0.015,
                      min(zs) - 0.015, max(zs) + 0.015, o.name))
    boxes.sort()
    touching = set()
    for i, a in enumerate(boxes):
        for b in boxes[i + 1:]:
            if b[0] > a[1]:
                break
            if b[2] <= a[3] and a[2] <= b[3] and b[4] <= a[5] and a[4] <= b[5]:
                touching.update((a[6], b[6]))
    floating = [o.name for o in meshes if o.name not in touching]
    out['floating'] = sorted(floating)

    cam, notes = scene.camera, []
    if not cam:
        notes.append('no camera')
    else:
        if cam.data.type == 'PERSP' and not 18 <= cam.data.lens <= 135:
            notes.append('lens %.0f mm is not a normal camera lens' % cam.data.lens)
        if not cam.data.dof.use_dof:
            notes.append('no depth of field (fine for wide outdoor views, not for close-ups)')
    w = scene.world
    if not w or not w.node_tree or not any(n.type in ('TEX_SKY', 'TEX_ENVIRONMENT') for n in w.node_tree.nodes):
        notes.append('flat world: use a sky texture or an HDRI')
    if not any(o.type == 'LIGHT' for o in scene.objects):
        notes.append('no lights')
    out['camera_and_light'] = notes
    return out
