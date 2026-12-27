# Buildings, structures, interiors

## Facade
Fake when: flat box with window stickers, razor edges, spotless.
Must: (1) depth: recessed windows, sills, frames, plinth, cornice, shadow lines; (2) joints: storey lines, panel seams, mortar; (3) services: pipes, cables, AC units, meters, signs; (4) weathering: streaks under sills, splash dirt at the base, faded sun sides; (5) context: pavement, neighbours, street items.
Numbers: storey 3 to 3.5 m; door 2.1 × 0.9 m; window reveal 10 to 25 cm; bevel 3 to 20 mm.
Web: modular kit, instanced, slight per-module variation, decals for stains. Check: low sun gives a shadow on every opening.
Prompt: "weathered facade, deep window reveals, drain pipes and AC units, rain streaks, low side light".

## Windows and glass
Must: reflect the sky and street, stronger at grazing angles (about 4% head-on per face [m]); each pane tilted a fraction so reflections break differently; dim interior or curtains behind; at night, not all lit and not the same colour.
Web: opaque dark glass with env reflection for distant facades; transmission only up close. Check: no two panes reflect identically; never flat blue.
Prompt: "windows reflecting sky and street unevenly, curtains behind, a few warm lit rooms".

## Concrete and masonry
Must: formwork lines and tie holes (concrete), brick 215 × 102 × 65 mm UK or 190 × 90 × 90 mm India [m] with 10 mm mortar, colour variation brick to brick, chips at corners, efflorescence and repairs.
Numbers: concrete linear albedo about 0.2 to 0.4; roughness 0.7 to 0.95.
Check: courses stay level and end properly at corners.
Prompt: "aged concrete with tie holes, brickwork with varied bricks and repaired mortar".

## Steel structures and bridges
Must: real sections (I, H, box, angle), not solid bars; gusset plates, bolt heads or rivets, welds; bearings and footings; paint with rust at joints and edges and streaks below; scaffold with base plates and boards; loads that have a path to the ground.
Numbers: scaffold tube 48 mm [m]; rust is non-metal (metalness 0), roughness about 0.8.
Check: nothing floats; thickness visible at every cut end.
Prompt: "riveted steel girders, gusset plates, rust streaks at joints, solid bearings".

## Interiors and furniture
Must: light comes from real openings and lamps, with bounce; corners and under-furniture darken; skirting, switches, sockets, door gaps; furniture touching the floor with contact shadow, slightly misaligned; cables and daily clutter.
Numbers: table 75 cm, chair seat 45 cm, ceiling 2.4 to 3 m, switch 1.2 m; white paint albedo about 0.8, not 1.0.
Web: baked lightmaps beat any real-time trick. Prompt: "lived-in room, window light, soft falloff".
Check: the ceiling and far corner are dimmer than the window wall.

## City and skyline
Must: varied heights and ages, roof plant and water tanks, haze by distance, traffic and people at street level, a few signs and lit windows; a street grid following terrain or water; old and new side by side.
Fake when: random extruded boxes, one window texture, razor-clear far towers, empty streets.
Numbers: tower floor 3 to 4 m; far buildings lose contrast and go blue-grey (see Fog and haze); at dusk perhaps a third of windows lit, mixed warm and cool [e].
Web: instanced modules with varied height and tint, detail only near camera, haze, photo HDRI. Offline: city generator plus hand-placed foreground.
Check: no visible repetition of one tower.
Prompt: "dense uneven skyline, rooftop tanks, haze layers, street traffic, scattered lit windows".
