// Painted enemies, posed in code: hopping, rearing, aiming, casting, reeling.
import * as THREE from 'three';
import { makeGlow, shine } from './flair.js';
import { CHARGE_STEP, ENEMIES, FALL_TIME } from '../data/tuning.js';
import { GOBLINS, PLAYABLE } from '../data/goblins.js';
import { MONSTERS } from '../data/bosses.js';
import { PITCH, YAW } from './stage.js';
import { brighten } from './goblin.js';
import { Auras } from './auras.js';
import { Roots } from './roots.js';
import { Shells } from './shells.js';
import { HIDDEN } from './skull.js';
import { BASE, glaze, handle, makeBase } from './mini.js';

const NEARER = 0.55;                  // how far the Dragon is brought towards the camera
const FOOT = 9 / 128;                  // where the feet are, up from the bottom of a picture, unless its look has `feet`
const LOOK = {
  knight: { size: 2.25, stand: 0, act: 1 },
  dwarf: { size: 1.7, stand: 0, act: 1 },
  wizard: { size: 1.85, stand: 0, act: 1 },
  archer: { size: 1.7, stand: 0, act: 1 },
  longbow: { size: 1.85, stand: 0, act: 1 },
  trouble: { size: 1.35, stand: 0, act: 2 },
  titan: { size: 2.5, stand: 0, act: 2 },
  ice: { size: 2.05, stand: 0, act: 2 },
  flame: { size: 2.05, stand: 0, act: 2 },
  // In the graveyard. faces: -1 for pictures that look left.
  shadowsteed: { size: 2.2, stand: 3, act: 1, faces: -1 },
  skeleton: { size: 1.75, stand: 0, act: 1 },
  wisp: { size: 1.35, stand: 0, act: 2, floats: 0.35 },
  bonearcher: { size: 1.7, stand: 0, act: 1 },
  digger: { size: 1.65, stand: 0, act: 1 },
  // What Grizzleghast turns them into. The chicken is on the same sheet.
  sheep: { size: 1.3, stand: 0, act: 1 },
  ...MONSTERS,
};
const UNDEAD = { knight: 'shadowsteed', dwarf: 'skeleton', wizard: 'wisp', archer: 'bonearcher', longbow: 'bonearcher', trouble: 'digger' };
export const SKINS = Object.keys(LOOK);
// The other goblins, as bosses: half as big again as the one you play.
const BIG = 1.6;
for (const id of PLAYABLE) LOOK[`goblin_${id}`] = { size: BIG * GOBLINS[id].size, stand: 0, act: 1 };
const WING = { size: 0.58, root: [0.05, 0.77], droop: 0.42 };      // Laurel's: see goblin.js
const SKY = 9;                   // how high the Dragon goes
const DIVE = 0.2;
const GLITTER = [0xff6fc4, 0xb87bff, 0xffe066, 0x74e4ff, 0xffffff];
export class EnemyViews {
  // downs: each goblin in tears, for a boss that has been beaten.
  constructor(stage, fx, images, downs, wing) {
    this.stage = stage;
    this.fx = fx;
    this.auras = new Auras(stage, fx);
    this.roots = new Roots(stage, fx);
    this.shells = new Shells(stage, fx);
    this.views = new Map();
    this.flying = [];
    this.dying = [];
    this.tongues = [];
    this.beaten = [];        // bosses having a good cry, until you leave
    this.downs = downs;
    this.wing = wing;
    this.art = {};
    for (const [type, image] of Object.entries(images)) {
      const map = new THREE.CanvasTexture(brighten(image));
      map.colorSpace = THREE.SRGBColorSpace;
      const h = LOOK[type].size / Math.cos(PITCH);
      const frames = [0, 1, 2, 3].map((f) => {
        const g = new THREE.PlaneGeometry(LOOK[type].size, h);
        g.translate(0, h / 2 - (LOOK[type].feet?.[f] ?? FOOT) * h, 0);          // feet at the origin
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
    const skin = MONSTERS[e.who] ? e.who : e.who ? `goblin_${e.who}` : (terrain === 'graveyard' && UNDEAD[e.type]) || e.type;
    const root = new THREE.Group();
    const lean = new THREE.Group();
    const { frames, mat, ghost } = this.art[skin];
    const sprite = new THREE.Mesh(frames[0], mat);
    sprite.renderOrder = 2;
    const behind = new THREE.Mesh(frames[0], ghost);
    behind.renderOrder = 3;
    lean.add(sprite, behind);
    lean.rotation.order = 'YXZ';
    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    if (e.type === 'knight' || e.type === 'titan') shadow.scale.setScalar(1.4);
    const mark = new THREE.Mesh(this.markGeo, this.markMat);
    const pips = new THREE.Group();
    const max = e.who ? 0 : ENEMIES[e.type].health;       // a boss has a bar at the top instead
    for (let i = 0; i < (max > 1 ? max : 0); i++) {
      const back = new THREE.Mesh(this.pipGeo, this.pipBack);
      back.scale.setScalar(1.5);
      const dot = new THREE.Mesh(this.pipGeo, this.pipOn);
      back.renderOrder = 6;
      dot.renderOrder = 7;
      back.position.x = dot.position.x = (i - (max - 1) / 2) * Math.min(0.27, 1.75 / max);
      pips.add(back, dot);
    }
    root.add(lean, shadow, mark, pips);
    this.stage.scene.add(root);
    const v = { root, lean, sprite, behind, shadow, mark, pips, flip: 1, wobble: 9, skin, own: skin, big: skin === 'bonearcher' && e.type === 'longbow' ? 1.18 : 1 };
    if (terrain === 'tabletop') this.mount(v, e);
    else if (e.type === 'ice' || e.type === 'flame') this.auras.add(v, e.type);
    // A big one's near foot reaches below its middle. Straight towards the camera, which
    // doesn't move it on the screen, it clears the ground it would otherwise sink into.
    if (e.wide) for (const m of [v.sprite, v.behind]) { m.position.y += NEARER * Math.sin(PITCH); m.position.z += NEARER * Math.cos(PITCH); }
    if (e.who) this.costume(v, e);
    this.views.set(e.id, v);
    return v;
  }

  // On the tabletop: varnished, and on a base.
  mount(v, e) {
    v.radius = e.wide ? 1 : MONSTERS[e.who] ? Math.min(0.56, 0.16 + 0.22 * MONSTERS[e.who].size) : ['knight', 'titan'].includes(e.type) ? 0.56 : 0.46;
    v.base = makeBase(v.radius, e.wide);
    v.root.add(v.base);
    v.sprite.position.y = v.behind.position.y = BASE;
    this.paint(v);
  }
  // Under the figure's feet, however it is held.
  seat(v) {
    if (!v.base) return;
    v.base.visible = v.lean.visible;
    v.base.position.copy(v.lean.position);
    v.base.rotation.set(0, YAW, v.lean.rotation.z);
  }
  paint(v) {
    const art = this.art[v.skin];
    v.sprite.material = v.base ? (art.plastic ||= glaze(art.mat)) : art.mat;
    v.behind.material = art.ghost;
  }

  // The Bishop's glow, for as long as his gods will save him, and Laurel's wings.
  costume(v, e) {
    v.shadow.scale.setScalar(e.wide ? 2.05 : MONSTERS[e.who] ? Math.min(1.7, 0.3 + 0.62 * MONSTERS[e.who].size) : 1.15);
    const { size } = LOOK[v.skin];
    if (e.who === 'stabscotch') {
      v.glow = makeGlow();
      v.root.add(v.glow);
    }
    if (e.who !== 'laurel') return;
    if (!this.wingMat) {
      const map = new THREE.CanvasTexture(brighten(this.wing, 1.08));
      map.colorSpace = THREE.SRGBColorSpace;
      this.wingMat = new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide });
      const tall = 1 / Math.cos(PITCH);
      this.wingGeo = new THREE.PlaneGeometry(1, tall).translate(0.5 - WING.root[0], (WING.root[1] - 0.5) * tall, 0);
    }
    v.wings = [1, -1].map((side) => {
      const m = new THREE.Mesh(this.wingGeo, this.wingMat);
      m.scale.set(side * WING.size * size, WING.size * size, 1);
      m.renderOrder = 1;
      v.lean.add(m);
      return m;
    });
  }

  // Everything about a boss that moves by itself.
  dressBoss(v, e, frame, size, dt, time) {
    const { x, z } = v.root.position;
    const spark = (color, rise, life, up = 0.3 + Math.random() * 1.2) => this.fx.bit(this.fx.sparks, x + (Math.random() - 0.5) * 0.9, up, z + (Math.random() - 0.5) * 0.4, 0.2, rise, 0.07, life, color);
    if (v.glow) {
      shine(v.glow, e.blessed && !e.sheep ? 1 : 0, size, time);
    }
    if (v.wings) {
      const [wx, wy] = GOBLINS.laurel.wings[frame];
      const h = size / Math.cos(PITCH);
      const beat = v.base ? 0 : Math.cos(time * 38);
      v.wings.forEach((w, i) => {
        const side = i ? -1 : 1;
        w.visible = !e.sheep;
        w.position.set((wx - 0.5) * size, (1 - wy - FOOT) * h + (v.base ? BASE : 0), -0.04);
        w.scale.x = side * WING.size * size * (0.86 + beat * 0.17);
        w.rotation.z = -side * (WING.droop + beat * 0.13);
      });
      if (!v.base && Math.random() < dt * 14) spark(GLITTER[Math.floor(Math.random() * GLITTER.length)], 0.4, 0.9);
    }
    if (e.sheep || v.base) return;
    const smoke = (up, tint, strength = 0.6) => this.fx.vapour.add(x + (Math.random() - 0.5) * 0.5, up, z, 0.16, 1.4, { rise: 0.7, drift: 0.16, strength, tint });
    if (e.who === 'giltmaw' && !e.posing) {
      if (Math.random() < dt * 5) spark(0xffd23e, 1.4, 0.6);
      if (e.belly && Math.random() < dt * 22) { smoke(size * 0.5, 0x5a525a); spark(0xff7a1e, 2.6, 0.5); }
    }
    if (e.who === 'dragon' && e.state === 'windup' && !e.aloft && Math.random() < dt * 12) smoke(size * 0.65, 0x6b6068);
    if (e.who === 'mycomancer' && Math.random() < dt * 9) spark(Math.random() > 0.5 ? 0xd99be8 : 0xffe9a8, 0.5, 1.1, size * (0.4 + Math.random() * 0.4));
    if (e.who === 'bombard' && Math.random() < dt * (e.state === 'stunned' ? 14 : e.state === 'windup' ? 7 : 1.5)) smoke(size * 0.6, e.state === 'stunned' ? 0xe8e4ea : 0x7d747b);
    if (e.who === 'oak' && Math.random() < dt * (e.sap ? 12 : 4)) spark(e.sap ? 0xb8f07a : Math.random() > 0.5 ? 0x7fae3e : 0xd9b04a, e.sap ? 1.6 : -0.1, 1.2, size * (0.5 + Math.random() * 0.4));
    if (e.who === 'plumbbob' && Math.random() < dt * 6) this.fx.vapour.add(x + (Math.random() - 0.5) * 0.4, size * 0.9, z, 0.14, 1.6, { rise: 0.6, drift: 0.16, strength: 0.6, tint: 0x5d575e });
    if (e.who === 'grizzleghast' && Math.random() < dt * (e.state === 'windup' ? 40 : 7)) spark(Math.random() > 0.5 ? 0x5fc8ff : 0xd6f3ff, 2.4, 0.6);
    if (e.who === 'spooncroft' && (e.sad || e.frenzy) && Math.random() < dt * 14) spark(e.sad ? 0x7fb4ff : 0xff9fc0, e.sad ? 0 : 2.2, 0.5, size * 1.1);
    // One colour of fizz for each drink she has had.
    if (e.who === 'rahrah') for (const id of Object.keys(e.brews)) if (Math.random() < dt * 4) spark({ punch: 0xd35fa8, boom: 0xd8452e, mead: 0xe58a9a, cider: 0x8fbf4a }[id], 2.6, 0.7);
  }

  // Beaten, but only its pride is hurt: it sits there and cries until you have gone.
  mourn(v, who) {
    const map = new THREE.CanvasTexture(brighten(this.downs[who], 1.08));
    map.colorSpace = THREE.SRGBColorSpace;
    const size = LOOK[v.skin].size * 0.9;
    const h = size / Math.cos(PITCH);
    const plain = new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.35 });
    v.sprite.material = v.base ? glaze(plain) : plain;
    v.sprite.geometry = new THREE.PlaneGeometry(size, h).translate(0, h / 2 - FOOT * h - 0.05, 0);
    v.behind.visible = false;
    if (v.glow) v.glow.visible = false;
    if (v.wings) {
      const [wx, wy] = GOBLINS.laurel.wings[4];
      v.wings.forEach((w, i) => {
        w.position.set((wx - 0.5) * size, (1 - wy - FOOT) * h, -0.04);
        w.rotation.z = (i ? 1 : -1) * 1.05;
      });
    }
    v.lean.position.set(0, 0, 0);
    v.lean.rotation.set(0, YAW, 0);
    v.lean.scale.set(1, 1, 1);
    this.seat(v);
    this.beaten.push(v);
  }
  // The field has changed, so nobody is left sitting on it.
  dismiss() { for (const d of this.dying) d.gone = true; for (const v of this.beaten) this.stage.scene.remove(v.root); this.beaten = []; }

  frame(v, n) { v.sprite.geometry = v.behind.geometry = this.art[v.skin].frames[n]; }

  sync(world, dt, time) {
    this.roots.update(world.foes.list, dt, time);
    this.roots.tend(world, (e) => this.views.get(e.id)?.root.position, time);
    const seen = new Set();
    for (const e of world.foes.list) {
      seen.add(e.id);
      const v = this.views.get(e.id) || this.add(e, world.terrain);
      this.pose(v, e, world, dt, time);
      this.seat(v);
    }
    for (const [id, v] of this.views) {
      if (seen.has(id)) continue;
      this.stage.scene.remove(v.root);
      this.views.delete(id);
    }
    this.shells.sync(world, (e) => this.views.get(e.id)?.root.position, (e) => (LOOK[e.who]?.size || 1.7) * 1.5, time, dt);
    this.flying = this.flying.filter((f) => this.fly(f, dt));
    for (const v of this.beaten) {
      const sob = this.stage.calm || v.base ? 0 : Math.max(0, Math.sin(time * 2.2)) * Math.sin(time * 19);
      v.lean.scale.set(1 - sob * 0.02, 1 + sob * 0.035, 1);
      const { x, z } = v.root.position;
      if (Math.random() < dt * 5) this.fx.bit(this.fx.sparks, x, 0.95, z, 0.9, 2.6, 0.07, 0.55, 0xbfe6ff);
    }
    this.tongues = this.tongues.filter((m) => {
      m.t += dt;
      const k = Math.sin(Math.min(1, m.t / 0.42) * Math.PI);
      m.mesh.scale.set(1, 1, Math.max(0.01, m.far * k));
      if (m.t < 0.42) return true;
      this.stage.scene.remove(m.mesh);
      return false;
    });
    this.dying = this.dying.filter((d) => {
      d.t += dt;
      d.root.position.x = d.x + Math.sin(d.t * 70) * 0.05;
      if (d.t < HIDDEN) return true;
      if (d.who && !d.gone) { d.root.position.x = d.x; this.mourn(d.v, d.who); return false; }
      this.stage.scene.remove(d.root);
      return false;
    });
  }

  pose(v, e, world, dt, time) {
    const p = world.foes.pos(e);
    this.wear(v, e.sheep ? 'sheep' : v.own);
    const look = LOOK[v.skin];
    const arriving = e.state === 'arrive';
    const mid = e.wide ? 0.5 : 0;            // a big one's x and y are its corner
    v.root.position.set(this.stage.x(p.x + mid), 0, this.stage.x(p.y + mid));
    v.lean.visible = v.shadow.visible = v.pips.visible = !arriving;
    v.mark.visible = arriving;
    if (arriving) {
      v.mark.position.y = 0.05;
      v.mark.rotation.y = time * 3;
      v.mark.scale.setScalar((e.wide ? 2.4 : 1.2) + Math.sin(time * 12) * 0.2);
      return;
    }
    if (e.sheep) { this.baa(v, e, p, dt, time); if (e.who) this.dressBoss(v, e, 0, look.size, dt, time); return; }
    if (e.posing) { v.lean.visible = v.shadow.visible = false; return; }      // see Actors
    v.wobble += dt;
    const now = e.turns <= 1;              // the attack lands this turn
    const up = Math.min(1, e.t * 5);
    let lift = 0;
    let turn = 0;
    let sx = 1;
    let sy = 1 + Math.sin(time * 4 + e.id) * 0.015;
    let frame = look.stand;
    let reach = 0;                         // a lunge toward the goblin
    if (e.state === 'move' && p.k < 1) {
      lift = Math.sin(p.k * Math.PI) * 0.3;
      turn = Math.sin(p.k * Math.PI) * -0.08;
      if (e.who) frame = look.move ?? 2;
      if (e.flit) lift *= 5;
      if (e.type === 'titan') { frame = 1; lift *= 0.4; }
      if (e.type === 'ice' || e.type === 'flame') { frame = 1; lift *= 0.6; }
    } else if (e.state === 'windup' || e.state === 'cast') {
      frame = look.act;
      if (e.who) {
        turn = 0.1 * up;
        sx = 1 + Math.sin(time * 34) * (now ? 0.014 : 0);
      } else if (e.type === 'knight') {
        turn = 0.42 * up + Math.sin(time * 9) * 0.03;      // rears up
        lift = 0.14 * up;
      } else if (e.type === 'wizard') {
        lift = 0.18 + Math.sin(time * 6) * 0.06;
        this.castGlow(v, e, now, dt);
      } else if (e.type === 'titan') {
        const k = e.state === 'cast' ? e.t / FALL_TIME : 0;
        if (k > 0.55) { frame = 1; reach = 0.45; turn = -0.16; } else turn = 0.1 * up + Math.sin(time * 30) * (now ? 0.012 : 0);
      } else if (e.type === 'ice' || e.type === 'flame') {
        const thrown = e.state === 'cast' && e.t > FALL_TIME * 0.6;
        if (thrown) { frame = 3; reach = 0.25; turn = -0.08; } else sx = 1 + Math.sin(time * 34) * (now ? 0.02 : 0.006);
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
    if (v.base) {
      ({ lift, turn, reach } = handle(v, e, p, time, dt, now));
      frame = look.act;
      sx = sy = 1;
    }
    // The Dragon: up from where it was, a shadow over where it is going, and down again.
    v.shadow.scale.setScalar(v.wide ||= v.shadow.scale.x);
    if (e.aloft) {
      const k = Math.min(1, e.t / 0.6);
      v.root.position.set(this.stage.x(e.tookOff.x + (e.x - e.tookOff.x) * k + mid), 0, this.stage.x(e.tookOff.y + (e.y - e.tookOff.y) * k + mid));
      lift = k * k * SKY;
      if (!v.base) frame = look.move;
      v.dive = 0;
      v.shadow.scale.setScalar(v.wide * (1.15 + Math.sin(time * 5) * 0.1));
    } else if (v.dive < DIVE) {
      v.dive += dt;
      lift = SKY * Math.max(0, 1 - v.dive / DIVE);
    }
    if (e.belly && !v.base) { sx += 0.1 + Math.sin(time * 18) * 0.04; sy += 0.05; }
    if (e.who === 'laurel' && e.state !== 'stunned' && !v.base) lift += 0.24 + Math.sin(time * 2.6) * 0.05;
    if (e.who === 'rahrah' && !this.stage.calm && !v.base) turn += (Math.random() - 0.5) * (0.03 + 0.03 * Object.keys(e.brews).length);

    // Every picture faces right; mirror it to face the other way on screen.
    const right = e.dir[0] * Math.cos(YAW) - e.dir[1] * Math.sin(YAW);
    if (Math.abs(right) > 0.01) v.flip = Math.sign(right) * (look.faces || 1);
    if (look.floats) lift += look.floats + Math.sin(time * 2.6 + e.id) * 0.08;
    v.lean.position.set(e.dir[0] * reach, lift, e.dir[1] * reach);
    v.lean.rotation.set(0, YAW, turn * v.flip * (look.faces || 1));
    v.lean.scale.set(sx * v.flip * v.big, sy * v.big, 1);
    this.frame(v, frame);
    if (e.who) this.dressBoss(v, e, frame, look.size, dt, time);
    if (v.aura) this.auras.update(v, e, frame, look.size, dt, time);
    v.shadow.position.y = 0.02;
    v.pips.position.y = look.size * 1.12 * v.big;
    v.pips.quaternion.copy(this.stage.camera.quaternion);
    v.pips.children.forEach((m, i) => { if (i % 2) m.material = (i - 1) / 2 < e.health ? this.pipOn : this.pipOff; });
  }

  wear(v, skin) {
    if (v.skin === skin) return;
    v.skin = skin;
    this.paint(v);
  }

  // As a sheep or a chicken: hopping about, none the wiser.
  baa(v, e, p, dt, time) {
    v.wobble += dt;
    const moving = e.state === 'move' && p.k < 1;
    const chicken = e.form === 'chicken';
    const right = e.dir[0] * Math.cos(YAW) - e.dir[1] * Math.sin(YAW);
    if (Math.abs(right) > 0.01) v.flip = Math.sign(right);
    let sx = 1;
    // Fidgets on its last turn, before it turns back.
    if (e.sheep <= 1) sx += Math.sin(time * 34) * 0.04;
    if (v.wobble < 0.4) sx += Math.sin(v.wobble * 45) * (0.4 - v.wobble);
    let turn = chicken ? Math.sin(time * 11 + e.id) * 0.05 : 0;
    if (e.state === 'stunned') { turn = Math.sin(time * 9) * 0.12; this.stars(v, time, dt, LOOK.sheep.size); }
    v.lean.position.set(0, moving ? Math.sin(p.k * Math.PI) * 0.45 : 0, 0);
    v.lean.rotation.set(0, YAW, turn * v.flip);
    const big = e.wide ? 1.8 : 1;            // a dragon makes a lot of sheep
    v.lean.scale.set(sx * v.flip * big, (2 - sx + Math.sin(time * 4 + e.id) * 0.02) * big, 1);
    if (v.base) {
      const { lift, turn: tip } = handle(v, e, p, time, dt, e.sheep <= 1);
      v.lean.position.y = lift;
      v.lean.rotation.z = tip * v.flip;
      v.lean.scale.set(v.flip * big, big, 1);
    }
    this.frame(v, (chicken ? 2 : 0) + Number(moving && !v.base));
    if (v.aura) v.aura.group.visible = false;
    v.shadow.position.y = 0.02;
    v.pips.position.y = LOOK.sheep.size * 1.12;
    v.pips.quaternion.copy(this.stage.camera.quaternion);
    v.pips.children.forEach((m, i) => { if (i % 2) m.material = (i - 1) / 2 < e.health ? this.pipOn : this.pipOff; });
  }

  // Sparks at the staff, more of them on the last turn, then the falling fireball.
  castGlow(v, e, now, dt) {
    const { x, z } = v.root.position;
    if (Math.random() < dt * (now ? 40 : 12)) this.fx.bit(this.fx.sparks, x + v.flip * 0.5, 1.5, z, 0.8, 2, 0.1, 0.4, 0x7dffb8);
    if (e.state === 'cast') {
      this.fx.puff(this.stage.x(e.mark.x + 0.5), 0.4 + (1 - e.t / FALL_TIME) * 8, this.stage.x(e.mark.y + 0.5), 0, 1.5, 0, 0.42, 0.13, 0x2fe08a);
    }
  }

  stars(v, time, dt, size) {
    if (Math.random() > dt * 28) return;
    const { x, z } = v.root.position;
    const a = time * 9;
    this.fx.bit(this.fx.sparks, x + Math.cos(a) * 0.45, size * 0.95, z + Math.sin(a) * 0.45, 0.2, 1.6, 0.13, 0.35, 0xffe14d);
  }

  // Out and back again, as far as the last tile.
  lick(enemy, tiles) {
    if (!tiles.length) return;
    this.tongue ||= [new THREE.BoxGeometry(0.24, 0.1, 1).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: 0xe8607e })];
    const mesh = new THREE.Mesh(...this.tongue);
    mesh.position.set(this.stage.x(enemy.x), 0.6, this.stage.x(enemy.y));
    mesh.rotation.y = Math.atan2(enemy.dir[0], enemy.dir[1]);
    mesh.scale.z = 0.01;
    this.stage.scene.add(mesh);
    this.tongues.push({ mesh, far: tiles.length + 0.2, t: 0 });
  }

  wobble(id) { const v = this.views.get(id); if (v) v.wobble = 0; }

  clear() {
    this.dismiss();
    this.roots.clear();
    this.shells.clear();
    for (const m of this.tongues) this.stage.scene.remove(m.mesh);
    this.tongues = [];
    for (const v of [...this.views.values(), ...this.flying, ...this.dying]) this.stage.scene.remove(v.root);
    this.views.clear();
    this.flying = [];
    this.dying = [];
  }

  // Straight down into the water.
  sink(enemy) {
    const v = this.views.get(enemy.id);
    if (!v) return;
    this.views.delete(enemy.id);
    v.pips.visible = v.shadow.visible = v.mark.visible = false;
    if (v.aura) v.aura.group.visible = false;
    this.flying.push({ ...v, t: 0.5, vx: 0, vy: 1.6, vz: 0, spin: 0 });
  }

  // Stands there, shaken, until a skull cloud has covered it, and is gone when that clears.
  perish(enemy) {
    const v = this.views.get(enemy.id);
    if (!v) return;
    this.views.delete(enemy.id);
    v.pips.visible = v.mark.visible = false;
    if (v.aura) v.aura.group.visible = false;
    const { size } = LOOK[v.skin];
    const { x, z } = v.root.position;
    this.fx.skulls.burst(x + v.lean.position.x, v.lean.position.y + (size * v.big * (0.5 - FOOT)) / Math.cos(PITCH), z + v.lean.position.z, size * v.big);
    this.dying.push({ root: v.root, x, t: 0, v, who: this.downs[enemy.who] && enemy.who });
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
