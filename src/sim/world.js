// The rules of GobBoom!, with no graphics or sound. The view reads the state
// below and drains `events` after each update.
import * as T from '../data/tuning.js';
import { GOBLINS, POWERS } from '../data/goblins.js';
import { BOSSES, RUSH } from '../data/bosses.js';
import { Enemies } from './enemies.js';

const { EXPLOSIVES, OBSTACLES, TARGETS } = T;
export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const key = (x, y) => `${x},${y}`;
const LEGEND = {
  T: ['obstacle', 'tree'], C: ['obstacle', 'crate'], W: ['obstacle', 'wall'],
  K: ['keg', 'keg'], d: ['target', 'straw'], D: ['target', 'helmet'],
};

// What a burning tile does each turn. steady: it doesn't stagger enemies.
const FLAMES = { power: 1, steady: true };

export class World {
  // mode is 'practice' (dummies, no hearts lost), 'survival', 'clear', 'rush' (bosses only) or 'puzzle'
  // (no enemies, a few bombs, every obstacle to clear, and no second chances).
  // goblin: who is playing, from goblins.js. Puzzles are always Gobb's.
  constructor(map, { mode = 'practice', random = Math.random, goblin = 'gobb' } = {}) {
    this.mode = mode;
    this.who = mode === 'puzzle' ? 'gobb' : goblin;
    this.knack = GOBLINS[this.who].knack;
    this.power = POWERS[this.knack.power] || null;     // an ability with a button
    this.charging = 0;       // turns until it can be used again
    this.blessed = false;    // the Bishop's gods are paying attention
    this.heartbroken = false;
    this.random = random;
    this.slowdown = mode !== 'practice' ? T.FIGHT_SLOWDOWN : 1;
    this.hearts = T.HEARTS;
    this.gold = 0;
    this.coins = [];
    this.over = false;
    this.events = [];
    this.obstacles = new Map();
    this.targets = [];
    this.bombs = [];
    this.regrowing = [];
    this.nextId = 1;
    this.nextChain = 1;
    this.liveChains = new Set();
    this.score = 0;
    this.bestChain = 0;
    this.selected = 'gob';
    this.stage = 'plan';     // see advance()
    this.turn = 1;
    this.throws = T.THROWS;  // left this turn
    this.moves = T.MOVES;    // left this turn
    this.queued = null;      // the move the player asked for
    this.pendingThrow = null;
    this.unlocked = [...T.THROWABLE];   // explosives usable this round
    this.bought = [];        // explosives for the next round
    this.offers = [];        // what the shop is selling
    this.ammo = {};          // throws ready now, for each unlocked explosive
    this.recharging = [];    // { type, turns } until each comes back
    this.source = map;       // rows of letters, or a function that draws a new field
    this.map = null;
    this.puzzle = mode === 'puzzle';
    this.fight = mode !== 'practice' && !this.puzzle;
    this.failed = null;      // how a puzzle was lost: 'blast' or 'empty'
    this.phase = 'play';     // play, ending (the wave or round is won), leaving, entering, shop
    this.round = 0;
    this.drinks = {};        // turns left for each active drink
    this.bottles = [];       // drinks lying on the ground
    this.offer = null;       // { bottle, lost }: one drink too many, so everything waits for answer()
    this.dry = 0;            // enemies in a row without a drink
    this.skint = 0;          // and without gold
    this.quickBonus = 0;
    this.foes = new Enemies(this);
    if (this.fight) {
      this.bought = [...T.FIRST_ROUND];
      this.startRound();
    } else if (this.puzzle) {
      this.round = 1;        // which puzzle this is
      this.layOut();
      this.setPuzzle();
    } else {
      this.layOut();
      this.startTurn();
    }
  }

  // Set out the map and the goblin; a new field if there is one to draw.
  // through: the side of the gate the goblin is coming from, within a round.
  // again: the same field as before.
  layOut(through = null, again = false) {
    // A source is rows of letters, { terrain, rows, huts }, or a function that draws one.
    const drawn = again ? this.drawn : typeof this.source === 'function' ? this.source(this.random, this.drawn, through && this.terrain, through, this.round) : this.source;
    this.drawn = Array.isArray(drawn) ? { terrain: 'meadow', rows: drawn } : drawn;
    this.map = this.drawn.rows;
    this.terrain = this.drawn.terrain;
    this.gate = this.drawn.gate ? { ...this.drawn.gate, open: false } : null;      // { side, at }: see fields.js
    this.entry = this.drawn.entry || null;
    this.scene = null;       // the goblin on its way between areas
    this.river = new Map();  // key -> { x, y, bridge, out, open }
    this.traps = [];
    this.trow = null;        // { x, y, path, t, coin } while Trow Tonic lasts
    this.h = this.map.length;
    this.w = this.map[0].length;
    if (this.map.some((row) => row.length !== this.w)) throw new Error('Map rows differ in length');
    let start = [0, 0];
    this.obstacles.clear();
    this.targets = [];
    this.bombs = [];
    this.coins = [];
    this.bottles = [];
    this.finds = [];         // bombs that fell out of obstacles in a puzzle: { id, type, x, y }
    this.chests = [];        // { id, x, y, tiles, items }
    this.loot = null;        // the chest standing open, while everything waits for take() or leaveChest()
    this.blow = 0;           // counts blasts, so one hurts a hut once however many tiles it covers
    this.regrowing = [];
    this.map.forEach((row, y) => [...row].forEach((c, x) => {
      if (c === 'G') start = [x, y];
      // out: turns until a broken bridge is mended. open: turns until ice closes.
      if (c === '~' || c === '=') this.river.set(key(x, y), { x, y, bridge: c === '=', out: 0, open: 0 });
      const entry = LEGEND[c];
      if (entry) this.place(entry[0], entry[1], x, y);
    }));
    for (const h of this.drawn.huts || []) this.build(h);
    this.pendingThrow = this.queued = null;
    this.fires = [];         // burning tiles: { x, y, left }
    this.recharging = [];
    this.charging = 0;
    if (this.puzzle) this.unlocked = T.THROWABLE.filter((id) => this.drawn.supply[id]);
    this.ammo = Object.fromEntries(this.unlocked.map((id) => [id, this.capacity(id)]));
    if (!this.unlocked.includes(this.selected)) [this.selected] = this.unlocked;
    this.goblin = {
      x: start[0], y: start[1], fromX: start[0], fromY: start[1],
      mode: 'idle', t: 0, duration: 1, safe: false, face: [0, 1],
      held: false, chilled: false,          // by a trap, for this turn
      snared: false, frosted: false,        // for the next one
      dazed: false,                         // chilled by glitter, not by a trap
      sheep: 0,                             // turns left as one, courtesy of Grizzleghast
    };
  }

  // ---- puzzles ----
  setPuzzle() {
    this.before = { score: this.score, bestChain: this.bestChain };
    this.startTurn();
    this.emit('puzzle', { number: this.round });
  }

  // The same puzzle from the top, with the score as it was.
  retry() {
    if (!this.puzzle || this.phase !== 'play') return false;
    Object.assign(this, this.before, { over: false, failed: null });
    this.liveChains.clear();
    this.events = [];
    this.layOut(null, true);
    this.emit('area');
    this.setPuzzle();
    return true;
  }

  // Nothing left that could still go off. Barrels alone are no use without a spark.
  get spent() {
    return !this.fires.length && !this.bombs.some((b) => b.fuse !== null) && !this.flying
      && !this.unlocked.some((id) => EXPLOSIVES[id].fuse !== null && this.ammo[id] > 0) && !this.hope;
  }

  // A bomb lying where the goblin can walk to it. Barrels don't count here either.
  get hope() {
    const finds = this.finds.filter((f) => EXPLOSIVES[f.type].fuse !== null);
    if (!finds.length) return false;
    const seen = new Set([key(this.goblin.x, this.goblin.y)]);
    const queue = [[this.goblin.x, this.goblin.y]];
    for (const [x, y] of queue) {
      if (finds.some((f) => f.x === x && f.y === y)) return true;
      for (const [i, j] of DIRS) {
        const at = key(x + i, y + j);
        if (seen.has(at) || !this.canEnter(x + i, y + j)) continue;
        seen.add(at);
        queue.push([x + i, y + j]);
      }
    }
    return false;
  }

