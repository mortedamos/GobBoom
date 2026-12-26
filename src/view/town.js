// The town around the tavern: cobbled streets, houses and shops, and a market.
import * as THREE from 'three';
import { groundTexture } from './ground.js';
import { makeBush, obstacleModels } from './models.js';
import { NEXT } from './tavern.js';
import { part, model } from './toon.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ball = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
const tube = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
const cone = (r, h, n = 4) => new THREE.ConeGeometry(r, h, n);
const DARK = 0x54301f;
const LIT = 0xffcf6a;
const STONE = [0xb3afc4, 0xa29eb5];
// Roofs: weathered slate, straw, clay, and a dull plum.
const SLATE = [0x5a6a82, 0x4c5a70];
const THATCH = [0xb39a5c, 0xa08850];
const CLAY = [0x9c4c38, 0x873f2e];
const PLUM = [0x6f586f, 0x5f4a60];
const fine = (parts) => parts.map((g) => { g.userData.ink = 0.014; return g; });

function gable(wide, rise, long) {
  const s = new THREE.Shape();
  s.moveTo(-wide / 2, 0); s.lineTo(wide / 2, 0); s.lineTo(0, rise);
  return new THREE.ExtrudeGeometry(s, { depth: long, bevelEnabled: false }).translate(0, 0, -long / 2).rotateY(Math.PI / 2);
}
const pane = (x, y, z, turn = 0) => fine([
  part(box(0.42, 0.5, 0.06), DARK, {}), part(box(0.32, 0.4, 0.08), LIT, {}),
  part(box(0.03, 0.4, 0.1), DARK, {}), part(box(0.32, 0.03, 0.1), DARK, {}),
]).map((g) => g.rotateY(turn).translate(x, y, z));

const SIGNS = {
  potion: (x, y, z) => [part(ball(0.12, 2), 0x9a5cc0, { p: [x, y - 0.03, z + 0.05] }), part(box(0.07, 0.13, 0.07), 0xd8c69a, { p: [x, y + 0.13, z + 0.05] })],
  smith: (x, y, z) => [part(box(0.3, 0.13, 0.1), 0x4a4957, { p: [x, y + 0.08, z + 0.04] }), part(box(0.07, 0.3, 0.08), 0xa9764a, { p: [x, y - 0.07, z + 0.04] })],
  baker: (x, y, z) => [-0.1, 0, 0.1].map((dx) => part(ball(0.1, 2), 0xd9964a, { p: [x + dx, y, z + 0.05], s: [1, 0.9, 0.8] })),
};

const shutters = (x, y, z, color, turn = 0) => fine([-0.29, 0.29].flatMap((dx) => [
  part(box(0.15, 0.48, 0.04), color, { p: [dx, 0, 0.03], skin: 'wood' }), part(box(0.15, 0.03, 0.06), DARK, { p: [dx, 0.13, 0.03] }), part(box(0.15, 0.03, 0.06), DARK, { p: [dx, -0.13, 0.03] }),
])).map((g) => g.rotateY(turn).translate(x, y, z));
const flowers = (x, y, z) => [part(box(0.48, 0.1, 0.14), 0x7a4426, { p: [x, y, z + 0.08] }),
  ...fine([-0.17, -0.06, 0.06, 0.17].flatMap((dx, i) => [part(ball(0.07), 0x4d7a35, { p: [x + dx, y + 0.08, z + 0.09] }), part(ball(0.035), [0xd2574f, 0xe8c04a, 0xc77bb8][i % 3], { p: [x + dx, y + 0.14, z + 0.12] })]))];
