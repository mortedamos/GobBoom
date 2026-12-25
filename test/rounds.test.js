import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { makeField } from '../src/data/fields.js';
import { DRINKS, DRINK_DROUGHT, DRINK_ROUNDS, HEARTS, PRICES, SURVIVAL, THROWABLE } from '../src/data/tuning.js';
import { hush, of, randomizer, settle, turn, turns } from './play.js';

const quiet = (map = ['G.........', '..........', '..........'], mode = 'clear') => {
  const w = new World(map, { mode, random: () => 0.5 });
  return hush(w);
};
const boom = (w, type, x, y) => w.detonate({ id: 0, type, x, y, chain: null });
const give = (w, ...ids) => ids.forEach((type) => w.drink({ type }));

test("Clear 'Em Out: two waves, then a shop, then a fresh field", () => {
  const w = new World(makeField, { mode: 'clear' });
  w.obstacles.clear();
  const e = w.drain();
  for (let i = 0; i < 40 && w.phase !== 'shop'; i++) { if (w.foes.list.length) w.foes.list = []; e.push(...turn(w)); }
  assert.equal(of(e, 'wave').length, 2);
  assert.equal(of(e, 'roundWon').length, 1);
  assert.equal(w.phase, 'shop');
  assert.ok(w.quickBonus > 0);
  assert.equal(w.gold, w.quickBonus);
  w.nextRound();
  assert.equal(w.round, 2);
  assert.ok(w.foes.list.length > 0);
  assert.equal(w.phase, 'play');
  assert.ok(w.obstacles.size > 5);
});

test('Last Goblin Standing: the round ends after its last turn, and enemies flee', () => {
  const w = new World(makeField, { mode: 'survival' });
  const e = [];
  for (let i = 1; i < SURVIVAL.turns; i++) { w.goblin.safe = true; w.hearts = HEARTS; e.push(...turn(w)); }
  assert.equal(of(e, 'roundWon').length, 0);
  assert.ok(w.foes.list.length > 0 && w.foes.list.length <= SURVIVAL.most(1));
  assert.ok(!of(e, 'arriving').some((a) => a.enemy.type === 'wizard'));
  w.hearts = HEARTS;
  const f = turn(w);
  assert.equal(of(f, 'roundWon').length, 1);
  assert.ok(of(f, 'retreat').length > 0);
  assert.equal(w.phase, 'shop');
});

test('gold and drinks left on the ground are swept up before the shop', () => {
  const w = quiet();
  boom(w, 'gob', 9, 2);
  w.coins.push({ id: 90, x: 9, y: 2, amount: 10, left: 9, ready: true });
  w.bottles.push({ id: 91, type: 'boom', x: 8, y: 2, left: 9 });
  w.endRound();
  settle(w);
  assert.equal(w.phase, 'shop');
  assert.equal(w.gold, 10 + w.quickBonus);
  w.nextRound();
  assert.equal(w.drinks.boom, DRINK_ROUNDS);     // every round still to come
});

test('the last chain is paid before the shop opens, and nothing hurts by then', () => {
  const w = quiet(['G.KKKKKKKK', '..........', '..........']);
  w.endRound();
  boom(w, 'gob', 2, 1);
  settle(w);
  assert.equal(w.hearts, HEARTS);
  assert.equal(w.liveChains.size, 0);
  assert.equal(w.phase, 'shop');
});

test('the shop sells a random handful of explosives and drinks', () => {
  const { random } = randomizer(8);
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    const w = hush(new World(makeField, { mode: 'clear', random }));
    w.endRound(); settle(w);
    assert.equal(w.offers.length, 5);
    assert.equal(new Set(w.offers.map((o) => o.id)).size, 5);
    assert.ok(w.offers.every((o) => o.id !== 'gob' && o.price === PRICES[o.id]));
    for (const o of w.offers) seen.add(o.id);
  }
  assert.equal(seen.size, THROWABLE.length - 1 + Object.keys(DRINKS).length);
});

test('a bought explosive is unlocked for one round', () => {
  const w = quiet();
  assert.deepEqual(w.unlocked, ['gob', 'barrel']);
  w.gold = 100;
  assert.equal(w.buy('rocket'), false);            // the shop is shut
  w.endRound(); settle(w);
  w.offers = [{ kind: 'explosive', id: 'rocket', price: 25, sold: false }, { kind: 'drink', id: 'boom', price: 30, sold: false }];
  w.gold = 60;
  assert.equal(w.buy('cross'), false);             // not on sale
  assert.ok(w.buy('rocket'));
  assert.equal(w.buy('rocket'), false);            // sold out
  assert.ok(w.buy('boom'));
  assert.equal(w.gold, 5);
  w.nextRound(); hush(w);
  assert.deepEqual(w.unlocked, ['gob', 'rocket']);
  assert.equal(w.drinks.boom, DRINK_ROUNDS);
  w.select('barrel');
  assert.notEqual(w.selected, 'barrel');
  w.endRound(); settle(w); w.nextRound();
  assert.deepEqual(w.unlocked, ['gob']);
});

