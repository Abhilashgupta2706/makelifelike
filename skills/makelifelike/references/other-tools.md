# Other engines and asset tools

Contents: 1 The same ladder in every engine · 2 Blender · 3 Unreal Engine · 4 Unity · 5 Godot · 6 Babylon.js · 7 Path tracing in the browser · 8 Tools that make assets

The mappings in sections 2 to 6 come from general knowledge of these tools, not from tests run for this skill. Menu names move between versions: confirm against the tool's current documentation before quoting a setting to the user.

## 1. The same ladder in every engine

| Ladder rung | Blender (Cycles / EEVEE) | Unreal Engine 5 | Unity (HDRP) | Godot 4 | Babylon.js |
|-------------|--------------------------|-----------------|--------------|---------|------------|
| Scale | Scene units metres | 1 unit = 1 cm | 1 unit = 1 m | 1 unit = 1 m | 1 unit = 1 m |
| Tone mapping | Colour Management: AgX, or Khronos PBR Neutral | Post Process Volume: Filmic (ACES) | Volume: Tonemapping ACES or Neutral | Environment: Tonemap (Filmic, ACES, AgX where available) | `imageProcessing.toneMappingType` (ACES, Khronos PBR Neutral) |
| Sky and sun | Sky Texture (Nishita) + Sun lamp, or HDRI world | Sky Atmosphere + Directional Light + Sky Light | Physically Based Sky + Directional Light | Sky with ProceduralSkyMaterial or PhysicalSkyMaterial | `EnvironmentHelper`, `.env` or HDR environment texture |
| Bounce light | Cycles does it; EEVEE: light probes, ray tracing | Lumen | Adaptive Probe Volumes, baked lightmaps, SSGI or ray tracing | SDFGI, VoxelGI, LightmapGI | Baked lightmaps, IBL |
| Ambient occlusion | In the path tracer; EEVEE AO | Lumen, or SSAO | SSAO or ray-traced AO | SSAO, SSIL | SSAO2 rendering pipeline |
| Shadows | Soft from lamp size | Virtual Shadow Maps | Cascades, contact shadows | Cascades (directional shadow split) | Cascaded shadow generator |
| Materials | Principled BSDF | Material with PBR inputs | Lit shader | StandardMaterial3D | `PBRMaterial` |
| Geometry detail | Bevel modifier, subdivision, displacement | Nanite ("virtualised geometry") | LODs, tessellation | LODs | LODs |
| Atmosphere | Volume Scatter in the world or a box | Exponential Height Fog with volumetric fog | Fog volume override | Volumetric fog, FogVolume | `scene.fogMode`, volumetric light scattering |
| Camera | Focal length in mm, f-stop | Cine Camera Actor | Physical camera | Camera3D attributes | `camera.fov` (vertical radians) |
| Grade | Compositor, or view Look | Post Process Volume | Volume overrides | Environment adjustments, colour correction LUT | `DefaultRenderingPipeline`, colour grading texture |

Engine habits to check first:

- **Auto exposure** (Unreal, Unity HDRP) changes brightness as the camera moves. Fix the exposure for product and architectural work.
- **Default post effects** in game engines include bloom, vignette, lens flare and chromatic aberration at game strength. Turn them down to the caps in `camera-atmosphere-grade.md`.
- **Unreal works in centimetres.** An imported metre-scale model is 100 times too small.

## 2. Blender

Use Blender when the output is a still, an animation or assets for the web, and when photographic quality matters more than interactivity.

