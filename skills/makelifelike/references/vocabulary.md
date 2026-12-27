# Vocabulary: name the technique, say where it goes

Contents: 1 How to use these words · 2 Shape and geometry · 3 Light · 4 Grounding and bounce · 5 Surfaces · 6 Wear · 7 Nature and organic · 8 Water · 9 Atmosphere · 10 Camera and lens · 11 Finish · 12 Motion · 13 Speed · 14 A prompt that uses them · 15 How to build eight often-requested techniques · 16 Reading a reference video

## 1. How to use these words

"Make it realistic" fails because it names no fault. Each term below fixes **one visible thing**. Use them the same way whether you are the one writing the code or the one briefing another model:

```
[technique] on / from / to [where], so that [visible result]
```

"Edge wear on the drum rims and pallet corners, so paint looks knocked." "Fur direction map from the nose to the tail." "Contact shadows under each tyre."

Rules:

- **One technique per round.** Add it, capture, compare, keep or revert.
- **Always say where.** A technique without a place gets applied everywhere, weakly.
- **Follow the ladder order.** Colour grading on bad light gives a graded bad image.
- **A word is not an asset.** Naming "photogrammetry" does not create a scanned rock. Supply the files, or accept the procedural stand-in.
- **Some terms belong to offline renderers** (marked *offline*). In real-time web work, ask for the listed approximation.

## 2. Shape and geometry

| Term | Fixes | Where to point it | Real-time route |
|------|-------|-------------------|-----------------|
| Bevel, fillet, chamfer | Paper cut-out edges with no highlight | Every hard edge, sized by how the thing is made | `RoundedBoxGeometry`, modelled bevels |
| High-poly model | Toy shapes built from boxes | The hero object | A real glTF asset |
| Photogrammetry, scanned asset | Invented, generic surfaces | Rocks, cliffs, ground, props, buildings | Poly Haven and similar; needs files |
| Procedural modelling | Missing structure | Bridges, fences, racks, stairs: built part by part with real sizes | Code that assembles parts |
| Noise displacement | Flat ground | Terrain, dunes, snow, rough rock | Displace a dense mesh |
| Ridged noise | Smooth blobs for mountains | Peaks, cliffs, volcano flanks | `1 - abs(noise)` octaves |
| Fractal branching | Lollipop trees | Trunks, branches, roots, rivers, lightning | Recursive branch function |
| Adaptive tessellation / subdivision | Faceted curves | Silhouettes of round forms | More segments near the camera |
| Virtualised geometry | Low detail in dense scenes | Whole environments | Unreal Nanite. On the web: LOD and instancing |
| Recess, reveal, joint, thickness | Flat stage-flat buildings | Windows, panels, slabs, glass | Model them |

## 3. Light

| Term | Fixes | Where | Route |
|------|-------|-------|-------|
| HDRI lighting, image-based lighting | Grey, sourceless light and empty reflections | The whole scene | `scene.environment` from an `.hdr` |
| Key light | No form | From one side of the subject, motivated | One directional or area light |
| Fill, rim (edge) light | Black shadow side, subject merging into background | Opposite the key; behind the subject | Environment as fill, one back light |
| Soft box, area light, light strip | Small harsh highlights on glossy things | Products, cars | `RectAreaLight`, emissive panels in the environment |
| Sun elevation, golden hour, overcast, blue hour | Unplaceable time of day | The whole scene | Mood presets in `lighting.md` |
| Colour temperature (kelvin), white balance | Everything one colour | Sun warm, shadow cool; lamps warm, sky cool | `lightColor(kelvin, whiteBalance)` |
| Physical sky, atmospheric scattering | Flat blue background | The sky | `Sky`, `SkyMesh`, or an HDRI |
| IES profile | Lamps that glow evenly in all directions | Spotlights, downlights, street lamps | A cookie texture on a spot light |
| Emissive | Lamps and screens that are not bright | The lamp surface itself, with a real light beside it | `emissiveIntensity` above 1 |
| Exposure, tone mapping | Burnt whites, grey or neon colour | The renderer | Neutral, AgX or ACES |

