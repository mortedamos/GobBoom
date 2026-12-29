// The games being played through the relay: who sits where, and what they did in
// what order. No networking here, and no rules of Gob-Boom! either. Every player's
// own copy of the game plays the same numbered actions from the same seed.
//
// A line is one player's connection: { address, send(message), close() }.
//
// Players send                                  The relay sends
//   join    game, password, name, goblin, build   joined  seat, code, created
//           create, mode, friendly for a new one
//   rejoin  game, code, seen                      joined, start, missed (acts after `seen`)
//   setup   mode, friendly, terrain (host only)   lobby   players, host, mode, friendly, terrain
//   ready   ready, goblin                         start   seed, mode, friendly, terrain, players
//   act     act: { kind, ... }                    act     n, seat, act
//   leave                                         gone    n, seat (numbered like an act)
//                                                 ms, on an act that calls time: since the start
//                                                 no      why (see REASONS)
import { randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { BY_HAND, possible } from './acts.js';
import { rude } from './profanity.js';

const MINUTE = 60_000;
export const LIMITS = {
  seats: 4,                  // Azure's free tier allows 5 connections: one spare for a rejoin
  fewest: 2,                 // players to start
  games: 20,
  tries: 10,                 // wrong passwords, wrong codes and new games for each address...
  triesFor: 10 * MINUTE,     // ...in this long
  away: 2 * MINUTE,          // a lost player's seat is kept this long while others play
  empty: 10 * MINUTE,        // and the whole game this long once everyone is lost
  knocks: 60,                // joining and rejoining, well or badly, for each address in that long
  own: 2,                    // games open at once that one address made
  idle: 15 * MINUTE,         // without anybody doing anything, and a game is closed
  strikes: 3,                // and an address is banned. Some things don't get a second chance
  ban: 15 * MINUTE,          // which is also how long a strike counts
  // Turns one player may call time on at once, and the ms to earn another. The game waits 500,
  // but a bad connection can hold several back and then deliver them together.
  beats: 20, beatEvery: 300,
  acts: 60_000,              // in one game: over an hour of four players never standing still
  act: 300,                  // letters in one action
};
const KINDS = ['join', 'rejoin', 'setup', 'ready', 'act', 'leave'];
export const MODES = ['coop', 'cooprush', 'versus'];
export const REASONS = ['bad', 'banned', 'build', 'busy', 'code', 'full', 'idle', 'long', 'many', 'missing', 'name', 'password', 'rude', 'started', 'taken', 'tries', 'waiting'];

const text = (v, most) => (typeof v === 'string' ? v.normalize('NFKC').trim().replace(/\s+/g, ' ').slice(0, most + 1) : '');
// Letters, numbers and a little punctuation, so a name is safe to show anywhere.
const proper = (v, most) => v.length > 0 && v.length <= most && /^[\p{L}\p{M}\p{N} _.'!?-]+$/u.test(v);
const isId = (v) => typeof v === 'string' && /^[a-z]{1,20}$/.test(v);
// A number or some letters. Anything else could throw when turned into text.
const version = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
// friendly: whether players' bombs, and whatever those set off, hurt each other.
// Rivals always can.
const fire = (mode, friendly) => mode === 'versus' || friendly === true;
const same = (a, b) => a.length === b.length && timingSafeEqual(a, b);
const hash = (password, salt) => scryptSync(password, salt, 32);

export class Rooms {
  constructor({ now = Date.now, seed = () => randomInt(1, 2147483647), limits = {}, log = () => {} } = {}) {
    this.now = now;
    this.log = log;              // (what happened, address, why)
    this.seed = seed;            // for each new game: a whole number, never 0
    this.limits = { ...LIMITS, ...limits };
    this.games = new Map();      // name in small letters -> game
    this.lines = new Map();      // line -> { game, player }
    this.tries = new Map();      // address -> times
    this.knocks = new Map();     // the same
    this.strikes = new Map();
    this.bans = new Map();       // address -> until when
  }

  // ---- from a player ----
  handle(line, m) {
    const at = this.lines.get(line);
    if (!KINDS.includes(m?.t)) { this.ban(line, 'message'); return; }
    if (m.t === 'join' || m.t === 'rejoin') {
      if (at) this.no(line, 'bad'); else this[m.t](line, m);
    } else if (!at) this.refuse(line, 'bad');
    else this[m.t](line, m, at);
  }

  no(line, why) { line.send({ t: 'no', why }); }
  refuse(line, why) { this.log('refused', line.address, why); this.no(line, why); line.close(); }

  // ---- for those who don't play fair ----
  // Only for what the game itself never does, however slow the connection.
  ban(line, why) {
    const { address } = line;
    this.bans.set(address, this.now() + this.limits.ban);
    this.strikes.delete(address);
    this.log('banned', address, why);
    this.no(line, 'banned');
    line.close();
    // The seat isn't kept, so the others needn't wait.
    const at = this.lines.get(line);
    if (at) { this.lines.delete(line); this.remove(at.game, at.player); }
  }
  // Not proof of anything by itself.
  strike(line, why) {
    this.log('strike', line.address, why);
    this.count(this.strikes, line.address);
    if (this.recent(this.strikes, line.address, this.limits.ban) >= this.limits.strikes) this.ban(line, why);
  }
  banned(address) {
    if (this.bans.get(address) > this.now()) return true;
    this.bans.delete(address);
    return false;
  }

  join(line, m) {
    const name = text(m.game, 30);
    const nick = text(m.name, 16);
    const build = version(m.build);
    const { password } = m;
    if (this.banned(line.address)) return this.refuse(line, 'banned');
    if (this.knocked(line.address)) return this.refuse(line, 'tries');
    if (!proper(name, 30) || !proper(nick, 16) || !isId(m.goblin) || !build || build.length > 40) return this.refuse(line, 'bad');
    if (typeof password !== 'string' || password.length < 4 || password.length > 64) return this.refuse(line, 'bad');
    if (m.create && !MODES.includes(m.mode)) return this.refuse(line, 'bad');
    if (rude(name) || rude(nick)) return this.refuse(line, 'rude');
    if (this.tired(line.address)) return this.refuse(line, 'tries');

    const id = name.toLowerCase();
    let game = this.games.get(id);
    const created = !!m.create;
    if (created && game) return this.refuse(line, 'taken');
    if (!created && !game) return this.refuse(line, 'missing');
    if (game) {
      if (!same(hash(password, game.salt), game.hash)) { this.tried(line.address); return this.refuse(line, 'password'); }
      if (game.build !== build) return this.refuse(line, 'build');
      if (game.seed) return this.refuse(line, 'started');
      if (game.players.length >= this.limits.seats) return this.refuse(line, 'full');
      if (game.players.some((p) => p.name.toLowerCase() === nick.toLowerCase())) return this.refuse(line, 'name');
    } else {
      if (this.games.size >= this.limits.games) return this.refuse(line, 'busy');
      if ([...this.games.values()].filter((g) => g.from === line.address).length >= this.limits.own) return this.refuse(line, 'many');
      this.tried(line.address);
      const salt = randomBytes(16);
      // players are in the order they came, and the first of them is the host.
      game = { id, name, build, salt, hash: hash(password, salt), mode: m.mode, friendly: fire(m.mode, m.friendly), terrain: null, seed: 0, players: [], cast: null, log: [], emptied: null, from: line.address, active: 0, began: 0 };
      this.games.set(id, game);
    }
    let seat = 0;
    while (game.players.some((p) => p.seat === seat)) seat++;
    const player = { seat, name: nick, goblin: m.goblin, ready: false, code: randomBytes(18).toString('base64url'), line, lost: null, beat: null };
    game.active = this.now();
    game.players.push(player);
    this.lines.set(line, { game, player });
    line.send({ t: 'joined', game: game.name, seat, code: player.code, created });
    this.lobby(game);
  }

  // Back into a seat in a game that has started. seen: the last number that arrived.
  rejoin(line, m) {
    if (typeof m.game !== 'string' || typeof m.code !== 'string' || !Number.isInteger(m.seen) || m.seen < 0) return this.refuse(line, 'bad');
    if (this.knocked(line.address) || this.tired(line.address)) return this.refuse(line, 'tries');
    const game = this.games.get(text(m.game, 30).toLowerCase());
    const player = game?.players.find((p) => same(Buffer.from(p.code), Buffer.from(m.code)));
    // Someone with a seat may come back even if a person they share an address with is banned.
    if (!player && this.banned(line.address)) return this.refuse(line, 'banned');
    if (!player || !game.seed) { this.tried(line.address); return this.refuse(line, 'code'); }
    if (version(m.build) !== game.build) return this.refuse(line, 'build');
    // The old line may not have noticed yet that it is dead.
    const old = player.line;
    if (old) { this.lines.delete(old); old.close(); }
    // The others get their full time to come back too, counted from now.
    if (game.emptied !== null) for (const p of game.players) p.lost = this.now();
    Object.assign(player, { line, lost: null });
    game.emptied = null;
    game.active = this.now();
    this.lines.set(line, { game, player });
    line.send({ t: 'joined', game: game.name, seat: player.seat, code: player.code, created: false });
    line.send(this.opening(game));
    line.send({ t: 'missed', acts: game.log.slice(m.seen) });
    this.lobby(game);
  }

  setup(line, m, { game, player }) {
    const terrain = m.terrain ?? null;
    if (game.seed || player !== game.players[0] || !MODES.includes(m.mode) || (terrain !== null && !isId(terrain))) return this.no(line, 'bad');
    Object.assign(game, { mode: m.mode, friendly: fire(m.mode, m.friendly), terrain });
    game.active = this.now();
    for (const p of game.players) p.ready = false;      // they agreed to something else
    this.lobby(game);
  }

  ready(line, m, { game, player }) {
    if (game.seed || typeof m.ready !== 'boolean' || (m.goblin !== undefined && !isId(m.goblin))) return this.no(line, 'bad');
    game.active = this.now();
    player.ready = m.ready;
    if (m.goblin) player.goblin = m.goblin;
    this.lobby(game);
    if (game.players.length < this.limits.fewest || !game.players.every((p) => p.ready)) return;
    game.seed = this.seed();
    game.began = this.now();
    game.cast = game.players.map(({ seat, name, goblin }) => ({ seat, name, goblin })).sort((a, b) => a.seat - b.seat);
    this.tell(game, this.opening(game));
  }

  act(line, { act }, { game, player }) {
    if (!game.seed) return this.no(line, 'waiting');
    if (!possible(act, game.terrain === 'puzzle') || JSON.stringify(act).length > this.limits.act) return this.ban(line, 'act');
    if (game.log.length >= this.limits.acts) return this.no(line, 'long');
    const now = this.now();
    if (BY_HAND.includes(act.kind)) game.active = now;
    if (act.kind !== 'beat') { this.record(game, { t: 'act', seat: player.seat, act }); return; }
    // Two for the same turn are fine: the first may have crossed with somebody else's. Which turn
    // it really is, only the game knows, so whether this counts is up to each copy: see play().
    const { beats, beatEvery } = this.limits;
    const { at, left, when } = player.beat || { left: beats, when: now };
    if (at !== act.at) {
      const credit = Math.min(beats, left + (now - when) / beatEvery);
      if (credit < 1) { this.strike(line, 'beat'); return; }
      player.beat = { at: act.at, left: credit - 1, when: now };
    }
    this.record(game, { t: 'act', seat: player.seat, act, ms: now - game.began });
  }

  leave(line, m, { game, player }) {
    this.lines.delete(line);
    line.close();
    this.remove(game, player);
  }

  // ---- for the list ----
  // The games there is still room in. Anyone may see this, so nothing private.
  list() {
    return [...this.games.values()].filter((g) => !g.seed && g.players.length < this.limits.seats)
      .map((g) => ({ name: g.name, mode: g.mode, friendly: g.friendly, build: g.build, players: g.players.length, seats: this.limits.seats }));
  }

  // ---- from the network ----
  // The line went dead. Before the start that is the same as leaving.
  lost(line) {
    const at = this.lines.get(line);
    if (!at) return;
    const { game, player } = at;
    this.lines.delete(line);
    if (!game.seed) { this.remove(game, player); return; }
    Object.assign(player, { line: null, lost: this.now() });
    if (game.players.every((p) => !p.line)) game.emptied = this.now();
    this.lobby(game);
  }

  // Every few seconds: give up on players and games that aren't coming back.
  tick() {
    const now = this.now();
    for (const game of [...this.games.values()]) {
      if (game.emptied !== null) {
        if (now - game.emptied >= this.limits.empty) this.games.delete(game.id);
        continue;
      }
      if (now - game.active >= this.limits.idle) { this.shut(game); continue; }
      for (const p of [...game.players]) if (!p.line && now - p.lost >= this.limits.away) this.remove(game, p);
    }
    for (const address of [...this.tries.keys()]) this.tired(address);
    for (const address of [...this.knocks.keys()]) this.recent(this.knocks, address, this.limits.triesFor);
    for (const address of [...this.strikes.keys()]) this.recent(this.strikes, address, this.limits.ban);
    for (const address of [...this.bans.keys()]) this.banned(address);
  }

  // Everybody is asleep. Leaving it open would keep the relay awake, and that costs money.
  shut(game) {
    this.log('closed', game.from, 'idle');
    this.games.delete(game.id);
    for (const { line } of game.players) if (line) { this.lines.delete(line); this.no(line, 'idle'); line.close(); }
  }

  // ---- helpers ----
  remove(game, player) {
    game.players = game.players.filter((p) => p !== player);
    if (!game.players.length) { this.games.delete(game.id); return; }
    // Every copy has to stop waiting for that goblin at the same moment.
    if (game.seed) this.record(game, { t: 'gone', seat: player.seat });
    if (game.players.every((p) => !p.line)) game.emptied ??= this.now();
    this.lobby(game);
  }

  record(game, entry) {
    const numbered = { ...entry, n: game.log.length + 1 };
    game.log.push(numbered);
    this.tell(game, numbered);
  }

  opening({ seed, mode, friendly, terrain, cast }) { return { t: 'start', seed, mode, friendly, terrain, players: cast }; }
  tell(game, message) { for (const p of [...game.players]) p.line?.send(message); }
  lobby(game) {
    const players = game.players.map((p) => ({ seat: p.seat, name: p.name, goblin: p.goblin, ready: p.ready, here: !!p.line }));
    this.tell(game, { t: 'lobby', players, host: game.players[0].seat, mode: game.mode, friendly: game.friendly, terrain: game.terrain });
  }

  count(times, address) { times.set(address, [...(times.get(address) || []), this.now()]); }
  recent(times, address, within) {
    const list = (times.get(address) || []).filter((t) => this.now() - t < within);
    if (list.length) times.set(address, list); else times.delete(address);
    return list.length;
  }
  tried(address) { this.count(this.tries, address); }
  tired(address) { return this.recent(this.tries, address, this.limits.triesFor) >= this.limits.tries; }
  // One more at the door. Too many is too many, whether they get in or not.
  knocked(address) {
    if (this.recent(this.knocks, address, this.limits.triesFor) >= this.limits.knocks) return true;
    this.count(this.knocks, address);
    return false;
  }
}
