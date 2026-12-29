import * as THREE from 'three';
import { part, model } from './toon.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ball = (r, d = 2) => new THREE.IcosahedronGeometry(r, d);
const tube = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n);
const cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n);
// For what grows or stands there for good: weathered by where it is.
const still = (parts, width) => model(parts, width, true);
// Moves every corner of a shape; corners that touch must move alike.
const warp = (geo, move) => {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const at = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) { move(v.fromBufferAttribute(at, i)); at.setXYZ(i, v.x, v.y, v.z); }
  return g;
};
const chance = (v) => { const n = Math.sin(Math.round(v.x * 500) * 12.9 + Math.round(v.y * 500) * 78.2 + Math.round(v.z * 500) * 37.7) * 4375.5; return n - Math.floor(n); };
// A ragged clump of leaves.
const leaves = (r) => warp(ball(r, 3), (v) => v.multiplyScalar(0.93 + chance(v) * 0.17 + 0.05 * Math.sin(v.x / r * 5 + v.y / r * 4) * Math.sin(v.z / r * 5)));
// A rough boulder, all chips and flats.
const boulder = (r, seed = 0) => { const g = warp(ball(r, 1), (v) => { const k = 0.84 + chance(v.clone().addScalar(seed)) * 0.28; v.multiplyScalar(k); v.y = Math.min(v.y, r * 0.74); }); g.computeVertexNormals(); return g; };
// One tier of a fir, its boughs drooping unevenly.
const boughs = (r, h) => { const g = warp(new THREE.ConeGeometry(r, h, 18, 2), (v) => {
  const out = Math.hypot(v.x, v.z);
  if (out < r * 0.3) return;
  const nth = Math.round(Math.atan2(v.z, v.x) / (Math.PI / 9));
  const k = nth % 2 ? 0.8 : 1.06 + 0.07 * Math.sin(nth * 2.7);
  v.set(v.x * k, v.y + (nth % 2 ? 0.05 : -0.06) * (out / r), v.z * k);
}); g.computeVertexNormals(); return g; };
const ring = (r, t) => new THREE.TorusGeometry(r, t, 6, 16);
// Pale lavender-grey, as on the Kingdom Marches human walls.
const STONE = [0xb0abc0, 0xa09bb3, 0xbcb7c9, 0xc8c3d3, 0xd2cddc];
const FLAT = [Math.PI / 2, 0, 0];

const keg = (wood, dark, band, mark) => model([
  part(tube(0.27, 0.27, 0.2, 14), wood, { p: [0, 0.6, 0] }),
  part(tube(0.33, 0.33, 0.32, 14), wood, { p: [0, 0.36, 0] }),
  part(tube(0.27, 0.27, 0.2, 14), wood, { p: [0, 0.1, 0] }),
  part(tube(0.22, 0.22, 0.04, 14), dark, { p: [0, 0.71, 0] }),
  part(ring(0.32, 0.035), band, { p: [0, 0.52, 0], r: FLAT }),
  part(ring(0.32, 0.035), band, { p: [0, 0.2, 0], r: FLAT }),
  part(ball(0.13, 1), mark, { p: [0.21, 0.36, 0.23], s: [1, 1, 1] }),
  part(tube(0.025, 0.025, 0.16, 6), 0xd8c69a, { p: [0, 0.8, 0], r: [0, 0, 0.25] }),
]);

export const makeExplosive = {
  gob: model([
    part(ball(0.33), 0x3d414d, { p: [0, 0.34, 0] }),
    part(tube(0.14, 0.14, 0.12, 10), 0xc9973f, { p: [0, 0.67, 0] }),
    part(tube(0.03, 0.03, 0.2, 6), 0xd8c69a, { p: [0.03, 0.8, 0], r: [0, 0, -0.4] }),
    part(ball(0.07, 1), 0xffffff, { p: [-0.02, 0.52, 0.25] }),
  ]),
  cross: model([
    part(box(0.72, 0.2, 0.2), 0x4b7fa6, { p: [0, 0.2, 0] }),
    part(box(0.2, 0.2, 0.72), 0x4b7fa6, { p: [0, 0.2, 0] }),
    part(ball(0.19, 1), 0xd9a441, { p: [0, 0.3, 0] }),
    ...[[0.36, 0], [-0.36, 0], [0, 0.36], [0, -0.36]].map(([x, z]) => part(ball(0.12, 1), 0xffffff, { p: [x, 0.2, z] })),
    part(tube(0.025, 0.025, 0.16, 6), 0xd8c69a, { p: [0, 0.54, 0] }),
  ]),
  rocket: model([
    part(tube(0.14, 0.14, 0.5), 0xa8425c, { p: [0, 0.45, 0] }),
    part(cone(0.19, 0.28, 12), 0xd9a441, { p: [0, 0.83, 0] }),
    part(tube(0.15, 0.15, 0.07), 0xffffff, { p: [0, 0.55, 0] }),
    part(box(0.44, 0.17, 0.05), 0x5b4a80, { p: [0, 0.24, 0] }),
    part(box(0.05, 0.17, 0.44), 0x5b4a80, { p: [0, 0.24, 0] }),
  ]),
  fire: model([                                             // clay pot with a burning rag
    part(ball(0.31), 0xb4603a, { p: [0, 0.31, 0], s: [1, 0.92, 1] }),
    part(ring(0.3, 0.035), 0xe0b060, { p: [0, 0.33, 0], r: FLAT }),
    part(tube(0.17, 0.13, 0.14, 12), 0x8a4428, { p: [0, 0.6, 0] }),
    part(cone(0.15, 0.36, 8), 0xf08a24, { p: [0, 0.82, 0] }),
    part(cone(0.08, 0.22, 8), 0xffe27a, { p: [0.02, 0.8, 0.09] }),
  ]),
  firework: model([                                         // a bundle of three rockets
    ...[[-0.17, 0.05, 0xe05468], [0.17, 0.05, 0x35c4b5], [0, -0.14, 0xe8c24a]].flatMap(([x, z, c]) => [
      part(tube(0.12, 0.12, 0.46, 10), c, { p: [x, 0.33, z] }),
      part(tube(0.125, 0.125, 0.08, 10), 0xffffff, { p: [x, 0.33, z] }),
      part(cone(0.16, 0.24, 10), 0x5b4a80, { p: [x, 0.67, z] }),
    ]),
    part(ring(0.27, 0.035), 0xd8c69a, { p: [0, 0.2, 0], r: FLAT }),
  ]),
  chicken: model([                                          // an ordinary hen, but for the luggage
    part(ball(0.27), 0xfff6e6, { p: [0, 0.36, 0], s: [1, 0.92, 1.15] }),
    part(ball(0.15), 0xfff6e6, { p: [0, 0.63, 0.22] }),
    part(cone(0.06, 0.15, 6), 0xf09a2a, { p: [0, 0.62, 0.41], r: [Math.PI / 2, 0, 0] }),
    ...[[0.72, 0.28, 0.055], [0.79, 0.2, 0.065], [0.75, 0.12, 0.055]].map(([y, z, r]) => part(ball(r, 1), 0xe0342e, { p: [0, y, z] })),
    part(ball(0.045, 1), 0xe0342e, { p: [0, 0.53, 0.37] }),
    ...[-0.1, 0.1].map((x) => part(ball(0.032, 1), 0x2a1b2e, { p: [x, 0.66, 0.33] })),
    ...[-0.25, 0.25].map((x) => part(ball(0.15), 0xf0dcc0, { p: [x, 0.37, -0.03], s: [0.45, 0.8, 1.2] })),
    part(cone(0.13, 0.3, 6), 0xf0dcc0, { p: [0, 0.5, -0.33], r: [-0.8, 0, 0] }),
    ...[-0.1, 0.1].map((x) => part(tube(0.028, 0.028, 0.16, 6), 0xf09a2a, { p: [x, 0.08, 0] })),
    part(ball(0.19), 0x3d414d, { p: [0, 0.68, -0.13] }),
    part(ring(0.285, 0.03), 0xc8503c, { p: [0, 0.42, -0.08], r: [0, 0, 0] }),
    part(tube(0.025, 0.025, 0.16, 6), 0xd8c69a, { p: [0.02, 0.92, -0.13], r: [0, 0, -0.3] }),
  ]),
  shroom: model([                                           // one of the Mycomancer's puffcaps
    part(tube(0.12, 0.17, 0.4, 10), 0xf3e6cf, { p: [0, 0.2, 0] }),
    part(ball(0.36), 0xb552c8, { p: [0, 0.46, 0], s: [1, 0.68, 1] }),
    ...[[0, 0.69, 0.06, 0.1], [0.23, 0.55, 0.16, 0.08], [-0.24, 0.54, 0.15, 0.09], [0.02, 0.5, 0.33, 0.07], [0.1, 0.57, -0.25, 0.08]].map(([x, y, z, r]) => part(ball(r, 1), 0xffe9a8, { p: [x, y, z] })),
  ]),
  barrel: keg(0x75609f, 0x43345f, 0xc9a857, 0x8fb84e),
  keg: keg(0x97402d, 0x4f2018, 0x55535c, 0xd9a441),
};

