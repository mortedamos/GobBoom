// The adventurers' tavern: its furniture, and the room built around the arena.
import * as THREE from 'three';
import { part, model } from './toon.js';
import { makeWindow } from './models.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ball = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
const tube = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n);
const ring = (r, t) => new THREE.TorusGeometry(r, t, 6, 16);
const FLAT = [Math.PI / 2, 0, 0];

const OAK = [0x8a4f2c, 0x7a4426, 0x9a5c35];
const TOP = 0xc88a4c;
const DARK = 0x54301f;
const IRON = 0x4a4957;
const PEWTER = 0xb9bdc9;
const fine = (parts) => parts.map((g) => { g.userData.ink = 0.014; return g; });

// ---- what stands on tables and bars ----
const tankard = (x, y, z) => fine([
  part(tube(0.075, 0.085, 0.17, 10), PEWTER, { p: [x, y + 0.085, z] }),
  part(ball(0.075), 0xfff6df, { p: [x, y + 0.18, z], s: [1.05, 0.55, 1.05] }),
  part(ring(0.05, 0.014), PEWTER, { p: [x + 0.1, y + 0.09, z] }),
]);
const bottle = (x, y, z, color) => fine([
  part(tube(0.055, 0.06, 0.2, 9), color, { p: [x, y + 0.1, z] }),
  part(tube(0.022, 0.04, 0.12, 8), color, { p: [x, y + 0.26, z] }),
  part(tube(0.026, 0.026, 0.04, 6), 0xd8c69a, { p: [x, y + 0.33, z] }),
]);
const roast = (x, y, z) => fine([
  part(tube(0.17, 0.13, 0.03, 14), PEWTER, { p: [x, y + 0.015, z] }),
  part(ball(0.1, 2), 0xb5652b, { p: [x, y + 0.09, z], s: [1.25, 0.8, 0.9] }),
  part(tube(0.02, 0.02, 0.12, 6), 0xf3e6c8, { p: [x + 0.15, y + 0.12, z], r: [0, 0, -1] }),
]);
const candle = (x, y, z) => fine([
  part(tube(0.075, 0.085, 0.03, 10), 0xd9a441, { p: [x, y + 0.015, z] }),
  part(tube(0.03, 0.035, 0.14, 8), 0xf6ecd2, { p: [x, y + 0.1, z] }),
  part(new THREE.ConeGeometry(0.028, 0.09, 7), 0xffb52e, { p: [x, y + 0.22, z] }),
]);
const map = (x, y, z) => fine([
  part(box(0.36, 0.012, 0.26), 0xecd9a8, { p: [x, y + 0.008, z], r: [0, 0.3, 0] }),
  part(box(0.09, 0.014, 0.03), 0xb4463c, { p: [x + 0.07, y + 0.012, z + 0.03], r: [0, 1.1, 0] }),
  part(box(0.09, 0.014, 0.03), 0xb4463c, { p: [x + 0.07, y + 0.012, z + 0.03], r: [0, -0.4, 0] }),
]);

const HIGH = 0.56;
const table = (extra) => model([
  part(tube(0.46, 0.46, 0.08, 18), TOP, { p: [0, HIGH - 0.04, 0] }),
  part(tube(0.4, 0.36, 0.07, 14), OAK[1], { p: [0, HIGH - 0.11, 0] }),
  part(tube(0.09, 0.12, 0.42, 9), OAK[0], { p: [0, 0.25, 0] }),
  part(box(0.6, 0.08, 0.13), OAK[1], { p: [0, 0.05, 0], r: [0, 0.6, 0] }), part(box(0.6, 0.08, 0.13), OAK[1], { p: [0, 0.05, 0], r: [0, 2.17, 0] }),
  ...extra,
], 0.028);
const TABLES = [
  table([...tankard(-0.2, HIGH, 0.12), ...tankard(0.2, HIGH, 0.18), ...roast(0.02, HIGH, -0.14)]),
  table([...map(-0.04, HIGH, 0.08), ...candle(0.22, HIGH, -0.14), ...tankard(-0.2, HIGH, -0.2)]),
  table([...bottle(0.02, HIGH, -0.12, 0x4f8a57), ...tankard(-0.22, HIGH, 0.06), ...tankard(0.2, HIGH, 0.14), ...tankard(0.24, HIGH, -0.16)]),
];

