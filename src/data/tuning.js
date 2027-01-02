// Every number worth tuning lives here. The game counts in turns; the times in
// this first block, in seconds, are only how long the animations take.
export const STEP_TIME = 0.26;       // one hop
export const BUMP_TIME = 0.2;
export const FLIGHT_TIME = 0.32;     // how long a thrown explosive is in the air
export const CHAIN_DELAY = 0.42;     // pause before a blast sets off the next explosive
// Blasts in a chain go off one at a time, this far apart; long chains speed up.
export const chainGap = (link) => Math.max(0.2, 0.4 - link * 0.01);
export const SPREAD_DELAY = 0.025;   // extra pause per tile of distance
export const FLING_TIME = 0.6;
export const SHOT_TIME = 0.6;        // a boulder or a cannon shell in the air
export const FALL_TIME = 0.4;        // a wizard's fireball dropping
export const CHARGE_STEP = 0.1;      // a charging knight, per tile
export const INPUT_BUFFER = 0.2;     // a key or click this early still counts

export const THROW_RANGE = 4;        // tiles, unless an explosive has its own range
export const THROWS = 1;             // a turn
export const MOVES = 1;              // a turn
export const FLING_TILES = 2;

// fuse: turns until it goes off, counting the turn it is thrown.
// recharge: turns until it can be thrown again; 2 means every other turn.
// burns: turns the fire lasts. dazzle: turns enemies are stunned for.
// The order here is the order of the hotbar.
export const EXPLOSIVES = {
  gob: {
    name: 'Gob Bomb', shape: 'cross', reach: 1, power: 1, range: 3,
    fuse: 2, recharge: 2, tint: 0xf07c1e,
    blurb: 'Small plus · 2 turns',
  },
  cross: {
    name: 'Cross Cracker', shape: 'cross', reach: 4, power: 1,
    fuse: 2, recharge: 4, tint: 0x3a9fd6,
    blurb: 'Long cross · 2 turns',
  },
  rocket: {
    name: 'Skewer Rocket', shape: 'line', reach: 6, power: 2,
    fuse: 1, recharge: 4, tint: 0xd8406e,
    blurb: 'Straight line · 1 turn',
  },
  barrel: {
    name: 'Big Barrel', shape: 'area', reach: 1, power: 3, solid: true,
    fuse: null, recharge: 3, tint: 0x9d55d6,
    blurb: '3×3 · needs a spark',
  },
  fire: {
    name: 'Firepot', shape: 'area', reach: 1, power: 1, burns: 3,
    fuse: 1, recharge: 5, tint: 0xe8401c,
    blurb: '3×3 · burns 3 turns',
  },
  firework: {
    name: 'Firework', shape: 'area', reach: 2, power: 0, dazzle: 4,
    fuse: 1, recharge: 6, tint: 0x35c4b5,
    blurb: '5×5 · stuns enemies',
  },
  chicken: {
    name: 'Chicken Bomb', shape: 'area', reach: 1, power: 2, runs: 2, chase: 0.66,
    fuse: 4, recharge: 5, tint: 0xf2c53d,
    blurb: '3×3 · chases enemies, 4 turns',
  },
  // Already on the map; never thrown.
  keg: {
    name: 'Powder Keg', shape: 'area', reach: 1, power: 3, solid: true,
    fuse: null, tint: 0xe04a22, native: true,
  },
};
// Grizzleghast's spell: it hangs in the sky for a while, then drops, like an enemy wizard's.
// kindles: the chance that each tile it hits burns, for this many turns.
Object.assign(EXPLOSIVES, {
  fireball: { name: 'Fireball', shape: 'area', reach: 1, power: 1, fuse: 2, tint: 0xff7a1e, spell: true, kindles: { chance: 0.4, turns: 2 } },
});
// Only bosses use these: the Bombard's shells and the Ogre's boulders, and the Mycomancer's mushrooms.
Object.assign(EXPLOSIVES, {
  shell: { name: 'Shell', shape: 'cross', reach: 1, power: 1, fuse: null, tint: 0xffa040 },
  shroom: { name: 'Puffcap', shape: 'cross', reach: 1, power: 1, fuse: 3, tint: 0xc86bd8 },
});
export const THROWABLE = ['gob', 'cross', 'rocket', 'barrel', 'fire', 'firework', 'chicken'];

