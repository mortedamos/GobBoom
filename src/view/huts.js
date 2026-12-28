// Sheds and outhouses. Each is built from loose pieces (wall panels, doors, roof
// sections, odds and ends) that stand together as one model until a blast, and
// then go their separate ways, end over end.
import * as THREE from 'three';
import { part, model } from './toon.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ball = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
const tube = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
const ring = (r, t) => new THREE.TorusGeometry(r, t, 6, 14);
const FLAT = [Math.PI / 2, 0, 0];
const R = Math.random;

// What each roof is laid with.
const roofing = (st) => (st.bamboo ? 'thatch' : st.snow ? 'plain' : 'tiles');
const STYLES = {
  meadow: { wood: [0xa87b4c, 0x9a6d40, 0xb58a58], beam: 0x71502f, roof: [0xb4503c, 0x9c4232], door: 0x4b7fa6 },
  castle: { wood: [0xcfc3a4, 0xc4b795, 0xd8cdb0], beam: 0x5a4030, roof: [0x5a6788, 0x4c5876], door: 0x8e3b2c },
  winter: { wood: [0x8f6a4a, 0x82603f, 0x9b7755], beam: 0x5b3f2b, roof: [0xf2f6fb, 0xdde7f2], door: 0x3f7a5c, snow: true },
  graveyard: { wood: [0x77707c, 0x6a6470, 0x857e88], beam: 0x3f3a46, roof: [0x4d4560, 0x40394f], door: 0x5f7a45 },
  tavern: { wood: [0xb98a58, 0xa67a4c, 0xc79a66], beam: 0x54301f, roof: [0x9a4a3a, 0x86402f], door: 0x7a4426 },
  dungeon: { wood: [0x8a6a4a, 0x7c5d40, 0x98785a], beam: 0x45434f, roof: [0x5f5a80, 0x524d70], door: 0x7a3fa8 },
  factory: { wood: [0xb0aaa3, 0xa39d97, 0xbcb7b0], beam: 0x7b8296, roof: [0xc8703c, 0xb5622f], door: 0xe0a63e },
  tabletop: { wood: [0xd8c8a0, 0xcbb98e, 0xe4d6b2], beam: 0x8a5a34, roof: [0xb4503c, 0x9c4232], door: 0x3f74c8 },
  ship: { wood: [0xa8754a, 0x98683f, 0xb58355], beam: 0x4a2d22, roof: [0x3f6a7c, 0x355a6a], door: 0xb4463c },
  jungle: { wood: [0xb3a455, 0xa39447, 0xc2b466], beam: 0x6b5a2c, roof: [0xc9a659, 0xb08d45], door: 0x7a4a2c, bamboo: true },
};
export const hutColors = (terrain) => [...STYLES[terrain].wood, STYLES[terrain].beam, STYLES[terrain].roof[0]];

// A stretch of wall `len` wide and `tall` high, facing +z with its foot at y 0.
const planks = (st, len, tall, seed) => {
  const n = Math.max(2, Math.round(len / 0.24));
  const w = len / n;
  const boards = Array.from({ length: n }, (_, i) => {
    const color = st.wood[(i * 2 + seed) % 3];
    const p = [-len / 2 + w * (i + 0.5), tall / 2, 0];
    return st.bamboo ? part(tube(w * 0.52, w * 0.52, tall, 7), color, { p }) : part(box(w * 0.94, tall, 0.08), color, { p });
  });
  return [...boards, ...[0.2, 0.8].map((k) => part(box(len, 0.07, 0.05), st.beam, { p: [0, tall * k, 0.06] }))];
};
const place = (parts, at, turn = 0) => {
  const m = new THREE.Matrix4().makeRotationY(turn).setPosition(...at);
  return parts.map((g) => g.clone().applyMatrix4(m));
};
const lift = (parts, x, y, z) => place(parts, [x, y, z]);

