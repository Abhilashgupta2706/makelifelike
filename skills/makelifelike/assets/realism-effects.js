// Fire, smoke, ground fog, water splash and rain for three.js r188 (WebGLRenderer).
// Every factory returns { group, update(t) }; t is seconds and the result depends only on t.
// Volumes (fire, smoke, fog) are raymarched in a box. So that solid objects inside or in front
// of a box hide it correctly, use the depth pre-pass:
//   const depth = createVolumeDepth(renderer, scene, camera, [fire, smoke, fog]);
//   each frame: fx.update(t); depth.render(); renderer.render(scene, camera);
// Without it, volumes are depth-tested on the box faces only (keep objects out of the box).
// Parent groups may be moved and uniformly scaled.
import * as THREE from 'three';

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let v = Math.imul(s ^ (s >>> 15), 1 | s);
    v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}

let noiseTex;
function noise3D() {
  if (noiseTex) return noiseTex;
  const n = 32, r = rng(7), d = new Uint8Array(n * n * n);
  for (let i = 0; i < d.length; i++) d[i] = r() * 256;
  noiseTex = new THREE.Data3DTexture(d, n, n, n);
  noiseTex.format = THREE.RedFormat;
  noiseTex.minFilter = noiseTex.magFilter = THREE.LinearFilter;
  noiseTex.wrapS = noiseTex.wrapT = noiseTex.wrapR = THREE.RepeatWrapping;
  noiseTex.unpackAlignment = 1;
  noiseTex.needsUpdate = true;
  return noiseTex;
}

const VERT = `
varying vec3 vLocal; varying vec3 vWorld;
void main() {
  vLocal = position;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const HEAD = `
precision highp sampler3D;
uniform sampler3D uNoise; uniform sampler2D uDepth; uniform float uHasDepth;
uniform mat4 uProjInv; uniform vec2 uRes; uniform vec3 uCam, uHalf; uniform float uTime;
varying vec3 vLocal; varying vec3 vWorld;
float n3(vec3 p) { return texture(uNoise, p / 32.0).r; }
float fbm(vec3 p) { return 0.5*n3(p) + 0.27*n3(p*2.03+7.1) + 0.15*n3(p*4.11+3.7) + 0.08*n3(p*8.3+1.3); }
// ray against the box, clipped by scene depth
bool span(out vec3 rd, out float t0, out float t1) {
  rd = normalize(vLocal - uCam);
  vec3 a = (-uHalf - uCam) / rd, b = (uHalf - uCam) / rd;
  vec3 mn = min(a, b), mx = max(a, b);
  t0 = max(max(max(mn.x, mn.y), mn.z), 0.0);
  t1 = min(min(mx.x, mx.y), mx.z);
  if (uHasDepth > 0.5) {
    vec2 uv = gl_FragCoord.xy / uRes;
    float d = texture2D(uDepth, uv).x;
    if (d < 1.0) {
      vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
      float k = length(vLocal - uCam) / length(vWorld - cameraPosition);
      t1 = min(t1, length(v.xyz / v.w) * k);
    }
  }
  return t1 > t0;
}
float jitter() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }
`;

function volume(size, uniforms, frag) {
  const u = {
    uNoise: { value: noise3D() }, uDepth: { value: null }, uHasDepth: { value: 0 },
    uProjInv: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2(1, 1) },
    uCam: { value: new THREE.Vector3() }, uHalf: { value: size.clone().multiplyScalar(0.5) },
    uTime: { value: 0 }, ...uniforms,
  };
  const material = new THREE.ShaderMaterial({
    uniforms: u, vertexShader: VERT, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    fragmentShader: HEAD + frag,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), material);
  mesh.position.y = size.y / 2;
  mesh.onBeforeRender = (renderer, scene, camera) => {
    u.uCam.value.setFromMatrixPosition(camera.matrixWorld);
    mesh.worldToLocal(u.uCam.value);
    u.uProjInv.value.copy(camera.projectionMatrixInverse);
    renderer.getDrawingBufferSize(u.uRes.value);
    material.uniformsNeedUpdate = true;
  };
  return mesh;
}

/** Depth pre-pass so volumes stop at solid surfaces. Call render() before each frame. */
export function createVolumeDepth(renderer, scene, camera, effects) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { depthTexture: new THREE.DepthTexture(size.x, size.y) });
  const meshes = effects.map((e) => e.volume).filter(Boolean);
  for (const m of meshes) {
    m.material.uniforms.uDepth.value = target.depthTexture;
    m.material.uniforms.uHasDepth.value = 1;
    m.material.side = THREE.BackSide;   // also works with the camera inside the box
    m.material.depthTest = false;
  }
  return {
    render() {
      renderer.getDrawingBufferSize(size);
      if (size.x !== target.width || size.y !== target.height) target.setSize(size.x, size.y);
      const hidden = [];
      scene.traverse((o) => {
        const mat = o.material;
        if (o.visible && mat && (mat.transparent || mat.transmission > 0)) { hidden.push(o); o.visible = false; }
      });
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(prev);
      for (const o of hidden) o.visible = true;
    },
    dispose() { target.dispose(); },
  };
}

/** Flame volume with a flickering warm light. height and radius in metres. */
export function createFire({ height = 1, radius = 0.3, intensity = 1, steps = 48, seed = 1 } = {}) {
  const group = new THREE.Group();
  const size = new THREE.Vector3(radius * 3, height * 1.5, radius * 3);
  const mesh = volume(size, { uR: { value: radius }, uH: { value: height }, uSeed: { value: seed } }, `
