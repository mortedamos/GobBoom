import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { makePuzzle } from '../src/sim/puzzle.js';
import { EXPLOSIVES, PUZZLE, TERRAINS, THROWABLE } from '../src/data/tuning.js';
import { GADGETS } from '../src/data/gadgets.js';
import { readSave } from '../src/saves.js';
import { of, randomizer, settle, turn } from './play.js';

const puzzle = (rows, supply, more = {}) => new World({ terrain: 'meadow', rows, supply, ...more }, { mode: 'puzzle' });
const draw = (random) => (r, last, terrain, through, level) => makePuzzle(random, level, last, null, through);
const total = (supply) => Object.values(supply).reduce((a, b) => a + b);
function follow(w, solution, dt) {
  const events = [];
  for (const s of solution) {
    if (w.phase !== 'play') break;
    if (s.turn) { assert.ok(w.turnNow(...s.turn), 'a turn in the answer is refused'); continue; }
    if (s.type) assert.ok(w.throwNow(s.type, s.x, s.y), 'a throw in the answer is refused'); else w.press(s.move);
    events.push(...settle2(w, dt));
  }
  return events;
}
// Until the player can act, the puzzle is solved, or it is lost.
function settle2(w, dt = 1 / 60) {
  const events = w.drain();
  for (let i = 0; i < 6000 && !((w.myTurn && !w.queued && !w.flying) || w.phase !== 'play' || (w.over && !w.liveChains.size)); i++) {
    w.update(dt);
    events.push(...w.drain());
  }
  return events;
}

test('every puzzle can be solved with the bombs it comes with, with a few to spare', () => {
  const { random } = randomizer(5);
  const used = new Set();
  const seen = new Set();
  let last = null;
  let slowest = 0;
  let hidden = 0;
  for (let i = 0; i < 200; i++) {
    const level = 1 + (i % 50);
    const t0 = performance.now();
    const p = makePuzzle(random, level, last, null, i % 3 ? 'right' : null);
    slowest = Math.max(slowest, performance.now() - t0);
    last = p;
    seen.add(p.terrain);
    Object.keys(p.supply).forEach((id) => { used.add(id); assert.ok(level >= PUZZLE.kinds.find((k) => k.id === id).from); });
    if (level >= PUZZLE.kinds[1].from) assert.ok(Object.keys(p.supply).length > 1, 'only one kind of bomb');
    const fresh = PUZZLE.kinds.find((k) => k.from === level);
    if (fresh) assert.ok(p.supply[fresh.id], `puzzle ${level} should bring in ${fresh.id}`);
    const w = new World(p, { mode: 'puzzle' });
    assert.ok(w.toDestroy >= 2 * (total(p.supply) - p.spare.length) - 1, 'too bare');
    assert.ok(w.unlocked.every((id) => w.ammo[id] > 0));
    settle2(w);
    const events = follow(w, p.solution, 1 / [60, 30, 144][i % 3]);      // on any screen
    assert.equal(w.phase, 'ending', `${p.rows.join('\n')} at ${i % 3}`);
    assert.equal(w.toDestroy, 0);
    assert.equal(p.spare.length, PUZZLE.spare(level));
    assert.ok(p.spare.length >= 3);
    const found = of(events, 'found').map((e) => e.find.type);
    for (const id of w.unlocked) assert.equal(w.ammo[id], [...p.spare, ...found].filter((s) => s === id).length);
    assert.ok(p.drops.length <= PUZZLE.drops(level) && p.drops.every((d) => p.supply[d.type] && 'CTW'.includes(p.rows[d.y][d.x])));
    hidden += p.drops.length;
    assert.equal(of(events, 'areaWon').length, 1);
    assert.ok(w.score > 0 && !w.over);
  }
  assert.deepEqual([...used].sort(), PUZZLE.kinds.map((k) => k.id).sort());
  assert.equal(seen.size, TERRAINS.length);
  assert.ok(hidden > 350, `only ${hidden} bombs hidden`);
  console.log(`${hidden} bombs hidden in 200 puzzles, slowest puzzle ${slowest.toFixed(0)} ms`);
});

