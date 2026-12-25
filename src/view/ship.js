// The pirate ship: what stands on its deck, its hull and bow, the sea, and the
// next ship to board.
import * as THREE from 'three';
import { groundTexture, LOOKS } from './ground.js';
import { obstacleModels } from './models.js';
import { part, model } from './toon.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ball = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
const tube = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n);
const ring = (r, t) => new THREE.TorusGeometry(r, t, 6, 16);
const cone = (r, h, n = 4) => new THREE.ConeGeometry(r, h, n);
const FLAT = [Math.PI / 2, 0, 0];
const SIDE = [0, 0, Math.PI / 2];

const OAK = [0x8a5a34, 0x7a4c2c, 0x9c6a40];
const DARK = 0x4a2d22;
const GOLD = 0xe0a93c;
const IRON = [0x3a3b47, 0x55576a];
const SAIL = 0xf2e6cc;
const RED = 0xb4463c;
const ROPE = 0xd2b27a;
export const SEA = -3.9;                                    // how far below the deck
export const NEXT = { gap: 2.6, long: 12, wide: 5.4 };      // the plank, and the main deck of the ship at the end of it
const BOW = (wide) => 2.2 + wide * 0.34;                    // how far she runs on past her main deck, each way
const AFT = (wide) => 1.9 + wide * 0.26;
const fine = (parts) => parts.map((g) => { g.userData.ink = 0.014; return g; });

// ---- on deck ----
const cannon = model([                                      // points along +z
  part(tube(0.15, 0.2, 0.85, 14), IRON[0], { p: [0, 0.46, 0.1], r: FLAT }),
  part(ring(0.155, 0.04), IRON[1], { p: [0, 0.46, 0.52] }), part(ring(0.18, 0.03), IRON[1], { p: [0, 0.46, 0.12] }), part(ring(0.2, 0.03), IRON[1], { p: [0, 0.46, -0.24] }),
  part(ball(0.19), IRON[0], { p: [0, 0.46, -0.32] }), part(ball(0.07), IRON[1], { p: [0, 0.46, -0.52] }),
  ...[-0.22, 0.22].flatMap((x) => [part(box(0.1, 0.26, 0.76), OAK[2], { p: [x, 0.3, -0.06] }), ...[-0.32, 0.2].map((z) => part(tube(0.13, 0.13, 0.09, 12), DARK, { p: [x * 1.36, 0.13, z], r: SIDE }))]),
  ...fine([[-0.02, 0.1], [0.14, 0.1], [0.06, 0.23]].map(([z, y]) => part(ball(0.085, 2), IRON[0], { p: [0.42, y, z - 0.3] }))),
], 0.028);
const mast = model([
  part(tube(0.2, 0.24, 0.2, 10), DARK, { p: [0, 0.1, 0] }), part(tube(0.1, 0.15, 3, 10), OAK[2], { p: [0, 1.6, 0] }),
  ...[0.45, 0.6, 1.5].map((y) => part(ring(0.145, 0.028), y > 1 ? IRON[1] : ROPE, { p: [0, y, 0], r: FLAT })),
  part(tube(0.055, 0.055, 1.9, 8), DARK, { p: [0, 2.35, 0.12], r: SIDE }),
  ...[-0.72, -0.36, 0, 0.36, 0.72].map((x) => part(ball(0.2, 2), SAIL, { p: [x, 2.24, 0.14], s: [1.05, 0.72, 0.8] })),        // a furled sail
  ...[-0.54, -0.18, 0.18, 0.54].map((x) => part(box(0.05, 0.36, 0.34), ROPE, { p: [x, 2.26, 0.14] })),
  part(tube(0.34, 0.24, 0.3, 10), OAK[0], { p: [0, 3.02, 0] }), part(ring(0.34, 0.035), DARK, { p: [0, 3.17, 0], r: FLAT }),
], 0.028);
const coil = model([
  ...[0, 1, 2].map((i) => part(ring(0.3 - i * 0.025, 0.075), i % 2 ? 0xbf9d64 : ROPE, { p: [0, 0.09 + i * 0.13, 0], r: FLAT })),
  part(tube(0.07, 0.07, 0.62, 8), DARK, { p: [0, 0.31, 0] }), part(ball(0.09), DARK, { p: [0, 0.62, 0] }),
]);
// Casks lashed together, for puzzles: a crowd of masts would hide the deck.
const casks = model([
  ...[[-0.22, 0.28, 0.12], [0.22, 0.28, 0.12], [0, 0.28, -0.24], [0, 0.82, 0]].flatMap(([x, y, z], i) => [
    part(tube(0.19, 0.19, 0.52, 12), OAK[i % 3], { p: [x, y, z] }), part(tube(0.215, 0.215, 0.24, 12), OAK[(i + 1) % 3], { p: [x, y, z] }),
    ...[-0.17, 0.17].map((d) => part(ring(0.2, 0.02), IRON[1], { p: [x, y + d, z], r: FLAT })),
  ]),
  part(ring(0.43, 0.035), ROPE, { p: [0, 0.3, 0], r: FLAT }),
], 0.028);
const catchOfTheDay = model([
  part(tube(0.34, 0.27, 0.46, 12), OAK[2], { p: [0, 0.24, 0] }), part(ring(0.32, 0.03), IRON[1], { p: [0, 0.34, 0], r: FLAT }),
  ...[[-0.1, 0.06, 0.3], [0.13, -0.03, -0.4], [0, -0.14, 0.05]].flatMap(([x, z, lean], i) => [
    part(ball(0.12, 2), [0x7fb0c8, 0x9cc3a8, 0xd98a6a][i], { p: [x, 0.55, z], s: [0.7, 1.5, 0.7], r: [0, 0, lean] }),
    part(cone(0.13, 0.16, 3), [0x5d8fa8, 0x7aa488, 0xb86a4e][i], { p: [x - lean * 0.24, 0.8, z], r: [Math.PI, 0, lean] }),
  ]),
]);

