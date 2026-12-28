// The goblin works: brass, steam and turning cogs, and conveyor belts across the floor.
import * as THREE from 'three';
import { part, model } from './toon.js';
import { buildWalls, runsOf, scatter } from './room.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ball = (r, d = 2) => new THREE.IcosahedronGeometry(r, d);
const tube = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n);
const ring = (r, t, n = 18) => new THREE.TorusGeometry(r, t, 6, n);
const FLAT = [Math.PI / 2, 0, 0];
const LYING = [0, 0, Math.PI / 2];
const BRASS = 0xe0a63e;
const COPPER = 0xba785a;
const STEEL = [0x8c93a6, 0x7b8296, 0x9ca3b4];
const DARK = 0x4a4452;
const PANEL = 0xbfb8ae;
const BRICK = 0x9d6c63;
const fine = (parts, ink = 0.014) => parts.map((g) => { g.userData.ink = ink; return g; });

// A cog lying in the xy plane, facing +z.
const teeth = (r) => Math.round(8 + r * 4);
const cog = (r, color, hub = DARK) => [
  part(tube(r * 0.84, r * 0.84, 0.14, 24), color, { r: FLAT }),
  ...Array.from({ length: teeth(r) }, (_, i) => { const a = (i / teeth(r)) * Math.PI * 2; return part(box(r * 0.26, r * 0.26, 0.13), color, { p: [Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92, 0], r: [0, 0, a] }); }),
  ...[0, 1, 2, 3, 4].map((i) => part(tube(r * 0.15, r * 0.15, 0.16, 10), hub, { p: [Math.cos(i * 1.257) * r * 0.5, Math.sin(i * 1.257) * r * 0.5, 0], r: FLAT })),
  part(tube(r * 0.2, r * 0.2, 0.24, 12), hub, { r: FLAT }),
];
const gauge = (x, y, z, r = 0.12) => fine([
  part(tube(r, r, 0.07, 16), BRASS, { p: [x, y, z], r: FLAT }), part(tube(r * 0.78, r * 0.78, 0.075, 16), 0xfff6df, { p: [x, y, z + 0.004], r: FLAT }),
  part(box(0.02, r * 0.7, 0.02), 0xd8343f, { p: [x + r * 0.16, y + r * 0.16, z + 0.045], r: [0, 0, -0.8] }),
]);
const rivets = (spots, z) => fine(spots.map(([x, y]) => part(ball(0.032, 1), BRASS, { p: [x, y, z] })), 0.008);

const wall = [0, 1].map((v) => model([
  part(box(0.94, 0.86, 0.86), STEEL[v], { p: [0, 0.44, 0] }),
  part(box(1, 0.1, 0.94), STEEL[2], { p: [0, 0.9, 0] }), part(box(1, 0.1, 0.94), COPPER, { p: [0, 0.06, 0] }),
  ...[0, 1, 2, 3].flatMap((i) => [...rivets([[-0.36, 0.2], [0.36, 0.2], [-0.36, 0.72], [0.36, 0.72]], 0.44), ...(v && i === 0 ? gauge(0, 0.48, 0.45, 0.15) : [])].map((g) => { const ink = g.userData.ink; const t = g.rotateY(i * Math.PI / 2); t.userData.ink = ink; return t; })),
], 0.026));
const [boiler, steelBoiler] = [COPPER, STEEL[0]].map((metal) => model([
  part(tube(0.4, 0.43, 0.86, 16), metal, { p: [0, 0.5, 0] }), part(ball(0.4), metal, { p: [0, 0.93, 0], s: [1, 0.5, 1] }),
  part(tube(0.45, 0.47, 0.1, 16), DARK, { p: [0, 0.06, 0] }), ...[0.3, 0.8].map((y) => part(ring(0.42, 0.035), BRASS, { p: [0, y, 0], r: FLAT })),
  part(tube(0.11, 0.11, 0.5, 10), DARK, { p: [0.12, 1.3, -0.08] }), part(tube(0.16, 0.13, 0.1, 10), BRASS, { p: [0.12, 1.55, -0.08] }),
  part(box(0.3, 0.22, 0.08), DARK, { p: [0.1, 0.36, 0.42], r: [0, 0.2, 0] }), part(box(0.2, 0.12, 0.09), 0xff9a2e, { p: [0.1, 0.36, 0.44], r: [0, 0.2, 0] }),
  ...gauge(0.12, 0.64, 0.42),
], 0.026));
const crate = model([
  part(box(0.72, 0.5, 0.72), 0x8f7a6a, { p: [0, 0.27, 0] }), ...[-0.33, 0.33].flatMap((x) => [-0.33, 0.33].map((z) => part(box(0.12, 0.58, 0.12), STEEL[1], { p: [x, 0.29, z] }))),
  ...cog(0.3, BRASS).map((g) => g.rotateX(-1.1).translate(-0.08, 0.6, 0.06)), ...cog(0.2, STEEL[2]).map((g) => g.rotateX(-0.5).rotateY(0.8).translate(0.2, 0.62, -0.16)),
], 0.024);
// Spare cogs threaded on a post. Nothing here may be barrel-shaped: those look like they go off.
const cogStack = model([
  part(box(0.8, 0.1, 0.8), DARK, { p: [0, 0.05, 0] }),
  ...[[0.42, STEEL[2], 0.2, 0], [0.34, BRASS, 0.38, 0.4], [0.38, STEEL[0], 0.56, 0.9], [0.24, BRASS, 0.74, 0.2]].flatMap(([r, c, y, a]) => cog(r, c).map((g) => g.rotateX(-Math.PI / 2).rotateY(a).translate(0, y, 0))),
  part(tube(0.05, 0.05, 0.5, 8), STEEL[1], { p: [0, 0.9, 0] }), part(ball(0.09, 1), COPPER, { p: [0, 1.17, 0] }),
], 0.022);

