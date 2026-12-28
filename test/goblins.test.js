import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { World } from '../src/sim/world.js';
import { makeField } from '../src/data/fields.js';
import { GOBLINS, PLAYABLE, POWERS, SPELL_WAIT } from '../src/data/goblins.js';
import { MONSTERS } from '../src/data/bosses.js';
import { readScript } from '../src/data/script.js';
import { DRINKS, ENEMIES, GOLD_CHANCE, GOLD_DROUGHT, HEARTS } from '../src/data/tuning.js';
import { hush, of, randomizer, settle, turn, turns } from './play.js';

// A fight with no waves, and enemies placed by hand. roll: what every die comes up as.
const fight = (goblin, map, foes = [], roll = 0.5) => {
  const dice = { roll };
  const w = new World(map, { mode: 'clear', goblin, random: () => dice.roll });
  hush(w);
  const list = foes.map(([type, x, y]) => { const e = w.foes.spawn(type, x, y); w.foes.set(e, 'wait'); return e; });
  w.drain();
  return { w, list, dice };
};
const caster = (spell, ...rest) => { const f = fight('grizzleghast', ...rest); f.w.spell = spell; return f; };
const boom = (w, type, x, y, own = true) => w.detonate({ id: 0, type, x, y, chain: null, own, by: own ? w.me : undefined });
const OPEN = ['G........', '.........', '.........', '.........', '.........'];

test('goblins.txt reads cleanly and covers every goblin', () => {
  const { goblins, gods, problems } = readScript(readFileSync(new URL('../src/data/goblins.txt', import.meta.url), 'utf8'));
  assert.deepEqual(problems, []);
  assert.deepEqual(Object.keys(goblins).sort(), [...Object.keys(GOBLINS), ...Object.keys(MONSTERS)].sort());
  for (const id of PLAYABLE) for (const fact of ['name', 'short', 'role', 'line']) assert.ok(goblins[id][fact], `${id} ${fact}`);
  assert.ok(gods.length);
  assert.equal(PLAYABLE.length, 8);
  assert.ok(!PLAYABLE.includes('gobb'));
});

test('a slip in the text file costs a line, not the game', () => {
  const { goblins, problems } = readScript('- lost\r\n=== Gobb ===\r\nName: Gobb: the Second\r\nDescription: one\r\n  two\r\nHurt:\r\n- Ow: it <b>hurts</b>\r\nHrut:\r\n- never said\r\nWon:\r\n');
  assert.deepEqual(goblins.gobb, { name: 'Gobb: the Second', short: 'Gobb: the Second', role: '', line: 'one two', talents: [], says: { hurt: ['Ow: it <b>hurts</b>'], won: [] } });
  assert.equal(problems.length, 3);                  // the lost line, the misspelt heading and the line under it
});

test('puzzles are always Gobb\u2019s', () => {
  const w = new World({ terrain: 'meadow', rows: ['G.C'], supply: { gob: 1 } }, { mode: 'puzzle', goblin: 'laurel' });
  assert.equal(w.who, 'gobb');
});

test('not every enemy drops gold, but no more than two in a row have none', () => {
  const { w, dice } = fight('gobb', OPEN);
  dice.roll = GOLD_CHANCE;       // unlucky
  const got = Array.from({ length: 6 }, () => { const n = w.coins.length; w.maybeDropGold('dwarf', 5, 2, w.newChain()); return w.coins.length > n; });
  assert.equal(GOLD_DROUGHT, 2);
  assert.deepEqual(got, [false, false, true, false, false, true]);
  w.coins = [];
  w.maybeDropGold('titan', 5, 2, w.newChain());
  assert.equal(w.coins.length, 1);
});

test('Mumbleypeg gets double gold for enemies beaten within two tiles', () => {
  const { w } = fight('mumbleypeg', OPEN, [['archer', 2, 0], ['archer', 6, 4]]);
  boom(w, 'gob', 3, 0);
  boom(w, 'gob', 6, 4);
  assert.deepEqual(w.coins.map((c) => c.amount), [ENEMIES.archer.gold * 2, ENEMIES.archer.gold]);
  assert.ok(GOBLINS.mumbleypeg.knack.goldChance > GOLD_CHANCE);
});

