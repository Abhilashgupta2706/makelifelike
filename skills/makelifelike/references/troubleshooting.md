# Troubleshooting: symptom, cause, fix

Contents: 1 The whole image · 2 Light and shadow · 3 Materials · 4 Geometry and scale · 5 Camera and motion · 6 Post-processing · 7 Errors after a three.js upgrade · 8 "It still looks fake" checklist

## 1. The whole image

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| Washed out, milky, low contrast | Too much fill: ambient light plus environment; fog too dense near the camera; AgX with no grade; colour map not tagged sRGB | Remove ambient and hemisphere lights. Lower `environmentIntensity`. Check `tex.colorSpace`. Try Neutral tone mapping |
| Whites burnt to flat patches | No tone mapping, or exposure too high | Set a tone mapper. Lower `toneMappingExposure`. Never brighten materials instead |
| Too dark, crushed shadows | No environment light; intensities from a pre-r155 tutorial; data map tagged sRGB | Add `scene.environment`. Raise light intensity. Fix colour spaces |
| Colours neon or over-saturated | Pure hex colours (`0xff0000`); ACES pushing saturation; saturation raised in the grade | Use measured base colours. Neutral tone mapping. Saturation at or under 1.1 |
| Everything tinted blue | Sky fill dominates and nothing is white-balanced | `addSun({ balanceWith: env })`, or desaturate the sky light, or raise the sun |
| Everything tinted orange | Sunset HDRI | Correct lighting if intended. Otherwise a neutral HDRI |
| Looks like a game | Wide lens, camera too high, effects at game strength, uniform sharpness | 35 mm at eye height. Effects within caps |
| Looks like a miniature | Strong depth of field on a wide shot; scale wrong | Depth of field off. Check that 1 unit is 1 metre |
| Looks "too clean" | No roughness variation, perfect alignment, no wear | Ladder rung 9 |
| Looks over-processed, "filtered" | Bloom, vignette, grain, chromatic aberration stacked | Turn each off in turn. Keep only what you miss |
| Colours differ after adding post-processing | Tone mapping or sRGB conversion applied twice, or not at all | One `OutputPass` after HDR effects. No extra gamma pass |
| Background brighter or duller than the lit objects | Background and environment at different intensities | `scene.backgroundIntensity` to match `environmentIntensity` |

## 2. Light and shadow

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| Objects float | No contact shadow; shadow bias too high | Contact shadows. Lower `shadow.bias` and `normalBias` |
| No shadows at all | `renderer.shadowMap.enabled`, `light.castShadow`, `mesh.castShadow` or `receiveShadow` missing | Set all four. Traverse loaded models |
| Stripes or moire on lit surfaces | Shadow acne | Raise `shadow.normalBias` to about 1.5 texels in metres |
| Shadow detached from its object | Bias too high | Lower it |
| Blocky or very blurry shadows | Shadow camera covers too large an area | Fit it to the shot, raise `mapSize`, or use cascades |
| Shadows cut off at a straight line | Object outside the shadow camera box | Enlarge the box just enough, or use cascades |
| Two shadows, or two highlights on metal | HDRI sun plus a directional light at a different angle; sun disc in the environment | Align them. Hide the disc in the lighting copy |
| Shadows pitch black | No fill: missing environment | Add environment light. Do not add ambient light |
| Shadows barely visible | Too much fill; sun too weak against sky | At midday and afternoon, raise sun to sky contrast to about 3:1 or more on the ground. At golden hour low ground contrast is correct: look at sun-facing walls instead |
| Interior glows evenly, no dark corners | Environment map lighting through walls | Lower it. Use window area lights, a probe grid or baked light |
| Flat form, hard to read shapes | Light from the camera direction, or from everywhere | Move the key 30 to 60 degrees to the side |
| Light leaks at wall and floor joins | Thin single-sided walls; bias | Give walls thickness. Set `shadowSide` |
| Dark halos around objects | Ambient occlusion radius too large or intensity too high | Radius 0.3 to 0.5 m, lower intensity |
| Ambient occlusion disappeared after upgrading to r188 | Multi-bounce AO is weaker on bright surfaces | Raise the AO effect's scale |

## 3. Materials

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| Metal renders black | No environment map | Add `scene.environment`. Metals show only what they reflect |
| Everything looks like plastic | Uniform roughness; base colours too saturated; no micro-detail | Roughness map, measured colours, a fine normal or bump map |
| Looks like wet candy | Roughness too low on plastic and paint | Raise it to 0.4 to 0.6, then vary it |
| Looks like chalk | Roughness 1 everywhere, base colour too bright | Lower roughness on smoother materials. Base colour under sRGB 240 |
| Texture washed out | Colour map not tagged sRGB | `tex.colorSpace = THREE.SRGBColorSpace` |
| Shading harsh and wrong | Normal or roughness map tagged sRGB | Leave data maps untagged |
| Bumps look like dents | DirectX normal map | `material.normalScale.y = -1` |
| Visible texture repeats | One texture tiled at one scale | Different repeat per map, macro variation, decals |
| Sharp object on a blurry floor | Uneven texel density | Raise the floor's repeat or texture size |
| A mesh went black after enabling vertex colours | Material shared with a mesh that has no colour attribute | Clone the material for the mesh that uses vertex colours |
| Glass invisible or grey | Nothing to reflect or refract; no thickness | Environment map, objects behind it, real thickness |
| Transparent things sort wrongly or flicker | Blended transparency on overlapping surfaces | `alphaTest` for cut-outs. `renderOrder`. Fewer transparent layers |
| Leaves vanish at a distance | Mipmapped alpha falls below the cutoff | `alphaToCoverage` with MSAA |
| Emissive lamp lights nothing | Emissive is only a colour | Add a real light beside it |
| Materials changed look after an upgrade | r181 energy conservation, r187 PMREM, r188 AO and ambient specular | Re-check exposure and environment intensity |

