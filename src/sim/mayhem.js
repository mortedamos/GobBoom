// Everything that rewards a goblin for making a mess: the mayhem meter, the tiny goblins it
// calls in, dares, cursed deals, and the count of the damage for the bill at the end.
import * as T from '../data/tuning.js';
import { DARES, DARE_GOLD, DEALS, FRENZY, MAYHEM, THINGS } from '../data/mayhem.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const key = (x, y) => `${x},${y}`;

export class Mayhem {
  constructor(world) {
    this.world = world;
    this.level = 0;          // of the meter, shared by the whole crew
    this.mob = [];           // tiny goblins: { id, x, y, path, t, job, dizzy, flip }
    this.left = 0;           // turns until they lose interest
    this.dare = null;        // { id, n, of, gold, state: 'on' | 'done' | 'failed' }
    this.deals = [];         // struck for this round
    this.coming = [];        // and for the next one
    this.bill = {};          // what has been wrecked this round: { kind: how many }
    this.singed = this.hurt = false;
  }

  get on() { return this.world.fight && !this.world.versus; }
  get frenzied() { return this.left > 0; }
  get full() { return Math.min(1, this.level / MAYHEM.full); }
  get still() { return !this.mob.some((m) => m.path.length); }
  has(deal) { return this.deals.includes(deal); }
  pick(list) { return list[Math.floor(this.world.random() * list.length)]; }

  startRound() {
    this.deals = this.coming;
    this.coming = [];
    this.bill = {};
    this.mob = [];
    this.left = 0;
    this.singed = this.hurt = false;
    this.dare = null;
  }

  // ---- the meter ----
  gain(n) {
    const w = this.world;
    if (!this.on || this.frenzied || w.phase !== 'play' || w.over) return;
    this.level = Math.min(MAYHEM.full, this.level + n * (this.has('rowdy') ? 2 : 1));
  }
  tally(kind) { if (this.on) this.bill[kind] = (this.bill[kind] || 0) + 1; }

  // Things that happen, from world.js and enemies.js.
  smashed(kind) {
    this.tally(kind);
    this.gain(kind === 'hut' ? MAYHEM.hut : MAYHEM.smash);
    this.dared('smash');
    if (kind === 'hut') this.dared('hut');
  }
  beaten(e, source, chain) {
    this.tally(e.who ? 'boss' : e.type);
    this.gain(MAYHEM.foe);
    if (chain) this.dared('double', chain.beaten = (chain.beaten || 0) + 1);
    if (source?.type === 'keg') this.dared('keg');
    if (source?.pusher) this.dared('nudge');
    if (chain?.sly) this.dared('sly');
  }
  blast(chain, tiles, struck) {
    if (chain.blasts > MAYHEM.from) this.gain(MAYHEM.link);
    this.dared('chain', chain.count);
    if (!this.on) return;
    const w = this.world;
    for (const m of this.mob) if (tiles.some((t) => t.x === m.x && t.y === m.y)) { m.dizzy = true; w.emit('impBlown', { imp: m }); }
    for (const p of w.living) {
      const { x, y, safe } = p.goblin;
      if (safe || struck.includes(p) || (chain.phew ||= new Set()).has(p)) continue;
      if (!tiles.some((t) => Math.abs(t.x - x) <= 1 && Math.abs(t.y - y) <= 1)) continue;
      chain.phew.add(p);
      this.gain(MAYHEM.near);
      w.as(p, () => w.emit('phew'));
    }
  }
  wounded(source) {
    this.hurt = true;
    if (source.own) this.singed = true;
    if (this.dare?.id === 'spotless' && this.dare.state === 'on') { this.dare.state = 'failed'; this.world.emit('dareFailed'); }
  }

