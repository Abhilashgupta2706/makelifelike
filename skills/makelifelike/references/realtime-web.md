# Real-time 3D on the web (three.js, React Three Fiber)

Contents: 1 Choose the code path · 2 Version traps r180 to r188 · 3 Colour pipeline · 4 Tone mapping · 5 Shadows · 6 Environment light · 7 Post-processing order · 8 Anti-aliasing · 9 Using the kit · 10 React Three Fiber · 11 Inside an Angular or React app · 12 Digital twins

Checked against the three.js r188 package and official Migration Guide in December 2026. If the installed version is newer, read https://github.com/mrdoob/three.js/wiki/Migration-Guide from 188 to that version.

## 1. Choose the code path

Read the installed version first: `THREE.REVISION`, or `node_modules/three/package.json`.

| Situation | Path | Why |
|-----------|------|-----|
| Existing project of any kind | Stay on whatever renderer it uses | Migration breaks custom shaders and helper libraries |
| React Three Fiber project | WebGLRenderer + drei helpers | The ecosystem is GLSL based |
| New vanilla project, no screen-space effects needed | WebGLRenderer + `realism-kit.js` | Widest device support, smallest surprise |
| New vanilla project that needs ambient occlusion, screen-space reflections, screen-space GI or temporal AA on r188 or later | WebGPURenderer + TSL + `realism-kit-webgpu.js` | r188 removed the WebGL versions of these passes |
| Stills or film frames, not interactive | Path tracing: `three-gpu-pathtracer`, or Blender | Real bounce light, minutes per frame |

What does **not** run on WebGPURenderer: `ShaderMaterial`, `RawShaderMaterial`, `onBeforeCompile`, every `EffectComposer` pass, and most GLSL helper libraries. Its WebGL2 fallback backend exists, but do not assume the same features or speed as the WebGPU backend.

Never suggest `npm install --force` or `--legacy-peer-deps` to get round a three.js peer conflict in a user's project. Pin a compatible three.js version instead and say why.

## 2. Version traps, r180 to r188

Most tutorials and most model training data predate these. Each one produces an error or a silently different image.

| Since | Change | Do this |
|-------|--------|---------|
| r152 | `outputEncoding` became `outputColorSpace`; `texture.encoding` became `texture.colorSpace` | `texture.colorSpace = THREE.SRGBColorSpace` |
| r155 | Lights use physical units by default. Old intensities look far too dark | Directional about 2 to 5, point lights in candela, or set `light.power` in lumens |
| r160, r162 | `AgXToneMapping`, then `NeutralToneMapping` added | Prefer these to ACES for natural colour |
| r163 | WebGL 1 removed | WebGL 2 only |
| r180 | `RGBELoader` renamed `HDRLoader` | `three/addons/loaders/HDRLoader.js` |
| r181 | GTAONode output is in the red channel only; PBR energy conservation improved, rough materials slightly brighter | Re-check exposure after upgrading |
| r182 | `PCFSoftShadowMap` deprecated on WebGLRenderer; `PCFShadowMap` is now soft. By r188 the renderer warns that it "has been removed" and substitutes `PCFShadowMap` | `renderer.shadowMap.type = THREE.PCFShadowMap` |
| r183 | `PostProcessing` renamed `RenderPipeline`; `Clock` deprecated for `Timer`; `Sky` look changed; WebGPU shadows improved, old bias values may now be too large | Update names, re-tune sky and bias |
| r186 | `LightProbeGrid` renamed `LightProbeGridWebGL` for WebGL | Import the right one per renderer |
| r187 | PMREM based on cube render targets, reflections look slightly different | Re-check metals |
| r188 | **Removed from WebGL addons:** `GTAOPass`, `SAOPass`, `SSAOPass`, `SSRPass`, `TAARenderPass`, `GammaCorrectionShader`, `Water2` (the WebGPU `Water2Mesh` remains), `Refractor`, `ProgressiveLightMap`, `SubsurfaceScatteringShader` | Ambient occlusion on WebGL: contact shadows, baked AO maps, or stay on r187. Otherwise WebGPURenderer with `GTAONode` |
| r188 | `AmbientLight` and `HemisphereLight` now add specular reflections | If you keep one as a fill next to an environment map, lower it, or better, remove it |
| r188 | Multi-bounce ambient occlusion: AO is weaker on bright and metallic surfaces | Raise the AO effect's `scale` or intensity. Never push `aoMapIntensity` above 1 |
| r188 | `LightProbe` deprecated and no longer lights anything | `scene.environment`, or a `LightProbeGridWebGL` sized to the room |
| r188 | `Sky` turbidity uniform deprecated | Fold haze into `mieCoefficient` (0.005 x turbidity / 2) |
| Present in r188 (introduced at or before it) | `SunLight` (built-in cascaded shadows), clouds in `Sky`, `WebGLRenderer.setEffects()`, `GaussianSplat` | Use `SunLight` for large outdoor scenes, not for single rooms or product shots |

