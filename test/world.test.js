import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { makeField } from '../src/data/fields.js';
import { SOLID } from '../src/data/gadgets.js';
import { MEADOW } from '../src/data/meadow.js';
import { BRIDGE_REBUILD, ICE_TURNS, TERRAINS, THROWABLE, THROW_RANGE } from '../src/data/tuning.js';
import { hush, of, randomizer, settle, turn, turns } from './play.js';

const toss = (w, type, x, y) => w.throwNow(type, x, y);

test('the meadow is 12 by 12 and has one goblin', () => {
  const w = new World(MEADOW);
  assert.deepEqual([w.w, w.h], [12, 12]);
  assert.equal(MEADOW.join('').split('G').length, 2);
});

test('the tiles marked for a throw are exactly where it lands', () => {
  const w = hush(new World(['......T', '..G....', '...O...', '.......']));
  for (const type of ['gob', 'barrel']) {
    const marked = w.landings(type);
    assert.ok(marked.length > 10);
    for (const t of marked) assert.deepEqual([w.aim(type, t.x, t.y).x, w.aim(type, t.x, t.y).y], [t.x, t.y]);
    assert.ok(!marked.some((t) => !w.canLand(type, t.x, t.y)));
  }
  const lines = w.landings('rocket');
  assert.ok(lines.length && lines.every((t) => t.x === 2 || t.y === 1));
});

test('fields come in many shapes and sizes, odd ones too, with every tile reachable', () => {
  const { random } = randomizer(11);
  const seenTerrain = new Set(); let rivers = 0, odd = 0, lakes = 0;
  const shapes = new Set();
  let last = null; let kegs = 0;
  for (let i = 0; i < 400; i++) {
    const field = makeField(random, last); const f = field.rows;
    const [w, h] = [f[0].length, f.length];
    assert.ok(f.every((row) => row.length === w));
    assert.ok(w >= 9 && w <= 20 && h >= 9 && h <= 20, `${w}x${h}`);          // the relay knows no tile past 19
    const floor = f.join('').replaceAll(' ', '').length;
    assert.ok(floor >= 135 && floor <= 215, `${floor} tiles`);
    if (floor < w * h) { odd++; assert.notEqual(field.terrain, 'ship'); }
    seenTerrain.add(field.terrain);
    if (f.join('').includes('~')) {
      assert.ok(!['castle', 'tavern', 'ship', 'dungeon', 'factory', 'tabletop'].includes(field.terrain), field.terrain);
      if (f.join('').includes('=')) { rivers++; assert.equal(f.join('').split('=').length, 3); } else lakes++;
    }
    if (last) assert.ok(w !== last.rows[0].length || h !== last.rows.length, 'same shape twice running');
    const text = f.join('');
    assert.equal(text.split('G').length, 2);
    kegs += text.split('K').length - 1;
    const world = new World(field);
    const { x, y } = world.goblin;
    const seen = new Set([`${x},${y}`]);
    const edge = [[x, y]];
    while (edge.length) {
      const [a, b] = edge.pop();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = `${a + dx},${b + dy}`;
        if (!seen.has(k) && world.canEnter(a + dx, b + dy)) { seen.add(k); edge.push([a + dx, b + dy]); }
      }
    }
    assert.equal(seen.size, text.replace(field.terrain === 'winter' ? /[^.G=~]/g : /[^.G=<>^v]/g, '').length - field.gadgets.filter((g) => SOLID.includes(g.type)).length);
    shapes.add(`${w}x${h}`);
    last = field;
  }
  assert.ok(shapes.size > 10);
  assert.equal(seenTerrain.size, TERRAINS.length);
  assert.ok(rivers > 30 && lakes > 30 && odd > 100, `${rivers} rivers, ${lakes} lakes, ${odd} odd`);
  assert.ok(kegs / 400 >= 5, `${kegs / 400} kegs a field`);
});

test('every round gets a new field', () => {
  const { random } = randomizer(5);
  const w = new World(makeField, { mode: 'clear', random });
  const first = w.map;
  w.endRound(); settle(w); w.nextRound();
  assert.notDeepEqual(w.map, first);
  assert.equal(w.w, w.map[0].length);
});

