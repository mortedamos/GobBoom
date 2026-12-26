import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { makeField } from '../src/data/fields.js';
import { priceOf, DRINKS, DRINK_DROUGHT, DRINK_TURNS, DROPS, HEARTS, MEAD_EVERY, PRICES, SURVIVAL, THROWABLE } from '../src/data/tuning.js';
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
  assert.equal(w.drinks.boom, DRINK_TURNS);     // every round still to come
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
  assert.equal(w.drinks.boom, DRINK_TURNS);
  w.select('barrel');
  assert.notEqual(w.selected, 'barrel');
  w.endRound(); settle(w); w.nextRound();
  assert.deepEqual(w.unlocked, ['gob']);
});

test('prices rise with the rounds, more in the mode that pays more', () => {
  assert.equal(priceOf('gold', 'clear', 1), PRICES.gold);
  for (const mode of ['clear', 'survival']) for (let r = 1; r < 12; r++) assert.ok(priceOf('gold', mode, r + 1) >= priceOf('gold', mode, r));
  assert.ok(priceOf('gold', 'clear', 5) > priceOf('gold', 'survival', 5));
  assert.equal(priceOf('gold', 'clear', 30), priceOf('gold', 'clear', 7));      // up to a point
  const w = quiet();
  w.round = 4;
  w.openShop();
  for (const o of w.offers) assert.equal(o.price, priceOf(o.id, 'clear', 4));
});

test('the shop stops the controls', () => {
  const w = quiet();
  w.endRound(); settle(w);
  w.press([1, 0]);
  assert.equal(w.throwNow('gob', 3, 0), false);
  for (let i = 0; i < 100; i++) w.update(1 / 60);
  assert.equal(w.goblin.x, 0);
});

test('drinks count down in turns, not between rounds, and a refill starts again', () => {
  const w = quiet();
  give(w, 'gold');
  turns(w, 5);
  assert.equal(w.drinks.gold, DRINK_TURNS - 5);
  w.endRound(); settle(w); w.nextRound(); hush(w);
  assert.equal(w.drinks.gold, DRINK_TURNS - 5);
  give(w, 'gold');
  assert.equal(w.drinks.gold, DRINK_TURNS);
  const e = turns(w, DRINK_TURNS - 1);
  assert.ok(w.drinking('gold') && !of(e, 'woreOff').length);
  assert.equal(of(turn(w), 'woreOff').length, 1);
  assert.equal(w.drinking('gold'), false);
});

test('a drink picked up on the move gets its full length', () => {
  const w = quiet();
  w.bottles.push({ id: 91, type: 'boom', x: 1, y: 0, left: 9 });
  turn(w, [1, 0]);
  assert.equal(w.drinks.boom, DRINK_TURNS);
});

test('extra throws go when the punch wears off', () => {
  const w = quiet();
  give(w, 'punch');
  w.drinks.punch = 1;
  turn(w);
  assert.deepEqual([w.throws, w.ammo.gob], [1, 1]);
});

test('three drinks at most: another pushes out the oldest', () => {
  const w = quiet();
  give(w, 'punch', 'gold', 'boom');
  assert.equal(w.throws, 3);                       // punch, and Beverage Goblin
  give(w, 'stout');
  assert.deepEqual(Object.keys(w.drinks), ['gold', 'boom', 'stout']);
  assert.equal(w.throws, 2);
  assert.ok(w.ammo.gob <= 2);
  give(w, 'gold');                                 // a refill makes it the newest
  give(w, 'mead');
  assert.deepEqual(Object.keys(w.drinks), ['stout', 'gold', 'mead']);
  assert.ok(w.party);
});

test('a fourth drink asks before it replaces the oldest, and can be left alone', () => {
  const step = (w) => { for (let i = 0; i < 90 && !w.offer; i++) w.update(1 / 60); };
  const w = quiet();
  give(w, 'boom', 'stout', 'gold');
  w.bottles.push({ id: 91, type: 'mead', x: 1, y: 0, left: 9 });
  w.press([1, 0]); step(w);
  assert.deepEqual([w.offer.bottle.type, w.offer.lost], ['mead', 'boom']);
  const { turn: now } = w;
  assert.equal(w.myTurn, false);
  w.press([1, 0]); w.requestThrow(4, 0);
  for (let i = 0; i < 60; i++) w.update(1 / 60);              // nothing moves until it is answered
  assert.deepEqual([w.turn, w.goblin.x, w.queued, w.pendingThrow], [now, 1, null, null]);
  w.answer(false);
  step(w);
  assert.equal(w.offer, null);
  assert.deepEqual(Object.keys(w.drinks), ['boom', 'stout', 'gold']);
  assert.equal(w.bottles.length, 1);
  assert.equal(w.turn, now + 1);
  w.press([1, 0]); step(w); w.press([-1, 0]); step(w);         // away and back again
  assert.equal(w.offer.bottle.type, 'mead');
  w.answer(true);
  assert.deepEqual(Object.keys(w.drinks), ['stout', 'gold', 'mead']);
  assert.equal(w.bottles.length, 0);
  // More of something already active never needs asking about.
  w.bottles.push({ id: 92, type: 'gold', x: 1, y: 1, left: 9 });
  settle(w); w.press([0, 1]); step(w);
  assert.equal(w.offer, null);
  assert.equal(w.bottles.length, 0);
});

