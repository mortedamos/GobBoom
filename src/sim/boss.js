// A boss is one of the other goblins, on its own against you. It throws the same bombs you
// do, and like every enemy it shows where it will strike a turn before it does.
import * as T from '../data/tuning.js';
import { GOBLINS } from '../data/goblins.js';
import { BARRELS, BOSS, BOSSES, BOSS_HEALTH, BREW, COMMUNIONS, FILCH, FRENZY, HEX, MIRACLE, REACH, RUSH, SMITE, SHRUG } from '../data/bosses.js';
import { dist } from './world.js';

const { EXPLOSIVES } = T;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const key = (x, y) => `${x},${y}`;

export class BossMind {
  constructor(foes) {
    this.foes = foes;
    this.world = foes.world;
  }

  // Everyone who isn't already here on your side.
  others() { return Object.keys(BOSSES).filter((id) => !this.world.players.some((p) => p.who === id)); }

  // Who is next in Boss Rush: `size` at a time, until everyone has had a turn at that.
  line() {
    const others = this.others();
    if (!this.waiting?.length) { this.size = Math.min(RUSH.most, others.length, (this.size || 0) + 1); this.waiting = [...others]; }
    const all = [];
    while (all.length < this.size) {
      // Too few left to make up the number: someone comes back for more.
      const from = this.waiting.length ? this.waiting : others.filter((id) => !all.includes(id));
      all.push(from.splice(Math.floor(this.world.random() * from.length), 1)[0]);
    }
    return all;
  }

  // Whoever you haven't met this run, and never yourself.
  choose() {
    const w = this.world;
    if (!this.toCome?.length) this.toCome = this.others();
    const list = this.toCome.length > 1 ? this.toCome.filter((id) => id !== this.last) : this.toCome;
    this.last = list[Math.floor(w.random() * list.length)];
    this.toCome = this.toCome.filter((id) => id !== this.last);
    return this.last;
  }

  // crowd: how many of them there are.
  prepare(e, who, crowd = 1) {
    const { tough, trick } = BOSSES[who];
    const health = Math.max(2, Math.round(BOSS_HEALTH(this.world.round, tough) * RUSH.tough(crowd) * (1 + T.EXTRA.health * (this.world.crew.length - 1))));
    Object.assign(e, {
      who, health, most: health, plan: null, reload: 1, trick: trick.first,
      loot: 0,          // the Captain: gold taken from you
      blessed: who === 'stabscotch',
      sad: false,       // Spooncroft: hurt since his last throw
      frenzy: 0,
      drunk: 0,         // the Bishop: communions taken
      brews: {},        // Rahrah: turns left of each
    });
  }

  roll(chance) { return this.world.random() < chance; }
  pick(list) { return list[Math.floor(this.world.random() * list.length)]; }

  // ---- its turn ----
  think(e) {
    const b = BOSSES[e.who];
    e.reload--;
    e.trick--;
    if (e.frenzy) e.frenzy--;
    for (const id of Object.keys(e.brews)) if (--e.brews[id] <= 0) delete e.brews[id];
    const doom = this.foes.doom();
    if (doom.has(key(e.x, e.y)) && this.roll(Math.min(BOSS.dodgeMost, b.dodge + this.world.round * 0.03))) {
      const ways = this.steps(e, doom);
      if (ways.length) { this.foes.walk(e, this.pick(ways)); return; }
    }
    if (e.trick <= 0 && this[b.trick.does](e)) { e.trick = b.trick.every; return; }
    if (e.reload <= 0 && this.strike(e, b)) {
      const pace = b.pace - Number(this.world.round >= BOSS.hurry);
      e.reload = e.frenzy ? 1 : Math.max(2, pace);
      // Quickstep Cider: throws and still has time to move.
      if (e.brews.cider && e.state === 'toss') this.roam(e, b, this.foes.doom());
      return;
    }
    this.roam(e, b, doom);
  }

  steps(e, doom) { return DIRS.filter(([i, j]) => this.foes.canStep(e.x + i, e.y + j) && !doom.has(key(e.x + i, e.y + j))); }

