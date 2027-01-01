// Pipes, in three looks for each terrain. Both ends of a pair look alike, and pairs in the same
// arena differ, so it is plain which goes with which. An elbow coming up out of the floor,
// its mouth toward +x.
import * as THREE from 'three';
import { part, model } from './toon.js';

const ball = (r, d = 2) => new THREE.IcosahedronGeometry(r, d);
const tube = (a, b, h, n = 18) => new THREE.CylinderGeometry(a, b, h, n);
const hoop = (r, t, n = 22) => new THREE.TorusGeometry(r, t, 6, n);
const LYING = [0, 0, Math.PI / 2];
const FLAT = [Math.PI / 2, 0, 0];
const ACROSS = [0, Math.PI / 2, 0];

// body, rim, foot and hole are colors, and the rest are extras, each in a color of its own.
// sides: how many it has, if it isn't round.
const STYLES = {
  log: { body: 0xa9774a, rim: 0xe8c48e, foot: 0x6f9f45, hole: 0x3b2416, twig: 0x77b84c, grain: 0x85592f },
  birch: { body: 0xf0ead8, rim: 0xd9b98a, foot: 0x6f9f45, hole: 0x3b2c20, grain: 0x5a5148 },
  clay: { body: 0xd9814f, rim: 0xeda06c, foot: 0xb8663a, hole: 0x3d1d12, bands: 0xf2c48d },
  ice: { body: 0x9fdcf2, rim: 0xe2f8ff, foot: 0x74bde0, hole: 0x1e4a69, icicles: 0xe2f8ff, sides: 8 },
  frosted: { body: 0x6f8fb5, rim: 0xa9c4e0, foot: 0x58769b, hole: 0x1a2738, snow: 0xffffff, bolts: 0xdbe8f5 },
  pine: { body: 0x8f6444, rim: 0xe3bd8b, foot: 0x6b4a33, hole: 0x2e1c12, snow: 0xffffff, grain: 0x6b4a33 },
  bone: { body: 0xece3cd, rim: 0xfbf5e4, foot: 0xcabf9f, hole: 0x2c2333, teeth: 0xfffdf3, bands: 0xcabf9f },
  crypt: { body: 0x9a97b0, rim: 0xbdbad0, foot: 0x77748f, hole: 0x221d30, sides: 8, bands: 0x77748f },
  wrought: { body: 0x5b5870, rim: 0x8c86a8, foot: 0x464358, hole: 0x15121f, bolts: 0xb9a3e6 },
  bamboo: { body: 0xa8c64f, rim: 0xd9e48a, foot: 0x7d9a38, hole: 0x2c3814, bands: 0x7d9a38, twig: 0x5fb04a },
  serpent: { body: 0x3fae8c, rim: 0x6ad6b0, foot: 0xb9ab84, hole: 0x0f3028, teeth: 0xfff6dd, eyes: 0xffcf4a },
  temple: { body: 0xcbb98b, rim: 0xe4d6aa, foot: 0xa99868, hole: 0x332b18, sides: 8, bands: 0x4fae78 },
  drain: { body: 0xb4b2bd, rim: 0xd5d3dd, foot: 0x918f9d, hole: 0x23222b, sides: 8 },
  lead: { body: 0x7f8aa3, rim: 0xa7b1c8, foot: 0x646e86, hole: 0x1a1e29, bolts: 0xd9a944 },
  lion: { body: 0xe0ae4a, rim: 0xf6d27c, foot: 0xb4b2bd, hole: 0x3a2710, teeth: 0xfff6dd, eyes: 0xc0392f },
  copper: { body: 0xd58652, rim: 0xf2ac78, foot: 0xa9623a, hole: 0x35180d, bands: 0xf6d27c },
  stove: { body: 0x62637a, rim: 0xd9a944, foot: 0x4c4d61, hole: 0x191a23, bands: 0xd9a944 },
  oak: { body: 0xb98049, rim: 0xe3b67c, foot: 0x86562c, hole: 0x332012, grain: 0x94632f },
  vent: { body: 0xe9dcc0, rim: 0xd8503f, foot: 0xb7a98a, hole: 0x8c2a22 },
  brine: { body: 0x3f9aa6, rim: 0x77cdd2, foot: 0x2e7580, hole: 0x0e2b30, bolts: 0xf0c766 },
  bilge: { body: 0xd9a944, rim: 0xf6d27c, foot: 0xa97c2a, hole: 0x33240c, bolts: 0xfff0c4 },
  sewer: { body: 0x8b8fa0, rim: 0xb2b6c6, foot: 0x6d7182, hole: 0x1b1d26, sides: 8, twig: 0x62b356 },
  gargoyle: { body: 0x77809a, rim: 0x9aa4bf, foot: 0x5d667e, hole: 0x1a1d29, teeth: 0xf2ecd8, eyes: 0xff7a3c },
  rune: { body: 0x6d5f92, rim: 0x9c8cc8, foot: 0x544874, hole: 0x1c1530, bands: 0x6fe3d2 },
  brass: { body: 0xe0a63e, rim: 0xffd374, foot: 0xa8752a, hole: 0x33230a, bolts: 0xfff0c4 },
  steel: { body: 0x9aa4b8, rim: 0xc9d2e2, foot: 0x6f788c, hole: 0x1c202a, bolts: 0xe6ebf5, bands: 0x6f788c },
  boiler: { body: 0xd58652, rim: 0x9aa4b8, foot: 0x6f788c, hole: 0x2f170c, bands: 0x9aa4b8 },
  straw: { body: 0xfdfdfd, rim: 0xff6b7d, foot: 0xff6b7d, hole: 0x7d2733, bands: 0xff6b7d },
  tubing: { body: 0xcfa877, rim: 0xe7c89c, foot: 0xa98353, hole: 0x40301c, bands: 0xb98f5c },
  plastic: { body: 0x4aa3e8, rim: 0xffd23e, foot: 0xe8503f, hole: 0x123250 },
};
export const LOOKS = {
  meadow: ['log', 'clay', 'birch'],
  castle: ['drain', 'lion', 'lead'],
  winter: ['ice', 'pine', 'frosted'],
  graveyard: ['bone', 'wrought', 'crypt'],
  jungle: ['bamboo', 'serpent', 'temple'],
  tavern: ['copper', 'stove', 'oak'],
  ship: ['vent', 'bilge', 'brine'],
  dungeon: ['gargoyle', 'sewer', 'rune'],
  factory: ['brass', 'steel', 'boiler'],
  tabletop: ['straw', 'plastic', 'tubing'],
};

