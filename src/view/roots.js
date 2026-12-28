// Grandfather Knot's roots and healing trees.  While they are on their way the ground cracks and the tips
// tremble in it; then they burst out, hold a moment and sink back down.
import * as THREE from 'three';
import { part, model } from './toon.js';

const R = Math.random;
const BARK = [0x6b4a30, 0x80593a, 0x94694a];
const DEEP = 1.36;                     // how far down a root is when only its tips show
const [RISE, HOLD, SINK] = [0.13, 0.75, 0.5];

// A root through these points, thick at the ground and ending in a point.
function root(points, thick, color) {
  const [along, round] = [14, 7];
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, along, thick, round);
  const at = g.attributes.position;
  const [mid, v] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i <= along; i++) {
    curve.getPointAt(i / along, mid);
    const k = Math.max(0.03, (1 - i / along) ** 0.7) * (1 + (i % 3 === 1 ? 0.13 : 0));      // knobbly
    for (let j = 0; j <= round; j++) {
      const n = i * (round + 1) + j;
      at.setXYZ(n, ...v.fromBufferAttribute(at, n).sub(mid).multiplyScalar(k).add(mid).toArray());
    }
  }
  g.computeVertexNormals();
  return part(g, color);
}
const clump = [0, 1].map((k) => {
  const s = k ? -1 : 1;
  return model([
    root([[0, -0.3, 0], [0.05 * s, 0.4, 0.03], [-0.12 * s, 0.9, 0], [0.1 * s, 1.3, 0.05], [0.34 * s, 1.36, 0.04], [0.36 * s, 1.14, 0.02]], 0.17, BARK[1]),
    root([[-0.2 * s, -0.3, 0.12], [-0.3 * s, 0.25, 0.16], [-0.24 * s, 0.62, 0.2], [-0.42 * s, 0.86, 0.22], [-0.52 * s, 0.74, 0.2]], 0.11, BARK[0]),
    root([[0.24 * s, -0.3, -0.1], [0.32 * s, 0.3, -0.16], [0.22 * s, 0.7, -0.24], [0.36 * s, 0.98, -0.3]], 0.1, BARK[2]),
    root([[0.12 * s, -0.3, 0.26], [0.2 * s, 0.16, 0.32], [0.38 * s, 0.4, 0.34], [0.46 * s, 0.3, 0.36]], 0.08, BARK[0]),
    ...[[-0.13, 0.98, 0.07, -0.7], [0.36, 0.66, -0.22, 0.8]].map(([x, y, z, r]) => part(new THREE.IcosahedronGeometry(0.1, 1), 0x7fae3e, { p: [x * s, y, z], r: [0, 0, r * s], s: [1.5, 0.4, 0.8] })),
  ], 0.022);
});

let cracks = null;
function crackMap() {
  if (cracks) return cracks;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.translate(64, 64);
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = g.fillStyle = 'rgba(38,24,20,0.9)';
  g.beginPath(); g.ellipse(0, 0, 13, 10, 0.4, 0, 7); g.fill();
  for (let i = 0; i < 7; i++) {
    let [x, y, a] = [0, 0, (i / 7) * 6.283 + (i % 2) * 0.3];
    for (let n = 0; n < 5; n++) {
      g.lineWidth = 7 - n * 1.4;
      g.beginPath(); g.moveTo(x, y);
      a += (((i * 7 + n * 5) % 5) - 2) * 0.24;
      x += Math.cos(a) * 11; y += Math.sin(a) * 11;
      g.lineTo(x, y); g.stroke();
    }
  }
  cracks = new THREE.CanvasTexture(c);
  cracks.colorSpace = THREE.SRGBColorSpace;
  return cracks;
}

