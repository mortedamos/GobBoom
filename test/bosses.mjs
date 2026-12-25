// How each boss fight goes for a clumsy but careful player. Run: node test/bosses.mjs [runs] [slips]
import { World } from '../src/sim/world.js';
import { makeField } from '../src/data/fields.js';
import { BOSSES } from '../src/data/bosses.js';
import { THROWABLE } from '../src/data/tuning.js';
import { randomizer, settle, turn } from './play.js';

const N = +process.argv[2] || 25;
const DIRS = [null, [1, 0], [-1, 0], [0, 1], [0, -1]];
// Steps out of whatever it can see coming, and throws at the boss when it can.
// slips: how often in ten it doesn't look where it is going.
export function playTurn(w, pick, slips = 0) {
  const f = w.foes.boss || w.foes.list[0];
  const g = w.goblin;
  if (f) {
    const ready = THROWABLE.filter((t) => w.readyToThrow(t) && t !== 'rocket' && t !== 'firework');
    if (ready.length && Math.hypot(f.x - g.x, f.y - g.y) < 6) w.throwNow(ready[pick(ready.length)], f.x + pick(3) - 1, f.y + pick(3) - 1);
  }
  settle(w);
  if (!w.myTurn) return [];
  const doom = pick(10) < slips ? new Set() : w.foes.doom();
  const ways = DIRS.filter((d) => (!d || (w.moves > 0 && w.canEnter(g.x + d[0], g.y + d[1]))) && !doom.has(`${g.x + (d?.[0] || 0)},${g.y + (d?.[1] || 0)}`));
  const near = (d) => (f ? Math.abs(Math.hypot(g.x + (d?.[0] || 0) - f.x, g.y + (d?.[1] || 0) - f.y) - 3) : 0);
  ways.sort((a, b) => near(a) - near(b));
  return turn(w, ways.length ? ways[pick(3) ? 0 : pick(ways.length)] : DIRS[1 + pick(4)]);
}
if (process.argv[1].endsWith('bosses.mjs')) for (const round of [1, 3, 6]) {
  console.log(`round ${round}`);
  for (const who of Object.keys(BOSSES)) {
    let won = 0, len = 0, lost = 0, stuck = 0, hurt = 0;
    const seen = {};
    for (let s = 1; s <= N; s++) {
      const { random, pick } = randomizer(s * 7919 + round);
      const w = new World(makeField, { mode: 'clear', random, goblin: who === 'laurel' ? 'pilcrow' : 'laurel' });
      w.foes.list = []; w.foes.queue = []; w.round = round; w.gold = 100;
      w.unlocked = ['gob', 'barrel', 'cross']; w.ammo = { gob: 1, barrel: 1, cross: 1 };
      w.foes.waveInRound = 9; w.foes.startBoss(who); w.foes.settleIn(); w.drain();
      let i = 0;
      for (; i < 150 && w.foes.boss && !w.over; i++) for (const e of playTurn(w, pick, +process.argv[3] || 0)) { if (e.type === 'hurt') hurt += e.cost; const k = e.type === 'bossKnack' ? e.kind : e.type; if (['bossKnack', 'pilfer', 'flit', 'hex', 'smite', 'goblinDazed', 'bossThrow'].includes(e.type)) seen[k] = (seen[k] || 0) + 1; }
      len += i; if (w.over) lost++; else if (w.foes.boss) stuck++; else { won++; }
    }
    console.log(` ${who.padEnd(13)} won ${won} lost ${lost} unfinished ${stuck}  turns ${(len / N).toFixed(1)}  hearts lost ${(hurt / N).toFixed(1)} `, JSON.stringify(seen));
  }
}