test('bombs are not given back, and nothing grows back', () => {
  const w = puzzle(['G..C.', '.....', 'C....'], { gob: 3 });
  settle(w);
  w.throwNow('gob', 2, 0);
  settle(w);
  for (let i = 0; i < 20; i++) turn(w);
  assert.equal(w.ammo.gob, 2);
  assert.equal(w.obstacles.size, 1);
  assert.ok(!w.over);
});

test('running out of bombs loses, but not while something may still go off', () => {
  const w = puzzle(['G..C.', '.....', 'C....'], { gob: 1 });
  settle(w);
  w.throwNow('gob', 2, 0);
  settle(w);
  turn(w);
  assert.ok(!w.over, 'the fuse is still burning');
  const e = turn(w);
  assert.equal(w.failed, 'empty');
  assert.equal(of(e, 'kaput').length, 1);
  assert.ok(!w.dead);
});

test('an obstacle can drop a bomb, which keeps the puzzle alive while it can be reached', () => {
  const field = ['G..C.', '.....', 'C....'];
  const drops = [{ x: 3, y: 0, type: 'gob' }];
  const w = puzzle(field, { gob: 1 }, { drops });
  settle(w);
  w.throwNow('gob', 2, 0);
  settle(w);
  turn(w);
  const e = turn(w);
  assert.equal(of(e, 'bombDrop').length, 1);
  assert.ok(!w.over && w.myTurn);
  for (let i = 0; i < 30; i++) turn(w);
  assert.equal(w.finds.length, 1, 'it stays until it is fetched');
  for (let i = 0; i < 3; i++) turn(w, [1, 0]);
  assert.equal(w.ammo.gob, 1);
  assert.equal(w.finds.length, 0);
  assert.ok(w.retry());
  assert.deepEqual([w.finds, w.ammo.gob], [[], 1]);

  // A barrel has nothing to light it.
  const lone = puzzle(field, { gob: 1 }, { drops: [{ x: 3, y: 0, type: 'barrel' }] });
  settle(lone);
  lone.throwNow('gob', 2, 0);
  settle(lone);
  turn(lone); turn(lone);
  assert.equal(lone.failed, 'empty', 'a barrel alone is no use');

  const shut = puzzle(['G..W.', '...WW'], { gob: 1 });
  shut.ammo.gob = 0;
  shut.finds.push({ id: 99, type: 'gob', x: 4, y: 0 });
  assert.ok(shut.spent, 'walled in, it is no help');
  shut.finds[0].x = 2;
  assert.ok(!shut.spent);
});

test('barrels with nothing to light them count as running out', () => {
  const w = puzzle(['G...W', '.....'], { rocket: 1, barrel: 2 });
  settle(w);
  w.throwNow('rocket', 0, 1);
  settle2(w);
  w.press(null);
  settle2(w);
  assert.equal(w.failed, 'empty');
});

test('one hit from your own bomb loses, even if it clears the last obstacle', () => {
  const w = puzzle(['G....', '.C...', '.....'], { gob: 2 });
  settle(w);
  w.throwNow('gob', 0, 1);
  settle(w);
  turn(w); turn(w);
  assert.equal(w.obstacles.size, 0);
  assert.equal(w.failed, 'blast');
  assert.ok(w.dead);
});

