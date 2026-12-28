// The dungeon: a torchlit chamber cut into the rock, somewhere under a mountain.
import * as THREE from 'three';
import { part, model } from './toon.js';
import { buildWalls, runsOf, scatter } from './room.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ball = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
const tube = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
const cone = (r, h, n = 6) => new THREE.ConeGeometry(r, h, n);
const FLAT = [Math.PI / 2, 0, 0];
const ROCK = [0x8580a0, 0x958fb0, 0x767192];
const TRIM = 0xaaa4c4;
const IRON = 0x45434f;
const BONE = 0xf0e6cc;
const GOLD = 0xe8b23c;
const fine = (parts, ink = 0.014) => parts.map((g) => { g.userData.ink = ink; return g; });
const skull = (x, y, z, s = 1) => fine([
  part(ball(0.13 * s, 2), BONE, { p: [x, y, z] }), part(box(0.13 * s, 0.09 * s, 0.1 * s), BONE, { p: [x, y - 0.11 * s, z + 0.03 * s] }),
  ...[-0.05, 0.05].map((e) => part(ball(0.034 * s), 0x2a2430, { p: [x + e * s, y + 0.01, z + 0.115 * s] })),
]);

const wall = [0, 1, 2].map((v) => model([
  ...[0, 1, 2].flatMap((row) => (row % 2 ? [[-0.25, 0.48], [0.25, 0.48]] : [[-0.34, 0.3], [0.08, 0.5], [0.42, 0.14]]).map(([x, w], i) => part(box(w, 0.28, 0.94 - ((row + i + v) % 3) * 0.05), ROCK[(row + i + v) % 3], { p: [x, 0.15 + row * 0.29, 0], skin: 'rock' }))),
  part(box(0.98, 0.1, 0.98), TRIM, { p: [0, 0.92, 0], skin: 'rock' }),
  ...(v === 1 ? skull(0, 0.55, 0.47) : []),
], 0.026, true));
const pillar = [0, 1].map((v) => model([
  part(box(0.8, 0.16, 0.8), ROCK[1], { p: [0, 0.08, 0], skin: 'rock' }),
  part(tube(0.27, 0.3, 1.15, 8), ROCK[0], { p: [0, 0.72, 0], skin: 'rock' }),
  part(tube(0.33, 0.33, 0.09, 8), TRIM, { p: [0, 0.62, 0] }),
  part(box(0.72, 0.16, 0.72), TRIM, { p: [0, 1.36, 0], skin: 'rock' }),
  ...(v ? [part(ball(0.2, 2), 0x9c6bff, { p: [0, 1.62, 0] }), part(box(0.3, 0.08, 0.3), GOLD, { p: [0, 1.47, 0] })]
    : [part(tube(0.2, 0.12, 0.16, 8), IRON, { p: [0, 1.52, 0] }), part(cone(0.13, 0.3), 0xf79a2a, { p: [0, 1.74, 0] }), part(cone(0.07, 0.2), 0xffe27a, { p: [0.03, 1.7, 0.07] })]),
], 0.026, true));
const coffin = model([
  part(box(0.66, 0.42, 0.92), ROCK[2], { p: [0, 0.22, 0], skin: 'rock' }),
  part(box(0.74, 0.13, 0.99), TRIM, { p: [0.05, 0.5, 0], r: [0, 0.08, 0], skin: 'rock' }),
  // A skull carved in the lid, looking up.
  ...fine([
    part(ball(0.19, 2), 0xc8c2dc, { p: [0.05, 0.575, -0.08], s: [1, 0.4, 0.92] }), part(box(0.2, 0.1, 0.15), 0xc8c2dc, { p: [0.05, 0.585, 0.12] }),
    ...[-0.075, 0.075].map((x) => part(ball(0.052, 1), 0x3a3450, { p: [0.05 + x, 0.632, -0.03], s: [1, 0.5, 1.1] })), part(ball(0.026, 1), 0x3a3450, { p: [0.05, 0.638, 0.055], s: [1, 0.5, 1.3] }),
    ...[-0.045, 0, 0.045].map((x) => part(box(0.012, 0.02, 0.09), 0x3a3450, { p: [0.05 + x, 0.632, 0.15] })),
  ], 0.01),
], 0.026);
const BOOKS = [0xb4463c, 0x3f7a9c, 0x4f8a57, 0xd9a441, 0x8a4fa0];
const bookcase = model([
  part(box(0.86, 0.96, 0.34), 0x6b4530, { p: [0, 0.48, -0.12] }),
  ...[0.12, 0.42, 0.72].flatMap((y, row) => [0, 1, 2, 3, 4, 5].map((i) => fine([part(box(0.095, 0.17 + ((i * 7 + row) % 3) * 0.03, 0.2), BOOKS[(i * 2 + row) % 5], { p: [-0.3 + i * 0.12, y + 0.1, 0.02], r: [0, 0, (i + row) % 5 === 4 ? 0.22 : 0] })])[0])),
  ...[0.07, 0.38, 0.68, 0.97].map((y) => part(box(0.92, 0.05, 0.4), 0x8a5c3c, { p: [0, y, -0.1] })),
  ...skull(0.24, 1.12, -0.06),
], 0.024);
const cage = model([                                        // whoever was in it has been there a while
  part(box(0.84, 0.12, 0.84), ROCK[2], { p: [0, 0.06, 0], skin: 'rock' }), part(box(0.76, 0.07, 0.76), IRON, { p: [0, 0.15, 0] }),
  ...[-0.33, -0.11, 0.11, 0.33].flatMap((a) => [[a, 0.33], [a, -0.33], [0.33, a], [-0.33, a]].filter(([x, z]) => Math.abs(z) > 0.3 && Math.abs(x) < 0.34 || Math.abs(a) < 0.3)
    .map(([x, z]) => part(tube(0.028, 0.028, 0.92, 6), IRON, { p: [x, 0.62, z] }))),
  part(box(0.78, 0.07, 0.78), IRON, { p: [0, 1.08, 0] }), part(cone(0.5, 0.26, 4), 0x5a5866, { p: [0, 1.24, 0], r: [0, Math.PI / 4, 0] }),
  part(new THREE.TorusGeometry(0.08, 0.026, 6, 12), IRON, { p: [0, 1.43, 0] }),
  ...skull(0, 0.62, 0.06, 1.25), ...fine([0, 1, 2].map((n) => part(box(0.28 - n * 0.04, 0.035, 0.14), BONE, { p: [0, 0.4 - n * 0.075, 0.02] }))),
], 0.022);

