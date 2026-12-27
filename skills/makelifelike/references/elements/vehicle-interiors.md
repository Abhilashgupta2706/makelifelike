# Vehicle interiors: cabins and controls

Drive side first: India, UK and Japan drive on the left with the driver on the right; USA and most of Europe mirror this. Keep it the same in every shot.

## Dashboard and instrument cluster
Fake when: one smooth black plastic, random dial numbers, lit gauges with the car off.
Must: several finishes (grained plastic, gloss black, fabric or stitched leather), part lines, airbag seam, dust, hooded cluster with speedometer, tachometer or power meter, fuel and temperature.
Numbers: analogue speed dial sweep about 220 to 270° [t]; idle about 700 to 900 rpm on petrol [t]. Units km/h in India and Europe, mph in USA and UK [m].
Web: grain normal map, clearcoat lens over emissive dials, windscreen env reflection.
Prompt: "grained dashboard plastic, hooded instrument cluster, dust in the seams, daylight from windscreen".
Check: do needle, speed and road motion agree? yes/no

## Steering wheel and column
Fake when: perfect torus, centred in the cabin, hands hovering.
Must: thick rim with seam or stitching, spokes, horn and airbag hub, two stalks, polish where hands rest, column entering the dash; fingers wrap the rim.
Numbers: car wheel about 35 to 40 cm across, bus or truck about 45 to 50 cm [t].
Web: separate glossier roughness at grip zones. Stalk sides vary by market and maker: follow the reference.
Prompt: "worn leather steering wheel, hands gripping, stalks behind, right-hand drive" (or left).
Check: does the wheel turn with the front wheels and the car's path? yes/no

## AC vents and climate controls
Fake when: painted slots, no depth, knobs without markings.
Must: recessed vents with movable slats and a thumb tab, dark duct behind, chrome or matte surround; knobs or buttons with fan, temperature, airflow, recirculation and defrost icons; dust on slats.
Numbers: knob about 3 to 5 cm, slat gap about 1 cm [e].
Web: real slat geometry, AO inside, backlit icons as emissive only when powered.
Prompt: "close-up car AC vent, adjustable slats, dark duct depth, fine dust, knurled knobs".
Check: can you see into the vent behind the slats? yes/no

## Infotainment screen
Fake when: floating glow, garbled icons, screen as bright as daylight outside.
Must: bezel, glass with fingerprints and reflections over the picture, legible real words, mount or flush fit; dims at night; older cars have a radio with small display and buttons.
Numbers: about 7 to 12 in diagonal, 16:9 or wider [t].
Web: canvas texture under a glossy clearcoat layer; composite UI text in post for generated video.
Prompt: "dashboard touchscreen with reflections and fingerprints, simple navigation map".
Check: do reflections stay visible over the lit picture? yes/no

## Seats and belts
Fake when: rigid smooth shells, occupant sinking through or hovering, no belt while driving.
Must: bolsters, stitching, headrest on posts, creases under weight; belt from pillar across shoulder and chest to buckle, lap strap low. Indian cars often add seat covers, towel or bead cushion.
Numbers: belt webbing about 5 cm wide [t]; seat cushion about 50 cm wide [e].
Web: sheen on fabric, clearcoat low on leather, baked compression creases.
Prompt: "stitched seats with creases, seatbelt across chest, buckle fastened".
Check: does the belt lie on the body and end in a buckle? yes/no

## Door trim and handles
Fake when: flat panel, no handle, door with zero thickness.
Must: armrest, inner pull handle, window switches or a hand crank (older and base models), speaker grille, bottle pocket, weather seal, lock knob or tab; scuffs on the lower trim.
Numbers: open door shell about 10 to 20 cm thick [e].
Web: bevels, two or three materials, contact AO in pockets.
Prompt: "car door trim, armrest, window switches, speaker grille, scuffed lower panel".
Check: is there a way to open the door and the window? yes/no

## Pedals gear and handbrake
Fake when: two pedals in a manual, gear knob without pattern, feet through pedals.
Must: manual has clutch, brake, accelerator from left to right in both drive sides [m]; automatic has brake and accelerator, plus P R N D. Rubber pads worn, floor mats with grit, gear boot, handbrake lever or electric switch.
Numbers: gear and handbrake sit between the front seats in most cars [t].
Web: worn roughness on pads and knob, shadowed footwell.
Prompt: "manual gear lever with shift pattern, worn rubber pedals, dusty floor mat".
Check: does pedal count match the gearbox? yes/no

## Glass mirrors and headliner
Fake when: no windscreen reflections, mirrors showing sky only or the camera's view, bare metal roof.
Must: faint dashboard reflection on the windscreen, wiper arc clean inside a dusty screen, black dotted frit edge, interior mirror, sun visors, fabric headliner, dome lamp, grab handles. Indian cars may have a dashboard idol or hanging charm.
Numbers: glass reflects about 4% per face head-on [m].
Web: render targets or planar reflection for mirrors; thin transmissive glass with grime map.
Prompt: "view through windscreen, faint dash reflections, rear-view mirror showing road behind".
Check: does each mirror show the correct reversed view behind? yes/no

## Bus train and aircraft cabins
Fake when: identical empty seats, perfectly still, endless clean tube.
Must: bus has grab rails, straps, stop bells, scratched windows. Indian trains: sleeper coaches with barred windows, ceiling fans and tiered berths; AC coaches with sealed windows and curtains; Western trains have facing or row seats and luggage racks. Aircraft: overhead bins, oval windows with shades, seatback tables, belt signs.
Numbers: economy seat pitch about 71 to 81 cm [t]; A320 cabin about 3.7 m wide, 737 about 3.5 m [m].
Web: instanced seats with varied recline, items and passengers; shared sway on loose things.
Prompt: "lived-in cabin, passengers and bags, window light moving across seats".
Check: do straps and passengers sway together? yes/no

## Auto rickshaw and two-wheeler controls
Fake when: car wheel in an auto, chain-drive controls on a scooter, rider not touching grips.
Must: auto has a handlebar, single front wheel, driver centred on a bench, fare meter, open sides, canvas or vinyl hood, rear passenger bench; common petrol and CNG types shift by twisting the left grip with clutch lever. Motorcycle: clutch lever left, front brake and throttle right, left foot gear, right foot brake (modern standard). Scooter: two hand brake levers, no gear pedal. Western scooters and bikes follow the same layout.
Numbers: auto about 2.6 × 1.3 × 1.7 m [t]; handlebar about 60 to 80 cm wide [t].
Web: cables as tubes, mirrors on stalks, worn grips.
Prompt: "inside Indian auto rickshaw, handlebar, fare meter, driver's hands on grips".
Check: are hands on grips and feet on pegs or floor? yes/no