  // ---- dares ----
  // A different one from last time, that can be done here.
  newDare() {
    const w = this.world;
    if (!this.on || w.sandbox) return;
    const rush = w.mode === 'rush';
    const huts = [...w.obstacles.values()].some((o) => o.type === 'hut');
    const from = Object.keys(DARES).filter((id) => id !== this.last && (!rush || DARES[id].rush) && (DARES[id].needs !== 'hut' || huts));
    const id = this.last = this.pick(from);
    const of = (rush && DARES[id].rushOf) || DARES[id].of(w.round);
    this.dare = { id, n: 0, of, gold: T.risen(DARE_GOLD, w.mode, w.round), state: 'on', ask: DARES[id].ask(of, THINGS[w.terrain] || 'things') };
    w.emit('dare', { dare: this.dare });
  }
  // so: how much of it has been done, for those that have to be done all at once.
  dared(id, so = null) {
    const d = this.dare;
    if (d?.id !== id || d.state !== 'on') return;
    d.n = Math.min(d.of, DARES[id].most ? Math.max(d.n, so) : d.n + 1);
    if (d.n >= d.of) this.won();
  }
  won() {
    const d = this.dare;
    d.n = d.of;
    d.state = 'done';
    for (const p of this.world.crew) p.gold += d.gold;
    this.world.emit('dareDone', { dare: d });
  }
  endRound() {
    const d = this.dare;
    if (d?.state !== 'on') return;
    if ((d.id === 'singed' && this.singed) || (d.id === 'spotless' && !this.hurt)) this.won(); else d.state = 'failed';
  }

  // ---- cursed deals ----
  // Another every time, for whoever is `me`.
  offer() {
    const w = this.world;
    if (!this.on || w.sandbox) return null;
    const id = this.pick(Object.keys(DEALS).filter((d) => DEALS[d].modes.includes(w.mode) && !this.coming.includes(d)));
    return id ? this.priced({ id, sold: false }) : null;
  }
  priced({ id, sold }) {
    const { price = 0, gold = 0, hearts = 0 } = DEALS[id];
    const { mode, round } = this.world;
    return { id, sold, hearts, price: price && T.risen(price, mode, round), gold: gold && T.risen(gold, mode, round) };
  }
  // Everyone lives with it, whoever struck it.
  affords(deal, p) { return !!deal && !deal.sold && p.gold >= deal.price && p.hearts > deal.hearts; }
  strike(deal, p) {
    deal.sold = true;
    p.gold += deal.gold - deal.price;
    p.hearts -= deal.hearts;
    if (!deal.hearts && !this.coming.includes(deal.id)) this.coming.push(deal.id);
  }

  // ---- things with legs ----
  // Chicken Bombs run about, and so do barrels under a certain curse. Never to where a goblin
  // could no longer get clear. A chicken mostly makes for the nearest enemy.
  walkers() {
    const w = this.world;
    for (const b of w.bombs) {
      const steps = T.EXPLOSIVES[b.type].runs || (this.has('legs') && ['keg', 'barrel'].includes(b.type) ? 1 : 0);
      if (!steps || b.state !== 'armed') continue;
      const seen = new Set([key(b.x, b.y)]);
      let edge = [[b.x, b.y]];
      const to = [];
      for (let i = 0; i < steps; i++) {
        edge = edge.flatMap(([x, y]) => DIRS.map(([dx, dy]) => [x + dx, y + dy]).filter(([a, c]) => {
          if (seen.has(key(a, c)) || !w.canLand(b.type, a, c) || w.someoneAt(a, c)) return false;
          seen.add(key(a, c));
          return true;
        }));
        to.push(...edge);
      }
      const safe = to.filter((t) => w.foes.leavesWayOut(b, ...t));
      if (!safe.length) continue;
      const { chase } = T.EXPLOSIVES[b.type];
      const [x, y] = this.pick((chase && w.random() < chase && this.closer(b, safe)) || safe);
      if (x === b.x && y === b.y) continue;
      const time = T.WALK_TIME * Math.max(Math.abs(x - b.x), Math.abs(y - b.y));
      Object.assign(b, { fromX: b.x, fromY: b.y, x, y, state: 'flying', timer: time, rolls: time, walks: true });
      w.emit('waddle', { bomb: b });
    }
  }

