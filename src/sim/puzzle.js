// Draws an endless run of puzzles: obstacles set out to suit the shapes of a few
// bombs, and those bombs to clear them with. Every puzzle is beaten here, by the
// real rules, before the player sees it. Then come a few spares, for mistakes.
import { doorstep, HULLS, opening } from '../data/fields.js';
import { EXPLOSIVES, PUZZLE, TERRAINS, THROW_RANGE } from '../data/tuning.js';
import { TURNS } from '../data/gadgets.js';
import { BOMBS, CHAINED, contraption, TURRET, TWISTED } from './contraptions.js';
import { DIRS, World } from './world.js';

const key = (x, y) => `${x},${y}`;
const AROUND = [-1, 0, 1].flatMap((j) => [-1, 0, 1].map((i) => [i, j])).filter(([i, j]) => i || j);

// Every tile a blast could cover with nothing in its way.
export function cover(type, x, y, dir) {
  const { shape, reach } = EXPLOSIVES[type];
  if (shape === 'area') return [[x, y], ...AROUND.map(([i, j]) => [x + i, y + j])];
  const tiles = shape === 'line' ? [] : [[x, y]];
  for (const [i, j] of shape === 'line' ? [dir] : DIRS) for (let d = 1; d <= reach; d++) tiles.push([x + i * d, y + j * d]);
  return tiles;
}

