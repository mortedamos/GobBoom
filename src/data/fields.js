// Draws a new battlefield each round, as { terrain, rows, huts, gate, entry }. Same letters as
// meadow.js, plus ~ for water, = for a bridge over it, H under a hut and a blank for no floor.
import { FOUND, PER, WAYS } from './gadgets.js';
import { DUNGEON, HUT_CHANCE, HUT_COUNTS, HUT_SIZES, RIVER_CHANCE, TERRAINS } from './tuning.js';

// About 13 by 13 tiles of ground, but anything from square to long and narrow. Never more than
// 20 either way: the relay takes no notice of tiles beyond that.
const AREA = [156, 184];
const SIDE = [10, 16];
const WAS = 139;                     // tiles, when it was decided how much to put in one
// The first rounds stay that size. After them the arenas grow, up to a point.
const growth = (round = 1) => Math.min(0.5, Math.max(0, round - 3) * 0.065);
const SHAPE_CHANCE = 0.5;            // of an arena that isn't a plain rectangle
const PLAIN = ['ship', 'tabletop'];  // terrains that always are one
const LAKE_CHANCE = 0.4;

const WALLS = [['WWW', 'W..'], ['WWW'], ['WWWW'], ['WWW', 'W.W'], ['WW', 'W.', 'WK'], ['W..', '.W.', '..W']];
const CRATES = [['.C.', 'CKC', '.C.'], ['CC', 'CK'], ['CC'], ['CKC']];
const KEGS = [['K.K'], ['K..', '..K'], ['K.', '.K'], ['KK'], ['K'], ['K.K', '...', '.K.']];
const GRAVES = [['C.C', '...', 'C.C'], ['C.C.C'], ['C.C', '...', 'C.K'], ['C.W', '...', 'C.C']];      // crates, drawn as headstones here
const RUINS = [['W.W', '...', 'W.W'], ['WW', 'W.'], ['WWW'], ['W.W.W'], ['WKW'], ['CWC']];       // broken colonnades around idols
const IDOLS = [['C'], ['C.C'], ['CKC'], ['.C.', 'C.C']];
// In the tavern W is the bar, T a table and C a chair, or a stool at the bar.
const BARS = [['WWWWW', 'C.C.C'], ['WWWWWW', '.C.C.C'], ['WWWWW', 'W.C.C'], ['WWWW', 'W..C', 'W...']];
const TABLES = [['.C.', 'CTC', '.C.'], ['CTC'], ['TC', 'C.'], ['.C.', 'CTK'], ['.CC.', 'CTTC', '.CC.'], ['.C', 'CT', '.C']];
// On the ship W is a cannon, always at the rail down either side, T a mast and C cargo.
// Ships are long and narrow: [beam, length].
export const HULLS = [[10, 15], [10, 16], [11, 14], [11, 15], [11, 16], [12, 14], [12, 15]];
const CANNONS = [['W.W'], ['W.W.W'], ['W..W']];
const CARGO = [['CC', 'C.'], ['CC'], ['CKC'], ['.C', 'CC'], ['CCC'], ['CC', 'CK']];
const MASTS = [['T']];
// In the dungeon C is a sarcophagus or an old bookcase and T a pillar.
const CRYPT = [['C.C'], ['C'], ['CC'], ['C.C', '...', 'C.C']];
const PILLARS = [['T..T'], ['T.T', '...', 'T.T'], ['T'], ['T...T']];
const RUBBLE = [['WWW', 'W..'], ['WWWW'], ['WW', 'W.'], ['W.WW'], ['WWW', '..W'], ['WWW', 'W.W']];
// In the factory W is a riveted iron wall, T a boiler and C a crate of cogs. The arrows are conveyor belts.
const BELTS = [['>>>>>'], ['>>>>>>'], ['>>>>'], ['>>>v', '...v', '...v'], ['>>>>>', '.....', '<<<<<']];
const BOILERS = [['T'], ['T.T'], ['TT']];
const COGS = [['CC'], ['CC', 'C.'], ['CKC'], ['C']];
// On the tabletop W is a model castle wall, T a little tree and C a stack of counters. The digits are dice.
const D20 = [['2']];
const DICE = [['6'], ['6'], ['8'], ['4']];
const TREES = [['T'], ['T'], ['T.', '.T'], ['TT']];

