import os, sys, unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scripts"))
try:
    import numpy as np
    from PIL import Image
    from camera_finish import drift, finish
except ImportError:
    raise unittest.SkipTest("needs Pillow and numpy")


class Finish(unittest.TestCase):
    def test_subtle_and_camera_like(self):
        flat = Image.new("RGB", (200, 120), (128, 128, 128))
        a = np.asarray(finish(flat), dtype=float)
        self.assertEqual(a.shape, (120, 200, 3))
        self.assertLess(abs(a[50:70, 90:110].mean() - 128), 2)          # centre keeps its level
        self.assertLess(a[:6, :6].mean(), a[50:70, 90:110].mean() - 5)  # corners fall off
        self.assertTrue(1 < a[40:80, 60:140].std() < 6)                 # noise, not mud
        self.assertFalse(np.array_equal(a, np.asarray(finish(flat, seed=1))))  # noise moves between frames
        self.assertNotEqual(drift(0, 2), drift(12, 2))


if __name__ == "__main__":
    unittest.main()
