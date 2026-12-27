/**
 * Sky and weather states for three.js r188 (WebGLRenderer). One call sets sky, sun or moon light,
 * image-based sky fill, fog, exposure and particles so they agree with each other. No downloads.
 *
 *   const sky = setSky(renderer, scene, 'golden-hour', { fit: { min: [-5, 0, -5], max: [5, 3, 5] } });
 *   each frame: sky.update(t); renderer.render(scene, camera);
 *   before another state: sky.dispose();
 *
 * Names: clear-day, golden-hour, overcast, rain, thunderstorm, snow, fog, night-stars, moonlit,
 * city-night, mars-day, mars-sunset. One state at a time per scene.
 * Common opts: elevation, azimuth (degrees, see sunDirection in realism-kit), fit (shadow box),
 * center [x,y,z] (where particles and city props sit), visibilityM, exposureBias, particles (false = off), tier.
 * Returns { update(t), dispose(), name, sun, wet, direction, flashAt(t) (thunderstorm), thunderDelay }.
 * "wet" true: make your own materials wet too (darker, lower roughness); particles alone look fake.
 *
 * Geometry and timing values are real; colours, light ratios and exposures are art-directed to read well
 * on screen, not radiometry (night is exposed far brighter than the eye sees).
 */
import * as THREE from 'three';
import { addSun, sunDirection } from './realism-kit.js';
import { createRain } from './realism-effects.js';

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let v = Math.imul(s ^ (s >>> 15), 1 | s);
    v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}

/* zenith/horizon: display sRGB. sun: DirectionalLight intensity. skyE: sky light on flat ground (kit units). */
const STATES = {
  'clear-day': { el: 48, az: 120, zenith: 0x3f74c4, horizon: 0xbfd6ea, k: 0.5, kelvin: 5600, wb: 5600, sun: 3.3, skyE: 0.6, exposure: 0.6, vis: 30000, disc: 0.53, glow: [0xfff1d6, 0.35], clouds: 0.18 },
  'golden-hour': { el: 7, az: 35, zenith: 0x4f6f9e, horizon: 0xe8b47e, k: 0.55, kelvin: 3200, wb: 5200, sun: 2.8, skyE: 0.5, exposure: 0.75, vis: 12000, disc: 0.53, glow: [0xffb056, 0.85], clouds: 0.25, cloudCol: [0xf0b27a, 0x8a7488] },
  'overcast': { el: 45, az: 120, zenith: 0x8b939c, horizon: 0xbcc1c6, k: 0.7, kelvin: 6500, wb: 6500, sun: 0.12, skyE: 1.7, exposure: 0.6, vis: 8000, clouds: 1, cloudCol: [0xc6cbd0, 0x7f8791] },
  'rain': { el: 40, az: 120, zenith: 0x606973, horizon: 0x8e969e, k: 0.7, kelvin: 7000, wb: 6500, sun: 0.08, skyE: 1.2, exposure: 0.65, vis: 1500, clouds: 1, cloudCol: [0x8a929b, 0x4a515b], wet: true },
  'thunderstorm': { el: 35, az: 120, zenith: 0x1d232e, horizon: 0x4a525e, k: 0.8, kelvin: 7500, wb: 6500, sun: 0.04, skyE: 0.5, exposure: 0.8, vis: 900, clouds: 1, cloudCol: [0x4d5662, 0x141922], wet: true },
  'snow': { el: 25, az: 130, zenith: 0x7f8a97, horizon: 0xaeb5bd, k: 0.8, kelvin: 7000, wb: 6500, sun: 0.25, skyE: 1.3, exposure: 0.55, vis: 600, clouds: 0.9, cloudCol: [0xbcc2c9, 0x848d99] },
  'fog': { el: 25, az: 40, zenith: 0xaeb6bd, horizon: 0xb9bfc4, k: 1.2, kelvin: 6000, wb: 6000, sun: 0.3, skyE: 1.2, exposure: 0.55, vis: 120, glow: [0xfff6e6, 0.18] },
  'night-stars': { el: 40, az: 120, zenith: 0x070b17, horizon: 0x172034, k: 0.6, kelvin: 7000, wb: 5500, sun: 0.05, skyE: 0.1, exposure: 1.0, vis: 20000, stars: 5000, milky: 1, night: true },
  'moonlit': { el: 28, az: 14, zenith: 0x10213f, horizon: 0x334766, k: 0.6, kelvin: 4100, wb: 3500, sun: 0.45, skyE: 0.12, exposure: 1.0, vis: 15000, stars: 1200, milky: 0.15, moon: true, night: true, clouds: 0.15, cloudCol: [0x44577a, 0x1a2740] },
  'city-night': { el: 50, az: 100, zenith: 0x0d1120, horizon: 0x5a4a44, k: 0.45, kelvin: 4100, wb: 4500, sun: 0.04, skyE: 0.16, exposure: 1.0, vis: 2500, stars: 120, night: true, city: true, clouds: 0.3, cloudCol: [0x4a3d3a, 0x1c1a24] },
  // Mars: sunlight about 43% of Earth's, sun disc about 0.35 deg. Dust: butterscotch day sky, blue halo at sunset.
  'mars-day': { el: 45, az: 40, zenith: 0x8f6a4a, horizon: 0xd2a878, k: 0.6, kelvin: 5200, wb: 5400, sun: 2.3, skyE: 0.7, exposure: 0.65, vis: 6000, disc: 0.35, glow: [0xf0dcc0, 0.3], mars: true },
  'mars-sunset': { el: 4, az: 20, zenith: 0x4a3a36, horizon: 0x9a7862, k: 0.6, kelvin: 7500, wb: 5500, sun: 1.3, skyE: 0.55, exposure: 1.0, vis: 5000, disc: 0.35, glow: [0x8fbcf2, 1.0], wide: true, mars: true },
};
export const SKY_STATES = Object.keys(STATES);

