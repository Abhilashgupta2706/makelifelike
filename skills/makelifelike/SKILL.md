---
name: makelifelike
description: Raises rendered and generated scenes toward photographic realism (lighting, sunlight, shadows, materials, atmosphere, camera, colour grade, and each element: sky, water, fire, terrain, plants, buildings, vehicles, ships, people, animals, objects), and says honestly how far each tool can go. Use whenever the user builds or improves a 3D scene, 3D website, product viewer, game, digital twin, 3D animation or structure in three.js, React Three Fiber, Babylon, Blender, Unity, Unreal or Godot, writes prompts for AI image or video tools, or composes a 2D scene that should feel real, and also whenever they say it looks fake, flat, plastic, toy-like, CG or "make it realistic", even without naming a tool. Not for charts, ordinary UI, CAD or 3D-printing accuracy, or deliberately stylised, low-poly, toon or pixel art.
---

# MakeLifelike

Build the scene your own way: you choose the composition, code and assets to fit this request. Do not read the references or import the modules up front.

## Rules that matter
- Real assets first: free CC0 models, textures and HDRIs (`scripts/fetch_assets.py`; ask before downloading).
- Cars: do not model them yourself when you can load a GLB. Fetch ready-made ones (`fetch_assets.py search car --source car --type models`, then `get car:NAME --yes`): real size in metres, with interiors, facing -Y in Blender. Vary the models; recolour materials whose names start with "Paint". Licence CC BY 4.0, so the credit "Car models by Vinish Kapoor (vinish.dev), CC BY 4.0" must go wherever the work is shown, and in your report. In three.js load them with `GLTFLoader`: front faces +Z. If a `three-gpu-pathtracer` frame comes out black once they are in, remove `normalMap`, `roughnessMap`, `metalnessMap` and `aoMap` from the car materials.
- People near the camera: do not model them when this is Blender. Fetch scanned real people (`fetch_assets.py search walking --source person --type models`, then `get person:ID --yes`, about 80 MB each, ask first) and place them with `scripts/load_person.py`. Each is one frozen pose, so stills and background figures only, never animation. Pick different people, turn them to fit what they are doing. CC BY 4.0: the credit the script prints must go wherever the work is shown, and in your report. Real persons: ordinary everyday scenes only, nothing sexual, demeaning, or showing them saying or endorsing something.
- Blender nature, rooms, props: never build trees, rocks, grass or furniture from primitives. Search (`fetch_assets.py search boulder --source polyhaven --type models`), `get` them, place with `scripts/load_asset.py` (`load_asset`, and `scatter` for many copies). Open ground is never a flat plain colour: fetch a ground texture (`--type textures --res 2k`) and use `ground()` from the same script, which reaches the horizon, has gentle unevenness and hides the tile repeat. Use at least three different tree and rock models in one view.
- Nothing is new or identical: run the Blender pass with `--wear 0.5` (crevice dirt, ground grime, uneven gloss) and `--vary "Tree*"` for copied plants and rocks, and before judging run `--audit`, which lists plain materials, identical copies, floating objects and camera or sky faults. Fix what is real; an entry is a thing to look at, not proof.
- Last step on a finished render or frame folder: `scripts/camera_finish.py` (faint lens fringe, corner falloff, sensor noise, optional handheld drift). It hides nothing: never use it in place of fixing a scene.
- One main light with a clear direction; keep contrast. Filmic tone mapping (AgX or ACES), camera at a real height and lens.
- Everything rests on something, with contact shade. Nothing perfectly clean, sharp or repeated.
- Stills: if the computer has a real GPU, path trace (`assets/realism-pathtrace.js`, `scripts/render.mjs`). If Blender is found (`scripts/find_blender.py`), it may render stills and video (`references/blender.md`). Neither is required.

## Before you build (five lines, write them down)
1. Subject: the one thing the viewer looks at, large in frame.
2. Depth: what is near, what is far, and one thing of known size for scale (a footprint, a pen, a door).
3. Light: where it comes from, which face of the subject it lights and which it leaves in shade. Never from behind the camera.
4. The element entry for the subject and the main surface (`references/elements/INDEX.md`, then open those one or two files, not only the index).
5. Which real assets the shot needs (models, textures, HDRI) and their ids. "None" is right only when no scan exists for anything in view.

