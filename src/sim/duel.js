// Vs. Puzzle: rivals race through the same rooms, each in a world of their own and in their
// own time. Every few things one of them destroys, a rival gets a few more to destroy, set out
// to suit one bomb, and that bomb with them. First through the last room wins.
//
// All that goes through the relay is what each player tells the others; the relay's order
// decides who was first. No screen here: see main.js and hud.js for that.
import { DUEL, EXPLOSIVES, PUZZLE, THROWABLE, THROW_RANGE } from '../data/tuning.js';
import { cover, makePuzzle, walks } from './puzzle.js';
import { DIRS } from './world.js';

const key = (x, y) => `${x},${y}`;

// Adds a set of things to destroy to a room, and the bomb for it. Returns { type, x, y, dir, tiles },
// or null if there is no room. The goblin can always still walk everywhere it could before.
export function placeSet(w, level = 1, random = w.random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const some = (list, n) => { const from = [...list]; return Array.from({ length: Math.min(n, from.length) }, () => from.splice(Math.floor(random() * from.length), 1)[0]); };
  const between = (a, b) => a + Math.floor(random() * (b - a + 1));
  const kinds = PUZZLE.kinds.filter((k) => k.id !== 'barrel' && level >= k.from).map((k) => k.id);
  const g = w.goblin;
  const free = (x, y) => w.isEmpty(x, y) && !w.belts.has(key(x, y)) && !w.gadgets.powder.has(key(x, y)) && Math.max(Math.abs(x - g.x), Math.abs(y - g.y)) > 1
    && !(w.gateStep[0] === x && w.gateStep[1] === y) && !w.finds.some((f) => f.x === x && f.y === y);
  const before = [...walks(w).keys()];
  for (let n = 0; n < 200; n++) {
    // Whatever fits, once the fancier ones have had their chance.
    const type = n > 120 ? 'gob' : pick(kinds);
    const [x, y] = [between(0, w.w - 1), between(0, w.h - 1)];
    if (!free(x, y) || !before.includes(key(x, y))) continue;
    const dir = type === 'rocket' ? pick(DIRS) : null;
    let tiles;
    let letters = ['crate'];
    if (dir) {
      const line = [];
      for (const [a, b] of cover(type, x, y, dir)) { if (!free(a, b)) break; line.push([a, b]); }
      if (line.length < 4) continue;
      tiles = some(line, between(3, 4));
      letters = ['tree', 'tree', 'crate'];
    } else if (type === 'cross') {
      const arms = DIRS.map(([i, j]) => { const arm = []; for (let d = 1; d <= EXPLOSIVES.cross.reach && free(x + i * d, y + j * d); d++) arm.push([x + i * d, y + j * d]); return arm; }).filter((a) => a.length > 1);
      if (arms.length < 3) continue;
      tiles = arms.map((arm) => pick(arm.slice(1)));
    } else {
      const ring = cover(type, x, y).filter(([a, b]) => (a !== x || b !== y) && free(a, b));
      if (ring.length < (type === 'fire' ? 5 : 3)) continue;
      tiles = some(ring, type === 'fire' ? 4 : 3);
      if (type === 'fire') letters = ['tree', 'tree', 'crate'];
    }
    const shape = tiles.map(([a, b]) => ({ x: a, y: b, type: pick(letters) }));
    const undo = () => { for (const t of shape) w.obstacles.delete(key(t.x, t.y)); };
    for (const t of shape) w.place('obstacle', t.type, t.x, t.y);
    const paths = walks(w);
    const range = EXPLOSIVES[type].range ?? THROW_RANGE;
    const walkable = before.every((at) => paths.has(at) || shape.some((t) => key(t.x, t.y) === at));
    const from = !dir && [...paths.keys()].some((at) => {
      const [a, b] = at.split(',').map(Number);
      return at !== key(x, y) && Math.hypot(a - x, b - y) <= range && w.clearThrow(x, y, { x: a, y: b });
    });
    if (!walkable || !(dir ? paths.has(key(x, y)) : from)) { undo(); continue; }
    w.ammo[type] = (w.ammo[type] || 0) + 1;
    w.unlocked = THROWABLE.filter((id) => id === type || w.unlocked.includes(id));
    const set = { type, x, y, dir, tiles: shape };
    w.emit('delivery', { set });
    return set;
  }
  return null;
}