// Pieces are { parts, at, kind, loose }: geometry where it stands, its centre,
// and whether it falls off when the hut is only damaged. The long side runs along x.
function outhouse(st) {
  const W = 0.68;
  const tall = 1.16;
  const e = W / 2;
  const piece = (parts, at, kind, loose) => ({ parts, at, kind, loose });
  return [
    piece(place(planks(st, W, tall, 0), [e, 0, 0], Math.PI / 2), [e, 0.6, 0], 'wall'),
    piece(place(planks(st, W, tall, 1), [-e, 0, 0], -Math.PI / 2), [-e, 0.6, 0], 'wall'),
    piece(place(planks(st, W, tall, 2), [0, 0, -e], Math.PI), [0, 0.6, -e], 'wall'),
    piece([                                             // the door, with its crescent moon
      part(box(0.56, 1.04, 0.07), st.door, { p: [0, 0.54, e] }),
      part(box(0.07, tall, 0.11), st.beam, { p: [-0.31, tall / 2, e] }), part(box(0.07, tall, 0.11), st.beam, { p: [0.31, tall / 2, e] }),
      part(tube(0.12, 0.12, 0.03, 16), 0xffe08a, { p: [0, 0.82, e + 0.04], r: FLAT }),
      part(tube(0.1, 0.1, 0.034, 16), st.door, { p: [0.055, 0.84, e + 0.045], r: FLAT }),
      part(ball(0.04), 0xe8c050, { p: [0.19, 0.5, e + 0.06] }),
    ], [0, 0.55, e], 'door'),
    piece([                                             // lean-to roof
      part(box(0.94, 0.08, 1.0), st.roof[0], { p: [0, 1.27, 0], r: [0.24, 0, 0], skin: roofing(st) }),
      ...[-0.3, 0, 0.3].map((z, i) => part(box(0.96, 0.05, 0.24), st.roof[i % 2], { p: [0, 1.32 - z * 0.24, z], r: [0.24, 0, 0], skin: roofing(st) })),
      ...(st.snow ? [part(ball(0.2, 2), 0xffffff, { p: [-0.2, 1.4, -0.12], s: [1.5, 0.45, 1.2] })] : []),
    ], [0, 1.3, 0], 'roof'),
    piece([                                             // the throne itself
      part(box(0.5, 0.36, 0.34), st.beam, { p: [0, 0.2, -0.1] }), part(ring(0.13, 0.05), 0xf0e4c4, { p: [0, 0.4, -0.08], r: FLAT }),
    ], [0, 0.3, -0.1], 'odd'),
    piece([part(tube(0.09, 0.09, 0.15, 12), 0xffffff, { p: [0.18, 0.55, -0.2], r: [0, 0, Math.PI / 2] }), part(tube(0.035, 0.035, 0.16, 8), 0xa87b4c, { p: [0.18, 0.55, -0.2], r: [0, 0, Math.PI / 2] })], [0.18, 0.55, -0.2], 'odd'),
  ];
}

