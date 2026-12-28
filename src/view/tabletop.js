// Game night: the arena is a battle mat on somebody's table, and a tile is one inch. Everything
// around it is the size it really would be: cans, bowls, books, pencils and dice.
import * as THREE from 'three';
import { part, model } from './toon.js';
import { makeDie } from './dice.js';
import { scatter } from './room.js';
import { LABEL, paintLabel } from './labels.js';
import { DRINKS } from '../data/tuning.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ball = (r, d = 2) => new THREE.IcosahedronGeometry(r, d);
const tube = (a, b, h, n = 24) => new THREE.CylinderGeometry(a, b, h, n);
const cone = (r, h, n = 7) => new THREE.ConeGeometry(r, h, n);
const FLAT = [Math.PI / 2, 0, 0];
const LYING = [0, 0, Math.PI / 2];
const fine = (parts, ink = 0.016) => parts.map((g) => { g.userData.ink = ink; return g; });
const base = (color = 0x2f2c38) => part(tube(0.44, 0.47, 0.09), color, { p: [0, 0.045, 0] });

// ---- on the mat ----
const FOAM = [0xb9bccb, 0xa9adbe, 0xc8cbd8];
const wall = [0, 1].map((v) => model([
  part(box(0.98, 0.66, 0.62), FOAM[v], { p: [0, 0.33, 0], skin: 'stone' }),
  ...[-0.34, 0, 0.34].map((x) => part(box(0.2, 0.2, 0.66), FOAM[2], { p: [x, 0.75, 0] })),
], 0.024));
const pine = model([base(0x4f7a3a), part(tube(0.07, 0.09, 0.3, 8), 0x7a5236, { p: [0, 0.22, 0] }), ...[[0.42, 0.5, 0.5], [0.33, 0.45, 0.82], [0.22, 0.4, 1.12]].map(([r, h, y], i) => part(cone(r, h, 9), [0x3f8f4a, 0x4aa156, 0x58b463][i], { p: [0, y, 0], skin: 'plain' }))], 0.026);
const oak = model([base(0x4f7a3a), part(tube(0.08, 0.11, 0.46, 8), 0x7a5236, { p: [0, 0.3, 0] }), ...[[0, 0.8, 0, 0.36], [0.22, 0.68, 0.12, 0.24], [-0.22, 0.7, -0.06, 0.25]].map(([x, y, z, r]) => part(ball(r, 1), 0x62b04e, { p: [x, y, z], skin: 'plain' }))], 0.026);
const CHIPS = [0xd8343f, 0x3f74c8, 0x3fa35c, 0xf0b83c];
const counters = [0, 1].map((v) => model([[-0.18, 0.12, 5 - v * 2], [0.2, 0.16, 3 + v], [0.02, -0.2, 7 - v]].flatMap(([x, z, n], k) => Array.from({ length: n }, (_, i) => part(tube(0.2, 0.2, 0.075, 16), CHIPS[(i + k + v) % 4], { p: [x + Math.sin(i * 3 + k) * 0.015, 0.04 + i * 0.08, z] }))), 0.018));
const fighter = (color, extra) => model([base(), part(cone(0.24, 0.6, 10), color, { p: [0, 0.38, 0] }), part(ball(0.15), color, { p: [0, 0.78, 0] }), ...extra(color)], 0.024);
const MINIS = [
  fighter(0x9aa3b8, (c) => [part(box(0.05, 0.62, 0.03), 0xdfe3ec, { p: [0.28, 0.66, 0.08], r: [0, 0, -0.3] }), part(tube(0.16, 0.16, 0.05, 12), c, { p: [-0.24, 0.48, 0.12], r: FLAT })]),
  fighter(0x8a7fc0, (c) => [part(cone(0.19, 0.4, 10), c, { p: [0, 1.02, 0] }), part(tube(0.022, 0.022, 0.95, 6), 0xb58a58, { p: [0.28, 0.52, 0.06] }), part(ball(0.07, 1), 0x5fd0ff, { p: [0.28, 1.02, 0.06] })]),
];

export function pieces({ id, type, x, y }, world) {
  if (type === 'wall') {
    const beside = (dx, dy) => world.obstacleAt(x + dx, y + dy)?.type === 'wall';
    return { make: wall[(x + y) % 2], turn: !beside(1, 0) && !beside(-1, 0) && (beside(0, 1) || beside(0, -1)) ? Math.PI / 2 : 0 };
  }
  if (type === 'tree') return { make: id % 2 ? pine : oak, turn: id * 1.7 };
  return id % 4 === 3 ? { make: MINIS[(id >> 2) % 2], turn: 0.6 } : { make: counters[id % 2], turn: id };
}
export const makeHem = model([part(box(1.02, 0.05, 0.13), 0x8c2f3c, { p: [0.5, 0.025, 0] })], 0.012);

