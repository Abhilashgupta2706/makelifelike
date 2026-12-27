# Water

Shared facts: IOR 1.333 [m]; reflects about 2% looking straight down, nearly 100% at grazing angles [m]; it has no diffuse colour of its own, only reflection plus light coming out from below. Never metalness 1.

## Open sea
Fake when: regular corrugation, waves as big as hills, one blue, mirror horizon.
Must: (1) many wave sizes summed, direction spread around the wind, crests sharper than troughs; (2) Fresnel: dark looking down, sky-coloured far off; (3) sun glitter as a broken path under the sun, not one blob; (4) far waves merge into roughness and haze; (5) foam only above about 7 m/s wind, on some crests, in streaks.
Numbers: wavelength L ≈ 1.56 T² m, speed ≈ 1.56 T m/s, deep water [m]. Breeze sea: height 0.3 to 1 m, lengths 1 to 30 m. Rough: 2 to 4 m, lengths to 100 m. Height stays well under 1/7 of length [m].
Touches: hulls and piles get a waterline, wet band, wake, broken reflection; spray at bows.
Web: `createOcean` in `assets/realism-elements.js` (displaced near mesh, normal detail, Fresnel sky reflection, glitter); avoid a second flat plane poking through troughs. Offline: Blender Ocean modifier with foam map. Prompt: "choppy sea, sun glitter path, scattered whitecaps, hazy horizon".
Check: from eye height, you can tell the scale from the waves; horizon is level and soft.

## Still water and puddles
Must: near-perfect reflection, vertically inverted and aligned to the object; faint ripples stretch reflections downward; visible bottom when looking down; dark wet rim round a puddle; leaves or dust floating.
Numbers: roughness 0.0 to 0.05.
Web: Reflector or planar reflection; small normal ripple. Check: reflection lines up with the object's base.
Prompt: "still puddle mirroring the scene, faint ripples, dark wet rim, floating leaves".

## Shore and surf
Must: clear shallow shows the bottom, deepening to blue-green (red absorbed first [m]); foam line with lacy edges that advances and retreats; dark wet sand with sheen behind it; waves bend to meet the shore parallel.
Check: there is no hard straight line where water meets land.
Prompt: "clear shallows over sand, lacy foam edge, dark glossy wet sand".

## River
Must: flow direction visible; smooth in deep parts, ripples and white water at rocks and shallows; bow ripple upstream and eddy behind each obstacle; silt tint (brown, green); banks wet and undercut.
Web: flow-map normals. Check: pattern moves around obstacles, not through them.
Prompt: "flowing river, smooth deep channel, white water at rocks, silt tint, wet banks".

## Waterfall and spray
Fake when: white curtain at constant speed, no mist.
Must: clear sheet at the lip breaking into white strands and droplets as it accelerates; mist cloud at the base; wet dark rock; rainbow only with the sun behind the viewer (42° [m]).
Check: speed increases downward.
Prompt: "waterfall breaking into white strands, mist at the base, dark wet rock".

## Underwater
Fake when: clear blue-tinted air.
Must: colour loses red within a few metres [m]; visibility short, everything fades to water colour; caustics on upward faces, fading with depth; light shafts; floating particles; from below, a bright circle of sky (about 97° [m]) and mirror outside it.
Check: a red object at depth looks brown-dark.
Prompt: "underwater, blue-green haze, caustics, light shafts, drifting particles, muted reds".

## Ice
Must: cloudy and clear patches, trapped bubbles, cracks inside the volume, frosted rough top against glossy melt; IOR 1.31 [m]; refraction and a little subsurface light.
Check: you can see depth into it, not only a surface.
Prompt: "cloudy ice with trapped bubbles and internal cracks, frosted top, glossy melt".
