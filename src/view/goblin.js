// The painted goblin: a flat picture standing in the 3D world, brought to life
// by hopping, squashing and spinning.
import * as THREE from 'three';
import { PITCH, YAW } from './stage.js';
import { makeExplosive } from './models.js';
import { HIDDEN } from './skull.js';

const SIZE = 1.05;                     // world size of the 128px picture
const FOOT = 9 / 128;                  // empty space under the feet
const FRAMES = { stand: 0, throw: 1, hop: 2 };
const POSES = { asleep: 0, laugh: 1, fling: 2, drink: 3 };     // on the second sheet
const GULP = 1.3;                      // seconds
// Where the knife hand is in each of Gobb's pictures, as fractions. The others have
// their own in goblins.js.
const HANDS = [[15, 74], [21, 26], [96, 74]].map((at) => at.map((v) => v / 128));

// The world shares the Kingdom Marches palette, so the art needs only a small
// lift to stand out from the grass.
const done = new Map();      // the same picture is wanted once for each player
export function brighten(image, gain = 1.12) {
  const kept = done.get(image)?.[gain];
  if (kept) return kept;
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
  done.set(image, { ...done.get(image), [gain]: c });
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
const HELLO = { flashes: 4, each: 0.5 };   // at the start of a field; slow enough not to strobe
const REST = [6, 11];                  // seconds of standing about between antics
const WING = { size: 0.58, root: [0.05, 0.77], droop: 0.42 };     // of her picture, where it joins on in its own, and its tilt outward
const HOVER = { height: 0.17, bob: 0.035, fly: [11, 20], rest: [2, 3.5] };     // the last two in seconds
const between = ([a, b]) => a + Math.random() * (b - a);
const DYE = 0.45;                      // how strongly players with the same goblin are tinted; also in style.css
const SAT = 0.9;                       // the size of the picture in tears
const SLEEPY = 75;                     // seconds of nothing before it nods off

export class GoblinView {
  // images: one sheet of four pictures for each goblin.
  // downs: a picture of each in tears, for when it goes kaput.
  // sheep: a sheet with one standing and one hopping, for when it meets a wizard.
  // poses: a second sheet for each, as in POSES.
  constructor(stage, images, downs, wing, sheep, poses) {
    this.stage = stage;
    this.maps = Object.fromEntries(Object.entries(images).map(([id, image]) => {
      const map = new THREE.CanvasTexture(brighten(image, id === 'gobb' ? 1.3 : 1.08));
      map.colorSpace = THREE.SRGBColorSpace;
      map.repeat.set(1 / 4, 1);
      return [id, map];
    }));
    this.poses = Object.fromEntries(Object.entries(poses).map(([id, image]) => {
      const map = new THREE.CanvasTexture(brighten(image, id === 'gobb' ? 1.2 : 1.08));
      map.colorSpace = THREE.SRGBColorSpace;
      map.repeat.set(1 / 4, 1);
      return [id, map];
    }));
    this.downs = Object.fromEntries(Object.entries(downs).map(([id, image]) => {
      const map = new THREE.CanvasTexture(brighten(image, 1.08));
      map.colorSpace = THREE.SRGBColorSpace;
      return [id, map];
    }));
    this.wool = new THREE.CanvasTexture(brighten(sheep));
    this.wool.colorSpace = THREE.SRGBColorSpace;
    this.wool.repeat.set(1 / 4, 1);
    this.map = this.maps.gobb;
    this.down = this.downs.gobb;
    this.posed = this.poses.gobb;
    this.posedWings = null;
    this.drinkT = 9;
    this.crying = false;
    this.big = 1;
    this.tint = 0xe0bc6a;    // of the ring at its feet
    this.dyes = new Map();
    this.hands = HANDS;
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
    // Laurel's wings, joined on behind her so that they can beat.
    const wingMap = this.wingMap = new THREE.CanvasTexture(brighten(wing, 1.08));
    wingMap.colorSpace = THREE.SRGBColorSpace;
    this.wingMat = new THREE.MeshBasicMaterial({ map: wingMap, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide });
    const [wx, wy] = WING.root;
    const tall = 1 / Math.cos(PITCH);
    const wingGeo = new THREE.PlaneGeometry(1, tall).translate(0.5 - wx, (wy - 0.5) * tall, 0);
    this.wings = [1, -1].map((side) => {
      const m = new THREE.Mesh(wingGeo, this.wingMat);
      m.scale.setScalar(side * WING.size * SIZE);
      m.scale.y = WING.size * SIZE;
      m.renderOrder = 1;
      this.spin.add(m);
      return m;
    });
    this.wingAt = null;      // where they join in each picture; null for goblins without
    this.hover = 0;          // how far off the ground, 0..1
    this.aloft = true;
    this.aloftT = 0;
    this.beat = 0;
    this.airT = 0;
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
    this.helloT = 9;
    this.laughT = 9;
    this.laughs = 1.2;
    this.landT = 9;
    this.sootT = 9;
    this.deadT = null;       // seconds since it went kaput, once it has landed
    this.pos = new THREE.Vector3();
  }

  // The same picture washed in a colour, light where it was light and dark where it was dark.
  dyed(map, hue) {
    const kept = this.dyes.get(map)?.[hue];
    if (kept) return kept;
    const { width, height } = map.image;
    const c = Object.assign(document.createElement('canvas'), { width, height });
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(map.image, 0, 0);
    const d = g.getImageData(0, 0, width, height);
    const to = [hue >> 16, (hue >> 8) & 255, hue & 255];
    const light = ([r, gr, b]) => r * 0.3 + gr * 0.59 + b * 0.11;
    for (let i = 0; i < d.data.length; i += 4) {
      const k = light(d.data.subarray(i, i + 3)) / light(to);
      for (let j = 0; j < 3; j++) d.data[i + j] += (Math.min(255, to[j] * k) - d.data[i + j]) * DYE;
    }
    g.putImageData(d, 0, 0);
    const made = new THREE.CanvasTexture(c);
    made.colorSpace = THREE.SRGBColorSpace;
    made.repeat.copy(map.repeat);
    this.dyes.set(map, { ...this.dyes.get(map), [hue]: made });
    return made;
  }

  // Someone else's turn to play. hue: a wash of colour, to tell it from another just like it.
  become({ id, size, hands, cheer, wings, posed, jitters }, hue = null) {
    const own = (map) => (hue === null ? map : this.dyed(map, hue));
    this.wingMat.map = own(this.wingMap);
    this.jitters = !!jitters;
    this.wingAt = wings || null;
    this.hover = 0;
    this.aloft = true;
    this.aloftT = between(HOVER.fly);
    this.map = this.sprite.material.map = this.ghost.material.map = own(this.maps[id]);
    this.down = own(this.downs[id]);
    this.posed = own(this.poses[id]);
    this.posedWings = posed || null;
    this.drinkT = 9;
    this.big = size;
    this.idle = 0;
    this.antic = null;
    this.hands = hands || HANDS;
    this.cheer = cheer ?? FRAMES.throw;
  }

  get asleep() { return this.idle > SLEEPY; }

  // The pose for now, or null to stand still.
  fool(dt) {
    this.idle += dt;
    if (this.asleep) return { pose: POSES.asleep, sy: 1 + Math.sin(this.idle * 2) * 0.03 };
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

  // Mostly up in the air, with a short rest on tiptoe now and then.
  flutter(dt, g, world) {
    for (const w of this.wings) w.visible = !!this.wingAt;
    if (!this.wingAt) return 0;
    if ((this.aloftT -= dt) <= 0) { this.aloft = !this.aloft; this.aloftT = between(this.aloft ? HOVER.fly : HOVER.rest); }
    if (g.mode !== 'idle') { this.aloft = true; this.aloftT = Math.max(this.aloftT, 3); }
    const up = !world.over && !this.asleep && g.mode !== 'fling' && this.aloft;
    this.hover += ((up ? 1 : 0) - this.hover) * (1 - Math.exp(-dt * 4));
    // Quick beats in the air, a lazy one on the ground.
    this.beat += dt * (this.calm ? 3 : world.dead || this.asleep ? 1.5 : 4 + this.hover * 40);
    // Drawn narrower rather than turned away: seen from above, turned wings look like rabbit ears.
    const open = 0.86 + Math.cos(this.beat) * (0.05 + 0.14 * this.hover);
    this.wings.forEach((w, i) => {
      const side = i ? -1 : 1;
      w.scale.x = side * WING.size * SIZE * this.big * open;
      w.rotation.z = -side * ((this.crying ? 1.05 : WING.droop) + Math.cos(this.beat) * 0.14 * this.hover);
    });
    return this.hover * (HOVER.height + (this.calm ? 0 : Math.sin((this.airT += dt) * 2.6) * HOVER.bob));
  }

  onDead() {}                          // set by the game: bring on the skull cloud

  // Here I am!
  hello() { this.helloT = 0; }
  // Doubled up at its own handiwork.
  drink() { this.drinkT = 0; }
  // secs: as long as the sound of it.
  laugh(secs = 1.2) { this.laughT = 0; this.laughs = Math.max(1.2, secs); }
  onThrow() { this.throwT = 0; this.idle = 0; }
  onLanded() { this.landT = 0; }
  onFling(soot = true) { if (soot) this.sootT = 0; }

  update(dt, world, time) {
    const g = world.goblin;
    const { x, y, k } = world.goblinPos();
    this.throwT += dt;
    this.helloT += dt;
    this.laughT += dt;
    this.drinkT += dt;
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
    let pose = null;                     // from the second sheet, instead of a frame from the first
    if (g.mode !== 'idle' || world.dead) { this.idle = 0; this.antic = null; }
    if (g.mode === 'hop' && k < 1) {
      lift = Math.sin(k * Math.PI) * 0.42;
      sy = 1 + Math.sin(k * Math.PI) * 0.12;
      sx = 2 - sy;
      turn = -0.13 * Math.sin(k * Math.PI);
      frame = FRAMES.hop;
    } else if (g.mode === 'run') {
      // Scurrying: quick low bounds, leaning into it.
      const stride = Math.abs(Math.sin(time * 15));
      lift = stride * 0.15;
      sy = 0.94 + stride * 0.12;
      sx = 2 - sy;
      turn = -0.24;
      frame = Math.floor(time * 15 / Math.PI) % 2 ? FRAMES.hop : FRAMES.stand;
    } else if (this.drinkT < GULP && !world.dead && g.mode === 'idle') {
      const gulp = Math.abs(Math.sin(this.drinkT * 9));
      sy = 1 + gulp * 0.05;
      sx = 2 - sy;
      turn = 0.06;
      pose = POSES.drink;
    } else if (this.laughT < this.laughs && !world.dead) {
      const k = Math.min(1, (this.laughs - this.laughT) / 0.2);
      const ha = Math.abs(Math.sin(this.laughT * 17));
      lift = ha * 0.07 * k;
      sy = 1 - ha * 0.13 * k;
      sx = 1 + ha * 0.1 * k;
      turn = ha * 0.07 * k;
      pose = POSES.laugh;
    } else if (g.mode === 'bump') {
      const n = Math.sin(Math.min(1, k * 2) * Math.PI) * 0.18;
      px += g.face[0] * n;
      pz += g.face[1] * n;
      sx = 1 - n * 0.6;
    } else if (g.mode === 'fling') {
      lift = Math.sin(k * Math.PI) * 1.9;
      turn = -k * Math.PI * 4;
      pose = POSES.fling;
    } else if (world.dead) {
      if (this.deadT === null) { this.deadT = 0; this.onDead(px, (SIZE * (0.5 - FOOT)) / Math.cos(PITCH), pz, SIZE * 1.25); }
      this.deadT += dt;
      if (this.deadT < HIDDEN) px += Math.sin(this.deadT * 70) * 0.03;
    } else {
      sy = 1 + Math.sin(time * 5) * 0.018;
      const a = this.fool(dt);
      if (a) {
        ({ lift = 0, turn = 0, sx = 1, sy = sy, frame = FRAMES.stand, flip: mirror = 1, juggle = false, pose = null } = a);
        px += Math.cos(YAW) * (a.dx || 0);
        pz -= Math.sin(YAW) * (a.dx || 0);
      }
    }
    const hover = this.flutter(dt, g, world);
    lift += hover;
    if (g.mode !== 'fling' && this.landT < 0.16) {
      const q = Math.sin((this.landT / 0.16) * Math.PI) * 0.2;
      sy *= 1 - q;
      sx *= 1 + q;
    }
    if (this.throwT < 0.24 && g.mode !== 'fling') {
      frame = FRAMES.throw;
      pose = null;
      turn += Math.sin((this.throwT / 0.24) * Math.PI) * -0.22;
    }
    if (world.party && !world.dead && g.mode !== 'fling') turn += Math.sin(time * 3.1) * 0.13;   // tipsy
    // The skull cloud blows away to show it sitting there in tears. Running out of bombs
    // in a puzzle is no better.
    if (!world.dead) this.deadT = null;
    this.crying = this.deadT > HIDDEN || (world.over && !world.dead && !world.champion && g.mode === 'idle');
    this.ring.visible = !this.crying;
    const woolly = g.sheep > 0 && !world.over;
    this.wool.offset.x = g.mode === 'hop' && k < 1 ? 1 / 4 : 0;
    const picture = this.crying ? this.down : woolly ? this.wool : pose !== null ? this.posed : this.map;
    if (this.mat.map !== picture) this.mat.map = this.ghost.material.map = picture;
    if (this.crying) {
      const sob = this.calm ? 0 : Math.max(0, Math.sin(time * 2.2)) * Math.sin(time * 19);
      sy = 1 + sob * 0.035;
      sx = 1 - sob * 0.02;
      lift = -0.05;                         // sitting in the middle of its shadow
      turn = 0;
      mirror = 1;
      juggle = false;
    }
    // Far too much coffee, and every drink makes it worse.
    if (this.jitters && !world.over && !this.calm && !this.asleep) {
      const wired = 0.006 + 0.006 * Object.keys(world.drinks).length;
      px += (Math.random() - 0.5) * 2 * wired;
      turn += (Math.random() - 0.5) * 4 * wired;
      sy *= 1 + (Math.random() - 0.5) * 2 * wired;
    }
    // Which way the goblin faces on screen.
    const right = g.face[0] * Math.cos(YAW) - g.face[1] * Math.sin(YAW);
    if (Math.abs(right) > 0.01) this.flip = Math.sign(right);

    this.map.offset.x = frame / 4;
    this.posed.offset.x = (pose ?? 0) / 4;
    const scale = this.big * (this.crying ? SAT : 1);
    const size = SIZE * scale;
    const mid = size * 0.45;
    this.root.position.set(px, lift, pz);
    this.pos.set(px, lift, pz);
    this.spin.position.y = mid;
    const side = this.flip * mirror;
    this.spin.rotation.z = turn * side;
    this.spin.scale.set(sx * side, sy, 1);
    // Keep the feet planted while squashing.
    if (g.mode !== 'fling') this.spin.position.y = mid * sy;
    const h = size / Math.cos(PITCH);
    this.sprite.scale.setScalar(scale);
    this.ghost.scale.setScalar(scale);
    this.sprite.position.y = this.ghost.position.y = h / 2 - FOOT * h - mid;

    this.sprite.visible = !(g.safe && !world.dead && g.mode !== 'fling' && Math.sin(time * 40) > 0.4);
    const soot = this.crying ? 1 : world.dead ? 0.45 : this.sootT < 2 ? 0.3 + 0.7 * Math.max(0, (this.sootT - 1.2) / 0.8) : 1;
    // Each flash of the goblin sends its ring rippling in from outside.
    const beat = this.helloT / HELLO.each;
    const flash = beat < HELLO.flashes ? 1 - (beat % 1) : 0;
    const glow = soot + (flash > 0.5 ? (this.calm ? 0.8 : 3) : 0);
    for (const m of [this.mat, this.ghost.material, this.wingMat]) m.color.setRGB(glow, glow, glow);
    if (this.wingAt) {
      const at = this.crying ? this.wingAt[4] : pose !== null ? this.posedWings?.[pose] : this.wingAt[frame];
      const [x, y] = at || [0, 0];
      for (const w of this.wings) { w.position.set((x - 0.5) * size, (1 - y - FOOT) * h - mid, -0.04); w.visible = !!at && this.sprite.visible && !woolly; }
    }
    this.ring.scale.setScalar(1 + (this.calm ? 0.5 : 2) * flash ** 2);

    const [hx, hy] = this.hands[frame] || this.hands[FRAMES.throw];
    const showHeld = this.sprite.visible && g.mode !== 'fling' && this.throwT > 0.24 && pose === null && !this.crying && world.readyToThrow(world.selected);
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
      m.position.set((hx - 0.5) * size, (1 - hy - FOOT) * h - mid - 0.1, 0.08);
    }
    this.shadow.position.set(px, 0.02, pz);
    this.ring.material.color.set(world.drinking('stout') ? 0xb58cf0 : this.tint);
    this.ring.position.set(px, 0.045, pz);
    this.shadow.scale.setScalar(1 - Math.min(0.5, Math.max(0, lift) * 0.3));
  }
}