// regrow: turns until it grows back
export const OBSTACLES = {
  crate: { toughness: 1, points: 10, regrow: 10 },
  tree: { toughness: 2, points: 10, regrow: 12 },
  wall: { toughness: 3, points: 20, regrow: 15 },
  spikes: { toughness: 1, points: 5 },              // left by ice elementals; never regrow
  die: { toughness: Infinity, points: 0 },          // on the tabletop: a blast throws it instead
};

// ---- things only one terrain has ----
export const BELTS = { tiles: 2, time: 0.55 };       // the factory's belts carry bombs this far at the end of each turn
// The tabletop's dice. far: how many tiles one can be thrown. A 20 on the d20 is a critical hit: a heart and
// some gold for every goblin, and every enemy stunned. A 1 brings another enemy.
export const DICE = { far: 3, time: 1.25, gold: 25, daze: 2 };
export const DUNGEON = { traps: [2, 4], hoard: 0.7 };  // how many traps lie waiting, and the chance of a chest in plain sight

export const SPIKE_TURNS = 14;       // before ice spikes melt away

// ---- sheds and outhouses ----
export const HUT_CHANCE = 0.6;       // of a round having any at all
export const HUT_COUNTS = [1, 1, 1, 2, 2, 3];
export const HUT_SIZES = [[1, 1], [1, 1], [2, 1], [2, 1], [2, 2], [3, 2]];     // turned at random
export const HUT_POINTS = 25;        // for each tile it stands on
export const HUT_REGROW = 14;        // turns until one is rebuilt, always in practice
export const HUT_REBUILT = 0.05;     // chance that a destroyed one ever is, in a real round
// Toughness and the chance of a treasure chest, by the number of tiles.
export const HUTS = {
  1: { toughness: 1, chest: 0.35 },
  2: { toughness: 2, chest: 0.45 },
  4: { toughness: 3, chest: 0.6 },
  6: { toughness: 3, chest: 0.75 },
};
// What is in a chest, and how often. A drawn prize that would be no use, such
// as hearts at full health, becomes gold.
export const CHEST = { gold: 36, drink: 20, unlock: 16, hearts: 15, trap: 7, keg: 6 };
export const CHEST_ITEMS = (tiles) => (tiles > 2 ? 3 : 2);      // different good things in one chest, at most
export const CHEST_GOLD = (tiles, luck) => Math.round(12 + tiles * 4 + luck * 12);
export const CHEST_HEARTS = 2;

// ---- terrain ----
export const TERRAINS = ['meadow', 'castle', 'winter', 'graveyard', 'jungle', 'tavern', 'ship', 'dungeon', 'factory', 'tabletop'];     // one at random each round
export const RIVER_CHANCE = 0.5;     // never in a castle, a tavern or a ship
export const BRIDGE_TOUGHNESS = 8;   // blast power one chain must land on it: three barrels, say
export const BRIDGE_REBUILD = 14;    // turns
export const ICE_TURNS = 4;          // turns a hole in the ice stays open

