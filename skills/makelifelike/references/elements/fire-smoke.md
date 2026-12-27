# Fire, smoke, dust

## Flame
Fake when: orange cone, loops visibly, lights nothing.
Must: (1) lights its surroundings, warm and flickering; (2) bright yellow-white core, orange, dim red tips, small blue base on clean flames; (3) tongues tear off and rise, never symmetric; (4) sooty smoke above, shimmer of hot air; (5) emission adds to the background and clips softly.
Numbers: candle about 1850 K, wood fire 1800 to 2200 K. Candle flicker is small and slow in still air; a 1 m fire puffs about 1.5 times a second (frequency ≈ 1.5 / √diameter in m) [m].
Touches: charred, ash and glowing embers below; orange bounce on faces and walls; shadows that dance.
Web: layered noise-distorted billboards or a flipbook + PointLight with noisy intensity and position; bloom only on the core. Offline: fluid simulation, blackbody volume. Prompt: "uneven flames with embers, warm flickering light on faces".
Check: hide the flame mesh: the light alone should suggest fire.

## Smoke and steam
Fake when: repeated round puffs, grey cutouts, hard intersection lines with ground.
Must: rises, spreads and thins; turbulent curls at several sizes; lit from one side and self-shadowed; starts dense and narrow; bends with the scene wind; steam vanishes quickly, smoke lingers.
Numbers: wood smoke blue-grey when thin, fuel fires black; steam white.
Web: soft particles (fade where they meet geometry), 30 to 100 rotating noise sprites, lit side tint. Offline: volume sim. Check: no two puffs identical, no hard cut at surfaces.
Prompt: "thin turbulent smoke, side-lit, spreading and fading with the breeze".

## Dust
Fake when: uniform haze or glowing specks everywhere.
Must: only where something disturbs dry ground or in a light shaft; same colour as the ground; low, trailing behind wheels and feet; settles slowly.
Check: dust colour matches soil; indoor motes show only inside beams.
Prompt: "low ground-coloured dust trailing behind the wheels, slowly settling".

## Explosion and sparks
Must: flash lights everything first; fireball cools from white to red to black smoke within about 1 to 2 s [e]; debris on parabolic paths with spin; dust ring at ground; sparks are short streaks that arc, bounce and fade from yellow to red.
Offline or filmed elements are far better than code here. Check: debris falls with gravity, nothing floats.
Prompt: "fireball flash lighting the surroundings, black smoke, debris on arcs, ground dust ring".

## Wind
Fake when: everything sways in unison, or one thing moves while smoke, rain and flags stand still.
Must: one direction and strength shared by flames, smoke, rain, fog, leaves, cloth and hair; gusts that travel across the scene, so things downwind react later; heavy things move less and slower than light ones; motion on top of a lean, not around upright.
Numbers: Beaufort [m]: smoke drifts below 1.5 m/s; leaves rustle at 2 to 3; small flags extend at 4 to 5; dust and paper lift at 6 to 8; small trees sway at 8 to 11.
Web: one `wind` vector and one gust noise sampled by world position and time, passed to every effect. Offline: force field driving all simulations.
Check: compare directions of smoke, rain streaks and cloth; they agree.
Prompt: "steady breeze from the left with gusts; smoke, hair and leaves move the same way".

## Fog volumes
Fake when: flat colour wash, a visible box or card edge, hard line where it meets the ground, same density at every height.
Must: densest low down (cold ground fog) and thinning upward; patchy, drifting slowly; soft where it meets objects; lowers contrast and saturation with distance; lit by the sky, glowing around lamps and in sun shafts.
Numbers: meteorological fog means visibility under 1 km; mist 1 to 5 km [m]. Radiation fog is often only a few metres deep or less [e].
Web: raymarched height-falloff volume clipped by scene depth (`createGroundFog` + `createVolumeDepth` in `assets/realism-effects.js`); `FogExp2` for distance haze. Offline: volume scatter shader.
Check: bases of far objects fade before their tops; no straight edge visible from any camera.
Prompt: "low patchy morning fog hugging the ground, soft halos around lamps".

## Water splash
Fake when: round equal balls, a symmetric solid cup, droplets hanging in the air, water left perfectly calm after impact.
Must: in order: cavity, thin crown with uneven fingers that pinch off into drops, then often a central jet, then rings travelling outward; droplets on parabolas, stretched by motion, many tiny and few large; surfaces nearby get wet.
Numbers: a drop rising h metres is airborne 2 * sqrt(2h / 9.81) s: 0.25 m gives about 0.45 s [m].
Web: ballistic instanced droplets, deforming crown, ring ripples, all computed from time (`createSplash`, `createRain`). Offline: liquid simulation; use it for close-ups and pouring.
Check: step through frames: every drop accelerates downward and nothing freezes at the peak.
Prompt: "sharp water splash, irregular crown, droplets of mixed size, ripples spreading".