## 4. Geometry and scale

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| Edges look cut from paper | No bevel | `RoundedBoxGeometry`, modelled fillets |
| Faceted cylinders and spheres | Too few segments | 48 to 64 near the camera |
| Flickering where surfaces overlap | Z-fighting: coplanar faces, or near/far too wide | Offset decals a few millimetres, `polygonOffset`, tighten near and far |
| Fog, shadows and blur behave strangely | Scene not in metres | Rescale so a door is 2 m |
| Hard line where the ground ends | Finite plane | Extend to the horizon, or hide the edge. Add haze |
| Objects sink into or hover above terrain | Placed by hand, not by the height function | Sample the terrain height at each position |
| Hands miss handles, feet float, props attached to nothing | No contact check | Verify every attachment point from the final camera |

## 5. Camera and motion

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| Stretched objects at frame edges | Lens too wide | 35 mm or longer; step back |
| Buildings lean | Camera tilted up | Level the camera, raise it or use a wider lens |
| Thin lines sparkle or crawl when moving | Specular and geometric aliasing | Mipmaps, anisotropy, slightly higher roughness, temporal AA, LOD |
| Jagged edges after adding post-processing | Composer target has no MSAA | `samples: 4` on the target, or SMAA after output |
| Animation speed varies between devices | Per-frame steps | Multiply by delta time |
| Camera feels robotic | Linear moves, instant stops | Easing, damping, slight overshoot |
| Feet or wheels slide | Animation speed not tied to travel | Drive rotation and stride from distance moved |

## 6. Post-processing

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| White walls glow | Bloom threshold under 1.0 | Threshold at or above 1.0 linear |
| Whole frame hazy | Bloom strength too high | 0.2 or less |
| Noisy shadows or AO | Too few samples, no denoise, full-resolution cost cut too far | More samples, denoise, or baked AO |
| Banding in skies and gradients | 8-bit output of a smooth gradient | A little grain (1 to 2%) |
| Screen-space reflections vanish at screen edges | They only know what is on screen | Fade them out, fall back to the environment map |
| Depth of field blurs the subject's edges | Focus distance or range wrong | Focus on the hero, widen the in-focus range |

## 7. Errors after a three.js upgrade

| Error or warning | Cause | Fix |
|------------------|-------|-----|
| Cannot find `GTAOPass`, `SSAOPass`, `SAOPass`, `SSRPass`, `TAARenderPass` | Removed in r188 | WebGPURenderer with `GTAONode` / `SSRNode` / `TRAANode`, or contact shadows and baked AO, or pin 0.187 |
| `GammaCorrectionShader` not found | Removed in r188 | `OutputPass` |
| `RGBELoader has been deprecated` | Renamed in r180 | `HDRLoader` |
| "PCFSoftShadowMap has been removed. Using PCFShadowMap instead." | Deprecated from r182, substituted automatically in r188 | `PCFShadowMap` |
| `PostProcessing has been renamed to RenderPipeline` | r183 | `THREE.RenderPipeline` |
| `LightProbe` has no effect | Deprecated in r188 | `scene.environment` or `LightProbeGridWebGL` |
| `Water2` not found | WebGL version removed in r188 | `Water`, or `WaterMesh` / `Water2Mesh` on WebGPU |
| `outputEncoding` / `sRGBEncoding` undefined | Renamed in r152 | `outputColorSpace`, `SRGBColorSpace` |
| `fromScene() called before the backend is initialized` | WebGPURenderer not initialised | `await renderer.init()` first |
| npm peer conflict with `postprocessing` | It requires three below 0.188 | Pin three 0.187, or use native passes |
| `Sky: "turbidity" has been deprecated` | r188 | Multiply `mieCoefficient` by turbidity / 2 |
| A lathe or custom mesh looks inside out and casts no shadow | Faces wound the wrong way (lathe profile drawn top to bottom) | Order lathe points bottom to top, or flip the index order |

## 8. "It still looks fake" checklist

Answer each with yes or no from a screenshot at final size. Any "no" is the next thing to fix, in this order.

1. Is there exactly one clear main light direction?
2. Does every object cast a shadow that touches it?
3. Is there a darker contact line where things meet the ground and each other?
4. Are shadows a different colour from the light, and not black?
5. Does the greyscale version still read clearly?
6. Is the camera at a height and lens a photographer would use?
7. Does every hard edge show a thin highlight somewhere?
8. Does at least one surface show roughness variation in its reflection?
9. Is anything pure white, pure black or fully saturated? (Should be no.)
10. Is any row of objects perfectly aligned or identical? (Should be no.)
11. Does the far distance fade toward the horizon colour, with no hard ground edge?
12. Can you name a post effect from the frame? (Should be no.)
13. Is there something specific and observed in it: a real sign, a stain with a cause, an object used the way people use it?

## Clear afternoon sky renders deep navy overhead
Pass `skyVisibleSaturation: 0.6, skyVisibleBoost: 1.35` to `envFromSky`.

## Contact shadow hangs over water at a quay or cliff edge
`createContactShadows` is square. Size and place it wholly on the solid ground.

## No reflection of a hull in `createOcean`
By default it reflects the sky and environment only. Pass `reflect: true` and call `ocean.renderReflection(renderer, scene, camera)` every frame before rendering (planar mirror, costs a second scene render).
