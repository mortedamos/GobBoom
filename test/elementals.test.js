import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { ENEMIES, HEARTS, MIX, SPIKE_TURNS } from '../src/data/tuning.js';
import { hush, of, randomizer, settle, turn, turns } from './play.js';

const fight = (map, ...foes) => {
  const w = hush(new World(map, { mode: 'clear', random: () => 0.5 }));
  const list = foes.map(([type, x, y]) => { const e = w.foes.spawn(type, x, y); w.foes.set(e, 'wait'); return e; });
  w.drain();
  return [w, ...list];
};
const boom = (w, type, x, y) => { w.detonate({ id: 0, type, x, y, chain: null }); return settle(w); };
const spiky = (w) => [...w.obstacles.values()].filter((o) => o.type === 'spikes').map((o) => `${o.x},${o.y}`);

test('an ice elemental marks a line, hits it next turn and leaves spikes', () => {
  const [w, e] = fight(['.......', '.G.....', '.......'], ['ice', 5, 1]);
  turn(w);
  assert.equal(e.state, 'windup');
  assert.deepEqual(w.foes.threats()[0].tiles.map((t) => t.x), [4, 3, 2, 1, 0]);
  turn(w, [0, -1]);
  assert.equal(w.hearts, HEARTS);
  assert.deepEqual(spiky(w).sort(), ['0,1', '1,1', '2,1', '3,1', '4,1']);
  assert.ok(!w.canEnter(1, 1) && !w.canLand('gob', 1, 1));
  boom(w, 'gob', 3, 0);
  assert.ok(w.canEnter(3, 1));
  assert.ok(!w.regrowing.some((r) => r.type === 'spikes'));
  w.foes.list = [];
  turns(w, SPIKE_TURNS);
  assert.deepEqual(spiky(w), []);
});

test('standing in the ice costs a heart, and never walls the goblin in', () => {
  const [w] = fight(['G......'], ['ice', 4, 0]);
  turn(w);
  turn(w);
  assert.equal(w.hearts, HEARTS - 1);
  assert.ok(w.canEnter(1, 0), 'the only way out stays open');
  assert.ok(spiky(w).length >= 1);
});

test('spikes do not land on kegs, coins or enemies, and ice sets nothing off', () => {
  const [w, e, k] = fight(['G......', '.......'], ['ice', 5, 0], ['dwarf', 3, 0]);
  w.bombs.push({ id: 77, type: 'keg', x: 4, y: 0, state: 'armed', timer: Infinity, fuse: null, chain: null });
  w.foes.set(k, 'stunned', 9);
  turn(w);
  assert.equal(e.state, 'windup');
  const seen = turn(w, [0, 1]);
  assert.equal(of(seen, 'explode').length, 0);
  assert.ok(!spiky(w).includes('4,0') && !spiky(w).includes('3,0'));
});

test('a fire elemental burns a diagonal, setting off explosives and melting ice', () => {
  const [w, e] = fight(['G......', '.......', '.......', '.......', '.......', '.......'], ['flame', 4, 4]);
  w.bombs.push({ id: 77, type: 'keg', x: 3, y: 3, state: 'armed', timer: Infinity, fuse: null, chain: null });
  w.place('obstacle', 'spikes', 1, 1);
  turn(w);
  assert.equal(e.state, 'windup');
  assert.deepEqual(w.foes.threats()[0].tiles, [3, 2, 1, 0].map((n) => ({ x: n, y: n })));
  const seen = turn(w, [1, 0]);
  assert.equal(w.hearts, HEARTS);
  assert.equal(of(seen, 'explode').length, 1);
  assert.deepEqual(spiky(w), []);
  assert.equal(of(seen, 'enemyDown').length, 1, 'baited into blowing itself up');
  assert.ok(w.score > 0);
});

test('a fire elemental needs a clear diagonal', () => {
  const [w, e] = fight(['G...', '.W..', '..W.', '....'], ['flame', 3, 3]);
  assert.equal(w.foes.diagonal(3, 3, 5), null);
  turn(w);
  assert.equal(e.state === 'windup', false);
});

test('a titan walks up, then swings wide for three hearts', () => {
  const [w, t] = fight(['.......', '.......', 'G......', '.......', '.......'], ['titan', 4, 2]);
  turns(w, 3);
  assert.deepEqual([t.x, t.y], [1, 2]);
  turn(w);
  assert.equal(t.state, 'windup');
  assert.equal(w.foes.threats()[0].tiles.length, 1, 'at the edge a wide swing would leave no way out');
  turn(w);
  assert.equal(w.hearts, HEARTS - ENEMIES.titan.cost);
  const [o, u] = fight(['.......', '..G....', '.......'], ['titan', 3, 1]);
  turn(o);
  assert.deepEqual(o.foes.threats()[0].tiles.map((q) => `${q.x},${q.y}`).sort(), ['2,0', '2,1', '2,2']);
  turn(o, [-1, 0]);
  assert.equal(o.hearts, HEARTS);
  assert.equal(u.state, 'wait');
});

test('a titan shrugs off small bombs and takes a lot of killing', () => {
  const [w, t] = fight(['G........', '.........'], ['titan', 6, 0]);
  boom(w, 'gob', 6, 1);
  assert.notEqual(t.state, 'stunned');
  boom(w, 'barrel', 6, 1);
  assert.equal(t.state, 'stunned');
  assert.equal(t.health, ENEMIES.titan.health - 4);
  boom(w, 'barrel', 6, 1);
  assert.equal(w.foes.list.length, 1);
  const seen = boom(w, 'barrel', 6, 1);
  assert.equal(of(seen, 'enemyDown').length, 1);
});

test('one titan at a time, or two from round 8', () => {
  for (const [round, most] of [[5, 1], [9, 2]]) {
    const w = hush(new World(['G......', '.......'], { mode: 'clear', random: () => 0.999 }));
    w.round = round;
    w.foes.wave = 9;
    w.foes.startWave();
    const all = [...w.foes.queue, ...w.foes.list.map((e) => e.type)];
    assert.equal(all.filter((t) => t === 'titan').length, most);
  }
});

test('tougher enemies take over as rounds go by', () => {
  const { random } = randomizer(9);
  const w = hush(new World(['G......', '.......'], { mode: 'clear', random }));
  const rank = (round) => { let sum = 0; for (let i = 0; i < 4000; i++) sum += ENEMIES[w.foes.randomType(round)].rank; return sum / 4000; };
  const ranks = [1, 3, 5, 9].map(rank);
  for (let i = 1; i < ranks.length; i++) assert.ok(ranks[i] > ranks[i - 1] + 0.3, ranks.map((r) => r.toFixed(2)).join(' '));
  assert.ok(Object.keys(MIX).every((t) => ENEMIES[t].rank >= 1 && ENEMIES[t].rank <= 5));
  const late = new Set(Array.from({ length: 4000 }, () => w.foes.randomType(9)));
  assert.equal(late.size, Object.keys(MIX).length, 'the easy ones never quite disappear');
});
