// Deer, rabbits and birds minding their own business outside the arena, until
// something goes bang. The animals are Kingdom Marches art.
import * as THREE from 'three';
import { PITCH, YAW } from './stage.js';
import { makeBird } from './models.js';

const R = Math.random;
const KINDS = {
  deer: { size: 1.7, foot: 14 / 128, run: 6, room: 1.1 },
  stag: { size: 1.75, foot: 14 / 128, run: 6, room: 1.1 },
  rabbit: { size: 0.62, foot: 8 / 128, run: 4.5, room: 0.7 },
};
const HERDS = { meadow: ['deer', 'deer', 'stag', 'rabbit', 'rabbit'], winter: ['stag', 'deer', 'rabbit'], graveyard: [], castle: [], jungle: [], tavern: [], ship: [], dungeon: [], factory: [], tabletop: [] };
const FLOCKS = { meadow: 3, winter: 2, graveyard: 3, castle: 2, jungle: 4, tavern: 3, ship: 3, dungeon: 0, factory: 0, tabletop: 0 };
const FEATHERS = { meadow: 0x6b5444, winter: 0xb5493a, graveyard: 0x23222a, castle: 0x8d92a3, tavern: 0x8d92a3, ship: 0xf4f4f0, jungle: [0xd8382f, 0x2f7fd0, 0x3fae49] };       // parrots

