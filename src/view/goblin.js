// The painted goblin: a flat picture standing in the 3D world, brought to life
// by hopping, squashing and spinning.
import * as THREE from 'three';
import { PITCH, YAW } from './stage.js';
import { makeExplosive } from './models.js';

const SIZE = 1.05;                     // world size of the 128px picture
const FOOT = 9 / 128;                  // empty space under the feet
const FRAMES = { stand: 0, throw: 1, hop: 2 };
// Where the knife hand is in each picture, as pixels in the 128px frame.
const HANDS = [[15, 74], [21, 26], [96, 74]];

// The world shares the Kingdom Marches palette, so the art needs only a small
// lift to stand out from the grass.
export function brighten(image, gain = 1.12) {
  const c = document.createElement('canvas');
  c.width = image.width;
  c.height = image.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(image, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < d.data.length; i += 4) {
    const [r, gr, b] = [d.data[i], d.data[i + 1], d.data[i + 2]];
    const grey = r * 0.3 + gr * 0.59 + b * 0.11;
    const lift = (v) => Math.min(255, Math.max(0, (grey + (v - grey) * 1.25) * gain));
    d.data[i] = lift(r);
    d.data[i + 1] = lift(gr);
    d.data[i + 2] = lift(b);
  }
  g.putImageData(d, 0, 0);
  return c;
}

// What the goblin gets up to while you think. Each takes the seconds since it
// began and returns a pose: dx slides along the screen, turn tips over, flip
// mirrors, and juggle throws the explosives about.
const wave = (t, perSecond) => Math.sin(t * Math.PI * 2 * perSecond);
const hop = (t, perSecond) => Math.abs(Math.sin(t * Math.PI * perSecond));
const ANTICS = {
  dance: [3.2, (t) => ({
    lift: hop(t, 4) * 0.09, dx: wave(t, 1) * 0.16, turn: wave(t, 1) * 0.2, flip: wave(t, 0.5) > 0 ? 1 : -1,
    frame: Math.floor(t * 2) % 2 ? FRAMES.hop : FRAMES.throw, sy: 1 - hop(t + 0.125, 4) * 0.1,
  })],
  twirl: [1.6, (t) => ({ sx: Math.cos(t * Math.PI * 5) || 0.01, lift: hop(t, 1.25) * 0.22, frame: FRAMES.throw })],
  headstand: [2.8, (t) => {
    const k = Math.min(1, t / 0.35, (2.8 - t) / 0.35);
    return { turn: Math.PI * k + wave(t, 1.6) * 0.14 * k, lift: SIZE * 0.24 * k, frame: FRAMES.hop };
  }],
  moonwalk: [3, (t) => ({ dx: wave(t, 1 / 3) * 0.34, flip: Math.cos(t * Math.PI * 2 / 3) > 0 ? -1 : 1, turn: 0.13, lift: hop(t, 5) * 0.025, frame: Math.floor(t * 5) % 2 ? FRAMES.hop : FRAMES.stand })],
  wiggle: [2, (t) => ({ sx: 1 + wave(t, 3) * 0.22, sy: 1 - wave(t, 3) * 0.2, turn: wave(t, 1.5) * 0.1, frame: FRAMES.hop })],
  juggle: [3.6, (t) => ({ juggle: true, dx: wave(t, 0.6) * 0.07, sy: 1 - hop(t, 3) * 0.05, frame: FRAMES.hop })],
  cartwheel: [1.8, (t) => ({ dx: Math.sin(t / 1.8 * Math.PI * 2) * 0.4, turn: -Math.sin(t / 1.8 * Math.PI * 2) * Math.PI * 2, lift: hop(t, 1 / 0.9) * 0.18, frame: FRAMES.throw })],
};
const REST = [6, 11];                  // seconds of standing about between antics
const SLEEPY = 75;                     // seconds of nothing before it nods off