test('Stabscotch heals from any drink, and is saved from the last heart once a round', () => {
  const { w } = fight('stabscotch', OPEN);
  w.hearts = 3;
  w.drink({ type: 'gold' });
  assert.equal(w.hearts, 4);
  w.drink({ type: 'mead' });
  assert.equal(w.hearts, HEARTS);
  w.hearts = 2;
  w.drinks = { gold: 5, mead: 5, brew: 5 };
  w.ammo.gob = 0;
  w.recharging = [{ type: 'gob', turns: 2 }];
  w.drain();
  w.hurt(3, { x: 1, y: 0 }, 0);
  assert.equal(w.hearts, 3);
  assert.equal(w.over, false);
  assert.deepEqual([w.ammo.gob, w.recharging.length], [w.capacity('gob'), 0]);
  assert.equal(Object.keys(w.drinks).length, 3);       // no room for another
  const seen = w.drain();
  assert.ok(of(seen, 'hurt')[0].saved);
  assert.equal(of(seen, 'drink').length, 0);
  settle(w);
  turn(w);
  w.hearts = 1;
  w.hurt(1, { x: 1, y: 0 }, 0);
  assert.equal(w.over, true);
  const { w: next } = fight('stabscotch', OPEN);
  next.blessed = false;
  next.phase = 'shop';
  next.nextRound();
  assert.equal(next.blessed, true);
  const { w: dry } = fight('stabscotch', OPEN);
  dry.drinks = { gold: 5, mead: 5 };
  dry.hearts = 1;
  dry.hurt(1, { x: 1, y: 0 }, 0);
  assert.equal(Object.keys(dry.drinks).length, 3);     // something he didn't have
  assert.equal(dry.hearts, 4);                         // and any drink restores one more
});

test('Laurel\u2019s glitter dazes beside the blast, titans included, and Fireworks last longer', () => {
  const { w, list: [dwarf, titan, far] } = fight('laurel', OPEN, [['dwarf', 5, 1], ['titan', 4, 3], ['dwarf', 8, 4]], 0);
  boom(w, 'gob', 4, 2);          // the dwarf is diagonal to it, outside the plus
  assert.deepEqual([dwarf.state, dwarf.turns, dwarf.health], ['stunned', 2, 2]);
  assert.equal(titan.state, 'stunned');
  assert.equal(far.state, 'wait');
  const b = fight('laurel', OPEN, [['dwarf', 5, 1]], 0.25);
  boom(b.w, 'gob', 4, 2);
  assert.equal(b.list[0].state, 'wait');
  boom(b.w, 'firework', 4, 2);
  assert.equal(b.list[0].turns, 5);
  boom(b.w, 'firework', 4, 2, false);
  assert.equal(b.list[0].turns, 4);
});

test('Plumbbob leaves fires that burn once, and may shrug off a whole chain', () => {
  const { w, dice } = fight('plumbbob', OPEN, [], 0);
  boom(w, 'gob', 4, 2);
  assert.equal(w.fires.length, 5);
  assert.ok(w.fires.every((f) => f.left === 1));
  boom(w, 'gob', 0, 0, false);   // nobody's doing
  assert.equal(w.hearts, HEARTS - 1);
  w.hearts = HEARTS;
  w.goblin.safe = false;
  w.drain();
  Object.assign(w.goblin, { x: 0, y: 0, fromX: 0, fromY: 0 });
  boom(w, 'gob', 0, 0);          // on his own feet
  assert.equal(w.hearts, HEARTS);
  assert.equal(of(w.drain(), 'shrug').length, 1);
  w.fires = [];
  dice.roll = 0.5;
  boom(w, 'fire', 4, 2);
  assert.ok(w.fires.every((f) => f.left === 4));
  boom(w, 'gob', 0, 0);
  assert.equal(w.hearts, HEARTS - 1);
});

test('new fires never cut short longer ones', () => {
  const { w } = fight('gobb', OPEN);
  w.light(3, 3, 3);
  w.light(3, 3, 1);
  assert.deepEqual(w.fires, [{ x: 3, y: 3, left: 3 }]);
});

test('Rahrah holds four drinks for 20 turns, and is asked about a fifth', () => {
  const { w } = fight('rahrah', OPEN);
  for (const type of ['gold', 'boom', 'stout', 'cider']) w.drink({ type });
  assert.equal(Object.keys(w.drinks).length, 4);
  assert.equal(w.drinks.gold, 20);
  assert.equal(w.pickUp({ type: 'punch' }), false);
  assert.equal(w.offer.lost, 'gold');
});

