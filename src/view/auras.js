// Living fire and ice around the painted elementals. Low flames lick around the
// body; ice shards circle until they are thrown.
import * as THREE from 'three';
import { FALL_TIME } from '../data/tuning.js';
import { PITCH, YAW } from './stage.js';
import { makeIceShard } from './models.js';

const R = Math.random;
const SHARDS = 5;
// The middle of the body, or the hands, in each pose, in pixels of the 128-pixel picture.
const SPOTS = {
  flame: [{ body: 64 }, { body: 66 }, { body: 64 }, { body: 60 }],
  ice: [
    { hands: [[31, 90], [96, 90]] },
    { hands: [[27, 78], [104, 72]] },
    { hands: [[27, 36], [100, 36]] },
    { hands: [[29, 66], [107, 62]] },
  ],
};
// Flames around the body: pixels from its middle, pixels down, width, height, how far in front.
const AROUND = [
  [-15, 90, 0.46, 0.8, -0.08], [15, 90, 0.46, 0.8, -0.08],
  [-18, 114, 0.46, 0.75, -0.08], [18, 114, 0.46, 0.75, -0.08],
  [0, 118, 0.5, 0.7, -0.08],
  [-21, 121, 0.32, 0.4, 0.06], [22, 121, 0.32, 0.4, 0.06],
];
const RIGHT = [Math.cos(YAW), -Math.sin(YAW)];
const FRONT = [Math.sin(YAW), Math.cos(YAW)];

function canvas(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.translate(64, 64);
  draw(g);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}
const glow = () => canvas((g) => {
  const f = g.createRadialGradient(0, 0, 4, 0, 0, 62);
  f.addColorStop(0, 'rgba(255,214,120,0.95)');
  f.addColorStop(0.35, 'rgba(255,140,40,0.6)');
  f.addColorStop(1, 'rgba(255,80,20,0)');
  g.fillStyle = f;
  g.fillRect(-64, -64, 128, 128);
});
// A rimed patch with feathery crystals reaching out of it.
const frost = () => canvas((g) => {
  const f = g.createRadialGradient(0, 0, 4, 0, 0, 58);
  f.addColorStop(0, 'rgba(214,243,255,0.85)');
  f.addColorStop(0.6, 'rgba(150,208,240,0.5)');
  f.addColorStop(1, 'rgba(120,190,235,0)');
  g.fillStyle = f;
  g.fillRect(-64, -64, 128, 128);
  g.strokeStyle = 'rgba(240,252,255,0.9)';
  g.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    g.save();
    g.rotate((i / 9) * 6.283);
    const far = 46 + (i % 3) * 7;
    g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(8, 0); g.lineTo(far, 0); g.stroke();
    g.lineWidth = 1.5;
    for (let d = 20; d < far - 4; d += 9) {
      const n = (far - d) * 0.34;
      g.beginPath(); g.moveTo(d + n, -n); g.lineTo(d, 0); g.lineTo(d + n, n); g.stroke();
    }
    g.restore();
  }
});

export class Auras {
  constructor(stage, fx) {
    this.stage = stage;
    this.fx = fx;
    this.disc = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.maps = { flame: glow(), ice: frost() };
  }

  add(v, type) {
    const group = new THREE.Group();
    const shards = type === 'ice' ? Array.from({ length: SHARDS }, () => makeIceShard()) : [];
    const disc = new THREE.Mesh(this.disc, new THREE.MeshBasicMaterial({ map: this.maps[type], transparent: true, depthWrite: false }));
    disc.position.y = 0.015;                    // under the warning tiles
    disc.renderOrder = -1;
    group.add(disc, ...shards);
    v.root.add(group);
    v.aura = { type, group, disc, shards, spin: R() * 6, power: 0, near: 1 };
  }

  update(v, e, frame, size, dt, time) {
    const a = v.aura;
    a.group.visible = e.state !== 'arrive';
    if (!a.group.visible) return;
    const ready = e.state === 'windup' || e.state === 'cast';
    const want = ready ? 1 : e.state === 'stunned' ? -0.6 : 0;
    a.power += (want - a.power) * (1 - Math.exp(-dt * 6));
    const at = v.root.position;
    const spots = SPOTS[a.type][frame];
    // front: a little toward the camera from the picture, or behind it.
    const spot = ([px, py], front) => {
      const side = ((px - 64) / 128) * size * v.flip;
      return [
        at.x + v.lean.position.x + RIGHT[0] * side + FRONT[0] * front,
        v.lean.position.y + ((119 - py) / 128) * (size / Math.cos(PITCH)),
        at.z + v.lean.position.z + RIGHT[1] * side + FRONT[1] * front,
      ];
    };
    if (a.type === 'flame') this.burn(a, spots, spot, e, dt, time); else this.chill(v, a, spots, spot, e, dt, time);
  }

  burn(a, spots, spot, e, dt, time) {
    const { fx } = this;
    const big = 1 + a.power * 0.25;
    const flicker = 0.9 + Math.sin(time * 13 + e.id) * 0.05 + Math.sin(time * 29 + e.id * 2) * 0.05;
    a.disc.scale.setScalar(2.2 * big * flicker);
    a.disc.material.opacity = (0.38 + a.power * 0.25) * flicker;
    // Low flames licking out from behind its outline, and two at its feet.
    AROUND.forEach(([dx, y, w, h, front], i) => {
      fx.vapour.flame(...spot([spots.body + dx, y], front), w * big, h * big * (0.92 + Math.sin(time * 3 + i * 2 + e.id) * 0.08), (e.id * 0.37 + i * 0.29) % 1, 0.85);
    });
    if (R() < dt * (2.5 + a.power * 9)) fx.bit(fx.sparks, ...spot([spots.body + (R() - 0.5) * 70, 60 + R() * 50], 0.05), 0.4, 2, 0.05, 0.7, R() > 0.5 ? 0xffd34d : 0xff7a1e);
    if (R() < dt * (a.power < -0.1 ? 6 : 1.2)) fx.vapour.add(...spot([spots.body, 45], -0.1), 0.18 + R() * 0.1, 1.6, { rise: 0.9, strength: 0.35, tint: 0x4d474e });
    if (e.state !== 'windup') return;
    for (const t of e.marks) if (R() < dt * 2.4) fx.bit(fx.sparks, this.stage.x(t.x) + R() * 0.8 - 0.4, 0.05, this.stage.x(t.y) + R() * 0.8 - 0.4, 0.1, 2, 0.06, 0.6, 0xff9226);
  }