export function machinery({ id, type, x, y }) {
  if (type === 'wall') return { make: wall[(x + y * 2) % 2], turn: 0 };
  if (type === 'tree') return { make: id % 2 ? boiler : steelBoiler, turn: 0 };
  return id % 3 ? { make: crate, turn: id * 0.4 } : { make: cogStack, turn: 0 };
}

// ---- the works ----
const TALL = 2.6;
function back(length, door) {
  const parts = [];
  for (const [a, b] of runsOf(length, door)) {
    const [w, mid] = [b - a, (a + b) / 2];
    parts.push(part(box(w - 0.04, 1.1, 0.2), BRICK, { p: [mid, 0.55, 0], skin: 'stone' }), part(box(w - 0.04, 1.4, 0.14), PANEL, { p: [mid, 1.85, 0] }), part(box(w, 0.12, 0.28), BRASS, { p: [mid, 1.13, 0] }));
    const n = Math.max(1, Math.round(w / 2.2));
    for (let i = 0; i <= n; i++) parts.push(part(box(0.2, TALL, 0.26), STEEL[1], { p: [a + 0.1 + (w - 0.2) * (i / n), TALL / 2, 0] }));
    parts.push(part(tube(0.07, 0.07, w - 0.1, 9), COPPER, { p: [mid, 0.86, 0.2], r: LYING }));
  }
  if (door !== null) parts.push(part(box(1.6, 0.6, 0.2), PANEL, { p: [door, TALL - 0.3, 0] }));
  parts.push(part(box(length, 0.2, 0.34), STEEL[0], { p: [0, TALL, 0] }));
  return model(parts, 0.022);
}
export const low = (length, door) => model(runsOf(length, door, 0.82).flatMap(([a, b]) => {
  const n = Math.max(1, Math.round((b - a) / 1.1));
  return [part(box(b - a, 0.2, 0.24), STEEL[1], { p: [(a + b) / 2, 0.1, 0] }), part(tube(0.055, 0.055, b - a, 8), BRASS, { p: [(a + b) / 2, 0.42, 0], r: LYING }),
    ...Array.from({ length: n + 1 }, (_, i) => part(tube(0.05, 0.06, 0.4, 8), COPPER, { p: [a + 0.08 + (b - a - 0.16) * (i / n), 0.24, 0] }))];
}), 0.02);

