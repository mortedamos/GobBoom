// The gate in each arena's far wall: whole until the goblin blows it open, with
// the wreck of the last one standing where it came in.
import * as THREE from 'three';
import { part, model } from './toon.js';
import { groundTexture, LOOKS } from './ground.js';
import { makeParapet } from './models.js';
import { nextShip } from './ship.js';
import { DROP } from './stage.js';
import { NEXT, nextRoom } from './tavern.js';
import { low as dungeonWall, crypt } from './dungeon.js';
import { low as factoryWall, machinery } from './factory.js';
import { makeHem, pieces } from './tabletop.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ball = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
const cone = (r, h, n = 4) => new THREE.ConeGeometry(r, h, n);
const FLAT = [Math.PI / 2, 0, 0];

// post, trim, cap: the stonework or timber. wood: the doors. bars: iron ones.
const STYLES = {
  meadow: { post: [0x6e5138, 0x7d5d40], trim: 0x8f6c47, wood: [0x9a7046, 0x87603b], band: 0x4a4957 },
  winter: { post: [0x5d4838, 0x6b5442], trim: 0x7d6450, wood: [0x86684c, 0x755941], band: 0x4a5468, snow: true },
  graveyard: { post: [0x77747f, 0x85828d], trim: 0x9a97a2, bars: 0x34333f, band: 0x4a4957, stone: true },
  castle: { post: [0xb3afc4, 0xa29eb5], trim: 0xcfccdb, wood: [0x7a5638, 0x6b4a30], band: 0x4b4a5c, stone: true },
  tavern: { post: [0x54301f, 0x6b3f28], trim: 0x7a4426, wood: [0xa8683a, 0x96592f], band: 0x4a4957 },
  ship: { post: [0x4a2d22, 0x5d3a2a], trim: 0xe0a93c, wood: [0x9c6a40, 0x8a5a34], band: 0x3a3b47 },
  dungeon: { post: [0x8580a0, 0x958fb0], trim: 0xaaa4c4, wood: [0x7a5236, 0x6b4530], band: 0x45434f, stone: true },
  factory: { post: [0x7b8296, 0x8c93a6], trim: 0xe0a63e, wood: [0xc8703c, 0xb5622f], band: 0xe0a63e },
  tabletop: { post: [0xb9bccb, 0xa9adbe], trim: 0xc8cbd8, wood: [0x9a7046, 0x87603b], band: 0x4a4957, stone: true },
  jungle: { post: [0x9a9c80, 0xa6a78a], trim: 0xbdbb9c, wood: [0x5f9c86, 0x4b8070], band: 0xe0a93c, stone: true, moss: true },
};
const TALL = 1.5;
const LEAF = 0.5;                      // width of each door

const pillar = (st, x, tall) => (st.stone
  ? Array.from({ length: Math.round(tall / 0.25) }, (_, i) => part(box(0.32 - (i % 2) * 0.03, 0.235, 0.36 - (i % 2) * 0.03), st.post[i % 2], { p: [x, 0.125 + i * 0.25, 0] }))
  : [part(new THREE.CylinderGeometry(0.12, 0.14, tall, 9), st.post[0], { p: [x, tall / 2, 0] })]);

const snow = (x, y, w) => part(ball(0.2, 2), 0xffffff, { p: [x, y, 0], s: [w, 0.4, 1] });

