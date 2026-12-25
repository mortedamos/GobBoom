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

// The ridge runs along x and the door faces +z.
function house({ w = 2.6, d = 2.2, floors = 1, rise = 1.05, plaster = 0xe2cfa6, roof = [0xa8493a, 0x96402f], sign = null }) {
  const h = 1.15 * floors + 0.1;
  const slope = Math.atan(rise / (d / 2));
  const long = Math.hypot(rise, d / 2) + 0.28;
  const front = d / 2;
  const door = sign ? -w / 4 : w * 0.02;
  const uprights = [-w / 2, w / 2].flatMap((x) => [-front, front].map((z) => part(box(0.15, h, 0.15), DARK, { p: [x, h / 2, z] })));
  const parts = [
    part(box(w + 0.14, 0.24, d + 0.14), STONE[1], { p: [0, 0.12, 0] }),
    part(box(w, h, d), plaster, { p: [0, h / 2, 0] }),
    part(gable(d, rise, w - 0.04), plaster, { p: [0, h, 0] }),
    ...uprights,
    ...Array.from({ length: floors }, (_, i) => part(box(w + 0.1, 0.13, d + 0.1), DARK, { p: [0, (i + 1) * 1.15 + 0.03, 0] })),
    ...[1, -1].flatMap((s) => [0, 1, 2].map((i) => {         // three courses of tiles a side, each lapping the next
      const t = (i + 0.5) / 3 * long - 0.02;
      return part(box(w + 0.44, 0.1, long / 3 + 0.05), roof[i % 2], { p: [0, h + rise + 0.05 - Math.sin(slope) * t + (2 - i) * -0.015, s * Math.cos(slope) * t], r: [s * slope, 0, 0] });
    })),
    part(box(w + 0.5, 0.12, 0.16), DARK, { p: [0, h + rise + 0.09, 0] }),
    part(box(0.36, 1, 0.36), STONE[0], { p: [w * 0.28, h + rise * 0.75, -d * 0.2] }), part(box(0.46, 0.1, 0.46), STONE[1], { p: [w * 0.28, h + rise * 0.75 + 0.52, -d * 0.2] }),
    part(box(0.56, 0.92, 0.08), DARK, { p: [door, 0.5, front + 0.02] }), part(box(0.42, 0.8, 0.1), 0x8a5a34, { p: [door, 0.48, front + 0.03] }),
    ...fine([part(ball(0.035), 0xe0b060, { p: [door + 0.13, 0.48, front + 0.1] })]),
    part(box(0.72, 0.1, 0.3), STONE[0], { p: [door, 0.05, front + 0.2] }),
    ...(sign ? [part(box(0.95, 0.62, 0.08), DARK, { p: [w * 0.22, 0.68, front + 0.01] }), ...fine([part(box(0.8, 0.48, 0.1), LIT, { p: [w * 0.22, 0.68, front + 0.02] }), part(box(0.03, 0.48, 0.12), DARK, { p: [w * 0.22, 0.68, front + 0.02] })]),
      part(box(1.15, 0.07, 0.4), roof[0], { p: [w * 0.22, 1.08, front + 0.18], r: [0.45, 0, 0] })]
      : [...pane(-w * 0.32, 0.7, front), ...pane(w * 0.34, 0.7, front)]),
    ...(floors > 1 ? [-0.3, 0.02, 0.34].flatMap((x) => pane(w * x, 1.78, front)) : []),
    ...[-1, 1].flatMap((s) => [...pane(s * w / 2, h - 0.48, 0, Math.PI / 2), ...pane(s * (w / 2 - 0.02), h + rise * 0.36, 0, Math.PI / 2)]),
  ];
  if (sign) {
    const [x, y, z] = [door + 0.62, h - 0.52, front + 0.5];
    parts.push(part(box(0.05, 0.05, 0.6), 0x4a4957, { p: [x, y + 0.27, front + 0.3] }), part(box(0.5, 0.48, 0.05), 0xf0dfb4, { p: [x, y, z] }), ...fine(SIGNS[sign](x, y, z)));
  }
  return model(parts, 0.026);
}
const SLATE = [0x55688c, 0x4a5b7c];
const THATCH = [0xc9a659, 0xb8954c];
const CLAY = [0xa8493a, 0x96402f];
const PLUM = [0x7a5a86, 0x6a4d76];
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
  part(box(1.9, 0.3, 1.9), STONE[1], { p: [0, 0.15, 0] }), part(box(1.6, 3.6, 1.6), STONE[0], { p: [0, 1.8, 0] }),
  part(box(1.85, 0.16, 1.85), 0xcfccdb, { p: [0, 3.6, 0] }),
  ...[-0.66, 0.66].flatMap((x) => [-0.66, 0.66].map((z) => part(box(0.24, 1, 0.24), STONE[0], { p: [x, 4.15, z] }))),
  part(cone(0.3, 0.5, 12), 0xd9a441, { p: [0, 4.2, 0] }), part(box(1.85, 0.16, 1.85), 0xcfccdb, { p: [0, 4.7, 0] }),
  part(cone(1.35, 1.6, 4), SLATE[0], { p: [0, 5.55, 0], r: [0, Math.PI / 4, 0] }), part(ball(0.13), 0xd9a441, { p: [0, 6.4, 0] }),
  ...[0, 1].flatMap((i) => fine([                            // a clock on each side that shows
    part(tube(0.44, 0.44, 0.1, 18), DARK, { p: [0, 2.7, 0.8], r: [Math.PI / 2, 0, 0] }), part(tube(0.36, 0.36, 0.14, 18), 0xf6ecd2, { p: [0, 2.7, 0.8], r: [Math.PI / 2, 0, 0] }),
    part(box(0.05, 0.28, 0.03), DARK, { p: [0, 2.82, 0.89] }), part(box(0.2, 0.05, 0.03), DARK, { p: [0.08, 2.7, 0.89] }),
  ]).map((g) => g.rotateY(i * Math.PI / 2))),
  part(box(0.7, 1.1, 0.1), DARK, { p: [0, 0.55, 0.82] }), part(box(0.54, 0.98, 0.12), 0x8a5a34, { p: [0, 0.5, 0.83] }),
], 0.03);