// No water in or under these.
const DRY = ['castle', 'tavern', 'ship', 'dungeon', 'factory', 'tabletop'];
const NO_HUTS = ['tavern', 'dungeon', 'factory', 'tabletop'];
// How many of each to put down.
const PLENTY = {
  meadow: [[WALLS, 2], [CRATES, 2], [KEGS, 4], [TREES, 4]],
  winter: [[WALLS, 2], [CRATES, 2], [KEGS, 4], [TREES, 4]],
  graveyard: [[GRAVES, 4], [WALLS, 1], [KEGS, 4], [TREES, 3]],
  jungle: [[RUINS, 4], [IDOLS, 3], [KEGS, 4], [TREES, 4]],
  castle: [[WALLS, 6], [CRATES, 3], [KEGS, 4]],
  tavern: [[BARS, 1], [TABLES, 5], [KEGS, 5]],
  ship: [[CANNONS, 3], [MASTS, 3], [CARGO, 5], [KEGS, 4]],
  dungeon: [[RUBBLE, 4], [PILLARS, 3], [CRYPT, 3], [KEGS, 4]],
  factory: [[BELTS, 4], [WALLS, 1], [BOILERS, 2], [COGS, 3], [KEGS, 5]],
  tabletop: [[D20, 1], [DICE, 3], [WALLS, 2], [CRATES, 2], [TREES, 3], [KEGS, 4]],
};

const ROUND = { '>': 'v', v: '<', '<': '^', '^': '>' };          // a belt turns with its piece
const turned = (s) => [...s[0]].map((_, x) => s.map((row) => ROUND[row[x]] || row[x]).reverse().join(''));

function size(random, last, round, odd) {
  const more = growth(round);
  const most = SIDE[1] + Math.round(more * 8);
  for (;;) {
    const w = SIDE[0] + (odd ? 1 : 0) + Math.floor(random() * (most - SIDE[0] - (odd ? 1 : 0) + 1));
    const area = (AREA[0] + random() * (AREA[1] - AREA[0])) * (1 + more) * (odd ? 1.18 : 1);
    const h = Math.min(most, Math.max(SIDE[0], Math.round(area / w)));
    if (!last || Math.abs(w - last.rows[0].length) >= 2) return [w, h];
  }
}

// Can every open tile be walked to from every other?
function connected(field) {
  const open = [];
  field.forEach((row, y) => row.forEach((c, x) => { if ('.G=<>^vx'.includes(c)) open.push(`${x},${y}`); }));
  const left = new Set(open);
  const edge = [open[0]];
  left.delete(open[0]);
  while (edge.length) {
    const [x, y] = edge.pop().split(',').map(Number);
    for (const k of [`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`]) if (left.delete(k)) edge.push(k);
  }
  return !left.size;
}

// A winding river from one side to the other, one tile wide, with two bridges.
// It is drawn running down the field, then turned on its side half the time.
function river(field, random) {
  const across = random() < 0.5;
  const w = across ? field.length : field[0].length;
  const h = across ? field[0].length : field.length;
  const gx = Math.floor(w / 2);
  const ok = (x) => x >= 2 && x <= w - 3 && Math.abs(x - gx) >= 2;
  const starts = Array.from({ length: w }, (_, x) => x).filter(ok);
  let x = starts[Math.floor(random() * starts.length)];
  const cells = [];
  const straight = [];
  for (let y = 0; y < h; y++) {
    cells.push([x, y]);
    const to = x + (random() < 0.5 ? 1 : -1);
    if (y > 0 && y < h - 1 && random() < 0.35 && ok(to)) cells.push([x = to, y]);
    else if (y > 0 && y < h - 1) straight.push([x, y]);
  }
  const far = straight.filter(([, y]) => y >= h / 2 + 1);
  const near = straight.filter(([, y]) => y <= h / 2 - 1);
  if (!far.length || !near.length) return false;
  const put = ([cx, cy], c) => { if (across) field[cx][cy] = c; else field[cy][cx] = c; };
  for (const c of cells) put(c, '~');
  for (const side of [near, far]) put(side[Math.floor(random() * side.length)], '=');
  return true;
}