## 4. Grounding and bounce

| Term | Fixes | Where | Route |
|------|-------|-------|-------|
| Shadow maps, soft shadows | Objects that do not belong to the scene | From the key light, fitted to the shot | `castShadow`, fitted shadow camera |
| Contact shadows | Floating | Under every object, tight to the contact | `createContactShadows`, drei `ContactShadows` |
| Ambient occlusion | Corners and gaps as bright as open surfaces | Creases, under furniture, between stacked items | GTAO (WebGPU), baked AO map |
| Global illumination, bounce light | Black shadows, no colour spill | Interiors; under canopies; next to bright coloured walls | Baked lightmaps, probe grid, SSGI, *offline* path tracing |
| Light baking | Dozens of live lamps | Static scenes, interiors, tunnels | Lightmaps from Blender |
| Light probes | Moving objects ignoring local light | Rooms | `LightProbeGridWebGL` |
| Path tracing | Every lighting shortcut at once | Stills and film frames | *Offline*: Cycles, `three-gpu-pathtracer` |
| Cascaded shadow maps | Blurry shadows in big outdoor scenes | Open worlds, streets | `SunLight`, `CSM` |

## 5. Surfaces

| Term | Fixes | Where | Route |
|------|-------|-------|-------|
| PBR materials | Plastic everything | All surfaces | `MeshStandardMaterial` |
| Albedo / base colour within range | Chalk whites, hole blacks | All non-metals | sRGB 50 to 240 |
| Roughness map, roughness variation | Uniform sheen | All surfaces, strongest on floors, metal, plastic | A roughness texture |
| Normal map, bump, micro-detail | Smooth "clay" | Pores, weave, grain, cast texture | `normalMap`, `bumpMap` |
| Displacement, parallax | Flat brick, cobbles, bark | Close ground and walls | `displacementMap` on dense mesh |
| Fresnel | Surfaces equally reflective at every angle | Automatic in PBR; check floors and water at grazing angles | Built in |
| Clearcoat | Car paint and lacquer that look like plastic | Car bodies, varnished wood, wet stone | `MeshPhysicalMaterial.clearcoat` |
| Metallic flake, orange peel | Flat car paint | Under and on the clearcoat | Fine normal noise on base and coat |
| Anisotropy | Round highlights on brushed metal | Brushed steel, hair, pan bottoms | `anisotropy` |
| Sheen | Cloth that looks like card | Velvet, wool, dusty surfaces | `sheen` |
| Transmission, refraction, IOR | Glass that looks like grey plastic | Glass, liquids, gems | `transmission`, `ior`, `thickness` |
| Dispersion | Dull gems | Diamond, crystal edges | `dispersion` |
| Iridescence, thin film | Flat soap bubbles and oil | Bubbles, oil, beetle shells | `iridescence` |
| Subsurface scattering | Waxy skin, dead leaves, plaster marble | Ears, fingers, petals, leaves, wax, milk | Back-light term; *offline* true SSS |
| Screen-space reflections, planar reflection | Wet floors and mirrors showing nothing | Polished floors, puddles, mirrors | `SSRNode` (WebGPU), `Reflector` |
| Texel density | Sharp object on blurry floor | Whole scene, evenly | Texture size by real size |
| Tri-planar mapping | Stretched textures on rocks and terrain | Meshes without good UVs | Shader projection |
| Decals | Clean repeated surfaces | Stains, tyre marks, labels, cracks, road markings | Flat transparent quads, `DecalGeometry` |

## 6. Wear