## Then the loop (this is the point of the skill)
1. Render the result. In a Blender scene script, put this just before the render and read what it prints:
   `sys.path.insert(0, "<scripts folder>"); from wear_audit import audit, wear; wear(bpy.context.scene, 0.4); print("AUDIT", audit(bpy.context.scene))`
   Fix or explain every entry before step 2. Lower or drop `wear` for brand-new objects and for clean studio product shots.
2. Give only the request and the picture to a new agent (`realism-judge`): the eight most damaging faults, worst first, each with where it is and a fix.
3. Fix them, render the same view, compare, and keep the better one.
4. Stop after two rounds.

Do not skip step 2 when you have a tool that starts agents, even if your first render looks good. If you have none, walk the checklist in `../../agents/realism-judge.md` yourself (the path is from this folder) and call it a self-check, not a review.

## AI photo pass (stills only, optional)
After the final render, a local AI image model can make a still look more like a photograph. It needs FastSD CPU (github.com/rupeshs/fastsdcpu) installed and a 4.6 GB model (FLUX.2 klein 4B, Apache 2.0) downloaded on first use: if either is missing, tell the user and ask before installing or downloading anything. Then, with FastSD's own Python (`env/Scripts/python.exe`, on Linux or macOS `env/bin/python`):

`<fastsd>/env/Scripts/python.exe scripts/photo_pass.py --fastsd <fastsd> final.png photo.png`

Signs, plates or other writing in the frame: the pass garbles them, so keep those pixels from the render. As the last step of the Blender scene script, after the render, `sys.path.insert(0, "<scripts folder>"); from keep_mask import render_mask; render_mask("keep.png", ("plate*", "sign*"))` (text objects are always kept, the patterns name other objects), then add `--keep keep.png` (one picture per run). Without Blender, make the mask yourself: white over the writing, black elsewhere, same framing.

It was tested on street scenes. On a garage, a mountain road and a driveway it did not win, so offer it for streets and for other scenes only as something the user compares.

`DEVICE=CPU` runs it without an Intel GPU. Compare the two pictures: if anything moved, appeared, disappeared or changed time of day, keep the render. Give the user both files and say that small text and number plates can be garbled (less with `--keep`), the output is 1024 pixels wide, and it must not be used on video frames (they would flicker).

## Only when stuck
Look up the one entry you need: `references/elements/INDEX.md` (element notes), `references/troubleshooting.md`, or a module in `assets/` (read its exports first).

## Report
Start with one line: `Review: independent reviewer, N rounds` or `Review: self-check only (no second agent)`. Then say what still looks fake and what would fix it. Anything you could not render is unverified: say so.

## The library (look things up here; do not read it all)

### Code modules

Use a module when your own attempt is not working. **Exception: cloth and glass.** Write your own code for them, shaped to this scene: in blind close-up tests that beat or matched the helpers (`drapeCloth`, `realism-fabrics.js`, `realism-glass.js`). Use those only as a starting point when the user wants speed or consistency. Paths are in `assets/`; read the exports at the top of the file.

| Need | Module |
|---|---|
| Sun, sky, shadows, contact, grade, audit | `realism-kit.js` |
| Final still with real bounce light and soft shadows (path tracing, needs a real GPU) | `realism-pathtrace.js` (`pathTrace`) |
| Soft light and bounce for a still, cloth drape, pillows, view out of a window | `realism-studio.js` (`accumulate`, `drapeCloth`, `pillowGeometry`, `windowView`) |
| Ocean with reflections, grass, moving sun | `realism-elements.js` |
| Fire, smoke, fog, water splash, rain | `realism-effects.js` |
| Whole sky and weather in one call: clear, golden hour, overcast, rain, thunderstorm, snow, fog, stars, moon, city night, Mars | `realism-sky.js` (`setSky`) |
| Glass, liquids, bottles, perfume, jars, cans, cartons, mirror | `realism-glass.js` |
| Carpet, towel, curtain, fabrics, chairs | `realism-fabrics.js` |
| Phones, chargers, TV, fans, lamps, dish, antenna, tower, petrol pump, concrete, brick | `realism-objects.js` |
| Leaves, flowers, potted plants | `realism-plants.js` |
| Leather, plastic, ceramic, cushions, vents, gauges, toilet, basin | `realism-interiors.js` |
| Scanned HDRIs, textures and models (CC0) | `scripts/fetch_assets.py` then `realism-assets.js`. It shows the size and needs `--yes`: ask the user first |

