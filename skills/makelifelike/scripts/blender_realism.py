#!/usr/bin/env python3
"""Apply a realism pass to a .blend or glTF scene and render it with Cycles.

  blender -b scene.blend -P blender_realism.py -- --out shot.png
  blender -b -P blender_realism.py -- --input model.glb --out shot.png
  python blender_realism.py --input model.glb --out shot.png      (pip install bpy)

The input file is never overwritten. See references/blender.md."""
import argparse, fnmatch, json, math, os, sys, traceback

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wear_audit import audit, vary, wear

# colour is used only when the material has no colour or texture of its own.
# bump = (noise scale per metre, height in metres, stretch per axis)
PRESETS = {
    'fabric':   dict(rough=0.92, sheen=0.5, ior=1.46, bump=(350, 0.0012, (1, 1, 1)), vary=0.12),
    'wood':     dict(rough=0.42, coat=0.15, ior=1.5, bump=(14, 0.0006, (0.12, 1, 1)), vary=0.45),
    'glass':    dict(rough=0.02, transmission=1.0, ior=1.45),
    'metal':    dict(rough=0.28, metallic=1.0, bump=(60, 0.00015, (1, 1, 1)), vary=0.06),
    'ceramic':  dict(rough=0.12, coat=0.5, ior=1.5, bump=(9, 0.0004, (1, 1, 1))),
    'concrete': dict(rough=0.85, ior=1.5, bump=(60, 0.0015, (1, 1, 1)), vary=0.12, vary_scale=2.5),
}


def script_args():
    if '--' in sys.argv:
        return sys.argv[sys.argv.index('--') + 1:]
    # inside the Blender program without "--", argv holds Blender's own flags
    return [] if os.path.basename(bpy.app.binary_path or '').lower().startswith('blender') else sys.argv[1:]


def parse():
    p = argparse.ArgumentParser(prog='blender_realism.py', description=__doc__,
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--input', help='.blend, .glb or .gltf (omit if opened with blender -b FILE)')
    p.add_argument('--out', default='render.png')
    p.add_argument('--save', help='also save the changed scene to this .blend')
    p.add_argument('--width', type=int, default=1920)
    p.add_argument('--height', type=int, default=1080)
    p.add_argument('--samples', type=int, default=256)
    p.add_argument('--material', action='append', default=[], metavar='PATTERN=PRESET',
                   help='material name pattern, e.g. "Bed*=fabric". Presets: ' + ', '.join(PRESETS))
    p.add_argument('--sun-elevation', type=float, default=35, help='degrees above horizon')
    p.add_argument('--sun-azimuth', type=float, default=135, help='compass degrees, +Y is north')
    p.add_argument('--sun-strength', type=float, default=4.0, help='W/m2; 0 = leave the sun alone')
    p.add_argument('--sky-strength', type=float, default=0.12)
    p.add_argument('--keep-world', action='store_true', help='keep the file\'s world (HDRI etc.)')
    p.add_argument('--exposure', type=float, default=0.0)
    p.add_argument('--white-balance', type=float, metavar='KELVIN', help='e.g. 8000 warms a blue-lit room (Blender 4.3+)')
    p.add_argument('--bevel', type=float, default=0.004, help='metres; 0 = off')
    p.add_argument('--lens', type=float, help='focal length in mm')
    p.add_argument('--fstop', type=float, help='turns on depth of field')
    p.add_argument('--focus', help='object to focus on (default: scene centre)')
    p.add_argument('--wear', type=float, default=0.0, metavar='0..1', help='crevice dirt, ground grime, uneven gloss; 0.5 is lived-in')
    p.add_argument('--vary', action='append', default=[], metavar='PATTERN', help='object names whose copies get a random turn and size, e.g. "Tree*"')
    p.add_argument('--audit', action='store_true', help='list what still gives the scene away, and do not render')
    a = p.parse_args(script_args())
    source = a.input or bpy.data.filepath
    if a.save and source and os.path.abspath(a.save) == os.path.abspath(source):
        p.error('--save must not be the input file')
    for m in a.material:
        if '=' not in m or m.rsplit('=', 1)[1] not in PRESETS:
            p.error(f'--material needs PATTERN=PRESET, got "{m}". Presets: {", ".join(PRESETS)}')
    return a


def load(path):
    if not path:
        if not bpy.data.filepath and not any(o.type == 'MESH' for o in bpy.data.objects):
            sys.exit('No scene: pass --input, or open a file with blender -b FILE')
        return
    path = os.path.abspath(path)
    if not os.path.isfile(path):
        sys.exit(f'Input not found: {path}')
    ext = os.path.splitext(path)[1].lower()
    if ext == '.blend':
        # a file from someone else must not run its embedded Python
        bpy.ops.wm.open_mainfile(filepath=path, use_scripts=False)
    elif ext in ('.glb', '.gltf'):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=path)
    else:
        sys.exit(f'Unsupported input type "{ext}" (use .blend, .glb or .gltf)')