  // Toward the distance it likes, or a little dance if it is there already.
  roam(e, b, doom) {
    const { foes } = this;
    const good = (x, y) => foes.distance(x, y) >= b.near && foes.distance(x, y) <= b.far;
    const ways = this.steps(e, doom);
    const gap = foes.distance(e.x, e.y);
    let step = null;
    if (gap > b.far) step = foes.stepToward(e, good);
    else if (gap < b.near) step = this.pick(ways.filter(([i, j]) => foes.distance(e.x + i, e.y + j) > gap));
    else if (this.roll(0.6)) step = this.pick(ways.filter(([i, j]) => good(e.x + i, e.y + j)));
    if (step && !doom.has(key(e.x + step[0], e.y + step[1]))) foes.walk(e, step); else foes.set(e, 'wait');
  }

  // ---- attacks ----
  strike(e, b) {
    const kit = { ...b.kit };
    while (Object.keys(kit).length) {
      const type = this.world.draw(kit);
      delete kit[type];
      const own = { rocket: 'broadside', smite: 'smite' }[type];
      if (own ? this[own](e) : this.toss(e, type)) return true;
    }
    return false;
  }

  windUp(e, plan, marks, turns = 1) {
    e.plan = plan;
    e.marks = marks;
    this.foes.face(e);
    this.foes.set(e, 'windup', turns);
    // Fair on its own, but not with everything else that is coming.
    if (!this.foes.escape()) { Object.assign(e, { plan: null, marks: [] }); this.foes.set(e, 'wait'); return false; }
    this.world.emit('windup', { enemy: e });
    return true;
  }

  // Where a throw would trouble the goblin most, always leaving it a way out.
  target(e, type) {
    const w = this.world;
    const g = w.goblin;
    const def = EXPLOSIVES[type];
    const R = def.range || T.THROW_RANGE;
    const spots = [];
    for (let y = e.y - R; y <= e.y + R; y++) for (let x = e.x - R; x <= e.x + R; x++) {
      if (dist(x - e.x, y - e.y) > R || w.someoneAt(x, y) || !w.clearThrow(x, y, e)) continue;
      const push = w.canLand(type, x, y) ? null : this.shove(e, type, x, y);
      if (!push && !w.canLand(type, x, y)) continue;
      const tiles = w.blast(type, x, y, null, e);
      // The one it knocks on counts too, if it will go off.
      if (push && (push.bomb.fuse !== null || tiles.some((t) => t.x === push.x && t.y === push.y))) tiles.push(...w.blastOf({ ...push.bomb, x: push.x, y: push.y }));
      const covers = (i, j) => tiles.some((t) => t.x === i && t.y === j);
      // The Professor doesn't mind being in the middle of it.
      if (covers(e.x, e.y) && (e.who !== 'plumbbob' || def.solid)) continue;
      const score = (covers(g.x, g.y) ? 4 : 0) + DIRS.filter(([i, j]) => covers(g.x + i, g.y + j)).length + w.random() * 0.9;
      if (score >= 1) spots.push({ x, y, score, push });
    }
    spots.sort((p, q) => q.score - p.score);
    return spots.slice(0, 12).find(({ x, y, push }) => {
      const mine = [{ type, x, y, fuse: 1, foe: e }];
      return push ? this.foes.leavesWayOut(push.bomb, push.x, push.y, mine, !def.power) : this.foes.escape(mine, !def.power);
    });
  }

  // A bomb worth knocking on: one that ends up nearer the goblin. Never into water or
  // onto a trap, and never one that is about to be set off by remote.
  shove(e, type, x, y) {
    const w = this.world;
    const push = w.nudgeOf(type, x, y, e);
    if (!push || push.sinks || w.trapAt(push.x, push.y) || this.foes.list.some((o) => o.bomb === push.bomb)) return null;
    return this.foes.distance(push.x, push.y) < this.foes.distance(x, y) ? push : null;
  }

  toss(e, type) {
    const w = this.world;
    const def = EXPLOSIVES[type];
    if (type === 'barrel' && w.bombs.filter((b) => b.foe === e && b.type === 'barrel').length >= BARRELS) return false;
    let count = 1 + Number(e.sad) + Number(!!e.brews.punch) + Number(e.plan === 'experiment');
    let thrown = 0;
    for (; count > 0; count--) {
      const spot = this.target(e, type);
      if (!spot) break;
      const bomb = {
        id: w.nextId++, type, x: spot.x, y: spot.y, state: 'flying', timer: T.FLIGHT_TIME, fromX: e.x, fromY: e.y, chain: null, foe: e,
        fuse: def.fuse && w.round >= BOSS.shortFuse ? 1 : def.fuse,
      };
      if (spot.push) w.nudge(bomb, spot.push);
      w.bombs.push(bomb);
      thrown++;
    }
    if (!thrown) return false;
    if (e.sad) { e.sad = false; w.emit('bossKnack', { enemy: e, kind: 'heartbreak' }); }
    this.foes.face(e);
    this.foes.set(e, 'toss');
    w.emit('bossThrow', { enemy: e, thrown });
    return true;
  }

