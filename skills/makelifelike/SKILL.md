---
name: makelifelike
description: Raises rendered and generated scenes toward photographic realism (lighting, sunlight, shadows, materials, atmosphere, camera, colour grade, and each element: sky, water, fire, terrain, plants, buildings, vehicles, ships, people, animals, objects), and says honestly how far each tool can go. Use whenever the user builds or improves a 3D scene, 3D website, product viewer, game, digital twin, 3D animation or structure in three.js, React Three Fiber, Babylon, Blender, Unity, Unreal or Godot, writes prompts for AI image or video tools, or composes a 2D scene that should feel real, and also whenever they say it looks fake, flat, plastic, toy-like, CG or "make it realistic", even without naming a tool. Not for charts, ordinary UI, CAD or 3D-printing accuracy, or deliberately stylised, low-poly, toon or pixel art.
---

# MakeLifelike

An image reads as real when it matches what eyes have learned from the world. That is less about render settings than about a short list of cues. A 2026 review of 41 studies (source 1 at the end) ranks them: **light and grounding first, then materials, then reflections that change with the view, then small imperfections, then translucency**. Viewers forgive low detail. They do not forgive a missing shadow.

This skill cannot make every tool produce a photograph. It moves a scene as far up as its route allows, and tells the user where that route stops (see "Be honest about the ceiling").

"Make it realistic" tells a model nothing. This skill replaces it with named techniques, each fixing one visible fault, applied in a fixed order and checked against a photograph.

If the user wants a stylised look, stop using this skill.

## Autopilot: "make this as realistic as possible"

Script paths below are relative to this skill's folder; run them with a Python that has playwright and pillow (`pip install playwright pillow`). The user need not name a single technique. When they ask for realism in general, run this yourself. Do not ask them what to improve.

1. **Protect.** Make a checkpoint (git commit on a new branch, or a copy) so every change can be undone.
2. **Detect.** `python3 scripts/detect.py PROJECT_DIR` reports the tools, entry files and assets. If there is no project, the medium is what they asked for: AI prompt, 2D art, photo or video.
3. **Target.** Photograph is the default. If the work is clearly stylised (toon, low-poly, pixel art, cartoon characters), say so and ask once before changing its style.
4. **Look.** Render or open it: several moments, several angles (`scripts/sequence.py`). Code and file names do not tell you what is on screen. For three.js also dump the scene: `scene.traverse(o => o.isMesh && console.log(o.name, o.material.type))`.
5. **Ledger.** List every visible thing and behaviour: element, share of the frame, seconds on screen, what moves it, index heading, fault seen, status. Include the invisible ones: light, sun, sky, air, camera, ground contact.
   Name your meshes as you go: unnamed meshes make this dump and `auditRealism` hard to read. Run the audit right after a plain `renderer.render`, not after post-processing.
6. **Scene state.** One sun direction and colour, wind, weather, wetness, season, time of day. Everything obeys it.
7. **Fix in order.** Ladder rungs 1 to 6 first, then the biggest and longest-seen ledger items, reading only their entries (`references/elements/INDEX.md`). Then behaviour (`motion.md`), then anything that changes over time (`change.md`: camera, angle, sun, weather, lamps).
8. **Verify with a fresh reviewer.** Your own check misses what you have been staring at. Give the render, and nothing about how it was made, to a new agent (`realism-judge` if installed) and ask for the eight most damaging faults, worst first, each with where it is and a concrete fix. Apply them, capture the same views again, compare side by side and revert what got worse. Looking at your own screenshots is not a substitute. Where you cannot start another agent, put the image away, then walk the judge's checklist in `agents/realism-judge.md` item by item. Stop after four rounds, or two without visible gain.
9. **Report.** What changed, before and after images, what still looks fake and why, and what would fix it (asset, renderer, tool). Anything you could not render is **unverified**: say so.

Ask first only for: downloading assets, installing or upgrading packages, changing renderer or framework, or spending credits on paid generation.

## Start from tested code, not from scratch

When the thing is in this table, import the module and adapt it. Do not rebuild it. **Exception: cloth and glass.** Write your own code for them, shaped to this scene: in blind close-up tests that beat or matched the helpers (`drapeCloth`, `realism-fabrics.js`, `realism-glass.js`). Use those only as a starting point when the user wants speed or consistency. Paths are in `assets/`; read the exports at the top of the file.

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

