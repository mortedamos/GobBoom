// Knights, dwarves, wizards, archers and troublemakers: how they arrive, think and attack.
// Every attack is announced: threats() lists the tiles and how close it is.
import * as T from '../data/tuning.js';

const { ENEMIES } = T;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export class Enemies {
  constructor(world) {
    this.world = world;
    this.list = [];
    this.wave = 0;
    this.queue = [];
    this.quiet = false;      // tests: no arrivals
    this.reset(1);
  }

  reset(round) {
    this.list = [];
    this.queue = [];
    this.nextArrival = T.SURVIVAL.gap(round);    // turns
    this.waveInRound = 0;
    this.wavesThisRound = T.wavesIn(round);
    this.turnsLeft = T.SURVIVAL.turns;
    this.elapsed = 0;
    this.arrivals = 0;       // enemies this round
  }

  // The first enemies are already on the field when a round begins.
  startRound(round) {
    this.reset(round);
    if (this.world.mode === 'clear') this.startWave();
    else for (let i = 0; i < T.SURVIVAL.start(round); i++) this.arrive(this.randomType(round));
    for (const e of this.list) { this.set(e, 'wait'); this.world.emit('arrived', { enemy: e }); }
  }

  retreat() {
    for (const e of this.list) this.world.emit('retreat', { enemy: e });
    this.list = [];
    this.queue = [];
  }

  quickBonus() {
    const { perEnemy, base, gold, most } = T.QUICK;
    return Math.max(0, Math.min(most, (this.arrivals * perEnemy + base - this.elapsed) * gold));
  }

  at(x, y) { return this.list.find((e) => e.x === x && e.y === y); }

  pos(e) {
    const k = e.state === 'move' ? Math.min(1, e.t / T.STEP_TIME) : e.state === 'charge' ? Math.min(1, e.t / T.CHARGE_STEP) : 1;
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
    };
    this.list.push(e);
    this.world.emit('arriving', { enemy: e });
    return e;
  }

  // ---- waves ----
  startWave() {
    this.wave++;
    this.waveInRound++;
    const fixed = T.WAVES[this.wave - 1];
    this.queue = fixed ? [...fixed] : Array.from({ length: T.waveSize(this.world.round) }, () => this.randomType(this.world.round));
    this.world.emit('wave', { wave: this.waveInRound, of: this.wavesThisRound });
    this.sendIn();
  }

  randomType(round) {
    const pool = Object.entries(T.MIX).filter(([, m]) => round >= m.from);
    let r = this.world.random() * pool.reduce((sum, [, m]) => sum + m.weight, 0);
    return (pool.find(([, m]) => (r -= m.weight) < 0) || pool[0])[0];
  }

  get cleared() {
    return this.world.mode === 'clear' && !this.list.length && !this.queue.length && this.waveInRound >= this.wavesThisRound;
  }

  sendIn() {
    while (this.queue.length && this.list.length < T.MAX_ENEMIES && this.arrive(this.queue[0])) this.queue.shift();
  }

  endTurn() {
    const w = this.world;
    if (!w.fight || this.quiet) return;
    this.elapsed++;
    if (w.mode === 'clear') { this.nextWave(); return; }
    if (--this.turnsLeft <= 0) { w.endRound(); return; }
    if (--this.nextArrival > 0 || this.list.length >= T.SURVIVAL.most(w.round)) return;
    if (this.arrive(this.randomType(w.round))) this.nextArrival = T.SURVIVAL.gap(w.round);
  }

  nextWave() {
    if (this.queue.length) this.sendIn();
    else if (!this.list.length && !this.cleared) this.startWave();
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
      const spot = this.randomSpot((x, y) => (x < 2 || y < 2 || x >= w.w - 2 || y >= w.h - 2) && this.distance(x, y) >= far);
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
  distance(x, y) { return Math.max(Math.abs(x - this.world.goblin.x), Math.abs(y - this.world.goblin.y)); }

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

  canStep(x, y) { return this.world.canEnter(x, y) && !(this.world.goblin.x === x && this.world.goblin.y === y); }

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
          if (seen.has(`${x},${y}`) || !this.canStep(x, y)) continue;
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

  // Tiles about to be hit. now: at the end of this turn, unless something stops it.
  threats() {
    return this.list.filter((e) => ['windup', 'charge', 'cast'].includes(e.state)).map((e) => ({
      enemy: e,
      tiles: e.type === 'wizard' ? this.square(e.mark) : e.marks.length ? e.marks : this.lane(e),
      now: e.state !== 'windup' || e.turns <= 1,
    }));
  }

  // ---- being blown up ----
  dazzle(x, y, turns) {
    const e = this.at(x, y);
    if (!e || e.state === 'arrive') return;
    this.set(e, 'stunned', turns);
    this.world.emit('dazzled', { enemy: e });
  }

  // steady: a hit that doesn't stagger, such as fire.
  blasted(x, y, power, source, chain, steady = false) {
    for (const e of [...this.list]) {
      const p = this.pos(e);
      if (e.state === 'arrive' || Math.round(p.x) !== x || Math.round(p.y) !== y) continue;
      e.health -= power;
      if (e.health > 0) {
        if (!steady) this.set(e, 'stunned', Math.max(T.STAGGER, e.state === 'stunned' ? e.turns : 0));
        this.world.emit('enemyHit', { enemy: e });
        continue;
      }
      this.list.splice(this.list.indexOf(e), 1);
      chain.pot += ENEMIES[e.type].points;
      this.world.dropCoins(x, y, ENEMIES[e.type].gold, chain);
      this.world.maybeDropDrink(x, y);
      this.world.emit('enemyDown', { enemy: e, x, y, from: { x: source.x, y: source.y } });
    }
  }

  // Into the river, and out of the fight.
  drown(e, chain) {
    const { points, gold } = ENEMIES[e.type];
    const own = !chain;
    if (own) { chain = this.world.newChain(); chain.count = chain.blasts = 1; }
    this.list.splice(this.list.indexOf(e), 1);
    chain.pot += points;
    this.world.dropCoins(e.x, e.y, gold, chain);
    this.world.maybeDropDrink(e.x, e.y);
    this.world.emit('drown', { enemy: e, x: e.x, y: e.y });
    if (own) this.world.finishChain(chain);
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
    for (const e of [...this.list]) {
      if (e.turns > 0) continue;
      if (e.state === 'arrive') { this.set(e, 'wait'); this.world.emit('arrived', { enemy: e }); } else this.think(e);
    }
  }

  animate(dt) {
    for (const e of [...this.list]) {
      e.t += dt;
      if (e.state === 'charge') this.charge(e);
      else if (e.state === 'move' && e.t >= T.STEP_TIME) this.set(e, 'wait');
      else if (e.state === 'cast' && e.t >= T.FALL_TIME) { if (e.type === 'wizard') this.burn(e); else this.land(e); }
    }
  }

  think(e) {
    const def = ENEMIES[e.type];
    if (e.type === 'wizard') {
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
    const near = e.type === 'dwarf' ? 2 : 1;       // dwarves like some room
    const good = (x, y) => this.distance(x, y) >= near && this.lineUp(x, y, def.range, e.type === 'knight');
    const dir = good(e.x, e.y);
    if (dir) { e.dir = dir; this.windUp(e, def); return; }
    const step = this.stepToward(e, good);
    if (!step) { this.set(e, 'wait'); return; }
    this.walk(e, step);
  }

  walk(e, step) {
    e.dir = step;
    this.set(e, 'move');
    e.fromX = e.x;
    e.fromY = e.y;
    e.x += step[0];
    e.y += step[1];
  }

  face(e) {
    const g = this.world.goblin;
    e.dir = Math.abs(g.x - e.x) >= Math.abs(g.y - e.y) ? [Math.sign(g.x - e.x) || 1, 0] : [0, Math.sign(g.y - e.y)];
  }

  // Archers aim where the goblin stands. Extra arrows cover the ways out, but
  // always leave one.
  pickTargets(arrows) {
    const w = this.world;
    const g = w.goblin;
    const marks = [{ x: g.x, y: g.y }];
    const ways = DIRS.map(([dx, dy]) => ({ x: g.x + dx, y: g.y + dy })).filter((t) => w.canEnter(t.x, t.y));
    while (marks.length < arrows && ways.length > 1) marks.push(ways.splice(Math.floor(w.random() * ways.length), 1)[0]);
    return marks;
  }

  // Troublemakers keep away and litter the ground near the goblin with traps.
  meddle(e, def) {
    const w = this.world;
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

  // Within two tiles of the goblin, but never on the last safe way out.
  trapSpot() {
    const w = this.world;
    const g = w.goblin;
    const exits = DIRS.map(([dx, dy]) => [g.x + dx, g.y + dy]).filter(([x, y]) => w.canEnter(x, y) && !w.trapAt(x, y));
    return this.randomSpot((x, y) => this.distance(x, y) <= 2
      && !(exits.length <= 1 && exits.some(([a, b]) => a === x && b === y)));
  }

  // Wizards catch the goblin at the edge of the blast, never the middle, and
  // where possible with a free tile to step out onto.
  pickMark(g) {
    const w = this.world;
    const marks = [];
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && w.inBounds(g.x + i, g.y + j)) marks.push({ x: g.x + i, y: g.y + j });
    const fair = marks.filter((m) => DIRS.some(([dx, dy]) => w.canEnter(g.x + dx, g.y + dy)
      && Math.max(Math.abs(g.x + dx - m.x), Math.abs(g.y + dy - m.y)) > 1));
    const from = fair.length ? fair : marks;
    return from[Math.floor(w.random() * from.length)];
  }

  windUp(e, def) {
    this.set(e, 'windup', def.windup);
    this.world.emit('windup', { enemy: e });
  }

  attack(e) {
    const w = this.world;
    const def = ENEMIES[e.type];
    if (e.type === 'knight') {
      this.set(e, 'charge');
      e.t = T.CHARGE_STEP;            // take the first step at once
      w.emit('charge', { enemy: e });
      this.charge(e);
    } else if (e.type === 'dwarf') {
      const p = w.goblinPos();
      const tiles = [];
      let hit = false;
      for (const t of this.lane(e)) {
        tiles.push(t);
        if (Math.round(p.x) === t.x && Math.round(p.y) === t.y) { hit = true; break; }
      }
      w.emit('shot', { enemy: e, to: tiles[tiles.length - 1] || e });
      if (hit) w.hurt(def.cost, e, 1);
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
    const p = w.goblinPos();
    const tiles = e.marks;
    w.emit('arrows', { enemy: e, tiles });
    if (tiles.some((t) => Math.round(p.x) === t.x && Math.round(p.y) === t.y)) w.hurt(ENEMIES[e.type].cost, e, 1);
    w.spark(tiles, T.CHAIN_DELAY);
    e.marks = [];
    this.set(e, 'wait', ENEMIES[e.type].rest);
  }

  burn(e) {
    const w = this.world;
    const tiles = this.square(e.mark);
    const p = w.goblinPos();
    w.emit('fireball', { enemy: e, x: e.mark.x, y: e.mark.y, tiles });
    w.spark(tiles, T.CHAIN_DELAY);
    if (tiles.some((t) => Math.round(p.x) === t.x && Math.round(p.y) === t.y)) w.hurt(ENEMIES.wizard.cost, e.mark, 1);
    e.blink = true;
    this.set(e, 'wait', ENEMIES.wizard.rest);
    for (const t of tiles) w.strike(t.x, t.y, 1, null);
    w.soak(null);
  }

  charge(e) {
    const w = this.world;
    const g = w.goblin;
    while (e.t >= T.CHARGE_STEP) {
      e.t -= T.CHARGE_STEP;
      e.fromX = e.x;
      e.fromY = e.y;
      const x = e.x + e.dir[0];
      const y = e.y + e.dir[1];
      const p = w.goblinPos();
      if ((g.x === x && g.y === y) || (Math.round(p.x) === x && Math.round(p.y) === y)) {
        w.hurt(ENEMIES.knight.cost, e, T.FLING_TILES);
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
    const spot = this.randomSpot((x, y) => this.distance(x, y) >= 4 && this.distance(x, y) <= 7);
    const from = { x: e.x, y: e.y };
    if (spot) [e.x, e.y] = spot;
    this.set(e, 'wait');
    this.world.emit('blink', { enemy: e, from });
  }
}
