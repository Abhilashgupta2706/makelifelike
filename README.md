# MakeLifelike

Tell your AI "make this as realistic as possible". It looks at your work, lists what is in the frame, and applies the matching realism rules: light first, then materials, each element, movement, and changes of camera or sun.

For 3D (three.js, React Three Fiber and others), video, animation, 2D art and AI image or video prompts. A plugin for Claude Code; the skill folder also works as plain instructions for other AI tools.

![Ocean rendered in the browser](docs/ocean.jpg)

## Install

Claude Code. Run these **one at a time**:

```
/plugin marketplace add Abhilashgupta2706/makelifelike
```

```
/plugin install makelifelike@makelifelike
```

If the second command only opens the Discover tab, run this in a normal terminal instead:

```
claude plugin install makelifelike@makelifelike
```

Other AI tools: give them the `skills/makelifelike` folder and ask them to follow `SKILL.md`.

## Use

    /makelifelike:make-real

or just say: "use makelifelike to make this as realistic as possible".

## What is inside

| Part | What it is |
|---|---|
| How it works | Claude builds your scene its own way, then a fresh reviewer who sees only the picture lists what looks fake, and Claude fixes it. The library below is looked up when needed |
| Element library | Short written entries: nature, weather, buildings, vehicles, interiors, products, fabrics, electronics, outdoor structures, people, animals, space, movement, sound |
| three.js code | Sky, weather and night (rain, storm, snow, stars, moon, city lights, Mars), light, soft bounce, cloth, ocean, fire, smoke, fog, splashes, rain, glass and liquids, carpets, chairs, phones, fans, towers, plants, interiors |
| Blender route | **Optional.** Everything else works without Blender; when it is found and you need a still or video, it is used for higher quality |
| Scanned assets | Downloader for free CC0 files. Poly Haven tested on the live site; ambientCG search tested, download not |
| Checks | Scene checks (sizes, floating objects, materials, lights), frame checks, and a separate judge |

**Path-traced stills, no Blender.** On a computer with a real graphics card the plugin can path trace a final picture in Chrome or Edge (slow: minutes per frame). Tested on a Windows laptop with Intel Iris Xe graphics; macOS and Linux GPUs are untested.

![Sky, weather and night](docs/sky-weather-night.jpg)
![Effects](docs/family-effects.jpg)
![Glass and products](docs/family-glass.jpg)
![Fabrics and chairs](docs/family-fabrics.jpg)
![Electronics and structures](docs/family-objects.jpg)

## Does it help? Measured, not assumed

Fresh AIs built scenes, and AI reviewers scored the pictures out of 10 without knowing which was which. 10 means it cannot be told from a photograph. All tests are small, so read them as first readings.

**The current way of working (1.5.0).** Three new scenes, two builds each, three AI reviewers: plain Claude in one go 5.1, plain Claude with a second self-check pass 5.6, plugin 6.2. It costs about three agent passes instead of one, it did not win every scene (a desk at night went to plain Claude, 6.5 against 6.2), and it has not been compared with plain Claude given the same fresh reviewer, so the gain may come from the reviewer step alone.

**Outdoor scenes, with the same reviewer on both sides (1.5.1).** Four browser scenes (city avenue, rainy old town street, office at golden hour, snowy village house), three AI reviewers: plain Claude in one go 4.1, plugin in one go 4.3, plain Claude plus a fresh reviewer 4.7, plugin 4.9. The plugin won two scenes and lost two, so this is a tie: **most of the gain comes from the reviewer step, which you can use without the plugin.** The common faults on both sides were toy-like cars and people, blank background buildings and surfaces that are too clean.

**Ready-made cars and the AI photo pass (new in 1.6.0).** A blind test with AI judges (six in the first round, five in the second, where the result was already decided) comparing pictures in pairs, first on three scenes with one change at a time, then on fresh day-street builds (three per side, all nine pairings). Ready-made cars: 15 of 18 votes, then 7 of 9 pairings. Photo pass: 17 of 18 votes, then at least 8 of 9 pairings. An identical pair split 9 to 9. Judges were AI, the second round used one scene, and the photo pass was tested on one Windows laptop with an Intel Arc GPU.

**Scanned people, and writing kept readable (new in 1.7.0).** AI judges again, 18 votes each. Three Blender street scenes: scanned people beat built people 16.5 of 18, and beat the same scene with nobody in it 14 of 18, exactly the bar set beforehand, so read it as a narrow pass. Three scans, one still each. Plates and boards with random characters: readers got 100, 100 and 97 percent with `--keep` against 63, 87 and 70 percent without (the plain render: 100). The test boards floated in the air, so whether kept writing looks pasted on a real sign is not measured. The photo pass alone was also tried on a garage, a mountain road and a driveway and got 7.5 of 18: it is only shown to help on streets.

