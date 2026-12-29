// The mayhem meter, Goblin Frenzy, dares, cursed deals, Chicken Bombs and the damage bill.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { World } from '../src/sim/world.js';
import { makeField } from '../src/data/fields.js';
import { HEARTS, TERRAINS } from '../src/data/tuning.js';
import { DARES, DEALS, FRENZY, MAYHEM } from '../src/data/mayhem.js';
import { DEEDS, KINDS, makeBill, readBill } from '../src/data/bill.js';
import { readSave } from '../src/saves.js';
import { hush, of, randomizer, settle, turn, turns } from './play.js';

const OPEN = Array.from({ length: 11 }, (_, y) => (y === 5 ? '.....G.....' : '...........'));
const field = (map = OPEN, o = {}) => hush(new World(map, { mode: 'clear', goblin: 'laurel', random: randomizer(o.seed || 7).random, ...o }));
const foe = (w, type, x, y) => { const e = w.foes.spawn(type, x, y); w.foes.set(e, 'stunned', 99); return e; };
const lay = (w, type, x, y, more = {}) => { const b = { id: w.nextId++, type, x, y, state: 'armed', timer: Infinity, fuse: null, chain: null, own: true, by: w.me, ...more }; w.bombs.push(b); return b; };

test('wrecking things fills the mayhem meter, and so does a near miss', () => {
  const w = field(['CC.........', 'CC.........', '...........', '.....G.....', '...........']);
  assert.equal(w.mayhem.level, 0);
  lay(w, 'gob', 1, 2, { fuse: 1 });
  turn(w);
  assert.equal(w.mayhem.level, MAYHEM.smash);
  lay(w, 'gob', 5, 1, { fuse: 1 });              // reaches the tile beside the goblin
  const e = turn(w);
  assert.equal(of(e, 'phew').length, 1);
  assert.equal(w.mayhem.level, MAYHEM.smash + MAYHEM.near);
});

test('being hit is no near miss, and there is no meter in Vs., puzzles or practice', () => {
  const w = field();
  lay(w, 'gob', 5, 4, { fuse: 1 });
  assert.equal(of(turn(w), 'phew').length, 0);
  assert.equal(w.mayhem.level, 0);
  for (const mode of ['practice', 'puzzle']) {
    const v = new World(mode === 'puzzle' ? { terrain: 'meadow', rows: OPEN, supply: { gob: 1 } } : OPEN, { mode, random: randomizer(3).random });
    v.mayhem.gain(500);
    assert.equal(v.mayhem.level, 0);
  }
});

test('a full meter calls in tiny goblins, who leave again after a while', () => {
  const w = field();
  foe(w, 'titan', 0, 0);
  w.mayhem.gain(500);
  let e = turn(w);
  assert.equal(of(e, 'frenzy').length, 1);
  assert.equal(w.mayhem.mob.length, FRENZY.goblins);
  assert.equal(w.mayhem.level, 0);
  w.mayhem.gain(500);
  assert.equal(w.mayhem.level, 0, 'not while they are here');
  e = turns(w, FRENZY.turns);
  assert.equal(of(e, 'frenzyOver').length, 1);
  assert.equal(w.mayhem.mob.length, 0);
});

test('tiny goblins punch enemies, rob them, light fuses, start fires and boot bombs back', () => {
  const seen = {};
  for (let seed = 1; seed < 60; seed++) {
    const w = field(['...........', '.C...T...C.', '...........', '...........', '...........', '.....G.....', '...........', '...........', '...........', '...........', '...........'], { seed: seed * 991 });
    const k = w.foes.spawn('knight', 2, 3); w.foes.set(k, 'wait', 9);
    const boss = foe(w, 'archer', 8, 3);
    w.mayhem.level = MAYHEM.full;
    turn(w);
    lay(w, 'barrel', 9, 5);
    lay(w, 'gob', 6, 2, { fuse: 9, own: false, foe: boss });
    for (const { kind, on } of of(turn(w), 'imp')) {
      seen[kind] = (seen[kind] || 0) + 1;
      if (kind === 'punch') assert.equal(on.state, 'stunned');
      if (kind === 'light') assert.equal(on.fuse, FRENZY.fuse);
      if (kind === 'filch') assert.ok(w.coins.length);
    }
  }
  assert.deepEqual(Object.keys(seen).sort(), ['arson', 'filch', 'light', 'punch', 'return']);
});

