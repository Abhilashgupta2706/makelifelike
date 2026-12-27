# Built details: roofs, floors, fences, wires, signs, sites

## Roofs
Fake when: one flat texture, paper-thin edge, ridge with no cap.
Must: overlapping courses, eave thickness, ridge and hip caps, gutters, downpipes, sag, moss on shaded slopes; flat roofs get parapet, drains, tanks, ponding stains.
Numbers: clay tile pitch about 25 to 45° [t]; corrugated sheet pitch of waves about 75 mm [t].
Web: instanced tiles near, normal map far. Prompt: "weathered tiles, uneven courses". Check: do eaves show thickness and cast shadow? yes/no

## Floors
Fake when: mirror gloss everywhere, visible repeat, no joints.
Must: joints or grout, plank ends staggered, scuffed paths at doors and stairs, dirt in corners, reflections that blur with distance from the object.
Numbers: tiles 30 to 60 cm, grout 2 to 5 mm [t].
Web: roughness map with wear, rotated variants, contact AO, box-projected reflections. Check: does every object meet the floor with a contact shadow? yes/no

## Walls and partitions
Fake when: zero thickness, perfectly flat, corners razor sharp.
Must: thickness at openings, skirting, slight waviness, hand marks near switches, rising damp at base; glass partitions need frames, seals and smudges.
Numbers: brick wall 10 to 23 cm, stud partition about 10 cm [t].
Web: bevels, lightmap, large-scale tone noise. Check: do grazing lights reveal small unevenness? yes/no

## Fences gates and stairs
Fake when: floating posts, identical rigid bars, stairs with no nosing.
Must: posts set in footings, rails joined at posts, hinges and latch with gate clearance, lean and rust; steps worn mid-tread, handrail continuous.
Numbers: riser 15 to 19 cm, tread 25 to 30 cm, handrail 90 to 100 cm [t].
Web: instancing with jitter; chain-link as alpha with mips and coverage preservation. Check: are all risers equal within a flight? yes/no

## Poles and overhead wires
Fake when: straight taut lines, no insulators, dashed crawling wires.
Must: catenary sag, insulators, crossarms, transformers, stays, tangled drop lines where the region has them; poles slightly off vertical.
Numbers: distribution pole about 8 to 12 m, span 30 to 50 m [t]; wire 1 to 3 cm [t].
Web: a sub-pixel wire aliases: it breaks into dots and crawls. Fix: clamp on-screen width to about 1 to 1.5 px and scale alpha by true width/drawn width [m]; add MSAA or TAA, fade far away. Prompt: "sagging power lines".
Check: does each wire start and end on a support, unbroken in motion? yes/no

## Street furniture
Fake when: factory-new, evenly spaced, floating.
Must: benches, bins, bollards, hydrants, drain covers bolted or set into paving, chips at bumper height, stickers, litter and tide marks around bases.
Numbers: bollard about 1 m, bench seat 45 cm [t].
Web: instanced kit with rotation, tilt and decal variation. Prompt: "used, slightly crooked street furniture". Check: is there grime where it meets the ground? yes/no

## Text signs and number plates
Fake when: garbled letters, glowing unlit paint, text ignoring perspective.
Must: real spelled words in the local script and fonts, mounting hardware, fading, dirt; plates to the country format with fictitious numbers, retroreflective under headlights.
Numbers: India car plate 500 × 120 mm, US 12 × 6 in, EU 520 × 110 mm [m].
Web: SDF or high-res canvas text, mipmaps, anisotropy. Prompt: give exact words in quotes; composite text afterwards if wrong. Check: does every word read correctly? yes/no

## Temples monuments and ornament
Fake when: carving as flat decal, perfect symmetry, uniform stone colour.
Must: deep relief with self-shadow, block joints across carvings, broken details, dark runoff streaks, worn touch points; follow one real regional style from reference.
Numbers: relief 2 to 20 cm [e].
Web: photogrammetry or baked normal plus AO; keep silhouette geometry. Prompt: name style, stone and century. Check: does the silhouette stay carved against the sky? yes/no

## Cranes and construction sites
Fake when: solid jib, hook with no cable, clean ground, no people.
Must: lattice mast, counterweights, outriggers or base, plumb cables, load on slings; rebar, formwork, props, mud tracks, fencing, safety colours.
Numbers: mast section about 2 m square [t]; hook swing period 2π√(L/9.81) s [m].
Web: thin lattice and cables need the wire fix above. Check: does the hanging load hang vertically below the trolley at rest? yes/no

## Harbour and waterfront
Fake when: water meets a clean wall, boats sit on top of water, no tide line.
Must: quay with fenders, bollards, mooring lines with sag, ladders, algae and barnacle band, rust, stacked containers, broken reflections, gulls.
Numbers: 20 ft container 6.06 × 2.44 × 2.59 m [m].
Web: waterline foam and wet darkening; boats bob with the same waves. Check: is there a wet band above the water? yes/no

## Flags and curtains
Fake when: rigid sine wave, stretchy, opaque paper look.
Must: hangs under gravity, folds from the attachment points, hem weight, seams, translucency when backlit; all obey the same wind.
Numbers: folds smaller and faster in stronger wind [t]; flag ratio 2:3 common, India 2:3 [m].
Web: cloth sim or layered vertex noise growing from the fixed edge, recompute normals, two-sided. Check: is the fixed edge motionless? yes/no

## Mirrors
Fake when: grey gradient, wrong viewpoint, camera or light missing where it should show.
Must: true reflection with correct parallax, frame, thickness, double edge on rear-silvered glass, smudges, dust.
Numbers: silvered mirror reflects about 85 to 95% [t]; image lies as far behind as the object is in front [m].
Web: planar reflection render, clipped at the plane; screen-space misses off-screen things. Prompt: AI often breaks reflections, so verify or composite. Check: do reflected objects line up with the real ones? yes/no