// The trees he grows to heal himself, the same wherever he is: white bark and glowing leaves.
const tube = (a, b, h) => new THREE.CylinderGeometry(a, b, h, 8);
const ball = (r) => new THREE.IcosahedronGeometry(r, 2);
const [PALE, MINT] = [0xe6f2dc, [0x3fe08a, 0x6dffa8, 0xb4ffd0]];
export const healingTree = model([
  part(tube(0.08, 0.14, 0.5), PALE, { p: [0, 0.24, 0], r: [0, 0, 0.12] }), part(tube(0.06, 0.09, 0.42), PALE, { p: [0.01, 0.62, 0], r: [0, 0, -0.2] }),
  ...[0, 2.1, 4.2].map((a) => part(tube(0.03, 0.07, 0.3), PALE, { p: [Math.cos(a) * 0.15, 0.06, Math.sin(a) * 0.15], r: [Math.sin(a) * 1.1, 0, -Math.cos(a) * -1.1] })),
  part(ball(0.34), MINT[0], { p: [0, 1.02, 0], s: [1.1, 0.85, 1.1], skin: 'plain' }), part(ball(0.25), MINT[1], { p: [0.26, 1.16, 0.12], skin: 'plain' }), part(ball(0.24), MINT[1], { p: [-0.25, 1.12, 0.1], skin: 'plain' }), part(ball(0.22), MINT[2], { p: [0.02, 1.34, 0.04], skin: 'plain' }),
  ...[[0.2, 0.86, 0.3], [-0.16, 0.9, 0.32], [0.36, 0.94, -0.1]].map((p) => part(ball(0.075), 0xfaffd8, { p, skin: 'plain' })),
], 0.03);

