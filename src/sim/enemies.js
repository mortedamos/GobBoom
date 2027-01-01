// Knights, dwarves, wizards, archers, troublemakers, elementals and titans: how they arrive, think and attack.
// Every attack is announced: threats() lists the tiles and how close it is.
import { BOSSES } from '../data/bosses.js';
import * as T from '../data/tuning.js';
import { COUNTERSPELL } from '../data/goblins.js';
import { BOSS } from '../data/bosses.js';
import { BossMind } from './boss.js';
import { dist } from './world.js';

const { ENEMIES } = T;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const AFTER = { ice: 'freeze', flame: 'scorch', titan: 'punch' };     // what each does when its windup is over

export class Enemies {
  constructor(world) {
    this.world = world;
    this.list = [];
    this.wave = 0;
    this.queue = [];
    this.quiet = false;      // tests: no arrivals
    this.mind = new BossMind(this);
    this.reset(1);
  }

  reset(round) {
    this.list = [];
    this.queue = [];
    this.waveInRound = 0;
    this.wavesThisRound = T.wavesIn(round);
    this.elapsed = 0;
    this.arrivals = 0;       // enemies this round
    this.bossMet = false;
  }

  // The first enemies are already on the field when a round begins.
  startRound(round) {
    this.reset(round);
    if (this.world.versus) return;
    if (this.world.sandbox) {
      const { foes = [] } = this.world.drawn;
      const bosses = foes.filter((f) => BOSSES[f.type]);
      for (const { type, x, y } of foes) {
        this.arrivals++;
        if (BOSSES[type]) this.mind.prepare(this.spawn('boss', x, y), type, bosses.length); else this.spawn(type, x, y);
      }
      for (const e of this.list) if (e.wide) this.fit(e);
      this.settleIn();
      return;
    }
    if (this.world.mode === 'rush') this.wavesThisRound = 0;      // nobody but bosses
    this.startWave();
    this.settleIn();
  }
  settleIn() { for (const e of this.list) { this.set(e, 'wait'); this.world.emit('arrived', { enemy: e }); } }

  // The next wave is waiting in the next area.
  enterArea() { this.startWave(); this.settleIn(); }

  retreat() {
    for (const e of this.list) this.world.emit('retreat', { enemy: e });
    this.list = [];
    this.queue = [];
  }

  quickBonus() {
    const { perEnemy, base, gold, most } = T.QUICK;
    return Math.max(0, Math.min(most, (this.arrivals * perEnemy + base - this.elapsed) * gold));
  }