`postprocessing` (pmndrs) 6.39.6 declares `three < 0.188`. A project that uses it, or `@react-three/postprocessing`, should stay on three 0.187 until that package updates.

## 3. Colour pipeline

Lighting maths only works on linear values. three.js converts inputs to linear, lights the scene, tone-maps, then encodes sRGB for the screen. Nearly every "my colours are wrong" bug is one input tagged wrong.

- Colour textures you load yourself (`map`, `emissiveMap`): `tex.colorSpace = THREE.SRGBColorSpace`. Forgotten, they look washed out.
- Data textures (`normalMap`, `roughnessMap`, `metalnessMap`, `aoMap`, `bumpMap`, `displacementMap`): leave the default. Tagged sRGB, shading goes dark and contrasty.
- `GLTFLoader` tags textures correctly by itself. `TextureLoader` does not.
- Hex colours in code (`0xff6600`, `'#ff6600'`) are read as sRGB and converted. Measured **linear** values from a table go in with `color.setRGB(r, g, b)`.
- `renderer.outputColorSpace` is already sRGB. Leave it.

## 4. Tone mapping

Without tone mapping, anything brighter than 1.0 clips to flat white.

| Tone mapper | Character (tested on the starter scene in daylight) | Use for |
|-------------|------|---------|
| `NeutralToneMapping` | Keeps base colours, clear contrast between sunlit and shadow | Products, brand colours, daylight exteriors. A good default |
| `AgXToneMapping` | Flattest, widest range, bright colours fade to white gracefully | Night scenes, emissives, fire, strong bloom. Add a little contrast in the grade |
| `ACESFilmicToneMapping` | Punchy and filmic, shifts saturated hues (red drifts to orange) | A deliberate cinema look, games |

Set exposure with `renderer.toneMappingExposure`, not by brightening materials. Neutral and AgX map 1.0 below pure white on purpose: if whites look grey, raise exposure a little.

UI planes, video textures and anything that must show exact pixels: `material.toneMapped = false`.

## 5. Shadows

Shadows are the first cue people check, and the commonest broken thing.

- **Fit the shadow camera to what the camera sees.** A 2048 map over 16 metres gives 8 mm texels: sharp. The same map over 200 metres gives 10 cm texels: blurry blocks. `auditRealism` reports this as `shadow-too-coarse`.
- **Stripes on lit surfaces (acne):** raise `shadow.normalBias` to about one and a half texels (in metres). Keep `shadow.bias` tiny and negative, about -0.0001.
- **Shadow starts away from the object (peter panning):** the bias is too high. Lower it.
- **Softness:** `shadow.radius` widens the blur in texels. Real sun shadows are sharp at the contact point and softer further from the caster. For that, use contact shadows near the ground plus a moderate radius.
- **Large outdoor scenes:** cascaded shadow maps. r188 has `SunLight` (`three/addons/lights/SunLight.js`, register `SunLightNode` on WebGPU). Older: `CSM` in `three/addons/csm/`.
- **Static scenes:** render shadows once. `renderer.shadowMap.autoUpdate = false`, then set `renderer.shadowMap.needsUpdate = true` when something moves.
- Point light shadows cost six renders each. One or two at most.
- `RectAreaLight` casts no shadows on WebGLRenderer. Pair it with a shadow-casting spot light, or bake.

## 6. Environment light

`scene.environment` is image-based lighting: every surface is lit and reflects from a 360 degree image. It is the fill light and the reflection source at once.

