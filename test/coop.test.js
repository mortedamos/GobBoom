import test from 'node:test';
import assert from 'node:assert/strict';
import { World, DIRS } from '../src/sim/world.js';
import { MONSTERS } from '../src/data/bosses.js';
import { makeField } from '../src/data/fields.js';
import { COIN_TURNS, DROPS, ENEMIES, EXPLOSIVES, HEARTS, ONLINE, REVIVED, TICK, VERSUS } from '../src/data/tuning.js';
import { possible } from '../server/acts.js';
import { SEATS, hueOf } from '../src/view/mates.js';
import { randomizer, of, hush } from './play.js';

const GOBS = ['gobb', 'plumbbob', 'mumbleypeg', 'spooncroft', 'laurel', 'pilcrow', 'grizzleghast', 'rahrah', 'stabscotch'];
const crewOf = (...who) => who.map((goblin, seat) => ({ seat, name: `P${seat}`, goblin }));

// Two goblins alone on a bare field, whose actions come straight back to them.
function pair({ friendly = false, who = ['gobb', 'gobb'], mode = 'clear' } = {}) {
  const w = new World(Array(9).fill('.........').map((row, y) => (y === 4 ? '....G....' : row)), { mode, random: randomizer(5).random, crew: crewOf(...who), friendly });
  hush(w);
  w.send = (act) => w.hear({ t: 'act', seat: w.local.seat, act: JSON.parse(JSON.stringify(act)) });
  const [a, b] = w.players;
  a.place(1, 1); b.place(7, 7);
  const run = (n = 400) => { const e = []; for (let i = 0; i < n; i++) { w.update(1 / 60); e.push(...w.drain()); } return e; };
  const beat = (at = w.step) => { w.hear({ seat: a.seat, act: { kind: 'beat', at } }); return run(); };
  // Time is up as soon as everyone has done something.
  const act = (p, more) => {
    w.hear({ seat: p.seat, act: { at: w.step, ...more } });
    const events = run();
    return w.phase === 'play' && !w.over && w.living.every((q) => q.done) ? [...events, ...beat()] : events;
  };
  const bomb = (p, x, y, type = 'gob') => w.bombs.push({ id: w.nextId++, type, x, y, state: 'armed', timer: Infinity, fuse: 1, chain: null, own: true, by: p });
  return { w, a, b, run, act, beat, bomb };
}

test('players who pick the same goblin are tinted apart, and nobody else is', () => {
  const whos = ['laurel', 'pilcrow', 'laurel', 'laurel'];
  const hues = whos.map((who, seat) => hueOf(whos, who, seat));
  assert.equal(hues[1], null);
  assert.deepEqual([hues[0], hues[2], hues[3]], [SEATS[0], SEATS[2], SEATS[3]]);
  assert.equal(new Set(SEATS).size, 4);
});

test('the turn goes on with the beat, whoever has moved', () => {
  const { w, a, b, act, beat } = pair();
  const { step } = w;
  act(a, { kind: 'move', dir: [1, 0] });
  assert.equal(a.goblin.x, 2);
  assert.equal(w.step, step);
  assert.ok(a.done && !w.myTurn, 'one move each');
  act(a, { kind: 'move', dir: [1, 0] });
  assert.equal(a.goblin.x, 2, 'a second one is ignored');
  assert.equal(w.step, step, 'however long it takes');
  assert.equal(of(beat(), 'beat').length, 1);
  assert.equal(w.step, step + 1, 'without waiting for Bob');
  assert.ok(w.myTurn && !b.done);
  beat(step);
  assert.equal(w.step, step + 1, 'two calling time at once still make one beat');
});

test('nobody has to wait for the others to finish hopping, and a queue is played faster', () => {
  const { w, a, b } = pair();
  assert.equal(w.haste, 1);
  w.hear({ t: 'act', seat: b.seat, act: { kind: 'move', dir: [-1, 0], at: w.step } });
  assert.ok(w.haste > 1);
  for (let i = 0; i < 5; i++) w.update(1 / 60);
  assert.equal(b.goblin.mode, 'hop');
  assert.ok(w.myTurn && w.planning);
  w.press([1, 0]);
  assert.equal(w.inbox.length, 1, 'sent at once');
  w.callTime();
  for (let i = 0; i < 60; i++) w.update(1 / 60);
  assert.deepEqual([a.goblin.x, b.goblin.x], [2, 6], 'and still in time for the beat');
});