test('a turn is one throw, if you want it, and one tile', () => {
  const w = new World(['G.........', '..........', '..........', '..........']);
  assert.ok(toss(w, 'gob', 0, 3));
  assert.equal(toss(w, 'gob', 4, 0), false);      // one throw a turn
  turn(w, [1, 0]);
  assert.deepEqual([w.goblin.x, w.turn], [1, 2]);
  turn(w, [1, 0]);                                // throwing is optional
  assert.deepEqual([w.goblin.x, w.turn], [2, 3]);
  turn(w);                                        // so is moving
  assert.deepEqual([w.goblin.x, w.turn], [2, 4]);
  assert.ok(toss(w, 'gob', 5, 0));
});

test('nothing happens while the player thinks', () => {
  const w = new World(['G......K..']);
  toss(w, 'gob', 5, 0);
  const e = [];
  for (let i = 0; i < 6000; i++) { w.update(1 / 60); e.push(...w.drain()); }
  assert.equal(of(e, 'explode').length, 0);
  assert.equal(w.turn, 1);
});

test('keys pressed early in the enemy turn are not saved up', () => {
  const w = new World(['G.....', '......']);
  w.press([1, 0]); w.update(1 / 60);
  w.press([1, 0]); settle(w);
  assert.equal(w.goblin.x, 1);
});

test('obstacles, dummies and barrels block hops; bombs do not', () => {
  for (const c of 'TCWKdD') {
    const w = new World([`G${c}.`]);
    turn(w, [1, 0]);
    assert.equal(w.goblin.x, 0, c);
    assert.equal(w.turn, 1);                      // and a blocked move costs nothing
  }
  const w = new World(['G..']);
  toss(w, 'gob', 1, 0); turn(w, [1, 0]);
  assert.equal(w.goblin.x, 1);
  const v = new World(['G..']);
  toss(v, 'barrel', 1, 0); v.press([1, 0]); v.update(1 / 60);
  assert.equal(v.goblin.x, 0);                    // not even while it is in the air
});

test('a Gob Bomb goes off at the end of the next turn, in a plus', () => {
  const w = new World(['.......', '.......', '.......', 'G......']);
  toss(w, 'gob', 4, 1);
  assert.equal(of(turn(w), 'explode').length, 0);
  const [boom] = of(turn(w), 'explode');
  assert.equal(boom.tiles.length, 5);
});

test('aim stays in range and slides back off occupied tiles', () => {
  const w = hush(new World(['G.K.............']));
  assert.equal(w.aim('barrel', 15, 0).x, THROW_RANGE);
  assert.equal(w.aim('gob', 15, 0).x, 3);
  assert.equal(w.aim('gob', 2, 0).x, 2);                    // at the keg, to knock it on
  assert.deepEqual([w.aim('barrel', 0, 0).x, w.aim('barrel', 0, 0).y], [1, 0]);
  assert.deepEqual(w.aim('rocket', 9, 0).dir, [1, 0]);
});

test('nothing can be thrown over an obstacle, but kegs are no bar', () => {
  const w = hush(new World(['.......', '.......', 'G.W....', '.......', '.......']));
  const ok = (x, y) => w.landings('barrel').some((t) => t.x === x && t.y === y);
  assert.ok(ok(1, 2) && !ok(2, 2) && !ok(3, 2) && !ok(4, 2));
  assert.ok(ok(3, 1) && ok(2, 1) && ok(2, 0) && ok(1, 4), 'only the wall\'s shadow is out of reach');
  assert.notDeepEqual([w.aim('gob', 4, 2).x, w.aim('gob', 4, 2).y], [4, 2]);
  for (const c of 'CT') assert.deepEqual(hush(new World([`G${c}....`])).landings('gob'), [{ x: 0, y: 0 }]);
  assert.ok(hush(new World(['GK....'])).landings('gob').some((t) => t.x === 3));
  // Two obstacles that touch corners leave no gap; one alone does.
  const far = (rows) => hush(new World(rows)).landings('gob').some((t) => t.x === 1 && t.y === 1);
  assert.ok(!far(['GT.', 'T..', '...']) && far(['GT.', '...', '...']));
  const hut = hush(new World({ terrain: 'meadow', rows: ['G.....', '......'], huts: [{ x: 1, y: 0, w: 2, h: 1 }] }));
  assert.ok(!hut.landings('gob').some((t) => t.y === 0 && t.x > 0));
});

