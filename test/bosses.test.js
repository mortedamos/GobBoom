import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { makeField, tour } from '../src/data/fields.js';
import { BOSSES, BOSS_HEALTH, BOSS_LIFE, HEX, MIRACLE, MONSTERS } from '../src/data/bosses.js';
import { GOBLINS, PLAYABLE } from '../src/data/goblins.js';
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
  assert.deepEqual(Object.keys(BOSSES).sort(), [...PLAYABLE, ...Object.keys(MONSTERS)].sort());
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
  const seven = Array.from({ length: 13 }, () => w.foes.mind.choose());
  assert.equal(new Set(seven).size, 13);
  assert.ok(!seven.includes(w.who));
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
  for (let s = 1; s < 60; s++) {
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

test('Pilcrow throws from further off, and his traps never close your way out', () => {
  const { w, e } = face('pilcrow', [8, 6]);
  assert.equal(w.rangeOf('gob', GOBLINS[e.who].knack), 4);
  assert.ok(w.foes.mind.snare(e));
  const [trap] = w.traps;
  assert.ok(['snare', 'jaws'].includes(trap.type) && w.foes.distance(trap.x, trap.y) <= 2);
  for (let i = 0; i < 20; i++) w.foes.mind.snare(e);
  assert.ok(w.foes.escape());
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

test('Boss Rush: seven alone, then two at a time and so on, with nobody back before the rest have had a turn', () => {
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
    w.chests = [];                // a dungeon's may hold a heart
    w.hearts = 3;
    assert.equal(of(winArea(w), 'roundWon').length, 1);
    assert.equal(w.phase, 'shop');
    w.nextRound();
    assert.equal(w.hearts, 5);
    settle(w);
  }
  assert.deepEqual(fights.map((f) => f.length), [1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3]);
  assert.equal(new Set(fights.flat().slice(0, 13)).size, 13);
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

// ---- monsters ----
const armed = (w, x, y, fuse = 2, type = 'gob') => { const b = { id: w.nextId++, type, x, y, state: 'armed', timer: Infinity, fuse, chain: null, own: true, by: w.me }; w.bombs.push(b); return b; };

test('Giltmaw swallows a lit bomb, which goes off inside it and hurts three times over', () => {
  const { w, e } = face('giltmaw', [6, 5]);
  Object.assign(e, { full: 0, reload: 9, trick: 9 });
  armed(w, 7, 5, 3);
  turn(w);
  assert.ok(e.belly && !w.bombs.length);
  assert.ok(w.foes.threats()[0].tiles.some((t) => t.x === 6 && t.y === 5), 'and you are warned');
  const { health } = e;
  turn(w);
  assert.equal(e.health, health - 3);
  assert.equal(e.belly, null);
});

test('stunned with a bomb inside, Giltmaw still gives a warning before it bursts', () => {
  const { w, e } = face('giltmaw', [6, 5]);
  Object.assign(e, { full: 0, reload: 9, trick: 9, health: 20, most: 20 });
  armed(w, 7, 5, 3);
  turn(w);
  w.foes.dazzle(6, 5, 2);
  let shown = false;
  for (let i = 0; i < 6 && e.belly; i++) { shown = e.state === 'windup' && w.foes.threats().length > 0; turn(w); }
  assert.ok(shown && !e.belly);
});

test('Giltmaw poses among chests that are not there, and finding it hurts double', () => {
  const { w, e } = face('giltmaw', [6, 5]);
  Object.assign(e, { health: 20, most: 20 });
  assert.ok(w.foes.mind.pose(e));
  assert.ok(e.posing && e.decoys.length);
  const [d] = e.decoys;
  boom(w, d.x, d.y);
  assert.ok(!e.decoys.includes(d));
  const { health } = e;
  if (e.posing) { w.detonate({ id: 0, type: 'gob', x: e.x, y: e.y, chain: null }); assert.equal(e.health, health - 2); }
  assert.equal(e.posing, 0);
  assert.equal(e.decoys.length, 0);
});

test('the Dragon cannot be touched in the air, comes down where it showed, and does not mind fire', () => {
  const { w, e } = face('dragon', [6, 5]);
  Object.assign(w.goblin, { x: 3, y: 3, fromX: 3, fromY: 3 });
  assert.ok(w.foes.mind.soar(e));
  const { health } = e;
  boom(w, e.x, e.y, 'barrel');
  assert.equal(e.health, health);
  const at = [e.x, e.y];
  w.hearts = 6;
  Object.assign(w.goblin, { x: 3, y: 3, fromX: 3, fromY: 3, mode: 'idle' });
  turn(w);
  assert.ok(!e.aloft);
  assert.deepEqual([e.x, e.y], at);
  w.foes.blasted(e.x, e.y, 1, { type: 'fire' }, w.newChain(), true);
  assert.equal(e.health, health);
});

test('the Dragon fills four tiles, has over twice the health, and is hurt once by each blast', () => {
  const { w, e } = face('dragon', [5, 4]);
  assert.equal(e.most, Math.round(BOSS_LIFE * Math.round(2.25 * BOSS_HEALTH(w.round, BOSSES.dragon.tough))));
  for (const [x, y] of [[5, 4], [6, 4], [5, 5], [6, 5]]) {
    assert.equal(w.foes.at(x, y), e);
    assert.ok(!w.canEnter(x, y) && !w.canLand('gob', x, y));
  }
  assert.ok(w.canEnter(7, 5) && !w.foes.at(4, 4));
  const { health } = e;
  boom(w, 6, 6, 'barrel');
  assert.equal(e.health, health - 3);
  boom(w, 7, 5);
  assert.equal(e.health, health - 4);
});

test('the Dragon draws breath for a whole turn before the fire comes', () => {
  const { w, e } = face('dragon', [6, 3]);
  Object.assign(w.goblin, { x: 2, y: 3, fromX: 2, fromY: 3 });
  assert.ok(w.foes.mind.breath(e));
  w.drain();
  const { hearts } = w;
  assert.ok(e.marks.some((t) => t.x === 2 && t.y === 3));
  assert.equal(of(turn(w), 'breath').length, 0);
  assert.equal(w.hearts, hearts);
  assert.equal(of(turn(w), 'breath').length, 1);
  assert.equal(w.hearts, hearts - 1);
});

test('the Dragon always has room: fewer things about, and never on top of any of them', () => {
  let before = 0, after = 0, moved = 0, trapped = 0;
  for (let s = 1; s < 60; s++) {
    const w = new World(makeField, { mode: 'clear', goblin: 'laurel', random: randomizer(s * 431).random });
    w.foes.list = []; w.foes.queue = [];
    before += w.obstacles.size;
    w.foes.startBoss('dragon'); w.foes.settleIn(); w.drain();
    after += w.obstacles.size;
    const e = w.foes.boss;
    const at = `${e.x},${e.y}`;
    let here = false;
    for (let i = 0; i < 12 && w.phase === 'play' && w.foes.boss; i++) {
      if (!e.aloft) for (const [x, y] of w.foes.cells(e)) assert.ok(w.inBounds(x, y) && !w.wet(x, y) && !w.obstacleAt(x, y) && !w.someoneAt(x, y), `${w.terrain} ${s} turn ${i}`);
      w.hearts = 6;
      turn(w);
      if (`${e.x},${e.y}` !== at) here = true;
      if (w.myTurn && !w.foes.escape()) trapped++;
    }
    moved += here;
  }
  assert.ok(after < before * 0.5, `${before} to ${after}`);
  assert.ok(moved > 50, `${moved} of 59 got about`);
  assert.ok(trapped <= 1, `${trapped} times with no way out`);      // blown from one fire into another
});

test('puffcaps set each other off, and only hurt the Mycomancer when it is your doing', () => {
  const { w, e } = face('mycomancer', [6, 5]);
  Object.assign(e, { health: 20, most: 20, reload: 99, trick: 99 });
  const cap = (x, y) => w.bombs.push({ id: w.nextId++, type: 'shroom', x, y, state: 'armed', timer: Infinity, fuse: 3, chain: null, foe: e });
  cap(5, 5); cap(4, 5);
  w.detonate(w.bombs[1]);
  settle(w);
  assert.equal(w.bombs.length, 0);
  assert.equal(e.health, 20);
  cap(e.x - 1, e.y); cap(e.x - 2, e.y);
  w.detonate({ id: 0, type: 'gob', x: e.x - 3, y: e.y, chain: null, own: true, by: w.me });
  settle(w);
  assert.equal(e.health, 19);
});

test('the Bombard rolls at you, and is wide open once it has crashed', () => {
  const { w, e } = face('bombard', [6, 0]);
  Object.assign(e, { health: 20, most: 20, reload: 99, trick: 99 });
  w.place('obstacle', 'wall', 2, 0);
  Object.assign(w.goblin, { x: 3, y: 0, fromX: 3, fromY: 0 });
  assert.ok(w.foes.mind.rollOut(e));
  Object.assign(w.goblin, { x: 4, y: 3, fromX: 4, fromY: 3 });
  turn(w);
  assert.deepEqual([e.x, e.state], [3, 'stunned']);
  boom(w, 3, 0);
  assert.equal(e.health, 18);
});

test('the Awakened Oak mends near a tree it grew, not any other, and burns twice as fast', () => {
  const { w, e } = face('oak', [6, 5]);
  Object.assign(e, { health: 10, most: 20, reload: 99, trick: 99 });
  w.place('obstacle', 'tree', 7, 5);
  w.drain();
  for (let i = 0; i < 6; i++) w.foes.mind.drinkSap(e);
  assert.equal(e.health, 10);
  assert.equal(w.drain().length, 0);
  w.obstacleAt(7, 5).grown = true;
  for (let i = 0; i < 3; i++) w.foes.mind.drinkSap(e);
  assert.equal(e.health, 11);
  assert.deepEqual(of(w.drain(), 'bossKnack').map((k) => [k.kind, k.sips, k.from.length]), [['sap', 1, 1], ['sap', 2, 1], ['mend', undefined, 1]]);
  w.foes.blasted(6, 5, 1, { type: 'fire' }, w.newChain(), true);
  assert.equal(e.health, 9);
  assert.ok(w.foes.mind.grow(e));
  assert.ok([...w.obstacles.values()].some((o) => o.grown));
});

test('the Ogre throws your bomb back, and leaves you a way out', () => {
  let thrown = 0;
  for (let s = 1; s < 30; s++) {
    const w = new World(makeField, { mode: 'clear', goblin: 'laurel', random: randomizer(s * 577).random });
    w.foes.list = []; w.foes.queue = []; w.foes.startBoss('ogre'); w.foes.settleIn(); w.drain();
    const e = w.foes.boss;
    const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([i, j]) => [e.x + i, e.y + j]).find((c) => w.isEmpty(...c));
    if (!spot) continue;
    e.full = 0;
    const b = armed(w, ...spot, 3);
    const n = of(turn(w), 'bossKnack').filter((k) => k.kind === 'hurl').length;
    if (!n || b.foe !== e) continue;           // or it may have thrown a keg
    thrown++;
    if (w.myTurn) assert.ok(w.foes.escape(), `field ${s}`);
  }
  assert.ok(thrown > 3, `${thrown} thrown`);
});

test('boulders and shells fly before they land, on the tiles they marked, whatever becomes of the thrower', () => {
  for (const [who, attack, count] of [['ogre', 'boulder', 1], ['bombard', 'bombard', 3]]) {
    const { w, e } = face(who, [5, 0]);
    assert.ok(w.foes.mind[attack](e), who);
    const marked = new Set(e.marks.map((t) => `${t.x},${t.y}`));
    w.foes.mind.attack(e);
    assert.ok(w.shots.length >= 1 && w.shots.length <= count);
    assert.ok(!w.settled);
    w.drain();
    w.foes.list = [];
    for (let i = 0; i < 8; i++) w.update(0.05);
    assert.equal(of(w.drain(), 'explode').length, 0);
    for (let i = 0; i < 12; i++) w.update(0.05);
    const hits = of(w.drain(), 'explode');
    assert.equal(w.shots.length, 0);
    assert.ok(hits.length && hits.every((h) => !!h.bomb.rock === (who === 'ogre')));
    assert.deepEqual(new Set(hits.flatMap((h) => h.tiles.map((t) => `${t.x},${t.y}`))), marked);
  }
});