// The piece for an obstacle, and which way it faces: cannons out over the rail.
export function rigging({ id, type, x, y }, world) {
  if (type === 'wall') {
    const right = world.gate?.side !== 'left';
    const near = right ? y > world.h / 2 : x > world.w / 2;
    return { make: cannon, turn: right ? (near ? 0 : Math.PI) : (near ? 1 : -1) * Math.PI / 2 };
  }
  if (type === 'tree' && world.puzzle) return { make: casks, turn: id };
  if (type === 'tree') return { make: mast, turn: world.gate?.side === 'right' ? Math.PI / 2 : 0 };
  const kinds = [obstacleModels('crate', 'meadow')[0], coil, obstacleModels('crate', 'meadow')[0], catchOfTheDay];
  return { make: kinds[id % 4], turn: id };
}

// ---- hulls ----
// Bands of planking from the deck down: [depth of its top, its height, how far it is drawn in, colour].
const STRAKES = [
  [-0.03, 0.42, 0, OAK[2]], [-0.45, 0.13, -0.05, GOLD], [-0.58, 0.66, 0.02, OAK[0]], [-1.24, 0.13, -0.03, DARK], [-1.37, 0.7, 0.07, OAK[1]],
  [-2.07, 0.12, 0.02, GOLD], [-2.19, 0.66, 0.15, OAK[0]], [-2.85, 0.12, 0.12, DARK], [-2.97, 1.3, 0.28, 0x6b3630],
];

// Bulwarks along x, open at a doorway.
function rail(length, door) {
  const [a, b] = [-length / 2, length / 2];
  const runs = door === null ? [[a, b]] : [[a, door - 0.82], [door + 0.82, b]];
  return model(runs.flatMap(([from, to]) => {
    const n = Math.max(1, Math.round(to - from));
    return [
      part(box(to - from, 0.26, 0.12), OAK[0], { p: [(from + to) / 2, 0.13, 0] }), part(box(to - from, 0.08, 0.24), DARK, { p: [(from + to) / 2, 0.5, 0] }),
      ...Array.from({ length: n + 1 }, (_, i) => part(box(0.1, 0.46, 0.12), OAK[2], { p: [from + 0.05 + (to - from - 0.1) * (i / n), 0.25, 0] })),
    ];
  }), 0.024);
}
const planks = (w, d) => {
  let n = 9;
  return groundTexture(LOOKS.ship, w, d, () => (n = (n * 48271) % 2147483647) / 2147483647, false);
};

