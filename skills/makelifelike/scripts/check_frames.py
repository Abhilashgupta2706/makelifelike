#!/usr/bin/env python3
"""Check a rendered frame sequence for clipped, crushed, frozen or popping frames (PIL only).

Usage: check_frames.py FRAMES_DIR_or_files... [--json]
Exit code: 0 clean, 1 findings, 2 bad input.
"""
import argparse
import json
import re
import sys
from pathlib import Path

from PIL import Image, ImageChops

EXT = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff"}


def natural(p):
    return [int(t) if t.isdigit() else t for t in re.split(r"(\d+)", p.name)]


def share(hist, lo, hi):
    return sum(hist[lo:hi + 1]) / max(1, sum(hist))


def check(paths, clip=0.05, crush=0.20, frozen=3, pop=0.08, pop_ratio=4.0):
    """Return findings [{id, frames, message}].

    clip/crush: share of pixels at >=254 luma-max or <=2; frozen: run of identical frames;
    pop: minimum share of strongly changed pixels, also pop_ratio times the median change.
    """
    out, prev, sizes, changed, identical = [], None, set(), [], []
    for path in paths:
        with Image.open(path) as im:
            rgb = im.convert("RGB")
        sizes.add(rgb.size)
        r, g, b = rgb.split()
        top = ImageChops.lighter(ImageChops.lighter(r, g), b).histogram()
        for fid, value, limit, word in (("clipped", share(top, 254, 255), clip, "blown out"),
                                        ("crushed", share(top, 0, 2), crush, "pure black")):
            if value > limit:
                out.append({"id": fid, "frames": [path.name], "message": f"{value:.0%} of pixels are {word}"})
        if prev is not None:
            if prev.size != rgb.size:
                raise ValueError(f"frame size changes at {path.name}")
            diff = ImageChops.difference(prev, rgb)
            identical.append(max(hi for _, hi in diff.getextrema()) <= 1)
            small = diff.convert("L").resize((min(160, rgb.width), min(90, rgb.height)), Image.BOX)
            changed.append(share(small.histogram(), 25, 255))
        prev = rgb

    start = None
    for i, same in enumerate(identical + [False]):
        if same and start is None:
            start = i
        elif not same and start is not None:
            if i - start + 1 >= frozen:
                out.append({"id": "frozen", "frames": [paths[start].name, paths[i].name],
                            "message": f"{i - start + 1} identical frames"})
            start = None

    # compare each change with the typical one, so steady fast motion is not a pop
    moving = sorted(c for c, same in zip(changed, identical) if not same)
    median = moving[(len(moving) - 1) // 2] if moving else 0.0
    base = median if len(moving) > 1 else 0.0
    for i, c in enumerate(changed):
        if c > pop and c > base * pop_ratio:
            out.append({"id": "popping", "frames": [paths[i].name, paths[i + 1].name],
                        "message": f"{c:.0%} of the picture jumps in one frame (typical {median:.1%}); a cut is fine"})
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("inputs", nargs="+", type=Path)
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--clip", type=float, default=0.05)
    ap.add_argument("--crush", type=float, default=0.20)
    ap.add_argument("--frozen", type=int, default=3)
    ap.add_argument("--pop", type=float, default=0.08)
    a = ap.parse_args(argv)
    paths = []
    for p in a.inputs:
        paths += sorted((f for f in p.iterdir() if f.suffix.lower() in EXT), key=natural) if p.is_dir() else [p]
    try:
        if not paths:
            raise ValueError("no frames found")
        found = check(paths, a.clip, a.crush, a.frozen, a.pop)
    except (OSError, ValueError) as e:
        print(f"error: {e}", file=sys.stderr)
        return 2
    if a.json:
        print(json.dumps(found, indent=1))
    else:
        for f in found:
            print(f"{f['id']}: {' -> '.join(f['frames'])}: {f['message']}")
        print(f"{len(paths)} frames, {len(found)} findings")
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main())
