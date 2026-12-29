"""Blender: white-on-black mask of the objects whose text must survive the AI photo pass (plates, signs).
In your scene script, after the final render and with the same camera:
    sys.path.insert(0, "<this folder>"); from keep_mask import render_mask
    render_mask("keep.png", ["Plate*", "ShopSign*", "Price board"])
Then: photo_pass.py --keep keep.png ... final.png photo.png"""
import fnmatch

import bpy


def render_mask(path, patterns=()):
    """Flat Workbench render: text objects and objects matching a pattern white, all others black, so things in front
    still cover them. Name the boards and plates behind the text in patterns."""
    scene = bpy.context.scene
    hits = [o for o in scene.objects if o.type == "FONT" or any(fnmatch.fnmatch(o.name, p) for p in patterns)]
    if not hits:
        raise ValueError("keep_mask: no text object and nothing matches %s" % (patterns,))
    for o in scene.objects:
        o.color = (1, 1, 1, 1) if o in hits else (0, 0, 0, 1)
    r, s = scene.render, scene.display.shading
    r.engine = "BLENDER_WORKBENCH"
    s.light, s.color_type, s.background_type, s.background_color = "FLAT", "OBJECT", "VIEWPORT", (0, 0, 0)
    s.show_cavity = s.show_shadows = s.show_object_outline = False
    scene.view_settings.view_transform, scene.view_settings.look = "Standard", "None"
    scene.view_settings.exposure, scene.view_settings.gamma = 0, 1
    r.film_transparent = r.use_compositing = r.use_sequencer = False
    r.image_settings.file_format = "PNG"
    r.filepath = bpy.path.abspath(path)
    bpy.ops.render.render(write_still=True)
    # Leaves the scene set up for the mask: call it last.
