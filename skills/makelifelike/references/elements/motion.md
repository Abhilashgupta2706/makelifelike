# Motion

Shared: keys in seconds, not frames. Weight shifts first, limbs follow, loose parts arrive last. Tags: [m] established, [t] typical, [e] estimate.

## Walking
Fake when: feet slide, body glides level, arms swing with the same-side leg, every cycle identical.
Must: heel strike, foot flat, toe-off; planted foot locked to the ground; pelvis rises over the standing leg and sways toward it; arms oppose legs.
Numbers: 1.2 to 1.4 m/s [t]; about 1.8 to 2 steps/s, so one step ≈ 12 to 13 frames at 24 fps [t]; step ≈ 0.41 × body height [e]; stance 60% of cycle, double support about 10% twice [m]; pelvis bob 3 to 5 cm, twice per cycle [t].
Web: motion-captured clip in `AnimationMixer`; set `timeScale` = ground speed / clip's own speed; foot-lock with IK (`CCDIKSolver`) on uneven ground.
Prompt: "natural walking pace, heel-to-toe steps, feet planted, weight shifting, opposite arm swing".
Check: does a planted foot stay on the same ground point across its stance frames? Do arms oppose legs? Is the head highest at mid-stance?

## Running
Fake when: a sped-up walk, never airborne, upright and stiff.
Must: a flight phase with both feet off; landing knee bends; trunk leans slightly, more when accelerating; elbows bent about 90°; hair and clothes bounce late.
Numbers: jog 2.5 to 3 m/s, run 3.5 to 5 m/s [t]; 160 to 180 steps/min, ≈ 8 to 9 frames a step at 24 fps [t]; stance under 50% of cycle [m]; body lowest at mid-stance [m]; walk turns into run near 2 m/s [m].
Web: separate run clip; cross-fade walk to run over 0.3 s with phases matched [e]; never just scale the walk.
Prompt: "running with a clear airborne phase, bent arms driving, knees absorbing impact".
Check: is there a frame with no foot touching? Is the body lowest when a foot carries it?

## Idle and gestures
Fake when: statue still, or a looping sway; arms move without the torso.
Must: breathing in chest and shoulders; small weight shifts; eyes lead head, head leads torso; a gesture has preparation, stroke, hold, return; hands rest in different poses.
Numbers: breathing 12 to 18/min at rest [m]; weight shift every 5 to 15 s [e]; gesture stroke 0.2 to 0.5 s, landing with or just before the stressed word [t].
Web: additive breathing and noise layers over a base clip (`AnimationUtils.makeClipAdditive`); vary amplitude and timing.
Prompt: "relaxed, breathing, occasional weight shift, gestures timed to speech".
Check: does anything move in every 2 s window? Are the feet still while the weight shifts?

## Talking and lip sync
Fake when: jaw flaps to loudness, lips never close, teeth float, only the mouth moves.
Must: visemes that blend; lips fully closed on p, b, m; lower lip to upper teeth on f, v; rounded on o, u; mouth shapes start before the sound; jaw, cheeks, brows and head join.
Numbers: 130 to 170 words/min [t]; about 4 to 5 syllables/s [t]; sound early is noticed beyond about 45 ms, late beyond about 125 ms (ITU-R BT.1359) [m]; aim within 1 frame.
Web: model with viseme morph targets; time them from the audio's phonemes; drive `morphTargetInfluences`, easing over 50 to 100 ms [e].
Prompt: "speaking the line in the audio, accurate lip sync, lips closing on p b m, natural jaw and cheek movement".
Check: on each p/b/m frame, are the lips shut? Step at quarter speed: does shape match sound?

## Speaking to camera and listening
Fake when: unbroken stare, frozen listener, instant replies with no breath, wrong eyeline.
Must: gaze on the lens with short breaks; a breath before a long line; head accents on stressed words; listeners watch the speaker, nod, react after the point lands; off-camera partners have a fixed eyeline.
Numbers: typical gap between turns about 0.2 s [m]; glance away 0.5 to 2 s every few seconds [e]; speakers look away more than listeners [m]; nod 0.3 to 0.6 s [e].
Web: look-at on eyes first, head following 0.1 to 0.2 s later with damping [e]; clamp eye angle and turn the head beyond it.
Prompt: "talking to the camera, natural eye contact with brief glances away" or "listening, small nods, subtle reactions".
Check: does the gaze break at least once in 8 s? Does the listener move? Do two-shot eyelines meet?