  // The Captain's rockets go off all along the line, a turn after she takes aim.
  broadside(e) {
    const w = this.world;
    const dir = this.foes.lineUp(e.x, e.y, EXPLOSIVES.rocket.reach);
    if (!dir) return false;
    const tiles = w.blast('rocket', e.x, e.y, dir, e);
    if (!tiles.length) return false;
    e.dir = dir;
    return this.windUp(e, 'broadside', tiles.map(({ x, y }) => ({ x, y })));
  }

  // All 142 gods strike at once, and hardly any of them can aim.
  smite(e) {
    const w = this.world;
    const g = w.goblin;
    const marks = this.foes.pickTargets(2);
    const near = [];
    for (let j = -SMITE.spread; j <= SMITE.spread; j++) for (let i = -SMITE.spread; i <= SMITE.spread; i++) {
      const [x, y] = [g.x + i, g.y + j];
      if (Math.abs(i) + Math.abs(j) > 1 && w.inBounds(x, y) && (x !== e.x || y !== e.y)) near.push({ x, y });
    }
    while (marks.length < SMITE.bolts + w.round && near.length) marks.push(near.splice(Math.floor(w.random() * near.length), 1)[0]);
    return this.windUp(e, 'smite', marks);
  }

  // ---- tricks ----
  // The Captain has a hand in your pocket.
  pilfer(e) {
    const w = this.world;
    if (this.foes.distance(e.x, e.y) > REACH || !w.gold) return false;
    const amount = Math.min(w.gold, FILCH(w.round));
    w.gold -= amount;
    e.loot += amount;
    this.foes.face(e);
    this.foes.set(e, 'toss');
    w.emit('pilfer', { enemy: e, amount });
    return true;
  }

  // Any drink restores a heart.
  communion(e) {
    if (e.health >= e.most || e.drunk >= COMMUNIONS) return false;
    e.drunk++;
    this.heal(e, 1);
    this.foes.set(e, 'toss');
    this.world.emit('bossKnack', { enemy: e, kind: 'communion' });
    return true;
  }
  heal(e, n) { e.health = Math.min(e.most, e.health + n); }

  // Laurel is off over everyone's heads when you get close.
  flit(e) {
    if (this.foes.distance(e.x, e.y) > 2) return false;
    const doom = this.foes.doom();
    const spot = this.foes.randomSpot((x, y) => this.foes.gap(x, y) >= 4 && dist(x - e.x, y - e.y) <= 7 && !doom.has(key(x, y)));
    if (!spot) return false;
    this.foes.set(e, 'move');
    Object.assign(e, { fromX: e.x, fromY: e.y, x: spot[0], y: spot[1], flit: true });
    e.dir = [Math.sign(e.x - e.fromX) || 1, 0];
    this.world.emit('flit', { enemy: e });
    return true;
  }

  // Pilcrow presses the button on whichever barrel is nearest your feet.
  remote(e) {
    const w = this.world;
    const g = w.goblin;
    const useful = w.bombs.filter((b) => {
      if (b.foe !== e || b.type !== 'barrel' || b.state !== 'armed') return false;
      const tiles = w.blast(b.type, b.x, b.y, null, e);
      const has = (x, y) => tiles.some((t) => t.x === x && t.y === y);
      return has(g.x, g.y) && !has(e.x, e.y) && this.foes.escape([{ ...b, fuse: 1 }]);
    });
    if (!useful.length) return false;
    e.bomb = this.pick(useful);
    return this.windUp(e, 'remote', w.blast(e.bomb.type, e.bomb.x, e.bomb.y, null, e).map(({ x, y }) => ({ x, y })));
  }

  // Two flasks at once. For science.
  experiment(e) {
    e.plan = 'experiment';
    const done = this.toss(e, 'fire') || this.toss(e, 'gob');
    e.plan = null;
    if (done) this.world.emit('bossKnack', { enemy: e, kind: 'experiment' });
    return done;
  }