// A whole ship but for her masts: a main deck w wide and d long, a bow beyond it
// towards -z, and towards +z a stern with a raised deck and lit cabin windows.
const QUARTER = 0.72;                                       // how high the raised deck stands
function hull(w, d, own) {
  const group = new THREE.Group();
  const [bow, aft] = [BOW(w), AFT(w)];
  const transom = w * 0.4;                                  // half as wide as the stern is at its end
  // Half her width u of the way from the main deck to the end of the stern.
  const half = (u) => u * u * transom + (1 - u * u) * (w / 2);
  const outline = (by, from = null) => {                    // seen from above, y towards the bow; from: only the stern beyond there
    const s = new THREE.Shape();
    const steps = [1, 0.8, 0.6, 0.4, 0.2, 0].filter((u) => from === null || u >= from).concat(from === null ? [] : [from]);
    const port = steps.map((u) => [by - half(u), -d / 2 - aft * u + (u === 1 ? by : 0)]);
    port.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    if (from === null) {
      const b = w / 2 - by;
      s.lineTo(-b, d / 2); s.quadraticCurveTo(-b, d / 2 + bow * 0.55, 0, d / 2 + bow - by * 3); s.quadraticCurveTo(b, d / 2 + bow * 0.55, b, d / 2);
    }
    port.reverse().forEach(([x, y]) => s.lineTo(-x, y));
    return s;
  };
  const slab = (shape, top, tall, color) => part(new THREE.ExtrudeGeometry(shape, { depth: tall, bevelEnabled: false, curveSegments: 9 }), color, { p: [0, top - tall, 0], r: [-Math.PI / 2, 0, 0] });
  const parts = STRAKES.map(([top, tall, by, color]) => slab(outline(by), top, tall, color));

  // The raised deck, with steps up to it.
  const q = 0.36;
  const step = d / 2 + aft * q;
  const end = d / 2 + aft;
  parts.push(slab(outline(0.02, q), QUARTER, QUARTER, OAK[0]), slab(outline(-0.05, q), QUARTER, 0.12, GOLD));
  for (const i of [0, 1, 2]) parts.push(part(box(1.3, QUARTER * (3 - i) / 4, 0.24), OAK[2 - (i % 2)], { p: [0, QUARTER * (3 - i) / 8, step - 0.12 - i * 0.24] }));

  // Two rows of cabin windows across the stern, her name board, a rudder and lanterns.
  const lit = (x, y, z, tall = 0.52) => fine([
    part(box(0.62, tall, 0.1), GOLD, { p: [x, y, z] }), part(box(0.48, tall - 0.14, 0.13), 0xffcf6a, { p: [x, y, z] }),
    part(box(0.04, tall - 0.14, 0.16), DARK, { p: [x, y, z] }), part(box(0.48, 0.04, 0.16), DARK, { p: [x, y, z] }),
  ]);
  const count = Math.max(3, Math.floor((transom * 2 - 0.5) / 0.95));
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * 0.95;
    parts.push(...lit(x, 0.24, end, 0.46), ...lit(x, -0.9, end, 0.6), ...(i % 2 ? [] : lit(x, -1.72, end - 0.05, 0.46)));
  }
  parts.push(part(box(transom * 1.3, 0.3, 0.1), DARK, { p: [0, -0.28, end + 0.04] }), part(box(transom * 1.15, 0.18, 0.13), GOLD, { p: [0, -0.28, end + 0.04] }));
  parts.push(part(box(0.2, 2, 0.5), DARK, { p: [0, -3, end + 0.12] }));
  for (const s of [-1, 1]) parts.push(
    part(box(0.2, 1.9, 0.2), GOLD, { p: [s * (transom - 0.04), -0.35, end - 0.02] }),
    part(tube(0.04, 0.05, 0.6, 8), DARK, { p: [s * (transom - 0.15), QUARTER + 0.75, end - 0.12] }), part(tube(0.15, 0.11, 0.28, 6), 0xffcf6a, { p: [s * (transom - 0.15), QUARTER + 1.14, end - 0.12] }), part(cone(0.2, 0.18, 6), GOLD, { p: [s * (transom - 0.15), QUARTER + 1.36, end - 0.12] }),
  );
  // The wheel.
  const wheel = QUARTER + 0.48;
  parts.push(part(box(0.18, 0.5, 0.18), DARK, { p: [0, QUARTER + 0.24, step + 0.75] }), part(ring(0.3, 0.045), OAK[2], { p: [0, wheel, step + 0.6] }),
    ...[0, 1, 2, 3].map((i) => part(box(0.045, 0.88, 0.045), OAK[1], { p: [0, wheel, step + 0.6], r: [0, 0, i * Math.PI / 4] })));

  // Guns in two rows down each side.
  for (const s of [-1, 1]) for (const [y, from, inset] of [[-0.9, 0.9, 0], [-1.72, 1.65, 0.06]]) for (let z = -d / 2 + from; z <= d / 2 - 0.6; z += 1.5) {
    const x = s * (w / 2 - inset);
    parts.push(part(box(0.1, 0.48, 0.52), DARK, { p: [x, y, z] }), part(box(0.12, 0.36, 0.4), 0x1d1418, { p: [x, y, z] }),
      part(tube(0.1, 0.12, 0.4, 10), IRON[1], { p: [x + s * 0.16, y - 0.02, z], r: SIDE }), part(box(0.34, 0.07, 0.5), RED, { p: [x + s * 0.17, y + 0.3, z], r: [0, 0, -s * 0.35] }));
  }

  // Rails that follow her curves, through points as [x, z].
  const fence = (points, y) => points.slice(1).forEach(([x, z], i) => {
    const [a, b] = points[i];
    const long = Math.hypot(x - a, z - b);
    if (long < 0.05) return;
    const turn = Math.atan2(-(z - b), x - a);
    for (const [h, up, deep, color] of [[0.26, 0.13, 0.12, OAK[0]], [0.08, 0.5, 0.24, DARK]]) parts.push(part(box(long + 0.06, h, deep), color, { p: [(x + a) / 2, y + up, (z + b) / 2], r: [0, turn, 0] }));
    parts.push(part(box(0.1, 0.46, 0.12), OAK[2], { p: [x, y + 0.25, z], r: [0, turn, 0] }));
  });
  const nose = new THREE.Shape();
  nose.moveTo(-w / 2 + 0.08, d / 2); nose.quadraticCurveTo(-w / 2 + 0.08, d / 2 + bow * 0.55, 0, d / 2 + bow - 0.2); nose.quadraticCurveTo(w / 2 - 0.08, d / 2 + bow * 0.55, w / 2 - 0.08, d / 2);
  fence(nose.getPoints(9).map((p) => [p.x, -p.y]), 0);
  const side = (s, from, to) => [0, 1, 2, 3].map((i) => { const u = from + (to - from) * i / 3; return [s * (half(u) - 0.08), d / 2 + aft * u]; });
  for (const s of [-1, 1]) {
    fence(side(s, 0, q), 0);
    fence(side(s, q, 0.985), QUARTER);
    fence([[s * (half(q) - 0.08), step + 0.06], [s * 0.75, step + 0.06]], QUARTER);
  }
  fence([[-transom + 0.08, end - 0.07], [0, end - 0.07], [transom - 0.08, end - 0.07]], QUARTER);

  parts.push(
    part(tube(0.07, 0.14, 3, 9), DARK, { p: [0, 0.8, -d / 2 - bow - 0.8], r: [-1.12, 0, 0] }),               // bowsprit
    part(ball(0.28, 2), 0xf0e4c4, { p: [0, -0.2, -d / 2 - bow - 0.06] }), part(box(0.26, 0.17, 0.22), 0xf0e4c4, { p: [0, -0.46, -d / 2 - bow - 0.08] }),
  );
  const make = model(parts, 0.028)();
  group.add(make);
  own(...make.children.map((c) => c.geometry));

  // Her decks.
  const map = planks(12, 6);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1 / 12, 1 / 6);
  const mat = new THREE.MeshLambertMaterial({ map });
  own(mat, map);
  for (const [shape, y] of [[outline(0.02), -0.008], [outline(0.02, q), QUARTER + 0.012]]) {
    const deck = new THREE.Mesh(new THREE.ShapeGeometry(shape, 9).rotateX(-Math.PI / 2), mat);
    deck.position.y = y;
    deck.receiveShadow = true;
    group.add(deck);
    own(deck.geometry);
  }
  // Foam where she sits in the water.
  const foam = new THREE.Mesh(new THREE.ShapeGeometry(outline(-0.25), 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe6f7f5, transparent: true, opacity: 0.55, depthWrite: false }));
  foam.position.y = SEA + 0.03;
  group.add(foam);
  own(foam.geometry, foam.material);
  return group;
}

