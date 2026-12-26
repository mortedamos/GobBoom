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
//                                                 no      why (see REASONS)
import { randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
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
  acts: 20_000,              // in one game
  act: 300,                  // letters in one action
};
export const MODES = ['coop', 'cooprush', 'versus'];
export const REASONS = ['bad', 'build', 'busy', 'code', 'full', 'long', 'missing', 'name', 'password', 'rude', 'started', 'taken', 'tries', 'waiting'];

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
  constructor({ now = Date.now, seed = () => randomInt(1, 2147483647), limits = {} } = {}) {
    this.now = now;
    this.seed = seed;            // for each new game: a whole number, never 0
    this.limits = { ...LIMITS, ...limits };
    this.games = new Map();      // name in small letters -> game
    this.lines = new Map();      // line -> { game, player }
    this.tries = new Map();      // address -> times
  }

  // ---- from a player ----
  handle(line, m) {
    const at = this.lines.get(line);
    if (m?.t === 'join' || m?.t === 'rejoin') {
      if (at) this.no(line, 'bad'); else this[m.t](line, m);
    } else if (!at) this.refuse(line, 'bad');
    else if (['setup', 'ready', 'act', 'leave'].includes(m?.t)) this[m.t](line, m, at);
    else this.no(line, 'bad');
  }

  no(line, why) { line.send({ t: 'no', why }); }
  refuse(line, why) { this.no(line, why); line.close(); }

  join(line, m) {
    const name = text(m.game, 30);
    const nick = text(m.name, 16);
    const build = version(m.build);
    const { password } = m;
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
      this.tried(line.address);
      const salt = randomBytes(16);
      // players are in the order they came, and the first of them is the host.
      game = { id, name, build, salt, hash: hash(password, salt), mode: m.mode, friendly: fire(m.mode, m.friendly), terrain: null, seed: 0, players: [], cast: null, log: [], emptied: null };
      this.games.set(id, game);
    }
    let seat = 0;
    while (game.players.some((p) => p.seat === seat)) seat++;
    const player = { seat, name: nick, goblin: m.goblin, ready: false, code: randomBytes(18).toString('base64url'), line, lost: null };
    game.players.push(player);
    this.lines.set(line, { game, player });
    line.send({ t: 'joined', game: game.name, seat, code: player.code, created });
    this.lobby(game);
  }

  // Back into a seat in a game that has started. seen: the last number that arrived.
  rejoin(line, m) {
    if (typeof m.game !== 'string' || typeof m.code !== 'string' || !Number.isInteger(m.seen) || m.seen < 0) return this.refuse(line, 'bad');
    if (this.tired(line.address)) return this.refuse(line, 'tries');
    const game = this.games.get(text(m.game, 30).toLowerCase());
    const player = game?.players.find((p) => same(Buffer.from(p.code), Buffer.from(m.code)));
    if (!player || !game.seed) { this.tried(line.address); return this.refuse(line, 'code'); }
    if (version(m.build) !== game.build) return this.refuse(line, 'build');
    // The old line may not have noticed yet that it is dead.
    const old = player.line;
    if (old) { this.lines.delete(old); old.close(); }
    // The others get their full time to come back too, counted from now.
    if (game.emptied !== null) for (const p of game.players) p.lost = this.now();
    Object.assign(player, { line, lost: null });
    game.emptied = null;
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
    for (const p of game.players) p.ready = false;      // they agreed to something else
    this.lobby(game);
  }

  ready(line, m, { game, player }) {
    if (game.seed || typeof m.ready !== 'boolean' || (m.goblin !== undefined && !isId(m.goblin))) return this.no(line, 'bad');
    player.ready = m.ready;
    if (m.goblin) player.goblin = m.goblin;
    this.lobby(game);
    if (game.players.length < this.limits.fewest || !game.players.every((p) => p.ready)) return;
    game.seed = this.seed();
    game.cast = game.players.map(({ seat, name, goblin }) => ({ seat, name, goblin })).sort((a, b) => a.seat - b.seat);
    this.tell(game, this.opening(game));
  }

  act(line, { act }, { game, player }) {
    if (!game.seed) return this.no(line, 'waiting');
    if (!act || typeof act !== 'object' || Array.isArray(act) || typeof act.kind !== 'string' || JSON.stringify(act).length > this.limits.act) return this.no(line, 'bad');
    if (game.log.length >= this.limits.acts) return this.no(line, 'long');
    this.record(game, { t: 'act', seat: player.seat, act });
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
      for (const p of [...game.players]) if (!p.line && now - p.lost >= this.limits.away) this.remove(game, p);
    }
    for (const address of [...this.tries.keys()]) this.tired(address);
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

  tried(address) { this.tries.set(address, [...(this.tries.get(address) || []), this.now()]); }
  tired(address) {
    const recent = (this.tries.get(address) || []).filter((t) => this.now() - t < this.limits.triesFor);
    if (recent.length) this.tries.set(address, recent); else this.tries.delete(address);
    return recent.length >= this.limits.tries;
  }
}