// Faces +z.
const chair = model([
  ...[-0.17, 0.17].flatMap((x) => [part(box(0.07, 0.3, 0.07), OAK[1], { p: [x, 0.15, 0.17] }), part(box(0.07, 0.86, 0.07), OAK[1], { p: [x, 0.43, -0.18] })]),
  part(box(0.46, 0.07, 0.46), OAK[2], { p: [0, 0.33, 0] }),
  part(box(0.38, 0.12, 0.05), OAK[2], { p: [0, 0.76, -0.18] }), part(box(0.38, 0.08, 0.05), OAK[2], { p: [0, 0.55, -0.18] }),
], 0.026);
const stool = model([
  part(tube(0.22, 0.2, 0.09, 14), 0xa8423a, { p: [0, 0.52, 0] }),
  ...[0, 1, 2].map((i) => { const a = i * 2.09 + 0.5; return part(tube(0.035, 0.04, 0.5, 7), OAK[1], { p: [Math.sin(a) * 0.14, 0.24, Math.cos(a) * 0.14], r: [-Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2] }); }),
  part(ring(0.16, 0.02), IRON, { p: [0, 0.2, 0], r: FLAT }),
], 0.026);

// A length of bar, panelled on every side so it can run either way or turn a corner.
const BAR = 0.8;
const bar = (extra) => model([
  part(box(0.94, 0.1, 0.94), DARK, { p: [0, 0.05, 0] }),
  part(box(0.88, 0.62, 0.88), OAK[0], { p: [0, 0.4, 0] }),
  ...[0, 1, 2, 3].flatMap((i) => [-0.21, 0.21].map((x) => part(box(0.32, 0.4, 0.04), OAK[2], { p: [x, 0.4, 0.45] }).rotateY(i * Math.PI / 2))),
  part(box(1, 0.09, 1), TOP, { p: [0, BAR - 0.045, 0] }),
  ...extra,
], 0.026);
const BARS = [
  bar([...tankard(-0.24, BAR, 0.24), ...tankard(0.02, BAR, 0.3), ...bottle(0.26, BAR, -0.22, 0xb4463c), ...bottle(0.1, BAR, -0.28, 0x4f8a57)]),
  bar([                                                     // an ale cask with a tap
    part(tube(0.24, 0.24, 0.5, 14), 0xc99a5e, { p: [0, BAR + 0.29, -0.06], r: FLAT }),
    ...[-0.2, 0.12].map((z) => part(ring(0.245, 0.025), IRON, { p: [0, BAR + 0.29, z - 0.02] })),
    part(tube(0.03, 0.03, 0.14, 7), 0xd9a441, { p: [0, BAR + 0.17, 0.25], r: FLAT }), part(box(0.1, 0.03, 0.03), 0xd9a441, { p: [0, BAR + 0.23, 0.29] }),
    part(box(0.44, 0.09, 0.34), DARK, { p: [0, BAR + 0.045, -0.06] }),
  ]),
  bar([...roast(-0.16, BAR, 0.1), ...candle(0.26, BAR, 0.24), ...tankard(0.2, BAR, -0.2)]),
  bar([...[0, 1, 2].map((i) => bottle(-0.26 + i * 0.24, BAR, -0.24, [0x4a7fb0, 0xd9a441, 0x8a4fa0][i])).flat(), ...tankard(0.22, BAR, 0.22)]),
];

// The piece for an obstacle, and which way it faces: chairs to their table, stools at the bar.
export function furniture({ id, type, x, y }, world) {
  if (type === 'wall') return { make: BARS[(x * 3 + y * 5) % 4], turn: 0 };
  if (type === 'tree') return { make: TABLES[id % 3], turn: id * 1.7 };
  const next = (kind) => [[0, 1], [1, 0], [0, -1], [-1, 0]].find(([dx, dy]) => world.obstacleAt(x + dx, y + dy)?.type === kind);
  if (next('wall')) return { make: stool, turn: id };
  const at = next('tree');
  return { make: chair, turn: (at ? Math.atan2(...at) : id) + Math.sin(id * 5) * 0.2 };
}