const MOTES = 9;
function haloMap() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const f = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  f.addColorStop(0, 'rgba(150,255,170,0.95)'); f.addColorStop(0.45, 'rgba(90,255,140,0.45)'); f.addColorStop(1, 'rgba(60,255,120,0)');
  g.fillStyle = f; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class Roots {
  constructor(stage, fx) {
    this.stage = stage;
    this.fx = fx;
    this.list = [];
    this.flat = new THREE.PlaneGeometry(1.15, 1.15).rotateX(-Math.PI / 2);
    this.halos = new Map();        // tree -> the glow on the ground under it
    this.streams = new Map();      // tree and drinker -> what flows between them
    // The stream shows through whatever stands in front of it, or the leaves would hide it.
    const magic = (opacity, map = null) => new THREE.MeshBasicMaterial({ color: map ? 0xffffff : 0xa8ffb4, map, transparent: true, opacity, depthWrite: false, depthTest: !!map });
    this.magic = { halo: magic(0.8, haloMap()), ribbon: magic(0.3), mote: magic(0.85) };
    this.moteShape = new THREE.IcosahedronGeometry(0.075, 1);
    // From 0 to 1 along x, sagging upwards.
    this.ribbonShape = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.5, 1, 0), new THREE.Vector3(1, 0, 0)), 18, 0.055, 6);
  }

  at(x, y) {
    let r = this.list.find((o) => o.x === x && o.y === y);
    if (r) return r;
    const group = new THREE.Group();
    const wood = clump[(x + y) % 2]();
    const crack = new THREE.Mesh(this.flat, new THREE.MeshBasicMaterial({ map: crackMap(), transparent: true, depthWrite: false, opacity: 0 }));
    wood.rotation.y = 0.5 + ((x * 3 + y * 5) % 4) * 0.4;
    wood.position.y = -2;
    crack.position.y = 0.03;
    crack.rotation.y = x * 2 + y;
    group.add(wood, crack);
    group.position.set(this.stage.x(x), 0, this.stage.x(y));
    this.stage.scene.add(group);
    r = { x, y, group, wood, crack, state: 'warn', t: 0 };
    this.list.push(r);
    return r;
  }

  burst(tiles) { for (const { x, y } of tiles) Object.assign(this.at(x, y), { state: 'up', t: 0 }); }

  // Sap on its way from each tree to whoever stands at x, z.
  drink(trees, x, z) {
    for (const t of trees) {
      const [a, b] = [this.stage.x(t.x), this.stage.x(t.y)];
      for (let i = 0; i < 12; i++) { const k = i / 12; this.fx.bit(this.fx.sparks, a + (x - a) * k, 0.9 + Math.sin(k * Math.PI) * 0.5, b + (z - b) * k, 0.15, 0.5, 0.11, 0.5 + k * 0.5, i % 2 ? 0xb8f07a : 0xe8ffb0); }
    }
  }

  // A glow under every healing tree, and a faint stream from each one he is drinking from.
  tend(world, whereIs, time) {
    const { stage } = this;
    const [trees, flows] = [new Set(), new Set()];
    for (const o of world.obstacles.values()) {
      if (!o.grown) continue;
      trees.add(o.id);
      let halo = this.halos.get(o.id);
      if (!halo) {
        halo = new THREE.Mesh(this.flat, this.magic.halo);
        halo.position.set(stage.x(o.x), 0.025, stage.x(o.y));
        stage.scene.add(halo);
        this.halos.set(o.id, halo);
      }
      halo.scale.setScalar(1.45 + Math.sin(time * 2.4 + o.id) * 0.14);
    }
    for (const e of world.foes.list) {
      if (e.who !== 'oak' || e.sheep || e.state === 'arrive' || e.health >= e.most) continue;
      const to = whereIs(e);
      if (!to) continue;
      for (const o of world.foes.mind.sapTrees(e)) {
        const id = `${o.id}>${e.id}`;
        flows.add(id);
        let s = this.streams.get(id);
        if (!s) {
          s = { group: new THREE.Group(), ribbon: new THREE.Mesh(this.ribbonShape, this.magic.ribbon), motes: Array.from({ length: MOTES }, () => new THREE.Mesh(this.moteShape, this.magic.mote)) };
          s.group.add(s.ribbon, ...s.motes);
          for (const m of s.group.children) m.renderOrder = 5;
          stage.scene.add(s.group);
          this.streams.set(id, s);
        }
        const [x, z] = [stage.x(o.x), stage.x(o.y)];
        const [dx, dz] = [to.x - x, to.z - z];
        const high = 0.7 + Math.sin(time * 1.7 + o.id) * 0.08;
        s.group.position.set(x, 1.15, z);
        s.ribbon.rotation.y = -Math.atan2(dz, dx);
        s.ribbon.scale.set(Math.hypot(dx, dz), high, 1);
        s.motes.forEach((m, i) => {
          const k = (i / MOTES + time * 0.45) % 1;
          m.position.set(dx * k + Math.sin(time * 5 + i * 2) * 0.05, 2 * k * (1 - k) * high + Math.sin(time * 4 + i * 3) * 0.05, dz * k + Math.cos(time * 5 + i * 2) * 0.05);
          m.scale.setScalar(Math.max(0.01, Math.sin(k * Math.PI)) * (0.7 + (i % 3) * 0.3));
        });
      }
    }
    for (const [id, m] of this.halos) if (!trees.has(id)) { m.removeFromParent(); this.halos.delete(id); }
    for (const [id, s] of this.streams) if (!flows.has(id)) { s.group.removeFromParent(); this.streams.delete(id); }
  }

  update(enemies, dt, time) {
    const coming = new Set();
    for (const e of enemies) {
      if (e.plan !== 'roots' || e.state !== 'windup') continue;
      for (const { x, y } of e.marks) { const r = this.at(x, y); coming.add(r); if (r.state === 'sink') Object.assign(r, { state: 'warn', t: 0 }); }
    }
    this.list = this.list.filter((r) => {
      r.t += dt;
      const { wood, crack } = r;
      if (r.state === 'warn') {
        if (!coming.has(r)) Object.assign(r, { state: 'sink', t: 0, from: wood.position.y });     // called off, unless they are just about to burst
        const up = Math.min(1, r.t / 0.5);
        wood.position.set(Math.sin(time * 41 + r.x) * 0.018, -2 + up * (2 - DEEP + 0.24) + Math.sin(time * 7 + r.x * 2 + r.y) * 0.04, Math.sin(time * 37 + r.y) * 0.018);
        crack.material.opacity = up;
        if (R() < dt * 3) this.fx.dust(r.group.position.x, r.group.position.z, 1, 0x8a6238);
      } else if (r.state === 'up') {
        const k = Math.min(1, r.t / RISE);
        wood.position.set(0, -DEEP * (1 - k) + Math.sin(k * Math.PI) * 0.16, 0);
        wood.rotation.z = Math.sin(r.t * 17) * 0.13 * Math.exp(-r.t * 4);
        crack.material.opacity = 1;
        if (r.t > RISE + HOLD) Object.assign(r, { state: 'sink', t: 0, from: 0 });
      } else {
        const k = Math.min(1, r.t / SINK);
        wood.position.y = r.from + (-2 - r.from) * k * k;
        crack.material.opacity = 1 - k;
        if (k >= 1) { r.group.removeFromParent(); crack.material.dispose(); return false; }
      }
      return true;
    });
  }

  clear() {
    for (const r of this.list) { r.group.removeFromParent(); r.crack.material.dispose(); }
    this.list = [];
    for (const m of this.halos.values()) m.removeFromParent();
    for (const s of this.streams.values()) s.group.removeFromParent();
    this.halos.clear();
    this.streams.clear();
  }
}