- **Renderer:** Cycles for final quality (path tracing: real bounce light, soft shadows, caustics, subsurface scattering). EEVEE for speed and look development.
- **Colour:** View Transform AgX for natural scenes, Khronos PBR Neutral for product colour accuracy. Standard is for non-photoreal work only.
- **Light:** an HDRI in the World plus area lamps. Lamp size sets shadow softness. Use real watt values and real sun strength if the scene is physically scaled.
- **Edges:** Bevel modifier, or the Bevel shader node when geometry cannot be changed.
- **Sampling:** adaptive sampling with a noise threshold and denoising. Raise samples for interiors.
- **Light paths:** enough diffuse and transmission bounces for interiors and glass.
- **Hair and fur:** hair curves with clumping and a comb direction; Principled Hair BSDF with melanin controls for natural colour.
- **Baking for the web:** bake combined light or ambient occlusion to a second UV map, export glTF, load as `lightMap` or `aoMap`.
- **Driving Blender from an AI agent:** a Blender MCP server lets an agent create objects, set materials and lights and render from chat. The ladder and the judge loop apply unchanged: render, look, fix one thing.

## 3. Unreal Engine

- Lumen for dynamic global illumination and reflections, Nanite for dense geometry, Virtual Shadow Maps for shadows.
- Path Tracer mode for stills and film frames.
- Sky Atmosphere, Volumetric Cloud, Exponential Height Fog, a Sky Light capturing the sky in real time.
- A Post Process Volume set to unbound, with manual exposure and restrained bloom.
- Megascans assets through Fab for scanned surfaces and props. Check the licence terms for use outside Unreal.

## 4. Unity

- HDRP for realism. URP is lighter and suits mobile.
- Volume framework for sky, fog, exposure, tone mapping and post effects.
- Adaptive Probe Volumes or baked lightmaps for bounce light. Screen-space or ray-traced GI and reflections on capable hardware.
- Physical light units and a physical camera so exposure behaves like a real one.

## 5. Godot

- Forward+ renderer for the full feature set.
- `WorldEnvironment` with a sky, tone mapping, SSAO, SSIL, SDFGI or `LightmapGI`, volumetric fog and glow.
- `DirectionalLight3D` with shadow splits. Set angular size for soft sun shadows.

## 6. Babylon.js

- `PBRMaterial` (or `PBRMetallicRoughnessMaterial`) with an environment texture in `.env` or HDR form.
- `scene.createDefaultEnvironment()` for a quick ground and skybox.
- `ShadowGenerator` with percentage-closer or contact-hardening filtering; cascaded generator for large scenes.
- `DefaultRenderingPipeline` for FXAA, bloom, depth of field, grain and image processing (tone mapping, exposure, contrast, vignette).
- The Inspector (`scene.debugLayer.show()`) shows materials and lights live.

## 7. Path tracing in the browser

`three-gpu-pathtracer` renders a three.js scene with real light transport. Its newest releases target WebGPU and its README warns that the WebGPU path tracer is not yet stable; `assets/realism-pathtrace.js` pins the WebGL release 0.0.23.

- Use for stills, turntables rendered ahead of time, and reference frames to compare a real-time scene against.
- It accumulates samples: the image starts noisy and clears over seconds to minutes.
- Supports `MeshStandardMaterial` and `MeshPhysicalMaterial` only.
- A path-traced frame of your own scene is the best reference for a real-time version: light the real-time scene until it matches.

## 8. Tools that make assets

| Need | Kind of tool | Examples (check current status and licence) |
|------|--------------|---------------------------------------------|
| A real place or object as a 3D model from photos | Photogrammetry, multi-view reconstruction, Gaussian splats | RealityCapture, Meshroom, Meta MapAnything, Polycam |
| A 3D model from one image or a text prompt | Image-to-3D generation | Tencent Hunyuan3D, Tripo, Meshy |
| A skeleton for a character so it can be posed | Automatic rigging | UniRig, Mixamo |
| Textures, HDRIs, scanned props | CC0 libraries | Poly Haven, ambientCG |
| Scene building by an agent | Blender through MCP | A Blender MCP server |
| Captured radiance fields shown directly | Gaussian splat viewers | three.js `GaussianSplat` (r188), Spark, Luma |

Generated models usually need work before they pass a close look: check topology, re-bake or replace textures (baked-in lighting breaks the "base colour is paint" rule), fix scale, and add bevels. Treat them as mid-ground and background assets unless inspected.

Gaussian splats of a real place can look photographic at once, because they are photographs. They do not respond to new lighting and are hard to edit, so they suit backdrops and captured environments.