test('Spooncroft\u2019s long chains hurry his explosives back, and pain starts the next one at two', () => {
  const { w } = fight('spooncroft', ['G..........', '...........', '..K.K.K.K..', '...........']);
  w.hurt(1, { x: 1, y: 0 }, 0);
  settle(w);
  turn(w);
  w.ammo.barrel = 0;
  w.recharging = [{ type: 'barrel', turns: 1 }];
  // Kegs reach a tile each way, so join them up with more.
  for (const x of [3, 5, 7]) w.place('keg', 'keg', x, 2);
  w.place('obstacle', 'crate', 9, 2);
  w.drain();
  w.spark([{ x: 2, y: 2 }]);
  const e = settle(w);
  assert.equal(of(e, 'explode').length, 7);
  assert.equal(of(e, 'explode')[0].count, 2);
  assert.equal(of(e, 'chainEnd')[0].count, 8);
  assert.equal(of(e, 'ballad').length, 1);
  assert.equal(w.ammo.barrel, 1);
  assert.equal(w.heartbroken, false);
});

test('a sad song nobody hears, or a fire burning out, does not use up the heartbreak', () => {
  const { w } = fight('spooncroft', OPEN);
  w.heartbroken = true;
  boom(w, 'gob', 5, 3);
  assert.equal(w.heartbroken, true);
  w.light(8, 4, 1);
  w.burn();
  assert.equal(w.heartbroken, true);
});

test('Pilcrow throws every explosive 1 tile further', () => {
  const map = ['G.........', '..........'];
  const far = (who, type) => Math.max(...fight(who, map).w.landings(type).map((t) => t.x));
  assert.deepEqual([far('laurel', 'gob'), far('pilcrow', 'gob')], [3, 4]);
  for (const type of ['cross', 'barrel', 'fire', 'firework', 'rocket']) assert.equal(far('pilcrow', type), far('laurel', type) + 1, type);
  assert.equal(fight('pilcrow', map).w.power, null);
});

test('enemies beaten by bombs Pilcrow nudged drop more, and only those', () => {
  // Every die comes up 0.3: no drink at the usual 25%, but one at 35%.
  const loot = (who, nudged, kind = 'knight') => {
    const { w, list: [foe] } = fight(who, OPEN, [[kind, 6, 2]], 0.3);
    foe.health = 1;
    w.dry = 0;
    w.bombs = [{ id: 900, type: 'gob', x: nudged ? 4 : 5, y: 2, state: 'armed', timer: Infinity, fuse: 1, chain: null, own: true, by: w.me }];
    Object.assign(w.goblin, { x: 2, y: 2, fromX: 2, fromY: 2 });
    // A barrel's weight does the pushing, and doesn't join in.
    if (nudged) { assert.ok(w.throwNow('barrel', 4, 2)); settle(w); w.bombs = w.bombs.filter((b) => b.id === 900); }
    Object.assign(w.goblin, { x: 0, y: 4, fromX: 0, fromY: 4 });
    const e = turn(w);
    assert.equal(of(e, 'enemyDown').length, 1);
    return [of(e, 'bottle').length, w.coins.reduce((n, c) => n + c.amount, 0), of(e, 'tracked').length];
  };
  const { gold } = ENEMIES.knight;
  assert.deepEqual(loot('pilcrow', true), [1, Math.ceil(gold * 1.1), 1]);
  assert.deepEqual(loot('pilcrow', false), [0, gold, 0]);
  assert.deepEqual(loot('laurel', true), [0, gold, 0]);
});

test('a sheep is harmless for four turns, then itself again', () => {
  const { w, list: [dwarf] } = caster('sheep', OPEN, [['dwarf', 3, 0]]);
  turn(w);
  assert.equal(dwarf.state, 'windup');
  assert.ok(w.throwNow('power', 3, 0));
  assert.equal(dwarf.form, 'sheep');
  assert.equal(w.foes.threats().length, 0);
  const e = turns(w, 3);
  assert.ok(dwarf.sheep);
  e.push(...turn(w));
  assert.equal(dwarf.sheep, 0);
  assert.equal(of(e, 'shot').length, 0);
  assert.equal(w.hearts, HEARTS);
  turns(w, 5);
  assert.ok(w.hearts < HEARTS);                          // back to work
});

