# Ground and landform

## Mountains
Fake when: noisy cones, same texture top to bottom, crisp and saturated at 20 km.
Must: (1) aerial haze: paler and bluer by distance; (2) erosion: ridges and branching gullies, scree fans below cliffs; (3) rock on steep faces, soil and trees on gentle ones; (4) treeline and snowline that follow height, sun aspect and gullies; (5) strata bands that line up.
Numbers: loose scree rests at 30 to 40° [m]; snow sheds off faces steeper than about 50°.
Web: ridged multifractal or real elevation data (DEM), material by slope and height, haze. Offline: eroded terrain tools (Gaea, World Machine). Prompt: "eroded ridgelines, scree, layered haze".
Check: in grey with haze, it still reads as kilometres away.

## Rocks and cliffs
Fake when: melted noise blobs, all one size.
Must: fracture planes and sharp or rounded edges by rock type; lichen and moss on shaded tops; darker damp base, half buried; many sizes, few big and many small.
Numbers: base colour about sRGB 70 to 150 [t]. Web: scanned rocks, instanced with rotation and scale variety; else displaced subdivided blocks with triplanar texture. Check: no rock sits on the ground like a dropped ball.
Prompt: "fractured rock with lichen, damp dark base, half buried, mixed sizes".

## Soil and mud
Must: clumps, pebbles, roots, litter; colour patches with moisture; mud darker and glossy with standing water in ruts; footprints and tracks with raised edges.
Check: close up there is relief that casts shadow.
Prompt: "clumpy wet soil, pebbles and litter, glossy ruts, raised footprints, raking light".

## Sand and desert
Must: wind ripples (spacing 5 to 20 cm) across the wind, gentle windward and steep slip face on dunes (about 33° [m]); crisp ridge lines; fine grain glints; drifts against objects.
Dune shot: one dune owns the frame, its crest a long S-curve that runs from near to far and thins to nothing at both ends; the slip face is one smooth shaded plane with a sharp top edge and a soft fan at the foot, never a separate flat patch. Put the sun to one side so one face is lit and one shaded, even at noon. Ripples are asymmetric, fork and merge, follow the slope, stop dead at the crest and fade with distance; none on the slip face, which has a few straight downhill slides instead. Far dunes get paler and bluer. Scale cue: a footprint trail or a dry twig. Avoid a wide field of many small equal dunes.
Check: objects sink slightly and have sand piled on one side.
Prompt: "wind-rippled dunes, crisp ridge lines, low raking sun, fine grain".

## Roads and paving
Must: camber and kerbs; asphalt aggregate grain, patches, cracks, oil stripe in lane centre, polished wheel paths; markings worn and not perfectly straight; drains, dust at edges, puddles in low spots.
Numbers: lane 3 to 3.75 m; kerb 10 to 15 cm; dry asphalt linear 0.05 to 0.12, paving concrete 0.2 to 0.35 [t].
Check: no visible tile repeat from eye height.
Prompt: "worn asphalt, patched cracks, polished wheel tracks, faded markings, dusty kerbs".

## Caves
Fake when: evenly lit grey tunnel, noise bumps, light with no source.
Must: light only from the mouth or carried lamps, falling off to black; bedding layers and fractures; stalactites above matching stalagmites below in wet limestone; rubble and sediment floor; damp glossy patches.
Numbers: stalactite growth is under a few mm a year, so nearby human work shows none [t].
Web: scanned rock modules, baked light, one lamp with shadows. Offline: path tracing, light haze.
Prompt: "damp limestone cave, single torch, deep black falloff, glistening rock".
Check: parts of the frame stay truly dark.

## Volcanoes and lava
Fake when: orange paint river, uniform glow, clean cone.
Must: dark crust broken by bright cracks, hotter at vents and fresh breakouts; slow viscous folds; glow lights rock and smoke from below; ash plume with lumpy rising billows; black older flows, levees.
Numbers: basalt lava about 1100 to 1200 °C [m]: bright yellow-orange when fresh, dull red as it cools, then black.
Web: emissive crack mask on flowing noise, bloom on hottest parts, heat shimmer. Offline: fluid and volume sim.
Prompt: "slow lava with black cracked crust, glowing fissures, ash plume lit from below".
Check: most of the surface is dark; brightness marks temperature.
