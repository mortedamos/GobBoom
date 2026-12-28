// What the goblins are called and what they say, from goblins.txt.
import text from '../data/goblins.txt?raw';
import { readScript } from '../data/script.js';
import { GOBLINS } from '../data/goblins.js';
import { MONSTERS } from '../data/bosses.js';

const script = readScript(text);
script.problems.forEach((p) => console.warn(p));
const nobody = (id) => ({ name: id, short: id, role: '', line: '', talents: [], says: {} });
export const WORDS = Object.fromEntries([...Object.keys(GOBLINS), ...Object.keys(MONSTERS)].map((id) => [id, script.goblins[id] || nobody(id)]));
export const nickname = (id) => WORDS[id].short;

const pick = (list) => list[Math.floor(Math.random() * list.length)];
// A line for the occasion, or nothing if there are none.
export function lineFor(id, kind) {
  const lines = WORDS[id].says[kind];
  return lines?.length ? pick(lines).replaceAll('{god}', () => pick(script.gods) || 'somebody') : null;
}
