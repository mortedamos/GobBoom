// What the game sends while it is being played, and nothing else: anything that isn't here
// gets a player banned. So a new kind of action has to be added here, and the relay updated,
// before the game that sends it is published. The tests play real games to check.
const whole = (least, most) => (v) => Number.isInteger(v) && v >= least && v <= most;
const flag = (v) => typeof v === 'boolean';
const id = (v) => typeof v === 'string' && /^[a-z]{1,20}$/i.test(v);
const turn = whole(0, 1e6);
const tile = whole(0, 19);             // the largest fields are 15 by 15
// A step to one side, or null to stay put.
const step = (v) => v === null || (Array.isArray(v) && v.length === 2 && v.every(whole(-1, 1)) && Math.abs(v[0]) + Math.abs(v[1]) === 1);
const count = whole(0, 999);
const map = (v) => typeof v === 'string' && /^[.G#o/]{0,280}$/.test(v);

const SHARED = {
  move: { dir: step, at: turn }, throw: { type: id, x: tile, y: tile, at: turn }, beat: { at: turn },
  answer: { yes: flag, q: turn }, take: { n: count, q: turn }, takeAll: { q: turn }, leaveChest: { q: turn },
  buy: { id }, next: {},
};
// Vs. Puzzle, where everyone is in a world of their own.
const RACE = { room: { n: count, left: count, map }, set: { to: whole(0, 3) }, done: {} };

export function possible(act, race) {
  const kinds = race ? RACE : SHARED;
  if (!act || typeof act !== 'object' || typeof act.kind !== 'string' || !Object.hasOwn(kinds, act.kind)) return false;
  const parts = kinds[act.kind];
  return Object.keys(act).length === Object.keys(parts).length + 1 && Object.entries(parts).every(([k, fits]) => Object.hasOwn(act, k) && fits(act[k]));
}
// Sent by hand. The game sends the others by itself when time runs out.
export const BY_HAND = ['move', 'throw', 'buy', 'take', 'takeAll', 'room', 'set', 'done'];