// ---- puzzles ----
export const PUZZLE = {
  // Which bombs a puzzle can use, from which puzzle on.
  kinds: [{ id: 'gob', from: 1 }, { id: 'cross', from: 3 }, { id: 'rocket', from: 6 }, { id: 'barrel', from: 10 }, { id: 'fire', from: 15 }],
  // Gadgets: one new one at a time, in the puzzles that bring in no new bomb. After that each
  // puzzle has as many as plot() says, each with so many others chained on to it.
  gadgets: [{ id: 'boulder', from: 2 }, { id: 'pillar', from: 4 }, { id: 'cannon', from: 5 }, { id: 'pipe', from: 7 }, { id: 'bumper', from: 8 }, { id: 'catapult', from: 9 }, { id: 'powder', from: 11 }, { id: 'seesaw', from: 12 }, { id: 'gong', from: 14 }],
  plot: (level, random) => (level < 16 ? [] : level < 24 ? (random() < 0.75 ? [0] : []) : level < 32 ? (random() < 0.5 ? [1] : [0, 0]) : level < 44 ? (random() < 0.5 ? [1, 0] : [2]) : (random() < 0.5 ? [1, 1] : [2, 0])),
  // How many gadgets, at least, start out facing the wrong way and have to be turned. The rest
  // that can be are askew as well. turret: a cannon between two vaults, from this puzzle on.
  twist: 18, turret: 21,
  twists: (level) => (level < 18 ? 0 : level < 36 ? 1 : 2),
  kegs: 13,                                                      // powder kegs lying about, from this one on
  bombs: (level) => (level < 3 ? 2 : Math.min(8, 3 + Math.floor((level - 3) / 8))),
  grow: (level) => Math.min(3, Math.floor(level / 10)),      // how much bigger the field gets
  // Bombs beyond what the answer needs: most generous while the kinds are new.
  spare: (level) => (level < 10 ? 3 : level < 30 ? 4 : 3),
  drop: (level) => (level < 30 ? 0.25 : 0.15),                   // chance that an obstacle hides another one
  drops: (level) => (level < 30 ? 4 : 3),                         // and the most in one puzzle
  scenery: 3,                                                    // puzzles before the terrain changes
};

// Vs. Puzzle. levels: which puzzle each room is as hard as. every: things destroyed for each
// set of them sent to a rival.
export const DUEL = { rooms: 5, levels: [2, 4, 7, 11, 16], every: 4 };

export const TARGETS = {
  straw: { health: 1, points: 100, regrow: 3 },
  helmet: { health: 2, points: 150, regrow: 4 },
};
export const KEG_REGROW = 5;

// Seconds in each step of an online game: the same for everyone.
export const TICK = 1 / 120;

// ---- the fight ----
export const HEARTS = 5;
export const REVIVED = 2;            // hearts, for a teammate who was knocked out
export const EXTRA = { enemies: 0.5, health: 0.6 };     // more of each for every goblin after the first
// Vs.: every goblin for itself.
// Playing together nobody waits for anybody: everyone gets one turn every so many seconds,
// taken or not. open: at least this long to act once everything has settled,
// which is what sets the pace while things are blowing up. carry: how much of a slow connection's
// delay is made up for on the next beat. If whoever keeps
// time has gone quiet, the next player steps in after `slack` more. ask: to answer a question.
// soonest: seconds between beats, or one is ignored. Nobody's own clock is that far ahead.
export const BEAT = { every: 0.5, open: 0.3, carry: 0.2, slack: 0.3, early: 0.8, ask: 15, soonest: 0.3 };
// Turns are short then, so everything with a fuse, and every warning of an attack, gets this many more.
export const ONLINE = { fuse: 2, warning: 2 };
export const VERSUS = {
  wins: 2,                             // rounds, to win the match: best of three
  gold: 40, consolation: 15,           // after each round, and extra for whoever didn't win it
  plunder: 15,                         // extra for a goblin with a nose for gold, with nobody here to rob
  shop: 30,                            // seconds to finish shopping, once a rival is ready
  useless: ['gold', 'trow'],           // drinks, as nobody drops any coins
  // Turns before a drink parachutes in, here: the first, and from each landing to the next. See DROPS.
  drops: { first: 4, every: [6, 9], most: 2 },
};
export const FIGHT_SLOWDOWN = 2.5;   // things grow back this much slower than in practice
// The Gob Bomb is always there. The rest are unlocked for one round at a time.
export const FIRST_ROUND = ['barrel'];
export const PRICES = {
  cross: 20, rocket: 25, barrel: 20, fire: 25, firework: 20, chicken: 20,
  gold: 40, boom: 50, stout: 40, mead: 35, cider: 45, punch: 45, trow: 35,
};
// The shopkeeper can hear a full purse. Prices rise with what a round pays, so there is
// usually enough for some of the shop but not all of it.
const RISE = { clear: [1, 1.5, 2.5, 3.6, 4.2, 4.7, 5],
  rush: [1, 1, 1, 1, 1, 1, 1, 1.6, 1.6, 1.6, 1.6, 2.2] };
