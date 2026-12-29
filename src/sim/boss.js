// A boss is one of the other goblins, or a monster. Goblins throw the same bombs you do.
// Like every enemy they all show where they will strike a turn before they do.
import * as T from '../data/tuning.js';
import { BARRELS, BOSS, BOSSES, BOSS_HEALTH, BOSS_LIFE, BREATH, BREW, COMMUNIONS, FILCH, FRENZY, GROVE, HERDING, HEX, HOARD, HURL, LASH, MIRACLE, POSE, PUFFCAPS, REACH, ROLL, RUSH, SHELLS, SMITE, SHRUG, WEAK, knackOf } from '../data/bosses.js';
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

  // Who is next in Boss Rush. Nobody comes back until everyone has had a turn.
  line() {
    const others = this.others();
    this.size = Math.min(others.length, RUSH.size(this.world.round));
    const all = [];
    while (all.length < this.size) {
      if (!this.waiting?.length) this.waiting = others.filter((id) => !all.includes(id));
      all.push(this.waiting.splice(Math.floor(this.world.random() * this.waiting.length), 1)[0]);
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
    const { tough, trick, wide, health: times = 1 } = BOSSES[who];
    const health = Math.round(Math.max(2, Math.round(BOSS_HEALTH(this.world.round, tough) * RUSH.tough(crowd) * (1 + T.EXTRA.health * (this.world.crew.length - 1)))) * times);
    const life = Math.max(2, Math.round(health * BOSS_LIFE));
    Object.assign(e, {
      ...(wide && { wide }),
      who, health: life, most: life, plan: null, reload: 1, trick: trick?.first ?? Infinity,
      loot: 0,          // the Captain: gold taken from you
      blessed: who === 'stabscotch',
      sad: false,       // Spooncroft: hurt since his last throw
      frenzy: 0,
      drunk: 0,         // the Bishop: communions taken
      brews: {},        // Rahrah: turns left of each
      full: 1,          // turns until it can grab another explosive
      belly: null,      // Giltmaw: the lit bomb it has swallowed
      posing: 0,        // Giltmaw: turns left as a treasure chest
      decoys: [],       // and the chests that aren't there
      aloft: false,     // the Dragon: out of reach
      sap: 0,           // the Oak: turns spent beside a tree
    });
  }

  roll(chance) { return this.world.random() < chance; }
  pick(list) { return list[Math.floor(this.world.random() * list.length)]; }

  // ---- its turn ----
  think(e) {
    const w = this.world;
    const b = BOSSES[e.who];
    e.reload--;
    e.trick--;
    if (e.frenzy) e.frenzy--;
    for (const id of Object.keys(e.brews)) if (--e.brews[id] <= 0) delete e.brews[id];
    e.full--;
    // Stunned with a bomb inside it: that is still coming, but not without a warning.
    if (e.belly) { this.windUp(e, 'gulp', w.blastOf(Object.assign(e.belly, { x: e.x, y: e.y })).map(({ x, y }) => ({ x, y }))); return; }
    if (e.posing) { this.lurk(e); return; }
    if (e.who === 'oak') this.drinkSap(e);
    if (b.grab && e.full <= 0 && this.grab(e, b.grab)) { e.full = b.grab.rest; return; }
    const doom = this.foes.doom();
    // The Dragon would rather be somewhere else.
    if (e.who === 'dragon' && e.trick <= 2 && this.foes.cells(e).some((c) => doom.has(key(...c))) && this.soar(e)) { e.trick = b.trick.every; return; }
    if (b.dodge && doom.has(key(e.x, e.y)) && this.roll(Math.min(BOSS.dodgeMost, b.dodge + this.world.round * 0.03))) {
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

  steps(e, doom) { return DIRS.filter(([i, j]) => this.foes.canStep(e.x + i, e.y + j, e) && this.safe(e, e.x + i, e.y + j, doom)); }
  safe(e, x, y, doom) { return !this.foes.cells(e, x, y).some((c) => doom.has(key(...c))); }

  // Toward the distance it likes, or a little dance if it is there already.
  roam(e, b, doom) {
    const { foes } = this;
    const good = (x, y) => foes.distance(x, y, e) >= b.near && foes.distance(x, y, e) <= b.far;
    const ways = this.steps(e, doom);
    const gap = foes.distance(e.x, e.y, e);
    let step = null;
    if (b.seek && e.reload <= 0) step = foes.stepToward(e, b.seek === 'line' ? (x, y) => foes.facing(e, x, y, LASH.range) : (x, y) => foes.beside(x, y));
    if (step) { /* on its way */ } else if (gap > b.far) step = foes.stepToward(e, good);
    else if (gap < b.near) step = this.pick(ways.filter(([i, j]) => foes.distance(e.x + i, e.y + j, e) > gap));
    else if (this.roll(0.6)) step = this.pick(ways.filter(([i, j]) => good(e.x + i, e.y + j)));
    if (step && this.safe(e, e.x + step[0], e.y + step[1], doom)) foes.walk(e, step); else foes.set(e, 'wait');
  }

  // ---- attacks ----
  strike(e, b) {
    const kit = { ...b.kit };
    while (Object.keys(kit).length) {
      const type = this.world.draw(kit);
      delete kit[type];
      const own = { rocket: 'broadside', shell: 'bombard', roll: 'rollOut' }[type] || (EXPLOSIVES[type] ? null : type);
      if (own ? this[own](e) : this.toss(e, type)) return true;
    }
    return false;
  }

  windUp(e, plan, marks, turns = 1) {
    e.plan = plan;
    e.marks = marks;
    this.foes.face(e);
    // Fair on its own, but not with everything else that is coming. One with a longer warning
    // has to leave a way out in its last turn alone, for anybody who didn't move in the first.
    this.foes.set(e, 'windup', 1);
    if (!this.foes.escape()) { Object.assign(e, { plan: null, marks: [] }); this.foes.set(e, 'wait'); return false; }
    this.foes.set(e, 'windup', turns + this.world.extra('warning'));
    this.world.emit('windup', { enemy: e });
    return true;
  }

  // Where a throw would trouble the goblin most, always leaving it a way out.
  target(e, type) {
    const w = this.world;
    const g = w.goblin;
    const def = EXPLOSIVES[type];
    const R = w.rangeOf(type, knackOf(e.who));
    const spots = [];
    for (let y = e.y - R; y <= e.y + R; y++) for (let x = e.x - R; x <= e.x + R; x++) {
      if (dist(x - e.x, y - e.y) > R || w.someoneAt(x, y) || !w.clearThrow(x, y, e)) continue;
      const push = w.canLand(type, x, y) ? null : this.shove(e, type, x, y);
      if (!push && !w.canLand(type, x, y)) continue;
      const tiles = w.blast(type, x, y, null, e);
      // The one it knocks on counts too, if it will go off.
      if (push && (push.bomb.fuse !== null || tiles.some((t) => t.x === push.x && t.y === push.y))) tiles.push(...w.blastOf({ ...push.bomb, x: push.x, y: push.y }));
      // And any puffcaps it would set off.
      for (const b of w.bombs) if (b.type === 'shroom' && tiles.some((t) => t.x === b.x && t.y === b.y)) tiles.push(...w.blastOf(b));
      const covers = (i, j) => tiles.some((t) => t.x === i && t.y === j);
      // The Professor doesn't mind being in the middle of it.
      if (covers(e.x, e.y) && (e.who !== 'plumbbob' || def.solid)) continue;
      const score = (covers(g.x, g.y) ? 4 : 0) + DIRS.filter(([i, j]) => covers(g.x + i, g.y + j)).length + w.random() * 0.9 + (push && e.who === 'pilcrow' ? HERDING : 0);
      if (score >= 1) spots.push({ x, y, score, push });
    }
    spots.sort((p, q) => q.score - p.score);
    return spots.slice(0, 12).find(({ x, y, push }) => {
      const mine = [{ type, x, y, fuse: 1, foe: e }];
      return push ? this.foes.leavesWayOut(push.bomb, push.x, push.y, mine, !def.power) : this.foes.escape(mine, !def.power);
    });
  }

  // A bomb worth knocking on: one that ends up nearer the goblin. Never into water or
  // onto a trap.
  shove(e, type, x, y) {
    const w = this.world;
    const push = w.nudgeOf(type, x, y, e);
    if (!push || push.sinks || w.trapAt(push.x, push.y)) return null;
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
        fuse: def.fuse && w.round >= BOSS.shortFuse ? 1 + w.extra('fuse') : w.fuseOf(type),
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

  // Pilcrow sets a trap near you, never where it would close your way out.
  snare(e) {
    const w = this.world;
    const spot = w.traps.length < T.MAX_TRAPS && this.foes.trapSpot();
    if (!spot) return false;
    const trap = { id: w.nextId++, type: this.pick(['snare', 'jaws']), x: spot[0], y: spot[1], fromX: e.x, fromY: e.y };
    w.traps.push(trap);
    if (!this.foes.escape()) { w.traps.pop(); return false; }
    this.foes.face(e);
    this.foes.set(e, 'toss');
    w.emit('trapThrown', { enemy: e, trap });
    w.emit('bossKnack', { enemy: e, kind: 'snare' });
    return true;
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

  // ---- monsters ----
  // The Ogre throws back whatever lands near it. Giltmaw can't tell a bomb from a snack: it
  // spits out what isn't lit, and swallows what is.
  grab(e, { near }) {
    const w = this.world;
    const bombs = w.bombs.filter((b) => b.state === 'armed' && b.foe !== e && !b.dir && dist(b.x - e.x, b.y - e.y) <= near + 0.5);
    for (const bomb of bombs.sort((a, b) => (b.fuse !== null) - (a.fuse !== null))) {
      if (e.who === 'giltmaw' && bomb.fuse !== null ? this.gobble(e, bomb) : this.hurl(e, bomb)) return true;
    }
    return false;
  }
  gobble(e, bomb) {
    const w = this.world;
    const from = { x: bomb.x, y: bomb.y };
    w.bombs = w.bombs.filter((b) => b !== bomb);
    e.belly = Object.assign(bomb, { x: e.x, y: e.y });
    if (!this.windUp(e, 'gulp', w.blastOf(bomb).map(({ x, y }) => ({ x, y })))) {
      e.belly = null;
      w.bombs.push(Object.assign(bomb, from));
      return false;
    }
    w.emit('bossKnack', { enemy: e, kind: 'gulp', from });
    return true;
  }
  burst(e) {
    const w = this.world;
    const bomb = Object.assign(e.belly, { x: e.x, y: e.y, chain: null });
    this.foes.set(e, 'toss');
    w.emit('bossKnack', { enemy: e, kind: 'burst' });
    w.detonate(bomb);
    e.belly = null;
  }
  // Lit if it wasn't already, and at your feet.
  hurl(e, bomb) {
    const w = this.world;
    const g = w.goblin;
    const was = { x: bomb.x, y: bomb.y, fuse: bomb.fuse, foe: bomb.foe, own: bomb.own, by: bomb.by };
    Object.assign(bomb, { fuse: bomb.fuse ?? 2 + w.extra('fuse'), foe: e, own: false, by: undefined });
    const spots = [];
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const [x, y] = [g.x + i, g.y + j];
      if (dist(x - e.x, y - e.y) > HURL || !w.canLand(bomb.type, x, y) || !w.clearThrow(x, y, e)) continue;
      const tiles = w.blast(bomb.type, x, y, null, e);
      const covers = (a, b) => tiles.some((t) => t.x === a && t.y === b);
      if (!covers(e.x, e.y) && covers(g.x, g.y)) spots.push([x, y]);
    }
    while (spots.length) {
      const [x, y] = spots.splice(Math.floor(w.random() * spots.length), 1)[0];
      if (!this.foes.leavesWayOut(bomb, x, y)) continue;
      Object.assign(bomb, { fromX: e.x, fromY: e.y, x, y, state: 'flying', timer: T.FLIGHT_TIME, rolls: 0 });
      this.foes.face(e);
      this.foes.set(e, 'toss');
      w.emit('bossKnack', { enemy: e, kind: 'hurl' });
      return true;
    }
    Object.assign(bomb, was);
    return false;
  }

  // A swipe at whoever is right beside it: a club, a branch or a mouthful of teeth.
  club(e) {
    const dir = this.foes.beside(e.x, e.y);
    if (!dir) return false;
    e.dir = dir;
    return this.windUp(e, 'club', this.foes.swing(e));
  }
  lash(e) {
    const dir = this.foes.lineUp(e.x, e.y, LASH.range);
    if (!dir) return false;
    e.dir = dir;
    return this.windUp(e, 'lash', this.foes.ray(e, LASH.range));
  }

  // Off it goes in a puff, and there are suddenly some treasure chests about.
  pose(e) {
    const w = this.world;
    const spot = () => this.foes.randomSpot((x, y) => this.foes.gap(x, y) >= 3 && this.foes.gap(x, y) <= 7 && !e.decoys.some((d) => d.x === x && d.y === y));
    const at = spot();
    if (!at) return false;
    const from = { x: e.x, y: e.y };
    [e.x, e.y] = at;
    e.decoys = [{ id: w.nextId++, x: at[0], y: at[1] }];
    for (let n = POSE.decoys; n > 0; n--) { const s = spot(); if (s) e.decoys.push({ id: w.nextId++, x: s[0], y: s[1] }); }
    e.decoys.shift();
    e.posing = POSE.turns;
    this.foes.set(e, 'wait');
    w.emit('bossKnack', { enemy: e, kind: 'pose', from });
    return true;
  }
  // It mends while nobody finds it, and bites whoever does.
  lurk(e) {
    const w = this.world;
    this.foes.set(e, 'wait');
    for (const d of [...e.decoys]) if (this.foes.gap(d.x, d.y) <= 1) this.unmask(d.x, d.y);
    if (this.foes.distance(e.x, e.y) <= 1) { this.reveal(e, 'sprung'); e.reload = 0; this.club(e); return; }
    if (--e.posing <= 0) { e.posing = 1; this.reveal(e, 'bored'); return; }
    if (e.posing % 2 === 0 && e.health < e.most) { this.heal(e, 1); w.emit('bossKnack', { enemy: e, kind: 'mend' }); }
  }
  reveal(e, how) {
    if (!e.posing) return;
    e.posing = 0;
    for (const d of [...e.decoys]) this.unmask(d.x, d.y);
    this.world.emit('bossKnack', { enemy: e, kind: 'reveal', how });
  }
  // A chest that was never there.
  unmask(x, y) {
    for (const e of this.foes.list) {
      if (!e.decoys?.some((d) => d.x === x && d.y === y)) continue;
      e.decoys = e.decoys.filter((d) => d.x !== x || d.y !== y);
      this.world.emit('decoy', { x, y });
    }
  }

  // Fire as wide as the Dragon, fanning out further off: on both sides, or on the one you aren't on.
  breath(e) {
    const w = this.world;
    const dir = this.foes.facing(e, e.x, e.y, BREATH.range);
    if (!dir) return false;
    e.dir = dir;
    const side = [Math.abs(dir[1]), Math.abs(dir[0])];
    // The two tiles it breathes from, and the flames from each.
    const mouths = [0, 1].map((n) => ({ x: e.x + (dir[0] > 0 ? 1 : 0) + side[0] * n, y: e.y + (dir[1] > 0 ? 1 : 0) + side[1] * n }));
    const lines = mouths.map((m) => this.foes.ray({ ...m, dir }, BREATH.range));
    const fan = (n) => lines[n].slice(BREATH.wide - 1).map(({ x, y }) => ({ x: x + side[0] * (n ? 1 : -1), y: y + side[1] * (n ? 1 : -1) }))
      .filter((t) => w.inBounds(t.x, t.y) && !w.obstacleAt(t.x, t.y));
    const beam = lines.flat();
    const best = [[...beam, ...fan(0), ...fan(1)], [...beam, ...fan(0)], [...beam, ...fan(1)]].find((tiles) => this.foes.fair(tiles));
    return this.windUp(e, 'breath', best || beam, BREATH.warning);
  }
  // Up out of reach, and down on top of you.
  soar(e) {
    const w = this.world;
    const g = w.goblin;
    const spots = [];
    const free = ([i, j]) => this.foes.fills(e, i, j) || w.isEmpty(i, j);
    for (let y = g.y - 2; y <= g.y + 1; y++) for (let x = g.x - 2; x <= g.x + 1; x++) {
      if (this.foes.distance(x, y, e) !== 1 || (x === e.x && y === e.y)) continue;
      if (this.foes.cells(e, x, y).every(free) && this.foes.fair(this.around(e, x, y))) spots.push([x, y]);
    }
    if (!spots.length) return false;
    const was = { x: e.x, y: e.y };
    [e.x, e.y] = this.pick(spots);
    e.aloft = true;
    e.tookOff = was;
    if (this.windUp(e, 'soar', this.around(e))) return true;
    Object.assign(e, was, { aloft: false, fromX: was.x, fromY: was.y });
    return false;
  }

  // Every tile it fills, and those all round it.
  around(e, x = e.x, y = e.y) {
    const all = new Map(this.foes.cells(e, x, y).flatMap(([i, j]) => this.foes.square({ x: i, y: j })).map((t) => [key(t.x, t.y), t]));
    return [...all.values()];
  }

  // Puffcaps burst by themselves in time, or as soon as anything sets them off.
  sow(e) {
    const w = this.world;
    let grown = 0;
    for (let n = 0; n < 8 && grown < PUFFCAPS.sow; n++) {
      if (w.bombs.filter((b) => b.type === 'shroom').length >= PUFFCAPS.most) break;
      const spot = this.foes.randomSpot((x, y) => this.foes.distance(x, y) >= 1 && this.foes.distance(x, y) <= 3 && dist(x - e.x, y - e.y) > 1);
      if (!spot) break;
      const bomb = { id: w.nextId++, type: 'shroom', x: spot[0], y: spot[1], state: 'armed', timer: Infinity, fuse: w.fuseOf('shroom'), chain: null, foe: e };
      // Even if every one of them went off at once.
      if (!this.foes.escape([bomb, ...w.bombs.filter((b) => b.type === 'shroom')].map((b) => ({ ...b, fuse: 1 })))) continue;
      w.bombs.push(bomb);
      w.emit('sown', { enemy: e, x: bomb.x, y: bomb.y });
      grown++;
    }
    if (!grown) return false;
    this.foes.face(e);
    this.foes.set(e, 'toss');
    w.emit('bossKnack', { enemy: e, kind: 'sow' });
    return true;
  }

  plus(x, y) { return this.world.blast('shell', x, y, null).map((t) => ({ x: t.x, y: t.y })); }
  // Where a shell or a boulder could come down and catch you at the edge of it.
  near() {
    const w = this.world;
    const g = w.goblin;
    return DIRS.map(([i, j]) => [g.x + i, g.y + j]).filter(([x, y]) => w.inBounds(x, y) && !w.obstacleAt(x, y));
  }
  bombard(e) {
    const w = this.world;
    const clear = ([x, y]) => !this.plus(x, y).some((t) => t.x === e.x && t.y === e.y);
    const near = this.near().filter(clear);
    if (!near.length || this.foes.distance(e.x, e.y) < 2) return false;
    const aims = [this.pick(near)];
    for (let n = 0; n < 12 && aims.length < SHELLS; n++) {
      const [x, y] = [w.goblin.x + Math.floor(w.random() * 7) - 3, w.goblin.y + Math.floor(w.random() * 7) - 3];
      if (!w.inBounds(x, y) || w.obstacleAt(x, y) || !clear([x, y]) || aims.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) < 2)) continue;
      if (this.foes.fair([...aims, [x, y]].flatMap((c) => this.plus(...c)))) aims.push([x, y]);
    }
    e.aims = aims;
    return this.windUp(e, 'shell', aims.flatMap((c) => this.plus(...c)));
  }
  // The whole gun comes at you, until something stops it.
  rollOut(e) {
    const dir = this.foes.lineUp(e.x, e.y, ROLL, true);
    if (!dir) return false;
    e.dir = dir;
    return this.windUp(e, 'roll', this.foes.lane(e));
  }
  boulder(e) {
    if (this.foes.distance(e.x, e.y) < 2 || this.foes.distance(e.x, e.y) > HURL) return false;
    const near = this.near().filter(([x, y]) => !this.plus(x, y).some((t) => t.x === e.x && t.y === e.y));
    if (!near.length) return false;
    e.aims = [this.pick(near)];
    return this.windUp(e, 'boulder', this.plus(...e.aims[0]));
  }

  roots(e) {
    if (this.foes.distance(e.x, e.y) > 6) return false;
    return this.windUp(e, 'roots', this.foes.pickTargets(4));
  }
  grow(e) {
    const w = this.world;
    const mine = [...w.obstacles.values()].filter((o) => o.grown).length;
    const made = [];
    for (let n = 0; n < 6 && made.length < GROVE.grow && mine + made.length < GROVE.most; n++) {
      const spot = this.foes.randomSpot((x, y) => this.foes.gap(x, y) >= 2 && dist(x - e.x, y - e.y) <= 3);
      if (!spot) break;
      w.place('obstacle', 'tree', ...spot);
      const tree = w.obstacleAt(...spot);
      tree.grown = true;
      if (!this.foes.escape()) { w.obstacles.delete(key(...spot)); continue; }
      made.push(tree);
      w.emit('regrow', { x: spot[0], y: spot[1] });
    }
    if (!made.length) return false;
    this.foes.set(e, 'toss');
    w.emit('bossKnack', { enemy: e, kind: 'grow' });
    return true;
  }
  // The trees it can drink from: only those it grew itself.
  sapTrees(e) { return [...this.world.obstacles.values()].filter((o) => o.grown && Math.max(Math.abs(o.x - e.x), Math.abs(o.y - e.y)) <= GROVE.reach); }
  drinkSap(e) {
    const trees = this.sapTrees(e);
    if (!trees.length || e.health >= e.most) { e.sap = 0; return; }
    e.sap++;
    const from = trees.map(({ x, y }) => ({ x, y }));
    if (e.sap < GROVE.sap) { this.world.emit('bossKnack', { enemy: e, kind: 'sap', sips: e.sap, from }); return; }
    e.sap = 0;
    this.heal(e, 1);
    this.world.emit('bossKnack', { enemy: e, kind: 'mend', from });
  }

  // How much more a hit hurts just now.
  weak(e, steady) {
    if (e.belly) return WEAK.belly;
    if (e.posing) return WEAK.posing;
    if (e.who === 'bombard' && e.state === 'stunned') return WEAK.crashed;
    if (e.who === 'oak' && steady) return WEAK.burning;
    return 1;
  }

  // ---- when the warning is over ----
  attack(e) {
    const w = this.world;
    const { plan, marks } = e;
    e.plan = null;
    e.marks = [];
    this.foes.set(e, 'toss');
    if (plan === 'broadside') w.detonate({ id: w.nextId++, type: 'rocket', x: e.x, y: e.y, dir: e.dir, chain: null, foe: e });
    else if (plan === 'gulp') this.burst(e);
    else if (plan === 'club' || plan === 'lash') {
      w.emit(plan === 'club' ? 'punch' : 'lash', { enemy: e, tiles: marks });
      const caught = plan === 'lash' ? w.struck(marks).filter((p) => !p.goblin.safe) : [];
      w.smack(marks, plan === 'club' ? 2 : 1, e, plan === 'club' ? T.FLING_TILES + 1 : 1);
      for (const p of caught) w.as(p, () => {
        const amount = Math.min(w.gold, LASH.gold);
        if (!amount) return;
        w.gold -= amount;
        e.loot += amount;
        w.emit('pilfer', { enemy: e, amount });
      });
      w.spark(marks);
    } else if (plan === 'breath') {
      w.emit('breath', { enemy: e, tiles: marks });
      w.smack(marks, 1, e, 1);
      for (const t of marks) {
        const o = w.obstacleAt(t.x, t.y);
        if (o?.type === 'spikes') w.melt(o);
        w.strike(t.x, t.y, 1, null);
        if (!this.roll(BREATH.burns)) continue;
        // Never all round someone it has just knocked over.
        const { fires } = w;
        w.fires = fires.map((f) => ({ ...f }));
        w.light(t.x, t.y, BREATH.turns);
        if (!this.foes.escape()) w.fires = fires;
      }
      w.spark(marks, T.CHAIN_DELAY);
      w.soak(null);
    } else if (plan === 'soar') {
      e.aloft = false;
      w.emit('landing', { enemy: e, tiles: marks });
      w.smack(marks, 1, e, T.FLING_TILES);
      w.spark(marks, T.CHAIN_DELAY);
    } else if (plan === 'shell' || plan === 'boulder') {
      w.emit('volley', { enemy: e, kind: plan, aims: e.aims });
      // They land whatever happens to whoever sent them. One after another, not all at once.
      e.aims.forEach(([x, y], i) => w.shots.push({ id: w.nextId++, kind: plan, x, y, foe: e, t: T.SHOT_TIME + i * 0.1 }));
    } else if (plan === 'roll') {
      this.foes.set(e, 'charge');
      e.t = T.CHARGE_STEP;
      w.emit('charge', { enemy: e });
      this.foes.charge(e);
    } else if (plan === 'roots') {
      w.emit('roots', { enemy: e, tiles: marks });
      w.smack(marks, 1, e, 1);
      w.spark(marks, T.CHAIN_DELAY);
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
    const knack = knackOf(who);
    const dazzled = EXPLOSIVES[bomb.type].dazzle ? w.struck(tiles) : [];
    if (knack.glitter && EXPLOSIVES[bomb.type].power && !dazzled.length) dazzled.push(...w.struck(w.sprinkle(bomb, tiles)).filter(() => this.roll(knack.glitter)));
    for (const p of dazzled) {
      const g = p.goblin;
      if (w.phase === 'play' && !g.frosted && !g.chilled) { g.frosted = g.dazed = true; w.as(p, () => w.emit('goblinDazed')); }
    }
  }

  // ---- being hit ----
  // True if it takes no harm at all.
  shrugs(e, fire, source, chain) {
    if (e.who === 'dragon') return fire;
    // Its own mushrooms do it no harm, unless you set them off or knock them over there.
    if (e.who === 'mycomancer') return source?.type === 'shroom' && !chain?.by && !source.pusher;
    return e.who === 'plumbbob' && (fire || this.roll(SHRUG));
  }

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
    for (const d of [...e.decoys]) this.unmask(d.x, d.y);
    if (e.loot) w.dropCoins(x, y, e.loot * 2, chain);
    if (e.who === 'giltmaw') w.dropCoins(x, y, HOARD, chain);
    if (e.belly && EXPLOSIVES[e.belly.type].native && !e.belly.stray) w.regrow('keg', 'keg', x, y, T.KEG_REGROW);
    for (let n = e.who === 'rahrah' ? 2 : 1; n > 0; n--) {
      w.bottles.push({ id: w.nextId++, type: w.someDrink(), x, y, left: T.COIN_TURNS });
      w.emit('bottle', { x, y });
    }
  }
}