test('fuses and warnings last two turns longer than alone', () => {
  const { w, a, act, beat } = pair();
  act(a, { kind: 'throw', type: 'gob', x: 3, y: 1 });
  const all = [];
  let turns = 0;
  while (!of(all, 'explode').length && turns < 9) { all.push(...beat()); turns++; }
  assert.equal(turns, EXPLOSIVES.gob.fuse + ONLINE.fuse);
  assert.deepEqual([w.blurbOf('gob'), w.blurbOf('rocket'), w.blurbOf('fire'), w.blurbOf('barrel')], ['Small plus \u00b7 4 turns', 'Straight line \u00b7 3 turns', EXPLOSIVES.fire.blurb, EXPLOSIVES.barrel.blurb]);
  assert.equal(w.blurbOf('fireball', { blurb: '3\u00d73 \u00b7 2 turns' }), '3\u00d73 \u00b7 4 turns');
  assert.equal(w.blurbOf('sheep', { blurb: 'Baa' }), 'Baa');
  const alone = new World(Array(9).fill('.........').map((row, y) => (y === 4 ? '....G....' : row)));
  for (const [world, more] of [[w, ONLINE.warning], [alone, 0]]) {
    for (const type of ['knight', 'dwarf', 'wizard', 'archer', 'ice']) {
      const e = world.foes.spawn(type, 8, 0);
      e.marks = [];
      world.foes.windUp(e, ENEMIES[type]);
      assert.equal(e.turns, ENEMIES[type].windup + more, type);
    }
    assert.equal(world.fuseOf('gob'), EXPLOSIVES.gob.fuse + more);
    assert.equal(world.fuseOf('barrel'), null);
  }
});

test('what you do waits to come back before it happens', () => {
  const { w, a, run } = pair();
  const sent = [];
  w.send = (act) => sent.push(act);
  w.press([1, 0]);
  w.press([0, 1]);
  run(30);
  assert.equal(sent.length, 1, 'sent once, however often it is pressed');
  assert.equal(a.goblin.x, 1);
  w.hear({ seat: 0, act: sent[0] });
  run(60);
  assert.equal(a.goblin.x, 2);
});

test('an action from an earlier turn is ignored', () => {
  const { w, a, act } = pair();
  act(a, { kind: 'move', dir: [1, 0], at: w.step - 1 });
  assert.equal(a.goblin.x, 1);
  assert.ok(!a.done);
});

for (const friendly of [false, true]) test(`with friendly fire ${friendly ? 'on' : 'off'}, a teammate's bomb ${friendly ? 'hurts' : 'does no harm'}`, () => {
  const { w, a, b, act, bomb } = pair({ friendly });
  bomb(a, 6, 7);
  act(a, { kind: 'move', dir: null });
  act(b, { kind: 'move', dir: null });
  assert.equal(b.hearts, HEARTS - Number(friendly));
  assert.equal(w.bombs.length, 0);
});

test('your own bomb hurts you either way, even if a teammate set it off', () => {
  const own = pair();
  own.bomb(own.b, 6, 7);
  own.act(own.a, { kind: 'move', dir: null });
  own.act(own.b, { kind: 'move', dir: null });
  assert.equal(own.b.hearts, HEARTS - 1);
});

test('friendly fire off covers a whole chain that a teammate began', () => {
  const { a, b, act, bomb, w } = pair();
  // Ann's goes off first and sets off Bob's own.
  bomb(a, 5, 7);
  bomb(b, 6, 7);
  w.bombs[1].fuse = null;
  act(a, { kind: 'move', dir: null });
  act(b, { kind: 'move', dir: null });
  assert.equal(w.bombs.length, 0);
  assert.equal(b.hearts, HEARTS);
});

