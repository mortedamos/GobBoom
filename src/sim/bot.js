// Computer players. A bot only looks at a world and says what it would do, in the same words
// as a person's computer does: nothing here changes a shared world, so every copy still stays
// alike. That also means it may use its own luck.
import { SKILLS } from '../data/bots.js';
import { ENEMIES, EXPLOSIVES, THROWABLE } from '../data/tuning.js';
import { approach, script, walks } from './puzzle.js';
import { DIRS } from './world.js';

const key = (x, y) => `${x},${y}`;
const STAY = [null, ...DIRS];
const AHEAD = 8;             // turns; more than the longest fuse
const cast = (type) => (type === 'power' ? 'fireball' : type);      // the only spell that blows up
const near = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// ---- what is about to hurt ----
// For each turn from now, 1 being this one: key -> hearts it would cost to be there when it ends.
// more: bombs that aren't there yet.
export function hazards(w, p, more = [], ahead = AHEAD) {
  const turns = Array.from({ length: AHEAD + 1 }, () => new Map());
  const add = (t, x, y, cost) => { if (t <= ahead) { const m = turns[Math.max(1, t)]; m.set(key(x, y), (m.get(key(x, y)) || 0) + cost); } };
  const all = [...w.gadgets.expected(), ...w.falling, ...more].map((b) => ({ b, at: b.fuse ?? Infinity, tiles: w.gadgets.cover(b.type, b.x, b.y, b.dir, b.foe, b.by || w.lead) }));
  // Soonest first: anything caught in a blast goes off with it.
  const left = new Set(all);
  while (left.size) {
    const next = [...left].reduce((a, b) => (b.at < a.at ? b : a));
    left.delete(next);
    if (next.at === Infinity) break;
    const { b, at, tiles } = next;
    for (const o of left) if (o.at > at && o.b.state !== 'falling' && tiles.some((t) => t.x === o.b.x && t.y === o.b.y)) o.at = at;
    const mine = b.by === p;
    if ((mine && p.drinks.stout > 0) || (b.by && !mine && !w.friendly) || !EXPLOSIVES[b.type].power) continue;
    for (const t of tiles) add(at, t.x, t.y, 1);
    // No telling where a chicken will be by then.
    if (b.type === 'chicken') for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) add(at, b.x + i, b.y + j, 0.3);
    const { burns } = EXPLOSIVES[b.type];
    if (burns) for (let n = 1; n <= burns; n++) for (const t of tiles) add(at + n, t.x, t.y, 1);
  }
  for (const { enemy: e, tiles, now } of w.foes.threats()) for (const t of tiles) add(now ? 1 : e.turns, t.x, t.y, ENEMIES[e.type].cost || 1);
  for (const f of w.fires) for (let n = 1; n <= f.left; n++) add(n, f.x, f.y, 1);
  return turns;
}

// The cheapest way through all that, ending up where `want` is lowest. Returns what each of the
// five moves would cost, and how many hearts of it there is no avoiding.
function routes(w, p, danger, want, shut = new Set()) {
  const traps = new Set(w.traps.map((t) => key(t.x, t.y)));
  const open = new Map();
  const g = p.goblin;
  for (let y = 0; y < w.h; y++) for (let x = 0; x < w.w; x++) {
    const own = x === g.x && y === g.y;
    // Catapults aren't for standing in, unless there is nowhere better.
    if (own || (w.canEnter(x, y) && !shut.has(key(x, y)))) open.set(key(x, y), { x, y, trap: !own && traps.has(key(x, y)) ? 1 : w.gadgets.flatAt(x, y, 'catapult') ? 0.4 : 0 });
  }
  const run = (goal) => {
    let after = null;
    for (let t = AHEAD; t >= 1; t--) {
      const now = new Map();
      for (const [at, { x, y, trap }] of open) {
        let best = 0;
        if (after) { best = Infinity; for (const d of STAY) { const v = after.get(d ? key(x + d[0], y + d[1]) : at); if (v < best) best = v; } }
        now.set(at, best + 100 * ((danger[t].get(at) || 0) + trap) + (goal ? goal(x, y) * (after ? 0.15 : 1) : 0));
      }
      after = now;
    }
    return after;
  };
  const value = run(want);
  const moves = STAY.map((dir) => ({ dir, cost: value.get(dir ? key(g.x + dir[0], g.y + dir[1]) : key(g.x, g.y)) })).filter((m) => m.cost !== undefined);
  return { moves, value };
}
const harm = (w, p, danger, shut) => Math.min(...routes(w, p, danger, null, shut).moves.map((m) => m.cost)) / 100;

