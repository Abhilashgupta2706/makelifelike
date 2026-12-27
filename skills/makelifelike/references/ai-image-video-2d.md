# AI image and video prompts, 2D scenes and compositing

Contents: 1 What carries over from 3D · 2 Photo-real image prompts · 3 Video prompts · 4 Words that help and words that do not · 5 2D scenes that feel real · 6 Compositing into a photo · 7 Honesty rules

## 1. What carries over from 3D

The realism cues are the same in every medium. Only the controls change: in code you set a light, in a prompt you describe it.

| Cue | In a 3D scene | In a prompt | In a 2D scene |
|-----|---------------|-------------|---------------|
| One motivated light | A single key light | "late afternoon sun from the left through a window" | One shadow direction for every element |
| Grounding | Contact shadows, AO | "resting on", "casting a soft shadow on the table" | A dark contact line plus a soft cast shadow |
| Material truth | PBR values | Name the real finish: "brushed aluminium", "worn oak" | Texture and highlight shape per surface |
| Imperfection | Wear maps, jitter | "scuffed", "dusty", "slightly crooked", "fingerprints" | Irregular edges, noise, variation |
| Atmosphere | Fog by visibility | "light haze", "dust in the air" | Far layers lighter, bluer, lower contrast |
| Camera | Lens, height, depth of field | "85 mm, f/2.8, eye level" | Consistent horizon and perspective |
| Grade | Tone map, grain | A film stock or a named look | Shared colour cast, grain over everything |

## 2. Photo-real image prompts

Write the prompt as a photographer's shot note, in this order:

```
[Subject, specific] doing [action / state], in [place, specific],
[time of day and weather], lit by [named source and direction],
shot on [lens mm] at [aperture], [camera height / angle], [framing],
[two or three material or imperfection details],
[film stock or photographic style], [aspect ratio].
```

Example:

> A stack of taped cardboard boxes on a scuffed wooden pallet in a concrete loading yard, late afternoon, low sun from the left casting long soft shadows, 35 mm lens at f/5.6, eye level, three-quarter view, tyre marks and an oil stain on the slab, slight dust in the air, documentary photograph on Kodak Portra 400, 3:2.

Rules:

- **Be specific about one light.** "Golden hour side light" does more than "cinematic lighting".
- **Name real things.** A specific lens, a specific film stock, a specific finish. Models learned from captions of real photographs.
- **Ask for imperfection.** Dust, wear, asymmetry, clutter, a slightly off-level horizon. Default output is too clean, too centred and too symmetric.
- **One subject, one action.** Crowded prompts average out.
- **Say what kind of photograph.** Documentary, product catalogue, editorial, architectural, phone snapshot. Each has its own look. "Phone photo" is often the most believable. These genre words set a look; they do not make a generated image a record of anything real (see section 7).
- **Avoid the AI tells:** skin with no pores, wet-looking plastic sheen, everything in focus or everything blurred, glowing rim light on all edges, teal-and-orange grade, symmetrical faces, garbled text, extra fingers. Ask against them directly: "natural skin texture", "no retouching", "flat natural colour".
- **Iterate like the ladder.** Get composition and light right first, then materials, then small detail. Change one thing per round and compare with a reference photo.
- For real brand products, real people and exact layouts, generation is the wrong tool: use photography, 3D, or image-to-image from a real photo with the user's rights.

## 3. Video prompts

Everything in section 2, plus time. A widely used five-part structure:

```
[Cinematography: shot size, camera movement, lens] +
[Subject] + [Action, one per shot] +
[Context: place, time, weather] +
[Style and ambience: light, colour, mood, sound]
```

- **One shot, one action, one camera move.** Cut between shots; do not ask one generation to do three things.
- **Camera movement words:** static, slow push in (dolly in), pull back, tracking shot alongside, pan, tilt, crane up, orbit, handheld. Add pace: "slow", "steady".
- **Shot size:** extreme close-up, close-up, medium, wide, establishing.
- **Angle:** eye level, low angle, high angle, top-down, over the shoulder.
- **Lens behaviour:** shallow depth of field, rack focus from A to B, anamorphic, long lens compression.
- **Physical plausibility:** describe weight and cause. "The heavy door swings slowly and thuds shut" beats "the door closes".
- **Continuity** across shots: reuse a reference image for the character and place, repeat the same wardrobe and light description word for word, and keep the same lens.
- **Sound,** where the tool generates it: name ambient sound and any line of speech separately.
- **Length:** short clips hold together better. Build sequences from several.
- **Check for tells before using a clip:** objects that melt or merge, hands, text, feet sliding, shadows that do not follow the light, background people who change.