test('someone knocked out sits out, and gets up when the fight is over', () => {
  const { w, a, b, act, run } = pair({ friendly: true });
  w.as(b, () => { b.hearts = 1; w.hurt(1, { x: 8, y: 8, foe: {} }, 1); });
  const events = run();
  assert.equal(of(events, 'downed')[0].seat, 1);
  assert.ok(b.down && !w.over);
  const { step } = w;
  act(a, { kind: 'move', dir: null });
  assert.equal(w.step, step + 1, 'nobody waits for them');
  w.revive();
  assert.ok(!b.down);
  assert.equal(b.hearts, REVIVED);
  for (const p of [a, b]) w.as(p, () => { p.hearts = 1; p.goblin.safe = false; w.hurt(1, { x: 8, y: 8, foe: {} }, 1); });
  assert.ok(w.over, 'over once nobody is left standing');
});

test('gold is shared out to everyone', () => {
  const { w, a, b, run } = pair();
  w.coins.push({ id: w.nextId++, x: 1, y: 1, amount: 3, ready: true, left: 9 });
  run(10);
  assert.deepEqual([a.gold, b.gold], [3, 3]);
});

test('everyone waits while one of them answers, and only that one can', () => {
  const { w, a, b, act, run } = pair();
  w.as(b, () => { b.drinks = Object.fromEntries(['stout', 'boom', 'cider', 'mead', 'punch'].slice(0, b.knack.drinks).map((id) => [id, 5])); });
  w.bottles.push({ id: w.nextId++, type: 'gold', x: 7, y: 7, left: 9 });
  run(10);
  assert.ok(w.offer && w.asked === b && !w.mine);
  act(a, { kind: 'answer', yes: true, q: w.questions });
  assert.ok(w.offer, 'not Ann\u2019s to answer');
  act(a, { kind: 'move', dir: [1, 0] });
  assert.equal(a.goblin.x, 1, 'her move waits');
  act(b, { kind: 'answer', yes: true, q: w.questions });
  assert.ok(!w.offer && b.drinks.gold);
  assert.equal(a.goblin.x, 2);
});

test('the others play on when someone leaves', () => {
  const { w, a, b, act, run, beat } = pair();
  const { step } = w;
  w.hear({ t: 'gone', seat: 1 });
  run();
  beat();
  assert.ok(b.gone);
  assert.equal(w.step, step + 1);
  act(a, { kind: 'move', dir: [1, 0] });
  assert.equal(a.goblin.x, 2);
});

test('the next round waits until everyone is ready', () => {
  const { w, a, b, act } = pair();
  w.phase = 'shop';
  act(a, { kind: 'next' });
  assert.equal(w.phase, 'shop');
  act(b, { kind: 'next' });
  assert.equal(w.phase, 'play');
});

// ---- Vs. ----
const vs = (...who) => pair({ mode: 'versus', who: who.length ? who : undefined });
const stayAll = ({ act, w }) => { for (const p of w.living) act(p, { kind: 'move', dir: null }); };
const floor = (w, p) => w.as(p, () => { p.goblin.safe = false; p.hearts = 1; p.blessed = false; w.hurt(1, { x: p.goblin.x + 1, y: p.goblin.y }, 0); });

test('rivals start far apart, with nobody else about', () => {
  for (let seed = 1; seed < 60; seed++) {
    const w = new World(makeField, { mode: 'versus', random: randomizer(seed).random, crew: crewOf('gobb', 'gobb', 'gobb', 'gobb') });
    assert.equal(w.foes.list.length, 0);
    const at = w.players.map((p) => p.goblin);
    for (const a of at) for (const b of at) if (a !== b) assert.ok(Math.abs(a.x - b.x) + Math.abs(a.y - b.y) >= 4, `seed ${seed}`);
    for (const g of at) assert.ok(w.canEnter(g.x, g.y) && DIRS.some(([i, j]) => w.canEnter(g.x + i, g.y + j)), `seed ${seed} is boxed in`);
  }
});

test('the last one standing wins the round, and enough of them win the match', () => {
  const { w, a, b, act, run } = vs();
  for (let n = 1; n <= VERSUS.wins; n++) {
    assert.equal(w.round, n);
    assert.equal(b.hearts, HEARTS);
    floor(w, b);
    const events = run(1500);
    assert.equal(of(events, 'bout')[0].winner, a);
    assert.equal(a.wins, n);
    if (n === VERSUS.wins) break;
    assert.equal(w.phase, 'shop');
    assert.ok(b.gold > a.gold, 'something for the loser');
    act(a, { kind: 'next' });
    act(b, { kind: 'next' });
  }
  assert.ok(w.over && w.champion === a);
  assert.ok(!w.as(a, () => w.dead) && w.as(b, () => w.dead));
});

