#!/usr/bin/env python3
"""Screenshot a 3D page in headless Chrome so an agent can LOOK at its own render.

Usage:
  python3 capture.py URL OUT.png [--width 1280] [--height 720] [--wait 4000] [--timeout 900]
                                 [--ref REFERENCE.jpg] [--gray] [--eval "JS expression"]

  --timeout  Seconds to wait for a page that has set window.__ready = false (progressive
          renders, cloth settling). Set it false as early as the page can.
  --ref   Also writes OUT_compare.png: reference photo on the left, render on the right,
          and a greyscale row underneath (compare VALUES first, colour second).
  --gray  Also writes OUT_gray.png (the "squint test": do light and shadow read without colour?).
  --eval  Prints the JSON value of a JS expression after the page is ready,
          e.g. --eval "window.__audit" or --eval "window.__stats".

The page should set window.__ready = true after its first complete frame. If it never does,
the script waits --wait milliseconds and captures anyway.

Exit code 1 if the page logged a console error, threw, or rendered a blank (single-colour) frame.

Needs: pip install playwright pillow  (and Chrome or `playwright install chromium`).
Limits: this uses software rendering when the machine has no GPU. It is good for judging
the LOOK. It says nothing about frame rate on the user's device, and temporal effects
(TRAA, accumulation) need many frames to settle.
"""
import argparse, json, os, shutil, sys

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("url"); ap.add_argument("out")
    ap.add_argument("--width", type=int, default=1280); ap.add_argument("--height", type=int, default=720)
    ap.add_argument("--wait", type=int, default=4000)
    ap.add_argument("--timeout", type=int, default=900)
    ap.add_argument("--ref"); ap.add_argument("--gray", action="store_true"); ap.add_argument("--eval", dest="js")
    a = ap.parse_args()

    from playwright.sync_api import sync_playwright
    errors = []
    with sync_playwright() as p:
        exe = next((x for x in (shutil.which("google-chrome"), shutil.which("chromium"), shutil.which("chromium-browser")) if x), None)
        browser = p.chromium.launch(
            executable_path=exe,
            args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
                  "--enable-unsafe-webgpu", "--use-webgpu-adapter=swiftshader"])
        page = browser.new_page(viewport={"width": a.width, "height": a.height})
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" and "favicon" not in m.location.get("url", "") else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(a.url, timeout=a.timeout * 1000)
        try:
            page.wait_for_function("window.__ready === true", timeout=max(a.wait, 1000) * 6)
        except Exception:
            if page.evaluate("window.__ready === false"):  # still rendering, and says so
                try:
                    page.wait_for_function("window.__ready === true", timeout=a.timeout * 1000)
                except Exception:
                    errors.append("window.__ready never became true within --timeout")
            else:
                page.wait_for_timeout(a.wait)
        page.wait_for_timeout(300)
        page.screenshot(path=a.out, timeout=a.timeout * 1000)
        if a.js:
            print(json.dumps(page.evaluate(a.js), indent=1))
        browser.close()

    from PIL import Image, ImageOps
    img = Image.open(a.out).convert("RGB")
    stem = os.path.splitext(a.out)[0]
    blank = len(img.resize((64, 36)).getcolors(64 * 36) or []) <= 2
    if a.gray:
        ImageOps.grayscale(img).save(stem + "_gray.png")
    if a.ref:
        ref = ImageOps.fit(Image.open(a.ref).convert("RGB"), img.size)
        sheet = Image.new("RGB", (img.width * 2, img.height * 2))
        sheet.paste(ref, (0, 0)); sheet.paste(img, (img.width, 0))
        sheet.paste(ImageOps.grayscale(ref).convert("RGB"), (0, img.height))
        sheet.paste(ImageOps.grayscale(img).convert("RGB"), (img.width, img.height))
        sheet.save(stem + "_compare.png")
    for e in errors:
        print("CONSOLE ERROR:", e, file=sys.stderr)
    if blank:
        print("BLANK FRAME: the render is a single colour.", file=sys.stderr)
    sys.exit(1 if (errors or blank) else 0)

if __name__ == "__main__":
    main()
