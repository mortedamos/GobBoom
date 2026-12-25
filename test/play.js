// Helpers shared by the tests.
export const of = (events, type) => events.filter((e) => e.type === type);
// Play animations until it is the player's turn again (or the run or round is over).
export function settle(w, dt = 1 / 60) {
  const events = w.drain();
  for (let i = 0; i < 6000; i++) {
    w.update(dt);
    events.push(...w.drain());
    if (w.offer) w.answer(true);        // tests about being asked call update() themselves
    if (w.loot) w.takeAll();
    if ((w.myTurn && !w.queued && !w.flying) || w.phase === 'shop' || (w.over && !w.liveChains.size)) return events;
  }
  throw new Error(`stuck in ${w.phase}/${w.stage}`);
}
// Take a whole turn: move in a direction, or stay put.
export function turn(w, dir = null) { w.press(dir); return settle(w); }
export function turns(w, n) { const e = []; for (let i = 0; i < n; i++) e.push(...turn(w)); return e; }
export function randomizer(seed) {
  const random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  return { random, pick: (n) => Math.floor(random() * n) };
}
// Send everyone home and let nobody else in.
export function hush(w) { w.foes.quiet = true; w.foes.list = []; w.foes.queue = []; w.drain(); return w; }
