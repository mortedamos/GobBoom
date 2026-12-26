import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { makeField, tour } from '../src/data/fields.js';
import { BOSSES, BOSS_HEALTH, HEX, MIRACLE } from '../src/data/bosses.js';
import { PLAYABLE } from '../src/data/goblins.js';
import { THROWABLE } from '../src/data/tuning.js';
import { hush, of, randomizer, settle, turn } from './play.js';

const OPEN = ['G.........', ...Array(7).fill('..........')];
// A boss alone on a bare field, wherever it is wanted.
const face = (who, [x, y], { map = OPEN, goblin = who === 'laurel' ? 'pilcrow' : 'laurel', roll = 0.5 } = {}) => {
  const dice = { roll };
  const w = new World(map, { mode: 'clear', goblin, random: () => dice.roll });
  hush(w).foes.quiet = false;
  w.foes.waveInRound = w.foes.wavesThisRound;
  w.foes.startBoss(who);
  const e = w.foes.boss;
  w.foes.settleIn();
  Object.assign(e, { x, y, fromX: x, fromY: y });
  w.drain();
  return { w, e, dice };
};
const boom = (w, x, y, type = 'gob') => { w.detonate({ id: 0, type, x, y, chain: null }); return settle(w); };
const winArea = (w) => { w.foes.list = []; w.foes.queue = []; return turn(w); };

test('every goblin but Gobb has a way of fighting', () => {
  assert.deepEqual(Object.keys(BOSSES).sort(), [...PLAYABLE].sort());
  assert.ok(BOSS_HEALTH(9) > BOSS_HEALTH(1));
});

test("Clear 'Em Out: three rounds of waves, then a boss alone in an area of its own", () => {
  for (let s = 1; s < 12; s++) {
    const w = new World(makeField, { mode: 'clear', goblin: 'rahrah', random: randomizer(s * 77).random });
    w.drain();
    for (let round = 1; round <= 6; round++) {
      assert.equal(w.round, round);
      const e = [];
      for (let i = w.foes.wavesThisRound; i > 0; i--) e.push(...winArea(w));
      if (round % 3 === 0) {
        assert.equal(of(e, 'roundWon').length, 0);
        assert.equal(of(e, 'boss').length, 1);
        assert.equal(w.foes.list.length, 1);
        assert.ok(w.foes.boss.who !== 'rahrah' && BOSSES[w.foes.boss.who]);
        e.push(...winArea(w));
      } else assert.equal(of(e, 'boss').length, 0);
      assert.equal(of(e, 'roundWon').length, 1);
      assert.equal(w.phase, 'shop');
      w.nextRound();
      w.drain();
    }
  }
});

test('no boss comes back until you have met the others, and there are none in the other modes', () => {
  const { w } = face('laurel', [8, 6]);
  w.random = randomizer(5).random;
  w.foes.mind.toCome = [];
  const seven = Array.from({ length: 7 }, () => w.foes.mind.choose());
  assert.equal(new Set(seven).size, 7);
  assert.ok(!seven.includes(w.who));
  const s = new World(makeField, { mode: 'survival' });
  assert.equal(s.foes.boss, undefined);
});

test('what a boss throws hurts you, and leaves a way out', () => {
  for (const who of Object.keys(BOSSES)) for (let s = 1; s < 6; s++) {
    const { random } = randomizer(s * 991);
    const w = new World(makeField, { mode: 'clear', goblin: who === 'laurel' ? 'pilcrow' : 'laurel', random });
    w.foes.list = []; w.foes.queue = []; w.foes.startBoss(who); w.foes.settleIn(); w.drain();
    for (let i = 0; i < 25 && !w.over && w.foes.boss; i++) {
      const thrown = of(turn(w), 'bossThrow').length;
      if (thrown && w.myTurn) assert.ok(w.foes.escape(), `${who} ${s} turn ${i}`);
      w.hearts = 6;
    }
  }
  const { w, e } = face('grizzleghast', [6, 0]);
  w.bombs.push({ id: 5, type: 'gob', x: 1, y: 0, state: 'armed', timer: Infinity, fuse: 1, chain: null, foe: e });
  w.drink({ type: 'stout' });
  assert.equal(of(turn(w), 'hurt').length, 1);          // Fireproof Stout is only for your own
});

test('Captain Mumbleypeg picks your pocket, and it all comes back double', () => {
  const { w, e } = face('mumbleypeg', [2, 0]);
  w.gold = 50;
  const { amount } = of(turn(w), 'pilfer')[0];
  assert.equal(w.gold, 50 - amount);
  assert.equal(e.loot, amount);
  e.health = 1;
  boom(w, e.x, e.y);
  assert.ok(w.gold + w.coins.reduce((a, c) => a + c.amount, 0) >= 50 + amount);
});