// Takes corners, a side or the middle out of a rectangle: L, T, Z, U, O and plus shapes.
function carve(field, random) {
  const [w, h] = [field[0].length, field.length];
  const between = (a, b) => a + Math.floor(random() * (b - a + 1));
  const cut = (x, y, a, b) => { for (let j = y; j < y + b; j++) for (let i = x; i < x + a; i++) field[j][i] = ' '; };
  const corner = (n, a, b) => cut(n % 2 ? w - a : 0, n > 1 ? h - b : 0, a, b);
  const [a, b] = [between(3, Math.max(3, Math.min(6, w - 6))), between(3, Math.max(3, Math.min(6, h - 6)))];
  const n = between(0, 3);
  const small = () => between(2, 3);
  const shapes = {
    L: () => corner(n, a, b),
    T: () => { const [i, j] = [Math.min(3, Math.floor((w - 5) / 2)), Math.min(b, 5)]; corner(n & 2, i, j); corner((n & 2) + 1, i, j); },
    Z: () => { const [i, j] = [small(), small()]; corner(n & 1, i, j); corner(3 - (n & 1), i, j); },
    U: () => { const deep = Math.min(5, Math.floor(h * 0.4)); cut(Math.floor(w / 2) - 1, n & 1 ? 0 : h - deep, 3, deep); },
    O: () => { const [i, j] = [w > 12 ? 4 : w % 2 ? 3 : 2, h > 12 ? 4 : h % 2 ? 3 : 2]; cut(Math.floor((w - i) / 2), Math.floor((h - j) / 2), i, j); },
    plus: () => { for (let i = 0; i < 4; i++) corner(i, 2, 2); },
  };
  const names = Object.keys(shapes);
  shapes[names[Math.floor(random() * names.length)]]();
}

// A pond, clear of the edges, on its own or running into the river.
function lake(field, random, keep) {
  const [w, h] = [field[0].length, field.length];
  for (let tries = 0; tries < 30; tries++) {
    const [a, b] = [2 + Math.floor(random() * 3), 2 + Math.floor(random() * 2)];
    const [x0, y0] = [2 + Math.floor(random() * (w - a - 3)), 2 + Math.floor(random() * (h - b - 3))];
    const cells = [];
    // Big ones lose a corner or two, so that they aren't square.
    for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) if (a * b < 6 || !(i % (a - 1) === 0 && j % (b - 1) === 0) || random() < 0.4) cells.push([x0 + i, y0 + j]);
    if (cells.some(([x, y]) => !'.~'.includes(field[y][x]) || keep.some(([i, j]) => Math.max(Math.abs(i - x), Math.abs(j - y)) < 3))) continue;
    if (cells.some(([x, y]) => [-1, 0, 1].some((j) => [-1, 0, 1].some((i) => '= '.includes(field[y + j]?.[x + i] ?? ' '))))) continue;
    const fresh = cells.filter(([x, y]) => field[y][x] === '.');
    for (const [x, y] of fresh) field[y][x] = '~';
    if (fresh.length && connected(field)) return;
    for (const [x, y] of fresh) field[y][x] = '.';
  }
}

