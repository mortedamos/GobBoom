// Shows where the next throw will land and exactly what it will cover.
import * as THREE from 'three';
import { LAUNCH, WAYS } from '../data/gadgets.js';
import { EXPLOSIVES } from '../data/tuning.js';
import { numeral } from './actors.js';
import { middle } from './huts.js';
import { skullTexture } from './skull.js';

const MAX = 400;

export class AimView {
  constructor(stage) {
    this.stage = stage;
    const flat = new THREE.PlaneGeometry(0.92, 0.92);
    flat.rotateX(-Math.PI / 2);
    const layer = (opacity) => {
      const m = new THREE.InstancedMesh(flat, new THREE.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false }), MAX);
      m.setColorAt(0, new THREE.Color());
      m.frustumCulled = false;
      m.renderOrder = 1;
      stage.scene.add(m);
      return m;
    };
    this.zones = layer(0.38);     // tiles that lit or about-to-be-lit explosives will hit
    this.tiles = layer(0.7);     // tiles this throw will hit
    this.danger = layer(0.75);    // tiles an enemy is about to hit
    // Touch: every tile the explosive in hand can go to, as a tint and an outline
    // that still shows over a danger tile.
    this.range = layer(0.26);
    this.edges = layer(0.9);
    this.edges.geometry = new THREE.RingGeometry(0.54, 0.64, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2);
    this.edges.renderOrder = 2;
    this.light = new THREE.Color(0xff8a5c);
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), 12);
    this.dots.frustumCulled = false;
    // Where gadgets will take things from there.
    this.trail = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true }), 160);
    this.trail.frustumCulled = false;
    this.trail.renderOrder = 5;
    stage.scene.add(this.trail);
    const ring = new THREE.RingGeometry(0.34, 0.46, 28);
    ring.rotateX(-Math.PI / 2);
    this.spot = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
    this.spot.renderOrder = 2;
    // Where the goblin can move this turn.
    this.steps = new THREE.InstancedMesh(
      new THREE.RingGeometry(0.13, 0.22, 4).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.8, depthWrite: false }), 4,
    );
    this.steps.frustumCulled = false;
    this.steps.renderOrder = 2;
    // Which way a bomb in the way would be knocked: an arrow, and a ring where it stops.
    const arrow = new THREE.Shape([[-0.3, -0.1], [0.02, -0.1], [0.02, -0.26], [0.36, 0], [0.02, 0.26], [0.02, 0.1], [-0.3, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)));
    const bright = () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, depthTest: false });
    this.arrow = new THREE.Mesh(new THREE.ShapeGeometry(arrow).rotateX(-Math.PI / 2), bright());
    this.stop = new THREE.Mesh(ring, bright());
    this.arrow.renderOrder = this.stop.renderOrder = 4;
    // Outlined, to stand out on snow and sand alike.
    const dark = new THREE.MeshBasicMaterial({ color: 0x2a1a33, transparent: true, depthWrite: false, depthTest: false });
    const edge = new THREE.Shape([[-0.38, -0.18], [-0.06, -0.18], [-0.06, -0.41], [0.49, 0], [-0.06, 0.41], [-0.06, 0.18], [-0.38, 0.18]].map(([x, y]) => new THREE.Vector2(x, y)));
    const back = [[this.arrow, new THREE.ShapeGeometry(edge)], [this.stop, new THREE.RingGeometry(0.28, 0.52, 28)]];
    for (const [front, shape] of back) {
      const m = new THREE.Mesh(shape.rotateX(-Math.PI / 2), dark);
      m.renderOrder = 3;
      front.add(m);
    }
    stage.scene.add(this.dots, this.spot, this.steps, this.arrow, this.stop);
    this.tallies = [];            // Puzzle: the number of bombs that each obstacle would take
    this.skull = skullTexture();
    this.o = new THREE.Object3D();
    this.c = new THREE.Color();
    this.tmp = new THREE.Color();
  }

  setPen(color) { this.range.material.color.set(color); this.edges.material.color.set(color); this.steps.material.color.set(color); this.dots.material.color.set(color); }

  // On everything this throw would hit: a skull if one is enough, or else how many it takes.
  tally(world, shot, tiles, time) {
    const hit = world.puzzle && shot && shot.type !== 'power' ? [...new Set(tiles.map((t) => t.obstacle).filter((o) => o && !o.gadget))] : [];
    let n = 0;
    for (const o of hit) {
      const count = world.countFor(shot.type, o);
      if (!count) continue;
      const s = this.tallies[n] ||= new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true }));
      if (!s.parent) { s.renderOrder = 9; this.stage.scene.add(s); }
      const at = o.type === 'hut' ? middle(o) : o;
      s.position.set(this.stage.x(at.x), o.type === 'hut' ? 1 : 0.8, this.stage.x(at.y));
      s.scale.setScalar((count === 1 ? 0.78 : 0.72) * (1 + Math.sin(time * 6) * 0.04));
      s.material.map = count === 1 ? this.skull : numeral(count);
      s.visible = true;
      n++;
    }
    for (const s of this.tallies.slice(n)) s.visible = false;
  }

  put(mesh, i, x, y, height, color, size = 1) {
    this.o.position.set(this.stage.x(x), height, this.stage.x(y));
    this.o.scale.setScalar(size);
    this.o.updateMatrix();
    mesh.setMatrixAt(i, this.o.matrix);
    if (color !== undefined) mesh.setColorAt(i, this.c.set(color));
  }

  done(mesh, n) {
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  // Dots creeping from tile to tile: over the ground, or through the air. Returns how many there are now.
  route(n, path, time, color) {
    for (let i = 1; i < path.length; i++) {
      const [[x0, y0], [x1, y1, how]] = [path[i - 1], path[i]];
      if (how === 'pipe') continue;
      const far = Math.hypot(x1 - x0, y1 - y0);
      const count = Math.max(2, Math.round(far * 2.5));
      for (let j = 0; j < count && n < 160; j++) {
        const k = (j + (time * 2.4) % 1) / count;
        this.put(this.trail, n++, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, 0.12 + (how === 'air' ? Math.sin(k * Math.PI) * 2.2 : 0), color);
      }
    }
    return n;
  }

  // holding: a touch player has picked an explosive and is choosing a tile.
  update(world, cursor, time, holding) {
    let n = 0;
    if ((holding || world.selected === 'power') && world.myTurn && !world.charging) {
      for (const t of world.landings(world.selected)) {
        if (n >= MAX) break;
        this.put(this.range, n, t.x, t.y, 0.018, 0xffffff);
        this.put(this.edges, n++, t.x, t.y, 0.045, 0xffffff);
      }
      this.range.material.opacity = 0.34 + Math.sin(time * 4) * 0.08;
    }
    this.done(this.range, n);
    this.done(this.edges, n);

    n = 0;
    if (world.myTurn && !holding) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const { x, y } = world.goblin;
      if (world.canEnter(x + dx, y + dy)) this.put(this.steps, n++, x + dx, y + dy, 0.05);
    }
    this.done(this.steps, n);

    // Big tiles are hit at the end of this turn, small ones later.
    const shot = cursor && world.myTurn && world.throws > 0 ? world.aim(world.selected, cursor.x, cursor.y) : null;
    const lobbed = shot && shot.type !== 'power' && EXPLOSIVES[shot.type].shape !== 'line';
    // Where it ends up, gadgets and all.
    const fate = lobbed ? world.gadgets.fate(shot.type, shot.x, shot.y) : null;
    const end = fate || shot;
    const tiles = !shot || fate?.sinks ? [] : shot.type === 'power' ? world.blast(shot.type, shot.x, shot.y, shot.dir) : world.gadgets.cover(shot.type, end.x, end.y, shot.dir);
    const push = lobbed ? world.nudgeOf(shot.type, shot.x, shot.y) : null;
    this.arrow.visible = this.stop.visible = !!push;
    if (push) {
      const slide = 0.5 + Math.sin(time * 7) * 0.08;
      this.arrow.position.set(this.stage.x(shot.x + push.dir[0] * slide), 0.06, this.stage.x(shot.y + push.dir[1] * slide));
      this.arrow.rotation.y = Math.atan2(-push.dir[1], push.dir[0]);
      this.stop.position.set(this.stage.x(push.x), 0.05, this.stage.x(push.y));
      for (const m of [this.arrow, this.stop]) m.material.color.set(push.sinks ? 0x7fd4ff : 0xffe07a);
    }
    const sent = lobbed ? world.gadgets.sends(shot.x, shot.y) : null;
    n = 0;
    if (fate) n = this.route(n, fate.path, time, 0xffffff);
    if (push) n = this.route(n, push.path, time, push.sinks ? 0x7fd4ff : 0xffe07a);
    if (sent) n = this.route(n, [sent.from, [...sent.to, 'air']], time, 0xffa95c);
    // A catapult within a step, or a cannon about to fire, shows its aim.
    if (world.myTurn) for (const g of world.gadgets.list) {
      const near = Math.abs(g.x - world.goblin.x) + Math.abs(g.y - world.goblin.y) <= 1;
      if (g.loaded) { const t = world.gadgets.target(g); n = this.route(n, [[g.x, g.y], [t.x, t.y]], time, 0xff7a5c); }
      else if (g.type === 'catapult' && near) {
        const to = world.gadgets.flightFrom(g.x, g.y, WAYS[g.dir], LAUNCH.catapult, (x, y) => world.canEnter(x, y) && !world.someoneAt(x, y));
        if (to) n = this.route(n, [[g.x, g.y], [...to, 'air']], time, 0xffcf5c);
      }
    }
    this.done(this.trail, n);
    // Zones: anything with a burning fuse, and whatever this throw would set off.
    // One tint per tile, so overlapping zones don't pile up into mud.
    const zone = new Map();
    for (const e of [...world.gadgets.expected(), ...world.falling]) {
      const o = e.of || e;
      // One about to be knocked on is shown going off where it will end up.
      if (push?.bomb === o && push.sinks) continue;
      const b = push?.bomb === o ? { ...o, x: push.x, y: push.y } : sent?.bomb === o ? { ...o, x: sent.to[0], y: sent.to[1] } : e;
      const lit = b.fuse !== null;
      if (!['armed', 'falling'].includes(b.state) || !(lit || (world.selected !== 'power' || world.spell === 'fireball') && tiles.some((t) => t.x === b.x && t.y === b.y))) continue;
      for (const t of world.coverOf(b)) {
        const now = b.fuse === 1;
        const at = `${t.x},${t.y}`;
        if (now || !zone.get(at)?.[4]) zone.set(at, [t.x, t.y, EXPLOSIVES[b.type].tint, now ? 1 : 0.55, now]);
      }
    }
    n = 0;
    for (const [x, y, tint, size] of zone.values()) if (n < MAX) this.put(this.zones, n++, x, y, 0.022, tint, size);
    this.done(this.zones, n);

    // Enemy attacks: big red tiles land this turn, small amber ones next turn.
    n = 0;
    const threats = world.foes.threats().sort((a, b) => a.now - b.now);
    for (const { tiles: hit, now } of threats) {
      const color = this.tmp.set(now ? 0xff1f2e : 0xffb11f);
      if (now) color.lerp(this.light, 0.16 + Math.sin(time * 6) * 0.16);
      for (const t of hit) if (n < MAX) this.put(this.danger, n++, t.x, t.y, now ? 0.04 : 0.036, color, now ? 1 : 0.6);
    }
    this.done(this.danger, n);

    n = 0;
    let dots = 0;
    this.spot.visible = !!shot;
    if (shot) {
      const { tint, shape } = EXPLOSIVES[shot.type] || world.power;
      const ready = world.readyToThrow(shot.type);
      for (const t of tiles) if (n < MAX) this.put(this.tiles, n++, t.x, t.y, 0.03, t.obstacle && !t.breaks && !t.obstacle.gadget ? 0x6b6478 : tint, t.secondhand ? 0.6 : 1);
      this.tiles.material.opacity = (ready ? 0.7 : 0.3) + Math.sin(time * 7) * 0.08;
      const spot = shape === 'line' ? tiles.findLast((t) => !t.secondhand) : end;
      if (spot) {
        this.spot.position.set(this.stage.x(spot.x), 0.04, this.stage.x(spot.y));
        this.spot.scale.setScalar(1 + Math.sin(time * 7) * 0.08);
      } else this.spot.visible = false;
      if (shape !== 'line') {
        const from = world.goblinPos();
        for (let i = 1; i <= 9; i++) {
          const k = (i - 0.5 + (time * 2) % 1) / 10;
          this.put(this.dots, dots++, from.x + (shot.x - from.x) * k, from.y + (shot.y - from.y) * k, (1 - k) * 1.1 + Math.sin(k * Math.PI) * 1.5);
        }
      }
    }
    this.done(this.tiles, n);
    this.done(this.dots, dots);
    this.tally(world, shot, tiles, time);
  }
}
