// The goblins as bosses: how each of them fights, in Clear 'Em Out and Boss Rush.
// The perks are the ones they have when you play them, turned on you.

// health: hits it takes in each round. Every boss shares these; `tough` below bends them.
export const BOSS_HEALTH = (round, tough = 1) => Math.max(3, Math.round(Math.min(15, 4 + round * 1.5) * tough));
// Boss Rush: all of the others one at a time, then all of them again two at a time, and so on.
export const RUSH = {
  most: 7,                                             // at once: everyone
  tough: (n) => [1, 0.65, 0.5, 0.45][n - 1] || 0.4,    // of a boss's usual health, with n of them there
  heal: 2,                                             // hearts back between fights
};
export const BOSS = {
  every: 3,            // Clear 'Em Out: a boss waits at the end of every third round
  shortFuse: 3,        // from this round (or Boss Rush fight) on, everything they throw goes off the very next turn
  hurry: 5,            // and from this one, the slower ones wait a turn less between throws
  daze: 2,             // the longest a boss can be dazzled, in turns
  sheep: 2,            // and the longest it stays a sheep
  swim: 2,             // hearts lost by falling in the water instead of drowning
  dodgeMost: 0.85,
};

// dodge: chance to step out of a blast it can see coming.
// near, far: how close it likes to be. pace: turns from one throw to the next.
// smaller: tiles off the reach of what it throws, so that you can step clear.
// kit: what it attacks with, and how often. trick: what makes it itself, every so many turns.
export const BOSSES = {
  mumbleypeg: { dodge: 0.4, near: 1, far: 2, pace: 2, kit: { rocket: 3, gob: 2 }, trick: { does: 'pilfer', first: 1, every: 2 } },
  stabscotch: { dodge: 0.45, near: 3, far: 5, pace: 3, tough: 0.8, kit: { smite: 3, gob: 2 }, trick: { does: 'communion', first: 5, every: 6 } },
  laurel: { dodge: 0.5, near: 3, far: 5, pace: 2, tough: 0.9, kit: { gob: 3, firework: 1 }, trick: { does: 'flit', first: 1, every: 4 }, smaller: { firework: 1 } },
  pilcrow: { dodge: 0.6, near: 4, far: 6, pace: 2, kit: { gob: 3, barrel: 2, cross: 1 }, trick: { does: 'snare', first: 2, every: 3 } },
  plumbbob: { dodge: 0.15, near: 2, far: 4, pace: 3, tough: 0.6, kit: { fire: 1, gob: 3 }, trick: { does: 'experiment', first: 4, every: 8 } },
  spooncroft: { dodge: 0.4, near: 3, far: 5, pace: 3, kit: { gob: 3, cross: 2 }, trick: { does: 'ballad', first: 5, every: 10 } },
  rahrah: { dodge: 0.65, near: 2, far: 4, pace: 3, tough: 0.9, kit: { gob: 3, cross: 1 }, trick: { does: 'guzzle', first: 1, every: 4 } },
  grizzleghast: { dodge: 0.45, near: 3, far: 5, pace: 2, kit: { gob: 2, cross: 1 }, trick: { does: 'hex', first: 2, every: 6 } },
};

// The first turn of the spell is the one it lands in.
export const HEX = { turns: 3, backfire: 1 / 6, clucks: 2, range: 6 };   // Grizzleghast's sheep spell, on you or on himself
export const SMITE = { bolts: 6, spread: 3 };          // tiles the Bishop's gods strike at once
export const MIRACLE = 2;                              // hearts they give him back, once
export const SHRUG = 1 / 3;                            // chance that a blast does nothing to Plumbbob
export const FRENZY = 4;                               // turns Spooncroft throws without a pause
export const BREW = { most: 4, turns: 12, kinds: ['punch', 'boom', 'mead', 'cider'] };     // Rahrah's
export const REACH = 2;                                // tiles her hands stretch
export const FILCH = (round) => 5 + round * 3;         // gold the Captain takes at a time; it all comes back double
export const COMMUNIONS = 3;                           // drinks the Bishop has with him
export const BARRELS = 3;                              // of Pilcrow's, lying about at once
export const HERDING = 2;                              // how much likelier Pilcrow is to nudge a bomb than throw one clear