  // Whichever of these tiles are the shortest walk from an enemy. Staying put, if all of them
  // are further off than it is already; nothing, if there is no enemy it could walk to.
  closer(b, tiles) {
    const { foes } = this.world;
    const walks = foes.list.flatMap((e) => foes.cells(e)).map(([x, y]) => this.reach({ x, y }));
    const far = ([x, y]) => Math.min(...walks.map((all) => all.get(key(x, y))?.n ?? Infinity));
    const best = Math.min(...tiles.map(far));
    const now = far([b.x, b.y]);
    if (Math.min(best, now) === Infinity) return null;
    return best > now ? [[b.x, b.y]] : tiles.filter((t) => far(t) === best);
  }

  // ---- Goblin Frenzy ----
  startTurn() {
    const w = this.world;
    if (this.level < MAYHEM.full || this.frenzied || !w.foes.list.length || w.over) return;
    this.level = 0;
    this.left = FRENZY.turns;
    this.mob = Array.from({ length: FRENZY.goblins }, () => ({ id: w.nextId++, x: 0, y: 0, path: [], t: 0, job: null, dizzy: false }));
    this.gather();
    w.emit('frenzy', { mob: this.mob });
  }
  // Round whoever is in the lead, wherever there is room.
  gather() {
    if (!this.mob.length) return;
    const g = this.world.lead.goblin;
    const near = [...this.reach(g).values()].filter((r) => r.n > 0).slice(0, 8);
    for (const m of this.mob) {
      const [spot] = near.length ? near.splice(Math.floor(this.world.random() * near.length), 1) : [g];
      Object.assign(m, { x: spot.x, y: spot.y, path: [], job: null, dizzy: false });
    }
  }

  // At the end of the turn, once everyone else has been.
  act() {
    this.walkers();
    if (!this.mob.length) return;
    const taken = new Set();
    for (const m of this.mob) this.plan(m, taken);
  }
  // They come and go with the enemies.
  endTurn() {
    if (!this.frenzied || !this.world.foes.list.length || --this.left > 0) return;
    this.world.emit('frenzyOver', { mob: this.mob });
    this.mob = [];
  }

  // Everywhere one can run to: through legs, round walls and water.
  reach(from) {
    const w = this.world;
    const all = new Map([[key(from.x, from.y), { x: from.x, y: from.y, n: 0, back: null }]]);
    for (const at of all.values()) {
      for (const [i, j] of DIRS) {
        const [x, y] = [at.x + i, at.y + j];
        if (all.has(key(x, y)) || !w.inBounds(x, y) || w.wet(x, y) || w.obstacleAt(x, y)) continue;
        all.set(key(x, y), { x, y, n: at.n + 1, back: at });
      }
    }
    return all;
  }

  plan(m, taken) {
    m.job = null;
    if (m.dizzy) { m.dizzy = false; return; }
    const w = this.world;
    const all = this.reach(m);
    const beside = (x, y) => DIRS.map(([i, j]) => all.get(key(x + i, y + j))).filter(Boolean).reduce((a, b) => (!a || b.n < a.n ? b : a), null);
    const jobs = [];
    const add = (kind, on, x, y) => {
      if (taken.has(on)) return;
      const at = beside(x, y);
      if (at) jobs.push({ kind, on, at, odds: at.n <= FRENZY.far ? FRENZY.odds[kind] : 0 });
    };
    for (const e of w.foes.list) {
      if (this.canPunch(e)) for (const [x, y] of w.foes.cells(e).slice(0, 1)) add('punch', e, x, y);
      if (!e.who && !e.robbed && e.state !== 'arrive') add('filch', e, e.x, e.y);
    }
    for (const b of w.bombs) {
      if (b.state !== 'armed') continue;
      if (b.fuse === null) add('light', b, b.x, b.y);
      else if (!b.dir && this.boot(b)) add(b.foe ? 'return' : 'kick', b, b.x, b.y);
    }
    for (const o of w.obstacles.values()) if (o.type === 'crate' || o.type === 'tree') add('arson', o, o.x, o.y);
    // Crates are everywhere, so they only count once.
    const fires = jobs.filter((j) => j.kind === 'arson' && j.odds);
    const spark = fires.length ? this.pick(fires) : null;
    const list = jobs.filter((j) => j.odds && (j.kind !== 'arson' || j === spark));
    let r = w.random() * list.reduce((sum, j) => sum + j.odds, 0);
    let job = list.find((j) => (r -= j.odds) < 0) || null;
    // Nothing near enough: run toward the nearest thing to hit.
    if (!job) job = jobs.filter((j) => j.kind === 'punch').reduce((a, b) => (!a || b.at.n < a.at.n ? b : a), null);
    if (!job) return;
    taken.add(job.on);
    m.path = [];
    for (let at = job.at; at.back; at = at.back) m.path.unshift([at.x, at.y]);
    if (m.path.length > FRENZY.far) m.path.length = FRENZY.far; else m.job = job;
    m.t = 0;
    if (!m.path.length) m.path = [[m.x, m.y]];          // already there: a very short errand
  }

