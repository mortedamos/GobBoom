import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { think } from '../src/sim/bot.js';
import { BOT_NAMES, LEVELS, SKILLS, botId, unmask } from '../src/data/bots.js';
import { PLAYABLE } from '../src/data/goblins.js';
import { makeField } from '../src/data/fields.js';
import { Table } from '../src/net/table.js';
import { Bots, fighters } from '../src/view/bots.js';
import { Rooms } from '../server/rooms.js';
import { rude } from '../server/profanity.js';
import { play, race } from './bots.mjs';
import { hush, randomizer } from './play.js';

// Everything the copies have to agree on. What only matters to the player at one of them is left out.
const LOCAL = new Set(['source', 'early', 'events', 'hurry', 't', 'wait', 'timer', 'endTimer', 'spare', 'inbox', 'sent', 'local', 'me', 'selected', 'acting', 'still', 'lag']);
const stateOf = (w) => {
  const seen = new Map();
  return JSON.stringify(w, (k, v) => {
    if (LOCAL.has(k)) return undefined;
    if (v && typeof v === 'object') { if (seen.has(v)) return `#${seen.get(v)}`; seen.set(v, seen.size); }
    return v instanceof Map || v instanceof Set ? [...v] : v;
  });
};
const soon = () => new Promise((done) => { setTimeout(done, 5); });

test('the relay takes a bot for a player, and everybody else can tell', () => {
  const rooms = new Rooms();
  let heard = [];
  const line = (address) => ({ address, send: (m) => heard.push(m), close() {} });
  rooms.handle(line('a'), { t: 'join', create: true, game: 'Bog', password: 'mudpie', mode: 'versus', name: 'Ann', goblin: 'laurel', build: 1 });
  for (const skill of LEVELS) for (const goblin of PLAYABLE) {
    const id = botId(skill, goblin);
    assert.match(id, /^[a-z]{1,20}$/);
    assert.deepEqual(unmask({ seat: 1, goblin: id }), { seat: 1, goblin, bot: skill });
  }
  for (const name of BOT_NAMES) assert.ok(name.length <= 16 && !rude(name), name);
  heard = [];
  rooms.handle(line('a'), { t: 'join', game: 'Bog', password: 'mudpie', name: BOT_NAMES[0], goblin: botId('brutal', 'grizzleghast'), build: 1 });
  assert.equal(heard[0].t, 'joined');
  assert.equal(unmask(heard.at(-1).players[1]).bot, 'brutal');
  assert.equal(unmask({ goblin: 'laurel' }).bot, undefined);
});

test('a game with only bots needs no relay', async () => {
  const table = new Table({ name: 'x', mode: 'versus', friendly: true });
  const heard = [];
  const bots = new Bots((hello, on) => table.sit(hello, on), () => assert.fail());
  const me = table.sit({ name: 'Ann', goblin: 'laurel' }, (m) => { heard.push(m); if (m.t === 'lobby') bots.players = m.players.map(unmask); });
  await soon();
  bots.add(); bots.add();
  await soon();
  const room = heard.at(-1);
  assert.deepEqual(room.players.map((p) => p.ready), [false, true, true]);
  assert.equal(new Set(room.players.map((p) => unmask(p).goblin)).size, 3, 'not the same goblin twice');
  bots.harder(1);
  await soon();
  assert.deepEqual(heard.at(-1).players.slice(1).map((p) => unmask(p).bot), ['hard', 'normal'], 'a skill each');
  bots.drop(2);
  me.send({ t: 'ready', ready: true });
  await soon();
  const start = heard.find((m) => m.t === 'start');
  assert.equal(start.players.length, 2);
  const [bot] = bots.start(false);
  bot.send({ kind: 'move', dir: null, at: 1 });
  bot.send({ kind: 'dance' });
  await soon();
  assert.deepEqual(heard.filter((m) => m.t === 'act').map((m) => [m.seat, m.act.kind, m.n]), [[1, 'move', 1]], 'nothing the relay would ban it for');
  bots.leave();
  await soon();
  assert.equal(heard.filter((m) => m.t === 'gone').length, 1);
});