// How far everything is from the nearest of these, going round water but through whatever can
// be blown up, for a price.
function spread(w, from) {
  const far = new Map();
  const queue = from.map(({ x, y, plus = 0 }) => ({ x, y, d: plus }));
  while (queue.length) {
    let least = 0;
    for (let i = 1; i < queue.length; i++) if (queue[i].d < queue[least].d) least = i;
    const [{ x, y, d }] = queue.splice(least, 1);
    if (far.has(key(x, y))) continue;
    far.set(key(x, y), d);
    for (const [i, j] of DIRS) {
      const [a, b] = [x + i, y + j];
      if (!w.inBounds(a, b) || w.wet(a, b) || far.has(key(a, b))) continue;
      const o = w.obstacleAt(a, b);
      if (o && !Number.isFinite(o.toughness)) continue;
      queue.push({ x: a, y: b, d: d + 1 + (o ? 2 + o.toughness : 0) });
    }
  }
  return far;
}

// ---- one turn of a fight ----
// What to do, as actions ready to send. luck: a random number from 0 to 1 each time.
export function think(w, p, skill, luck = Math.random) {
  return w.as(p, () => {
    const g = p.goblin;
    const rivals = w.versus ? w.living.filter((q) => q !== p).map((q) => ({ x: q.goblin.x, y: q.goblin.y, rival: q })) : [];
    const foes = w.versus ? rivals : w.foes.list.filter((e) => e.state !== 'arrive' && !e.aloft);
    const ahead = luck() < skill.wary ? skill.ahead : 0;
    const acts = [];
    const more = [];
    const shut = new Set();
    const toFoes = foes.length ? spread(w, foes) : new Map();
    const mine = spread(w, [g]);
    const ammo = { ...p.ammo };
    for (let n = 0; n < p.throws && !g.sheep && luck() < skill.throws; n++) {
      const shot = pickShot();
      if (!shot) break;
      acts.push({ kind: 'throw', type: shot.type, x: shot.aim[0], y: shot.aim[1], at: w.step });
      if (shot.type === 'power') break;
      ammo[shot.type]--;
      more.push(shot.bomb);
      if (EXPLOSIVES[shot.type].solid) shut.add(key(shot.bomb.x, shot.bomb.y));
    }

    // Where to go: near enough to throw at somebody, and to whatever is worth picking up.
    const loot = [...w.bottles.filter((b) => !b.asked), ...w.chests.filter((c) => !c.asked), ...w.coins.map(({ x, y }) => ({ x, y, plus: 1 })), ...(w.parcel ? [{ x: w.parcel.x, y: w.parcel.y, plus: 1 }] : [])];
    const toLoot = loot.length ? spread(w, loot) : null;
    const best = p.hearts <= 2 ? 5 : 3;
    const want = (x, y) => {
      const at = key(x, y);
      const d = toFoes.get(at);
      let v = d === undefined ? 0 : d < best ? (best - d) * 1.5 : d - best;
      if (toLoot) v += Math.min(14, toLoot.get(at) ?? 14) * 0.7;
      return v;
    };
    const danger = hazards(w, p, more, ahead);
    const { moves, value } = routes(w, p, danger, want, shut);
    const choice = moves.map((m) => ({ ...m, cost: m.cost + luck() * (0.4 + skill.sloppy * 3) })).reduce((a, b) => (b.cost < a.cost ? b : a), { dir: null, cost: Infinity });
    // No way out on foot, but perhaps by magic.
    if (!acts.length && choice.cost >= 100 && p.spell === 'teleport' && w.readyToThrow('power')) {
      const out = w.powerTargets().filter((t) => value.has(key(t.x, t.y))).reduce((a, t) => (!a || value.get(key(t.x, t.y)) < value.get(key(a.x, a.y)) ? t : a), null);
      if (out) return [{ kind: 'throw', type: 'power', x: out.x, y: out.y, at: w.step }];
    }
    acts.push({ kind: 'move', dir: p.moves > 0 && choice.dir ? [...choice.dir] : null, at: w.step });
    return acts;

    function pickShot() {
      // Where they might be by the time it goes off.
      const heat = new Map();
      const warm = (x, y, v) => heat.set(key(x, y), (heat.get(key(x, y)) || 0) + v);
      for (const f of foes) {
        const fixed = !f.rival && (f.state === 'stunned' || f.state === 'windup') && f.turns >= 2;
        const cells = f.rival ? [[f.x, f.y]] : w.foes.cells(f, f.x, f.y);
        for (const [x, y] of cells) warm(x, y, fixed ? 1.5 : f.rival ? 0.7 : 0.8);
        if (!fixed) for (const [i, j] of DIRS) if (w.canEnter(f.x + i, f.y + j)) warm(f.x + i, f.y + j, near({ x: f.x + i, y: f.y + j }, g) < near(f, g) ? 0.5 : 0.25);
      }
      // Shut off from all of them: blast a way through.
      const on = walks(w, g);
      const cut = foes.length > 0 && !foes.some((f) => DIRS.some(([i, j]) => on.has(key(f.x + i, f.y + j))));
      const way = cut ? Math.min(...foes.map((f) => mine.get(key(f.x, f.y)) ?? Infinity)) : 0;
      const lit = hazards(w, p, more);
      const worth = (tiles) => {
        let v = 0;
        for (const t of tiles) {
          v += heat.get(key(t.x, t.y)) || 0;
          if (cut && t.breaks && (mine.get(key(t.x, t.y)) ?? 99) + (toFoes.get(key(t.x, t.y)) ?? 99) <= way + 6) v += 0.9;
          if (!w.versus && w.friendly) for (const q of w.living) if (q !== p && q.goblin.x === t.x && q.goblin.y === t.y) v -= 1.5;
        }
        return v;
      };
      const shots = [];
      const consider = (type, x, y, dir, aim) => {
        const def = EXPLOSIVES[cast(type)];
        // Gadgets may have other plans for it.
        const end = dir || type === 'power' ? { x, y, tricks: [] } : w.gadgets.fate(type, x, y);
        if (end.sinks) return;
        [x, y] = [end.x, end.y];
        const tiles = type === 'power' ? w.blast(type, x, y, dir) : w.gadgets.cover(type, x, y, dir);
        let v = worth(tiles);
        if (v > 0) v += 0.15 * end.tricks.length;
        if (def.fuse === null && !end.now && !lit.some((m) => m.has(key(x, y)))) return;      // nothing to set it off
        if (!def.power) v *= w.versus ? 0.35 : 0.5;
        for (const b of w.bombs) if (b.fuse === null && tiles.some((t) => t.x === b.x && t.y === b.y)) v += 0.7 * worth(w.blastOf(b));
        if (type === 'chicken' && foes.length) v += 0.6;
        if (type !== 'gob') v -= 0.25;
        if (v > 0.5) shots.push({ type, aim, v: v + luck() * 0.2, bomb: { type: cast(type), x, y, dir, fuse: end.now ? 1 : w.fuseOf(cast(type)), by: p } });
      };
      for (const type of p.unlocked) {
        if (!(ammo[type] > 0)) continue;
        if (EXPLOSIVES[type].shape === 'line') {
          if (!w.bombAt(g.x, g.y) && !more.some((b) => b.x === g.x && b.y === g.y)) for (const d of DIRS) if (w.inBounds(g.x + d[0], g.y + d[1])) consider(type, g.x, g.y, d, [g.x + d[0], g.y + d[1]]);
          continue;
        }
        for (const t of w.inReach(type)) if (!w.bombAt(t.x, t.y) && !more.some((b) => b.x === t.x && b.y === t.y)) consider(type, t.x, t.y, null, [t.x, t.y]);
      }
      if (!more.length && p.spell && w.readyToThrow('power')) {
        if (p.spell === 'sheep') for (const t of w.powerTargets()) shots.push({ type: 'power', aim: [t.x, t.y], v: 1.2 });
        else if (p.spell === 'fireball') for (const t of w.powerTargets()) consider('power', t.x, t.y, null, [t.x, t.y]);
      }
      shots.sort((a, b) => b.v - a.v);
      let top = shots.slice(0, 12);
      if (skill.cunning && w.versus) {
        for (const s of top) for (const { rival } of rivals) if (s.bomb) s.v += 3 * Math.min(1, harm(w, rival, hazards(w, rival, [...more, s.bomb])));
        top.sort((a, b) => b.v - a.v);
      }
      if (luck() < skill.sloppy) top = top.sort(() => luck() - 0.5);
      // Never one it can't get away from, if it has its wits about it.
      const before = harm(w, p, hazards(w, p, more, ahead), shut);
      return top.slice(0, 6).find(({ type, bomb }) => {
        if (!bomb) return true;
        const closed = EXPLOSIVES[type]?.solid ? new Set([...shut, key(bomb.x, bomb.y)]) : shut;
        return harm(w, p, hazards(w, p, [...more, bomb], ahead), closed) <= before + 0.01;
      });
    }
  });
}

