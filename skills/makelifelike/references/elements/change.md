# When something changes

Shared: one scene state (time, sun direction, weather, lamps) drives every dependent value; never edit one alone. Judge frames at several times, not one. Tags: [m] established, [t] typical, [e] estimate.

## Moving camera
Fake when: perfectly linear path, no parallax, background painted on, detail popping, shadows swimming.
Must: a physical move (dolly, crane, handheld, drone) with ease in and out; near things pass faster than far; occlusion changes; blur matches speed; focus follows the subject.
Numbers: screen shift ∝ 1 / distance when trucking [m]; 180° shutter = 1/48 s at 24 fps [m]; full-width pan no faster than about 5 to 7 s at 24 fps to avoid judder [t]; handheld drift a few mm and under 1° [e].
Web: camera on a `CatmullRomCurve3` with eased time and a damped look-at; shadow box follows the camera, snapped to shadow-texel steps; cross-fade LODs; TAA.
Prompt: name one move: "slow dolly-in, eye level, natural parallax, steady".
Check: at start, middle and end, do foreground and background shift by different amounts? Any pop, crawl or clipping?

## Changing viewing angle
Fake when: flat cards turn to face you, missing backs, reflections stuck to surfaces, sky not matching the direction.
Must: full geometry on every side the move reveals; highlights and reflections slide with the view; glass and water reflect more at grazing angles; backlit leaves, hair and ears glow; haze warmer toward the sun.
Numbers: water reflects about 2% head-on, glass 4%, both near 100% at grazing [m]; front, side and back light change contrast strongly: check all the move passes.
Web: `MeshPhysicalMaterial` with environment map (Fresnel built in); parallax-corrected or per-area reflection probes indoors; impostors only for far objects.
Prompt: give reference views of each side; "consistent geometry and identity from every angle".
Check: render front, 45°, side, back: same object, same sun direction in the world, no holes?

## Sun direction and time of day changing
Fake when: shadows move but sky does not; orange light under a blue noon sky; reflections show the old sun.
Must: one sun vector sets everything; low sun is dim, warm, long-shadowed with cool sky-lit shade against it; after sunset no sun shadows, soft sky light, then lamps and lit windows.
Numbers: sun moves about 15°/hour [m], disc 0.53° [m]; shadow length = height / tan(elevation) [m]; noon sunlight ≈ 5500 K, near horizon 2000 to 3500 K [t]; clear noon ≈ 100,000 lux, civil twilight end (−6°) a few lux [t].
Web: on every change update together: (1) sky uniform `sunPosition`; (2) `DirectionalLight` position, colour, intensity; (3) environment map, re-made from that sky with `PMREMGenerator.fromScene`, old target disposed, sun disc hidden; (4) shadow camera refit and redraw; (5) fog colour from the new horizon; (6) exposure and white balance; also water sun vector, clouds, lamps. In animation, refresh the environment every few degrees and blend [e]. A fixed HDRI cannot move its sun.
Prompt: "late afternoon, low sun from camera left at about 10 degrees, long shadows, warm light, cool shade".
Check: at 3 times, do shadow direction, sky bright spot, highlights and water glint agree? Is shade tinted by that sky?

## Weather and season changing
Fake when: rain falls on dry ground, sharp hard shadows under overcast, snow only as particles, summer trees in winter.
Must: sky, light softness, haze, surfaces, plants, clothes and behaviour change together; wetness darkens porous surfaces and makes them glossier; snow collects on upward faces; wet lags rain and dries slowly.
Numbers: overcast ≈ 1,000 to 20,000 lux with almost no shadows, about 6500 to 7500 K [t]; rain falls 2 to 9 m/s, snow 0.5 to 2 m/s [t]; fog `density = 2 / visibility` (see camera-atmosphere-grade).
Web: shared uniforms `wetness`, `snow`, `cloudCover`; snow mixed by world normal.y; lerp sun intensity, shadow radius, environment, fog and exposure over the same timeline.
Prompt: "overcast after rain: wet reflective road, puddles, soft flat light, people in jackets".
Check: before, during and after: do ground, sky and shadows tell the same weather?

## Lights switching
Fake when: lamp glows but lights nothing, room changes with no source, exposure never reacts.
Must: emitter, cast light, shadows, bounce, reflections and beam switch together; off lamps still show glass and shade; turn-on behaviour matches the type.
Numbers: LED near instant; incandescent fades over about 0.1 to 0.3 s [t]; old fluorescent tubes flicker 1 to 3 s [t]; sodium and metal halide take minutes [m]; bulbs 2700 to 3000 K, candle about 1850 K [t]; camera exposure settles over 0.3 to 1 s [e].
Web: one function per lamp sets light intensity, emissive, bloom and probe blend; keep lights in the scene at intensity 0 to avoid shader recompiles; bake on and off states for interiors.
Prompt: "the desk lamp switches on: warm pool of light, new shadows, exposure adjusts".
Check: on the frames before and after, do new shadows point away from that lamp and reflections appear?

## Continuity across shots
Fake when: sun jumps sides, clothes or damage differ, wind reverses, grade and grain change per cut.
Must: one scene sheet (positions, sun vector, time, weather, wind, wardrobe, lens set, grade); world clock carries across cuts; keep screen direction (180° line); change angle by at least 30° or size clearly between cuts of one subject.
Numbers: same white balance, exposure target and shutter across a sequence; re-state the same fixed description and reference image for every AI shot.
Web: shot list = camera + time range over one scene, not separate scenes; seeded randomness so replays match.
Prompt: "same character, wardrobe, location and light as the reference frame".
Check: lay first and last frame of each shot side by side: same sun side, props, wetness, direction of travel, colour?
