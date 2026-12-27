# Camera, atmosphere, grade and motion

Contents: 1 Lens and position · 2 Composition · 3 Depth of field · 4 Atmosphere · 5 Volumetric light · 6 The grade and its caps · 7 Motion that feels real · 8 Capturing video ("cinema mode")

## 1. Lens and position

Decide the camera **before** lighting. Shadows, texture detail and effects all depend on it.

three.js `fov` is the **vertical** angle. For a full-frame camera (24 mm sensor height): `fov = 2 * atan(12 / focalLength)`.

| Lens | Vertical fov | Use for |
|------|-------------|---------|
| 18 mm | 67.4 deg | Small interiors. Keep the camera level |
| 24 mm | 53.1 deg | Interiors, architecture exteriors, wide establishing shots |
| 28 mm | 46.4 deg | Interiors, street |
| 35 mm | 37.8 deg | General scenes, environments. A safe default |
| 50 mm | 27.0 deg | Natural perspective, vehicles, medium shots |
| 85 mm | 16.1 deg | Products, portraits, details |
| 100 to 135 mm | 13.7 to 10.2 deg | Small products, wildlife, compressed backgrounds |

The default 75 degree fov of most tutorials is about a 16 mm lens: the look of a game or an action camera.

Position:

- **Height:** 1.5 to 1.7 m for a standing person's view. 1.1 to 1.3 m seated or for interiors (shows more floor and furniture tops less). Low, 0.3 to 0.6 m, to make vehicles and large products heroic. Slightly above for tabletop objects.
- **Level the camera** for architecture so vertical lines stay vertical. Tilted verticals are the mark of an untrained photographer or a default orbit camera.
- **Step back and use a longer lens** instead of moving in with a wide one. Distortion is a tell.
- Near and far planes: as tight as the scene allows. A far-to-near ratio above about 50,000 causes flicker on close surfaces.

## 2. Composition

- Foreground, middle ground, background. Something in each gives depth: a blurred edge of an object near the lens, the subject, haze-softened distance.
- Leave the subject room. Rule of thirds is a fair default; centred symmetry for products and architecture.
- Light the subject brighter than its surroundings, or put it against the opposite value (dark against light).
- Do not show what you cannot make convincing. Crop out a weak background, shoot at dusk, use depth of field. Film sets are built only where the camera looks.

## 3. Depth of field

- Blur comes from a real lens: wide aperture, long lens, close subject. A wide shot of a building with strong blur reads as a **miniature**, because the eye knows only small things blur like that.
- **Off** for architecture and landscape. **Subtle** for products, with the whole subject sharp. Stronger for close-ups, portraits and wildlife.
- Focus on the hero detail (the nearer eye, the logo, the leading edge).
- Scene must be in metres, or blur amounts make no sense.
- WebGL: `BokehPass`, or `kit.createPost(..., { dof: { focus: metres, aperture: 0.0006 } })`. WebGPU: `dof(color, viewZ, focusDistance, focalLength, bokehScale)` from `DepthOfFieldNode`. In that node `focalLength` is not a lens length: it is the distance in world units over which things go fully out of focus.

## 4. Atmosphere

Air is not empty. Over distance, contrast drops, colours shift toward the sky colour and detail softens. Without this, far objects look pasted on and the horizon has a hard edge.

- **Fog density from visibility.** `FogExp2` fades with distance squared: `density = 2 / visibility in metres`. Clear day 20 to 30 km, haze 5 to 10 km, mist 1 to 2 km, fog 100 to 300 m. `kit.addHaze(scene, { visibilityKm, color })`.
- **Fog colour equals horizon colour.** Sample it from the sky near the horizon. A mismatch draws a line across the frame.
- **Give haze something to act on.** Depth layers: mid-distance objects, then far silhouettes. On an empty plane, haze shows nothing.
- **The world must not end.** Extend the ground to the horizon, or hide the edge behind terrain, walls or trees.
- Height fog (thicker near the ground) for mornings and valleys. Three.js has no built-in height fog on WebGL: fake it with layered transparent planes or a custom fog chunk; on WebGPU use a `fogNode` built from world height.
- Warm haze toward the sun, cooler away from it.

## 5. Volumetric light

Visible beams ("god rays") need three things at once: a strong directional source, something that breaks it into shafts (a window frame, leaves, clouds), and particles in the air (dust, mist, smoke).

