#!/usr/bin/env python3
"""Run: python3 tests/test_frames.py"""
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import check_frames  # noqa: E402


def frame(x, bg=100):
    im = Image.new("RGB", (320, 180), (bg, bg, bg))
    ImageDraw.Draw(im).rectangle([x, 60, x + 40, 100], fill=(180, 90, 60))
    return im


class Frames(unittest.TestCase):
    def run_on(self, frames):
        with tempfile.TemporaryDirectory() as d:
            paths = []
            for i, im in enumerate(frames):
                paths.append(Path(d) / f"f{i}.png")
                im.save(paths[-1])
            return {(f["id"], tuple(f["frames"])) for f in check_frames.check(paths)}

    def test_clean(self):
        self.assertEqual(self.run_on([frame(i * 4) for i in range(12)]), set())

    def test_clipped_and_crushed(self):
        white, black = frame(0), frame(0)
        white.paste((255, 255, 255), (0, 0, 320, 40))
        black.paste((0, 0, 0), (0, 0, 320, 60))
        found = self.run_on([white, black])
        self.assertIn(("clipped", ("f0.png",)), found)
        self.assertIn(("crushed", ("f1.png",)), found)

    def test_frozen(self):
        found = self.run_on([frame(x) for x in (0, 4, 8, 8, 8, 12, 16)])
        self.assertEqual(found, {("frozen", ("f2.png", "f4.png"))})

    def test_popping(self):
        frames = [frame(i * 4) for i in range(8)]
        frames[4] = frame(16, bg=170)
        self.assertEqual(self.run_on(frames),
                         {("popping", ("f3.png", "f4.png")), ("popping", ("f4.png", "f5.png"))})


if __name__ == "__main__":
    unittest.main()
