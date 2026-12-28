// The scene, the light, the field and its surroundings, and the camera.
import * as THREE from 'three';
import { makeBanner } from './banners.js';
import { groundTexture, LOOKS } from './ground.js';
import {
  makeBlooms, makeBrazier, makeBush, makeFern, makeGrave, makeKerb, makeLowTower, makeMossRock, makeObstacle, makeParapet,
  makePost, makeRailing, makeRock, makeSnowBush, makeSnowRock, makeTemple, makeTower, makeWindow, obstacleModels,
} from './models.js';

import { buildRoom } from './tavern.js';
import { buildShip } from './ship.js';
import { buildTown } from './town.js';
import { buildDungeon } from './dungeon.js';
import { buildFactory, layBelts } from './factory.js';
import { buildTable, makeHem } from './tabletop.js';

export const YAW = THREE.MathUtils.degToRad(35);
export const PITCH = THREE.MathUtils.degToRad(40);
const TURN = THREE.MathUtils.degToRad(0.5);      // how far the pointer turns the view
const UP = new THREE.Vector3(0, 1, 0);
const INTRO = { hold: 1.5, ease: 0.9, close: 1.5 };      // a new field opens this much closer in, on the goblin


export function random(seed) {
  let s = seed;
  return () => { s = (s * 48271) % 2147483647; return s / 2147483647; };
}

export const DROP = 11;                       // from the castle's walls to the ground
const MAX_SHAKE = 1.5;
// What fills the parts of these arenas that have no floor. Low, so that it hides little.
const SOLID = {
  castle: { high: 0.55, top: 0xe4e0f0, sides: 0x9a95ae, trim: 0xcfccdb },
  tavern: { high: 0.45, top: 0xd8b48c, sides: 0x7a4426, trim: 0x54301f },
  ship: { high: 0.35, top: 0xd8b48c, sides: 0x5d3a2a, trim: 0xe0a93c },
  dungeon: { high: 0.6, top: 0x8f8ba6, sides: 0x565268, trim: 0x77728c },
  factory: { high: 0.5, top: 0xaeacb0, sides: 0x575260, trim: 0xd9a441 },
  tabletop: { high: 0.5, top: 0xffffff, sides: 0xf0e6cc, trim: 0x8c2f3c },
};