// Round clumps of leaves, deep green below and lit on top.
const tree = (a, b) => still([
  part(tube(0.08, 0.13, 0.45, 8), 0x6b4238, { p: [0, 0.22, 0] }),
  part(leaves(0.34), a, { p: [-0.22, 0.66, 0.1], s: [1, 0.9, 1] }),
  part(leaves(0.34), a, { p: [0.24, 0.68, 0.06], s: [1, 0.9, 1] }),
  part(leaves(0.32), a, { p: [0.02, 0.7, -0.24], s: [1, 0.9, 1] }),
  part(leaves(0.3), b, { p: [0.03, 0.78, 0.22], s: [1, 0.9, 1] }),
  part(leaves(0.35), b, { p: [-0.02, 1.05, 0], s: [1, 0.9, 1] }),
]);
const pine = still([
  part(tube(0.1, 0.14, 0.35, 8), 0x5a3d30, { p: [0, 0.17, 0] }),
  part(boughs(0.52, 0.7), 0x2a5a36, { p: [0, 0.62, 0] }),
  part(boughs(0.42, 0.62), 0x356b3c, { p: [0, 1.02, 0], r: [0, 0.4, 0] }),
  part(boughs(0.29, 0.52), 0x447d42, { p: [0, 1.4, 0] }),
]);

const bricks = (v, stone, mortar, extra = []) => still([
  part(box(0.86, 0.8, 0.86), mortar, { p: [0, 0.42, 0] }),
  ...[0, 1, 2].flatMap((row) => {
    const cut = (row + v) % 2 ? [[-0.32, 0.29], [0.155, 0.61]] : [[-0.155, 0.61], [0.32, 0.29]];
    return cut.flatMap(([x, w], i) => [-0.235, 0.235].map((z, j) => part(
      box(w, 0.25, 0.44), stone[(row * 2 + i * 3 + j + v) % stone.length], { p: [x, 0.14 + row * 0.275, z + (j ? -1 : 1) * ((row * 5 + i * 3 + v) % 4) * 0.011], r: [0, ((row + i + j + v) % 3 - 1) * 0.022, 0] },
    )));
  }),
  ...[-0.27, 0.27].flatMap((x, i) => [-0.27, 0.27].map((z, j) => part(box(0.34, 0.22 - ((i * 2 + j + v) % 4 === 1 ? 0.09 : 0), 0.34), stone[(i + j + v) % 2 + 3], { p: [x, 0.94 - ((i * 2 + j + v) % 4 === 1 ? 0.045 : 0), z], r: [0, ((i + j * 2 + v) % 3 - 1) * 0.07, ((i * 2 + j + v) % 4 === 1 ? 0.06 : 0)] }))),
  ...extra,
], 0.02);

// ---- ice spikes ----
const ICE = [0x8fd3f2, 0x5fa9e0, 0xd6f3ff, 0x3f7fc4];
// A crystal pointing up from its middle, tipped over by lean and turned round by turn.
const shard = (x, y, z, r, up, color, lean = 0, turn = 0) => {
  const long = new THREE.ConeGeometry(r, up, 5).translate(0, up / 2, 0);
  const short = new THREE.ConeGeometry(r, up * 0.35, 5).rotateX(Math.PI).translate(0, -up * 0.175, 0);
  return [part(long, color, { p: [x, y, z], r: [0, turn, lean] }), part(short, ICE[3], { p: [x, y, z], r: [0, turn, lean] })];
};
export const makeIceShard = model([...shard(0, 0, 0, 0.085, 0.3, ICE[0])], 0.02);
const spikes = (turn) => model([
  ...shard(0, 0.2, 0, 0.2, 0.85, ICE[0], 0.08, turn), ...shard(-0.24, 0.12, 0.12, 0.13, 0.55, ICE[1], 0.4, turn), ...shard(0.24, 0.12, 0.1, 0.14, 0.6, ICE[2], -0.35, turn),
  ...shard(0.06, 0.1, -0.25, 0.13, 0.55, ICE[1], -0.15, turn), ...shard(0.02, 0.08, 0.28, 0.1, 0.36, ICE[2], 0.1, turn),
], 0.022);

export const makeObstacle = {
  spikes: [spikes(0), spikes(1.3)],
  tree: [tree(0x2c6633, 0x4a8a3c), tree(0x336b2f, 0x5a9440), pine],
  crate: [still([
    part(box(0.7, 0.66, 0.7), 0xa87b4c, { p: [0, 0.34, 0] }),
    ...[-0.32, 0.32].flatMap((x) => [-0.32, 0.32].map((z) => part(box(0.13, 0.74, 0.13), 0x71502f, { p: [x, 0.37, z] }))),
    part(box(0.6, 0.11, 0.74), 0x71502f, { p: [0, 0.36, 0], r: [0, 0, 0.6] }),
    part(box(0.74, 0.11, 0.6), 0x71502f, { p: [0, 0.36, 0], r: [0.6, 0, 0] }),
  ])],
  wall: [0, 1, 2].map((v) => bricks(v, STONE, 0x4a4658)),
};

