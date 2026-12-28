import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { makeField } from '../src/data/fields.js';
import { COIN_TURNS, HEARTS, MAX_TRAPS, MIX, THROWABLE } from '../src/data/tuning.js';
import { hush, of, randomizer, settle, turn, turns } from './play.js';

// A fight with no waves, and enemies placed by hand, ready to act.
const fight = (map, ...foes) => {
  const w = new World(map, { mode: 'clear', random: () => 0.5 });
  hush(w);
  const list = foes.map(([type, x, y]) => { const e = w.foes.spawn(type, x, y); w.foes.set(e, 'wait'); return e; });
  w.drain();
  return [w, ...list];
};
const boom = (w, type, x, y) => w.detonate({ id: 0, type, x, y, chain: null });

test('a knight gives one turn of warning, then costs two hearts', () => {
  const [w, k] = fight(['G.......'], ['knight', 6, 0]);
  assert.equal(of(turn(w), 'charge').length, 0);
  assert.equal(k.state, 'windup');
  const [threat] = w.foes.threats();
  assert.equal(threat.tiles.length, 6);
  assert.ok(threat.now);
  assert.equal(of(turn(w), 'charge').length, 1);
  assert.equal(w.hearts, HEARTS - 2);
});

test('stepping aside dodges the charge, and a wall stuns the knight', () => {
  const [w, k] = fight(['W.G....', '.......'], ['knight', 6, 0]);
  turn(w);
  turn(w, [0, 1]);
  assert.equal(w.hearts, HEARTS);
  assert.equal(k.state, 'stunned');
  assert.equal(k.x, 1);
  // Long enough to be caught by a Gob Bomb thrown now.
  w.throwNow('gob', 1, 0);
  assert.equal(of(turns(w, 2), 'enemyHit').length, 1);
});

test('a knight baited into a barrel blows itself up, and you get the points', () => {
  const [w] = fight(['G.K....', '.......', '.......'], ['knight', 6, 0]);
  const e = turns(w, 2);
  assert.equal(of(e, 'crash').length, 1);
  assert.equal(of(e, 'enemyDown').length, 1);
  assert.equal(w.score, 100);
  assert.equal(w.hearts, HEARTS);
});

test('a dwarf aims for two turns, then its shot costs one heart', () => {
  const [w] = fight(['G......'], ['dwarf', 5, 0]);
  turn(w);
  assert.equal(w.foes.threats()[0].now, false);
  assert.equal(of(turn(w), 'shot').length, 0);
  assert.equal(w.foes.threats()[0].now, true);
  assert.equal(of(turn(w), 'shot').length, 1);
  assert.equal(w.hearts, HEARTS - 1);
});

test('musket balls stop at walls and set off the first explosive they hit', () => {
  const [w, d] = fight(['G..K....', '........'], ['dwarf', 7, 0]);
  const e = turns(w, 3);
  assert.equal(of(e, 'explode').length, 1);
  assert.equal(w.hearts, HEARTS);
  assert.ok(d.health > 0);
  const [v] = fight(['G.W....'], ['dwarf', 5, 0]);
  assert.equal(of(turns(v, 6), 'windup').length, 0);
});

test('a wizard marks 2x2 with the goblin in a corner, burns it two turns later, and teleports', () => {
  const map = ['...........', '...........', '..G........', '..K........', '...........', '...........'];
  const [w, z] = fight(map, ['wizard', 8, 1]);
  assert.equal(of(turns(w, 2), 'fireball').length, 0);
  assert.equal(w.foes.threats()[0].tiles.length, 4);
  assert.ok(w.foes.threats()[0].tiles.some((t) => t.x === 2 && t.y === 2));
  z.mark = { x: 2, y: 2 };
  const e = turn(w);
  assert.equal(of(e, 'fireball').length, 1);
  assert.equal(of(e, 'explode').length, 1);
  assert.equal(w.hearts, HEARTS - 1);     // hurt at most once a turn
  assert.equal(of(turns(w, 2), 'blink').length, 1);
  assert.ok(w.foes.distance(z.x, z.y) >= 4);
});

