// Keeps one model on screen for every obstacle, dummy and explosive.
import * as THREE from 'three';
import { DICE, CHAIN_DELAY, DRINKS, EXPLOSIVES, FALL_TIME, FLIGHT_TIME } from '../data/tuning.js';
import { makeChute, makeCoins, makeDrink, makeExplosive, makeTarget, makeTrap, obstacleModels } from './models.js';
import { healingTree } from './roots.js';
import { Wreckage, hides, hutModel, makeChest, makeOpenChest, middle } from './huts.js';
import { rigging } from './ship.js';
import { crypt } from './dungeon.js';
import { machinery } from './factory.js';
import { pieces } from './tabletop.js';
import { makeDie, poseDie } from './dice.js';
import { furniture } from './tavern.js';
import { flashMat, toonMat } from './toon.js';
import { PITCH, YAW } from './stage.js';

const FALL = [0.75, 9];               // how long a drink takes to come down once its shadow is full size, and from how high
const HOVER = [0, 2.6, 3.8];          // how high a fireball waits, by turns left
const backOut = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

const numerals = {};
export function numeral(n) {
  if (numerals[n]) return numerals[n];
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.beginPath();
  g.arc(32, 32, 27, 0, 7);
  g.fillStyle = n === 1 ? '#e0323f' : '#2a1b2e';
  g.fill();
  g.lineWidth = 5;
  g.strokeStyle = n === 1 ? '#fff6df' : '#ffd23e';
  g.stroke();
  g.fillStyle = '#fff';
  g.font = "42px 'Lilita One', sans-serif";
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(n, 32, 34);
  numerals[n] = new THREE.CanvasTexture(c);
  numerals[n].colorSpace = THREE.SRGBColorSpace;
  return numerals[n];
}

const SHADE = [1.25, 0.95, 0.5];        // the size of a falling drink's shadow, by turns left
// Soft at the edges.
function shadow() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const f = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  f.addColorStop(0, 'rgb(20 10 30 / .72)'); f.addColorStop(0.7, 'rgb(20 10 30 / .55)'); f.addColorStop(1, 'rgb(20 10 30 / 0)');
  g.fillStyle = f; g.fillRect(0, 0, 64, 64);
  return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
}
// Leaning the way it will fly.
const aimed = (make, [dx, dz]) => () => {
  const root = new THREE.Group();
  const m = make();
  m.position.y = 0.16;
  m.rotation.set(dz * 1.15, 0, -dx * 1.15);
  root.add(m);
  Object.assign(root.userData, m.userData);
  return root;
};

// Terrains with things of their own for every kind of obstacle.
const PIECES = { tavern: furniture, ship: rigging, dungeon: crypt, factory: machinery, tabletop: pieces };
const nowhere = { obstacleAt: () => null };
// Something to show for one kind of obstacle.
export const sampleOf = (type, terrain) => PIECES[terrain]?.({ id: 1, type, x: 0, y: 1 }, nowhere).make || obstacleModels(type, terrain)[0];

