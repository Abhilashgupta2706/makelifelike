"""keep_text: render pixels come back inside the mask, photo stays outside. Needs Pillow only."""
import os, sys
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
from photo_pass import keep_text

render, photo = Image.new("RGB", (400, 200), (255, 0, 0)), Image.new("RGB", (200, 100), (0, 0, 255))
mask = Image.new("L", (400, 200), 0)
mask.paste(255, (100, 50, 200, 100))
out = keep_text(render, photo, mask)
assert out.size == photo.size
assert out.getpixel((75, 37)) == (255, 0, 0), out.getpixel((75, 37))
assert out.getpixel((10, 10)) == (0, 0, 255)
print("ok")