// ---- laying one out ----
class Draft {
  constructor(w, h, random) {
    Object.assign(this, { w, h, random, cells: new Map(), keep: new Set(), groups: [], gadgets: [], taken: new Set() });
  }
  in(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  free(x, y) { return this.in(x, y) && !this.cells.has(key(x, y)) && !this.keep.has(key(x, y)); }
  pick(list) { return list[Math.floor(this.random() * list.length)]; }
  some(list, n) { const from = [...list]; return Array.from({ length: Math.min(n, from.length) }, () => from.splice(Math.floor(this.random() * from.length), 1)[0]); }
  between(a, b) { return a + Math.floor(this.random() * (b - a + 1)); }
  put(tiles, letters) { for (const [x, y] of tiles) this.cells.set(key(x, y), this.pick(letters)); }
  hold(tiles) { for (const [x, y] of tiles) if (this.in(x, y) && !this.cells.has(key(x, y))) this.keep.add(key(x, y)); }

  // A gadget, or several in a chain, and what it is there to blow up.
  rig(type, more, kegs, twist) {
    const steps = contraption(this, type, more, kegs, twist);
    if (steps) this.groups.push({ steps, links: [] });
    return !!steps;
  }

  // One bomb and the obstacles that suit it. Returns whether it fitted.
  root(type) {
    const [x, y] = [this.between(0, this.w - 1), this.between(0, this.h - 1)];
    if (!this.free(x, y)) return false;
    let dir = null;
    let filled = [];
    if (type === 'rocket') {
      // A row to skewer, with a tree or two that lesser bombs can't fell in one.
      dir = this.pick(DIRS);
      const line = [];
      for (const [a, b] of cover(type, x, y, dir)) { if (!this.free(a, b)) break; line.push([a, b]); }
      if (line.length < 4) return false;
      filled = this.some(line, this.between(3, Math.min(5, line.length)));
      this.put(filled, 'TTC');
      this.cells.set(key(...filled[0]), 'T');
    } else if (type === 'cross') {
      // Crates strung out along at least three arms, too far apart for a smaller bomb.
      const arms = DIRS.map(([i, j]) => {
        const arm = [];
        for (let d = 1; d <= EXPLOSIVES.cross.reach && this.free(x + i * d, y + j * d); d++) arm.push([x + i * d, y + j * d]);
        return arm;
      }).filter((a) => a.length >= 2);
      if (arms.length < 3) return false;
      filled = arms.flatMap((arm) => this.some(arm.slice(1), this.between(1, 2)));
      if (filled.length < 4) return false;
      this.put(filled, 'C');
    } else if (type === 'fire') {
      // A thicket. It needs a way in, so never the whole ring.
      const ring = AROUND.map(([i, j]) => [x + i, y + j]).filter(([a, b]) => this.free(a, b));
      if (ring.length < 6) return false;
      filled = this.some(ring, this.between(4, 6));
      this.put(filled, 'TTTC');
    } else {
      const ring = DIRS.map(([i, j]) => [x + i, y + j]).filter(([a, b]) => this.free(a, b));
      if (ring.length < 3) return false;
      filled = this.some(ring, this.between(2, 3));
      this.put(filled, 'C');
    }
    this.hold([[x, y], ...cover(type, x, y, dir)]);
    this.groups.push({ steps: [{ type, x, y, dir }], links: [{ type, x, y, dir }] });
    return true;
  }

  // A barrel, or a keg that is there already, where something else will set it
  // off, amid walls and trees that only it can bring down.
  link(type) {
    const groups = this.groups.filter((g) => g.links.length);
    if (!groups.length) return false;
    const group = this.pick(groups);
    const from = this.pick(group.links);
    const spots = cover(from.type, from.x, from.y, from.dir).filter(([a, b]) => this.in(a, b) && !this.cells.has(key(a, b)) && !this.taken.has(key(a, b))
      && !group.links.some((l) => l.x === a && l.y === b) && !(from.type === 'rocket' && a === from.x && b === from.y));
    if (!spots.length) return false;
    const [x, y] = this.pick(spots);
    const ring = AROUND.map(([i, j]) => [x + i, y + j]).filter(([a, b]) => this.free(a, b));
    if (ring.length < 3) return false;
    const filled = this.some(ring, this.between(3, 5));
    this.put(filled, 'WWT');
    this.cells.set(key(...filled[0]), 'W');
    if (type === 'keg') this.cells.set(key(x, y), 'K');
    else group.steps.unshift({ type, x, y, dir: null });
    group.links.push({ type, x, y, dir: null });
    this.hold([[x, y]]);
    return true;
  }
}

// ---- beating it ----
// Runs the world until the player can act, or it is all over.
export function idle(w) {
  for (let i = 0; i < 6000; i++) {
    w.update(1 / 60);
    w.drain();
    if (w.over || w.phase !== 'play' || (w.myTurn && !w.queued && !w.flying)) return !w.over;
  }
  return false;
}

// Ways to walk from the goblin's tile, or one given: key -> path of directions.
export function walks(w, from = w.goblin, most = Infinity, shut = null) {
  const paths = new Map([[key(from.x, from.y), []]]);
  const queue = [[from.x, from.y]];
  for (const [x, y] of queue) {
    const path = paths.get(key(x, y));
    if (path.length >= most) continue;
    for (const dir of DIRS) {
      const [a, b] = [x + dir[0], y + dir[1]];
      const own = a === w.goblin.x && b === w.goblin.y;
      if (paths.has(key(a, b)) || key(a, b) === shut || !(own || w.canEnter(a, b))) continue;
      paths.set(key(a, b), [...path, dir]);
      queue.push([a, b]);
    }
  }
  return paths;
}

// Everywhere that might blow up if this goes off: to be on the safe side, as if
// nothing stood in the way. Gadgets and powder carry it further.
function danger(w, { type, x, y, dir }) {
  const hit = new Set();
  const lit = new Set();
  const queue = [{ type, x, y, dir }];
  const light = (a, c) => { for (const o of w.bombs) if (o.x === a && o.y === c && !lit.has(o)) { lit.add(o); queue.push(o); } };
  const burnt = new Set();
  for (const b of queue) for (const [a, c] of [...cover(b.type, b.x, b.y, b.dir), ...w.gadgets.cover(b.type, b.x, b.y, b.dir).map((t) => [t.x, t.y])]) {
    hit.add(key(a, c));
    light(a, c);
    const trail = [[a, c]];
    for (const [i, j] of trail) {
      if (!w.gadgets.powder.has(key(i, j)) || burnt.has(key(i, j))) continue;
      burnt.add(key(i, j));
      for (const [p, q] of w.gadgets.beside(i, j)) { light(p, q); trail.push([p, q]); }
    }
  }
  return hit;
}

// Whether this can be thrown from s and ends up where it is meant to.
function throwable(w, { type, x, y }, s, end = { x, y }) {
  const { range = THROW_RANGE } = EXPLOSIVES[type];
  if ((s.x === x && s.y === y) || Math.hypot(s.x - x, s.y - y) > range || !w.clearThrow(x, y, s)) return false;
  if (!w.canLand(type, x, y) && !w.gadgets.catches(type, x, y, s)) return false;
  const to = end && w.gadgets.fate(type, x, y, s);
  return !end || (to.x === end.x && to.y === end.y && !to.sinks);
}

// Two throws in turns that follow each other: one on to a seesaw and one to launch it, or
// one to ring a gong and one while it hums.
function double(w, { type, x, y, end: [ex, ey], from, then }) {
  const first = danger(w, { type, x: ex, y: ey, dir: null });
  const second = danger(w, then);
  const steps = (p) => [null, ...DIRS].map((d) => ({ d, x: p.x + (d?.[0] || 0), y: p.y + (d?.[1] || 0) })).filter((q) => !q.d || w.canEnter(q.x, q.y));
  let best = null;
  for (const [at, path] of walks(w)) {
    if (best && path.length >= best.path.length) continue;
    const [sx, sy] = at.split(',').map(Number);
    const s = { x: sx, y: sy };
    if (from && (from[0] !== sx || from[1] !== sy)) continue;
    if (!throwable(w, { type, x, y }, s, from ? s : undefined)) continue;
    const ways = function* () {
      for (const p of steps(s)) if (throwable(w, then, p, null)) for (const q of steps(p)) if (!first.has(key(q.x, q.y))) for (const r of steps(q)) if (!second.has(key(r.x, r.y)) && !first.has(key(r.x, r.y))) yield { path, mid: p.d, away: [q.d, r.d] };
    };
    best = ways().next().value || best;
  }
  return best;
}

// The shortest way to throw this from somewhere and get clear: directions there and away.
// Null if there is no safe way to do it.
export function approach(w, step) {
  const g = facing(w, step);
  if (!g) return wayTo(w, step);
  // As it will be once the gadget has been turned.
  const was = g.dir;
  g.dir = step.face[2];
  const best = wayTo(w, step);
  g.dir = was;
  return best;
}
const facing = (w, { face }) => face && w.turnables.find((g) => g.x === face[0] && g.y === face[1]);
function wayTo(w, step) {
  if (step.then) return double(w, step);
  const { type, x, y, dir, end } = step;
  const { solid } = EXPLOSIVES[type];
  const goal = end ? { x: end[0], y: end[1] } : { x, y };
  // Out of a cannon it goes off the same turn.
  const fuse = EXPLOSIVES[type].fuse && w.gadgets.solidAt(x, y)?.type === 'cannon' ? 1 : EXPLOSIVES[type].fuse;
  const risky = fuse === null ? new Set() : danger(w, { type, dir, ...goal });
  let best = null;
  for (const [at, path] of walks(w)) {
    if (best && path.length >= best.path.length) continue;
    const [sx, sy] = at.split(',').map(Number);
    if (dir) {
      // It flies at the end of the turn, so there is time to step aside.
      if (sx !== x || sy !== y || w.bombAt(x, y)) continue;
      for (const [to, away] of walks(w, { x, y }, fuse)) if (!risky.has(to)) { best = { path, away }; break; }
      continue;
    }
    if (!throwable(w, step, { x: sx, y: sy }, goal)) continue;
    for (const [to, away] of walks(w, { x: sx, y: sy }, fuse || 0, solid ? key(x, y) : null)) {
      if (!risky.has(to)) { best = { path, away }; break; }
    }
  }
  return best;
}

// All of it in order: { move } (null to stay put), { turn } for a gadget at [x, y], or
// { type, x, y } to throw.
export function script(w, step, { path, mid, away }) {
  const { type, x, y, dir, then, face } = step;
  const g = facing(w, step);
  const turns = g ? (face[2] - g.dir + TURNS[g.type]) % TURNS[g.type] : 0;
  const moves = (list) => list.map((move) => ({ move }));
  return [...moves(path), ...Array.from({ length: turns }, () => ({ turn: [g.x, g.y] })), { type, x: dir ? x + dir[0] : x, y: dir ? y + dir[1] : y }, ...(then ? [{ move: mid }, { type: then.type, x: then.x, y: then.y }] : []), ...moves(away)];
}

// Does it. False if that can't be done.
function carryOut(w, step, moves) {
  const best = approach(w, step);
  if (!best) return false;
  const go = (d) => { moves.push({ move: d }); w.press(d); return idle(w); };
  for (const act of script(w, step, best)) {
    if (w.phase !== 'play') break;
    if (act.turn) { if (!w.turnNow(...act.turn)) return false; moves.push(act); continue; }
    if (!act.type) { if (!go(act.move)) return false; continue; }
    if (!w.throws && !go(null)) return false;           // one throw a turn
    if (!w.throwNow(act.type, act.x, act.y)) return false;
    moves.push(act);
    if (!idle(w)) return false;
  }
  while (w.phase === 'play' && (w.fires.length || w.gadgets.busy || w.bombs.some((b) => b.fuse !== null))) if (!go(null)) return false;
  return true;
}

// The moves that clear the field, or null if the plan doesn't work.
export function solve(field, groups) {
  const w = new World(field, { mode: 'puzzle' });
  const moves = [];
  const left = [...groups];
  idle(w);
  while (left.length) {
    // Whichever can be reached first; clearing one often opens the way to the next.
    const i = left.findIndex(({ steps }) => carryOut(w, steps[0], moves));
    if (i < 0 || w.over) return null;
    for (const s of left[i].steps.slice(1)) if (w.phase === 'play' && !carryOut(w, s, moves)) return null;
    left.splice(i, 1);
    if (w.phase !== 'play') break;
  }
  // Each bomb has to earn its place.
  return w.phase === 'ending' && !left.length && Object.values(w.ammo).every((n) => !n) ? moves : null;
}

// Whether every gadget that should be turned first has to be: with it as it is, there is nowhere
// to throw from that would do, even once the crates and trees are out of the way.
function askew(field, groups) {
  const w = new World({ ...field, rows: field.rows.map((r) => r.replace(/[CT]/g, '.')) }, { mode: 'puzzle' });
  const floor = [];
  for (let y = 0; y < w.h; y++) for (let x = 0; x < w.w; x++) if (w.canEnter(x, y) || (x === w.goblin.x && y === w.goblin.y)) floor.push({ x, y });
  return groups.every(({ steps }) => steps.every((s) => !s.face || !facing(w, s) || !floor.some((at) => throwable(w, s, at, { x: s.end[0], y: s.end[1] }))));
}

// ---- the next puzzle ----
// Those that can be the start of a chain.
const VAULTS = PUZZLE.gadgets.filter((g) => !['powder', 'gong'].includes(g.id));
// level counts from 1. last, wanted and through are as for makeField.
export function makePuzzle(random = Math.random, level = 1, last = null, wanted = null, through = null) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  // A change of scene every few puzzles.
  const stay = last && (level - 1) % PUZZLE.scenery;
  const terrain = wanted || (stay ? last.terrain : pick(TERRAINS.filter((t) => t !== last?.terrain)));
  const known = PUZZLE.kinds.filter((k) => level >= k.from);
  for (let tries = 0; ; tries++) {
    // The newest gadget by itself; later on more of them, and chained. If that won't fit, fewer.
    const fresh = PUZZLE.gadgets.find((g) => g.from === level)?.id || null;
    const plot = fresh ? [0] : PUZZLE.plot(level, random).map((n) => Math.max(0, n - Math.floor(tries / 150)));
    // Later on some always have to be turned.
    const twists = PUZZLE.twists(level);
    if (twists && !plot.length) plot.push(0);
    const rigs = plot.map((n, i) => {
      if (i < twists && level >= PUZZLE.turret && random() < 0.3) return { type: TURRET, more: [], kegs: 0 };
      const type = i < twists ? pick(TWISTED) : fresh || pick(n ? VAULTS : PUZZLE.gadgets).id;
      return { type, more: Array.from({ length: n }, () => pick(CHAINED)), kegs: level < 32 ? 2 : 3 };
    });
    const gobs = rigs.reduce((n, r) => n + (BOMBS[r.type] || 1), 0);
    const count = Math.max(2, gobs + 1, PUZZLE.bombs(level) - Math.floor(tries / 80));
    const side = (terrain === 'ship' && through) || (random() < 0.5 ? 'left' : 'right');
    const grow = PUZZLE.grow(level);
    let [w, h] = [0, 0];
    if (terrain === 'ship') { [w, h] = pick(HULLS); if (side === 'right') [w, h] = [h, w]; }
    else do { [w, h] = [0, 0].map(() => 8 + grow + Math.floor(random() * 3) - (grow > 1 ? 1 : 0)); } while (last && last.rows[0].length === w && last.rows.length === h);
    const bare = Array.from({ length: h }, () => Array(w).fill('.'));
    const gate = opening(bare, side, random);
    const entry = through && opening(bare, through, random, true);
    const start = entry ? doorstep(entry, (through === 'right' ? h : w) - 1) : [Math.floor(w / 2), Math.floor(h / 2)];

    const draft = new Draft(w, h, random);
    draft.hold([start, ...AROUND.map(([i, j]) => [start[0] + i, start[1] + j]), doorstep(gate, 0)]);
    // The newest kind is always in it, then a mixture; barrels need something to light them.
    const kinds = [known.find((k) => k.from === level)?.id || pick(known).id];
    while (kinds.length < count - gobs) kinds.push(pick(known).id);
    if (known.length > 1 && new Set(gobs ? [...kinds, 'gob'] : kinds).size < 2) continue;
    const roots = kinds.filter((k) => k !== 'barrel');
    const barrels = kinds.length - roots.length;
    if (!roots.length || barrels > roots.length + 1) continue;
    const kegs = level >= PUZZLE.kegs ? Math.floor(random() * 3) : 0;
    const fit = (make) => { for (let n = 0; n < 40; n++) if (make()) return true; return false; };
    if (!rigs.every((r) => { for (let n = 0; n < 150; n++) if (draft.rig(r.type, r.more, r.kegs, twists > 0)) return true; return false; })) continue;
    if (!roots.every((t) => fit(() => draft.root(t)))) continue;
    if (!Array.from({ length: barrels }).every(() => fit(() => draft.link('barrel')))) continue;
    for (let n = 0; n < kegs; n++) fit(() => draft.link('keg'));

    for (const [at, c] of draft.cells) { const [x, y] = at.split(',').map(Number); bare[y][x] = c; }
    bare[start[1]][start[0]] = 'G';
    for (let n = 0; n < gobs; n++) kinds.push('gob');
    const supply = {};
    for (const k of kinds) supply[k] = (supply[k] || 0) + 1;
    const field = { terrain, rows: bare.map((r) => r.join('')), gate, entry, supply, gadgets: draft.gadgets, fresh };
    const solution = solve(field, draft.groups);
    if (!solution || (twists && !askew(field, draft.groups))) continue;
    // Gob Bombs, which are always some use, in turn with whatever else the puzzle calls for.
    const spare = Array.from({ length: PUZZLE.spare(level) }, (_, i) => (i % 2 ? pick(kinds) : 'gob'));
    for (const k of spare) supply[k] = (supply[k] || 0) + 1;
    // Drawn now rather than when they break, so that trying again is the same puzzle.
    const drops = [];
    for (const [at, c] of draft.cells) {
      if (c === 'K' || drops.length >= PUZZLE.drops(level) || random() >= PUZZLE.drop(level)) continue;
      const [x, y] = at.split(',').map(Number);
      drops.push({ x, y, type: pick(kinds) });
    }
    return { ...field, solution, plan: draft.groups, spare, drops };
  }
}