| Term | Fixes | Where |
|------|-------|-------|
| Edge wear | Factory-new objects | Convex edges and corners that get knocked |
| Weathering | Buildings with no age | Streaks under sills, dark splash zone at the base, bleached tops |
| Dust | Sterile surfaces | Upward faces, protected corners, screens |
| Fingerprints, smudges | Perfect glass and gloss | Where hands go: handles, screens, switches |
| Scratches | Unused metal and plastic | Along the direction of use |
| Rust, patina, oxidation | Eternal metal | Edges, joints, where water sits. Rust is not metallic |
| Moss, lichen | Dry clean stone | Shaded, damp, north-facing, in joints |
| Stains, drips, leaks | Spotless floors and walls | Under machines, around drains, below bolts |
| Skid marks, scuffs | Roads nobody drove on | Braking zones, turning areas, doorways |
| Chipped paint | Paint as a perfect film | Edges, impact points, revealing primer then metal |
| Placement jitter, asymmetry | Grid-perfect rows | Every repeated object |
| Clutter | Showroom emptiness | Believable, purposeful, sparse |

## 7. Nature and organic

| Term | Fixes | Where |
|------|-------|-------|
| Instancing, scattering | Three trees and ten grass blades | Grass, leaves, stones, blossoms: tens of thousands |
| Alpha-cut foliage, leaf cards | Solid blob canopies | Branches and leaves |
| Wind simulation | Frozen plants | Sway rising with height, gusts that travel |
| Strand-based hair | Solid shell hair | Fur and hair, *offline* or card-based in real time |
| Fur direction (groom) map | Teddy-bear fur sticking straight out | Combed from nose to tail, along limbs |
| Hair clumping | Evenly fuzzy fur | Locks, especially long or wet fur |
| Pigment (melanin) hair colour | Flat-coloured hair | Darker roots, lighter tips, variation between strands |
| Muscle and fat simulation | Sack-shaped animals | Shoulders, haunches, neck |
| Corneal refraction, eye wetness | Painted, dead eyes | A clear bulge over the iris, a wet line at the lid |
| Skin micro-detail | Smooth mannequin skin | Pores, fine wrinkles, uneven colour |

## 8. Water

| Term | Fixes | Where |
|------|-------|-------|
| Planar reflection | Water that reflects nothing | Lakes, pools, puddles |
| Animated normals | Glass-still water | Two or three ripple layers, stronger near disturbances |
| Fresnel on water | Uniform blue | Mirror at shallow angle, see-through looking down |
| Depth absorption | Same colour at every depth | Turquoise shallows to navy deeps |
| Refraction | Bottom looking pasted on | Clear shallow water |
| Caustics | Dead pool floors | Light patterns on the bottom, on walls beside water |
| Gerstner waves, FFT ocean | Flat sea | Open water, anything floating |
| Foam | Clean wave crests and shores | Where waves fold and where water is shallow |
| Wet surfaces | Dry ground after rain | Darker base colour, much lower roughness, puddles in low spots |

## 9. Atmosphere

| Term | Fixes | Where |
|------|-------|-------|
| Aerial perspective, distance haze | Far objects as crisp as near ones | Everything beyond about 100 m |
| Height fog | Evenly foggy air | Valleys, mornings, over water |
| Volumetric fog | Empty air around lights | Night streets, forests, dusty halls |
| Volumetric light, god rays | Invisible sunbeams | Through windows, canopy, cloud gaps |
| Volumetric smoke, particles | Card-like smoke | Eruptions, exhaust, chimneys, dust clouds |
| Dust motes | Dead indoor air | In sunbeams |
| Clouds | Empty sky | The sky, and their shadows on the ground |
| Rain, snow, mist | Weatherless worlds | With wet surfaces to match |

## 10. Camera and lens

| Term | Fixes | Where |
|------|-------|-------|
| Focal length in mm | Wide-angle game look | 35 general, 85 product, 24 interior |
| Eye-level camera | Drone view of everything | 1.5 to 1.7 m |
| Level camera, two-point perspective | Falling buildings | Architecture |
| Depth of field, aperture (f-stop) | Everything equally sharp | Close-ups and products only |
| Bokeh | Flat blur | Out-of-focus lights |
| Motion blur, shutter angle | Strobing fast motion | Wheels, fast pans, action |
| Rack focus | Static attention | From one subject to another |
| Camera shake, handheld | Sliding-on-rails camera | Subtle, millimetres |
| Dolly, crane, tracking shot | Aimless orbiting | One motivated move per shot |