test('a blast a sheep survives breaks the spell, and one it does not pays as usual', () => {
  const { w, list: [dwarf, archer] } = caster('sheep', OPEN, [['dwarf', 3, 0], ['archer', 3, 2]]);
  for (const e of [dwarf, archer]) w.foes.polymorph(e, POWERS.sheep);
  boom(w, 'gob', 3, 1);
  assert.deepEqual([dwarf.sheep, dwarf.health, dwarf.state], [0, 1, 'stunned']);
  assert.deepEqual(w.foes.list, [dwarf]);
  assert.equal(w.score, ENEMIES.archer.points);
});

test('titans, sheep and enemies too far away cannot be polymorphed, and it can backfire', () => {
  const { w, list, dice } = caster('sheep', OPEN, [['titan', 2, 0], ['dwarf', 8, 4], ['archer', 3, 2]], 0);
  assert.deepEqual(w.powerTargets(), [list[2]]);
  w.throwNow('power', 3, 2);
  assert.equal(list[2].form, 'chicken');
  dice.roll = 0.5;
  settle(w);
  assert.equal(w.powerTargets().length, 0);
});

test('a wizard sometimes gives up its turn to turn a friend back', () => {
  for (const [roll, saved] of [[0.4, true], [0.6, false]]) {
    const { w, list: [dwarf, wizard] } = caster('sheep', OPEN, [['dwarf', 4, 0], ['wizard', 6, 3]], roll);
    w.throwNow('power', 4, 0);
    const e = turn(w);
    assert.equal(of(e, 'restored').some((r) => r.by === wizard), saved);
    assert.equal(!dwarf.sheep, saved);
    if (saved) assert.equal(wizard.state, 'wait');
  }
});

test('the next spell is a surprise until the wait is over, and is kept until it is cast', () => {
  const { spells } = GOBLINS.grizzleghast.knack;
  assert.deepEqual(spells, ['sheep', 'fireball', 'teleport']);
  for (const [i, next] of spells.entries()) {
    const { w, dice } = caster('teleport', OPEN);
    dice.roll = (i + 0.5) / 3;
    assert.ok(w.throwNow('power', 1, 0));
    assert.deepEqual([w.charging, w.spell, w.power], [SPELL_WAIT, null, null]);
    settle(w);
    const e = turns(w, SPELL_WAIT - 1);
    assert.deepEqual([w.spell, of(e, 'spellReady').length, w.powerTargets().length], [null, 0, 0]);
    assert.ok(!w.throwNow('power', 3, 0));
    e.push(...turn(w));
    assert.deepEqual(of(e, 'spellReady').map((r) => r.spell), [next]);
    turns(w, 3);
    assert.equal(w.spell, next);
  }
});

test('a spell is ready again in each new area', () => {
  const { w } = caster('teleport', OPEN);
  w.throwNow('power', 3, 0);
  w.layOut();
  assert.equal(w.charging, 0);
  assert.ok(POWERS[w.spell]);
});

test('a fireball gives two turns\u2019 warning, then hits 3 by 3 tiles over obstacles and sets off bombs', () => {
  const { w, dice } = caster('fireball', ['G.T......', '..T......', '..T......', '.........', '.........']);
  dice.roll = 0.9;                                       // no fire
  assert.equal(w.blast('power', 4, 1).length, 9);
  assert.ok(!w.throwNow('power', 8, 4), 'out of range');
  assert.ok(w.throwNow('power', 4, 1));
  assert.ok(w.myTurn && w.throws === 1 && w.moves === 1, 'casting is free');
  assert.equal(of(turn(w), 'explode').length, 0, 'one turn to go');
  assert.ok(w.foes.doom().has('5,1') && !w.foes.doom().has('6,1'));
  const knight = w.foes.spawn('knight', 4, 1);
  knight.health = 1;
  w.foes.set(knight, 'stunned', 9);
  w.bombs.push({ id: 900, type: 'gob', x: 5, y: 1, state: 'armed', timer: Infinity, fuse: 5, chain: null, own: true, by: w.me });
  const e = turn(w);
  assert.deepEqual(of(e, 'explode').map((x) => x.bomb.type), ['fireball', 'gob']);
  assert.equal(of(e, 'chainEnd').length, 1);
  assert.equal(w.foes.list.length, 0);
  assert.equal(w.hearts, HEARTS);
  assert.deepEqual([w.bombs.length, w.falling.length, w.fires.length], [0, 0, 0]);
});