// Ivy climbing from the ground at x, on the wall facing +z.
const ivy = (x, z, high, seed) => Array.from({ length: 15 }, (_, i) => {
  const k = i / 14;
  return part(ball(0.17 - k * 0.07), [0x3f6a2e, 0x4d7a35, 0x355a28][i % 3], { p: [x + Math.sin(i * 2.4 + seed) * 0.2 * (1.1 - k * 0.4), 0.1 + k * high, z + 0.03], s: [1, 1, 0.45], r: [0, 0, i] });
});
const brace = (x, y, z, long, lean) => part(box(0.1, long, 0.07), DARK, { p: [x, y, z], r: [0, 0, lean] });
const CLUTTER = [
  (x, z) => [part(tube(0.17, 0.15, 0.42, 10), 0x8a5a34, { p: [x, 0.21, z] }), ...fine([0.1, 0.32].map((y) => part(tube(0.18, 0.18, 0.04, 10), 0x4a4957, { p: [x, y, z] }))), part(tube(0.14, 0.14, 0.03, 10), 0x35607a, { p: [x, 0.42, z] })],
  (x, z) => [0, 1, 2, 3, 4, 5].map((i) => part(tube(0.075, 0.075, 0.42, 7), i % 2 ? 0x8a5f3c : 0x755030, { p: [x + [-0.16, 0, 0.16, -0.08, 0.08, 0][i], 0.08 + [0, 0, 0, 0.13, 0.13, 0.26][i], z], r: [Math.PI / 2, 0, 0] })),
  (x, z) => [part(box(0.36, 0.32, 0.34), 0x9a6a3e, { p: [x, 0.16, z], r: [0, 0.2, 0] }), part(box(0.27, 0.24, 0.26), 0x8a5a34, { p: [x + 0.03, 0.44, z], r: [0, -0.3, 0] })],
];