function shed(st, w, d) {
  const W = w - 0.2;
  const D = d - 0.2;
  const tall = 0.82 + (d > 1 ? 0.08 : 0);
  const pieces = [];
  const add = (parts, at, kind, loose = false) => pieces.push({ parts, at, kind, loose });
  const bay = W / w;
  const doorBay = w > 2 ? 1 : 0;
  for (let i = 0; i < w; i++) {
    const x = -W / 2 + bay * (i + 0.5);
    if (i === doorBay) {
      add([
        part(box(bay * 0.72, tall * 0.88, 0.07), st.door, { p: [x, tall * 0.45, D / 2] }),
        part(box(bay * 0.62, 0.07, 0.05), st.beam, { p: [x, tall * 0.2, D / 2 + 0.05] }), part(box(bay * 0.62, 0.07, 0.05), st.beam, { p: [x, tall * 0.7, D / 2 + 0.05] }),
        part(box(bay * 0.72, 0.07, 0.05), st.beam, { p: [x, tall * 0.45, D / 2 + 0.05], r: [0, 0, 0.7] }),
        ...[-1, 1].map((s) => part(box(0.09, tall, 0.11), st.beam, { p: [x + s * bay * 0.42, tall / 2, D / 2] })),
        part(ball(0.045), 0xe8c050, { p: [x + bay * 0.25, tall * 0.45, D / 2 + 0.07] }),
      ], [x, tall / 2, D / 2], 'door');
    } else add(place(planks(st, bay, tall, i), [x, 0, D / 2]), [x, tall / 2, D / 2], 'wall', i === w - 1);
    add(place(planks(st, bay, tall, i + 1), [x, 0, -D / 2], Math.PI), [x, tall / 2, -D / 2], 'wall');
  }
  const rise = 0.3 + d * 0.13;
  const deep = D / d;
  for (const s of [-1, 1]) {
    for (let j = 0; j < d; j++) {
      const z = -D / 2 + deep * (j + 0.5);
      const parts = place(planks(st, deep, tall, j + (s > 0 ? 0 : 2)), [s * W / 2, 0, z], s * Math.PI / 2);
      if (j === d - 1) {                                // a window in each end
        parts.push(part(box(0.06, 0.3, 0.34), 0x2a2430, { p: [s * (W / 2 + 0.05), tall * 0.55, z] }), part(box(0.05, 0.24, 0.28), 0xffd77a, { p: [s * (W / 2 + 0.07), tall * 0.55, z] }),
          part(box(0.05, 0.26, 0.04), st.beam, { p: [s * (W / 2 + 0.085), tall * 0.55, z] }), part(box(0.05, 0.04, 0.3), st.beam, { p: [s * (W / 2 + 0.085), tall * 0.55, z] }));
      }
      add(parts, [s * W / 2, tall / 2, z], 'wall', d > 1 && j === 0);
    }
    // The triangle under the ridge, in boards.
    add([0, 1, 2].map((k) => part(box(0.08, rise / 3, D * (0.86 - k * 0.3)), st.wood[k], { p: [s * W / 2, tall + rise * (k + 0.5) / 3, 0] })), [s * W / 2, tall + rise * 0.4, 0], 'wall');
  }
  // Two slopes of roof, a section for each tile along the ridge.
  const run = D / 2 + 0.14;
  const tilt = Math.atan2(rise, D / 2);
  const slope = run / Math.cos(tilt);
  const roofW = (W + 0.2) / w;
  for (let i = 0; i < w; i++) {
    const x = -(W + 0.2) / 2 + roofW * (i + 0.5);
    for (const s of [-1, 1]) {
      const y = tall + rise - Math.tan(tilt) * run / 2 + 0.05;
      const rows = 3;
      const parts = [part(box(roofW, 0.07, slope), st.roof[1], { p: [x, y, s * run / 2], r: [s * tilt, 0, 0], skin: roofing(st) })];
      for (let k = 0; k < rows; k++) {
        const t = (k + 0.5) / rows;
        parts.push(part(box(roofW * 0.985, 0.06, slope / rows * 0.9), st.roof[(k + i) % 2], { p: [x, tall + rise + 0.1 - Math.tan(tilt) * run * t, s * run * t], r: [s * tilt, 0, 0], skin: roofing(st) }));
      }
      add(parts, [x, y, s * run / 2], 'roof', s > 0 && i === w - 1 && w > 1);
    }
    add([part(box(roofW, 0.1, 0.14), st.beam, { p: [x, tall + rise + 0.12, 0] }), ...(st.snow ? [part(ball(0.2, 2), 0xffffff, { p: [x, tall + rise + 0.16, 0], s: [1.6, 0.5, 1] })] : [])], [x, tall + rise + 0.12, 0], 'beam');
  }
  if (w * d >= 4) {                                     // a crooked stovepipe
    const [x, z] = [W * 0.28, -D * 0.2];
    const y = tall + rise;
    add([part(tube(0.09, 0.09, 0.5), 0x5a5663, { p: [x, y + 0.1, z] }), part(tube(0.13, 0.13, 0.08), 0x44414d, { p: [x, y + 0.36, z] })], [x, y + 0.12, z], 'odd');
  }
  // What was being kept in there.
  add([part(tube(0.15, 0.11, 0.24), 0x8b93a5, { p: [W * 0.2, 0.16, 0] }), part(ring(0.14, 0.02), 0x5d6373, { p: [W * 0.2, 0.3, 0] })], [W * 0.2, 0.2, 0], 'odd');
  add([part(tube(0.03, 0.03, 0.7, 6), 0xa87b4c, { p: [-W * 0.2, 0.4, 0] }), part(box(0.2, 0.24, 0.04), 0x8b93a5, { p: [-W * 0.2, 0.12, 0] })], [-W * 0.2, 0.35, 0], 'odd');
  if (w > 2) add([part(ring(0.2, 0.045), 0x71502f, { p: [0, 0.3, 0] }), part(box(0.36, 0.05, 0.05), 0x9a7046, { p: [0, 0.3, 0] }), part(box(0.05, 0.36, 0.05), 0x9a7046, { p: [0, 0.3, 0] })], [0, 0.3, 0], 'odd');
  return pieces;
}

