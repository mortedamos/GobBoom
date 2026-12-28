// Draws an endless run of puzzles: obstacles set out to suit the shapes of a few
// bombs, and those bombs to clear them with. Every puzzle is beaten here, by the
// real rules, before the player sees it. Then come a few spares, for mistakes.
import { doorstep, HULLS, opening } from '../data/fields.js';
import { EXPLOSIVES, PUZZLE, TERRAINS, THROW_RANGE } from '../data/tuning.js';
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
    Object.assign(this, { w, h, random, cells: new Map(), keep: new Set(), groups: [] });
  }
  in(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  free(x, y) { return this.in(x, y) && !this.cells.has(key(x, y)) && !this.keep.has(key(x, y)); }
  pick(list) { return list[Math.floor(this.random() * list.length)]; }
  some(list, n) { const from = [...list]; return Array.from({ length: Math.min(n, from.length) }, () => from.splice(Math.floor(this.random() * from.length), 1)[0]); }
  between(a, b) { return a + Math.floor(this.random() * (b - a + 1)); }
  put(tiles, letters) { for (const [x, y] of tiles) this.cells.set(key(x, y), this.pick(letters)); }
  hold(tiles) { for (const [x, y] of tiles) if (this.in(x, y) && !this.cells.has(key(x, y))) this.keep.add(key(x, y)); }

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
    if (!this.groups.length) return false;
    const group = this.pick(this.groups);
    const from = this.pick(group.links);
    const spots = cover(from.type, from.x, from.y, from.dir).filter(([a, b]) => this.in(a, b) && !this.cells.has(key(a, b))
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
// nothing stood in the way.
function danger(w, { type, x, y, dir }) {
  const hit = new Set();
  const lit = new Set();
  const queue = [{ type, x, y, dir }];
  for (const b of queue) for (const [a, c] of cover(b.type, b.x, b.y, b.dir)) {
    hit.add(key(a, c));
    for (const o of w.bombs) if (o.x === a && o.y === c && !lit.has(o)) { lit.add(o); queue.push(o); }
  }
  return hit;
}

// Walks up, throws, and gets clear. False if there is no safe way to do it.
function carryOut(w, step, moves) {
  const { type, x, y, dir } = step;
  const { fuse, range = THROW_RANGE, solid } = EXPLOSIVES[type];
  const risky = fuse === null ? new Set() : danger(w, step);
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
    if ((sx === x && sy === y) || Math.hypot(sx - x, sy - y) > range || !w.canLand(type, x, y) || !w.clearThrow(x, y, { x: sx, y: sy })) continue;
    for (const [to, away] of walks(w, { x: sx, y: sy }, fuse || 0, solid ? key(x, y) : null)) {
      if (!risky.has(to)) { best = { path, away }; break; }
    }
  }
  if (!best) return false;
  const go = (d) => { moves.push({ move: d }); w.press(d); return idle(w); };
  for (const d of best.path) if (!go(d)) return false;
  if (!w.throws && !go(null)) return false;           // one throw a turn
  const [tx, ty] = dir ? [x + dir[0], y + dir[1]] : [x, y];
  if (!w.throwNow(type, tx, ty)) return false;
  moves.push({ type, x: tx, y: ty });
  if (!idle(w)) return false;
  for (const d of best.away) if (w.phase === 'play' && !go(d)) return false;
  while (w.phase === 'play' && (w.fires.length || w.bombs.some((b) => b.fuse !== null))) if (!go(null)) return false;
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

// ---- the next puzzle ----
// level counts from 1. last, wanted and through are as for makeField.
export function makePuzzle(random = Math.random, level = 1, last = null, wanted = null, through = null) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  // A change of scene every few puzzles.
  const stay = last && (level - 1) % PUZZLE.scenery;
  const terrain = wanted || (stay ? last.terrain : pick(TERRAINS.filter((t) => t !== last?.terrain)));
  const known = PUZZLE.kinds.filter((k) => level >= k.from);
  for (let tries = 0; ; tries++) {
    const count = Math.max(2, PUZZLE.bombs(level) - Math.floor(tries / 80));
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
    while (kinds.length < count) kinds.push(pick(known).id);
    if (known.length > 1 && new Set(kinds).size < 2) continue;
    const roots = kinds.filter((k) => k !== 'barrel');
    const barrels = kinds.length - roots.length;
    if (!roots.length || barrels > roots.length + 1) continue;
    const kegs = level >= PUZZLE.kegs ? Math.floor(random() * 3) : 0;
    const fit = (make) => { for (let n = 0; n < 40; n++) if (make()) return true; return false; };
    if (!roots.every((t) => fit(() => draft.root(t)))) continue;
    if (!Array.from({ length: barrels }).every(() => fit(() => draft.link('barrel')))) continue;
    for (let n = 0; n < kegs; n++) fit(() => draft.link('keg'));

    for (const [at, c] of draft.cells) { const [x, y] = at.split(',').map(Number); bare[y][x] = c; }
    bare[start[1]][start[0]] = 'G';
    const supply = {};
    for (const k of kinds) supply[k] = (supply[k] || 0) + 1;
    const field = { terrain, rows: bare.map((r) => r.join('')), gate, entry, supply };
    const solution = solve(field, draft.groups);
    if (!solution) continue;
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
    return { ...field, solution, spare, drops };
  }
}
