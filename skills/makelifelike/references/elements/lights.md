# Lights and glowing things

Shared: a source is brighter than what it lights (let it clip softly); light falls with distance squared [m]; every visible source must actually light its surroundings; bloom small and only on true sources.

## Household lamps
Fake when: glowing shade that lights nothing.
Must: warm shade glow, pool on the wall and table, ceiling spill, falloff.
Numbers: bulbs 2700 to 3000 K [m]; office tubes 4000 K; 60 W equivalent about 800 lm [m].
Web: PointLight or SpotLight with physical decay; emissive shade. Check: the lamp changes the colour of nearby walls.
Prompt: "warm lamp shade glow, light pool on table and wall, soft falloff".

## Street and industrial
Must: pools with darker gaps, lamp heads with visible lens, insects or mist in the cone, mixed colours from old and new lamps.
Numbers: old sodium about 2000 K orange; LED street 3000 to 5000 K. Pole 6 to 12 m.
Check: ground is not evenly lit.
Prompt: "separate pools of streetlight, mist in the cone, dark gaps, mixed colours".

## Neon and LED signs
Must: tube or diode structure, wall glow of the same colour, mounting brackets and wires, one slightly dim segment, reflection in wet ground.
Check: the core is near white, the halo carries the colour.
Prompt: "neon tubes with mounts and wires, coloured spill on wall, reflection on wet ground".

## Screens
Fake when: flat glowing rectangle.
Must: real content, faint reflection of the room on the glass, dark bezel, light on the viewer's face; white screen not brighter than a sunlit wall.
Numbers: indoor screen 200 to 500 cd/m² [t].
Check: visible as glass when off.
Prompt: "screen with faint room reflection, dark bezel, glow on the face".

## Vehicle lamps
Must: lens and reflector detail, beam cut-off on the road, red tail glow, long reflections on wet tarmac; flare only when aimed at the lens.
Check: headlights lay a shaped patch ahead.
Prompt: "detailed headlamp lenses, shaped beam on road, long red reflections on wet tarmac".

## Light beams
Must: visible only with dust, mist or smoke; from a real opening; broken by occluders; fade with length.
Check: remove the particles and the beam goes too.
Prompt: "light shafts through a window in dusty air, broken by the frame".