  // While it lasts he never stops throwing.
  ballad(e) {
    e.frenzy = FRENZY + 1;
    e.reload = 0;
    this.foes.set(e, 'toss');
    this.world.emit('bossKnack', { enemy: e, kind: 'ballad' });
    return true;
  }

  guzzle(e) {
    const kinds = BREW.kinds.filter((id) => !e.brews[id]);
    if (!kinds.length || Object.keys(e.brews).length >= BREW.most) return false;
    const drink = this.pick(kinds);
    e.brews[drink] = BREW.turns;
    if (drink === 'mead') this.heal(e, 1);
    this.foes.set(e, 'toss');
    this.world.emit('bossKnack', { enemy: e, kind: 'guzzle', drink });
    return true;
  }

  // Get off that tile, or spend a while as a sheep.
  hex(e) {
    const g = this.world.goblin;
    if (g.sheep || dist(g.x - e.x, g.y - e.y) > HEX.range) return false;
    return this.windUp(e, 'hex', [{ x: g.x, y: g.y }]);
  }

  // ---- when the warning is over ----
  attack(e) {
    const w = this.world;
    const { plan, marks, bomb } = e;
    e.plan = e.bomb = null;
    e.marks = [];
    this.foes.set(e, 'toss');
    if (plan === 'broadside') w.detonate({ id: w.nextId++, type: 'rocket', x: e.x, y: e.y, dir: e.dir, chain: null, foe: e });
    else if (plan === 'remote') {
      const there = w.bombs.includes(bomb) && bomb.state === 'armed';
      w.emit('bossKnack', { enemy: e, kind: there ? 'remote' : 'dud' });
      if (there) w.detonate(bomb);
    } else if (plan === 'smite') {
      w.emit('smite', { enemy: e, tiles: marks });
      w.smack(marks, 1, e, 1);
      w.spark(marks, T.CHAIN_DELAY);
    } else if (plan === 'hex') {
      if (this.roll(HEX.backfire)) {
        w.emit('hex', { enemy: e, at: marks[0], kind: 'backfire' });
        this.foes.polymorph(e, { turns: HEX.clucks, backfire: 1 });
      } else {
        const hit = w.struck(marks).filter((p) => !p.goblin.safe);
        for (const p of hit) p.goblin.sheep = HEX.turns;
        w.as(hit[0] || w.me, () => w.emit('hex', { enemy: e, at: marks[0], kind: hit.length ? 'hit' : 'miss' }));
      }
    }
  }

  // ---- what its bombs leave behind ----
  after(bomb, tiles) {
    const w = this.world;
    const { who } = bomb.foe;
    const { knack } = GOBLINS[who];
    const dazzled = EXPLOSIVES[bomb.type].dazzle ? w.struck(tiles) : [];
    if (knack.glitter && EXPLOSIVES[bomb.type].power && !dazzled.length) dazzled.push(...w.struck(w.sprinkle(bomb, tiles)).filter(() => this.roll(knack.glitter)));
    for (const p of dazzled) {
      const g = p.goblin;
      if (w.phase === 'play' && !g.frosted && !g.chilled) { g.frosted = g.dazed = true; w.as(p, () => w.emit('goblinDazed')); }
    }
  }

  // ---- being hit ----
  // True if it takes no harm at all.
  shrugs(e, fire) { return e.who === 'plumbbob' && (fire || this.roll(SHRUG)); }

  // Called with its health already down. Returns whether something has saved it.
  saved(e) {
    if (e.health > 0) { if (e.who === 'spooncroft') e.sad = true; return false; }
    if (!e.blessed) return false;
    e.blessed = false;
    e.health = MIRACLE;
    this.world.emit('bossKnack', { enemy: e, kind: 'miracle' });
    return true;
  }

  // Beaten: everything the Captain took comes back double, and Rahrah drops what she hadn't drunk.
  spoils(e, x, y, chain) {
    const w = this.world;
    if (e.loot) w.dropCoins(x, y, e.loot * 2, chain);
    for (let n = e.who === 'rahrah' ? 2 : 1; n > 0; n--) {
      w.bottles.push({ id: w.nextId++, type: w.someDrink(), x, y, left: T.COIN_TURNS });
      w.emit('bottle', { x, y });
    }
  }
}
