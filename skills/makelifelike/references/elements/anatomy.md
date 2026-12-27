# Anatomy

Close-up detail for people. Read `people.md` first. Tags: `[m]` established, `[t]` typical range, `[e]` estimate.

## Eyes
Fake when: a flat painted ball, pure white sclera, no blink, both eyes parallel like a doll, frozen stare.
Must: (1) both eyes aim at one target; (2) catch light matching the real light source; (3) lids wrap the ball, upper lid covers the top of the iris at rest and follows the gaze up and down; (4) domed cornea over a recessed iris, dark limbal ring; (5) off-white sclera, faint veins, pink inner corner, wet lower lid line.
Numbers: eyeball about 24 mm [m]; iris about 12 mm [m]; pupil 2 to 8 mm, smaller in bright light [m]; cornea IOR 1.376 [m]; blink 0.1 to 0.4 s, about 10 to 20 a minute [t].
Web: separate eyeball and cornea meshes (cornea: `MeshPhysicalMaterial`, low roughness); ARKit-style `eyeBlink*`, `eyeLook*`, `eyeSquint*` morph targets; rotate eye bones to the target and jump (saccade), do not glide.
Prompt: "moist eyes, natural catchlight from the window, detailed iris, faint veins, relaxed eyelids, looking at [target], natural blinking".
Check: Is gaze on something? Catch light on the lit side? At least one blink in 6 s of video?

## Eyebrows and lashes
Fake when: brows are a solid decal or mirror copies; lashes are a black stripe or evenly spaced spikes.
Must: (1) individual hairs with skin visible between; (2) brow hairs grow upward near the nose, sideways toward the temple; (3) lashes from the lid margin in irregular clumps, upper longer and curling up, lower short and sparse; (4) brows move with forehead skin, lashes with lids; (5) slight left/right difference.
Numbers: upper lashes about 8 to 12 mm [t], roughly 90 to 160 on the upper lid [t].
Web: alpha hair cards with `alphaTest` or `alphaHash`; `browInnerUp`, `browDown*`, `browOuterUp*` morphs; forehead wrinkle normal map faded in with brow raise.
Prompt: "individual eyebrow hairs, slightly uneven brows, fine separated eyelashes".
Check: Skin visible through the brows? Do lashes follow the blink?

## Ears
Fake when: a smooth disc or shell, stuck flat on the head, same colour as the cheek in backlight.
Must: (1) outer rim (helix), inner ridge (antihelix), bowl (concha), flap before the canal (tragus), lobe; (2) angled out from the skull and tilted back; (3) warm red glow when backlit; (4) shadow in the bowl and behind the ear; (5) hair falls over or tucks behind.
Numbers: about 6 to 6.5 cm tall in adults [t]; top near brow level, bottom near nose base [t]; tilted back about 15 to 20 degrees [t]; keeps lengthening slowly in old age [m].
Web: part of the head scan; transmission or thickness map for backlight glow. Do not model as a torus.
Prompt: "anatomically detailed ear, soft red translucency from backlight".
Check: Is there inner structure? Does the backlit edge glow?

## Nose
Fake when: a smooth cone, black hole nostrils, no shadow, no link to lips and cheeks.
Must: (1) bridge, tip, two wings, septum, groove to the upper lip; (2) shadow under the nose matching the key light; (3) larger pores and more shine on tip and sides; (4) slightly redder tip and wings; (5) wings lift in a sneer or hard breath.
Numbers: width about the gap between the inner eye corners, varying widely with ancestry [t].
Web: scan geometry plus roughness map (shinier tip); `noseSneer*` morphs; nostril interior dark red-brown, not pure black.
Prompt: "natural nose with pores and slight shine on the tip, soft shadow beneath".
Check: Does the nose shadow agree with the other shadows?

## Mouth lips and tongue
Fake when: lips flap open and shut like a puppet, inside is a black hole, teeth move with the lips, sound and shapes drift.
Must: (1) lips close fully on p, b, m; lower lip meets upper teeth on f, v; rounded on o, u, w; (2) jaw, cheeks and chin move too; (3) upper teeth fixed to skull, lower teeth to jaw; (4) tongue visible on th, l; (5) fine vertical lip creases, soft lip border, wet inner lip.
Numbers: speech about 4 to 6 syllables a second [t]; audio leading picture is noticed from about 45 ms, lagging from about 125 ms [m]; mouth corners roughly below the pupils at rest [t].
Web: 15 viseme set (sil PP FF TH DD kk CH SS nn RR aa E ih oh ou) plus ARKit `jawOpen`, `mouthClose`, `mouthFunnel`, `mouthPucker`, `tongueOut`; drive from phoneme timings, blend neighbours, not volume alone.
Prompt: "speaking the line '...', accurate lip sync, natural jaw and cheek movement, moist lips".
Check: Do lips close on every p, b, m? Is the mouth interior lit and shaded?

## Teeth
Fake when: one white bar, all identical, glowing inside a dark mouth, sliding through lips.
Must: (1) separate teeth with gaps and slight rotation; (2) off-white, warmer near the gum, more see-through at biting edges, canines yellower; (3) gums pink and glossy; (4) darker toward the back; (5) upper front teeth overlap lower slightly.
Numbers: adults up to 32, young children 20 [m]; upper central incisor about 8 to 9 mm wide [t].
Web: separate upper and lower meshes on head and jaw bones; ambient occlusion darkening by mouth opening; roughness low, never emissive.
Prompt: "natural slightly uneven teeth, off-white, shadowed inside the mouth".
Check: Same tooth count and shape from frame to frame?