A thing not listed: build it from the nearest module's materials and shapes, then follow the method in `references/elements/INDEX.md`. Never use brand names or logos.

When you use `accumulate` indoors, keep the sun strong enough to leave a clearly visible patch and crisp light-to-shade contrast. Soft light that flattens the frame scores worse than none: compare with your first lit render and keep the better one.

### Routing: read only what the task needs

| Need | Read |
|------|------|
| Making a particular thing look real (ocean, clouds, fire, mountain, tree, facade, car, ship, face, food, lamp, anything) | `references/elements/INDEX.md`, then the named heading |
| three.js or R3F setup, version traps (r180 to r188), renderer choice, post order, Angular or React integration, digital twins | `references/realtime-web.md` |
| Sun, sky, HDRI, mood presets with numbers, interiors, night, studio, exposure calibration | `references/lighting.md` |
| PBR rules, measured colour and IOR tables, wear, glass, fabric, skin, fur, foliage, water, where to get assets | `references/materials.md` |
| Lens table, depth of field, motion, haze and volumetrics, grading, animation that feels real | `references/camera-atmosphere-grade.md` |
| A recipe for a product, car, room, building, warehouse, landscape, street, night scene or character | `references/scene-recipes.md` |
| Quality tiers, budgets, when to pre-render, loading, the twelve performance techniques | `references/performance.md` |
| Blender, Unreal, Unity, Godot, Babylon, and tools that generate models from photos | `references/other-tools.md` |
| Prompts for AI image and video tools, 2D scenes, photo compositing | `references/ai-image-video-2d.md` |
| A keyword list: technique, what it fixes, where to apply it, how | `references/vocabulary.md` |
| A specific symptom ("looks washed out", "shadows have stripes", "metal is black") | `references/troubleshooting.md` |
| Building with a team of agents and independent judges | `references/team-and-judges.md` |

### Bundled files

- `assets/realism-kit.js`: WebGLRenderer helpers. Tested on three r188, written for r163 and later.
- `assets/realism-kit-webgpu.js`: WebGPURenderer and TSL pipeline with ambient occlusion. Tested on its WebGL2 backend only. Use for new projects that need screen-space effects.
- `assets/realism-elements.js`: `createOcean` (sea to the horizon, sized in metres; reflects sky only unless `reflect: true`), `createSunRig` (movable sun) and `createGrass` (wind-blown blades near the camera). Render-tested on three r188 in software; frame rate not measured. `createOcean` takes `reflect: true` for hull reflections and `createSunRig` changes the sun with sky, shadows and exposure together.
- `assets/realism-plants.js` (leaves, flowers, potted plants) and `assets/realism-interiors.js` (leather, fabric, plastic, ceramic, cushions, vents, gauges, toilet, basin). Render-tested in software, scored about 5 to 6.5 of 10: a starting point, not a photograph. Most elements have written entries only, no code.
- `assets/starter.html`: the ladder as a runnable demo in eight stages. `assets/starter-webgpu.html`: a minimal WebGPU pipeline example.
- `scripts/detect.py`: what tools and assets a project uses. `scripts/sequence.py`: a contact sheet over time, views and sun positions.
- `scripts/capture.py`: headless screenshot, reference sheet, greyscale, console-error and blank-frame check (use it as the smoke test after any change). It judges look, not speed.

three.js changes fast: r188 removed several widely taught post-processing classes. Read the installed version (`THREE.REVISION` or `node_modules/three/package.json`) before writing code, trust installed source over this skill when they disagree, and never upgrade the user's version without asking.
