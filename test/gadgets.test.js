import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { makeField } from '../src/data/fields.js';
import { readLevel, fieldOf } from '../src/data/levels.js';
import { FOUND, GADGETS, GONG_REST, PER, SOLID, WAYS } from '../src/data/gadgets.js';
import { HEARTS, TERRAINS } from '../src/data/tuning.js';
import { hush, of, randomizer, settle, turn, turns } from './play.js';

const E = 0, S = 1, W = 2;
// Thirteen tiles by nine, with the goblin at 1,4 unless told otherwise.
const arena = (gadgets, { rows = {}, at = [1, 4] } = {}) => {
  const map = Array.from({ length: 9 }, (_, y) => (rows[y] || '.............').split(''));
  map[at[1]][at[0]] = 'G';
  return hush(new World({ rows: map.map((r) => r.join('')), gadgets, terrain: 'castle' }));
};
const put = (w, type, x, y, more = {}) => { const b = { id: w.nextId++, type, x, y, fuse: 9, state: 'armed', timer: Infinity, own: true, by: w.lead, ...more }; w.bombs.push(b); return b; };
const enemy = (w, type, x, y) => { const e = w.foes.spawn(type, x, y); w.foes.set(e, 'wait', 1); return e; };
const blowAt = (w, x, y, type = 'gob') => { const b = put(w, type, x, y, { fuse: 1 }); return b; };
const fly = (w) => { for (let i = 0; i < 200; i++) w.update(1 / 60); };

test('a bomb landing on one end of a seesaw launches what is on the other', () => {
  const w = arena([{ type: 'seesaw', x: 3, y: 4, dir: E }]);
  const sent = put(w, 'keg', 4, 4, { fuse: null });
  assert.deepEqual(w.gadgets.sends(3, 4).to, [7, 4]);
  w.throwNow('gob', 3, 4); fly(w);
  assert.deepEqual([sent.x, sent.y], [7, 4]);
  assert.ok(sent.tricks.includes('seesaw'));
  // Back the other way, and over a wall.
  const v = arena([{ type: 'seesaw', x: 5, y: 4, dir: E }], { rows: { 4: '...W.........' } });
  const back = put(v, 'keg', 5, 4, { fuse: null });
  v.goblin.x = v.goblin.fromX = 8;
  v.throwNow('gob', 6, 4); fly(v);
  assert.deepEqual([back.x, back.y], [2, 4]);
});

test('a seesaw launches goblins and small enemies, but not a titan', () => {
  const w = arena([{ type: 'seesaw', x: 1, y: 4, dir: W }, { type: 'seesaw', x: 4, y: 4, dir: E }], { at: [1, 4] });
  const e = enemy(w, 'knight', 5, 4);
  w.throwNow('gob', 4, 4); fly(w);
  assert.equal(e.x, 8);
  const v = arena([{ type: 'seesaw', x: 4, y: 4, dir: E }]);
  const t = enemy(v, 'titan', 5, 4);
  v.throwNow('gob', 4, 4); fly(v);
  assert.equal(t.x, 5);
  const u = arena([{ type: 'seesaw', x: 2, y: 4, dir: W }]);      // the goblin is on the far end
  u.goblin.x = u.goblin.fromX = 1;
  const shot = u.gadgets.sends(2, 4);
  assert.equal(shot.to[0], 0, 'only as far as there is room');
  u.throwNow('gob', 2, 4); fly(u);
  assert.equal(u.goblin.x, 0);
  assert.equal(u.hearts, HEARTS);
});

test('bumpers turn a bomb a quarter way round, and blasts turn bumpers', () => {
  const w = arena([{ type: 'bumper', x: 3, y: 4, dir: 0 }]);
  const end = w.gadgets.fate('gob', 3, 4);
  assert.deepEqual([end.x, end.y], [3, 2]);
  assert.deepEqual([w.aim('gob', 3, 4).x, w.aim('gob', 3, 4).y], [3, 4]);
  w.throwNow('gob', 3, 4); fly(w);
  assert.deepEqual([w.bombs[0].x, w.bombs[0].y], [3, 2]);
  const v = arena([{ type: 'bumper', x: 3, y: 4, dir: 0 }]);
  blowAt(v, 4, 4); turn(v);
  const turned = v.gadgets.fate('gob', 3, 4);
  assert.deepEqual([turned.x, turned.y], [3, 6]);
});

test('a bomb knocked into a bumper bounces off it', () => {
  const w = arena([{ type: 'bumper', x: 4, y: 4, dir: 1 }]);
  const b = put(w, 'keg', 3, 4, { fuse: null });
  w.throwNow('gob', 3, 4); fly(w);
  assert.deepEqual([b.x, b.y], [4, 6]);
});

test('a catapult can be loaded, and flings the bomb at the end of the turn', () => {
  const w = arena([{ type: 'catapult', x: 3, y: 4, dir: E }], { rows: { 4: '.....WWW.....' } });
  const end = w.gadgets.fate('gob', 3, 4);
  w.throwNow('gob', 3, 4);
  turn(w); fly(w);
  const [b] = w.bombs;
  assert.deepEqual([b.x, b.y], [8, 4]);
  assert.deepEqual([end.x, end.y], [8, 4], 'just as marked');
});

