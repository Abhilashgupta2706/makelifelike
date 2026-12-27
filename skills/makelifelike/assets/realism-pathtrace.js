// Path-traced final stills for a three.js (WebGLRenderer) scene: real bounce light and soft shadows, no Blender.
// Needs a real GPU. Import map (tested versions; 0.0.24+ of the path tracer may not export the WebGL tracer):
//   "three-mesh-bvh":       "https://cdn.jsdelivr.net/npm/three-mesh-bvh@0.7.8/build/index.module.js"
//   "three-gpu-pathtracer": "https://cdn.jsdelivr.net/npm/three-gpu-pathtracer@0.0.23/build/index.module.js"
//   "three/examples/jsm/":  same folder as "three/addons/"
// Scene rules: MeshStandardMaterial / MeshPhysicalMaterial only (no custom shaders); light with Directional,
// Point, Spot, RectArea lights and an equirectangular environment texture (not HemisphereLight, not a PMREM map);
// turn InstancedMesh into real meshes.
// Traps seen with 0.0.23: give each mesh ONE material (material arrays get shifted); bumpMap is ignored; the
// environment lookup swaps x and z compared with Vector3.setFromSpherical, so check where your sun lands.
// The first render compiles shaders for minutes on a laptop GPU. On Windows use Direct3D 11 (render.mjs does).
import { WebGLPathTracer, DenoiseMaterial } from 'three-gpu-pathtracer';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export function gpuName(renderer) {
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
}

// Resolves to { ok, gpu, reason }. When ok is false, render the scene the normal way instead.
export async function pathTrace(renderer, scene, camera, {
  samples = 600, bounces = 8, tiles = 3, denoise = true, allowSoftware = false, onProgress,
} = {}) {
  const gpu = gpuName(renderer);
  if (!allowSoftware && /swiftshader|llvmpipe|software|basic render/i.test(gpu)) {
    return { ok: false, gpu, reason: 'no real GPU (software renderer)' };
  }
  let lost = false;
  const onLost = (e) => { e.preventDefault(); lost = true; };
  renderer.domElement.addEventListener('webglcontextlost', onLost);
  try {
    const pt = new WebGLPathTracer(renderer);
    pt.tiles.set(tiles, tiles); // small GPU jobs, so the OS does not reset the driver
    pt.bounces = bounces;
    pt.filterGlossyFactor = 0.5; // fewer fireflies
    pt.renderDelay = 0; pt.minSamples = 1; pt.fadeDuration = 0; pt.dynamicLowRes = false;
    pt.setScene(scene, camera);
    while (pt.samples < samples && !lost) {
      pt.renderSample();
      onProgress?.(pt.samples, samples);
      await new Promise((r) => requestAnimationFrame(r));
    }
    if (lost) return { ok: false, gpu, reason: 'WebGL context lost; try more tiles or a smaller canvas' };
    if (denoise) {
      const quad = new FullScreenQuad(new DenoiseMaterial({ map: pt.target.texture, sigma: 2.5, threshold: 0.06, kSigma: 1.0 }));
      renderer.setRenderTarget(null);
      quad.render(renderer);
      quad.material.dispose(); quad.dispose();
    }
    return { ok: true, gpu, reason: '' };
  } catch (error) {
    return { ok: false, gpu, reason: String(error.message || error) };
  } finally {
    renderer.domElement.removeEventListener('webglcontextlost', onLost);
  }
}