// A bot in Co-op, Co-op Boss Rush or Vs., watching the world on the host's computer.
// send(act): as if it were a player of its own. others(): whether the people are ready to shop no more.
export class Fighter {
  constructor({ world, seat, skill, send, luck = Math.random }) {
    Object.assign(this, { world, send, luck, skill: SKILLS[skill], player: world.players.find((p) => p.seat === seat), step: -1, wait: 0, did: null, asked: -1, shop: null });
  }
  // patient: still waiting for a person to finish shopping.
  update(dt, patient = false) {
    const { world: w, player: p, skill, luck } = this;
    if (w.over || p.gone) return;
    if (w.waiting) { this.reply(dt); return; }
    if (w.phase === 'shop') { this.browse(dt, patient); return; }
    this.shop = null;
    if (!w.planning || p.done || p.down || p.goblin.mode !== 'idle') return;
    if (w.step !== this.step) Object.assign(this, { step: w.step, wait: luck() * skill.delay, did: luck() < skill.moves ? null : Infinity });
    // After a first move, only once it has come back, and only if there is another to be had.
    if (this.did !== null && !(p.moves > 0 && p.moves < this.did && this.did !== Infinity)) return;
    if ((this.wait -= dt) > 0) return;
    this.did = p.moves;
    for (const act of think(w, p, skill, luck)) this.send(act);
  }
  // Everybody waits for an answer, so not for long.
  reply(dt) {
    const { world: w } = this;
    if (w.asked !== this.player) return;
    if (this.asked !== w.questions) { this.asked = w.questions; this.wait = 0.5 + this.luck() * 0.5; }
    if (this.wait === null || (this.wait -= dt) > 0) return;
    this.wait = null;
    this.send(w.offer ? { kind: 'answer', yes: this.luck() < 0.5, q: w.questions } : { kind: 'takeAll', q: w.questions });
  }
  browse(dt, patient) {
    const { world: w, player: p, luck } = this;
    if (this.shop?.round !== w.round) this.shop = { round: w.round, wait: 1 + luck() * 1.5, left: p.offers.map((o) => o.id).sort(() => luck() - 0.5), done: false };
    const s = this.shop;
    if (s.done || p.ready || (s.wait -= dt) > 0) return;
    s.wait = 0.5 + luck() * 0.6;
    while (s.left.length) {
      const offer = p.offers.find((o) => o.id === s.left[0]);
      s.left.shift();
      if (offer && !offer.sold && p.gold >= offer.price) { this.send({ kind: 'buy', id: offer.id }); return; }
    }
    if (patient) return;
    s.done = true;
    this.send({ kind: 'next' });
  }
}