test('a catapult flings goblins and enemies too', () => {
  const w = arena([{ type: 'catapult', x: 2, y: 4, dir: E }, { type: 'catapult', x: 4, y: 7, dir: E }]);
  const e = enemy(w, 'titan', 4, 7);
  turn(w, [1, 0]); fly(w);
  assert.equal(w.goblin.x, 7);
  assert.equal(w.hearts, HEARTS);
  assert.ok(e.x <= 5, 'too heavy');
});

test('a loaded cannon fires this turn and goes off where it hits', () => {
  const w = arena([{ type: 'cannon', x: 3, y: 4, dir: E }]);
  const e = enemy(w, 'knight', 9, 4);
  e.health = 9;
  assert.deepEqual(w.gadgets.target(w.gadgets.list[0]), { x: 9, y: 4 });
  w.throwNow('gob', 3, 4); fly(w);
  assert.ok(w.gadgets.list[0].loaded && !w.bombs.length);
  const seen = turn(w, [-1, 0]);
  assert.equal(of(seen, 'cannonFired').length, 1);
  const [bang] = of(seen, 'explode');
  assert.equal(bang.bomb.y, 4);
  assert.ok(bang.bomb.x >= 8);
  assert.ok(of(seen, 'trick').some((t) => t.kind === 'cannon') && bang.count >= 1);
});

test('pillars topple away from the blast, like dominoes', () => {
  const w = arena([{ type: 'pillar', x: 6, y: 4, dir: 0 }, { type: 'pillar', x: 8, y: 4, dir: 0 }]);
  const e = enemy(w, 'knight', 10, 4); e.stun = 9; w.foes.set(e, 'stunned', 9);
  blowAt(w, 5, 4);
  const marked = w.gadgets.cover('gob', 5, 4).map((t) => t.x);
  assert.ok(marked.includes(10));
  const seen = turn(w);
  assert.equal(of(seen, 'toppled').length, 2);
  assert.ok(of(seen, 'enemyDown').length || of(seen, 'enemyHit').length);
  assert.ok(!w.obstacleAt(6, 4) && !w.obstacleAt(8, 4));
});

test('a boulder rolls until it hits something, and sets off what it meets', () => {
  const w = arena([{ type: 'boulder', x: 5, y: 2, dir: 0 }]);
  put(w, 'keg', 9, 2, { fuse: null, own: false, by: null });
  blowAt(w, 4, 2);
  const seen = turn(w);
  const chain = of(seen, 'explode');
  assert.equal(chain.length, 2);
  assert.ok(chain[1].count >= 3, 'one for the keg and one for the boulder');
  const [rock] = w.gadgets.list;
  assert.equal(w.obstacleAt(rock.x, rock.y), rock);
  assert.ok(rock.x < 5, 'and the keg sends it back again');
});

test('powder burns a tile a turn and sets off the bomb at the end', () => {
  const w = arena([2, 3, 4, 5, 6].map((x) => ({ type: 'powder', x: x + 3, y: 1, dir: 0 })));
  const keg = put(w, 'keg', 10, 1, { fuse: null, own: false, by: null });
  blowAt(w, 4, 1);
  turn(w);
  assert.ok([...w.gadgets.powder.values()].some((c) => c.lit));
  const due = w.gadgets.fizzing(keg);
  let n = 0;
  while (w.bombs.includes(keg) && n < 12) { turn(w); n++; }
  assert.equal(n, due);
  assert.ok(n >= 3 && n < 8, `${n} turns`);
});

test('pipes carry bombs and blasts from one end to the other', () => {
  const pipes = [{ type: 'pipe', x: 4, y: 4, dir: W }, { type: 'pipe', x: 8, y: 1, dir: S }];
  const w = arena(pipes);
  w.throwNow('gob', 4, 4); fly(w);
  assert.deepEqual([w.bombs[0].x, w.bombs[0].y], [8, 3]);
  const v = arena(pipes);
  const e = enemy(v, 'knight', 8, 3); v.foes.set(e, 'stunned', 9);
  blowAt(v, 3, 4);
  const seen = turn(v);
  assert.equal(of(seen, 'spurted').length, 1);
  assert.ok(of(seen, 'enemyDown').length + of(seen, 'enemyHit').length);
});

test('a gong sends a bomb back to whoever threw it, then needs a rest', () => {
  const w = arena([{ type: 'gong', x: 5, y: 4, dir: 0 }]);
  const end = w.gadgets.fate('gob', 4, 4);
  w.throwNow('gob', 4, 4); fly(w);
  const [b] = w.bombs;
  assert.ok(Math.abs(b.x - 1) <= 1 && Math.abs(b.y - 4) <= 1);
  assert.deepEqual([b.x, b.y], [end.x, end.y]);
  assert.equal(w.gadgets.gongBy(4, 4), undefined);
  w.bombs = [];
  turns(w, GONG_REST);
  assert.ok(w.gadgets.gongBy(4, 4));
});

