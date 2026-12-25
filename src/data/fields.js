// Draws a new battlefield each round, as { terrain, rows, huts, gate, entry }. Same letters as
// meadow.js, plus ~ for river, = for a bridge over it and H under a hut.
import { HUT_CHANCE, HUT_COUNTS, HUT_SIZES, RIVER_CHANCE, TERRAINS } from './tuning.js';

// About 12 by 12 tiles of ground, but anything from square to long and narrow.
const AREA = [128, 150];
const SIDE = [9, 15];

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
export const HULLS = [[9, 14], [9, 15], [10, 13], [10, 14], [10, 15], [11, 13], [11, 14]];
const CANNONS = [['W.W'], ['W.W.W'], ['W..W']];
const CARGO = [['CC', 'C.'], ['CC'], ['CKC'], ['.C', 'CC'], ['CCC'], ['CC', 'CK']];
const MASTS = [['T']];
const TREES = [['T'], ['T'], ['T.', '.T'], ['TT']];

// How many of each to put down.
const PLENTY = {
  meadow: [[WALLS, 2], [CRATES, 2], [KEGS, 4], [TREES, 4]],
  winter: [[WALLS, 2], [CRATES, 2], [KEGS, 4], [TREES, 4]],
  graveyard: [[GRAVES, 4], [WALLS, 1], [KEGS, 4], [TREES, 3]],
  jungle: [[RUINS, 4], [IDOLS, 3], [KEGS, 4], [TREES, 4]],
  castle: [[WALLS, 6], [CRATES, 3], [KEGS, 4]],
  tavern: [[BARS, 1], [TABLES, 5], [KEGS, 5]],
  ship: [[CANNONS, 3], [MASTS, 3], [CARGO, 5], [KEGS, 4]],
};

const turned = (s) => [...s[0]].map((_, x) => s.map((row) => row[x]).reverse().join(''));

function size(random, last) {
  for (;;) {
    const w = SIDE[0] + Math.floor(random() * (SIDE[1] - SIDE[0] + 1));
    const area = AREA[0] + random() * (AREA[1] - AREA[0]);
    const h = Math.min(SIDE[1], Math.max(SIDE[0], Math.round(area / w)));
    if (!last || Math.abs(w - last.rows[0].length) >= 2) return [w, h];
  }
}

// Can every open tile be walked to from every other?
function connected(field) {
  const open = [];
  field.forEach((row, y) => row.forEach((c, x) => { if (c === '.' || c === 'G' || c === '=') open.push(`${x},${y}`); }));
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

// A place in a wall for a gate, clear of the corners and any river, as { side, at }.
// The far walls are 'right' (along the top row) and 'left' (down the first
// column), as the player sees them; near: the wall opposite that one.
export function opening(field, side, random, near = false) {
  const [w, h] = [field[0].length, field.length];
  const n = side === 'right' ? w : h;
  const edge = !near ? 0 : side === 'right' ? h - 1 : w - 1;
  const dry = (i) => (side === 'right' ? field[edge][i] : field[i][edge]) !== '~';
  const spots = Array.from({ length: n }, (_, i) => i).filter((i) => i >= 2 && i <= n - 3 && [i - 1, i, i + 1].every(dry));
  return { side, at: spots[Math.floor(random() * spots.length)] };
}
export const doorstep = ({ side, at }, edge) => (side === 'right' ? [at, edge] : [edge, at]);

// A new terrain for every field, and all of them before any comes round again.
export function tour(wanted = null) {
  let left = [];
  let now = null;
  return (random, last) => {
    if (!left.length) left = TERRAINS.filter((t) => t !== now);
    now = wanted || left.splice(Math.floor(random() * left.length), 1)[0];
    return makeField(random, last, now);
  };
}

// last: the previous field, so two running never have the same shape.
// wanted: the terrain to use, or nothing for a random one.
// through: the side of the gate the goblin left the last area by, if it is
// coming straight from there. It walks in on the opposite side.
export function makeField(random = Math.random, last = null, wanted = null, through = null) {
  let [w, h] = size(random, last);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const terrain = wanted || pick(TERRAINS);
  // Ships lie side by side, so the way off is over the same side as the way on.
  const beam = terrain === 'ship' && (through || (random() < 0.5 ? 'left' : 'right'));
  if (beam) {
    const [w0, h0] = last ? [last.rows[0].length, last.rows.length] : [0, 0];
    do { [w, h] = pick(HULLS); if (beam === 'right') [w, h] = [h, w]; } while (Math.abs(w - w0) + Math.abs(h - h0) < 2);
  }
  const field = Array.from({ length: h }, () => Array(w).fill('.'));
  if (!['castle', 'tavern', 'ship'].includes(terrain) && random() < RIVER_CHANCE) while (!river(field, random));
  // The jungle's pyramid takes one far wall, and can't stand in a river.
  const upstream = field[0].includes('~') ? 'right' : field.some((row) => row[0] === '~') ? 'left' : null;
  const gate = opening(field, (terrain === 'jungle' && upstream) || beam || (random() < 0.5 ? 'left' : 'right'), random);
  const entry = through && opening(field, through, random, true);
  const [gx, gy] = entry ? doorstep(entry, (through === 'right' ? h : w) - 1) : [Math.floor(w / 2), Math.floor(h / 2)];
  const [ox, oy] = doorstep(gate, 0);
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
  // Huts first, while there is room for the big ones. Nobody builds a shed indoors.
  const huts = [];
  for (let n = terrain !== 'tavern' && random() < HUT_CHANCE ? pick(HUT_COUNTS) : 0; n > 0; n--) {
    const [a, b] = pick(HUT_SIZES);
    const cells = stamp([Array(b).fill('H'.repeat(a))]);
    if (!cells) continue;
    const [x, y] = cells[0];
    const [x2, y2] = cells.at(-1);
    huts.push({ x, y, w: x2 - x + 1, h: y2 - y + 1 });
  }
  for (const [shapes, n] of PLENTY[terrain]) for (let i = 0; i < n; i++) stamp(shapes);
  return { terrain, rows: field.map((row) => row.join('')), huts, gate, entry };
}
