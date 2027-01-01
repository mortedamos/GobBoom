// The contraptions: what each looks like, and how it moves. All are built facing along +x.
import * as THREE from 'three';
import { BOULDER, PILLAR, WAYS } from '../data/gadgets.js';
import { pipe, pipeOf } from './pipes.js';
import { part, model } from './toon.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ball = (r, d = 2) => new THREE.IcosahedronGeometry(r, d);
const tube = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, n);
const ring = (r, t, n = 22) => new THREE.TorusGeometry(r, t, 6, n);
const LYING = [0, 0, Math.PI / 2];      // a tube along x
const FLAT = [Math.PI / 2, 0, 0];
const ACROSS = [0, Math.PI / 2, 0];     // a ring facing along x
const WOOD = 0xb07a48, DARKWOOD = 0x7d5230, IRON = 0x565b6e, STEEL = 0x8f97ab, BRASS = 0xe0a63e, RED = 0xd8406e, CREAM = 0xfff1d6;
const facing = (dir) => -dir * Math.PI / 2;

const pivot = model([
  part(box(0.16, 0.24, 0.5), IRON, { p: [0, 0.12, 0] }), part(tube(0.07, 0.07, 0.66, 10), BRASS, { p: [0, 0.25, 0], r: FLAT }),
], 0.02);
// Two tiles long, with a painted pad at either end.
const plank = model([
  part(box(1.84, 0.07, 0.56), WOOD),
  ...[-0.62, 0.62].flatMap((x) => [part(box(0.5, 0.03, 0.5), 0xe0703a, { p: [x, 0.05, 0] }), part(tube(0.13, 0.13, 0.03, 16), CREAM, { p: [x, 0.065, 0] })]),
  ...[-0.3, 0.3].map((x) => part(box(0.07, 0.09, 0.6), DARKWOOD, { p: [x, 0, 0] })),
], 0.02);
// A padded board on a post: a bomb meets it at a slant.
const bumper = model([
  part(tube(0.34, 0.38, 0.12, 20), IRON, { p: [0, 0.06, 0] }), part(tube(0.1, 0.1, 0.4, 12), STEEL, { p: [0, 0.28, 0] }),
  part(box(1.08, 0.3, 0.14), RED, { p: [0, 0.5, 0] }), part(box(1.1, 0.07, 0.17), CREAM, { p: [0, 0.5, 0] }),
  ...[-0.54, 0.54].map((x) => part(ball(0.12, 1), BRASS, { p: [x, 0.5, 0] })),
], 0.022);
const frame = model([
  ...[-0.33, 0.33].flatMap((z) => [
    part(box(0.86, 0.11, 0.11), DARKWOOD, { p: [0, 0.08, z] }), part(box(0.1, 0.4, 0.09), WOOD, { p: [-0.12, 0.26, z] }), part(box(0.44, 0.08, 0.08), WOOD, { p: [0.1, 0.24, z], r: [0, 0, -0.8] }),
  ]),
  part(box(0.1, 0.1, 0.72), DARKWOOD, { p: [0.36, 0.08, 0] }), part(tube(0.07, 0.07, 0.74, 10), BRASS, { p: [-0.12, 0.34, 0], r: FLAT }),
  part(new THREE.ConeGeometry(0.1, 0.2, 4), 0xffcf5c, { p: [0.49, 0.1, 0], r: [0, 0, -Math.PI / 2] }),
], 0.02);
// Swings about the axle, which is where its origin is.
const arm = model([
  part(box(0.62, 0.08, 0.1), WOOD, { p: [-0.1, 0, 0] }), part(tube(0.22, 0.15, 0.1, 14), DARKWOOD, { p: [-0.36, 0.03, 0] }), part(ring(0.21, 0.03), BRASS, { p: [-0.36, 0.08, 0], r: FLAT }),
  part(box(0.16, 0.2, 0.24), IRON, { p: [0.24, -0.02, 0] }),
], 0.018);
const carriage = model([
  ...[-0.24, 0.24].flatMap((z) => [
    part(box(0.7, 0.2, 0.09), WOOD, { p: [-0.04, 0.24, z] }),
    ...[-0.26, 0.2].flatMap((x) => [part(tube(0.15, 0.15, 0.08, 16), DARKWOOD, { p: [x, 0.15, z * 1.4], r: FLAT }), part(tube(0.05, 0.05, 0.1, 10), BRASS, { p: [x, 0.15, z * 1.4], r: FLAT })]),
  ]), part(box(0.5, 0.08, 0.44), DARKWOOD, { p: [-0.06, 0.2, 0] }),
], 0.02);
// A wide mouth on top of the breech, to drop a bomb into.
const barrel = model([
  part(tube(0.17, 0.24, 0.84), IRON, { p: [0.06, 0, 0], r: LYING }), part(ball(0.24), IRON, { p: [-0.36, 0, 0] }),
  part(tube(0.22, 0.22, 0.1), STEEL, { p: [0.47, 0, 0], r: LYING }), part(tube(0.13, 0.13, 0.11), 0x181420, { p: [0.472, 0, 0], r: LYING }),
  ...[-0.14, 0.2].map((x) => part(ring(0.215, 0.03), BRASS, { p: [x, 0, 0], r: ACROSS })),
  part(tube(0.24, 0.12, 0.2, 16), BRASS, { p: [-0.26, 0.28, 0] }), part(tube(0.19, 0.19, 0.03, 16), 0x181420, { p: [-0.26, 0.38, 0] }),
], 0.022);
const pillars = {};
const pillar = (terrain) => (pillars[terrain] ||= (() => {
  const [stone, trim] = { jungle: [0x93a08c, 0x6f9a6a], graveyard: [0xa9a4b6, 0x8a8598], dungeon: [0x8f89aa, 0xb0aac8], castle: [0xc3bed0, 0xa9a4ba] }[terrain] || [0xbcb7c9, 0x9d98ae];
  return model([
    part(box(0.72, 0.16, 0.72), trim, { p: [0, 0.08, 0] }), part(tube(0.24, 0.27, 1.5, 9), stone, { p: [0, 0.9, 0], skin: 'rock' }),
    ...[0.55, 1.1].map((y) => part(tube(0.285, 0.285, 0.06, 9), trim, { p: [0, y, 0] })), part(tube(0.36, 0.26, 0.14, 9), trim, { p: [0, 1.68, 0] }), part(box(0.7, 0.14, 0.7), stone, { p: [0, 1.81, 0] }),
  ], 0.026);
})());
const lump = (color, marks, skin) => model([part(ball(0.44, 1), color, { skin }), ...marks], 0.03);
const boulders = {
  stone: lump(0x9a96a6, [[0.32, 0.25, 0.1], [-0.2, 0.3, 0.24], [0.05, -0.33, 0.25], [-0.34, -0.1, -0.2]].map((p) => part(ball(0.12, 1), 0x7f7b8c, { p })), 'rock'),
  winter: lump(0xf2f8ff, [[0.3, 0.24, 0.16], [-0.26, 0.28, 0.14], [0.05, -0.3, 0.28], [-0.1, 0.1, -0.38]].map((p) => part(ball(0.12, 1), 0xcfe2f5, { p }))),
  // A giant glass marble, with a swirl in it.
  tabletop: model([part(ball(0.43, 3), 0x58c4d8), part(ring(0.4, 0.07), 0xff8a5c, { r: [0.5, 0.3, 0] }), part(ring(0.4, 0.05), CREAM, { r: [1.2, 0.9, 0] })], 0.026),
};
const stand = model([
  ...[-0.42, 0.42].map((z) => part(box(0.1, 1.25, 0.1), 0x9c3b32, { p: [0, 0.62, z] })), part(box(0.14, 0.12, 1.12), 0xb5493c, { p: [0, 1.24, 0] }), part(box(0.34, 0.1, 1), 0x7a2c28, { p: [0, 0.05, 0] }),
], 0.022);
const disc = model([
  part(tube(0.38, 0.38, 0.06, 28), BRASS, { r: LYING }), part(ring(0.37, 0.045, 30), 0xb87f2a, { r: ACROSS }), part(tube(0.13, 0.13, 0.09, 18), 0xffd874, { r: LYING }),
], 0.02);
// A heap of gunpowder, and the streak from it to the next.
const heap = model([
  ...[[0, 0, 0.13], [0.11, 0.08, 0.08], [-0.1, 0.09, 0.07], [0.02, -0.12, 0.08]].map(([x, z, r]) => part(ball(r, 1), 0x4a4452, { p: [x, 0.02, z], s: [1, 0.55, 1] })),
], 0.014);
const streak = model([0.17, 0.3, 0.43].map((x, i) => part(ball(0.085, 1), i % 2 ? 0x3d3846 : 0x4a4452, { p: [x, 0.015, (i % 2 ? 1 : -1) * 0.025], s: [1.3, 0.5, 1] })), 0.012);