## Facial expression and blinking
Fake when: no blinks or metronome blinks, smile with dead eyes, mirrored halves, expression switching in one frame.
Must: irregular blinks, both eyes, upper lid doing the travel; small eye jumps (saccades) with held fixations; a felt smile raises cheeks and narrows eyes; slight asymmetry; expressions start, peak and fade.
Numbers: 10 to 20 blinks/min at rest [t]; blink 0.1 to 0.4 s, closing faster than opening [m]; saccade 20 to 100 ms [m]; fixation 0.2 to 0.6 s [t]; smile onset about 0.5 s or more [e].
Web: ARKit-style blendshapes; random blink intervals of 2 to 6 s [e]; lids follow eye pitch.
Prompt: "natural irregular blinking, subtle micro-movements, genuine expression reaching the eyes".
Check: is there a blink within 8 s? Do lids cover part of the iris? Do the eyes join the smile?

## Animal gaits
Fake when: legs move in the wrong order, paws skate, spine rigid, big animals skitter.
Must: walk (dog, cat, horse) left hind, left fore, right hind, right fore; trot in diagonal pairs; gallop with a suspension phase and, in dogs and cats, a flexing spine; head, tail and ears react.
Numbers: horse walk ≈ 1.5 to 1.8 m/s, trot 3 to 4, canter 4 to 7, gallop 10 to 15 [t]; wingbeats: hummingbird about 50 Hz, pigeon 5 to 9, large gull about 3 [t]; bigger means slower cycles [m].
Web: rigged mocap or bought clips; match `timeScale` to speed; flocks need per-animal phase offsets.
Prompt: name the gait: "horse at a trot, diagonal pairs", "dog walking, four-beat".
Check: do footfalls match the gait's order? Are flock members out of step with each other?

## Vehicles in motion
Fake when: wheels sliding, no body movement, turns like a turntable, instant starts and stops.
Must: wheels roll with travel; squat on acceleration, dive on braking, roll outward in turns; front wheels steer, rear follow a tighter path; two-wheelers lean inward; boats pitch with waves; aircraft bank to turn.
Numbers: wheel rev/s = v / (π × D) [m], so 50 km/h on 0.65 m ≈ 6.8 [m]; everyday acceleration 1.5 to 3 m/s², hard braking 7 to 9 [t]; lean angle = atan(v² / (r × g)) [m].
Web: integrate speed; wheel angle += distance / radius; damped spring for body pitch and roll; blur spokes (fast wheels strobe backward at 24 fps).
Prompt: "wheels rotating to match speed, suspension compressing, smooth heavy acceleration".
Check: does a tyre mark stay with the road? Does the nose dip when stopping? Are fast wheels blurred?

## Falling and collisions
Fake when: constant fall speed, soft landing for heavy things, objects intersecting, everything bouncing alike.
Must: acceleration downward; spin kept in air; contact deforms, chips, splashes or throws dust; friction and settling; both bodies react by mass.
Numbers: fall time √(2h/9.81) s, impact speed √(2 × 9.81 × h) [m], so 1 m ≈ 0.45 s ≈ 11 frames; rebound height = e² × h, with restitution e: basketball ≈ 0.8, clay or sandbag ≈ 0 [t].
Web: `RapierPhysics` addon or Rapier directly, fixed 1/60 s step, continuous collision for fast bodies; bake and replay for repeatable takes.
Prompt: "accelerating fall, weighty impact, debris and settle".
Check: do gaps between frames grow while falling? Is each bounce lower? Anything passing through anything?

## Cloth hair and rope in wind
Fake when: rubbery, sine wave in unison, ignores body movement, passes through shoulders.
Must: one scene wind direction with gusts; fixed end still, free end moves most; lag and overshoot when the body stops; folds keep length (no stretching).
Numbers: 2 to 3 m/s stirs loose hair; 4 to 5 holds light flags out; 6 to 8 lifts dust and loose paper; 11 to 14 sways large branches, umbrellas hard to hold; 14+ walking gets harder [t]; drag grows with speed² [m]; hanging swing period 2π√(L/9.81) s [m].
Web: verlet particles with distance constraints for flags and rope, or vertex shader weighted by distance from the anchor; collision capsules on the body; baked simulation for hero cloth.
Prompt: "hair and clothes moving in a steady breeze from the left, gusting".
Check: does everything blow the same way? Do tips move more than roots? Does it keep moving after a stop?

## Plants and water in motion
Fake when: whole tree rocks like a toy, grass in lockstep, water texture scrolling, waves that stay put.
Must: trunk barely, branches slower, leaves quick; gusts travel across grass as a visible wave; water has several wave sizes and directions; ripples spread from contacts; flow goes round obstacles.
Numbers: large tree sway about 0.2 to 0.5 Hz, small branches 1 to 2, leaves faster [e]; deep-water wave length = 9.81 × T² / 2π, speed = 9.81 × T / 2π [m]; a 2 s wave is 6.2 m long [m].
Web: layered vertex wind (trunk, branch, leaf) with world-position phase; Gerstner or FFT waves with those speeds; flow maps for rivers.
Prompt: "gusts rippling through grass, branches swaying at different rates, water moving with natural wave spread".
Check: at 3 times 0.5 s apart, are neighbouring plants in different poses? Do crests travel, long ones faster?