test('whatever they get up to, there is always a way out', () => {
  let turnsPlayed = 0, trapped = 0;
  for (let s = 1; s <= 40; s++) {
    const w = new World(makeField, { mode: 'clear', goblin: 'laurel', random: randomizer(s * 613).random });
    w.mayhem.deals = ['legs', 'big'];
    for (let i = 0; i < 25 && w.phase === 'play'; i++) {
      w.mayhem.level = MAYHEM.full;
      w.hearts = HEARTS;
      if (i % 4 === 0) lay(w, 'chicken', ...(w.foes.randomSpot((x, y) => w.foes.gap(x, y) > 2) || [0, 0]), { fuse: 4 });
      const e = turn(w);
      if (!w.myTurn || of(e, 'fling').length) continue;
      turnsPlayed++;
      if (!w.foes.escape()) trapped++;
    }
  }
  assert.ok(turnsPlayed > 400, `${turnsPlayed}`);
  assert.ok(trapped <= turnsPlayed / 100, `${trapped} of ${turnsPlayed}`);
});

test('a dare is offered every round, and pays the moment it is done', () => {
  const w = field(['C..........', '...........', '...........', '.....G.....', '...........']);
  assert.ok(DARES[w.mayhem.dare.id]);
  w.mayhem.dare = { id: 'smash', n: 0, of: 1, gold: 20, state: 'on', ask: '' };
  const { gold } = w;
  lay(w, 'gob', 0, 1, { fuse: 1 });
  assert.equal(of(turn(w), 'dareDone').length, 1);
  assert.equal(w.gold, gold + 20);
});

test('dares about how you win are judged at the end', () => {
  const daring = (id, happen) => {
    const w = field();
    w.mayhem.dare = { id, n: 0, of: 1, gold: 20, state: 'on', ask: '' };
    happen(w);
    w.endRound();
    return w.mayhem.dare.state;
  };
  const oops = (w) => { lay(w, 'gob', 5, 4, { fuse: 1 }); turn(w); };
  assert.equal(daring('singed', oops), 'done');
  assert.equal(daring('singed', () => {}), 'failed');
  assert.equal(daring('spotless', oops), 'failed');
  assert.equal(daring('spotless', () => {}), 'done');
});

test('dares about beating enemies notice how it was done', () => {
  const beat = (id, lit) => {
    const w = field();
    w.mayhem.dare = { id, n: 0, of: DARES[id].of(1), gold: 20, state: 'on', ask: '' };
    foe(w, 'archer', 1, 1); foe(w, 'archer', 2, 1);
    lit(w);
    turn(w);
    return w.mayhem.dare.state;
  };
  assert.equal(beat('double', (w) => lay(w, 'gob', 1, 2, { fuse: 1 })), 'on');
  assert.equal(beat('double', (w) => lay(w, 'fire', 1, 2, { fuse: 1 })), 'done');
  assert.equal(beat('keg', (w) => lay(w, 'keg', 1, 2, { fuse: 1, own: false })), 'done');
  assert.equal(beat('nudge', (w) => lay(w, 'gob', 1, 2, { fuse: 1, pusher: w.me })), 'done');
  assert.equal(beat('sly', (w) => { lay(w, 'gob', 1, 2, { fuse: 9 }); w.spark([{ x: 1, y: 2 }]); }), 'done');
});

test('a cursed deal is struck in the shop and lasts one round', () => {
  const w = field();
  w.endRound(); settle(w);
  assert.equal(w.phase, 'shop');
  assert.ok(DEALS[w.bargain.id]);
  w.gold = 100;
  w.bargain = w.mayhem.priced({ id: 'big', sold: false });
  assert.equal(w.buy('big'), true);
  assert.equal(w.buy('big'), false);
  assert.equal(w.gold, 100 - w.bargain.price);
  const saved = readSave(JSON.parse(JSON.stringify(w.snapshot())));
  assert.deepEqual(saved.deals, ['big']);
  w.nextRound(); hush(w);
  assert.ok(w.mayhem.has('big'));
  assert.equal(w.reachOf('gob'), 2);
  w.endRound(); settle(w); w.nextRound();
  assert.ok(!w.mayhem.has('big'));
  const v = new World(OPEN, { mode: 'clear', from: saved, random: randomizer(5).random });
  assert.ok(v.bargain.sold);
  v.nextRound();
  assert.ok(v.mayhem.has('big'));
});

test('each deal does what it says, good and bad', () => {
  const w = field();
  w.mayhem.deals = ['glass'];
  assert.equal(w.throwsPerTurn, 2);
  lay(w, 'gob', 5, 4, { fuse: 1 });
  turn(w);
  assert.equal(w.hearts, HEARTS - 2);
  w.mayhem.deals = ['rowdy'];
  w.mayhem.level = 0;
  w.mayhem.gain(5);
  assert.equal(w.mayhem.level, 10);
  w.mayhem.deals = ['legs'];
  w.bombs = [];
  const b = lay(w, 'keg', 1, 1, { own: false });
  turn(w);
  assert.equal(Math.abs(b.x - 1) + Math.abs(b.y - 1), 1);
  const s = field();
  s.endRound(); settle(s);
  s.bargain = s.mayhem.priced({ id: 'blood', sold: false });
  const { gold } = s;
  s.hearts = 2;
  assert.equal(s.buy('blood'), false, 'not the last ones');
  s.hearts = 4;
  assert.ok(s.buy('blood'));
  assert.deepEqual([s.hearts, s.gold], [2, gold + DEALS.blood.gold]);
});