  // Won or lost, once everything has gone off.
  get decided() { return this.puzzle && !this.flying && (!this.obstacles.size || this.spent); }

  fail(how) {
    this.over = true;
    this.failed = how;
    this.queued = this.pendingThrow = null;
    this.emit('kaput');
  }
  // Blown up, not just out of bombs.
  get dead() { return this.over && this.failed !== 'empty'; }

  // ---- rounds and the shop ----
  startRound() {
    this.round++;
    this.phase = 'play';
    this.unlocked = T.THROWABLE.filter((id) => id === 'gob' || this.bought.includes(id));
    this.bought = [];
    this.blessed = this.knack.miracle;
    this.layOut();
    this.emit('round', { round: this.round });
    if (this.mode === 'rush' && this.round > 1) this.heal(RUSH.heal);
    this.foes.startRound(this.round);
    this.startTurn();
  }

  // A wave is beaten, but not the last: on to the next area.
  endArea() {
    this.phase = 'ending';
    this.lastArea = false;
    this.endTimer = T.AREA_END;
    this.swept = false;
    this.emit('areaWon', { wave: this.puzzle ? this.round : this.foes.waveInRound });
  }

  endRound() {
    this.phase = 'ending';
    this.lastArea = true;
    this.endTimer = T.ROUND_END;
    this.swept = false;
    this.quickBonus = this.foes.inWaves ? this.foes.quickBonus() : 0;
    this.gold += this.quickBonus;
    this.foes.retreat();
    this.emit('roundWon', { round: this.round });
  }

  // Too late for anything to be of use this round.
  get late() { return this.phase !== 'play' && this.lastArea; }

  // Let the last chain finish, sweep up what is on the ground, then go.
  updateEnding(dt) {
    this.endTimer -= dt;
    if (this.liveChains.size) return;
    const half = (this.lastArea ? T.ROUND_END : T.AREA_END) / 2;
    if (!this.swept && this.endTimer < half) {
      this.swept = true;
      this.endTimer = half;
      for (const c of this.coins) this.takeCoins(c);
      this.coins = [];
    } else if (this.swept && this.chests.length) {
      this.openChest(this.chests[0]);
    } else if (this.swept && this.bottles.length) {
      const b = this.bottles.shift();
      if (!b.asked) this.pickUp(b);
    } else if (this.swept && this.endTimer <= 0 && this.goblin.mode === 'idle') {
      if (this.gate) this.leave(); else this.openShop();
    }
  }

  openShop() {
    this.phase = 'shop';
    this.scene = null;
    this.stock();
    this.queued = this.pendingThrow = null;
    this.emit('shop');
  }

  // ---- through the gate ----
  // The tile n steps out from the gate; 0 is just inside it, less is further in.
  gateway(n) { const { side, at } = this.gate; return side === 'right' ? [at, -n] : [-n, at]; }

