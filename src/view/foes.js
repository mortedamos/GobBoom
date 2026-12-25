// Painted enemies, posed in code: hopping, rearing, aiming, casting, reeling.
import * as THREE from 'three';
import { CHARGE_STEP, ENEMIES, FALL_TIME } from '../data/tuning.js';
import { PITCH, YAW } from './stage.js';
import { brighten } from './goblin.js';

const FOOT = 9 / 128;
const LOOK = {
  knight: { size: 2.25, stand: 0, act: 1 },
  dwarf: { size: 1.7, stand: 0, act: 1 },
  wizard: { size: 1.85, stand: 0, act: 1 },
  archer: { size: 1.7, stand: 0, act: 1 },
  longbow: { size: 1.85, stand: 0, act: 1 },
  trouble: { size: 1.35, stand: 0, act: 2 },
  // In the graveyard. faces: -1 for pictures that look left.
  shadowsteed: { size: 2.2, stand: 3, act: 1, faces: -1 },
  skeleton: { size: 1.75, stand: 0, act: 1 },
  wisp: { size: 1.35, stand: 0, act: 2, floats: 0.35 },
  bonearcher: { size: 1.7, stand: 0, act: 1 },
  digger: { size: 1.65, stand: 0, act: 1 },
};
const UNDEAD = { knight: 'shadowsteed', dwarf: 'skeleton', wizard: 'wisp', archer: 'bonearcher', longbow: 'bonearcher', trouble: 'digger' };
export const SKINS = Object.keys(LOOK);