const dummy = (extra) => model([
  part(tube(0.05, 0.06, 0.5, 8), 0x6b4a35, { p: [0, 0.22, 0] }),
  part(tube(0.24, 0.2, 0.46), 0xc9a659, { p: [0, 0.62, 0] }),
  part(box(0.92, 0.1, 0.1), 0x6b4a35, { p: [0, 0.72, 0] }),
  part(ball(0.12, 1), 0xdcc07c, { p: [-0.44, 0.72, 0] }),
  part(ball(0.12, 1), 0xdcc07c, { p: [0.44, 0.72, 0] }),
  part(ring(0.22, 0.04), 0x8e3b2c, { p: [0, 0.54, 0], r: FLAT }),
  part(ball(0.23, 2), 0xdcc07c, { p: [0, 1.04, 0] }),
  ...extra,
]);
const eyes = [-0.08, 0.08].map((x) => part(ball(0.045, 1), 0x1a1418, { p: [x, 1.07, 0.2] }));
// ---- other terrains ----
const SNOWY = 0xf2f6fb;
const snowTree = (a, b) => still([
  part(tube(0.08, 0.13, 0.45, 8), 0x5f4238, { p: [0, 0.22, 0] }),
  part(leaves(0.34), a, { p: [-0.22, 0.66, 0.1], s: [1, 0.9, 1] }),
  part(leaves(0.34), a, { p: [0.24, 0.68, 0.06], s: [1, 0.9, 1] }),
  part(leaves(0.3), b, { p: [0.03, 0.76, 0.22], s: [1, 0.9, 1] }),
  part(ball(0.3, 2), SNOWY, { p: [-0.18, 0.88, 0.08], s: [1, 0.55, 1] }),
  part(ball(0.3, 2), SNOWY, { p: [0.22, 0.89, 0.02], s: [1, 0.55, 1] }),
  part(ball(0.36, 2), SNOWY, { p: [0, 1.08, 0], s: [1, 0.8, 1] }),
]);
const snowPine = still([
  part(tube(0.1, 0.14, 0.35, 8), 0x5a3d30, { p: [0, 0.17, 0] }),
  part(boughs(0.52, 0.7), 0x2f5a4a, { p: [0, 0.62, 0] }),
  part(boughs(0.38, 0.46), SNOWY, { p: [0, 0.8, 0] }),
  part(boughs(0.42, 0.56), 0x386a55, { p: [0, 1.08, 0], r: [0, 0.4, 0] }),
  part(boughs(0.3, 0.36), SNOWY, { p: [0, 1.24, 0] }),
  part(boughs(0.24, 0.46), SNOWY, { p: [0, 1.5, 0] }),
]);
const limb = (x, y, z, tilt, len, turn = 0) => part(tube(0.025, 0.055, len, 6), 0x4b4148, { p: [x, y, z], r: [turn, 0, tilt] });
const deadTree = (s) => still([
  part(tube(0.07, 0.15, 0.9, 8), 0x4b4148, { p: [0, 0.45, 0], r: [0, 0, 0.06 * s] }),
  limb(0.2 * s, 0.95, 0, -0.8 * s, 0.55), limb(-0.2 * s, 0.82, 0.04, 0.95 * s, 0.5), limb(0, 1.12, 0, 0.15 * s, 0.6),
  limb(0.38 * s, 1.22, 0, -0.1 * s, 0.32), limb(-0.4 * s, 1.03, 0.04, 0.2 * s, 0.32), limb(0.03, 0.95, 0.2, 0, 0.45, 0.9),
]);
const slab = 0x9a9cab;
const graves = [
  still([                                                   // rounded headstone
    part(box(0.7, 0.12, 0.42), 0x757684, { p: [0, 0.06, 0] }),
    part(box(0.52, 0.5, 0.16), slab, { p: [0, 0.36, 0] }),
    part(new THREE.CylinderGeometry(0.26, 0.26, 0.16, 16), slab, { p: [0, 0.61, 0], r: FLAT }),
    part(box(0.28, 0.05, 0.03), 0x5d5e6c, { p: [0, 0.56, 0.09] }),
    part(box(0.2, 0.05, 0.03), 0x5d5e6c, { p: [0, 0.44, 0.09] }),
    part(ball(0.1, 1), 0x5f7a45, { p: [-0.24, 0.14, 0.14] }),
  ]),
  still([                                                   // stone cross
    part(box(0.56, 0.16, 0.44), 0x757684, { p: [0, 0.08, 0] }),
    part(box(0.17, 0.82, 0.15), slab, { p: [0, 0.54, 0] }),
    part(box(0.56, 0.17, 0.15), slab, { p: [0, 0.66, 0] }),
  ]),
  still([                                                   // leaning slab
    part(box(0.66, 0.1, 0.4), 0x757684, { p: [0, 0.05, 0] }),
    part(box(0.5, 0.66, 0.14), 0x8b8d9c, { p: [0.03, 0.4, 0], r: [-0.1, 0, -0.16] }),
    part(box(0.24, 0.05, 0.03), 0x5d5e6c, { p: [0.05, 0.5, 0.075], r: [-0.1, 0, -0.16] }),
  ]),
];

