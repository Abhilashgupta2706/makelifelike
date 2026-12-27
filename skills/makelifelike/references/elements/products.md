# Products, glass and mirrors

Code: `assets/realism-glass.js` (`createDrinkingGlass`, `createBottle`, `createPerfume`, `createJar`, `createCan`, `createCarton`, `createMirror`, `glassMaterial`). Invent labels; never copy a brand mark or a recognisable branded bottle. Tags: `[m]` established, `[t]` typical range, `[e]` estimate.

## Glass types
Fake when: a pale see-through plastic with even opacity, no rim lines, no highlights, grey on a plain background.
Must: (1) something behind and around it to refract and reflect; (2) dark or bright lines where the wall turns away (rim, sides, base); (3) sharp highlights matching the windows or lamps; (4) real wall thickness, heavier base; (5) type: frosted blurs what is behind and keeps soft highlights; tinted is darker where the path through glass is longer; fluted breaks the background into vertical strips; crystal has crisp facets and some colour fringing.
Numbers: soda-lime glass IOR about 1.52 [m]; lead crystal about 1.55 to 1.7 [t]; about 4% reflected per surface head on, rising steeply at grazing angles [m].
Web: `MeshPhysicalMaterial` with `transmission: 1`, `thickness`, `attenuationColor/Distance`, environment map; `dispersion` for crystal; flutes as real geometry. Transmissive objects do not see each other in three.js, so plan the layering.
Prompt: "clear glass with crisp edge reflections, softbox highlights, visible refraction of the background, [frosted / fluted / cut crystal]".
Check: Do the edges read without any colour? Does the background bend or shift through it?

## Liquid in a glass
Fake when: a flat-topped cylinder floating with an air gap, fills to the outer wall, same look as the glass.
Must: (1) follows the inner shape; (2) surface level with gravity even if the glass tilts; (3) thin meniscus climbing the wall; (4) deeper colour through thicker parts; (5) coloured light patch in the shadow for clear drinks; (6) cold drinks: condensation up to the fill line or just above.
Numbers: water IOR 1.333 [m]; meniscus of water in glass about 2 to 3 mm high [t]; wine poured to about a third of a large bowl [t].
Web: lathe of the inner profile to the fill height; clear drinks transmissive with attenuation, milk and juice opaque.
Prompt: "liquid with a clean meniscus, colour deepening with depth, light passing through onto the table".
Check: Level horizontal? No gap or z-fighting at the wall?

## Bottles and perfume
Fake when: one smooth extrusion, cap merging into neck, floating label, liquid to the very top.
Must: (1) distinct lip, neck, shoulder, heel and punt or thick base; (2) air gap in the neck; (3) label wraps the surface with paper or foil sheen, slightly different from the glass; (4) cap with its own material, knurl or seam; (5) perfume: thick walls and base, crimped metal collar, spray head under the cap, thin dip tube to the bottom.
Numbers: 750 ml wine bottle about 30 cm tall, 7.5 cm across [t]; 330 ml beer bottle about 23 cm [t]; 500 ml water bottle about 21 cm [t]; 50 ml perfume body about 6 to 9 cm [t].
Web: lathe or rounded box; liquid as an inner mesh; studio environment with bright strips; metal parts `metalness: 1`.
Prompt: "product photography, heavy glass perfume bottle, polished metal cap, visible dip tube, strip-light reflections down both edges, plain unbranded label".
Check: Can you see the collar, the tube and the thick base? Are long highlights straight and continuous?

## Packaged goods (jar can carton)
Fake when: perfect primitive (plain cylinder or box), print with no seam or finish change, no rim.
Must: (1) can: domed base, narrower top, raised rim, pull tab, satin printed wrap over metal; (2) carton: folded gable top with sealed fin, slightly soft creased edges, matte coated card; (3) jar: thick wall, screw lid with a gap line, cream with a soft swirl; (4) small dents, scuffs or fingerprints if used.
Numbers: 330 ml can about 115 mm tall, 66 mm across [t]; 1 L carton about 70 by 70 mm, 23 cm overall [t]; 50 ml cream jar about 6 to 7 cm across [t].
Web: lathe for can and lid; canvas or image label; `clearcoat` over print.
Prompt: "packaged product on a counter, crisp printed label, folded card edges, aluminium rim highlight".
Check: Is there a rim, seam or fold on every package? Does the print follow the curve?

## Mirrors in products and rooms
Fake when: a grey or blue plate, a painted gradient, reflection from the wrong viewpoint, objects missing.
Must: (1) true planar reflection with correct parallax; (2) frame or bevel with thickness; (3) slight darkening, never brighter than the real thing; (4) faint dust or smudges; (5) rear-silvered glass shows a small gap between object and reflection at contact.
Numbers: household mirrors reflect about 85 to 95% [t]; the image sits as far behind the mirror as the object is in front [m].
Web: `createMirror()` (three `Reflector`); it renders the scene again, so keep to one or two. Fuller notes in `built.md` under Mirrors.
Prompt: "mirror showing a geometrically correct reflection of the room, thin frame, faint smudges" and verify, since generators often get it wrong.
Check: Do reflected objects line up with the real ones? Is the camera side of objects hidden and their far side shown?