test('a bomb thrown at another takes its place and knocks it two tiles on', () => {
  const at = (w, type) => w.bombs.filter((b) => b.type === type).map((b) => [b.x, b.y]);
  for (const [x, y, to] of [[4, 2, [6, 2]], [4, 4, [6, 6]], [2, 4, [2, 6]], [0, 0, null], [1, 2, [0, 2]]]) {
    const w = hush(new World(Array.from({ length: 7 }, (_, j) => [...'.......'].map((c, i) => (i === 2 && j === 2 ? 'G' : i === x && j === y ? 'K' : c)).join(''))));
    const [keg] = w.bombs;
    if (!to) { assert.equal(w.nudgeOf('gob', x, y), null, 'off the edge'); continue; }
    assert.ok(toss(w, 'gob', x, y));
    const e = settle(w);
    assert.equal(of(e, 'nudge').length, 1);
    assert.deepEqual([at(w, 'gob'), at(w, 'keg'), keg.state], [[[x, y]], [to], 'armed']);
  }
  // Off the straight and narrow: whichever of the 8 ways is nearest.
  const w = hush(new World(['G......', '...K...', '.......']));
  assert.deepEqual(w.nudgeOf('gob', 3, 1).dir, [1, 0]);
  const v = hush(new World(['G......', '..K....', '.......']));
  assert.deepEqual(v.nudgeOf('gob', 2, 1).dir, [1, 1]);
});

test('a bomb is knocked one tile if there is no room for two, and stops at water and traps', () => {
  const push = (row) => { const w = hush(new World([row, '.......'])); return w.nudgeOf('gob', 2, 0); };
  for (const [row, x, sinks] of [['G.K....', 4], ['G.K.W..', 3], ['G.K.K..', 3], ['G.K.~..', 4, true], ['G.K~...', 3, true]]) {
    const p = push(row);
    assert.deepEqual([p.x, p.y, p.sinks], [x, 0, sinks], row);
  }
  const w = hush(new World(['G.K....', '.......']));
  w.traps.push({ id: 98, type: 'jaws', x: 3, y: 0, fromX: 3, fromY: 0 });
  assert.equal(w.nudgeOf('gob', 2, 0).x, 3);
});

test('a bomb is only knocked on if the next tile is free', () => {
  for (const c of 'KWCTd') assert.equal(hush(new World([`G.K${c}..`])).nudgeOf('gob', 2, 0), null, c);
  const w = hush(new World(['G.K...']));
  const foe = w.foes.at;
  w.foes.at = (x, y) => x === 3 && y === 0;
  assert.equal(w.nudgeOf('gob', 2, 0), null);
  w.foes.at = foe;
  assert.ok(w.nudgeOf('gob', 2, 0));
  assert.equal(hush(new World(['.W.', '.KW', 'G..'])).nudgeOf('gob', 1, 1), null, 'no squeezing between corners');
});

test('a knocked bomb keeps its fuse and its owner, and goes off where it stops', () => {
  const w = hush(new World(['G......', '.......']));
  w.bombs.push({ id: 99, type: 'gob', x: 2, y: 0, state: 'armed', timer: Infinity, fuse: 1, chain: null, foe: { who: 'laurel', brews: {} } });
  toss(w, 'barrel', 2, 0);
  settle(w);
  const b = w.bombs.find((o) => o.id === 99);
  assert.deepEqual([b.x, b.fuse, !!b.foe, b.by], [4, 1, true, undefined]);
  const booms = of(turn(w), 'explode');
  assert.deepEqual(booms.map((o) => [o.bomb.type, o.bomb.x]), [['gob', 4]]);
});

