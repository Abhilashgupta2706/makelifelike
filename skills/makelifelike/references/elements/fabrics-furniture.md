# Fabrics and furniture

Carpets, towels, curtains, cloth types and chairs. Code: `assets/realism-fabrics.js`. Read with `home.md`. Tags: `[m]` established, `[t]` typical range, `[e]` estimate.

## Carpet and rug
Fake when: a flat printed plane, razor edge, one even shade, floating.
Must: (1) pile that breaks the silhouette and the pattern edges; (2) backing thickness; (3) shade patches where the pile leans different ways; (4) fringe only on the two warp ends; (5) flat spots and wear on walking paths.
Numbers: pile about 3 to 6 mm low, 10 to 20 mm medium, 30 mm or more shag [t].
Web: `rug()`; instanced tufts with lean and per-tuft colour. A large shag floor is heavy: raise `spacing` with distance.
Prompt: "wool rug, visible pile, uneven brushed shading, frayed fringe".
Check: is the edge fuzzy against the floor? yes/no

## Towel and terry cloth
Fake when: smooth matte sheet, paper-thin edge, hanging flat like a flag.
Must: (1) loop pile on both faces; (2) flat woven band near each end; (3) thick stitched hem; (4) through a ring it is squeezed narrow, then fans into folds; (5) folded towels show rounded folds on one side.
Numbers: bath towel about 70 x 140 cm, hand towel about 40 x 70 cm [t]; loops a few mm [t].
Web: `towelOnRing()`, `towelStack()`, `terryLoops(geometry, material)`.
Prompt: "cotton terry towel, visible loops, dobby border, soft folds".
Check: do loops show on the outline? yes/no

## Curtain
Fake when: perfect sine wave, same fold at top and hem, no rings, ends in mid air.
Must: rod or track, rings or eyelets, tight folds at the header that wander lower down, hem near the floor, glow when lit from behind.
Numbers: fabric width about 1.5 to 2.5 times the track [t].
Web: `curtain({ gather, glow, tieBack })`; `glow` is an emissive fake, not true transmission.
Prompt: "gathered curtain, irregular pleats, daylight glowing through".
Check: are no two folds identical? yes/no

## Cloth types
Fake when: every cloth is the same matte material in another colour.
| Cloth | What gives it away | Folds |
|---|---|---|
| Cotton | matte, fine plain weave [m] | medium, creases |
| Linen | visible thick and thin yarns [m] | crisp creases |
| Silk, satin | bright highlight stretched along the threads [m] | many small, fluid |
| Denim | diagonal twill, coloured warp over pale weft [m] | stiff, large |
| Velvet | dark facing you, light at grazing angles [m] | soft, deep |
| Leather | pebbled grain, semi-gloss, creases [m] | stiff, rounded |
| Wool | fuzzy rim, thick | soft, bulky |
Web: `clothMaterial(type)`; `drapeCloth` from `realism-studio.js` with low `bend` for silk, high for leather; `sheen` for fibre rim, `anisotropy` for silk.
Prompt: name the fibre, the weave and how light hits it.
Check: can you name the cloth with the colour removed? yes/no

## Chair types
Fake when: legs as identical straight cylinders, no joints or rails, seat without thickness, no contact shadow.
| Type | Must show |
|---|---|
| Dining wooden | raked back legs continuing into the back, aprons under the seat, stretchers, curved top rail |
| Plastic moulded | one piece, splayed tapered legs, curved slotted back, soft gloss |
| Office swivel | five-spoke base, twin-wheel casters, gas column, lumbar curve |
| Armchair | separate seat cushion with sag, piping, arms, short legs |
| Stool | splayed legs, rungs at alternating heights, rounded seat edge |
Numbers: seat height about 40 to 50 cm, table about 75 cm [t].
Web: `diningChair()`, `plasticChair()`, `officeChair()`, `armchair()`, `stool()`; all face +Z, stand on y = 0. Turn each a little differently.
Prompt: name the type, material and wear ("scuffed leg ends, polished seat centre").
Check: do all feet touch the floor? yes/no
