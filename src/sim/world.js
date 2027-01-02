// The rules of Gob-Boom!, with no graphics or sound. The view reads the state
// below and drains `events` after each update.
import * as T from '../data/tuning.js';
import { GOBLINS, POWERS, SPELL_WAIT } from '../data/goblins.js';
import { BOSSES, HEX, ROOM, RUSH, knackOf } from '../data/bosses.js';
import { doorstep } from '../data/fields.js';
import { TURNS } from '../data/gadgets.js';
import { Enemies } from './enemies.js';
import { Gadgets } from './gadgets.js';
import { Mayhem } from './mayhem.js';
import { Player, OWN } from './player.js';

const { EXPLOSIVES, OBSTACLES, TARGETS } = T;
export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// Math.hypot can differ in its last digit between browsers, and copies must not.
export const dist = (x, y) => Math.sqrt(x * x + y * y);
const key = (x, y) => `${x},${y}`;
export const FLOW = { '>': [1, 0], '<': [-1, 0], v: [0, 1], '^': [0, -1] };       // conveyor belts
const LEGEND = {
  T: ['obstacle', 'tree'], C: ['obstacle', 'crate'], W: ['obstacle', 'wall'],
  4: ['die', 4], 6: ['die', 6], 8: ['die', 8], 2: ['die', 20],
  K: ['keg', 'keg'], d: ['target', 'straw'], D: ['target', 'helmet'],
};

// What a burning tile does each turn. steady: it doesn't stagger enemies.
const FLAMES = { power: 1, steady: true };
// What the player who has been asked something can do about it.
const ANSWERS = ['answer', 'take', 'takeAll', 'leaveChest'];
// Turning a gadget goes as a throw, which the relay already knows, but doesn't hold one up.
const named = ({ kind, type, x, y, id, n }) => [kind, type === 'turn' ? `${x}.${y}` : id, n].join();
const MOVED = 'move,,';              // as tell() remembers it

export class World {
  // mode is 'practice' (dummies, no hearts lost), 'clear', 'rush' (bosses only) or 'puzzle'
  // (no enemies, a few bombs, every obstacle to clear, and no second chances).
  // 'versus' is for a crew only: no enemies but each other, and the last one standing wins the round.
  // goblin: who is playing, from goblins.js. Puzzles are always Gobb's.
  //
  // Playing together, there is a World on each player's computer, and all of them must
  // stay exactly alike. crew: everyone, as { seat, name, goblin }. local: the seat at this
  // computer, which only the view may care about. friendly: teammates' bombs hurt too.
  // Players' actions go out through send(act) and come back, in one order for everyone,
  // through hear(). They are only acted on once nothing is moving, and update() has to
  // be called with the same dt every time.
  // from: a saved game to carry on with, already checked by saves.js.
  constructor(map, { mode = 'practice', random = Math.random, goblin = 'gobb', crew = null, local = 0, friendly = true, from = null } = {}) {
    this.mode = mode;
    this.players = (crew || [{ seat: 0, goblin: mode === 'puzzle' ? 'gobb' : goblin }]).map((c) => new Player(c));
    this.coop = !!crew;
    this.versus = mode === 'versus';
    this.champion = null;    // who won the match
    this.friendly = friendly || this.versus;
    // Whose goblin, hearts, drinks and so on this.goblin, this.hearts... are: see as().
    [this.me] = this.players;
    this.local = this.players.find((p) => p.seat === local) || this.me;
    this.inbox = [];         // what players did, yet to be acted on
    this.lastBeat = 0;       // ms from the start, by the relay's clock
    this.sent = new Set();   // what this player did that hasn't come back
    this.send = () => {};
    this.still = false;
    this.acting = false;     // while one of those is being acted on
    this.step = 0;           // counts every chance to plan
    this.asked = null;       // who the offer or the open chest is for
    this.questions = 0;
    this.random = random;
    this.slowdown = mode !== 'practice' ? T.FIGHT_SLOWDOWN : 1;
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
    this.stage = 'plan';     // see advance()
    this.turn = 1;
    this.queued = null;      // the move the player asked for
    this.pendingThrow = null;
    this.source = map;       // rows of letters, or a function that draws a new field
    this.map = null;
    this.puzzle = mode === 'puzzle';
    this.sandbox = mode === 'sandbox';
    this.fight = mode !== 'practice' && !this.puzzle;
    this.failed = null;      // how a puzzle was lost: 'blast' or 'empty'
    this.phase = 'play';     // play, ending (the wave or round is won), leaving, entering, shop
    this.round = 0;
    this.bottles = [];       // drinks lying on the ground
    this.offer = null;       // { bottle, lost }: one drink too many, so everything waits for answer()
    this.dry = 0;            // enemies in a row without a drink
    this.skint = 0;          // and without gold
    this.quickBonus = 0;
    this.foes = new Enemies(this);
    this.mayhem = new Mayhem(this);
    this.gadgets = new Gadgets(this);
    this.nextParcel = this.fight ? this.parcelWait() : 0;     // turns until a drink comes into sight
    if (from) this.resume(from);
    else if (this.fight) {
      this.each(() => { this.bought = [...T.FIRST_ROUND]; });
      this.startRound();
    } else if (this.puzzle) {
      this.round = 1;        // which puzzle this is
      this.layOut();
      this.setPuzzle();
    } else {
      this.layOut();
      this.startTurn();
    }
    this.me = this.local;
  }

  // ---- saving ----
  // Between rounds, or as a puzzle begins: everything needed to carry on from there.
  snapshot() {
    const { mode, round, score, bestChain, nextChain: chain } = this;
    const base = { game: 'gobboom', kind: 'save', v: 1, mode, round, score, bestChain, chain, when: Date.now() };
    if (this.puzzle) {
      const { terrain, rows, gate, entry, supply, drops, gadgets, fresh } = this.drawn;
      return { ...base, ...this.before, drawn: { terrain, rows, gate, entry, supply, drops, gadgets, fresh }, run: this.started || 0 };
    }
    const { mind, wave } = this.foes;
    const { who: goblin, hearts, gold, drinks, bought, offers } = this;
    return { ...base, goblin, hearts, gold, drinks: { ...drinks }, bought: [...bought], offers: offers.map(({ kind, id, sold }) => ({ kind, id, sold: !!sold })),
      wave, toCome: mind.toCome || [], waiting: mind.waiting || [], last: mind.last || null, size: mind.size || 0,
      ...this.mayhem.save(), bargain: this.bargain && { id: this.bargain.id, sold: this.bargain.sold } };
  }
  resume(s) {
    Object.assign(this, { round: s.round, score: s.score, bestChain: s.bestChain, nextChain: Math.max(1, s.chain) });
    if (this.puzzle) {
      this.drawn = s.drawn;
      this.started = s.run;
      this.layOut(null, true);
      this.setPuzzle();
      return;
    }
    Object.assign(this, { hearts: s.hearts, gold: s.gold, drinks: { ...s.drinks }, unlocked: ['gob'], bought: [...s.bought] });
    this.layOut();
    this.foes.wave = s.wave;
    Object.assign(this.foes.mind, { toCome: [...s.toCome], waiting: [...s.waiting], last: s.last, size: s.size });
    this.phase = 'shop';
    this.mayhem.load(s);
    this.bargain = s.bargain ? this.mayhem.priced(s.bargain) : null;
    if (s.offers.length) this.offers = s.offers.map((o) => ({ ...o, price: T.priceOf(o.id, this.mode, this.round) })); else this.stock();
    this.emit('shop');
  }