test('Captain Mumbleypeg takes aim before she fires', () => {
  const { w, e } = face('mumbleypeg', [5, 0]);
  Object.assign(e, { reload: 0, trick: 9 });
  assert.ok(w.foes.mind.broadside(e));
  assert.ok(w.foes.threats()[0].tiles.some((t) => t.x === 0 && t.y === 0));
  assert.equal(of(turn(w), 'hurt').length, 1);
});

test('Bishop Stabscotch is saved once, and only once', () => {
  const { w, e } = face('stabscotch', [6, 5]);
  e.health = 1;
  boom(w, 6, 5);
  assert.equal(e.health, MIRACLE);
  boom(w, e.x, e.y);
  boom(w, e.x, e.y);
  assert.equal(w.foes.boss, undefined);
});

test('Laurel Ipsum dazzles you out of a throw, but never twice running', () => {
  const { w, e } = face('laurel', [8, 7]);
  const dazzle = () => w.detonate({ id: 0, type: 'firework', x: 1, y: 1, chain: null, foe: e });
  dazzle();
  assert.equal(of(turn(w), 'hurt').length, 0);
  assert.equal(w.throws, 0);
  assert.ok(w.goblin.dazed);
  dazzle();
  turn(w);
  assert.ok(w.throws > 0 && !w.goblin.dazed);
});

test('her Fireworks are smaller than yours, and one step always gets you clear', () => {
  const { w, e } = face('laurel', [4, 4]);
  assert.equal(w.blast('firework', 5, 4, null, e).length, 9);
  assert.equal(w.blast('firework', 5, 4).length, 25);
  let thrown = 0;
  for (let s = 1; s < 40; s++) {
    const w = new World(makeField, { mode: 'clear', goblin: 'pilcrow', random: randomizer(s * 313).random });
    w.foes.list = []; w.foes.queue = []; w.foes.startBoss('laurel'); w.foes.settleIn(); w.drain();
    const at = w.foes.mind.target(w.foes.boss, 'firework');
    if (!at) continue;
    thrown++;
    const lit = new Set(w.blast('firework', at.x, at.y, null, w.foes.boss).map((t) => `${t.x},${t.y}`));
    const { x, y } = w.goblin;
    assert.ok([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => (!i && !j || w.canEnter(x + i, y + j)) && !lit.has(`${x + i},${y + j}`)), `field ${s}`);
  }
  assert.ok(thrown > 20, `${thrown} thrown`);
});

test('Mr. Pilcrow warns you before he sets off a barrel', () => {
  const { w, e } = face('pilcrow', [8, 6]);
  Object.assign(w.goblin, { x: 3, y: 3, fromX: 3, fromY: 3 });
  w.bombs.push({ id: 5, type: 'barrel', x: 4, y: 4, state: 'armed', timer: Infinity, fuse: null, chain: null, foe: e });
  assert.ok(w.foes.mind.remote(e));
  assert.equal(w.foes.threats()[0].tiles.length, 9);
  assert.equal(of(turn(w), 'explode').length, 1);
});

test('Professor Plumbbob shrugs off a third of what hits him, and all fire', () => {
  const { w, e, dice } = face('plumbbob', [6, 5]);
  const { health } = e;
  dice.roll = 0.2; boom(w, 6, 5);
  assert.equal(e.health, health);
  assert.ok(w.foes.mind.shrugs(e, true));
  dice.roll = 0.4; boom(w, 6, 5);
  assert.equal(e.health, health - 1);
});

test('Spooncroft throws twice after he has been hurt', () => {
  const { w, e } = face('spooncroft', [4, 3]);
  boom(w, 4, 3);
  Object.assign(w.goblin, { x: 1, y: 3, fromX: 1, fromY: 3 });
  assert.ok(e.sad);
  assert.ok(w.foes.mind.toss(e, 'gob'));
  assert.equal(w.bombs.filter((b) => b.foe === e).length, 2);
});

test('bosses knock bombs toward you, but always leave you a way out', () => {
  let nudged = 0;
  for (let s = 1; s < 150; s++) {
    const { w, e } = face('mumbleypeg', [6, 3]);
    const { random, pick } = randomizer(s * 97);
    w.random = random;
    Object.assign(w.goblin, { x: 1, y: 3, fromX: 1, fromY: 3 });
    w.bombs = [0, 1, 2, 3].map((i) => ({ id: 900 + i, type: i % 2 ? 'keg' : 'gob', x: 3 + pick(2), y: 1 + i, state: 'armed', timer: Infinity, fuse: i % 2 ? null : 2, chain: null }));
    const was = new Map(w.bombs.map((b) => [b.id, w.foes.distance(b.x, b.y)]));
    if (!w.foes.escape() || !w.foes.mind.toss(e, 'gob')) continue;
    for (const b of w.bombs) if (b.rolls) { nudged++; assert.ok(w.foes.distance(b.x, b.y) < was.get(b.id)); }
    for (const b of w.bombs) if (b.foe) b.fuse = 1;
    assert.ok(w.foes.escape(), `seed ${s}`);
  }
  assert.ok(nudged > 5, `only ${nudged}`);
});