test('drinks left at the end of a round are offered one by one before the shop', () => {
  const w = quiet();
  give(w, 'boom', 'stout', 'gold');
  w.bottles.push({ id: 91, type: 'mead', x: 8, y: 2, left: 9 }, { id: 92, type: 'cider', x: 7, y: 2, left: 9 });
  w.endRound();
  const asked = [];
  for (let i = 0; i < 600 && w.phase !== 'shop'; i++) {
    w.update(1 / 60);
    if (w.offer) { asked.push(w.offer.bottle.type); w.answer(asked.length === 2); }
  }
  assert.equal(w.phase, 'shop');
  assert.deepEqual(asked, ['mead', 'cider']);
  assert.deepEqual(Object.keys(w.drinks), ['stout', 'gold', 'cider']);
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
  turns(w, MEAD_EVERY - 1);
  assert.equal(w.hearts, 4);
  turn(w);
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
  for (const id of Object.keys(DRINKS)) if (id !== 'mead') w.drinks[id] = 2;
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
    for (let i = 0; i < 9000 && w.round < 8; i++) {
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

test('a treasure trow fetches gold within three tiles, round walls but not over water', () => {
  const lay = (rows, coins) => {
    const w = hush(new World(rows, { mode: 'clear' }));
    w.coins = coins.map(([x, y], i) => ({ id: 900 + i, x, y, amount: 10, left: 15, ready: true }));
    return w;
  };
  const w = lay(['G..W....', '........'], [[3, 1], [4, 0], [2, 1]]);
  const before = w.gold;
  settle(w); for (let i = 0; i < 300; i++) w.update(1 / 60);
  assert.equal(w.gold, before);                    // nobody to fetch it yet
  give(w, 'trow');
  for (let i = 0; i < 300; i++) w.update(1 / 60);
  assert.equal(w.gold, before + 20);
  assert.deepEqual(w.coins.map((c) => c.x), [4]);  // too far away
  assert.ok(w.myTurn);                             // and it never holds up a turn
  delete w.drinks.trow;
  w.update(1 / 60);
  assert.equal(w.trow, null);
  const v = lay(['G.~.', '..~.'], [[3, 0]]);
  give(v, 'trow');
  for (let i = 0; i < 300; i++) v.update(1 / 60);
  assert.equal(v.coins.length, 1);
});

// ---- drinks from the sky ----
// Nobody about, but not so hushed that no drinks come.
const airy = (rows, mode = 'survival', roll = 0) => {
  const dice = { roll };
  const w = new World(rows, { mode, random: () => dice.roll });
  hush(w);
  w.foes.quiet = false;
  w.foes.endTurn = () => {};
  return { w, dice };
};
const BARE = ['G........', '.........', '....C.CC.', '.........', '.........'];

test('drinks parachute in 6 to 12 turns apart, wherever there is a fight', () => {
  for (const [roll, wait] of [[0, DROPS.every[0]], [0.999, DROPS.every[1]]]) {
    const { w } = airy(BARE, 'survival', roll);
    assert.equal(w.nextParcel, wait);
    turns(w, wait - 1);
    assert.equal(w.parcel, null);
    const seen = turn(w);
    const p = { ...w.parcel };
    assert.deepEqual(of(seen, 'parcel').map((e) => e.drink), [p.type]);
    assert.equal(p.due, DROPS.warning);
    assert.equal(w.nextParcel, wait, 'the next one is on its way');
    assert.equal(of(turns(w, DROPS.warning), 'delivered').length, 1);
    assert.ok(!w.parcel && w.bottles.some((b) => b.x === p.x && b.y === p.y && b.type === p.type));
  }
  for (const mode of ['practice', 'puzzle']) {
    const w = new World(mode === 'puzzle' ? { terrain: 'meadow', rows: BARE, supply: { gob: 9 } } : BARE, { mode, random: () => 0 });
    turns(w, 14);
    assert.ok(!w.parcel && !w.bottles.length, mode);
  }
});

test('each object destroyed and each heart lost brings the next drink a turn closer', () => {
  const { w } = airy(BARE, 'survival', 0.999);
  const from = w.nextParcel;
  w.detonate({ id: 900, type: 'gob', x: 7, y: 1, chain: null });      // one crate of the three
  settle(w);
  assert.equal(w.nextParcel, from - 1);
  w.hurt(2, { x: 0, y: 1 }, 0);
  assert.equal(w.nextParcel, from - 3);
  w.hasten(99);
  assert.equal(w.nextParcel, 0);
  settle(w);
  turn(w);
  assert.ok(w.parcel, 'at the end of the very next turn');
});

test('a drink still in the air when an area is won comes down in the next', () => {
  const { w } = airy(BARE);
  w.hasten(99);
  turn(w);
  assert.ok(w.parcel);
  w.layOut();
  assert.deepEqual([w.parcel, w.nextParcel], [null, 1]);
});
