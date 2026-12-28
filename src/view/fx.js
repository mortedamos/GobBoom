// Fireballs, shock rings, debris, sparks and scorch marks.
// Everything is pooled and drawn in a handful of calls, however long the chain.
import * as THREE from 'three';
import { SPREAD_DELAY } from '../data/tuning.js';
import { SkullClouds } from './skull.js';
import { Vapour } from './vapour.js';
import { INK, plainToonMat } from './toon.js';

const PUFFS = 1100;
const BITS = 700;
const RINGS = 40;
const FLASHES = 40;
const SCORCH = 320;
const SCORCH_TIME = 26;                // seconds before the grass recovers
const SMOKE_TIME = 6;                  // seconds a scorched tile smokes for
const PARTY_COLORS = [0xff5a6e, 0xffd23e, 0x4fd8ff, 0x8cf06a, 0xd77bff, 0xffffff];
const R = Math.random;

const puffVertex = /* glsl */`
  attribute vec4 aPlace;   // position, size
  attribute vec2 aInfo;    // age 0..1, seed
  attribute vec3 aTint;
  uniform float uInk;
  varying vec3 vN; varying float vAge; varying vec3 vTint;
  void main() {
    vec3 n = normalize(position);
    float s = aInfo.y * 30.0;
    float lump = 1.0 + 0.17 * sin(n.x * 5.0 + s) * sin(n.y * 5.0 + s * 1.7) + 0.1 * sin(n.z * 8.0 + s * 0.6);
    float size = aPlace.w * lump + (aPlace.w > 0.02 ? uInk : 0.0);
    vN = n; vAge = aInfo.x; vTint = aTint;
    gl_Position = projectionMatrix * viewMatrix * vec4(aPlace.xyz + n * size, 1.0);
  }`;