## Neck and shoulders
Fake when: head spins on a cylinder, shoulders stay level and frozen while arms rise.
Must: (1) neck angles forward from the torso; (2) side neck muscle stands out on head turn; (3) collarbones; (4) shoulder and shoulder blade rise when the arm goes overhead; (5) eyes lead, head follows, then torso; breathing moves chest and shoulders slightly.
Numbers: shoulder bone width about 36 to 41 cm adult [t]; head turns about 70 to 90 degrees each way [t]; breathing 12 to 20 a minute at rest [m].
Web: spread turns across spine, neck and head bones; clavicle bones animated; corrective morphs at shoulder to stop skin collapse.
Prompt: "relaxed shoulders, visible collarbones, natural head turn led by the eyes, subtle breathing".
Check: Does the shoulder lift with a raised arm? No candy-wrapper twist?

## Hands and nails
Fake when: wrong finger count, sausage fingers, all fingers curl equally in parallel, object floats in the grip.
Must: (1) five fingers, thumb with two segments opposing the others; (2) knuckles, joint creases, palm lines, uneven lengths (middle longest); (3) relaxed hand curls, more toward the little finger; (4) nails set into the skin with cuticle, gloss and pale tip; (5) pads flatten and whiten where they press.
Numbers: hand length about 17 to 19 cm, close to chin-to-hairline [t]; nails grow about 3 mm a month [t].
Web: rig with three joints per finger; capture or posed grips, not one curl value; two-bone IK for the arm; contact shadow at each pad.
Prompt: "anatomically correct hands, five fingers, knuckle creases, natural grip with fingers wrapped around [object]". Keep hands large in frame or simple; avoid fast complex gestures.
Check: Five fingers on every frame? Does the object stay locked to the hand?

## Feet
Fake when: feet skate, hover, stay flat like blocks, or toes are a single mass.
Must: (1) heel strike, roll, push off with toes bending; (2) planted foot stays fixed; (3) arch off the ground on the inner side; (4) soft heel and sole flatten under weight, contact shadow; (5) shoes crease at the toes and show sole wear.
Numbers: foot length about 15% of height [t]; each foot on the ground about 60% of a walking cycle, both together twice per cycle [m].
Web: foot-lock with IK against ground height; toe bone; footprints or ripples on soft or wet ground.
Prompt: "feet firmly planted, natural heel-to-toe steps, contact shadows, no sliding".
Check: Freeze two frames of a planted foot: same position?

## Skin detail by age (baby, child, adult, elderly)
Fake when: one smooth texture for every age; old age is wrinkles painted on a young face.
Baby: very smooth, soft, rosy and blotchy, fine down, deep fat creases at wrists and thighs, little brow.
Child: smooth, faint pores, even shine, freckles, small scrapes; rounder cheeks, larger eyes relative to face.
Adult: pores, fine lines at eyes and forehead, uneven redness, stubble or peach fuzz, moles, under-eye tone.
Elderly: thinner skin, deep folds where expression creases, sagging at jowls, lids and neck, age spots, visible hand veins, thinner hair and lips.
Numbers: roughness lower (about 0.4) on oily zones, higher (about 0.6) on dry cheeks [e].
Web: separate albedo, normal and roughness per age; expression wrinkle maps; change shape, not only texture.
Prompt: "[age]-year-old, age-accurate skin texture, [freckles / fine lines / deep wrinkles and age spots], no smoothing filter".
Check: Could you guess the age from a cropped cheek or hand? Do hands and neck match the face?

## Body types and proportions
Fake when: everyone is the same mannequin scaled; children are small adults; fat or muscle is uniform inflation.
Must: (1) correct head-to-body ratio for age; (2) wrist near crotch level, fingertips mid-thigh, elbow near waist; (3) fat and muscle gather in specific places and differ by person; (4) heavier bodies walk wider and slower, soft parts lag and settle; (5) posture varies with age and build.
Numbers: height in heads: newborn about 4, age 3 about 5, age 6 about 6, age 12 about 7, adult 7 to 8 [t]; arm span about equal to height [t].
Web: MakeHuman, MetaHuman, Character Creator or Mixamo characters (check each licence); SMPL-type shape parameters (commercial use needs a licence); retarget with foot-lock, never scale a whole adult for a child.
Prompt: "[age], [height and build], realistic proportions, natural posture".
Check: Count head heights. Do the arms reach the right level?

## Sitting holding and interacting
Fake when: hovering above the chair, hands passing through objects, lifting weight with no body response, objects jumping into the hand.
Must: (1) eyes go to the object before the hand; (2) fingers shape to the object before touch; (3) contact deforms: thighs and cushion flatten, cloth bunches, pads press; (4) lean to counter weight, lean forward before standing; (5) shadows and occlusion at every contact.
Numbers: seat about 45 cm, table about 75 cm high [t]; a relaxed reach takes roughly 0.5 to 1 s [e].
Web: attach the object to the hand bone at the contact frame, detach on release; IK (`CCDIKSolver` in three.js addons); animate cushion with a morph; use motion capture for sit and stand.
Prompt: "sits with full weight on the chair, cushion compresses, picks up [object] with a firm grip, believable weight".
Check: Any gap or interpenetration at contact? Does the body react to the weight?