// ---- jungle temple ----
const OLD = [0x9a9c80, 0x8b8f74, 0xa6a78a, 0xb3b394, 0xbdbb9c];         // weathered sandstone
const MOSS = 0x5f8a3a;
const LEAF = [0x2f7a3a, 0x4d9a3e, 0x246636];
const vine = (x, z, len, top) => [
  part(box(0.07, len, 0.05), LEAF[2], { p: [x, top - len / 2, z] }),
  part(leaves(0.075), LEAF[1], { p: [x + 0.04, top - len * 0.45, z] }), part(leaves(0.065), LEAF[1], { p: [x - 0.03, top - len, z] }),
];
// Carvings for the front (+z) of a wall, centred on x, y. Fine work, so finely
// outlined. onSide() turns them to face +x, or -x.
const GROOVE = 0x55593f;
const CLAY = 0xb4563c;
const TEAL = 0x2f8f86;
const GOLD = 0xe0a93c;
const fine = (parts) => parts.map((g) => { g.userData.ink = 0.009; return g; });
const onSide = (parts, way = 1) => parts.map((g) => g.rotateY(way * Math.PI / 2));
const chip = (x, y, z, w, h, color, deep = 0.05) => part(box(w, h, deep), color, { p: [x, y, z] });
const carveFace = (x, y, z, s) => fine([                      // a scowling god
  chip(x, y, z, 0.56 * s, 0.6 * s, OLD[4]),
  chip(x, y + 0.24 * s, z + 0.03, 0.62 * s, 0.13 * s, TEAL), chip(x, y + 0.24 * s, z + 0.05, 0.12 * s, 0.12 * s, GOLD),
  ...[-0.15, 0.15].flatMap((d) => [chip(x + d * s, y + 0.08 * s, z + 0.03, 0.15 * s, 0.11 * s, 0x33352a), chip(x + d * s, y + 0.07 * s, z + 0.05, 0.06 * s, 0.06 * s, GOLD)]),
  chip(x, y + 0.01 * s, z + 0.05, 0.11 * s, 0.2 * s, OLD[2]),
  chip(x, y - 0.19 * s, z + 0.03, 0.4 * s, 0.14 * s, 0x33352a),
  ...[-0.12, 0, 0.12].map((d) => chip(x + d * s, y - 0.16 * s, z + 0.05, 0.07 * s, 0.08 * s, 0xe6e2c8)),
]);
const carveFret = (x, y, z, s, color = GROOVE) => fine([      // a square spiral
  [0, -0.25, 0.56, 0.08], [-0.24, 0, 0.08, 0.56], [0, 0.25, 0.56, 0.08], [0.24, 0.06, 0.08, 0.42],
  [0.06, -0.11, 0.42, 0.08], [-0.08, 0.01, 0.08, 0.3], [0.02, 0.1, 0.24, 0.08],
].map(([a, b, w, h]) => chip(x + a * s, y + b * s, z, w * s, h * s, color)));
const carveSun = (x, y, z, s) => fine([
  ...Array.from({ length: 8 }, (_, i) => part(box(0.1 * s, 0.62 * s, 0.04), CLAY, { p: [x, y, z], r: [0, 0, i * Math.PI / 8] })),
  part(tube(0.23 * s, 0.23 * s, 0.07, 16), GOLD, { p: [x, y, z + 0.01], r: FLAT }),
  part(tube(0.13 * s, 0.13 * s, 0.08, 12), TEAL, { p: [x, y, z + 0.02], r: FLAT }),
]);
const carveSteps = (x, y, z, s, color) => fine([0, 1, 2].map((i) => chip(x, y + (i - 1) * 0.14 * s, z, (0.5 - i * 0.16) * s, 0.14 * s, color)));
const serpent = (x, y, z) => [                                // a head guarding the stair
  part(box(0.36, 0.34, 0.5), OLD[2], { p: [x, y, z] }), part(box(0.3, 0.16, 0.36), OLD[3], { p: [x, y + 0.02, z + 0.36] }),
  part(box(0.26, 0.07, 0.32), CLAY, { p: [x, y - 0.12, z + 0.34] }), part(box(0.42, 0.1, 0.36), TEAL, { p: [x, y + 0.2, z - 0.06] }),
  ...fine([-0.15, 0.15].flatMap((d) => [part(ball(0.06, 1), GOLD, { p: [x + d, y + 0.1, z + 0.24] }), part(cone(0.03, 0.12, 4), 0xe6e2c8, { p: [x + d * 0.7, y - 0.09, z + 0.52], r: [Math.PI, 0, 0] })])),
];
const RELIEF = [(z) => carveFace(0.02, 0.5, z, 0.98), (z) => carveFret(-0.06, 0.52, z, 1, CLAY), (z) => carveSun(0.06, 0.52, z, 0.98)];
const mossy = [0, 1, 2].map((v) => bricks(v, OLD, 0x4c5040, [
  part(leaves(0.24), MOSS, { p: [v === 1 ? 0.22 : -0.22, 1.05, 0.18], s: [1.1, 0.35, 1] }),
  ...vine(v === 2 ? -0.24 : 0.26, 0.47, 0.5 + v * 0.12, 0.98),
  ...RELIEF[v](0.49), ...onSide(RELIEF[(v + 1) % 3](0.49)),
]));
// A leaf reaching out at an angle, drooping toward its tip.
const frond = (y, turn, color, len = 0.5, droop = 0.35) => {
  const out = [Math.cos(turn), Math.sin(turn)];
  return [
    part(ball(1, 1), color, { p: [out[0] * len * 0.5, y, out[1] * len * 0.5], r: [0, -turn, -droop * 0.3], s: [len * 0.62, 0.05, 0.13] }),
    part(ball(1, 1), color, { p: [out[0] * len * 1.15, y - len * droop * 0.75, out[1] * len * 1.15], r: [0, -turn, -droop * 2.4], s: [len * 0.42, 0.045, 0.1] }),
  ];
};
const around = (n, start, make) => Array.from({ length: n }, (_, i) => make(start + (i / n) * Math.PI * 2, i)).flat();
const palm = (lean) => still([
  ...[0, 1, 2, 3, 4].map((i) => part(tube(0.075, 0.1, 0.29, 7), i % 2 ? 0x8a6a46 : 0x7a5b3b, { p: [lean * (i * i) * 0.018, 0.14 + i * 0.26, 0], r: [0, 0, -lean * i * 0.05] })),
  ...around(7, 0.2, (a, i) => frond(1.42, a, LEAF[i % 2], 0.5, 0.42).map((g) => g.translate(lean * 0.3, 0, 0))),
  ...[[0.08, 0.06], [-0.07, 0.08], [0, -0.09]].map(([x, z]) => part(ball(0.08, 1), 0x6b4a2c, { p: [lean * 0.3 + x, 1.3, z] })),
], 0.022);
const broadleaf = still([
  part(tube(0.09, 0.17, 0.95, 8), 0x6a5240, { p: [0, 0.46, 0] }),
  part(cone(0.1, 0.4, 5), 0x6a5240, { p: [0.17, 0.14, 0.1], r: [0.3, 0, 0.5] }), part(cone(0.1, 0.4, 5), 0x6a5240, { p: [-0.17, 0.14, 0.08], r: [0.3, 0, -0.5] }),
  part(leaves(0.46), LEAF[2], { p: [-0.2, 1.1, 0.02], s: [1, 0.6, 1] }), part(leaves(0.46), LEAF[2], { p: [0.24, 1.06, -0.08], s: [1, 0.6, 1] }),
  part(leaves(0.46), LEAF[0], { p: [0.02, 1.3, 0], s: [1.05, 0.6, 1.05] }),
  ...vine(-0.42, 0.2, 0.5, 1.0), ...vine(0.44, 0.16, 0.38, 0.98), ...vine(0.06, 0.4, 0.42, 1.0),
]);
const JADE = [0x5f9c86, 0x4b8070, 0x86bda4];
const idol = still([                                          // a squat, scowling stone head
  part(box(0.76, 0.14, 0.7), JADE[1], { p: [0, 0.07, 0] }),
  part(box(0.62, 0.62, 0.52), JADE[0], { p: [0, 0.44, 0] }),
  part(box(0.72, 0.15, 0.6), JADE[1], { p: [0, 0.79, 0] }),
  part(box(0.5, 0.09, 0.12), JADE[1], { p: [0, 0.62, 0.26] }),
  part(box(0.15, 0.22, 0.14), JADE[2], { p: [0, 0.48, 0.29] }),
  part(box(0.13, 0.1, 0.03), 0xf0b23c, { p: [-0.17, 0.53, 0.27] }), part(box(0.13, 0.1, 0.03), 0xf0b23c, { p: [0.17, 0.53, 0.27] }),
  part(box(0.4, 0.12, 0.03), 0x3b3a30, { p: [0, 0.27, 0.27] }),
  ...[-0.12, 0, 0.12].map((x) => part(box(0.07, 0.07, 0.03), JADE[2], { p: [x, 0.29, 0.285] })),
  part(leaves(0.18), MOSS, { p: [0.2, 0.88, 0], s: [1.1, 0.4, 1] }),
], 0.022);
const urn = still([
  part(ball(0.33), 0xb8683c, { p: [0, 0.36, 0], s: [1, 1.02, 1] }),
  part(tube(0.16, 0.2, 0.16, 12), 0xa35a34, { p: [0, 0.72, 0] }), part(ring(0.18, 0.04), 0xc97c4a, { p: [0, 0.8, 0], r: FLAT }),
  part(ring(0.32, 0.035), 0x2f8f86, { p: [0, 0.42, 0], r: FLAT }), part(ring(0.29, 0.03), 0xe8c05a, { p: [0, 0.28, 0], r: FLAT }),
]);
export const makeFern = model([
  ...around(7, 0, (a, i) => frond(0.3, a, LEAF[i % 2], 0.32, 0.5)),
  ...around(4, 0.4, (a) => frond(0.42, a, LEAF[1], 0.2, 0.3)),
], 0.02);
const bloom = (color) => model([
  ...around(5, 0.3, (a, i) => frond(0.16, a, LEAF[i % 2], 0.28, 0.3)),
  ...[[0, 0.42, 0], [0.18, 0.32, 0.12], [-0.17, 0.34, 0.08]].flatMap(([x, y, z]) => [
    part(tube(0.02, 0.02, y, 5), LEAF[0], { p: [x, y / 2, z] }), part(ball(0.1, 1), color, { p: [x, y, z], s: [1, 0.75, 1] }), part(ball(0.04, 1), 0xffe08a, { p: [x, y + 0.05, z + 0.06] }),
  ]),
], 0.02);
export const makeBlooms = [bloom(0xd9485f), bloom(0xe58a2e), bloom(0xb45bc4)];
export const makeMossRock = still([
  part(boulder(0.34, 1), OLD[1], { p: [0, 0.18, 0], s: [1.1, 0.8, 1] }),
  part(leaves(0.26), MOSS, { p: [0.02, 0.36, 0], s: [1.15, 0.42, 1.05] }),
]);
// A tumbled-down kerb around the plaza, each piece one tile long.
const bothFaces = (carve) => [...carve(0.135), ...carve(-0.135)];
export const makeKerb = [
  still([part(box(0.62, 0.34, 0.26), OLD[0], { p: [0.32, 0.17, 0] }), part(box(0.34, 0.26, 0.26), OLD[2], { p: [0.82, 0.13, 0] }), ...bothFaces((z) => carveFret(0.32, 0.17, z, 0.42)), part(leaves(0.13), MOSS, { p: [0.3, 0.35, 0], s: [1.5, 0.4, 1] })], 0.022),
  still([part(box(0.36, 0.24, 0.26), OLD[2], { p: [0.19, 0.12, 0] }), part(box(0.56, 0.38, 0.26), OLD[1], { p: [0.69, 0.19, 0] }), ...bothFaces((z) => carveSteps(0.69, 0.19, z, 0.6, CLAY))], 0.022),
  still([part(box(0.44, 0.3, 0.26), OLD[1], { p: [0.23, 0.15, 0] }), part(box(0.4, 0.16, 0.26), OLD[3], { p: [0.74, 0.08, 0], r: [0, 0.15, 0.08] }), ...vine(0.2, 0.15, 0.24, 0.3)], 0.022),
];
export const makeBrazier = still([
  part(box(0.56, 0.16, 0.56), OLD[1], { p: [0, 0.08, 0] }), part(box(0.38, 0.62, 0.38), OLD[2], { p: [0, 0.45, 0] }),
  part(tube(0.34, 0.2, 0.18, 10), OLD[0], { p: [0, 0.84, 0] }),
], 0.025);
// The stepped pyramid that looms behind the plaza, its stair facing +z.
const TIERS = 5;
// Built like the walls in the arena: staggered courses of blocks with mortar between.
const MORTAR = 0x4c5040;
const GAP = 0.035;
const PALE = [0xd2cfae, 0xc6c3a2, 0xdbd8ba];                    // steps worn smooth
const pickStone = (a, b, c = 0) => OLD[Math.abs(Math.round(a * 7 + b * 13 + c * 5 + a * b * 3)) % 4];
// Courses along +z, from x0 to x1, with their front at z. Bricks are about `long`
// wide; gap leaves an opening (x from, x to).
const courses = (x0, x1, y0, rows, tall, z, { long = 0.62, deep = 0.3, gap = null, seed = 0, pale = false } = {}) => {
  const runs = gap ? [[x0, gap[0]], [gap[1], x1]] : [[x0, x1]];
  return Array.from({ length: rows }, (_, row) => runs.flatMap(([a, b], side) => {
    const n = Math.max(1, Math.round((b - a) / long));
    const step = (b - a) / n;
    // Every other course starts with half a brick.
    const cuts = (row + seed) % 2 ? [a, ...Array.from({ length: n }, (_, k) => a + step * (k + 0.5)), b] : Array.from({ length: n + 1 }, (_, k) => a + step * k);
    return cuts.slice(1).map((end, k) => {
      const worn = ((k * 5 + row * 3 + seed) % 7) * 0.006;       // none quite flush with its neighbours
      return part(box(end - cuts[k] - GAP, tall - GAP, deep), pale ? PALE[(k + seed) % 3] : pickStone(k + side * 4, row, seed), { p: [(end + cuts[k]) / 2, y0 + (row + 0.5) * tall, z - deep / 2 - worn] });
    });
  })).flat();
};
// The front and both sides of a square storey; nobody sees the back.
const storey = (w, y, rows, tall, o = {}) => {
  const { depth = w, deep = 0.3, seed = 0 } = o;
  const [x, z] = [w / 2, depth / 2];
  return [
    ...courses(-x, x, y, rows, tall, z, o),
    ...onSide(courses(-z + deep, z, y, rows, tall, x, { ...o, gap: null, seed: seed + 1 })),
    ...onSide(courses(-z, z - deep, y, rows, tall, x, { ...o, gap: null, seed: seed + 1 }), -1),
  ];
};
const STEPS = 13;
export const makeTemple = still([
  ...Array.from({ length: TIERS }, (_, i) => {
    const w = 6.6 - i * 1.08;
    const y = i * 0.76;
    return [
      part(box(w - 0.12, 0.74, w - 0.12), MORTAR, { p: [0, y + 0.36, 0] }),
      ...storey(w, y, 2, 0.305, { seed: i }),
      // Capstones, wide enough to pave the ledge.
      ...storey(w + 0.16, y + 0.61, 1, 0.15, { long: 0.8, deep: 0.66, seed: i + 1 }),
      part(leaves(0.4), MOSS, { p: [(i % 2 ? 1 : -1) * w * 0.42, y + 0.78, w * 0.42], s: [1.3, 0.3, 0.7] }),
      ...vine((i % 2 ? -1 : 1) * w * 0.45, w / 2 + 0.13, 0.55, y + 0.78),
    ];
  }).flat(),
  // The stair, a course of blocks to each step.
  ...Array.from({ length: STEPS }, (_, i) => {
    const front = 3.84 - i * 0.2;
    return [
      part(box(1.3, 0.28, 1.2), MORTAR, { p: [0, 0.3 * i + 0.14, front - 0.66] }),
      ...courses(-0.7, 0.7, 0.3 * i, 1, 0.3, front, { long: 0.7, deep: 0.62, seed: i, pale: true }),
      ...[-0.5, 0.5].map((x) => part(box(0.4, 0.3 - GAP, 0.6), pickStone(i, x * 4, 2), { p: [x, 0.3 * i + 0.15, front - 0.94] })),
    ];
  }).flat(),
  ...[-0.92, 0.92].flatMap((x) => serpent(x, 0.24, 3.55)),
  // The shrine on top, with its dark doorway.
  part(box(1.78, 1.05, 1.38), MORTAR, { p: [0, 4.32, -0.1] }), part(box(0.62, 0.8, 0.06), 0x2a2a24, { p: [0, 4.2, 0.6] }),
  ...storey(1.9, 3.8, 3, 0.26, { depth: 1.5, long: 0.48, deep: 0.2, gap: [-0.31, 0.31], seed: 2 }).map((g) => g.translate(0, 0, -0.1)),
  ...storey(1.9, 4.58, 1, 0.26, { depth: 1.5, long: 0.95, deep: 0.2 }).map((g) => g.translate(0, 0, -0.1)),
  ...storey(2.2, 4.84, 1, 0.2, { depth: 1.8, long: 0.72, deep: 0.8, seed: 1 }).map((g) => g.translate(0, 0, -0.1)),
  part(box(1.9, 0.18, 1.5), MORTAR, { p: [0, 4.92, -0.1] }),
  ...courses(-0.65, 0.65, 5.02, 2, 0.25, 0.05, { long: 0.44, seed: 1 }),
  part(box(0.3, 0.3, 0.34), 0xf0b23c, { p: [0, 5.27, -0.06] }),
], 0.02);