// ---- hung on the walls, facing +z, centred on the wall's foot ----
const hearth = model([
  part(box(1.7, 1.5, 0.3), 0x8d8a9c, { p: [0, 0.75, 0] }),
  ...[-0.68, 0.68].flatMap((x) => [0, 1, 2, 3].map((i) => part(box(0.36 - (i % 2) * 0.06, 0.32, 0.12), [0xb3afc4, 0xa29eb5][i % 2], { p: [x, 0.17 + i * 0.34, 0.17] }))),
  part(box(0.96, 0.95, 0.06), 0x2a1c22, { p: [0, 0.48, 0.15] }),
  part(box(1.9, 0.14, 0.5), OAK[0], { p: [0, 1.53, 0.05] }),
  part(box(1.1, 1.1, 0.24), 0x9b97aa, { p: [0, 2.12, 0] }),
  part(tube(0.07, 0.07, 0.62, 7), 0x5a3826, { p: [0, 0.09, 0.22], r: [0, 0, Math.PI / 2] }), part(tube(0.06, 0.06, 0.5, 7), 0x6b4530, { p: [0.03, 0.19, 0.2], r: [0, 0.3, Math.PI / 2] }),
  ...tankard(-0.6, 1.6, 0.12), ...candle(0.62, 1.6, 0.12), ...bottle(0.34, 1.6, 0.1, 0x4f8a57),
], 0.024);
const shelves = model([0, 1].flatMap((row) => [
  part(box(1.5, 0.07, 0.26), OAK[0], { p: [0, 1.2 + row * 0.55, 0.12] }),
  ...[-0.6, -0.36, -0.12, 0.12, 0.36, 0.6].flatMap((x, i) => ((i + row) % 4 === 3 ? tankard(x, 1.23 + row * 0.55, 0.13) : bottle(x, 1.23 + row * 0.55, 0.13, [0x4f8a57, 0xb4463c, 0x4a7fb0, 0xd9a441, 0x8a4fa0][(i + row * 2) % 5]))),
]), 0.022);
const quests = model([
  part(box(1.4, 0.95, 0.08), 0xa9764a, { p: [0, 1.62, 0.02] }),
  part(box(1.5, 0.09, 0.12), DARK, { p: [0, 2.1, 0.03] }), part(box(1.5, 0.09, 0.12), DARK, { p: [0, 1.14, 0.03] }),
  ...[[-0.45, 1.75, 0.34, 0.42], [-0.02, 1.62, 0.36, 0.5], [0.44, 1.78, 0.32, 0.36], [0.42, 1.36, 0.3, 0.26], [-0.46, 1.33, 0.32, 0.24]].flatMap(([x, y, w, h], i) => fine([
    part(box(w, h, 0.02), [0xf2e6c4, 0xe8d6a4][i % 2], { p: [x, y, 0.08], r: [0, 0, Math.sin(i * 4) * 0.1] }),
    part(ball(0.035), 0xc23b3b, { p: [x, y + h / 2 - 0.05, 0.11] }),
    ...[0, 1].map((j) => part(box(w * 0.6, 0.025, 0.02), 0x7a6450, { p: [x, y - 0.02 - j * 0.07, 0.085] })),
  ])),
], 0.02);
const swords = model([
  ...[-1, 1].flatMap((s) => [
    part(box(0.08, 1.15, 0.03), 0xcfd4df, { p: [s * 0.05, 1.72, 0.07], r: [0, 0, s * 0.8] }),
    part(box(0.3, 0.06, 0.06), 0xd9a441, { p: [s * 0.4, 1.37, 0.08], r: [0, 0, s * 0.8] }),
    part(box(0.07, 0.2, 0.06), DARK, { p: [s * 0.49, 1.29, 0.08], r: [0, 0, s * 0.8] }),
  ]),
  part(tube(0.34, 0.34, 0.09, 18), 0x3f6a9c, { p: [0, 1.7, 0.12], r: FLAT }),
  part(ring(0.33, 0.04), 0xd9a441, { p: [0, 1.7, 0.15] }), part(ball(0.1), 0xd9a441, { p: [0, 1.7, 0.18] }),
], 0.022);
const trophy = model([                                      // a dragon that lost
  part(tube(0.4, 0.4, 0.08, 16), OAK[0], { p: [0, 1.7, 0.02], r: FLAT }),
  part(ball(0.26, 2), 0x5d9a4a, { p: [0, 1.76, 0.22], s: [1, 0.95, 1] }),
  part(box(0.3, 0.17, 0.36), 0x6dac57, { p: [0, 1.66, 0.48] }), part(box(0.27, 0.07, 0.3), 0x4b7f3c, { p: [0, 1.53, 0.43] }),
  ...[-1, 1].flatMap((s) => [
    part(new THREE.ConeGeometry(0.07, 0.38, 8), 0xf0e4c4, { p: [s * 0.2, 2.06, 0.12], r: [-0.4, 0, -s * 0.4] }),
    part(ball(0.06), 0xffd23e, { p: [s * 0.13, 1.86, 0.42] }), part(ball(0.028), 0x1a1418, { p: [s * 0.13, 1.86, 0.475] }),
    part(ball(0.03), 0x35592b, { p: [s * 0.07, 1.74, 0.66] }),
    part(new THREE.ConeGeometry(0.025, 0.08, 6), 0xffffff, { p: [s * 0.1, 1.57, 0.63], r: [Math.PI, 0, 0] }),
  ]),
], 0.022);
const lantern = model([
  part(box(0.05, 0.05, 0.26), IRON, { p: [0, 1.95, 0.12] }), part(new THREE.ConeGeometry(0.14, 0.12, 6), IRON, { p: [0, 1.86, 0.24] }),
  part(tube(0.09, 0.09, 0.2, 6), 0xffcf5c, { p: [0, 1.7, 0.24] }), part(tube(0.12, 0.12, 0.04, 6), IRON, { p: [0, 1.58, 0.24] }),
], 0.02);