export class EnemyViews {
  constructor(stage, fx, images) {
    this.stage = stage;
    this.fx = fx;
    this.views = new Map();
    this.flying = [];
    this.art = {};
    for (const [type, image] of Object.entries(images)) {
      const map = new THREE.CanvasTexture(brighten(image));
      map.colorSpace = THREE.SRGBColorSpace;
      const h = LOOK[type].size / Math.cos(PITCH);
      const frames = [0, 1, 2, 3].map((f) => {
        const g = new THREE.PlaneGeometry(LOOK[type].size, h);
        g.translate(0, h / 2 - FOOT * h, 0);          // feet at the origin
        const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + f) / 4);
        return g;
      });
      this.art[type] = {
        frames,
        mat: new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.35 }),
        ghost: new THREE.MeshBasicMaterial({
          map, transparent: true, alphaTest: 0.35, opacity: 0.4, depthFunc: THREE.GreaterDepth, depthWrite: false,
        }),
      };
    }
    this.shadowGeo = new THREE.CircleGeometry(0.4, 20).rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.MeshBasicMaterial({ color: 0x1c3a1c, transparent: true, opacity: 0.4, depthWrite: false });
    this.pipGeo = new THREE.CircleGeometry(0.09, 12);
    this.pipBack = new THREE.MeshBasicMaterial({ color: 0x2a1b2e, depthTest: false, transparent: true });
    this.pipOn = new THREE.MeshBasicMaterial({ color: 0xff4256, depthTest: false, transparent: true });
    this.pipOff = new THREE.MeshBasicMaterial({ color: 0x6d5a72, depthTest: false, transparent: true });
    // Where the next enemy will appear.
    this.markGeo = new THREE.RingGeometry(0.3, 0.44, 4).rotateX(-Math.PI / 2);
    this.markMat = new THREE.MeshBasicMaterial({ color: 0xff3b4a, transparent: true, depthWrite: false });
  }

  add(e, terrain) {
    const skin = (terrain === 'graveyard' && UNDEAD[e.type]) || e.type;
    const { frames, mat, ghost } = this.art[skin];
    const root = new THREE.Group();
    const lean = new THREE.Group();
    const sprite = new THREE.Mesh(frames[0], mat);
    sprite.renderOrder = 2;
    const behind = new THREE.Mesh(frames[0], ghost);
    behind.renderOrder = 3;
    lean.add(sprite, behind);
    lean.rotation.order = 'YXZ';
    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    if (e.type === 'knight') shadow.scale.setScalar(1.4);
    const mark = new THREE.Mesh(this.markGeo, this.markMat);
    const pips = new THREE.Group();
    const max = ENEMIES[e.type].health;
    for (let i = 0; i < (max > 1 ? max : 0); i++) {
      const back = new THREE.Mesh(this.pipGeo, this.pipBack);
      back.scale.setScalar(1.5);
      const dot = new THREE.Mesh(this.pipGeo, this.pipOn);
      back.renderOrder = 6;
      dot.renderOrder = 7;
      back.position.x = dot.position.x = (i - (max - 1) / 2) * 0.27;
      pips.add(back, dot);
    }
    root.add(lean, shadow, mark, pips);
    this.stage.scene.add(root);
    const v = { root, lean, sprite, behind, shadow, mark, pips, flip: 1, wobble: 9, skin, big: skin === 'bonearcher' && e.type === 'longbow' ? 1.18 : 1 };
    this.views.set(e.id, v);
    return v;
  }

  frame(v, n) { v.sprite.geometry = v.behind.geometry = this.art[v.skin].frames[n]; }

  sync(world, dt, time) {
    const seen = new Set();
    for (const e of world.foes.list) {
      seen.add(e.id);
      this.pose(this.views.get(e.id) || this.add(e, world.terrain), e, world, dt, time);
    }
    for (const [id, v] of this.views) {
      if (seen.has(id)) continue;
      this.stage.scene.remove(v.root);
      this.views.delete(id);
    }
    this.flying = this.flying.filter((f) => this.fly(f, dt));
  }

  pose(v, e, world, dt, time) {
    const p = world.foes.pos(e);
    const look = LOOK[v.skin];
    const arriving = e.state === 'arrive';
    v.root.position.set(this.stage.x(p.x), 0, this.stage.x(p.y));
    v.lean.visible = v.shadow.visible = v.pips.visible = !arriving;
    v.mark.visible = arriving;
    if (arriving) {
      v.mark.position.y = 0.05;
      v.mark.rotation.y = time * 3;
      v.mark.scale.setScalar(1.2 + Math.sin(time * 12) * 0.2);
      return;
    }
    v.wobble += dt;
    const now = e.turns <= 1;              // the attack lands this turn
    const up = Math.min(1, e.t * 5);
    let lift = 0;
    let turn = 0;
    let sx = 1;
    let sy = 1 + Math.sin(time * 4 + e.id) * 0.015;
    let frame = look.stand;
    if (e.state === 'move' && p.k < 1) {
      lift = Math.sin(p.k * Math.PI) * 0.3;
      turn = Math.sin(p.k * Math.PI) * -0.08;
    } else if (e.state === 'windup' || e.state === 'cast') {
      frame = look.act;
      if (e.type === 'knight') {
        turn = 0.42 * up + Math.sin(time * 9) * 0.03;      // rears up
        lift = 0.14 * up;
      } else if (e.type === 'wizard') {
        lift = 0.18 + Math.sin(time * 6) * 0.06;
        this.castGlow(v, e, now, dt);
      } else if (e.marks.length) {
        turn = -0.1 * up;                                  // leans back to draw
      } else {
        sx = 1 + Math.sin(time * 40) * (now ? 0.012 : 0);
      }
    } else if (e.state === 'charge') {
      turn = -0.16;
      lift = Math.abs(Math.sin((time * Math.PI) / CHARGE_STEP / 1.5)) * 0.2;
      sx = 1.08;
    } else if (e.state === 'toss' && e.t < 0.6) {
      frame = look.act;
      turn = -Math.sin(Math.min(1, e.t / 0.35) * Math.PI) * 0.25;
    } else if (e.state === 'stunned') {
      turn = Math.sin(time * 9) * 0.12;
      this.stars(v, time, dt, look.size);
    }
    if (v.wobble < 0.4) { const w = Math.sin(v.wobble * 45) * (0.4 - v.wobble); sx += w; sy -= w; }

    // Every picture faces right; mirror it to face the other way on screen.
    const right = e.dir[0] * Math.cos(YAW) - e.dir[1] * Math.sin(YAW);
    if (Math.abs(right) > 0.01) v.flip = Math.sign(right) * (look.faces || 1);
    if (look.floats) lift += look.floats + Math.sin(time * 2.6 + e.id) * 0.08;
    v.lean.position.y = lift;
    v.lean.rotation.set(0, YAW, turn * v.flip * (look.faces || 1));
    v.lean.scale.set(sx * v.flip * v.big, sy * v.big, 1);
    this.frame(v, frame);
    v.shadow.position.y = 0.02;
    v.pips.position.y = look.size * 1.12 * v.big;
    v.pips.quaternion.copy(this.stage.camera.quaternion);
    v.pips.children.forEach((m, i) => { if (i % 2) m.material = (i - 1) / 2 < e.health ? this.pipOn : this.pipOff; });
  }

  // Sparks at the staff, more of them on the last turn, then the falling fireball.
  castGlow(v, e, now, dt) {
    const { x, z } = v.root.position;
    if (Math.random() < dt * (now ? 40 : 12)) this.fx.bit(this.fx.sparks, x + v.flip * 0.5, 1.5, z, 0.8, 2, 0.1, 0.4, 0x7dffb8);
    if (e.state === 'cast') {
      this.fx.puff(this.stage.x(e.mark.x), 0.4 + (1 - e.t / FALL_TIME) * 8, this.stage.x(e.mark.y), 0, 1.5, 0, 0.42, 0.13, 0x2fe08a);
    }
  }

  stars(v, time, dt, size) {
    if (Math.random() > dt * 28) return;
    const { x, z } = v.root.position;
    const a = time * 9;
    this.fx.bit(this.fx.sparks, x + Math.cos(a) * 0.45, size * 0.95, z + Math.sin(a) * 0.45, 0.2, 1.6, 0.13, 0.35, 0xffe14d);
  }

  wobble(id) { const v = this.views.get(id); if (v) v.wobble = 0; }

  clear() {
    for (const v of [...this.views.values(), ...this.flying]) this.stage.scene.remove(v.root);
    this.views.clear();
    this.flying = [];
  }

  // Straight down into the water.
  sink(enemy) {
    const v = this.views.get(enemy.id);
    if (!v) return;
    this.views.delete(enemy.id);
    v.pips.visible = v.shadow.visible = v.mark.visible = false;
    this.flying.push({ ...v, t: 0.5, vx: 0, vy: 2.5, vz: 0, spin: 2.5 });
  }

  launch(enemy, from) {
    const v = this.views.get(enemy.id);
    if (!v) return;
    this.views.delete(enemy.id);
    v.pips.visible = v.shadow.visible = v.mark.visible = false;
    let dx = enemy.x - from.x;
    let dz = enemy.y - from.y;
    if (!dx && !dz) { dx = Math.random() - 0.5; dz = Math.random() - 0.5; }
    const n = Math.hypot(dx, dz) || 1;
    const s = 3 + Math.random() * 2;
    this.flying.push({ ...v, t: 0, vx: (dx / n) * s, vy: 10 + Math.random() * 3, vz: (dz / n) * s, spin: (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 5) });
  }

  fly(f, dt) {
    f.t += dt;
    f.vy -= 20 * dt;
    f.root.position.x += f.vx * dt;
    f.root.position.y += f.vy * dt;
    f.root.position.z += f.vz * dt;
    f.lean.rotation.z += f.spin * dt;
    f.root.scale.setScalar(Math.max(0.01, 1 - Math.max(0, f.t - 0.7) * 1.8));
    if (f.t < 1.2) return true;
    this.stage.scene.remove(f.root);
    return false;
  }
}