  // The goblin runs up to the gate, blows it open and is off to the next area.
  // It makes its own way there, over whatever is lying about if it must.
  leave() {
    const g = this.goblin;
    this.phase = 'leaving';
    this.hurry = false;
    this.queued = this.pendingThrow = null;
    const [ox, oy] = this.gateway(0);
    const routes = this.routes([g.x, g.y]);
    let best = null;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const far = Math.hypot(x - ox, y - oy);
      if (far < 2 || far > 3.2 || (!this.canEnter(x, y) && (x !== g.x || y !== g.y))) continue;
      const cost = routes.get(key(x, y)).cost + (this.clearThrow(ox, oy, { x, y }) ? 0 : 100);
      if (!best || cost < best.cost) best = { x, y, cost };
    }
    this.scene = { step: 'run', t: 0, path: best ? this.pathTo(routes, [best.x, best.y]) : [], left: Infinity };
    this.pace();
    this.emit('leaving');
  }
  pace() { this.scene.each = Math.min(T.EXIT.step, T.EXIT.longest / Math.max(1, this.scene.path.length)); }

  // The cheapest way to everywhere: round things where it can, over them if not.
  routes(from) {
    const best = new Map([[key(...from), { at: from, cost: 0, back: null }]]);
    const open = [best.get(key(...from))];
    while (open.length) {
      const here = open.splice(open.reduce((m, o, i) => (o.cost < open[m].cost ? i : m), 0), 1)[0];
      if (here.done) continue;
      here.done = true;
      for (const [dx, dy] of DIRS) {
        const [x, y] = [here.at[0] + dx, here.at[1] + dy];
        if (!this.inBounds(x, y)) continue;
        const cost = here.cost + (this.canEnter(x, y) ? 1 : 30);
        const known = best.get(key(x, y));
        if (known && known.cost <= cost) continue;
        const next = { at: [x, y], cost, back: here };
        best.set(key(x, y), next);
        open.push(next);
      }
    }
    return best;
  }
  pathTo(routes, to) {
    const path = [];
    for (let r = routes.get(key(...to)); r.back; r = r.back) path.unshift(r.at);
    return path;
  }

  // Run along the path; true once there.
  run(dt) {
    const g = this.goblin;
    const s = this.scene;
    if (g.mode === 'run') {
      if ((g.t += dt) < g.duration) return false;
      Object.assign(g, { mode: 'idle', fromX: g.x, fromY: g.y, t: 0 });
      this.emit('patter');
    }
    const next = s.path.shift();
    if (!next) return true;
    const [x, y] = next;
    Object.assign(g, { mode: 'run', t: 0, duration: s.each, fromX: g.x, fromY: g.y, x, y, face: [Math.sign(x - g.x), Math.sign(y - g.y)] });
    return false;
  }

  updateLeaving(dt) {
    if (this.hurry) dt *= T.EXIT.hurry;
    const g = this.goblin;
    const s = this.scene;
    const go = (step) => { s.step = step; s.t = 0; };
    s.t += dt;
    if (s.step === 'run') {
      if (!this.run(dt)) return;
      const [x, y] = this.gateway(0);
      g.face = Math.abs(x - g.x) > Math.abs(y - g.y) ? [Math.sign(x - g.x), 0] : [0, Math.sign(y - g.y) || -1];
      go('wind');
    } else if (s.step === 'wind' && s.t >= T.EXIT.wind) {
      const [x, y] = this.gateway(0.3);
      s.bomb = { id: this.nextId++, type: 'gob', x, y, state: 'flying', timer: T.FLIGHT_TIME, fuse: 1, fromX: g.x, fromY: g.y, chain: null };
      this.bombs.push(s.bomb);
      this.emit('throw', { bomb: s.bomb });
      go('fly');
    } else if (s.step === 'fly' && (s.bomb.timer -= dt) <= 0) {
      Object.assign(s.bomb, { state: 'armed', timer: Infinity });
      this.emit('land', { bomb: s.bomb });
      go('fizz');
    } else if (s.step === 'fizz' && s.t >= T.EXIT.fizz) {
      this.bombs = this.bombs.filter((b) => b !== s.bomb);
      this.gate.open = true;
      const laughs = this.random() < T.EXIT.laughs;
      this.emit('gateBlown', { gate: this.gate, laughs });
      go(laughs ? 'laugh' : 'admire');
    } else if ((s.step === 'laugh' || s.step === 'admire') && s.t >= T.EXIT[s.step]) {
      s.path = this.pathTo(this.routes([g.x, g.y]), this.gateway(0));
      for (let n = 1; n <= T.EXIT.beyond; n++) s.path.push(this.gateway(n));
      this.pace();
      s.left = s.path.length * s.each;
      go('out');
    } else if (s.step === 'out') {
      s.left -= dt;
      if (!this.run(dt)) return;
      if (this.lastArea) this.openShop(); else this.nextArea();
    }
  }

  // A new area on the far side, with the next wave waiting in it.
  nextArea() {
    const { side } = this.gate;
    if (this.puzzle) this.round++;
    this.layOut(side);
    this.phase = 'entering';
    const g = this.goblin;
    const out = side === 'right' ? [0, 2.5] : [2.5, 0];
    Object.assign(g, { mode: 'run', t: 0, duration: T.EXIT.enter, fromX: g.x + out[0], fromY: g.y + out[1], face: out.map((v) => -Math.sign(v)) });
    this.scene = { step: 'enter', t: 0 };
    this.emit('area');
    if (!this.puzzle) this.foes.enterArea();
  }

  updateEntering(dt) {
    const g = this.goblin;
    this.scene.t += dt;
    if ((g.t += dt) < g.duration) return;
    Object.assign(g, { mode: 'idle', fromX: g.x, fromY: g.y, t: 0 });
    this.scene = null;
    this.phase = 'play';
    if (this.puzzle) this.setPuzzle(); else this.startTurn();
  }

  // A different handful of goods after every round.
  stock() {
    const some = (list, n) => {
      const from = [...list];
      return Array.from({ length: Math.min(n, from.length) }, () => from.splice(Math.floor(this.random() * from.length), 1)[0]);
    };
    const drinks = Object.keys(T.DRINKS);
    const fresh = drinks.filter((id) => !this.drinking(id));
    const slots = T.SHOP_SLOTS.drinks + (this.knack.extraDrink ? 1 : 0);
    this.offers = [
      ...some(T.THROWABLE.filter((id) => id !== 'gob' && !this.bought.includes(id)), T.SHOP_SLOTS.explosives).map((id) => ({ kind: 'explosive', id })),
      ...some(fresh.length >= slots ? fresh : drinks, slots).map((id, i) => ({ kind: 'drink', id, misread: i >= T.SHOP_SLOTS.drinks })),
    ].map((o) => ({ ...o, price: T.priceOf(o.id, this.mode, this.round), sold: false }));
  }

  buy(id) {
    const offer = this.offers.find((o) => o.id === id);
    if (this.phase !== 'shop' || !offer || offer.sold || this.gold < offer.price) return false;
    this.gold -= offer.price;
    offer.sold = true;
    if (offer.kind === 'drink') this.drink({ type: id });
    else this.bought.push(id);
    return true;
  }

  nextRound() { if (this.phase === 'shop') this.startRound(); }

  // ---- drinks ----
  drinking(id) { return this.drinks[id] > 0; }
  get throwsPerTurn() { return T.THROWS + (this.drinking('punch') ? 1 : 0) + (this.party ? 1 : 0); }
  get movesPerTurn() { return T.MOVES + (this.drinking('cider') ? 1 : 0); }
  // Extra throws would be wasted without Gob Bombs to go with them.
  capacity(type) { return this.puzzle ? this.drawn.supply[type] || 0 : type === 'gob' ? this.throwsPerTurn : 1; }
  get party() { return Object.keys(this.drinks).length >= T.PARTY; }

  heal(n) {
    const before = this.hearts;
    this.hearts = Math.min(T.HEARTS, this.hearts + n);
    if (this.hearts > before) this.emit('heal', { amount: this.hearts - before });
  }

  // Now and then a beaten enemy drops a drink, usually one you aren't on.
  maybeDropDrink(x, y) {
    if (this.random() >= this.knack.drinkChance && ++this.dry <= T.DRINK_DROUGHT) return;
    this.dry = 0;
    this.bottles.push({ id: this.nextId++, type: this.someDrink(), x, y, left: T.COIN_TURNS });
    this.emit('bottle', { x, y });
  }

  // Not everyone carries a purse. Reckless goblins get more by fighting up close.
  maybeDropGold(type, x, y, chain) {
    const { gold, steadfast } = T.ENEMIES[type];
    if (!steadfast && this.random() >= this.knack.goldChance && ++this.skint <= T.GOLD_DROUGHT) return;
    this.skint = 0;
    const plunder = this.knack.plunder && this.foes.distance(x, y) <= this.knack.plunder;
    this.dropCoins(x, y, gold * (plunder ? 2 : 1), chain);
    if (plunder) this.emit('plunder', { x, y });
  }

  someDrink() {
    const all = Object.keys(T.DRINKS);
    const taken = (id) => this.drinking(id) || this.bottles.some((b) => b.type === id);
    const fresh = all.filter((id) => !taken(id));
    const from = fresh.length ? fresh : all;
    return from[Math.floor(this.random() * from.length)];
  }

  // One turn less of everything the goblin is on.
  wearOff() {
    for (const id of Object.keys(this.drinks)) {
      const left = --this.drinks[id];
      if (id === 'mead' && left % T.MEAD_EVERY === 0) this.heal(1);
      if (left > 0) continue;
      delete this.drinks[id];
      this.emit('woreOff', { drink: id });
    }
    if (!this.puzzle) this.ammo.gob = Math.min(this.capacity('gob'), this.ammo.gob);
  }

  // With as many drinks as a goblin can hold, a new kind means giving up the
  // oldest, so ask first. Returns whether the bottle has been drunk.
  pickUp(bottle) {
    const active = Object.keys(this.drinks);
    if (active.length < this.knack.drinks || this.drinking(bottle.type)) { this.drink(bottle); return true; }
    this.offer = { bottle, lost: active[0] };
    this.queued = this.pendingThrow = null;
    this.emit('offer', this.offer);
    return false;
  }

  // A bottle turned down stays where it is, and isn't offered again until the
  // goblin has stepped away from it.
  answer(yes) {
    if (!this.offer) return;
    const { bottle } = this.offer;
    this.offer = null;
    if (yes) {
      this.bottles = this.bottles.filter((b) => b !== bottle);
      this.drink(bottle);
    } else bottle.asked = true;
  }

  drink(bottle) {
    const had = this.party;
    const { throwsPerTurn, movesPerTurn } = this;
    // Kept in the order they were drunk, so the first is always the oldest.
    delete this.drinks[bottle.type];
    // The turn it is picked up in doesn't count.
    this.drinks[bottle.type] = this.knack.drinkTurns + (this.phase === 'play' && this.stage !== 'plan' ? 1 : 0);
    const all = Object.keys(this.drinks);
    const lost = all.length > this.knack.drinks ? all[0] : null;
    if (lost) delete this.drinks[lost];
    // Extra throws and moves come and go from this very turn.
    const more = this.throwsPerTurn - throwsPerTurn;
    if (!this.goblin.chilled) this.throws = Math.max(0, this.throws + more);
    if (!this.goblin.held) this.moves = Math.max(this.stage === 'plan' ? 1 : 0, this.moves + this.movesPerTurn - movesPerTurn);
    this.ammo.gob = Math.max(0, Math.min(this.capacity('gob'), this.ammo.gob + more));
    const hearts = (bottle.type === 'mead' ? 2 : 0) + this.knack.drinkHeals;
    if (hearts) this.heal(hearts);
    this.emit('drink', { bottle, lost, party: this.party && !had });
  }

  emit(type, data = {}) { this.events.push({ type, ...data }); }
  drain() { const e = this.events; this.events = []; return e; }

  place(kind, type, x, y) {
    const id = this.nextId++;
    if (kind === 'obstacle') {
      this.obstacles.set(key(x, y), { id, type, x, y, toughness: OBSTACLES[type].toughness, left: type === 'spikes' ? T.SPIKE_TURNS : Infinity });
    } else if (kind === 'target') {
      this.targets.push({ id, type, x, y, health: TARGETS[type].health });
    } else {
      this.bombs.push({ id, type, x, y, state: 'armed', timer: Infinity, fuse: null, chain: null });
    }
  }

  // Ice spikes shoot up on every free tile, but never wall the goblin in.
  freeze(tiles) {
    const g = this.goblin;
    const ways = DIRS.map(([dx, dy]) => ({ x: g.x + dx, y: g.y + dy })).filter((t) => this.canEnter(t.x, t.y));
    const free = tiles.filter((t) => this.isEmpty(t.x, t.y));
    const shut = (t) => free.some((f) => f.x === t.x && f.y === t.y);
    if (ways.length && ways.every(shut)) free.splice(free.findIndex((f) => f.x === ways[0].x && f.y === ways[0].y), 1);
    for (const t of free) this.place('obstacle', 'spikes', t.x, t.y);
    return free;
  }
  melt(spikes) {
    this.obstacles.delete(key(spikes.x, spikes.y));
    this.emit('melted', { x: spikes.x, y: spikes.y });
  }

  // ---- sheds and outhouses ----
  // One obstacle that fills several tiles.
  build({ x, y, w, h }) {
    const cells = [];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) cells.push([x + i, y + j]);
    const { toughness } = T.HUTS[w * h];
    const hut = { id: this.nextId++, type: 'hut', x, y, w, h, cells, toughness, full: toughness, blow: 0 };
    for (const c of cells) this.obstacles.set(key(...c), hut);
  }

  // Hidden from the player's view, so no place for a keg.
  behindHut(x, y) { return [[0, 1], [1, 1], [1, 0]].some(([dx, dy]) => this.obstacleAt(x + dx, y + dy)?.type === 'hut'); }

  hitHut(hut, power, source, chain, dist) {
    if (hut.blow === this.blow) return;
    hut.blow = this.blow;
    hut.toughness -= power;
    const from = { x: source.x, y: source.y };
    if (hut.toughness > 0) { this.emit('hutCracked', { hut, dist, from }); return; }
    for (const c of hut.cells) this.obstacles.delete(key(...c));
    const tiles = hut.cells.length;
    chain.pot += tiles * T.HUT_POINTS;
    if (!this.fight || this.random() < T.HUT_REBUILT) this.regrow('hut', 'hut', hut.x, hut.y, T.HUT_REGROW / this.slowdown, hut);
    this.emit('hutBroken', { hut, dist, from });
    if (!this.fight || this.random() >= T.HUTS[tiles].chest) return;
    const [x, y] = hut.cells[Math.floor(this.random() * tiles)];
    const chest = { id: this.nextId++, x, y, tiles };
    this.chests.push(chest);
    this.emit('chest', { chest });
  }

  // Nobody knows what is inside until now. One left over at the end of a round
  // is opened too, but its nasty surprises are kindly overlooked.
  // Nasty ones go off at once. Good ones wait, open, while you choose what to take.
  openChest(chest) {
    const { x, y } = chest;
    if (!chest.items) {
      const over = this.phase !== 'play';
      const nasty = over ? null : this.draw(T.CHEST);
      if (nasty === 'trap' || nasty === 'keg') {
        this.chests = this.chests.filter((c) => c !== chest);
        this.emit('opened', { chest, prize: nasty });
        this.emit('emptied', { chest });
        if (nasty === 'trap') {
          const kinds = Object.keys(T.TRAPS);
          this.spring({ type: kinds[Math.floor(this.random() * kinds.length)], x, y });
        } else {
          // Lit, but with just enough turns to walk clear of it.
          this.bombs.push({ id: this.nextId++, type: 'keg', x, y, state: 'armed', timer: Infinity, fuse: 2 + this.reachOf('keg'), chain: null, stray: true });
        }
        return;
      }
      chest.items = this.fill(chest);
    }
    // An explosive won somewhere else in the meantime is worth gold instead.
    for (const i of chest.items) if (i.kind === 'unlock' && !this.locked.includes(i.id)) Object.assign(i, { kind: 'gold', amount: T.CHEST_GOLD(1, 0) });
    this.loot = chest;
    this.queued = this.pendingThrow = null;
    this.emit('opened', { chest, prize: null });
  }

  get locked() { return T.THROWABLE.filter((id) => !this.unlocked.includes(id) && !this.bought.includes(id)); }
  draw(odds) {
    let roll = this.random() * Object.values(odds).reduce((a, b) => a + b);
    return Object.keys(odds).find((k) => (roll -= odds[k]) < 0) || Object.keys(odds)[0];
  }

  // Different things, and only ones that would be some use right now.
  fill({ tiles }) {
    const { gold, drink, unlock, hearts } = T.CHEST;
    const odds = { gold, drink, unlock, hearts };
    const { locked } = this;
    if (!locked.length) delete odds.unlock;
    if (this.hearts >= T.HEARTS) delete odds.hearts;
    const items = [];
    while (items.length < T.CHEST_ITEMS(tiles) && Object.keys(odds).length) {
      const kind = this.draw(odds);
      delete odds[kind];
      items.push({
        gold: () => ({ kind, amount: T.CHEST_GOLD(tiles, this.random()) }),
        drink: () => ({ kind, id: this.someDrink() }),
        unlock: () => ({ kind, id: locked[Math.floor(this.random() * locked.length)] }),
        hearts: () => ({ kind, amount: T.CHEST_HEARTS }),
      }[kind]());
    }
    return items;
  }

  // Would taking this do anything?
  wanted(item) { return !item.taken && (item.kind !== 'hearts' || this.hearts < T.HEARTS); }

  take(n) {
    const chest = this.loot;
    const item = chest?.items[n];
    if (!item || !this.wanted(item)) return false;
    item.taken = true;
    const { kind, id, amount } = item;
    const { x, y } = chest;
    const next = this.late;
    this.emit('took', { chest, item, next });
    if (kind === 'gold') this.takeCoins({ x, y, amount });
    else if (kind === 'hearts') this.heal(amount);
    else if (kind === 'drink') this.drink({ type: id });
    else if (next) this.bought.push(id);              // for the round to come
    else {
      this.unlocked = T.THROWABLE.filter((t) => t === id || this.unlocked.includes(t));
      this.ammo[id] = this.capacity(id);
    }
    if (chest.items.every((i) => i.taken)) this.leaveChest();
    return true;
  }

  takeAll() { const n = this.loot?.items.length || 0; for (let i = 0; i < n; i++) this.take(i); this.leaveChest(); }

  // What you don't take stays in the chest, until the round is over.
  leaveChest() {
    const chest = this.loot;
    if (!chest) return;
    this.loot = null;
    chest.asked = true;
    if (this.phase === 'play' && chest.items.some((i) => !i.taken)) return;
    this.chests = this.chests.filter((c) => c !== chest);
    this.emit('emptied', { chest });
  }

  // ---- questions about tiles ----
  inBounds(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  obstacleAt(x, y) { return this.obstacles.get(key(x, y)); }
  targetAt(x, y) { return this.targets.find((t) => t.x === x && t.y === y); }
  bombAt(x, y) { return this.bombs.find((b) => b.x === x && b.y === y); }
  trapAt(x, y) { return this.traps.find((t) => t.x === x && t.y === y); }
  get icy() { return this.terrain === 'winter'; }
  // Open water: no walking, no landing bombs.
  wet(x, y) {
    const r = this.river.get(key(x, y));
    return !!r && !(r.bridge && !r.out) && !(this.icy && !r.open);
  }
  canEnter(x, y) {
    if (!this.inBounds(x, y) || this.wet(x, y) || this.obstacleAt(x, y) || this.targetAt(x, y) || this.foes.at(x, y)) return false;
    return !this.solidBombAt(x, y);
  }
  solidBombAt(x, y) {
    return this.bombs.find((b) => b.x === x && b.y === y && EXPLOSIVES[b.type].solid);
  }
  canLand(type, x, y) {
    if (!this.inBounds(x, y) || this.wet(x, y) || this.obstacleAt(x, y) || this.bombAt(x, y)
      || this.targetAt(x, y) || this.foes.at(x, y)) return false;
    return !EXPLOSIVES[type].solid || !(this.goblin.x === x && this.goblin.y === y);
  }

  // Whether a throw from the goblin gets to a tile: nothing standing on any tile
  // the straight line crosses, and no squeezing between two that touch corners.
  clearThrow(tx, ty, from = this.goblin) {
    let { x, y } = from;
    const [nx, ny] = [Math.abs(tx - x), Math.abs(ty - y)];
    const [sx, sy] = [Math.sign(tx - x), Math.sign(ty - y)];
    for (let i = 0, j = 0; i < nx || j < ny;) {
      const side = (1 + 2 * i) * ny - (1 + 2 * j) * nx;
      if (!side && this.obstacleAt(x + sx, y) && this.obstacleAt(x, y + sy)) return false;
      if (side <= 0) { x += sx; i++; }
      if (side >= 0) { y += sy; j++; }
      if (this.obstacleAt(x, y)) return false;
    }
    return true;
  }
  // The tiles an explosive can be thrown to just now.
  inReach(type) {
    const g = this.goblin;
    const R = EXPLOSIVES[type].range || T.THROW_RANGE;
    const list = [];
    for (let y = g.y - R; y <= g.y + R; y++) {
      for (let x = g.x - R; x <= g.x + R; x++) {
        const far = Math.hypot(x - g.x, y - g.y);
        if (far <= R && this.canLand(type, x, y) && this.clearThrow(x, y)) list.push({ x, y, far });
      }
    }
    return list;
  }

  goblinPos() {
    const g = this.goblin;
    const k = g.mode === 'idle' ? 1 : Math.min(1, g.t / g.duration);
    return { x: g.fromX + (g.x - g.fromX) * k, y: g.fromY + (g.y - g.fromY) * k, k };
  }

  // ---- aiming ----
  // Turns "the player points here" into a legal throw, or null.
  aim(type, tx, ty) {
    if (type === 'power') {
      const near = this.powerTargets().map((t) => ({ t, far: Math.hypot(t.x - tx, t.y - ty) })).sort((a, b) => a.far - b.far)[0];
      return near && near.far < 1.5 ? { type, x: near.t.x, y: near.t.y, dir: null } : null;
    }
    const g = this.goblin;
    const def = EXPLOSIVES[type];
    const dx = tx - g.x;
    const dy = ty - g.y;
    if (def.shape === 'line') {
      let dir = g.face;
      if (dx || dy) dir = Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
      return { type, x: g.x, y: g.y, dir };
    }
    // The free tile in range that is nearest to the pointer. Never the goblin's
    // own feet, unless that is what the player is pointing at.
    let best = null;
    for (const { x, y, far } of this.inReach(type)) {
      if (!far && (dx || dy)) continue;
      const score = Math.hypot(x - tx, y - ty) - far * 0.001;     // ties go to the safer side
      if (!best || score < best.score) best = { x, y, score };
    }
    return best && { type, x: best.x, y: best.y, dir: null };
  }

  // Every tile the player can point at to throw this: where it can land, or for
  // rockets, the tiles along each of the four lines.
  landings(type) {
    if (type === 'power') return this.powerTargets().map(({ x, y }) => ({ x, y }));
    const g = this.goblin;
    const def = EXPLOSIVES[type];
    if (def.shape === 'line') return [[1, 0], [-1, 0], [0, 1], [0, -1]].flatMap((dir) => this.blast(type, g.x, g.y, dir));
    return this.inReach(type).map(({ x, y }) => ({ x, y }));
  }

  // foe: the boss that threw it. Each side's brew is its own.
  reachOf(type, foe = null) { return EXPLOSIVES[type].reach + ((foe ? foe.brews.boom : this.drinking('boom')) ? 1 : 0) - (foe && BOSSES[foe.who].smaller?.[type] || 0); }
  blastOf(b) { return this.blast(b.type, b.x, b.y, b.dir, b.foe); }

  // Every tile a blast covers, and what it does to obstacles in the way.
  blast(type, x, y, dir, foe = null) {
    if (type === 'power') {
      const bomb = this.knack.power === 'remote' && this.bombAt(x, y);
      return bomb ? this.blastOf(bomb) : [{ x, y, dist: 0 }];
    }
    const def = EXPLOSIVES[type];
    const reach = this.reachOf(type, foe);
    const tiles = [];
    const visit = (tx, ty, dist) => {
      if (!this.inBounds(tx, ty)) return false;
      const ob = this.obstacleAt(tx, ty);
      const breaks = ob ? def.power >= ob.toughness : false;
      tiles.push({ x: tx, y: ty, dist, obstacle: ob, breaks });
      return !ob || breaks;
    };
    if (def.shape === 'area') {
      for (let j = -reach; j <= reach; j++) {
        for (let i = -reach; i <= reach; i++) visit(x + i, y + j, Math.max(Math.abs(i), Math.abs(j)));
      }
      return tiles;
    }
    if (def.shape === 'cross') visit(x, y, 0);
    for (const [ax, ay] of def.shape === 'line' ? [dir] : DIRS) {
      for (let d = 1; d <= reach; d++) if (!visit(x + ax * d, y + ay * d, d)) break;
    }
    return tiles;
  }

  // ---- abilities with a button ----
  // What the ability could be used on just now: enemies, or the goblin's own bombs.
  powerTargets() {
    const g = this.goblin;
    if (this.knack.power === 'sheep') return this.foes.list.filter((e) => this.foes.canPolymorph(e) && Math.hypot(e.x - g.x, e.y - g.y) <= this.power.range);
    if (this.knack.power === 'remote') return this.bombs.filter((b) => b.own && b.state === 'armed');
    return [];
  }

  usePower(x, y) {
    const shot = this.readyToThrow('power') && this.aim('power', x, y);
    if (!shot) return false;
    const target = this.powerTargets().find((t) => t.x === shot.x && t.y === shot.y);
    this.charging = this.power.every;
    this.selected = 'gob';
    this.emit('power', { kind: this.knack.power, target });
    if (this.knack.power === 'sheep') this.foes.polymorph(target, this.power); else this.detonate(target);
    return true;
  }

  // ---- player input ----
  // A direction, or null to stay put. Either one ends the turn.
  press(dir) {
    this.hurry = true;             // no waiting about for the goblin's antics
    if (!this.over && !this.waiting && this.phase === 'play') this.queued = { dir, wait: T.INPUT_BUFFER };
  }
  stay() { this.press(null); }
  // What there is to pick from, in hotbar order.
  get kit() { return this.power ? [...this.unlocked, 'power'] : this.unlocked; }
  select(type) { if (this.kit.includes(type)) this.selected = type; }
  requestThrow(x, y) { if (!this.waiting) this.pendingThrow = { type: this.selected, x, y, wait: T.INPUT_BUFFER }; }

  readyToThrow(type) {
    if (this.goblin.sheep) return false;
    if (type === 'power') return this.myTurn && !this.charging && this.powerTargets().length > 0;
    return this.myTurn && this.throws > 0 && this.ammo[type] > 0;
  }

  throwNow(type, x, y) {
    if (type === 'power') return this.usePower(x, y);
    if (!this.readyToThrow(type)) return false;
    const shot = this.aim(type, x, y);
    if (!shot) return false;
    const g = this.goblin;
    const def = EXPLOSIVES[type];
    this.ammo[type]--;
    if (!this.puzzle) this.recharging.push({ type, turns: def.recharge });
    else if (!this.ammo[type]) this.selected = this.unlocked.find((id) => this.ammo[id]) || type;
    this.throws--;
    const pos = this.goblinPos();
    if (def.shape === 'line') {
      g.face = shot.dir;
      this.emit('throw', { bomb: null, shot, from: pos });
      this.detonate({ id: this.nextId++, type, x: g.x, y: g.y, dir: shot.dir, chain: null, own: true });
      return true;
    }
    if (shot.x !== g.x || shot.y !== g.y) {
      const dx = shot.x - g.x;
      const dy = shot.y - g.y;
      g.face = Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
    }
    const bomb = {
      id: this.nextId++, type, x: shot.x, y: shot.y, state: 'flying', timer: T.FLIGHT_TIME, fuse: def.fuse,
      fromX: pos.x, fromY: pos.y, chain: null, own: true,
    };
    this.bombs.push(bomb);
    this.emit('throw', { bomb, shot, from: pos });
    return true;
  }

  // ---- explosions ----
  newChain() {
    // sad: a heartbroken goblin sings it, so it starts one step up.
    const chain = { id: this.nextChain++, count: 0, blasts: 0, pot: 0, pending: 0, flung: false, loot: [], strain: {}, sad: this.heartbroken };
    this.heartbroken = false;
    this.liveChains.add(chain);
    return chain;
  }

  setOff(bomb, chain, delay) {
    const gap = T.chainGap(chain.blasts + chain.pending);
    for (const b of this.bombs) if (b.chain === chain && b.state === 'triggered') delay = Math.max(delay, b.timer + gap);
    bomb.state = 'triggered';
    bomb.chain = chain;
    bomb.timer = delay;
    chain.pending++;
    this.emit('trigger', { bomb, chain });
  }

  // Something other than an explosive (a musket ball, a fireball, a horse)
  // hits these tiles. The goblin still gets the credit for what follows.
  spark(tiles, delay = 0.05) {
    const hit = this.bombs.filter((b) => b.state === 'armed' && tiles.some((t) => t.x === b.x && t.y === b.y));
    if (!hit.length) return false;
    const chain = this.newChain();
    for (const b of hit) this.setOff(b, chain, delay);
    return true;
  }

  detonate(bomb) {
    this.bombs = this.bombs.filter((b) => b !== bomb);
    let chain = bomb.chain;
    if (!chain) {
      chain = this.newChain();
    } else {
      chain.pending--;
    }
    // Each link adds one to the multiplier, or two for a Beverage Goblin.
    chain.count += chain.blasts ? (this.party ? 2 : 1) : 1 + Number(chain.sad);
    chain.blasts++;
    const tiles = this.blastOf(bomb);
    this.emit('explode', { bomb, tiles, chain, count: chain.count });
    if (EXPLOSIVES[bomb.type].native && !bomb.stray) this.regrow('keg', 'keg', bomb.x, bomb.y, T.KEG_REGROW);
    this.blow++;
    for (const tile of tiles) this.hitTile(tile, bomb, chain);
    this.soak(chain);
    const { burns } = EXPLOSIVES[bomb.type];
    const fire = burns ? burns + (bomb.own ? this.knack.burns : bomb.foe ? GOBLINS[bomb.foe.who].knack.burns - 2 : 0) : this.embers(bomb) ? 1 : 0;
    if (fire) for (const t of tiles) if (this.obstacleAt(t.x, t.y)?.type !== 'wall') this.light(t.x, t.y, fire);
    if (bomb.own && this.knack.glitter) {
      for (const { x, y } of this.sprinkle(bomb, tiles)) if (this.foes.at(x, y) && this.random() < this.knack.glitter) this.foes.dazzle(x, y, this.knack.dazeTurns);
    }
    if (bomb.foe) this.foes.mind.after(bomb, tiles);
    if (chain.pending === 0) this.finishChain(chain);
  }

  // Plumbbob's bombs now and then leave a fire behind.
  embers({ own, foe, type }) {
    const chance = own ? this.knack.embers : foe ? GOBLINS[foe.who].knack.embers : 0;
    return !!chance && EXPLOSIVES[type].power > 0 && this.random() < chance;
  }

  // Laurel's glitter lands on the blast and every open tile beside it. Returns those tiles.
  sprinkle(bomb, tiles) {
    const all = new Map(tiles.map((t) => [key(t.x, t.y), t]));
    for (const { x, y } of tiles) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const at = key(x + i, y + j);
      if (!all.has(at) && this.inBounds(x + i, y + j) && !this.obstacleAt(x + i, y + j)) all.set(at, { x: x + i, y: y + j });
    }
    this.emit('glitter', { bomb, tiles: [...all.values()] });
    return [...all.values()];
  }

  light(x, y, left) {
    if (this.wet(x, y) || (this.icy && this.river.has(key(x, y)))) return;
    const lit = this.fires.find((f) => f.x === x && f.y === y);
    if (lit) { lit.left = Math.max(lit.left, left); return; }
    this.fires.push({ x, y, left });
  }

  // What a blast does to a river: ice gives way to anything, a bridge only to
  // a massive chain.
  strike(x, y, power, chain) {
    const r = this.river.get(key(x, y));
    if (!r || !power) return;
    if (r.bridge && !r.out) {
      if (!chain) return;
      chain.strain[key(x, y)] = (chain.strain[key(x, y)] || 0) + power;
      const broken = chain.strain[key(x, y)] >= T.BRIDGE_TOUGHNESS;
      if (broken) r.out = T.BRIDGE_REBUILD;
      this.emit(broken ? 'bridgeBroken' : 'bridgeShaken', { x, y });
      if (!broken || !this.icy) return;
    }
    if (!this.icy) return;
    if (!r.open) this.emit('iceBroken', { x, y });
    r.open = T.ICE_TURNS;
  }

  // Nearest dry, free tile, for things that would otherwise be in the water.
  dryLand(x, y) {
    let best = null;
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      if (!this.canEnter(i, j) || this.river.has(key(i, j)) || (this.goblin.x === i && this.goblin.y === j)) continue;
      const far = Math.hypot(i - x, j - y);
      if (!best || far < best.far) best = { x: i, y: j, far };
    }
    return best;
  }

  // Whoever is left standing on open water falls in. Enemies are gone for good;
  // the goblin scrambles out.
  soak(chain) {
    if (!this.river.size) return;
    this.fires = this.fires.filter((f) => !this.wet(f.x, f.y));
    for (const e of [...this.foes.list]) if (this.wet(e.x, e.y)) this.foes.drown(e, chain);
    for (const o of [...this.coins, ...this.bottles]) {
      const dry = this.wet(o.x, o.y) && this.dryLand(o.x, o.y);
      if (dry) { o.x = dry.x; o.y = dry.y; }
    }
    const g = this.goblin;
    const dry = this.wet(g.x, g.y) && this.dryLand(g.x, g.y);
    if (!dry) return;
    const pos = this.goblinPos();
    this.emit('splash', { x: g.x, y: g.y });
    Object.assign(g, { fromX: pos.x, fromY: pos.y, x: dry.x, y: dry.y, mode: 'fling', t: 0, duration: T.FLING_TIME });
  }

  // A trap goes off under the goblin.
  spring(trap) {
    const g = this.goblin;
    const { burns, chills, holds } = T.TRAPS[trap.type];
    this.traps = this.traps.filter((t) => t !== trap);
    this.emit('trapSprung', { trap });
    if (chills) { g.frosted = g.chilled = true; this.throws = 0; }
    if (holds) { g.snared = g.held = true; this.moves = 0; }
    this.hurt(1, trap, 0);
    if (burns) this.light(trap.x, trap.y, burns);
  }

  // Fire hurts whatever stands in it, eats wood and sets off explosives.
  burn() {
    if (!this.fires.length) return;
    const chain = this.newChain();
    this.blow++;
    for (const f of this.fires) {
      const obstacle = this.obstacleAt(f.x, f.y);
      const tile = { x: f.x, y: f.y, dist: 0, obstacle, breaks: !!obstacle && obstacle.toughness <= FLAMES.power };
      this.hitTile(tile, { type: 'fire', x: f.x, y: f.y }, chain, FLAMES);
      f.left--;
    }
    this.soak(chain);
    this.fires = this.fires.filter((f) => f.left > 0);
    this.emit('burn');
    if (!chain.pending && !chain.pot) { this.liveChains.delete(chain); this.heartbroken ||= chain.sad; return; }
    chain.blasts = 1;
    chain.count = 1 + Number(chain.sad);
    if (!chain.pending) this.finishChain(chain);
  }

  hitTile({ x, y, dist, obstacle, breaks }, source, chain, def = EXPLOSIVES[source.type]) {
    if (!def.steady) this.strike(x, y, def.power, chain);
    const trap = def.power && this.trapAt(x, y);
    if (trap) {
      this.traps = this.traps.filter((t) => t !== trap);
      chain.pot += T.TRAP_POINTS;
      this.emit('trapBroken', { trap });
    }
    if (obstacle?.type === 'hut') {
      if (def.power) this.hitHut(obstacle, def.power, source, chain, dist);
    } else if (obstacle && def.power) {
      if (breaks) {
        this.obstacles.delete(key(x, y));
        chain.pot += OBSTACLES[obstacle.type].points;
        const { regrow } = OBSTACLES[obstacle.type];
        if (regrow) this.regrow('obstacle', obstacle.type, x, y, regrow);
        // No use dropping one once there is nothing left to blow up.
        const drop = this.puzzle && this.obstacles.size && this.drawn.drops?.find((d) => d.x === x && d.y === y);
        if (drop) {
          const find = { id: this.nextId++, ...drop };
          this.finds.push(find);
          this.emit('bombDrop', { find });
        }
      } else {
        obstacle.toughness -= def.power;
      }
      this.emit(breaks ? 'obstacleBroken' : 'obstacleCracked', { obstacle, dist });
    }
    if (def.dazzle) this.foes.dazzle(x, y, def.dazzle + (source.own ? this.knack.dazzle : 0));
    else this.foes.blasted(x, y, def.power, source, chain, def.steady);
    const target = def.power && this.targetAt(x, y);
    if (target) {
      target.health -= def.power;
      const dead = target.health <= 0;
      if (dead) {
        this.targets = this.targets.filter((t) => t !== target);
        chain.pot += TARGETS[target.type].points;
        this.regrow('target', target.type, x, y, TARGETS[target.type].regrow);
      }
      this.emit(dead ? 'targetDown' : 'targetHit', { target, dist, from: { x: source.x, y: source.y } });
    }
    for (const b of this.bombs) {
      if (b.x === x && b.y === y && b.state === 'armed') {
        this.setOff(b, chain, T.CHAIN_DELAY + dist * T.SPREAD_DELAY);
      }
    }
    const pos = this.goblinPos();
    if (def.power && Math.round(pos.x) === x && Math.round(pos.y) === y && !chain.flung && (source.foe || !this.drinking('stout'))) {
      // Shrugged off, the rest of the chain can't hurt it either. Fire still can.
      if (!def.steady && this.knack.shrug && !this.goblin.safe && this.phase === 'play' && !this.over && this.random() < this.knack.shrug) {
        chain.flung = true;
        this.emit('shrug');
      } else chain.flung = this.hurt(1, source, def.steady ? 1 : T.FLING_TILES);
    }
  }

  // Costs hearts and knocks the goblin away from the source.
  hurt(cost, source, tiles) {
    if (this.goblin.safe || this.over || this.phase !== 'play') return false;
    this.fling(source, tiles);
    this.goblin.sheep = 0;           // a good knock breaks the spell
    if (this.puzzle) this.fail('blast');
    if (!this.fight) return true;
    const saved = this.blessed && cost >= this.hearts;
    if (saved) { cost = this.hearts - 1; this.blessed = false; }
    this.hearts = Math.max(0, this.hearts - cost);
    this.heartbroken = this.knack.heartbreak;
    this.emit('hurt', { cost, saved });
    if (!this.hearts) {
      this.queued = this.pendingThrow = null;
      this.over = true;
      this.emit('kaput');
    }
    return true;
  }

  fling(source, distance) {
    const g = this.goblin;
    const pos = this.goblinPos();
    const x = Math.round(pos.x);
    const y = Math.round(pos.y);
    const dx = x - source.x;
    const dy = y - source.y;
    let dir;
    if (!dx && !dy) dir = [-g.face[0], -g.face[1]];
    else dir = Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
    let tx = x;
    let ty = y;
    for (let i = 0; i < distance && this.canEnter(tx + dir[0], ty + dir[1]); i++) {
      tx += dir[0];
      ty += dir[1];
    }
    Object.assign(g, {
      fromX: pos.x, fromY: pos.y, x: tx, y: ty, mode: 'fling', t: 0,
      duration: T.FLING_TIME, safe: true,      // can't be hurt again this turn
    });
    this.emit('fling', { dir });
  }

  finishChain(chain) {
    this.liveChains.delete(chain);
    // Longer chains knock out more gold: +10% a step, up to double.
    for (const c of chain.loot) {
      c.amount = Math.round(c.amount * Math.min(2, 1 + (chain.blasts - 1) * 0.1));
      c.ready = true;
    }
    // A sad song nobody heard doesn't count.
    if (chain.sad && !chain.pot) this.heartbroken = true;
    if (this.knack.ballad && chain.blasts >= this.knack.ballad && this.recharging.length) {
      this.recharge();
      this.emit('ballad');
    }
    const total = chain.pot * chain.count;
    this.score += total;
    this.bestChain = Math.max(this.bestChain, chain.count);
    this.emit('chainEnd', { chain, count: chain.count, pot: chain.pot, total });
  }

  // ---- turns ----
  regrow(kind, type, x, y, wait, hut) { if (!this.puzzle) this.regrowing.push({ kind, type, x, y, hut, wait: Math.ceil(wait * this.slowdown) }); }

  dropCoins(x, y, amount, chain) {
    const coin = { id: this.nextId++, x, y, amount, left: T.COIN_TURNS, ready: false };
    this.coins.push(coin);
    chain.loot.push(coin);
  }

  takeCoins(coin) {
    const amount = coin.amount * (this.drinking('gold') ? 2 : 1);
    this.gold += amount;
    this.emit('coins', { coin, amount });
  }

  // Pick up whatever the goblin is standing on or flying over.
  collect() {
    if (this.over) return;
    const pos = this.goblinPos();
    const here = (o) => Math.round(pos.x) === o.x && Math.round(pos.y) === o.y;
    this.coins = this.coins.filter((c) => {
      if (!c.ready || !here(c)) return true;
      this.takeCoins(c);
      return false;
    });
    this.finds = this.finds.filter((f) => {
      if (!here(f)) return true;
      this.ammo[f.type]++;
      this.emit('found', { find: f });
      return false;
    });
    // Opened only once everything is still, never while flying past.
    const chest = this.settled && this.phase === 'play' && this.chests.find(here);
    for (const c of this.chests) if (!here(c)) c.asked = false;
    if (chest && !chest.asked) this.openChest(chest);
    this.bottles = this.bottles.filter((b) => {
      if (!here(b)) { b.asked = false; return true; }
      if (b.asked || this.waiting) return true;
      // Ask only once everything is still.
      if (Object.keys(this.drinks).length >= this.knack.drinks && !this.drinking(b.type) && !this.settled) return true;
      return !this.pickUp(b);
    });
  }

  // ---- the treasure trow ----
  // It runs in its own time and never holds up a turn. Blasts and enemies
  // leave it alone.
  fetch(dt) {
    if (!this.drinking('trow') || this.over) { this.trow = null; return; }
    const g = this.goblin;
    const t = this.trow ||= { x: g.x, y: g.y, path: [], t: 0, coin: null };
    if (t.path.length) {
      t.t += dt * T.TROW_SPEED;
      if (t.t < t.path.length) return;
      [t.x, t.y] = t.path.at(-1);
      t.path = [];
      const coin = this.coins.find((c) => c === t.coin);
      if (coin) {
        this.coins = this.coins.filter((c) => c !== coin);
        this.takeCoins(coin);
        this.emit('fetched', { coin });
      }
      t.coin = null;
    }
    // The nearest pile it can reach, or else back to the goblin.
    let best = null;
    for (const c of this.coins) {
      if (!c.ready || Math.max(Math.abs(c.x - g.x), Math.abs(c.y - g.y)) > T.TROW_REACH) continue;
      const path = this.trowPath(t, c);
      if (path && (!best || path.length < best.path.length)) best = { path, coin: c };
    }
    const path = best ? best.path : this.trowPath(t, g);
    if (!path) { t.x = g.x; t.y = g.y; return; }
    // Already standing on it: a very short errand.
    t.path = path.length || !best ? path : [[t.x, t.y]];
    t.coin = best?.coin || null;
    t.t = 0;
  }

  // Steps from one tile to another, round walls and water, or null.
  trowPath(from, to) {
    const came = new Map([[key(from.x, from.y), null]]);
    const queue = [[from.x, from.y]];
    for (let i = 0; i < queue.length; i++) {
      const [x, y] = queue[i];
      if (x === to.x && y === to.y) {
        const path = [];
        for (let at = queue[i]; came.get(key(...at)); at = came.get(key(...at))) path.unshift(at);
        return path;
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const [nx, ny] = [x + dx, y + dy];
        if (came.has(key(nx, ny)) || !this.inBounds(nx, ny) || this.wet(nx, ny) || this.obstacleAt(nx, ny)) continue;
        came.set(key(nx, ny), [x, y]);
        queue.push([nx, ny]);
      }
    }
    return null;
  }

  trowPos() {
    const t = this.trow;
    if (!t.path.length) return this.goblinPos();
    const i = Math.min(t.path.length - 1, Math.floor(t.t));
    const [ax, ay] = i ? t.path[i - 1] : [t.x, t.y];
    const [bx, by] = t.path[i];
    const k = Math.min(1, t.t - i);
    return { x: ax + (bx - ax) * k, y: ay + (by - ay) * k };
  }

  // Nothing is still moving or exploding.
  get settled() { return this.goblin.mode === 'idle' && !this.liveChains.size && this.foes.still; }
  get waiting() { return !!(this.offer || this.loot); }        // for the player to answer a question
  get flying() { return this.bombs.some((b) => b.state === 'flying'); }
  get myTurn() { return this.phase === 'play' && !this.over && this.stage === 'plan' && !this.waiting && this.settled && !this.decided; }

  // Time only plays animations. Turns move on when everything has settled.
  update(dt) {
    if (this.phase === 'shop' || this.waiting) return;
    if (this.scene) {
      if (this.phase === 'leaving') this.updateLeaving(dt); else this.updateEntering(dt);
      this.foes.animate(dt);
      if (this.phase !== 'shop') this.fetch(dt);
      return;
    }
    this.updateGoblin(dt);
    this.foes.animate(dt);
    this.collect();
    if (this.waiting) return;
    this.fetch(dt);
    // Soonest first, so a chain runs the same way however fast frames come.
    for (const b of this.bombs) if (b.state !== 'armed') b.timer -= dt;
    for (const b of [...this.bombs].sort((p, q) => p.timer - q.timer)) {
      if (b.state === 'armed' || b.timer > 0) continue;
      if (b.state === 'flying') {
        b.state = 'armed';
        b.timer = Infinity;
        b.rolls = 0;
        this.emit('land', { bomb: b });
      } else this.detonate(b);
    }
    const p = this.pendingThrow;
    if (p) {
      if (this.throwNow(p.type, p.x, p.y)) this.pendingThrow = null;
      else if ((p.wait -= dt) <= 0) { this.pendingThrow = null; this.emit('noThrow', { explosive: p.type }); }
    }
    if (this.phase === 'ending') this.updateEnding(dt);
    else if (!this.over) this.advance(dt);
  }

  // One turn: plan (throw, then move or stay), hop, fire, bombs, enemy attacks, enemy moves.
  advance(dt) {
    const q = this.queued;
    if (q && this.stage !== 'plan' && (q.wait -= dt) <= 0) this.queued = null;
    if (!this.settled) return;
    if (this.stage === 'plan') {
      if (this.decided) { if (this.obstacles.size) this.fail('empty'); else this.endArea(); }
      else if (this.foes.cleared && !this.flying) this.endRound();
      else if (this.gate && this.foes.beaten && !this.flying) this.endArea();
      else if (q) this.act(q.dir);
      return;
    }
    if (this.flying) return;
    if (this.stage === 'hop') {
      for (const b of this.bombs) if (b.fuse !== null) b.fuse--;
      this.stage = 'bombs';
      this.burn();
    } else if (this.stage === 'bombs') {
      // One at a time, so an earlier blast can pull a later one into its chain.
      const due = this.bombs.find((b) => b.fuse !== null && b.fuse <= 0);
      if (due) { this.detonate(due); return; }
      this.stage = 'attacks';
      this.foes.attacks();
    } else if (this.stage === 'attacks') {
      this.stage = 'moves';
      this.foes.moves();
    } else this.endTurn();
  }

  act(dir) {
    const g = this.goblin;
    this.queued = null;
    if (dir && this.moves <= 0) { this.emit('stuck'); return; }
    if (!dir) { this.stage = 'hop'; this.emit('stay'); return; }
    g.face = dir;
    const x = g.x + dir[0];
    const y = g.y + dir[1];
    const free = this.canEnter(x, y);
    Object.assign(g, { mode: free ? 'hop' : 'bump', t: 0, duration: free ? T.STEP_TIME : T.BUMP_TIME, fromX: g.x, fromY: g.y });
    this.emit(free ? 'hop' : 'bump', { dir });
    if (!free) return;             // a blocked move costs nothing
    g.x = x;
    g.y = y;
    if (--this.moves <= 0) this.stage = 'hop';
  }

  endTurn() {
    this.turn++;
    this.wearOff();
    const lasts = (o) => --o.left > 0;
    this.coins = this.coins.filter(lasts);
    this.bottles = this.bottles.filter(lasts);
    this.recharge();
    if (this.charging) this.charging--;
    if (this.goblin.sheep && !--this.goblin.sheep) this.emit('unwoolled');
    for (const o of [...this.obstacles.values()]) if (o.type === 'spikes' && --o.left <= 0) this.melt(o);
    for (const r of [...this.regrowing]) {
      if (--r.wait > 0) continue;
      // Kegs turn up somewhere new; everything else grows back where it was.
      if (r.type === 'keg') {
        const spot = this.foes.randomSpot((x, y) => this.foes.distance(x, y) >= 2 && !this.behindHut(x, y));
        if (!spot) continue;
        [r.x, r.y] = spot;
      }
      if (!(r.hut?.cells || [[r.x, r.y]]).every((c) => this.isEmpty(...c))) continue;
      // Buildings give the goblin some room.
      if (r.hut && r.hut.cells.some((c) => this.foes.distance(...c) < 2)) continue;
      this.regrowing.splice(this.regrowing.indexOf(r), 1);
      if (r.hut) this.build(r.hut); else this.place(r.kind, r.type, r.x, r.y);
      this.emit('regrow', { x: r.x, y: r.y });
    }
    for (const r of this.river.values()) {
      if (r.out && !--r.out) this.emit('bridgeBuilt', { x: r.x, y: r.y });
      if (r.open && !--r.open) this.emit('iceClosed', { x: r.x, y: r.y });
    }
    this.foes.endTurn();
    if (this.phase === 'play') this.startTurn();
  }

  // Every spent explosive is a turn nearer to coming back.
  recharge() {
    this.recharging = this.recharging.filter((r) => {
      if (--r.turns > 0) return true;
      this.ammo[r.type] = Math.min(this.capacity(r.type), this.ammo[r.type] + 1);
      return false;
    });
  }

  startTurn() {
    this.stage = 'plan';
    const g = this.goblin;
    Object.assign(g, { safe: false, held: g.snared, chilled: g.frosted, snared: false, frosted: false });
    if (!g.chilled) g.dazed = false;
    this.throws = g.chilled || g.sheep ? 0 : this.throwsPerTurn;
    this.moves = g.held ? 0 : this.movesPerTurn;
    this.emit('turn', { turn: this.turn });
  }

  isEmpty(x, y) {
    const g = this.goblin;
    if ((g.x === x && g.y === y) || (Math.round(g.fromX) === x && Math.round(g.fromY) === y)) return false;
    return !this.river.has(key(x, y)) && !this.trapAt(x, y) && !this.obstacleAt(x, y) && !this.targetAt(x, y) && !this.bombAt(x, y)
      && !this.foes.at(x, y) && ![...this.coins, ...this.bottles, ...this.chests].some((c) => c.x === x && c.y === y);
  }

  updateGoblin(dt) {
    const g = this.goblin;
    if (g.mode === 'idle' || (g.t += dt) < g.duration) return;
    const was = g.mode;
    Object.assign(g, { mode: 'idle', fromX: g.x, fromY: g.y, t: 0 });
    this.emit('landed', { was });
    const trap = was !== 'bump' && !this.over && this.trapAt(g.x, g.y);
    if (trap) this.spring(trap);
  }
}