// ---- Vs. Puzzle ----
// A bot with a room of its own to clear, in a world nobody sees except as a small map.
export class Racer {
  constructor({ duel, world, skill, luck = Math.random }) {
    Object.assign(this, { duel, world, luck, skill: SKILLS[skill], wait: 2, again: 0, stuck: 0 });
    this.begin();
  }
  // The room was made to be cleared in a certain way, and the bot knows how.
  begin() {
    this.jobs = (this.world.drawn.plan || []).map(({ steps }) => [...steps]);
    this.todo = [];
    this.stuck = 0;
  }
  update(dt, asleep = false) {
    const { world: w, duel } = this;
    if (duel.over || duel.me.gone || asleep) return;
    w.update(dt);
    for (const e of w.drain()) {
      if (e.type === 'obstacleBroken') duel.broke();
      else if (e.type === 'areaWon') duel.solved(e.wave);
      else if (e.type === 'puzzle') this.begin();
      else if (e.type === 'delivery') this.jobs.push([e.set]);
      else if (e.type === 'kaput') this.again = 1.6 + this.skill.pace;
    }
    if (this.again > 0) { if ((this.again -= dt) <= 0) this.restart(); return; }
    duel.update(dt, w);
    if (!w.planning || w.decided || w.queued || w.flying || (this.wait -= dt) > 0) return;
    this.wait = this.skill.pace * (0.6 + 0.8 * this.luck());
    if (!this.todo.length && this.luck() < this.skill.dither) return;
    this.next();
  }
  restart() { this.world.retry(); this.begin(); }
  next() {
    const { world: w } = this;
    if (!this.todo.length) {
      if (w.fires.length || w.bombs.some((b) => b.fuse !== null)) { w.press(null); return; }
      if (!this.plan()) { w.press(null); if (++this.stuck > 6) this.restart(); return; }
      this.stuck = 0;
    }
    const act = this.todo[0];
    if (act.turn) { this.todo.shift(); if (!w.turnNow(...act.turn)) this.todo = []; return; }
    if ('type' in act) {
      if (!w.throws) { w.press(null); return; }
      this.todo.shift();
      if (!w.throwNow(act.type, act.x, act.y)) this.todo = [];
      return;
    }
    this.todo.shift();
    // Something a rival sent may have landed in the way.
    if (act.dir && !w.canEnter(w.goblin.x + act.dir[0], w.goblin.y + act.dir[1])) { this.todo = []; w.press(null); return; }
    w.press(act.dir);
  }
  plan() {
    const { world: w } = this;
    for (const job of this.jobs) {
      const ways = w.ammo[job[0].type] > (job[0].then ? 1 : 0) && approach(w, job[0]);
      if (!ways) continue;
      this.follow(job.shift(), ways);
      // The rest of a job belongs straight after.
      this.jobs = job.length ? [job, ...this.jobs.filter((j) => j !== job)] : this.jobs.filter((j) => j.length);
      return true;
    }
    // Something went differently: whatever breaks the most.
    const spots = [];
    for (const type of THROWABLE) {
      if (!(w.ammo[type] > 0) || EXPLOSIVES[type].fuse === null) continue;
      for (let y = 0; y < w.h; y++) for (let x = 0; x < w.w; x++) {
        if (!w.canLand(type, x, y)) continue;
        for (const dir of EXPLOSIVES[type].shape === 'line' ? DIRS : [null]) {
          const n = w.blast(type, x, y, dir).filter((t) => t.breaks).length;
          if (n) spots.push({ type, x, y, dir, n });
        }
      }
    }
    spots.sort((a, b) => b.n - a.n);
    for (const s of spots.slice(0, 40)) { const ways = approach(w, s); if (ways) { this.follow(s, ways); return true; } }
    return false;
  }
  follow(step, ways) {
    this.todo = script(this.world, step, ways).map((act) => ('move' in act ? { dir: act.move } : act));
  }
}
