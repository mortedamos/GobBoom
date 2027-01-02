// Contraptions: seesaws, bumpers, catapults, cannons, pillars, boulders, powder trails, pipes
// and gongs. The solid ones are among the world's obstacles too, and can't be destroyed.
import * as G from '../data/gadgets.js';
import * as T from '../data/tuning.js';
import { dist } from './world.js';

const key = (x, y) => `${x},${y}`;
const { WAYS } = G;
// `steady` is for flames, `secondhand` for harm done by a gadget.
const CRUSH = { power: G.PILLAR.power, secondhand: true };
const ROLLING = { power: G.BOULDER.power, secondhand: true };
const SPURT = { power: G.JET.power, secondhand: true };
// The nearest of four ways, or null for no way at all.
const four = (dx, dy) => (dx || dy ? (Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]) : null);
const bounce = (g, [dx, dy]) => (g.dir % 2 ? [dy, dx] : [-dy || 0, -dx || 0]);

export class Gadgets {
  constructor(world) { this.world = world; this.clear(); }
  clear() {
    this.list = [];
    this.powder = new Map();       // key -> { x, y, lit, out, ... }
    this.moving = [];              // pillars falling, boulders rolling and blasts inside pipes
  }

  // all: as { type, x, y, dir }. Pipes come in pairs, one after the other.
  layOut(all = []) {
    this.clear();
    let mate = null;
    for (const { type, x, y, dir = 0 } of all) {
      const g = { id: this.world.nextId++, gadget: true, type, x, y, dir, toughness: Infinity, left: Infinity, blow: 0, rest: 0 };
      if (type === 'powder') { this.powder.set(key(x, y), { ...g, lit: false, out: 0 }); continue; }
      this.add(g);
      if (type !== 'pipe') continue;
      if (mate) { g.to = mate; mate.to = g; mate = null; } else mate = g;
    }
  }
  add(g) {
    this.list.push(g);
    if (G.SOLID.includes(g.type)) this.world.obstacles.set(key(g.x, g.y), g);
  }
  remove(g) {
    for (const o of [g, ...(g.to ? [g.to] : [])]) {
      this.list = this.list.filter((q) => q !== o);
      if (this.world.obstacleAt(o.x, o.y) === o) this.world.obstacles.delete(key(o.x, o.y));
    }
  }

  // ---- what is where ----
  cells(g) { const [dx, dy] = WAYS[g.dir]; return g.type === 'seesaw' ? [[g.x, g.y], [g.x + dx, g.y + dy]] : [[g.x, g.y]]; }
  flatAt(x, y, type) { return this.list.find((g) => g.type === type && this.cells(g).some(([i, j]) => i === x && j === y)); }
  // Nothing else should turn up here.
  keeps(x, y) { return !!(this.flatAt(x, y, 'seesaw') || this.flatAt(x, y, 'catapult')); }
  solidAt(x, y) { const o = this.world.obstacleAt(x, y); return o?.gadget ? o : null; }

  // ---- how a bomb travels ----
  // A bomb of this type rolling n tiles from here. Bumpers turn it, pipes carry it and water,
  // traps, catapults and cannons stop it. Returns where it ends up, with every tile on the way,
  // or null if it can't budge.
  roll(type, x, y, [dx, dy], n) {
    const w = this.world;
    const path = [[x, y]];
    const met = new Set();
    let tricks = [];
    let end = null;
    for (let left = n; left > 0;) {
      const [c, d] = [x + dx, y + dy];
      // Not between two obstacles that touch corners, just as for throws.
      if (dx && dy && w.obstacleAt(c, y) && w.obstacleAt(x, d)) break;
      const g = !(dx && dy) && this.solidAt(c, d);
      if (g && !met.has(g)) {
        met.add(g);
        if (g.type === 'bumper') { [dx, dy] = bounce(g, [dx, dy]); [x, y] = [c, d]; path.push([x, y]); left = G.ROLL; tricks = [...tricks, 'bumper']; continue; }
        if (g.type === 'pipe' && g.to && WAYS[g.dir][0] === -dx && WAYS[g.dir][1] === -dy) {
          met.add(g.to);
          path.push([c, d], [g.to.x, g.to.y, 'pipe']);
          [x, y] = [g.to.x, g.to.y]; [dx, dy] = WAYS[g.to.dir]; left = G.ROLL; tricks = [...tricks, 'pipe'];
          continue;
        }
        if (g.type === 'cannon' && !g.loaded) return { x: c, y: d, path: [...path, [c, d]], tricks, into: g };
      }
      if (w.wet(c, d)) return { x: c, y: d, path: [...path, [c, d]], tricks, sinks: true };
      if (!w.canLand(type, c, d) || w.someoneAt(c, d)) break;
      [x, y] = [c, d];
      path.push([x, y]);
      end = { x, y, path: [...path], tricks };
      if (w.trapAt(x, y) || this.flatAt(x, y, 'catapult')) break;
      left--;
    }
    return end;
  }