function build(st) {
  const posts = [-0.66, 0.66].flatMap((x) => [
    ...pillar(st, x, TALL),
    part(box(0.42, 0.1, 0.44), st.trim, { p: [x, TALL + 0.04, 0] }),
    ...(st.bars ? [part(cone(0.14, 0.3), st.trim, { p: [x, TALL + 0.24, 0] })] : []),
    ...(st.snow ? [snow(x, TALL + 0.12, 0.9)] : []),
    ...(st.moss ? [part(ball(0.16, 2), 0x5f8a3a, { p: [x, TALL + 0.1, 0.04], s: [1.2, 0.4, 1] })] : []),
  ]);
  const beam = [
    part(box(1.72, 0.2, 0.26), st.trim, { p: [0, TALL + 0.18, 0] }),
    // A skull and crossed bones, so nobody mistakes the way out.
    part(ball(0.13, 2), 0xf0e4c4, { p: [0, TALL + 0.24, 0.16] }), part(box(0.13, 0.09, 0.1), 0xf0e4c4, { p: [0, TALL + 0.12, 0.18] }),
    ...[-0.05, 0.05].map((x) => part(ball(0.035), 0x2a2430, { p: [x, TALL + 0.25, 0.28] })),
    ...(st.snow ? [snow(-0.45, TALL + 0.3, 1.8), snow(0.42, TALL + 0.3, 1.5)] : []),
  ];
  const leaf = (s) => {
    const at = (x) => s * (LEAF - x);                     // measured in from the hinge
    if (st.bars) {
      return [
        ...[0.05, 0.17, 0.29, 0.41].flatMap((x, i) => [part(box(0.045, 1.05 + i * 0.06, 0.045), st.bars, { p: [at(x), 0.55 + i * 0.03, 0] }), part(cone(0.05, 0.12), st.bars, { p: [at(x), 1.13 + i * 0.06, 0] })]),
        part(box(0.48, 0.06, 0.05), st.band, { p: [at(0.25), 0.3, 0] }), part(box(0.48, 0.06, 0.05), st.band, { p: [at(0.25), 0.9, 0] }),
      ];
    }
    return [
      ...[0.085, 0.25, 0.415].map((x, i) => part(box(0.155, TALL - 0.14, 0.09), st.wood[i % 2], { p: [at(x), TALL / 2, 0] })),
      ...[0.32, 1.12].map((y) => part(box(0.46, 0.09, 0.05), st.band, { p: [at(0.23), y, 0.06] })),
      part(new THREE.TorusGeometry(0.06, 0.018, 6, 12), st.band, { p: [at(0.4), 0.72, 0.075] }),
    ];
  };
  const stubs = [[-0.66, 0.62], [0.66, 0.4]].flatMap(([x, tall]) => pillar(st, x, tall)).concat(
    [[-0.95, 0.24], [0.98, 0.3], [0.42, -0.42]].map(([x, z], i) => part(st.stone ? box(0.24, 0.17, 0.2) : box(0.4, 0.09, 0.13), st.post[i % 2], { p: [x, 0.07, z], r: [0, i * 1.3 + 0.4, 0] })),
  );
  return { posts: model(posts, 0.025), beam: model(beam, 0.022), left: model(leaf(-1), 0.018), right: model(leaf(1), 0.018), stubs: model(stubs, 0.025) };
}
const built = {};
const styleOf = (terrain) => (built[terrain] ||= build(STYLES[terrain]));

