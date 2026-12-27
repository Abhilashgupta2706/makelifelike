---
name: makelifelike
description: Raises rendered and generated scenes toward photographic realism (lighting, sunlight, shadows, materials, atmosphere, camera, colour grade, and each element: sky, water, fire, terrain, plants, buildings, vehicles, ships, people, animals, objects), and says honestly how far each tool can go. Use whenever the user builds or improves a 3D scene, 3D website, product viewer, game, digital twin, 3D animation or structure in three.js, React Three Fiber, Babylon, Blender, Unity, Unreal or Godot, writes prompts for AI image or video tools, or composes a 2D scene that should feel real, and also whenever they say it looks fake, flat, plastic, toy-like, CG or "make it realistic", even without naming a tool. Not for charts, ordinary UI, CAD or 3D-printing accuracy, or deliberately stylised, low-poly, toon or pixel art.
---

# MakeLifelike (slim)

Build the scene your own way: you choose the composition, code and assets to fit this request. Do not read the references or import the modules up front.

## Rules that matter
- Real assets first: free CC0 models, textures and HDRIs (`scripts/fetch_assets.py`; ask before downloading).
- One main light with a clear direction; keep contrast. Filmic tone mapping (AgX or ACES), camera at a real height and lens.
- Everything rests on something, with contact shade. Nothing perfectly clean, sharp or repeated.
- Stills: if the computer has a real GPU, path trace (`assets/realism-pathtrace.js`, `scripts/render.mjs`). If Blender is found (`scripts/find_blender.py`), it may render stills and video (`references/blender.md`). Neither is required.

## Then the loop (this is the point of the skill)
1. Render the result.
2. Give only the request and the picture to a new agent (`realism-judge`): the eight most damaging faults, worst first, each with where it is and a fix.
3. Fix them, render the same view, compare, and keep the better one.
4. Stop after two rounds. Without a second agent, put the picture away, then walk the checklist in `agents/realism-judge.md`.

## Only when stuck
Look up the one entry you need: `references/elements/INDEX.md` (element notes), `references/troubleshooting.md`, or a module in `assets/` (read its exports first).

## Report
Say what still looks fake and what would fix it. Anything you could not render is unverified: say so.
