#!/usr/bin/env python3
"""Find Blender: the program, or the bpy module in this Python. Prints JSON.
Usage: python3 find_blender.py      (exit code 0 = found one, 1 = found none)
BLENDER_PATH=/path/to/blender overrides the search."""
import glob, importlib.util, json, os, re, shutil, subprocess, sys


def candidates():
    yield os.environ.get('BLENDER_PATH')
    yield shutil.which('blender')
    home = os.path.expanduser('~')
    if sys.platform == 'win32':
        roots = [os.environ.get(k) for k in ('ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA')]
        pats = [os.path.join(r, *p, 'blender.exe') for r in roots if r for p in (
            ('Blender Foundation', 'Blender*'), ('Programs', 'Blender Foundation', 'Blender*'),
            ('Steam', 'steamapps', 'common', 'Blender'))]
    elif sys.platform == 'darwin':
        pats = [os.path.join(r, 'Blender*.app/Contents/MacOS/Blender') for r in ('/Applications', home + '/Applications')]
        pats.append(home + '/Library/Application Support/Steam/steamapps/common/Blender/Blender.app/Contents/MacOS/Blender')
    else:
        pats = ['/usr/bin/blender', '/usr/local/bin/blender', '/snap/bin/blender', '/opt/blender*/blender',
                home + '/blender*/blender', '/var/lib/flatpak/exports/bin/org.blender.Blender',
                home + '/.local/share/flatpak/exports/bin/org.blender.Blender',
                home + '/.steam/steam/steamapps/common/Blender/blender']
    for pat in pats:
        # newest version first: compare the numbers, not the text
        yield from sorted(glob.glob(pat), reverse=True,
                          key=lambda s: [int(n) for n in re.findall(r'\d+', s)])


def version(exe):
    try:
        r = subprocess.run([exe, '--version'], capture_output=True, text=True, timeout=60)
    except (OSError, subprocess.SubprocessError):
        return None
    m = re.search(r'^Blender (\d+\.\d+(\.\d+)?)', r.stdout, re.M)
    return m.group(1) if m else None


def main():
    out = {'found': False, 'blender': None, 'version': None, 'bpy_module': False, 'python': sys.executable}
    seen = set()
    for c in candidates():
        if not c or c in seen or not os.path.isfile(c):
            continue
        seen.add(c)
        v = version(c)
        if v:  # a file that does not answer --version is not a usable Blender
            out.update(blender=c, version=v)
            break
    out['bpy_module'] = importlib.util.find_spec('bpy') is not None
    out['found'] = bool(out['blender'] or out['bpy_module'])
    print(json.dumps(out, indent=2))
    return 0 if out['found'] else 1


if __name__ == '__main__':
    sys.exit(main())
