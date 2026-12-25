// Draws a new battlefield each round. Same letters as meadow.js.
// About 12 by 12 tiles of ground, but anything from square to long and narrow.
const AREA = [128, 150];
const SIDE = [9, 15];

const WALLS = [['WWW', 'W..'], ['WWW'], ['WWWW'], ['WWW', 'W.W'], ['WW', 'W.', 'WK'], ['W..', '.W.', '..W']];
const CRATES = [['.C.', 'CKC', '.C.'], ['CC', 'CK'], ['CC'], ['CKC']];
const KEGS = [['K.K'], ['K..', '..K'], ['K.', '.K'], ['KK'], ['K'], ['K.K', '...', '.K.']];
const TREES = [['T'], ['T'], ['T.', '.T'], ['TT']];

const turned = (s) => [...s[0]].map((_, x) => s.map((row) => row[x]).reverse().join(''));

function size(random, last) {
  for (;;) {
    const w = SIDE[0] + Math.floor(random() * (SIDE[1] - SIDE[0] + 1));
    const area = AREA[0] + random() * (AREA[1] - AREA[0]);
    const h = Math.min(SIDE[1], Math.max(SIDE[0], Math.round(area / w)));
    if (!last || w !== last[0].length || h !== last.length) return [w, h];
  }
}

// Can every open tile be walked to from every other?
function connected(field) {
  const open = [];
  field.forEach((row, y) => row.forEach((c, x) => { if (c === '.' || c === 'G') open.push(`${x},${y}`); }));
  const left = new Set(open);
  const edge = [open[0]];
  left.delete(open[0]);
  while (edge.length) {
    const [x, y] = edge.pop().split(',').map(Number);
    for (const k of [`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`]) if (left.delete(k)) edge.push(k);
  }
  return !left.size;
}

// last: the previous field, so two rounds running never have the same shape.
export function makeField(random = Math.random, last = null) {
  const [w, h] = size(random, last);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const field = Array.from({ length: h }, () => Array(w).fill('.'));
  const gx = Math.floor(w / 2);
  const gy = Math.floor(h / 2);
  field[gy][gx] = 'G';

  const stamp = (shapes) => {
    for (let tries = 0; tries < 40; tries++) {
      let s = pick(shapes);
      for (let i = Math.floor(random() * 4); i > 0; i--) s = turned(s);
      const x0 = Math.floor(random() * (w - s[0].length + 1));
      const y0 = Math.floor(random() * (h - s.length + 1));
      const cells = [];
      s.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') cells.push([x0 + x, y0 + y, c]); }));
      // Leave the goblin elbow room, and don't run into other things.
      if (cells.some(([x, y]) => field[y][x] !== '.' || Math.max(Math.abs(x - gx), Math.abs(y - gy)) < 2)) continue;
      for (const [x, y, c] of cells) field[y][x] = c;
      if (connected(field)) return;
      for (const [x, y] of cells) field[y][x] = '.';
    }
  };
  for (const [shapes, n] of [[WALLS, 2], [CRATES, 2], [KEGS, 4], [TREES, 4]]) for (let i = 0; i < n; i++) stamp(shapes);
  return field.map((row) => row.join(''));
}
