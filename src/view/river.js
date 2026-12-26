// The river, its ice and its bridges.
import * as THREE from 'three';
import { makeBridge } from './models.js';
import { LOOKS } from './ground.js';
import { noiseTexture } from './vapour.js';
import { part, toonMat } from './toon.js';

const BEYOND = 26;                     // tiles it runs on outside the field
const vertex = /* glsl */`
  attribute float aIce;
  varying vec3 vP; varying float vIce;
  void main() {
    vec4 p = instanceMatrix * vec4(position, 1.0);
    vP = p.xyz; vIce = aIce;
    gl_Position = projectionMatrix * viewMatrix * p;
  }`;
const fragment = /* glsl */`
  uniform sampler2D uNoise; uniform float uTime; uniform vec3 uWater, uLight, uDeep, uIce, uCrack;
  varying vec3 vP; varying float vIce;
  void main() {
    float t = uTime;
    vec2 at = vP.xz;
    float broad = texture2D(uNoise, at * 0.16 + vec2(t * 0.012, -t * 0.009)).r;
    vec2 push = (vec2(broad, texture2D(uNoise, at.yx * 0.21 - t * 0.014).r) - 0.5) * 0.22;
    float a = texture2D(uNoise, at * 0.33 + push + vec2(t * 0.02, t * 0.013)).r;
    float b = texture2D(uNoise, at * 0.47 - push + vec2(-t * 0.017, t * 0.021)).r;
    vec3 water = mix(uDeep, uWater, smoothstep(0.32, 0.52, broad));
    water = mix(water, uDeep, smoothstep(0.55, 0.6, a) * 0.5);
    // Ripples: thin bright lines where two drifting patterns meet.
    float ripple = 1.0 - smoothstep(0.012, 0.034, abs(a - b));
    water = mix(water, uLight, ripple * smoothstep(0.4, 0.55, b) * 0.85);
    float line = abs(sin(vP.x * 2.1 + sin(vP.z * 3.7) * 1.3) + sin(vP.z * 1.3 - vP.x * 0.6));
    float sheen = step(0.72, sin((vP.x + vP.z) * 2.4 + sin(vP.x * 1.1)));
    vec3 ice = mix(uIce, vec3(1.0), sheen * 0.3) * (0.86 + broad * 0.26);
    ice = mix(ice, vec3(0.95, 0.98, 1.0), smoothstep(0.56, 0.66, texture2D(uNoise, at * 0.5).r) * 0.6);
    if (line < 0.045) ice = uCrack;
    // The hole opens from the middle of the tile outwards.
    vec2 q = abs(fract(vP.xz + 0.5) - 0.5);
    gl_FragColor = vec4(vIce > max(q.x, q.y) * 1.9 + 0.02 || vIce > 0.98 ? ice : water, 1.0);
    #include <colorspace_fragment>
  }`;

export class RiverView {
  constructor(stage) { this.stage = stage; this.bridges = []; }