let flagMap = null;
function skullFlag() {
  if (!flagMap) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 160;
    const g = c.getContext('2d');
    g.fillStyle = '#1d1820'; g.fillRect(0, 0, 256, 160);
    g.strokeStyle = g.fillStyle = '#f4ead2';
    g.lineWidth = 15; g.lineCap = 'round';
    g.beginPath(); g.moveTo(78, 116); g.lineTo(178, 62); g.moveTo(178, 116); g.lineTo(78, 62); g.stroke();
    for (const [x, y] of [[74, 110], [80, 124], [182, 110], [176, 124], [74, 68], [80, 54], [182, 68], [176, 54]]) { g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill(); }
    g.beginPath(); g.arc(128, 70, 37, 0, 7); g.fill(); g.fillRect(108, 90, 40, 32);
    g.fillStyle = '#1d1820';
    for (const x of [113, 143]) { g.beginPath(); g.arc(x, 73, 10, 0, 7); g.fill(); }
    g.beginPath(); g.moveTo(128, 82); g.lineTo(121, 95); g.lineTo(135, 95); g.fill();
    for (const x of [117, 126, 135]) g.fillRect(x, 108, 4, 14);
    flagMap = new THREE.CanvasTexture(c);
    flagMap.colorSpace = THREE.SRGBColorSpace;
  }
  return new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.06, 12, 1).translate(0.85, 0, 0), new THREE.MeshLambertMaterial({ map: flagMap, side: THREE.DoubleSide }));
}