export class Stage {
  constructor(canvas, world) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 120);
    this.focus = new THREE.Vector3();
    this.zoom = 1;
    this.trauma = 0;
    this.time = 0;
    this.calm = false;
    this.back = new THREE.Vector3(
      Math.sin(YAW) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(YAW) * Math.cos(PITCH),
    );

    this.air = new THREE.HemisphereLight();
    this.scene.add(this.air);
    const sun = new THREE.DirectionalLight(0xffedcf, 2.1);
    sun.position.set(-9, 16, 7);
    sun.castShadow = true;
    // Lighter work for phones.
    this.small = matchMedia('(pointer: coarse)').matches;
    sun.shadow.mapSize.setScalar(this.small ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 45 });
    sun.shadow.bias = -0.0015;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun, sun.target);
    this.sun = sun;

    this.beyond = {};        // the ground outside, painted once for each terrain
    this.seed = 11;
    this.build(world);
    this.frame = null;       // [top, bottom] of the space between touch controls, 0..1 down the screen
    this.intro = 0;          // seconds left of the opening shot
    this.scroll = { x: 0, z: 0 };     // how far a finger has dragged the view
    this.close = 1;          // pinched in, up to 2.5 times
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  // Lays out the ground, fence and scenery for a field of any size.
  build(world) {
    this.terrain = world.terrain;
    this.look = LOOKS[world.terrain];
    if (this.field) {
      this.scene.remove(this.field);
      for (const o of this.own) o.dispose();
    }
    this.own = [];           // things to throw away with this field
    // One offset serves both axes, so a field that isn't square sits off centre.
    this.half = (world.w - 1) / 2;
    this.mid = (world.h - world.w) / 2;
    // Half the height and width the field takes up as the camera sees it.
    this.fit = {
      wide: (world.w * Math.cos(YAW) + world.h * Math.sin(YAW)) / 2 + 0.6,
      tall: (world.w * Math.sin(YAW) + world.h * Math.cos(YAW)) / 2 * Math.sin(PITCH),
    };
    // A little further back at sea, to take in the bow and stern.
    if (world.terrain === 'ship' && !this.small) for (const k of ['wide', 'tall']) this.fit[k] *= 1.12;
    this.sun.position.set(-9, 16, 7 + this.mid);
    this.sun.target.position.set(0, 0, this.mid);
    const reach = Math.max(15, Math.hypot(world.w, world.h) / 2 + 4);
    Object.assign(this.sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach });
    this.sun.shadow.camera.updateProjectionMatrix();
    const [sun, bright] = this.look.sun;
    this.sun.color.set(sun);
    this.sun.intensity = bright;
    this.air.color.set(this.look.air[0]);
    this.air.groundColor.set(this.look.air[1]);
    this.air.intensity = this.look.air[2];
    this.scene.background.set(this.look.sky);
    this.field = new THREE.Group();
    this.scene.add(this.field);
    this.buildGround(world, random(this.seed += 7));
    this.buildSurroundings(world, random(this.seed));
    this.focus.set(0, 0, this.mid);
  }

  x(tile) { return tile - this.half; }

  // One square for each tile, leaving out those with no floor.
  floor(world) {
    const { w, h } = world;
    const plane = new THREE.PlaneGeometry(w, h, w, h);
    const all = [...plane.index.array];
    plane.setIndex(Array.from({ length: w * h }, (_, i) => (world.inBounds(i % w, Math.floor(i / w)) ? all.slice(i * 6, i * 6 + 6) : [])).flat());
    return plane;
  }

  buildGround(world, rnd) {
    const floor = groundTexture(this.look, world.w, world.h, rnd, true);
    this.grates = floor.image.grates || [];
    const ground = new THREE.Mesh(
      this.floor(world),
      new THREE.MeshLambertMaterial({ map: floor }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.z = this.mid;
    ground.receiveShadow = true;
    this.field.add(ground);
    this.own.push(ground.geometry, ground.material, ground.material.map);
    this.buildBeyond(world, rnd);

    // Grass and flowers that blasts blow away and that slowly grow back.
    const blade = new THREE.ConeGeometry(0.035, 0.24, 4);
    blade.translate(0, 0.12, 0);
    const count = Math.round(world.w * world.h * this.look.tufts) * 3;
    this.tufts = new THREE.InstancedMesh(blade, new THREE.MeshLambertMaterial(), count);
    this.tufts.receiveShadow = true;
    this.tuftData = [];
    const color = new THREE.Color();
    for (let i = 0; i < count; i += 3) {
      const x = rnd() * world.w - 0.5;
      const z = rnd() * world.h - 0.5;
      const flower = this.terrain === 'meadow' && rnd() < 0.24;
      const wet = world.river.has(`${Math.round(x)},${Math.round(z)}`) || !world.inBounds(Math.round(x), Math.round(z));
      for (let j = 0; j < 3 && i + j < count; j++) {
        this.tuftData.push({
          x: x + (rnd() - 0.5) * 0.16, z: z + (rnd() - 0.5) * 0.16, tilt: (rnd() - 0.5) * 0.8,
          size: wet ? 0 : 0.7 + rnd() * 0.7, grow: 1, shown: -1,
        });
        if (flower && j === 0) color.set([0xe8dfc0, 0xd9a441, 0xb88a9a, 0x9c94b8][Math.floor(rnd() * 4)]);
        else color.setHSL(this.look.blade[0] + rnd() * 0.05, this.look.blade[1], this.look.blade[2] + rnd() * 0.12);
        this.tufts.setColorAt(i + j, color);
      }
    }
    this.tufts.frustumCulled = false;
    this.field.add(this.tufts);
    this.own.push(blade, this.tufts.material, this.tufts);
    this.tuftObj = new THREE.Object3D();
    this.updateTufts(0);
  }

  // Everything past the edge: more of the same, or for a castle the sheer walls
  // and the country far below.
  buildBeyond(world, rnd) {
    if (this.terrain === 'ship') return;       // the sea comes with the ship
    const castle = this.terrain === 'castle';
    const map = this.beyond[this.terrain] ||= groundTexture(castle ? LOOKS.meadow : { paint: this.look.wild || this.look.paint }, 12, 12, random(23), false);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(7, 7);
    const outer = new THREE.Mesh(new THREE.PlaneGeometry(84, 84), new THREE.MeshLambertMaterial({ map, color: this.look.outer }));
    outer.rotation.x = -Math.PI / 2;
    outer.position.set(0, castle ? -DROP : -0.03, this.mid);
    outer.receiveShadow = !castle;
    this.field.add(outer);
    this.own.push(outer.geometry, outer.material);
    if (!castle) return;
    const wide = world.w + 0.9;
    const deep = world.h + 0.9;
    const face = (tiles) => {
      const t = groundTexture(this.look, 6, 6, rnd, false);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(tiles / 6, DROP / 6);
      const m = new THREE.MeshLambertMaterial({ map: t, color: 0xc4c0d6 });
      this.own.push(t, m);
      return m;
    };
    const side = face(deep);
    const front = face(wide);
    const top = new THREE.MeshLambertMaterial({ color: 0x8b86a0 });
    const block = new THREE.Mesh(new THREE.BoxGeometry(wide, DROP, deep), [side, side, top, top, front, front]);
    block.position.set(0, -DROP / 2 - 0.02, this.mid);
    block.receiveShadow = true;
    this.field.add(block);
    this.own.push(top, block.geometry);
    const cloth = Math.floor(rnd() * 3);        // one colour for the whole castle
    // Nothing hangs where the wall from the last tower joins on.
    const joint = world.entry && this.x(world.entry.at);
    const [frontJoint, sideJoint] = [world.entry?.side === 'right' ? joint : null, world.entry?.side === 'left' ? this.mid - joint : null];
    this.dressWall(wide, rnd, cloth, frontJoint, (x, y) => [x, y, this.mid + deep / 2], 0);
    this.dressWall(deep, rnd, cloth, sideJoint, (z, y) => [wide / 2, y, this.mid - z], Math.PI / 2);
  }

  // Now and then a window or a banner, on the two walls that can be seen.
  dressWall(length, rnd, cloth, joint, at, turn) {
    const bays = Math.floor((length - 1.4) / 1.9);
    let since = Math.floor(rnd() * 2);
    for (let i = 0; i < bays; i++) {
      const along = (i - (bays - 1) / 2) * 1.9;
      if (joint !== null && Math.abs(along - joint) < 1.9) continue;
      const hang = (thing, y) => {
        thing.position.set(...at(along, y));
        thing.rotation.y = turn;
        this.field.add(thing);
      };
      if (++since >= 3) { since = 0; hang(makeBanner(cloth), -1.1); continue; }
      if (rnd() < 0.6) hang(makeWindow(rnd() < 0.55), -2.1 - Math.floor(rnd() * 2) * 1.8);
      if (rnd() < 0.35) hang(makeWindow(rnd() < 0.3), -6.2);
    }
  }

  mow(tx, ty) {
    for (const t of this.tuftData) if (Math.round(t.x) === tx && Math.round(t.z) === ty) t.grow = -0.8;
  }

  updateTufts(dt) {
    let changed = false;
    this.tuftData.forEach((t, i) => {
      t.grow = Math.min(1, t.grow + dt * 0.1);
      const s = Math.max(0.0001, t.grow) * t.size;
      if (Math.abs(s - t.shown) < 0.01) return;
      t.shown = s;
      changed = true;
      const o = this.tuftObj;
      o.position.set(this.x(t.x), 0, this.x(t.z));
      o.rotation.set(0, i, t.tilt);
      o.scale.setScalar(s);
      o.updateMatrix();
      this.tufts.setMatrixAt(i, o.matrix);
    });
    if (changed) this.tufts.instanceMatrix.needsUpdate = true;
  }

  buildSurroundings(world, rnd) {
    const castle = this.terrain === 'castle';
    const ex = this.ex = world.w / 2 + (castle ? 0.2 : 0.12);
    const ez = this.ez = world.h / 2 + (castle ? 0.2 : 0.12);
    const put = (make, x, z, turned) => {
      const p = make();
      p.position.set(x, 0, this.mid + z);
      if (turned) p.rotation.y = Math.PI / 2;
      this.field.add(p);
      return p;
    };
    this.spots = [];
    this.blocks = [];        // what the town around the tavern stands on
    this.temple = null;
    // Where the gates and the tracks through them go: [centre, runs along x, way out].
    this.lanes = [[world.gate, -1], [world.entry, 1]].filter(([g]) => g).map(([g, out]) => [this.x(g.at) - (g.side === 'right' ? 0 : this.mid), g.side === 'left', out]);
    const gap = (x, z) => this.lanes.some(([c, flat, out]) => (flat ? Math.sign(x) === out && Math.abs(x) >= ex && Math.abs(z - c) < 0.5 : Math.sign(z) === out && Math.abs(z) >= ez && Math.abs(x - c) < 0.5));
    this.flames = [];
    this.turning = [];       // cogs: { m, speed }
    this.vents = [];         // where steam gets out: [x, y, z, seconds until it does, always?]
    layBelts(this, world);
    this.buildHoles(world, rnd, put);
    // Where the river leaves the field nothing else may stand.
    this.streams = [...world.river.values()].flatMap(({ x, y }) => {
      const [X, Z] = [this.x(x), this.x(y) - this.mid];
      return [...(y === 0 ? [[X, -1, 0]] : []), ...(y === world.h - 1 ? [[X, 1, 0]] : []), ...(x === 0 ? [[-1, Z, 1]] : []), ...(x === world.w - 1 ? [[1, Z, 1]] : [])];
    });
    if (castle) {
      for (let i = 0; i < world.w; i++) for (const z of [-ez, ez]) if (!gap(i + 0.5 - world.w / 2, z)) put(makeParapet, i + 0.5 - world.w / 2, z);
      for (let i = 0; i < world.h; i++) for (const x of [-ex, ex]) if (!gap(x, i + 0.5 - world.h / 2)) put(makeParapet, x, i + 0.5 - world.h / 2, true);
      for (const x of [-1, 1]) for (const z of [-1, 1]) put(x > 0 && z > 0 ? makeLowTower : makeTower, x * (ex + 0.3), z * (ez + 0.3));
      // Treetops a long way down.
      for (let i = 0; i < 150; i++) {
        const m = makeObstacle.tree[Math.floor(rnd() * 3)]();
        m.position.set((rnd() - 0.5) * 60, -DROP, this.mid + (rnd() - 0.5) * 60);
        m.scale.setScalar(0.42 + rnd() * 0.25);
        this.field.add(m);
      }
      return;
    }
    if (this.terrain === 'jungle') this.buildTemple(world, rnd, put, gap);
    if (this.terrain === 'ship') { buildShip(this, world, rnd); return; }
    if (this.terrain === 'dungeon') { buildDungeon(this, world, rnd); return; }
    if (this.terrain === 'factory') { buildFactory(this, world, rnd); return; }
    const inside = this.terrain === 'tavern';
    if (inside) {
      buildRoom(this, world, rnd);
      buildTown(this, world, rnd);
      return;
    }
    const open = !this.temple;
    const fence = { graveyard: makeRailing, tabletop: makeHem }[this.terrain] || makePost;
    if (open) for (let i = 0; i < world.w; i++) for (const z of [-ez, ez]) if (world.inBounds(i, z < 0 ? 0 : world.h - 1) && !gap(i + 0.5 - world.w / 2, z)) put(fence, i - world.w / 2, z);
    if (open) for (let i = 0; i < world.h; i++) for (const x of [-ex, ex]) if (world.inBounds(x < 0 ? 0 : world.w - 1, i) && !gap(x, i + 0.5 - world.h / 2)) put(fence, x, i + 1 - world.h / 2, true);
    this.edgeHoles(world, put, () => fence);
    if (this.terrain === 'tabletop') { buildTable(this, world, rnd); return; }
    const trees = obstacleModels('tree', this.terrain);
    const [low, rock] = { winter: [makeSnowBush, makeSnowRock], graveyard: [null, makeRock], jungle: [makeFern, makeMossRock] }[this.terrain] || [makeBush, makeRock];
    const shrub = () => (this.temple && rnd() < 0.3 ? makeBlooms[Math.floor(rnd() * 3)] : low || makeGrave[Math.floor(rnd() * 3)])();
    for (let tries = 0; tries < 900 && this.spots.length < 115; tries++) {
      const span = 20 + Math.max(14, world.w, world.h);
      const x = (rnd() - 0.5) * span;
      const z = (rnd() - 0.5) * span;
      if (!this.isClear(x, this.mid + z, 1.25)) continue;
      this.spots.push([x, z]);
      // Only low things in front, so nothing hides the play area.
      const front = x > ex - 0.5 || z > ez - 0.5;
      const pick = rnd();
      const m = front ? (pick < 0.65 ? shrub() : rock())
        : pick < 0.72 ? trees[Math.floor(rnd() * trees.length)]() : pick < 0.88 ? shrub() : rock();
      m.position.set(x, -0.03, this.mid + z);
      m.rotation.y = this.terrain === 'graveyard' ? YAW + rnd() * 0.8 - 0.4 : rnd() * 6;
      m.scale.setScalar(front ? 0.9 + rnd() * 0.5 : 1.1 + rnd() * 0.7);
      this.field.add(m);
    }
  }

  // A fence, or whatever this terrain has, between the floor and any part without one.
  edgeHoles(world, put, piece) {
    for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) {
      const here = world.inBounds(x, y);
      if (y && here !== world.inBounds(x, y - 1)) put(piece(), x - world.w / 2, y - world.h / 2);
      if (x && here !== world.inBounds(x - 1, y)) put(piece(), x - world.w / 2, y + 1 - world.h / 2, true);
    }
  }

  // Where there is no floor: thickets out of doors, and something solid but low indoors.
  buildHoles(world, rnd, put) {
    const holes = [];
    for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) if (!world.inBounds(x, y)) holes.push([x, y]);
    if (!holes.length) return;
    const solid = SOLID[this.terrain];
    if (!solid) {
      const trees = obstacleModels('tree', this.terrain);
      const low = { winter: [makeSnowBush, makeSnowRock], graveyard: [...makeGrave, makeRock], jungle: [makeFern, ...makeBlooms, makeMossRock] }[this.terrain] || [makeBush, makeBush, makeRock];
      for (const [x, y] of holes) {
        if (rnd() < 0.3) continue;
        // Trees only where they hide nothing: in the far corner.
        const behind = [1, 2].some((d) => world.inBounds(x - d, y) || world.inBounds(x, y - d) || world.inBounds(x - d, y - d));
        const list = !behind && rnd() < 0.5 ? trees : low;
        const m = put(list[Math.floor(rnd() * list.length)], x + 0.5 - world.w / 2, y + 0.5 - world.h / 2);
        m.position.y = -0.03;
        m.rotation.y = this.terrain === 'graveyard' ? YAW : rnd() * 6;
        m.scale.setScalar(0.85 + rnd() * 0.3);
      }
      return;
    }
    const { high, sides, trim, paint } = solid;
    const map = groundTexture({ paint: paint || this.look.paint }, 6, 6, rnd, false);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const [top, side, edge] = [new THREE.MeshLambertMaterial({ map, color: solid.top }), new THREE.MeshLambertMaterial({ color: sides }), new THREE.MeshLambertMaterial({ color: trim })];
    const block = new THREE.BoxGeometry(1, high, 1);
    this.own.push(map, top, side, edge, block);
    for (const [x, y] of holes) {
      const flat = block.clone();
      const uv = flat.attributes.uv;
      for (let i = 8; i < 12; i++) uv.setXY(i, (uv.getX(i) + x) / 6, (uv.getY(i) - y) / 6);
      this.own.push(flat);
      const m = new THREE.Mesh(flat, [side, side, top, top, side, side]);
      m.position.set(this.x(x), high / 2, this.x(y));
      m.castShadow = m.receiveShadow = true;
      this.field.add(m);
    }
    const rail = new THREE.BoxGeometry(1.14, 0.1, 0.14);
    this.own.push(rail);
    this.edgeHoles(world, (thing, x, z, turned) => {
      const m = new THREE.Mesh(rail, edge);
      m.position.set(x + (turned ? 0 : 0.5), high, this.mid + z - (turned ? 0.5 : 0));
      if (turned) m.rotation.y = Math.PI / 2;
      m.castShadow = true;
      this.field.add(m);
    }, () => null);
  }

  // A broken kerb with a brazier at each corner, and a stepped pyramid behind,
  // on whichever far side has neither the gate nor a river.
  buildTemple(world, rnd, put, gap) {
    const { ex, ez } = this;
    const wet = (x, z) => gap(x, z) || this.streams.some(([a, b, flat]) => (flat ? a * x > 0 && Math.abs(x) >= ex && Math.abs(b - z) < 0.9 : b * z > 0 && Math.abs(z) >= ez && Math.abs(a - x) < 0.9));
    const kerb = () => makeKerb[Math.floor(rnd() * makeKerb.length)];
    for (let i = 0; i < world.w; i++) for (const z of [-ez, ez]) if (world.inBounds(i, z < 0 ? 0 : world.h - 1) && !wet(i + 0.5 - world.w / 2, z)) put(kerb(), i - world.w / 2, z);
    for (let i = 0; i < world.h; i++) for (const x of [-ex, ex]) if (world.inBounds(x < 0 ? 0 : world.w - 1, i) && !wet(x, i + 0.5 - world.h / 2)) put(kerb(), x, i + 1 - world.h / 2, true);
    this.edgeHoles(world, put, kerb);
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      put(makeBrazier, x * (ex + 0.25), z * (ez + 0.25));
      this.flames.push([x * (ex + 0.25), 0.95, this.mid + z * (ez + 0.25)]);
    }
    const left = world.gate ? world.gate.side === 'right' : this.streams.some(([, b, flat]) => !flat && b < 0);
    const at = left ? [-ex - 4.6, 0] : [0, -ez - 4.6];
    put(makeTemple, ...at, left);
    this.temple = { x: at[0], z: at[1], room: 4.1 };
  }

  // Is there open ground here (a world position), outside the arena?
  isClear(x, z, room) {
    z -= this.mid;
    if (Math.abs(x) < this.ex + 0.9 && Math.abs(z) < this.ez + 0.9) return false;
    if (this.blocks.some(([a, b, c, d]) => Math.abs(x - a) < c + room / 2 && Math.abs(z - b) < d + room / 2)) return false;
    const t = this.temple;
    if (t && Math.abs(x - t.x) < t.room + room / 2 && Math.abs(z - t.z) < t.room + room / 2) return false;
    if (this.lanes.some(([c, flat, out]) => (flat ? Math.abs(z - c) < 0.75 + room / 2 && x * out > 0 : Math.abs(x - c) < 0.75 + room / 2 && z * out > 0))) return false;
    if (this.streams.some(([a, b, flat]) => (flat ? Math.abs(z - b) < 1.1 && x * a > 0 : Math.abs(x - a) < 1.1 && z * b > 0))) return false;
    return !this.spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < room);
  }

  // Somewhere open that the player can see, or null.
  clearing(room) {
    for (let i = 0; i < 80; i++) {
      const x = (Math.random() - 0.5) * (this.ex * 2 + 9);
      const z = this.mid + (Math.random() - 0.5) * (this.ez * 2 + 7);
      if (this.isClear(x, z, room)) return [x, z];
    }
    return null;
  }

  resize() {
    const { innerWidth: w, innerHeight: h } = window;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.small ? 1.75 : 2));
    this.renderer.setSize(w, h, false);
    this.aspect = w / Math.max(1, h);
  }

  // The shake grows with the square of what builds up here, so big blasts and
  // long chains hit far harder than small ones.
  shake(amount) { this.trauma = Math.min(MAX_SHAKE, this.trauma + amount * (this.calm ? 0.2 : 1)); }

  // goblin is a world position; chain is the longest one running now.
  // look: where the pointer is, -1..1 each way, or null.
  // The opening shot of a field: close on the goblin, then back out.
  open() { this.intro = INTRO.hold + INTRO.ease; this.jump = true; }
  // The player got going, so don't keep them waiting for it.
  endIntro() { this.intro = Math.min(this.intro, INTRO.ease); }

  updateCamera(dt, goblin, look, chain, snap = false) {
    this.time += dt;
    this.intro = Math.max(0, this.intro - dt);
    if (this.jump) { snap = true; this.jump = false; this.closeUp = 0; }
    // Close in on the goblin at the start of a field, and as it leaves by the gate.
    this.closeUp = THREE.MathUtils.clamp((this.closeUp || 0) + (this.follow ? dt : -dt) / 0.8, 0, 1);
    const opening = Math.max(THREE.MathUtils.smoothstep(this.intro, 0, INTRO.ease), THREE.MathUtils.smoothstep(this.closeUp, 0, 1));
    // The whole field stays roughly in view, leaning toward the goblin and
    // toward the pointer. Using the pointer's place on the screen, not the tile
    // under it, keeps the camera from chasing itself.
    const [lx, ly] = (look || [0, 0]).map((v) => v * (1 - opening));
    const right = lx * 1.3;
    const down = -ly * 1.1;
    const near = THREE.MathUtils.lerp(Math.max(0.2, 1.12 - 1 / this.close), 1, opening);       // zoomed in, it follows the goblin, but never far past the field's edge
    const wantX = goblin.x * near + Math.cos(YAW) * right + Math.sin(YAW) * down;
    const wantZ = this.mid + (goblin.z - this.mid) * near - Math.sin(YAW) * right + Math.cos(YAW) * down;
    const k = snap ? 1 : 1 - Math.exp(-dt * 4);
    this.base = { x: wantX, z: wantZ };
    this.focus.x += (wantX + this.scroll.x - this.focus.x) * k;
    this.focus.z += (wantZ + this.scroll.z - this.focus.z) * k;
    // A slight turn to the side the pointer is on; none with gentle shake.
    this.turn = (this.turn || 0) + ((this.calm ? 0 : lx * TURN) - (this.turn || 0)) * k;
    const wantZoom = 1 + Math.min(0.28, Math.max(0, chain - 3) * 0.035);
    this.zoom += (wantZoom - this.zoom) * (1 - Math.exp(-dt * (wantZoom > this.zoom ? 5 : 1.6)));

    this.trauma = Math.max(0, this.trauma - dt * 1.35);
    const s = this.trauma ** 2 * 0.55;
    const t = this.time * 38;
    const sx = Math.sin(t) * s + Math.sin(t * 1.7 + 1) * s * 0.5;
    const sy = Math.cos(t * 1.3) * s + Math.sin(t * 2.1) * s * 0.5;
    const c = this.camera;
    const [from, to] = this.frame || [0, 1];
    const h = Math.max(this.fit.tall * (this.frame ? 1.2 : 1.36) / (to - from), this.fit.wide / this.aspect) * this.zoom / this.close / (1 + (INTRO.close - 1) * opening);
    const top = this.frame ? h * (from + to) : h;
    Object.assign(c, { top, bottom: top - 2 * h, left: -h * this.aspect, right: h * this.aspect });
    c.position.copy(this.back).applyAxisAngle(UP, this.turn).multiplyScalar(45).add(this.focus);
    c.lookAt(this.focus);
    c.translateX(sx);
    c.translateY(sy - (this.frame ? 0 : h * 0.12));   // keep the field clear of the hotbar
    c.rotateZ(s * 0.05 * Math.sin(t * 0.9));
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
  }

  // Slide the view so the ground at one screen point moves to another, keeping
  // its middle over a field of w by h tiles.
  drag(from, to, w, h) {
    if (!this.base) return;
    const a = this.ground(...from);
    const b = this.ground(...to);
    for (const [axis, tiles] of [['x', w], ['z', h]]) {
      const at = this.base[axis] + this.scroll[axis];
      const next = Math.min(this.x(tiles - 1), Math.max(this.x(0), at + a[axis] - b[axis]));
      this.scroll[axis] += next - at;
      this.focus[axis] += next - at;
    }
  }

  // Tile under a point given in -1..1 screen coordinates.
  pick(nx, ny) {
    const at = this.ground(nx, ny);
    return { x: Math.round(at.x + this.half), y: Math.round(at.z + this.half) };
  }

  ground(nx, ny) {
    const o = new THREE.Vector3(nx, ny, -1).unproject(this.camera);
    const d = new THREE.Vector3(0, 0, -1).transformDirection(this.camera.matrixWorld);
    return o.addScaledVector(d, -o.y / d.y);
  }

  // World position to CSS pixels.
  toScreen(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return [(v.x * 0.5 + 0.5) * window.innerWidth, (-v.y * 0.5 + 0.5) * window.innerHeight];
  }
}