test('one step the right way always leaves a fireball, wherever it is aimed', () => {
  for (let r = 0.01; r < 1; r += 0.06) {
    const [w, z] = fight(['..........', '.G........', '..........', '..........'], ['wizard', 8, 0]);
    w.random = () => r;
    turn(w);
    const away = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => w.canEnter(1 + dx, 1 + dy)
      && !w.foes.missile(z.mark).some((t) => t.x === 1 + dx && t.y === 1 + dy));
    assert.ok(away, JSON.stringify(z.mark));
    const e = [...turn(w), ...turn(w, away)];
    assert.equal(of(e, 'fireball').length, 1);
    assert.equal(w.hearts, HEARTS);
  }
});

test('a Firework stuns enemies for a few turns without hurting anyone', () => {
  const [w, d] = fight(['G......', '.......', '.......'], ['dwarf', 5, 0]);
  w.unlocked.push('firework'); w.ammo.firework = 1;
  turn(w);
  assert.equal(d.state, 'windup');
  assert.ok(w.throwNow('firework', 4, 1));
  const e = turns(w, 4);
  assert.equal(of(e, 'dazzled').length, 1);
  assert.equal(of(e, 'shot').length, 0);
  assert.equal(w.hearts, HEARTS);
  assert.equal(d.health, 2);
});

test('a Firepot burns for three turns, hurting enemies and lighting barrels', () => {
  const [w, d] = fight(['G........', '.........', '.........'], ['dwarf', 7, 1]);
  w.foes.dazzle(7, 1, 9);
  boom(w, 'fire', 6, 1);
  assert.equal(d.health, 1);
  assert.equal(w.fires.length, 9);
  const e = turn(w);
  assert.equal(of(e, 'enemyDown').length, 1);
  assert.equal(w.score, 120);
  w.place('bomb', 'keg', 6, 1);
  assert.equal(of(turn(w), 'explode').length, 1);
  turn(w);
  assert.equal(w.fires.length, 0);
});

test('bombs cannot land on an enemy', () => {
  const [w] = fight(['G........', '.........'], ['dwarf', 4, 0]);
  for (const id of ['gob', 'barrel']) {
    const a = w.aim(id, 4, 0);
    assert.ok(a && !(a.x === 4 && a.y === 0));
    assert.equal(Math.abs(a.x - 4) + Math.abs(a.y), 1);
  }
});

test('a bomb thrown as a dwarf starts aiming goes off before it fires', () => {
  const [w, d] = fight(['G......', '.......'], ['dwarf', 3, 0]);
  turn(w);
  assert.equal(d.state, 'windup');
  w.throwNow('gob', 2, 0);
  const e = turns(w, 2);
  assert.equal(of(e, 'enemyHit').length, 1);
  assert.equal(of(e, 'shot').length, 0);
  assert.equal(d.health, 1);
});

test('enemies go around obstacles to reach a line of attack', () => {
  const [w, k] = fight(['G.W....', '..W....', '.......'], ['knight', 6, 0]);
  const e = turns(w, 12);
  assert.ok(of(e, 'charge').length >= 1);
  assert.ok(k.x < 6 || k.y > 0);
});

test('an enemy walks at most one tile a turn', () => {
  const [w, k] = fight(['G.........', '..........', '..........', '..........'], ['knight', 8, 3]);
  let [x, y] = [k.x, k.y];
  for (let i = 0; i < 2; i++) {
    turn(w);
    assert.ok(Math.abs(k.x - x) + Math.abs(k.y - y) <= 1);
    [x, y] = [k.x, k.y];
  }
});

