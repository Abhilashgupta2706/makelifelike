# Element library: every real thing, one entry each

## How to use it
1. Pass ladder rungs 1 to 6 first (scale, camera, light, contact). Element entries refine rungs 7, 9 and 10. A perfect water shader under bad light still looks fake.
2. List what fills the frame. Read only the entries for the 2 to 5 biggest things, by heading (search for `## <name>`). Do not load whole folders.
3. Thing not listed? Use the method below. The list cannot hold everything: build the missing entry yourself.
4. Set one **scene state** first, and make every element obey it: sun direction and colour, wind direction and speed, wetness, season, time of day.

## Method for any element (listed or not)
1. **Reference.** One photo at about the same distance and light. No photo: say so.
2. **Size.** Real dimensions, and how many pixels it covers. Under about 20 px only silhouette, value and motion matter; 20 to 200 px add material and main parts; above 200 px add edges, joints, wear, fine texture.
3. **Light.** What lights it: sun, sky, bounce, own glow. Is it rough, glossy, metal, translucent, or a volume (smoke, cloud, water)?
4. **Touch.** What it rests on or meets, and what each does to the other: contact shadow, sinking or bending, reflection, bounce colour, dirt, wetness, wake or footprint.
5. **History.** How it was made (seams, joints, repeats) and what happened since (wear, dirt, repair), placed where the cause is.
6. **Motion.** What drives it (wind, gravity, motor, muscle) and its speed. Bigger things move more slowly: a pendulum or branch period grows with the square root of its length; a fall of h metres takes √(2h/9.81) s; video blur is a 180 degree shutter (1/48 s at 24 fps).
7. **Check.** Write yes/no facts you can see ("shadow softens away from the caster"), render, compare with the photo.

## Number tags
Unmarked or `[t]` numbers are typical ranges to start from. `[m]` established physical value. `[e]` rough estimate: tune against the reference.

## Index
Every heading, by file. Search with `grep -rn "^## " references/elements/`.

- `anatomy.md`: Eyes; Eyebrows and lashes; Ears; Nose; Mouth lips and tongue; Teeth; Neck and shoulders; Hands and nails; Feet; Skin detail by age (baby, child, adult, elderly); Body types and proportions; Sitting holding and interacting
- `animals.md`: Fur animals; Birds; Fish and reptiles; Insects and small life
- `buildings.md`: Facade; Windows and glass; Concrete and masonry; Steel structures and bridges; Interiors and furniture; City and skyline
- `built.md`: Roofs; Floors; Walls and partitions; Fences gates and stairs; Poles and overhead wires; Street furniture; Text signs and number plates; Temples monuments and ornament; Cranes and construction sites; Harbour and waterfront; Flags and curtains; Mirrors
- `change.md`: Moving camera; Changing viewing angle; Sun direction and time of day changing; Weather and season changing; Lights switching; Continuity across shots
- `fabrics-furniture.md`: Carpet and rug; Towel and terry cloth; Curtain; Cloth types; Chair types
- `fire-smoke.md`: Flame; Smoke and steam; Dust; Explosion and sparks; Wind; Fog volumes; Water splash
- `home.md`: Sofa; Bed and bedding; Wardrobes and storage; Tables and chairs; Kitchen and cooktop; Refrigerator; Washing machine; Air conditioner fan and cooler; TV and electronics; Toilet and washbasin; Bathroom shower and tiles; Curtains rugs and decor
- `lights.md`: Household lamps; Street and industrial; Neon and LED signs; Screens; Vehicle lamps; Light beams
- `motion.md`: Walking; Running; Idle and gestures; Talking and lip sync; Speaking to camera and listening; Facial expression and blinking; Animal gaits; Vehicles in motion; Falling and collisions; Cloth hair and rope in wind; Plants and water in motion
- `objects.md`: Food; Drinks and glassware; Fabric and soft things; Paper and packaging; Electronics and appliances; Tools and machinery; Clutter
- `people.md`: Whole figure; Face and skin; Eyes and teeth; Hair; Hands; Clothing; Crowds
- `plant-types.md`: Leaf anatomy and shapes; Flower anatomy and shapes; Broadleaf trees (neem mango banyan peepal oak); Palms and bamboo; Conifers; Houseplants (money plant snake plant monstera ferns); Garden flowers (rose marigold hibiscus lotus sunflower); Crops (rice wheat sugarcane cotton maize); Succulents and cacti; Climbers and hedges; Fruit and vegetable plants; Growth seasons and decay
- `plants.md`: Tree; Forest; Grass; Flowers and leaves; Moss and ground cover; Bushes; Crops and fields
- `products.md`: Glass types; Liquid in a glass; Bottles and perfume; Packaged goods (jar can carton); Mirrors in products and rooms
- `sky-weather.md`: Sun; Clear sky; Clouds; Fog and haze; Rain; Falling and lying snow; Night sky; Lightning; Twilight and blue hour; Rainbow and aurora
- `sound.md`: Sound that matches the picture
- `space.md`: Sun from space; Earth from orbit; Moon; Planets; Stars and Milky Way; Satellites; Spacecraft and stations; Lighting in vacuum
- `tech-infrastructure.md`: Smartphones; Chargers and cables; Fans; Light fittings; Satellite dish; Rooftop antenna; Cell tower; Petrol pump; Concrete and cement; Brick and plaster; Painted metal
- `terrain.md`: Mountains; Rocks and cliffs; Soil and mud; Sand and desert; Roads and paving; Caves; Volcanoes and lava
- `vehicle-interiors.md`: Dashboard and instrument cluster; Steering wheel and column; AC vents and climate controls; Infotainment screen; Seats and belts; Door trim and handles; Pedals gear and handbrake; Glass mirrors and headliner; Bus train and aircraft cabins; Auto rickshaw and two-wheeler controls
- `vehicles.md`: Cars; Two-wheelers and autos; Trucks, buses and trains; Ships and boats; Aircraft
- `water.md`: Open sea; Still water and puddles; Shore and surf; River; Waterfall and spray; Underwater; Ice

Other words for the same thing: lake, pond, pool → Still water; sea → Open sea; bike, rickshaw → Two-wheelers and autos; wire, cable → Poles and overhead wires; shop sign, billboard → Text signs and number plates; lip sync, dialogue → Talking and lip sync; time-lapse → Sun direction and time of day changing; orbit, drone shot → Moving camera.

Deeper values: `../materials.md` (colour, IOR, roughness tables), `../lighting.md`, `../camera-atmosphere-grade.md`.

## Be honest per element
Code-made real-time versions of **people, faces, animals, fur, food and close-up foliage** rarely pass as real. For these use scanned or bought assets, offline rendering, or an AI image tool, and tell the user.