const cache = {};
// { whole, damaged, pieces: [{ make, at, kind, loose }] } for a size and terrain.
function kit(w, d, terrain) {
  return cache[`${w}x${d} ${terrain}`] ||= (() => {
    const st = STYLES[terrain];
    const all = w * d === 1 ? outhouse(st) : shed(st, w, d);
    const solid = all.filter((p) => p.kind !== 'odd' || p.at[1] > 0.9);
    const dark = part(box(w - 0.36, 0.5, d - 0.36), 0x2a2430, { p: [0, 0.25, 0] });       // gloom behind the gaps
    return {
      whole: model(solid.flatMap((p) => p.parts), 0.022),
      damaged: model([dark, ...solid.filter((p) => !p.loose).flatMap((p) => p.parts)], 0.022),
      pieces: all.map(({ parts, at, kind, loose }) => ({ make: model(lift(parts, ...at.map((n) => -n)), 0.022), at, kind, loose })),
    };
  })();
}
const turned = (hut) => (hut.h > hut.w ? Math.PI / 2 : 0);
const kitFor = (hut, terrain) => kit(Math.max(hut.w, hut.h), Math.min(hut.w, hut.h), terrain);

// The tiles a hut hides from the camera: those just behind it.
export function hides(hut, { x, y }) {
  return x >= hut.x - 1 && x < hut.x + hut.w && y >= hut.y - 1 && y < hut.y + hut.h && !(x === hut.x - 1 && y > hut.y);
}
export const middle = (hut) => ({ x: hut.x + (hut.w - 1) / 2, y: hut.y + (hut.h - 1) / 2 });

// The standing hut: swaps to its damaged self once it has been hit.
export function hutModel(hut, terrain) {
  const root = new THREE.Group();
  const { whole, damaged } = kitFor(hut, terrain);
  const inner = new THREE.Group();
  inner.rotation.y = turned(hut);
  root.add(inner);
  let shown = null;
  root.userData.show = () => {
    const make = hut.toughness < hut.full ? damaged : whole;
    if (make === shown) return;
    shown = make;
    inner.clear();
    const look = make();
    for (const m of look.children) m.material = m.material.clone();      // so this hut can fade by itself
    inner.add(look);
  };
  // See-through while something that matters is behind it.
  let opacity = 1;
  root.userData.fade = (hiding, dt) => {
    opacity += ((hiding ? 0.38 : 1) - opacity) * Math.min(1, dt * 9);
    for (const { material } of inner.children[0].children) {
      if (material.transparent !== opacity < 0.98) { material.transparent = opacity < 0.98; material.needsUpdate = true; }
      material.opacity = opacity;
    }
  };
  root.userData.show();
  return root;
}

const GRAVITY = 15;
const LINGER = 2.1;          // seconds on the ground before shrinking away
export class Wreckage {
  constructor(stage, fx) { this.stage = stage; this.fx = fx; this.list = []; this.calm = false; }

  clear() { for (const p of this.list) this.stage.scene.remove(p.root); this.list = []; }