test('the shop stops the controls', () => {
  const w = quiet();
  w.endRound(); settle(w);
  w.press([1, 0]);
  assert.equal(w.throwNow('gob', 3, 0), false);
  for (let i = 0; i < 100; i++) w.update(1 / 60);
  assert.equal(w.goblin.x, 0);
});

test('drinks last four rounds, and another of the same starts again', () => {
  const w = quiet();
  give(w, 'gold');
  const next = () => { w.endRound(); settle(w); w.nextRound(); hush(w); };
  next(); next(); next();
  assert.equal(w.drinks.gold, 1);
  give(w, 'gold');
  assert.equal(w.drinks.gold, DRINK_ROUNDS);
  for (let i = 0; i < DRINK_ROUNDS; i++) next();
  assert.equal(w.drinking('gold'), false);
});

test('cider gives a second move and punch a second throw, from the turn they are drunk', () => {
  const w = quiet();
  give(w, 'cider');
  w.press([1, 0]); settle(w);
  assert.equal(w.turn, 1);
  w.press([1, 0]); settle(w);
  assert.deepEqual([w.turn, w.goblin.x], [2, 2]);
  turn(w);                                         // staying put ends the turn at once
  assert.equal(w.turn, 3);
  const v = quiet();
  give(v, 'punch');
  assert.ok(v.throwNow('gob', 5, 2)); settle(v);
  assert.ok(v.throwNow('gob', 7, 2)); settle(v);
  assert.equal(v.throwNow('gob', 3, 2), false);
});

test('each drink does its job', () => {
  let w = quiet();
  give(w, 'gold');
  w.coins.push({ id: 90, x: 0, y: 0, amount: 10, left: 9, ready: true });
  settle(w);
  assert.equal(w.gold, 20);

  w = quiet(['.....', '.....', 'G....', '.....', '.....']);
  assert.equal(w.blast('barrel', 2, 2).length, 9);
  give(w, 'boom');
  assert.equal(w.blast('barrel', 2, 2).length, 25);
  assert.equal(w.blast('gob', 2, 2).length, 9);

  give(w, 'stout');
  boom(w, 'gob', 0, 2);
  assert.equal(w.hearts, HEARTS);
  assert.notEqual(w.goblin.mode, 'fling');
  w.hurt(1, { x: 1, y: 2 }, 1);         // but enemies still hurt
  assert.equal(w.hearts, HEARTS - 1);

  w = quiet();
  w.hearts = 2;
  give(w, 'mead');
  assert.equal(w.hearts, 4);
  w.endRound(); settle(w); w.nextRound();
  assert.equal(w.hearts, 5);
});

test('three drinks make a Beverage Goblin: +2 a link and two throws a turn', () => {
  const chain = (...ids) => {
    const w = quiet(['..KKKK....', 'G.........', '..........']);
    give(w, ...ids);
    boom(w, 'gob', 2, 1);
    return [w, of(settle(w), 'chainEnd')[0]];
  };
  assert.equal(chain('gold', 'stout')[1].count, 5);
  const [w, end] = chain('gold', 'stout', 'mead');
  assert.ok(w.party);
  assert.equal(end.count, 9);
  turn(w);
  assert.ok(w.throwNow('gob', 5, 2)); settle(w);
  assert.ok(w.throwNow('gob', 7, 2)); settle(w);
  assert.equal(w.throwNow('gob', 3, 2), false);
});

test('a drink always turns up after a long dry spell, and it is one you lack', () => {
  const w = quiet();
  give(w, 'gold', 'boom', 'stout', 'cider', 'punch');
  for (let i = 0; i < DRINK_DROUGHT; i++) w.maybeDropDrink(5, 1);
  assert.equal(w.bottles.length, 0);
  w.maybeDropDrink(5, 1);
  assert.equal(w.bottles[0].type, 'mead');
});

test('both modes hold together over many random rounds', () => {
  const { random, pick } = randomizer(4242);
  const types = THROWABLE;
  for (const mode of ['survival', 'clear']) {
    const w = new World(makeField, { mode, random });
    let drinks = 0; let bought = 0; let earned = 0;
    for (let i = 0; i < 4000 && w.round < 8; i++) {
      if (w.phase === 'shop') { for (const o of [...w.offers]) if (w.buy(o.id)) bought++; w.nextRound(); }
      w.hearts = HEARTS;
      const f = w.foes.list[pick(w.foes.list.length)];
      w.throwNow(types[pick(6)], f ? f.x : pick(15), f ? f.y : pick(15));
      for (const e of turn(w, [[1, 0], [-1, 0], [0, 1], [0, -1], null][pick(5)])) { if (e.type === 'drink') drinks++; if (e.type === 'coins') earned += e.amount; }
      assert.ok(w.gold >= 0 && Object.values(w.ammo).every((n) => n >= 0));
    }
    assert.equal(w.round, 8, `${mode} stuck in round ${w.round}`);
    assert.ok(drinks > 0 && bought > 0);
    console.log(`${mode}: ${w.turn} turns, ${drinks} drinks, ${earned} gold, ${bought} purchases in 7 rounds`);
  }
});