export class GoblinView {
  constructor(stage, image) {
    this.stage = stage;
    this.map = new THREE.CanvasTexture(brighten(image, 1.3));
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.repeat.set(1 / 4, 1);
    const geo = new THREE.PlaneGeometry(SIZE, SIZE / Math.cos(PITCH));
    const mat = new THREE.MeshBasicMaterial({ map: this.map, transparent: true, alphaTest: 0.35 });
    this.mat = mat;
    this.sprite = new THREE.Mesh(geo, mat);
    this.sprite.renderOrder = 2;
    // Shows through whatever is hiding the goblin.
    this.ghost = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      map: this.map, transparent: true, alphaTest: 0.35, opacity: 0.45,
      depthFunc: THREE.GreaterDepth, depthWrite: false,
    }));
    this.ghost.renderOrder = 3;
    this.spin = new THREE.Group();
    this.spin.add(this.sprite, this.ghost);
    this.root = new THREE.Group();
    this.root.rotation.y = YAW;
    this.root.add(this.spin);
    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.24, 20),
      new THREE.MeshBasicMaterial({ color: 0x1c3a1c, transparent: true, opacity: 0.4, depthWrite: false }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    // A gold ring, so a green goblin is easy to find on green grass.
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.33, 0.4, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xe0bc6a, transparent: true, opacity: 0.85, depthWrite: false }),
    );
    stage.scene.add(this.root, this.shadow, this.ring);

    this.held = {};
    for (const id of ['gob', 'cross', 'rocket', 'barrel']) {
      const m = makeExplosive[id]();
      m.scale.setScalar(id === 'barrel' ? 0.36 : 0.42);
      m.visible = false;
      this.held[id] = m;
      this.spin.add(m);
    }
    this.flip = 1;
    this.idle = 0;           // seconds since the goblin last did something useful
    this.antic = null;
    this.anticT = 0;
    this.rest = REST[0];
    this.throwT = 9;
    this.landT = 9;
    this.sootT = 9;
    this.pos = new THREE.Vector3();
  }

  get asleep() { return this.idle > SLEEPY; }

  // The pose for now, or null to stand still.
  fool(dt) {
    this.idle += dt;
    if (this.asleep) return { turn: -Math.PI / 2, lift: -SIZE * 0.28, sy: 1 + Math.sin(this.idle * 2) * 0.04 };
    if (this.idle < 0.7) { this.antic = null; this.anticT = 0; return null; }
    this.anticT += dt;
    const [length, pose] = ANTICS[this.antic] || [this.rest];
    if (this.anticT >= length) {
      // A good rest between antics, and never the same one twice running.
      const names = Object.keys(ANTICS).filter((n) => n !== this.last);
      this.antic = this.antic ? null : names[Math.floor(Math.random() * names.length)];
      if (this.antic) this.last = this.antic;
      else this.rest = REST[0] + Math.random() * (REST[1] - REST[0]);
      this.anticT = 0;
      return null;
    }
    if (!pose) return null;
    // Reduced motion: a small sway instead of acrobatics.
    return this.calm ? { turn: wave(this.idle, 0.4) * 0.06 } : pose(this.anticT);
  }

  onThrow() { this.throwT = 0; this.idle = 0; }
  onLanded() { this.landT = 0; }
  onFling(soot = true) { if (soot) this.sootT = 0; }

  update(dt, world, time) {
    const g = world.goblin;
    const { x, y, k } = world.goblinPos();
    this.throwT += dt;
    this.landT += dt;
    this.sootT += dt;
    let lift = 0;
    let sx = 1;
    let sy = 1;
    let turn = 0;
    let px = this.stage.x(x);
    let pz = this.stage.x(y);
    let frame = FRAMES.stand;
    let mirror = 1;
    let juggle = false;
    if (g.mode !== 'idle' || world.over) { this.idle = 0; this.antic = null; }
    if (g.mode === 'hop' && k < 1) {
      lift = Math.sin(k * Math.PI) * 0.42;
      sy = 1 + Math.sin(k * Math.PI) * 0.12;
      sx = 2 - sy;
      turn = -0.13 * Math.sin(k * Math.PI);
      frame = FRAMES.hop;
    } else if (g.mode === 'bump') {
      const n = Math.sin(Math.min(1, k * 2) * Math.PI) * 0.18;
      px += g.face[0] * n;
      pz += g.face[1] * n;
      sx = 1 - n * 0.6;
    } else if (g.mode === 'fling') {
      lift = Math.sin(k * Math.PI) * 1.9;
      turn = -k * Math.PI * 4;
      frame = FRAMES.throw;
    } else if (world.over) {
      turn = -Math.PI / 2;               // flat on its back
      lift = -SIZE * 0.28;
    } else {
      sy = 1 + Math.sin(time * 5) * 0.018;
      const a = this.fool(dt);
      if (a) {
        ({ lift = 0, turn = 0, sx = 1, sy = sy, frame = FRAMES.stand, flip: mirror = 1, juggle = false } = a);
        px += Math.cos(YAW) * (a.dx || 0);
        pz -= Math.sin(YAW) * (a.dx || 0);
      }
    }
    if (g.mode !== 'fling' && this.landT < 0.16) {
      const q = Math.sin((this.landT / 0.16) * Math.PI) * 0.2;
      sy *= 1 - q;
      sx *= 1 + q;
    }
    if (this.throwT < 0.24 && g.mode !== 'fling') {
      frame = FRAMES.throw;
      turn += Math.sin((this.throwT / 0.24) * Math.PI) * -0.22;
    }
    if (world.party && !world.over && g.mode !== 'fling') turn += Math.sin(time * 3.1) * 0.13;   // tipsy
    // Which way the goblin faces on screen.
    const right = g.face[0] * Math.cos(YAW) - g.face[1] * Math.sin(YAW);
    if (Math.abs(right) > 0.01) this.flip = Math.sign(right);

    this.map.offset.x = frame / 4;
    const mid = SIZE * 0.45;
    this.root.position.set(px, lift, pz);
    this.pos.set(px, lift, pz);
    this.spin.position.y = mid;
    const side = this.flip * mirror;
    this.spin.rotation.z = turn * side;
    this.spin.scale.set(sx * side, sy, 1);
    // Keep the feet planted while squashing.
    if (g.mode !== 'fling') this.spin.position.y = mid * sy;
    const h = SIZE / Math.cos(PITCH);
    this.sprite.position.y = this.ghost.position.y = h / 2 - FOOT * h - mid;

    const soot = world.over ? 0.45 : this.sootT < 2 ? 0.3 + 0.7 * Math.max(0, (this.sootT - 1.2) / 0.8) : 1;
    this.mat.color.setRGB(soot, soot, soot);
    this.sprite.visible = !(g.safe && !world.over && g.mode !== 'fling' && Math.sin(time * 40) > 0.4);

    const [hx, hy] = HANDS[frame];
    const showHeld = this.sprite.visible && g.mode !== 'fling' && this.throwT > 0.24 && !this.asleep && world.readyToThrow(world.selected);
    for (const [id, m] of Object.entries(this.held)) {
      const i = ['gob', 'cross', 'barrel'].indexOf(id);
      m.visible = juggle ? i >= 0 : showHeld && id === world.selected;
      if (!m.visible) continue;
      if (juggle) {
        const k = (this.anticT * 0.9 + i / 3) % 1;
        m.position.set(Math.cos(k * Math.PI * 2) * 0.34, SIZE * 0.42 + Math.sin(k * Math.PI * 2) * 0.32, 0.14);
        m.rotation.z = k * Math.PI * 2;
        continue;
      }
      m.rotation.z = 0;
      m.position.set((hx / 128 - 0.5) * SIZE, (1 - hy / 128 - FOOT) * h - mid - 0.1, 0.08);
    }
    this.shadow.position.set(px, 0.02, pz);
    this.ring.material.color.set(world.drinking('stout') ? 0xb58cf0 : 0xe0bc6a);
    this.ring.position.set(px, 0.045, pz);
    this.shadow.scale.setScalar(1 - Math.min(0.5, Math.max(0, lift) * 0.3));
  }
}