test('nobody wins a round that knocks everyone out', () => {
  const { w, a, b, run } = vs();
  floor(w, a);
  floor(w, b);
  assert.equal(of(run(1500), 'bout')[0].winner, null);
  assert.deepEqual([a.wins, b.wins, w.phase, w.over], [0, 0, 'shop', false]);
});

test('stout only helps against your own bombs in Vs.', () => {
  const g = vs();
  g.b.drinks.stout = 9;
  g.bomb(g.b, 6, 7);
  stayAll(g);
  assert.equal(g.b.hearts, HEARTS);
  g.bomb(g.a, g.b.goblin.x - 1, g.b.goblin.y);
  stayAll(g);
  assert.equal(g.b.hearts, HEARTS - 1);
});

test('Plumbbob only shrugs off his own blasts', () => {
  const g = vs('gobb', 'plumbbob');
  g.w.random = () => 0;                          // he would shrug off anything he can
  const near = () => [g.b.goblin.x, g.b.goblin.y - 1];
  g.bomb(g.b, ...near());
  stayAll(g);
  assert.equal(g.b.hearts, HEARTS);
  g.bomb(g.a, ...near());
  stayAll(g);
  assert.equal(g.b.hearts, HEARTS - 1, 'a rival\u2019s bomb hurts');
  // Both at once: his own is shrugged off, the other still counts.
  g.b.place(6, 6);
  g.bomb(g.b, 6, 5);
  g.bomb(g.a, 5, 6);
  g.w.bombs.at(-1).fuse = 9;
  g.bomb(g.b, 5, 5);
  stayAll(g);
  assert.equal(g.b.hearts, HEARTS - 2, 'even in a chain of his');
});

test('Grizzleghast turns a rival into a sheep, who can\u2019t throw', () => {
  const { w, a, b, act } = vs('grizzleghast', 'gobb');
  a.spell = 'sheep';
  assert.equal(w.as(a, () => w.powerTargets()).length, 0, 'too far off');
  b.place(3, 1);
  act(a, { kind: 'throw', type: 'power', x: 3, y: 1 });
  assert.ok(b.goblin.sheep > 0 && !w.as(b, () => w.readyToThrow('gob')));
  assert.ok(a.charging > 0);
});

test('fireworks dazzle rivals, but not whoever threw them', () => {
  const g = vs();
  g.b.place(2, 1);
  g.bomb(g.a, 2, 2, 'firework');
  stayAll(g);
  assert.ok(g.b.goblin.chilled && g.b.throws === 0);
  assert.ok(!g.a.goblin.chilled);
});

test('doing nothing costs nothing, in any mode', () => {
  for (const g of [vs(), pair()]) {
    for (let i = 0; i < 5; i++) g.beat();
    assert.deepEqual([g.a.hearts, g.b.hearts], [HEARTS, HEARTS]);
  }
});

test('a key pressed a moment too soon counts for the next turn, and one long before does not', () => {
  const { w, a, run } = pair();
  w.stage = 'moves';
  w.press([1, 0]);
  run(10);
  assert.equal(a.goblin.x, 2);
  w.hear({ seat: 1, act: { kind: 'beat', at: w.step } });
  w.press([1, 0]);                // done for this turn, but the beat is about to come
  run(300);
  assert.equal(a.goblin.x, 3);
  w.press([1, 0]);
  run(120);
  w.hear({ seat: 1, act: { kind: 'beat', at: w.step } });
  run(300);
  assert.equal(a.goblin.x, 3);
});

test('bombs never fall from the sky in Vs., however long a round lasts', () => {
  const g = vs();
  for (let i = 0; i < 40; i++) stayAll(g);
  assert.equal(g.w.bombs.length, 0);
  assert.ok(g.w.phase === 'play' && g.a.hearts === HEARTS && g.b.hearts === HEARTS);
});