test('an archer marks one tile and hits it next turn, over walls and all', () => {
  const map = ['G.W......', '.........'];
  const [w] = fight(map, ['archer', 5, 0]);
  turn(w);
  assert.deepEqual(w.foes.threats()[0].tiles, [{ x: 0, y: 0 }]);
  assert.equal(of(turn(w), 'arrows').length, 1);
  assert.equal(w.hearts, HEARTS - 1);
  const [v] = fight(map, ['archer', 5, 0]);
  turn(v); turn(v, [1, 0]);
  assert.equal(v.hearts, HEARTS);
});

test('a longbow marks three tiles but always leaves a way out', () => {
  for (const map of [['.........', '.G.......', '.........'], ['G........', '.........'], ['GW.......', '.........']]) {
    const [w] = fight(map, ['longbow', 6, 1]);
    turn(w);
    const { tiles } = w.foes.threats()[0];
    assert.ok(tiles.length <= 3);
    const g = w.goblin;
    const way = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => w.canEnter(g.x + dx, g.y + dy)
      && !tiles.some((t) => t.x === g.x + dx && t.y === g.y + dy));
    assert.ok(way);
    turn(w, way);
    assert.equal(w.hearts, HEARTS);
  }
});

test('a troublemaker lays traps near the goblin, never the last way out', () => {
  const { random } = randomizer(21);
  const [w] = fight(['G.........', '..........', '..........'], ['trouble', 5, 1]);
  w.random = random;
  const e = turns(w, 40);
  assert.ok(of(e, 'trapThrown').length > 2);
  assert.ok(w.traps.length <= MAX_TRAPS);
  assert.ok(!w.trapAt(1, 0) || !w.trapAt(0, 1));
  assert.equal(w.hearts, HEARTS);                  // they wait until stepped on
});

test('a troublemaker beside an explosive sometimes kicks it at the goblin', () => {
  const setup = (rows, foe, random, bomb) => {
    const [w, e] = fight(rows, foe);
    w.random = () => random;
    w.bombs.push({ id: 50, state: 'armed', timer: Infinity, chain: null, ...bomb });
    return [w, e, w.bombs[w.bombs.length - 1]];
  };
  const open = ['..........', 'G.........', '..........'];
  const [w, e, keg] = setup(open, ['trouble', 7, 1], 0.4, { type: 'keg', x: 6, y: 1, fuse: null });
  assert.equal(of(turn(w), 'kick').length, 1);
  assert.deepEqual([keg.x, keg.y, keg.state, e.x], [2, 1, 'armed', 7]);
  // Not every time.
  const [lazy] = setup(open, ['trouble', 7, 1], 0.9, { type: 'keg', x: 6, y: 1, fuse: null });
  assert.equal(of(turn(lazy), 'kick').length, 0);
  // Never away from the goblin, and never through anything.
  const [back] = setup(open, ['trouble', 6, 1], 0.4, { type: 'keg', x: 7, y: 1, fuse: null });
  assert.equal(of(turn(back), 'kick').length, 0);
  const [wall, , stopped] = setup(['..........', 'G..W......', '..........'], ['trouble', 7, 1], 0.4, { type: 'keg', x: 6, y: 1, fuse: null });
  turn(wall);
  assert.equal(stopped.x, 4);
  // A lit one keeps burning.
  const [lit, , gob] = setup(open, ['trouble', 7, 1], 0.4, { type: 'gob', x: 6, y: 1, fuse: 2 });
  turn(lit);
  assert.deepEqual([gob.x, gob.fuse], [2, 1]);
  const [x] = of(turn(lit), 'explode');
  assert.equal(x.bomb.x, 2);
});

