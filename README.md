# MakeLifelike

Tell your AI "make this as realistic as possible". It looks at your work, lists what is in the frame, and applies the matching realism rules: light first, then materials, each element, movement, and changes of camera or sun.

For 3D (three.js, React Three Fiber and others), video, animation, 2D art and AI image or video prompts. A plugin for Claude Code; the skill folder also works as plain instructions for other AI tools.

![Ocean rendered in the browser](docs/ocean.jpg)

## Install

Claude Code:

    /plugin marketplace add Abhilashgupta2706/makelifelike
    /plugin install makelifelike@makelifelike

Claude apps: download `makelifelike.skill` from [Releases](https://github.com/Abhilashgupta2706/makelifelike/releases) and upload it as a skill.

Other AI tools: give them the `skills/makelifelike` folder and ask them to follow `SKILL.md`.

## Use

    /makelifelike:make-real

or just say: "use makelifelike to make this as realistic as possible".

## What is inside

| Part | What it is |
|---|---|
| Autopilot | Detects the tools used, renders the work, keeps a list of what is visible, fixes the biggest faults first, checks the result |
| Element library | Short entries for sky, water, fire, terrain, plants by type, buildings, vehicles and their interiors, home interiors, people and anatomy, animals, space, objects, lights, movement and speech, camera and sun changes |
| three.js code | Lighting and camera helpers, ocean with reflections, grass, sun changes, plants and flowers, interior materials and fittings |
| Judge | A separate reviewer that sees only the images |

## What to expect

It moves a scene towards realism. **It does not make a web scene look like a photograph.** Scores below are out of 10 from AI reviewers in this project's own tests, where 10 cannot be told from a camera.

| Test | Score |
|---|---|
| Harbour scene, before and after a fresh AI used the plugin | 4 → 5 |
| Plant code | 6.5 |
| Interior code: car, room | 5, 6 |

![Harbour before and after](docs/harbour-before-after.jpg)
![Potted plants](docs/plants.jpg)

| Car interior | Room |
|---|---|
| ![Car](docs/car.jpg) | ![Room](docs/room.jpg) |

- **Most element entries are written guidance, not tested code.** No list covers everything; unlisted things are handled by the method in `references/elements/INDEX.md`.
- Code was render-tested with three.js r188 on software rendering. Frame rate, WebGPU on a real graphics card and Windows were not tested.
- People, faces, animals and food need scanned assets, offline rendering or AI video tools to look real.
- The screenshot scripts need Python with `playwright` and `pillow`, and Chrome.

![Reflections, motion and three sun positions](docs/reflections-and-sun.jpg)

## Contributing

Issues and pull requests are welcome: new element entries, corrections with a source, and renders that show an improvement.

## Licence and credit

[Apache-2.0](LICENSE). Commercial use is welcome. If you redistribute or build on this project, keep the attribution in [NOTICE](NOTICE) as the licence requires. Third-party parts are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Made something with it? A credit is appreciated, not required:

> Made with MakeLifelike by Abhilash Gupta: https://github.com/Abhilashgupta2706/makelifelike

Author: [Abhilash Gupta](https://abhilash-gupta.web.app) · [GitHub](https://github.com/Abhilashgupta2706)