// A place in a wall for a gate, clear of the corners and any river, as { side, at }.
// The far walls are 'right' (along the top row) and 'left' (down the first
// column), as the player sees them; near: the wall opposite that one.
export function opening(field, side, random, near = false) {
  const [w, h] = [field[0].length, field.length];
  const n = side === 'right' ? w : h;
  const edge = !near ? 0 : side === 'right' ? h - 1 : w - 1;
  // Water or no floor, there or a step in, won't do.
  const step = near ? -1 : 1;
  const dry = (i) => [edge, edge + step].every((e) => !'~ '.includes((side === 'right' ? field[e][i] : field[i][e]) ?? '.'));
  const spots = Array.from({ length: n }, (_, i) => i).filter((i) => i >= 2 && i <= n - 3 && [i - 1, i, i + 1].every(dry));
  return { side, at: spots.length ? spots[Math.floor(random() * spots.length)] : -1 };
}
export const doorstep = ({ side, at }, edge) => (side === 'right' ? [at, edge] : [edge, at]);

// Puts down about n gadgets, each where it has room to do something. They are marked on the
// field as X if they are solid, or x for floor to be kept clear.
function contraptions(field, terrain, n, random, keep) {
  const out = [];
  const pick = (list) => list[Math.floor(random() * list.length)];
  const [w, h] = [field[0].length, field.length];
  const free = (x, y) => field[y]?.[x] === '.';
  const clear = (x, y) => free(x, y) && keep.every(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - y)) > 1);
  // How much open floor lies ahead.
  const room = (x, y, dir) => { let i = 1; while (free(x + WAYS[dir][0] * i, y + WAYS[dir][1] * i)) i++; return i - 1; };
  const ahead = (x, y, dir, i = 1) => [x + WAYS[dir][0] * i, y + WAYS[dir][1] * i];
  const best = (x, y) => [0, 1, 2, 3].reduce((a, b) => (room(x, y, b) > room(x, y, a) ? b : a));
  const spot = () => [1 + Math.floor(random() * (w - 2)), 1 + Math.floor(random() * (h - 2))];
  // Each returns the gadget or gadgets, then the tiles to mark as [x, y, letter]; or null if it won't fit there.
  const post = (type) => (x, y) => (WAYS.filter((_, d) => room(x, y, d) >= 2).length >= 3 ? [[{ type, x, y, dir: Math.floor(random() * 4) }], [[x, y, 'X']]] : null);
  const make = {
    bumper: post('bumper'), pillar: post('pillar'), boulder: post('boulder'), gong: post('gong'),
    seesaw(x, y) {
      const dir = Math.floor(random() * 4);
      const end = ahead(x, y, dir);
      if (!clear(...end) || room(...end, dir) < 3) return null;
      // Sometimes with something on it already.
      return [[{ type: 'seesaw', x, y, dir }], [[x, y, 'x'], [...end, random() < 0.5 ? 'K' : 'x'], [...ahead(...end, dir), 'x']]];
    },
    catapult(x, y) {
      const dir = best(x, y);
      return room(x, y, dir) < 4 ? null : [[{ type: 'catapult', x, y, dir }], [[x, y, 'x']]];
    },
    cannon(x, y) {
      const dir = best(x, y);
      return room(x, y, dir) < 4 ? null : [[{ type: 'cannon', x, y, dir }], [[x, y, 'X'], [...ahead(x, y, dir), 'x'], [...ahead(x, y, dir, 2), 'x']]];
    },
    pipe(x, y) {
      for (let i = 0; i < 20; i++) {
        const [a, b] = spot();
        const [d, e] = [best(x, y), best(a, b)];
        if (!clear(a, b) || Math.abs(a - x) + Math.abs(b - y) < 5 || room(x, y, d) < 3 || room(a, b, e) < 3) continue;
        return [[{ type: 'pipe', x, y, dir: d }, { type: 'pipe', x: a, y: b, dir: e }], [[x, y, 'X'], [a, b, 'X'], [...ahead(x, y, d), 'x'], [...ahead(a, b, e), 'x']]];
      }
      return null;
    },
    // From nowhere in particular to a powder keg.
    powder(x, y) {
      const trail = [[x, y]];
      let dir = Math.floor(random() * 4);
      for (let i = 4 + Math.floor(random() * 3); i > 0; i--) {
        if (random() < 0.35) dir = (dir + (random() < 0.5 ? 1 : 3)) % 4;
        const next = ahead(...trail.at(-1), dir);
        if (!clear(...next) || trail.some(([a, b]) => a === next[0] && b === next[1])) break;
        trail.push(next);
      }
      return trail.length < 5 ? null : [trail.slice(0, -1).map(([a, b]) => ({ type: 'powder', x: a, y: b, dir: 0 })), trail.map(([a, b], i) => [a, b, i < trail.length - 1 ? 'x' : 'K'])];
    },
  };
  let bag = [];
  for (let tries = 0; n > 0 && tries < 300; tries++) {
    // One of everything before a second of anything, and only ever one pair of pipes.
    if (!bag.length) bag = FOUND[terrain].filter((t) => t !== 'pipe' || !out.some((g) => g.type === 'pipe'));
    const type = pick(bag);
    const [x, y] = spot();
    const made = clear(x, y) && make[type](x, y);
    if (!made || made[1].some(([a, b, c]) => !(c === 'x' ? free(a, b) : clear(a, b)))) continue;
    for (const [a, b, c] of made[1]) field[b][a] = c;
    if (!connected(field)) { for (const [a, b] of made[1]) field[b][a] = '.'; continue; }
    out.push(...made[0]);
    bag.splice(bag.indexOf(type), 1);
    n--;
  }
  return out;
}