// Something to show for each in the Sandbox.
const posed = (...bits) => () => {
  const g = new THREE.Group();
  for (const [make, y = 0, tilt = 0, x = 0] of bits) { const m = make(); m.position.set(x, y, 0); m.rotation.z = tilt; g.add(m); }
  return g;
};
export const sampleGadget = (type, terrain) => ({
  seesaw: posed([pivot], [plank, 0.3, 0.22]), bumper, catapult: posed([frame], [arm, 0.34, 0.1, -0.12]), cannon: posed([carriage], [barrel, 0.46]),
  pillar: pillar(terrain), boulder: posed([boulders[terrain] || boulders.stone, 0.42]), powder: posed([heap], [streak]), pipe: pipe(terrain), gong: posed([stand], [disc, 0.72]),
})[type];

export class GadgetViews {
  constructor(stage, fx) { this.stage = stage; this.fx = fx; this.views = new Map(); this.falling = []; }
  clear() {
    for (const v of this.views.values()) this.stage.scene.remove(v.root);
    for (const f of this.falling) this.stage.scene.remove(f.root);
    this.views.clear();
    this.falling = [];
  }

  make(g, world) {
    const root = new THREE.Group();
    const v = { root, kick: 9, age: 0, dir: facing(g.dir), tilt: 0, roll: new THREE.Quaternion() };
    const add = (make, y = 0, x = 0) => { const m = make(); m.position.set(x, y, 0); root.add(m); return m; };
    if (g.type === 'seesaw') { add(pivot, 0, 0.5); v.part = add(plank, 0.3, 0.5); } else if (g.type === 'bumper') add(bumper);
    else if (g.type === 'catapult') { add(frame); v.part = add(arm, 0.34, -0.12); } else if (g.type === 'cannon') { add(carriage); v.part = add(barrel, 0.46); }
    else if (g.type === 'pillar') add(pillar(world.terrain)); else if (g.type === 'boulder') v.part = add(boulders[world.terrain] || boulders.stone, 0.42);
    else if (g.type === 'pipe') add(pipeOf(world, g)); else if (g.type === 'gong') { add(stand); v.part = add(disc, 0.72); v.dir = -Math.PI / 4; }
    else if (g.type === 'powder') {
      add(heap);
      for (const [i, [dx, dy]] of WAYS.entries()) if (world.gadgets.powder.has(`${g.x + dx},${g.y + dy}`)) add(streak).rotation.y = facing(i);
    }
    this.stage.scene.add(root);
    this.views.set(g.id, v);
    return v;
  }

