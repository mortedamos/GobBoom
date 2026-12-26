import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { startRelay } from '../server/index.js';
import { LIMITS, REASONS, Rooms } from '../server/rooms.js';
import { rude } from '../server/profanity.js';
import { World, DIRS } from '../src/sim/world.js';
import { makeField } from '../src/data/fields.js';
import { randomizer } from './play.js';

// ---- the games, without a network ----
const hello = { t: 'join', game: 'Bog', password: 'mudpie', name: 'Ann', goblin: 'gobb', build: 7, create: true, mode: 'coop' };
function setUp(limits) {
  const clock = { t: 1000 };
  const rooms = new Rooms({ now: () => clock.t, limits });
  const connect = (address = 'home') => {
    const line = { address, got: [], closed: false, send(m) { this.got.push(JSON.parse(JSON.stringify(m))); }, close() { this.closed = true; } };
    line.say = (m) => { rooms.handle(line, m); return line; };
    line.all = (t) => line.got.filter((m) => m.t === t);
    line.last = (t) => line.all(t).at(-1);
    return line;
  };
  // Makes the game if there isn't one yet.
  const join = (name, more = {}, address) => connect(address).say({ ...hello, name, create: !rooms.games.has((more.game || 'Bog').trim().toLowerCase()), ...more });
  return { rooms, clock, connect, join };
}
function started(names = ['Ann', 'Bob'], limits) {
  const s = setUp(limits);
  const lines = names.map((n) => s.join(n));
  for (const l of lines) l.say({ t: 'ready', ready: true });
  return { ...s, lines };
}
const move = { t: 'act', act: { kind: 'move', dir: [1, 0] } };
const refused = (line, why) => { assert.equal(line.last('no')?.why, why); assert.ok(REASONS.includes(why)); assert.equal(line.closed, true); };

test('the first to join makes the game, and the same name and password get others in', () => {
  const { rooms, join } = setUp();
  const ann = join('Ann');
  const bob = join('Bob', { game: '  bOG ' });
  assert.equal(rooms.games.size, 1);
  assert.equal(ann.last('joined').created, true);
  assert.equal(bob.last('joined').created, false);
  assert.deepEqual([ann, bob].map((l) => l.last('joined').seat), [0, 1]);
  assert.deepEqual(ann.last('lobby').players.map((p) => p.name), ['Ann', 'Bob']);
  assert.ok(!JSON.stringify([...ann.got, ...bob.got.filter((m) => m.t !== 'joined')]).includes(bob.last('joined').code), 'nobody else sees the rejoin code');
  assert.ok(!JSON.stringify([...rooms.games.values()], (k, v) => (k === 'line' ? undefined : v)).includes('mudpie'), 'the password is not kept');
});

test('a wrong password, another build, a taken name or a full game is turned away', () => {
  const { join } = setUp();
  join('Ann');
  refused(join('Bob', { password: 'mudpies' }), 'password');
  refused(join('Bob', { build: 8 }), 'build');
  refused(join('ann'), 'name');
  for (const n of ['Bob', 'Cat', 'Dee']) assert.ok(join(n).last('joined'));
  refused(join('Eve'), 'full');
});

test('ten wrong passwords shut an address out for a while, and nobody else', () => {
  const { join, clock } = setUp();
  join('Ann');
  for (let i = 0; i < LIMITS.tries; i++) refused(join('Eve', { password: `guess${i}` }, 'away'), 'password');
  refused(join('Eve', {}, 'away'), 'tries');
  assert.ok(join('Bob').last('joined'));
  clock.t += LIMITS.triesFor;
  assert.ok(join('Eve', {}, 'away').last('joined'));
});

test('only the host picks the mode, and a change makes everyone agree again', () => {
  const { join } = setUp();
  const [ann, bob] = [join('Ann'), join('Bob')];
  bob.say({ t: 'ready', ready: true }).say({ t: 'setup', mode: 'cooprush' });
  assert.equal(bob.last('no').why, 'bad');
  ann.say({ t: 'setup', mode: 'cooprush', terrain: 'winter' });
  const { mode, terrain, players } = bob.last('lobby');
  assert.deepEqual([mode, terrain, players.some((p) => p.ready)], ['cooprush', 'winter', false]);
});

