import assert from 'node:assert/strict';
import { VERSUS } from '../src/data/tuning.js';
import { party, same } from './copies.js';

// Whole matches of Vs. take a while, so they are shared out between test files, which run side by side.
export function matches(...seeds) {
  let ended = 0;
  for (const seed of seeds) {
    const p = party(seed, { mode: 'versus', turns: 2000, ticks: 400_000 });
    assert.equal(same(p), null, `seed ${seed}`);
    assert.ok(p.copies.every((c) => c.w.over), `seed ${seed} never ended: turn ${p.copies[0].w.step}, ${p.copies[0].w.phase}`);
    if (p.copies[0].w.champion.wins === VERSUS.wins) ended++;
    assert.equal(new Set(p.copies.map((c) => c.w.champion.seat)).size, 1);
  }
  assert.ok(ended > seeds.length / 2);
}
