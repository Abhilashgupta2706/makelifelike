# Lighting

Contents: 1 What light must do · 2 Mood presets with numbers · 3 Sun and sky · 4 HDRI · 5 Exposure and white balance · 6 Interiors · 7 Night and artificial light · 8 Studio and product light · 9 Real-world light values · 10 Checks

Light and grounding are the first-ranked realism cues. Get this file right before touching materials.

## 1. What light must do

1. **Show form.** One dominant direction, so surfaces facing the light, facing away and in between have three different values. Flat fill from every side removes form.
2. **Ground objects.** A cast shadow that touches its caster, and a darker contact line where things meet.
3. **Agree with itself.** Shadow direction, highlight position, sky brightness and reflections all point at the same source.
4. **Have a colour story.** Daylight: warm sun, cool shadow, because shadows are lit by blue sky only. Night interior: warm lamps, cool window. One warm and one cool tone is enough.

Rule of thumb for the motivated key: you should be able to say where the light comes from in the world (the sun, that window, this lamp). If you cannot, remove the light.

## 2. Mood presets with numbers

Use one row as a bundle. Do not mix values between rows.

| Mood | Sun elevation | Sun colour | White balance | Sun : sky on a sun-facing surface | Shadow character | Visibility |
|------|---------------|-----------|---------------|------|------------------|------------|
| Clear noon | 50 to 70 deg | 5600 K | 5600 K | about 6 : 1 | Short, crisp, blue-tinted | 30 km and more |
| Afternoon | 25 to 35 deg | 4900 K | 5400 K | about 6 : 1 on walls, 3 : 1 on ground | Medium length, gives the best form | 20 km |
| Golden hour | 4 to 10 deg | 3000 to 3300 K | 5000 K | about 4 : 1 on walls, under 1 : 1 on ground | Very long, soft-edged, warm against blue | 10 to 20 km |
| Overcast | No visible disc | 6500 to 6800 K | 6500 K | Close to 0 : 1 (sky only). The kit keeps a faint key, 0.15 at 45 degrees, for a hint of direction | Almost none: contact shadows and AO do all the work | 5 to 15 km |
| Blue hour | 4 to 6 deg below horizon | Sky 9000 to 11000 K, lamps 2800 K | 5500 K | None | Lamps make the only shadows | 10 km |
| Night interior | None | Lamps 2700 to 3000 K | 3500 K | Key : fill about 4 : 1 | Pools of light, dark corners | Not applicable |

`kit.MOODS` carries the first five as `sun` (key intensity), `skyE` (sky light on flat ground, same units) and `exposure`. The units are normalised so exposure stays near 1; a real camera would change exposure by many stops between noon and night instead.

Why afternoon is the safest default: a 25 to 35 degree sun lights walls and ground at once, gives readable shadows, and avoids both the top-down harshness of noon and the extreme range of sunset.

Overcast is the hardest to make look real, because nothing but ambient occlusion and material quality carries the image. Do not choose it for procedural scenes.

## 3. Sun and sky

- **One directional light is the sun.** Position it along the same direction used by the sky or found in the HDRI.
- **Sky as light:** generate an environment from the sky with `PMREMGenerator.fromScene`. Hide the sun disc in that copy (`showSunDisc` uniform in r18x), otherwise the environment contains a second sun and metals show two highlights.
- **Analytic skies are too blue and of arbitrary brightness.** The Preetham model in `Sky` outputs values that differ several-fold between settings and goes black with the sun below the horizon. The kit measures the sky, scales it to `skyE`, desaturates the lighting copy (default 0.45) and dims the visible sky by the same factor so background and lighting agree.
- **Auto white balance:** `addSun(scene, { balanceWith: env })` picks the sun colour so that sun plus sky on sunlit ground adds up to the mood's intended cast. Sunlit surfaces go neutral or warm, and shadows go cool by themselves.
- **Sun size:** the sun is about half a degree wide, so shadows are sharp at contact and soften with distance. On hazy days the edge softens more.
- **Clouds** break up large flat skies and give reflections something to show. r188 `Sky` has `cloudCoverage`, `cloudDensity`, `cloudScale`.

## 4. HDRI

A photographed 360 degree image is the fastest route to real light, because it carries real sky colour, real bounce and real reflections.

- Source: Poly Haven (CC0). Use an **unclipped** HDRI, meaning the sun's true brightness is recorded, or shadows will be weak.
- 1k or 2k is enough for lighting. Use 4k or more only when it is also the visible background.
- **If the HDRI has a visible sun,** choose one:
  - HDRI only, no directional light. Correct colour, but image-based light gives no sharp real-time shadow.
  - HDRI for fill plus **one** DirectionalLight aimed from the HDRI's sun. Find the sun's direction in the image, rotate with `scene.environmentRotation.y` until highlights and shadow agree, and lower `environmentIntensity` so the sun is not counted twice.
- Rotate the HDRI to put its brightest window or sky area where you want the key. It is the cheapest lighting change there is.
- Match the background to the lighting. A studio HDRI behind a street scene reads as fake at once.

## 5. Exposure and white balance

**Grey card method.** Put a plane with base colour 0.18 linear (`setRGB(0.18, 0.18, 0.18)`, roughness 1) in the key light, facing the camera. Adjust `toneMappingExposure` until it reads about sRGB 105 to 130 (0.41 to 0.51) in a normal daylight frame, lower on purpose for night. Remove the card. Now materials with correct base colours will land at correct brightness.

Without a card, read `kit.frameStats(renderer)`:

| Number | Daylight target | Meaning when off |
|--------|-----------------|------------------|
| `mean` | 0.35 to 0.55 | Above: overexposed or too much fill. Below: underexposed |
| `clippedPct` | Under 1% | Highlights burnt: lower exposure, never brighten materials |
| `crushedPct` | Under 2% | Shadows blocked: add sky fill or bounce, do not add ambient light |
| `p95 - p05` | 0.3 to 0.6 | Under 0.25 is flat (too much fill, AgX with no grade). Over 0.7 is harsh |

White balance is the colour that renders as neutral. Light warmer than the white balance looks orange, cooler looks blue. Set the white balance once per shot (`lightColor(kelvin, whiteBalance)` in the kit) and express every lamp relative to it.

Target sun to sky contrast depends on the mood: about 3 : 1 or more on the ground at midday and in the afternoon, and naturally below 1 : 1 on the ground at golden hour, when walls facing the sun carry the contrast instead.

## 6. Interiors

The classic failure: `scene.environment` at full strength inside a closed room. It ignores walls, so every surface is lit evenly from all directions and the room glows like a showroom render.

Ways out, best first:

1. **Bake.** Light the room in Blender (Cycles), bake lightmaps to a second UV set, load as `lightMap`. Highest quality, static. Community experience on the three.js forum is blunt: the best-looking architectural scenes are mostly baked, and the browser is a viewer.
2. **Light probe grid.** `LightProbeGridWebGL` (r186 and later) bakes position-dependent diffuse light in the browser: `const grid = new LightProbeGridWebGL(width, height, depth)`, position it over the room, `scene.add(grid)`, then `grid.bake(renderer, scene)`. One bounce of soft indirect light that respects walls.
3. **Window lights.** Lower `environmentIntensity` to about 0.1 to 0.3 for reflections only. Put a `RectAreaLight` in each window opening, sized to the window, coloured as sky (on WebGLRenderer call `RectAreaLightUniformsLib.init()` once first). Add one shadow-casting `DirectionalLight` through the window for the sun patch on the floor.
4. **Fake bounce.** Where the sun patch lands, add a weak, wide point light in the floor's colour. This is the single most convincing cheap trick indoors.
5. **Path trace** stills with `three-gpu-pathtracer` when the view is fixed.

Interior specifics: camera 18 to 28 mm, held level so verticals stay vertical. Exposure set for the room, letting windows go bright. Lamps warm (2700 K), daylight cool. Ambient occlusion matters most in corners, under furniture and at ceiling lines.

## 7. Night and artificial light

- Every light needs a visible source: a lamp shade, a tube, a screen. Light from nowhere is a tell.
- Give the source mesh an emissive material with a value above 1 so that bloom finds it. Emissive surfaces light nothing in real time: pair each with a real light.
- Use inverse-square falloff (the default: `decay = 2`). Set `distance` to 0 or to a generous cutoff.
- Mixed colour temperature is what makes night images work: sodium or warm LED street light, cool moon or sky fill, coloured signs.
- Keep real darkness. Night scenes fail when fill is raised until everything is visible. Let a third of the frame fall near black, with detail still present.
- Wet ground doubles every light. Set water film and puddles to roughness 0.05 to 0.2 and drop damp road by 0.3 to 0.5, with strong variation, and night streets come alive.
- Tone mapper: AgX handles bright coloured light better than Neutral.

## 8. Studio and product light

- Environment of soft boxes: `RoomEnvironment`, or a studio HDRI. Glossy objects are defined almost entirely by what they reflect, so shape the reflections, not the object.
- Three roles: a **key** that describes the main surface, a **fill** that opens the shadow side (the environment), a **rim** from behind that separates the outline from the background.
- Long thin highlights along curved surfaces come from long thin lights. Use `RectAreaLight` strips or `Lightformer` planes.
- A ground that catches a soft contact shadow, or a subtle reflection with roughness 0.2 to 0.4.
- Tone mapper: Neutral, so brand colours stay true.
- Change one light at a time and capture.

**Window-lit tabletop** (a mug on a desk, food, a still life): this is a studio set-up with a sun added. Use `envStudio` at 0.3 to 0.5 for fill and reflections, plus one `DirectionalLight` as the window sun: elevation 25 to 40 degrees, from the side or three-quarters behind, intensity about 3, colour about 4900 K. Fit its shadow camera to the table (2 to 3 m across). For the look of a window, block the sun with a simple frame mesh outside the view so mullion shadows fall across the table. Recipe in `scene-recipes.md` section 2.

## 9. Real-world light values

For ratios and for physically based engines. Source: physicallybased.info, read December 2026.

| Source | Value | Colour temperature |
|--------|-------|--------------------|
| Sun | 128,000 lux | 5778 K |
| Clear sky (without the sun) | 10,000 to 25,000 lux (less at low sun) [t] | 10,000 K |
| Moon | 0.32 lux | 4100 K |
| Household bulb | 800 lumens | 2700 K |
| Fluorescent tube | 3,000 lumens | 2700 K and up |
| Car headlight | 3,000 lumens | 5000 K |
| Candle | 13 lumens | 1850 K |
| Phone or monitor screen | 200 cd/m2 | 6500 K |

In three.js, a point light's `intensity` is in candela and `power` is in lumens (`power = 4 * pi * intensity`). An 800 lumen bulb is about 64 candela. If you use true values for lamps, use true values everywhere and drop exposure accordingly, or mix nothing. The simpler practice for web scenes is the normalised units of section 2 with correct **ratios**.

## 10. Checks

- Squint or convert to greyscale (`capture.py --gray`). Does the subject still read? Light is right when the grey image works.
- Can you point to the light source for every highlight and every shadow?
- Is there a shadow under every object, darker at the contact line?
- Is there at least one near-black and one near-white area, both small?
- Is the shadow colour different from the light colour (cool against warm, or the reverse)?