test('the game starts once at least two are in and all are ready, the same for everyone', () => {
  const { join } = setUp();
  const ann = join('Ann').say({ t: 'ready', ready: true });
  assert.equal(ann.last('start'), undefined);
  ann.say(move);
  assert.equal(ann.last('no').why, 'waiting');
  const bob = join('Bob');
  assert.equal(ann.last('start'), undefined);
  bob.say({ t: 'ready', ready: true, goblin: 'laurel' });
  const start = ann.last('start');
  assert.deepEqual(start, bob.last('start'));
  assert.ok(Number.isInteger(start.seed) && start.seed > 0 && start.seed < 2147483647);
  assert.deepEqual(start.players, [{ seat: 0, name: 'Ann', goblin: 'gobb' }, { seat: 1, name: 'Bob', goblin: 'laurel' }]);
  refused(join('Cat'), 'started');
});

test('actions are numbered in one order for everyone, whatever a player claims', () => {
  const { lines: [ann, bob] } = started();
  ann.say(move);
  bob.say({ ...move, n: 99, seat: 0 });
  ann.say({ t: 'act', act: { kind: 'stay' } });
  assert.deepEqual(ann.all('act').map((a) => [a.n, a.seat, a.act.kind]), [[1, 0, 'move'], [2, 1, 'move'], [3, 0, 'stay']]);
  assert.deepEqual(ann.all('act'), bob.all('act'));
  for (const act of [null, 'move', [], {}, { kind: 1 }, { kind: 'x'.repeat(LIMITS.act) }]) {
    assert.equal(bob.say({ t: 'act', act }).got.at(-1).why, 'bad');
  }
  assert.equal(ann.all('act').length, 3);
});

test('a lost player gets back into the seat, with only what was missed', () => {
  const { rooms, connect, lines: [ann, bob] } = started();
  ann.say(move);
  rooms.lost(bob);
  assert.equal(ann.last('lobby').players[1].here, false);
  ann.say(move).say(move);
  const { code } = bob.last('joined');
  refused(connect().say({ t: 'rejoin', game: 'Bog', code: 'x'.repeat(code.length), seen: 0, build: 7 }), 'code');
  const back = connect().say({ t: 'rejoin', game: 'Bog', code, seen: 1, build: 7 });
  assert.equal(back.last('joined').seat, 1);
  assert.deepEqual(back.last('start'), ann.last('start'));
  assert.deepEqual(back.last('missed').acts.map((a) => a.n), [2, 3]);
  back.say(move);
  assert.deepEqual([ann.last('act').n, ann.last('act').seat], [4, 1]);
});

test('rejoining before the old connection is known to be dead replaces it', () => {
  const { rooms, connect, lines: [ann, bob] } = started();
  const back = connect().say({ t: 'rejoin', game: 'Bog', code: bob.last('joined').code, seen: 0, build: 7 });
  assert.equal(bob.closed, true);
  rooms.lost(bob);           // the network notices at last
  assert.equal(ann.last('lobby').players[1].here, true);
  ann.say(move);
  assert.ok(back.last('act'));
});

test('someone who leaves, or stays away too long, is gone at a numbered moment', () => {
  const { rooms, clock, lines: [ann, bob, cat] } = started(['Ann', 'Bob', 'Cat']);
  ann.say(move);
  bob.say({ t: 'leave' });
  assert.deepEqual(ann.last('gone'), { t: 'gone', seat: 1, n: 2 });
  rooms.lost(cat);
  clock.t += LIMITS.away - 1;
  rooms.tick();
  assert.equal(ann.all('gone').length, 1);
  clock.t += 1;
  rooms.tick();
  assert.deepEqual(ann.last('gone'), { t: 'gone', seat: 2, n: 3 });
});