  // offset: half a tile when the field has an even side, so holes line up.
  build(world) {
    if (this.group) {
      this.stage.scene.remove(this.group);
      for (const o of this.own) o.dispose();
    }
    this.group = null;
    this.bridges = [];
    if (!world.river.size) return;
    const X = (t) => this.stage.x(t);
    const look = LOOKS[world.terrain];
    const tiles = [...world.river.values()].map((r) => ({ x: r.x, y: r.y, r, ice: 1 }));
    for (const { x, y } of [...tiles]) {
      const out = y === 0 ? [0, -1] : y === world.h - 1 ? [0, 1] : x === 0 ? [-1, 0] : x === world.w - 1 ? [1, 0] : null;
      if (out) for (let i = 1; i <= BEYOND; i++) tiles.push({ x: x + out[0] * i, y: y + out[1] * i, r: null, ice: 1, out });
    }
    this.tiles = tiles;
    const has = new Set(tiles.map((t) => `${t.x},${t.y}`));

    const flat = new THREE.PlaneGeometry(1.002, 1.002).rotateX(-Math.PI / 2);
    this.ice = new THREE.InstancedBufferAttribute(new Float32Array(tiles.length).fill(world.icy ? 1 : 0), 1);
    flat.setAttribute('aIce', this.ice);
    const color = (c) => ({ value: new THREE.Color(c) });
    const noise = noiseTexture();
    const material = new THREE.ShaderMaterial({
      vertexShader: vertex, fragmentShader: fragment,
      uniforms: {
        uTime: { value: 0 }, uNoise: { value: noise }, uWater: color(look.water[0]), uLight: color(look.water[1]), uDeep: color(look.water[2]),
        uIce: color(0xa9d3ea), uCrack: color(0xf4fbff),
      },
    });
    this.time = material.uniforms.uTime;
    const surface = new THREE.InstancedMesh(flat, material, tiles.length);
    const o = new THREE.Object3D();
    tiles.forEach((t, i) => { o.position.set(X(t.x), 0.012, X(t.y)); o.updateMatrix(); surface.setMatrixAt(i, o.matrix); });

    // Banks along every side that meets dry land.
    const edges = [];
    for (const t of tiles) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!has.has(`${t.x + dx},${t.y + dy}`)) edges.push([t.x + dx * 0.47, t.y + dy * 0.47, dx !== 0]);
    const strip = new THREE.BoxGeometry(1.06, 0.07, 0.13);
    const earth = new THREE.MeshLambertMaterial({ color: look.bank });
    const banks = new THREE.InstancedMesh(strip, earth, edges.length);
    edges.forEach(([x, y, turned], i) => {
      o.position.set(X(x), 0.02, X(y));
      o.rotation.y = turned ? Math.PI / 2 : 0;
      o.updateMatrix();
      banks.setMatrixAt(i, o.matrix);
    });
    banks.receiveShadow = true;
    // Stones along the water's edge, some half in it.
    const pebble = part(new THREE.IcosahedronGeometry(0.1, 0), world.terrain === 'jungle' ? 0x8b8f74 : 0x8f918f, { skin: 'rock' });
    const stones = new THREE.InstancedMesh(pebble, toonMat, edges.length * 2);
    const tint = new THREE.Color();
    edges.forEach(([x, y, turned], i) => {
      for (const k of [0, 1]) {
        const roll = (n) => { const v = Math.sin((x * 12.9 + y * 78.2 + k * 37.7 + n * 9.1)) * 4375.5; return v - Math.floor(v); };
        const [along, over] = [roll(1) - 0.5, (roll(2) - 0.5) * 0.16];
        o.position.set(X(x) + (turned ? over : along), 0.03, X(y) + (turned ? along : over));
        o.rotation.set(roll(3) * 6, roll(4) * 6, 0);
        o.scale.setScalar(roll(5) < 0.35 ? 0.001 : 0.5 + roll(6) * 0.8);
        o.updateMatrix();
        stones.setMatrixAt(i * 2 + k, o.matrix);
        stones.setColorAt(i * 2 + k, tint.setScalar(0.75 + roll(7) * 0.4));
      }
    });
    o.rotation.set(0, 0, 0); o.scale.setScalar(1);
    stones.receiveShadow = true;
    stones.frustumCulled = false;
    surface.frustumCulled = banks.frustumCulled = false;
    this.group = new THREE.Group();
    this.group.add(surface, banks, stones);
    this.own = [flat, material, noise, surface, strip, earth, banks, pebble, stones];

    for (const t of tiles) {
      if (!t.r?.bridge) continue;
      const root = makeBridge();
      root.position.set(X(t.x), 0, X(t.y));
      // Cross whichever way the river isn't running.
      if (!has.has(`${t.x},${t.y - 1}`) || !has.has(`${t.x},${t.y + 1}`)) root.rotation.y = Math.PI / 2;
      this.group.add(root);
      this.bridges.push({ root, r: t.r, up: 1, wobble: 9 });
    }
    this.stage.scene.add(this.group);
  }

  shake(x, y) { for (const b of this.bridges) if (b.r.x === x && b.r.y === y) b.wobble = 0; }

  // Is this spot (in tiles, inside or outside the field) on the river?
  near(x, y, room) { return !!this.group && this.tiles.some((t) => Math.abs(t.x - x) < room && Math.abs(t.y - y) < room); }

  sync(world, dt, time) {
    if (!this.group) return;
    this.time.value = time;
    if (world.icy) {
      this.tiles.forEach((t, i) => {
        const want = t.r?.open ? 0 : 1;
        if (t.ice === want) return;
        t.ice = want ? Math.min(1, t.ice + dt * 1.4) : Math.max(0, t.ice - dt * 6);
        this.ice.setX(i, t.ice);
        this.ice.needsUpdate = true;
      });
    }
    for (const b of this.bridges) {
      b.up = b.r.out ? 0 : Math.min(1, b.up + dt * 3);
      b.wobble += dt;
      b.root.visible = b.up > 0;
      b.root.scale.setScalar(Math.max(0.01, b.up));
      b.root.rotation.x = b.wobble < 0.5 ? Math.sin(b.wobble * 40) * (0.5 - b.wobble) * 0.25 : 0;
    }
  }
}
