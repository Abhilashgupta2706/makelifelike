# Performance, tiers and when not to use real-time 3D

Contents: 1 The gate: is real-time the right tool · 2 Quality tiers and budgets · 3 Measure first · 4 Twelve named techniques · 5 Assets and loading · 6 What each effect costs · 7 Pass criterion

Realism that drops frames is worse than a plainer scene that runs. Pick the lowest tier that meets the brief.

## 1. The gate: is real-time the right tool?

| The user needs | Use |
|----------------|-----|
| One beautiful hero image | Pre-rendered still (path traced), as AVIF or WebP |
| A product that turns, fixed lighting | Image sequence or video scrubbed by scroll or drag |
| A cinematic clip | Offline render or cinema-mode capture, as MP4 or WebM |
| The same look on every device | Pre-rendered |
| Free camera, live configuration, live data, gameplay | Real-time 3D |

Say this before writing code. A pre-rendered asset is cheaper to make, loads faster, uses no battery and can be path traced. Real-time earns its cost only when the viewer changes something.

Hybrid that works well: a pre-rendered poster image shown at once, replaced by the live scene after it loads and the user interacts.

## 2. Quality tiers and budgets

Starting points to measure against, not guarantees. `kit.TIERS` encodes them.

| | Low (phones, old laptops) | Medium (recent laptops) | High (desktop GPU) |
|-|--------------------------|-------------------------|--------------------|
| Pixel ratio cap | 1 | 1.5 | 2 |
| Shadows | One 1024 map, or baked | One 2048 map | 4096 or cascades |
| Draw calls | Under 80 | Under 200 | Under 500 |
| Visible triangles | About 100k | About 300k | About 1M |
| Textures | 1k, compressed | 2k, compressed | 4k where it shows |
| Texture memory | Under 32 MB | Under 80 MB | Under 150 MB |
| Post-processing | None | Grade only, MSAA 4 | AO, bloom, grade |
| Grounding | Contact shadows or baked AO | Contact shadows | Screen-space AO plus contact shadows |
| Environment | 256 px PMREM | 1k HDRI | 2k HDRI |
| Materials | Standard | Standard, Physical on the hero | Physical where needed |

The low tier can still look real: baked light, good textures, correct colour pipeline, contact shadows and a locked camera cost almost nothing at run time. Most of the ladder is free.

Drop quality automatically: watch frame time for a second or two, and if it stays above budget, lower pixel ratio first, then shadow size, then post effects.

## 3. Measure first

```js
renderer.info.autoReset = false;            // then call renderer.info.reset() once per frame
const { calls, triangles } = renderer.info.render;
const { geometries, textures } = renderer.info.memory;
```

- Draw calls matter more than triangles on most devices.
- If geometries or textures climb while idle, something is leaking.
- Chrome DevTools Performance panel with 4x CPU throttling approximates a mid-range phone's CPU. It does not approximate its GPU: test on a real device.
- Headless software rendering (`scripts/capture.py`) tells you nothing about speed.

## 4. Twelve named techniques

"Fix the lag" tells a model almost nothing. Name the technique.

| Technique | What it does | In three.js |
|-----------|--------------|-------------|
| Frustum culling | Skips what is outside the view | Automatic per object. Split huge merged meshes into chunks so parts can be skipped |
| Occlusion culling | Skips what is hidden behind walls | Not built in. Use rooms or sectors toggled by position, or fog distance |
| Draw call batching | Many objects sent as one | `InstancedMesh` for identical geometry, `BatchedMesh` for different geometry with one material, `mergeGeometries` for static sets |
| Level of detail | Fewer triangles when small on screen | `THREE.LOD`, simplify with meshoptimizer |
| Billboard impostors | A far object becomes a flat picture of itself | Sprites or cards for skyline, far trees, crowds |
| Light baking | Static light computed once and stored in textures | Lightmaps from Blender, `lightMap` on a second UV set, or vertex colours |
| Object pooling | Reuses sparks, bullets, particles instead of creating new ones | A fixed array, hide and show |
| Mesh quantisation and compression | Smaller geometry files | `gltf-transform` with meshopt or Draco |
| Texture compression | Smaller downloads and far less GPU memory | KTX2 (Basis) through `KTX2Loader`. A 4k PNG is about 64 MB in GPU memory uncompressed |
| Trim sheets and atlases | One texture shared by many objects | Fewer materials, so batching works |
| Tree shaking and lazy loading | Ships only the code used, when needed | Import from `three` by name, dynamic `import()` for loaders and effects |
| Procedural generation | Content from a seed instead of files | Good for terrain, scatter, cities. Costs CPU at start-up, and reads less real than scanned assets |

Also: render on demand (`kit.renderOnDemand`, or `frameloop="demand"` in R3F) for anything that is not continuously animated. It is the largest battery saving available.

## 5. Assets and loading

- glTF binary (`.glb`) with meshopt or Draco geometry and KTX2 textures.
- `npx @gltf-transform/cli@4.2.1 optimize in.glb out.glb --texture-compress ktx2 --compress meshopt`
- Resize textures to what the screen can show. A prop that covers 200 pixels does not need a 4k map.
- Environment maps: 1k `.hdr` is 1 to 2 MB. Do not ship 8k for lighting.
- Loading order: poster image, then low-detail scene, then full textures. Never a blank canvas.
- Dispose what you replace (`texture.dispose()`, `geometry.dispose()`, `material.dispose()`).
- Bundle: three.js core is roughly 160 to 180 KB compressed, plus whatever loaders and effects are imported. Keep it in its own lazy chunk.

## 6. What each effect costs

| Effect | Cost | Cheaper substitute |
|--------|------|--------------------|
| Shadow map | One extra scene render per light, six for a point light | Baked shadows, contact shadows, `shadowMap.autoUpdate = false` for static scenes |
| Screen-space AO | Depth and normal pre-pass plus sampling | Baked AO map or vertex AO, contact shadows. Half resolution |
| Transmission (glass) | One extra scene render | Reflective dark glass |
| Planar reflection (water, mirror) | One extra scene render | Environment reflection with low roughness |
| Bloom | Several blurred half-size passes | Half resolution, or none |
| Depth of field | Several full-screen passes | A pre-blurred background, or none |
| MSAA 4x on a float target | Four times the fill memory | FXAA or SMAA |
| Pixel ratio 2 against 1 | Four times the pixels | Cap at 1.5 |
| `MeshPhysicalMaterial` | Heavier shader per feature | `MeshStandardMaterial` |
| Many lights | Each adds to every lit pixel | Bake, or clustered lighting on WebGPU |

## 7. Pass criterion

A scene passes when, on the real target device:

- Frame time holds at or under 33 ms (30 fps) for the low tier, 16.7 ms (60 fps) for medium and high, during the heaviest moment.
- First meaningful frame appears within a few seconds on the target connection, with a poster before that.
- Memory is flat after a minute of use.
- The page stays responsive while loading.

Report the numbers you measured and the device you measured on. If you could not test on a real device, say so: a claim of "optimised" without a measurement is a guess.