test('a game everyone has lost is kept for ten minutes, then its name is free', () => {
  const { rooms, clock, connect, join, lines: [ann, bob] } = started();
  const again = (l) => connect().say({ t: 'rejoin', game: 'Bog', code: l.last('joined').code, seen: 0, build: 7 });
  rooms.lost(ann);
  rooms.lost(bob);
  clock.t += LIMITS.empty - 1;
  rooms.tick();
  const back = again(ann);
  rooms.tick();
  assert.equal(back.all('gone').length, 0, 'the other gets time to come back as well');
  assert.ok(again(bob).last('missed'));
  for (const { line } of [...rooms.games.get('bog').players]) rooms.lost(line);
  clock.t += LIMITS.empty;
  rooms.tick();
  assert.equal(rooms.games.size, 0);
  assert.equal(join('Eve', { password: 'other' }).last('joined').created, true);
});

test('leaving the lobby frees the seat and passes on the host; the last one out closes the game', () => {
  const { rooms, join } = setUp();
  const [ann, bob] = [join('Ann'), join('Bob')];
  rooms.lost(ann);
  assert.equal(bob.last('lobby').host, 1);
  assert.equal(join('Cat').last('joined').seat, 0);
  assert.equal(bob.last('lobby').host, 1, 'the newcomer does not take over');
  for (const { line } of [...rooms.games.get('bog').players]) line.say({ t: 'leave' });
  assert.equal(rooms.games.size, 0);
  assert.equal(rooms.lines.size, 0);
});

test('making a game and joining one are different things', () => {
  const { rooms, join } = setUp();
  refused(join('Ann', { create: false }), 'missing');
  join('Ann');
  refused(join('Bob', { create: true }), 'taken');
  refused(join('Bob', { game: 'Fen', mode: 'puzzle' }), 'bad');
  assert.equal(rooms.games.size, 1);
});

test('friendly fire is as chosen, but always on between rivals', () => {
  const { join } = setUp();
  const on = (l) => l.last('lobby').friendly;
  assert.equal(on(join('Ann')), false);
  assert.equal(on(join('Ann', { game: 'Fen', friendly: true })), true);
  const vs = join('Ann', { game: 'Moor', mode: 'versus', friendly: false });
  assert.equal(on(vs), true);
  vs.say({ t: 'setup', mode: 'coop', friendly: false });
  assert.equal(on(vs), false);
  const bob = join('Bob', { game: 'Moor' }).say({ t: 'ready', ready: true });
  vs.say({ t: 'ready', ready: true });
  assert.deepEqual([bob.last('start').mode, bob.last('start').friendly], ['coop', false]);
});

test('the list has the games there is room in, and nothing private', () => {
  const { rooms, join } = setUp();
  join('Ann', { mode: 'versus' });
  assert.deepEqual(rooms.list(), [{ name: 'Bog', mode: 'versus', friendly: true, build: '7', players: 1, seats: 4 }]);
  for (const n of ['Bob', 'Cat', 'Dee']) join(n);
  assert.deepEqual(rooms.list(), [], 'full');
  assert.deepEqual(started().rooms.list(), [], 'started');
});

test('rude names are turned away, and innocent ones are not', () => {
  for (const n of ['Shit', 'sh1t', 'FUUUCK', 'f u c k', 'f.u.c.k', 'big f_u_c_k', 'a55hole', 'nazi']) assert.ok(rude(n), n);
  for (const n of ['Bog', 'Scunthorpe', 'Assassins', 'Dickens', 'Shiitake', 'Cockpit', 'Peacock', 'Butterscotch', 'A B C', 'Bass Hit', 'P1']) assert.ok(!rude(n), n);
  const { join } = setUp();
  refused(join('Ann', { game: 'Bullshit' }), 'rude');
  refused(join('F U C K'), 'rude');
});