def bounds(scene):
    pts = [o.matrix_world @ Vector(c) for o in scene.objects
           if o.type == 'MESH' and not o.hide_render for c in o.bound_box]
    if not pts:
        sys.exit('The scene has no renderable mesh')
    lo = Vector(min(p[i] for p in pts) for i in range(3))
    hi = Vector(max(p[i] for p in pts) for i in range(3))
    return (lo + hi) / 2, (hi - lo).length / 2


def apply_preset(mat, spec):
    if not mat.node_tree:
        mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not bsdf:
        return False

    def put(name, value):
        s = bsdf.inputs.get(name)
        if s and not s.is_linked:  # a texture already there wins
            s.default_value = value

    put('Roughness', spec['rough'])
    put('Metallic', spec.get('metallic', 0.0))
    put('IOR', spec.get('ior', 1.5))
    put('Transmission Weight', spec.get('transmission', 0.0))
    put('Coat Weight', spec.get('coat', 0.0))
    put('Coat Roughness', 0.08)
    put('Sheen Weight', spec.get('sheen', 0.0))
    if 'bump' not in spec:
        return True
    scale, height, stretch = spec['bump']
    geo = nt.nodes.new('ShaderNodeNewGeometry')  # world position: same grain size on every object
    mapping = nt.nodes.new('ShaderNodeMapping')
    mapping.inputs['Scale'].default_value = stretch
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = scale
    noise.inputs['Detail'].default_value = 6
    nt.links.new(geo.outputs['Position'], mapping.inputs['Vector'])
    nt.links.new(mapping.outputs['Vector'], noise.inputs['Vector'])
    if not bsdf.inputs['Normal'].is_linked:
        bump = nt.nodes.new('ShaderNodeBump')
        bump.inputs['Distance'].default_value = height
        bump.inputs['Strength'].default_value = 1.0
        nt.links.new(noise.outputs['Fac'], bump.inputs['Height'])
        nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    base = bsdf.inputs['Base Color']
    vary = spec.get('vary', 0)
    if vary and not base.is_linked:
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        c = list(base.default_value)
        ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.35, 0.65
        ramp.color_ramp.elements[0].color = [v * (1 - vary) for v in c[:3]] + [1]
        ramp.color_ramp.elements[1].color = [min(1, v * (1 + vary)) for v in c[:3]] + [1]
        tone = noise
        if 'vary_scale' in spec:  # stains and patches are far bigger than the surface grain
            tone = nt.nodes.new('ShaderNodeTexNoise')
            tone.inputs['Scale'].default_value = spec['vary_scale']
            tone.inputs['Detail'].default_value = 8
            nt.links.new(mapping.outputs['Vector'], tone.inputs['Vector'])
        nt.links.new(tone.outputs['Fac'], ramp.inputs['Fac'])
        nt.links.new(ramp.outputs['Color'], base)
    return True


def materials(rules):
    done, unused = {}, []
    for rule in rules:
        pattern, preset = rule.rsplit('=', 1)
        hits = [m for m in bpy.data.materials if fnmatch.fnmatch(m.name.lower(), pattern.lower())]
        hits = [m for m in hits if m.name not in done and apply_preset(m, PRESETS[preset])]
        done.update({m.name: preset for m in hits})
        if not hits:
            unused.append(rule)
    return done, unused


def bevel(scene, width):
    """Real edges catch light. Only hard edges (over 40 degrees), never thicker than the part."""
    count = 0
    for o in scene.objects:
        if o.type != 'MESH' or o.hide_render or any(m.type in {'BEVEL', 'SUBSURF', 'CLOTH'} for m in o.modifiers):
            continue
        s = o.matrix_world.to_scale()
        # the modifier works in object units, so bake an uneven scale into a private mesh first
        if max(s) - min(s) > 1e-4 and min(o.scale) > 0 and not o.children and o.data.users == 1 and not o.data.shape_keys:
            o.data.transform(Matrix.Diagonal(o.scale).to_4x4())
            o.scale = (1, 1, 1)
            bpy.context.view_layer.update()
            s = o.matrix_world.to_scale()
        thin = min(o.dimensions)
        if thin < 1e-5:
            continue  # flat plane: no edge to round
        m = o.modifiers.new('realism_bevel', 'BEVEL')
        m.width = min(width, thin * 0.2) / max(abs(v) for v in s)
        m.segments = 3
        m.limit_method = 'ANGLE'
        m.angle_limit = math.radians(40)
        m.use_clamp_overlap = True
        count += 1
    return count


