// Smoke, fireballs and flames, drawn as soft moving shapes instead of solid blobs. Both use
// one small tile of cloudy noise.
import * as THREE from 'three';

const SMOKE = 900;
const FLAMES = 260;
const TONGUES = [[0, 0, 0.95, 1.25], [-0.24, 0.12, 0.62, 0.8], [0.25, 0.16, 0.6, 0.9]];   // x, z, width, height
const R = Math.random;

// Seamless cloudy noise, 0..1.
export function noiseTexture() {
  const N = 128;
  const sum = new Float32Array(N * N);
  for (let cells = 4, amp = 0.5; cells <= 32; cells *= 2, amp /= 2) {
    const grid = Float32Array.from({ length: cells * cells }, R);
    const at = (x, y) => grid[(y % cells) * cells + (x % cells)];
    const soft = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const [u, v] = [(x / N) * cells, (y / N) * cells];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const [a, b] = [soft(u - i), soft(v - j)];
      sum[y * N + x] += amp * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b);
    }
  }
  const data = new Uint8Array(N * N * 4);
  sum.forEach((s, i) => data.fill(Math.max(0, Math.min(255, ((s / 0.9375 - 0.5) * 1.5 + 0.5) * 255)), i * 4, i * 4 + 4));
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

const smokeVertex = /* glsl */`
  attribute vec4 aPlace;   // position, size
  attribute vec3 aInfo;    // age 0..1, seed, strength
  attribute vec3 aTint;
  attribute float aHot;    // 1 for a fireball, 0 for plain smoke
  varying vec2 vP; varying vec3 vInfo; varying vec3 vTint; varying float vHot;
  void main() {
    vP = position.xy * 2.0; vInfo = aInfo; vTint = aTint; vHot = aHot;
    vec4 p = viewMatrix * vec4(aPlace.xyz, 1.0);
    p.xy += position.xy * aPlace.w * 2.0;
    gl_Position = projectionMatrix * p;
  }`;
const smokeFragment = /* glsl */`
  uniform sampler2D uNoise;
  varying vec2 vP; varying vec3 vInfo; varying vec3 vTint; varying float vHot;
  float cloud(vec2 p) { return texture2D(uNoise, p * 0.17 + vInfo.y * 7.0 + vec2(0.0, -vInfo.x * 0.13)).r; }
  void main() {
    float age = vInfo.x;
    float r = length(vP);
    float n = cloud(vP) * 0.65 + cloud(vP * 2.3 + 3.1) * 0.35;
    // Solid billows at first; the noise then eats them into wisps.
    float body = 1.0 - r + (n - 0.5) * 1.15 - age * 0.5;
    float a = smoothstep(0.02, 0.34 + age * 0.3, body) * (1.0 - smoothstep(0.75, 1.0, r));
    a *= mix(smoothstep(0.0, 0.1, age), 1.0, vHot) * (1.0 - smoothstep(0.55, 1.0, age)) * vInfo.z;
    if (a < 0.01) discard;
    // Lit from the upper left, with the billows shading one another.
    float lit = 0.5 + (n - cloud(vP + vec2(-0.45, 0.6))) * 1.5 + (vP.y - vP.x) * 0.2;
    vec3 c = mix(vTint * 0.55, min(vTint * 1.35 + 0.05, 1.0), smoothstep(0.25, 0.8, lit));
    if (vHot > 0.5) {
      // Burns out from the edges in: white, yellow, orange, the bomb's own colour, soot.
      float heat = 1.18 - age * 1.7 + (n - 0.5) * 1.3 - r * 0.42;
      vec3 deep = mix(vec3(0.75, 0.13, 0.03), vTint, 0.6);
      vec3 mid = mix(vec3(1.0, 0.42, 0.05), vTint, 0.32);
      c = mix(vec3(0.13, 0.1, 0.11), deep, smoothstep(0.0, 0.16, heat));
      c = mix(c, mid, smoothstep(0.24, 0.36, heat));
      c = mix(c, vec3(1.0, 0.76, 0.2), smoothstep(0.5, 0.62, heat));
      c = mix(c, vec3(1.0, 0.97, 0.76), smoothstep(0.76, 0.9, heat));
    }
    gl_FragColor = vec4(c, a);
    #include <colorspace_fragment>
  }`;

