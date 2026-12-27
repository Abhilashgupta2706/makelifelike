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
| Autopilot | Looks at the work, lists what is visible, fixes the biggest faults first, checks the result |
| Element library | Short written entries: nature, weather, buildings, vehicles, interiors, products, fabrics, electronics, outdoor structures, people, animals, space, movement, sound |
| three.js code | Light, soft bounce, cloth, ocean, fire, smoke, fog, splashes, rain, glass and liquids, carpets, chairs, phones, fans, towers, plants, interiors |
| Blender route | Used when Blender is found and you need a still or video. Optional |
| Scanned assets | Downloader for free CC0 files. **Not yet run against the live sites** |
| Checks | Scene checks (sizes, floating objects, materials, lights), frame checks, and a separate judge |

![Effects](docs/family-effects.jpg)
![Glass and products](docs/family-glass.jpg)
![Fabrics and chairs](docs/family-fabrics.jpg)
![Electronics and structures](docs/family-objects.jpg)

## Does it help? Measured, not assumed

The same brief (a bedroom in morning light) was built four times by fresh AIs. Three reviewers scored the images out of 10 without knowing which was which. 10 means it cannot be told from a photograph.

| | Without plugin | With plugin |
|---|---|---|
| Browser (three.js) | 4.7 | 4.0 |
| Blender | 6.0 | 7.0 |

![Four bedrooms](docs/comparison.jpg)

This is **one scene and one build each**, so treat it as a first reading. The plugin helped with Blender and did not help this browser still (an earlier run gave 5.0 against 4.7). **It does not make a web scene look like a photograph.** In the browser its main value so far is ready-made parts for many kinds of object.

## Limits

- Most element entries are written guidance, not tested code. No list covers everything.
- Rendered with software only: frame rate, WebGPU and GPU rendering are untested. The Blender script was run through the `bpy` package on Linux, not the desktop app on Windows or macOS.
- People, faces, animals and food need scanned assets, offline rendering or AI video tools to look real.
- Screenshot scripts need Python with `playwright` and `pillow`, and Chrome.

## Network and downloads

The plugin sends no data about you. The only script that goes online is `scripts/fetch_assets.py`: it contacts `api.polyhaven.com`, `dl.polyhaven.org` and `ambientcg.com`, shows what it will download and its size, and downloads nothing without `--yes`. Files go to `assets_cc0/` in your project.

## Contributing

Issues and pull requests are welcome: new element entries, corrections with a source, and renders that show an improvement.

## Licence and credit

[Apache-2.0](LICENSE). Commercial use is welcome. If you redistribute or build on this project, keep the attribution in [NOTICE](NOTICE) as the licence requires. Third-party parts are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Made something with it? A credit is appreciated, not required:

> Made with MakeLifelike by Abhilash Gupta: https://github.com/Abhilashgupta2706/makelifelike

Author: [Abhilash Gupta](https://abhilash-gupta.web.app) · [GitHub](https://github.com/Abhilashgupta2706)