## 4. Words that help and words that do not

| Helps | Why |
|-------|-----|
| "35 mm", "85 mm f/1.8", "eye level" | Ties to real photographic conventions |
| "overcast", "window light from camera left", "sodium street lamp" | A real, single, motivated source |
| "Kodak Portra 400", "35 mm film grain", "phone photo" | A real capture medium with known colour and grain |
| "scuffed", "chipped paint", "dust on the sill", "fingerprints" | Imperfection |
| "documentary style", "catalogue photograph", "architectural photograph" | A real photographic genre with known conventions |

| Does little or harm | Why |
|---------------------|-----|
| "hyperrealistic", "ultra realistic", "8k", "masterpiece", "best quality" | Quality tags, not descriptions. They push toward an over-rendered CG look |
| "cinematic lighting" alone | Unspecific. Names no source |
| "perfect", "flawless", "stunning" | Asks for the too-clean look that reads as fake |
| "Unreal Engine", "octane render", "3D render" | Literally asks for a render look |
| Long comma lists of styles | They average into mush |

The same list is a vocabulary for briefing an AI that writes 3D code: `vocabulary.md`.

## 5. 2D scenes that feel real

For illustration-style web scenes, 2D games, hero graphics, CSS and canvas work. A 2D scene cannot be a photograph, but it can obey light.

- **One light direction** for everything: highlights on the same side, shadows on the opposite side, at the same angle and length.
- **Two shadows per object:** a tight dark contact shadow directly under it and a larger, softer, lighter cast shadow offset away from the light. In CSS, stack two or three `box-shadow` or `drop-shadow` layers instead of one. Shadows are never pure black: tint them with the scene's shadow colour (cool in daylight).
- **Value structure first.** Design it in greyscale. Three clear groups: light, mid, dark.
- **Atmospheric perspective.** Each layer further back is lighter, lower in contrast, less saturated and shifted toward the sky colour. Blur far layers slightly.
- **Parallax.** Layers move at different speeds with scroll or pointer. Near layers move most.
- **Depth of field.** Slight blur on the nearest and farthest layers, sharp subject.
- **Texture and grain.** A faint noise layer over the whole composition ties elements together and removes the flat vector look. Paper or canvas texture for illustration.
- **Edges.** Not every edge equally sharp. Soften edges in shadow and at distance.
- **Colour temperature.** Warm light with cool shadow, or the reverse. Bounce a little ground colour onto undersides.
- **Light interacts:** glow from a lamp falls on nearby surfaces, a window casts a patch, reflections appear in glossy floors (a flipped, faded, blurred copy).
- **2D games:** normal-mapped sprites with dynamic lights, baked ambient occlusion in the tiles, a light-and-shadow pass, and a final colour grade.
- **"Glass" panels in UI:** background blur, a faint light edge on the side facing the light, a soft shadow, and slight noise.
- **Motion:** ease in and out, overshoot and settle, slight delay between related elements. Honour `prefers-reduced-motion`.

## 6. Compositing into a photo

Putting a rendered or cut-out element into a real photograph. The element must match the plate in seven ways:

1. **Perspective and horizon:** same camera height and lens. Find the plate's horizon line and vanishing points.
2. **Light direction and softness:** read it from shadows in the plate.
3. **Light colour:** sample a neutral object in the plate, in light and in shadow.
4. **Black and white levels:** the element's darkest dark no darker than the plate's at that distance. Its brightest highlight no brighter.
5. **Shadows cast onto the plate:** contact shadow plus cast shadow, same softness and colour as existing ones.
6. **Sharpness, grain and lens character:** blur the element to the plate's sharpness, add matching grain last, over everything. Match any lens distortion.
7. **Edges and interaction:** slight light wrap from the background around the element's edges, reflections of the plate in glossy parts, the plate's haze over distant elements.

For 3D into a photo: light the 3D with an HDRI captured at the location if one exists, render a shadow-catcher ground, and match the virtual camera to the photo's lens.

## 7. Honesty rules

- Do not create images or video meant to pass as real records of events, real people's actions, documents, receipts or reviews.
- Do not use a real person's face or a brand's protected design without rights.
- Label generated and rendered images as generated wherever a viewer could take them for a record of something real: product and property listings, news, reviews, portfolios of "real" work, evidence. A photo-like image of a place, product or person that does not exist as shown should say so. Remind the user of this when the output is headed for such a use.
- Tell the user the ceiling of the chosen tool: generation gives photographic surfaces with weak control of exact layout, text, physics and continuity.