test('trying again brings back the obstacles, the bombs and the old score', () => {
  const { random } = randomizer(12);
  const w = new World(draw(random), { mode: 'puzzle', random });
  settle2(w);
  follow(w, w.drawn.solution);
  for (let i = 0; i < 3000 && !(w.round === 2 && w.phase === 'play'); i++) w.update(1 / 60);
  assert.equal(w.round, 2);
  assert.ok(w.myTurn && w.entry && !w.foes.list.length);
  const { score } = w;
  const { rows, supply } = w.drawn;
  const n = w.obstacles.size;
  assert.ok(score > 0);
  w.score += 500;
  for (const id of w.unlocked) w.ammo[id] = 0;
  settle2(w);
  w.press(null);
  settle2(w);
  assert.equal(w.failed, 'empty');
  assert.ok(w.retry());
  assert.equal(w.score, score);
  assert.equal(w.obstacles.size, n);
  assert.deepEqual([w.drawn.rows, w.ammo, w.over, w.round], [rows, supply, false, 2]);
  settle2(w);
  follow(w, w.drawn.solution);
  assert.equal(w.phase, 'ending');
});

test('the number shown on an obstacle is how many bombs it really takes', () => {
  const huts = { 1: [1, 1], 2: [2, 1], 4: [2, 2], 6: [3, 2] };
  const things = [['T'], ['C'], ['W'], ...Object.values(huts).map((size) => ['.', size])];
  for (const [letter, size] of things) for (const type of THROWABLE) {
    const rows = ['.........', '.........', `....${letter}....`, '.........', '.........', 'G.......C'];
    const w = new World({ terrain: 'meadow', rows, supply: { [type]: 9 }, ...(size && { huts: [{ x: 4, y: 2, w: size[0], h: size[1] }] }) }, { mode: 'puzzle' });
    const thing = w.obstacleAt(4, 2);
    const count = w.countFor(type, thing);
    if (!EXPLOSIVES[type].power) { assert.equal(count, 0); continue; }
    let used = 0;
    while (w.obstacleAt(4, 2) === thing && used < 9) {
      assert.equal(w.countFor(type, thing), count - used, `${type} on ${thing.type} ${size || ''} after ${used}`);
      w.detonate({ id: 900 + used++, type, x: 3, y: 2, dir: [1, 0], chain: null, own: true, by: w.me });
      settle(w);
      for (let i = 0; i < 4 && w.fires.length; i++) turn(w);
    }
    assert.equal(used, count, `${type} on ${thing.type} ${size || ''}`);
  }
});

// Plays a puzzle's answer. Returns the world and everything that happened.
function answer(p) {
  const w = new World(p, { mode: 'puzzle' });
  const events = settle2(w);
  for (const s of p.solution) {
    if (w.phase !== 'play' || w.over) break;
    if (s.turn) { w.turnNow(...s.turn); continue; }
    if (s.type) { if (!w.throwNow(s.type, s.x, s.y)) break; } else w.press(s.move);
    events.push(...settle2(w));
  }
  return { w, events };
}

test('each gadget is brought in by a puzzle of its own, whose answer uses it and would not do without', () => {
  assert.deepEqual(PUZZLE.gadgets.map((g) => g.id).sort(), Object.keys(GADGETS).sort());
  const from = [...PUZZLE.kinds, ...PUZZLE.gadgets].map((k) => k.from);
  assert.equal(new Set([...from, PUZZLE.kegs]).size, from.length + 1, 'one new thing at a time');
  for (const { id, from: level } of PUZZLE.gadgets) for (let seed = 1; seed <= 12; seed++) {
    const p = makePuzzle(randomizer(seed * 977 + level).random, level, null, TERRAINS[seed % TERRAINS.length]);
    assert.equal(p.fresh, id);
    assert.deepEqual([...new Set(p.gadgets.map((g) => g.type))], [id]);
    const { w, events } = answer(p);
    assert.equal(w.phase, 'ending', `${id} ${seed}`);
    if (id === 'gong') assert.equal(of(events, 'gonged').length, 1);
    else assert.ok(of(events, 'trick').some((t) => t.kind === id), `${id} ${seed} does nothing`);
    if (id !== 'gong') assert.notEqual(answer({ ...p, gadgets: [] }).w.phase, 'ending', `${id} ${seed} is not needed`);
  }
});

