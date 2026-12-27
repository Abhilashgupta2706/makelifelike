# Scene recipes

Contents: 1 Product on a surface · 2 Window-lit tabletop · 3 Car or vehicle · 4 Interior room · 5 Building exterior · 6 Warehouse or industrial hall · 7 Landscape · 8 Street or game level · 9 Garden, pond and nature close-up · 10 Night scene · 11 Character or animal · 12 Recipe template

Each recipe is the ladder with the choices already made. Lens values are full-frame millimetres (see the table in `camera-atmosphere-grade.md`).

## 1. Product on a surface

- **Reference:** one studio photo of a similar product from the brand you admire.
- **Shape:** real dimensions. Fillet every edge (0.25 to 0.5 mm on moulded plastic). Enough segments that curved reflections are smooth.
- **Camera:** 85 mm, slightly above for tabletop, or at product mid-height for hero. Whole product sharp; only the background may fall soft.
- **Light:** studio environment (`envStudio` or a studio HDRI), no sun. Add one `RectAreaLight` strip for a long highlight along the main curve and a rim from behind. Rotate the environment until the reflections describe the form.
- **Ground:** seamless backdrop (a floor that curves up into the wall), soft contact shadow, optional faint reflection at roughness 0.2 to 0.4.
- **Materials:** name the real finish first (bead-blasted aluminium, soft-touch plastic, glazed ceramic), then set values. Plastics rougher than instinct says. Clearcoat for lacquer.
- **Imperfection:** almost none. Roughness variation and micro-bevels only. Marketing images are retouched.
- **Tone mapper:** Neutral. **Grade:** nearly nothing.
- **Tier note:** a single product can afford `MeshPhysicalMaterial` and a 2k environment even on phones. Render on demand.

## 2. Window-lit tabletop

A mug and a laptop on a desk, food on a table, any still life in daylight. A studio set-up with a sun added.

- **Camera:** 50 to 85 mm, 20 to 40 degrees above the table, 0.8 to 1.5 m away. Slight depth of field: `dof: { focus: distance to the hero, aperture: 0.0006 }`.
- **Light:** `envStudio` at 0.3 to 0.5 as fill and reflections. One `DirectionalLight` as the window sun, from the side or three-quarters behind, elevation 25 to 40 degrees, intensity about 3, about 4900 K. A simple window-frame mesh outside the view, so bar shadows cross the table.
- **Shadow fit:** shadow camera 2 to 3 m across, 2048 map. That gives about 1 mm texels.
- **Contact shadows at table scale:** `createContactShadows(renderer, scene, { size: 1.5, height: 0.25, y: tableTopY + 0.001, x, z, blur: 1.6 })`, with `userData.noContactShadow = true` on the table.
- **Materials:** wood with real plank widths and grain along the planks, varnish as low roughness with variation. Glazed ceramic with clearcoat. Anodised aluminium as metal with roughness about 0.4. See `materials.md` section 14.
- **Bevels:** 0.3 to 1 mm on the laptop, 2 to 3 mm on the table edge. A mug rim is a full round.
- **Signs of use:** a ring mark on the wood, a slightly rotated laptop, fingerprints on the lid in the roughness map only, a few crumbs or a pen.
- **Background:** a wall with soft light falloff and something out of focus. An empty void behind a table reads as a render.
- **Tone mapper:** Neutral.

## 3. Car or vehicle

- **Camera:** 50 to 85 mm at 0.5 to 0.9 m height, three-quarter front view.
- **Light:** the car is a curved mirror, so it shows whatever surrounds it. Give it long straight light shapes to bend: a ceiling grid, a row of windows, a horizon line. An empty environment gives a dead car.
- **Paint:** base layer with roughness about 0.45 and fine flake noise in the normal, `clearcoat: 1` with `clearcoatRoughness` 0.03, faint orange-peel normal on the clearcoat.
- **Glass:** reflective with a dark interior visible behind. Slight green tint in thickness.
- **Tyres:** rubber 0.023 base colour, roughness 0.85, tread and sidewall lettering in the normal map. Tyres are flattened slightly where they meet the road.
- **Grounding:** a dark, tight contact shadow under each tyre and a broad soft one under the body. A car that looks like it floats almost always lacks the tight shadow.
- **Lamps:** emissive lens with a real light behind it, bloom only on the lamp.
- **In motion:** wheels rotate at travel speed, body pitches under braking, motion blur on wheels and road.

## 4. Interior room

- **Camera:** 18 to 28 mm at 1.1 to 1.3 m, level. Stand in a corner or doorway.
- **Light strategy** (pick from `lighting.md` section 6): baked lightmaps for the best result, or a light probe grid, or window area lights with the environment reduced to 0.1 to 0.3.
- **Sun patch:** one directional light through the window, a visible bright patch on the floor, and a weak warm bounce light where it lands.
- **Exposure:** for the room. Windows go bright.
- **Details that sell it:** skirting boards, door frames with depth, switch plates, curtain folds, a rug slightly askew, books not aligned, cables, a lamp that is on.
- **Materials:** wall paint roughness 0.85 with faint roller texture, floor with real plank or tile size and varied roughness, fabric with sheen.
- **Occlusion:** strong in corners, under furniture and at the ceiling line. Baked is best.
- **Tone mapper:** Neutral for daylight, AgX for lamp-lit evening.

## 5. Building exterior

