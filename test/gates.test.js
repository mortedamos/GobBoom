import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { makeField } from '../src/data/fields.js';
import { TERRAINS } from '../src/data/tuning.js';
import { of, randomizer, settle, turn } from './play.js';

// Beat the wave on the spot.
const win = (w) => { w.foes.list = []; w.foes.queue = []; w.drain(); return turn(w); };

test('every field has a gate in a far wall, with nothing in front of it', () => {
  const { random } = randomizer(31);
  const sides = new Set();
  for (const terrain of TERRAINS) for (let i = 0; i < 80; i++) {
    const w = new World(makeField(random, null, terrain));
    const { side, at } = w.gate;
    sides.add(side);
    assert.ok(at >= 2 && at <= (side === 'right' ? w.w : w.h) - 3);
    const [x, y] = w.gateway(0);
    assert.ok(side === 'right' ? y === 0 : x === 0);
    for (let j = 0; j < 2; j++) for (let k = -1; k <= 1; k++) {
      const [a, b] = side === 'right' ? [x + k, y + j] : [x + j, y + k];
      assert.ok(!w.obstacleAt(a, b) && !w.bombAt(a, b), `${terrain}: ${a},${b}`);
    }
    assert.ok(w.blast('gob', ...w.gateway(0.3)).length, 'the bomb at the gate can be drawn');
    assert.equal(w.entry, null);
    // The pyramid needs the other far wall, and it can't be a river's.
    const wet = side === 'right' ? w.map.some((row) => row[0] === '~') : w.map[0].includes('~');
    if (terrain === 'jungle') assert.ok(!wet);
  }
  assert.equal(sides.size, 2);
});

test('after a wave the goblin blows the gate and walks into an area of another shape', () => {
  const { random } = randomizer(8);
  let laughs = 0;
  for (let i = 0; i < 60; i++) {
    const w = new World(makeField, { mode: 'clear', random });
    const { terrain, gate, map, gold } = w;
    w.foes.list = []; w.foes.queue = []; w.drain(); w.press(null);
    for (let n = 0; w.phase !== 'leaving' || w.scene.step !== 'fly'; n++) { assert.ok(n < 3000, `stuck in ${terrain}`); if (w.loot) w.takeAll(); w.update(1 / 60); }
    assert.ok(w.clearThrow(...w.gateway(0)), 'throws over something');
    const e = settle(w);
    const order = e.map((x) => x.type).filter((t) => ['areaWon', 'leaving', 'throw', 'land', 'gateBlown', 'area', 'wave', 'turn'].includes(t));
    assert.deepEqual(order.slice(order.indexOf('areaWon')), ['areaWon', 'leaving', 'throw', 'land', 'gateBlown', 'area', 'wave', 'turn']);
    if (of(e, 'gateBlown')[0].laughs) laughs++;
    assert.equal(w.round, 1);
    assert.equal(w.foes.waveInRound, 2);
    assert.equal(w.terrain, terrain);
    if (terrain !== 'dungeon') assert.equal(w.gold, gold);     // a dungeon's chest may hold some
    const [dw, dh] = [Math.abs(w.w - map[0].length), Math.abs(w.h - map.length)];
    assert.ok(terrain === 'ship' ? dw + dh >= 2 && w.gate.side === gate.side : dw >= 2);
    // In on the side facing the gate it left by.
    assert.equal(w.entry.side, gate.side);
    const g = w.goblin;
    assert.deepEqual([g.x, g.y], gate.side === 'right' ? [w.entry.at, w.h - 1] : [w.w - 1, w.entry.at]);
    assert.ok(w.myTurn && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => w.canEnter(g.x + dx, g.y + dy)));
    assert.ok(w.foes.list.length && w.foes.list.every((f) => w.foes.distance(f.x, f.y) >= 4));
    assert.equal(w.gate.open, false);
  }
  assert.ok(laughs > 15 && laughs < 45, `${laughs} laughs in 60`);
});

test('gold, drinks and chests come along, and a bomb from a chest works in the next area', () => {
  const w = new World(makeField, { mode: 'clear', random: randomizer(3).random });
  w.coins.push({ id: 900, x: w.goblin.x + 1, y: w.goblin.y, amount: 25, left: 9, ready: true });
  w.drinks.boom = 9;
  w.chests.push({ id: 901, x: 0, y: 0, tiles: 1, items: [{ kind: 'unlock', id: 'rocket' }] });
  win(w);
  assert.equal(w.foes.waveInRound, 2);
  assert.equal(w.gold, 25);
  assert.ok(w.drinks.boom >= 7);
  assert.ok(w.unlocked.includes('rocket') && w.ammo.rocket === 1);
  assert.deepEqual(w.bought, []);
});

test('the last wave leads through the gate to the shop, and pressing a key hurries it', () => {
  const time = (hurry) => {
    const w = new World(makeField, { mode: 'clear', random: randomizer(12).random });
    win(w); w.foes.list = []; w.press(null);          // two waves
    let t = 0; const seen = [];
    while (w.phase !== 'shop' && t < 30) { w.update(1 / 60); t += 1 / 60; if (hurry && w.phase === 'leaving') w.press(null); seen.push(...w.drain()); }
    assert.equal(of(seen, 'roundWon').length, 1);
    assert.equal(of(seen, 'gateBlown').length, 1);
    assert.equal(of(seen, 'area').length, 0);
    assert.equal(w.queued, null);
    return t;
  };
  const [slow, fast] = [time(false), time(true)];
  assert.ok(slow < 10 && fast < slow - 1, `${slow} then ${fast}`);
});

test('the goblin gets to the gate even when walled in', () => {
  const w = new World(makeField, { mode: 'clear', random: randomizer(21).random });
  const g = w.goblin;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (w.canEnter(g.x + dx, g.y + dy)) w.place('obstacle', 'wall', g.x + dx, g.y + dy);
  win(w);
  assert.equal(w.foes.waveInRound, 2);
});