// A knight in stone. Castles only have them in puzzles, in place of trees.
const statue = still([
  part(box(0.72, 0.3, 0.72), 0x8f8aa3, { p: [0, 0.15, 0] }), part(box(0.58, 0.14, 0.58), 0xb3afc4, { p: [0, 0.36, 0] }),
  ...[-0.11, 0.11].map((x) => part(box(0.16, 0.42, 0.2), 0xa29eb5, { p: [x, 0.62, 0] })),
  part(box(0.46, 0.46, 0.3), 0xb3afc4, { p: [0, 1.02, 0] }), ...[-0.29, 0.29].map((x) => part(ball(0.14, 1), 0xdcd9e6, { p: [x, 1.18, 0] })),
  part(box(0.28, 0.32, 0.28), 0xdcd9e6, { p: [0, 1.42, 0] }), part(box(0.2, 0.05, 0.04), 0x4b465c, { p: [0, 1.45, 0.14] }),
  part(box(0.08, 0.86, 0.05), 0xdcd9e6, { p: [0, 0.78, 0.24] }), part(box(0.34, 0.07, 0.09), 0x8f8aa3, { p: [0, 1.08, 0.24] }),
], 0.026);
const WEAR = {
  castle: { tree: [statue] },
  winter: { tree: [snowTree(0x3b6a52, 0x4b7d60), snowPine, snowPine] },
  graveyard: { tree: [deadTree(1), deadTree(-1)], crate: graves },
  jungle: { tree: [palm(1), palm(-1), broadleaf], crate: [idol, urn], wall: mossy },
};
// The models for an obstacle in this terrain.
export const obstacleModels = (type, terrain) => WEAR[terrain]?.[type] || makeObstacle[type];
export const makeGrave = graves;

