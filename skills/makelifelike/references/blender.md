# The Blender route

Contents: 1 When to use it · 2 Without Blender · 3 Find it · 4 Run it · 5 What the pass does · 6 After the render · 7 Tested

## 1. When to use it

Use it when the result can be a rendered image or animation and quality matters most: interiors, product shots, hero images, cloth, glass, soft bounced light. Cycles traces light paths, so bounce light, soft shadows and refraction come out right without tricks.

Do not use it when:
- the user needs a live, interactive scene (website, game, viewer). Stay in their engine; Blender only helps by baking light or preparing assets (`other-tools.md`);
- the project is Unity, Unreal or Godot and must stay there;
- the style is flat, toon or low-poly on purpose;
- render time does not fit: a CPU needs minutes per 1080p frame, so long animations need a GPU.

## 2. Without Blender

Blender is optional. The rest of this skill (ladder, element entries, scene recipes, audit, judge) works in three.js, other engines, AI prompts and 2D with no Blender. Do not tell the user to install it as a condition for help. If it would clearly do better than their route, say so once and carry on with what they have.

## 3. Find it

```
python3 scripts/find_blender.py
```

It prints JSON: `blender` (program path), `version`, `bpy_module` (importable in that Python). Exit code 1 means neither was found. Set `BLENDER_PATH` for an unusual install. On Windows use `python` or `py`.

With neither, and only if the user agrees to the download (several hundred MB): install Blender from blender.org, or `pip install bpy` into a virtual environment. Each bpy release supports one Python version only (bpy 5.3 installed on Python 3.13); `uv venv -p 3.13 DIR` fetches a matching Python.

## 4. Run it

```
blender -b scene.blend -P scripts/blender_realism.py -- --out shot.png
blender -b -P scripts/blender_realism.py -- --input model.glb --out shot.png
python scripts/blender_realism.py --input model.glb --out shot.png      # with pip bpy
```

In PowerShell call the found program with `&`, for example `& "C:\...\blender.exe" -b ...`.

Useful options (`-- --help` lists all):

| Option | Use |
|--------|-----|
| `--material "Bed*=fabric"` | Repeatable. Presets: fabric, wood, glass, metal, ceramic, concrete |
| `--width --height --samples` | Test small (960x540, 48), then render final |
| `--sun-elevation --sun-azimuth --sun-strength` | One sun; low elevation gives long warm light. `--sun-strength 0` leaves lights alone |
| `--keep-world` | Keep the file's HDRI instead of the built sky |
| `--exposure --white-balance` | Fix brightness and colour cast after looking |
| `--lens --fstop --focus NAME` | 35 mm rooms, 50 to 85 mm products; DOF only with `--fstop` |
| `--bevel 0.004` | Edge radius in metres, `0` turns it off |
| `--wear 0.5` | Crevice dirt, grime near the ground, soft patches, uneven gloss on every material (not glass or lamps) |
| `--vary "Tree*"` | Random turn and size for copies (object origins at the base) |
| `--audit` | Print what still gives the scene away, without rendering |
| `--save out.blend` | Keep the changed scene. The input file itself is refused |

The summary line starting `REALISM` lists every material name and any rule that matched nothing. Read it, write the `--material` rules, run again. Material names are not guessed.

## 5. What the pass does

- Cycles with denoising, a GPU if Blender finds one, otherwise CPU.
- AgX view transform.
- A sun lamp of real angular size (reuses an existing sun) and a physical sky without a second sun disc.
- Presets set roughness, metallic, transmission, coat, sheen and a fine bump sized in metres. Existing textures and base colours stay; wood, fabric, metal and concrete add mild colour variation to plain colours.
- A bevel on edges sharper than 40 degrees, limited by the thickness of the part. Meshes with their own bevel, subdivision or cloth are left alone.
- Without a camera it frames the whole model from outside. Inside a room, place a camera in the file first.

It does not model, unwrap, add textures, simulate cloth or add window lights. Do those in the scene (a cloth simulation, an area light in each window opening, scanned CC0 textures for anything near the camera). Scale must be metres.

A file from someone else: the script opens `--input` blends with embedded scripts disabled. `blender -b FILE` follows the user's own Blender preference, so prefer `--input` for untrusted files.

Downloaded models: `scripts/load_asset.py` places and scatters them from a scene script. Real trees are heavy (hundreds of thousands of triangles): copies share one mesh, so scatter copies, never duplicate the data.

## 6. After the render

Look at the image. Compare with the reference photograph, fix the largest fault, render again. The judge loop in `team-and-judges.md` applies unchanged. The presets are a starting point: procedural noise does not replace scanned textures.

## 7. Tested

Tested on Linux, CPU only, with pip `bpy` 5.3.1: a `.blend` and a `.glb` input, and `find_blender.py` with and without bpy. **Not tested:** the `blender -b` program, Windows, macOS, GPU rendering, Blender older than 5.3.