export function crypt({ id, type, x, y }) {
  if (type === 'wall') return { make: wall[(x * 5 + y * 3) % 3], turn: 0 };
  if (type === 'tree') return { make: pillar[id % 2], turn: 0 };
  const k = id % 3;
  return { make: [coffin, bookcase, cage][k], turn: k === 0 ? (id % 2) * Math.PI / 2 : 0 };
}

// ---- the chamber itself ----
const TALL = 2.6;
function back(length, door) {
  const parts = [];
  runsOf(length, door).forEach(([a, b], k) => {
    for (let row = 0; row < 6; row++) {
      const deep = TALL / 6;
      for (let x = a, i = 0; x < b - 0.02; i++) {
        const w = Math.min(b - x, i || !(row % 2) ? 0.72 + ((i * 3 + row + k) % 3) * 0.14 : 0.4);
        parts.push(part(box(w - 0.02, deep - 0.02, 0.34 - ((i + row) % 3) * 0.05), ROCK[(i * 2 + row + k) % 3], { p: [x + w / 2, deep * (row + 0.5), 0], skin: 'rock' }));
        x += w;
      }
    }
  });
  if (door !== null) parts.push(part(box(1.6, 0.6, 0.3), ROCK[2], { p: [door, TALL - 0.3, 0], skin: 'rock' }));
  parts.push(part(box(length, 0.18, 0.46), TRIM, { p: [0, TALL + 0.05, 0], skin: 'rock' }));
  return model(parts, 0.02, true);
}
export const low = (length, door) => model(runsOf(length, door, 0.82).flatMap(([a, b]) => [
  part(box(b - a, 0.3, 0.3), ROCK[0], { p: [(a + b) / 2, 0.15, 0], skin: 'stone' }), part(box(b - a, 0.1, 0.4), TRIM, { p: [(a + b) / 2, 0.35, 0], skin: 'rock' }),
]), 0.022, true);