## Blender, when it is there

Run `python3 scripts/find_blender.py`. If Blender is found and the result is a still or a video, use it (`references/blender.md`, `scripts/blender_realism.py`). If not, or the result must run in a browser or game, stay with the route above. Never ask the user to install it just to proceed.

## Path-traced stills (no Blender needed)

For a final still or pre-rendered frame on a computer with a real GPU, path trace it: light bounces and shadows come out far closer to a camera than the normal renderer (not yet compared blind). Use `assets/realism-pathtrace.js` (import map lines and scene rules are at the top of the file), set `window.__result` to what `pathTrace` returns and `window.__ready = true` when done, then from the project folder run `node <skill>/scripts/render.mjs page.html out.png` (Node 22+, Chrome or Edge). When `ok` is false, render the normal way and say why. Expect minutes per frame on a laptop. It is not for real-time views.

## Check before you report

**Resting things must touch.** Required before the final capture: place everything that rests on something with `assets/realism-settle.js` (`settle`, bottom up: plate on table, then fruit on plate), and `checkResting` must return nothing. It measures real surfaces; `checkScene`'s floating test only compares bounding boxes. If something still *looks* like it floats after that, the fault is light, not position: add a soft contact shadow or ambient occlusion where it touches.

`assets/realism-checks.js` `checkScene(THREE, scene, camera)` lists wrong sizes, floating or sunk objects, bad material values and light mistakes; fix or explain each. For video or animation, save frames and run `scripts/check_frames.py`.

## Before any code: five decisions

State these in one short message. If the user has not said, **assume, say what you assumed, and proceed**. Do not stall on questions.

1. **Medium.** Real-time 3D in code, offline 3D render, AI image or video prompt, or 2D scene. Read the matching file in the routing table.
2. **Is real-time the right answer?** A static hero image, a fixed turntable or anything that must look identical on every device is better as a pre-rendered image or video. Say so before building. See `references/performance.md`.
3. **Reference photograph.** Pick or ask for one real photo of a similar subject and light. Note its lens, camera height, sun direction and time of day. Without a reference you will approve your own work. If none can be had, write the reference as five lines (lens, camera height, light direction and time, the three materials that fill the frame, one sign of use) and say you are working without a photo. When the user shares a reference video or image, list what it shows as named techniques, rung by rung, and say which of them this medium can do.
4. **Assets.** Scanned textures, a real HDRI and real models beat anything procedural. Propose CC0 sources (`references/materials.md`) and ask before downloading files or running package tools in the user's project. If everything must be procedural, say plainly that this lowers the ceiling.
5. **Target device and tier.** Pick the **lowest** quality tier that meets the brief (`references/performance.md`). Photoreal is not a reason to switch everything on.

For an **existing project**: measure first (screenshot, frame rate, `auditRealism`), change one thing at a time, and never change renderer, framework or three.js version unasked.

## The realism ladder

Work top to bottom. Do not start a rung until the one above passes. Capture after each rung when captures are cheap, and at the least after rungs 4, 6, 9 and 11. Keep a change only if the frame is visibly better.

| # | Rung | What you do | It fixes |
|---|------|-------------|----------|
| 0 | Reference | One real photo beside your render for the whole job | Self-approval |
| 1 | Scale and shape | 1 unit = 1 metre. Real dimensions. Bevel every edge, sized by how the thing is made (about 0.3 mm on small plastic parts up to 10 mm and more on crates and concrete). Thickness on walls, glass, sheet | Toy look, paper cut-out edges |
| 2 | Camera, locked | Lens in mm, eye height, level horizon. Lock it before lighting | Game or drone look |
| 3 | Colour pipeline | sRGB output, one tone mapper, colour maps tagged sRGB, data maps not | Clipped whites, neon or washed colour |
| 4 | Key and sky | **One** sun or key light, plus sky or HDRI as fill and reflections. No ambient light. Soft shadows fitted to the shot | Flat form, floating objects |
| 5 | Grey clay check | Replace every material with mid grey. If it does not look good in grey, fix the light, not the materials | Materials hiding bad light |
| 6 | Contact and bounce | Contact shadows or ambient occlusion where things touch. Bounce light or baked light indoors | Objects not sitting on the ground |
| 7 | Materials | PBR. Measured base colours. Metal is 0 or 1. Roughness varies across every surface | Plastic look |
| 8 | View effects | Real reflections, Fresnel, clearcoat, glass with thickness | Dead surfaces |
| 9 | Imperfection | Nothing perfectly aligned, clean, identical or new. Wear where hands, feet and weather reach | "Too perfect" |
| 10 | Atmosphere | Distance haze matched to the horizon colour. Depth layers | Cut-out horizon, no depth |
| 11 | Grade | Exposure, white balance, gentle contrast. Bloom, grain, vignette **only** now, and capped | Sterile or over-processed frame |