test('drinks parachute into Vs., with a warning, where nobody has a head start', () => {
  const { first, every: [least, longest], most } = VERSUS.drops;
  const { warning } = DROPS;
  const g = vs();
  const { w, a, b, act } = g;
  const steps = (p, t) => Math.abs(p.goblin.x - t.x) + Math.abs(p.goblin.y - t.y);
  for (let i = 0; i < first; i++) { assert.equal(w.parcel, null); stayAll(g); }
  const p = { ...w.parcel };
  assert.equal(p.due, warning);
  assert.ok(Math.abs(steps(a, p) - steps(b, p)) <= 1 && !VERSUS.useless.includes(p.type));
  assert.ok(!w.isEmpty(p.x, p.y), 'nothing grows there meanwhile');
  for (let i = 0; i < warning; i++) { assert.equal(w.bottles.length, 0); stayAll(g); }
  assert.deepEqual([w.bottles[0].type, w.bottles[0].x, w.bottles[0].y, w.parcel], [p.type, p.x, p.y, null]);
  a.place(p.x - 1, p.y);
  act(a, { kind: 'move', dir: [1, 0] });
  assert.ok(a.drinks[p.type] && !b.drinks[p.type] && !w.bottles.length);
  act(b, { kind: 'move', dir: null });
  // How many turns from one landing to the next coming into sight.
  const gaps = [];
  for (let i = 0, since = 1; i < 60; i++) {
    const before = w.parcel;
    stayAll(g);
    since++;
    assert.ok(w.bottles.length <= most);
    if (w.parcel && !before) gaps.push(since);
    if (before && !w.parcel) since = 0;
  }
  assert.ok(gaps.length > 3 && gaps.every((n) => n >= least && n <= longest + COIN_TURNS), gaps.join());
});

test('drinks land on open ground in every kind of Vs. arena', () => {
  for (let seed = 1; seed < 40; seed++) {
    const w = new World(makeField, { mode: 'versus', random: randomizer(seed).random, crew: crewOf('gobb', 'gobb', 'gobb') });
    const spot = w.fairSpot();
    assert.ok(spot && w.isEmpty(...spot) && !w.obstacleAt(...spot) && !w.wet(...spot), `seed ${seed}`);
  }
});

test('whoever stays when all the others have left wins', () => {
  const { w, a, run } = vs();
  w.hear({ t: 'gone', seat: 1 });
  run();
  assert.ok(w.over && w.champion === a);
});

// ---- all the copies ----
const LOCAL = new Set(['source', 'early', 'events', 'hurry', 't', 'wait', 'timer', 'endTimer', 'spare', 'inbox', 'sent', 'local', 'me', 'selected', 'acting', 'still']);
const stateOf = (w) => {
  const seen = new Map();
  return JSON.stringify(w, (k, v) => {
    if (LOCAL.has(k) || v === w && k) return undefined;
    if (v && typeof v === 'object') { if (seen.has(v)) return `#${seen.get(v)}`; seen.set(v, seen.size); }
    return v instanceof Map || v instanceof Set ? [...v] : v;
  });
};