  // Something has just happened to it.
  kick(g) { const v = this.views.get(g.id); if (v) v.kick = 0; }
  // Down it comes: keep its picture until it has hit the floor.
  topple(g, way) {
    const v = this.views.get(g.id);
    if (!v) return;
    this.views.delete(g.id);
    this.falling.push({ root: v.root, way, t: 0 });
  }

  sync(world, dt, time) {
    const X = (t) => this.stage.x(t);
    const seen = new Set();
    for (const g of [...world.gadgets.list, ...world.gadgets.powder.values()]) {
      seen.add(g.id);
      const v = this.views.get(g.id) || this.make(g, world);
      v.age += dt;
      v.kick += dt;
      const { root, part: moving } = v;
      const shake = Math.sin(v.kick * 32) * Math.exp(-v.kick * 6);
      const pop = Math.min(1, v.age * 4);
      root.scale.setScalar(Math.max(0.01, pop * (1 + Math.sin(pop * Math.PI) * 0.18)));
      if (g.type === 'boulder') {
        const [x, z] = [X(g.x), X(g.y)];
        if (v.age <= dt) root.position.set(x, 0, z);
        const step = Math.min(1, dt / BOULDER.time);
        const [dx, dz] = [x - root.position.x, z - root.position.z].map((d) => Math.sign(d) * Math.min(Math.abs(d), step));
        root.position.x += dx; root.position.z += dz;
        if (dx || dz) moving.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.sign(dz), 0, -Math.sign(dx)).normalize(), Math.hypot(dx, dz) / 0.42));
        continue;
      }
      root.position.set(X(g.x), 0, X(g.y));
      if (g.type === 'powder') {
        root.visible = !g.out;
        if (g.lit) { this.fx.fuse(X(g.x), 0.12, X(g.y), dt); this.fx.fuse(X(g.x), 0.2, X(g.y), dt); }
        continue;
      }
      // The short way round to wherever it faces now.
      const want = g.type === 'gong' ? -Math.PI / 4 : g.type === 'bumper' ? (g.dir % 2 ? -1 : 1) * Math.PI / 4 : facing(g.dir);
      const turn = Math.atan2(Math.sin(want - v.dir), Math.cos(want - v.dir));
      v.dir += turn * (1 - Math.exp(-dt * 12));
      root.rotation.y = v.dir;
      if (g.type === 'seesaw') {
        v.tilt += ((g.down ? -0.3 : 0.3) - v.tilt) * (1 - Math.exp(-dt * 18));
        moving.rotation.z = v.tilt + shake * 0.08;
      } else if (g.type === 'catapult') moving.rotation.z = 0.12 - Math.max(0, 1 - v.kick * 2.2) ** 0.6 * 2;
      else if (g.type === 'cannon') {
        moving.position.x = v.kick < 0.5 ? -0.22 * (1 - v.kick * 2) : 0;
        const full = g.loaded ? 1 + Math.sin(time * 14) * 0.035 : 1;
        moving.scale.set(1, full, full);
        if (g.loaded) this.fx.fuse(X(g.x) - Math.cos(v.dir) * 0.26, 0.9, X(g.y) + Math.sin(v.dir) * 0.26, dt);
      } else if (g.type === 'gong') {
        moving.rotation.z = Math.sin(v.kick * 11) * Math.exp(-v.kick * 1.6) * 0.5;
        // Still humming, it can't be rung.
        moving.position.y = 0.72 + (g.rest ? Math.sin(time * 50) * 0.012 : 0);
      } else if (v.kick < 1) { root.scale.x *= 1 + shake * 0.12; root.scale.z *= 1 - shake * 0.12; }
    }
    for (const [id, v] of this.views) if (!seen.has(id)) { this.stage.scene.remove(v.root); this.views.delete(id); }
    this.falling = this.falling.filter((f) => {
      f.t += dt;
      const k = Math.min(1, f.t / PILLAR.time);
      const tip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(f.way[1], 0, -f.way[0]), k ** 2.2 * Math.PI / 2);
      f.root.quaternion.copy(tip);
      f.root.position.y = k * 0.22;
      if (f.t < PILLAR.time + 0.05) return true;
      this.stage.scene.remove(f.root);
      return false;
    });
  }
}