  // The tiles it fills, there or anywhere else. x and y are the corner nearest 0,0.
  cells(e, x = e.x, y = e.y) { return e.wide ? [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]] : [[x, y]]; }
  fills(e, x, y) { return e.wide ? x >= e.x && x <= e.x + 1 && y >= e.y && y <= e.y + 1 : e.x === x && e.y === y; }
  at(x, y) { return this.list.find((e) => this.fills(e, x, y)); }

  pos(e) {
    const k = e.state === 'move' ? Math.min(1, e.t / (e.flit ? T.FLING_TIME : T.STEP_TIME)) : e.state === 'charge' ? Math.min(1, e.t / T.CHARGE_STEP) : 1;
    return { x: e.fromX + (e.x - e.fromX) * k, y: e.fromY + (e.y - e.fromY) * k, k };
  }

  // turns: how many turns until it acts again.
  set(e, state, turns = 1) {
    e.state = state;
    e.t = 0;
    e.turns = turns;
    if (state !== 'move' && state !== 'charge') { e.fromX = e.x; e.fromY = e.y; }
  }

  spawn(type, x, y) {
    const e = {
      id: this.world.nextId++, type, x, y, fromX: x, fromY: y, dir: [1, 0],
      health: ENEMIES[type].health, state: 'arrive', t: 0, turns: T.ARRIVE, mark: null, marks: [],
      sheep: 0, form: null,             // turns left as a 'sheep' or a 'chicken'
    };
    this.list.push(e);
    this.world.emit('arriving', { enemy: e });
    return e;
  }

  get inWaves() { return this.world.fight && !this.world.versus && !this.world.sandbox; }

  // Every boss on the field, and the first of them.
  get bosses() { return this.list.filter((e) => e.who); }
  get boss() { return this.list.find((e) => e.who); }

  // Whether this round ends with one. In Boss Rush they all do.
  get bossDue() { return this.world.mode === 'rush' || this.world.round % BOSS.every === 0; }

  // Alone, once every wave is beaten, and close enough to be seen making an entrance.
  startBoss(who = this.world.mode === 'rush' ? this.mind.line() : this.mind.choose()) {
    this.bossMet = true;
    const all = [who].flat();
    if (all.some((id) => BOSSES[id].wide)) this.world.makeRoom();
    const met = all.map((id) => this.enter(id, all.length));
    this.world.emit('boss', { enemy: met[0], all: met });
  }
  enter(who, crowd) {
    const shape = { wide: BOSSES[who].wide };
    const gap = (x, y) => Math.min(...this.cells(shape, x, y).map((c) => this.gap(...c)));
    const free = (x, y) => this.cells(shape, x, y).every((c) => this.world.isEmpty(...c));
    const spot = this.randomSpot((x, y) => [4, 5].includes(gap(x, y)) && free(x, y)) || this.randomSpot((x, y) => gap(x, y) >= 2 && free(x, y))
      || this.randomSpot((x, y) => gap(x, y) >= 2);
    const e = this.spawn('boss', ...spot);
    this.arrivals += 3;              // worth three of anyone else when time is counted
    this.mind.prepare(e, who, crowd);
    if (e.wide) this.fit(e);
    return e;
  }

  // To the nearest place with room for it, if it isn't in one.
  fit(e) {
    if (this.canStep(e.x, e.y, e) || !this.nearestRoom(e)) return false;
    const { x, y } = this.nearestRoom(e);
    Object.assign(e, { x, y, fromX: x, fromY: y });
    return true;
  }
  nearestRoom(e) {
    const w = this.world;
    let best = null;
    for (let y = 0; y < w.h; y++) for (let x = 0; x < w.w; x++) {
      const far = dist(x - e.x, y - e.y);
      if ((!best || far < best.far) && this.canStep(x, y, e) && !this.cells(e, x, y).some((c) => w.river.has(`${c}`))) best = { x, y, far };
    }
    return best;
  }

  // ---- waves ----
  startWave() {
    if (this.waveInRound >= this.wavesThisRound) { this.startBoss(); return; }
    this.wave++;
    this.waveInRound++;
    const fixed = T.WAVES[this.wave - 1];
    this.queue = fixed ? [...fixed] : [];
    if (!fixed) for (let i = T.waveSize(this.world.round); i > 0; i--) this.queue.push(this.randomType(this.world.round));
    if (this.world.mayhem.has('rowdy')) for (let i = 0; i < 2; i++) this.queue.push(this.randomType(this.world.round));
    // More goblins, more trouble.
    for (let i = Math.round(this.queue.length * T.EXTRA.enemies * (this.world.crew.length - 1)); i > 0; i--) this.queue.push(this.randomType(this.world.round));
    this.world.emit('wave', { wave: this.waveInRound, of: this.wavesThisRound });
    this.sendIn();
  }

  randomType(round) {
    const titans = [...this.queue, ...this.list.map((e) => e.type)].filter((t) => t === 'titan').length;
    const pool = Object.keys(T.MIX).filter((type) => round >= T.MIX[type].from && !(type === 'titan' && titans >= T.mostTitans(round)));
    let r = this.world.random() * pool.reduce((sum, type) => sum + T.oddsOf(type, round), 0);
    return pool.find((type) => (r -= T.oddsOf(type, round)) < 0) || pool[0];
  }

  get cleared() {
    return this.inWaves && !this.list.length && !this.queue.length && this.waveInRound >= this.wavesThisRound && (this.bossMet || !this.bossDue);
  }

  // Nobody left of this wave, though there may be another.
  get beaten() { return this.inWaves && !this.quiet && !this.list.length && !this.queue.length; }

  sendIn() {
    while (this.queue.length && this.list.length < T.MAX_ENEMIES && this.arrive(this.queue[0])) this.queue.shift();
  }

  endTurn() {
    const w = this.world;
    if (!w.fight || this.quiet || w.versus || w.sandbox) return;
    this.elapsed++;
    this.nextWave();
  }

  nextWave() {
    if (this.queue.length) this.sendIn();
    else if (this.beaten && !this.cleared) { if (this.world.gate) this.world.endArea(); else this.startWave(); }
  }

  arrive(type) {
    const spot = this.arrivalSpot();
    if (!spot) return false;
    this.arrivals++;
    this.spawn(type, ...spot);
    return true;
  }

  arrivalSpot() {
    const w = this.world;
    // As far from the goblin as a small field allows.
    for (const far of [6, 5, 4]) {
      const spot = this.randomSpot((x, y) => (x < 2 || y < 2 || x >= w.w - 2 || y >= w.h - 2) && this.gap(x, y) >= far);
      if (spot) return spot;
    }
    return null;
  }

  randomSpot(test) {
    const w = this.world;
    const spots = [];
    for (let y = 0; y < w.h; y++) for (let x = 0; x < w.w; x++) if (w.isEmpty(x, y) && test(x, y)) spots.push([x, y]);
    return spots[Math.floor(w.random() * spots.length)];
  }

  // ---- seeing and walking ----
  // Each enemy is after whoever is nearest when it makes up its mind: world.goblin, meanwhile.
  // e: whoever would be standing there, if it is a big one.
  distance(x, y, e = null) {
    const { goblin: g } = this.world;
    const off = (at, to) => Math.max(at - to, to - at - Number(!!e?.wide));
    return Math.max(off(x, g.x), off(y, g.y), 0);
  }

  // How far it is to anyone at all.
  gap(x, y) { const { goblin: g } = this.world.nearest({ x, y }); return Math.max(Math.abs(x - g.x), Math.abs(y - g.y)); }

  // Direction to the goblin if it is in a straight line with nothing solid in
  // the way. Barrels don't count: enemies are rash enough to attack through them.
  // Water stops a horse, but not a musket ball.
  lineUp(x, y, range, onFoot = false) {
    const g = this.world.goblin;
    const dx = g.x - x;
    const dy = g.y - y;
    const n = Math.abs(dx) + Math.abs(dy);
    if ((dx && dy) || !n || n > range) return null;
    const dir = [Math.sign(dx), Math.sign(dy)];
    for (let i = 1; i < n; i++) {
      const [tx, ty] = [x + dir[0] * i, y + dir[1] * i];
      if (this.world.obstacleAt(tx, ty) || (onFoot && this.world.wet(tx, ty))) return null;
    }
    return dir;
  }

  canStep(x, y, e = null) {
    const w = this.world;
    if (!e?.wide) return w.canEnter(x, y) && !w.someoneAt(x, y);
    return this.cells(e, x, y).every(([i, j]) => (this.fills(e, i, j) ? w.inBounds(i, j) && !w.wet(i, j) && !w.obstacleAt(i, j) : w.canEnter(i, j)) && !w.someoneAt(i, j));
  }
  // As lineUp, from any part of it.
  facing(e, x, y, range) {
    for (const c of this.cells(e, x, y)) { const dir = this.lineUp(...c, range); if (dir) return dir; }
    return null;
  }

  // First step of the shortest walk to a tile that passes the test.
  stepToward(e, test) {
    const seen = new Set([`${e.x},${e.y}`]);
    let edge = [{ x: e.x, y: e.y, first: null }];
    while (edge.length) {
      const next = [];
      for (const n of edge) {
        for (const d of DIRS) {
          const x = n.x + d[0];
          const y = n.y + d[1];
          if (seen.has(`${x},${y}`) || !this.canStep(x, y, e)) continue;
          seen.add(`${x},${y}`);
          const first = n.first || d;
          if (test(x, y)) return first;
          next.push({ x, y, first });
        }
      }
      edge = next;
    }
    return null;
  }

  // The straight run of tiles an attack covers, up to and including what stops it.
  lane(e) {
    const w = this.world;
    const tiles = [];
    let x = e.x + e.dir[0];
    let y = e.y + e.dir[1];
    while (w.inBounds(x, y) && !w.obstacleAt(x, y) && !(e.type === 'knight' && w.wet(x, y))) {
      tiles.push({ x, y });
      if (e.type === 'dwarf' ? w.bombs.some((b) => b.x === x && b.y === y && b.state === 'armed') : w.solidBombAt(x, y)) break;
      x += e.dir[0];
      y += e.dir[1];
    }
    return tiles;
  }

  square({ x, y }) {
    const tiles = [];
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (this.world.inBounds(x + i, y + j)) tiles.push({ x: x + i, y: y + j });
    return tiles;
  }

  // What a wizard's missile covers: 2 x 2 tiles, of which its mark is the corner nearest 0,0.
  missile({ x, y }) { return [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]].filter((c) => this.world.inBounds(...c)).map(([i, j]) => ({ x: i, y: j })); }

  // Tiles about to be hit. now: at the end of this turn, unless something stops it.
  threats() {
    return this.list.filter((e) => ['windup', 'charge', 'cast'].includes(e.state)).map((e) => ({
      enemy: e,
      tiles: e.type === 'wizard' ? this.missile(e.mark) : e.marks.length ? e.marks : this.lane(e),
      now: e.state !== 'windup' || e.turns <= 1,
    }));
  }

  // ---- being blown up ----
  dazzle(x, y, turns) {
    const e = this.at(x, y);
    if (!e || e.state === 'arrive' || e.aloft) return;
    // One Firework, however many of its tiles are lit.
    if (e.wide && e.dazed === this.world.blow) return;
    e.dazed = this.world.blow;
    if (e.posing) this.mind.reveal(e, 'found');
    this.set(e, 'stunned', e.who ? Math.min(BOSS.daze, turns) : turns);
    this.world.emit('dazzled', { enemy: e });
  }

  // steady: a hit that doesn't stagger, such as fire.
  blasted(x, y, power, source, chain, steady = false) {
    if (power) this.mind.unmask(x, y);
    for (const e of [...this.list]) {
      const p = this.pos(e);
      if (e.aloft || e.state === 'arrive' || !this.cells(e, Math.round(p.x), Math.round(p.y)).some(([i, j]) => i === x && j === y)) continue;
      // Hurt once by each blast, however many of its tiles are in it.
      if (e.wide && power) { if (e.blow === this.world.blow) continue; e.blow = this.world.blow; }
      if (e.who && power && this.mind.shrugs(e, steady, source, chain)) { this.world.emit('bossKnack', { enemy: e, kind: 'shrug' }); continue; }
      const hits = e.who ? power * this.mind.weak(e, steady) : power;
      if (e.posing) this.mind.reveal(e, 'found');
      e.health -= hits;
      if (e.who && this.mind.saved(e)) continue;
      if (e.health > 0) {
        if (!steady && !(hits < ENEMIES[e.type].steadfast)) this.set(e, 'stunned', Math.max(T.STAGGER, e.state === 'stunned' ? e.turns : 0));
        if (e.sheep) this.restore(e);
        this.world.emit('enemyHit', { enemy: e });
        continue;
      }
      this.list.splice(this.list.indexOf(e), 1);
      chain.pot += ENEMIES[e.type].points;
      const { pusher } = source;                    // whoever nudged the bomb that did it
      const extra = pusher?.knack.tracker || 0;
      this.world.maybeDropGold(e.type, x, y, chain, extra);
      if (e.who) this.mind.spoils(e, x, y, chain); else this.world.maybeDropDrink(x, y, extra);
      if (extra) this.world.as(pusher, () => this.world.emit('tracked', { x, y }));
      this.world.mayhem.beaten(e, source, chain);
      this.world.emit('enemyDown', { enemy: e, x, y, from: { x: source.x, y: source.y } });
    }
  }

  // Into the river, and out of the fight.
  drown(e, chain) {
    if (e.aloft) return;
    if (e.who && this.dunk(e)) return;
    const { points } = ENEMIES[e.type];
    const own = !chain;
    if (own) { chain = this.world.newChain(); chain.blasts = 1; chain.count = 1 + Number(chain.sad); }
    this.list.splice(this.list.indexOf(e), 1);
    chain.pot += points;
    this.world.maybeDropGold(e.type, e.x, e.y, chain);
    this.world.maybeDropDrink(e.x, e.y);
    this.world.mayhem.beaten(e, null, chain);
    this.world.emit('drown', { enemy: e, x: e.x, y: e.y });
    if (own) this.world.finishChain(chain);
  }

  // Goblins float: a boss climbs out again, the worse for it.
  dunk(e) {
    const dry = e.health > BOSS.swim && (e.wide ? this.nearestRoom(e) : this.world.dryLand(e.x, e.y));
    if (!dry) return false;
    this.world.emit('splash', { x: e.x, y: e.y });
    e.health -= BOSS.swim;
    this.mind.saved(e);
    Object.assign(e, { x: dry.x, y: dry.y, marks: [] });
    this.set(e, 'stunned', T.STAGGER);
    return true;
  }

  // ---- sheep ----
  canPolymorph(e) { return e.state !== 'arrive' && !e.aloft && !e.sheep && (e.who || !ENEMIES[e.type].steadfast); }

  // Whatever it was up to is forgotten. Now and then the spell comes out wrong.
  polymorph(e, { turns, backfire }) {
    e.sheep = e.who ? Math.min(BOSS.sheep, turns) : turns;
    e.form = this.world.random() < backfire ? 'chicken' : 'sheep';
    e.marks = [];
    if (e.posing) this.mind.reveal(e, 'found');
    this.set(e, 'wait');
    this.world.emit('polymorphed', { enemy: e });
  }

  // Itself again. The state it is in stays: a blast has already stunned it.
  restore(e, by = null) {
    e.sheep = 0;
    e.form = null;
    this.world.emit('restored', { enemy: e, by });
  }

  // Sheep amble about; chickens never stop.
  graze(e) {
    if (--e.sheep <= 0) { this.restore(e); this.set(e, 'wait'); return; }
    if (e.turns > 0) return;
    const free = DIRS.filter(([dx, dy]) => this.canStep(e.x + dx, e.y + dy, e));
    if (free.length && (e.form === 'chicken' || this.world.random() < 0.5)) this.walk(e, free[Math.floor(this.world.random() * free.length)]);
    else this.set(e, 'wait');
  }

  // A wizard may give up its turn to turn a friend back.
  counterspell(e) {
    const near = this.list.filter((o) => o.sheep && dist(o.x - e.x, o.y - e.y) <= COUNTERSPELL.range);
    if (!near.length || this.world.random() >= COUNTERSPELL.chance) return false;
    this.restore(near[0], e);
    this.set(near[0], 'wait');
    this.set(e, 'wait');
    return true;
  }

  // ---- their part of the turn ----
  get still() { return !this.list.some((e) => ['move', 'charge', 'cast'].includes(e.state)); }

  attacks() {
    for (const e of [...this.list]) {
      e.turns--;
      if (e.state === 'windup' && e.turns <= 0) this.attack(e);
    }
  }

  moves() {
    // Troublemakers last, so a kick takes everyone else's plans into account.
    const late = (e) => Number(e.type === 'trouble');
    for (const e of [...this.list].sort((a, b) => late(a) - late(b))) {
      if (e.sheep) { this.graze(e); continue; }
      if (e.turns > 0) continue;
      if (e.state === 'arrive') { this.set(e, 'wait'); this.world.emit('arrived', { enemy: e }); } else this.world.as(this.world.nearest(e), () => this.think(e));
    }
  }

  animate(dt) {
    for (const e of [...this.list]) {
      e.t += dt;
      if (e.state === 'charge') this.charge(e);
      else if (e.state === 'move' && e.t >= (e.flit ? T.FLING_TIME : T.STEP_TIME)) { e.flit = false; const dizzy = e.reeling; e.reeling = false; this.set(e, dizzy ? 'stunned' : 'wait', dizzy ? T.STAGGER : 1); }
      else if (e.state === 'cast' && e.t >= T.FALL_TIME) { if (e.type === 'wizard') this.burn(e); else if (AFTER[e.type]) this[AFTER[e.type]](e); else this.land(e); }
    }
  }

  think(e) {
    if (e.who) { this.mind.think(e); return; }
    const def = ENEMIES[e.type];
    if (e.type === 'wizard') {
      if (this.counterspell(e)) return;
      if (e.blink) { this.blink(e); return; }
      const g = this.world.goblin;
      e.mark = this.pickMark(g);
      this.face(e);
      this.windUp(e, def);
      return;
    }
    if (def.arrows) {
      const inRange = (x, y) => this.distance(x, y) <= def.range && this.distance(x, y) >= 2;
      const step = inRange(e.x, e.y) ? null : this.stepToward(e, inRange);
      if (step) { this.walk(e, step); return; }
      if (this.distance(e.x, e.y) > def.range) { this.set(e, 'wait'); return; }
      e.marks = this.pickTargets(def.arrows);
      this.face(e);
      this.windUp(e, def);
      return;
    }
    if (e.type === 'trouble') { this.meddle(e, def); return; }
    if (AFTER[e.type]) {
      const aim = e.type === 'ice' ? (x, y) => this.lineUp(x, y, def.range, true)
        : e.type === 'flame' ? (x, y) => this.diagonal(x, y, def.range) : (x, y) => this.beside(x, y);
      const dir = aim(e.x, e.y);
      if (dir) {
        e.dir = dir;
        e.marks = e.type === 'titan' ? this.swing(e) : this.ray(e, def.range);
        this.windUp(e, def);
        return;
      }
      const step = this.stepToward(e, aim);
      if (step) this.walk(e, step); else this.set(e, 'wait');
      return;
    }
    const near = e.type === 'dwarf' ? 2 : 1;       // dwarves like some room
    const good = (x, y) => this.distance(x, y) >= near && this.lineUp(x, y, def.range, e.type === 'knight');
    const dir = good(e.x, e.y);
    if (dir) { e.dir = dir; this.windUp(e, def); return; }
    const step = this.stepToward(e, good);
    if (!step) { this.set(e, 'wait'); return; }
    this.walk(e, step);
  }

  // ---- elementals and titans ----
  // Direction to the goblin along a diagonal with nothing solid in the way.
  diagonal(x, y, range) {
    const g = this.world.goblin;
    const n = Math.abs(g.x - x);
    if (!n || n !== Math.abs(g.y - y) || n > range) return null;
    const dir = [Math.sign(g.x - x), Math.sign(g.y - y)];
    for (let i = 1; i < n; i++) if (this.blocks(x + dir[0] * i, y + dir[1] * i)) return null;
    return dir;
  }
  beside(x, y) {
    const g = this.world.goblin;
    return Math.abs(g.x - x) + Math.abs(g.y - y) === 1 ? [g.x - x, g.y - y] : null;
  }
  // Fire goes straight through ice.
  blocks(x, y) { const o = this.world.obstacleAt(x, y); return !!o && o.type !== 'spikes'; }

  // The tiles in front of an elemental: all the way to its range, or to what is in the way.
  ray(e, range) {
    const w = this.world;
    const tiles = [];
    for (let i = 1; i <= range; i++) {
      const [x, y] = [e.x + e.dir[0] * i, e.y + e.dir[1] * i];
      if (!w.inBounds(x, y) || (e.type === 'flame' ? this.blocks(x, y) : w.obstacleAt(x, y) || w.wet(x, y))) break;
      tiles.push({ x, y });
    }
    return tiles;
  }

  // A titan's fist sweeps the tile in front and one either side of it, unless
  // that would leave the goblin nowhere to go.
  swing(e) {
    const w = this.world;
    const g = w.goblin;
    const [dx, dy] = e.dir;
    const wide = [[0, 0], [dy, dx], [-dy, -dx]].map(([i, j]) => ({ x: g.x + i, y: g.y + j })).filter((t) => w.inBounds(t.x, t.y));
    return this.fair(wide) ? wide : wide.slice(0, 1);
  }

  // Whether every goblin this would hit has somewhere to step out to.
  fair(tiles) {
    const hit = (x, y) => tiles.some((t) => t.x === x && t.y === y);
    return this.world.living.every(({ goblin: g }) => !hit(g.x, g.y) || DIRS.some(([i, j]) => this.world.canEnter(g.x + i, g.y + j) && !hit(g.x + i, g.y + j)));
  }

  strikes(e, fling) {
    const w = this.world;
    const { cost, rest } = ENEMIES[e.type];
    const tiles = e.marks;
    e.marks = [];
    this.set(e, 'wait', rest);
    w.smack(tiles, cost, e, fling);
    return tiles;
  }

  freeze(e) {
    const tiles = this.strikes(e, 1);
    this.world.emit('spikes', { enemy: e, tiles, left: this.world.freeze(tiles) });
  }

  scorch(e) {
    const w = this.world;
    const tiles = this.strikes(e, 1);
    w.emit('scorch', { enemy: e, tiles });
    for (const t of tiles) {
      const o = w.obstacleAt(t.x, t.y);
      if (o) w.melt(o);
      w.strike(t.x, t.y, 1, null);
    }
    w.spark(tiles, T.CHAIN_DELAY);
    w.soak(null);
  }

  punch(e) {
    const tiles = this.strikes(e, T.FLING_TILES + 1);
    this.world.emit('punch', { enemy: e, tiles });
    this.world.spark(tiles);
  }

  walk(e, step) {
    e.dir = step;
    if (e.type === 'titan' && !e.sheep) this.world.emit('stomp', { enemy: e });
    this.set(e, 'move');
    e.fromX = e.x;
    e.fromY = e.y;
    e.x += step[0];
    e.y += step[1];
  }

  face(e) {
    const g = this.world.goblin;
    const mid = e.wide ? 0.5 : 0;
    const [dx, dy] = [g.x - e.x - mid, g.y - e.y - mid];
    e.dir = Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx) || 1, 0] : [0, Math.sign(dy)];
  }

  // Archers aim where the goblin stands. Extra arrows cover the ways out, but
  // always leave one.
  pickTargets(arrows) {
    const w = this.world;
    const g = w.goblin;
    const marks = [{ x: g.x, y: g.y }];
    const ways = DIRS.map(([dx, dy]) => ({ x: g.x + dx, y: g.y + dy })).filter((t) => w.canEnter(t.x, t.y));
    while (marks.length < arrows && ways.length > 1) {
      const [way] = ways.splice(Math.floor(w.random() * ways.length), 1);
      if (this.fair([...marks, way])) marks.push(way);
    }
    return marks;
  }

  // Troublemakers keep away and litter the ground near the goblin with traps.
  meddle(e, def) {
    const w = this.world;
    const kick = this.pickKick(e);
    if (kick && w.random() < T.KICK.chance) { this.kick(e, kick, def.rest); return; }
    const far = this.distance(e.x, e.y);
    if (far <= 2) {
      const away = DIRS.filter(([dx, dy]) => this.canStep(e.x + dx, e.y + dy) && this.distance(e.x + dx, e.y + dy) > far);
      if (away.length) { this.walk(e, away[Math.floor(w.random() * away.length)]); return; }
    }
    const spot = far <= def.range && w.traps.length < T.MAX_TRAPS && this.trapSpot();
    if (spot) {
      const kinds = Object.keys(T.TRAPS);
      const trap = { id: w.nextId++, type: kinds[Math.floor(w.random() * kinds.length)], x: spot[0], y: spot[1], fromX: e.x, fromY: e.y };
      w.traps.push(trap);
      this.face(e);
      this.set(e, 'toss', def.rest);
      w.emit('trapThrown', { enemy: e, trap });
      return;
    }
    // Nothing to throw: get closer, or mill about rather than block the way.
    const free = DIRS.filter(([dx, dy]) => this.canStep(e.x + dx, e.y + dy));
    const step = far > def.range ? this.stepToward(e, (x, y) => this.distance(x, y) <= def.range) : free[Math.floor(w.random() * free.length)];
    if (step) this.walk(e, step); else this.set(e, 'wait');
  }

  // An explosive beside the troublemaker can be booted straight ahead. It picks the
  // one that ends nearest the goblin, if that is closer than where it lies now.
  pickKick(e) {
    const w = this.world;
    const g = w.goblin;
    const gap = (x, y) => Math.abs(g.x - x) + Math.abs(g.y - y);
    let best = null;
    for (const dir of DIRS) {
      const bomb = w.bombAt(e.x + dir[0], e.y + dir[1]);
      if (!bomb || bomb.state !== 'armed') continue;
      for (let i = 1; i <= T.KICK.range; i++) {
        const [x, y] = [bomb.x + dir[0] * i, bomb.y + dir[1] * i];
        if (!w.canLand(bomb.type, x, y) || !gap(x, y)) break;
        if (gap(x, y) < (best ? best.gap : gap(bomb.x, bomb.y)) && this.leavesWayOut(bomb, x, y)) best = { bomb, dir, x, y, tiles: i, gap: gap(x, y) };
      }
    }
    return best;
  }

  // With the bomb there, could the goblin still get through its next turn unhurt?
  // extra: whatever is thrown along with it.
  leavesWayOut(bomb, x, y, extra = [], dazzles = false) {
    const { x: bx, y: by } = bomb;
    Object.assign(bomb, { x, y });
    const safe = this.escape(extra, dazzles);
    Object.assign(bomb, { x: bx, y: by });
    return safe;
  }

  // Every tile that will hurt by the end of the next turn. extra: bombs that aren't there yet.
  // dazzles: count the ones that only dazzle too.
  doom(extra = [], dazzles = false) {
    const w = this.world;
    const danger = new Set(this.threats().filter((t) => t.now).flatMap((t) => t.tiles).map((t) => `${t.x},${t.y}`));
    for (const f of w.fires) danger.add(`${f.x},${f.y}`);
    // Everything that goes off next turn, and all that it sets off.
    const all = [...w.bombs, ...w.falling, ...extra];
    const booms = all.filter((b) => b.fuse !== null && b.fuse <= 1);
    for (const b of booms) {
      for (const t of w.blastOf(b)) {
        if (dazzles || T.EXPLOSIVES[b.type].power) danger.add(`${t.x},${t.y}`);
        for (const o of all) if (o.state !== 'falling' && o.x === t.x && o.y === t.y && !booms.includes(o)) booms.push(o);
      }
    }
    return danger;
  }

  // Whether everyone could get through their next turn unhurt.
  escape(extra = [], dazzles = false) {
    const w = this.world;
    const danger = this.doom(extra, dazzles);
    return w.living.every(({ goblin }) => this.wayOut(goblin, danger));
  }
  wayOut(g, danger) {
    const w = this.world;
    const ways = g.snared ? [] : DIRS.map(([dx, dy]) => [g.x + dx, g.y + dy]).filter(([i, j]) => w.canEnter(i, j));
    const safe = [[g.x, g.y], ...ways].some(([i, j]) => !danger.has(`${i},${j}`) && !w.trapAt(i, j));
    const boxedIn = !g.snared && !ways.length;
    return safe && !boxedIn;
  }

  kick(e, { bomb, dir, x, y, tiles }, rest) {
    e.dir = dir;
    this.set(e, 'toss', rest);
    Object.assign(bomb, { fromX: bomb.x, fromY: bomb.y, x, y, state: 'flying', timer: tiles * T.KICK.time, rolls: tiles * T.KICK.time });
    this.world.emit('kick', { enemy: e, bomb });
  }

  // Within two tiles of the goblin, but never on anyone's last safe way out.
  trapSpot() {
    const w = this.world;
    const last = w.living.flatMap(({ goblin: g }) => {
      const exits = DIRS.map(([dx, dy]) => [g.x + dx, g.y + dy]).filter(([x, y]) => w.canEnter(x, y) && !w.trapAt(x, y));
      return exits.length > 1 ? [] : exits;
    });
    return this.randomSpot((x, y) => this.distance(x, y) <= 2 && !last.some(([a, b]) => a === x && b === y));
  }

  // Wizards catch the goblin in one corner of the blast, picked at random, and
  // where possible with a free tile to step out onto.
  pickMark(g) {
    const w = this.world;
    const marks = [];
    for (let j = -1; j <= 0; j++) for (let i = -1; i <= 0; i++) marks.push({ x: g.x + i, y: g.y + j });
    // All of it on the field, if it can be.
    const whole = marks.filter((m) => this.missile(m).length === 4);
    const fair = [whole, marks].map((list) => list.filter((m) => this.fair(this.missile(m)))).find((list) => list.length);
    const from = fair || marks;
    return from[Math.floor(w.random() * from.length)];
  }

  windUp(e, def) {
    this.set(e, 'windup', def.windup + this.world.extra('warning'));
    this.world.emit('windup', { enemy: e });
  }

  attack(e) {
    if (e.who) { this.mind.attack(e); return; }
    const w = this.world;
    const def = ENEMIES[e.type];
    if (e.type === 'knight') {
      this.set(e, 'charge');
      e.t = T.CHARGE_STEP;            // take the first step at once
      w.emit('charge', { enemy: e });
      this.charge(e);
    } else if (e.type === 'dwarf') {
      const tiles = [];
      let hit = false;
      for (const t of this.lane(e)) {
        tiles.push(t);
        if (w.struck([t]).length) { hit = true; break; }
      }
      w.emit('shot', { enemy: e, to: tiles[tiles.length - 1] || e });
      if (hit) w.smack(tiles.slice(-1), def.cost, e, 1);
      else w.spark(tiles);
      this.set(e, 'wait', def.rest);
    } else {
      this.set(e, 'cast');
      if (def.arrows) w.emit('loose', { enemy: e, tiles: e.marks });
    }
  }

  // Arrows come down.
  land(e) {
    const w = this.world;
    const tiles = e.marks;
    w.emit('arrows', { enemy: e, tiles });
    w.smack(tiles, ENEMIES[e.type].cost, e, 1);
    w.spark(tiles, T.CHAIN_DELAY);
    e.marks = [];
    this.set(e, 'wait', ENEMIES[e.type].rest);
  }

  burn(e) {
    const w = this.world;
    const tiles = this.missile(e.mark);
    const middle = { x: e.mark.x + 0.5, y: e.mark.y + 0.5 };
    w.emit('fireball', { enemy: e, ...middle, tiles });
    w.spark(tiles, T.CHAIN_DELAY);
    w.smack(tiles, ENEMIES.wizard.cost, middle, 1);
    e.blink = true;
    this.set(e, 'wait', ENEMIES.wizard.rest);
    for (const t of tiles) w.strike(t.x, t.y, 1, null);
    w.soak(null);
  }

  charge(e) {
    const w = this.world;
    while (e.t >= T.CHARGE_STEP) {
      e.t -= T.CHARGE_STEP;
      e.fromX = e.x;
      e.fromY = e.y;
      const x = e.x + e.dir[0];
      const y = e.y + e.dir[1];
      const inTheWay = w.living.filter((p) => (p.goblin.x === x && p.goblin.y === y) || w.struck([{ x, y }]).includes(p));
      if (inTheWay.length) {
        for (const p of inTheWay) w.as(p, () => w.hurt(ENEMIES.knight.cost, e, T.FLING_TILES));
        this.set(e, 'stunned', T.STAGGER);
        return;
      }
      if (!w.inBounds(x, y)) { this.set(e, 'stunned', T.STAGGER); return; }
      if (!w.canEnter(x, y)) {
        const lit = w.solidBombAt(x, y);
        if (lit) w.spark([{ x, y }]);
        this.set(e, 'stunned', this.at(x, y) ? T.STAGGER : T.CRASH);
        w.emit('crash', { enemy: e, x, y });
        return;
      }
      e.x = x;
      e.y = y;
      w.emit('gallop', { enemy: e });
    }
  }

  blink(e) {
    e.blink = false;
    const spot = this.randomSpot((x, y) => this.gap(x, y) >= 4 && this.gap(x, y) <= 7);
    const from = { x: e.x, y: e.y };
    if (spot) [e.x, e.y] = spot;
    this.set(e, 'wait');
    this.world.emit('blink', { enemy: e, from });
  }
}