## 11. Finish

| Term | Fixes | Cap |
|------|-------|-----|
| Colour grading, LUT | No mood, mismatched colours | LUT mix 50% |
| Tone curve, contrast | Flat image | 1.10 |
| Bloom | Lamps that do not glow | Strength 0.2, bright sources only |
| Film grain | Sterile digital look, banding | 2% |
| Vignette | Attention leaking to corners | 0.25 |
| Lens flare, anamorphic streak | A sun with no lens in front of it | Only with the source in frame |
| Chromatic aberration | (Nothing. It is a tell) | Off |
| Temporal anti-aliasing | Crawling edges | Needs settled frames |

## 12. Motion

| Term | Fixes |
|------|-------|
| Easing, ease in and out | Robotic starts and stops |
| Overshoot and settle | Weightless stops |
| Secondary motion, follow-through | Rigid bodies: antennas, cloth, suspension |
| Inverse kinematics, foot planting | Sliding feet, hands missing what they hold |
| Physics simulation | Hand-animated falls and collisions |
| Cloth and hair simulation | Stiff clothing and hair |
| Idle motion | Frozen scenes |

## 13. Speed

Frustum culling, occlusion culling, draw call batching, instancing, level of detail, billboard impostors, light baking, object pooling, mesh quantisation, texture compression (KTX2), trim sheets, tree shaking, procedural generation. Each is explained in `performance.md` section 4.

## 14. A prompt that uses them

For briefing an AI that builds a scene in code:

```
Build [scene] in three.js r[version], one page, 1 unit = 1 metre.
Reference photo attached: match its lens, camera height and sun direction.
Use the attached models and textures. Where none exist, say so and use procedural stand-ins.

Target: [phone / laptop / desktop], hold [30 / 60] fps.

Work in this order and show me a screenshot after each step:
1. Real dimensions and bevelled edges on [list the objects].
2. Camera: [35] mm at [1.6] m, level. Lock it.
3. Neutral tone mapping, sRGB output.
4. One sun at [30] degrees from [the left], sky or HDRI as the only fill. Soft shadows fitted to the shot. No ambient light.
5. Grey materials only. Fix the light until this looks good.
6. Contact shadows under [objects]. Ambient occlusion in [creases].
7. PBR materials: [surface] is [named real finish], with roughness variation.
8. [Clearcoat / glass / wet floor] on [where].
9. Wear: [edge wear on ..., stains under ..., tyre marks at ...]. Nothing perfectly aligned.
10. Haze at [10] km visibility, colour matched to the horizon. Extend the ground to the horizon.
11. Only now: gentle contrast, vignette under 0.25, grain under 2%. No chromatic aberration.

After each step, compare with the reference in greyscale first, list three things that still look fake as physical facts, and fix the largest one.
Stop after four rounds and tell me what still looks fake and why.
```

## 15. How to build eight often-requested techniques

Short, real-time routes in three.js. Each one names its parameters so they can be tuned against the reference.

**Noise displacement (terrain).** A `PlaneGeometry` with at least 256 x 256 segments, denser near the camera. For each vertex, `height = sum over 5 to 6 octaves of noise(x * f, z * f) * a`, with frequency doubling and amplitude halving per octave. Start at one feature per 200 to 500 m and 40 to 120 m amplitude for hills. Call `computeVertexNormals()`. Blend materials by height and by slope (`normal.y`).

**Ridged noise (mountains, a volcano).** Replace `noise` with `1 - abs(noise * 2 - 1)` and square it. Ridges become sharp and valleys wide. For a volcano, multiply by a cone profile and subtract a crater near the centre.

**Fractal branching (trees, roots, lightning).**