const lamp = model([
  part(tube(0.11, 0.15, 0.14, 8), 0x34333f, { p: [0, 0.07, 0] }), part(tube(0.04, 0.05, 1.5, 8), 0x34333f, { p: [0, 0.8, 0] }),
  part(tube(0.13, 0.09, 0.26, 6), LIT, { p: [0, 1.66, 0] }), part(cone(0.2, 0.17, 6), 0x34333f, { p: [0, 1.88, 0] }),
], 0.022);
const well = model([
  part(tube(0.52, 0.56, 0.5, 12), STONE[0], { p: [0, 0.25, 0] }), part(tube(0.4, 0.4, 0.04, 12), 0x2f6f96, { p: [0, 0.51, 0] }),
  ...[-0.46, 0.46].map((x) => part(box(0.09, 1.3, 0.09), DARK, { p: [x, 0.65, 0] })), part(tube(0.05, 0.05, 0.9, 8), 0x8a5a34, { p: [0, 1.05, 0], r: [0, 0, Math.PI / 2] }),
  ...[-1, 1].map((s) => part(box(1.25, 0.07, 0.6), CLAY[0], { p: [0, 1.42, s * 0.23], r: [s * 0.6, 0, 0] })),
]);
const stall = (cloth) => model([
  ...[-0.8, 0.8].flatMap((x) => [-0.4, 0.45].map((z) => part(box(0.07, z < 0 ? 1.45 : 1.2, 0.07), DARK, { p: [x, z < 0 ? 0.72 : 0.6, z] }))),
  part(box(1.7, 0.5, 0.7), 0x9a5c35, { p: [0, 0.3, 0.05] }), part(box(1.8, 0.07, 0.8), 0xc88a4c, { p: [0, 0.58, 0.05] }),
  ...[0, 1, 2, 3, 4, 5].map((i) => part(box(0.32, 0.06, 1.15), i % 2 ? 0xf6ecd2 : cloth, { p: [-0.8 + i * 0.32, 1.38, 0.05], r: [0.27, 0, 0] })),
  ...fine([-0.6, -0.36, -0.12, 0.12, 0.36, 0.6].map((x, i) => part(ball(0.11), [0xc23b3b, 0xe0a93c, 0x5b8840][i % 3], { p: [x, 0.69, 0.1 + (i % 2) * 0.2] }))),
], 0.024);
const cart = model([
  part(box(1.2, 0.12, 0.7), 0x9a5c35, { p: [0, 0.42, 0] }), part(ball(0.44, 1), 0xd9b75e, { p: [0, 0.62, 0], s: [1.25, 0.7, 0.8] }),
  ...[-0.4, 0.4].map((z) => part(tube(0.32, 0.32, 0.07, 14), 0x7a4426, { p: [0.05, 0.32, z], r: [Math.PI / 2, 0, 0] })),
  ...[-0.24, 0.24].map((z) => part(box(0.9, 0.06, 0.06), DARK, { p: [0.95, 0.34, z], r: [0, 0, -0.2] })),
], 0.024);
const STREET = [lamp, stall(0xb4463c), cart, well, lamp, stall(0x3f6a9c), lamp];

// Cobbles, w by h tiles, rounded and set in rows.
function paintCobbles(w, h, rnd) {
  const c = document.createElement('canvas');
  c.width = w * 96;
  c.height = h * 96;
  const g = c.getContext('2d');
  g.fillStyle = '#6f6a72';
  g.fillRect(0, 0, c.width, c.height);
  const s = 24;
  for (let y = 0; y < c.height / s; y++) for (let x = 0; x < c.width / s; x++) {
    const v = rnd() * 26 - 13;
    g.fillStyle = `rgb(${152 + v} ${145 + v} ${146 + v})`;
    g.beginPath(); g.roundRect(((x + (y % 2) / 2) * s + 2) % c.width, y * s + 2, s - 4, s - 4, 7); g.fill();
  }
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
    m.rotation.y = turn;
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