// A tall mast under full sail, its yards along x.
const fullSail = model([
  part(tube(0.12, 0.19, 6, 10), OAK[2], { p: [0, 3, 0] }),
  ...[[1.15, 4.4], [3.1, 3.9], [4.75, 2.9]].map(([y, w]) => part(tube(0.07, 0.07, w, 8), DARK, { p: [0, y, 0.12], r: SIDE })),
  ...[[1.25, 1.8, 4.1], [3.2, 1.5, 3.4]].flatMap(([y, tall, w]) => Array.from({ length: 6 }, (_, i) => {
    const t = (i + 0.5) / 6;
    const lean = Math.atan((0.42 * Math.PI / tall) * Math.cos(t * Math.PI));        // bellying in the wind
    const g = part(box(w - Math.sin(t * Math.PI) * 0.2, tall / 6 / Math.cos(lean) + 0.03, 0.07), i % 2 ? SAIL : RED, { p: [0, y + t * tall, 0.16 + Math.sin(t * Math.PI) * 0.42], r: [lean, 0, 0] });
    g.userData.ink = 0.012;
    return g;
  })),
  part(tube(0.4, 0.28, 0.34, 10), OAK[0], { p: [0, 5.2, 0] }), part(ball(0.12), GOLD, { p: [0, 6.05, 0] }),
], 0.026);

// ---- the sea ----
let waves = null;
function seaMap() {
  if (waves) return waves;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#3f9dbb'; g.fillRect(0, 0, 512, 512);
  let n = 77;
  const rnd = () => (n = (n * 48271) % 2147483647) / 2147483647;
  g.lineCap = 'round';
  for (let i = 0; i < 74; i++) {
    const [x, y, w] = [rnd() * 512, rnd() * 512, 16 + rnd() * 26];
    g.strokeStyle = i % 3 === 0 ? 'rgba(196,236,240,.75)' : i % 3 === 1 ? 'rgba(96,184,206,.8)' : 'rgba(38,122,156,.7)';
    g.lineWidth = i % 3 ? 7 : 4;
    for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) {
      g.beginPath(); g.moveTo(x + dx - w, y + dy); g.quadraticCurveTo(x + dx - w / 2, y + dy - 11, x + dx, y + dy); g.quadraticCurveTo(x + dx + w / 2, y + dy - 11, x + dx + w, y + dy); g.stroke();
    }
  }
  waves = new THREE.CanvasTexture(c);
  waves.colorSpace = THREE.SRGBColorSpace;
  waves.wrapS = waves.wrapT = THREE.RepeatWrapping;
  waves.repeat.setScalar(12);
  waves.anisotropy = 8;
  return waves;
}
const rock = model([
  part(new THREE.DodecahedronGeometry(0.8), 0x8d8a9c, { p: [0, 0.15, 0], s: [1.1, 1, 0.9] }), part(new THREE.DodecahedronGeometry(0.5), 0xa29eb5, { p: [0.75, 0, 0.3] }),
  part(tube(1.35, 1.4, 0.05, 16), 0xe6f7f5, { p: [0.2, 0.02, 0.05] }),
]);
const islet = model([
  part(tube(2.35, 2.4, 0.06, 20), 0xe6f7f5, { p: [0, 0.02, 0] }), part(ball(2, 2), 0xe8cf94, { p: [0, 0, 0], s: [1, 0.24, 1] }), part(ball(1.2, 2), 0x5b9440, { p: [-0.2, 0.25, -0.2], s: [1, 0.3, 1] }),
  part(box(0.62, 0.32, 0.42), OAK[1], { p: [0.9, 0.52, 0.75], r: [0, 0.4, 0] }), part(tube(0.21, 0.21, 0.63, 12), RED, { p: [0.9, 0.68, 0.75], r: [0, 0.4, Math.PI / 2] }), part(box(0.12, 0.16, 0.06), GOLD, { p: [0.99, 0.62, 0.96], r: [0, 0.4, 0] }),
]);
const fin = model([part(cone(0.3, 0.62, 3), 0x5d6b7d, { p: [0, 0.2, 0], s: [0.35, 1, 1], r: [0.35, 0, 0] })], 0.024);
const flotsam = model([part(box(0.6, 0.5, 0.6), OAK[2], { p: [0, 0.08, 0], r: [0.3, 0.4, 0.2] }), part(box(0.66, 0.1, 0.66), OAK[1], { p: [0, 0.1, 0], r: [0.3, 0.4, 0.2] })]);