```js
const randomPerpendicular = (d) => new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).cross(d).normalize();
function branch(start, dir, length, radius, depth, out) {
  const end = start.clone().addScaledVector(dir, length);
  out.push({ start, end, r0: radius, r1: radius * 0.7 });        // one tapered cylinder
  if (depth === 0) return;
  const n = 2 + (Math.random() < 0.35 ? 1 : 0);                   // 2 or 3 children
  for (let i = 0; i < n; i++) {
    const d = dir.clone().applyAxisAngle(randomPerpendicular(dir), 0.35 + Math.random() * 0.45)  // 20 to 45 degrees
                 .lerp(new THREE.Vector3(0, 1, 0), 0.15).normalize();                            // reach for light
    branch(end, d, length * (0.65 + Math.random() * 0.15), radius * 0.68, depth - 1, out);
  }
}
```

Five to seven levels. Merge the cylinders into one geometry, and put instanced leaf cards on the last two levels.

**Instanced particles (dirt off tyres, sparks, petals).** One `InstancedMesh` of a small quad or chip, a fixed pool of a few hundred to a few thousand. Per particle keep position, velocity, life, spin. Each frame: add gravity, move, shrink and fade with life, write the matrix, and respawn dead ones at the emitter with a velocity cone aligned to the wheel's tangent. Colour them from the ground material under the emitter.

**Skid marks and other decals.** A flat quad a few millimetres above the surface with a transparent texture, `depthWrite: false`, `polygonOffset: true`. For continuous skids, append a quad strip behind each tyre while it slips (width of the tyre, opacity from slip amount), and fade old segments. Dark, slightly smoother than the road, never pure black.

**Edge wear.** Without baked curvature: a second, lighter or metallic material revealed by a mask that is high where `noise` is high **and** near edges. In three.js the cheap route is to model the bevel as its own narrow strip of geometry with a "worn" material, or to paint the mask on a canvas along the UV borders. With a modelling tool: bake a curvature map and use it as the mask.

**Volumetric smoke.** Fifty to three hundred soft sprites from the source. Each rises, drifts with wind, rotates, grows three to six times in size and fades over 3 to 8 seconds. Texture: soft noise blob with alpha. Tint with the sun colour on the lit side and the sky colour in shadow; darker and denser near the source. Sort back to front, `depthWrite: false`. Fire or lava below: add an orange emissive tint that falls off with height.

**Caustics.** See `materials.md` section 11.

## 16. Reading a reference video

When the user shares a reel, a clip or an image of the result they want:

1. Get what can be got: caption, spoken words, on-screen text. Say plainly if the frames themselves were not seen.
2. Write down each named technique and the visible fault it fixed.
3. Sort them onto the ladder. Anything from rungs 1 to 6 comes before anything from 7 to 11, whatever order the video used.
4. Mark each one: possible in this medium, possible only with supplied assets, or offline only.
5. Note what the video does not say: how many rounds it took, which assets were pre-made, whether frames were rendered offline. Such clips usually show the best take.
6. Turn the list into a staged brief (section 14), one technique per round, each with a place.

## More techniques by need

| Need | Names to ask for |
|---|---|
| Natural scatter and growth | Poisson-disk sampling, L-systems, boids for flocks |
| Surface depth without geometry | parallax occlusion mapping, triplanar mapping |
| Creatures and soft parts | skeletal animation, spring bones, thin-skin translucency |
| Effects with timing | anticipation then impact, flipbook simulation, curl noise, decals left behind, camera shake, light from the effect itself |
| Cities | stepped massing, curtain wall, roof water tanks, light trails, aerial perspective |

## Named effects worth asking for one at a time

Add one, screenshot, keep it only if the frame improves.

| Name | Use it for |
|---|---|
| anisotropic reflections | brushed metal, hair, satin, vinyl records |
| greebling and displacement | flat hulls, facades, rock and soil that read as plain boxes |
| Voronoi fracture | breaking glass, stone, concrete |
| per-object motion blur | fast parts while the background stays sharp |
| volumetric light shafts, HDR bloom | only where there is dust or a source brighter than the scene |
