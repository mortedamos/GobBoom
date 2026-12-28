// The dungeon, the factory and the tabletop, bigger arenas, saves, and levels from the Sandbox.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { makeField } from '../src/data/fields.js';
import { DICE, DROPS, HEARTS, MERRY } from '../src/data/tuning.js';
import { fieldOf, newLevel, readLevel } from '../src/data/levels.js';
import { pack, readSave, unpack } from '../src/saves.js';
import { hush, of, randomizer, settle, turn } from './play.js';

const boom = (w, type, x, y) => { w.detonate({ id: 999, type, x, y, dir: null, chain: null }); return settle(w); };

test('belts carry bombs and kegs two tiles at the end of a turn, but nobody else', () => {
  const w = hush(new World({ terrain: 'factory', rows: ['G>>>>..', '.......', '..K>>..'] }, { mode: 'clear' }));
  w.place('bomb', 'keg', 1, 0);
  const riding = w.bombs.at(-1);
  const still = w.bombs[0];
  turn(w);
  assert.deepEqual([riding.x, riding.y, riding.state], [3, 0, 'armed']);
  assert.deepEqual([still.x, still.y], [2, 2]);
  turn(w);
  assert.equal(riding.x, 5);                       // off the end, and there it stays
  turn(w);
  assert.equal(riding.x, 5);
  const g = w.goblin;
  turn(w, [1, 0]); turn(w);
  assert.equal(g.x, 1);
});
test('bombs queue up behind whatever blocks a belt', () => {
  const w = hush(new World({ terrain: 'factory', rows: ['>>>>W', 'G....'] }, { mode: 'clear' }));
  w.place('bomb', 'keg', 0, 0); w.place('bomb', 'keg', 2, 0);
  turn(w); turn(w);
  assert.deepEqual(w.bombs.map((b) => b.x).sort(), [2, 3]);
});

test('dice are never destroyed: they fly off and land on a free tile', () => {
  const { random } = randomizer(77);
  const w = hush(new World({ terrain: 'tabletop', rows: ['.........', '.........', '....6....', '.........', '........G'] }, { mode: 'clear', random }));
  for (let i = 0; i < 30; i++) {
    const [die] = [...w.obstacles.values()];
    const { x, y } = die;
    const e = boom(w, 'barrel', x, y);
    assert.equal(of(e, 'dieThrown').length, 1);
    assert.equal(of(e, 'dieLanded')[0].luck, null);
    assert.equal(w.obstacles.size, 1);
    assert.equal(w.obstacleAt(die.x, die.y), die);
    assert.ok(die.face >= 1 && die.face <= 6 && (die.x !== x || die.y !== y) && !(die.x === w.goblin.x && die.y === w.goblin.y));
  }
});
test('a 20 is a bonus, and a 1 brings another enemy', () => {
  const make = () => {
    const w = new World({ terrain: 'tabletop', rows: ['.........', '.........', '....2....', '.........', 'G........'] }, { mode: 'clear', random: randomizer(5).random });
    w.foes.list = []; w.foes.queue = []; w.foes.spawn('knight', 8, 0); w.foes.settleIn(); w.drain();
    return w;
  };
  const roll = (w, face) => { const [die] = [...w.obstacles.values()]; w.throwDie(die, { x: 4, y: 3 }); die.face = face; w.drain(); for (let i = 0; i < 90; i++) w.update(1 / 60); return w.drain(); };
  const lucky = make(); lucky.hearts = 2; const { gold } = lucky;
  assert.equal(of(roll(lucky, 20), 'dieLanded')[0].luck, 'crit');
  assert.deepEqual([lucky.hearts, lucky.gold], [3, gold + DICE.gold]);
  assert.equal(lucky.foes.list[0].state, 'stunned');
  const sorry = make();
  assert.equal(of(roll(sorry, 1), 'dieLanded')[0].luck, 'fumble');
  assert.equal(sorry.foes.list.length, 2);
  const plain = make();
  assert.equal(of(roll(plain, 12), 'dieLanded')[0].luck, null);
  assert.equal(plain.foes.list.length, 1);
});

test('a dungeon has traps lying in wait, and often a chest', () => {
  const { random } = randomizer(19);
  let chests = 0;
  for (let i = 0; i < 40; i++) {
    const w = new World(makeField(random, null, 'dungeon'), { mode: 'clear', random });
    assert.ok(w.traps.length >= 2 && w.traps.length <= 4, `${w.traps.length} traps`);
    for (const t of w.traps) assert.ok(Math.abs(t.x - w.goblin.x) + Math.abs(t.y - w.goblin.y) > 1);
    chests += w.chests.length;
  }
  assert.ok(chests > 18 && chests < 38, `${chests} chests`);
});
test('arenas start small and grow, ships staying whole', () => {
  const { random } = randomizer(23);
  const mean = (round) => { let n = 0; for (let i = 0; i < 80; i++) n += makeField(random, null, null, null, round).rows.join('').replaceAll(' ', '').length; return n / 80; };
  const [first, third, late] = [mean(1), mean(3), mean(12)];
  assert.ok(Math.abs(first - third) < 12 && late > first * 1.3, `${first} ${third} ${late}`);
  for (let i = 0; i < 40; i++) assert.ok(!makeField(random, null, 'ship', null, 12).rows.join('').includes(' '));
});
test('drinks come sooner in the tavern', () => {
  const made = (terrain) => { const w = hush(new World({ terrain, rows: ['G....', '.....'] }, { mode: 'clear' })); w.nextParcel = 30; w.hasten(5); return w.nextParcel; };
  assert.equal(made('meadow'), 25);
  assert.equal(made('tavern'), 30 - 5 * MERRY);
  assert.ok(DROPS.every[0] > 0);
});