  // What a bumper, a pipe or a cannon does with a bomb thrown right at it, or null.
  catches(type, x, y, from = this.world.goblin) {
    const g = this.solidAt(x, y);
    if (!g) return null;
    if (g.type === 'cannon') return g.loaded ? null : { x, y, path: [[x, y]], tricks: [], into: g };
    if (g.type === 'bumper') {
      const way = four(x - from.x, y - from.y);
      const out = way && this.roll(type, x, y, bounce(g, way), G.ROLL);
      return out && { ...out, tricks: ['bumper', ...out.tricks] };
    }
    if (g.type !== 'pipe' || !g.to) return null;
    const out = this.roll(type, g.to.x, g.to.y, WAYS[g.to.dir], G.ROLL);
    return out && { ...out, path: [[x, y], [g.to.x, g.to.y, 'pipe'], ...out.path.slice(1)], tricks: ['pipe', ...out.tricks] };
  }

  // The furthest tile, up to n away over anything, that passes the test.
  flightFrom(x, y, [dx, dy], n, test) {
    for (let i = n; i > 0; i--) if (test(x + dx * i, y + dy * i)) return [x + dx * i, y + dy * i];
    return null;
  }
  near(type, { x, y }, not) {
    const w = this.world;
    let best = null;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const far = dist(i, j);
      if ((!best || far < best.far) && !(x + i === not.x && y + j === not.y) && w.canLand(type, x + i, y + j)) best = { x: x + i, y: y + j, far };
    }
    return best;
  }

  // ---- bombs coming down ----
  // A gong that would send back a bomb landing here.
  gongBy(x, y) { return this.list.find((g) => g.type === 'gong' && !g.rest && Math.abs(g.x - x) + Math.abs(g.y - y) === 1); }
  home(b) { return b.foe || (b.own ? this.world.thrower(b).goblin : null); }

  // air: it was thrown or flung, rather than rolling in.
  landed(b, air) {
    const w = this.world;
    const at = { x: b.x, y: b.y };
    if (b.into) { this.load(b.into, b); return; }
    if (!air || !w.bombs.includes(b)) return;
    const gong = this.gongBy(b.x, b.y);
    const to = gong && this.home(b) && this.near(b.type, this.home(b), b);
    if (to) {
      gong.rest = G.GONG_REST;
      this.mark(b, 'gong');
      w.emit('gonged', { gadget: gong, bomb: b });
      // A boss's own bomb does it as much harm as anyone's.
      if (b.foe) { b.by = w.nearest(b.foe); b.own = true; b.foe = null; }
      this.toss(b, to);
    }
    this.tip(at, b);
  }
  mark(b, trick) { b.tricks = [...new Set([...(b.tricks || []), trick])]; }
  toss(b, { x, y }) {
    Object.assign(b, { fromX: b.x, fromY: b.y, x, y, state: 'flying', timer: G.LAUNCH.time, lob: G.LAUNCH.time, rolls: 0, path: null });
  }

  // Something heavy has come down here. If it is one end of a seesaw, up goes the other.
  tip({ x, y }, by = null) {
    const g = this.flatAt(x, y, 'seesaw');
    if (!g) return;
    const way = WAYS[g.dir];
    const first = g.x === x && g.y === y;
    const [far] = this.cells(g).filter(([i, j]) => i !== x || j !== y);
    g.down = first ? 0 : 1;
    const sent = this.fling(far, first ? way : [-way[0], -way[1]], G.LAUNCH.seesaw, 'seesaw', by);
    this.world.emit('tipped', { gadget: g, sent });
  }

  // Everything on a tile goes flying. Dragons and titans don't. Returns whether anything did.
  // by: the bomb whose doing it was.
  fling([x, y], way, n, trick, by = null) {
    const w = this.world;
    let any = false;
    for (const b of w.bombs.filter((o) => o !== by && o.x === x && o.y === y && o.state === 'armed' && !o.dir)) {
      const to = this.flightFrom(x, y, way, n, (i, j) => w.canLand(b.type, i, j));
      if (!to) continue;
      this.mark(b, trick);
      this.toss(b, { x: to[0], y: to[1] });
      any = true;
    }
    const e = w.foes.at(x, y);
    if (e && !e.wide && !e.aloft && e.state !== 'arrive' && e.type !== 'titan') {
      const to = this.flightFrom(x, y, way, n, (i, j) => w.foes.canStep(i, j, e));
      if (to) {
        if (e.posing) w.foes.mind.reveal(e, 'found');
        Object.assign(e, { fromX: x, fromY: y, x: to[0], y: to[1], marks: [], flit: true, reeling: true });
        w.foes.set(e, 'move');
        w.emit('foeFlung', { enemy: e });
        any = true;
      }
    }
    for (const p of w.living.filter(({ goblin: g }) => g.x === x && g.y === y)) {
      const to = this.flightFrom(x, y, way, n, (i, j) => w.canEnter(i, j) && !w.someoneAt(i, j));
      if (!to) continue;
      w.as(p, () => {
        Object.assign(w.goblin, { fromX: x, fromY: y, x: to[0], y: to[1], mode: 'fling', t: 0, duration: G.LAUNCH.time });
        w.emit('launched', { kind: trick });
      });
      any = true;
    }
    return any;
  }

  // ---- cannons ----
  load(g, b) {
    const w = this.world;
    w.bombs = w.bombs.filter((o) => o !== b);
    g.loaded = b;
    b.into = null;
    w.emit('loaded', { gadget: g });
  }
  // Where a shot would go off: on whoever it meets, or just short of anything solid.
  target(g) {
    const w = this.world;
    const [dx, dy] = WAYS[g.dir];
    let [x, y] = [g.x, g.y];
    for (let n = 0; n < G.SHELL.range; n++) {
      const [c, d] = [x + dx, y + dy];
      if (!w.inBounds(c, d) || w.obstacleAt(c, d)) break;
      [x, y] = [c, d];
      if (w.foes.at(x, y) || w.someoneAt(x, y) || w.bombAt(x, y) || w.targetAt(x, y)) break;
    }
    return { x, y };
  }
  // One at a time, as the bombs go off. Returns whether one did.
  fire() {
    const w = this.world;
    const g = this.list.find((o) => o.loaded);
    if (!g) return false;
    const b = g.loaded;
    g.loaded = null;
    this.mark(b, 'cannon');
    const to = this.target(g);
    const time = Math.max(0.1, dist(to.x - g.x, to.y - g.y) * G.SHELL.time);
    Object.assign(b, { ...to, fromX: g.x, fromY: g.y, state: 'flying', timer: time, lob: time, flat: true, impact: true, rolls: 0, path: null });
    w.bombs.push(b);
    w.emit('cannonFired', { gadget: g, bomb: b });
    return true;
  }

  // ---- being blown up ----
  // A new kind of gadget in a chain is worth one more on the multiplier.
  trick(chain, kind, x, y) {
    chain.tricks ||= new Set();
    if (chain.tricks.has(kind)) return;
    chain.tricks.add(kind);
    chain.count++;
    this.world.emit('trick', { kind, x, y, count: chain.count, tricks: chain.tricks.size });
  }

  // A blast or a flame has reached this tile.
  touched(x, y, source, chain, def) {
    const cell = this.powder.get(key(x, y));
    if (cell) this.ignite(cell, source.by || chain.by, chain);
    if (def.steady) return;
    const g = this.solidAt(x, y) || this.flatAt(x, y, 'catapult');
    if (!g || g.blow === this.world.blow) return;
    g.blow = this.world.blow;
    const way = four(g.x - source.x, g.y - source.y) || WAYS[g.id % 4];
    if (G.TURNS[g.type]) this.turn(g);
    else if (g.type === 'pillar') this.topple(g, way, source, chain);
    else if (g.type === 'boulder') this.push(g, way, source, chain);
    else if (g.type === 'pipe') this.spurt(g, source, chain);
    else this.world.emit('rang', { gadget: g });
  }
  // A quarter of the way round.
  turn(g) { g.dir = (g.dir + 1) % G.TURNS[g.type]; this.world.emit('turned', { gadget: g }); }
  // Something a blast has set moving. The chain waits for it.
  start(kind, g, way, time, { by, own, foe }, chain) {
    chain.pending++;
    this.moving.push({ kind, g, way, t: time, left: G.BOULDER.range, chain, source: { type: kind, x: g.x, y: g.y, by: by || chain.by, own, foe } });
    this.trick(chain, kind, g.x, g.y);
  }
  topple(g, way, source, chain) {
    this.remove(g);
    this.start('pillar', g, way, G.PILLAR.time, source, chain);
    this.world.regrow('gadget', 'pillar', g.x, g.y, G.PILLAR.regrow);
    this.world.emit('toppled', { gadget: g, way });
  }
  push(g, way, source, chain) {
    if (this.moving.some((m) => m.g === g)) return;
    this.start('boulder', g, way, G.BOULDER.time * 0.5, source, chain);
    this.world.emit('shoved', { gadget: g, way });
  }
  spurt(g, source, chain) {
    const piped = (chain.piped ||= new Set());
    if (!g.to || piped.has(g)) return;
    piped.add(g).add(g.to);
    this.start('pipe', g.to, WAYS[g.to.dir], G.JET.time, source, chain);
  }

  update(dt) {
    for (const m of [...this.moving]) {
      if ((m.t -= dt) > 0) continue;
      const w = this.world;
      w.as(w.credit(m.chain), () => {
        if (m.kind === 'boulder' && this.rollOn(m)) { m.t += G.BOULDER.time; return; }
        this.moving = this.moving.filter((o) => o !== m);
        if (m.kind === 'pillar') this.crush(m); else if (m.kind === 'pipe') this.burst(m);
        m.chain.pending--;
        w.soak(m.chain);
        if (!m.chain.pending) w.finishChain(m.chain);
      });
    }
  }
  hit(m, x, y, far, def) {
    const obstacle = this.world.obstacleAt(x, y);
    this.world.hitTile({ x, y, dist: far, obstacle, breaks: !!obstacle && def.power >= obstacle.toughness }, m.source, m.chain, def);
  }
  // Up to the first thing that stays standing.
  strip(x, y, [dx, dy], n) {
    const tiles = [];
    for (let i = 1; i <= n; i++) {
      const [a, b] = [x + dx * i, y + dy * i];
      if (!this.world.inBounds(a, b)) break;
      tiles.push({ x: a, y: b, dist: i });
      if (this.world.obstacleAt(a, b)) break;
    }
    return tiles;
  }
  crush(m) {
    const tiles = this.strip(m.g.x, m.g.y, m.way, G.PILLAR.tiles);
    this.world.blow++;
    for (const t of tiles) this.hit(m, t.x, t.y, 0, CRUSH);
    this.world.emit('crushed', { gadget: m.g, tiles, way: m.way });
  }
  burst(m) {
    const tiles = this.strip(m.g.x, m.g.y, m.way, G.JET.tiles);
    this.world.blow++;
    this.world.emit('spurted', { gadget: m.g, tiles, way: m.way });
    for (const t of tiles) this.hit(m, t.x, t.y, t.dist, SPURT);
  }
  // One tile further. Returns whether it is still going.
  rollOn(m) {
    const w = this.world;
    const { g } = m;
    const [x, y] = [g.x + m.way[0], g.y + m.way[1]];
    if (m.left-- <= 0) return false;
    if (!w.inBounds(x, y)) { w.emit('bonk', { gadget: g }); return false; }
    w.blow++;
    Object.assign(m.source, { x: g.x, y: g.y });
    const solid = w.obstacleAt(x, y);
    this.hit(m, x, y, 0, ROLLING);
    if (solid) { w.emit('bonk', { gadget: g }); return false; }
    if (w.foes.at(x, y) || w.someoneAt(x, y) || w.targetAt(x, y) || w.solidBombAt(x, y) || (w.gate && w.gateStep[0] === x && w.gateStep[1] === y)) return false;
    w.obstacles.delete(key(g.x, g.y));
    Object.assign(g, { x, y, spun: (g.spun || 0) + 1, way: m.way });
    if (w.wet(x, y)) {
      this.remove(g);
      w.regrow('gadget', 'boulder', x, y, G.BOULDER.regrow);
      w.emit('splash', { x, y });
      return false;
    }
    w.obstacles.set(key(x, y), g);
    w.emit('rolled', { gadget: g });
    return true;
  }

  // ---- powder ----
  ignite(cell, by, chain = null) {
    if (cell.lit || cell.out) return;
    Object.assign(cell, { lit: true, by, count: chain?.count || 0, tricks: [...(chain?.tricks || [])] });
    this.world.emit('fizz', { x: cell.x, y: cell.y });
  }
  beside(x, y) { return [[x, y], ...WAYS.map(([i, j]) => [x + i, y + j])]; }
  // The fire runs one tile on, and sets off whatever lies by the tile it leaves. What it sets
  // off carries on the chain that lit the trail.
  burn() {
    const w = this.world;
    const lit = [...this.powder.values()].filter((c) => c.lit);
    const chains = new Map();
    for (const c of lit) { c.lit = false; c.out = G.POWDER_REST; }
    for (const c of lit) {
      const spots = this.beside(c.x, c.y);
      for (const b of w.bombs.filter((o) => o.state === 'armed' && spots.some(([x, y]) => x === o.x && y === o.y))) {
        if (!chains.has(c.by)) {
          const chain = w.newChain(c.by);
          chain.count = Math.max(chain.count, c.count);
          chain.tricks = new Set(c.tricks);
          chains.set(c.by, chain);
        }
        this.mark(b, 'powder');
        w.setOff(b, chains.get(c.by), 0.05);
      }
      for (const [x, y] of spots) { const n = this.powder.get(key(x, y)); if (n) this.ignite(n, c.by, c); }
    }
  }

  // ---- the end of a turn ----
  endTurn() {
    for (const c of this.powder.values()) if (c.out) c.out--;
    for (const g of this.list) {
      if (g.rest) g.rest--;
      if (g.type === 'catapult' && this.fling([g.x, g.y], WAYS[g.dir], G.LAUNCH.catapult, 'catapult')) this.world.emit('catapulted', { gadget: g });
    }
  }

  // Something is still on its way, though no bomb may be.
  get busy() { return this.list.some((g) => g.loaded) || [...this.powder.values()].some((c) => c.lit); }

  // ---- looking ahead ----
  // For the aiming marks and for bots: where a bomb thrown at a tile would end up, as
  // { x, y, path, tricks, sinks, now }. now: it goes off this turn, whatever its fuse.
  fate(type, x, y, from = this.world.goblin) {
    const w = this.world;
    const push = w.nudgeOf(type, x, y, from);
    const caught = push ? null : this.catches(type, x, y, from);
    if (caught?.into) { const to = this.target(caught.into); return { ...to, path: [...caught.path, [to.x, to.y]], tricks: [...caught.tricks, 'cannon'], now: true, into: caught.into }; }
    if (caught) return this.ride(type, caught, w.fuseOf(type));
    const gong = !push && this.gongBy(x, y);
    const back = gong && this.near(type, from, { x, y });
    const end = back ? { x: back.x, y: back.y, path: [[x, y], [back.x, back.y, 'air']], tricks: ['gong'] } : { x, y, path: [[x, y]], tricks: [] };
    return this.ride(type, end, w.fuseOf(type));
  }
  // And on, if it is in a catapult and will still be there when the turn ends.
  ride(type, end, fuse) {
    const g = !end.sinks && (fuse === null || fuse > 1) && this.flatAt(end.x, end.y, 'catapult');
    const to = g && this.flightFrom(end.x, end.y, WAYS[g.dir], G.LAUNCH.catapult, (i, j) => this.world.canLand(type, i, j));
    return to ? { ...end, x: to[0], y: to[1], path: [...end.path, [...to, 'air']], tricks: [...end.tricks, 'catapult'] } : end;
  }
  // What a bomb landing here would send flying off the other end of a seesaw: [from, to], or null.
  sends(x, y) {
    const w = this.world;
    const g = this.flatAt(x, y, 'seesaw');
    if (!g) return null;
    const way = WAYS[g.dir].map((v) => (g.x === x && g.y === y ? v : -v || 0));
    const [[a, b]] = this.cells(g).filter(([i, j]) => i !== x || j !== y);
    const bomb = w.bombs.find((o) => o.x === a && o.y === b && o.state === 'armed' && !o.dir);
    const foe = w.foes.at(a, b);
    if (!bomb && !w.someoneAt(a, b) && (!foe || foe.wide || foe.type === 'titan')) return null;
    const to = this.flightFrom(a, b, way, G.LAUNCH.seesaw, (i, j) => (bomb ? w.canLand(bomb.type, i, j) : foe ? w.foes.canStep(i, j, foe) : w.canEnter(i, j) && !w.someoneAt(i, j)));
    return to && { from: [a, b], to, bomb };
  }

  // Every bomb as it will be when it goes off: those in catapults and cannons move first.
  expected() {
    const w = this.world;
    const loaded = this.list.filter((g) => g.loaded).map((g) => ({ ...g.loaded, ...this.target(g), fuse: 1, state: 'armed', of: g.loaded }));
    return [...w.bombs.map((b) => {
      const end = b.state === 'armed' && !b.dir ? this.ride(b.type, { x: b.x, y: b.y, path: [], tricks: [] }, b.fuse) : b;
      const fuse = b.state === 'armed' ? Math.min(b.fuse ?? Infinity, this.fizzing(b)) : b.fuse;
      return end.x === b.x && end.y === b.y && fuse === (b.fuse ?? Infinity) ? b : { ...b, x: end.x, y: end.y, fuse: Number.isFinite(fuse) ? fuse : null, of: b };
    }), ...loaded];
  }
  // Turns until a burning trail reaches it.
  fizzing(b) {
    let edge = [...this.powder.values()].filter((c) => c.lit);
    const seen = new Set(edge);
    for (let n = 1; edge.length; n++) {
      if (edge.some((c) => Math.abs(c.x - b.x) + Math.abs(c.y - b.y) <= 1)) return n;
      edge = edge.flatMap((c) => this.beside(c.x, c.y).map(([x, y]) => this.powder.get(key(x, y))).filter((c2) => c2 && !c2.out && !seen.has(c2) && seen.add(c2)));
    }
    return Infinity;
  }

  // The tiles a blast would reach by way of the gadgets it hits.
  spread(tiles, source) {
    const more = [];
    const met = new Set();
    const queue = tiles.filter((t) => t.obstacle?.gadget).map((t) => [t.obstacle, source]);
    for (const [g, from] of queue) {
      if (met.has(g)) continue;
      met.add(g);
      const way = four(g.x - from.x, g.y - from.y) || WAYS[g.id % 4];
      const add = (list, at) => { for (const t of list) { more.push({ ...t, secondhand: true }); const o = this.solidAt(t.x, t.y); if (o) queue.push([o, at]); } };
      if (g.type === 'pillar') add(this.strip(g.x, g.y, way, G.PILLAR.tiles), g);
      else if (g.type === 'boulder') add(this.strip(g.x, g.y, way, G.BOULDER.range), g);
      else if (g.type === 'pipe' && g.to && !met.has(g.to)) { met.add(g.to); add(this.strip(g.to.x, g.to.y, WAYS[g.to.dir], G.JET.tiles), g.to); }
    }
    return more;
  }
  // Everything a bomb would hit, gadgets and all.
  cover(type, x, y, dir, foe, by) {
    const tiles = this.world.blast(type, x, y, dir, foe, by);
    return T.EXPLOSIVES[type]?.power ? [...tiles, ...this.spread(tiles, { x, y })] : tiles;
  }
}
