// Levels made in the Sandbox: what one is, and a careful reading of ones from files.
import { BOSSES } from './bosses.js';
import { GADGETS, WAYS } from './gadgets.js';
import { ENEMIES, EXPLOSIVES, TERRAINS } from './tuning.js';

export const SIZE = { least: 5, most: 18, start: [11, 10] };
// Letters a level can be made of. ' ' is no floor at all; the rest are as in fields.js.
export const PIECES = '. TCW~=<>^v2468';
export const FOES = Object.keys(ENEMIES).filter((id) => !['boss', 'witch'].includes(id));
export const MOST_FOES = 24;

export const newLevel = (terrain = 'meadow') => ({
  game: 'gobboom', kind: 'level', v: 1, name: 'My level', terrain,
  rows: Array.from({ length: SIZE.start[1] }, () => '.'.repeat(SIZE.start[0])),
  start: [Math.floor(SIZE.start[0] / 2), SIZE.start[1] - 2], huts: [], gadgets: [], foes: [], bombs: [],
});

const whole = (n, least, most) => Number.isInteger(n) && n >= least && n <= most;
// A clean copy, or null. Anything standing where it can't is left out.
export function readLevel(l) {
  if (l?.game !== 'gobboom' || l.kind !== 'level' || l.v !== 1 || !TERRAINS.includes(l.terrain)) return null;
  const { rows } = l;
  if (!Array.isArray(rows) || !whole(rows.length, SIZE.least, SIZE.most)) return null;
  if (!rows.every((r) => typeof r === 'string' && whole(r.length, SIZE.least, SIZE.most) && r.length === rows[0].length && [...r].every((c) => PIECES.includes(c)))) return null;
  const [w, h] = [rows[0].length, rows.length];
  const at = (x, y) => (whole(x, 0, w - 1) && whole(y, 0, h - 1) ? rows[y][x] : ' ');
  if (!Array.isArray(l.start) || at(...l.start) !== '.') return null;
  const taken = new Set([l.start.join()]);
  const free = (x, y) => at(x, y) === '.' && !taken.has(`${x},${y}`);
  const list = (all) => (Array.isArray(all) ? all.filter((o) => o && typeof o === 'object') : []);
  const huts = [];
  for (const { x, y, w: a, h: b } of list(l.huts)) {
    if (![[1, 1], [2, 1], [1, 2], [2, 2], [3, 2], [2, 3]].some(([i, j]) => i === a && j === b)) continue;
    const cells = Array.from({ length: a * b }, (_, i) => [x + (i % a), y + Math.floor(i / a)]);
    if (!cells.every((c) => free(...c))) continue;
    for (const c of cells) taken.add(c.join());
    huts.push({ x, y, w: a, h: b });
  }
  // Powder, seesaws and catapults are part of the floor: anything may stand on those.
  const gadgets = [];
  for (const { type, x, y, dir } of list(l.gadgets)) {
    if (!Object.hasOwn(GADGETS, type) || !whole(dir, 0, 3)) continue;
    const cells = [[x, y], ...(type === 'seesaw' ? [[x + WAYS[dir][0], y + WAYS[dir][1]]] : [])];
    if (!cells.every(([a, b]) => free(a, b)) || gadgets.some((g) => cells.some(([a, b]) => g.cells.some(([c, d]) => a === c && b === d)))) continue;
    gadgets.push({ type, x, y, dir, cells });
    if (!['seesaw', 'catapult', 'powder'].includes(type)) for (const c of cells) taken.add(c.join());
  }
  // Pipes only work in pairs.
  const pipes = gadgets.filter((g) => g.type === 'pipe');
  if (pipes.length % 2) gadgets.splice(gadgets.indexOf(pipes.at(-1)), 1);
  for (const g of gadgets) delete g.cells;
  // Bombs may ride on conveyor belts too.
  const put = (all, kinds, on = '.') => list(all).filter(({ type, x, y }) => {
    if (!kinds.includes(type) || !on.includes(at(x, y)) || taken.has(`${x},${y}`)) return false;
    taken.add(`${x},${y}`);
    return true;
  }).map(({ type, x, y }) => ({ type, x, y }));
  const foes = put(l.foes, [...FOES, ...Object.keys(BOSSES)]).slice(0, MOST_FOES);
  const bombs = put(l.bombs, Object.keys(EXPLOSIVES).filter((id) => !['rocket', 'fireball', 'shell', 'shroom'].includes(id)), '.<>^v');
  const name = typeof l.name === 'string' ? l.name.trim().slice(0, 30) : '';
  return { game: 'gobboom', kind: 'level', v: 1, name: name || 'Untitled', terrain: l.terrain, rows: [...rows], start: [...l.start], huts, gadgets, foes, bombs };
}
// As the rules want it.
export function fieldOf(level) {
  const rows = [...level.rows];
  const [x, y] = level.start;
  rows[y] = `${rows[y].slice(0, x)}G${rows[y].slice(x + 1)}`;
  return { terrain: level.terrain, rows, huts: level.huts, gadgets: level.gadgets, foes: level.foes, lying: level.bombs };
}