Rungs 1 to 6 carry most of the result. A scene with rungs 1 to 6 right and flat grey materials looks more real than a scene with perfect materials and default light. `assets/starter.html` shows the ladder in eight stages, `?stage=0` to `?stage=7` (several rungs are merged per stage; the mapping is in the file's header), and `&clay` runs the grey clay check. In that demo the large gains come in the first two stages and the grade adds almost nothing, which is how it should be.

## Every element, not just the light

"Realistic" applies to everything in the frame: sun, sky, weather, water, fire, ground, plants, buildings, vehicles, ships, people, animals, objects and lamps. `references/elements/` has a short entry for each, plus anatomy, movement and speech, space, and changes over time; `INDEX.md` lists them all (what reads as fake, what it must have, real numbers, how it touches its surroundings, a yes/no check) and a method for anything not listed. Open the index, then read only the entries for the few things that fill the frame. Do this **after** rungs 1 to 6: an element entry cannot rescue bad light.

## Rules that are almost never wrong

- **One sun.** An HDRI with a visible sun plus a DirectionalLight gives two suns. Hide one, or align them.
- **The environment is the fill.** AmbientLight or HemisphereLight on top of an environment map flattens every shadow.
- **An environment map shines through walls.** Sealed interiors need baked light, light probes or area lights at the windows, not `scene.environment` at full strength.
- **Metalness is 0 or 1.** Painted, rusty and dirty metal is 0.
- **Base colour of most non-metals stays between about sRGB 50 and 240.** Darkness comes from shadow, not from black paint. A few real materials are darker (charcoal, tyre rubber, fresh asphalt at 0.02 to 0.04 linear): use the measured table.
- **Roughness is never one number.** Variation in roughness is the strongest cue for a used surface.
- **Tone map once.** With post-processing, tone mapping and sRGB conversion happen in the final output pass only.
- **Effects must be invisible at first glance.** If someone can name the effect from the frame, halve it. Caps: bloom strength 0.2 with threshold above 1.0, vignette 0.25, grain 2%, LUT mix 50%, chromatic aberration off.
- **Name the technique and say where it goes.** "Edge wear on the drum rims and pallet corners", not "add wear".

## Minimum baseline (three.js, WebGLRenderer)

Copy this when you cannot load anything else. It is rungs 2 to 6 in code.

```js
import * as THREE from 'three';
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.NeutralToneMapping;      // true colours, good daylight contrast. AgX for night and emissives
renderer.toneMappingExposure = 1;                     // sRGB output is already the default
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;         // soft since r182. Older: PCFSoftShadowMap

const camera = new THREE.PerspectiveCamera(37.8, w / h, 0.1, 500); // 37.8 deg vertical = 35 mm lens
camera.position.set(-4, 1.6, 6);                      // eye height, in metres

scene.environment = envTexture;                       // HDRI or sky through PMREM: this is the fill light
const sun = new THREE.DirectionalLight(0xfff1e0, 3);  // the ONLY sun
sun.position.set(-6, 5, 5); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.1, far: 40 }); // fit to the shot
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.normalBias = 0.02; scene.add(sun);
scene.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
// MeshStandardMaterial or MeshPhysicalMaterial only. No AmbientLight.
```

The tested helpers in `assets/realism-kit.js` do all of this plus mood presets, auto white balance, contact shadows, procedural surface maps, a capped post chain and an audit. Import it instead of rewriting it.

## Check your work with eyes and numbers

Do not say a scene is done until you have looked at a screenshot of it.

1. **Capture.** `python3 scripts/capture.py URL out.png --ref reference.jpg --gray --eval "window.__audit"`. It fails on console errors and blank frames, and writes a side-by-side sheet. If you cannot take screenshots, say so and ask the user for one.
2. **Compare in this order,** against the reference: greyscale values, shadow direction and softness, colour of light against colour of shadow, materials, fine detail. Fix the **largest** mismatch only, then capture again.
3. **Read the numbers.** `frameStats(renderer)`: a normal daylight frame has mean 0.35 to 0.55, clipped under 1%, crushed under 2%. `auditRealism(scene, renderer, camera)` lists rule breaks. A clean audit does not mean it looks real.
4. **Name three things that still look fake,** each as a physical fact ("the cone has no contact shadow"), not a feeling.
5. **Stop** after four rounds, or when a round changes nothing you can see. Report what is still fake and why (asset limit, tier limit, renderer limit).

For large scenes, split the build between specialists and have a **fresh judge each round** who has not seen the work being made: `references/team-and-judges.md`.

## Be honest about the ceiling

| Route | Realistic ceiling |
|-------|-------------------|
| Real-time web, procedural assets only | 5 to 7 on the rubric in `references/team-and-judges.md`: a clean, believable render. Not mistaken for a photo. The bundled demo was scored 5 by an independent judge |
| Real-time web, scanned assets + HDRI + baked light | 7 to 8: convincing at full size on a first look, for products, interiors and still views |
| Offline path tracing (Blender Cycles, Unreal path tracer) | 9 and above: photograph or film quality, at minutes per frame, given good assets and an artist's eye |
| AI image or video model | Photographic surface quality, weak control of exact layout, text, physics and continuity |

Tell the user which row they are on. If they need a higher row than the route allows, say so and offer the route that reaches it. "Looks like it was captured by a camera" is a row 3 or row 4 result, not something a web page with procedural shapes can deliver.

## Routing: read only what the task needs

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

## Bundled files

- `assets/realism-kit.js`: WebGLRenderer helpers. Tested on three r188, written for r163 and later.
- `assets/realism-kit-webgpu.js`: WebGPURenderer and TSL pipeline with ambient occlusion. Tested on its WebGL2 backend only. Use for new projects that need screen-space effects.
- `assets/realism-elements.js`: `createOcean` (sea to the horizon, sized in metres; reflects sky only unless `reflect: true`), `createSunRig` (movable sun) and `createGrass` (wind-blown blades near the camera). Render-tested on three r188 in software; frame rate not measured. `createOcean` takes `reflect: true` for hull reflections and `createSunRig` changes the sun with sky, shadows and exposure together.
- `assets/realism-plants.js` (leaves, flowers, potted plants) and `assets/realism-interiors.js` (leather, fabric, plastic, ceramic, cushions, vents, gauges, toilet, basin). Render-tested in software, scored about 5 to 6.5 of 10: a starting point, not a photograph. Most elements have written entries only, no code.
- `assets/starter.html`: the ladder as a runnable demo in eight stages. `assets/starter-webgpu.html`: a minimal WebGPU pipeline example.
- `scripts/detect.py`: what tools and assets a project uses. `scripts/sequence.py`: a contact sheet over time, views and sun positions.
- `scripts/capture.py`: headless screenshot, reference sheet, greyscale, console-error and blank-frame check (use it as the smoke test after any change). It judges look, not speed.

three.js changes fast: r188 removed several widely taught post-processing classes. Read the installed version (`THREE.REVISION` or `node_modules/three/package.json`) before writing code, trust installed source over this skill when they disagree, and never upgrade the user's version without asking.

## Sources

1. "A Taxonomy of Six Perceptual Cues Underlying Photorealism in 3D-Rendered Architectural Scenes: A Cue-Based Narrative Review", Journal of Imaging 12(3):113, 2026. https://www.mdpi.com/2313-433X/12/3/113
2. three.js Migration Guide (version changes). https://github.com/mrdoob/three.js/wiki/Migration-Guide
3. Physically Based, a database of measured material and light values. https://physicallybased.info
4. Adobe, "The PBR Guide" (base colour and metal ranges). https://www.adobe.com/learn/substance-3d-designer/web/the-pbr-guide-part-2
5. three.js forum, "Achieving realistic ambience in architectural Three.js scenes" (baking practice). https://discourse.threejs.org/t/achieving-realistic-ambience-in-architectural-three-js-scenes/89753

Values were read in December 2026. Tables and version notes age: re-check them when the work depends on one.