  chill(v, a, spots, spot, e, dt, time) {
    const { fx } = this;
    const at = v.root.position;
    a.disc.scale.setScalar(2.2 * (1 + a.power * 0.1));
    a.disc.rotation.y = e.id * 1.7;
    a.disc.material.opacity = 0.7 + a.power * 0.25;
    a.spin += dt * (1.1 + Math.max(0, a.power) * 6);
    // Thrown along the line as the spikes come up, then drifting back into orbit.
    const thrown = e.state === 'cast' ? Math.max(0, e.t / FALL_TIME - 0.45) / 0.55 : 0;
    a.near = thrown ? 0 : Math.min(1, a.near + dt * 1.4);
    a.shards.forEach((s, i) => {
      const turn = a.spin + (i / SHARDS) * 6.283;
      const out = 0.92 - Math.max(0, a.power) * 0.12;
      const down = Math.max(0, -a.power) * 1.1;
      s.position.set(
        Math.cos(turn) * out + e.dir[0] * thrown * (3 + i * 0.5),
        Math.max(0.12, 1.05 + Math.sin(time * 2 + i * 2.1) * 0.16 + Math.max(0, a.power) * 0.45 - down) * (1 - thrown * 0.75),
        Math.sin(turn) * out + e.dir[1] * thrown * (3 + i * 0.5),
      );
      s.rotation.set(0, turn * 1.4, thrown ? 1.5 : 0.35 + Math.sin(time + i) * 0.2);
      s.scale.setScalar(Math.max(0.01, thrown ? 1 : a.near) * (0.85 + (i % 2) * 0.3));
    });
    if (R() < dt * (3 + a.power * 5)) this.mist(at.x + R() - 0.5, at.z + R() - 0.5, 0.5);
    for (const h of spots.hands) {
      if (R() < dt * (2 + a.power * 12)) fx.bit(fx.sparks, ...spot(h, 0.05), 0.5, 0.7, 0.07, 0.8, R() > 0.5 ? 0xffffff : 0xa9e4ff);
    }
    if (e.state !== 'windup') return;
    for (const t of e.marks) if (R() < dt * 1.1) this.mist(this.stage.x(t.x) + R() * 0.6 - 0.3, this.stage.x(t.y) + R() * 0.6 - 0.3, 0.35);
  }

  mist(x, z, strength, size = 0.34) {
    this.fx.vapour.add(x, 0.12, z, size * (0.8 + R() * 0.5), 1.8 + R(), { rise: 0.14, drift: 0.5, strength, tint: 0xd3ecf8 });
  }

  // ---- attacks and endings ----
  // Fire runs along the line and dies down; ice breaks out tile by tile.
  sweep(type, tiles, from) {
    const { fx } = this;
    for (const t of tiles) {
      const [x, z] = [this.stage.x(t.x), this.stage.x(t.y)];
      const delay = Math.max(Math.abs(t.x - from.x), Math.abs(t.y - from.y)) * 0.045;
      if (type === 'flame') {
        for (let i = 0; i < 3; i++) fx.flare(x + (R() - 0.5) * 0.6, z + (R() - 0.5) * 0.6, 0.75, 1.5 + R() * 0.7, 0.75 + R() * 0.35, delay + R() * 0.08);
        for (let i = 0; i < 6; i++) fx.bit(fx.sparks, x, 0.3, z, 1.2, 5, 0.09, 0.9, i % 2 ? 0xffd34d : 0xff7a1e, delay);
      } else {
        fx.ring(x, z, 0.75, 0xd6f3ff, 0.4 + delay);
        for (let i = 0; i < 5; i++) fx.bit(fx.debris, x, 0.2, z, 1.6, 4.5, 0.12, 0.7, i % 2 ? 0xd6f3ff : 0x8fd3f2, delay);
        for (let i = 0; i < 2; i++) this.mist(x + R() * 0.6 - 0.3, z + R() * 0.6 - 0.3, 0.6, 0.45);
      }
    }
  }

  burst(type, x, z) {
    const { fx } = this;
    if (type === 'flame') {
      for (let i = 0; i < 7; i++) fx.flare(x + (R() - 0.5) * 1.1, z + (R() - 0.5) * 1.1, 0.8, 1.6 + R() * 1.1, 0.7 + R() * 0.5, R() * 0.12);
      for (let i = 0; i < 26; i++) fx.bit(fx.sparks, x, 0.9, z, 3, 5.5, 0.12, 1, [0xffd34d, 0xff9226, 0xf0641e][i % 3]);
      for (let i = 0; i < 4; i++) fx.smoke(x, z, 0.5);
      return;
    }
    fx.shatter(x, z, [0x8fd3f2, 0xd6f3ff, 0x5fa9e0], 26, 0);
    fx.ring(x, z, 1.7, 0xd6f3ff, 0.5);
    for (let i = 0; i < 9; i++) this.mist(x + (R() - 0.5) * 1.6, z + (R() - 0.5) * 1.6, 0.65, 0.5);
  }
}