// The ridge runs along x and the door faces +z.
let built = 0;
function house({ w = 2.6, d = 2.2, floors = 1, rise = 1.05, plaster = 0xe2cfa6, roof = CLAY, sign = null, paint = 0x5d7a68 }) {
  const nth = built++;
  const h = 1.15 * floors + 0.1;
  const slope = Math.atan(rise / (d / 2));
  const long = Math.hypot(rise, d / 2) + 0.28;
  const front = d / 2;
  const door = sign ? -w / 4 : w * 0.02;
  const skin = roof === THATCH ? 'thatch' : 'tiles';
  const uprights = [-w / 2, w / 2].flatMap((x) => [-front, front].map((z) => part(box(0.15, h, 0.15), DARK, { p: [x, h / 2, z] })));
  const parts = [
    part(box(w + 0.14, 0.24, d + 0.14), STONE[1], { p: [0, 0.12, 0], skin: 'stone' }),
    part(box(w, h, d), plaster, { p: [0, h / 2, 0], skin: 'plaster' }),
    part(gable(d, rise, w - 0.04), plaster, { p: [0, h, 0], skin: 'plaster' }),
    ...uprights,
    ...Array.from({ length: floors }, (_, i) => part(box(w + 0.1, 0.13, d + 0.1), DARK, { p: [0, (i + 1) * 1.15 + 0.03, 0] })),
    // Timbers: slanting ones on the ends and upstairs, and a post up each gable.
    ...[-1, 1].flatMap((s) => [
      ...[-1, 1].flatMap((k) => Array.from({ length: floors }, (_, i) => brace(k * (front - 0.3), 0.66 + i * 1.15, 0, 0.95, k * 0.42).rotateY(s * Math.PI / 2).translate(s * (w / 2), 0, 0))),
      part(box(0.07, 0.12, d * 0.62), DARK, { p: [s * (w / 2 - 0.01), h + rise * 0.14, 0] }),
      part(box(0.07, rise * 0.3, 0.1), DARK, { p: [s * (w / 2 - 0.01), h + rise * 0.76, 0] }),
    ]),
    ...(floors > 1 ? [-1, 1].map((k) => brace(k * w * 0.17, 1.76, front, 0.92, k * 0.25)) : []),
    ...[1, -1].flatMap((s) => [0, 1, 2].map((i) => {         // three courses a side, each lapping the next
      const t = (i + 0.5) / 3 * long - 0.02;
      const g = part(box(w + 0.44 - ((i + nth) % 3) * 0.05, 0.1, long / 3 + 0.05), roof[i % 2], { p: [0, h + rise + 0.05 - Math.sin(slope) * t + (2 - i) * -0.015, Math.cos(slope) * t], r: [slope, 0, 0], skin });
      return s < 0 ? g.rotateY(Math.PI) : g;
    })),
    // Mended with whatever was to hand.
    ...(nth % 3 === 1 ? [] : [0, 1, 2].map((i) => part(box(0.17, 0.04, 0.62), [0x8a6a48, 0x755838, 0x96744e][i], {
      p: [w * -0.26 + i * 0.18, h + rise + 0.12 - Math.sin(slope) * long * 0.52, Math.cos(slope) * long * 0.52], r: [slope, 0.05 * (i - 1), 0], skin: 'wood' }))),
    ...Array.from({ length: 7 }, (_, i) => part(box((w + 0.5) / 7 - 0.015, 0.13, 0.19), roof === THATCH ? 0x8d7038 : roof[1], { p: [((i + 0.5) / 7 - 0.5) * (w + 0.5), h + rise + 0.08 + Math.sin(i * 3 + nth) * 0.012, 0], r: [0, Math.sin(i * 5 + nth) * 0.06, 0] })),
    part(box(0.38, 1.1, 0.38), STONE[0], { p: [w * 0.28, h + rise * 0.75, -d * 0.2], skin: 'stone' }), part(box(0.48, 0.1, 0.48), STONE[1], { p: [w * 0.28, h + rise * 0.75 + 0.57, -d * 0.2] }),
    ...[-0.1, 0.1].map((dx) => part(tube(0.06, 0.08, 0.2, 8), 0xa85a3e, { p: [w * 0.28 + dx, h + rise * 0.75 + 0.71, -d * 0.2], skin: 'plain' })),
    part(box(0.56, 0.92, 0.08), DARK, { p: [door, 0.5, front + 0.02] }), part(box(0.42, 0.8, 0.1), 0x8a5a34, { p: [door, 0.48, front + 0.03] }),
    ...fine([part(ball(0.035), 0xe0b060, { p: [door + 0.13, 0.48, front + 0.1] }), ...[0.27, 0.7].map((y) => part(box(0.34, 0.045, 0.12), 0x3d3a44, { p: [door - 0.03, y, front + 0.03] })), ...[-0.07, 0.07].map((x) => part(box(0.012, 0.8, 0.11), DARK, { p: [door + x, 0.48, front + 0.03] }))]),
    part(box(0.72, 0.1, 0.3), STONE[0], { p: [door, 0.05, front + 0.2], skin: 'stone' }),
    ...(sign ? [part(box(0.95, 0.62, 0.08), DARK, { p: [w * 0.22, 0.68, front + 0.01] }), ...fine([part(box(0.8, 0.48, 0.1), LIT, { p: [w * 0.22, 0.68, front + 0.02] }), part(box(0.03, 0.48, 0.12), DARK, { p: [w * 0.22, 0.68, front + 0.02] })]),
      part(box(1.15, 0.07, 0.4), roof[0], { p: [w * 0.22, 1.08, front + 0.18], r: [0.45, 0, 0], skin })]
      : [...pane(-w * 0.32, 0.7, front), ...pane(w * 0.34, 0.7, front), ...shutters(w * 0.34, 0.7, front, paint), ...flowers(-w * 0.32, 0.4, front)]),
    ...(floors > 1 ? [-0.32, 0.02, 0.36].flatMap((x) => pane(w * x, 1.78, front)) : []),
    ...(floors > 1 ? flowers(w * 0.02, 1.47, front) : []),
    ...[-1, 1].flatMap((s) => [...pane(s * w / 2, h - 0.48, 0, Math.PI / 2), ...pane(s * (w / 2 - 0.02), h + rise * 0.4, 0, Math.PI / 2)]),
    ...(nth % 2 ? ivy(w / 2 - 0.12, front, h * 0.95, nth) : []),
    ...(nth % 3 === 0 ? ivy(front - 0.2, 0, h * 0.8, nth).map((g) => g.rotateY(Math.PI / 2).translate(w / 2, 0, 0)) : []),
    ...CLUTTER[nth % 3](nth % 2 ? -w * 0.42 : w * 0.4, front + 0.27),
  ];
  if (sign) {
    const [x, y, z] = [door + 0.62, h - 0.52, front + 0.5];
    parts.push(part(box(0.05, 0.05, 0.6), 0x4a4957, { p: [x, y + 0.27, front + 0.3] }), part(box(0.5, 0.48, 0.05), 0xf0dfb4, { p: [x, y, z] }), ...fine(SIGNS[sign](x, y, z)));
  }
  return model(parts, 0.022, true);
}
// Low ones may stand in front of the tavern; tall ones only behind it.
const LOW = [
  house({}), house({ roof: SLATE, plaster: 0xd8d2c4, w: 2.3 }), house({ roof: THATCH, plaster: 0xe9dcb8, w: 2.9 }),
  house({ roof: PLUM, sign: 'potion', w: 2.8 }), house({ roof: SLATE, sign: 'smith', w: 2.8, plaster: 0xcfc3a4 }), house({ sign: 'baker', w: 2.8, plaster: 0xeed9a8 }),
];
const HIGH = [
  house({ floors: 2 }), house({ floors: 2, roof: SLATE, plaster: 0xd8d2c4, w: 2.9 }), house({ floors: 2, roof: PLUM, plaster: 0xe9dcb8, w: 2.3 }),
  house({ floors: 2, roof: THATCH, sign: 'potion', w: 2.8 }), house({ floors: 2, roof: CLAY, sign: 'smith', w: 2.8 }),
];
const belfry = model([
  part(box(1.9, 0.3, 1.9), STONE[1], { p: [0, 0.15, 0], skin: 'stone' }), part(box(1.6, 3.6, 1.6), STONE[0], { p: [0, 1.8, 0], skin: 'stone' }),
  part(box(1.85, 0.16, 1.85), 0xcfccdb, { p: [0, 3.6, 0] }),
  ...[-0.66, 0.66].flatMap((x) => [-0.66, 0.66].map((z) => part(box(0.24, 1, 0.24), STONE[0], { p: [x, 4.15, z] }))),
  part(cone(0.3, 0.5, 12), 0xd9a441, { p: [0, 4.2, 0] }), part(box(1.85, 0.16, 1.85), 0xcfccdb, { p: [0, 4.7, 0] }),
  part(cone(1.35, 1.6, 4), SLATE[0], { p: [0, 5.55, 0], r: [0, Math.PI / 4, 0] }), part(ball(0.13), 0xd9a441, { p: [0, 6.4, 0] }),
  ...[0, 1].flatMap((i) => fine([                            // a clock on each side that shows
    part(tube(0.44, 0.44, 0.1, 18), DARK, { p: [0, 2.7, 0.8], r: [Math.PI / 2, 0, 0] }), part(tube(0.36, 0.36, 0.14, 18), 0xf6ecd2, { p: [0, 2.7, 0.8], r: [Math.PI / 2, 0, 0] }),
    part(box(0.05, 0.28, 0.03), DARK, { p: [0, 2.82, 0.89] }), part(box(0.2, 0.05, 0.03), DARK, { p: [0.08, 2.7, 0.89] }),
  ]).map((g) => g.rotateY(i * Math.PI / 2))),
  part(box(0.7, 1.1, 0.1), DARK, { p: [0, 0.55, 0.82] }), part(box(0.54, 0.98, 0.12), 0x8a5a34, { p: [0, 0.5, 0.83] }),
  ...ivy(-0.6, 0.8, 2.6, 1), ...ivy(0.5, 0, 1.9, 3).map((g) => g.rotateY(Math.PI / 2).translate(0.8, 0, 0)),
], 0.026, true);