test('a Chicken Bomb runs about, then goes off', () => {
  const w = field();
  const b = lay(w, 'chicken', 1, 1, { fuse: 4 });
  const been = new Set(['1,1']);
  let e = [];
  for (let i = 0; i < 3; i++) { e.push(...turn(w)); been.add(`${b.x},${b.y}`); }
  assert.ok(been.size > 2, [...been].join(' '));
  assert.equal(of(e, 'explode').length, 0);
  e = turn(w);
  assert.equal(of(e, 'explode').length, 1);
});

test('a Chicken Bomb makes for the nearest enemy about two times in three', () => {
  // Round the wall: the way there starts by going away from the enemy.
  const map = ['...........', '.WWWWWWWWW.', '...........', '...........', '...........', '...........', '.....G.....'];
  const first = (seed) => {
    const w = field(map, { seed });
    foe(w, 'archer', 5, 0);
    const b = lay(w, 'chicken', 2, 2, { fuse: 4 });
    turn(w);
    return `${b.x},${b.y}`;
  };
  let toward = 0;
  for (let seed = 1; seed <= 300; seed++) if (first(seed) === '0,2') toward++;
  // 66%, and now and then by chance as well.
  assert.ok(toward > 180 && toward < 240, `${toward} of 300`);
});

test('with no enemy to chase, a Chicken Bomb still runs about', () => {
  const w = field();
  const b = lay(w, 'chicken', 1, 1, { fuse: 4 });
  assert.equal(w.mayhem.closer(b, [[2, 1]]), null);
});

test('the bill counts what was wrecked, and starts afresh each round', () => {
  const w = field(['CT.........', '...........', '...........', '.....G.....', '...........']);
  foe(w, 'archer', 2, 0);
  lay(w, 'chicken', 1, 1, { fuse: 1 });
  turn(w);
  assert.deepEqual(w.mayhem.bill, { crate: 1, tree: 1, archer: 1 });
  w.endRound(); settle(w);
  assert.equal(w.mayhem.bill.crate, 1);
  w.nextRound();
  assert.equal(w.mayhem.bill.crate, undefined);
});

test('bill.txt has everything the game needs, with no slips', () => {
  const book = readBill(readFileSync(new URL('../src/data/bill.txt', import.meta.url), 'utf8'));
  assert.deepEqual(book.problems, []);
  for (const k of KINDS) assert.ok(book.places.everywhere.damage[k], k);
  for (const t of TERRAINS) {
    const bill = makeBill(book, { crate: 3, wall: 1, knight: 2 }, t, () => 0.5);
    assert.ok(bill.from && bill.to && bill.note);
    assert.equal(bill.total, bill.lines.reduce((sum, l) => sum + l.cost, 0));
    assert.ok(book.places[t].from, t);
  }
  assert.equal(makeBill(book, {}, 'meadow'), null);
  const long = makeBill(book, Object.fromEntries(KINDS.map((k) => [k, 2])), 'ship', () => 0);
  assert.equal(long.lines.length, 7);
  assert.equal(long.lines.reduce((sum, l) => sum + l.n, 0), KINDS.length * 2);
});

test('people complain about what was done, and do not repeat themselves', () => {
  const book = readBill(readFileSync(new URL('../src/data/bill.txt', import.meta.url), 'utf8'));
  const { gripes } = book.places.everywhere;
  for (const d of DEEDS) assert.ok(gripes.some((g) => g.on === d), d);
  const { random } = randomizer(5);
  for (const t of TERRAINS) {
    assert.ok(book.places[t].gripes.length > 2, t);
    const seen = new Set();
    const said = [];
    for (let i = 0; i < 8; i++) {
      const [a, b] = makeBill(book, { crate: 3 }, t, random, { chicken: 1 }, seen).gripes;
      assert.notEqual(a.who, b.who);
      said.push(a.says, b.says);
    }
    assert.equal(new Set(said).size, said.length, t);
    assert.ok(!said.join().includes('{n}'));
    assert.ok(said.some((s) => /chicken|Poultry|ticking/.test(s)), t);
    assert.ok(!said.some((s) => /Fireworks!|outhouse/.test(s)), t);
  }
  for (const s of Object.values(book.places).flatMap((p) => p.stamps)) assert.ok(s.length <= 13, s);
});

test('a slip in bill.txt costs a line, never the game', () => {
  const book = readBill('stray\n=== everywhere ===\nDamage:\ncrate: box, boxes, 1,200\nwall: nope\nAlso charged:\n- no price\nNotes:\n- fine: really');
  assert.equal(book.problems.length, 3);
  assert.equal(book.places.everywhere.damage.crate.cost, 1200);
  assert.equal(makeBill(book, { crate: 1, wall: 2 }, 'moon').total, 1200);
});