export const risen = (gold, mode, round) => {
  const rise = RISE[mode] || [1];
  return Math.round((gold * rise[Math.max(0, Math.min(round, rise.length) - 1)]) / 5) * 5;
};
export const priceOf = (id, mode, round) => risen(PRICES[id], mode, round);
export const SHOP_SLOTS = { explosives: 3, drinks: 2 };

// ---- rounds ----
export const wavesIn = (round) => (round <= 2 ? 2 : 3);    // Clear 'Em Out
export const QUICK = { perEnemy: 6, base: 4, gold: 2, most: 30 };   // turns allowed, and gold per turn saved
export const AREA_END = 1.3;         // the same, between waves
// Leaving through the gate, in seconds.
export const EXIT = { step: 0.11, longest: 1.3, wind: 0.2, fizz: 0.45, laugh: 1.25, admire: 0.35, laughs: 0.5, beyond: 3, table: 8, enter: 0.75, hurry: 3 };
export const ROUND_END = 2.2;        // seconds to enjoy the last boom before the shop

// ---- drinks ----
export const DRINK_TURNS = 15;
export const MEAD_EVERY = 5;         // turns between Hearty Mead's hearts
export const MAX_DRINKS = 3;         // at once; another takes the place of the oldest, if the player agrees
export const DRINK_CHANCE = 1 / 4;
// Drinks parachuted in, wherever there is a fight. every: at least and at most so many turns
// from one coming into sight to the next, less one for each object destroyed and each heart
// lost. warning: turns it takes to come down. most: lying about before no more come.
export const DROPS = { every: [30, 60], warning: 2, most: 3 };
export const MERRY = 1.2;           // drinks turn up this much more often in the tavern
export const DRINK_DROUGHT = 3;      // after this many dry enemies the next one always drops
export const PARTY = 3;              // drinks at once for Beverage Goblin
export const DRINKS = {
  gold: { name: 'Liquid Gold', blurb: 'Double gold', tint: 0xe0a92e },
  boom: { name: 'Big Boom Brew', blurb: 'Blasts reach 1 tile further', tint: 0xd8452e },
  stout: { name: 'Fireproof Stout', blurb: 'Your own blasts can\u2019t hurt you', tint: 0xa98ad6 },
  mead: { name: 'Hearty Mead', blurb: `2 hearts now, 1 every ${MEAD_EVERY} turns`, tint: 0xe58a9a },
  cider: { name: 'Quickstep Cider', blurb: 'Move twice a turn', tint: 0x8fbf4a },
  punch: { name: 'Two-Fisted Punch', blurb: 'Throw twice a turn', tint: 0xd35fa8 },
  trow: { name: 'Trow Tonic', blurb: 'A trow fetches gold in 3 tiles', tint: 0x9a86c8 },
};
export const TROW_REACH = 3;         // tiles from the goblin
export const TROW_SPEED = 7;         // tiles a second
// rank: how dangerous, 1 to 5. Tougher ones become more common in later rounds.
// windup: turns of warning before the attack lands. rest: turns until it acts again.
export const ENEMIES = {
  knight: { rank: 2, health: 2, points: 100, gold: 10, windup: 1, cost: 2, range: 9 },
  dwarf: { rank: 1, health: 2, points: 120, gold: 12, windup: 2, rest: 2, cost: 1, range: 9 },
  wizard: { rank: 3, health: 1, points: 150, gold: 15, windup: 2, rest: 2, cost: 1 },
  archer: { rank: 1, health: 1, points: 110, gold: 11, windup: 1, rest: 2, cost: 1, range: 5, arrows: 1 },
  longbow: { rank: 3, health: 2, points: 170, gold: 17, windup: 1, rest: 2, cost: 1, range: 6, arrows: 3 },
  trouble: { rank: 2, health: 1, points: 130, gold: 13, rest: 3, range: 5 },
  ice: { rank: 4, health: 2, points: 160, gold: 16, windup: 1, rest: 3, cost: 1, range: 5 },
  flame: { rank: 4, health: 2, points: 160, gold: 16, windup: 1, rest: 3, cost: 1, range: 5 },
  // steadfast: only a blast this strong staggers it.
  titan: { name: 'Runeforged Titan', rank: 5, health: 8, points: 600, gold: 50, windup: 1, rest: 1, cost: 3, steadfast: 3 },
  // One of the other goblins, at the end of every third round. Its health and ways are in bosses.js.
  boss: { rank: 5, health: 5, points: 500, gold: 25, windup: 1, cost: 1, steadfast: 3 },
};
// How common each enemy is to begin with, and the first round it turns up in.
export const MIX = {
  dwarf: { weight: 24, from: 1 }, knight: { weight: 24, from: 1 }, archer: { weight: 18, from: 1 },
  wizard: { weight: 17, from: 2 }, trouble: { weight: 14, from: 2 }, longbow: { weight: 14, from: 4 },
  ice: { weight: 14, from: 3 }, flame: { weight: 14, from: 3 }, titan: { weight: 10, from: 4 },
};
// Every round tilts the odds toward higher ranks: by round 9 the easiest are about
// a quarter as common as they started, and titans nearly four times.
export const TILT = 0.12;
export const oddsOf = (type, round) => MIX[type].weight * 2 ** ((ENEMIES[type].rank - 3) * Math.min(round - 1, 8) * TILT);
export const mostTitans = (round) => (round < 8 ? 1 : 2);     // on the field at once
// Troublemakers' traps. Each costs a heart, and some do more.
export const TRAPS = {
  jaws: { name: 'Snap!' },
  fire: { name: 'Fire trap!', burns: 3 },
  ice: { name: 'Frozen hands!', chills: true },       // no throwing next turn
  snare: { name: 'Snared!', holds: true },            // no moving next turn
};
export const MAX_TRAPS = 7;
// Troublemakers beside an explosive: how often they kick it at you, how many tiles it rolls, seconds a tile.
export const KICK = { chance: 0.5, range: 4, time: 0.13 };
// A bomb thrown at another knocks it one tile on, in this many seconds.
export const NUDGE_TIME = 0.26;      // for one tile
export const WALK_TIME = 0.24;       // a bomb with legs, for one tile
export const NUDGE_TILES = 2;        // how far a bomb is knocked, given the room
export const TRAP_POINTS = 20;
export const STAGGER = 2;            // turns lost by an enemy that survives a blast
export const CRASH = 3;              // turns lost by a knight that hits something solid
export const ARRIVE = 1;             // turns of warning before an enemy appears
export const MAX_ENEMIES = 10;       // on the field at once
export const COIN_TURNS = 15;
export const GOLD_CHANCE = 0.6;      // of a beaten enemy dropping any; titans always do
export const GOLD_DROUGHT = 2;       // after this many without, the next one always does
// Hand-made opening waves; later ones are drawn at random.
export const waveSize = (round) => Math.min(11, 2 + round);
export const WAVES = [
  ['dwarf', 'archer'],
  ['knight', 'knight'],
  ['wizard', 'archer', 'knight'],
  ['trouble', 'knight', 'dwarf', 'archer'],
  ['ice', 'flame', 'trouble', 'knight', 'dwarf'],
];