test('later puzzles have several gadgets, and chains of them', () => {
  const most = (level) => Math.max(...Array.from({ length: 12 }, (_, seed) => {
    const p = makePuzzle(randomizer(seed * 31 + level).random, level);
    return Math.max(0, ...of(answer(p).events, 'trick').map((t) => t.tricks));
  }));
  assert.ok(most(18) >= 1);
  assert.ok(most(28) >= 2, 'two in one chain');
  assert.ok(most(46) >= 2);
  const kinds = (level) => new Set(Array.from({ length: 120 }, (_, seed) => makePuzzle(randomizer(seed * 53 + level).random, level).gadgets.map((g) => g.type)).flat());
  assert.equal(kinds(30).size, Object.keys(GADGETS).length);
});

test('advanced puzzles need gadgets turned, and early ones never do', () => {
  const at = (level, seed) => makePuzzle(randomizer(seed * 41 + level).random, level);
  const turned = (p) => new Set(p.solution.filter((s) => s.turn).map((s) => s.turn.join()));
  for (let level = 1; level < PUZZLE.twist; level++) for (let seed = 1; seed <= 4; seed++) assert.equal(turned(at(level, seed)).size, 0);
  let swung = 0;
  for (const level of [18, 21, 25, 30, 36, 44, 60]) for (let seed = 1; seed <= 8; seed++) {
    const p = at(level, seed);
    assert.ok(turned(p).size >= 1, `puzzle ${level}, ${seed} has nothing to turn`);
    assert.equal(answer(p).w.phase, 'ending');
    assert.notEqual(answer({ ...p, solution: p.solution.filter((s) => !s.turn) }).w.phase, 'ending', `puzzle ${level}, ${seed} works without turning`);
    // A cannon for two vaults has to be turned between shots.
    const first = p.solution.findIndex((s) => s.turn);
    const spot = p.solution[first].turn.join();
    const shot = p.solution.findIndex((s, i) => i > first && s.type);
    if (p.solution.some((s, i) => i > shot && s.turn?.join() === spot)) swung++;
  }
  assert.ok(swung >= 3, `${swung} turned twice`);
});

test('gadgets are not things to destroy, and the fire on a trail counts as hope', () => {
  const w = puzzle(['G........', '.........', '........C', '.........'], { gob: 1 }, { gadgets: [...Array.from({ length: 6 }, (_, i) => ({ type: 'powder', x: 3 + i, y: 0, dir: 0 })), { type: 'boulder', x: 0, y: 3, dir: 0 }] });
  w.bombs.push({ id: 900, type: 'keg', x: 8, y: 1, fuse: null, state: 'armed', timer: Infinity, own: false, by: null });
  settle(w);
  assert.equal(w.toDestroy, 1);
  w.throwNow('gob', 2, 0);
  settle(w);
  turn(w); turn(w);
  assert.ok(!w.over && w.gadgets.busy);
  const seen = [];
  for (let i = 0; i < 9 && w.phase === 'play' && !w.over; i++) { w.press(null); seen.push(...settle2(w)); }
  assert.equal(w.phase, 'ending', 'the last crate went up with the keg');
});

test('a saved puzzle keeps its gadgets, and one with a broken gadget is refused', () => {
  const { random } = randomizer(4);
  const w = new World(draw(random), { mode: 'puzzle', random });
  w.drawn = makePuzzle(random, 7);
  const s = JSON.parse(JSON.stringify(w.snapshot()));
  const back = readSave(s);
  assert.deepEqual(back.drawn.gadgets, w.drawn.gadgets);
  assert.equal(back.drawn.fresh, 'pipe');
  for (const change of [{ type: 'nonsense' }, { x: 99 }, { dir: 7 }]) {
    const bad = JSON.parse(JSON.stringify(s));
    Object.assign(bad.drawn.gadgets[0], change);
    assert.equal(readSave(bad), null);
  }
  const older = JSON.parse(JSON.stringify(s));
  delete older.drawn.gadgets;
  assert.deepEqual(readSave(older).drawn.gadgets, []);
});
