// Lets bots play each other, much faster than life: node test/bots.mjs <mode> <skills,with,commas> [games]
// mode: versus, coop, cooprush or puzzle.
import { World } from '../src/sim/world.js';
import { Duel } from '../src/sim/duel.js';
import { Fighter, Racer } from '../src/sim/bot.js';
import { makeField, tour } from '../src/data/fields.js';
import { PLAYABLE } from '../src/data/goblins.js';
import { BEAT } from '../src/data/tuning.js';
import { possible } from '../server/acts.js';
import { randomizer } from './play.js';
import { pathToFileURL } from 'node:url';

const TICK = 1 / 60;
// Plays one game. copies: worlds to keep alike. Returns how it went.
export function play(mode, skills, seed, { copies = 1, limit = 1800, rounds = Infinity, watch = () => {}, local = 0, friendly = true } = {}) {
  const { random: luck, pick } = randomizer(seed * 7 + 3);
  const crew = skills.map((_, seat) => ({ seat, name: `B${seat}`, goblin: PLAYABLE[pick(PLAYABLE.length)] }));
  const kind = { coop: 'clear', cooprush: 'rush', versus: 'versus' }[mode];
  const worlds = Array.from({ length: copies }, (_, i) => new World(kind === 'rush' ? tour(null) : (r, last, now, through, round) => makeField(r, last, now || null, through, round), { mode: kind, random: randomizer(seed).random, crew, local: (local + i) % crew.length, friendly }));
  const log = [];
  const say = (seat, act) => {
    if (!possible(act, false)) throw new Error(`The relay would ban this: ${JSON.stringify(act)}`);
    log.push({ seat, ...act });
    for (const w of worlds) w.hear({ t: 'act', seat, act: JSON.parse(JSON.stringify(act)), ms: act.kind === 'beat' ? now * 1000 : undefined });
  };
  let now = 0;
  const [w] = worlds;
  const bots = crew.map(({ seat }) => new Fighter({ world: w, seat, skill: skills[seat], luck, send: (act) => say(seat, act) }));
  const stats = { turns: 0, hurt: skills.map(() => 0), thrown: skills.map(() => 0), bouts: [] };
  const beat = { since: 0, open: 0 };
  let bout = 0;
  for (; now < limit && !w.over && w.round <= rounds; now += TICK) {
    for (const copy of worlds) { copy.lag = (copy.lag || 0) + TICK * copy.haste; for (; copy.lag >= TICK - 1e-9; copy.lag -= TICK) copy.update(TICK); }
    for (const copy of worlds.slice(1)) copy.drain();
    for (const e of w.drain()) {
      if (e.type === 'beat') { stats.turns++; bout++; Object.assign(beat, { since: 0, open: 0 }); }
      if (e.type === 'hurt') stats.hurt[e.seat] += e.cost;
      if (e.type === 'throw') stats.thrown[e.seat]++;
      if (e.type === 'bout') { stats.bouts.push(bout); bout = 0; }
    }
    watch(worlds);
    for (const b of bots) b.update(TICK);
    if (w.phase !== 'play' || w.waiting || w.over) { Object.assign(beat, { since: 0, open: 0 }); continue; }
    beat.since += TICK;
    if (w.planning) beat.open += TICK;
    if (beat.since >= BEAT.every && beat.open >= BEAT.open && w.planning) { w.sent.clear(); say(0, { kind: 'beat', at: w.step }); beat.since = -99; }
    if (beat.since < -90 && beat.since > -98.5) beat.since = BEAT.every;      // that one was ignored
  }
  return { ...stats, worlds, log, seconds: now, round: w.round, over: w.over, winner: w.champion?.seat ?? null, wins: w.players.map((p) => p.wins) };
}

// The same for Vs. Puzzle.
export function race(skills, seed, limit = 1800) {
  const { random: luck } = randomizer(seed * 7 + 3);
  const players = skills.map((_, seat) => ({ seat, name: `B${seat}`, goblin: 'gobb' }));
  const seeded = (s) => randomizer(s).random;
  const sent = [];
  let source = null;
  const bots = players.map(({ seat }) => {
    const duel = new Duel({ seed, players, seat, seeded, source, send: (act) => { if (!possible(act, true)) throw new Error(`The relay would ban this: ${JSON.stringify(act)}`); sent.push({ t: 'act', seat, act }); } });
    source ||= duel.source;
    return new Racer({ duel, world: new World(duel.source, { mode: 'puzzle', random: luck }), skill: skills[seat], luck });
  });
  const stats = { restarts: skills.map(() => 0), rooms: skills.map(() => []) };
  for (const b of bots) { const { restart } = b; b.restart = () => { stats.restarts[b.duel.seat]++; restart.call(b); }; }
  let now = 0;
  for (; now < limit && !bots[0].duel.over; now += TICK) {
    for (const b of bots) b.update(TICK);
    while (sent.length) { const m = sent.shift(); for (const b of bots) b.duel.hear(m); }
    for (const b of bots) if (stats.rooms[b.duel.seat].length < b.world.round - 1) stats.rooms[b.duel.seat].push(Math.round(now));
  }
  return { ...stats, seconds: now, winner: bots[0].duel.over?.seat ?? null, bots };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , mode, list, n = 10] = process.argv;
  const skills = list.split(',');
  const mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
  const games = Array.from({ length: Number(n) }, (_, i) => (mode === 'puzzle' ? race(skills, 100 + i * 37) : play(mode, skills, 100 + i * 37, { rounds: 8, limit: 1200 })));
  const won = skills.map((_, s) => games.filter((g) => g.winner === s).length);
  const sum = (k) => skills.map((_, s) => (games.reduce((a, g) => a + g[k][s], 0) / games.length).toFixed(1)).join('/');
  if (mode === 'puzzle') console.log(`puzzle ${list}: won ${won.join('/')}, none ${games.filter((g) => g.winner === null).length}, middle ${Math.round(mid(games.map((g) => g.seconds)))} s, restarts ${sum('restarts')}`);
  else console.log(`${mode} ${list}: won ${won.join('/')}, unfinished ${games.filter((g) => !g.over).length}, middle round ${mid(games.map((g) => g.round))}, seconds ${Math.round(mid(games.map((g) => g.seconds)))}, turns a bout ${mid(games.flatMap((g) => g.bouts).concat(0))}, hearts lost ${sum('hurt')}, thrown ${sum('thrown')}`);
}
