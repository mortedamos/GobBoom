// Every number worth tuning lives here. The game counts in turns; the times in
// this first block, in seconds, are only how long the animations take.
export const STEP_TIME = 0.26;       // one hop
export const BUMP_TIME = 0.2;
export const FLIGHT_TIME = 0.32;     // how long a thrown explosive is in the air
export const CHAIN_DELAY = 0.24;     // pause before a blast sets off the next explosive
// Blasts in a chain go off one at a time, this far apart; long chains speed up.
export const chainGap = (link) => Math.max(0.09, 0.2 - link * 0.007);
export const SPREAD_DELAY = 0.025;   // extra pause per tile of distance
export const FLING_TIME = 0.6;
export const FALL_TIME = 0.4;        // a wizard's fireball dropping
export const CHARGE_STEP = 0.1;      // a charging knight, per tile
export const INPUT_BUFFER = 0.2;     // a key or click this early still counts

export const THROW_RANGE = 6;        // tiles, unless an explosive has its own range
export const THROWS = 1;             // a turn
export const MOVES = 1;              // a turn
export const FLING_TILES = 2;

// fuse: turns until it goes off, counting the turn it is thrown.
// recharge: turns until it can be thrown again; 2 means every other turn.
// burns: turns the fire lasts. dazzle: turns enemies are stunned for.
// The order here is the order of the hotbar.
export const EXPLOSIVES = {
  gob: {
    name: 'Gob Bomb', shape: 'cross', reach: 1, power: 1, range: 4,
    fuse: 2, recharge: 2, tint: 0xf07c1e,
    blurb: 'Small plus · 2 turns',
  },
  cross: {
    name: 'Cross Cracker', shape: 'cross', reach: 4, power: 1,
    fuse: 2, recharge: 3, tint: 0x3a9fd6,
    blurb: 'Long cross · 2 turns',
  },
  rocket: {
    name: 'Skewer Rocket', shape: 'line', reach: 6, power: 2,
    fuse: 0, recharge: 3, tint: 0xd8406e,
    blurb: 'Straight line · instant',
  },
  barrel: {
    name: 'Big Barrel', shape: 'area', reach: 1, power: 3, solid: true,
    fuse: null, recharge: 2, tint: 0x9d55d6,
    blurb: '3×3 · needs a spark',
  },
  fire: {
    name: 'Firepot', shape: 'area', reach: 1, power: 1, burns: 3,
    fuse: 1, recharge: 4, tint: 0xe8401c,
    blurb: '3×3 · burns 3 turns',
  },
  firework: {
    name: 'Firework', shape: 'area', reach: 2, power: 0, dazzle: 4,
    fuse: 1, recharge: 5, tint: 0x35c4b5,
    blurb: '5×5 · stuns enemies',
  },
  // Already on the map; never thrown.
  keg: {
    name: 'Powder Keg', shape: 'area', reach: 1, power: 3, solid: true,
    fuse: null, tint: 0xe04a22, native: true,
  },
};
export const THROWABLE = ['gob', 'cross', 'rocket', 'barrel', 'fire', 'firework'];

// regrow: turns until it grows back
export const OBSTACLES = {
  crate: { toughness: 1, points: 10, regrow: 10 },
  tree: { toughness: 2, points: 10, regrow: 12 },
  wall: { toughness: 3, points: 20, regrow: 15 },
};

export const TARGETS = {
  straw: { health: 1, points: 100, regrow: 3 },
  helmet: { health: 2, points: 150, regrow: 4 },
};
export const KEG_REGROW = 5;

// ---- the fight ----
export const HEARTS = 6;
export const FIGHT_SLOWDOWN = 2.5;   // things grow back this much slower than in practice
// The Gob Bomb is always there. The rest are unlocked for one round at a time.
export const FIRST_ROUND = ['barrel'];
export const PRICES = {
  cross: 20, rocket: 25, barrel: 20, fire: 25, firework: 20,
  gold: 40, boom: 50, stout: 40, mead: 35, cider: 45, punch: 45,
};
export const SHOP_SLOTS = { explosives: 3, drinks: 2 };

// ---- rounds ----
export const SURVIVAL = {
  turns: 20,
  start: (round) => Math.min(6, 1 + round),                      // waiting for you as the round begins
  gap: (round) => Math.max(1, Math.round(3.6 - round * 0.5)),   // turns between arrivals
  most: (round) => Math.min(MAX_ENEMIES, 2 + round),             // enemies on the field at once
};
export const wavesIn = (round) => (round <= 2 ? 2 : 3);    // Clear 'Em Out
export const QUICK = { perEnemy: 6, base: 4, gold: 2, most: 30 };   // turns allowed, and gold per turn saved
export const ROUND_END = 2.2;        // seconds to enjoy the last boom before the shop

// ---- drinks ----
export const DRINK_ROUNDS = 4;
export const DRINK_CHANCE = 1 / 7;
export const DRINK_DROUGHT = 6;      // after this many dry enemies the next one always drops
export const PARTY = 3;              // drinks at once for Beverage Goblin
export const DRINKS = {
  gold: { name: 'Liquid Gold', blurb: 'Double gold', tint: 0xe0a92e },
  boom: { name: 'Big Boom Brew', blurb: 'Blasts reach 1 tile further', tint: 0xd8452e },
  stout: { name: 'Fireproof Stout', blurb: 'Your own blasts can\u2019t hurt you', tint: 0xa98ad6 },
  mead: { name: 'Hearty Mead', blurb: '2 hearts now, 1 each round', tint: 0xe58a9a },
  cider: { name: 'Quickstep Cider', blurb: 'Move twice a turn', tint: 0x8fbf4a },
  punch: { name: 'Two-Fisted Punch', blurb: 'Throw twice a turn', tint: 0xd35fa8 },
};
// windup: turns of warning before the attack lands. rest: turns until it acts again.
export const ENEMIES = {
  knight: { health: 2, points: 100, gold: 10, windup: 1, cost: 2, range: 9 },
  dwarf: { health: 2, points: 120, gold: 12, windup: 2, rest: 2, cost: 1, range: 9 },
  wizard: { health: 1, points: 150, gold: 15, windup: 2, rest: 2, cost: 1 },
};
export const STAGGER = 2;            // turns lost by an enemy that survives a blast
export const CRASH = 3;              // turns lost by a knight that hits something solid
export const ARRIVE = 1;             // turns of warning before an enemy appears
export const MAX_ENEMIES = 10;       // on the field at once
export const COIN_TURNS = 15;
// Hand-made opening waves; later ones are drawn at random.
export const waveSize = (round) => Math.min(11, 2 + round);
export const WAVES = [
  ['dwarf', 'dwarf'],
  ['knight', 'knight'],
  ['wizard', 'dwarf', 'knight'],
  ['knight', 'knight', 'dwarf', 'dwarf'],
  ['wizard', 'wizard', 'knight', 'dwarf'],
];
