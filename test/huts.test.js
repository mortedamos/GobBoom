import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { makeField } from '../src/data/fields.js';
import { MEADOW, MEADOW_HUTS } from '../src/data/meadow.js';
import { CHEST, HEARTS, HUTS, THROWABLE } from '../src/data/tuning.js';
import { hush, of, randomizer, settle, turn, turns } from './play.js';

const rows = Array(9).fill('.........').map((r, y) => (y === 4 ? 'G........' : r));
// A field with one hut on it, and random numbers of our choosing.
const lot = (w, h, { mode = 'clear', random = () => 0, x = 3, y = 3 } = {}) => {
  const world = hush(new World({ terrain: 'meadow', rows, huts: [{ x, y, w, h }] }, { mode, random }));
  world.foes.quiet = true;
  world.unlocked = [...THROWABLE];
  for (const id of THROWABLE) world.ammo[id] = 1;
  return world;
};
const power = (type, w, x, y) => { w.detonate({ id: 999, type, x, y, dir: null, chain: null }); return settle(w); };

test('fields sometimes have huts, in every size, always on open ground', () => {
  const { random } = randomizer(3);
  const sizes = new Set();
  let some = 0;
  for (let i = 0; i < 400; i++) {
    const f = makeField(random);
    if (f.huts.length) some++;
    for (const { x, y, w, h } of f.huts) {
      sizes.add([w, h].sort().join('x'));
      for (let j = 0; j < h; j++) for (let k = 0; k < w; k++) assert.equal(f.rows[y + j][x + k], 'H');
    }
    assert.equal(f.rows.join('').split('H').length - 1, f.huts.reduce((n, a) => n + a.w * a.h, 0));
  }
  assert.deepEqual([...sizes].sort(), ['1x1', '1x2', '2x2', '2x3']);
  assert.ok(some > 180 && some < 290, `${some} of 400 fields`);
});

test('a hut blocks every tile it stands on', () => {
  const w = lot(3, 2);
  for (const [x, y] of [[3, 3], [5, 3], [3, 4], [5, 4]]) {
    assert.equal(w.canEnter(x, y), false);
    assert.equal(w.canLand('gob', x, y), false);
  }
  assert.ok(w.canEnter(6, 4));
});

test('a Gob Bomb levels an outhouse but only cracks a big shed', () => {
  const small = lot(1, 1);
  assert.equal(of(power('gob', small, 3, 4), 'hutBroken').length, 1);
  assert.ok(small.canEnter(3, 3));
  const big = lot(3, 2);
  assert.equal(of(power('gob', big, 2, 3), 'hutCracked').length, 1);
  assert.equal(big.obstacleAt(5, 4).toughness, HUTS[6].toughness - 1);       // the whole hut feels it
  power('gob', big, 2, 3);
  const e = power('gob', big, 2, 3);                                          // damage adds up
  assert.equal(of(e, 'hutBroken').length, 1);
  for (let y = 3; y < 5; y++) for (let x = 3; x < 6; x++) assert.ok(!big.obstacleAt(x, y));
});

test('one blast over several tiles counts once, and one Big Barrel is enough', () => {
  const w = lot(2, 2);
  assert.equal(of(power('fire', w, 3, 3), 'hutCracked').length, 1);
  const b = lot(3, 2);
  assert.equal(of(power('barrel', b, 2, 3), 'hutBroken').length, 1);
  assert.ok(b.score >= 150);
});

test('a chest can hold everything promised, and nobody can tell beforehand', () => {
  const seen = {};
  const { random } = randomizer(77);
  let chests = 0;
  for (let i = 0; i < 700; i++) {
    const w = lot(3, 2, { random });
    w.unlocked = ['gob', 'barrel'];
    w.hearts = 3;
    assert.ok(!('chest' in w.obstacleAt(3, 3)));
    power('barrel', w, 2, 3);
    if (!w.chests.length) continue;
    chests++;
    const [c] = w.chests;
    Object.assign(w.goblin, { x: c.x, y: c.y, fromX: c.x, fromY: c.y });
    const before = { gold: w.gold, unlocked: w.unlocked.length };
    w.update(1 / 60);
    const [open] = of(w.drain(), 'opened');
    if (open.prize) {
      seen[open.prize] = (seen[open.prize] || 0) + 1;
      assert.equal(w.loot, null);
      if (open.prize === 'trap') assert.equal(w.hearts, 2);
    } else {
      assert.equal(w.loot, c);
      assert.equal(c.items.length, 3);
      assert.equal(new Set(c.items.map((o) => o.kind)).size, 3);
      for (const [n, item] of [...c.items].entries()) {
        seen[item.kind] = (seen[item.kind] || 0) + 1;
        assert.ok(w.take(n));
        if (item.kind === 'gold') assert.ok(w.gold > before.gold);
        if (item.kind === 'hearts') assert.ok(w.hearts >= 5);
        if (item.kind === 'drink') assert.ok(w.drinking(item.id));
        if (item.kind === 'unlock') { assert.equal(w.unlocked.length, before.unlocked + 1); assert.equal(w.ammo[item.id], 1); }
      }
      assert.equal(w.loot, null);
    }
    assert.equal(w.chests.length, 0);
  }
  assert.ok(chests / 700 > 0.68 && chests / 700 < 0.82, `${chests} chests`);
  for (const prize of Object.keys(CHEST)) assert.ok(seen[prize] > 8, `${prize}: ${seen[prize]}`);
});