// Every player has a copy of their own, and hears of things whenever the network feels like it.
// Returns what each copy looked like before every action.
export function party(seed, { mode = 'clear', turns = 60, ticks = 60_000, tamper = null, shove = false } = {}) {
  const { random, pick } = randomizer(seed);
  const size = 2 + (seed % 3);
  const crew = crewOf(...Array.from({ length: size }, () => GOBS[pick(GOBS.length)]));
  const log = [];
  const leaves = seed % 4 === 0 ? 40 : Infinity;
  const kinds = new Set();
  const nudges = { all: 0, others: 0, sunk: 0, sprung: 0 };
  const copies = crew.map(({ seat }) => {
    const w = new World(makeField, { mode, random: randomizer(seed + 99).random, crew, local: seat, friendly: seed % 2 === 0 });
    for (const p of w.players) p.hearts = 40;
    w.send = (act) => log.push({ t: 'act', seat, act: JSON.parse(JSON.stringify(act)) });
    const c = { w, seat, states: [], heard: 0 };
    const { play, part, nudge } = w;
    if (!seat) w.nudge = (thrown, push) => {
      nudges.all++;
      if (push.bomb.foe || (push.bomb.by && push.bomb.by !== thrown.by)) nudges.others++;
      if (push.sinks) nudges.sunk++;
      if (w.trapAt(push.x, push.y)) nudges.sprung++;
      nudge.call(w, thrown, push);
    };
    w.play = (act) => { c.states.push(`${act.kind} ${stateOf(w)}`); kinds.add(act.type === 'turn' ? 'turn' : act.kind); play.call(w, act); };
    w.part = (p) => { c.states.push(`gone ${stateOf(w)}`); kinds.add('gone'); part.call(w, p); };
    return c;
  });
  tamper?.(copies);
  // What a player at random might do.
  const think = ({ w }) => {
    if (w.over || w.local.gone) return;
    if (w.offer) { if (w.mine) w.answer(random() < 0.5); return; }
    if (w.loot) { if (w.mine) { if (random() < 0.5) w.take(pick(w.loot.items.length)); else if (random() < 0.5) w.takeAll(); else w.leaveChest(); } return; }
    if (w.phase === 'shop') { if (random() < 0.7 && w.offers.length) w.buy(w.offers[pick(w.offers.length)].id); else w.nextRound(); return; }
    if (w.planning && random() < (w.myTurn ? 0.08 : 0.4)) { w.callTime(); return; }
    if (!w.myTurn) { if (random() < 0.2) w.press(DIRS[pick(4)]); return; }
    if (w.turnables.length && random() < 0.15) { const g = w.turnables[pick(w.turnables.length)]; w.requestTurn(g.x, g.y); return; }
    if (random() < 0.6) {
      w.select(w.kit[pick(w.kit.length)]);
      let spots = w.landings(w.selected);
      const bombs = shove ? spots.filter((t) => w.selected !== 'power' && w.bombAt(t.x, t.y)) : [];
      if (bombs.length) spots = bombs;
      if (spots.length) { const t = spots[pick(spots.length)]; w.requestThrow(t.x, t.y); return; }
    }
    w.press(random() < 0.15 ? null : DIRS[pick(4)]);
  };
  for (let tick = 0; tick < ticks && copies[0].w.step < turns && !copies.every((c) => c.w.over); tick++) {
    for (const c of copies) {
      if (c.heard < log.length && random() < 0.25) c.w.hear(structuredClone(log[c.heard++]));
      // Computers don't all draw as fast as each other.
      c.w.update(shove ? [1 / 60, 1 / 30, 1 / 144, 1 / 75][c.seat] : 1 / 60);
      c.w.drain();
      if (random() < 0.12) think(c);
      if (c.seat === 1 && !c.left && c.w.step >= leaves) { c.left = true; log.push({ t: 'gone', seat: 1 }); }
    }
  }
  return { copies, kinds, log, nudges };
}
export const same = ({ copies }) => {
  const least = Math.min(...copies.map((c) => c.states.length));
  for (let i = 0; i < least; i++) for (const c of copies) if (c.states[i] !== copies[0].states[i]) return { i, a: copies[0].states[i], b: c.states[i] };
  return null;
};

test('every copy stays the same, whoever is playing at it and however late things arrive', () => {
  const kinds = new Set();
  for (let seed = 1; seed <= 12; seed++) {
    const p = party(seed, { mode: seed % 3 ? 'clear' : 'rush' });
    assert.equal(same(p), null, `seed ${seed}`);
    assert.ok(p.copies[0].w.step > 30 || p.copies[0].w.over, `seed ${seed} got stuck at turn ${p.copies[0].w.step}: ${p.copies[0].w.phase}`);
    for (const k of p.kinds) kinds.add(k);
  }
  for (const k of ['move', 'throw', 'turn', 'beat', 'gone']) assert.ok(kinds.has(k), k);
});

test('copies of a match stay the same too, to the end', () => {
  let ended = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const p = party(seed, { mode: 'versus', turns: 2000, ticks: 400_000 });
    assert.equal(same(p), null, `seed ${seed}`);
    assert.ok(p.copies.every((c) => c.w.over), `seed ${seed} never ended: turn ${p.copies[0].w.step}, ${p.copies[0].w.phase}`);
    if (p.copies[0].w.champion.wins === VERSUS.wins) ended++;
    assert.equal(new Set(p.copies.map((c) => c.w.champion.seat)).size, 1);
  }
  assert.ok(ended > 6);
});

