# Plants

Shared: leaves transmit light (brighter yellow-green when backlit) and have waxy glints; base colour is darker and yellower than people expect (about sRGB 60 to 110 [t]); wind is one field: trunk barely, branches slowly, leaves flutter.

## Tree
Fake when: lollipop, identical copies, solid green blob.
Must: trunk flare and roots at the ground; branches split and thin (child areas roughly sum to parent [m]); leaf clumps with sky holes and ragged outline; darker inside, lighter top; dead twigs, fallen leaves below; dappled shade.
Web: leaf-card clumps with alpha test and backlight term, 3+ variants, random rotation and scale; scanned models are far better. Offline: tree generators, translucent leaf shader. Prompt: name the species.
Check: silhouette shows gaps; no two neighbours match.

## Forest
Must: layers (canopy, young trees, shrubs, litter); trunk density with depth; dim green-tinted shade and bright patches; haze between trunks; fallen wood; stumps, saplings, mixed species and ages in clumps with gaps.
Fake when: trunks in a grid on a flat green plane, one tree cloned, evenly lit floor.
Numbers: closed canopy lets only a few percent of daylight to the floor [t]; trunk spacing about 2 to 8 m [t].
Touches: leaf litter and roots underfoot, moss on damp side, light shafts only where there is mist or dust.
Web: instancing, impostors far off. Check: you cannot see bare flat ground to the horizon.
Prompt: "layered forest, undergrowth and fallen logs, dappled light, depth haze between trunks".

## Grass
Fake when: green carpet texture or evenly spaced identical blades.
Must: thousands of curved tapered blades in clumps; mix of heights, hues and dry straw; darker at the root; bare patches and worn paths; backlit tips glow; gusts travel across it.
Numbers: lawn 3 to 8 cm, meadow 20 to 80 cm; blade width 2 to 8 mm.
Web: `createGrass` in `assets/realism-elements.js`, near camera only, ground texture beyond. Offline: particle hair. Check: low sun shows depth, not a flat sheet.
Prompt: "uneven grass clumps with dry stalks, backlit tips, gust moving across".

## Flowers and leaves
Must: thin, translucent petals with veins; each at a different age and angle; some damaged or brown; insects optional; heads face the light, stems curve under weight, buds and spent heads mixed in.
Fake when: flat identical rosettes, pure saturated colour, evenly spaced in bare soil, rigid stems.
Touches: pollen, dew drops, fallen petals; backlight glows through petals.
Web: curved alpha cards or scans with translucency, 3+ head variants; keep colour below clipping.
Check: no perfect radial copies.
Prompt: "translucent veined petals at different ages, some bruised, shallow depth of field".

## Moss and ground cover
Must: only where damp and shaded: north faces (northern hemisphere), joints, bases; fuzzy edge, thickness.
Check: placement has a water reason.
Prompt: "velvety moss in damp shaded joints and at the base of stones".

## Bushes
Fake when: smooth green ball, same size repeated, sharp line where it meets ground.
Must: many stems from the base; uneven outline with shoots sticking out; dark interior with gaps; litter and grass hiding the foot; clipped hedges still show leaf texture and thin patches.
Numbers: shrubs about 0.3 to 3 m [t].
Web: crossed leaf-card clumps with alpha test, 3+ variants. Offline: scatter generators or scans.
Check: you can see some twigs and shadow inside.
Prompt: "ragged multi-stem shrub, dark gaps inside, leaf litter at base".

## Crops and fields
Fake when: perfect copy-paste rows, flat green or gold carpet.
Must: rows that follow the land and converge with distance; per-plant height and lean; gaps, weeds, tramlines, bare soil between; one growth stage with small variation; wind waves.
Numbers: wheat 0.6 to 1 m; mature maize 2 to 3 m; rice transplant spacing about 15 to 20 cm [t].
Web: instanced plants near, textured displaced surface far. Offline: particle scatter.
Check: rows, field edges and soil are visible.
Prompt: "rows converging to the horizon, soil between, uneven heights, wind ripple".