test('a saved run comes back as it was, through a file too', async () => {
  const w = new World(makeField, { mode: 'clear', goblin: 'laurel', random: randomizer(3).random });
  Object.assign(w, { round: 4, score: 12345, gold: 77, hearts: 3, bestChain: 9 });
  w.drinks.boom = 6;
  w.openShop();
  w.bought.push('cross');
  const s = await unpack(await pack(w.snapshot()));
  assert.deepEqual(s, readSave(w.snapshot().when === s.when ? w.snapshot() : { ...w.snapshot(), when: s.when }));
  assert.equal(readSave({ ...s, hearts: 6 }).hearts, HEARTS);       // saved when there could be more
  assert.equal(readSave({ ...s, hearts: 0 }), null);
  const v = new World(makeField, { mode: 'clear', goblin: s.goblin, from: s });
  assert.deepEqual([v.phase, v.round, v.score, v.gold, v.hearts, v.bestChain, v.drinks.boom], ['shop', 4, 12345, 77, 3, 9, 6]);
  assert.deepEqual(v.offers.map((o) => o.id), w.offers.map((o) => o.id));
  v.nextRound();
  assert.equal(v.round, 5);
  assert.ok(v.unlocked.includes('cross') && v.foes.list.length);
});
test('files that are not saves or levels are turned away', async () => {
  for (const junk of ['', 'hello', '{}', '{"game":"gobboom","kind":"save","v":1,"mode":"clear"}', '{"game":"gobboom","kind":"level","v":1,"terrain":"moon"}']) {
    await assert.rejects(unpack(new TextEncoder().encode(junk)), /not a Gob-Boom/);
  }
  await assert.rejects(unpack(new Uint8Array([0x1f, 0x8b, 1, 2, 3])), /damaged/);
});

const made = () => {
  const l = newLevel('factory');
  l.rows = l.rows.map((r, y) => (y === 0 ? '  >>>...T6 ' : r));
  l.start = [5, 8];
  l.huts = [{ x: 7, y: 3, w: 2, h: 2 }];
  l.foes = [{ type: 'knight', x: 1, y: 4 }, { type: 'pilcrow', x: 9, y: 2 }];
  l.bombs = [{ type: 'gob', x: 2, y: 0 }, { type: 'keg', x: 3, y: 6 }];
  return l;
};
test('a level goes into a file and comes out the same, less anything that will not fit', async () => {
  const l = made();
  assert.deepEqual(await unpack(await pack(l)), l);
  l.foes.push({ type: 'knight', x: 0, y: 0 }, { type: 'basilisk', x: 4, y: 4 }, { type: 'dwarf', x: 7, y: 4 }, { type: 'dwarf', x: 1.5, y: 4 });
  l.bombs.push({ type: 'gob', x: 1, y: 4 }, { type: '__proto__', x: 4, y: 5 });
  assert.deepEqual(readLevel(l), made());
  assert.equal(readLevel({ ...made(), start: [0, 0] }), null);
  assert.equal(readLevel({ ...made(), rows: ['....'] }), null);
});
test('a level is played as it was built, and won when its enemies are gone', () => {
  const w = new World(() => ({ ...fieldOf(made()), name: 'x' }), { mode: 'sandbox', random: randomizer(9).random });
  assert.deepEqual([w.goblin.x, w.goblin.y], [5, 8]);
  assert.deepEqual(w.foes.list.map((e) => e.who || e.type), ['knight', 'pilcrow']);
  assert.deepEqual(w.bombs.map((b) => [b.type, b.fuse]), [['gob', null], ['keg', null]]);
  assert.ok(w.unlocked.length > 4 && w.inBounds(2, 0) && !w.inBounds(0, 0));
  turn(w);
  assert.ok(!w.over);
  w.foes.list = [];
  const e = turn(w);
  assert.equal(of(e, 'levelWon').length, 1);
  assert.ok(w.over && w.won);
});
test('a level with no enemies goes on for as long as you like', () => {
  const w = new World(() => fieldOf(newLevel()), { mode: 'sandbox' });
  for (let i = 0; i < 60; i++) turn(w);
  assert.ok(!w.over && !w.foes.list.length && !w.bottles.length && !w.parcel);
});

test('the tabletop is always a plain square or rectangle, whatever the round or the last arena', () => {
  const { random } = randomizer(77);
  let last = null, carved = 0;
  for (let i = 0; i < 200; i++) {
    last = makeField(random, last, 'tabletop', [null, 'left', 'right'][i % 3], 1 + (i % 12));
    assert.ok(!last.rows.some((row) => row.includes(' ')), last.rows.join('\n'));
    carved += makeField(random, null, 'dungeon').rows.some((row) => row.includes(' '));
  }
  assert.ok(carved > 30);             // others still come in odd shapes
});
