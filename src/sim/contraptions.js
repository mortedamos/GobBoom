// Gadgets for puzzles. Most of them open a vault: a powder keg walled in on every side, which
// one Gob Bomb can set off by way of the gadget, while breaking in costs four. Vaults can be
// chained, with the keg in one working the gadget on the next. Each returns the steps of
// its answer, for Draft in puzzle.js, or null if it doesn't fit. A step's `face` is which way a
// gadget has to be turned first, as [x, y, dir].
import { TURNS, WAYS } from '../data/gadgets.js';

const key = (x, y) => `${x},${y}`;
const AROUND = [-1, 0, 1].flatMap((j) => [-1, 0, 1].map((i) => [i, j])).filter(([i, j]) => i || j);
const add = ([x, y], [i, j], n = 1) => [x + i * n, y + j * n];
const way = ([i, j]) => WAYS.findIndex(([a, b]) => a === i && b === j);
const back = ([i, j]) => [-i || 0, -j || 0];
const same = ([a, b], [c, d]) => a === c && b === d;

// What a keg can work as it goes up, and how many bombs each gadget takes.
export const CHAINED = ['pillar', 'boulder', 'pipe'];
export const BOMBS = { seesaw: 2, gong: 2, turret: 2 };
// Those that can start out facing the wrong way, for the player to turn. A turret is a cannon
// between two vaults.
export const TWISTED = ['cannon', 'bumper', 'catapult'];
export const TURRET = 'turret';

// Everything is pencilled in first, and only drawn if it all fits.
class Plan {
  constructor(draft) { Object.assign(this, { draft, cells: new Map(), gadgets: [], open: [], ok: true }); }
  set(at, what) {
    if (this.cells.has(key(...at)) || !this.draft.free(...at)) this.ok = false;
    this.cells.set(key(...at), what);
  }
  put(at, letter) { this.set(at, letter); }
  // Walls may stop at the edge of the field.
  wall(at) { if (this.draft.in(...at)) this.put(at, 'W'); }
  gadget(type, at, dir = 0) { this.set(at, null); this.gadgets.push({ type, x: at[0], y: at[1], dir }); }
  leave(...tiles) {
    for (const at of tiles) { if (this.cells.get(key(...at)) !== undefined || !this.draft.free(...at)) this.ok = false; this.open.push(at); }
  }
  // Something for the bomb itself to break, if there is room.
  garnish(tiles, n) { for (const at of this.draft.some(tiles.filter((t) => this.draft.free(...t) && !this.cells.has(key(...t)) && !this.open.some((o) => same(o, t))), n)) this.put(at, 'C'); }
  draw() {
    const { draft } = this;
    if (!this.ok || this.open.some((at) => this.cells.has(key(...at)))) return false;
    for (const [at, c] of this.cells) if (c) draft.cells.set(at, c); else draft.keep.add(at);
    for (const g of this.gadgets) { draft.gadgets.push(g); draft.taken.add(key(g.x, g.y)); }
    draft.hold(this.open);
    return true;
  }
  spot() { const { draft } = this; return [draft.between(0, draft.w - 1), draft.between(0, draft.h - 1)]; }
}

// A keg at k with a way in from e, which is next to it. ways: where else the ring is left open.
function ring(plan, k, e, other = null) {
  plan.put(k, 'K');
  plan.leave(e);
  for (const d of AROUND) { const at = add(k, d); if (!same(at, e) && !(other && same(at, other))) plan.wall(at); }
}

// The next vault along, worked by the keg at k. from: the way in to that one.
function extend(plan, k, from, [type, ...rest]) {
  const { draft } = plan;
  const out = draft.pick(WAYS.filter((d) => !same(d, from)));
  const plug = add(k, out);
  let to = out;
  let end = plug;
  if (type === 'pipe') {
    to = draft.pick(WAYS);
    end = plan.spot();
    plan.gadget('pipe', plug, way(back(out)));
    plan.gadget('pipe', end, way(to));
  } else plan.gadget(type, plug, way(out));
  const [e, k2] = [add(end, to), add(end, to, 2)];
  ring(plan, k2, e, rest.length ? extend(plan, k2, back(to), rest) : null);
  return plug;
}

