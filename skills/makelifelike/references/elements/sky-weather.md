# Sky and weather

## Sun
Fake when: white disc everywhere, same colour at noon and dusk, shadow direction disagrees with the sun.
Must: (1) one direction for disc, glints and shadows; (2) colour and strength follow elevation; (3) shadow edge sharp near contact, softer with distance.
Numbers: disc 0.53° across [m]. Colour about 2000 K at the horizon, 3000 K at 5°, 3500 K at 10°, 4500 K at 15°, 5500 to 6000 K high. Direct sun about 100,000 lux high, far less near the horizon; sky fill 10,000 to 25,000 lux [t]. Penumbra width ≈ distance from caster × 0.0093 [m].
Touches: shadows turn blue (sky fill); warm bounce off ground; long shadows when low (length = height / tan(elevation)).
Web: one DirectionalLight matched to the sky; `envFromSky` + `addSun` in the kit. Offline: physical sun and sky. Prompt: "low sun from camera left, long soft-edged shadows, warm key, cool shade".
Check: every shadow points away from the same sun; shade is bluer than lit areas.

## Clear sky
Fake when: one flat blue.
Must: darkest blue high and about 90° from the sun, pale near the horizon, bright warm glow round the sun; the sky lights the scene.
Numbers: horizon several times brighter and much less saturated than zenith [t]. Fog colour = horizon colour.
Web: Sky addon or HDRI. Offline: physical sky or HDRI. Prompt: "pale hazy horizon grading to deeper blue overhead".
Check: horizon paler than top; reflections show the same sky.

## Clouds
Fake when: cotton-ball copies, same size to the horizon, flat white, no effect on light.
Must: (1) perspective: smaller, closer, lower-contrast toward the horizon; (2) lit on the sun side, darker grey-blue base; flat bases for cumulus, all at one height; (3) soft ragged edges, silver rim against the sun; (4) slow drift with the wind.
Numbers: cumulus base 500 to 2000 m; cirrus above 6000 m, thin and streaked [m].
Touches: moving shadow patches on land and sea; overcast removes hard shadows and greys all colour.
Web: HDRI with clouds is best; else noise (several octaves, domain-warped) on the sky dome with a horizon fade. Volumetric ray-march only on desktop. Offline: volumetric clouds (OpenVDB). Prompt: name the type, "scattered cumulus with flat grey bases".
Check: far clouds compress into bands; light on ground agrees with cloud cover.

## Fog and haze
Fake when: grey wall of one colour, or a perfectly clear far distance.
Must: contrast drops with distance; far things take the horizon colour; thicker low down and in valleys; warm and bright toward the sun.
Numbers: visibility clear 20 to 50 km, haze 4 to 10 km, mist 1 to 2 km, fog under 1 km [m]. FogExp2 density ≈ 2 / visibility in metres (extinction for volume scatter: 3.9 / visibility) [m].
Web: `addHaze` / FogExp2; height fog in shader. Offline: volume scatter. Prompt: "aerial perspective, far ridges pale and blue".
Check: three depth planes read as three values.

## Rain
Fake when: white lines over a dry, sunny scene.
Must: (1) wet world first: surfaces darker and glossier, puddles, drips; (2) overcast light; (3) streaks visible mainly against dark backgrounds and near lamps; (4) splashes and rings.
Numbers: drops 0.5 to 5 mm, falling 2 to 9 m/s [m]; streak length = speed × shutter (about 4 to 18 cm at 1/48 s). Slant with the wind.
Touches: wet porous surfaces darken to roughly half, water film and puddles roughness 0.05 to 0.2, damp surfaces drop by 0.3 to 0.5 [e]; hair and clothes cling; windscreen beads.
Web: instanced streaks near camera plus wetness in materials. Offline: particles with motion blur. Prompt: "steady rain, wet reflective street, streaks lit by the lamp".
Check: with particles off, the scene still looks wet.

