# Materials, surfaces and assets

Contents: 1 Get real assets first · 2 The PBR rules · 3 Measured base colours · 4 Index of refraction · 5 Roughness guide · 6 MeshPhysicalMaterial features · 7 Imperfection and wear · 8 Texture scale and tiling · 9 Geometry that holds up · 10 Glass and liquids · 11 Water · 12 Foliage · 13 Skin, eyes, hair and fur · 14 Procedural fallbacks

## 1. Get real assets first

Research on perceived realism finds that texture and material fidelity matter more than polygon count. A scanned brick texture on a flat wall beats a modelled wall with a flat colour.

| Need | Source | Licence | Notes |
|------|--------|---------|-------|
| HDRI skies and studios | polyhaven.com/hdris | CC0 | Unclipped, so the sun has real power |
| Scanned PBR texture sets | polyhaven.com/textures, ambientcg.com | CC0 | Colour, roughness, normal, AO, displacement |
| Scanned models | polyhaven.com/models | CC0 | Props, plants, rocks, furniture |
| Reference material values | physicallybased.info | CC0 data | Colours, IOR, light values |
| Models from the user's photos | Photogrammetry or a multi-view reconstruction model | Theirs | See `other-tools.md` |

Always check the licence on the asset's own page, and never use branded or character models without rights. Ask the user before downloading files into their project or running package tools there. If the network blocks downloads, ask the user to add the files, and until then use the procedural fallback and say that the ceiling is lower.

Optimise before shipping: `gltf-transform optimize in.glb out.glb --texture-compress ktx2 --compress meshopt` (see `performance.md`).

## 2. The PBR rules

Physically based materials describe a surface with a few measurable properties, so it looks right under any light. The metal/roughness model (glTF, three.js, Unreal, Unity, Blender Principled) has four rules:

1. **Base colour is paint, not light.** No baked shadows or highlights in the colour map. Most non-metals sit between about sRGB 50 and 240 (linear 0.03 to 0.87; the range is Adobe's PBR guidance). Real things are lighter than memory says. The few genuinely darker materials (charcoal 0.02, tyre rubber 0.023, fresh asphalt 0.04) are in the table below: use the measured value when the material really is one of them, and never go darker than charcoal or brighter than fresh snow (0.85).
2. **Metalness is a switch.** 0 for everything that is not bare metal, 1 for bare metal. In-between values belong only inside a map, at the pixel-wide border between rust or dirt and clean metal. Painted, powder-coated, rusty or thickly dusty metal is 0. Anodised aluminium (laptops, phones) still reflects as metal: metalness 1, roughness 0.3 to 0.5, base colour tinted by the dye.
3. **For metals, base colour is the reflection colour** and is bright: sRGB 180 to 255. A dark "metal" with metalness 1 is not a real material.
4. **Roughness tells the story.** It is the most creative map and the main difference between new plastic and a used object. See sections 5 and 7.

Non-metals all reflect about 4% head-on (that is IOR 1.5) rising to 100% at grazing angles. This Fresnel rise is built into the shader. Do not add a rim light to fake it.

## 3. Measured base colours

Linear RGB, from physicallybased.info (read December 2026). In three.js use `material.color.setRGB(r, g, b)`, which takes linear values, not a hex code.

**Non-metals (metalness 0)**

| Material | R | G | B | | Material | R | G | B |
|----------|---|---|---|-|----------|---|---|---|
| Charcoal | 0.020 | 0.020 | 0.020 | | Sand | 0.440 | 0.386 | 0.231 |
| Tyre rubber | 0.023 | 0.023 | 0.023 | | Concrete | 0.510 | 0.510 | 0.510 |
| Blackboard | 0.039 | 0.039 | 0.039 | | Terracotta | 0.555 | 0.212 | 0.110 |
| Fresh asphalt | 0.043 | 0.041 | 0.040 | | Porcelain | 0.745 | 0.745 | 0.723 |
| Grass | 0.105 | 0.133 | 0.041 | | Bone | 0.793 | 0.793 | 0.664 |
| Car paint (dark) | 0.100 | 0.100 | 0.100 | | Office paper | 0.794 | 0.834 | 0.884 |
| Chocolate | 0.162 | 0.091 | 0.060 | | Marble | 0.830 | 0.791 | 0.753 |
| Rust | 0.181 | 0.057 | 0.017 | | Snow | 0.850 | 0.850 | 0.850 |
| Grey card | 0.180 | 0.180 | 0.180 | | Whiteboard | 0.869 | 0.867 | 0.771 |
| Clay | 0.256 | 0.118 | 0.091 | | Brick | 0.262 | 0.095 | 0.061 |
| Cardboard | 0.351 | 0.208 | 0.110 | | | | | |

Concrete varies widely with age and mix: weathered slabs are often nearer 0.25 to 0.35.

**Metals (metalness 1)**

| Metal | R | G | B | | Metal | R | G | B |
|-------|---|---|---|-|-------|---|---|---|
| Silver | 0.991 | 0.985 | 0.974 | | Nickel | 0.697 | 0.641 | 0.563 |
| Gold | 1.000 | 0.773 | 0.307 | | Stainless steel | 0.669 | 0.639 | 0.598 |
| Copper | 0.932 | 0.623 | 0.522 | | Chromium | 0.654 | 0.685 | 0.701 |
| Brass | 0.910 | 0.778 | 0.423 | | Iron | 0.530 | 0.513 | 0.494 |
| Zinc (galvanised) | 0.808 | 0.844 | 0.865 | | Tungsten | 0.537 | 0.536 | 0.519 |
| Platinum | 0.765 | 0.730 | 0.676 | | Cobalt | 0.699 | 0.704 | 0.671 |

Aluminium was not in the data read for this skill. From general knowledge it is close to silver but slightly darker and neutral, about 0.91 in all channels. That value is a reasonable start; compare with a reference photo.

## 4. Index of refraction

Set `ior` on `MeshPhysicalMaterial`. Source as above.

| Material | IOR | | Material | IOR |
|----------|-----|-|----------|-----|
| Air, soap bubble | 1.000 | | Most plastics, resins, default | 1.500 |
| Ice, snow | 1.310 | | Quartz | 1.540 |
| Water | 1.333 | | Pearl | 1.680 |
| Milk, cream | 1.348 | | Sapphire | 1.768 |
| Ethanol, spirits | 1.36 | | Diamond | 2.417 |
| Cooking oil | 1.470 | | Window glass (general knowledge) | about 1.52 |

## 5. Roughness guide

Starting points, to be compared against the reference photo. These come from practice, not from a measured table.

| Surface | Roughness | Surface | Roughness |
|---------|-----------|---------|-----------|
| Mirror, chrome, still water | 0.0 to 0.05 | Painted wall, matte | 0.8 to 0.9 |
| Polished car paint (clearcoat layer) | 0.03 to 0.1 | Raw concrete, plaster | 0.8 to 0.95 |
| Glass, glazed ceramic | 0.02 to 0.1 | Unfinished wood | 0.65 to 0.85 |
| Glossy plastic | 0.15 to 0.3 | Varnished wood | 0.15 to 0.35 |
| Brushed metal | 0.3 to 0.5, anisotropic | Cardboard, paper | 0.8 to 0.95 |
| Satin plastic, phone back | 0.35 to 0.55 | Fabric | 0.85 to 1.0, with sheen |
| Semi-gloss paint, powder coat | 0.4 to 0.6 | Rubber, tyre | 0.8 to 0.95 |
| Skin | 0.35 to 0.6 | Wet anything | Drop by 0.3 to 0.5 |

Most beginners and most AI output set plastics too glossy. When in doubt, raise roughness, then add variation.

## 6. MeshPhysicalMaterial features

Each costs shader time. Use the one the material needs.

| Feature | Properties | Use for |
|---------|------------|---------|
| Clearcoat | `clearcoat` 0 to 1, `clearcoatRoughness`, `clearcoatNormalMap` | Car paint, lacquered wood, carbon fibre, wet surfaces. A slightly rough base under a sharp top layer |
| Sheen | `sheen`, `sheenColor`, `sheenRoughness` | Velvet, wool, cotton, dusty surfaces: the soft bright edge at grazing angles |
| Transmission | `transmission` 0 to 1, `thickness` in metres, `ior`, `attenuationColor`, `attenuationDistance` | Glass, liquids, clear plastic. Expensive: one extra scene render |
| Dispersion | `dispersion` | Diamond, crystal, thick glass edges. Sparingly |
| Iridescence | `iridescence`, `iridescenceIOR`, thickness range | Soap film, oil on water, beetle shells, coated lenses |
| Anisotropy | `anisotropy`, `anisotropyRotation` | Brushed metal, hair, the underside of pans: stretched highlights |
| Specular | `specularIntensity`, `specularColor` | Lowering reflection on very porous non-metals. Rarely needed |

Car paint, as an example of stacking: base colour layer with roughness 0.45 and a fine noise normal for metallic flake, plus `clearcoat: 1`, `clearcoatRoughness: 0.03` and a very faint large-scale clearcoat normal for "orange peel".

## 7. Imperfection and wear

Perfect surfaces are a top-ranked giveaway. But product photography is also retouched toward an ideal, so the aim is just enough imperfection, visible at full size and invisible at thumbnail size.

Add wear where physics puts it, and say where in words:

| Kind | Where it goes | How |
|------|---------------|-----|
| Roughness variation | Everywhere, always | A roughness map with three scales of noise. Smudges are smoother or rougher than their surroundings, not darker |
| Fingerprints, smears | Glass, screens, glossy plastic, handles | Roughness map only, low contrast |
| Edge wear | Convex edges and corners that get knocked: drum rims, pallet corners, door edges | Mask from curvature or a baked "edge" map. Paint reveals primer or bare metal (metalness 1 only in the chips) |
| Dust | Upward-facing surfaces and protected corners | Blend to a pale, rough layer by world-space normal Y |
| Dirt and stains | Base of walls, under openings, around drains, below bolts | Vertical streaks under anything that sheds water, ground splash to about 30 cm |
| Scratches | Along the direction of use | Fine, directional, in the normal and roughness maps |
| Placement jitter | Every repeated object | Rotate by 1 to 3 degrees, shift by millimetres, vary scale by 2 to 5%, vary tint slightly |
| Missing and broken items | Stacks, rows, tiles | One box missing from the stack, one leaning pallet |
| Gravity | Cables, cloth, straps, leaves | Cables sag, cloth folds, nothing soft is perfectly straight |

Wear needs separate masks at separate scales. One noise texture driving everything reads as "procedural".

## 8. Texture scale and tiling

- **Texel density:** aim for an even amount of texture per metre across the scene. About 5 to 10 px per cm near the camera, less far away. A sharp crate on a blurry floor breaks the frame.
- **Real size:** bricks are about 215 by 65 mm, a floor tile 300 or 600 mm, wood planks 100 to 200 mm wide. Set `texture.repeat` from the object's real size.
- **Hide tiling:** give the roughness map a different, non-integer repeat from the colour map (each map has its own transform since r151), add large-scale variation through vertex colours (`kit.applyMacroVariation`), and cover the worst repeats with decals.
- **Direction:** wood grain along the board, brushing along the long axis. The wrong direction is spotted at once.
- `texture.anisotropy = 8` on anything seen at a shallow angle, floors above all.
- Pack maps to save memory: occlusion, roughness, metalness in the R, G, B channels of one image (glTF does this).
- Normal maps: three.js and glTF use the OpenGL convention (green up). A DirectX normal map makes bumps look like dents: flip with `normalScale.y = -1`.

## 9. Geometry that holds up

- **Bevel every edge.** A mathematically sharp edge has no width to catch a highlight, and that thin highlight line is how eyes read "solid object". Use `RoundedBoxGeometry`, or bevel in the modelling tool: about 0.25 to 0.5 mm on small moulded plastic, 2 to 5 mm on furniture and crates, 10 to 20 mm on concrete.
- **Thickness.** Walls, glass, sheet metal, paper and leaves all have an edge. Single planes look like stage flats.
- **Recesses and joints.** Windows sit in from the wall face. Panels have gaps. Slabs have expansion joints. Tiles have grout. Add skirting boards, flashing, fasteners, brackets.
- **Enough segments on curves.** Faceted silhouettes on cylinders and spheres are a classic sign. 48 to 64 segments near the camera.
- **Silhouette over surface.** At distance only the outline reads. Spend triangles on the outline and normal maps on the interior.
- **Displacement** for close ground, rock, brick: real geometry from a height map. Costly, so restrict it to near the camera. Parallax or bump elsewhere.
- **Scale check.** One known dimension verified in the scene: a door is about 2.0 by 0.9 m, a standard pallet 1.2 by 0.8 by 0.144 m, a 200 litre drum 0.88 m tall and 0.58 m across, a kerb 15 cm.

## 10. Glass and liquids

- Give glass real thickness (two surfaces) and `MeshPhysicalMaterial` with `transmission: 1`, `ior: 1.5`, `roughness` 0 to 0.05, `thickness` set in metres.
- Windows seen from outside in daylight are mostly **mirrors of the sky** with a dark interior behind. Cheap and convincing: a non-transmissive dark material with low roughness, plus a simple dim room behind for parallax.
- Tinted glass and liquids: `attenuationColor` and `attenuationDistance`, so thick parts are darker.
- Glass needs something to reflect and something behind it. In an empty scene it disappears.
- Transparent objects do not write depth well: keep them few, set `renderOrder`, and exclude them from contact shadows and AO pre-passes.

## 11. Water

Seven separate problems; use only the ones the shot needs.

| Cue | What it is | When needed |
|-----|------------|-------------|
| Reflection with Fresnel | Mirror at shallow angles, see-through looking down | Always |
| Animated normals | Two or three scrolling ripple layers at different scales | Always |
| Depth colour (absorption) | Red is absorbed first, so shallow is turquoise and deep is navy | Shores, pools, clear water |
| Refraction | What is under the surface is bent | Clear shallow water |
| Caustics | Dancing light on the bottom | Pools, shallow clear water |
| Wave geometry | Gerstner waves: sharp crests, wide troughs. Sum six to eight | Open sea, anything floating |
| Foam | Where waves compress and where water is shallow | Shores, wakes |

three.js ships `Water` (WebGL: planar reflection plus scrolling normals) and `WaterMesh` / `Water2Mesh` (WebGPU). They are flat: fine for ponds, pools and distant sea. The WebGL `Water2` was removed in r188.

**Caustics, cheaply:** project an animated caustic texture onto the pool floor (a tiling caustic image scrolled at two scales and multiplied, added to the floor's emissive or used as a light cookie on a spot light). Strength falls with depth. True caustics need path tracing. The surface of still water is roughness 0, and it is the horizon line and sky reflection that sell it.

## 12. Foliage

- **Leaf cards with alpha test,** not transparency: `alphaTest: 0.5`, `side: DoubleSide`, `alphaToCoverage: true` with MSAA. Transparent leaves sort wrongly and flicker.
- **Fix the normals.** Point leaf normals outward from the centre of the crown so the tree shades as one soft volume. This is the biggest single improvement.
- **Light through leaves.** Thin leaves glow when backlit. Add a back-light term, a little yellower than the leaf.
- **Instancing:** three to five tree variants, each an `InstancedMesh`, random rotation and scale, slight tint per instance.
- **Placement:** jittered grid thinned by low-frequency noise gives clearings and thickets. None on paths or steep slopes.
- **Wind:** bend in the vertex shader, stronger with height, phase offset by world position so gusts travel. Apply the same motion to the shadow pass.
- **Grass:** a few tufts, tens of thousands of instances, darker at the root, colour variation in patches.
- Trees darker inside the crown (baked occlusion), not screen-space AO, which is noisy on leaves.

## 13. Skin, eyes, hair and fur

Faces and animals are the hardest subjects, because people are expert at reading them. In real-time web work, prefer scanned or sculpted assets, keep characters small in frame, or use an offline renderer.

| Technique | What it fixes | Where |
|-----------|---------------|-------|
| Subsurface scattering | Waxy, plaster-like skin. Light enters, scatters red, exits | Ears, nose, fingers, thin leaves, wax, marble, milk |
| Fine normal detail | Smooth "clay" skin | Pores on the face, folds at joints |
| Varied roughness | Even plastic sheen | Oilier on forehead and nose, drier on cheeks |
| Corneal bulge with refraction | Dead, painted eyes | A clear curved layer over the iris, with one sharp highlight |
| Wet line and tear duct | Eyes that look glued on | The moist edge where eyelid meets eye |
| Strand hair, clumping, direction map | Helmet hair, teddy-bear fur | Strands gathered into locks, combed along the body's flow, darker at the root |
| Anatomy underneath | A sack shape | Muscle and fat masses that explain the surface |
| Hands and feet contact | Hovering limbs | Fingers wrap what they hold, feet press into the ground |

## 14. Procedural fallbacks

When no scanned textures are available, `kit.makeSurfaceMaterial` builds colour, roughness and bump from three scales of noise.

| Look | Options |
|------|---------|
| Concrete slab | `{ color: 0x8c8a84, roughness: 0.8, roughnessVar: 0.3, colorVar: 0.2, grain: 0.5, speckle: 0.6 }` plus `applyMacroVariation` |
| Painted wall | `{ color: 0xb9b4a6, roughness: 0.85, roughnessVar: 0.2, colorVar: 0.12 }` |
| Raw wood | `{ color: 0x9a7b55, roughness: 0.74, colorVar: 0.3, grain: 0.9, stretch: 6 }` |
| Painted metal | `{ color: 0x1f4f86, roughness: 0.42, roughnessVar: 0.4 }` (metal: false) |
| Bare steel | `{ color: 0xaab0b4, roughness: 0.38, roughnessVar: 0.35, stretch: 4, metal: true }` |
| Cardboard | `{ color: 0xa88458, roughness: 0.86, roughnessVar: 0.12, stretch: 3 }` |
| Rubber | `{ color: 0x1c1c1c, roughness: 0.85, roughnessVar: 0.15 }` |
| Glazed ceramic | No kit call: `MeshPhysicalMaterial({ color, roughness: 0.55, clearcoat: 1, clearcoatRoughness: 0.06 })`, with a faint bump for glaze ripple |
| Anodised aluminium | `{ color: 0xb8bcc0, roughness: 0.4, roughnessVar: 0.15, colorVar: 0.04, grain: 0.15, stretch: 8, speckle: 0.2, metal: true }` |
| Planked wood | Draw the planks on a canvas (plank width 100 to 200 mm, random length offsets, a dark 1 to 2 mm gap line, a tone shift per plank), then lay `makeSurfaceMaps` grain over it with `stretch: 6` |

Limits: no real structure (no wood knots, no brick courses, no fabric weave), so this reads as "good render", not "photo". For structure, draw it on a canvas (planks, bricks, tiles) and feed the same drawing to colour, roughness and bump.