const lamp = model([
  part(tube(0.11, 0.15, 0.14, 8), 0x34333f, { p: [0, 0.07, 0] }), part(tube(0.04, 0.05, 1.5, 8), 0x34333f, { p: [0, 0.8, 0] }),
  part(tube(0.13, 0.09, 0.26, 6), LIT, { p: [0, 1.66, 0] }), part(cone(0.2, 0.17, 6), 0x34333f, { p: [0, 1.88, 0] }),
], 0.022, true);
const well = model([
  part(tube(0.52, 0.56, 0.5, 12), STONE[0], { p: [0, 0.25, 0], skin: 'stone' }), part(tube(0.4, 0.4, 0.04, 12), 0x2f6f96, { p: [0, 0.51, 0] }),
  ...[-0.46, 0.46].map((x) => part(box(0.09, 1.3, 0.09), DARK, { p: [x, 0.65, 0] })), part(tube(0.05, 0.05, 0.9, 8), 0x8a5a34, { p: [0, 1.05, 0], r: [0, 0, Math.PI / 2] }),
  ...[-1, 1].map((s) => part(box(1.25, 0.07, 0.6), CLAY[0], { p: [0, 1.42, s * 0.23], r: [s * 0.6, 0, 0], skin: 'tiles' })),
], 0.03, true);
const stall = (cloth) => model([
  ...[-0.8, 0.8].flatMap((x) => [-0.4, 0.45].map((z) => part(box(0.07, z < 0 ? 1.45 : 1.2, 0.07), DARK, { p: [x, z < 0 ? 0.72 : 0.6, z] }))),
  part(box(1.7, 0.5, 0.7), 0x9a5c35, { p: [0, 0.3, 0.05] }), part(box(1.8, 0.07, 0.8), 0xc88a4c, { p: [0, 0.58, 0.05] }),
  ...[0, 1, 2, 3, 4, 5].map((i) => part(box(0.32, 0.06, 1.15), i % 2 ? 0xf6ecd2 : cloth, { p: [-0.8 + i * 0.32, 1.38, 0.05], r: [0.27, 0, 0] })),
  ...fine([-0.6, -0.36, -0.12, 0.12, 0.36, 0.6].map((x, i) => part(ball(0.11), [0xc23b3b, 0xe0a93c, 0x5b8840][i % 3], { p: [x, 0.69, 0.1 + (i % 2) * 0.2] }))),
], 0.022, true);
const cart = model([
  part(box(1.2, 0.12, 0.7), 0x9a5c35, { p: [0, 0.42, 0] }), part(ball(0.44, 1), 0xd9b75e, { p: [0, 0.62, 0], s: [1.25, 0.7, 0.8] }),
  ...[-0.4, 0.4].map((z) => part(tube(0.32, 0.32, 0.07, 14), 0x7a4426, { p: [0.05, 0.32, z], r: [Math.PI / 2, 0, 0] })),
  ...[-0.24, 0.24].map((z) => part(box(0.9, 0.06, 0.06), DARK, { p: [0.95, 0.34, z], r: [0, 0, -0.2] })),
], 0.022, true);
const STREET = [lamp, stall(0xb4463c), cart, well, lamp, stall(0x3f6a9c), lamp];