// A worn track with ragged edges.
let trail = null;
function trailMap() {
  if (trail) return trail;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  for (let y = 0; y < 512; y += 4) {
    const wobble = Math.sin(y * 0.05) * 4 + Math.sin(y * 0.13 + 1) * 3;
    g.fillRect(9 + wobble, y, 46 - Math.sin(y * 0.08) * 4, 4);
  }
  g.fillStyle = 'rgba(0,0,0,.13)';
  for (let i = 0; i < 60; i++) g.fillRect(12 + ((i * 37) % 36), (i * 83) % 512, 5 + (i % 4) * 2, 3);
  trail = new THREE.CanvasTexture(c);
  trail.colorSpace = THREE.SRGBColorSpace;
  return trail;
}
// The castle's brickwork on a face w by h tiles.
let bricks = null;
function brickwork(w, h, color) {
  let n = 7;
  bricks ||= groundTexture(LOOKS.castle, 6, 6, () => (n = (n * 48271) % 2147483647) / 2147483647, false);
  const map = bricks.clone();
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(w / 6, h / 6);
  return new THREE.MeshLambertMaterial({ map, color });
}
// A planked passage from one of the tavern's rooms to the next.
function passage(long, out, own) {
  const group = nextRoom(out, own);
  let n = 5;
  for (const [w, d, z] of [[2, long + 0.4, long / 2], [NEXT.wide, NEXT.deep, long + 0.05 + NEXT.deep / 2]]) {
    const map = groundTexture(LOOKS.tavern, w, d, () => (n = (n * 48271) % 2147483647) / 2147483647, false);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map }));
    floor.position.set(0, w === 2 ? -0.012 : -0.014, z * out);
    floor.receiveShadow = true;
    group.add(floor);
    own(floor.geometry, floor.material, map);
  }
  const rail = model([part(box(0.18, 0.36, long), 0x9a5c35, { p: [0, 0.17, 0] }), part(box(0.28, 0.09, long), 0x54301f, { p: [0, 0.38, 0] })], 0.024);
  for (const x of [-1.05, 1.05]) { const r = rail(); r.position.set(x, 0, (long / 2 + 0.1) * out); group.add(r); own(...r.children.map((c) => c.geometry)); }
  return group;
}
// More of the same through the doorway: a passage and the chamber at the end of it.
const ROOMS = {
  dungeon: { wall: dungeonWall, piece: crypt }, factory: { wall: factoryWall, piece: machinery },
  tabletop: { wall: (long) => () => { const g = new THREE.Group(); for (let i = 0; i < Math.round(long); i++) { const m = makeHem(); m.position.x = i - long / 2; g.add(m); } return g; }, piece: pieces },
};
function chamber(terrain, out, own) {
  const { wall, piece } = ROOMS[terrain];
  const [hall, wide, deep] = [3, 6, 6];
  const group = new THREE.Group();
  let n = 5;
  const roll = () => (n = (n * 48271) % 2147483647) / 2147483647;
  for (const [w, d, z, y] of [[2, hall + 0.4, hall / 2, -0.012], [wide, deep, hall + deep / 2, -0.014]]) {
    const map = groundTexture(LOOKS[terrain], w, Math.round(d), roll, false);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map }));
    floor.position.set(0, y, z * out);
    floor.receiveShadow = true;
    group.add(floor);
    own(floor.geometry, floor.material, map);
  }
  const add = (make, x, z, turn = 0) => { const m = make(); m.position.set(x, 0, z * out); m.rotation.y = turn; group.add(m); };
  for (const x of [-1.05, 1.05]) add(wall(hall, null), x, hall / 2 + 0.1, Math.PI / 2);
  if (terrain !== 'tabletop') add(wall(wide, 0), 0, hall + 0.05);
  add(wall(wide, null), 0, hall + deep);
  for (const x of [-wide / 2, wide / 2]) add(wall(deep, null), x, hall + deep / 2, Math.PI / 2);
  const none = { obstacleAt: () => null };
  [['tree', -2, 1.4], ['crate', 1.9, 1.6], ['wall', 2, 4.4], ['wall', 1, 4.4], ['crate', -1.8, 4.2]].forEach(([type, x, z], id) => { const p = piece({ id, type, x: id, y: 0 }, none); add(p.make, x, hall + z, p.turn); });
  return group;
}
const WALL = { wide: 2.6, long: 9, tower: 6 };       // from this tower to the next, in tiles
const TRAIL = { meadow: 0xa8855a, winter: 0xb4c0d2, graveyard: 0x7d6a58, jungle: 0x8d8258 };
const LONG = 24;

export class Gate {
  constructor(stage) {
    this.stage = stage;
    this.flying = [];
    this.leaves = [];
  }

  // Everything is put in the stage's field, so it goes when the field does.
  build(world) {
    this.flying = [];
    this.leaves = [];
    const { stage } = this;
    const kit = styleOf(world.terrain);
    const stand = (thing, { side, at }, near) => {
      const [ex, ez] = [stage.ex, stage.ez].map((v) => v * (near ? 1 : -1));
      thing.position.set(side === 'right' ? stage.x(at) : ex, 0, side === 'right' ? stage.mid + ez : stage.x(at));
      if (side === 'left') thing.rotation.y = Math.PI / 2;
      stage.field.add(thing);
      return thing;
    };
    for (const [door, near] of [[world.gate, false], [world.entry, true]]) {
      if (!door) continue;
      stand(this.way(world.terrain, near, door.side), door, near);
      if (near) { stand(kit.stubs(), door, near); continue; }
      const root = stand(new THREE.Group(), door, near);
      root.add(kit.posts());
      this.leaves = [kit.beam(), kit.left(), kit.right()];
      root.add(...this.leaves);
      this.root = root;
    }
  }

