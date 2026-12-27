#!/usr/bin/env python3
"""Load every assets/*.js module in headless Chrome and fail on any import error.
Usage: python3 smoke.py THREE_PACKAGE_DIR   (a three r188 package folder). Needs playwright."""
import functools, glob, http.server, os, shutil, sys, tempfile, threading
from playwright.sync_api import sync_playwright

here = os.path.dirname(os.path.abspath(__file__))
assets = os.path.join(here, '..', 'assets')
tmp = tempfile.mkdtemp()
for f in glob.glob(os.path.join(assets, '*.js*')): shutil.copy(f, tmp)
shutil.copytree(sys.argv[1], os.path.join(tmp, 'three'), ignore=shutil.ignore_patterns('src'))
# realism-pathtrace.js needs two packages from a CDN; it is tested on a real GPU, not here.
names = sorted(os.path.basename(f) for f in glob.glob(os.path.join(assets, '*.js')) if not f.endswith('realism-pathtrace.js'))
open(os.path.join(tmp, 'i.html'), 'w').write(
    '<script type="importmap">{"imports":{"three":"./three/build/three.module.js","three/webgpu":"./three/build/three.webgpu.js",'
    '"three/tsl":"./three/build/three.tsl.js","three/addons/":"./three/examples/jsm/"}}</script><script type="module">'
    f'const out={{}};for(const n of {names}){{try{{out[n]=Object.keys(await import("./"+n)).length}}catch(e){{out[n]="ERROR "+e.message}}}}window.out=out;</script>')
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=tmp))
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    exe = next((x for x in map(shutil.which, ('google-chrome', 'chromium', 'chromium-browser')) if x), None)
    b = p.chromium.launch(executable_path=exe); page = b.new_page()
    page.goto(f'http://127.0.0.1:{srv.server_port}/i.html'); page.wait_for_function('window.out', timeout=90000)
    out = page.evaluate('window.out'); b.close()
srv.shutdown(); shutil.rmtree(tmp)
for k, v in out.items(): print(k, v)
sys.exit(1 if any(isinstance(v, str) for v in out.values()) else 0)