// A new terrain for every field, and all of them before any comes round again.
export function tour(wanted = null) {
  let left = [];
  let now = null;
  return (random, last, terrain, through, round) => {
    if (!left.length) left = TERRAINS.filter((t) => t !== now);
    now = wanted || left.splice(Math.floor(random() * left.length), 1)[0];
    return makeField(random, last, now, null, round);
  };
}

// last: the previous field, so two running never have the same shape.
// wanted: the terrain to use, or nothing for a random one.
// through: the side of the gate the goblin left the last area by, if it is
// coming straight from there. It walks in on the opposite side.
// round: later ones have bigger arenas.
export function makeField(random = Math.random, last = null, wanted = null, through = null, round = 1) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const terrain = wanted || pick(TERRAINS);
  const odd = !PLAIN.includes(terrain) && random() < SHAPE_CHANCE;
  let [w, h] = size(random, last, round, odd);
  // Ships lie side by side, so the way off is over the same side as the way on.
  const beam = terrain === 'ship' && (through || (random() < 0.5 ? 'left' : 'right'));
  if (beam) {
    const [w0, h0] = last ? [last.rows[0].length, last.rows.length] : [0, 0];
    do { [w, h] = pick(HULLS); if (beam === 'right') [w, h] = [h, w]; } while (Math.abs(w - w0) + Math.abs(h - h0) < 2);
  }
  const field = Array.from({ length: h }, () => Array(w).fill('.'));
  if (odd) {
    carve(field, random);
    // Every side still needs somewhere for a gate.
    if (['left', 'right'].some((side) => [false, true].some((near) => opening(field, side, () => 0, near).at < 0)) || !connected(field)) for (const row of field) row.fill('.');
  }
  const wild = !DRY.includes(terrain);
  if (wild && !odd && random() < RIVER_CHANCE) while (!river(field, random));
  // The jungle's pyramid takes one far wall, and can't stand in a river.
  const upstream = field[0].includes('~') ? 'right' : field.some((row) => row[0] === '~') ? 'left' : null;
  const gate = opening(field, (terrain === 'jungle' && upstream) || beam || (random() < 0.5 ? 'left' : 'right'), random);
  const entry = through && opening(field, through, random, true);
  let [gx, gy] = entry ? doorstep(entry, (through === 'right' ? h : w) - 1) : [Math.floor(w / 2), Math.floor(h / 2)];
  const [ox, oy] = doorstep(gate, 0);
  // The middle may be a hole, or too close to one.
  if (field[gy][gx] !== '.') {
    const open = field.flatMap((row, y) => row.map((c, x) => [x, y, c])).filter(([x, y, c]) => c === '.' && Math.max(Math.abs(x - ox), Math.abs(y - oy)) > 3);
    [[gx, gy]] = open.sort((p, q) => Math.hypot(p[0] - gx, p[1] - gy) - Math.hypot(q[0] - gx, q[1] - gy));
  }
  if (wild && random() < LAKE_CHANCE) for (let n = random() < 0.35 ? 2 : 1; n > 0; n--) lake(field, random, [[gx, gy], [ox, oy]]);
  field[gy][gx] = 'G';
  const byBridge = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => field[y + dy]?.[x + dx] === '=');

  const stamp = (shapes) => {
    for (let tries = 0; tries < 40; tries++) {
      let s = pick(shapes);
      for (let i = Math.floor(random() * 4); i > 0; i--) s = turned(s);
      const x0 = Math.floor(random() * (w - s[0].length + 1));
      const y0 = Math.floor(random() * (h - s.length + 1));
      const cells = [];
      s.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') cells.push([x0 + x, y0 + y, c]); }));
      // Leave the goblin elbow room, and don't run into other things.
      if (cells.some(([x, y]) => field[y][x] !== '.' || Math.max(Math.abs(x - gx), Math.abs(y - gy)) < 2 || byBridge(x, y))) continue;
      if (shapes === CANNONS && cells.some(([x, y]) => gate.side === 'right' ? y > 0 && y < h - 1 : x > 0 && x < w - 1)) continue;
      // Nor may anything stand in front of the gate, least of all a hut.
      if (cells.some(([x, y, c]) => Math.max(Math.abs(x - ox), Math.abs(y - oy)) < (c === 'H' ? 3 : 2))) continue;
      // A keg behind a hut couldn't be seen.
      if (cells.some(([x, y, c]) => c === 'K' && [[0, 1], [1, 1], [1, 0]].some(([dx, dy]) => field[y + dy]?.[x + dx] === 'H'))) continue;
      for (const [x, y, c] of cells) field[y][x] = c;
      if (connected(field)) return cells;
      for (const [x, y] of cells) field[y][x] = '.';
    }
  };
  // Huts first, while there is room for the big ones. Nobody builds a shed indoors, or on a table.
  const huts = [];
  for (let n = !NO_HUTS.includes(terrain) && random() < HUT_CHANCE ? pick(HUT_COUNTS) : 0; n > 0; n--) {
    const [a, b] = pick(HUT_SIZES);
    const cells = stamp([Array(b).fill('H'.repeat(a))]);
    if (!cells) continue;
    const [x, y] = cells[0];
    const [x2, y2] = cells.at(-1);
    huts.push({ x, y, w: x2 - x + 1, h: y2 - y + 1 });
  }
  const floor = field.flat().filter((c) => c !== ' ').length;
  const gadgets = contraptions(field, terrain, Math.round(floor / PER), random, [[gx, gy], [ox, oy]]);
  // Bigger arenas need more to fill them, though gadgets do some of that.
  const more = (floor / WAS) * 0.92;
  for (const [shapes, n] of PLENTY[terrain]) for (let i = 0; i < (shapes === MASTS ? n : Math.round(n * more)); i++) stamp(shapes);
  const drawn = { terrain, rows: field.map((row) => row.join('').replace(/[xX]/g, '.')), huts, gadgets, gate, entry };
  if (terrain !== 'dungeon') return drawn;
  // A dungeon comes with its traps already set, and sometimes a chest in plain sight.
  const free = field.flatMap((row, y) => row.map((c, x) => [x, y, c])).filter(([x, y, c]) => c === '.' && [[gx, gy], [ox, oy]].every(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - y)) > 2));
  const take = () => free.splice(Math.floor(random() * free.length), 1)[0];
  drawn.traps = [];
  for (let n = DUNGEON.traps[0] + Math.floor(random() * (DUNGEON.traps[1] - DUNGEON.traps[0] + 1)); n > 0 && free.length; n--) {
    const [x, y] = take();
    drawn.traps.push({ type: pick(['jaws', 'fire', 'ice', 'snare']), x, y });
  }
  if (free.length && random() < DUNGEON.hoard) { const [x, y] = take(); drawn.hoard = { x, y }; }
  return drawn;
}
