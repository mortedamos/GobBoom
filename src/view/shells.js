// What the monsters lob: the Ogre's boulder, which it lifts over its head first, and
// Bombard Bob's shells. The rules in world.shots say when each one lands.
import * as THREE from 'three';
import { SHOT_TIME } from '../data/tuning.js';
import { part, model } from './toon.js';

const ROCK = [0x8a8794, 0xa3a0ac, 0x74717f];
const lump = (r) => new THREE.IcosahedronGeometry(r, 1);
const makeRock = model([
  part(lump(0.42), ROCK[0], { s: [1.1, 0.92, 1], skin: 'rock' }),
  part(lump(0.24), ROCK[1], { p: [0.26, 0.16, 0.16], skin: 'rock' }),
  part(lump(0.22), ROCK[2], { p: [-0.26, -0.12, 0.18], skin: 'rock' }),
  part(lump(0.2), ROCK[1], { p: [-0.1, 0.26, -0.2], skin: 'rock' }),
], 0.03);
const makeShell = model([
  part(new THREE.IcosahedronGeometry(0.24, 2), 0x3a3540, { skin: 'plain' }),
  part(new THREE.TorusGeometry(0.235, 0.045, 6, 18), 0xffa040, { r: [Math.PI / 2, 0, 0], skin: 'plain' }),
], 0.03);

const HEFT = 0.5;                       // seconds to get the boulder up
const PEAK = { boulder: 1.6, shell: 4.2 };     // how high above a straight line they go

export class Shells {
  constructor(stage, fx) {
    this.stage = stage;
    this.fx = fx;
    this.views = new Map();
  }

  view(id, kind) {
    let v = this.views.get(id);
    if (!v) {
      v = kind === 'boulder' ? makeRock() : makeShell();
      this.stage.scene.add(v);
      this.views.set(id, v);
    }
    return v;
  }

  // `stood(e)` is where a monster is drawn; `tall(e)` how high it reaches.
  sync(world, stood, tall, time, dt) {
    const seen = new Set();
    for (const e of world.foes.list) {
      if (e.plan !== 'boulder' || e.state !== 'windup' || e.sheep) continue;
      const at = stood(e);
      if (!at) continue;
      seen.add(`held${e.id}`);
      const v = this.view(`held${e.id}`, 'boulder');
      const k = Math.min(1, e.t / HEFT);
      const up = 1 - (1 - k) ** 3;
      v.position.set(at.x, 0.3 + (tall(e) - 0.3) * up, at.z + (1 - up) * 0.5);
      v.rotation.set(0.3, up * 1.2, k < 1 ? 0 : Math.sin(time * 26) * 0.05);
    }
    for (const s of world.shots) {
      if (s.t > SHOT_TIME) continue;                    // still in the barrel
      seen.add(s.id);
      const v = this.view(s.id, s.kind);
      const k = 1 - Math.max(0, s.t) / SHOT_TIME;
      const [x, z] = [this.stage.x(s.foe.x), this.stage.x(s.foe.y)];
      const from = s.kind === 'boulder' ? tall(s.foe) : 1.3;
      v.position.set(x + (this.stage.x(s.x) - x) * k, from + (0.25 - from) * k + Math.sin(k * Math.PI) * PEAK[s.kind], z + (this.stage.x(s.y) - z) * k);
      v.rotation.set(k * 7, k * 3, k * 4);
      if (s.kind === 'shell' && Math.random() < dt * 40) this.fx.vapour.add(v.position.x, v.position.y, v.position.z, 0.13, 0.6, { rise: 0.2, drift: 0.1, strength: 0.5, tint: 0x7d747b });
    }
    for (const [id, v] of this.views) if (!seen.has(id)) { v.removeFromParent(); this.views.delete(id); }
  }

  clear() { for (const v of this.views.values()) v.removeFromParent(); this.views.clear(); }
}