test('there is a limit to games and to actions', () => {
  const { join } = setUp({ games: 1 });
  join('Ann');
  refused(join('Bob', { game: 'Fen' }), 'busy');
  const { lines: [ann] } = started(['Ann', 'Bob'], { acts: 2 });
  ann.say(move).say(move).say(move);
  assert.equal(ann.last('no').why, 'long');
  assert.equal(ann.all('act').length, 2);
});

test('nonsense never brings the relay down', () => {
  const odd = [undefined, null, 0, -1, 1.5, true, '', 'x', '<b>', '\u202e', '__proto__', 'x'.repeat(4000), [], {}, { toString: 1 }, { length: 3 }];
  const keys = ['t', 'game', 'password', 'name', 'goblin', 'build', 'code', 'seen', 'ready', 'mode', 'terrain', 'act', 'create', 'friendly'];
  const { rooms, connect, lines: [ann] } = started(undefined, { tries: Infinity });
  const base = [hello, { t: 'rejoin', game: 'Bog', code: 'x', seen: 0, build: 7 }, { t: 'ready', ready: true }, { t: 'setup', mode: 'coop' }, move];
  for (const m of odd) { connect().say(m); ann.say(m); }
  for (const b of base) for (const k of keys) for (const v of odd) { const l = connect(); l.say({ ...b, [k]: v }); rooms.lost(l); ann.say({ ...b, [k]: v }); }
  assert.ok(ann.say(move).last('act'));
  for (const name of ['<b>', '', '   ', 'x'.repeat(17), '\u202eAnn']) refused(connect().say({ ...hello, game: 'Fen', name }), 'bad');
});

// ---- over real connections ----
const SOON = 10_000;
// A connection that remembers what it was sent. until: wait for a message, or for it to close.
function dial(relay, options) {
  const ws = new WebSocket(`ws://127.0.0.1:${relay.port}`, { origin: 'http://localhost:5183', ...options });
  const got = [];
  const waiting = new Set();
  const check = () => { for (const w of waiting) w(); };
  const line = {
    ws, got, code: null,
    say: (m) => ws.send(typeof m === 'string' ? m : JSON.stringify(m)),
    until: (t) => new Promise((done, fail) => {
      const look = () => {
        const found = t === 'closed' ? line.code !== null : got.find((m) => m.t === t);
        if (!found) return;
        clearTimeout(timer);
        waiting.delete(look);
        done(found);
      };
      const timer = setTimeout(() => { waiting.delete(look); fail(new Error(`no ${t} in ${JSON.stringify(got).slice(0, 300)}`)); }, SOON);
      waiting.add(look);
      look();
    }),
  };
  ws.on('message', (d) => { got.push(JSON.parse(d)); check(); });
  ws.on('close', (code) => { line.code = code; check(); });
  ws.on('error', () => {});
  line.open = new Promise((done, fail) => { ws.once('open', () => done(line)); ws.once('error', fail); });
  return line;
}
async function withRelay(options, run) {
  const relay = await startRelay({ port: 0, ...options });
  try { await run(relay); } finally { await relay.close(); }
}

test('only pages from the game may connect', () => withRelay({}, async (relay) => {
  for (const origin of ['https://example.com', 'https://mortedamos.github.io.example.com', 'null', undefined]) await assert.rejects(dial(relay, { origin }).open, /401/);
  await dial(relay, { origin: 'https://mortedamos.github.io' }).open;
  await dial(relay, { origin: 'http://localhost:5183' }).open;
}));

test('only the game may read the list from a browser', () => withRelay({}, async (relay) => {
  const l = await dial(relay).open;
  l.say(hello);
  await l.until('joined');
  const ask = (origin) => fetch(`http://127.0.0.1:${relay.port}/games`, { headers: { origin } });
  const ours = await ask('http://localhost:5183');
  assert.equal(ours.headers.get('access-control-allow-origin'), 'http://localhost:5183');
  assert.equal((await ours.json())[0].name, 'Bog');
  for (const res of [await ask('https://example.com'), await fetch(`http://127.0.0.1:${relay.port}/games`)]) {
    assert.equal(res.status, 403);
    assert.equal(await res.text(), '');
  }
}));