test('a kicked explosive always leaves a way out', () => {
  const { random, pick } = randomizer(8);
  let kicks = 0;
  for (let i = 0; i < 1500; i++) {
    const rows = Array.from({ length: 5 }, (_, y) => Array.from({ length: 7 }, (_, x) => (x === 1 && y === 2 ? 'G' : x < 4 && random() < 0.3 ? 'W' : '.')).join(''));
    const [w, e] = fight(rows, ['trouble', 5, 2]);
    if (w.obstacleAt(4, 2)) continue;
    w.bombs.push({ id: 50, type: ['gob', 'keg', 'cross', 'barrel'][pick(4)], x: 4, y: 2, state: 'armed', timer: Infinity, chain: null, fuse: 2 });
    w.random = () => 0.1;
    if (!of(turn(w), 'kick').length) continue;
    kicks++;
    const alive = [null, [1, 0], [-1, 0], [0, 1], [0, -1]].some((dir) => {
      const g = w.goblin;
      const [x, y] = [g.x + (dir?.[0] || 0), g.y + (dir?.[1] || 0)];
      const b = w.bombs[0];
      return (!dir || w.canEnter(x, y)) && !w.blast(b.type, b.x, b.y).some((t) => t.x === x && t.y === y);
    });
    assert.ok(alive, rows.join('/'));
    assert.equal(e.type, 'trouble');
  }
  assert.ok(kicks > 100, `${kicks} kicks`);
});

test('each kind of trap costs a heart and does its own mischief', () => {
  const step = (type) => {
    const [w] = fight(['G.....', '......']);
    w.traps.push({ id: 99, type, x: 1, y: 0 });
    const e = turn(w, [1, 0]);
    assert.equal(of(e, 'trapSprung').length, 1);
    assert.equal(w.hearts, HEARTS - 1, type);
    assert.equal(w.traps.length, 0);
    assert.equal(w.goblin.x, 1);
    return w;
  };
  step('jaws');
  assert.equal(step('fire').fires.length, 1);
  const cold = step('ice');
  assert.equal(cold.throwNow('gob', 4, 0), false);
  turn(cold, [1, 0]);
  assert.equal(cold.goblin.x, 2);
  assert.ok(cold.throwNow('gob', 4, 0));
  const held = step('snare');
  held.press([1, 0]); const e = settle(held);
  assert.equal(of(e, 'stuck').length, 1);
  assert.equal(held.goblin.x, 1);
  turn(held); turn(held, [1, 0]);
  assert.equal(held.goblin.x, 2);
});

test('blasts clear traps', () => {
  const [w] = fight(['G.....', '......']);
  w.traps.push({ id: 99, type: 'jaws', x: 4, y: 0 });
  boom(w, 'gob', 4, 1);
  assert.equal(w.traps.length, 0);
});

test('enemies on breaking ice are gone for good, and still pay', () => {
  const [w] = fight({ terrain: 'winter', rows: ['G...~...', '....~...', '....~...'] }, ['knight', 4, 1]);
  boom(w, 'gob', 4, 2);
  const e = settle(w);
  assert.equal(of(e, 'drown').length, 1);
  assert.equal(w.score, 100);
  assert.ok(w.coins.length === 1 && !w.wet(w.coins[0].x, w.coins[0].y));
});

test('a knight stops at the water, and dwarves shoot across it', () => {
  const rows = ['G..~....', '...~....'];
  const [w] = fight(rows, ['knight', 6, 0]);
  assert.equal(of(turns(w, 4), 'charge').length, 0);
  const [v] = fight(rows, ['dwarf', 6, 0]);
  assert.equal(of(turns(v, 3), 'shot').length, 1);
});

test('coins wait for the chain to end, grow with it, and fade away', () => {
  const [w] = fight(['G....K.K..', '..........'], ['wizard', 6, 1]);
  boom(w, 'gob', 5, 1);
  assert.equal(w.coins[0].ready, false);
  settle(w);
  assert.equal(w.coins[0].amount, Math.round(15 * 1.1));   // keg one tile up: x2
  assert.equal(w.gold, 0);
  Object.assign(w.goblin, { x: 6, y: 1, fromX: 6, fromY: 1, mode: 'idle' });
  settle(w);
  assert.equal(w.gold, 17);
  const [v] = fight(['G......'], ['wizard', 6, 0]);
  boom(v, 'gob', 6, 0);
  turns(v, COIN_TURNS - 1);
  assert.equal(v.coins.length, 1);
  turn(v);
  assert.equal(v.coins.length, 0);
});