def sun_and_sky(scene, a):
    el, az = math.radians(a.sun_elevation), math.radians(a.sun_azimuth)
    if a.sun_strength > 0:
        sun = next((o for o in scene.objects if o.type == 'LIGHT' and o.data.type == 'SUN'), None)
        if not sun:
            sun = bpy.data.objects.new('realism_sun', bpy.data.lights.new('realism_sun', 'SUN'))
            scene.collection.objects.link(sun)
        to_sun = Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)))
        sun.rotation_mode = 'QUATERNION'
        sun.rotation_quaternion = to_sun.to_track_quat('Z', 'Y')
        sun.data.energy = a.sun_strength
        sun.data.angle = math.radians(0.53)  # the real sun's size sets shadow softness
        warm = min(1.0, max(0.0, a.sun_elevation / 40))
        sun.data.color = (1.0, 0.62 + 0.33 * warm, 0.35 + 0.53 * warm)
    if a.keep_world:
        return
    world = bpy.data.worlds.new('realism_sky')
    scene.world = world
    if not world.node_tree:
        world.use_nodes = True
    nt = world.node_tree
    sky = nt.nodes.new('ShaderNodeTexSky')
    kinds = [i.identifier for i in sky.bl_rna.properties['sky_type'].enum_items]
    sky.sky_type = next(k for k in ('MULTIPLE_SCATTERING', 'NISHITA', 'HOSEK_WILKIE') if k in kinds)
    if hasattr(sky, 'sun_disc'):
        sky.sun_disc = False  # the sun lamp is the sun; a disc too would double it
        sky.sun_elevation, sky.sun_rotation = el, az
    bg = nt.nodes['Background']
    bg.inputs['Strength'].default_value = a.sky_strength
    nt.links.new(sky.outputs['Color'], bg.inputs['Color'])


def camera(scene, a):
    centre, radius = bounds(scene)
    cam = scene.camera
    if not cam:
        cam = bpy.data.objects.new('realism_cam', bpy.data.cameras.new('realism_cam'))
        scene.collection.objects.link(cam)
        scene.camera = cam
        cam.data.lens = a.lens or 50
        aspect = min(1.0, a.height / a.width)
        dist = radius / math.sin(math.atan(36 / 2 / cam.data.lens * aspect)) * 1.05
        away = Vector((0.6, -1.0, 0.45)).normalized()
        cam.location = centre + away * dist
        cam.rotation_euler = (-away).to_track_quat('-Z', 'Y').to_euler()
        cam.data.clip_end = max(1000, dist * 4)
    elif a.lens:
        cam.data.lens = a.lens
    if a.fstop:
        target = scene.objects.get(a.focus) if a.focus else None
        if a.focus and not target:
            sys.exit(f'--focus: no object named "{a.focus}"')
        bpy.context.view_layer.update()
        point = sum((target.matrix_world @ Vector(c) for c in target.bound_box), Vector()) / 8 if target else centre
        cam.data.dof.use_dof = True
        cam.data.dof.aperture_fstop = a.fstop
        cam.data.dof.focus_distance = (point - cam.matrix_world.translation).length


def pick_device(scene):
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        for kind in ('OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI'):
            try:
                prefs.compute_device_type = kind
            except TypeError:
                continue
            prefs.get_devices()
            gpus = [d for d in prefs.devices if d.type == kind]
            if gpus:
                for d in prefs.devices:
                    d.use = d.type == kind
                scene.cycles.device = 'GPU'
                return kind
    except (KeyError, AttributeError, RuntimeError):
        pass
    scene.cycles.device = 'CPU'
    return 'CPU'


def render_settings(scene, a):
    scene.render.engine = 'CYCLES'
    c = scene.cycles
    c.samples = a.samples
    c.use_adaptive_sampling = True
    c.sample_clamp_indirect = 10
    c.use_denoising = True
    try:
        c.denoiser = 'OPENIMAGEDENOISE'
    except TypeError:
        c.use_denoising = False  # this build has no denoiser
    r = scene.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = a.width, a.height, 100
    r.image_settings.file_format = 'PNG'
    r.filepath = os.path.abspath(a.out)
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.exposure = a.exposure
    if a.white_balance:
        if hasattr(scene.view_settings, 'use_white_balance'):
            scene.view_settings.use_white_balance = True
            scene.view_settings.white_balance_temperature = a.white_balance
        else:
            print('--white-balance ignored: needs Blender 4.3 or newer', file=sys.stderr)
    return pick_device(scene)


def main():
    a = parse()
    load(a.input)
    scene = bpy.context.scene
    bpy.context.view_layer.update()
    done, unused = materials(a.material)
    bevelled = bevel(scene, a.bevel) if a.bevel > 0 else 0
    varied = vary(scene, a.vary)
    if a.audit:
        print('AUDIT ' + json.dumps(audit(scene)))
        return
    sun_and_sky(scene, a)
    camera(scene, a)
    worn = wear(scene, a.wear) if a.wear > 0 else []
    device = render_settings(scene, a)
    if a.save:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a.save), copy=True)
    bpy.ops.render.render(write_still=True)
    print('REALISM ' + json.dumps({
        'out': scene.render.filepath, 'device': device, 'denoise': scene.cycles.use_denoising,
        'materials': done, 'worn': len(worn), 'varied': varied, 'rules_without_match': unused, 'bevelled': bevelled,
        'all_materials': sorted(m.name for m in bpy.data.materials)}))


if __name__ == '__main__':
    try:
        main()
    except SystemExit as e:
        if isinstance(e.code, str):
            print(e.code, file=sys.stderr)
            e.code = 1
        sys.stdout.flush()
        if e.code:
            os._exit(e.code)  # Blender otherwise reports success after a failed script
    except Exception:
        traceback.print_exc()
        sys.stderr.flush()
        os._exit(1)