  canPunch(e) {
    const { sore } = FRENZY;
    return e.state !== 'arrive' && !e.aloft && !e.sheep && e.state !== 'stunned' && (e.who || !T.ENEMIES[e.type].steadfast)
      && !(this.world.turn - e.thumped < (e.who ? sore.boss : sore.foe));
  }

  // Where a boot would send a bomb: nearer to an enemy, and leaving every goblin a way out.
  boot(b) {
    const w = this.world;
    const gap = (x, y) => Math.min(...w.foes.list.map((e) => Math.abs(e.x - x) + Math.abs(e.y - y)));
    let best = null;
    for (const [i, j] of DIRS) for (let n = 1; n <= FRENZY.boot; n++) {
      const [x, y] = [b.x + i * n, b.y + j * n];
      if (!w.canLand(b.type, x, y) || w.someoneAt(x, y)) break;
      if (gap(x, y) < (best ? best.gap : gap(b.x, b.y)) && w.foes.leavesWayOut(b, x, y)) best = { x, y, tiles: n, gap: gap(x, y) };
    }
    return best;
  }

  // Runs them along, and has them do what they came for once they get there.
  run(dt) {
    for (const m of this.mob) {
      if (!m.path.length || (m.t += dt * FRENZY.speed) < m.path.length) continue;
      [m.x, m.y] = m.path.at(-1);
      m.path = [];
      const { job } = m;
      m.job = null;
      if (job) this.perform(m, job);
    }
  }
  pos(m) {
    if (!m.path.length) return m;
    const i = Math.min(m.path.length - 1, Math.floor(m.t));
    const [ax, ay] = i ? m.path[i - 1] : [m.x, m.y];
    const [bx, by] = m.path[i];
    const k = Math.min(1, m.t - i);
    return { x: ax + (bx - ax) * k, y: ay + (by - ay) * k };
  }

  perform(m, { kind, on }) {
    const w = this.world;
    if (kind === 'punch' || kind === 'filch') {
      if (!w.foes.list.includes(on)) return;
      if (kind === 'filch') {
        on.robbed = true;
        w.coins.push({ id: w.nextId++, x: m.x, y: m.y, amount: Math.ceil(T.ENEMIES[on.type].gold / 2), left: T.COIN_TURNS, ready: true });
      } else if (!this.canPunch(on)) return;
      else {
        on.thumped = w.turn;
        if (on.posing) w.foes.mind.reveal(on, 'found');
        w.foes.set(on, 'stunned', on.who ? FRENZY.bossStun : FRENZY.stun);
      }
    } else if (kind === 'arson') {
      if (w.obstacleAt(on.x, on.y) !== on) return;
      w.light(on.x, on.y, 2);
    } else {
      if (!w.bombs.includes(on) || on.state !== 'armed') return;
      if (kind === 'light') {
        if (on.fuse !== null) return;
        on.fuse = FRENZY.fuse + w.extra('fuse');
      } else {
        const to = this.boot(on);
        if (!to) return;
        const time = to.tiles * T.KICK.time;
        Object.assign(on, { fromX: on.x, fromY: on.y, x: to.x, y: to.y, state: 'flying', timer: time, rolls: time });
      }
    }
    w.emit('imp', { imp: m, kind, on });
  }

  // ---- saving ----
  save() { return { mayhem: this.level, deals: [...this.coming] }; }
  load({ mayhem = 0, deals = [] }) { this.level = mayhem; this.coming = [...deals]; }
}