// Cobbles, w by h tiles: worn, uneven, and set in rough rows, with muck between them.
function paintCobbles(w, h, rnd) {
  const c = document.createElement('canvas');
  c.width = w * 96;
  c.height = h * 96;
  const g = c.getContext('2d');
  g.fillStyle = '#4f4a4c';
  g.fillRect(0, 0, c.width, c.height);
  const blots = (n, color, most) => {
    for (let i = 0; i < n; i++) {
      const [x, y, r] = [rnd() * c.width, rnd() * c.height, (0.3 + rnd() * 0.7) * most];
      for (const dx of [-c.width, 0, c.width]) {             // it repeats along the street
        const f = g.createRadialGradient(x + dx, y, 0, x + dx, y, r);
        f.addColorStop(0, color); f.addColorStop(1, `${color.slice(0, 7)}00`);
        g.fillStyle = f; g.fillRect(x + dx - r, y - r, r * 2, r * 2);
      }
    }
  };
  blots(40, '#4d5a30cc', 60);
  const s = 24;
  for (let y = 0; y < c.height / s; y++) for (let x = 0; x < c.width / s; x++) {
    if (rnd() < 0.018) continue;                             // one gone
    const v = rnd() * 44 - 24;
    const warm = rnd() * 10;
    const [px, py] = [((x + (y % 2) / 2) * s + 2 + rnd() * 2) % c.width, y * s + 2 + rnd() * 2];
    const [sw, sh] = [s - 5 - rnd() * 3, s - 5 - rnd() * 3];
    const stone = (dx, dy, color) => { g.fillStyle = color; g.beginPath(); g.roundRect(px + dx, py + dy, sw, sh, [5 + rnd() * 5, 4 + rnd() * 6, 5 + rnd() * 5, 4 + rnd() * 6]); g.fill(); };
    stone(1, 2, '#37323a');
    stone(0, 0, `rgb(${143 + v + warm} ${137 + v} ${136 + v - warm / 2})`);
    g.fillStyle = `rgb(255 246 228 / ${0.06 + rnd() * 0.12})`;
    g.beginPath(); g.ellipse(px + sw * 0.4, py + sh * 0.34, sw * 0.28, sh * 0.17, 0, 0, 7); g.fill();
    for (let i = 0; i < 3; i++) { g.fillStyle = `rgb(40 34 40 / ${rnd() * 0.35})`; g.fillRect(px + rnd() * (sw - 3), py + rnd() * (sh - 3), 1 + rnd() * 2, 1 + rnd() * 2); }
    if (rnd() < 0.09) { g.strokeStyle = 'rgb(45 38 44 / .7)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(px + 2, py + rnd() * sh); g.lineTo(px + sw / 2, py + sh / 2); g.lineTo(px + sw - 2, py + rnd() * sh); g.stroke(); }
  }
  blots(26, '#3d2f2655', 75);
  blots(12, '#59663a44', 50);
  return c;
}
const ROAD = 2.4;
let cobbles = null;

// Lays out the town. Streets hug the sides of the tavern that no passage leaves
// by, and pass behind its next room on the others.
export function buildTown(stage, world, rnd) {
  const { ex, ez, mid, lanes } = stage;
  const LONG = 84;
  if (!cobbles) {
    cobbles = groundTexture({ paint: paintCobbles }, 12, ROAD, rnd, false);
    cobbles.wrapS = THREE.RepeatWrapping;
    cobbles.repeat.x = LONG / 12;
  }
  // Ground that is taken, as [x, z, half its width, half its depth] about the field's centre.
  const taken = stage.blocks = [];
  for (const [c, flat, out] of lanes) {
    const [far, near] = [NEXT.hall + NEXT.deep, 0];
    const [a, half] = [(flat ? ex : ez) + (far + near) / 2, (far - near) / 2 + 0.3];
    taken.push(flat ? [out * a, c, half, NEXT.wide / 2 + 0.3] : [c, out * a, NEXT.wide / 2 + 0.3, half]);
  }
  const roads = [];
  const mat = new THREE.MeshLambertMaterial({ map: cobbles, color: 0xd6d2d2 });
  stage.own.push(mat);
  for (const flat of [false, true]) for (const out of [-1, 1]) {
    const lane = lanes.some(([, f, o]) => f === flat && o === out);
    const at = out * ((flat ? ex : ez) + 0.75 + ROAD / 2 + (lane ? NEXT.hall + NEXT.deep : 0));
    const road = new THREE.Mesh(new THREE.PlaneGeometry(LONG, ROAD), mat);
    road.rotation.set(-Math.PI / 2, 0, flat ? Math.PI / 2 : 0);
    road.position.set(flat ? at : 0, flat ? -0.024 : -0.02, mid + (flat ? 0 : at));
    road.receiveShadow = true;
    stage.field.add(road);
    stage.own.push(road.geometry);
    roads.push([at, flat]);
  }
  const free = (x, z, hx, hz, onRoad = false) => !(Math.abs(x) < ex + 0.5 + hx && Math.abs(z) < ez + 0.5 + hz)
    && !taken.some(([a, b, c, d]) => Math.abs(x - a) < c + hx && Math.abs(z - b) < d + hz)
    && (onRoad || !roads.some(([at, flat]) => Math.abs((flat ? x : z) - at) < ROAD / 2 + (flat ? hx : hz)));
  const put = (make, x, z, turn, hx, hz) => {
    const m = make();
    m.position.set(x, -0.03, mid + z);
    m.rotation.y = turn + (rnd() - 0.5) * 0.07;              // nothing stands quite square
    if (hx > 1) m.scale.set(1, 0.95 + rnd() * 0.12, 1);
    stage.field.add(m);
    taken.push([x, z, hx, hz]);
    return m;
  };
  const deck = (list) => { let i = Math.floor(rnd() * list.length); return () => list[i++ % list.length]; };
  const [low, high, street] = [deck(LOW), deck(HIGH), deck(STREET)];
  let bell = false;
  // Rows of houses along each street, then the ground behind them.
  for (let tries = 0, n = 0; tries < 1400 && n < 46; tries++) {
    const [at, flat] = roads[Math.floor(rnd() * roads.length)];
    const row = tries < 700 ? 0 : 2.9;
    const side = rnd() < 0.5 ? -1 : 1;
    const along = (rnd() - 0.5) * 40;
    const off = at + side * (ROAD / 2 + 1.45 + row);
    const [x, z] = flat ? [off, along] : [along, off];
    const [hx, hz] = flat ? [1.35, 1.65] : [1.65, 1.35];
    if (Math.abs(x) > 21 || Math.abs(z) > 21 || !free(x, z, hx, hz)) continue;
    const front = x > ex || z > ez;
    if (!front && !bell && Math.abs(x) < 13 && Math.abs(z) < 13) { bell = true; put(belfry, x, z, 0, 1.3, 1.3); }
    else put(front ? low() : high(), x, z, flat ? Math.PI / 2 : 0, hx, hz);
    n++;
  }
  // Lamps, stalls, carts and a well by the roadside.
  for (let tries = 0, n = 0; tries < 500 && n < 24; tries++) {
    const [at, flat] = roads[Math.floor(rnd() * roads.length)];
    const along = (rnd() - 0.5) * 32;
    const off = at + (rnd() < 0.5 ? -1 : 1) * (ROAD / 2 + 0.3);
    const [x, z] = flat ? [off, along] : [along, off];
    const thing = street();
    const r = thing === lamp ? 0.2 : 0.85;
    // Whatever stands here must keep clear of the crossing streets.
    if (!free(x, z, r, r, true) || roads.some(([a, f]) => f !== flat && Math.abs((f ? x : z) - a) < ROAD / 2 + r)) continue;
    put(thing, x, z, flat ? Math.PI / 2 : 0, r, r);
    n++;
  }
  const trees = obstacleModels('tree', 'meadow');
  for (let tries = 0, n = 0; tries < 700 && n < 46; tries++) {
    const [x, z] = [(rnd() - 0.5) * 36, (rnd() - 0.5) * 36];
    if (!free(x, z, 0.55, 0.55)) continue;
    const bush = x > ex - 0.5 || z > ez - 0.5 || rnd() < 0.4;
    const m = put(bush ? makeBush : trees[Math.floor(rnd() * trees.length)], x, z, rnd() * 6, 0.45, 0.45);
    if (!bush) m.children[0].castShadow = false;             // it would fall across the tavern's floor
    n++;
  }
}