// Everything but the deck of the arena: rails, hull, sea and what floats in it.
export function buildShip(stage, world, rnd) {
  const { ex, ez, mid, lanes } = stage;
  const own = (...things) => stage.own.push(...things);
  const add = (m, x, z, turn = 0, y = 0) => { m.position.set(x, y, mid + z); m.rotation.y = turn; stage.field.add(m); return m; };
  const mine = (m) => { own(...m.children.map((c) => c.geometry)); return m; };
  stage.afloat = [];

  const map = seaMap();
  const sea = add(new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map })), 0, 0, 0, SEA);
  sea.receiveShadow = true;
  own(sea.geometry, sea.material);

  // She lies across the way to the gate, so the next ship comes alongside.
  const flat = world.gate?.side !== 'left';
  const [w, d] = flat ? [2 * ez + 0.26, 2 * ex + 0.26] : [2 * ex + 0.26, 2 * ez + 0.26];
  add(hull(w, d, own), 0, 0, flat ? Math.PI / 2 : 0);
  const [bow, aft] = [BOW(w), AFT(w)];
  const door = (g, side) => (g?.side !== side ? null : side === 'right' ? stage.x(g.at) : mid - stage.x(g.at));
  // Rails down her two sides; the bow and stern have their own.
  for (const s of [-1, 1]) {
    const g = s < 0 ? world.gate : world.entry;
    if (flat) add(mine(rail(2 * ex, door(g, 'right'))()), 0, s * ez);
    else add(mine(rail(2 * ez, door(g, 'left'))()), s * ex, 0, Math.PI / 2);
  }
  // A coaming at each end of the main deck, then the foremast and the colours.
  const coaming = model([part(box(w - 0.2, 0.09, 0.14), DARK, { p: [0, 0.03, 0] })], 0.02);
  const local = (x, z) => (flat ? [z, -x] : [x, z]);
  for (const s of [-1, 1]) add(mine(coaming()), ...local(0, s * (d / 2 - 0.02)), flat ? Math.PI / 2 : 0);
  add(fullSail(), ...local(0, -d / 2 - bow * 0.42), flat ? -Math.PI / 2 : Math.PI);
  stage.flag = skullFlag();
  own(stage.flag.geometry, stage.flag.material);
  add(stage.flag, ...local(0.1, -d / 2 - bow * 0.42), 0.5, 6.1 - 0.45);

  // What floats nearby, clear of both ships.
  const taken = [];
  const berth = (x, z, wide, long) => {
    const [ahead, astern] = [long / 2 + BOW(wide) + 2.6, long / 2 + AFT(wide) + 0.6];
    const [c, half] = [(astern - ahead) / 2, (ahead + astern) / 2];
    taken.push(flat ? [x + c, z, half, wide / 2 + 0.6] : [x, z + c, wide / 2 + 0.6, half]);
  };
  berth(0, 0, w, d);
  for (const [c, along, out] of lanes) {
    const a = out * ((along ? ex : ez) + NEXT.gap + NEXT.wide / 2);
    berth(...(along ? [a, c] : [c, a]), NEXT.wide, NEXT.long);
  }
  const palms = obstacleModels('tree', 'jungle');
  const float = (make, r, count, bob) => {
    for (let tries = 0, n = 0; tries < 160 && n < count; tries++) {
      const [x, z] = [(rnd() - 0.5) * 34, (rnd() - 0.5) * 34];
      if (taken.some(([a, b, p, q]) => Math.abs(x - a) < p + r && Math.abs(z - b) < q + r)) continue;
      taken.push([x, z, r + 0.6, r + 0.6]);
      const m = add(make(), x, z, rnd() * 6, SEA);
      if (bob) stage.afloat.push({ m, x, z: mid + z, t: rnd() * 9, circles: make === fin });
      n++;
    }
  };
  float(() => {
    const g = islet();
    for (const [x, z, i] of [[-0.5, -0.4, 0], [0.4, -0.7, 1]]) { const p = palms[i](); p.position.set(x, 0.45, z); p.scale.setScalar(1.35); g.add(p); }
    return g;
  }, 2.2, 3, false);
  float(rock, 1.2, 7, false);
  float(fin, 1.3, 4, true);
  float(flotsam, 0.5, 6, true);
}