// ---- on the table ----
const can = (main) => model([
  part(tube(1.28, 1.28, 4.1), main, { p: [0, 2.35, 0] }),
  part(tube(1.02, 1.28, 0.32), 0xd3d8e4, { p: [0, 4.55, 0] }), part(tube(1.28, 0.98, 0.32), 0xd3d8e4, { p: [0, 0.16, 0] }), part(tube(1.06, 1.06, 0.08), 0xeef1f7, { p: [0, 4.74, 0] }),
  part(tube(0.24, 0.24, 0.05, 12), 0xaab0c0, { p: [0.12, 4.81, 0.1], s: [1.5, 1, 1] }),
], 0.05);
const bottle = (glass, cap) => model([
  part(tube(1.2, 1.2, 4.2), glass, { p: [0, 2.1, 0], skin: 'plain' }), part(tube(0.42, 1.2, 1.6), glass, { p: [0, 5, 0], skin: 'plain' }), part(tube(0.4, 0.42, 1), glass, { p: [0, 6.2, 0], skin: 'plain' }),
  part(tube(0.5, 0.5, 0.45, 16), cap, { p: [0, 6.9, 0] }),
], 0.05);

// The game's own drinks.
const labels = {};
function label(id, radius) {
  const known = labels[id];
  if (known) return new THREE.Mesh(known.geometry, known.material);
  const canvas = Object.assign(document.createElement('canvas'), { width: LABEL.w, height: LABEL.h });
  const c = canvas.getContext('2d');
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  paintLabel(c, id, DRINKS[id]);
  document.fonts?.load('100px "Lilita One"').then(() => { paintLabel(c, id, DRINKS[id]); map.needsUpdate = true; }, () => {});      // the first field can be built before the font is in
  const geometry = new THREE.CylinderGeometry(radius, radius, (Math.PI * 2 * radius * LABEL.h) / LABEL.w, 40, 1, true).rotateY(-Math.PI / 3);
  const m = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.1 }));
  labels[id] = m;
  return new THREE.Mesh(geometry, m.material);
}
const drink = (id, make, radius, y) => () => {
  const g = new THREE.Group();
  const m = label(id, radius);
  m.position.y = y;
  m.receiveShadow = true;
  g.add(make(), m);
  return g;
};
const canOf = (id) => drink(id, can(DRINKS[id].tint), 1.3, 2.4);
const bottleOf = (id, glass, cap) => drink(id, bottle(glass, cap), 1.22, 2.35);
const CANS = ['boom', 'cider', 'punch', 'gold'].map(canOf);
const BOTTLES = [bottleOf('stout', 0x6a4a3a, 0xa98ad6), bottleOf('mead', 0xd9973a, 0xd8343f), bottleOf('trow', 0x3f9a5c, 0x9a86c8)];
const bowl = (color, bits) => model([
  part(tube(2.5, 1.5, 1.3), color, { p: [0, 0.65, 0] }), part(new THREE.TorusGeometry(2.46, 0.13, 8, 32), color, { p: [0, 1.3, 0], r: FLAT }), part(ball(2.2, 3), bits[0], { p: [0, 0.95, 0], s: [1, 0.35, 1] }),
  ...Array.from({ length: 46 }, (_, i) => { const a = i * 2.4; const r = Math.sqrt(i / 46) * 2.1; return bits[1](Math.cos(a) * r, 1.72 - r * r * 0.1, Math.sin(a) * r, i); }),
], 0.035);
const BOWLS = [
  bowl(0x3f74c8, [0xe89a2e, (x, y, z, i) => part(tube(0.44, 0.44, 0.07, 3), [0xf2a838, 0xf6b94e, 0xe8962a][i % 3], { p: [x, y, z], r: [i * 1.3, i, i * 0.7], skin: 'plain' })]),
  bowl(0xc84f8a, [0xf6e3a8, (x, y, z, i) => part(ball(0.27, 1), [0xfff3cf, 0xffe9a8, 0xfff8e4][i % 3], { p: [x, y, z], s: [1, 0.8, 1.1] })]),
  bowl(0xf4efe2, [0xb04a3a, (x, y, z, i) => part(ball(0.21, 2), [0xd8343f, 0x3f74c8, 0x3fa35c, 0xf0b83c, 0xf08a2e][i % 5], { p: [x, y, z], s: [1, 0.6, 1] })]),
];
const book = (color, trim) => model([
  part(box(6.2, 0.16, 8.2), color, { p: [0, 0.08, 0] }), part(box(5.9, 0.7, 7.9), 0xfaf1d8, { p: [0.08, 0.5, 0] }), part(box(6.2, 0.16, 8.2), color, { p: [0, 0.92, 0] }), part(box(0.2, 1, 8.2), color, { p: [-3.05, 0.5, 0] }),
  part(new THREE.TorusGeometry(1.5, 0.14, 6, 24), trim, { p: [0, 1.02, -0.5], r: FLAT }), part(ball(0.9, 0), trim, { p: [0, 1.05, -0.5], s: [1, 0.25, 1] }), part(box(4, 0.08, 0.5), trim, { p: [0, 1.02, 2.6] }), part(box(2.6, 0.08, 0.3), trim, { p: [0, 1.02, 3.3] }),
], 0.045);
const BOOKS = [book(0x8c2f3c, 0xe8b23c), book(0x2f5a8c, 0xd3d8e4)];
const pencil = (color) => model([
  part(tube(0.17, 0.17, 5.2, 6), color, { p: [0, 0.17, 0], r: LYING }), part(tube(0, 0.17, 0.5, 6), 0xf0d2a0, { p: [-2.85, 0.17, 0], r: LYING, skin: 'plain' }), part(tube(0, 0.06, 0.18, 6), 0x2f2c38, { p: [-3.03, 0.17, 0], r: LYING }),
  part(tube(0.185, 0.185, 0.34, 10), 0xc9cedb, { p: [2.75, 0.17, 0], r: LYING }), part(tube(0.17, 0.17, 0.36, 10), 0xf08aa8, { p: [3.08, 0.17, 0], r: LYING }),
], 0.024);
const PENCILS = [pencil(0xf0b83c), pencil(0x3fa35c), pencil(0xd8343f)];
const sheet = model([
  part(box(5.2, 0.03, 6.8), 0xfffaf0, { p: [0, 0.015, 0] }),
  ...fine([part(box(4.4, 0.02, 0.5), 0x8c2f3c, { p: [0, 0.035, -2.9] }), ...[0, 1, 2, 3, 4, 5].map((i) => part(box(0.72, 0.02, 0.72), 0xd9cfe8, { p: [-2, 0.035, -1.9 + i * 0.86] })), ...Array.from({ length: 12 }, (_, i) => part(box(2.9 - (i * 7 % 4) * 0.3, 0.02, 0.07), 0x9a93a8, { p: [0.6 - (i * 7 % 4) * 0.15, 0.035, -1.9 + i * 0.42] }))], 0.002),
], 0.012);
const card = (c) => model([part(box(1.5, 0.05, 2.1), 0xfffaf0, { p: [0, 0.03, 0] }), part(box(1.2, 0.03, 0.95), c, { p: [0, 0.06, -0.35] }), ...fine([0, 1, 2].map((i) => part(box(1, 0.02, 0.07), 0x8a8398, { p: [0, 0.06, 0.4 + i * 0.2] })), 0.002)], 0.016);
const CARDS = [card(0xd8343f), card(0x3f74c8), card(0x3fa35c)];
const dragon = model([                                      // the one the players haven't noticed yet
  part(tube(1.15, 1.2, 0.18), 0x2f2c38, { p: [0, 0.09, 0] }), part(ball(0.62), 0xc23b3b, { p: [0, 0.85, 0], s: [0.85, 1, 1.2] }), part(ball(0.42), 0xf0c878, { p: [0, 0.8, 0.42], s: [0.75, 1, 0.7] }),
  ...[[0, 1.45, 0.42, 0.24], [0, 1.78, 0.56, 0.22]].map(([x, y, z, r]) => part(ball(r), 0xc23b3b, { p: [x, y, z] })), part(ball(0.3), 0xc23b3b, { p: [0, 2.1, 0.68], s: [0.85, 0.8, 1.3] }),
  ...[-1, 1].flatMap((s) => [part(cone(0.07, 0.42), 0xf0e6cc, { p: [s * 0.14, 2.4, 0.46], r: [-0.6, 0, 0] }), part(ball(0.055, 1), 0xffe14d, { p: [s * 0.17, 2.2, 0.92] }), part(cone(0.85, 1.5, 3), 0xe0603c, { p: [s * 0.95, 1.6, -0.2], r: [0.2, 0, -s * 0.9], s: [1, 1, 0.12] }), part(ball(0.22), 0xc23b3b, { p: [s * 0.42, 0.34, 0.3], s: [1, 1.1, 1.3] })]),
  part(tube(0.05, 0.24, 1.3, 9), 0xc23b3b, { p: [0.4, 0.42, -0.8], r: [-1.2, 0, -0.5] }),
], 0.03);

const upright = Math.PI * 0.2;
export function buildTable(stage, world, rnd) {
  const die = () => { const sides = [4, 6, 8, 20][Math.floor(rnd() * 4)]; return makeDie(sides, 1 + Math.floor(rnd() * sides), 1.25); };
  const of = (list) => () => list[Math.floor(rnd() * list.length)]();
  // A different drink each time, until they have all been out.
  const each = (list) => { let left = []; return () => { if (!left.length) left = [...list]; return left.splice(Math.floor(rnd() * left.length), 1)[0](); }; };
  // The big things first, so that there is always at least one of each kind that fits.
  scatter(stage, world, rnd, [[each(CANS), 3, 3, true], [each(BOTTLES), 3, 2, true], [of(BOWLS), 5.4, 3, true], [of(BOOKS), 8, 2, true], [dragon, 2.8, 2, true]], 12, () => upright + (rnd() - 0.5) * 0.9);
  scatter(stage, world, rnd, [[die, 1.5, 6], [of(PENCILS), 5, 2], [sheet, 6.4, 2], [of(CARDS), 2.2, 3], [of(counters), 1.2, 2], [of(MINIS), 1.3, 2]], 30, () => upright + (rnd() - 0.5) * 1.6);
}