  // Throw a hut's pieces outward from the blast; only the loose ones if it still stands.
  blow(hut, from, world, looseOnly = false) {
    const mid = middle(hut);
    const [cx, cz] = [this.stage.x(mid.x), this.stage.x(mid.y)];
    const turn = turned(hut);
    const push = new THREE.Vector3(mid.x - from.x, 0, mid.y - from.y);
    if (push.lengthSq() > 0.01) push.normalize();
    this.bounds = [-0.5 - this.stage.half, world.w - 0.5 - this.stage.half, -0.5 - this.stage.half, world.h - 0.5 - this.stage.half];
    this.drop = ['castle', 'ship'].includes(world.terrain);
    for (const p of kitFor(hut, world.terrain).pieces) {
      if (looseOnly && !p.loose) continue;
      if (!looseOnly && p.loose && hut.shed) continue;            // already gone
      const root = p.make();
      const at = new THREE.Vector3(...p.at).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn);
      root.position.set(cx + at.x, at.y, cz + at.z);
      root.rotation.y = turn;
      const out = new THREE.Vector3(at.x, 0, at.z);
      if (out.lengthSq() < 0.01) out.set(R() - 0.5, 0, R() - 0.5);
      out.normalize();
      const roof = p.kind === 'roof' || p.kind === 'beam';
      const speed = looseOnly ? 2 : (roof ? 2.4 : 3.6) + R() * 2.4;
      const v = out.multiplyScalar(speed).addScaledVector(push, looseOnly ? 0.4 : 1.6 + R() * 1.4);
      v.y = looseOnly ? 3.5 : (roof ? 10.5 : p.kind === 'odd' ? 11 : 6.5) + R() * 3.6;
      // End over end: tumble about the level axis across the line of flight.
      const axis = new THREE.Vector3(v.z, (R() - 0.5) * 1.5, -v.x).normalize();
      this.list.push({ root, v, axis, spin: (8 + R() * 9) * (this.calm ? 0.3 : 1), t: 0, still: 0, bounces: 0, size: 0.25 + R() * 0.1 });
      this.stage.scene.add(root);
    }
    if (looseOnly) hut.shed = true;
  }

  update(dt) {
    if (!dt) return;
    this.list = this.list.filter((p) => {
      p.t += dt;
      const { position } = p.root;
      if (!p.still) {
        p.v.y -= GRAVITY * dt;
        position.addScaledVector(p.v, dt);
        p.root.rotateOnWorldAxis(p.axis, p.spin * dt);
        const [x1, x2, z1, z2] = this.bounds;
        const ground = !this.drop || (position.x > x1 && position.x < x2 && position.z > z1 && position.z < z2) ? 0.12 : -20;
        if (position.y < ground && p.v.y < 0 && position.y > ground - 1.5) {
          position.y = ground;
          p.bounces++;
          this.fx.dust(position.x, position.z, 4, this.stage.look.dirt[1]);
          if (p.bounces > 2) p.still = p.t;
          else {
            p.v.y *= -0.42;
            p.v.x *= 0.62; p.v.z *= 0.62;
            p.spin *= 0.6;
          }
        }
        if (position.y < -9) { this.stage.scene.remove(p.root); return false; }
      }
      const rest = p.still ? p.t - p.still : 0;
      p.root.scale.setScalar(Math.max(0.01, 1 - Math.max(0, rest - LINGER) * 2.2));
      if (rest < LINGER + 0.45) return true;
      this.stage.scene.remove(p.root);
      return false;
    });
  }
}

// ---- treasure ----
const chestBody = [
  part(box(0.62, 0.3, 0.42), 0x9c5f34, { p: [0, 0.17, 0] }),
  ...[-0.24, 0.24].map((x) => part(box(0.08, 0.32, 0.45), 0xd9a441, { p: [x, 0.17, 0] })),
  part(box(0.66, 0.05, 0.46), 0xd9a441, { p: [0, 0.33, 0] }),
];
const lid = [
  part(tube(0.21, 0.21, 0.62, 14), 0xb0703e, { p: [0, 0.35, 0], r: [0, 0, Math.PI / 2] }),
  ...[-0.24, 0.24].map((x) => part(tube(0.225, 0.225, 0.08, 14), 0xd9a441, { p: [x, 0.35, 0], r: [0, 0, Math.PI / 2] })),
];
export const makeChest = model([...chestBody, ...lid, part(box(0.13, 0.16, 0.06), 0xffe08a, { p: [0, 0.33, 0.23] })], 0.025);
export const makeOpenChest = model([
  ...chestBody,
  ...lid.map((g) => g.clone().translate(0, -0.35, 0.21).rotateX(-1.5).translate(0, 0.35, -0.21)),
  part(ball(0.2), 0xffd23e, { p: [0, 0.32, 0], s: [1.25, 0.35, 0.8] }),
], 0.025);