test('bombs knocked into water sink, and those knocked onto a trap set it off', () => {
  const w = hush(new World(['G.K~..', '......']));
  assert.ok(w.wet(3, 0) && w.nudgeOf('gob', 2, 0).sinks);
  toss(w, 'gob', 2, 0);
  assert.equal(of(settle(w), 'splash').length, 1);
  assert.deepEqual(w.bombs.map((b) => b.type), ['gob']);
  assert.ok(w.regrowing.some((r) => r.type === 'keg'));
  const v = hush(new World(['G.K...', '......']));
  v.traps.push({ id: 98, type: 'fire', x: 3, y: 0, fromX: 3, fromY: 0 });
  const health = v.health;
  toss(v, 'gob', 2, 0);
  const e = settle(v);
  assert.equal(of(e, 'trapSprung').length, 1);
  assert.ok(!v.traps.length && v.fires.some((f) => f.x === 3) && v.health === health);
});

test('strong blasts pass through what they break; weak ones crack it and stop', () => {
  const w = new World(['GTd....']);               // rocket power 2, tree 2
  let e = [];
  toss(w, 'rocket', 5, 0);
  assert.equal(of(w.drain(), 'explode').length, 0, 'not before the end of the turn');
  e = turn(w);
  assert.equal(of(e, 'obstacleBroken').length, 1);
  assert.equal(of(e, 'targetDown').length, 1);
  const v = new World(['GWd....']);               // wall 3
  toss(v, 'rocket', 5, 0); e = turn(v);
  assert.equal(of(e, 'obstacleCracked').length, 1);
  assert.equal(of(e, 'targetDown').length, 0);
  assert.equal(v.obstacleAt(1, 0).toughness, 1);
  turns(v, 4); toss(v, 'rocket', 5, 0);
  assert.equal(of(turn(v), 'targetDown').length, 1);
});

test('barrels wait for ever until something sets them off', () => {
  const w = new World(['G.....']);
  toss(w, 'barrel', 4, 0);
  assert.equal(of(turns(w, 20), 'explode').length, 0);
  assert.equal(w.bombAt(4, 0).state, 'armed');
});

test('a chain counts every blast and multiplies the whole pot at the end', () => {
  // Pot: 3 straw dummies. (The rocket stops short of the tree.)
  const w = new World([
    '......dd.....',
    'G...K.K.K.T..',
    '.......d.....',
  ]);
  // kegs are 2 apart, so put barrels between them to carry the chain
  toss(w, 'barrel', 5, 1); turn(w);
  toss(w, 'rocket', 9, 1);
  const e = turn(w);
  const booms = of(e, 'explode');
  const [end] = of(e, 'chainEnd');
  assert.equal(of(e, 'chainEnd').length, 1);
  assert.equal(end.count, booms.length);
  assert.deepEqual(booms.map((b) => b.count), booms.map((_, i) => i + 1));
  assert.equal(end.pot, 300);
  assert.equal(end.total, end.pot * end.count);
  assert.equal(w.score, end.total);
});

test('chained blasts are spaced out, not simultaneous', () => {
  const w = new World(['GKKKK..']);
  toss(w, 'gob', 0, 0); turn(w); w.stay();
  let t = 0; const at = [];
  while (t < 6) { w.update(1 / 240); t += 1 / 240; for (const x of w.drain()) if (x.type === 'explode') at.push(t); }
  assert.equal(at.length, 5);
  for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] > 0.1);
});

test('explosives caught by the same blast still go off one after another', () => {
  const w = new World(['.KKK.....', '.KKK.....', 'G........']);
  toss(w, 'gob', 0, 1); turn(w); w.stay();
  let t = 0; const at = [];
  while (t < 6) { w.update(1 / 240); t += 1 / 240; for (const x of w.drain()) if (x.type === 'explode') at.push(t); }
  assert.equal(at.length, 7);
  for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] > 0.19, at.join(' '));
});

test('an explosive hit twice counts once, and separate chains stay separate', () => {
  const w = new World(['.KKK.....', '.KKK.....', 'G.......K']);
  toss(w, 'gob', 0, 1);
  const e = turns(w, 2);
  assert.equal(of(e, 'explode').length, 7);
  assert.equal(of(e, 'chainEnd').length, 1);
  assert.equal(of(e, 'chainEnd')[0].count, 7);
  assert.equal(w.liveChains.size, 0);
});