// Runs of wall along x from a to b.
const PLASTER = 0xdcc79f;
const TALL = 2.7;
const SHY = 0.04;            // how far fillings stop short of the end of a wall, or they flicker through the post there
const beam = (a, b, y, h, d, color) => part(box(b - a, h, d), color, { p: [(a + b) / 2, y, 0] });
function tallWall(length, door) {
  const [a, b] = [-length / 2, length / 2];
  const runs = door === null ? [[a, b]] : [[a, door - 0.78], [door + 0.78, b]];
  const parts = [beam(a, b, TALL, 0.2, 0.3, DARK)];
  for (const [from, to] of runs) {
    const [l, r] = [from + SHY, to - SHY];
    parts.push(beam(l, r, 0.42, 0.84, 0.16, OAK[2]), beam(from, to, 0.88, 0.1, 0.24, DARK), beam(l, r, 1.75, 1.7, 0.1, PLASTER), beam(l, r, 0.06, 0.14, 0.2, DARK));
    const n = Math.max(1, Math.round((to - from) / 2.2));
    for (let i = 0; i <= n; i++) parts.push(part(box(0.18, TALL, 0.22), DARK, { p: [from + 0.09 + (to - from - 0.18) * (i / n), TALL / 2, 0] }));
    for (let x = from + 0.45; x < to - 0.3; x += 0.36) parts.push(...fine([part(box(0.02, 0.62, 0.02), DARK, { p: [x, 0.47, 0.085] })]));
  }
  if (door !== null) parts.push(beam(door - 0.78, door + 0.78, 2.28, 0.64, 0.1, PLASTER));
  return model(parts, 0.024);
}
function lowWall(length, door) {
  const [a, b] = [-length / 2, length / 2];
  const runs = door === null ? [[a, b]] : [[a, door - 0.82], [door + 0.82, b]];
  return model(runs.flatMap(([from, to]) => [beam(from + SHY, to - SHY, 0.17, 0.36, 0.18, OAK[2]), beam(from, to, 0.38, 0.09, 0.28, DARK)]), 0.024);
}