function build({ body, rim, foot, hole, sides = 18, bands, bolts, grain, twig, icicles, snow, teeth, eyes }) {
  const around = (n, r, make) => Array.from({ length: n }, (_, i) => make(Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r, i));
  const parts = [
    part(tube(0.42, 0.42, 0.14, sides), foot, { p: [-0.1, 0.07, 0] }), part(tube(0.3, 0.3, 0.4, sides), body, { p: [-0.1, 0.26, 0] }), part(ball(0.31), body, { p: [-0.1, 0.46, 0] }),
    part(tube(0.3, 0.3, 0.42, sides), body, { p: [0.12, 0.42, 0], r: LYING }), part(tube(0.39, 0.39, 0.16, sides), rim, { p: [0.38, 0.42, 0], r: LYING }),
    part(tube(0.28, 0.28, 0.17, 18), hole, { p: [0.382, 0.42, 0], r: LYING }),
  ];
  if (bands) parts.push(part(hoop(0.305, 0.035), bands, { p: [0.19, 0.42, 0], r: ACROSS }), part(hoop(0.305, 0.035), bands, { p: [0.04, 0.42, 0], r: ACROSS }), part(hoop(0.305, 0.035), bands, { p: [-0.1, 0.24, 0], r: FLAT }));
  if (bolts) parts.push(...around(8, 0.335, (a, b) => part(ball(0.035, 1), bolts, { p: [0.465, 0.42 + a, b] })), ...around(8, 0.36, (a, b) => part(ball(0.035, 1), bolts, { p: [-0.1 + a, 0.15, b] })));
  // Short dark marks, as in bark.
  if (grain) parts.push(...[[0.02, 0.7, 0.08], [0.17, 0.66, -0.17], [0.1, 0.5, 0.29], [-0.1, 0.24, 0.3], [0, 0.16, 0.28], [-0.2, 0.3, -0.28]].map(([x, y, z]) => part(ball(0.045, 1), grain, { p: [x, y, z], s: [1.7, 0.5, 0.8] })));
  if (twig) parts.push(part(ball(0.09, 1), twig, { p: [-0.18, 0.78, 0.06], s: [1.5, 0.6, 0.9], r: [0, 0.5, 0.4] }), part(ball(0.08, 1), twig, { p: [-0.02, 0.77, -0.08], s: [1.4, 0.6, 0.9], r: [0, -0.6, -0.3] }), part(ball(0.08, 1), twig, { p: [-0.34, 0.16, 0.24], s: [1.3, 0.7, 1] }));
  if (icicles) parts.push(...[-0.22, -0.08, 0.07, 0.2].map((z, i) => part(new THREE.ConeGeometry(0.045, 0.16 + (i % 2) * 0.08, 6), icicles, { p: [0.42, 0.09 + (i % 2 ? 0 : 0.03) + Math.abs(z) * 0.35, z], r: [Math.PI, 0, 0] })));
  if (snow) parts.push(part(ball(0.27, 2), snow, { p: [-0.1, 0.72, 0], s: [1, 0.34, 0.95] }), part(ball(0.2, 2), snow, { p: [0.3, 0.79, 0], s: [0.9, 0.3, 1.1] }));
  // A mouth that looks like one.
  if (teeth) parts.push(...[-0.15, -0.05, 0.05, 0.15].map((z) => part(new THREE.ConeGeometry(0.045, 0.13, 5), teeth, { p: [0.47, 0.64 - Math.abs(z) * 0.35, z], r: [Math.PI, 0, 0] })), ...[-0.1, 0.1].map((z) => part(new THREE.ConeGeometry(0.045, 0.12, 5), teeth, { p: [0.47, 0.22, z] })));
  if (eyes) parts.push(...[-0.17, 0.17].flatMap((z) => [part(ball(0.085, 2), eyes, { p: [0.33, 0.8, z] }), part(ball(0.04, 1), 0x1c1424, { p: [0.4, 0.82, z] })]));
  return model(parts, 0.026);
}
const made = {};
// n: which pair it is, on whatever terrain.
export function pipe(terrain, n = 0) {
  const looks = LOOKS[terrain] || LOOKS.meadow;
  const name = looks[n % looks.length];
  return (made[name] ||= build(STYLES[name]));
}
// Each pair in an arena has a look of its own, and arenas start from different ones.
export function pipeOf(world, g) {
  const pipes = world.gadgets.list.filter((o) => o.type === 'pipe');
  return pipe(world.terrain, Math.floor(pipes.indexOf(g) / 2) + pipes[0].x + pipes[0].y);
}