## Falling and lying snow
Fake when: white paint; same-size dots.
Must: lies on top faces, thicker on flat sheltered spots, rounded edges, drifts on the windward side; blue in shade; tracks where things passed; flakes of mixed size, slow, swirling.
Numbers: fresh snow albedo 0.8 to 0.9 [m]; flakes fall about 1 m/s. Expose so lit snow is below clipping.
Web: blend snow by surface up-normal with noise; displaced rounded meshes on ledges; sparkle only near camera. Offline: subsurface snow shader. Prompt: "soft powder snow, blue shadows, footprints".
Check: undersides and vertical faces stay mostly bare.

## Night sky
Fake when: pure black, evenly scattered bright dots, huge moon.
Must: deep blue-grey not black; city glow near the horizon; stars of varied brightness, few in cities; moon small with visible markings.
Numbers: moon 0.5° [m] (about 1/80 of frame width on a 50 mm lens ≈ 40° wide). Moonlight is sunlight reflected, about 4100 K; films grade it blue.
Check: moon is not oversized; no stars over a bright daylight-exposed scene.
Prompt: "deep blue night sky, faint horizon glow, few stars of varied brightness, small detailed moon".

## Lightning
Must: jagged branching channel, one side branch dominant; the flash lights cloud and ground from that point for a few frames; thunder comes later (about 3 s per km [m]).
Check: shadows during the flash point away from the bolt.
Prompt: "one jagged branching bolt lighting the clouds from within, wet ground reflecting the flash".

## Twilight and blue hour
Fake when: daylight tinted blue, or an orange gradient all round.
Must: brightest, warmest sky only where the sun went down; blue-purple opposite, with a pinkish band above a dark blue earth shadow; lamps and windows now visible; very soft or no sun shadows.
Numbers: civil twilight is sun 0 to 6° below horizon [m]; sky about 9000 to 11000 K, lamps 2700 to 3000 K [t].
Web: HDRI shot at dusk, or gradient sky plus real lamps. Offline: HDRI or physical sky.
Prompt: "blue hour, afterglow on the western horizon, warm windows lit, soft cool ambient light".
Check: lamps and sky are close enough in brightness that both show detail.

## Rainbow and aurora
Fake when: saturated painted arc in any direction; aurora as flat green fog.
Must: rainbow centred opposite the sun, rain or spray in front of you, red outside, sky brighter inside the bow; aurora as folded curtains of vertical rays that move, stars showing through.
Numbers: primary bow radius 42°, secondary 50 to 53° with colours reversed; no primary bow from the ground if sun is above 42° [m]. Aurora is mostly green, base about 100 km up, high latitudes [m].
Web: thin additive arc or noise curtains, low intensity. Offline: volume or composited layer.
Prompt: "faint rainbow opposite a low sun after rain" / "green aurora curtains with vertical rays, stars visible".
Check: bow and shadows agree (your shadow points at its centre).

## Ready-made states (three.js): `assets/realism-sky.js`
`const sky = setSky(renderer, scene, name, opts)`; `sky.update(t)` each frame; `sky.dispose()` before the next. Needs `realism-kit.js` and `realism-effects.js` beside it.

| name | sets |
|---|---|
| `clear-day`, `golden-hour`, `overcast` | sky, clouds, sun, sky light, haze, exposure |
| `rain`, `thunderstorm` | dark cloud, streaks and splashes; lightning with flash shadows, `thunderDelay`; `sky.wet` asks you to wet your materials |
| `snow`, `fog` | falling flakes / thick haze (`visibilityM`); lay snow on your own surfaces |
| `night-stars`, `moonlit` | stars, Milky Way / cratered moon with `phase` (0 new, 0.5 full) and moonlight |
| `city-night` | sky glow, generic blocks with lit windows, street lamps (`city:false` to omit) |
| `mars-day`, `mars-sunset` | butterscotch dust sky / blue sunset halo, smaller sun |

Sun and moon are true size (`discScale`, `moonScale` to enlarge). Colours and exposures are art-directed, not measured.
