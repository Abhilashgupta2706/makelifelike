#!/usr/bin/env python3
"""Report which tools, entry files and assets a project uses. It does NOT list what is on screen: render for that.
Usage: python3 detect.py PROJECT_DIR"""
import json, os, sys

SKIP = {'node_modules', '.git', 'dist', 'build', '.next', 'Library', 'Temp', 'Binaries', 'Intermediate', '__pycache__', '.venv', 'venv'}
ASSETS = {'.glb', '.gltf', '.fbx', '.obj', '.usdz', '.hdr', '.exr', '.ktx2', '.blend', '.png', '.jpg', '.jpeg', '.webp', '.mp4', '.mov', '.wav', '.mp3'}
PKGS = ['three', '@react-three/fiber', '@babylonjs/core', 'babylonjs', 'playcanvas', 'aframe', 'remotion', 'gsap', 'pixi.js', 'phaser']

def main(root):
    out = {'tools': {}, 'entry_files': [], 'assets': {}, 'uses_three_in': []}
    for d, dirs, files in os.walk(root):
        dirs[:] = [x for x in dirs if x not in SKIP]
        for f in files:
            p = os.path.join(d, f); rel = os.path.relpath(p, root); ext = os.path.splitext(f)[1].lower()
            if f == 'package.json':
                try:
                    j = json.load(open(p, encoding='utf-8'))
                    deps = {**j.get('dependencies', {}), **j.get('devDependencies', {})}
                    out['tools'].update({k: deps[k] for k in PKGS if k in deps})
                except (OSError, ValueError): pass
            if f == 'project.godot': out['tools']['godot'] = rel
            if ext == '.uproject': out['tools']['unreal'] = rel
            if f == 'ProjectVersion.txt': out['tools']['unity'] = rel
            if ext == '.blend': out['tools']['blender'] = 'files present'
            if ext == '.html': out['entry_files'].append(rel)
            if ext in ASSETS: out['assets'].setdefault(ext, []).append(rel)
            if ext in {'.js', '.ts', '.jsx', '.tsx', '.html'} and os.path.getsize(p) < 2_000_000:
                t = open(p, encoding='utf-8', errors='ignore').read()
                if "from 'three'" in t or 'from "three"' in t or '@react-three' in t: out['uses_three_in'].append(rel)
    tp = os.path.join(root, 'node_modules', 'three', 'package.json')
    if 'three' not in out['tools'] and os.path.isfile(tp):
        out['tools']['three'] = json.load(open(tp, encoding='utf-8')).get('version')
    out['assets'] = {k: {'count': len(v), 'first': v[:8]} for k, v in out['assets'].items()}
    out['entry_files'] = out['entry_files'][:20]; out['uses_three_in'] = out['uses_three_in'][:40]
    print(json.dumps(out, indent=1))

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '.')
