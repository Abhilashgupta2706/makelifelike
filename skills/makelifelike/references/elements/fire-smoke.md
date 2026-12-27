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
