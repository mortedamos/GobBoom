import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { Duel, placeSet, sketch } from '../src/sim/duel.js';
import { idle } from '../src/sim/puzzle.js';
import { DUEL } from '../src/data/tuning.js';
import { possible } from '../server/acts.js';
import { LIMITS } from '../server/rooms.js';
import { of, randomizer, settle } from './play.js';

const seeded = (seed) => randomizer(seed).random;
// Players in the same race, joined by one list of messages as the relay would keep it.
function race(size, seed = 7) {
  const players = Array.from({ length: size }, (_, seat) => ({ seat, name: `P${seat}`, goblin: 'laurel' }));
  const sent = [];
  const all = players.map(({ seat }) => {
    const duel = new Duel({ seed, players, seat, seeded, send: (act) => sent.push({ t: 'act', seat, act: JSON.parse(JSON.stringify(act)) }) });
    return { duel, w: new World(duel.source, { mode: 'puzzle', random: randomizer(seat + 50).random }) };
  });
  const deliver = () => { while (sent.length) { const m = sent.shift(); for (const a of all) a.duel.hear(m); } };
  for (const a of all) idle(a.w);
  return { all, sent, deliver };
}

test('everyone gets the same rooms, in the same order', () => {
  const { all: [a, b] } = race(2);
  for (let n = 1; n <= DUEL.rooms; n++) {
    assert.equal(sketch(a.w), sketch(b.w), `room ${n}`);
    assert.deepEqual(a.w.drawn.supply, b.w.drawn.supply);
    if (n === 2) a.w.random();                                  // whatever else goes on in one of them
    for (const { w } of [a, b]) { w.obstacles.clear(); settle(w); assert.equal(w.round, n + 1); }
  }
});

test('every few things destroyed send a rival a set, which arrives with the bomb for it', () => {
  const { all: [a, b], deliver } = race(2);
  for (let i = 1; i < DUEL.every; i++) assert.equal(a.duel.broke(), null);
  assert.equal(a.duel.broke().name, 'P1');
  deliver();
  assert.deepEqual([a.duel.waiting.length, b.duel.waiting.length], [0, 1]);
  const { size } = b.w.obstacles;
  const bombs = () => Object.values(b.w.ammo).reduce((n, v) => n + v, 0);
  const had = bombs();
  b.w.drain();
  b.duel.update(1, b.w);
  assert.ok(b.w.obstacles.size >= size + 3);
  assert.equal(bombs(), had + 1);
  assert.equal(of(b.w.drain(), 'delivery').length, 1);
  b.duel.update(1, b.w); deliver();
  assert.equal(a.duel.rivals[0].left, b.w.obstacles.size, 'and word of it gets back');
});

test('one bomb is enough for each set, and nothing is ever walled off', () => {
  const kinds = {};
  let none = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const { all: [{ duel, w }] } = race(1, seed * 31);
    const n = 1 + (seed % DUEL.rooms);
    w.source = duel.source;
    while (w.round < n) { w.obstacles.clear(); settle(w); }
    const set = placeSet(w, duel.level(n), randomizer(seed).random);
    if (!set) { none++; continue; }
    kinds[set.type] = (kinds[set.type] || 0) + 1;
    assert.ok(w.unlocked.includes(set.type) && w.ammo[set.type] > 0);
    // Out of the way, so that only the blast is being tested.
    w.fail = () => {};
    w.detonate({ id: 9999, type: set.type, x: set.x, y: set.y, dir: set.dir, chain: null });
    for (let i = 0; i < 6 && w.phase === 'play'; i++) { w.press(null); idle(w); }
    for (const t of set.tiles) assert.ok(!w.obstacleAt(t.x, t.y), `seed ${seed}: ${set.type} left a ${t.type}`);
  }
  assert.ok(none < 8 && Object.keys(kinds).length >= 3, `${none} ${JSON.stringify(kinds)}`);
});

test('the first through the last room wins, on every copy, and leaving loses', () => {
  const { all, sent, deliver } = race(3);
  const [a, b, c] = all;
  b.duel.solved(DUEL.rooms - 1);
  assert.equal(sent.length, 0);
  c.duel.solved(DUEL.rooms); b.duel.solved(DUEL.rooms);
  deliver();
  assert.deepEqual(all.map((x) => x.duel.over.name), ['P2', 'P2', 'P2']);
  assert.equal(a.duel.broke(), null);
  const two = race(2).all[0].duel;
  assert.equal(two.hear({ t: 'gone', seat: 1 }).winner, two.me);
});

test('the one in front is the one who gets hit', () => {
  const { all: [a] } = race(4);
  a.duel.hear({ t: 'act', seat: 2, act: { kind: 'room', n: 3, left: 9, map: '..' } });
  a.duel.hear({ t: 'act', seat: 3, act: { kind: 'room', n: 3, left: 2, map: '<b>' } });      // not a map: ignored
  a.duel.count = DUEL.every - 1;
  assert.equal(a.duel.broke().seat, 2);
});

test('trying a room again puts it back as it was', () => {
  const { all: [{ w, duel }] } = race(1);
  const was = sketch(w);
  const { supply } = structuredClone(w.drawn);
  placeSet(w, duel.level(1));
  assert.notEqual(sketch(w), was);
  assert.ok(w.retry());
  idle(w);
  assert.equal(sketch(w), was);
  assert.deepEqual(w.drawn.supply, supply);
});

test('the relay knows every action a race sends', () => {
  const kinds = new Set();
  for (let seed = 1; seed <= 25; seed++) {
    const { all, sent, deliver } = race(2, seed * 17);
    for (let n = 1; n <= DUEL.rooms; n++) {
      for (const a of all) { a.duel.update(1, a.w); for (let i = 0; i < DUEL.every; i++) a.duel.broke(); a.duel.solved(n); }
      for (const { act } of sent) { assert.ok(possible(act, true) && JSON.stringify(act).length <= LIMITS.act, JSON.stringify(act)); kinds.add(act.kind); }
      deliver();
      for (const { w } of all) { w.obstacles.clear(); settle(w); }
    }
  }
  assert.deepEqual([...kinds].sort(), ['done', 'room', 'set']);
});

test('what a rival blows up can be heard, and their progress seen', () => {
  const { all: [a] } = race(2);
  const says = (n, left, map) => a.duel.hear({ t: 'act', seat: 1, act: { kind: 'room', n, left, map } });
  const [p] = a.duel.rivals;
  assert.equal(says(1, 4, '##/##/G.'), null, 'the first report is nothing new');
  assert.equal(says(1, 4, '##/##/Go'), null, 'nor is putting a bomb down');
  assert.deepEqual(says(1, 2, '#./#./G.'), { heard: p, blasts: 1, broke: 2 });
  assert.equal(a.duel.progress(p), 0.5 / DUEL.rooms);
  assert.equal(says(1, 5, '##/##/G#'), null, 'more arriving is quiet');
  says(1, 5, '##/##/oo');
  assert.deepEqual(says(1, 5, '##/##/G.'), { heard: p, blasts: 2, broke: 0 }, 'a miss still makes a noise');
  assert.deepEqual(says(2, 9, '###/###/###'), { heard: p, blasts: 1, broke: 5 });
  assert.equal(a.duel.progress(p), 1 / DUEL.rooms);
  assert.equal(a.duel.hear({ t: 'act', seat: 0, act: { kind: 'room', n: 1, left: 1, map: '#' } }), null, 'your own are heard already');
});