const pipes = model([
  ...[-0.5, 0.5].map((x) => part(tube(0.11, 0.11, 1.7, 10), COPPER, { p: [x, 1.6, 0.14] })), part(tube(0.11, 0.11, 1.0, 10), COPPER, { p: [0, 1.85, 0.14], r: LYING }),
  ...[-0.5, 0.5].flatMap((x) => [1.2, 2.3].map((y) => part(tube(0.15, 0.15, 0.09, 10), BRASS, { p: [x, y, 0.14] }))),
  part(ring(0.2, 0.035), 0xd8343f, { p: [0, 1.85, 0.3] }), part(box(0.36, 0.04, 0.04), 0xd8343f, { p: [0, 1.85, 0.3] }), part(box(0.04, 0.36, 0.04), 0xd8343f, { p: [0, 1.85, 0.3] }),
], 0.02);
const dials = model([part(box(1.3, 0.9, 0.12), STEEL[2], { p: [0, 1.75, 0.06] }), ...gauge(-0.36, 1.86, 0.13, 0.22), ...gauge(0.12, 1.92, 0.13, 0.17), ...gauge(0.46, 1.82, 0.13, 0.12),
  ...[-0.4, -0.15, 0.1, 0.35].flatMap((x, i) => fine([part(box(0.05, 0.2, 0.05), DARK, { p: [x, 1.46, 0.18], r: [i % 2 ? 0.5 : -0.4, 0, 0] }), part(ball(0.05, 1), [0xd8343f, 0x4fc46a][i % 2], { p: [x, 1.56, i % 2 ? 0.24 : 0.14] })]))], 0.02);
const COGS = [[0.62, BRASS], [0.4, COPPER], [0.95, STEEL[2]], [1.3, BRASS]].map(([r, c]) => ({ r, make: model(cog(r, c), 0.022) }));

const tank = model([part(tube(0.85, 0.85, 2.1, 18), 0x5fa8a0, { p: [0, 1.3, 0] }), part(ball(0.85), 0x5fa8a0, { p: [0, 2.35, 0], s: [1, 0.45, 1] }), ...[0.5, 1.3, 2.1].map((y) => part(ring(0.87, 0.05, 24), BRASS, { p: [0, y, 0], r: FLAT })),
  ...[0, 1, 2, 3].map((i) => part(box(0.14, 0.4, 0.14), DARK, { p: [Math.cos(i * 1.57 + 0.8) * 0.7, 0.15, Math.sin(i * 1.57 + 0.8) * 0.7] })), ...gauge(0.3, 1.6, 0.84, 0.2)], 0.03);
const chimney = model([part(box(1.2, 0.7, 1.2), BRICK, { p: [0, 0.35, 0], skin: 'stone' }), part(tube(0.34, 0.48, 3.4, 12), BRICK, { p: [0, 2.2, 0], skin: 'stone' }), part(tube(0.44, 0.4, 0.2, 12), DARK, { p: [0, 3.9, 0] })], 0.03);
const lamp = model([part(tube(0.05, 0.08, 1.5, 8), DARK, { p: [0, 0.75, 0] }), part(ball(0.17), 0xffe27a, { p: [0, 1.6, 0] }), part(tube(0.2, 0.1, 0.09, 8), BRASS, { p: [0, 1.44, 0] })], 0.022);
const ingots = model([[-0.24, 0], [0.24, 0], [0, 0.2]].flatMap(([x, y]) => [part(box(0.42, 0.18, 0.7), [STEEL[2], COPPER][y ? 1 : 0], { p: [x, 0.1 + y, 0] })]), 0.022);

export function buildFactory(stage, world, rnd) {
  const { bays, hang, spot } = buildWalls(stage, world, { back, front: low });
  const turn = (i, place, y, out, way) => {
    const m = COGS[i].make();
    m.position.set(...spot(place, y, out));
    if (place[0] === 'left') m.rotation.y = Math.PI / 2;
    m.traverse((c) => { c.castShadow = false; });
    stage.field.add(m);
    stage.turning.push({ m, speed: way / COGS[i].r });
  };
  const start = Math.floor(rnd() * 3);
  bays.forEach((bay, i) => {
    const k = (start + i) % 3;
    if (k === 1) { hang(pipes, bay); stage.vents.push([...spot([bay[0], bay[1] + 0.5], 2.55, 0.3), rnd() * 3]); return; }
    if (k === 2) { hang(dials, bay); return; }
    turn(0, [bay[0], bay[1] - 0.4], 1.62, 0.26, 0.5);
    turn(1, [bay[0], bay[1] + 0.55], 1.98, 0.26, -0.5);
  });
  const flat = (i) => () => { const g = new THREE.Group(); const m = COGS[i].make(); m.rotation.x = -Math.PI / 2; m.position.y = 0.1; g.add(m); return g; };
  scatter(stage, world, rnd, [
    [() => { const m = tank(); return m; }, 2.4, 3, true], [() => { const m = chimney(); m.userData.vent = 4.1; return m; }, 2.2, 2, true],
    [boiler, 1.3, 1, true], [steelBoiler, 1.3, 1, true], [crate, 1.2, 3], [cogStack, 1.1, 2], [flat(0), 1.6, 1], [flat(2), 2.3, 1], [flat(3), 3, 1], [lamp, 1.4, 1, true], [ingots, 1.2, 2],
  ], 55, (m) => { if (m.userData.vent) stage.vents.push([m.position.x, m.userData.vent, m.position.z, rnd() * 3, true]); return rnd() * 6; });
}