test('your own blast costs one heart however strong, and none in practice', () => {
  const [w] = fight(['..G.....']);
  boom(w, 'barrel', 1, 0);
  assert.equal(w.hearts, HEARTS - 1);
  const p = new World(['..G.....']);
  boom(p, 'barrel', 1, 0);
  assert.equal(p.hearts, HEARTS);
  assert.equal(p.goblin.mode, 'fling');
});

test('losing the last heart ends the run and stops the controls', () => {
  const [w] = fight(['..G.....']);
  w.hearts = 1;
  boom(w, 'gob', 1, 0);
  assert.ok(w.over);
  const at = w.goblin.x;
  w.press([1, 0]); settle(w);
  for (let i = 0; i < 200; i++) w.update(1 / 60);
  assert.equal(w.goblin.x, at);
  assert.equal(w.throwNow('gob', 5, 0), false);
});

test('enemies are on the field from the first moment, in every wave', () => {
  for (const mode of ['clear']) {
    const w = new World(makeField, { mode });
    assert.equal(w.foes.list.length, 2, mode);
    assert.ok(w.foes.list.every((f) => f.state === 'wait' && w.foes.distance(f.x, f.y) >= 4));
  }
  const w = new World(makeField, { mode: 'clear' });
  w.drain();
  w.foes.list = []; w.foes.queue = [];
  const e = turn(w);
  assert.equal(of(e, 'wave')[0].wave, 2);
  assert.ok(w.foes.list.length && w.foes.list.every((f) => f.state === 'wait' && w.foes.distance(f.x, f.y) >= 4));
});

test('six thousand turns of random fighting never break the rules', () => {
  const { random, pick } = randomizer(99);
  const types = THROWABLE;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], null];
  let runs = 0; let top = 0; const downs = {};
  let w = null;
  for (let i = 0; i < 6000; i++) {
    if (w?.phase === 'shop') { w.buy(types[pick(6)]); w.nextRound(); }
    if (!w || w.over) { w = new World(makeField, { mode: 'clear', random }); runs++; }
    if (runs % 2) w.hearts = HEARTS;              // some runs go deep, some end
    const f = w.foes.list[pick(w.foes.list.length)];
    if (pick(4)) w.throwNow(types[pick(6)], f ? f.x : pick(15), f ? f.y : pick(15));
    for (const e of turn(w, dirs[pick(5)])) if (e.type === 'enemyDown') downs[e.enemy.type] = (downs[e.enemy.type] || 0) + 1;
    top = Math.max(top, w.foes.wave);
    const spots = new Set();
    for (const e of w.foes.list) {
      assert.ok(w.inBounds(e.x, e.y) && !w.obstacleAt(e.x, e.y) && !w.wet(e.x, e.y), `${e.type} inside something`);
      assert.ok(!spots.has(`${e.x},${e.y}`), 'two enemies on one tile');
      spots.add(`${e.x},${e.y}`);
    }
    const g = w.goblin;
    if (w.phase === 'shop') continue;            // out through the gate
    assert.ok(w.inBounds(g.x, g.y) && !w.obstacleAt(g.x, g.y) && !w.wet(g.x, g.y));
    assert.ok(Object.keys(w.drinks).length <= 3 && w.traps.length <= MAX_TRAPS);
    assert.ok(w.hearts >= 0);
  }
  assert.ok(Object.keys(MIX).every((type) => downs[type]), JSON.stringify(downs));
  console.log(`runs ${runs}, top wave ${top}, downs ${JSON.stringify(downs)}`);
});