**Ready-made cars in the browser, no Blender (1.7.0).** Three three.js scenes, each built by an AI with its own cars, then the same scenes with the ready-made cars swapped in: ready-made won 17 of 18 votes. A first round was thrown out because the judges did not reject its deliberately blurred picture; the figure is from the second round, with fresh judges and a clearer spoiled picture (0 of 18). Stills only, frame rate was not measured, and in one scene the car detail textures had to be removed or the path-traced frame came out black.

**Wear, scene audit, real assets and camera finish (new in 1.8.0): not shown to beat plain Claude.** For Blender scenes: a dirt and wear pass, an audit that lists flat materials, copied or floating objects and a missing camera or light, a loader that places downloaded Poly Haven models and textured ground, and a subtle lens and sensor finish. Two small practice runs against plain Claude (same model, one build per side, six AI judges per pair): a mug won 6 of 6 and shoes on a doormat 6 of 6, a desk 4 of 6, a sand dune lost 0 of 6 and then split 3 to 3 after a fix, a campfire lost 1 of 6 and a brick wall 0 of 6. Treat the new tools as working, not as proven to look better. Walking people and video were not built.

**The reviewer step (new in 1.2.0).** Three browser scenes built by plain Claude, two follow-up builds each, two reviewers:

| First build | Same AI checks its own screenshots | A fresh reviewer lists faults, then they are fixed |
|---|---|---|
| 5.2 | 5.6 | **6.4** |

**Plugin against plain Claude, both with the reviewer step.** Same three scenes, three reviewers: scenes built with the plugin (1.1 code parts) 5.7, scenes built without it 6.6. The plugin lost on all three. Path tracing and the sky module were not part of this test.

**Four ways, first builds, no reviewer step.** Same three scenes, one build each, three reviewers: plain Claude 5.7, full plugin 5.4, plugin told to prefer scanned assets 5.1, written guidance without the code parts 5.0. The gaps are too small to separate from luck: no browser-quality gain has been shown, and removing the code parts did not help either.

**Close-up objects, eight pairs each, three reviewers.** Code an AI wrote itself against the plugin's own helpers: contact shadows 5 pairs to 2 for the AI (1 split), cloth 5 to 1 (2 split), glass 4 to 4. So for cloth and glass the plugin now tells the AI to write its own.

**The ready-made code parts.** Three browser scenes, one build each, three reviewers: 5.2 with the plugin, 5.8 without it. **They did not make browser scenes look better.** Their value is building many kinds of object quickly.

**Blender.** One bedroom, one build each: 6.0 without the plugin, 7.0 with it.

![Four bedrooms from an earlier round](docs/comparison.jpg)

## AI photo pass (optional)

Still pictures only. Needs [FastSD CPU](https://github.com/rupeshs/fastsdcpu) (MIT) and the FLUX.2 klein 4B OpenVINO model (Apache 2.0, 4.6 GB). It takes about 2 minutes a picture on an Intel Arc GPU, outputs 1024 pixels wide, can garble small text and number plates (`--keep mask.png` copies those pixels back from the render), and may soften clouds or darken the grade.

## Limits

- Most element entries are written guidance, not tested code. No list covers everything.
- Rendered with software only: frame rate, WebGPU and GPU rendering are untested. The Blender script was run through the `bpy` package on Linux, not the desktop app on Windows or macOS.
- Scanned people are frozen poses of ten adults: stills and background figures, not walking or talking. Faces in close-up, animals and food need scanned assets, offline rendering or AI video tools to look real.
- Screenshot scripts need Python with `playwright` and `pillow`, and Chrome.

## Network and downloads

The plugin sends no data about you. The script that downloads assets is `scripts/fetch_assets.py`: it contacts `api.polyhaven.com`, `dl.polyhaven.org`, `models.vinish.dev` (ready-made cars, **CC BY 4.0: you must credit "Car models by Vinish Kapoor (vinish.dev)"**), `huggingface.co` (scanned people from HSRD-100 by Digital Reality Lab, **CC BY 4.0: credit and link required**) and `ambientcg.com` (whose downloads redirect to `acg-download.struffelproductions.com`), shows what it will download and its size, and downloads nothing without `--yes`. Files go to `assets_cc0/` in your project. `scripts/photo_pass.py` runs FastSD CPU, which downloads its model from `huggingface.co` on first use. A path-traced page loads `three-gpu-pathtracer` and `three-mesh-bvh` from jsDelivr.

## Contributing

Issues and pull requests are welcome: new element entries, corrections with a source, and renders that show an improvement.

## Licence and credit

[Apache-2.0](LICENSE). Commercial use is welcome. If you redistribute or build on this project, keep the attribution in [NOTICE](NOTICE) as the licence requires. Third-party parts are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Made something with it? A credit is appreciated, not required:

> Made with MakeLifelike by Abhilash Gupta: https://github.com/Abhilashgupta2706/makelifelike

Author: [Abhilash Gupta](https://abhilash-gupta.web.app) · [GitHub](https://github.com/Abhilashgupta2706)
