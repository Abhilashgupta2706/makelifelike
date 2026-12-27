# Tech and infrastructure

Code builders: `../../assets/realism-objects.js`. Related entries: `home.md` (TV, appliances), `lights.md`, `built.md` (poles, wires, signs). No brand names or logos.

## Smartphones
Fake when: a black brick, a screen that is a flat sticker or glows like a lamp, no camera, no side buttons, razor edges.
Must: rounded corners, thin metal or plastic frame, glass reflections over the lit screen, camera lenses on the back, buttons, charging port, fingerprints.
Numbers: about 70 to 78 mm wide, 145 to 165 mm tall, 7 to 9 mm thick [t].
Web: `smartphone({type})`: slab, notch, bar, flip, fold, keypad. Keep screen emissive near or below 1.
Prompt: "phone face up on a table, window reflected in the glass, faint fingerprints".
Check: can you see a reflection over the screen content? yes/no

## Chargers and cables
Fake when: a cable that floats, bends in sharp corners, or ends in nothing.
Must: cable rests on surfaces, loose curves, a connector at each end, adapter pins that match the region's socket.
Numbers: phone cable about 1 to 2 m long, 3 to 4 mm thick [t]; USB-C plug opening about 8.3 × 2.6 mm [m]; Type C mains pins 4 to 4.8 mm thick, about 19 mm apart [m].
Web: `charger({type})` wall, pad, powerbank; `cable({points})`.
Prompt: "white charger in a wall socket, cable looping onto the desk".
Check: does every cable end go into something or show a plug? yes/no

## Fans
Fake when: blades sharp and frozen while said to be running, no downrod, flat blades, no guard wires.
Must: ceiling: canopy, downrod, motor housing, pitched blades. Table: base, neck, motor, wire guard. Running blades blur; their shadows flicker.
Numbers: ceiling sweep about 0.9 to 1.4 m, 200 to 400 rpm at full speed [t].
Web: `ceilingFan()`, `tableFan()`, call `userData.update(dt)`. Full speed strobes on screen: use slow rpm or a blur disc.
Prompt: "ceiling fan spinning, motion-blurred blades".
Check: are blades blurred or clearly slow, never frozen mid-run? yes/no

## Light fittings
Fake when: a glowing shape that lights nothing, a lamp with no holder or wire.
Must: holder or bracket, the fitting's own shade, light on the nearby wall, shade edge cutting the light.
Numbers: 4 ft tube about 1.2 m [m]; A60 bulb 60 mm across [m]; street pole about 6 to 12 m [t]; warm 2700 to 3000 K, daylight 5000 to 6500 K [t].
Web: `tubeLight()`, `bulb()`, `pendantLamp()`, `streetLamp()`; pass `light: true` only for the few that matter.
Prompt: "tube light on a painted wall, soft glow above and below".
Check: is there light on the surface next to the fitting? yes/no

## Satellite dish
Fake when: a flat disc, a dish with no feed arm, pointing at the ground or random ways.
Must: shallow curved reflector, feed horn on an arm, mount and bolts, cable; dishes for the same satellite point the same way.
Numbers: home TV dish about 0.45 to 0.9 m [t]; geostationary orbit 35,786 km above the equator [m].
Web: `satelliteDish({diameter, elevation})`.
Prompt: "small grey dish on a rooftop parapet, cable running down the wall".
Check: does the feed sit in front of the reflector, facing it? yes/no

## Rooftop antenna
Fake when: a cross of thick sticks, no mast support, no cable.
Must: boom with many thin parallel rods, mast, stays or clamps, drop cable; slight bends on old ones.
Numbers: element length is about half the received wavelength [m].
Web: `yagiAntenna()`. Thin rods alias at distance: use MSAA.
Prompt: "old aluminium TV aerial on a flat roof".
Check: are all rods parallel and fixed to the boom? yes/no

## Cell tower
Fake when: a solid cone or pole with random boxes, no bracing, no scale cue.
Must: tapering lattice legs with cross bracing (or a tubular monopole), tall narrow sector panels usually facing three directions, round or drum microwave dishes, cable run, ladder, platform, equipment cabinet and fence at the base.
Numbers: about 30 to 60 m ground towers, less on rooftops [t]; panels about 1 to 2.5 m tall [t]. Red and white aviation bands and a red lamp where local rules require.
Web: `cellTower({height})`, instanced struts. Far away, haze matters more than detail.
Prompt: "lattice telecom tower above rooftops in hazy evening light".
Check: can you see sky through the lattice? yes/no

## Petrol pump
Fake when: a coloured box with a hose drawn on, no island, clean as a toy.
Must: dispenser on a raised kerbed island, displays for amount, volume and rate, nozzles in holsters, black hoses that hang and loop, canopy overhead, oil stains on the paving.
Numbers: dispenser about 1.5 to 2.4 m tall [t].
Web: `petrolPump()`; add your own canopy, forecourt and price board.
Prompt: "fuel station dispenser under a canopy at dusk, stained concrete".
Check: does each hose run from the cabinet to a nozzle? yes/no

## Concrete and cement
Fake when: one flat grey, or noise repeating every metre.
Must: broad mottling, small air holes, form seams and tie holes on cast concrete, trowel sweeps on rendered cement, stains below edges.
Numbers: roughness high, about 0.8 to 0.95 [t]; cement reflects only about 25 to 40 percent of light [e].
Web: `concrete()`, `cement()`; UVs in metres.
Prompt: "weathered concrete with form lines and water streaks".
Check: under grazing light, is there surface relief? yes/no

## Brick and plaster
Fake when: identical bricks, flush bright mortar, perfectly flat wall paint.
Must: running or another real bond, per-brick colour change, recessed mortar, chips; plaster has faint waviness, hairline cracks, damp marks near the ground.
Numbers: Indian standard modular brick 190 × 90 × 90 mm, traditional about 230 × 110 × 75 mm [t]; joint about 10 mm [t].
Web: `brick()`, `plaster()`.
Prompt: "old brick wall with uneven mortar", "limewashed plaster with damp stains".
Check: do neighbouring bricks differ? yes/no

## Painted metal
Fake when: plastic-smooth, no reflections, rust sprinkled evenly.
Must: sharp reflections slightly bent by panel waviness, rounded edges, rivets or welds, chips and rust starting at edges, bolts and low corners.
Numbers: paint is a non-metal surface (metalness 0) over metal; bare steel metalness 1 [m].
Web: `paintedMetal({color, rust})`.
Prompt: "glossy painted steel with chipped edges and rust at the bolts".
Check: does rust sit where water collects, not everywhere? yes/no
