# People

Viewers spot a wrong human instantly. Real-time code-made people do not pass. Use scanned or rigged assets, offline rendering, or AI image tools, or keep them small, turned away or in motion.
Close-up parts, age and contact detail: `anatomy.md`.

## Whole figure
Must: true proportions (adult height about 7 to 8 heads), weight on a leg with hips and shoulders tilted, feet planted with contact shadow, no sliding; clothes that obey gravity; asymmetry.
Motion: walk about 1.4 m/s, about 2 steps a second; idle breathing and weight shift. Use motion capture.
Prompt: "full body, realistic adult proportions, weight on one leg, feet planted with contact shadows, natural walk, candid posture".
Check: feet do not slide.

## Face and skin
Must: subsurface scattering (warm soft shadow edge, red ears when backlit); pores, fine lines, uneven colour, moles; oilier forehead and nose, matte cheeks; slight asymmetry.
Numbers: IOR about 1.4; roughness 0.35 to 0.65 [t]; cover the full range of real skin tones with matching undertone.
Prompt: "natural skin texture, visible pores, uneven tone, no retouching, 85 mm portrait, window light".
Check: side light shows texture; it does not look waxed.

## Eyes and teeth
Must: sharp catch light matching the light source; wet line at lower lid; iris under a domed cornea; sclera off-white and shadowed by the upper lid; both eyes converge on the target; teeth uneven, not pure white, darker at the back.
Prompt: "moist eyes with a natural catchlight, both looking at the same point, slightly uneven off-white teeth".
Check: gaze lands on something.

## Hair
Must: strands and clumps with flyaways, soft hairline, anisotropic highlight band, shadow on the face; moves with wind and head.
Web: hair cards from an asset. Offline: strand hair shader.
Prompt: "individual strands, flyaway hairs, soft natural hairline, hair moving gently in the wind".
Check: hairline is not a hard edge.

## Hands
Must: five fingers, three segments (thumb two), knuckle creases, nails; grip presses into the object and shades it.
Prompt: "anatomically correct hands, five fingers, knuckle creases, natural grip on the object".
Check: count fingers on every frame, especially in AI output.

## Clothing
Must: folds from joints and hanging points, seams and hems with thickness, weave at close range, wear at cuffs and knees, sheen on fabric edges.
Numbers: roughness 0.6 to 0.95; sheen for velvet and cotton.
Prompt: "real fabric weave, folds at elbows and knees, visible seams and hems, slight wear".
Check: folds start somewhere.

## Crowds
Must: varied height, build, clothes, pose and timing; groups and gaps, people looking different ways. Far off, silhouette and motion are enough.
Prompt: "candid crowd, varied ages, builds and clothing, uneven spacing, people looking different ways".
Check: no two twins visible together.