test('a lit keg in a chest leaves time to get away', () => {
  for (const brew of [false, true]) {
    const w = lot(1, 1, { x: 0, y: 0 });
    if (brew) w.drink({ type: 'boom' });
    w.chests.push({ id: 5, x: 1, y: 4, tiles: 1 });
    w.random = () => 0.999;                         // the last thing on the list
    const e = turn(w, [1, 0]);
    assert.equal(of(e, 'opened')[0].prize, 'keg');
    const run = [turn(w, [1, 0]), turn(w, [1, 0]), brew ? turn(w, [1, 0]) : []].flat();
    if (!of(run, 'explode').length) run.push(...turn(w));
    assert.equal(of(run, 'explode').length, 1);
    assert.equal(w.hearts, HEARTS);
    assert.ok(!w.regrowing.some((r) => r.type === 'keg'));
  }
});

test('everything waits while you choose, and what you leave stays in the chest', () => {
  const w = lot(1, 1, { x: 0, y: 0 });
  Object.assign(w, { hearts: 3, unlocked: ['gob'] });
  const items = [{ kind: 'gold', amount: 20 }, { kind: 'hearts', amount: 2 }, { kind: 'unlock', id: 'fire' }];
  w.chests.push({ id: 5, x: 1, y: 4, tiles: 6, items });
  const step = (n = 90) => { for (let i = 0; i < n && !w.loot; i++) w.update(1 / 60); };
  w.press([1, 0]);
  step();
  assert.ok(w.loot);
  const { turn: now } = w;
  w.press([1, 0]);
  w.requestThrow(2, 4);
  for (let i = 0; i < 60; i++) w.update(1 / 60);
  assert.deepEqual([w.turn, w.queued, w.pendingThrow, w.myTurn], [now, null, null, false]);
  assert.ok(w.take(0));
  assert.equal(w.take(0), false);                      // not twice
  assert.equal(w.gold, 20);
  w.leaveChest();
  settle(w);
  turn(w);                                             // standing on it doesn't nag
  assert.deepEqual([w.chests.length, w.hearts], [1, 3]);
  turn(w, [1, 0]);
  w.hearts = HEARTS;
  w.press([-1, 0]);
  step();
  assert.ok(w.loot, 'opens again');
  assert.equal(w.take(1), false, 'hearts are no use when full');
  w.takeAll();
  assert.ok(w.unlocked.includes('fire'));
  assert.deepEqual([w.loot, w.chests.length], [null, 1]);
  w.hearts = 4;
  w.endRound();
  settle(w);                                           // the last chance
  assert.deepEqual([w.hearts, w.chests.length, w.phase], [HEARTS, 0, 'shop']);
});

test('chests are opened for you when the round is won, without the nasty ones', () => {
  for (const luck of [0, 0.4, 0.6, 0.8, 0.999]) {
    const w = lot(1, 1, { x: 0, y: 0 });
    w.unlocked = ['gob'];
    w.chests.push({ id: 5, x: 7, y: 7, tiles: 6 });
    w.random = () => luck;
    w.endRound();
    const e = settle(w);
    assert.equal(of(e, 'opened')[0].prize, null);
    assert.ok(of(e, 'took').length > 1);
    assert.equal(w.chests.length, 0);
    assert.ok(!w.offers.some((o) => w.bought.includes(o.id)), 'the shop sells something already won');
  }
});

test('huts grow back in practice, and very rarely in a fight', () => {
  for (const h of MEADOW_HUTS) for (let j = 0; j < h.h; j++) for (let i = 0; i < h.w; i++) assert.equal(MEADOW[h.y + j][h.x + i], '.');
  const p = lot(3, 2, { mode: 'practice' });
  power('barrel', p, 4, 2);
  assert.ok(!p.obstacleAt(4, 4));
  assert.equal(p.chests.length, 0);
  turns(p, 16);
  assert.equal(p.obstacleAt(4, 4)?.type, 'hut');
  const f = lot(2, 1, { random: () => 0.5 });
  power('barrel', f, 2, 3);
  assert.equal(f.regrowing.length, 0);
  const { random } = randomizer(5);
  let back = 0;
  for (let i = 0; i < 2000; i++) {
    const w = lot(1, 1, { random });
    power('gob', w, 3, 4);
    back += w.regrowing.filter((r) => r.hut).length;
  }
  assert.ok(back > 60 && back < 145, `${back} of 2000 rebuilt`);
});

test('a rebuilt hut waits until its ground is clear and the goblin has room', () => {
  const w = lot(1, 1, { x: 3, y: 3 });            // luck of 0: always rebuilt
  power('gob', w, 3, 4);
  w.chests = [];
  w.random = () => 0.5;
  Object.assign(w.goblin, { x: 3, y: 4, fromX: 3, fromY: 4 });
  turns(w, 20);
  assert.ok(!w.obstacleAt(3, 3), 'built right beside the goblin');
  Object.assign(w.goblin, { x: 8, y: 8, fromX: 8, fromY: 8 });
  turns(w, 2);
  const hut = w.obstacleAt(3, 3);
  assert.equal(hut?.type, 'hut');
  assert.equal(hut.toughness, HUTS[1].toughness);
});