export const makeSnowBush = still([
  part(leaves(0.34), 0x4d7360, { p: [0, 0.2, 0], s: [1, 0.8, 1] }),
  part(ball(0.3, 1), SNOWY, { p: [0, 0.34, 0], s: [1.05, 0.6, 1.05] }),
  part(ball(0.22, 1), SNOWY, { p: [0.28, 0.2, 0.1] }),
]);
export const makeSnowRock = still([
  part(boulder(0.34, 2), 0x8a94a6, { p: [0, 0.18, 0], s: [1.1, 0.8, 1] }),
  part(ball(0.27, 1), SNOWY, { p: [0, 0.36, 0], s: [1.15, 0.45, 1.05] }),
]);
export const makeRailing = still([                          // iron graveyard fence
  part(box(0.1, 0.72, 0.1), 0x34333f, { p: [0, 0.36, 0] }),
  part(cone(0.09, 0.16, 4), 0x34333f, { p: [0, 0.8, 0] }),
  part(box(1, 0.05, 0.05), 0x4a4957, { p: [0.5, 0.5, 0] }),
  part(box(1, 0.05, 0.05), 0x4a4957, { p: [0.5, 0.16, 0] }),
  ...[0.25, 0.5, 0.75].map((x) => part(box(0.04, 0.58, 0.04), 0x4a4957, { p: [x, 0.32, 0] })),
], 0.02);
export const makeParapet = still([
  part(box(1, 0.36, 0.3), STONE[0], { p: [0, 0.16, 0] }),
  part(box(0.54, 0.34, 0.3), STONE[2], { p: [0, 0.48, 0] }),
], 0.025);
const tower = (tall) => still([
  part(box(1, tall, 1), STONE[1], { p: [0, tall / 2 - 0.02, 0] }),
  part(box(1.14, 0.14, 1.14), STONE[3], { p: [0, tall, 0] }),
  ...[-0.42, 0.42].flatMap((x) => [-0.42, 0.42].map((z) => part(box(0.3, 0.26, 0.3), STONE[2], { p: [x, tall + 0.18, z] }))),
]);
export const makeTower = tower(1.25);
export const makeLowTower = tower(0.42);

