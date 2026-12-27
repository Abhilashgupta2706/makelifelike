# Vehicles

Shared: they are mostly mirrors. A good environment to reflect matters more than the model. They carry load: tyres flatten, hulls sit at a waterline, dirt follows airflow and spray.

## Cars
Fake when: plastic paint, floating, black hole under the arches, toy wheels.
Must: (1) clearcoat paint with long smooth highlight lines; (2) tight contact shadow at tyres plus soft one under body; (3) panel gaps, glass with interior behind, lamp lenses with inner parts; (4) tyre tread and sidewall, brake disc behind spokes; (5) road film low down, dust behind.
Numbers: wheel diameter 55 to 75 cm; panel gap 3 to 5 mm; clearcoat 1.0, clearcoatRoughness 0.03 to 0.1; rubber linear about 0.02 to 0.05.
Motion: wheels spin at speed / circumference turns per second; blur the background on tracking shots; body dips on braking.
Web: bought or CC0 model, MeshPhysicalMaterial, HDRI. Offline: same with path tracing. Check: highlight lines flow without kinks.
Prompt: "real car paint with long reflections, firm contact shadow, road grime low down".

## Two-wheelers and autos
Must: exposed frame, chain, cables, mirrors on stalks; rider whose weight compresses the seat and suspension; leaning into turns; local plates, stickers, luggage.
Fake when: spotless showroom bike, stiff upright rider, wheels without spokes or tread, bike vertical in a turn.
Numbers: motorcycle wheel 17 to 19 in rim, bicycle about 68 cm overall, seat about 75 to 85 cm high; auto-rickshaw about 2.6 × 1.3 × 1.7 m [t].
Touches: rider feet and hands actually contact pegs and grips; clothes and hair blow back at speed; exhaust haze.
Check: stands on a stand or a rider; never balanced on its own.
Prompt: "used motorcycle with rider, compressed suspension, dusty frame, leaning into the turn".

## Trucks, buses and trains
Must: real size (bus about 12 × 2.55 × 3.2 m), corrugation and rivet lines, mud flaps, heavy wear; trains on rails with sleepers about 60 cm apart, rust-brown track bed, bright rail head.
Check: scale reads against a person beside it.
Prompt: "full-size weathered bus or train, mud and dents, person beside it for scale".

## Ships and boats
Fake when: sits on top of the water, no wake, smooth toy hull.
Must: (1) sunk to a waterline with a wet, darker band and antifouling colour below; (2) bow wave, wake and prop wash when moving; motion on the swell, small boats more than large; (3) plate seams, rust streaks from scuppers and anchor; (4) rails, ladders, windows, lines and fenders for scale; (5) broken reflection.
Shape: hull is never a box or a canoe: sheer line curving up toward bow (and a little at stern), bow sides flaring outward above water, a defined transom or rounded stern, a waterline band (boot-top) following the true waterline [t].
Numbers: railing about 1.1 m; displacement-hull wake half-angle 19.5° [m].
Web: clip water inside open hulls; roll and pitch from the same wave function (`ocean.heightAt`). `createOcean` in `assets/realism-elements.js` reflects only the sky unless you pass `reflect: true` and call `ocean.renderReflection(renderer, scene, camera)` each frame; `createSunRig` moves the sun.
Check: a person-sized detail shows how big it is.
Prompt: "heavy hull settled in water, sheer and flare, waterline band, rust streaks, bow wave and wake".

## Aircraft
Must: thin wings that flex, panel lines and rivets, exhaust staining, spinning props or fans blurred, gear shadow on the apron; in the air, haze below and hard sun on top; contrails only high up.
Fake when: toy-smooth fuselage, stiff flat wings, frozen propeller blades, jet hanging in a blank sky.
Numbers: A320-class about 37.6 m long, 36 m span; cruise 10 to 12 km; final approach about 3° [m].
Touches: heat shimmer behind jets, tyre smoke at touchdown, dark rubber on the runway threshold; red light left wingtip, green right, white tail [m].
Web: scanned or bought model, env reflection, blurred prop disc. Offline: path tracing with motion blur and volume contrails.
Check: aluminium and paint reflect sky above and ground below.
Prompt: "airliner with panel lines and exhaust stains, flexing wings, ground haze below".