  // What lies outside: a track, or for a castle the wall to its next tower.
  way(terrain, near, side) {
    const out = near ? 1 : -1;
    const group = new THREE.Group();
    const own = (...things) => this.stage.own.push(...things);
    if (terrain === 'castle') {
      // Solid all the way down, like the tower the arena stands on.
      const block = (w, d, z) => {
        const [side, front, top] = [brickwork(d, DROP, 0xc4c0d6), brickwork(w, DROP, 0xc4c0d6), brickwork(w, d, 0xffffff)];
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, DROP, d), [side, side, top, top, front, front]);
        mesh.position.set(0, -DROP / 2 - 0.03, z * out);
        mesh.receiveShadow = true;
        own(mesh.geometry, side, front, top, side.map, front.map, top.map);
        group.add(mesh);
      };
      const battlement = (x, z, turned) => {
        const p = makeParapet();
        p.position.set(x, 0, z * out);
        if (turned) p.rotation.y = Math.PI / 2;
        group.add(p);
      };
      const { wide, long, tower } = WALL;
      const mid = long + tower / 2;
      block(wide, long + 0.4, long / 2 + 0.3);
      block(tower, tower, mid + 0.3);
      for (let i = 0; i < long; i++) for (const s of [-1, 1]) battlement(s * (wide / 2 - 0.15), i + 0.85, true);
      const edge = tower / 2 - 0.15;
      for (let i = 0; i < tower; i++) {
        const a = i + 0.5 - tower / 2;
        for (const s of [-1, 1]) battlement(s * edge, mid + 0.3 + a, true);
        battlement(a, mid + 0.3 + edge);
        if (Math.abs(a) > wide / 2 - 0.2) battlement(a, mid + 0.3 - edge);
      }
      return group;
    }
    if (terrain === 'ship') return nextShip(out, side, own);
    if (terrain === 'tavern') return passage(NEXT.hall, out, own);
    if (ROOMS[terrain]) return chamber(terrain, out, own);
    const geo = new THREE.PlaneGeometry(1.35, LONG).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshLambertMaterial({ map: trailMap(), color: TRAIL[terrain], transparent: true, depthWrite: false });
    const track = new THREE.Mesh(geo, mat);
    track.position.set(0, -0.012, (LONG / 2 - 0.1) * out);
    track.receiveShadow = true;
    own(geo, mat);
    group.add(track);
    return group;
  }

  // Doors and beam go end over end, mostly outwards.
  blow() {
    this.leaves.forEach((m, i) => {
      const side = [0.3, -1, 1][i];
      this.flying.push({
        m, t: 0, v: [side * (1.6 + Math.random()), 6.5 + Math.random() * 2 + (i ? 0 : 2), -(2.5 + Math.random() * 2)],
        spin: [-6 - Math.random() * 5, side * 4, side * (3 + Math.random() * 4)],
      });
    });
    this.leaves = [];
  }

  update(dt) {
    this.flying = this.flying.filter((f) => {
      f.t += dt;
      const p = f.m.position;
      p.x += f.v[0] * dt;
      p.y += f.v[1] * dt;
      p.z += f.v[2] * dt;
      f.v[1] -= 15 * dt;
      f.m.rotation.x += f.spin[0] * dt;
      f.m.rotation.y += f.spin[1] * dt;
      f.m.rotation.z += f.spin[2] * dt;
      if (p.y < 0.05 && f.v[1] < 0 && !['castle', 'ship'].includes(this.stage.terrain)) {
        f.v = [f.v[0] * 0.5, -f.v[1] * 0.35, f.v[2] * 0.5];
        f.spin = f.spin.map((s) => s * 0.5);
      }
      const left = 2.6 - f.t;
      f.m.scale.setScalar(Math.min(1, Math.max(0.001, left / 0.5)));
      if (left <= 0) f.m.removeFromParent();
      return left > 0;
    });
  }
}
export const gateColors = (terrain) => { const { post, wood, bars, trim } = STYLES[terrain]; return [...(wood || [bars, bars]), post[0], trim]; };