test('knocking a barrel Pilcrow is about to set off moves the warning with it', () => {
  const { w, e } = face('pilcrow', [8, 6]);
  const barrel = { id: 900, type: 'barrel', x: 2, y: 0, state: 'armed', timer: Infinity, fuse: null, chain: null, foe: e };
  w.bombs = [barrel];
  e.bomb = barrel;
  e.marks = w.blastOf(barrel).map(({ x, y }) => ({ x, y }));
  w.throwNow('gob', 2, 0);
  assert.deepEqual([barrel.x, Math.max(...e.marks.map((m) => m.x)), Math.min(...e.marks.map((m) => m.x))], [3, 4, 2]);
});

test("Rahrah's brew makes only her own blasts bigger", () => {
  const { w, e } = face('rahrah', [6, 5]);
  e.brews.boom = 5;
  assert.equal(w.reachOf('gob', e), w.reachOf('gob') + 1);
});

test('Grizzleghast turns you into a sheep if you stand still, and a knock turns you back', () => {
  const { w, e } = face('grizzleghast', [4, 0]);
  w.foes.mind.hex(e);
  assert.equal(of(turn(w), 'hex')[0].kind, 'hit');
  assert.equal(w.goblin.sheep, HEX.turns - 1);
  assert.ok(!THROWABLE.some((t) => w.readyToThrow(t)));
  w.hurt(1, e, 1);
  assert.equal(w.goblin.sheep, 0);
  const b = face('grizzleghast', [4, 0]);
  b.w.foes.mind.hex(b.e);
  assert.equal(of(turn(b.w, [0, 1]), 'hex')[0].kind, 'miss');
  const c = face('grizzleghast', [4, 0], { roll: 0.01 });
  c.w.foes.mind.hex(c.e);
  turn(c.w);
  assert.equal(c.e.form, 'chicken');
});

test('a boss climbs out of the water, the worse for it', () => {
  const { w, e } = face('laurel', [3, 1], { map: ['G.....', '~~~~~~', '......'] });
  const { health } = e;
  w.soak(null);
  assert.ok(!w.wet(e.x, e.y));
  assert.equal(e.health, health - 2);
});

test('Boss Rush: everyone once, then everyone again two at a time, on a new terrain each time', () => {
  const { random } = randomizer(4242);
  const w = new World(tour(), { mode: 'rush', goblin: 'laurel', random });
  const fights = [];
  let last = null;
  for (let n = 1; n <= 14; n++) {
    assert.equal(w.round, n);
    assert.notEqual(w.terrain, last);
    last = w.terrain;
    fights.push(w.foes.bosses.map((e) => e.who));
    assert.equal(w.foes.list.length, w.foes.bosses.length);
    w.drain();
    w.hearts = 3;
    assert.equal(of(winArea(w), 'roundWon').length, 1);
    assert.equal(w.phase, 'shop');
    w.nextRound();
    assert.equal(w.hearts, 5);
    settle(w);
  }
  assert.deepEqual(fights.map((f) => f.length), [1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3]);
  for (const f of [fights.slice(0, 7), fights.slice(7, 11), fights.slice(11)]) assert.equal(new Set(f.flat()).size, 7);
  for (const f of fights) assert.ok(new Set(f).size === f.length && !f.includes('laurel'));
});

test('two bosses at once still leave a way out of what they announce', () => {
  let looked = 0, trapped = 0;
  for (let s = 1; s < 30; s++) {
    const w = new World(tour(), { mode: 'rush', goblin: 'laurel', random: randomizer(s * 313).random });
    w.foes.list = [];
    w.foes.startBoss(['mumbleypeg', 'stabscotch', 'pilcrow', 'grizzleghast'].slice(s % 3, (s % 3) + 2));
    w.foes.settleIn();
    for (let i = 0; i < 20 && w.phase === 'play'; i++) { w.hearts = 6; turn(w); if (w.myTurn) { looked++; if (!w.foes.escape()) trapped++; } }
  }
  assert.ok(looked > 200 && trapped < looked * 0.02, `${trapped} of ${looked}`);
});