// For the castle's outer walls, facing +z.
const glow = new THREE.MeshBasicMaterial({ color: 0xf2bb58 });
const frame = model([
  part(box(0.66, 0.92, 0.1), STONE[0], { p: [0, 0, 0.02] }),
  part(new THREE.CylinderGeometry(0.33, 0.33, 0.1, 18), STONE[0], { p: [0, 0.46, 0.02], r: FLAT }),
  part(box(0.84, 0.13, 0.24), STONE[2], { p: [0, -0.5, 0.08] }),
], 0.025);
export function makeWindow(lit) {
  const root = frame();
  const shape = new THREE.Shape();
  shape.moveTo(-0.2, -0.4); shape.lineTo(0.2, -0.4); shape.lineTo(0.2, 0.42); shape.absarc(0, 0.42, 0.2, 0, Math.PI);
  makeWindow.pane ||= new THREE.ShapeGeometry(shape);
  makeWindow.dark ||= new THREE.MeshBasicMaterial({ color: 0x25202f });
  makeWindow.lead ||= [new THREE.BoxGeometry(0.035, 1.02, 0.02), new THREE.BoxGeometry(0.42, 0.035, 0.02)];
  const pane = new THREE.Mesh(makeWindow.pane, lit ? glow : makeWindow.dark);
  pane.position.z = 0.08;
  root.add(pane);
  makeWindow.lead.forEach((g, i) => {
    const bar = new THREE.Mesh(g, makeWindow.dark);
    bar.position.set(0, i ? 0.08 : 0.1, 0.09);
    root.add(bar);
  });
  return root;
}
export const makeBannerPole = model([
  part(tube(0.04, 0.04, 1.24, 8), 0x6e4f33, { p: [0, 0, 0.22], r: [0, 0, Math.PI / 2] }),
  part(ball(0.07, 1), 0xd9b04c, { p: [-0.63, 0, 0.22] }), part(ball(0.07, 1), 0xd9b04c, { p: [0.63, 0, 0.22] }),
  part(box(0.06, 0.06, 0.26), 0x5b5e6b, { p: [-0.4, 0, 0.1] }), part(box(0.06, 0.06, 0.26), 0x5b5e6b, { p: [0.4, 0, 0.1] }),
], 0.02);

export const makeBridge = model([                           // crosses along x
  ...[-0.42, -0.21, 0, 0.21, 0.42].map((x, i) => part(box(0.19, 0.06, 0.84), i % 2 ? 0x9a7046 : 0x87603b, { p: [x, 0.05, 0] })),
  ...[-0.42, 0.42].flatMap((z) => [
    part(box(1.1, 0.07, 0.07), 0x6e4f33, { p: [0, 0.3, z] }),
    ...[-0.46, 0.46].map((x) => part(box(0.1, 0.4, 0.1), 0x5d432c, { p: [x, 0.2, z] })),
  ]),
], 0.022);

// Traps without a Kingdom Marches picture.
const teeth = (up) => Array.from({ length: 8 }, (_, i) => {
  const a = (i / 8) * Math.PI * 2;
  return part(cone(0.05, 0.17, 5), 0xd4d7e0, { p: [Math.cos(a) * 0.27, up, Math.sin(a) * 0.27] });
});
export const makeTrap = {
  jaws: model([
    part(ring(0.28, 0.045), 0x7d818f, { p: [0, 0.06, 0], r: FLAT }), ...teeth(0.16),
    part(tube(0.12, 0.12, 0.05, 10), 0x9c4a34, { p: [0, 0.05, 0] }),
    part(box(0.14, 0.06, 0.8), 0x5b5e6b, { p: [0, 0.03, 0] }),
  ], 0.025),
  snare: model([
    part(ring(0.28, 0.05), 0xc9a45e, { p: [0, 0.06, 0], r: FLAT }),
    part(ring(0.17, 0.035), 0xa9844a, { p: [0.03, 0.09, 0.02], r: FLAT }),
    part(tube(0.03, 0.03, 0.46, 6), 0xc9a45e, { p: [0.36, 0.08, 0.1], r: [0, 0.3, 1.45] }),
    part(ball(0.08, 1), 0x7fa04a, { p: [-0.26, 0.1, 0.1] }), part(ball(0.07, 1), 0x7fa04a, { p: [0.14, 0.1, -0.24] }),
  ], 0.025),
};

const birds = {};
export function makeBird(color) {
  birds[color] ||= model([
    part(ball(0.1, 1), color, { p: [0, 0.12, 0], s: [0.85, 0.85, 1.35] }),
    part(ball(0.065, 1), color, { p: [0, 0.2, 0.12] }),
    part(cone(0.025, 0.08, 5), 0xe0a030, { p: [0, 0.2, 0.2], r: [Math.PI / 2, 0, 0] }),
    part(box(0.08, 0.02, 0.14), color, { p: [0, 0.13, -0.18] }),
  ], 0.018);
  const root = birds[color]();
  const wing = new THREE.PlaneGeometry(0.24, 0.13).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide });
  root.userData.wings = [1, -1].map((side) => {
    const hinge = new THREE.Group();
    hinge.position.set(side * 0.05, 0.16, 0);
    const m = new THREE.Mesh(wing, mat);
    m.position.x = side * 0.12;
    hinge.add(m);
    root.add(hinge);
    return hinge;
  });
  return root;
}

export const makeTarget = {
  straw: dummy([
    ...eyes,
    part(tube(0.34, 0.34, 0.04, 14), 0x8d6236, { p: [0, 1.2, 0] }),
    part(cone(0.22, 0.26, 12), 0x8d6236, { p: [0, 1.33, 0] }),
  ]),
  helmet: dummy([
    part(tube(0.25, 0.27, 0.34, 12), 0xa3a9b5, { p: [0, 1.1, 0] }),
    part(ball(0.25, 2), 0xa3a9b5, { p: [0, 1.27, 0], s: [1, 0.6, 1] }),
    part(box(0.32, 0.06, 0.1), 0x1a1418, { p: [0, 1.12, 0.23] }),
    part(cone(0.1, 0.34, 8), 0x9c3a34, { p: [0, 1.55, 0] }),
    part(box(0.36, 0.38, 0.08), 0x4b678f, { p: [0, 0.62, 0.24] }),
  ]),
};

const coin = (x, y, z, r = [0, 0, 0]) => [
  part(tube(0.17, 0.17, 0.07, 14), 0xc9973f, { p: [x, y, z], r }),
  part(tube(0.11, 0.11, 0.085, 14), 0xe8c877, { p: [x, y, z], r }),
];
export const makeCoins = model([
  ...coin(-0.16, 0.05, 0.06), ...coin(0.18, 0.05, 0.1), ...coin(0.02, 0.05, -0.18),
  ...coin(-0.1, 0.13, 0.04), ...coin(0.12, 0.13, 0.02), ...coin(0, 0.21, 0.03),
  ...coin(0.05, 0.4, 0.02, [1.35, 0, 0.35]),
], 0.03);