// ---- the belts ----
let tread = null;
function treadMap() {
  if (tread) return tread;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#4b4756'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(20,18,26,.45)'; g.fillRect(i * 32, 0, 4, 128); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(i * 32 + 4, 0, 3, 128); }
  g.strokeStyle = '#ffcf5c'; g.lineWidth = 11; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(46, 32); g.lineTo(82, 64); g.lineTo(46, 96); g.stroke();
  tread = new THREE.CanvasTexture(c);
  tread.colorSpace = THREE.SRGBColorSpace;
  tread.wrapS = THREE.RepeatWrapping;
  tread.anisotropy = 8;
  return tread;
}
const rail = model([-0.45, 0.45].map((z) => part(box(1.0, 0.09, 0.09), BRASS, { p: [0, 0.045, z] })), 0.014);
export function layBelts(stage, world) {
  if (!world.belts.size) return;
  const geo = new THREE.PlaneGeometry(1, 0.84).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshLambertMaterial({ map: treadMap() });
  stage.own.push(geo, mat);
  for (const { x, y, dir } of world.belts.values()) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(geo, mat);
    m.position.y = 0.02;
    m.receiveShadow = true;
    g.add(m, rail());
    g.position.set(stage.x(x), 0, stage.x(y));
    g.rotation.y = Math.atan2(-dir[1], dir[0]);
    stage.field.add(g);
  }
  stage.running = 0;
}

// Every few seconds, from a grate with nothing on it or a boiler in the arena.
const PUFFS = { every: 1.6, more: 2.6 };
function puff(stage, world, fx, dt, hiss) {
  stage.puffIn = (stage.puffIn ?? 1) - dt;
  if (stage.puffIn > 0) return;
  stage.puffIn = PUFFS.every + Math.random() * PUFFS.more;
  const boilers = [...world.obstacles.values()].filter((o) => o.type === 'tree');
  const grates = stage.grates.filter(({ x, y }) => world.inBounds(x, y) && !world.obstacleAt(x, y) && !world.belts.has(`${x},${y}`));
  const from = boilers.length && (Math.random() < 0.4 || !grates.length) ? boilers : grates;
  if (!from.length) return;
  const { x, y } = from[Math.floor(Math.random() * from.length)];
  hiss(from === boilers);
  if (from === boilers) fx.puffOfSteam(stage.x(x) + 0.12, 1.6, stage.x(y) - 0.08, 0.12); else fx.puffOfSteam(stage.x(x), 0.05, stage.x(y), 0.45);
}

// Cogs go round, belts creep (and race when they carry something), and steam escapes.
// hiss(boiler): called with each puff.
export function whirr(stage, world, fx, dt, time, hiss) {
  for (const { m, speed } of stage.turning) m.rotation.z += speed * dt;
  if (tread && stage.terrain === 'factory') {
    stage.running = Math.max(0, (stage.running || 0) - dt);
    tread.offset.x -= dt * (stage.running ? 3.4 : 0.22);
  }
  if (stage.terrain === 'factory') puff(stage, world, fx, dt, hiss);
  for (const v of stage.vents) {
    if ((v[3] -= dt) > 0) continue;
    v[3] = v[4] ? 0.7 : 2.2 + Math.abs(Math.sin(time * 7 + v[0])) * 2.5;
    fx.steam(v[0], v[1], v[2], !!v[4]);
  }
}