test('bombs due on the same turn join one chain if they can reach each other', () => {
  const w = new World(['G........', '.........']);
  w.throws = 2; w.ammo.gob = 2;
  toss(w, 'gob', 2, 0); settle(w); toss(w, 'gob', 3, 0);
  const e = turns(w, 2);
  assert.equal(of(e, 'chainEnd').length, 1);
  assert.equal(of(e, 'chainEnd')[0].count, 2);
});

test('your own blast flings you up to two tiles, once per chain', () => {
  const w = new World(['..G.....', '........']);
  w.goblin.face = [-1, 0];
  toss(w, 'gob', 2, 0);
  const e = turns(w, 2);
  assert.equal(of(e, 'fling').length, 1);
  assert.equal(w.goblin.x, 4);
  const v = new World(['KGT']);
  toss(v, 'gob', 1, 0);
  assert.equal(of(turns(v, 2), 'fling').length, 1);
  assert.equal(v.goblin.x, 1);
});

test('things grow back, but never on top of the goblin', () => {
  const w = new World(['Gd..']);
  toss(w, 'rocket', 3, 0); turn(w); w.drain();
  turn(w, [1, 0]); turns(w, 6);
  assert.equal(w.targets.length, 0);
  turn(w, [1, 0]);
  assert.equal(w.targets.length, 1);
});

test('each explosive comes back after its own number of turns', () => {
  for (const mode of ['practice', 'clear']) {
    for (const [id, every] of [['gob', 2], ['cross', 4], ['barrel', 3], ['firework', 6]]) {
      const w = new World(['G.........', ...Array(11).fill('..........')], { mode });
      hush(w);
      w.unlocked = [...THROWABLE]; w.ammo[id] = 1;
      const threw = [];
      for (let i = 0; i < 10; i++) { threw.push(toss(w, id, 5, 5)); w.bombs = w.bombs.filter((b) => b.state === 'flying'); settle(w); w.bombs = []; turn(w); }
      assert.deepEqual(threw, threw.map((_, i) => i % every === 0), `${id} in ${mode}`);
      assert.ok(w.ammo[id] <= 1);
    }
  }
});

test('kegs come back somewhere new', () => {
  const { random } = randomizer(3);
  const w = new World(['G.........', '..........', '.......K..', '..........'], { random });
  const spots = new Set();
  for (let i = 0; i < 5; i++) {
    const k = w.bombs.find((b) => b.type === 'keg');
    spots.add(`${k.x},${k.y}`);
    w.detonate(k); settle(w);
    turns(w, 6);
    w.goblin.x = w.goblin.fromX = 0;
    assert.equal(w.bombs.filter((b) => b.type === 'keg').length, 1);
  }
  assert.ok(spots.size >= 3, [...spots].join(' '));
});

test('two thousand turns of random mayhem never break the rules', () => {
  const w = new World(MEADOW);
  const { pick } = randomizer(7);
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], null];
  let score = 0; let best = 0;
  for (let i = 0; i < 2000; i++) {
    if (pick(3)) toss(w, THROWABLE[pick(6)], pick(12), pick(12));
    for (const e of turn(w, dirs[pick(5)])) if (e.type === 'chainEnd') { score += e.total; best = Math.max(best, e.count); }
    const g = w.goblin;
    assert.ok(w.inBounds(g.x, g.y) && !w.obstacleAt(g.x, g.y) && !w.targetAt(g.x, g.y));
    assert.equal(w.liveChains.size, 0);
  }
  assert.equal(w.score, score);
  assert.ok(best >= 5, `best chain ${best}`);
});

// ---- rivers and ice ----
const riverRun = ['...~......', 'G..=......', '...~......', '...~......'];

test('nobody walks on water or lands bombs in it, but bridges are fine', () => {
  const w = new World(riverRun);
  assert.ok(!w.canEnter(3, 0) && w.canEnter(3, 1));
  assert.ok(!w.canLand('gob', 3, 0) && w.canLand('gob', 3, 1));
  turn(w, [1, 0]); turn(w, [1, 0]); turn(w, [1, 0]); turn(w, [1, 0]);
  assert.equal(w.goblin.x, 4);
  turn(w, [0, -1]); turn(w, [-1, 0]);
  assert.deepEqual([w.goblin.x, w.goblin.y], [4, 0]);
});

