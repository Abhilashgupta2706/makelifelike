# Animals

Same warning as people: code-made animals read as toys. Use real assets or AI video for heroes.

## Fur animals
Fake when: smooth tube body, plush-toy coat, feet skating, legs bending like human legs, constant stare.
Must: (1) correct skeleton: dogs and cats walk on toes, cows and horses on hooves; the backward "knee" on the hind leg is the ankle; (2) walk order hind left, front left, hind right, front right; trot moves diagonal pairs; (3) fur flows nose to tail with length changing by body part, broken outline; (4) wet nose and eyes with catch light; (5) ears, tail, breathing and weight shift when idle; dirt on legs and belly.
Numbers: take body size and stride from footage of the same species and breed; cattle get up hind end first [m].
Web: rigged glTF with authored walk and idle clips; `AnimationMixer`, match clip speed to ground speed; shell layers or fur cards; hero close-ups need a scan or offline hair curves.
Prompt: "real [breed], wildlife footage, individual fur strands, natural gait, breathing, ears twitching, 200 mm lens".
Check: Is the outline fuzzy? Do planted paws stay put? Is the leg order right?

## Birds
Must: layered feathers, hard beak gloss, thin legs with grip; in flight, wing tips bend and blur; flocks with uneven spacing and phase. Far birds: moving shapes are enough.
Prompt: "wildlife footage of [species], layered feathers, natural wing beats with motion blur, uneven flock spacing".
Check: wing beats are not in sync.

## Fish and reptiles
Fake when: a stiff body sliding along, scales as a flat repeating stamp, dry plastic surface, no water around the fish.
Must: (1) fish: a side-to-side wave growing toward the tail, which drives it; fins paddle and ripple; (2) snakes: the body follows the path the head took; lizards: sprawled legs, spine bending side to side, bursts and stillness; (3) overlapping scales that change size by body part, glints shifting with angle; (4) darker back, paler belly; (5) underwater: blue-green fade, caustics, particles; no blinking in fish or snakes [m].
Numbers: a fish advances roughly 0.6 to 0.8 body lengths per tail beat [t].
Web: bend vertices with a travelling sine in the vertex shader, amplitude rising tailward; `InstancedMesh` with random phase for shoals; `iridescence` and `clearcoat` on `MeshPhysicalMaterial`.
Prompt: "underwater footage of a [species], tail-driven swimming, glinting scales, suspended particles" or "macro of a [reptile], detailed scales, still then sudden movement".
Check: Does the tail drive the motion? Do glints change as it turns?

## Insects and small life
Must: only near the camera or as moving specks; translucent wings; erratic paths; macro depth of field.
Prompt: "macro footage of [insect], translucent veined wings, shallow depth of field, erratic movement".
Check: they cast a tiny contact shadow when landed.