  // ---- whose turn it is to be `me` ----
  // Do something on behalf of one player.
  as(player, run) {
    const was = this.me;
    this.me = player;
    try { return run(player); } finally { this.me = was; }
  }
  // Everyone still in the game; and of those, everyone on their feet.
  get crew() { return this.players.filter((p) => !p.gone); }
  get living() { return this.players.filter((p) => !p.gone && !p.down); }
  // Stands in where it has to be somebody, but no one in particular.
  get lead() { return this.living[0] || this.players[0]; }
  each(run) { for (const p of this.crew) this.as(p, run); }
  nearest({ x, y }) {
    const far = ({ goblin: g }) => Math.max(Math.abs(g.x - x), Math.abs(g.y - y));
    return this.living.reduce((best, p) => (far(p) < far(best) ? p : best), this.lead);
  }
  someoneAt(x, y) { return this.living.some(({ goblin: g }) => g.x === x && g.y === y); }
  // Whoever is on, or passing over, any of these tiles.
  struck(tiles) {
    return this.living.filter((p) => {
      const at = this.as(p, () => this.goblinPos());
      return tiles.some((t) => Math.round(at.x) === t.x && Math.round(at.y) === t.y);
    });
  }
  // Hurts all of those. Returns whether there were any.
  smack(tiles, cost, source, fling) {
    const hit = this.struck(tiles);
    for (const p of hit) this.as(p, () => this.hurt(cost, source, fling));
    return hit.length > 0;
  }
  // Who gets the credit for a chain, and whose bomb this is.
  credit(chain) { return chain.by || this.lead; }
  thrower(bomb) { return bomb.by || this.lead; }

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
    this.belts = new Map();  // key -> { x, y, dir }
    this.rolling = [];       // dice in the air
    this.river = new Map();  // key -> { x, y, bridge, out, open }
    this.traps = [];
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
      if (FLOW[c]) this.belts.set(key(x, y), { x, y, dir: FLOW[c] });
      const entry = LEGEND[c];
      if (entry) this.place(entry[0], entry[1], x, y);
    }));
    for (const h of this.drawn.huts || []) this.build(h);
    this.gadgets.layOut(this.drawn.gadgets);
    if (this.fight) {
      for (const { type, x, y } of this.drawn.traps || []) this.traps.push({ id: this.nextId++, type, x, y, fromX: x, fromY: y });
      if (this.drawn.hoard) this.chests.push({ id: this.nextId++, ...this.drawn.hoard, tiles: 2 });
    }
    this.pendingThrow = this.pendingTurn = this.queued = null;
    for (const { type, x, y } of this.drawn.lying || []) {
      this.place('bomb', type, x, y);
      this.bombs.at(-1).lying = true;      // it only goes off when something sets it off
    }
    this.fires = [];         // burning tiles: { x, y, left }
    this.falling = [];       // fireballs on their way down
    this.shots = [];         // monsters' boulders and shells in the air
    // One that was still in the air comes down here soon instead.
    if (this.versus) this.nextParcel = T.VERSUS.drops.first;
    else if (this.parcel) this.nextParcel = 1;
    this.parcel = null;      // a drink on its way down: { id, type, x, y, due }
    const spots = this.versus ? this.corners(start) : this.spotsBy(start);
    this.each((p) => {
      this.recharging = [];
      this.charging = 0;
      this.drawSpell();
      this.trow = null;      // { x, y, path, t, coin } while Trow Tonic lasts
      if (this.puzzle) this.unlocked = T.THROWABLE.filter((id) => this.drawn.supply[id]);
      this.ammo = Object.fromEntries(this.unlocked.map((id) => [id, this.capacity(id)]));
      if (!this.unlocked.includes(this.selected)) [this.selected] = this.unlocked;
      p.place(...(spots.shift() || start));
    });
  }

  // Where everyone starts: the first on the spot itself, the others as near as they can get.
  spotsBy(start) {
    const spots = [start];
    const seen = new Set([key(...start)]);
    for (const [x, y] of spots) {
      if (spots.length >= this.players.length) break;
      for (const [i, j] of DIRS) {
        const at = [x + i, y + j];
        if (seen.has(key(...at)) || !this.canEnter(...at) || this.bombAt(...at) || this.river.has(key(...at))) continue;
        seen.add(key(...at));
        spots.push(at);
      }
    }
    return spots;
  }

  // For rivals: as far from each other as the field allows, within reach of each other
  // and not beside a keg. Who gets which is down to luck.
  corners(start) {
    const free = [start];
    const seen = new Set([key(...start)]);
    const ways = ([x, y]) => DIRS.map(([i, j]) => [x + i, y + j]).filter((at) => this.canEnter(...at));
    for (const at of free) for (const next of ways(at)) {
      if (seen.has(key(...next)) || this.bombAt(...next)) continue;
      seen.add(key(...next));
      free.push(next);
    }
    const good = free.filter(([x, y]) => !this.river.has(key(x, y)) && ways([x, y]).length > 1 && !this.bombs.some((b) => Math.abs(b.x - x) < 2 && Math.abs(b.y - y) < 2));
    const from = good.length >= this.players.length ? good : free;
    const apart = ([x, y], list) => Math.min(...list.map(([a, b]) => Math.abs(a - x) + Math.abs(b - y)));
    const furthest = (list) => from.reduce((best, at) => (apart(at, list) > apart(best, list) ? at : best));
    const spots = [furthest([start])];
    while (spots.length < this.players.length) spots.push(furthest(spots));
    return this.players.map(() => spots.splice(Math.floor(this.random() * spots.length), 1)[0]);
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
    return !this.fires.length && !this.gadgets.busy && !this.bombs.some((b) => b.fuse !== null) && !this.flying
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

  get gateStep() { return doorstep(this.gate, 0); }

  // How much there is to destroy in a puzzle. Gadgets can't be.
  get toDestroy() { let n = 0; for (const o of this.obstacles.values()) if (!o.gadget) n++; return n; }
  // Won or lost, once everything has gone off.
  get decided() { return this.puzzle && !this.flying && (!this.toDestroy || this.spent); }

  fail(how) {
    this.over = true;
    this.failed = how;
    this.queued = this.pendingThrow = this.pendingTurn = null;
    this.emit('kaput');
  }
  // Blown up, not just out of bombs.
  get dead() { return this.me.down || (this.over && !this.versus && this.failed !== 'empty'); }

  // ---- rounds and the shop ----
  startRound() {
    this.round++;
    this.phase = 'play';
    this.each((p) => {
      this.unlocked = T.THROWABLE.filter((id) => id === 'gob' || this.sandbox || this.bought.includes(id));
      this.bought = [];
      this.blessed = !!this.knack.miracle;
      p.ready = false;
      if (this.versus) this.hearts = T.HEARTS;
    });
    this.mayhem.startRound();
    this.layOut();
    this.emit('round', { round: this.round });
    if (this.mode === 'rush' && this.round > 1) this.each(() => this.heal(RUSH.heal));
    this.foes.startRound(this.round);
    this.mayhem.newDare();
    this.startTurn();
  }

  // A level from the Sandbox, with nobody left in it.
  win() { this.over = this.won = true; this.emit('levelWon'); }

  // A wave is beaten, but not the last: on to the next area.
  endArea() {
    this.phase = 'ending';
    this.lastArea = false;
    this.endTimer = T.AREA_END;
    this.swept = false;
    this.revive();
    this.emit('areaWon', { wave: this.puzzle ? this.round : this.foes.waveInRound });
  }

  endRound() {
    this.phase = 'ending';
    this.lastArea = true;
    this.endTimer = T.ROUND_END;
    this.swept = false;
    this.quickBonus = this.foes.inWaves ? this.foes.quickBonus() : 0;
    this.each(() => { this.gold += this.quickBonus; });
    this.mayhem.endRound();
    this.foes.retreat();
    this.revive();
    this.emit('roundWon', { round: this.round });
  }

  // Vs.: at most one goblin is left. Nobody at all makes it a draw.
  endBout() {
    const winner = this.living[0] || null;
    this.phase = 'ending';
    this.lastArea = this.swept = true;
    this.endTimer = T.ROUND_END;
    this.coins = [];
    this.bottles = [];
    this.chests = [];
    this.each((p) => { this.gold += T.VERSUS.gold + (p === winner ? 0 : T.VERSUS.consolation) + (this.knack.plunder ? T.VERSUS.plunder : 0); });
    if (winner) winner.wins++;
    this.emit('bout', { winner });
    if (winner?.wins >= T.VERSUS.wins) this.crown(winner);
  }
  crown(winner) {
    this.champion = winner;
    this.over = true;
    this.phase = 'done';
    this.offer = this.loot = null;
    this.emit('match', { winner });
  }

  // Whoever was knocked out is back on their feet once the fight is over.
  revive() {
    for (const p of this.crew.filter((q) => q.down)) {
      const { goblin: g } = p;
      const spot = this.canEnter(g.x, g.y) ? g : this.dryLand(g.x, g.y) || g;
      p.place(spot.x, spot.y);
      p.down = false;
      p.hearts = this.versus ? T.HEARTS : T.REVIVED;
      this.as(p, () => this.emit('revived'));
    }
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
      const [chest] = this.chests;
      this.as(this.nearest(chest), () => this.openChest(chest));
    } else if (this.swept && this.bottles.length) {
      const b = this.bottles.shift();
      if (!b.asked) this.as(this.nearest(b), () => this.pickUp(b));
    } else if (this.swept && this.endTimer <= 0 && this.landed) {
      this.revive();
      if (this.gate) this.leave(); else this.openShop();
    }
  }

  openShop() {
    this.phase = 'shop';
    this.scene = null;
    this.each(() => { this.stock(); this.bargain = this.mayhem.offer(); });
    this.queued = this.pendingThrow = this.pendingTurn = null;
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
    this.queued = this.pendingThrow = this.pendingTurn = null;
    const [ox, oy] = this.gateway(0);
    const routes = this.routes([g.x, g.y]);
    let best = null;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const far = dist(x - ox, y - oy);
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
  run(dt, s = this.scene) {
    const g = this.goblin;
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
      this.mayhem.tally('gate');
      const laughs = this.random() < T.EXIT.laughs;
      this.emit('gateBlown', { gate: this.gate, laughs });
      go(laughs ? 'laugh' : 'admire');
    } else if ((s.step === 'laugh' || s.step === 'admire') && s.t >= T.EXIT[s.step]) {
      // Off across the table there is nowhere to arrive at, so on until out of sight.
      const beyond = this.terrain === 'tabletop' ? T.EXIT.table : T.EXIT.beyond;
      s.path = this.pathTo(this.routes([g.x, g.y]), this.gateway(0));
      for (let n = 1; n <= beyond; n++) s.path.push(this.gateway(n));
      this.pace();
      s.left = s.path.length * s.each;
      // The others are right behind.
      s.others = this.living.filter((p) => p !== this.me).map((p) => {
        const path = this.pathTo(this.routes([p.goblin.x, p.goblin.y]), this.gateway(0));
        for (let n = 1; n <= beyond; n++) path.push(this.gateway(n));
        const each = Math.min(T.EXIT.step, T.EXIT.longest / path.length);
        s.left = Math.max(s.left, path.length * each);
        return { p, path, each };
      });
      go('out');
    } else if (s.step === 'out') {
      s.left -= dt;
      const there = [this.run(dt), ...s.others.map((o) => this.as(o.p, () => this.run(dt, o)))];
      if (!there.every(Boolean)) return;
      if (this.lastArea) this.openShop(); else this.nextArea();
    }
  }

  // A new area on the far side, with the next wave waiting in it.
  nextArea() {
    const { side } = this.gate;
    if (this.puzzle) this.round++;
    this.layOut(side);
    this.phase = 'entering';
    const out = side === 'right' ? [0, 2.5] : [2.5, 0];
    for (const { goblin: g } of this.crew) Object.assign(g, { mode: 'run', t: 0, duration: T.EXIT.enter, fromX: g.x + out[0], fromY: g.y + out[1], face: out.map((v) => -Math.sign(v)) });
    this.scene = { step: 'enter', t: 0 };
    this.emit('area');
    this.mayhem.gather();
    if (!this.puzzle) this.foes.enterArea();
  }

  updateEntering(dt) {
    this.scene.t += dt;
    for (const { goblin: g } of this.crew) g.t += dt;
    if (this.goblin.t < this.goblin.duration) return;
    for (const { goblin: g } of this.crew) Object.assign(g, { mode: 'idle', fromX: g.x, fromY: g.y, t: 0 });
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
    const drinks = this.brews;
    const fresh = drinks.filter((id) => !this.drinking(id));
    const slots = T.SHOP_SLOTS.drinks;
    this.offers = [
      ...some(T.THROWABLE.filter((id) => id !== 'gob' && !this.bought.includes(id)), T.SHOP_SLOTS.explosives).map((id) => ({ kind: 'explosive', id })),
      ...some(fresh.length >= slots ? fresh : drinks, slots).map((id) => ({ kind: 'drink', id })),
    ].map((o) => ({ ...o, price: T.priceOf(o.id, this.mode, this.round), sold: false }));
  }

  buy(id) {
    if (this.phase === 'shop' && this.bargain?.id === id) {
      if (!this.mayhem.affords(this.bargain, this.me)) return false;
      if (!this.tell({ kind: 'buy', id })) this.mayhem.strike(this.bargain, this.me);
      return true;
    }
    const offer = this.offers.find((o) => o.id === id);
    if (this.phase !== 'shop' || !offer || offer.sold || this.gold < offer.price) return false;
    if (this.tell({ kind: 'buy', id })) return true;
    this.gold -= offer.price;
    offer.sold = true;
    if (offer.kind === 'drink') this.drink({ type: id });
    else this.bought.push(id);
    return true;
  }

  nextRound() { if (this.phase === 'shop' && !this.tell({ kind: 'next' })) this.startRound(); }

  // ---- drinks ----
  drinking(id) { return this.drinks[id] > 0; }
  get throwsPerTurn() { return T.THROWS + (this.drinking('punch') ? 1 : 0) + (this.party ? 1 : 0) + (this.mayhem.has('glass') ? 1 : 0); }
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
  // extra: added to the chance of it.
  maybeDropDrink(x, y, extra = 0) {
    if (this.random() >= (this.knack.drinkChance + extra) * this.merry && ++this.dry <= T.DRINK_DROUGHT) return;
    this.dry = 0;
    this.bottles.push({ id: this.nextId++, type: this.someDrink(), x, y, left: T.COIN_TURNS });
    this.emit('bottle', { x, y });
  }

  // Not everyone carries a purse. Reckless goblins get more by fighting up close.
  // extra: a share more, and always at least one coin.
  maybeDropGold(type, x, y, chain, extra = 0) {
    const { gold, steadfast } = T.ENEMIES[type];
    if (!steadfast && this.random() >= this.knack.goldChance && ++this.skint <= T.GOLD_DROUGHT) return;
    this.skint = 0;
    const plunder = this.knack.plunder && this.foes.distance(x, y) <= this.knack.plunder;
    this.dropCoins(x, y, Math.ceil(gold * (plunder ? 2 : 1) * (this.mayhem.has('legs') ? 2 : 1) * (1 + extra)), chain);
    if (plunder) this.emit('plunder', { x, y });
  }

  // Every drink that is of any use.
  get brews() { return Object.keys(T.DRINKS).filter((id) => !this.versus || !T.VERSUS.useless.includes(id)); }

  someDrink() {
    const all = this.brews;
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
    this.ask();
    this.queued = this.pendingThrow = this.pendingTurn = null;
    this.emit('offer', this.offer);
    return false;
  }

  // A bottle turned down stays where it is, and isn't offered again until the
  // goblin has stepped away from it.
  answer(yes) {
    if (!this.offer || this.tell({ kind: 'answer', yes })) return;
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

  // seat: whose goblin it happened to, or whose doing it was.
  emit(type, data = {}) { this.events.push(this.coop ? { type, seat: this.me.seat, ...data } : { type, ...data }); }
  drain() { const e = this.events; this.events = []; return e; }

  place(kind, type, x, y) {
    const id = this.nextId++;
    if (kind === 'die') {
      // It starts on neither a 1 nor its highest number.
      this.obstacles.set(key(x, y), { id, type: 'die', sides: type, face: 2 + (id % (type - 2)), x, y, fromX: x, fromY: y, toughness: Infinity, left: Infinity, air: 0 });
    } else if (kind === 'obstacle') {
      this.obstacles.set(key(x, y), { id, type, x, y, toughness: OBSTACLES[type].toughness, left: type === 'spikes' ? T.SPIKE_TURNS : Infinity });
    } else if (kind === 'target') {
      this.targets.push({ id, type, x, y, health: TARGETS[type].health });
    } else {
      this.bombs.push({ id, type, x, y, state: 'armed', timer: Infinity, fuse: null, chain: null });
    }
  }

  // Ice spikes shoot up on every free tile, but never wall a goblin in.
  freeze(tiles) {
    const free = tiles.filter((t) => this.isEmpty(t.x, t.y));
    const shut = (t) => free.some((f) => f.x === t.x && f.y === t.y);
    for (const { goblin: g } of this.living) {
      const ways = DIRS.map(([dx, dy]) => ({ x: g.x + dx, y: g.y + dy })).filter((t) => this.canEnter(t.x, t.y));
      if (ways.length && ways.every(shut)) free.splice(free.findIndex((f) => f.x === ways[0].x && f.y === ways[0].y), 1);
    }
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

  // A big boss is coming: fewer things in the way, so that it can get about.
  makeRoom() {
    const clear = (o) => {
      if (o.gadget) this.gadgets.remove(o);
      else if (o.type in EXPLOSIVES) this.bombs = this.bombs.filter((b) => b !== o);
      else for (const [at, other] of [...this.obstacles]) if (other === o) this.obstacles.delete(at);
    };
    const all = [...new Set(this.obstacles.values()), ...this.bombs.filter((b) => EXPLOSIVES[b.type].native)];
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    for (let n = Math.ceil(all.length * ROOM.cleared); n > 0; n--) clear(all.pop());
    // Of all the 2 x 2 places on dry floor, how many are free.
    const places = () => {
      let floor = 0, free = 0;
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
        const four = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
        if (!four.every((c) => this.inBounds(...c) && !this.river.has(key(...c)))) continue;
        floor++;
        if (!four.some((c) => this.obstacleAt(...c) || this.solidBombAt(...c))) free++;
      }
      return free / Math.max(1, floor);
    };
    while (all.length && places() < ROOM.places) clear(all.pop());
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
    this.hasten();
    this.mayhem.smashed('hut');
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
          this.bombs.push({ id: this.nextId++, type: 'keg', x, y, state: 'armed', timer: Infinity, fuse: 2 + this.extra('fuse') + this.reachOf('keg'), chain: null, stray: true });
        }
        return;
      }
      chest.items = this.fill(chest);
    }
    // An explosive won somewhere else in the meantime is worth gold instead.
    for (const i of chest.items) if (i.kind === 'unlock' && !this.locked.includes(i.id)) Object.assign(i, { kind: 'gold', amount: T.CHEST_GOLD(1, 0) });
    this.loot = chest;
    this.ask();
    this.queued = this.pendingThrow = this.pendingTurn = null;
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
    if (this.tell({ kind: 'take', n })) return true;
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

  takeAll() { if (this.tell({ kind: 'takeAll' })) return; const n = this.loot?.items.length || 0; for (let i = 0; i < n; i++) this.take(i); this.leaveChest(); }

  // What you don't take stays in the chest, until the round is over.
  leaveChest() {
    const chest = this.loot;
    if (!chest || this.tell({ kind: 'leaveChest' })) return;
    this.loot = null;
    chest.asked = true;
    if (this.phase === 'play' && chest.items.some((i) => !i.taken)) return;
    this.chests = this.chests.filter((c) => c !== chest);
    this.emit('emptied', { chest });
  }

  // ---- questions about tiles ----
  // A blank in the map is no floor at all: not every arena is a rectangle. The bomb at the gate sits between tiles.
  inBounds(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.map[y]?.[x] !== ' '; }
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
    return !EXPLOSIVES[type].solid || !this.someoneAt(x, y);
  }

  // What a bomb thrown at another one would do to it: knock it two tiles on, or one if
  // that is all the room there is, in whichever of 8 directions is nearest to the throw.
  // Water and traps stop it. Null if there is nothing to knock, or it can't budge.
  nudgeOf(type, x, y, from = this.goblin) {
    const bomb = this.bombAt(x, y);
    const [dx, dy] = [x - from.x, y - from.y];
    if (!bomb || bomb.state !== 'armed' || !(dx || dy) || this.foes.at(x, y)) return null;
    if (EXPLOSIVES[type].solid && this.someoneAt(x, y)) return null;
    const slight = (a, b) => Math.abs(a) < Math.abs(b) * 0.4142;       // under 22.5 degrees
    const dir = [slight(dx, dy) ? 0 : Math.sign(dx), slight(dy, dx) ? 0 : Math.sign(dy)];
    const to = this.gadgets.roll(bomb.type, x, y, dir, T.NUDGE_TILES);
    return to && { bomb, dir, far: to.path.length - 1, ...to };
  }
  // It gets moving as the thrown one lands, though it counts as being there already.
  nudge(thrown, { bomb, x, y, far, path, tricks, into }) {
    const rolls = T.NUDGE_TIME * (0.4 + 0.6 * far);
    Object.assign(bomb, { fromX: bomb.x, fromY: bomb.y, x, y, state: 'flying', timer: T.FLIGHT_TIME + rolls, rolls, pusher: thrown.by, path: tricks.length || into ? path : null, into: into || null });
    for (const t of tricks) this.gadgets.mark(bomb, t);
    thrown.knocks = bomb;
  }
  // A knocked or kicked bomb has stopped: in the water, on a trap, or just there.
  comeToRest(b) {
    if (this.wet(b.x, b.y)) {
      this.bombs = this.bombs.filter((o) => o !== b);
      if (EXPLOSIVES[b.type].native && !b.stray) this.regrow('keg', 'keg', b.x, b.y, T.KEG_REGROW);
      this.emit('splash', { x: b.x, y: b.y });
      return;
    }
    const trap = this.trapAt(b.x, b.y);
    if (!trap) return;
    this.traps = this.traps.filter((t) => t !== trap);
    this.emit('trapSprung', { trap });
    if (T.TRAPS[trap.type].burns) this.light(b.x, b.y, T.TRAPS[trap.type].burns, b.pusher);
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
      // Some gadgets are there to be thrown at.
      if (this.obstacleAt(x, y)) return x === tx && y === ty && ['bumper', 'pipe', 'cannon'].includes(this.gadgets.solidAt(x, y)?.type);
    }
    return true;
  }
  // How far a goblin with this knack throws one.
  rangeOf(type, knack = this.knack) { return (EXPLOSIVES[type].range || T.THROW_RANGE) + (type === 'gob' ? knack.gobRange : knack.throwRange); }
  // The tiles an explosive can be thrown to just now.
  inReach(type) {
    const g = this.goblin;
    const R = this.rangeOf(type);
    const list = [];
    for (let y = g.y - R; y <= g.y + R; y++) {
      for (let x = g.x - R; x <= g.x + R; x++) {
        const far = dist(x - g.x, y - g.y);
        if (far <= R && (this.canLand(type, x, y) || this.nudgeOf(type, x, y) || this.gadgets.catches(type, x, y)) && this.clearThrow(x, y)) list.push({ x, y, far });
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
      const near = this.powerTargets().map((t) => ({ t, far: dist(t.x - tx, t.y - ty) })).sort((a, b) => a.far - b.far)[0];
      return near && near.far < 1.5 ? { type, x: near.t.x, y: near.t.y, dir: null } : null;
    }
    const g = this.goblin;
    const def = EXPLOSIVES[type];
    const dx = tx - g.x;
    const dy = ty - g.y;
    if (def.shape === 'line') {
      if (this.bombAt(g.x, g.y)) return null;       // no room at the goblin's feet
      let dir = g.face;
      if (dx || dy) dir = Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
      return { type, x: g.x, y: g.y, dir };
    }
    // The tile in range, free or with a bomb to knock on, that is nearest to the pointer. Never the goblin's
    // own feet, unless that is what the player is pointing at.
    let best = null;
    for (const { x, y, far } of this.inReach(type)) {
      if (!far && (dx || dy)) continue;
      const score = dist(x - tx, y - ty) - far * 0.001;     // ties go to the safer side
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
  // by: the player who threw it, if not the one playing.
  reachOf(type, foe = null, by = this.me) {
    // Rockets aren't thrown anywhere, so a good arm makes them fly further.
    const far = EXPLOSIVES[type].shape === 'line' ? (foe ? knackOf(foe.who) : by.knack).throwRange : 0;
    return EXPLOSIVES[type].reach + far + ((foe ? foe.brews.boom : by.drinks.boom > 0) ? 1 : 0) + (this.mayhem.has('big') && EXPLOSIVES[type].power ? 1 : 0) - (foe && BOSSES[foe.who].smaller?.[type] || 0);
  }
  blastOf(b) { return this.blast(b.type, b.x, b.y, b.dir, b.foe, this.thrower(b)); }
  // And everything it would bring down with it.
  coverOf(b) { return this.gadgets.cover(b.type, b.x, b.y, b.dir, b.foe, this.thrower(b)); }

  // Every tile a blast covers, and what it does to obstacles in the way.
  blast(type, x, y, dir, foe = null, by = this.me) {
    if (type === 'power') {
      if (this.spell !== 'fireball') return [{ x, y, dist: 0 }];
      type = 'fireball';
    }
    const def = EXPLOSIVES[type];
    const reach = this.reachOf(type, foe, by);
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

  // How many of these it would take to destroy an obstacle, as it is now, if each one reaches it.
  // 0 if they never would. Flames go on hitting whatever they are left on, but walls don't burn.
  countFor(type, obstacle) {
    const { power, burns = 0 } = EXPLOSIVES[type];
    if (!power) return 0;
    const flames = burns && obstacle.type !== 'wall' ? (burns + this.knack.burns) * FLAMES.power : 0;
    return Math.ceil(obstacle.toughness / (power + flames));
  }

  // ---- abilities with a button ----
  get power() { return POWERS[this.spell] || null; }
  drawSpell() {
    const { spells } = this.knack;
    this.spell = spells && spells[Math.floor(this.random() * spells.length)];
  }

  // What the spell could be used on just now.
  powerTargets() {
    const g = this.goblin;
    if (this.spell === 'fireball' || this.spell === 'teleport') {
      const tiles = [];
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
        if ((x === g.x && y === g.y) || dist(x - g.x, y - g.y) > this.power.range) continue;
        if (this.spell === 'fireball' || (this.canEnter(x, y) && !this.someoneAt(x, y) && !this.trapAt(x, y))) tiles.push({ x, y });
      }
      return tiles;
    }
    if (this.spell === 'sheep' && this.versus) {
      return this.living.filter((p) => p !== this.me && !p.goblin.sheep && dist(p.goblin.x - g.x, p.goblin.y - g.y) <= this.power.range)
        .map((rival) => ({ rival, x: rival.goblin.x, y: rival.goblin.y }));
    }
    if (this.spell === 'sheep') return this.foes.list.filter((e) => this.foes.canPolymorph(e) && dist(e.x - g.x, e.y - g.y) <= this.power.range);
    return [];
  }

  usePower(x, y) {
    const shot = this.readyToThrow('power') && this.aim('power', x, y);
    if (!shot) return false;
    const target = this.powerTargets().find((t) => t.x === shot.x && t.y === shot.y);
    const { spell, power } = this;
    this.charging = SPELL_WAIT;
    this.spell = null;
    this.selected = 'gob';
    this.emit('power', { kind: spell, target });
    if (spell === 'fireball') this.callDown(target);
    else if (spell === 'teleport') this.whisk(target);
    else if (target.rival) this.bewitch(target.rival);
    else this.foes.polymorph(target, power);
    return true;
  }

  // Everyone gets a turn's notice of a fireball.
  callDown({ x, y }) {
    this.falling.push({ id: this.nextId++, type: 'fireball', x, y, state: 'falling', fuse: this.fuseOf('fireball'), own: true, by: this.me });
  }
  // From here on it is a bomb that is already going off, so it can start a chain.
  comeDown(ball) {
    this.falling = this.falling.filter((f) => f !== ball);
    this.bombs.push(ball);
    this.setOff(ball, this.newChain(ball.by), T.FALL_TIME);
  }

  whisk({ x, y }) {
    const g = this.goblin;
    const from = { x: g.x, y: g.y };
    Object.assign(g, { x, y, fromX: x, fromY: y, mode: 'idle', t: 0 });
    this.emit('whisk', { from, x, y });
  }

  // Vs.: the same spell a boss would cast. Sheep can't throw.
  bewitch(rival) {
    const g = this.goblin;
    const from = { x: g.x, y: g.y, who: this.who };
    this.as(rival, () => {
      this.goblin.sheep = HEX.turns;
      this.throws = 0;
      this.emit('hex', { enemy: from, at: { x: this.goblin.x, y: this.goblin.y }, kind: 'hit' });
    });
  }
  // And glitter in a rival's eyes: no throwing next turn.
  dazzleRivals(tiles, by, chance = 1) {
    if (!this.versus) return;
    for (const p of this.struck(tiles)) {
      const g = p.goblin;
      if (p === by || g.frosted || (chance < 1 && this.random() >= chance)) continue;
      g.frosted = g.dazed = true;
      this.as(p, () => this.emit('goblinDazed'));
    }
  }

  // ---- player input ----
  // A direction, or null to stay put. Either one ends the turn.
  press(dir) {
    if (this.coop) { if (this.myTurn && !this.sent.has(MOVED)) this.tell({ kind: 'move', dir, at: this.step }); else this.soon({ dir }); return; }
    this.hurry = true;             // no waiting about for the goblin's antics
    if (!this.over && !this.waiting && this.phase === 'play') this.queued = { dir, wait: T.INPUT_BUFFER };
  }
  stay() { this.press(null); }
  // Playing together: a moment too early for the next beat, so hold on to it.
  soon(what) { this.early = this.phase === 'play' && !this.over && !this.waiting && !this.me.down ? { ...what, left: T.BEAT.early } : null; }
  // Playing together: time is up for this turn, whoever has or hasn't moved.
  callTime() { if (this.planning) this.tell({ kind: 'beat', at: this.step }); }
  // Playing together, others may still be hopping: what is sent waits its turn in the inbox.
  get planning() { return this.phase === 'play' && !this.over && this.stage === 'plan' && !this.waiting && (this.coop || (this.settled && !this.flying)); }
  // What there is to pick from, in hotbar order.
  get kit() { return this.knack.spells ? [...this.unlocked, 'power'] : this.unlocked; }
  select(type) { if (this.kit.includes(type)) this.selected = type; }
  requestThrow(x, y) {
    if (this.coop) {
      if (!this.myTurn) this.soon({ x, y, type: this.selected });
      else if (!this.readyToThrow(this.selected) || !this.aim(this.selected, x, y)) this.emit('noThrow', { explosive: this.selected });
      else this.tell({ kind: 'throw', type: this.selected, x, y, at: this.step });
    } else if (!this.waiting) this.pendingThrow = { type: this.selected, x, y, wait: T.INPUT_BUFFER };
  }

  // Gadgets that can be turned by hand, from anywhere, as often as the player likes. Not a
  // cannon that is about to fire.
  get turnables() { return this.gadgets.list.filter((g) => TURNS[g.type] && !g.loaded); }
  requestTurn(x, y) {
    if (this.coop) { if (!this.myTurn || !this.tell({ kind: 'throw', type: 'turn', x, y, at: this.step })) this.emit('noTurn'); } else if (!this.waiting) this.pendingTurn = { x, y, wait: T.INPUT_BUFFER };
  }
  turnNow(x, y) {
    const g = this.myTurn && this.turnables.find((o) => o.x === x && o.y === y);
    if (g) this.gadgets.turn(g);
    return !!g;
  }

  // ---- playing together ----
  // Sends off something this player did, once, and returns true. Alone, or if it has
  // just come back, returns false: go ahead and do it.
  tell(act) {
    if (!this.coop || this.acting) return false;
    const what = named(act);
    if (this.sent.has(what)) return true;
    this.sent.add(what);
    this.send(ANSWERS.includes(act.kind) ? { ...act, q: this.questions } : act);
    return true;
  }
  // More turns for fuses and warnings, playing together.
  extra(what) { return this.coop ? T.ONLINE[what] : 0; }
  fuseOf(type) { const { fuse } = EXPLOSIVES[type]; return fuse && fuse + this.extra('fuse'); }
  // An explosive in a few words, with the fuse it has here.
  blurbOf(type, { blurb } = EXPLOSIVES[type]) {
    const { fuse } = EXPLOSIVES[type] || {};
    return this.coop && fuse ? blurb.replace(new RegExp(`\\b${fuse} turns?$`), `${this.fuseOf(type)} turns`) : blurb;
  }
  // How many times faster to run, so that a turn fits its beat. Playing together, what everyone
  // did plays out one thing at a time; and after a stall, whole turns may have piled up. Only how
  // fast time goes, never what happens, so every copy still ends up the same.
  get haste() {
    if (!this.coop) return 1;
    if (this.inbox.length) return Math.min(8, 1 + this.inbox.length * 1.5);
    return this.phase === 'play' && this.stage !== 'plan' && !this.liveChains.size ? 1.6 : 1;
  }
  // From the relay: { seat, act }, or { t: 'gone', seat } for someone who has left.
  hear(message) { this.inbox.push(message); }

  // Everything waits for the player this is about.
  ask() { this.asked = this.me; this.questions++; this.sent.clear(); }
  get mine() { return !this.coop || this.asked === this.me; }

  // The next thing in the inbox, now that everything is still. While somebody has a
  // question to answer, what the others have done stays in there, in order.
  playNext() {
    const i = this.inbox.findIndex((m) => !this.waiting || m.t === 'gone' || (m.seat === this.asked.seat && ANSWERS.includes(m.act.kind)));
    if (i < 0) return;
    const [{ t, seat, act, ms }] = this.inbox.splice(i, 1);
    const p = this.crew.find((q) => q.seat === seat);
    if (!p) return;
    this.acting = true;
    this.heardAt = ms;
    this.as(p, () => { if (t === 'gone') this.part(p); else this.play(act); });
    this.acting = false;
    if (p === this.local && act) this.sent.delete(named(act));
    if (this.phase === 'shop' && this.crew.length && this.crew.every((q) => q.ready)) this.as(this.lead, () => this.startRound());
  }

  play({ kind, dir, type, x, y, at, q, yes, n, id }) {
    if (this.waiting) {
      if (q !== this.questions) return;
      if (kind === 'answer') this.answer(yes === true);
      else if (kind === 'take') { if (Number.isInteger(n)) this.take(n); }
      else if (kind === 'takeAll') this.takeAll();
      else this.leaveChest();
    } else if (this.phase === 'shop') {
      if (kind === 'buy' && !this.me.ready && this.buy(id)) this.emit('bought', { id });
      else if (kind === 'next') { this.me.ready = true; this.emit('ready'); }
    } else if (kind === 'beat') {
      // By the relay's clock, the same for everyone, so nobody can hurry the others along.
      const soon = this.heardAt !== undefined && this.heardAt - this.lastBeat < T.BEAT.soonest * 1000;
      if (at === this.step && this.stage === 'plan' && !soon) {
        this.lastBeat = this.heardAt ?? 0;
        this.stage = 'hop';
        this.emit('beat');
      }
    } else if (at === this.step && this.myTurn) {
      if (kind === 'throw' && Number.isInteger(x) && Number.isInteger(y)) this.throwNow(type, x, y);
      else if (kind === 'move' && (dir === null || DIRS.some(([i, j]) => i === dir?.[0] && j === dir?.[1]))) this.act(dir);
    }
  }

  // Someone has left for good.
  part(p) {
    p.gone = true;
    if (this.asked === p) {
      if (this.offer) this.answer(false);
      this.leaveChest();
    }
    this.emit('left');
    if (this.versus) { if (!this.over && this.crew.length === 1) this.crown(this.crew[0]); return; }
    if (!this.living.length && !this.over) { this.over = true; this.emit('kaput'); }
  }

  readyToThrow(type) {
    if (this.goblin.sheep) return false;
    if (type === 'power') return this.myTurn && !this.charging && this.powerTargets().length > 0;
    return this.myTurn && this.throws > 0 && this.ammo[type] > 0;
  }

  throwNow(type, x, y) {
    if (type === 'power') return this.usePower(x, y);
    if (type === 'turn') return this.turnNow(x, y);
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
      // Stood up where the goblin is, to fly at the end of the turn.
      const rocket = { id: this.nextId++, type, x: g.x, y: g.y, dir: shot.dir, state: 'armed', timer: Infinity, fuse: this.fuseOf(type), chain: null, own: true, by: this.me };
      this.bombs.push(rocket);
      this.emit('throw', { bomb: rocket, shot, from: pos });
      return true;
    }
    if (shot.x !== g.x || shot.y !== g.y) {
      const dx = shot.x - g.x;
      const dy = shot.y - g.y;
      g.face = Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
    }
    const bomb = {
      id: this.nextId++, type, x: shot.x, y: shot.y, state: 'flying', timer: T.FLIGHT_TIME, fuse: this.fuseOf(type),
      fromX: pos.x, fromY: pos.y, chain: null, own: true, by: this.me,
    };
    const push = this.nudgeOf(type, shot.x, shot.y);
    const caught = push ? null : this.gadgets.catches(type, shot.x, shot.y);
    if (push) this.nudge(bomb, push);
    else if (caught) {
      // In the air as far as the gadget, then on along the ground.
      const rolls = caught.path.length > 1 ? T.NUDGE_TIME * (0.4 + 0.6 * (caught.path.length - 1)) : 0;
      Object.assign(bomb, { x: caught.x, y: caught.y, via: [shot.x, shot.y], path: caught.path, into: caught.into || null, rolls, timer: T.FLIGHT_TIME + rolls });
      for (const t of caught.tricks) this.gadgets.mark(bomb, t);
      this.emit('caught', { gadget: this.gadgets.solidAt(shot.x, shot.y), bomb });
    }
    this.bombs.push(bomb);
    this.emit('throw', { bomb, shot, from: pos });
    return true;
  }

  // ---- explosions ----
  // by: the player who set it off, if one did.
  newChain(by = null) {
    const who = by || this.lead;
    // sad: a heartbroken goblin sings it, so it starts one step up.
    const chain = { id: this.nextChain++, by, count: 0, blasts: 0, pot: 0, pending: 0, flung: new Set(), loot: [], strain: {}, sad: who.heartbroken };
    who.heartbroken = false;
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
    chain.sly = true;        // an enemy's own doing
    for (const b of hit) this.setOff(b, chain, delay);
    return true;
  }

  detonate(bomb) {
    this.bombs = this.bombs.filter((b) => b !== bomb);
    let chain = bomb.chain;
    if (!chain) {
      chain = this.newChain(bomb.by);
    } else {
      chain.pending--;
    }
    this.as(this.credit(chain), () => this.goOff(bomb, chain));
  }

  goOff(bomb, chain) {
    // Each link adds one to the multiplier, or two for a Beverage Goblin.
    chain.count += chain.blasts ? (this.party ? 2 : 1) : 1 + Number(chain.sad);
    chain.blasts++;
    for (const t of bomb.tricks || []) this.gadgets.trick(chain, t, bomb.x, bomb.y);
    const tiles = this.blastOf(bomb);
    this.emit('explode', { bomb, tiles, chain, count: chain.count });
    if (EXPLOSIVES[bomb.type].native && !bomb.stray) { this.regrow('keg', 'keg', bomb.x, bomb.y, T.KEG_REGROW); this.mayhem.tally('keg'); }
    this.blow++;
    const struck = this.mayhem.on ? this.struck(tiles) : [];
    for (const tile of tiles) this.hitTile(tile, bomb, chain);
    if (EXPLOSIVES[bomb.type].power) this.mayhem.blast(chain, tiles, struck);
    this.soak(chain);
    const { burns } = EXPLOSIVES[bomb.type];
    const fire = burns ? burns + (bomb.own ? this.thrower(bomb).knack.burns : bomb.foe ? knackOf(bomb.foe.who).burns - 2 : 0) : this.embers(bomb) ? 1 : 0;
    if (fire) for (const t of tiles) if (this.obstacleAt(t.x, t.y)?.type !== 'wall') this.light(t.x, t.y, fire, bomb.own ? this.thrower(bomb) : null);
    const { kindles } = EXPLOSIVES[bomb.type];
    if (kindles) for (const t of tiles) {
      if (this.random() < kindles.chance && this.obstacleAt(t.x, t.y)?.type !== 'wall') this.light(t.x, t.y, kindles.turns, this.thrower(bomb));
    }
    const { knack } = this.thrower(bomb);
    if (bomb.own && knack.glitter) {
      const glitter = this.sprinkle(bomb, tiles);
      this.dazzleRivals(glitter, this.thrower(bomb), knack.glitter);
      for (const { x, y } of glitter) if (this.foes.at(x, y) && this.random() < knack.glitter) this.foes.dazzle(x, y, knack.dazeTurns);
    }
    if (bomb.foe) this.foes.mind.after(bomb, tiles);
    if (chain.pending === 0) this.finishChain(chain);
  }

  // Plumbbob's bombs now and then leave a fire behind.
  embers(bomb) {
    const { own, foe, type } = bomb;
    const chance = own ? this.thrower(bomb).knack.embers : foe ? knackOf(foe.who).embers : 0;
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

  light(x, y, left, by = null) {
    if (this.wet(x, y) || (this.icy && this.river.has(key(x, y)))) return;
    const lit = this.fires.find((f) => f.x === x && f.y === y);
    if (lit) { lit.left = Math.max(lit.left, left); return; }
    this.fires.push({ x, y, left, ...(by && { by }) });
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
      if (broken) { r.out = T.BRIDGE_REBUILD; this.mayhem.tally('bridge'); }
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
      if (!this.canEnter(i, j) || this.river.has(key(i, j)) || this.someoneAt(i, j)) continue;
      const far = dist(i - x, j - y);
      if (!best || far < best.far) best = { x: i, y: j, far };
    }
    return best;
  }

  // Whoever is left standing on open water falls in. Enemies are gone for good;
  // the goblin scrambles out.
  soak(chain) {
    if (!this.river.size) return;
    this.fires = this.fires.filter((f) => !this.wet(f.x, f.y));
    for (const e of [...this.foes.list]) if (this.foes.cells(e).some((c) => this.wet(...c))) this.foes.drown(e, chain);
    for (const o of [...this.coins, ...this.bottles]) {
      const dry = this.wet(o.x, o.y) && this.dryLand(o.x, o.y);
      if (dry) { o.x = dry.x; o.y = dry.y; }
    }
    this.each(({ goblin: g }) => {
      const dry = this.wet(g.x, g.y) && this.dryLand(g.x, g.y);
      if (!dry) return;
      const pos = this.goblinPos();
      this.emit('splash', { x: g.x, y: g.y });
      Object.assign(g, { fromX: pos.x, fromY: pos.y, x: dry.x, y: dry.y, mode: 'fling', t: 0, duration: T.FLING_TIME });
    });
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
    this.gadgets.burn();
    if (!this.fires.length) return;
    this.blow++;
    // Playing together, everyone's fires make a chain of their own.
    const all = [...this.fires];
    const chains = [...new Set(all.map((f) => (this.coop ? f.by : null)))].map((by) => {
      const chain = this.newChain(by);
      for (const f of all) {
        if (this.coop && f.by !== by) continue;
        const obstacle = this.obstacleAt(f.x, f.y);
        const tile = { x: f.x, y: f.y, dist: 0, obstacle, breaks: !!obstacle && obstacle.toughness <= FLAMES.power };
        this.hitTile(tile, { type: 'fire', x: f.x, y: f.y, by: f.by }, chain, FLAMES);
        f.left--;
      }
      this.soak(chain);
      return chain;
    });
    this.fires = this.fires.filter((f) => f.left > 0);
    this.emit('burn');
    for (const chain of chains) {
      if (!chain.pending && !chain.pot) { this.liveChains.delete(chain); this.credit(chain).heartbroken ||= chain.sad; continue; }
      chain.blasts = 1;
      chain.count = 1 + Number(chain.sad);
      if (!chain.pending) this.finishChain(chain);
    }
  }

  // Up it goes, away from the blast, to land on some other tile with some other number showing.
  throwDie(die, source) {
    const away = (x, y) => dist(x - source.x, y - source.y);
    const spots = [];
    for (let j = -T.DICE.far; j <= T.DICE.far; j++) for (let i = -T.DICE.far; i <= T.DICE.far; i++) {
      const [x, y] = [die.x + i, die.y + j];
      if (!this.isEmpty(x, y) || (this.gate && Math.max(...this.gateStep.map((v, k) => Math.abs(v - [x, y][k]))) < 2)) continue;
      // Not where it could shut anyone in.
      if (DIRS.filter(([a, b]) => !this.inBounds(x + a, y + b) || this.obstacleAt(x + a, y + b)).length < 2) spots.push([x, y]);
    }
    const on = spots.filter(([x, y]) => away(x, y) > away(die.x, die.y));
    const list = on.length ? on : spots.length ? spots : [[die.x, die.y]];
    const [x, y] = list[Math.floor(this.random() * list.length)];
    this.obstacles.delete(key(die.x, die.y));
    Object.assign(die, { fromX: die.x, fromY: die.y, x, y, face: 1 + Math.floor(this.random() * die.sides), air: T.DICE.time });
    this.obstacles.set(key(x, y), die);
    this.rolling.push(die);
    this.emit('dieThrown', { die });
  }
  landDie(die) {
    die.air = 0;
    this.rolling = this.rolling.filter((d) => d !== die);
    const luck = die.sides !== 20 || this.phase !== 'play' || this.over ? null : die.face === 20 ? 'crit' : die.face === 1 ? 'fumble' : null;
    this.emit('dieLanded', { die, luck });
    if (luck === 'crit') {
      if (this.fight) for (const p of this.living) this.as(p, () => { this.heal(1); this.gold += T.DICE.gold; });
      for (const e of [...this.foes.list]) this.foes.dazzle(e.x, e.y, T.DICE.daze);
    } else if (luck === 'fumble' && this.foes.inWaves) this.foes.arrive(this.foes.randomType(this.round));
  }

  // The conveyor belts run at the end of each turn, taking bombs and kegs along with them.
  runBelts() {
    if (!this.belts.size) return;
    const riding = new Map();
    for (let step = 0; step < T.BELTS.tiles; step++) {
      const left = new Set(this.bombs.filter((b) => b.state === 'armed' && !b.dir && this.belts.has(key(b.x, b.y)) && !this.trapAt(b.x, b.y)));
      // Those in front first, whichever they are, to make room for the ones behind.
      for (let moved = true; moved;) {
        moved = false;
        for (const b of left) {
          const [dx, dy] = this.belts.get(key(b.x, b.y)).dir;
          if (!this.canLand(b.type, b.x + dx, b.y + dy)) continue;
          if (!riding.has(b)) riding.set(b, [b.x, b.y]);
          b.x += dx; b.y += dy;
          left.delete(b);
          moved = true;
        }
      }
    }
    for (const [b, [fromX, fromY]] of riding) Object.assign(b, { fromX, fromY, state: 'flying', timer: T.BELTS.time, rolls: T.BELTS.time, belt: true });
    if (riding.size) this.emit('belts');
  }

  hitTile({ x, y, dist, obstacle, breaks }, source, chain, def = EXPLOSIVES[source.type]) {
    if (!def.steady) this.strike(x, y, def.power, chain);
    if (def.power) this.gadgets.touched(x, y, source, chain, def);
    const trap = def.power && this.trapAt(x, y);
    if (trap) {
      this.traps = this.traps.filter((t) => t !== trap);
      this.mayhem.tally('trap');
      chain.pot += T.TRAP_POINTS;
      this.emit('trapBroken', { trap });
    }
    if (obstacle?.gadget) {
      // It has done whatever it does.
    } else if (obstacle?.type === 'hut') {
      if (def.power) this.hitHut(obstacle, def.power, source, chain, dist);
    } else if (obstacle?.type === 'die') {
      if (def.power && !def.steady && !obstacle.air) this.throwDie(obstacle, source);
    } else if (obstacle && def.power) {
      if (breaks) {
        this.obstacles.delete(key(x, y));
        this.hasten();
        this.mayhem.smashed(obstacle.type);
        chain.pot += OBSTACLES[obstacle.type].points;
        const { regrow } = OBSTACLES[obstacle.type];
        if (regrow) this.regrow('obstacle', obstacle.type, x, y, regrow);
        // No use dropping one once there is nothing left to blow up.
        const drop = this.puzzle && this.toDestroy && this.drawn.drops?.find((d) => d.x === x && d.y === y);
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
    if (def.dazzle) {
      this.dazzleRivals([{ x, y }], this.thrower(source));
      this.foes.dazzle(x, y, def.dazzle + (source.own ? this.thrower(source).knack.dazzle : 0));
    }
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
    // Nobody is hurt by what an enemy's bomb knocks over: there was no warning of that.
    if (!def.power || (def.secondhand && source.foe)) return;
    for (const p of this.struck([{ x, y }])) this.as(p, () => {
      if (chain.flung.has(p) || this.spared(source, chain) || (!source.foe && this.drinking('stout') && this.answersFor(source, chain))) return;
      // Its own doing, and shrugged off: the rest of the chain can't hurt it either, unless
      // somebody else's bombs are in it. Fire still can.
      const mine = !source.foe && (source.by || chain.by) === this.me;
      if (mine && chain.shrugged?.has(p)) return;
      if (mine && !def.steady && this.knack.shrug && !this.goblin.safe && this.phase === 'play' && !this.over && this.random() < this.knack.shrug) {
        (chain.shrugged ||= new Set()).add(p);
        this.emit('shrug');
      } else if (this.hurt(1, source, def.steady ? 1 : T.FLING_TILES)) chain.flung.add(p);
    });
  }

  // Without friendly fire, nothing a teammate threw or set off does any harm.
  spared(source, chain) {
    const mate = (p) => !!p && p !== this.me;
    return !this.friendly && !source.foe && (mate(source.by) || mate(chain.by));
  }

  // Stout is proof against a goblin's own blasts, but not a rival's.
  answersFor(source, chain) { return !this.versus || (source.by || chain.by) === this.me; }

  // Costs hearts and knocks the goblin away from the source.
  hurt(cost, source, tiles) {
    if (this.goblin.safe || this.over || this.me.down || this.phase !== 'play') return false;
    this.fling(source, tiles);
    this.goblin.sheep = 0;           // a good knock breaks the spell
    if (this.puzzle) this.fail('blast');
    if (this.fight) {
      this.mayhem.wounded(source);
      this.wound(cost + (this.mayhem.has('glass') ? 1 : 0));
    }
    return true;
  }

  wound(cost) {
    const saved = this.blessed && cost >= this.hearts;
    if (saved) { cost = this.hearts; this.blessed = false; }
    this.hasten(Math.min(cost, this.hearts));
    this.hearts = Math.max(0, this.hearts - cost);
    this.heartbroken = this.knack.heartbreak;
    this.emit('hurt', { cost, saved });
    if (saved) this.miracle();
    if (!this.hearts && this.coop) {
      this.me.down = true;
      this.emit('downed');
    }
    if (!this.hearts && !this.versus && !(this.coop && this.living.length)) {
      this.queued = this.pendingThrow = this.pendingTurn = null;
      this.over = true;
      this.emit('kaput');
    }
  }

  // The Bishop's gods step in: hearts, every bomb ready again, and a drink if he has room for one.
  miracle() {
    this.hearts = Math.min(T.HEARTS, this.knack.miracle);
    const bombs = this.recharging.length > 0;
    for (const { type } of this.recharging) this.ammo[type] = this.capacity(type);
    this.recharging = [];
    this.emit('miracle', { hearts: this.hearts, bombs });
    if (Object.keys(this.drinks).length >= this.knack.drinks) return;
    const fresh = this.brews.filter((id) => !this.drinks[id]);
    if (fresh.length) this.drink({ type: fresh[Math.floor(this.random() * fresh.length)] });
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

  finishChain(chain) { this.as(this.credit(chain), () => this.payOut(chain)); }
  payOut(chain) {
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
    this.emit('chainEnd', { chain, tricks: chain.tricks?.size || 0, count: chain.count, pot: chain.pot, total });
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
    // Nobody has to race a teammate for it: everyone gets as much.
    if (!this.versus) for (const p of this.living) if (p !== this.me) p.gold += coin.amount * (p.drinks.gold > 0 ? 2 : 1);
    this.emit('coins', { coin, amount });
  }

  // Pick up whatever the goblin is standing on or flying over.
  collect() {
    if (this.over) return;
    for (const o of [...this.chests, ...this.bottles]) if (!this.struck([o]).length) o.asked = false;
    for (const p of this.living) this.as(p, () => this.gather());
  }
  gather() {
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
    const chest = this.settled && this.phase === 'play' && !this.waiting && this.chests.find(here);
    if (chest && !chest.asked) this.openChest(chest);
    this.bottles = this.bottles.filter((b) => {
      if (!here(b)) return true;
      if (b.asked || this.waiting) return true;
      // Ask only once everything is still.
      if (Object.keys(this.drinks).length >= this.knack.drinks && !this.drinking(b.type) && !this.settled) return true;
      return !this.pickUp(b);
    });
  }

  // ---- the treasure trow ----
  // It runs in its own time and never holds up a turn. Blasts and enemies
  // leave it alone.
  fetch(dt) { this.each(() => this.sendTrow(dt)); }
  sendTrow(dt) {
    if (!this.drinking('trow') || this.over || this.me.down) { this.trow = null; return; }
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
  get landed() { return this.crew.every((p) => p.goblin.mode === 'idle'); }
  get settled() { return this.landed && !this.rolling.length && !this.shots.length && !this.gadgets.moving.length && !this.liveChains.size && this.foes.still && this.mayhem.still; }
  get waiting() { return !!(this.offer || this.loot); }        // for the player to answer a question
  get flying() { return this.bombs.some((b) => b.state === 'flying'); }
  get myTurn() { return this.phase === 'play' && !this.over && this.stage === 'plan' && !this.waiting && (this.coop ? this.goblin.mode === 'idle' : this.settled) && !this.decided && !this.me.done && !this.me.down; }

  // Time only plays animations. Turns move on when everything has settled.
  // Playing together, time goes in the same small steps on every computer, however fast it draws:
  // whether a goblin in mid-air is caught by a blast comes down to the moment.
  update(dt) {
    if (!this.coop) { this.tick(dt); return; }
    this.spare = (this.spare || 0) + dt;
    for (; this.spare > T.TICK - 1e-9; this.spare -= T.TICK) this.as(this.lead, () => this.tick(T.TICK));
    const e = this.early;
    if (!e) return;
    const now = this.myTurn && (e.type || !this.sent.has(MOVED));
    if (now || (e.left -= dt) <= 0) this.early = null;
    if (!now) return;
    if (e.type) { if (this.kit.includes(e.type)) { this.selected = e.type; this.requestThrow(e.x, e.y); } } else this.press(e.dir);
  }
  tick(dt) {
    if (this.coop && !this.over && (this.phase === 'shop' || this.waiting)) this.playNext();
    if (this.phase === 'shop' || this.waiting) return;
    if (this.scene) {
      if (this.phase === 'leaving') this.updateLeaving(dt); else this.updateEntering(dt);
      this.foes.animate(dt);
      if (this.phase !== 'shop') this.fetch(dt);
      return;
    }
    // Still from the start of a frame, so everything underfoot gets picked up first.
    this.still = this.settled && this.stage === 'plan' && !this.flying;
    this.updateGoblin(dt);
    this.foes.animate(dt);
    this.collect();
    if (this.waiting) return;
    this.fetch(dt);
    this.mayhem.run(dt);
    this.gadgets.update(dt);
    for (const d of [...this.rolling]) if ((d.air -= dt) <= 0) this.landDie(d);
    for (const s of [...this.shots]) {
      if ((s.t -= dt) > 0) continue;
      this.shots = this.shots.filter((o) => o !== s);
      this.detonate({ id: s.id, type: 'shell', rock: s.kind === 'boulder', x: s.x, y: s.y, chain: null, foe: s.foe });
    }
    // Soonest first, so a chain runs the same way however fast frames come.
    for (const b of this.bombs) if (b.state !== 'armed') b.timer -= dt;
    for (const b of [...this.bombs].sort((p, q) => p.timer - q.timer)) {
      if (b.state === 'armed' || b.timer > 0) continue;
      if (b.state === 'flying') {
        b.state = 'armed';
        b.timer = Infinity;
        const rolled = b.rolls;
        const air = !rolled && !b.belt && !b.walks;
        Object.assign(b, { rolls: 0, path: null, via: null, lob: 0, flat: false });
        if (b.impact) { b.impact = false; this.detonate(b); continue; }
        if (b.belt || b.walks) b.belt = b.walks = false; else this.emit('land', { bomb: b });
        if (b.knocks) { this.emit('nudge', { bomb: b.knocks }); b.knocks = null; }
        if (rolled && !b.into) this.comeToRest(b);
        this.gadgets.landed(b, air);
      } else this.detonate(b);
    }
    const p = this.pendingThrow;
    if (p) {
      if (this.throwNow(p.type, p.x, p.y)) this.pendingThrow = null;
      else if ((p.wait -= dt) <= 0) { this.pendingThrow = null; this.emit('noThrow', { explosive: p.type }); }
    }
    const t = this.pendingTurn;
    if (t) {
      if (this.turnNow(t.x, t.y)) this.pendingTurn = null;
      else if ((t.wait -= dt) <= 0) { this.pendingTurn = null; this.emit('noTurn'); }
    }
    if (this.phase === 'ending') this.updateEnding(dt);
    else if (!this.over) this.advance(dt);
  }

  // One turn: plan (throw, then move or stay), hop, fire, bombs, enemy attacks, enemy moves,
  // then tiny goblins and anything else on legs.
  advance(dt) {
    const q = this.queued;
    if (q && this.stage !== 'plan' && (q.wait -= dt) <= 0) this.queued = null;
    if (!this.settled) return;
    if (this.stage === 'plan') {
      if (this.versus && this.living.length < 2 && !this.flying) this.endBout();
      else if (this.decided) { if (this.toDestroy) this.fail('empty'); else this.endArea(); }
      else if (this.sandbox && this.foes.arrivals && !this.foes.list.length && !this.flying) this.win();
      else if (this.foes.cleared && !this.flying) this.endRound();
      else if (this.gate && this.foes.beaten && !this.flying) this.endArea();
      else if (q) this.act(q.dir);
      else if (this.coop) {
        // Nobody waits for the others: the turn ends on the beat. See play().
        // Trows too: they run in their own time, which isn't the same on every computer.
        if (this.still && !this.flying && this.crew.every((p) => !p.trow?.path.length)) this.playNext();
      }
      return;
    }
    if (this.flying) return;
    if (this.stage === 'hop') {
      for (const b of [...this.bombs, ...this.falling]) if (b.fuse !== null) b.fuse--;
      this.stage = 'bombs';
      this.burn();
    } else if (this.stage === 'bombs') {
      const ball = this.falling.find((f) => f.fuse <= 0);
      if (ball) { this.comeDown(ball); return; }
      if (this.gadgets.fire()) return;
      // One at a time, so an earlier blast can pull a later one into its chain.
      const due = this.bombs.find((b) => b.fuse !== null && b.fuse <= 0);
      if (due) { this.detonate(due); return; }
      this.stage = 'attacks';
      this.foes.attacks();
    } else if (this.stage === 'attacks') {
      this.stage = 'moves';
      this.foes.moves();
    } else if (this.stage === 'moves') {
      this.stage = 'mob';
      this.mayhem.act();
    } else this.endTurn();
  }

  act(dir) {
    const g = this.goblin;
    this.queued = null;
    if (dir && this.moves <= 0) { this.emit('stuck'); return; }
    if (!dir) { this.finish(); this.emit('stay'); return; }
    g.face = dir;
    const x = g.x + dir[0];
    const y = g.y + dir[1];
    const free = this.canEnter(x, y);
    Object.assign(g, { mode: free ? 'hop' : 'bump', t: 0, duration: free ? T.STEP_TIME : T.BUMP_TIME, fromX: g.x, fromY: g.y });
    this.emit(free ? 'hop' : 'bump', { dir });
    if (!free) return;             // a blocked move costs nothing
    g.x = x;
    g.y = y;
    if (--this.moves <= 0) this.finish();
  }
  // Nothing more to do this turn. Playing together, that is until the next beat.
  finish() { if (this.coop) this.me.done = true; else this.stage = 'hop'; }

  endTurn() {
    this.turn++;
    for (const p of this.living) this.as(p, () => this.wearOff());
    const lasts = (o) => --o.left > 0;
    this.coins = this.coins.filter(lasts);
    this.bottles = this.bottles.filter(lasts);
    this.each(() => {
      this.recharge();
      if (this.charging && !--this.charging) { this.drawSpell(); this.emit('spellReady', { spell: this.spell }); }
      if (this.goblin.sheep && !--this.goblin.sheep) this.emit('unwoolled');
    });
    for (const o of [...this.obstacles.values()]) if (o.type === 'spikes' && --o.left <= 0) this.melt(o);
    for (const r of [...this.regrowing]) {
      if (--r.wait > 0) continue;
      // Kegs turn up somewhere new; everything else grows back where it was.
      if (r.type === 'keg' || r.type === 'boulder') {
        const spot = this.foes.randomSpot((x, y) => this.foes.gap(x, y) >= 2 && !this.behindHut(x, y));
        if (!spot) continue;
        [r.x, r.y] = spot;
      }
      if (!(r.hut?.cells || [[r.x, r.y]]).every((c) => this.isEmpty(...c))) continue;
      // Buildings give the goblin some room.
      if (r.hut && r.hut.cells.some((c) => this.foes.gap(...c) < 2)) continue;
      this.regrowing.splice(this.regrowing.indexOf(r), 1);
      if (r.kind === 'gadget') this.gadgets.add({ id: this.nextId++, gadget: true, type: r.type, x: r.x, y: r.y, dir: 0, toughness: Infinity, left: Infinity, blow: 0, rest: 0 });
      else if (r.hut) this.build(r.hut); else this.place(r.kind, r.type, r.x, r.y);
      this.emit('regrow', { x: r.x, y: r.y });
    }
    for (const r of this.river.values()) {
      if (r.out && !--r.out) this.emit('bridgeBuilt', { x: r.x, y: r.y });
      if (r.open && !--r.open) this.emit('iceClosed', { x: r.x, y: r.y });
    }
    if (this.versus || (this.fight && !this.sandbox && !this.foes.quiet)) this.deliver();
    this.foes.endTurn();
    this.mayhem.endTurn();
    if (this.phase !== 'play') return;
    this.runBelts();
    this.gadgets.endTurn();
    this.mayhem.startTurn();
    this.startTurn();
  }

  // Drinks also come by parachute. In Vs., with no enemies to drop any, that is the main way.
  parcelWait() {
    const [least, most] = (this.versus ? T.VERSUS.drops : T.DROPS).every;
    return least + Math.floor(this.random() * (most - least + 1));
  }
  // Every object destroyed and every heart lost brings the next one closer.
  hasten(n = 1) { if (this.fight && !this.versus) this.nextParcel = Math.max(0, this.nextParcel - n * this.merry); }
  get merry() { return this.terrain === 'tavern' ? T.MERRY : 1; }
  deliver() {
    const { warning, most } = this.versus ? { ...T.DROPS, ...T.VERSUS.drops } : T.DROPS;
    const p = this.parcel;
    // Vs. counts from one landing to the next; otherwise the count never stops.
    if (!this.versus || (!p && this.bottles.length < most)) this.nextParcel = Math.max(0, this.nextParcel - this.merry);
    if (p) {
      p.due = Math.max(0, p.due - 1);
      if (p.due || this.obstacleAt(p.x, p.y)) return;       // not into the middle of some spikes
      this.parcel = null;
      this.bottles.push({ id: this.nextId++, type: p.type, x: p.x, y: p.y, left: T.COIN_TURNS, dropped: true });
      this.emit('delivered', { drink: p.type, x: p.x, y: p.y });
      return;
    }
    if (this.bottles.length >= most || this.nextParcel > 0) return;
    const spot = this.fairSpot();
    if (!spot) return;
    // Something new to at least one of them, if there is anything.
    const about = this.brews.filter((id) => !this.bottles.some((b) => b.type === id));
    const news = about.filter((id) => this.living.some((p) => !(p.drinks[id] > 0)));
    const fresh = news.length ? news : about;
    this.parcel = { id: this.nextId++, type: fresh[Math.floor(this.random() * fresh.length)], x: spot[0], y: spot[1], due: warning };
    this.nextParcel = this.parcelWait();
    this.emit('parcel', { drink: this.parcel.type, x: this.parcel.x, y: this.parcel.y });
  }
  // An empty tile that everyone is about as far from, on foot if they can get there at all.
  fairSpot() {
    const walks = this.living.map(({ goblin: g }) => {
      const steps = new Map([[key(g.x, g.y), 0]]);
      const queue = [[g.x, g.y]];
      for (const [x, y] of queue) for (const [i, j] of DIRS) {
        const at = key(x + i, y + j);
        if (steps.has(at) || !this.canEnter(x + i, y + j)) continue;
        steps.set(at, steps.get(key(x, y)) + 1);
        queue.push([x + i, y + j]);
      }
      return (x, y) => steps.get(key(x, y)) ?? 50 + Math.abs(g.x - x) + Math.abs(g.y - y);
    });
    const spots = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (!this.isEmpty(x, y) || this.behindHut(x, y)) continue;
      const far = walks.map((f) => f(x, y));
      if (Math.min(...far) >= 2) spots.push({ at: [x, y], odds: Math.max(...far) - Math.min(...far) + (Math.max(...far) >= 50 ? 50 : 0) });
    }
    const best = Math.min(...spots.map((s) => s.odds));
    const fair = spots.filter((s) => s.odds <= best + 1);
    return fair[Math.floor(this.random() * fair.length)]?.at;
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
    this.step++;
    this.sent.clear();
    this.each((p) => {
      const g = this.goblin;
      p.done = false;
      Object.assign(g, { safe: false, held: g.snared, chilled: g.frosted, snared: false, frosted: false });
      if (!g.chilled) g.dazed = false;
      this.throws = g.chilled || g.sheep ? 0 : this.throwsPerTurn;
      this.moves = g.held ? 0 : this.movesPerTurn;
    });
    this.emit('turn', { turn: this.turn });
  }

  isEmpty(x, y) {
    if (!this.inBounds(x, y)) return false;
    if (this.living.some(({ goblin: g }) => (g.x === x && g.y === y) || (Math.round(g.fromX) === x && Math.round(g.fromY) === y))) return false;
    if ((this.parcel?.x === x && this.parcel.y === y) || this.gadgets.keeps(x, y)) return false;
    return !this.river.has(key(x, y)) && !this.trapAt(x, y) && !this.obstacleAt(x, y) && !this.targetAt(x, y) && !this.bombAt(x, y)
      && !this.foes.at(x, y) && ![...this.coins, ...this.bottles, ...this.chests].some((c) => c.x === x && c.y === y);
  }

  updateGoblin(dt) { this.each(() => this.moveGoblin(dt)); }
  moveGoblin(dt) {
    const g = this.goblin;
    if (g.mode === 'idle' || (g.t += dt) < g.duration) return;
    const was = g.mode;
    Object.assign(g, { mode: 'idle', fromX: g.x, fromY: g.y, t: 0 });
    this.emit('landed', { was });
    const trap = was !== 'bump' && !this.over && !this.me.down && this.trapAt(g.x, g.y);
    if (trap) this.spring(trap);
    if (was === 'fling') this.gadgets.tip(g);
  }
}

// The world has these for whoever is `me`.
for (const k of OWN) Object.defineProperty(World.prototype, k, { get() { return this.me[k]; }, set(v) { this.me[k] = v; } });