export class Wildlife {
  constructor(stage, images) {
    this.stage = stage;
    this.animals = [];
    this.birds = [];
    this.art = {};
    for (const [kind, image] of Object.entries(images)) {
      const map = new THREE.CanvasTexture(image);
      map.colorSpace = THREE.SRGBColorSpace;
      const { size, foot } = KINDS[kind];
      const h = size / Math.cos(PITCH);
      this.art[kind] = {
        mat: new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.35 }),
        frames: [0, 1, 2, 3].map((f) => {
          const g = new THREE.PlaneGeometry(size, h).translate(0, h / 2 - foot * h, 0);
          const uv = g.attributes.uv;
          for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + f) / 4);
          return g;
        }),
      };
    }
    this.shadowGeo = new THREE.CircleGeometry(0.3, 16).rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.MeshBasicMaterial({ color: 0x1c3a1c, transparent: true, opacity: 0.3, depthWrite: false });
  }

  build(world) {
    for (const a of [...this.animals, ...this.birds]) this.stage.scene.remove(a.root);
    this.terrain = world.terrain;
    this.animals = HERDS[world.terrain].map((kind) => this.animal(kind)).filter(Boolean);
    this.birds = [];
    for (let i = 0; i < FLOCKS[world.terrain]; i++) {
      const at = this.perch();
      if (at) for (let j = 0; j < 3 + Math.floor(R() * 2); j++) this.bird(at);
    }
  }

  // Somewhere birds can settle: open ground, a castle's far parapets or a ship's far rails.
  perch() {
    if (!['castle', 'ship'].includes(this.terrain)) return this.stage.clearing(0.5);
    const { ex, ez, lanes } = this.stage;
    if (this.terrain === 'ship') {              // the far rail with the gate in it, away from the gate itself
      const [c, left] = lanes.find(([, , out]) => out < 0) || [0, false];
      const reach = left ? ez : ex;
      const along = (c > 0 ? -1 : 1) * reach * (0.25 + R() * 0.55);
      return left ? [-ex, this.stage.mid + along, 0.54, true] : [along, this.stage.mid - ez, 0.54];
    }
    return R() < 0.5 ? [(R() - 0.5) * ex * 1.6, this.stage.mid - ez, 0.66] : [-ex, this.stage.mid + (R() - 0.5) * ez * 1.6, 0.66, true];
  }

  animal(kind) {
    const at = this.stage.clearing(KINDS[kind].room);
    if (!at) return null;
    const { mat, frames } = this.art[kind];
    const root = new THREE.Group();
    const body = new THREE.Mesh(frames[0], mat);
    body.rotation.y = YAW;
    body.renderOrder = 2;
    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    shadow.position.y = 0.01;
    shadow.scale.setScalar(KINDS[kind].size * 0.75);
    root.add(body, shadow);
    root.position.set(at[0], 0, at[1]);
    this.stage.scene.add(root);
    return { kind, root, body, frames, home: at, to: null, speed: 0, wait: 2 + R() * 6, look: R() * 3, flip: R() < 0.5 ? 1 : -1, away: 0, t: R() * 9 };
  }

  // at: x, z, how high, and whether that is a rail running along z.
  bird(at) {
    const spread = at[2] ? 0.1 : 0.9;
    const colors = [FEATHERS[this.terrain]].flat();
    const root = makeBird(colors[Math.floor(R() * colors.length)]);
    root.position.set(at[0] + (R() - 0.5) * (at[3] ? spread : 0.9), at[2] || 0, at[1] + (R() - 0.5) * (at[3] ? 0.9 : spread));
    root.rotation.y = R() * 6;
    this.stage.scene.add(root);
    this.birds.push({ root, floor: at[2] || 0, state: 'peck', t: R() * 3, v: new THREE.Vector3(), from: null, to: null });
  }

  // Bigger blasts carry further.
  spook(x, z, size) {
    const reach = 5.5 + size * 0.22;
    for (const a of this.animals) {
      const dx = a.root.position.x - x;
      const dz = a.root.position.z - z;
      const n = Math.hypot(dx, dz) || 1;
      if (n > reach || a.away > 0) continue;
      a.away = 10 + R() * 9;
      a.to = [a.root.position.x + (dx / n) * 17, a.root.position.z + (dz / n) * 17];
      a.speed = KINDS[a.kind].run * (0.85 + R() * 0.3);
    }
    for (const b of this.birds) {
      const p = b.root.position;
      const n = Math.hypot(p.x - x, p.z - z) || 1;
      if (b.state !== 'peck' || n > reach + 3) continue;
      b.state = 'flee';
      b.t = -R() * 0.35;
      b.v.set(((p.x - x) / n) * 4 + R() * 3 - 1.5, 3.4 + R() * 1.4, ((p.z - z) / n) * 4 + R() * 3 - 1.5);
    }
  }

  update(dt, time) {
    for (const a of this.animals) this.live(a, dt);
    for (const b of this.birds) this.fly(b, dt, time);
  }

  live(a, dt) {
    a.t += dt;
    const p = a.root.position;
    let lift = 0;
    let lean = 0;
    if (a.to) {
      const dx = a.to[0] - p.x;
      const dz = a.to[1] - p.z;
      const n = Math.hypot(dx, dz);
      const step = Math.min(n, a.speed * dt);
      if (n < 0.05) { a.to = null; a.wait = 4 + R() * 8; } else { p.x += (dx / n) * step; p.z += (dz / n) * step; }
      const right = dx * Math.cos(YAW) - dz * Math.sin(YAW);
      if (Math.abs(right) > 0.05) a.flip = Math.sign(right);
      const pace = a.kind === 'rabbit' ? 9 : 6 + a.speed * 0.8;
      lift = Math.abs(Math.sin(a.t * pace)) * (a.speed > 3 ? 0.42 : 0.1);
      lean = Math.cos(a.t * pace) * (a.speed > 3 ? 0.12 : 0.04);
    } else if (a.away > 0) {
      if ((a.away -= dt) <= 0) { a.to = a.home; a.speed = 1.6; }
    } else {
      // Nibble, look about, and now and then amble somewhere close by.
      if ((a.look -= dt) <= 0) { a.look = 1.2 + R() * 3; a.body.geometry = a.frames[Math.floor(R() * 4)]; if (R() < 0.2) a.flip *= -1; }
      if ((a.wait -= dt) <= 0) {
        a.wait = 5 + R() * 9;
        const x = a.home[0] + (R() - 0.5) * 3;
        const z = a.home[1] + (R() - 0.5) * 3;
        if (this.stage.isClear(x, z, KINDS[a.kind].room)) { a.to = [x, z]; a.speed = 0.9; }
      }
    }
    a.body.position.y = lift;
    a.body.rotation.z = lean * a.flip;
    a.body.scale.x = a.flip;
  }

  fly(b, dt) {
    b.t += dt;
    const { position: p, rotation, userData } = b.root;
    let flap = 0;
    if (b.state === 'peck') {
      const hop = Math.sin(b.t * 2.3 + p.x * 5);
      rotation.x = hop > 0.55 ? 0.7 : 0;
      p.y = b.floor + Math.max(0, Math.sin(b.t * 1.1 + p.z * 3) - 0.93) * 1.3;
      if (R() < dt * 0.25) rotation.y += R() * 2 - 1;
    } else if (b.state === 'flee') {
      if (b.t < 0) return;
      rotation.x = -0.25;
      flap = 1;
      p.addScaledVector(b.v, dt);
      rotation.y = Math.atan2(b.v.x, b.v.z);
      if (b.t > 3.5) { b.state = 'gone'; b.t = 0; b.back = 7 + R() * 9; b.root.visible = false; }
    } else if (b.state === 'gone') {
      if (b.t < b.back) return;
      const at = this.perch();
      if (!at) { b.t = 0; return; }
      b.floor = at[2] || 0;
      b.to = new THREE.Vector3(at[0] + R() * 0.6, b.floor, at[1] + (b.floor ? 0 : R() * 0.6));
      b.from = b.to.clone().add(new THREE.Vector3(R() * 16 - 8, 9, -9 - R() * 5));
      b.state = 'return';
      b.t = 0;
      b.root.visible = true;
    } else {
      const k = Math.min(1, b.t / 3.2);
      const ease = 1 - (1 - k) ** 2;
      p.lerpVectors(b.from, b.to, ease);
      rotation.x = 0;
      rotation.y = Math.atan2(b.to.x - b.from.x, b.to.z - b.from.z);
      flap = 1;
      if (k >= 1) { b.state = 'peck'; b.t = 0; }
    }
    const a = flap ? Math.sin(b.t * 34 + p.x) * 1.0 : 1.45;       // folded when grounded
    userData.wings[0].rotation.z = a;
    userData.wings[1].rotation.z = -a;
  }
}