uniform float uR, uH, uSeed;
void main() {
  vec3 rd; float t0, t1;
  if (!span(rd, t0, t1)) discard;
  float ds = (t1 - t0) / float(${steps}), s = t0 + ds * jitter(), T = 1.0;
  vec3 col = vec3(0.0);
  // puffing rate falls with diameter: f = 1.5 / sqrt(d)
  float rate = 1.5 / sqrt(2.0 * uR);
  for (int i = 0; i < ${steps}; i++, s += ds) {
    vec3 p = uCam + rd * s;
    float h = (p.y + uHalf.y) / uH;                  // 0 at base, 1 at nominal tip
    vec3 q = p / uR;
    vec3 adv = vec3(uSeed * 9.0, -uTime * rate * 2.6, 0.0);
    float w1 = fbm(q * vec3(1.7, 0.9, 1.7) + adv), w2 = fbm(q * vec3(1.7, 0.9, 1.7) + adv + 11.0);
    vec2 xz = q.xz + (vec2(w1, w2) - 0.5) * 2.4 * clamp(h, 0.0, 1.2);
    float r = length(xz);
    float tongues = fbm(q * vec3(2.6, 1.1, 2.6) + adv * 1.35);
    float body = (1.0 - r * (0.85 + 0.55 * h)) - h * 0.75 + (tongues - 0.56) * (1.6 + 2.4 * h);
    float d = smoothstep(0.0, 0.34, body) * smoothstep(0.0, 0.08, h);
    if (d > 0.001) {
      float heat = clamp(body * 1.35 - h * 0.22, 0.0, 1.0);
      vec3 c = mix(vec3(0.5, 0.025, 0.0), vec3(1.0, 0.24, 0.005), smoothstep(0.02, 0.36, heat));
      c = mix(c, vec3(1.0, 0.68, 0.14), smoothstep(0.36, 0.68, heat));
      c = mix(c, vec3(1.0, 0.93, 0.62), smoothstep(0.7, 1.0, heat));
      c = mix(c, vec3(0.08, 0.18, 0.7), (1.0 - smoothstep(0.0, 0.08, h)) * 0.35);
      float a = 1.0 - exp(-d * ds / uR * 3.2);
      col += T * a * c * (0.9 + 0.8 * heat);
      T *= 1.0 - a * 0.72;
    }
  }
  gl_FragColor = vec4(col, 1.0 - T);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`);
  group.add(mesh);
  const light = new THREE.PointLight(0xff7a26, 0, 0, 2);
  light.castShadow = true;
  light.shadow.bias = -0.003;
  light.shadow.radius = 4;
  group.add(light);
  // embers: sparks that rise, drift and die, each on its own loop
  const count = 40, r = rng(seed + 100);
  const embers = new THREE.InstancedMesh(new THREE.SphereGeometry(radius * 0.018, 5, 4),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.3, 0.2) }), count);
  const E = Array.from({ length: count }, () => [r(), 0.7 + r(), r() * 6.283, r(), r() * 6.283]);
  embers.frustumCulled = false;
  group.add(embers);
  const m = new THREE.Matrix4(), base = intensity * 14 * height * radius / 0.3;
  const f = 1.5 / Math.sqrt(2 * radius);
  return {
    group, light, volume: mesh,
    update(t) {
      mesh.material.uniforms.uTime.value = t;
      const k = Math.sin(t * f * 6.283) * 0.12 + Math.sin(t * 13.7 + seed) * 0.08 + Math.sin(t * 23.3) * 0.05;
      light.intensity = base * (1 + k);
      light.position.set(Math.sin(t * 7.1) * radius * 0.18, height * (0.42 + k * 0.25), Math.cos(t * 5.3) * radius * 0.18);
      E.forEach(([o, life, ang, rad, ph], i) => {
        const a = ((t / life + o) % 1 + 1) % 1;
        const x = Math.cos(ang) * rad * radius + Math.sin(a * 7 + ph) * radius * 0.5 * a;
        const z = Math.sin(ang) * rad * radius + Math.cos(a * 5 + ph) * radius * 0.5 * a;
        const s = 1 - a;
        m.makeScale(s, s * 2.2, s).setPosition(x, height * (0.2 + a * 1.6), z);
        embers.setMatrixAt(i, m);
      });
      embers.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Rising, spreading, self-shadowed smoke plume (or steam with a white colour). */
export function createSmoke({ height = 2.5, radius = 0.2, color = 0x9aa0a8, density = 1,
  wind = new THREE.Vector2(0.25, 0), speed = 0.6, lightDir = new THREE.Vector3(-0.6, 0.7, 0.4),
  steps = 48, seed = 2 } = {}) {
  const group = new THREE.Group();
  const spread = radius + height * 0.22;
  const size = new THREE.Vector3(2 * (spread + Math.abs(wind.x) * height), height, 2 * (spread + Math.abs(wind.y) * height));
  const mesh = volume(size, {
    uR: { value: radius }, uDen: { value: density }, uSpeed: { value: speed }, uSeed: { value: seed },
    uWind: { value: wind.clone() }, uColor: { value: new THREE.Color(color) }, uL: { value: lightDir.clone().normalize() },
  }, `
uniform float uR, uDen, uSpeed, uSeed; uniform vec2 uWind; uniform vec3 uColor, uL;
float dens(vec3 p) {
  float y = p.y + uHalf.y, h = y / (2.0 * uHalf.y);
  float R = uR + y * 0.2;
  vec3 q = p / (uR * 1.6 + y * 0.12);
  vec3 adv = vec3(uSeed * 5.0, -uTime * uSpeed / (uR * 2.5), 0.0);
  vec3 sq = vec3(p.x, y - uTime * uSpeed, p.z) / (uR * 1.7) + uSeed;
  vec3 warp = vec3(fbm(sq * 0.55), 0.0, fbm(sq * 0.55 + 9.0)) - 0.5;
  vec2 c = uWind * y * h + warp.xz * R * 2.6 * smoothstep(0.0, 0.35, h);
  float r = length(p.xz - c) / R;
  float n = fbm(sq + warp * 2.0);
  float d = smoothstep(0.0, 0.3, 1.0 - r + (n - 0.56) * 3.6);
  return d * smoothstep(0.0, 0.04, h) * (1.0 - smoothstep(0.55, 1.0, h)) * mix(1.0, 0.28, h);
}
void main() {
  vec3 rd; float t0, t1;
  if (!span(rd, t0, t1)) discard;
  float ds = (t1 - t0) / float(${steps}), s = t0 + ds * jitter(), T = 1.0;
  vec3 col = vec3(0.0);
  float ext = uDen * 2.2 / uR;
  for (int i = 0; i < ${steps}; i++, s += ds) {
    vec3 p = uCam + rd * s;
    float d = dens(p);
    if (d > 0.003) {
      float sh = dens(p + uL * uR * 0.5) + dens(p + uL * uR * 1.2) + dens(p + uL * uR * 2.4);
      vec3 c = uColor * (0.14 + 1.15 * exp(-sh * 1.5));
      float a = 1.0 - exp(-d * ext * ds);
      col += T * a * c;
      T *= 1.0 - a;
      if (T < 0.02) break;
    }
  }
  gl_FragColor = vec4(col, 1.0 - T);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`);
  group.add(mesh);
  return { group, volume: mesh, update(t) { mesh.material.uniforms.uTime.value = t; } };
}

/** Low drifting fog: densest at the floor, thinning with height, broken into wisps. */
export function createGroundFog({ width = 8, depth = 8, height = 0.8, color = 0xb8c4d0, density = 0.9,
  wind = new THREE.Vector2(0.25, 0.05), steps = 40 } = {}) {
  const group = new THREE.Group();
  const mesh = volume(new THREE.Vector3(width, height, depth), {
    uDen: { value: density }, uWind: { value: wind.clone() }, uColor: { value: new THREE.Color(color) },
  }, `
uniform float uDen; uniform vec2 uWind; uniform vec3 uColor;
void main() {
  vec3 rd; float t0, t1;
  if (!span(rd, t0, t1)) discard;
  float ds = (t1 - t0) / float(${steps}), s = t0 + ds * jitter(), T = 1.0;
  vec3 col = vec3(0.0);
  float H = 2.0 * uHalf.y;
  for (int i = 0; i < ${steps}; i++, s += ds) {
    vec3 p = uCam + rd * s;
    float h = (p.y + uHalf.y) / H;
    vec3 q = vec3(p.x - uWind.x * uTime, p.y * 2.2, p.z - uWind.y * uTime) / (H * 1.1);
    float n = fbm(q * 1.6 + vec3(0.0, uTime * 0.07, 0.0) + (fbm(q * 0.7) - 0.5) * 3.0);
    float edge = smoothstep(0.0, 0.25, 1.0 - max(abs(p.x) / uHalf.x, abs(p.z) / uHalf.z));
    float d = exp(-h * 3.5) * (1.0 - h) * smoothstep(0.34, 0.8, n) * edge;
    float a = 1.0 - exp(-d * uDen * 2.6 * ds / H);
    col += T * a * uColor * (0.55 + 0.6 * h);
    T *= 1.0 - a;
  }
  gl_FragColor = vec4(col, 1.0 - T);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`);
  group.add(mesh);
  return { group, volume: mesh, update(t) { mesh.material.uniforms.uTime.value = t; } };
}

function waterMaterial(opacity) {
  return new THREE.MeshPhysicalMaterial({
    color: 0xdcecf5, roughness: 0.06, metalness: 0, transparent: true, opacity,
    emissive: 0x52707f, emissiveIntensity: 0.55, depthWrite: false, side: THREE.DoubleSide,
    specularIntensity: 1, clearcoat: 1,
  });
}

/** Impact splash on a water surface at local y = 0: crown, droplets, ripples. Repeats every period. */
export function createSplash({ size = 0.25, period = 1.6, start = 0, drops = 420, seed = 3 } = {}) {
  const group = new THREE.Group(), r = rng(seed), g = 9.81;
  const SEG = 144, ROWS = 14, FINGERS = 22;
  const crownGeo = new THREE.CylinderGeometry(1, 1, 1, SEG, ROWS, true);
  const uv = crownGeo.attributes.uv, pos = crownGeo.attributes.position;
  const finger = Array.from({ length: FINGERS }, () => [0.45 + r() * 0.9, (r() - 0.5) * 0.6]);
  const crownMat = waterMaterial(0.42);
  const crown = new THREE.Mesh(crownGeo, crownMat);
  crown.frustumCulled = false;
  group.add(crown);
  const dropMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), waterMaterial(0.65), drops);
  dropMesh.frustumCulled = false;
  group.add(dropMesh);
  const vUp = Math.sqrt(2 * g * size);
  const D = Array.from({ length: drops }, (_, i) => {
    const jet = i < drops * 0.12;                        // central column
    const a = r() * 6.283, out = jet ? r() * 0.08 : 0.35 + r() * 0.75;
    return {
      a, r0: jet ? r() * size * 0.08 : size * (0.3 + r() * 0.2),
      vr: out * vUp * 0.55, vy: vUp * (jet ? 0.7 + r() * 0.75 : 0.35 + r() * 0.85),
      s: size * (0.004 + Math.pow(r(), 3) * 0.022), delay: jet ? 0.12 + r() * 0.1 : r() * 0.08,
    };
  });
  const rings = [0, 0.14, 0.3].map((lag) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 96), waterMaterial(0.5));
    m.rotation.x = Math.PI / 2;
    group.add(m);
    return { m, lag };
  });
  const dummy = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), vel = new THREE.Vector3();
  return {
    group,
    update(t) {
      const a = (((t - start) % period) + period) % period;
      const life = 0.6, k = Math.min(a / life, 1);
      const rise = Math.sin(Math.PI * k);
      const rad = size * (0.3 + 0.75 * Math.sqrt(k));
      for (let i = 0; i < pos.count; i++) {
        const u = uv.getX(i), v = uv.getY(i), th = u * 6.283;
        const x = (u % 1) * FINGERS, j = Math.floor(x), f = x - j;
        const [len, lean] = finger[j % FINGERS];
        const spike = Math.pow(Math.sin(Math.PI * f), 2) * len * 0.55;
        const h = v * size * 0.55 * rise * (0.55 + spike * v * v * v);
        const rr = rad * (1 + 0.42 * v * v + lean * 0.1 * v);
        pos.setXYZ(i, Math.cos(th) * rr, h, Math.sin(th) * rr);
      }
      pos.needsUpdate = true;
      crownGeo.computeVertexNormals();
      crown.visible = a < life;
      crownMat.opacity = 0.55 * (1 - k * k);
      D.forEach((d, i) => {
        const q = a - d.delay;
        const y = d.vy * q - 0.5 * g * q * q;
        if (q < 0 || y < 0) dummy.scale.setScalar(0);
        else {
          const rr = d.r0 + d.vr * q;
          dummy.position.set(Math.cos(d.a) * rr, y, Math.sin(d.a) * rr);
          vel.set(Math.cos(d.a) * d.vr, d.vy - g * q, Math.sin(d.a) * d.vr);
          const stretch = 1 + vel.length() * 1.5;
          dummy.quaternion.setFromUnitVectors(up, vel.normalize());
          dummy.scale.set(d.s, d.s * stretch, d.s);
        }
        dummy.updateMatrix();
        dropMesh.setMatrixAt(i, dummy.matrix);
      });
      dropMesh.instanceMatrix.needsUpdate = true;
      for (const { m, lag } of rings) {
        const q = a - lag;
        m.visible = q > 0;
        const s = size * (0.4 + Math.max(q, 0) * 2.4);
        m.scale.set(s, s, size * 0.8 * Math.max(0, 1 - q / 1.3));
        m.material.opacity = 0.5 * Math.max(0, 1 - q / 1.3);
      }
    },
  };
}

/** Rain over an area with a splash ring and thrown droplets where each drop lands (local y = 0). */
export function createRain({ width = 4, depth = 4, height = 4, count = 900, speed = 8,
  wind = new THREE.Vector2(0.8, 0), seed = 4 } = {}) {
  const group = new THREE.Group(), r = rng(seed);
  const mat = (o) => new THREE.MeshBasicMaterial({ color: 0xbfd2e6, transparent: true, opacity: o, depthWrite: false });
  const streakGeo = new THREE.CylinderGeometry(0.0009, 0.0022, 1, 4, 1, true);
  const streaks = new THREE.InstancedMesh(streakGeo, mat(0.42), count);
  const ringGeo = new THREE.RingGeometry(0.82, 1, 20).rotateX(-Math.PI / 2);
  // per-instance fade is carried in the colour with additive blending
  const ringMat = mat(0.55); ringMat.blending = THREE.AdditiveBlending;
  const rings = new THREE.InstancedMesh(ringGeo, ringMat, count);
  const BITS = 4;
  const bits = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0045, 4, 3), mat(0.7), count * BITS);
  for (const m of [streaks, rings, bits]) { m.frustumCulled = false; group.add(m); }
  const D = Array.from({ length: count }, () => [r(), r(), r(), 0.85 + r() * 0.3]);
  const dummy = new THREE.Object3D(), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
  const wrap = (v) => v - Math.floor(v);
  return {
    group,
    update(t) {
      D.forEach(([o, rx, rz, sv], i) => {
        const v = speed * sv, T = height / v;
        const n = t / T + o, cycle = Math.floor(n), f = n - cycle, age = f * T;
        // landing spot of a given fall; golden-ratio steps move it every cycle
        const hit = (cy) => [(wrap(rx + cy * 0.618034) - 0.5) * width, (wrap(rz + cy * 0.414214) - 0.5) * depth];
        const [x, z] = hit(cycle + 1);
        const rest = T - age;
        const len = v * 0.028;
        dummy.position.set(x - wind.x * rest, v * rest + len / 2, z - wind.y * rest);
        dummy.quaternion.setFromUnitVectors(up, new THREE.Vector3(-wind.x, v, -wind.y).normalize());
        dummy.scale.set(1, Math.min(len, 2 * (v * rest) + 0.001), 1);
        dummy.updateMatrix();
        streaks.setMatrixAt(i, dummy.matrix);
        const [px, pz] = hit(cycle);                     // where the previous fall landed
        const k = Math.min(age / 0.28, 1);
        dummy.quaternion.identity();
        dummy.position.set(px, 0.004, pz);
        dummy.scale.setScalar(k < 1 ? 0.012 + 0.07 * k : 0);
        dummy.updateMatrix();
        rings.setMatrixAt(i, dummy.matrix);
        rings.setColorAt(i, c.setScalar((1 - k) * (1 - k)));
        for (let b = 0; b < BITS; b++) {
          const a = b * 1.571 + i, y = age * (0.7 + 0.25 * b) - 4.9 * age * age;
          dummy.position.set(px + Math.cos(a) * age * 0.35, y, pz + Math.sin(a) * age * 0.35);
          dummy.scale.setScalar(y > 0 ? 1 : 0);
          dummy.updateMatrix();
          bits.setMatrixAt(i * BITS + b, dummy.matrix);
        }
      });
      for (const m of [streaks, rings, bits]) m.instanceMatrix.needsUpdate = true;
      rings.instanceColor.needsUpdate = true;
    },
  };
}