const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i=0;i<5;i++){ s += a*vn(p); p = p*2.03 + 17.1; a *= 0.5; } return s; }
`;

const DOME_VS = /* glsl */`
varying vec3 vDir;
void main(){ vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }
`;

const DOME_FS = /* glsl */`
uniform vec3 zenith, horizonLin, horizonOut, glowCol, cloudLit, cloudDark, sunDir, lightDir, flashDir;
uniform float gain, k, glow, wide, discR, clouds, milky, flash, time, haze, moonOn, moonR, phaseA, envPass;
uniform sampler2D moonMap;
varying vec3 vDir;
${NOISE}
void main(){
  vec3 d = normalize(vDir);
  float y = max(d.y, 0.0);
  vec3 col = mix(horizonLin, zenith, pow(y, k));
  float mu = max(dot(d, sunDir), 0.0);
  col += glowCol * glow * (wide > 0.5 ? pow(mu, 40.0)*0.8 + pow(mu, 500.0) : pow(mu, 12.0)*0.3 + pow(mu, 180.0)*0.7);

  if (milky > 0.0) {
    // great circle tilted across the sky; bright bulge in one direction, dark dust lane along the middle
    vec3 n = normalize(vec3(0.75, 0.62, -0.22)), c = normalize(cross(n, vec3(0,1,0))), e = cross(n, c);
    float lat = dot(d, n), lon = atan(dot(d, e), dot(d, c));
    vec2 q = vec2(lon*11.0, lat*24.0);
    float bulge = exp(-pow(lon - 0.5, 2.0)*1.4);
    float band = exp(-pow(lat/(0.11 + 0.07*bulge), 2.0));
    float tex = pow(fbm(q), 2.0)*2.6;
    float dust = smoothstep(0.42, 0.72, fbm(q*0.8 + 9.0)) * exp(-pow(lat/0.05, 2.0));
    col += vec3(0.055, 0.058, 0.072) * milky * band * tex * (0.6 + 1.6*bulge) * (1.0 - 0.85*dust) * smoothstep(0.02, 0.3, d.y) * (1.0 - envPass);
  }

  if (discR > 0.0 && envPass < 0.5) {
    float a = acos(clamp(dot(d, sunDir), -1.0, 1.0));
    col += (wide > 0.5 ? vec3(0.85, 0.92, 1.0) : glowCol) * 30.0 * (1.0 - smoothstep(discR*0.9, discR*1.1, a));
  }
  if (moonOn > 0.5 && envPass < 0.5) {
    vec3 right = normalize(cross(sunDir, vec3(0,1,0))), up = cross(right, sunDir);
    vec2 p = vec2(dot(d, right), dot(d, up)) / moonR;
    float r2 = dot(p, p);
    if (dot(d, sunDir) > 0.0 && r2 < 1.0) {
      vec3 nrm = vec3(p, sqrt(1.0 - r2));
      vec3 L = vec3(sin(phaseA), 0.0, -cos(phaseA));
      float lit = max(dot(nrm, L), 0.0);
      float ls = lit / (lit + nrm.z + 1e-3) * 2.0; // Lommel-Seeliger: full moon is flat, no limb darkening
      float alb = pow(texture2D(moonMap, p*0.5 + 0.5).r, 1.8) * 1.5;
      vec3 m = vec3(1.0, 0.97, 0.92) * alb * ls * 1.05 + vec3(0.004, 0.006, 0.01) * alb; // + faint earthshine
      col = mix(col + m, m + col*0.6, smoothstep(1.0, 0.9, r2));
    }
    col += vec3(0.05, 0.065, 0.09) * pow(max(dot(d, sunDir), 0.0), 600.0) * (0.5 - 0.5*cos(phaseA));
  }

  if (clouds > 0.0 && d.y > 0.0) {
    vec2 p = d.xz / (d.y + 0.09) * 1.3 + vec2(time*0.012, time*0.004);
    float n = fbm(p + 1.2*vec2(fbm(p*0.7), fbm(p*0.7 + 5.2)));
    float cover = clouds >= 0.89 ? 1.0 : smoothstep(0.62 - clouds*0.4, 0.88 - clouds*0.4, n);
    float shade = smoothstep(0.3, 0.72, fbm(p*1.7 + 3.0));
    vec3 cc = mix(cloudDark, cloudLit, clouds >= 0.89 ? shade : 1.0 - smoothstep(0.45, 0.8, n)*0.7);
    cc += glowCol * glow * pow(mu, 8.0) * 0.25;
    col = mix(col, cc, cover * smoothstep(0.0, 0.18, d.y));
  }
  if (flash > 0.0) col += vec3(0.55, 0.62, 0.85) * flash * (0.05 + pow(max(dot(d, flashDir), 0.0), 14.0)) * (0.35 + fbm(d.xz*9.0 + d.y*4.0));

  if (d.y < 0.0) col = mix(horizonLin, horizonLin*0.25, smoothstep(0.0, -0.3, d.y));
  // measured skylight is far less saturated than a sky looks: desaturate the lighting copy only
  if (envPass > 0.5) col = mix(vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))), col, 0.45);
  gl_FragColor = vec4(col * gain, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // the horizon band is blended to the fog colour after tone mapping, exactly as three.js fogs objects
  gl_FragColor.rgb = mix(gl_FragColor.rgb, horizonOut, (1.0 - smoothstep(0.0, haze, d.y)) * step(0.0, d.y) * (1.0 - envPass));
}
`;

/* Procedural near side of a moon: maria, then craters with raised bright rims, a few ray systems. Not the real map. */
function moonTexture(seed) {
  const n = 256, r = rng(seed), a = new Float32Array(n * n);
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7 + seed) * 43758.5453; return s - Math.floor(s); };
  const vnoise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
    return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
  };
  const maria = [[-0.3, 0.42, 0.28], [0.2, 0.4, 0.2], [0.42, 0.12, 0.22], [0.62, -0.12, 0.15], [-0.55, 0.05, 0.3], [-0.2, -0.3, 0.18], [0.68, 0.32, 0.1]];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i / n * 2 - 1, y = j / n * 2 - 1;
    const w = (vnoise(x * 5, y * 5) - 0.5) * 0.25 + (vnoise(x * 13, y * 13) - 0.5) * 0.12;
    let sea = 0;
    for (const [cx, cy, cr] of maria) sea = Math.max(sea, THREE.MathUtils.smoothstep(cr - Math.hypot(x - cx, y - cy) + w, -0.06, 0.08));
    a[j * n + i] = 0.62 - 0.3 * sea + (vnoise(x * 24, y * 24) - 0.5) * 0.12 + (vnoise(x * 60, y * 60) - 0.5) * 0.08;
  }
  const craters = Array.from({ length: 420 }, () => [r() * 2 - 1, r() * 2 - 1, 0.008 + 0.075 * r() ** 4]);
  craters.push([-0.12, -0.72, 0.075], [-0.32, 0.14, 0.06]); // two young ray craters
  craters.forEach(([cx, cy, cr], idx) => {
    const rays = idx >= craters.length - 2, reach = rays ? 9 : 1.5;
    const x0 = Math.max(0, Math.floor((cx - cr * reach + 1) / 2 * n)), x1 = Math.min(n - 1, Math.ceil((cx + cr * reach + 1) / 2 * n));
    const y0 = Math.max(0, Math.floor((cy - cr * reach + 1) / 2 * n)), y1 = Math.min(n - 1, Math.ceil((cy + cr * reach + 1) / 2 * n));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const dx = i / n * 2 - 1 - cx, dy = j / n * 2 - 1 - cy, q = Math.hypot(dx, dy) / cr, k = j * n + i;
      if (q < 0.8) a[k] -= 0.06; else if (q < 1.25) a[k] += 0.11 * (1 - Math.abs(q - 1.02) / 0.23);
      if (rays && q > 1 && q < reach) a[k] += 0.22 * Math.max(0, vnoise(Math.atan2(dy, dx) * 9, idx) - 0.45) * (1 - q / reach) * 2;
      if (rays && q < 1.6) a[k] += 0.12;
    }
  });
  const d = new Uint8Array(n * n);
  for (let i = 0; i < d.length; i++) d[i] = THREE.MathUtils.clamp(a[i], 0, 1) * 255;
  const t = new THREE.DataTexture(d, n, n, THREE.RedFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

/* Stars: many faint, few bright (count below magnitude m grows about 10^(0.5 m)), blue-white to orange. */
function createStars(count, seed) {
  const r = rng(seed), pos = [], col = [], size = [];
  const n = new THREE.Vector3(0.75, 0.62, -0.22).normalize(), v = new THREE.Vector3(), c = new THREE.Color();
  while (size.length < count) {
    const y = r(), a = r() * Math.PI * 2, s = Math.sqrt(1 - y * y);
    v.set(s * Math.cos(a), y, s * Math.sin(a));
    if (count > 1000 && r() < 0.4) v.addScaledVector(n, -v.dot(n) * (0.8 + 0.2 * r())).normalize(); // crowd the band
    if (v.y < 0.02) continue;
    const mag = Math.max(-1, 6 + 2 * Math.log10(r() + 1e-6));
    const b = THREE.MathUtils.clamp(Math.pow(10, -0.22 * (mag - 2)), 0.06, 1.6) * THREE.MathUtils.smoothstep(v.y, 0.02, 0.25);
    const u = r();
    c.set(u < 0.2 ? 0xbcd0ff : u < 0.75 ? 0xffffff : u < 0.9 ? 0xffedc8 : 0xffcf9a).multiplyScalar(b);
    pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); size.push(mag < 1.5 ? 3 : mag < 3.5 ? 2.2 : 1.5);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('size', new THREE.Float32BufferAttribute(size, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, dpr: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 color; attribute float size; uniform float time, dpr; varying vec3 vC;
      void main(){ vC = color * (1.0 + 0.25*(1.0 - position.y)*sin(time*5.0 + position.x*300.0 + position.z*170.0));
        gl_PointSize = size*dpr; vec4 p = projectionMatrix*vec4(mat3(viewMatrix)*position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `varying vec3 vC; void main(){ float a = 1.0 - smoothstep(0.25, 0.5, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(vC*a, 1.0); #include <colorspace_fragment>
      }`.replace('#include', '\n#include'),
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  p.onBeforeRender = (rd) => { m.uniforms.dpr.value = rd.getPixelRatio(); };
  return p;
}

/* Falling flakes (about 1 m/s, mixed sizes, swirling) in a box, animated on the GPU. */
function createSnow(count, box, seed) {
  const r = rng(seed), a = new Float32Array(count * 3), b = new Float32Array(count);
  for (let i = 0; i < count; i++) { a.set([r(), r(), r()], i * 3); b[i] = r(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(b, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, h: { value: 600 }, box: { value: new THREE.Vector3(...box) } }, transparent: true, depthWrite: false,
    vertexShader: `attribute float seed; uniform float time, h; uniform vec3 box; varying float vA;
      void main(){ float v = 0.7 + 0.6*seed;
        vec3 p = vec3((position.x - 0.5)*box.x + 0.25*sin(time*0.9 + seed*40.0) + 0.1*sin(time*2.3 + seed*90.0),
          fract(position.y - time*v/box.y)*box.y, (position.z - 0.5)*box.z + 0.25*cos(time*0.7 + seed*55.0));
        vec4 mv = modelViewMatrix*vec4(p, 1.0);
        float px = (0.012 + 0.026*seed*seed) * h * projectionMatrix[1][1] * 0.5 / max(-mv.z, 0.3);
        gl_PointSize = clamp(px, 1.0, 24.0); vA = clamp(px, 0.35, 1.0); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying float vA; void main(){ float a = (1.0 - smoothstep(0.15, 0.5, length(gl_PointCoord - 0.5)))*vA*0.9;
        gl_FragColor = vec4(vec3(0.86, 0.89, 0.94), a); }`,
  });
  const p = new THREE.Points(g, m), size = new THREE.Vector2();
  p.frustumCulled = false;
  p.onBeforeRender = (rd) => { m.uniforms.h.value = rd.getDrawingBufferSize(size).y; };
  return p;
}

/* Jagged channel from cloud to ground with one dominant side branch. Returns a ribbon geometry facing `face`. */
function boltGeometry(seed, top, bottom, face) {
  const r = rng(seed), pos = [], side = new THREE.Vector3();
  const path = (a, b, jag, depth) => {
    let pts = [a, b];
    for (let l = 0; l < depth; l++) {
      const next = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const m = pts[i - 1].clone().lerp(pts[i], 0.5), len = pts[i - 1].distanceTo(pts[i]) * jag;
        m.x += (r() - 0.5) * len; m.y += (r() - 0.5) * len * 0.4; m.z += (r() - 0.5) * len;
        next.push(m, pts[i]);
      }
      pts = next;
    }
    return pts;
  };
  const ribbon = (pts, w0, w1) => {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      side.subVectors(b, a).cross(face).normalize();
      const s0 = side.clone().multiplyScalar(THREE.MathUtils.lerp(w0, w1, (i - 1) / pts.length));
      const s1 = side.clone().multiplyScalar(THREE.MathUtils.lerp(w0, w1, i / pts.length));
      for (const v of [a.clone().add(s0), a.clone().sub(s0), b.clone().add(s1), b.clone().add(s1), a.clone().sub(s0), b.clone().sub(s1)]) pos.push(v.x, v.y, v.z);
    }
  };
  const main = path(top, bottom, 0.55, 6), w = top.distanceTo(bottom) * 0.0025;
  ribbon(main, w, w * 0.6);
  for (const [at, scale] of [[0.3, 0.55], [0.55, 0.22], [0.15, 0.18]]) {
    const from = main[Math.floor(main.length * at)];
    const end = from.clone().add(new THREE.Vector3((r() - 0.5) * 2, -1, r() - 0.5).multiplyScalar((from.y - bottom.y) * scale));
    ribbon(path(from, end, 0.6, 5), w * 0.45, w * 0.05);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

/* Generic blocks with lit windows plus street lamps. Stands 30 m and more from the centre. */
function createCity(seed) {
  const r = rng(seed), group = new THREE.Group();
  const windows = () => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 64, 128);
    for (let j = 0; j < 16; j++) for (let i = 0; i < 8; i++) {
      if (r() > 0.28) continue;
      x.globalAlpha = 0.35 + 0.65 * r();
      x.fillStyle = r() < 0.75 ? '#ffc477' : '#dbe8ff'; // warm 2700-3000 K homes, some cool offices
      x.fillRect(i * 8 + 2, j * 8 + 2, 4, 5);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter;
    return t;
  };
  const mats = [0, 1, 2, 3].map(() => new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.85, emissive: 0xffffff, emissiveMap: windows(), emissiveIntensity: 1.3 }));
  const roof = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.9 });
  const geo = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < 90; i++) {
    const a = r() * Math.PI * 2, d = 45 + r() * 110, w = 5 + r() * 6, h = 6 + r() ** 2 * 32, m = mats[i % 4];
    const b = new THREE.Mesh(geo, [m, m, roof, roof, m, m]);
    b.scale.set(w, h, w);
    b.position.set(Math.sin(a) * d, h / 2, Math.cos(a) * d);
    group.add(b);
  }
  const gc = document.createElement('canvas'); gc.width = gc.height = 64;
  const x = gc.getContext('2d'), grd = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,240,210,1)'); grd.addColorStop(0.12, 'rgba(255,200,130,0.5)'); grd.addColorStop(1, 'rgba(255,170,90,0)');
  x.fillStyle = grd; x.fillRect(0, 0, 64, 64);
  const glow = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(gc), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  glow.map.colorSpace = THREE.SRGBColorSpace;
  const pole = new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.6, metalness: 0.5 });
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.09, 4.5, 8);
  [[-5, 2], [5, 8], [-5, 14], [5, 20], [-5, 26], [5, -4]].forEach(([px, pz], i) => {
    const p = new THREE.Mesh(poleGeo, pole); p.position.set(px, 2.25, pz); group.add(p);
    const s = new THREE.Sprite(glow); s.position.set(px, 4.6, pz); s.scale.setScalar(1.8); group.add(s);
    if (i < 3 || i === 5) { const l = new THREE.PointLight(0xffbd7a, 30, 18, 2); l.position.set(px, 4.4, pz); group.add(l); }
  });
  return group;
}

/** Set up one sky/weather state. See the header for names, options and the return value. */
export function setSky(renderer, scene, name, opts = {}) {
  const base = STATES[name];
  if (!base) throw new Error(`setSky: unknown state "${name}". Use one of: ${SKY_STATES.join(', ')}`);
  const s = { ...base };
  const el = opts.elevation ?? s.el, az = opts.azimuth ?? s.az, seed = opts.seed ?? 11;
  const centre = new THREE.Vector3(...(opts.center ?? [0, 0, 0]));
  const prev = { fog: scene.fog, env: scene.environment, envI: scene.environmentIntensity, exposure: renderer.toneMappingExposure, tone: renderer.toneMapping };
  if (renderer.toneMapping === THREE.NoToneMapping) renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = s.exposure * (opts.exposureBias ?? 1);

  const dir = sunDirection(el, az);
  // Moon: phase 0 new, 0.25 first quarter, 0.5 full. Brightness falls much faster than the lit area
  // (Allen's phase law: a quarter moon gives only about 1/10 of full-moon light).
  const phase = opts.phase ?? 0.5, phaseA = phase * Math.PI * 2;
  let sunI = s.sun;
  if (s.moon) {
    const alpha = Math.abs(0.5 - ((phase % 1) + 1) % 1) * 360;
    sunI *= Math.pow(10, -0.4 * (0.026 * alpha + 4e-9 * alpha ** 4));
  }

  const horizon = new THREE.Color(s.horizon), zenith = new THREE.Color(s.zenith);
  const fog = new THREE.FogExp2(horizon.clone(), 2 / (opts.visibilityM ?? s.vis));
  scene.fog = fog;

  const moonMap = s.moon ? moonTexture(seed) : null;
  const uniforms = {
    zenith: { value: zenith }, horizonLin: { value: horizon.clone() }, horizonOut: { value: new THREE.Vector3() },
    glowCol: { value: new THREE.Color(s.glow ? s.glow[0] : 0) }, glow: { value: s.glow ? s.glow[1] : 0 }, wide: { value: s.wide ? 1 : 0 },
    cloudLit: { value: new THREE.Color(s.cloudCol?.[0] ?? 0xffffff) }, cloudDark: { value: new THREE.Color(s.cloudCol?.[1] ?? 0xaab6c6) },
    sunDir: { value: dir }, lightDir: { value: dir }, flashDir: { value: new THREE.Vector3(0, 0.3, 1) }, flash: { value: 0 },
    gain: { value: 1 / s.exposure }, k: { value: s.k }, clouds: { value: opts.clouds ?? s.clouds ?? 0 }, milky: { value: s.milky ?? 0 },
    // discs: real angular size; opts.discScale / opts.moonScale enlarge them (1 = true size)
    discR: { value: s.disc ? THREE.MathUtils.degToRad(s.disc / 2) * (opts.discScale ?? 1) : 0 },
    moonOn: { value: s.moon ? 1 : 0 }, moonR: { value: Math.sin(THREE.MathUtils.degToRad(0.26) * (opts.moonScale ?? 1)) }, phaseA: { value: phaseA }, moonMap: { value: moonMap },
    time: { value: 0 }, haze: { value: name === 'fog' ? 0.7 : s.vis < 2000 ? 0.3 : 0.09 }, envPass: { value: 0 },
  };
  const domeGeo = new THREE.SphereGeometry(1, 48, 24);
  const domeMat = new THREE.ShaderMaterial({ uniforms, vertexShader: DOME_VS, fragmentShader: DOME_FS, side: THREE.BackSide, depthWrite: false, fog: false });
  const dome = new THREE.Mesh(domeGeo, domeMat);
  dome.name = 'Sky';
  dome.frustumCulled = false;
  dome.renderOrder = -1000;
  dome.userData.noContactShadow = true;
  const tmp = new THREE.Color();
  dome.onBeforeRender = (rd) => {
    fog.color.getRGB(tmp, rd.getRenderTarget() ? THREE.ColorManagement.workingColorSpace : rd.outputColorSpace);
    uniforms.horizonOut.value.set(tmp.r, tmp.g, tmp.b);
  };

  // Sky light: filter the same dome (without discs and stars), scaled so flat ground receives about skyE.
  uniforms.envPass.value = 1;
  uniforms.gain.value = 1;
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(domeGeo, domeMat));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(envScene);
  pmrem.dispose();
  uniforms.envPass.value = 0;
  uniforms.gain.value = 1 / s.exposure;
  const w = 2 / (s.k + 2); // cosine-weighted mean of sin(elevation)^k
  const mean = horizon.clone().lerp(zenith, w);
  if (uniforms.clouds.value >= 0.89) mean.copy(uniforms.cloudLit.value).lerp(uniforms.cloudDark.value, 0.5);
  const lum = Math.max(0.2126 * mean.r + 0.7152 * mean.g + 0.0722 * mean.b, 1e-4);
  scene.environment = target.texture;
  // by day, cap it so wet ground and metals do not reflect a sky brighter than the one drawn
  scene.environmentIntensity = s.night ? s.skyE / lum : Math.min(s.skyE / lum, 1.6 / s.exposure);

  const group = new THREE.Group();
  group.name = 'SkyRig';
  group.add(dome);
  scene.add(group);

  const sun = addSun(scene, {
    direction: dir, kelvin: s.kelvin, whiteBalance: s.wb, intensity: sunI, tier: opts.tier, softness: opts.softness,
    shadows: s.sun > 0.2 || name === 'thunderstorm',
    fit: opts.fit && new THREE.Box3(new THREE.Vector3(...opts.fit.min), new THREE.Vector3(...opts.fit.max)),
  });

  const updaters = [];
  if (s.stars) {
    const stars = createStars(s.stars, seed);
    group.add(stars);
    updaters.push((t) => { stars.material.uniforms.time.value = t; });
  }
  const particles = opts.particles !== false;
  if (particles && (name === 'rain' || name === 'thunderstorm')) {
    const rain = createRain({ width: 18, depth: 18, height: 9, count: name === 'rain' ? 2600 : 3800, speed: 8, wind: new THREE.Vector2(name === 'rain' ? 0.8 : 3, 0), seed });
    rain.group.position.copy(centre);
    rain.group.traverse((o) => { if (o.material) o.material.color.multiplyScalar(name === 'rain' ? 0.8 : 0.45); });
    group.add(rain.group);
    updaters.push(rain.update);
  }
  if (particles && name === 'snow') {
    const snow = createSnow(9000, [28, 12, 28], seed);
    snow.position.copy(centre);
    group.add(snow);
    updaters.push((t) => { snow.material.uniforms.time.value = t; });
  }
  if (s.city && opts.city !== false) {
    const city = createCity(seed);
    city.position.copy(centre);
    group.add(city);
  }

  const api = {
    name, sun, direction: dir.clone(), wet: !!s.wet,
    update(t) { uniforms.time.value = t; for (const f of updaters) f(t); },
    dispose() {
      scene.remove(group, sun, sun.target);
      const seen = new Set();
      const free = (x) => { if (x && !seen.has(x)) { seen.add(x); x.dispose(); } };
      group.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        if (o.isLight) o.dispose();
        if (!o.isSprite) free(o.geometry); // sprites share one geometry owned by three.js
        for (const m of [].concat(o.material ?? [])) { free(m.map); free(m.emissiveMap); free(m); }
      });
      free(moonMap);
      sun.dispose();
      target.dispose();
      group.clear();
      scene.fog = prev.fog; scene.environment = prev.env; scene.environmentIntensity = prev.envI;
      renderer.toneMappingExposure = prev.exposure; renderer.toneMapping = prev.tone;
    },
  };

  if (name === 'thunderstorm') {
    // A strike every `interval` seconds: a few return strokes inside about 0.4 s. Thunder lags about 3 s per km.
    const interval = opts.interval ?? 7, distance = opts.distance ?? 1200;
    const boltAz = THREE.MathUtils.degToRad(opts.boltAzimuth ?? 12);
    const boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xdfe6ff).multiplyScalar(6), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
    const bolt = new THREE.Mesh(new THREE.BufferGeometry(), boltMat);
    bolt.frustumCulled = false;
    group.add(bolt);
    let strike = -1;
    const strikeAt = (i) => {
      const r = rng(seed * 31 + i), a = boltAz + (i ? (r() - 0.5) * 0.9 : 0);
      const hit = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(160); // drawn near, sized to subtend like a far strike
      bolt.geometry.dispose();
      bolt.geometry = boltGeometry(seed + i, hit.clone().add(new THREE.Vector3((r() - 0.5) * 40, 75, 0)), hit, hit.clone().normalize());
      bolt.position.copy(centre);
      const to = hit.clone().setY(45).normalize();
      uniforms.flashDir.value.copy(to);
      // the flash light comes from the bolt, so shadows point away from it
      sun.position.copy(sun.target.position).addScaledVector(to, sun.position.distanceTo(sun.target.position));
    };
    api.flashAt = (t) => {
      const u = ((t % interval) + interval) % interval;
      return [0, 0.11, 0.26].reduce((v, start, i) => v + (u >= start ? [1, 0.7, 0.45][i] * Math.exp(-(u - start) / 0.045) : 0), 0);
    };
    api.thunderDelay = distance / 343;
    updaters.push((t) => {
      const i = Math.floor(t / interval), f = api.flashAt(t);
      if (i !== strike) { strike = i; strikeAt(i); }
      bolt.visible = f > 0.05;
      boltMat.opacity = Math.min(1, f * 1.5);
      uniforms.flash.value = f;
      sun.intensity = s.sun + 2.5 * f;
    });
  }

  api.update(opts.time ?? 0);
  return api;
}