test('each tile a fireball hits may burn for two turns, but never a wall', () => {
  const { w, dice } = caster('fireball', ['G........', '.........', '....W....', '.........', '.........']);
  w.throwNow('power', 4, 2);
  turn(w);
  dice.roll = 0.3;
  turn(w);
  assert.equal(w.fires.length, 8);
  turn(w);
  assert.equal(w.fires.length, 8);
  turn(w);
  assert.equal(w.fires.length, 0);
});

test('a fireball burns whoever called it, if they hang about', () => {
  const { w, dice } = caster('fireball', OPEN);
  dice.roll = 0.9;
  w.throwNow('power', 1, 0);
  turns(w, 2);
  assert.equal(w.hearts, HEARTS - 1);
  w.charging = 0;
  w.spell = 'fireball';
  w.throwNow('power', 4, 2);
  w.layOut();
  assert.equal(w.falling.length, 0, 'left behind with the old area');
});

test('teleporting goes to any free tile within 6, and picks up what is there', () => {
  const { w, list: [knight] } = caster('teleport', ['G.T......', '..T......', '..T......', '.........', '.........'], [['knight', 4, 1]]);
  w.traps.push({ id: 901, type: 'jaws', x: 3, y: 1, fromX: 3, fromY: 1 });
  w.coins.push({ id: 902, x: 5, y: 1, amount: 7, left: 9, ready: true });
  const spots = w.powerTargets().map((t) => `${t.x},${t.y}`);
  for (const no of ['0,0', '2,1', '3,1', `${knight.x},${knight.y}`, '7,0']) assert.ok(!spots.includes(no), no);
  assert.ok(w.throwNow('power', 5, 1));
  assert.deepEqual([w.goblin.x, w.goblin.y], [5, 1]);
  const e = settle(w);
  assert.equal(of(e, 'whisk').length, 1);
  assert.equal(w.coins.length, 0);
  assert.ok(w.myTurn && w.throws === 1 && w.moves === 1);
});

test('hundreds of turns of mayhem as every goblin never break the rules', () => {
  for (const [n, goblin] of PLAYABLE.entries()) for (const mode of ['clear', 'rush']) {
    const { random, pick } = randomizer(n * 7 + 11);
    const w = new World((r, last, terrain, through) => makeField(r, last, terrain, through), { mode, goblin, random });
    let used = 0;
    for (let i = 0; i < 260; i++) {
      if (w.over) { w.over = false; w.hearts = HEARTS; }
      if (w.phase === 'shop') { w.gold += 60; for (const o of w.offers) w.buy(o.id); w.nextRound(); settle(w); continue; }
      const near = w.powerTargets(), target = near[pick(near.length || 1)];
      if (target && w.throwNow('power', target.x, target.y)) { used++; settle(w); }
      if (w.myTurn) { w.throwNow(w.unlocked[pick(w.unlocked.length)], pick(w.w), pick(w.h)); settle(w); }
      if (w.phase !== 'shop' && !w.over) turn(w, [[1, 0], [-1, 0], [0, 1], [0, -1], null][pick(5)]);
      assert.ok(w.hearts >= 0 && w.hearts <= HEARTS && w.charging >= 0);
      assert.ok(Object.keys(w.drinks).length <= w.knack.drinks);
      const at = w.foes.list.map((e) => `${e.x},${e.y}`);
      assert.equal(new Set(at).size, at.length, 'two enemies on one tile');
    }
    if (w.power) assert.ok(used > 5, `${goblin} used it ${used} times`);
  }
});

test('nothing looks for a goblin\u2019s words in goblins.js, where they no longer are', () => {
  for (const id of Object.keys(GOBLINS)) for (const key of ['name', 'short', 'role', 'line', 'talents', 'says']) assert.equal(GOBLINS[id][key], undefined);
  const root = new URL('../src/', import.meta.url);
  for (const f of readdirSync(root, { recursive: true }).filter((p) => p.endsWith('.js'))) {
    const code = readFileSync(new URL(f.replaceAll('\\', '/'), root), 'utf8');
    assert.doesNotMatch(code, /GOBLINS(\[(?:[^[\]]|\[[^\]]*\])*\]|\.\w+)\)?\.(name|short|role|line|talents|says)\b/, f);
  }
});
