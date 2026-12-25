// How far Boss Rush goes for players of different care. Run: node test/rush.mjs [runs]
import { World } from '../src/sim/world.js';
import { tour } from '../src/data/fields.js';
import { playTurn } from './bosses.mjs';
import { randomizer } from './play.js';

const N = +process.argv[2] || 12;
for (const slips of [0, 2, 4]) {
  const reached = [], earned = {}, asked = {};
  let turns = 0;
  for (let s = 1; s <= N; s++) {
    const { random, pick } = randomizer(s * 104729);
    const w = new World(tour(), { mode: 'rush', random, goblin: 'spooncroft' });
    let had = 0;
    for (let i = 0; i < 1200 && !w.over && w.round < 16; i++) {
      if (w.phase === 'shop') {
        (earned[w.round] ??= []).push(w.gold - had);
        (asked[w.round] ??= []).push(w.offers.reduce((a, o) => a + o.price, 0));
        for (const o of [...w.offers].sort((a, b) => a.price - b.price)) w.buy(o.id);
        had = w.gold;
        w.nextRound();
      } else playTurn(w, pick, slips);
      turns++;
    }
    reached.push(w.round);
  }
  const avg = (a) => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
  console.log(`slips ${slips}: fights reached ${reached.sort((a, b) => a - b).join(' ')}  turns a fight ${(turns / reached.reduce((a, b) => a + b)).toFixed(0)}`);
  console.log('  earned / shop', Object.keys(earned).map((r) => `${r}: ${avg(earned[r])}/${avg(asked[r])}`).join('  '));
}
