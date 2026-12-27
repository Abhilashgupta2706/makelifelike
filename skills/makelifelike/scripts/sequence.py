#!/usr/bin/env python3
"""Contact sheet of a 3D page over time, camera views and sun positions.
Usage: python3 sequence.py URL OUT.png [--times 0,1,2,3] [--views 0,1,2] [--suns 10:90,35:140,60:200]
The page provides the hooks it can (each optional, each must re-render before returning):
  window.__setTime(seconds)   window.__setView(index)   window.__setSun(elevationDeg, azimuthDeg)
  window.__ready = true after the first frame.
Missing hooks are reported, and that dimension is UNVERIFIED. Needs playwright and pillow."""
import argparse, io, shutil, sys

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('url'); ap.add_argument('out')
    ap.add_argument('--times', default='0,0.5,1,2,4'); ap.add_argument('--views', default=''); ap.add_argument('--suns', default='')
    a = ap.parse_args()
    from playwright.sync_api import sync_playwright
    from PIL import Image, ImageDraw
    rows = [('time', '__setTime', [[float(x)] for x in a.times.split(',') if x]),
            ('view', '__setView', [[int(x)] for x in a.views.split(',') if x]),
            ('sun', '__setSun', [[float(v) for v in x.split(':')] for x in a.suns.split(',') if x])]
    sheet_rows, errors = [], []
    with sync_playwright() as p:
        exe = next((x for x in map(shutil.which, ('google-chrome', 'chromium', 'chromium-browser')) if x), None)
        b = p.chromium.launch(executable_path=exe, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        page = b.new_page(viewport={'width': 960, 'height': 540})
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(a.url)
        page.wait_for_function('window.__ready === true', timeout=60000)
        for label, hook, values in rows:
            if not values: continue
            if not page.evaluate(f'typeof window.{hook} === "function"'):
                print(f'UNVERIFIED: page has no window.{hook}', file=sys.stderr); continue
            frames = []
            for v in values:
                page.evaluate(f'async (v) => {{ await window.{hook}(...v) }}', v)
                page.wait_for_timeout(150)
                im = Image.open(io.BytesIO(page.screenshot())).convert('RGB').resize((480, 270))
                ImageDraw.Draw(im).text((8, 8), f'{label} {v}', fill=(255, 255, 0))
                frames.append(im)
            sheet_rows.append(frames)
        b.close()
    for e in errors: print('PAGE ERROR:', e, file=sys.stderr)
    if not sheet_rows: sys.exit('Nothing captured: add the hooks.')
    sheet = Image.new('RGB', (480 * max(map(len, sheet_rows)), 270 * len(sheet_rows)), (128, 128, 128))
    for y, r in enumerate(sheet_rows):
        for x, im in enumerate(r): sheet.paste(im, (x * 480, y * 270))
    sheet.save(a.out); print(a.out)
    sys.exit(1 if errors else 0)

if __name__ == '__main__':
    main()