// The room next door, at the end of a passage running out along z from a doorway
// at 0: some floor, low walls and a few tables. In tiles.
export const NEXT = { hall: 3, wide: 5.4, deep: 6 };
export function nextRoom(out, own) {
  const { hall, wide, deep } = NEXT;
  const group = new THREE.Group();
  const add = (make, x, z, turn = 0, mine = false) => {
    const m = make();
    m.position.set(x, 0, z * out);
    m.rotation.y = turn;
    group.add(m);
    if (mine) own(...m.children.map((c) => c.geometry));
  };
  add(lowWall(wide, 0), 0, hall + 0.1, 0, true);
  add(lowWall(wide, null), 0, hall + deep, 0, true);
  for (const x of [-wide / 2, wide / 2]) add(lowWall(deep, null), x, hall + 0.05 + deep / 2, Math.PI / 2, true);
  [[-1.5, 2], [1.4, 3.4], [-1.2, 4.7]].forEach(([x, z], i) => {
    add(TABLES[i], x, hall + z, i);
    for (const s of [-1, 1]) add(chair, x + s * 0.8, hall + z, -s * Math.PI / 2);
  });
  return group;
}

// Tall walls on the two far sides, low ones in front so the room can be seen into.
export function buildRoom(stage, world, rnd) {
  const { ex, ez } = stage;
  const stand = (make, x, z, turned) => {
    const m = make();
    m.position.set(x, 0, stage.mid + z);
    if (turned) m.rotation.y = Math.PI / 2;
    stage.field.add(m);
    return m;
  };
  const wall = (make, x, z, turned, solid) => {
    const m = stand(make, x, z, turned);
    m.children[0].castShadow = solid;          // or the room would sit in the dark
    stage.own.push(...m.children.map((c) => c.geometry));
  };
  // Where a door is along its wall, as the wall is built: x runs backwards on a turned one.
  const door = (d, side) => (d?.side !== side ? null : side === 'right' ? stage.x(d.at) : stage.mid - stage.x(d.at));
  const [w, h] = [2 * ex + 0.2, 2 * ez + 0.2];
  wall(tallWall(w, door(world.gate, 'right')), 0, -ez - 0.02, false, false);
  wall(tallWall(h, door(world.gate, 'left')), -ex - 0.02, 0, true, false);
  wall(lowWall(w, door(world.entry, 'right')), 0, ez, false, true);
  wall(lowWall(h, door(world.entry, 'left')), ex, 0, true, true);

  // One hearth, then whatever else there is room for, never the same twice running.
  const bays = [];
  for (const [long, side] of [[w, 'right'], [h, 'left']]) {
    const way = door(world.gate, side);
    const n = Math.floor((long - 0.8) / 2.15);
    for (let i = 0; i < n; i++) {
      const at = (i - (n - 1) / 2) * 2.15;
      if (way === null || Math.abs(at - way) > 1.75) bays.push([side, at]);
    }
  }
  const hang = (make, [side, at]) => {
    const m = side === 'right' ? stand(make, at, -ez + 0.1) : stand(make, -ex + 0.1, -at, true);
    m.traverse((c) => { c.castShadow = false; });       // the wall it hangs on casts none
  };
  const [warm] = bays.splice(Math.floor(rnd() * bays.length), 1);
  hang(hearth, warm);
  stage.flames.push(warm[0] === 'right' ? [warm[1], 0.18, stage.mid - ez + 0.36] : [-ex + 0.36, 0.18, stage.mid - warm[1]]);
  const window = () => { const m = makeWindow(true); m.children.forEach((c) => { c.position.y += 1.6; }); return m; };
  const wares = [quests, shelves, trophy, swords, window];
  const start = Math.floor(rnd() * wares.length);
  bays.forEach((bay, i) => {
    const make = wares[(start + i) % wares.length];
    hang(make, bay);
    if (make === swords || make === trophy) for (const s of [-0.78, 0.78]) hang(lantern, [bay[0], bay[1] + s]);
  });
}