export class Actors {
  // pictures: the fire and ice traps.
  constructor(stage, fx, pictures) {
    this.trapArt = { ...makeTrap };
    const size = 0.95;
    const flat = new THREE.PlaneGeometry(size, size / Math.cos(PITCH)).translate(0, size * 0.42, 0);
    for (const [type, image] of Object.entries(pictures)) {
      const map = new THREE.CanvasTexture(image);
      map.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.3 });
      this.trapArt[type] = () => {
        const root = new THREE.Group();
        const m = new THREE.Mesh(flat, mat);
        m.rotation.y = YAW;
        m.renderOrder = 2;
        root.add(m);
        return root;
      };
    }
    this.stage = stage;
    this.fx = fx;
    this.views = new Map();
    this.flying = [];
    this.wreckage = new Wreckage(stage, fx);
    this.opened = [];        // chests standing open for a moment
  }

  add(id, make, kind) {
    const root = make();
    this.stage.scene.add(root);
    const v = { root, kind, age: 0, wobble: 9, toughness: null };
    this.views.set(id, v);
    return v;
  }

  ripple = new Map();          // tile -> seconds before the spikes there break out

  sync(world, dt, time) {
    const seen = new Set();
    const X = (t) => this.stage.x(t);
    for (const o of world.obstacles.values()) {
      if (seen.has(o.id)) continue;          // a hut is listed under each of its tiles
      seen.add(o.id);
      if (o.gadget) continue;                // drawn in gadgets.js
      let v = this.views.get(o.id);
      if (o.type === 'hut') {
        if (!v) {
          v = this.add(o.id, () => hutModel(o, world.terrain), 'hut');
          const mid = middle(o);
          v.root.position.set(X(mid.x), 0, X(mid.y));
        }
        v.root.userData.show();
        v.root.userData.fade([...world.crew.map((p) => p.goblin), ...world.coins, ...world.bottles, ...(world.parcel ? [world.parcel] : []), ...world.finds, ...world.chests, ...world.traps, ...world.bombs].some((t) => hides(o, t)), dt);
        this.pose(v, dt);
        v.root.rotation.z *= 0.35 / Math.max(o.w, o.h);
        continue;
      }
      if (o.type === 'die') {
        v ||= this.add(o.id, () => makeDie(o.sides, o.face), 'die');
        this.pose(v, dt);
        const k = 1 - Math.max(0, o.air) / DICE.time;
        poseDie(v.root, o, k, X(o.fromX + (o.x - o.fromX) * Math.min(1, k / 0.88)), X(o.fromY + (o.y - o.fromY) * Math.min(1, k / 0.88)));
        continue;
      }
      if (!v) {
        const kinds = obstacleModels(o.type, world.terrain);
        const piece = o.grown ? { make: healingTree, turn: o.id * 1.7 } : o.type === 'spikes' ? null : PIECES[world.terrain]?.(o, world);
        v = this.add(o.id, piece ? piece.make : kinds[o.id % kinds.length], 'obstacle');
        v.root.position.set(X(o.x), 0, X(o.y));
        if (piece) v.root.rotation.y = piece.turn;
        else if (o.type === 'tree') v.root.rotation.y = o.id * 1.7;
        else if (o.type === 'crate' && ['graveyard', 'jungle'].includes(world.terrain)) v.root.rotation.y = YAW;
      }
      if (o.type === 'spikes' && !v.age) v.age = -(this.ripple.get(`${o.x},${o.y}`) || 0);     // one after another
      this.pose(v, dt);
    }
    for (const t of world.targets) {
      seen.add(t.id);
      let v = this.views.get(t.id);
      if (!v) {
        v = this.add(t.id, makeTarget[t.type], 'target');
        v.root.position.set(X(t.x), 0, X(t.y));
      }
      v.root.rotation.y = YAW + Math.sin(time * 1.6 + t.id) * 0.18;
      this.pose(v, dt);
    }
    for (const c of world.coins) {
      seen.add(c.id);
      let v = this.views.get(c.id);
      if (!v) {
        v = this.add(c.id, makeCoins, 'coins');
        v.root.position.set(X(c.x), 0, X(c.y));
      }
      this.pose(v, dt, 0.85 + Math.min(0.5, c.amount * 0.015));
      v.root.position.y = 0.05 + Math.abs(Math.sin(time * 3 + c.id)) * 0.1;
      v.root.rotation.y = time * 1.5 + c.id;
      v.root.visible = c.left > 3 || Math.sin(time * 22) > -0.2;
    }
    for (const c of world.chests) {
      seen.add(c.id);
      const v = this.views.get(c.id) || this.add(c.id, makeChest, 'chest');
      this.pose(v, dt, 1.1);
      // Tumbles out of the wreck, then sits there glinting.
      const k = Math.min(1, v.age / 0.9);
      v.root.position.set(X(c.x), k < 1 ? Math.abs(Math.sin(k * Math.PI * 1.5)) * 2.6 * (1 - k) + 0.02 : 0, X(c.y));
      v.root.rotation.y = YAW + (1 - k) * 12;
      if (k === 1) v.root.rotation.z = Math.max(0, Math.sin(time * 2.2) - 0.93) * Math.sin(time * 45) * 1.6;
      this.fx.glint(v.root.position.x, v.root.position.z, dt);
    }
    // Giltmaw, and the chests that aren't there. It can't help breathing.
    for (const e of world.foes.list) for (const c of e.posing ? [e, ...e.decoys] : []) {
      const id = `mimic${c.id}`;
      seen.add(id);
      const v = this.views.get(id) || this.add(id, makeChest, 'decoy');
      this.pose(v, dt, 1.1);
      v.root.position.set(X(c.x), 0, X(c.y));
      v.root.rotation.y = YAW;
      if (c === e) v.root.scale.y *= 1 + Math.max(0, Math.sin(time * 2.4)) * 0.09;
      this.fx.glint(v.root.position.x, v.root.position.z, dt);
    }
    this.opened = this.opened.filter((o) => {
      o.t += dt;
      o.root.scale.setScalar(1.1 * Math.max(0.01, Math.min(1, (1.7 - o.t) * 4)) * (1 + Math.max(0, 0.25 - o.t)));
      if (o.t < 1.7) return true;
      this.stage.scene.remove(o.root);
      return false;
    });
    this.wreckage.update(dt);
    if (world.parcel) this.parachute(world.parcel, seen, dt, time);
    for (const b of world.bottles) {
      seen.add(b.id);
      const v = this.views.get(b.id) || this.add(b.id, makeDrink[b.type], 'drink');
      this.pose(v, dt, 1.15);
      // Beside the coins the same enemy dropped, not inside them.
      v.root.position.set(X(b.x) - (b.dropped ? 0 : 0.24), 0.12 + Math.sin(time * 3.4 + b.id) * 0.08, X(b.y) + (b.dropped ? 0 : 0.24));
      if (b.dropped) {
        // In it comes, parachute and all, which folds up once it is down.
        v.down = (v.down || 0) + dt;
        const k = Math.min(1, v.down / FALL[0]);
        if (k < 1) { v.age = 1; v.root.position.y += FALL[1] * (1 - k) ** 1.6; }
        if (!v.chute) { v.chute = makeChute(DRINKS[b.type].tint); v.root.add(v.chute); }
        v.chute.scale.setScalar(Math.max(0.001, 1 - Math.max(0, v.down - FALL[0]) * 4));
        v.chute.visible = v.down < FALL[0] + 0.25;
      }
      v.root.rotation.set(0, YAW + Math.sin(time * 1.4) * 0.5, 0.12);
      v.root.visible = b.left > 3 || Math.sin(time * 22) > -0.2;
      this.fx.glint(v.root.position.x, v.root.position.z, dt);
    }
    for (const f of world.finds) {
      seen.add(f.id);
      const v = this.views.get(f.id) || this.add(f.id, makeExplosive[f.type], 'drink');
      this.pose(v, dt, 0.8);
      v.root.position.set(X(f.x), 0.14 + Math.abs(Math.sin(time * 3 + f.id)) * 0.14, X(f.y));
      v.root.rotation.set(0, time * 1.8 + f.id, 0);
      this.fx.glint(v.root.position.x, v.root.position.z, dt);
    }
    this.fx.burning(world.fires, dt);
    for (const t of world.traps) {
      seen.add(t.id);
      const v = this.views.get(t.id) || this.add(t.id, this.trapArt[t.type], 'trap');
      this.pose(v, dt);
      const k = Math.min(1, v.age / 0.45);          // tossed into place
      v.root.position.set(X(t.fromX + (t.x - t.fromX) * k), Math.sin(k * Math.PI) * 1.4, X(t.fromY + (t.y - t.fromY) * k));
    }
    // Hanging in the sky until it is time to drop, lower on the last turn.
    for (const f of world.falling) {
      seen.add(f.id);
      const v = this.views.get(f.id) || this.add(f.id, () => new THREE.Group(), 'fireball');
      v.root.position.set(X(f.x), 0, X(f.y));
      const want = HOVER[Math.min(2, Math.max(1, f.fuse))];
      v.up = v.up === undefined ? want + 1.5 : v.up + (want - v.up) * (1 - Math.exp(-dt * 5));
      this.blaze(X(f.x), v.up + Math.sin(time * 3 + f.id) * 0.08, X(f.y), dt);
      this.badge(v, f.fuse);
    }
    for (const b of world.bombs) {
      if (b.type === 'fireball') {
        this.blaze(X(b.x), 0.4 + Math.max(0, b.timer / FALL_TIME) * (HOVER[1] - 0.4), X(b.y), dt, 2);
        continue;
      }
      seen.add(b.id);
      const v = this.views.get(b.id) || this.add(b.id, b.dir ? aimed(makeExplosive[b.type], b.dir) : makeExplosive[b.type], 'bomb');
      const def = EXPLOSIVES[b.type];
      v.root.visible = true;
      if (b.state === 'flying' && b.path && b.timer <= b.rolls) { this.follow(v, b, dt); continue; }
      if (b.state === 'flying' && b.rolls && !b.path) {
        // Kicked or knocked on: bounces along upright, once for every tile, lower each time.
        const k = 1 - Math.min(1, Math.max(0, b.timer) / b.rolls);         // 0 until it is hit
        if (b.belt) {                                                      // carried along, upright
          v.root.position.set(X(b.fromX + (b.x - b.fromX) * k), 0.05, X(b.fromY + (b.y - b.fromY) * k));
          v.root.rotation.set(0, YAW, Math.sin(time * 40) * 0.03);
          v.age = 1;
          this.badge(v, b.fuse);
          continue;
        }
        const [dx, dz] = [b.x - b.fromX, b.y - b.fromY];
        const hops = Math.max(1, Math.abs(dx), Math.abs(dz));
        const hop = Math.min(hops - 1, Math.floor(k * hops));
        const up = Math.sin((k * hops - hop) * Math.PI);                   // 0 on the ground, 1 at the top of a bounce
        v.root.position.set(X(b.fromX + dx * k), up * 0.5 * (1 - hop / (hops + 1)), X(b.fromY + dz * k));
        const [lean, squash] = k ? [up * 0.16 / Math.hypot(dx, dz), (1 - up) ** 3 * 0.2] : [0, 0];
        v.root.rotation.set(dz * lean, b.dir ? 0 : YAW, -dx * lean, 'XZY');
        v.root.scale.set(1 + squash, 1 - squash, 1 + squash);
        v.age = 1;
        if (k && hop !== v.hop) this.fx.dust(v.root.position.x, v.root.position.z, 3);
        v.hop = k ? hop : 0;
        continue;
      }
      if (b.state === 'flying') {
        // Thrown, flung (b.lob) or fired (b.flat). via: a gadget it will go on from.
        const [tx, ty] = b.via || [b.x, b.y];
        const k = 1 - Math.max(0, b.lob ? b.timer / b.lob : (b.timer - (b.via ? b.rolls : 0)) / FLIGHT_TIME);
        v.root.position.set(
          X(b.fromX + (tx - b.fromX) * k),
          b.flat ? 0.28 : b.lob ? Math.sin(k * Math.PI) * 2.6 : (1 - k) * 1.1 + Math.sin(k * Math.PI) * 1.5,
          X(b.fromY + (ty - b.fromY) * k),
        );
        v.root.rotation.set(k * 6.28, YAW, 0);
        if (b.flat) this.fx.puff(v.root.position.x, 0.5, v.root.position.z, 0, 0.3, 0, 0.3, 0.35, 0xd8d4e0);
        v.age = 1;
        continue;
      }
      v.root.rotation.set(0, b.dir ? 0 : YAW, 0);
      v.root.position.set(X(b.x), 0, X(b.y));
      let white = false;
      if (b.state === 'triggered') {
        white = Math.sin(time * 70) > -0.3;
        const k = 1 - Math.min(1, b.timer / (CHAIN_DELAY * 1.5));
        this.pose(v, dt, 1.1 + k * 0.35);
      } else {
        // Throbs on the turn it will go off.
        const due = b.fuse !== null && b.fuse <= 1;
        const pulse = due ? (1 - ((time * 1.8) % 1)) ** 3 * 0.16 : 0;
        white = due && (time * 1.8) % 1 < 0.12;
        this.badge(v, b.fuse);
        this.pose(v, dt, 1 + pulse);
        if (def.fuse) this.fx.fuse(v.root.position.x, 0.72, v.root.position.z, dt);
      }
      v.root.userData.body.material = white ? flashMat : toonMat;
    }
    for (const [id, v] of this.views) {
      if (seen.has(id)) continue;
      this.stage.scene.remove(v.root);
      this.views.delete(id);
    }
    this.flying = this.flying.filter((f) => this.fly(f, dt));
  }

  // Bouncing along past gadgets, a tile at a time. Out of sight inside a pipe.
  follow(v, b, dt) {
    const n = b.path.length - 1;
    const along = (1 - Math.max(0, b.timer) / b.rolls) * n;
    const i = Math.min(n - 1, Math.floor(along));
    const k = along - i;
    const [[x0, y0], [x1, y1, how]] = [b.path[i], b.path[i + 1]];
    v.root.visible = how !== 'pipe';
    v.root.position.set(this.stage.x(x0 + (x1 - x0) * k), Math.sin(k * Math.PI) * 0.4, this.stage.x(y0 + (y1 - y0) * k));
    v.root.rotation.set(0, YAW, 0);
    v.root.scale.setScalar(1);
    v.age = 1;
    if (i !== v.leg) { this.fx.dust(v.root.position.x, v.root.position.z, 3); v.leg = i; }
  }

  // Pop in when new, wobble when hit.
  // All there is to see of a drink on its way down: its shadow, bigger the nearer it gets.
  parachute(p, seen, dt, time) {
    seen.add(p.id);
    let v = this.views.get(p.id);
    if (!v) {
      const make = () => new THREE.Mesh(this.shadeGeo ||= new THREE.CircleGeometry(0.5, 32).rotateX(-Math.PI / 2), this.shadeMat ||= shadow());
      v = this.add(p.id, make, 'parcel');
      v.root.renderOrder = 1;
      v.root.position.set(this.stage.x(p.x), 0.05, this.stage.x(p.y));
      v.size = 0.05;
    }
    v.size += (SHADE[Math.min(2, Math.max(0, p.due))] - v.size) * (1 - Math.exp(-dt * 1.4));
    v.root.scale.setScalar(v.size * (1 + Math.sin(time * 3) * 0.04));
  }

  // A ball of fire in the air.
  blaze(x, y, z, dt, rush = 1) {
    if (Math.random() < dt * 45 * rush) this.fx.puff(x, y, z, 0, 1.3, 0, 0.42, 0.24, Math.random() < 0.4 ? 0xffd34d : 0xff7a1e);
    if (Math.random() < dt * 14 * rush) this.fx.bit(this.fx.sparks, x, y + 0.2, z, 1, 1.6, 0.09, 0.45, 0xffc14d);
  }

  pose(v, dt, scale = 1) {
    v.age += dt;
    v.wobble += dt;
    const grow = v.age < 0.35 ? Math.max(0.01, backOut(v.age / 0.35)) : 1;
    const w = v.wobble < 0.5 ? Math.sin(v.wobble * 38) * (0.5 - v.wobble) * 0.6 : 0;
    v.root.scale.set(scale * grow * (1 - w * 0.4), scale * grow * (1 + w * 0.4), scale * grow * (1 - w * 0.4));
    v.root.rotation.z = w;
  }

  // The number of turns left, floating above a lit bomb.
  badge(v, n) {
    if (n === null) return;
    if (!v.badge) {
      v.badge = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true }));
      v.badge.position.y = 1.15;
      v.badge.scale.setScalar(0.62);
      v.badge.renderOrder = 8;
      v.root.add(v.badge);
    }
    v.badge.visible = n > 0;
    if (n > 0) v.badge.material.map = numeral(n);
  }

  clear() {
    for (const v of [...this.views.values(), ...this.flying, ...this.opened]) this.stage.scene.remove(v.root);
    this.opened = [];
    this.wreckage.clear();
    this.views.clear();
    this.flying = [];
  }

  skipIntro() { for (const v of this.views.values()) v.age = 1; }
  wobble(id) { const v = this.views.get(id); if (v) v.wobble = 0; }

  openChest({ x, y }) {
    const root = makeOpenChest();
    root.position.set(this.stage.x(x), 0, this.stage.x(y) - 0.1);
    root.rotation.y = YAW;
    this.stage.scene.add(root);
    this.opened.push({ root, t: 0 });
  }

  // Send a beaten dummy sailing off in a cartoon arc.
  launch(target, from) {
    const v = this.views.get(target.id);
    if (!v) return;
    this.views.delete(target.id);
    let dx = target.x - from.x;
    let dz = target.y - from.y;
    if (!dx && !dz) { dx = Math.random() - 0.5; dz = Math.random() - 0.5; }
    const n = Math.hypot(dx, dz) || 1;
    const speed = 3 + Math.random() * 2.5;
    this.flying.push({
      root: v.root, t: 0,
      v: new THREE.Vector3((dx / n) * speed, 9 + Math.random() * 4, (dz / n) * speed),
      spin: new THREE.Vector3(Math.random() * 14 - 7, Math.random() * 8 - 4, Math.random() * 14 - 7),
    });
  }

  fly(f, dt) {
    f.t += dt;
    f.v.y -= 20 * dt;
    f.root.position.addScaledVector(f.v, dt);
    f.root.rotation.x += f.spin.x * dt;
    f.root.rotation.y += f.spin.y * dt;
    f.root.rotation.z += f.spin.z * dt;
    f.root.scale.setScalar(Math.max(0.01, 1 - Math.max(0, f.t - 0.6) * 1.6));
    if (f.t < 1.15 && f.root.position.y > -0.5) return true;
    this.stage.scene.remove(f.root);
    return false;
  }
}
