# Space and space hardware

## Sun from space
Fake when: orange textured ball in an Earth-to-orbit shot, giant flare, soft airy glow.
Must: (1) white disc, not yellow (no atmosphere); (2) clipped to white, glare from the lens only; (3) black sky right up to the glare; (4) granulation and sunspots only for a solar-filtered view, with limb darkening.
Numbers: angular diameter 0.53° from Earth [m]; surface about 5772 K [m]; irradiance 1361 W/m² [m].
Web: tiny HDR disc plus restrained bloom; no light shafts in vacuum. Prompt: "harsh unfiltered sun, black sky, slight lens glare".
Check: is the disc small and white, with no sky glow? yes/no

## Earth from orbit
Fake when: hard edge, painted-on flat clouds, night lights showing on the day side.
Must: (1) thin blue limb layer fading to black; (2) clouds with shadows near the terminator; (3) sun glint on ocean only, at the mirror angle; (4) soft terminator with reddened clouds; (5) city lights only on the dark side.
Numbers: radius 6371 km [m]; ISS altitude about 400 km [m], so Earth fills about 140° [m] and curvature is gentle; cloud cover about two thirds [t]; tilt 23.4° [m].
Web: separate surface, cloud and atmosphere spheres; scattering shader on the limb. Prompt: "orbital photograph, 400 km, thin blue atmosphere".
Check: is the whole globe visible only from far higher than low orbit? yes/no

## Moon
Fake when: glowing white, smooth, soft terminator haze, wrong phase for the sun.
Must: (1) dark grey-brown rock; (2) maria and highlands, rayed craters; (3) long crater shadows at the terminator; (4) full Moon looks flat, with little limb darkening; (5) lit side faces the Sun.
Numbers: diameter 3474 km, distance 384,400 km, 0.52° across [m]; albedo about 0.12 [m].
Web: real albedo and elevation maps (NASA LRO), Lommel-Seeliger style shading, not Lambert.
Check: does the same face point to Earth, and does the phase match the sun direction? yes/no

## Planets
Fake when: invented textures, all the same gloss, stars showing through the night side.
Must: (1) use mission maps; (2) airless bodies have crisp limbs, atmospheres soften them; (3) gas giants have zonal bands and are flattened; (4) Saturn's rings cast shadow on the planet and the planet on the rings.
Numbers: radius Mars 3390 km, Jupiter 69,911 km, Saturn 58,232 km [m]; sunlight falls as 1/distance² [m].
Web: textured sphere, atmosphere rim, ring plane with alpha and two-way shadow. Prompt: "spacecraft photograph, single sun, natural colour".
Check: is there exactly one terminator consistent with one sun? yes/no

## Stars and Milky Way
Fake when: dense stars behind a sunlit subject, equal-sized dots, purple nebula everywhere, twinkling in space.
Must: (1) no visible stars when exposed for sunlit objects; (2) many faint, few bright; (3) colours subtle, blue-white to orange; (4) Milky Way a faint patchy band with dark dust lanes; (5) no twinkle above the atmosphere [m].
Numbers: about 6000 stars naked-eye over the whole sky [t].
Web: real catalogue points, HDR brightness, keep at least about 1 px to stop flicker.
Check: do stars vanish when a sunlit hull is correctly exposed? yes/no

## Satellites
Fake when: huge next to Earth, flapping or idle-spinning panels, seamless gold plastic.
Must: (1) crinkled multilayer insulation (gold, silver or black); (2) thin flat solar arrays, dark blue-black with cell grid, turned to the sun; (3) antennas, star trackers, thrusters.
Numbers: CubeSat unit 10 cm [m]; large GEO satellite spans 30 m or more with arrays [t]; GEO altitude 35,786 km [m].
Web: foil from a crumple normal map, metalness 1, roughness 0.2 to 0.4 [e].
Check: at true scale, is it invisible against the whole Earth? yes/no

## Spacecraft and stations
Fake when: weathered like a ship, engines glowing while coasting, sound and smoke trails.
Must: (1) modules, handrails, radiators, docking ports; (2) white thermal blankets with seams; (3) radiators edge-on to the sun; (4) thruster puffs brief and nearly invisible; (5) no drag motion, constant drift and rotation.
Numbers: ISS about 109 m wide [m]; orbital speed about 7.7 km/s, period about 92 min [m].
Web: instanced greebles, decals, one sun shadow map with tight bounds. Prompt: "documentary orbital photo, thermal blankets, hard shadows".
Check: with engines off, is there no flame and no sagging cable under gravity? yes/no

## Lighting in vacuum
Fake when: soft ambient fill, fog, visible light beams, grey shadows with no source.
Must: (1) one hard key; (2) near-black shadows, filled only by bounce from Earth, Moon ground or nearby hull; (3) no aerial perspective, far things as crisp as near; (4) exposure chosen for one thing, others clip or crush.
Numbers: sun shadow penumbra spreads about 9 mm per metre [m].
Web: single directional light, very low environment, planet bounce as a second coloured light. Dust on airless ground flies in clean parabolas and does not billow [m].
Check: can every filled shadow be traced to a lit surface? yes/no