test('floods, huge messages, rubbish and silence are cut off', () => withRelay({ net: { join: 150 } }, async (relay) => {
  const joined = async (name) => { const l = await dial(relay).open; l.say({ ...hello, name }); await l.until('joined'); return l; };
  const flood = await joined('Ann');
  for (let i = 0; i < 100; i++) flood.say({ t: 'ready', ready: false });
  await flood.until('closed');
  assert.equal(flood.code, 1008);
  const huge = await joined('Bob');
  huge.say({ t: 'act', act: { kind: 'x'.repeat(5000) } });
  await huge.until('closed');
  assert.equal(huge.code, 1009);
  const rubbish = await dial(relay).open;
  rubbish.say('{oops');
  await rubbish.until('closed');
  assert.equal(rubbish.code, 1008);
  await (await dial(relay).open).until('closed');
  assert.ok(await joined('Cat'), 'and the relay is still there');
}));

test('a connection that stops answering is dropped', () => withRelay({ net: { ping: 60 } }, async (relay) => {
  const [well, dead] = [await dial(relay).open, await dial(relay, { autoPong: false }).open];
  well.say(hello);
  await well.until('joined');
  dead.say({ ...hello, name: 'Bob', create: false });
  await dead.until('closed');
  assert.equal(well.code, null);
}));

test('behind a proxy, wrong passwords count against the real address', async () => {
  const guess = async (relay, from) => {
    const l = await dial(relay, { headers: { 'x-forwarded-for': `9.9.9.9, ${from}` } }).open;
    l.say({ ...hello, create: false, password: 'wrong' });
    return (await l.until('no')).why;
  };
  for (const proxied of [true, false]) {
    await withRelay({ proxied, limits: { tries: 2 } }, async (relay) => {
      const host = await dial(relay, { headers: { 'x-forwarded-for': '1.1.1.1:50' } }).open;
      host.say(hello);
      await host.until('joined');
      const seen = [];
      for (const from of ['2.2.2.2:1', '2.2.2.2:2', '2.2.2.2:3', '3.3.3.3:1']) seen.push(await guess(relay, from));
      // Without a proxy the header is only a claim, so all of these are one address.
      assert.deepEqual(seen, proxied ? ['password', 'password', 'tries', 'password'] : ['password', 'tries', 'tries', 'tries']);
    });
  }
});

// ---- two copies of the game ----
// One player's copy. It never acts on its own player's say-so, only on what comes
// back from the relay, and only once it is ready for the next action.
class Copy {
  constructor(line, frame) { Object.assign(this, { line, frame, world: null, next: 1, asked: 0 }); }
  // Standing still, with nothing about to happen by itself. myTurn alone is not
  // enough: it is true for a frame before a beaten wave ends, and while a bomb flies.
  get ready() {
    const w = this.world;
    if (w.offer || w.loot || w.phase === 'shop') return true;
    return w.myTurn && !w.queued && !w.flying && !w.foes.cleared && !(w.gate && w.foes.beaten);
  }
  get acts() { return this.line.got.flatMap((m) => (m.t === 'missed' ? m.acts : m.t === 'act' ? [m] : [])); }
  step() {
    if (!this.world) {
      const start = this.line.got.find((m) => m.t === 'start');
      if (!start) return;
      const source = (random, last, terrain, through) => makeField(random, last, terrain || start.terrain, through);
      this.world = new World(source, { mode: 'survival', random: randomizer(start.seed).random, goblin: start.players[0].goblin });
    }
    const w = this.world;
    for (let i = 0; i < 50 && !w.over; i++) {
      if (this.ready) {
        const m = this.acts.find((a) => a.n === this.next);
        if (!m) return;
        this.next++;
        this.play(m.act);
      }
      w.update(this.frame());
      w.drain();
    }
  }
  play({ kind, dir, type, x, y, yes }) {
    const w = this.world;
    if (kind === 'move') w.press(dir);
    else if (kind === 'throw') w.throwNow(type, x, y);
    else if (kind === 'answer') w.answer(yes);
    else if (kind === 'takeAll') w.takeAll();
    else if (kind === 'next') w.nextRound();
  }
  // Everything the rules know, but for how far along an animation is.
  get state() {
    const seen = new Map();
    return JSON.stringify(this.world, (k, v) => {
      if (['world', 'source', 'events', 'hurry', 't', 'wait', 'timer', 'endTimer'].includes(k)) return undefined;
      if (v && typeof v === 'object') {
        if (seen.has(v)) return `#${seen.get(v)}`;
        seen.set(v, seen.size);
      }
      return v instanceof Map || v instanceof Set ? [...v] : v;
    });
  }
}