const torch = model([
  part(box(0.16, 0.34, 0.06), IRON, { p: [0, 1.42, 0.09] }), part(tube(0.05, 0.035, 0.52, 7), 0x8a5a34, { p: [0, 1.5, 0.22], r: [0.35, 0, 0] }),
  part(tube(0.1, 0.07, 0.12, 8), IRON, { p: [0, 1.72, 0.3], r: [0.35, 0, 0] }),
], 0.02);
const chains = model([
  part(box(0.9, 0.09, 0.08), IRON, { p: [0, 1.95, 0.08] }),
  ...[-0.32, 0.32].flatMap((x) => [0, 1, 2, 3, 4].map((i) => part(new THREE.TorusGeometry(0.055, 0.018, 5, 10), IRON, { p: [x, 1.86 - i * 0.1, 0.12], r: [0, i % 2 ? Math.PI / 2 : 0, 0] }))),
  ...skull(0, 1.0, 0.18, 1.1), ...fine([0, 1, 2].map((i) => part(box(0.3 - i * 0.04, 0.035, 0.05), BONE, { p: [0, 0.76 - i * 0.09, 0.16] }))),
], 0.018);
const face = model([                                        // a carved demon face
  part(tube(0.52, 0.52, 0.12, 14), ROCK[2], { p: [0, 1.5, 0.08], r: FLAT }), part(ball(0.36, 2), TRIM, { p: [0, 1.5, 0.12], s: [1, 1, 0.55] }),
  ...[-1, 1].flatMap((s) => [part(ball(0.07), 0x6dff9a, { p: [s * 0.14, 1.58, 0.31] }), part(cone(0.08, 0.34), TRIM, { p: [s * 0.32, 1.86, 0.12], r: [0, 0, -s * 0.5] }), part(cone(0.03, 0.12, 5), BONE, { p: [s * 0.09, 1.31, 0.32], r: [Math.PI, 0, 0] })]),
  part(box(0.3, 0.09, 0.06), 0x2a2430, { p: [0, 1.37, 0.28] }),
], 0.02);
const banner = model([
  part(tube(0.03, 0.03, 0.9, 7), GOLD, { p: [0, 2.2, 0.12], r: [0, 0, Math.PI / 2] }), part(box(0.74, 1.05, 0.03), 0x7a3fa8, { p: [0, 1.66, 0.1] }),
  part(cone(0.37, 0.3, 4), 0x7a3fa8, { p: [0, 1.0, 0.1], r: [Math.PI, Math.PI / 4, 0], s: [1.4, 1, 0.06] }), ...skull(0, 1.72, 0.12, 1.3),
], 0.02);

// ---- the caves around it ----
const spire = [0, 1].map((v) => model([part(cone(0.42, 1.5 + v * 0.8, 7), ROCK[v], { p: [0, 0.75 + v * 0.4, 0], skin: 'rock' }), part(cone(0.26, 0.8, 6), ROCK[2], { p: [0.4, 0.4, 0.16], skin: 'rock' })], 0.03, true));
const crystals = [0x5fd0ff, 0xb98aff, 0x6dffb8].map((c) => model([[0, 0.8, 0], [0.26, 0.5, 0.5], [-0.22, 0.44, -0.55]].map(([x, h, r]) => part(tube(0.02, 0.12, h, 5), c, { p: [x, h / 2, x * 0.4], r: [0, 0, -r] })), 0.022));
const shrooms = [0xff8a5c, 0x6fd8c8].map((c) => model([[0, 0.42, 0.24], [0.3, 0.26, 0.15], [-0.24, 0.2, 0.13]].flatMap(([x, h, r]) => [part(tube(0.045, 0.06, h, 7), BONE, { p: [x, h / 2, x * 0.6] }), part(ball(r, 2), c, { p: [x, h, x * 0.6], s: [1, 0.55, 1] })]), 0.022));
const bones = model([...skull(0, 0.12, 0, 1.2), ...[[0.3, 0.6], [-0.28, 2.1], [0.1, 1.3]].map(([x, r]) => part(tube(0.03, 0.03, 0.44, 6), BONE, { p: [x, 0.04, 0.2], r: [Math.PI / 2, 0, r] }))], 0.018);
const boulder = model([part(ball(0.4, 1), ROCK[0], { p: [0, 0.2, 0], s: [1.2, 0.8, 1], skin: 'rock' }), part(ball(0.22, 1), ROCK[1], { p: [0.4, 0.1, 0.2], skin: 'rock' })], 0.028, true);

export function buildDungeon(stage, world, rnd) {
  const { bays, hang, spot } = buildWalls(stage, world, { back, front: low });
  // A torch every other bay, and something nasty in between.
  const wares = [chains, face, banner];
  const start = Math.floor(rnd() * 3);
  bays.forEach((bay, i) => {
    if (i % 2) { hang(wares[(start + i) % 3], bay); return; }
    hang(torch, bay);
    stage.flames.push(spot(bay, 1.76, 0.44));
  });
  scatter(stage, world, rnd, [[() => spire[0](), 1.3, 3, true], [() => spire[1](), 1.4, 3, true], [() => crystals[Math.floor(rnd() * 3)](), 1.1, 3], [() => shrooms[Math.floor(rnd() * 2)](), 1.1, 3], [bones, 1.2, 1], [boulder, 1.3, 3]], 85);
}
