// Online games played by copies of the world, one for each player, to see that they stay alike.
import { World, DIRS } from '../src/sim/world.js';
import { makeField } from '../src/data/fields.js';
import { randomizer } from './play.js';

const GOBS = ['gobb', 'plumbbob', 'mumbleypeg', 'spooncroft', 'laurel', 'pilcrow', 'grizzleghast', 'rahrah', 'stabscotch'];
export const crewOf = (...who) => who.map((goblin, seat) => ({ seat, name: `P${seat}`, goblin }));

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