// Two players play until one falls, or for 120 actions. After each, both copies must match.
const playTogether = (seed) => withRelay({ seed: () => seed, net: { burst: 1e9 } }, async (relay) => {
  const { random, pick } = randomizer(seed + 1);
  const lines = [await dial(relay).open, await dial(relay).open];
  for (const [i, l] of lines.entries()) { l.say({ ...hello, name: `P${i}`, create: !i }); await l.until('joined'); }
  lines[0].say({ t: 'setup', mode: 'coop', terrain: 'castle' });
  // Ready only once the change has arrived, as that cancels it.
  while (lines[1].got.findLast((m) => m.t === 'lobby').terrain !== 'castle') await new Promise((r) => { setTimeout(r, 2); });
  for (const l of lines) l.say({ t: 'ready', ready: true });
  // One smooth computer, one that stutters.
  const copies = [new Copy(lines[0], () => 1 / 60), new Copy(lines[1], () => 0.004 + Math.random() * 0.045)];
  let compared = 0;
  let dropped = false;
  const kinds = new Set();
  const end = Date.now() + 60_000;

  while (compared < 120 && !copies.every((c) => c.world?.over)) {
    assert.ok(Date.now() < end, 'the copies got stuck');
    for (const c of copies) c.step();
    await new Promise((r) => { setImmediate(r); });
    const [a, b] = copies;
    if (!a.world || !b.world || a.next !== b.next || a.world.over || b.world.over || !a.ready || !b.ready) continue;
    if (a.asked === a.next) continue;           // on its way
    assert.equal(a.state, b.state, `the copies differ after action ${a.next - 1}`);
    compared++;
    if (compared === 12) {
      // The second player's computer restarts, and plays it all again from the start.
      const { code } = b.line.got.find((m) => m.t === 'joined');
      b.line.ws.terminate();
      const line = await dial(relay).open;
      line.say({ t: 'rejoin', game: 'Bog', code, seen: 0, build: 7 });
      await line.until('missed');
      copies[1] = new Copy(line, b.frame);
      dropped = true;
      continue;
    }
    a.asked = b.asked = a.next;
    const w = a.world;
    const act = w.offer ? { kind: 'answer', yes: random() < 0.5 }
      : w.loot ? { kind: 'takeAll' }
      : w.phase === 'shop' ? { kind: 'next' }
      : w.throws && random() < 0.5 ? { kind: 'throw', type: 'gob', x: pick(w.w), y: pick(w.h) }
      : { kind: 'move', dir: DIRS[pick(5)] || null };
    kinds.add(act.kind);
    copies[a.next % 2].line.say({ t: 'act', act });    // the players take it in turns
  }
  assert.equal(copies[0].state, copies[1].state);
  played.push({ seed, compared, dropped, round: copies[0].world.round, kinds: [...kinds] });
});
const played = [];

test('two copies of the game stay identical through the relay, even after a dropped connection', async () => {
  for (const seed of [11, 22, 33, 44, 55]) await playTogether(seed);
  assert.ok(played.every((p) => p.dropped && p.compared > 20), JSON.stringify(played));
});