- Best: a real HDRI, 1k or 2k `.hdr` for lighting. Higher resolution only matters if it is also the visible background.
- No file available: `RoomEnvironment` (studio) or `Sky` through `PMREMGenerator`. The kit's `envFromSky` also normalises brightness and removes the sun disc from the lighting copy.
- Control with `scene.environmentIntensity` and `scene.environmentRotation`. Background: `scene.backgroundIntensity`, `scene.backgroundBlurriness`, `scene.backgroundRotation`.
- Product on a floor with an HDRI background: `GroundedSkybox` projects the lower half onto a ground disc so the object does not float in a sphere.
- **Interiors:** an environment map is not blocked by walls, so closed rooms glow evenly. See `lighting.md` section 6.

## 7. Post-processing order

Order is not a matter of taste:

```
render scene (linear HDR, with MSAA)
  -> ambient occlusion          (needs depth and normals)
  -> bloom                      (on linear HDR, threshold above 1.0)
  -> tone mapping + sRGB        (OutputPass, exactly once)
  -> LUT, colour grade, grain, vignette, FXAA or SMAA   (display space)
```

- WebGL: `EffectComposer` with `RenderPass` first and `OutputPass` after the HDR effects. Never add a gamma-correction pass as well.
- WebGPU: `RenderPipeline` applies the output transform at the end automatically. If you grade after it, set `pipeline.outputColorTransform = false` and call `.renderOutput()` yourself, once.
- Ambient occlusion belongs in **indirect** light only. Multiplying AO over the final image darkens sunlit creases, which is wrong. The WebGPU kit feeds AO into lighting through `builtinAOContext`.
- Every effect is opt-in. Add one, take a before and after capture, and keep it only if the frame is better.

## 8. Anti-aliasing

- `antialias: true` on the renderer does nothing once you render through a composer target. Create the target with `samples: 4`, or add SMAA or FXAA **after** the output pass.
- Thin bright lines that sparkle when the camera moves (specular aliasing): raise roughness slightly on tiny details, enable mipmaps and `texture.anisotropy = 8`, and avoid sub-pixel geometry at distance (use level of detail).
- Temporal anti-aliasing (`TRAANode`, WebGPU) is the best for stills and slow moves, and needs many frames to settle. A single captured frame will not show it.

## 9. Using the kit

The kit imports the bare name `three`. A bundler (Vite, webpack, the Angular CLI) resolves that from `node_modules`. A plain HTML page needs an import map, as in `assets/starter.html`. Copy the kit file into the project; do not hot-link it.

```js
import * as kit from './realism-kit.js';
const renderer = kit.createRenderer(canvas, { tier: 'medium', toneMapping: 'neutral' });
camera.fov = kit.focalLengthToFov(35); camera.updateProjectionMatrix();

const env = await kit.envFromSky(renderer, scene, { mood: 'afternoon', azimuth: -50 });
// or: await kit.envFromHDR(renderer, scene, '/hdri/studio_small_08_1k.hdr')
// or: await kit.envStudio(renderer, scene)

kit.addSun(scene, { direction: env.direction, intensity: env.mood.sun, kelvin: env.mood.sunKelvin,
                    whiteBalance: env.mood.whiteBalance, balanceWith: env, fit: boxAroundTheShot });
const contact = kit.createContactShadows(renderer, scene, { size: 12 }); contact.update();
kit.addHaze(scene, { visibilityKm: env.mood.visibilityKm, color: 0xb4c3d1 });
const post = await kit.createPost(renderer, scene, camera, { tier: 'medium', grade: { vignette: 0.2, grain: 0.012 } });
// optional, each opt-in: dof: { focus: 2.5, aperture: 0.0006 }, bloom: { strength: 0.1 }, and on r187 or older ao: true with GTAOPass passed in

renderer.setAnimationLoop(() => post.render());
console.table(kit.auditRealism(scene, renderer, camera));
console.log(kit.frameStats(renderer));   // call right after a render
```

What each helper is for:

| Helper | Purpose |
|--------|---------|
| `TIERS`, `guessTier()` | Budgets per device class |
| `createRenderer` | Colour pipeline and soft shadows, version-aware |
| `focalLengthToFov` | Think in lens millimetres |
| `MOODS`, `envFromSky`, `envFromHDR`, `envStudio` | Fill light and reflections, brightness normalised |
| `addSun`, `lightColor`, `kelvinToColor`, `sunDirection` | One fitted sun, auto white balance |
| `createContactShadows` | Grounding on every tier, no post-processing needed |
| `makeSurfaceMaps`, `makeSurfaceMaterial`, `applyMacroVariation` | Procedural fallback surfaces with roughness variation |
| `createPost`, `CAPS` | Capped, correctly ordered post chain: optional AO (r187 and older), depth of field, bloom, grade |
| `addHaze` | Fog density from visibility |
| `frameStats`, `auditRealism` | Numbers and warnings an agent can read (WebGLRenderer only). The audit also counts meshes the camera never sees |
| `disposeScene`, `renderOnDemand` | App hygiene |

## 10. React Three Fiber

Same ladder, declarative helpers from `@react-three/drei`:

| Need | drei helper |
|------|-------------|
| Environment light | `<Environment files="x.hdr" />`, or `<Environment>` with `<Lightformer>` children as soft boxes |
| Grounding | `<ContactShadows>`, or `<AccumulativeShadows>` with `<RandomizedLight>` for soft baked-looking shadows on static scenes |
| Softer shadow penumbra | `<SoftShadows>` |
| Quick product stage | `<Stage>` |
| Freeze shadows on static scenes | `<BakeShadows>` |
| Glass | `<MeshTransmissionMaterial>` |
| Many copies | `<Instances>` / `<Instance>`, `<Merged>` |
| Adaptive quality | `<PerformanceMonitor>`, `<AdaptiveDpr>` |

- `<Canvas shadows dpr={[1, 2]} gl={{ toneMapping: THREE.NeutralToneMapping }} frameloop="demand">` is a sound start. `frameloop="demand"` renders only when something changes.
- Effects: `@react-three/postprocessing` (`<EffectComposer><N8AO /><Bloom /><ToneMapping /></EffectComposer>`). It needs three below 0.188 at the time of writing. When using it, set `<Canvas flat>` or the equivalent so tone mapping happens once, in the composer.
- R3F disposes objects on unmount. Textures you create by hand in `useMemo` are yours to dispose.

## 11. Inside an Angular or React app

- **Lazy load.** Put three.js and the scene in a route-level chunk: `loadComponent` in Angular, `React.lazy` or a dynamic import in React. A business app should not pay for 3D on every page.
- **Poster first.** Show a static image, start the renderer when the canvas is visible and the user has shown interest.
- **Angular:** create the renderer in `ngAfterViewInit` and run the loop outside the zone (`ngZone.runOutsideAngular`), or change detection fires every frame. In `ngOnDestroy` stop the loop and dispose. Guard server rendering with `isPlatformBrowser`.
- **React without R3F:** create in `useEffect`, return a cleanup that disposes. StrictMode mounts twice in development, so the cleanup must be complete.
- **Dispose** geometries, materials, textures, render targets and the renderer on route change (`kit.disposeScene`). three.js never frees GPU memory for you.
- **Pause** when the tab is hidden or the canvas is off screen (`kit.renderOnDemand`).
- **Context loss:** listen for `webglcontextlost` (call `preventDefault`) and `webglcontextrestored` on the canvas. Phones drop contexts under memory pressure.
- **Reduced motion:** honour `prefers-reduced-motion` by stopping auto-rotation and camera drift.
- **Resize** from the canvas's CSS size with `renderer.setSize(w, h, false)`. Never read the size back from the canvas's own width attribute.

## 12. Digital twins (warehouse, plant, fleet)

Realism here means believable light and clean materials at very large object counts, not film quality.

- **Instancing first.** Racks, pallets, bins, conveyor rollers: one `InstancedMesh` per type, `setColorAt` for state. `BatchedMesh` when geometries differ but share a material.
- **State from data.** Telemetry over WebSocket or MQTT updates a plain store. The render loop reads the store and writes instance matrices and colours. Never create or destroy meshes per message.
- **Light for a big hall:** one soft overhead look. Bake ambient occlusion into vertex colours or a lightmap, add an environment map at low strength, one directional light with shadows fitted to the area near the camera, or cascades.
- **Level of detail:** full rack model near, a box with a baked texture far, nothing beyond the fog.
- **Picking:** `raycaster.intersectObject(instancedMesh)` returns `instanceId`. For very large scenes, raycast against a simplified proxy or use GPU picking.
- **Give a 2D fallback** (table or plan view) for accessibility and for devices that fail the low tier.
