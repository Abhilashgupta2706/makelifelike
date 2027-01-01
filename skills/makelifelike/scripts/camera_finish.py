#!/usr/bin/env python3
"""Subtle real-camera traits for a finished render: lens colour fringe, corner falloff, sensor noise, and for
frame folders a small handheld drift. It does not fix lighting, materials or shapes; use it last.
    python camera_finish.py shot.png --out shot_cam.png
    python camera_finish.py frames_dir --out frames_cam --shake 1.5
Needs Pillow and numpy."""
import argparse, math, os, sys

import numpy as np
from PIL import Image


def finish(img, strength=1.0, seed=0, shift=(0.0, 0.0)):
    img = img.convert("RGB")
    w, h = img.size
    if shift != (0.0, 0.0):  # handheld: zoom in just enough that no edge shows
        pad = 1 + 2 * max(abs(shift[0]) / w, abs(shift[1]) / h)
        k = 1 / pad
        img = img.transform((w, h), Image.AFFINE, (k, 0, w * (1 - k) / 2 + shift[0], 0, k, h * (1 - k) / 2 + shift[1]),
                            resample=Image.BICUBIC)
    # lens fringe: red a little larger, blue a little smaller, zero at the centre
    planes = []
    for plane, s in zip(img.split(), (1 + 0.0007 * strength, 1.0, 1 - 0.0007 * strength)):
        k = 1 / s
        planes.append(plane.transform((w, h), Image.AFFINE, (k, 0, w * (1 - k) / 2, 0, k, h * (1 - k) / 2),
                                      resample=Image.BICUBIC))
    a = np.asarray(Image.merge("RGB", planes), dtype=np.float32) / 255.0
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    r2 = ((x - w / 2) ** 2 + (y - h / 2) ** 2) / ((w / 2) ** 2 + (h / 2) ** 2)
    a *= (1 - 0.14 * strength * r2 * r2)[..., None]
    rng = np.random.default_rng(seed)
    lum = a @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    amp = strength * (0.008 + 0.016 * (1 - lum))        # noise shows more in the dark
    noise = rng.standard_normal((h, w), dtype=np.float32) * amp
    chroma = rng.standard_normal((h, w, 3), dtype=np.float32) * (amp * 0.35)[..., None]
    a += noise[..., None] + chroma
    return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))


def drift(i, px, fps=24.0):
    t = i / fps
    return (px * (math.sin(2.1 * t) + 0.4 * math.sin(7.3 * t + 1.7)),
            px * (math.sin(1.6 * t + 0.9) + 0.4 * math.sin(6.1 * t)))


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("input")
    p.add_argument("--out", required=True)
    p.add_argument("--strength", type=float, default=1.0)
    p.add_argument("--shake", type=float, default=0.0, metavar="PIXELS", help="frame folders only")
    p.add_argument("--fps", type=float, default=24.0)
    a = p.parse_args()
    if os.path.abspath(a.out) == os.path.abspath(a.input):
        p.error("--out must differ from the input")
    if os.path.isdir(a.input):
        names = sorted(n for n in os.listdir(a.input) if n.lower().endswith((".png", ".jpg", ".jpeg")))
        if not names:
            sys.exit("no frames in " + a.input)
        os.makedirs(a.out, exist_ok=True)
        for i, n in enumerate(names):
            shift = drift(i, a.shake, a.fps) if a.shake else (0.0, 0.0)
            finish(Image.open(os.path.join(a.input, n)), a.strength, i, shift).save(os.path.join(a.out, n), quality=95)
        print("FINISH %d frames -> %s" % (len(names), a.out))
    else:
        finish(Image.open(a.input), a.strength).save(a.out, quality=95)
        print("FINISH " + a.out)


if __name__ == "__main__":
    main()