test('no more than four to a game', async () => {
  const table = new Table({ name: 'x', mode: 'coop', friendly: false });
  const bots = new Bots((hello, on) => table.sit(hello, on), () => {});
  table.sit({ name: 'Ann', goblin: 'laurel' }, (m) => { if (m.t === 'lobby') bots.players = m.players; });
  for (let i = 0; i < 3; i++) { bots.add(); await soon(); }
  bots.add();
  assert.equal(bots.list.length, 3);
});

for (const mode of ['versus', 'coop', 'cooprush']) {
  test(`bots play ${mode} by the rules, and every copy stays alike`, () => {
    let checks = 0;
    let steps = 0;
    const { log, turns } = play(mode, ['hard', 'normal', 'brutal'], 41, { copies: 2, limit: 90, watch: ([a, b]) => {
      if (steps++ % 60) return;
      checks++;
      assert.equal(stateOf(a), stateOf(b));
    } });
    assert.ok(checks > 50 && turns > 40, `${checks} ${turns}`);
    for (const seat of [0, 1, 2]) assert.ok(log.some((a) => a.seat === seat && a.kind === 'throw'));
  });
}

test('a more skilled bot beats a less skilled one', () => {
  let won = 0;
  for (let seed = 1; seed <= 6; seed++) won += play('versus', seed % 2 ? ['easy', 'hard'] : ['hard', 'easy'], seed * 91, { limit: 400 }).winner === seed % 2;
  assert.ok(won >= 5, `${won} of 6`);
});

test('thinking changes nothing, and gets out of the way of a bomb', () => {
  const crew = [0, 1].map((seat) => ({ seat, name: `P${seat}`, goblin: 'laurel' }));
  const w = new World(Array(9).fill('.........').map((row, y) => (y === 4 ? '....G....' : row)), { mode: 'clear', random: randomizer(5).random, crew });
  hush(w);
  const [a, b] = w.players;
  a.place(4, 4); b.place(8, 8);
  w.bombs.push({ id: w.nextId++, type: 'gob', x: 4, y: 4, state: 'armed', timer: Infinity, fuse: 2, chain: null, own: true, by: b });
  const before = stateOf(w);
  for (let i = 0; i < 20; i++) think(w, a, SKILLS.brutal, randomizer(i + 1).random);
  assert.equal(stateOf(w), before);
  // The blast reaches one tile, so it takes two hops, or one round a corner.
  const way = think(w, a, { ...SKILLS.brutal, throws: 0 }, randomizer(3).random);
  assert.ok(way[0].dir, 'it has to start at once');
  // With a fuse of one there is no getting away on foot; further off there is nothing to run from.
  b.hearts = 5;
  assert.equal(think(w, b, { ...SKILLS.brutal, throws: 0 }, () => 0.5).length, 1);
});

test('bots race through the puzzles, and the quicker one wins', () => {
  const { winner, rooms, restarts } = race(['easy', 'brutal'], 137, 600);
  assert.equal(winner, 1);
  assert.ok(rooms[1].length >= 4);
  assert.ok(restarts[1] <= 1);
});

test('bots stop when there has been nobody about for a while', () => {
  const crew = [0, 1].map((seat) => ({ seat, name: `P${seat}`, goblin: 'laurel' }));
  const w = new World((r, last, now, through, round) => makeField(r, last, now || null, through, round), { mode: 'versus', random: randomizer(5).random, crew });
  let sent = 0;
  const gang = fighters(w, [{ seat: 1, skill: 'brutal', send: () => { sent++; } }], [{ seat: 0, goblin: 'laurel' }, { seat: 1, goblin: botId('brutal', 'laurel') }]);
  const busy = () => { const was = sent; for (let i = 0; i < 20; i++) { w.step++; gang.update(0.1); } return sent > was; };
  assert.ok(busy());
  gang.update(200);
  assert.ok(!busy());
  gang.hear({ t: 'act', seat: 1, act: { kind: 'move' } });
  assert.ok(!busy(), 'a bot doesn\u2019t count');
  gang.hear({ t: 'act', seat: 0, act: { kind: 'move' } });
  assert.ok(busy());
});