test('each new kind of gadget in a chain is worth one more', () => {
  const w = arena([{ type: 'pillar', x: 6, y: 4, dir: 0 }, { type: 'boulder', x: 8, y: 4, dir: 0 }, { type: 'pillar', x: 5, y: 6, dir: 0 }]);
  blowAt(w, 5, 4, 'barrel');
  const seen = turn(w);
  const kinds = of(seen, 'trick').map((t) => t.kind);
  assert.deepEqual([...new Set(kinds)].sort(), ['boulder', 'pillar']);
  assert.equal(kinds.length, 2, 'two pillars only count once');
  assert.equal(of(seen, 'chainEnd')[0].count, 3);
});

test('nobody is hurt by what an enemy\u2019s bomb knocks over', () => {
  const w = arena([{ type: 'pillar', x: 3, y: 4, dir: 0 }]);
  const boss = enemy(w, 'knight', 11, 7); boss.who = 'plumbbob'; boss.brews = {}; w.foes.set(boss, 'stunned', 9);
  put(w, 'gob', 5, 4, { fuse: 1, own: false, foe: boss, by: null });
  turn(w);
  assert.equal(w.hearts, HEARTS);
});

test('every arena has gadgets for its size, with room to use them', () => {
  const { random } = randomizer(3);
  for (const terrain of TERRAINS) for (let i = 0; i < 25; i++) {
    const field = makeField(random, null, terrain, null, 1 + i % 12);
    const floor = field.rows.join('').replaceAll(' ', '').length;
    const w = hush(new World(field));
    const kinds = new Set(field.gadgets.map((g) => g.type));
    assert.ok(kinds.size >= 2 && kinds.size <= Math.round(floor / PER), `${terrain}: ${kinds.size} on ${floor}`);
    for (const g of field.gadgets) {
      assert.ok(FOUND[terrain].includes(g.type));
      for (const [x, y] of w.gadgets.cells(g)) assert.ok(SOLID.includes(g.type) ? w.obstacleAt(x, y)?.type === g.type : w.canEnter(x, y) || w.bombAt(x, y), `${g.type} at ${x},${y}`);
      if (g.type === 'cannon') assert.notDeepEqual(w.gadgets.target(w.obstacleAt(g.x, g.y)), { x: g.x, y: g.y });
    }
  }
});

test('levels can be built with gadgets, and bad ones are left out', () => {
  const rows = Array.from({ length: 9 }, () => '.........');
  const level = readLevel({ game: 'gobboom', kind: 'level', v: 1, name: 'Traps', terrain: 'castle', start: [1, 1], rows, gadgets: [
    { type: 'cannon', x: 3, y: 3, dir: 0 }, { type: 'cannon', x: 3, y: 3, dir: 1 }, { type: 'seesaw', x: 8, y: 8, dir: 0 }, { type: 'nonsense', x: 2, y: 2, dir: 0 },
    { type: 'pipe', x: 5, y: 5, dir: 0 }, { type: 'boulder', x: 1, y: 1, dir: 0 }, { type: 'catapult', x: 6, y: 2, dir: 7 }, { type: 'powder', x: 4, y: 7, dir: 0 },
  ] });
  assert.ok(level, 'it can be read');
  assert.deepEqual(level.gadgets, [{ type: 'cannon', x: 3, y: 3, dir: 0 }, { type: 'powder', x: 4, y: 7, dir: 0 }]);
  assert.equal(fieldOf(level).gadgets.length, 2);
  assert.equal(Object.keys(GADGETS).length, 9);
  assert.equal(WAYS.length, 4);
});

test('a player can turn bumpers, cannons and catapults by hand, for free', () => {
  const w = arena([{ type: 'cannon', x: 4, y: 2, dir: E }, { type: 'bumper', x: 6, y: 2, dir: 0 }, { type: 'gong', x: 8, y: 2, dir: 0 }, { type: 'catapult', x: 10, y: 2, dir: E }]);
  const [cannon, bumper, gong, catapult] = w.gadgets.list;
  const before = { throws: w.throws, moves: w.moves, turn: w.turn };
  for (let i = 0; i < 3; i++) { w.requestTurn(4, 2); fly(w); }
  assert.equal(cannon.dir, 3);
  w.requestTurn(6, 2); fly(w); w.requestTurn(6, 2); fly(w);
  assert.equal(bumper.dir, 0);
  w.requestTurn(10, 2); fly(w);
  assert.equal(catapult.dir, S);
  w.requestTurn(8, 2); fly(w); w.requestTurn(1, 1); fly(w);
  assert.equal(gong.dir, 0);
  assert.deepEqual({ throws: w.throws, moves: w.moves, turn: w.turn }, before);
  cannon.loaded = { type: 'gob' };
  assert.equal(w.turnNow(4, 2), false, 'not when it is about to fire');
});