- **Camera:** 24 to 35 mm at eye height, level, from across the street. Two-point perspective.
- **Light:** afternoon or golden hour, sun raking across the main facade at 30 to 60 degrees to it so recesses cast shadows.
- **Facade depth:** windows recessed 10 to 20 cm, sills, frames, joints between panels, a plinth. A flat textured box is the commonest failure.
- **Glass:** mirrors the sky, darker toward the viewer's own direction. Vary a few windows: blinds half down, one lit.
- **Context:** pavement with kerb, road, a tree, a neighbouring building, street furniture. Buildings do not stand on infinite planes.
- **Weathering:** streaks under sills, darker base where rain splashes, lighter dust on ledges.
- **Entourage:** cars and people at correct scale, sparse, same quality as the building or left out.
- **Atmosphere:** haze by visibility, sky with some cloud.
- **No depth of field.**

## 6. Warehouse or industrial hall

- **Camera:** 24 to 35 mm at 1.6 m for a human view, or 35 mm from a mezzanine for overview.
- **Light:** rows of overhead fittings, each an emissive strip. Real-time: one soft directional light from above for shadows plus a `RectAreaLight` per bay, or bake. Daylight from roof lights or dock doors as a cool counterpoint to warm or neutral lamps.
- **Floor:** sealed concrete, roughness 0.3 to 0.6 with strong variation, expansion joints, painted lane lines with wear, tyre marks in turning areas, scuffs at rack feet. The floor is half the frame: spend effort here.
- **Racking:** real sizes (upright frames about 1.1 m deep, beams at 1.5 to 2 m levels), instanced. Pallets not perfectly aligned, one bay empty, a few different load heights and wrap finishes.
- **Depth:** haze is real indoors too, as dust. Use a mild fog so the far end of the hall softens.
- **Signs and labels:** aisle markers, floor numbers, hazard stripes. Text makes scale readable.
- **For digital twins,** keep this look at instancing scale: see `realtime-web.md` section 12.

## 7. Landscape

- **Camera:** 24 to 35 mm, low enough to include a detailed foreground.
- **Terrain:** displaced mesh, denser near the camera. Ridged noise for mountains (sharp ridges, gullies), soft fractal noise for hills. Cliffs as separate meshes, since a height map cannot make a vertical wall.
- **Ground material:** blend rock, soil, grass and snow by height and slope: snow on high flat ground, bare rock on steep faces, wet dark stones at the waterline. At least three scales of noise.
- **Vegetation:** instanced grass near the camera, tree variants with alpha-cut branch cards, density by noise.
- **Light:** golden hour from the side or behind, so grass and leaves glow with back light.
- **Atmosphere is part of the lighting here:** far ridges paler and bluer, mist in valleys, warm haze toward the sun.
- **Water:** see section 9 and `materials.md` section 11.
- **Sky:** clouds, because a plain blue sky is a third of the frame with nothing in it.

## 8. Street or game level

- **The brief matters most.** Specific, lived detail beats generic polish: the right number plates, shop-sign lettering, wiring overhead, local vehicles, wear patterns. Collect these from someone who knows the place and treat them as facts.
- **Camera:** 28 to 35 mm for third-person, 50 mm for cinematic. A game camera can be wider; say so as a deliberate choice.
- **Build in domains,** one owner each: hero vehicle or character, cockpit or first-person view, buildings, road and vegetation, shops and props, traffic, people and animals. See `team-and-judges.md`.
- **Typical judge findings on AI-built streets:** hands that do not reach the handlebars, animals with smooth clay bodies, flat 2D people inside vehicles, blinds and signs attached to nothing. Check attachment and contact for every prop.
- **Light:** one mood for the whole level. Shadows fitted near the camera with cascades.
- **Performance:** instancing, level of detail, impostors for the skyline, baked light for static lamps. See `performance.md`.
- **Two modes:** a play mode that holds frame rate on the target phone, and a cinema mode for recording (`camera-atmosphere-grade.md` section 8).

## 9. Garden, pond and nature close-up

Build in this order: ground with real relief and layered materials; built pieces part by part; branching plants and instanced foliage; wear and moss where water sits; contact darkening; water that refracts, reflects and throws caustics; light through thin leaves and petals; one wind for everything; light shafts and bounced colour; then depth of field and a gentle grade. Plant detail: `elements/plant-types.md`.

Camera 50 to 85 mm, low. Back light through leaves and petals.

## 10. Night scene

- Motivated sources only, each visible. Warm and cool mixed.
- AgX tone mapping, exposure set so lamp-lit surfaces are mid-tone and a third of the frame is near black.
- Wet ground, mist around lamps, bloom on the sources only.
- Windows lit unevenly: different colours, some dark, some with curtains.
- Stars and moon only if the exposure would really show them. A sky full of stars over a brightly lit street is false.

## 11. Character or animal

Faces and fur are the hardest subjects. In real-time web work, keep characters small or stylised by agreement, or use scanned assets. For hero shots, use an offline renderer (`other-tools.md`).

Order of fixes for an animal, each naming where it applies:

1. Adaptive tessellation: more polygons where the shape curves, so flat edges turn round.
2. Muscle and fat masses under the skin, so it stands like the real animal.
3. Strand-based hair: every hair is its own strand.
4. Fur direction map: combed from nose to tail, following the body.
5. Hair clumping: loose strands gathered into locks.
6. Pigment-based hair colour: darker at the root, lighter at the tip.
7. Corneal refraction: a clear curved surface over the eye with a sharp highlight.
8. Detailed environment geometry around it.
9. Depth of field from a long lens: sharp animal, soft forest.
10. Path tracing: bounce light and soft shadow in the fur.

## 12. Recipe template

For a subject not listed, fill this in before building:

```
Subject and real dimensions:
Reference photo (lens, height, time, weather):
Camera: __ mm at __ m, level? depth of field?
Key light: what is it in the world, direction, colour
Fill: sky / HDRI / bounce / baked
Grounding: contact shadow / AO / baked
Three materials that fill most of the frame, each named as a real finish:
Where wear goes (three places):
Depth layers: near / mid / far, visibility in km
Tone mapper and grade:
Tier and frame budget:
What will still look fake, and why:
```