test('only a massive chain breaks a bridge, and it is mended later', () => {
  const w = new World(riverRun);
  w.detonate({ id: 0, type: 'barrel', x: 4, y: 1, chain: null });
  assert.ok(w.canEnter(3, 1));                       // one barrel is not enough
  for (const [x, y] of [[4, 0], [4, 1], [4, 2]]) w.place('bomb', 'barrel', x, y);
  w.detonate(w.bombAt(4, 0));
  const e = settle(w);
  assert.equal(of(e, 'bridgeBroken').length, 1);
  assert.ok(!w.canEnter(3, 1));
  assert.equal(of(turns(w, BRIDGE_REBUILD), 'bridgeBuilt').length, 1);
  assert.ok(w.canEnter(3, 1));
});

test('ice holds until a blast, then freezes over again', () => {
  const w = new World({ terrain: 'winter', rows: riverRun });
  assert.ok(w.canEnter(3, 0));
  w.detonate({ id: 0, type: 'gob', x: 4, y: 0, chain: null });
  assert.ok(!w.canEnter(3, 0) && w.canEnter(3, 2));
  settle(w);
  turns(w, ICE_TURNS - 1);
  assert.ok(!w.canEnter(3, 0));
  turn(w);
  assert.ok(w.canEnter(3, 0));
});

test('a goblin on breaking ice scrambles out onto dry land', () => {
  const w = new World({ terrain: 'winter', rows: ['..~....', '..~....', 'G.~....'] });
  Object.assign(w.goblin, { x: 2, y: 1, fromX: 2, fromY: 1 });
  w.detonate({ id: 0, type: 'gob', x: 2, y: 1, chain: null });
  settle(w);
  assert.ok(!w.wet(w.goblin.x, w.goblin.y));
});

test('a chosen terrain is used every time', () => {
  for (const t of TERRAINS) for (let i = 0; i < 10; i++) assert.equal(makeField(Math.random, null, t).terrain, t);
});

test('the tavern always has a bar with stools, tables with chairs, and no sheds or river', () => {
  const { random } = randomizer(19);
  for (let i = 0; i < 200; i++) {
    const { rows, huts } = makeField(random, null, 'tavern', i % 2 ? 'left' : null);
    const at = (x, y) => rows[y]?.[x];
    const count = (c) => rows.join('').split(c).length - 1;
    assert.ok(count('W') >= 4, rows.join('\n'));
    assert.ok(count('T') >= 2 && count('C') >= 4 && count('K') >= 2, rows.join('\n'));
    assert.ok(!huts.length && !count('~'));
    // Every chair is beside a table or the bar.
    rows.forEach((row, y) => [...row].forEach((c, x) => {
      if (c === 'C') assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => 'WT'.includes(at(x + dx, y + dy) || '-')) || [[1, 1], [-1, 1], [1, -1], [-1, -1]].some(([dx, dy]) => at(x + dx, y + dy) === 'W'), `${x},${y}\n${rows.join('\n')}`);
    }));
  }
});

test('the ship carries masts and cargo, with every cannon at the rail', () => {
  const { random } = randomizer(23);
  for (let i = 0; i < 200; i++) {
    const { rows, gate } = makeField(random, null, 'ship', i % 2 ? 'right' : null);
    const [long, beam] = gate.side === 'right' ? [rows[0].length, rows.length] : [rows.length, rows[0].length];
    assert.ok(long >= beam + 2, 'a ship is longer than she is wide');
    const text = rows.join('');
    const count = (c) => text.split(c).length - 1;
    assert.ok(count('T') === 3 && count('W') >= 2 && count('C') >= 4 && !count('~'), rows.join('\n'));
    rows.forEach((row, y) => [...row].forEach((c, x) => {
      if (c === 'W') assert.ok(gate.side === 'right' ? y === 0 || y === rows.length - 1 : x === 0 || x === row.length - 1, rows.join('\n'));
    }));
  }
});