const puffFragment = /* glsl */`
  varying vec3 vN; varying float vAge; varying vec3 vTint;
  void main() {
    float light = dot(vN, normalize(vec3(-0.35, 0.85, 0.4))) * 0.5 + 0.5;
    float heat = 1.0 - vAge + (light - 0.5) * 0.42;
    vec3 c = vTint * 0.42;
    if (heat > 0.47) c = vTint;
    if (heat > 0.66) c = min(vTint + vec3(0.34, 0.26, 0.10), 1.0);
    if (heat > 0.86) c = vec3(1.0, 0.97, 0.78);
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;
const inkFragment = /* glsl */`
  uniform vec3 uColor;
  void main() { gl_FragColor = vec4(uColor, 1.0);
    #include <colorspace_fragment>
  }`;

function starTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.translate(128, 128);
  g.fillStyle = '#fff';
  g.beginPath();
  for (let i = 0; i < 24; i++) {
    const r = i % 2 ? 58 : 96 + (i % 6) * 6;
    g.lineTo(Math.cos((i / 24) * 6.283) * r, Math.sin((i / 24) * 6.283) * r);
  }
  g.fill();
  return new THREE.CanvasTexture(c);
}

function scorchTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.translate(64, 64);
  for (const [r, a] of [[62, 0.28], [50, 0.4], [34, 0.5]]) {
    g.fillStyle = `rgba(34,22,24,${a})`;
    g.beginPath();
    for (let i = 0; i < 40; i++) {
      const q = r * (0.82 + 0.1 * Math.sin(i * 2.4 + r) + 0.08 * Math.sin(i * 5.1 + r * 2));
      g.lineTo(Math.cos((i / 40) * 6.283) * q, Math.sin((i / 40) * 6.283) * q);
    }
    g.fill();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export class Effects {
  constructor(stage) {
    this.stage = stage;
    this.calm = false;
    this.color = new THREE.Color();
    this.obj = new THREE.Object3D();

    this.vapour = new Vapour(stage.scene);
    this.skulls = new SkullClouds(stage);
    this.arrows = [];
    this.flares = [];

    // Fireballs
    const base = new THREE.IcosahedronGeometry(1, 3);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index;
    geo.setAttribute('position', base.attributes.position);
    this.place = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.info = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 2), 2).setUsage(THREE.DynamicDrawUsage);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aPlace', this.place);
    geo.setAttribute('aInfo', this.info);
    geo.setAttribute('aTint', this.tint);
    geo.instanceCount = 0;
    this.puffGeo = geo;
    const fire = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      vertexShader: puffVertex, fragmentShader: puffFragment, uniforms: { uInk: { value: 0 } },
    }));
    const ink = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      vertexShader: puffVertex, fragmentShader: inkFragment, side: THREE.BackSide,
      uniforms: { uInk: { value: 0.045 }, uColor: { value: new THREE.Color(INK) } },
    }));
    fire.frustumCulled = ink.frustumCulled = false;
    this.puffs = [];

    // Flying chunks (lit) and sparks (glowing)
    const pool = (material, box) => {
      const m = new THREE.InstancedMesh(box, material, BITS);
      m.setColorAt(0, this.color);
      m.count = 0;
      m.frustumCulled = false;
      return { mesh: m, list: [] };
    };
    this.debris = pool(plainToonMat, new THREE.BoxGeometry(1, 1, 1));
    this.sparks = pool(new THREE.MeshBasicMaterial(), new THREE.OctahedronGeometry(0.7));

    // Shock rings and flashes
    const ringGeo = new THREE.RingGeometry(0.8, 1, 40);
    this.rings = Array.from({ length: RINGS }, () => {
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      return { m, t: 9, life: 1, size: 1 };
    });
    const star = starTexture();
    this.flashes = Array.from({ length: FLASHES }, () => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
        map: star, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      }));
      m.renderOrder = 5;
      m.visible = false;
      return { m, t: 9, delay: 0, size: 1 };
    });

    // Scorch marks
    const flat = new THREE.PlaneGeometry(1, 1);
    flat.rotateX(-Math.PI / 2);
    this.scorch = new THREE.InstancedMesh(flat, new THREE.MeshBasicMaterial({
      map: scorchTexture(), transparent: true, depthWrite: false,
    }), SCORCH);
    this.scorch.frustumCulled = false;
    this.scorch.renderOrder = 1;
    this.marks = Array.from({ length: SCORCH }, () => ({ t: 99, x: 0, z: 0, size: 1, turn: 0 }));
    this.nextMark = 0;

    this.tracers = Array.from({ length: 8 }, () => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.07, 0.07), new THREE.MeshBasicMaterial({ color: 0xfff2a0, transparent: true }));
      m.visible = false;
      stage.scene.add(m);
      return { m, t: 9 };
    });

    this.lights = [0, 1, 2].map(() => {
      const l = new THREE.PointLight(0xffffff, 0, 9, 1.4);
      stage.scene.add(l);
      return l;
    });
    this.nextLight = 0;
    stage.scene.add(fire, ink, this.debris.mesh, this.sparks.mesh, this.scorch,
      ...this.rings.map((r) => r.m), ...this.flashes.map((f) => f.m));
  }

  // ---- spawning ----
  puff(x, y, z, vx, vy, vz, size, life, tint, delay = 0) {
    if (this.puffs.length >= PUFFS) this.puffs.shift();
    this.puffs.push({ x, y, z, vx, vy, vz, size, life, tint: new THREE.Color(tint), t: -delay, seed: R() });
  }

  smoke(x, z, size = 0.3) {
    this.vapour.add(x + R() * 0.6 - 0.3, 0.2, z + R() * 0.6 - 0.3, size * (0.8 + R() * 0.6), 2 + R() * 1.2, {
      rise: 0.55 + R() * 0.35, strength: 0.55, tint: R() > 0.5 ? 0x7b7680 : 0x5e5963,
    });
  }

  // Every burning tile, each frame.
  burning(fires, dt) {
    this.vapour.burn(fires.map((f) => ({ key: `${f.x},${f.y}`, x: this.stage.x(f.x), z: this.stage.x(f.y) })));
    for (const f of fires) {
      const [x, z] = [this.stage.x(f.x), this.stage.x(f.y)];
      if (R() < dt * 3) this.bit(this.sparks, x + R() * 0.5 - 0.25, 0.5, z, 0.5, 3.4, 0.045, 0.7, 0xffb038);
      if (R() < dt * 1.6) this.vapour.add(x, 0.9, z, 0.3 + R() * 0.12, 1.9, { rise: 0.9, strength: 0.5, tint: 0x4d474e });
    }
  }

  // A flame that leaps up and dies down by itself.
  flare(x, z, w, h, life, delay = 0) { this.flares.push({ x, z, w, h, life, t: -delay, seed: R() }); }

  flareUp(dt) {
    this.flares = this.flares.filter((f) => {
      f.t += dt;
      if (f.t < 0) return true;
      const k = f.t / f.life;
      if (k >= 1) return false;
      this.vapour.flame(f.x, 0.01, f.z, f.w, f.h * Math.min(1, k * 7) * (1 - k * 0.55), f.seed, 1 - Math.max(0, k - 0.55) / 0.45);
      return true;
    });
  }

  // Bursts of coloured stars, and nothing burnt.
  firework({ tiles, tint, x, z, reach }) {
    const colors = [...PARTY_COLORS, tint];
    for (let b = 0; b < 5; b++) {
      const bx = b ? x + (R() - 0.5) * reach * 1.7 : x;
      const bz = b ? z + (R() - 0.5) * reach * 1.7 : z;
      const y = 1 + R() * 1.3;
      const color = colors[Math.floor(R() * colors.length)];
      this.flash(bx, y, bz, 2.6, b * 0.1);
      for (let i = 0; i < 26; i++) this.bit(this.sparks, bx, y, bz, 5, 5, 0.15, 0.9, i % 3 ? color : 0xffffff, b * 0.1);
      for (let i = 0; i < 4; i++) this.puff(bx, y, bz, (R() - 0.5) * 3, R(), (R() - 0.5) * 3, 0.2, 0.5, color, b * 0.1);
    }
    for (const t of tiles) for (let i = 0; i < 2; i++) this.bit(this.sparks, this.stage.x(t.x), 0.2, this.stage.x(t.y), 1, 4, 0.11, 0.9, colors[Math.floor(R() * colors.length)], 0.15);
    this.ring(x, z, reach + 0.8, tint, 0.6);
    this.ring(x, z, reach + 1.2, 0xffffff);
    const l = this.lights[this.nextLight++ % this.lights.length];
    l.position.set(x, 2, z);
    l.color.set(tint);
    l.intensity = this.calm ? 8 : 34;
  }

  bit(pool, x, y, z, speed, up, size, life, color, delay = 0) {
    if (pool.list.length >= BITS) pool.list.shift();
    const a = R() * 6.283;
    const s = speed * (0.4 + R() * 0.8);
    pool.list.push({
      x, y, z, vx: Math.cos(a) * s, vy: up * (0.5 + R() * 0.8), vz: Math.sin(a) * s,
      size: size * (0.6 + R() * 0.8), life: life * (0.7 + R() * 0.6), t: -delay,
      color: new THREE.Color(color), a: R() * 6, b: R() * 6, spin: R() * 20 - 10,
    });
  }

  ring(x, z, size, color, life = 0.45) {
    const r = this.rings.reduce((a, b) => (b.t / b.life > a.t / a.life ? b : a));
    Object.assign(r, { t: 0, life, size });
    r.m.position.set(x, 0.12, z);
    r.m.material.color.set(color);
  }

  flash(x, y, z, size, delay = 0) {
    const f = this.flashes.reduce((a, b) => (b.t > a.t ? b : a));
    Object.assign(f, { t: -delay, size });
    f.m.position.set(x, y, z);
    f.m.quaternion.copy(this.stage.camera.quaternion);
    f.m.rotateZ(R() * 6);
  }

  fuse(x, y, z, dt) {
    if (R() < dt * 45) this.bit(this.sparks, x, y, z, 1.1, 2, 0.07, 0.25, R() > 0.5 ? 0xffe14d : 0xffffff);
  }

  glint(x, z, dt) {
    if (R() < dt * 7) this.bit(this.sparks, x + R() * 0.5 - 0.25, 0.4 + R() * 0.5, z, 0.3, 1.8, 0.09, 0.5, 0xffe9a8);
  }

  // From a leaky pipe, or a chimney.
  steam(x, y, z, stack) {
    for (let i = stack ? 1 : 4; i > 0; i--) this.vapour.add(x + R() * 0.1, y, z + R() * 0.1, stack ? 0.55 : 0.24 + R() * 0.12, stack ? 3.2 : 1.3, { delay: i * 0.06, rise: stack ? 0.9 : 1.5, drift: stack ? 0.3 : 0.9, strength: stack ? 0.6 : 0.5, tint: 0xf4f1f4 });
  }

  // One good puff, up through the floor or out of a boiler.
  puffOfSteam(x, y, z, wide = 0.3) {
    for (let i = 0; i < 9; i++) this.vapour.add(x + (R() - 0.5) * wide, y + R() * 0.15, z + (R() - 0.5) * wide, 0.26 + R() * 0.2, 1.5 + R() * 0.6, { delay: i * 0.07, rise: 1.7 - i * 0.08, drift: 0.55, strength: 0.75, tint: 0xf6f4f7 });
  }

  // Beverage Goblin hiccups.
  bubbles(x, y, z) {
    for (let i = 0; i < 6; i++) this.puff(x + R() * 0.4 - 0.2, y, z, R() - 0.5, 1.6 + R() * 1.6, R() - 0.5, 0.07 + R() * 0.07, 0.9, 0xbfe6ff, i * 0.05);
  }

  cleanGround() { this.skulls.clear(); for (const m of this.marks) m.t = 99; }

  dust(x, z, n = 4, color = 0xd9e8a0) {
    for (let i = 0; i < n; i++) this.bit(this.debris, x, 0.06, z, 1.3, 1.6, 0.08, 0.35, color);
  }

  explosion({ tiles, tint, x, z, reach, count }) {
    const hot = Math.min(1.35, 1 + count * 0.03);     // later links burn bigger
    const area = tiles.length;
    const per = area > 18 ? 3 : area > 8 ? 4 : 5;
    for (const t of tiles) {
      const px = this.stage.x(t.x);
      const pz = this.stage.x(t.y);
      const wait = t.dist * SPREAD_DELAY;
      const near = 1 - t.dist * 0.055;
      // On big blasts only some tiles flash, or the whole field goes white.
      if (area < 12 || t.dist === 0 || R() < 0.25) this.flash(px, 0.5, pz, 2.5 * near * hot, wait);
      for (let i = 0; i < per; i++) {
        const a = (i / per) * 6.283 + R();
        const s = i === 0 ? 0 : 0.7 + R() * 0.9;
        this.vapour.add(
          px + Math.cos(a) * 0.16, 0.35 + R() * 0.25, pz + Math.sin(a) * 0.16,
          (i === 0 ? 0.74 : 0.42 + R() * 0.26) * near * hot, 0.6 + R() * 0.45,
          { delay: wait, rise: 1.4 + R() * 2.4, drift: 0.1, vx: Math.cos(a) * s, vz: Math.sin(a) * s, strength: 1, tint, hot: 1 },
        );
      }
      if (area < 12 || R() < 0.55) {
        this.vapour.add(px, 0.55, pz, (0.55 + R() * 0.25) * near * hot, 1.5 + R() * 0.8, {
          delay: wait + 0.16 + R() * 0.12, rise: 1.1 + R() * 0.6, drift: 0.7, strength: 0.85, tint: R() > 0.4 ? 0x5a525a : 0x7d747b,
        });
      }
      for (let i = 0; i < 3; i++) this.bit(this.debris, px, 0.15, pz, 3.2, 7, 0.13, 0.8, this.stage.look.dirt[R() > 0.5 ? 0 : 1], wait);
      for (let i = 0; i < 4; i++) this.bit(this.sparks, px, 0.4, pz, 6, 7, 0.12, 0.5, R() > 0.5 ? 0xfff2a0 : tint, wait);
      this.mark(px, pz, t.dist === 0 ? 1.35 : 1.1);
      this.stage.mow(t.x, t.y);
    }
    this.ring(x, z, (reach + 1.1) * hot, 0xffffff);
    this.ring(x, z, (reach + 0.4) * hot, tint, 0.6);
    const l = this.lights[this.nextLight++ % this.lights.length];
    l.position.set(x, 1.6, z);
    l.color.set(tint);
    l.intensity = this.calm ? 10 : 42;
  }

  tracer(x1, z1, x2, z2) {
    const r = this.tracers.reduce((a, b) => (b.t > a.t ? b : a));
    r.t = 0;
    r.m.position.set((x1 + x2) / 2, 0.75, (z1 + z2) / 2);
    r.m.scale.set(Math.max(0.1, Math.hypot(x2 - x1, z2 - z1)), 1, 1);
    r.m.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    this.flash(x1, 0.8, z1, 1.6);
    for (let i = 0; i < 4; i++) this.vapour.add(x1 + R() * 0.2 - 0.1, 0.8, z1, 0.2 + R() * 0.1, 0.9, { rise: 0.5, drift: 0.8, tint: 0xc9c4d4 });
    for (let i = 0; i < 6; i++) this.bit(this.sparks, x2, 0.7, z2, 3, 4, 0.1, 0.3, 0xfff2a0);
  }

  // A puff of coloured smoke for wizards and arrivals.
  poof(x, z, tint, n = 7) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283;
      this.puff(x, 0.5, z, Math.cos(a) * 1.8, 0.8 + R(), Math.sin(a) * 1.8, 0.27, 0.5, tint);
    }
    for (let i = 0; i < 8; i++) this.bit(this.sparks, x, 0.6, z, 2.5, 5, 0.11, 0.6, tint);
  }

  // Arrows sail over in an arc and stand in the ground a while.
  loose(x, z, tx, tz, time) {
    if (!this.arrowParts) {
      this.arrowParts = [
        [new THREE.BoxGeometry(0.7, 0.045, 0.045), 0x8a6238, 0], [new THREE.ConeGeometry(0.06, 0.16, 4).rotateZ(-Math.PI / 2), 0xd4d7e0, 0.4], [new THREE.BoxGeometry(0.16, 0.13, 0.03), 0xe8e2d0, -0.3],
      ].map(([g, color, at]) => [g.translate(at, 0, 0), new THREE.MeshBasicMaterial({ color })]);
    }
    const root = new THREE.Group();
    for (const [g, m] of this.arrowParts) root.add(new THREE.Mesh(g, m));
    root.rotation.order = 'YZX';
    root.rotation.y = -Math.atan2(tz - z, tx - x);
    this.stage.scene.add(root);
    this.arrows.push({ root, x, z, tx, tz, time, t: 0 });
  }

  updateArrows(dt) {
    this.arrows = this.arrows.filter((a) => {
      a.t += dt;
      if (a.t > a.time + 1.6) { this.stage.scene.remove(a.root); return false; }
      const k = Math.min(1, a.t / a.time);
      a.root.position.set(a.x + (a.tx - a.x) * k, 0.9 * (1 - k) + 0.24 * k + Math.sin(k * Math.PI) * 2.2, a.z + (a.tz - a.z) * k);
      a.root.rotation.z = 0.75 - k * 1.95;
      return true;
    });
  }

  // Water, or chips of ice.
  splash(x, z, ice, n = 14) {
    for (let i = 0; i < n; i++) this.bit(ice ? this.debris : this.sparks, x + R() * 0.6 - 0.3, 0.1, z + R() * 0.6 - 0.3, 1.8, 6, 0.13, 0.7, i % 3 ? 0xa9d8ee : 0xffffff);
    this.ring(x, z, 0.9, 0xd8f2ff, 0.6);
  }

  shatter(x, z, colors, n, delay) {
    for (let i = 0; i < n; i++) this.bit(this.debris, x + R() * 0.5 - 0.25, 0.3 + R() * 0.6, z + R() * 0.5 - 0.25, 3.6, 8, 0.2, 1.1, colors[i % colors.length], delay);
  }

  mark(x, z, size) {
    Object.assign(this.marks[this.nextMark++ % SCORCH], { t: 0, x, z, size, turn: R() * 6 });
  }

  // ---- every frame ----
  update(dt) {
    this.updatePuffs(dt);
    this.skulls.update(dt);
    this.flareUp(dt);
    this.vapour.update(dt);
    this.updateArrows(dt);
    this.updateBits(this.debris, dt, true);
    this.updateBits(this.sparks, dt, false);
    for (const r of this.rings) {
      r.t += dt;
      const k = r.t / r.life;
      r.m.visible = k < 1;
      if (k >= 1) continue;
      r.m.scale.setScalar(r.size * (1 - (1 - k) ** 3));
      r.m.material.opacity = (1 - k) * 0.85;
    }
    for (const f of this.flashes) {
      f.t += dt;
      const k = f.t / 0.11;
      f.m.visible = k >= 0 && k < 1;
      if (!f.m.visible) continue;
      f.m.scale.setScalar(f.size * (0.6 + k * 0.6));
      f.m.material.opacity = (1 - k) * (this.calm ? 0.15 : 0.8);
    }
    for (const r of this.tracers) {
      r.t += dt;
      r.m.visible = r.t < 0.14;
      r.m.material.opacity = 1 - r.t / 0.14;
    }
    for (const l of this.lights) l.intensity *= Math.exp(-dt * 9);
    const o = this.obj;
    o.rotation.set(0, 0, 0);
    this.marks.forEach((m, i) => {
      m.t += dt;
      // Heal by shrinking in the last few seconds.
      const s = m.size * Math.max(0.0001, Math.min(1, (SCORCH_TIME - m.t) / 4));
      if (m.t < SMOKE_TIME && R() < dt * 1.5 * (1 - m.t / SMOKE_TIME)) this.smoke(m.x, m.z);
      o.position.set(m.x, 0.008 + (i % 8) * 0.0008, m.z);
      o.rotation.y = m.turn;
      o.scale.set(s, 1, s);
      o.updateMatrix();
      this.scorch.setMatrixAt(i, o.matrix);
    });
    this.scorch.instanceMatrix.needsUpdate = true;
  }

  updatePuffs(dt) {
    let n = 0;
    this.puffs = this.puffs.filter((p) => {
      p.t += dt;
      if (p.t >= p.life) return false;
      if (p.t < 0) return true;
      const drag = Math.exp(-dt * 3.2);
      p.vx *= drag; p.vy *= drag; p.vz *= drag;
      p.x += p.vx * dt; p.y += (p.vy + 0.35) * dt; p.z += p.vz * dt;
      const k = p.t / p.life;
      const grow = 1 - (1 - Math.min(1, k / 0.22)) ** 3;
      const fade = k > 0.6 ? 1 - ((k - 0.6) / 0.4) ** 2 : 1;
      this.place.setXYZW(n, p.x, p.y, p.z, p.size * grow * fade);
      this.info.setXY(n, k * 0.62, p.seed);
      this.tint.setXYZ(n, p.tint.r, p.tint.g, p.tint.b);
      n++;
      return true;
    });
    this.puffGeo.instanceCount = n;
    this.place.needsUpdate = this.info.needsUpdate = this.tint.needsUpdate = true;
  }

  updateBits(pool, dt, bounce) {
    const o = this.obj;
    let n = 0;
    pool.list = pool.list.filter((p) => {
      p.t += dt;
      if (p.t >= p.life) return false;
      if (p.t < 0) return true;
      p.vy -= 19 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (bounce && p.y < 0.05 && p.vy < 0) {
        p.y = 0.05; p.vy *= -0.42; p.vx *= 0.6; p.vz *= 0.6; p.spin *= 0.5;
      }
      p.a += p.spin * dt;
      o.position.set(p.x, p.y, p.z);
      o.rotation.set(p.a, p.b, p.a * 0.7);
      o.scale.setScalar(p.size * Math.min(1, (1 - p.t / p.life) * 3));
      o.updateMatrix();
      pool.mesh.setMatrixAt(n, o.matrix);
      pool.mesh.setColorAt(n, p.color);
      n++;
      return true;
    });
    pool.mesh.count = n;
    pool.mesh.instanceMatrix.needsUpdate = true;
    pool.mesh.instanceColor.needsUpdate = true;
  }
}