// Drinks, told apart by shape as well as colour.
export const makeDrink = {
  trow: model([                                             // stubby jug with a coin on it
    part(ball(0.24), 0x6a4a5c, { p: [0, 0.25, 0], s: [1, 1.02, 1] }),
    part(tube(0.1, 0.13, 0.16, 10), 0x8a6478, { p: [0, 0.52, 0] }),
    part(tube(0.12, 0.12, 0.06, 10), 0x5b7a3c, { p: [0, 0.62, 0] }),
    part(ring(0.1, 0.03), 0x8a6478, { p: [0.24, 0.38, 0] }),
    part(tube(0.12, 0.12, 0.05, 14), 0xe8c050, { p: [-0.02, 0.28, 0.23], r: FLAT }),
  ]),
  gold: model([                                             // tall bottle
    part(tube(0.17, 0.19, 0.42, 12), 0xe0a92e, { p: [0, 0.23, 0] }),
    part(tube(0.07, 0.15, 0.14, 12), 0xf0cd6a, { p: [0, 0.5, 0] }),
    part(tube(0.07, 0.07, 0.14, 10), 0xf0cd6a, { p: [0, 0.62, 0] }),
    part(tube(0.08, 0.08, 0.08, 10), 0x71502f, { p: [0, 0.72, 0] }),
    part(tube(0.195, 0.195, 0.16, 12), 0xece4cc, { p: [0, 0.22, 0] }),
  ]),
  boom: model([                                             // round flask
    part(ball(0.26), 0xd8452e, { p: [0, 0.27, 0] }),
    part(tube(0.08, 0.1, 0.18, 10), 0xe98a5a, { p: [0, 0.56, 0] }),
    part(tube(0.1, 0.09, 0.09, 10), 0x71502f, { p: [0, 0.68, 0] }),
    part(ball(0.08, 1), 0xffd27a, { p: [-0.1, 0.36, 0.2] }),
  ]),
  stout: model([                                            // glass with a thick head
    part(tube(0.2, 0.16, 0.48, 12), 0x43345f, { p: [0, 0.26, 0] }),
    part(tube(0.22, 0.21, 0.13, 12), 0xf0e4c4, { p: [0, 0.55, 0] }),
    part(ball(0.12, 1), 0xf0e4c4, { p: [0.06, 0.62, 0.03] }),
  ]),
  mead: model([                                             // wooden tankard
    part(tube(0.21, 0.23, 0.42, 10), 0xa87b4c, { p: [0, 0.23, 0] }),
    part(ring(0.22, 0.03), 0xc9a857, { p: [0, 0.12, 0], r: FLAT }),
    part(ring(0.215, 0.03), 0xc9a857, { p: [0, 0.36, 0], r: FLAT }),
    part(ring(0.13, 0.04), 0x71502f, { p: [0.29, 0.24, 0] }),
    part(ball(0.13, 1), 0xf3c4c8, { p: [-0.07, 0.46, 0.03] }),
    part(ball(0.12, 1), 0xe58a9a, { p: [0.08, 0.47, 0] }),
  ]),
};

Object.assign(makeDrink, {
  cider: model([                                            // stoneware jug
    part(ball(0.24), 0x8fbf4a, { p: [0, 0.25, 0], s: [1, 1.05, 1] }),
    part(tube(0.09, 0.14, 0.16, 10), 0xc5dd8a, { p: [0, 0.53, 0] }),
    part(tube(0.1, 0.1, 0.07, 10), 0x71502f, { p: [0, 0.64, 0] }),
    part(ring(0.1, 0.035), 0x5f8a2e, { p: [0.2, 0.48, 0] }),
    part(ball(0.1, 1), 0xd8452e, { p: [-0.04, 0.28, 0.2] }),
  ]),
  punch: model([                                            // goblet
    part(tube(0.17, 0.2, 0.06, 12), 0xc9a857, { p: [0, 0.04, 0] }),
    part(tube(0.05, 0.05, 0.2, 8), 0xc9a857, { p: [0, 0.16, 0] }),
    part(tube(0.27, 0.13, 0.28, 12), 0xc9a857, { p: [0, 0.38, 0] }),
    part(tube(0.24, 0.24, 0.05, 12), 0xd35fa8, { p: [0, 0.53, 0] }),
    part(ball(0.09, 1), 0xffb3dc, { p: [0.08, 0.57, 0.05] }),
    part(ball(0.07, 1), 0xf0e06a, { p: [-0.09, 0.57, 0.04] }),
  ]),
});

export const makeBush = still([
  part(leaves(0.34), 0x2f6a34, { p: [0, 0.22, 0], s: [1, 0.8, 1] }),
  part(leaves(0.26), 0x4a8a3c, { p: [0.28, 0.18, 0.1] }),
  part(leaves(0.22), 0x4a8a3c, { p: [-0.26, 0.16, 0.12] }),
]);
export const makeRock = still([
  part(boulder(0.34, 3), 0x7d8a88, { p: [0, 0.18, 0], s: [1.1, 0.8, 1] }),
  part(boulder(0.2, 4), 0x929e9a, { p: [0.32, 0.1, 0.12] }),
]);
export const makePost = still([
  part(box(0.13, 0.5, 0.13), 0x6e5138, { p: [0, 0.25, 0] }),
  part(box(1, 0.08, 0.06), 0x8f6c47, { p: [0.5, 0.33, 0] }),
], 0.025);

// Hotbar and shop pictures, drawn once from the real models.
export function modelIcons(makers) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(144, 144);
  const camera = new THREE.OrthographicCamera(-0.56, 0.56, 0.56, -0.56, 0.1, 20);
  const icons = {};
  for (const [id, make] of Object.entries(makers)) {
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9988bb, 2));
    const sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.position.set(2, 4, 3);
    const m = make();
    if (id === 'rocket') m.rotation.z = -0.5;
    const box = new THREE.Box3().setFromObject(m);
    const c = box.getCenter(new THREE.Vector3());
    camera.zoom = 0.56 / Math.min(0.56, box.getSize(new THREE.Vector3()).length() * 0.5);
    camera.updateProjectionMatrix();
    scene.add(sun, m);
    camera.position.set(c.x + 3, c.y + 3.2, c.z + 5);
    camera.lookAt(c);
    renderer.render(scene, camera);
    icons[id] = renderer.domElement.toDataURL();
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return icons;
}

// A striped parachute, a little above a drink, with its cords.
const chutes = {};
export function makeChute(tint) {
  chutes[tint] ||= model([
    ...Array.from({ length: 8 }, (_, i) => part(new THREE.SphereGeometry(0.5, 4, 5, (i * Math.PI) / 4, Math.PI / 4, 0, Math.PI * 0.44), i % 2 ? 0xfff3dc : tint, { p: [0, 1.05, 0], s: [1, 0.8, 1] })),
    ...[45, 135, 225, 315].map((deg) => {
      const a = (deg * Math.PI) / 180;
      return part(new THREE.CylinderGeometry(0.012, 0.012, 0.72, 4).rotateZ(-0.62).rotateY(-a), 0x4a3a36, { p: [Math.cos(a) * 0.24, 0.83, Math.sin(a) * 0.24] });
    }),
  ]);
  return chutes[tint]();
}