- Use them where all three exist: forest mornings, dusty interiors, stage lighting. Not in a clean room at noon.
- Options: `GodraysNode` (WebGPU: ray-marched through the light's shadow map, so it needs a shadow-casting directional or point light and shadow-casting meshes), a ray-marched fog volume, or simple additive cones for stage lights.
- Smoke and dust clouds: many soft, camera-facing sprites with a noise texture, each rotating slowly, growing and fading over its life, tinted by the scene's light colour and darker on the side away from the sun. A single big sprite reads as a card.
- Keep them faint. Beams you notice first are too strong.
- Floating dust particles catching the light sell the effect better than brighter beams.

## 6. The grade and its caps

Grade last, after the ungraded frame already passes. A grade cannot rescue bad light, and heavy effects are the commonest way an otherwise good render gets branded as CG.

| Effect | Cap | Note |
|--------|-----|------|
| Exposure | Set by grey card | See `lighting.md` section 5 |
| Contrast | 0.95 to 1.10 | Add a little with AgX, none with ACES |
| Saturation | 0.85 to 1.10 | Real scenes are less saturated than expected. Never push all colours |
| White balance tint | Small | One cast per shot |
| Bloom | Strength up to 0.2, threshold above 1.0 linear | Only true light sources and sun glints should glow, never white walls |
| Vignette | Up to 0.25 (about a third of a stop) | Should not be seen, only felt |
| Film grain | Up to 2% | Also hides colour banding in skies |
| LUT | Mix up to 50% | Loaded with `LUTPass` or `lut3D`, applied in display space |
| Chromatic aberration | Off | Modern lenses barely show it. A strong one screams filter |
| Lens flare, lens dirt | Off unless a light source is in frame, then faint | |
| Sharpening | Minimal | Halos around edges are a digital tell |
| Ambient occlusion | Radius 0.3 to 0.5 m, never black | Dark outlines around everything are a tell |

The kit clamps to these unless `uncapped: true` is passed. Use that only when the user explicitly asks for a stronger effect and has seen the capped version first.

Order of grading thought: exposure, then white balance, then contrast, then saturation, then local effects.

## 7. Motion that feels real

Stills can pass and then fail the moment they move.

- **Weight.** Nothing starts or stops instantly. Ease in and out, with overshoot and settle on stops. Heavy things accelerate slowly.
- **Camera as a physical object.** Dolly, crane, handheld drift of a few millimetres. No instant direction changes. A tripod pan has a smooth start and end. Orbit controls: enable damping.
- **Secondary motion.** Suspension rocks after braking, antennas wobble, cloth and hair lag behind, leaves keep moving after the gust.
- **Contact.** Wheels turn at the speed they travel. Feet do not slide. Things that touch stay touching through the move.
- **Motion blur** in fast action, about half a frame of travel (a 180 degree shutter). It hides stepping and adds speed. WebGPU: `motionBlur` with a velocity pass.
- **Frame-rate independence.** Multiply by delta time (`Timer` in r183 and later). A scene that looks right at 60 fps can run double speed at 120.
- **Temporal stability.** Watch a slow move for crawling pixels on thin lines, shimmering highlights and noise that boils. Fix with mipmaps, anisotropy, temporal anti-aliasing and slightly rougher fine detail.
- **Wind and idle life.** Still scenes look frozen. A slight sway in foliage, drifting dust, a flickering lamp, moving cloud shadows.
- **Particles** (smoke, sparks, dust, rain): many small soft sprites with varied size, life and rotation, lit by the scene's light colour, fading in and out. Reuse a fixed pool instead of creating and destroying.

## 8. Capturing video ("cinema mode")

A recorded clip has no frame-rate limit, so render it better than the live scene:

1. Step the scene's clock by a fixed amount per frame (1/30 or 1/60 s) instead of real time.
2. Raise quality for the capture only: pixel ratio 2, shadow map 4096, more AO samples, several jittered sub-frames averaged per output frame for motion blur and anti-aliasing.
3. Save each frame (`canvas.toBlob`), then encode once with ffmpeg.
4. Path-traced frames for hero shots if the camera path is fixed.

Say clearly which is which when showing results: a clip rendered this way does not show what the live scene looks like on a phone.