const flameVertex = /* glsl */`
  attribute vec4 aPlace;   // foot of the flame, width
  attribute vec3 aInfo;    // height, seed, strength
  varying vec2 vP; varying vec3 vInfo;
  void main() {
    vP = vec2(position.x * 2.0, position.y + 0.5); vInfo = aInfo;
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 p = aPlace.xyz + right * position.x * aPlace.w + vec3(0.0, vP.y * aInfo.x, 0.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;
const flameFragment = /* glsl */`
  uniform sampler2D uNoise; uniform float uTime;
  varying vec2 vP; varying vec3 vInfo;
  void main() {
    float x = vP.x, y = vP.y, s = vInfo.y;
    float t = uTime * (0.85 + s * 0.3) + s * 10.0;
    float sway = texture2D(uNoise, vec2(s * 5.0, y * 0.22 - t * 0.55)).r - 0.5;
    x += sway * y * 1.5;
    float lick = texture2D(uNoise, vec2(x * 0.3 + s * 3.0, y * 0.38 - t * 0.95)).r;
    // A teardrop, torn into tongues towards the top.
    float left = max(0.0, 1.0 - y);
    float wide = 0.82 * pow(left, 0.85) * smoothstep(-0.12, 0.16, y);
    float f = wide - abs(x) + (lick - 0.56) * (0.35 + y * 2.6) * left - y * 0.1 - (1.0 - vInfo.z) * 0.9;
    // It narrows to nothing at the top; keep it off the sides too, or it is sliced off flat.
    f -= smoothstep(0.7, 0.98, abs(vP.x)) * 0.9;
    float a = smoothstep(0.0, 0.05, f);
    if (a < 0.01) discard;
    float heat = f * 1.35 + (0.42 - y) * 0.34;
    vec3 c = mix(vec3(0.62, 0.05, 0.02), vec3(0.93, 0.2, 0.03), smoothstep(0.02, 0.12, heat));
    c = mix(c, vec3(1.0, 0.45, 0.05), smoothstep(0.17, 0.27, heat));
    c = mix(c, vec3(1.0, 0.78, 0.2), smoothstep(0.38, 0.5, heat));
    c = mix(c, vec3(1.0, 0.96, 0.7), smoothstep(0.64, 0.8, heat));
    gl_FragColor = vec4(c, a * 0.96);
    #include <colorspace_fragment>
  }`;

function quads(count, attributes, material, order, scene) {
  const base = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  geo.setAttribute('position', base.attributes.position);
  const at = {};
  for (const [name, size] of Object.entries(attributes)) {
    at[name] = new THREE.InstancedBufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(name, at[name]);
  }
  geo.instanceCount = 0;
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  scene.add(mesh);
  return { geo, at, done(n) { geo.instanceCount = n; for (const a of Object.values(at)) a.needsUpdate = true; } };
}

export class Vapour {
  constructor(scene) {
    const uNoise = { value: noiseTexture() };
    this.time = { value: 0 };
    this.noise = uNoise;
    const make = (vertexShader, fragmentShader) => new THREE.ShaderMaterial({
      vertexShader, fragmentShader, uniforms: { uNoise, uTime: this.time }, transparent: true, depthWrite: false,
    });
    this.smoke = quads(SMOKE, { aPlace: 4, aInfo: 3, aTint: 3, aHot: 1 }, make(smokeVertex, smokeFragment), 5, scene);
    this.fire = quads(FLAMES, { aPlace: 4, aInfo: 3 }, make(flameVertex, flameFragment), 3, scene);
    this.clouds = [];
    this.burning = new Map();          // key -> { x, z, up }
    this.held = [];                    // flames placed by hand, for one frame
  }

  // tint: 0..1 grey, or a colour.
  add(x, y, z, size, life, { delay = 0, rise = 0.8, drift = 0.25, strength = 0.8, tint = 0x77727c, hot = 0, vx = 0, vz = 0 } = {}) {
    if (this.clouds.length >= SMOKE) this.clouds.shift();
    this.clouds.push({ x, y, z, size, life, t: -delay, rise, hot, vx: vx + (R() - 0.5) * drift + 0.12, vz: vz + (R() - 0.5) * drift, strength, seed: R(), tint: new THREE.Color(tint) });
  }

  flame(...f) { this.held.push(f); }      // x, y, z, width, height, seed, strength; call every frame

  // fires: [{ key, x, z }] for every tile alight now.
  burn(fires) {
    for (const b of this.burning.values()) b.lit = false;
    for (const f of fires) {
      const b = this.burning.get(f.key);
      if (b) b.lit = true; else this.burning.set(f.key, { ...f, up: 0, lit: true, seed: R() });
    }
  }

  update(dt) {
    this.time.value += dt;
    let n = 0;
    const s = this.smoke.at;
    this.clouds = this.clouds.filter((c) => {
      c.t += dt;
      if (c.t >= c.life) return false;
      if (c.t < 0) return true;
      const k = c.t / c.life;
      if (c.hot) { const drag = Math.exp(-dt * 3.2); c.vx *= drag; c.vz *= drag; c.rise *= drag; }
      c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.rise * (1 - k * 0.55) * dt;
      s.aPlace.setXYZW(n, c.x, c.y, c.z, c.size * (0.55 + 1.05 * Math.sqrt(k)));
      s.aInfo.setXYZ(n, k, c.seed, c.strength);
      s.aHot.setX(n, c.hot);
      s.aTint.setXYZ(n, c.tint.r, c.tint.g, c.tint.b);
      n++;
      return true;
    });
    this.smoke.done(n);
    n = 0;
    const f = this.fire.at;
    for (const [key, b] of this.burning) {
      b.up = b.lit ? Math.min(1, b.up + dt * 4) : b.up - dt * 2.5;
      if (b.up <= 0) { this.burning.delete(key); continue; }
      TONGUES.forEach(([dx, dz, w, h], i) => {
        if (n >= FLAMES) return;
        f.aPlace.setXYZW(n, b.x + dx, 0.01, b.z + dz, w);
        f.aInfo.setXYZ(n, h * (0.9 + b.seed * 0.25), (b.seed + i * 0.37) % 1, b.up);
        n++;
      });
    }
    for (const [x, y, z, w, h, seed, strength] of this.held) {
      if (n >= FLAMES) break;
      f.aPlace.setXYZW(n, x, y, z, w);
      f.aInfo.setXYZ(n, h, seed, strength);
      n++;
    }
    this.held.length = 0;
    this.fire.done(n);
  }
}