// The plank from a doorway at 0 out along z, and the ship it leads to, which
// lies alongside and points the same way.
export function nextShip(out, side, own) {
  const group = new THREE.Group();
  const { gap, long, wide } = NEXT;
  const ahead = side === 'right' ? -1 : 1;                    // which way along x her bow points
  const plank = model([
    ...Array.from({ length: 9 }, (_, i) => part(box(1.24, 0.09, 0.32), OAK[i % 3], { p: [0, -0.045, (i + 0.35) * 0.345 - 0.1], r: [0, Math.sin(i * 7) * 0.05, 0] })),
    ...[-0.45, 0.45].map((x) => part(box(0.1, 0.1, gap + 0.4), DARK, { p: [x, -0.12, gap / 2] })),
  ], 0.022)();
  own(...plank.children.map((c) => c.geometry));
  if (out < 0) plank.rotation.y = Math.PI;
  const at = out * (gap + wide / 2);
  const body = hull(wide, long, own);
  body.rotation.y = -ahead * Math.PI / 2;
  body.position.set(0, 0, at);
  group.add(plank, body);
  for (const [z, way] of [[gap + 0.08, 0], [gap + wide - 0.08, null]]) {
    const r = rail(long, way)();
    r.position.set(0, 0, z * out);
    own(...r.children.map((c) => c.geometry));
    group.add(r);
  }
  const set = (make, x, z, turn = 0) => { const m = make(); m.position.set(x, 0, at + z); m.rotation.y = turn; group.add(m); };
  for (const x of [-4, 4]) set(cannon, x, 1.7, 0);
  set(coil, 3, -1.2); set(obstacleModels('crate', 'meadow')[0], -3, -1.5, 0.3); set(catchOfTheDay, 4.8, -0.6);
  // Under sail only beyond the arena; in front it would hide the fight.
  if (out < 0) set(fullSail, ahead * 3.4, 0, ahead * Math.PI / 2);
  else for (const x of [-3, 3]) set(mast, x, 0.3, Math.PI / 2);
  return group;
}

// Rolls the waves, flies the flag and moves whatever is adrift.
export function sail(stage, time) {
  if (stage.terrain !== 'ship') return;
  seaMap().offset.set(time * 0.012, Math.sin(time * 0.35) * 0.02 - time * 0.006);
  const p = stage.flag.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 4 - time * 6) * 0.11 * p.getX(i));
  p.needsUpdate = true;
  for (const { m, x, z, t, circles } of stage.afloat) {
    const a = time * 0.55 + t;
    if (circles) { m.position.set(x + Math.cos(a) * 1.1, SEA - 0.03 + Math.sin(time * 1.3 + t) * 0.05, z + Math.sin(a) * 1.1); m.rotation.y = -a; }
    else { m.position.y = SEA + Math.sin(time * 1.5 + t) * 0.07; m.rotation.z = Math.sin(time * 1.1 + t) * 0.12; }
  }
}
