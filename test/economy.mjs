// How much gold a round pays against what the shop asks. Run: node test/economy.mjs [runs]
import { World } from '../src/sim/world.js';
import { makeField } from '../src/data/fields.js';
import { HEARTS, THROWABLE } from '../src/data/tuning.js';
import { randomizer, turn } from './play.js';
const N = +process.argv[2] || 12, out = {};
for (const mode of ['clear', 'survival']) for (const who of ['grizzleghast', 'mumbleypeg']) {
  const inc = [], cost = [], all = [], bought = [], stuck = [];
  for (let s = 1; s <= N; s++) {
    const { random, pick } = randomizer(s * 7919);
    const w = new World(makeField, { mode, random, goblin: who });
    let had = 0, i = 0;
    for (; i < 4000 && w.round < 8; i++) {
      if (w.phase === 'shop') {
        const r = w.round, c = w.offers.reduce((a, o) => a + o.price, 0);
        (inc[r] ??= []).push(w.gold - had); (cost[r] ??= []).push(c); (all[r] ??= []).push(w.gold >= c ? 1 : 0);
        let n = 0; for (const o of [...w.offers].sort((a, b) => a.price - b.price)) if (w.buy(o.id)) n++;
        (bought[r] ??= []).push(n); had = w.gold; w.nextRound(); continue;
      }
      w.hearts = HEARTS;
      const f = w.foes.list[pick(w.foes.list.length)], g = w.goblin;
      const ready = THROWABLE.filter((t) => w.readyToThrow(t));
      if (f && ready.length) w.throwNow(ready[pick(ready.length)], f.x, f.y);
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      const d = f && pick(3) ? dirs.sort((a, b) => Math.hypot(g.x + a[0] - f.x, g.y + a[1] - f.y) - Math.hypot(g.x + b[0] - f.x, g.y + b[1] - f.y))[0] : dirs[pick(4)];
      turn(w, d);
    }
  }
  const avg = (a) => (a.reduce((x, y) => x + y, 0) / a.length);
  console.log(mode, who); for (let r = 1; r < 8; r++) if (inc[r]) console.log(` r${r} n${inc[r].length} earned ${avg(inc[r]).toFixed(0)}  shop ${avg(cost[r]).toFixed(0)}  could buy all ${(avg(all[r]) * 100).toFixed(0)}%  bought ${avg(bought[r]).toFixed(1)}`);
}