function vault(draft, type, more, twist) {
  const plan = new Plan(draft);
  // Some other way than it should, if it is to be turned.
  const askew = (dir) => (twist ? (dir + draft.between(1, TURNS[type] - 1)) % TURNS[type] : dir);
  const k = plan.spot();
  const out = draft.pick(WAYS);
  const side = draft.pick([[out[1], out[0]], [-out[1] || 0, -out[0] || 0]]);
  const e = add(k, out);
  const plug = add(k, out, 2);
  const dir = way(back(out));
  const gob = ([x, y], end) => ({ type: 'gob', x, y, dir: null, ...(end && { end }) });
  if (!draft.in(...k) || !draft.in(...e)) return null;
  let step;
  if (type === 'catapult' || type === 'seesaw') {
    // Over the wall, into a vault at the very edge of the field.
    if (draft.in(...plug)) return null;
    const along = draft.random() < 0.5;
    const fly = along ? side : out;
    if (type === 'catapult') {
      const at = add(e, fly, -draft.between(along ? 4 : 3, 5));
      plan.gadget('catapult', at, askew(way(fly)));
      step = { ...gob(at, e), face: [...at, way(fly)] };
    } else {
      const far = add(e, fly, along ? -draft.between(2, 3) : -3);
      const near = add(far, fly, -1);
      plan.gadget('seesaw', near, way(fly));
      plan.leave(far);
      step = { ...gob(far, e), then: gob(near) };
      plan.garnish([add(near, [fly[1], fly[0]]), add(near, [-fly[1], -fly[0]]), add(near, fly, -1)], 2);
    }
  } else if (type === 'pipe') {
    const mouth = plan.spot();
    const face = draft.pick(WAYS);
    plan.gadget('pipe', mouth, way(face));
    plan.gadget('pipe', plug, dir);
    plan.leave(add(mouth, face));
    step = gob(mouth, e);
  } else if (type === 'bumper') {
    // Thrown at from `side`, it has to send the bomb in.
    const [dx, dy] = back(side);
    const dir = same([dy, dx], back(out)) ? 1 : 0;
    plan.gadget('bumper', plug, askew(dir));
    plan.leave(add(plug, side), add(plug, side, 2));
    step = { ...gob(plug, e), face: [...plug, dir] };
  } else if (type === 'cannon') {
    plan.gadget('cannon', plug, askew(dir));
    plan.leave(add(plug, out));
    step = { ...gob(plug, k), face: [...plug, dir] };
  } else {
    const at = add(k, out, 3);
    plan.gadget(type, plug, dir);
    plan.leave(at);
    plan.garnish([add(at, side), add(at, side, -1), add(at, out)], 2);
    step = gob(at);
  }
  ring(plan, k, e, more.length ? extend(plan, k, out, more) : null);
  return plan.draw() ? [step] : null;
}

// A cannon with a vault on either side, facing neither.
function turret(draft) {
  const plan = new Plan(draft);
  const c = plan.spot();
  const ahead = draft.pick(WAYS);
  const side = [ahead[1], ahead[0]];
  plan.gadget('cannon', c, way(draft.pick([side, back(side)])));
  plan.leave(add(c, side), add(c, side, -1));
  const steps = [ahead, back(ahead)].map((d) => {
    const k = add(c, d, 2);
    ring(plan, k, add(c, d));
    return { type: 'gob', x: c[0], y: c[1], dir: null, end: k, face: [...c, way(d)] };
  });
  return steps.every((s) => draft.in(...s.end)) && plan.draw() ? steps : null;
}

// One trail, and a keg or two or three along it.
function powder(draft, kegs) {
  const plan = new Plan(draft);
  const ahead = draft.pick(WAYS);
  const side = [ahead[1], ahead[0]];
  const at = plan.spot();
  const length = 2 + kegs * 3;
  plan.leave(at);
  for (let i = 1; i <= length; i++) plan.gadget('powder', add(at, ahead, i));
  let turn = draft.random() < 0.5 ? 1 : -1;
  for (let n = 0; n < kegs; n++, turn = -turn) {
    const k = add(add(at, ahead, 4 + n * 3), side, turn);
    if (!draft.in(...k)) return null;
    plan.put(k, 'K');
    const far = [[-1, 1], [0, 1], [1, 1], [1, 0], [-1, 0]].map(([i, j]) => add(add(k, ahead, i), side, j * turn)).filter((t) => draft.in(...t) && !plan.cells.has(key(...t)));
    if (far.length < 3) return null;
    for (const t of draft.some(far, 4)) plan.put(t, 'W');
  }
  return plan.draw() ? [{ type: 'gob', x: at[0], y: at[1], dir: null }] : null;
}

// A gong guards some crates. Ring it with a bomb that is wanted back where it was thrown
// from, and there is time to throw another while it hums.
function gong(draft) {
  const plan = new Plan(draft);
  const ahead = draft.pick(WAYS);
  const side = [ahead[1], ahead[0]];
  const at = plan.spot();
  const from = add(at, ahead, -draft.between(2, 3));
  plan.gadget('gong', add(at, ahead));
  plan.leave(at, from, add(at, ahead, -1));
  for (const t of [at, from]) for (const n of [1, -1]) plan.put(add(t, side, n), 'C');
  const gob = { type: 'gob', x: at[0], y: at[1], dir: null };
  return plan.draw() ? [{ ...gob, end: from, from, then: { ...gob } }] : null;
}

// type: the gadget. more: others for the kegs to set going, one after another. twist: it has
// to be turned, if it is one that can be.
export function contraption(draft, type, more = [], kegs = 2, twist = false) {
  if (type === TURRET) return turret(draft);
  return type === 'powder' ? powder(draft, kegs) : type === 'gong' ? gong(draft) : vault(draft, type, more, twist && !!TURNS[type]);
}