test('nudged bombs are in the same place on every copy, however fast each one runs', () => {
  const total = { all: 0, others: 0, sunk: 0, sprung: 0 };
  // The same traps on every copy, on a quarter of the free tiles.
  const mine = (copies) => {
    for (const { w } of copies) {
      for (let y = 0; y < w.h; y++) for (let x = y % 2; x < w.w; x += 4) {
        if (w.isEmpty(x, y)) w.traps.push({ id: w.nextId++, type: ['fire', 'jaws', 'ice', 'snare'][(x + y) % 4], x, y, fromX: x, fromY: y });
      }
    }
  };
  for (let seed = 1; seed <= 18; seed++) {
    const p = party(seed, { mode: ['clear', 'rush', 'versus'][seed % 3], turns: 50, shove: true, tamper: mine });
    const odd = same(p);
    assert.equal(odd && [seed, odd.i, p.log[odd.i]], null);
    for (const k in total) total[k] += p.nudges[k];
  }
  assert.ok(total.all > 40 && total.others > 5 && total.sunk && total.sprung, JSON.stringify(total));
});

test('the monsters do the same thing on every copy', () => {
  const ids = Object.keys(MONSTERS);
  const did = new Set();
  for (let seed = 1; seed <= 12; seed++) {
    const who = [ids[seed % 6], ids[(seed + 1 + (seed > 6)) % 6]];
    const p = party(seed, { mode: 'rush', turns: 45, shove: true, tamper: (copies) => {
      for (const { w } of copies) { w.foes.list = []; w.foes.startBoss(who); w.foes.settleIn(); for (const e of w.foes.bosses) e.health = e.most = 60; }
      const { emit } = copies[0].w;
      copies[0].w.emit = function (type, data) { did.add(data?.kind || data?.enemy?.plan || type); emit.call(this, type, data); };
    } });
    assert.equal(same(p), null, `seed ${seed}: ${who}`);
  }
  for (const k of ['gulp', 'burst', 'pose', 'hurl', 'soar', 'breath', 'sow', 'shell', 'roll', 'roots', 'grow', 'club', 'lash']) assert.ok(did.has(k), k);
});

test('time goes in the same steps on every copy, however fast it draws', () => {
  const steps = [1 / 30, 1 / 60, 1 / 144].map((frame) => {
    const { w } = vs();
    const seen = [];
    const tick = w.tick.bind(w);
    w.tick = (dt) => { seen.push(dt); tick(dt); };
    for (let t = 0; t < 2 - 1e-9; t += frame) w.update(frame);
    return seen;
  });
  for (const seen of steps) assert.ok(seen.every((dt) => dt === TICK) && Math.abs(seen.length - 2 / TICK) < 5);
});

test('time called too soon after the last is ignored by every copy', () => {
  const { w, a } = pair();
  const call = (ms) => { w.hear({ seat: a.seat, ms, act: { kind: 'beat', at: w.step } }); for (let i = 0; i < 400; i++) w.update(1 / 60); return w.step; };
  assert.deepEqual([call(200), call(700), call(800), call(990), call(1200), call(1700)], [1, 2, 2, 2, 3, 4]);
});

test('the relay knows every action these games send', () => {
  const kinds = new Set();
  for (const [mode, seeds, turns] of [['clear', 1, 200], ['rush', 4, 40], ['versus', 2, 60]]) for (let seed = 1; seed <= seeds; seed++) {
    for (const { t, act } of party(seed, { mode, turns }).log) if (t === 'act') { assert.ok(possible(act, false), JSON.stringify(act)); kinds.add(act.kind); }
  }
  // Questions come up too seldom to wait for.
  const { w } = pair();
  w.send = (act) => { assert.ok(possible(JSON.parse(JSON.stringify(act)), false), JSON.stringify(act)); kinds.add(act.kind); };
  w.loot = { x: 1, y: 1, items: [{ kind: 'gold', amount: 5 }] };
  w.ask();
  w.take(0); w.takeAll(); w.leaveChest();
  w.offer = { bottle: { type: 'mead' }, lost: 'gold' };
  w.answer(true);
  for (const k of ['move', 'throw', 'beat', 'buy', 'next', 'take', 'takeAll', 'leaveChest', 'answer']) assert.ok(kinds.has(k), k);
});

test('that would notice a copy going astray', () => {
  assert.ok(same(party(2, { tamper: ([, c]) => { c.w.players[0].gold = 1; } })));
});