// What a room looks like from afar, in letters.
export function sketch(w) {
  return Array.from({ length: w.h }, (_, y) => Array.from({ length: w.w }, (_, x) => (
    w.goblin.x === x && w.goblin.y === y ? 'G' : w.obstacleAt(x, y) && !w.gadgets.solidAt(x, y) ? '#' : w.bombAt(x, y) ? 'o' : '.')).join('')).join('/');
}

export class Duel {
  // seeded(seed): a run of random numbers. send(act): to everyone, this player included.
  // source: another racer's on this computer, as the rooms are the same and take a while to draw.
  constructor({ seed, players, seat, send, seeded, source = null }) {
    Object.assign(this, { send, seat, count: 0, waiting: [], over: null, pause: 0 });
    this.players = players.map((p) => ({ ...p, room: 1, left: 0, full: 0, map: '', gone: false }));
    this.me = this.players.find((p) => p.seat === seat);
    // Everyone draws the same rooms, whatever else has happened to them.
    const drawn = new Map();
    const draw = (random, last, wanted, through, n) => makePuzzle(seeded((seed + n * 7919) % 2147483646 + 1), this.level(n), last, null, through);
    this.source = source || ((...how) => { const n = how[4]; if (!drawn.has(n)) drawn.set(n, draw(...how)); return drawn.get(n); });
  }
  level(n) { return DUEL.levels[Math.min(n, DUEL.levels.length) - 1]; }
  get rivals() { return this.players.filter((p) => p !== this.me && !p.gone); }
  get toGo() { return DUEL.every - this.count; }

  // Something of mine was destroyed. Returns the rival who pays for it, if one does.
  broke() {
    if (this.over || ++this.count < DUEL.every) return null;
    this.count = 0;
    // Whoever is furthest along, so there is always a chance to catch up.
    const to = this.rivals.reduce((best, p) => (!best || p.room > best.room || (p.room === best.room && p.left < best.left) ? p : best), null);
    if (to) this.send({ kind: 'set', to: to.seat });
    return to;
  }
  solved(n) { if (n >= DUEL.rooms && !this.over) this.send({ kind: 'done' }); }

  // How far through all the rooms someone is, from 0 to 1.
  progress(p) { return p === this.over ? 1 : (p.room - 1 + (p.full ? 1 - p.left / p.full : 0)) / DUEL.rooms; }

  // From the relay. Returns { set: who sent it }, { winner }, { left: who } or { heard: who,
  // blasts, broke }, when there is something to show or hear.
  hear({ t, seat, act }) {
    const p = this.players.find((q) => q.seat === seat);
    if (!p || this.over) return null;
    if (t === 'gone') {
      p.gone = true;
      return this.players.filter((q) => !q.gone).length === 1 ? this.end(this.players.find((q) => !q.gone)) : { left: p };
    }
    if (act?.kind === 'done') return this.end(p);
    if (act?.kind === 'set' && act.to === this.seat && p !== this.me) { this.waiting.push(p); return { set: p }; }
    if (act?.kind === 'room' && Number.isInteger(act.n) && Number.isInteger(act.left) && typeof act.map === 'string' && /^[.G#o/]{0,280}$/.test(act.map)) {
      const was = { ...p };
      Object.assign(p, { room: Math.max(1, Math.min(DUEL.rooms, act.n)), left: Math.max(0, act.left), map: act.map });
      p.full = p.room === was.room ? Math.max(was.full, p.left) : p.left;
      if (p === this.me || !was.map) return null;
      // What must have gone off since they last said.
      const moved = p.room !== was.room;
      const bombs = (map) => map.split('o').length - 1;
      const broke = Math.max(0, was.left - (moved ? 0 : p.left));
      const blasts = Math.max(broke ? 1 : 0, bombs(was.map) - (moved ? 0 : bombs(p.map)));
      if (blasts) return { heard: p, blasts, broke };
    }
    return null;
  }
  end(winner) { this.over = winner; return { winner }; }

  // Every frame. What was sent arrives once nothing is going on, one set at a time.
  update(dt, w) {
    this.pause -= dt;
    if (this.over || !w.planning || w.decided || w.queued) return;
    const now = `${w.round} ${sketch(w)}`;
    if (now !== this.told) {
      this.told = now;
      this.send({ kind: 'room', n: Math.min(DUEL.rooms, w.round), left: w.toDestroy, map: sketch(w) });
    }
    if (this.waiting.length && this.pause <= 0) { this.waiting.shift(); this.pause = 1.2; placeSet(w, this.level(w.round)); }
  }
}
