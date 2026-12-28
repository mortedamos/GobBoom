// The bosses: how each of them fights, in Clear 'Em Out and Boss Rush. Eight are the other
// goblins, with the perks they have when you play them. The rest are monsters.
import { GOBLINS } from './goblins.js';

// health: hits it takes in each round. Every boss shares these; `tough` below bends them.
export const BOSS_HEALTH = (round, tough = 1) => Math.max(3, Math.round(Math.min(15, 4 + round * 1.5) * tough));
// Boss Rush: one at a time for seven fights, then two at a time, and so on. Nobody comes back
// until everyone has had a turn.
export const BOSS_LIFE = 0.85;                         // of all that, for every boss there is, however many at once
export const RUSH = {
  size: (fight) => 1 + [7, 11, 14, 16, 18, 20].filter((last) => fight > last).length,      // at once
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
// seek: where it goes when it is ready to attack: in line with you, or right beside you.
// wide: fills 2 x 2 tiles, and so needs ROOM. health: times what it would otherwise have.
// grab: takes explosives this close, then needs a rest of so many turns. See gobble() and hurl().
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

// ---- monsters ----
// size, stand, act, move, faces: how the picture is drawn. See LOOK in view/foes.js. feet: how far
// up each pose they are, where the art leaves space below them.
export const MONSTERS = {
  giltmaw: { size: 1.05, feet: [0.17, 0.165, 0.145, 0.16], stand: 0, act: 2, move: 1, faces: -1, tint: 0xffd23e },
  dragon: { size: 3.54, feet: [0.175, 0.11, 0.105, 0.145], stand: 0, act: 1, move: 2, faces: -1, tint: 0xff7a1e },
  mycomancer: { size: 1, stand: 0, act: 1, move: 3, tint: 0xc86bd8 },
  bombard: { size: 2.3, feet: [0.185, 0.18, 0.185, 0.18], stand: 0, act: 3, move: 1, faces: -1, tint: 0xffa040 },
  oak: { size: 1.88, stand: 0, act: 1, move: 3, tint: 0x8fbf4a },
  ogre: { size: 1.74, stand: 0, act: 1, move: 3, tint: 0x9db84e },
};
Object.assign(BOSSES, {
  giltmaw: { dodge: 0, near: 1, far: 3, pace: 2, tough: 1.1, seek: 'line', kit: { club: 3, lash: 3 }, trick: { does: 'pose', first: 6, every: 11 }, grab: { near: 2, rest: 4 } },
  dragon: { wide: true, health: 2.25, dodge: 0, near: 3, far: 5, pace: 2, tough: 1.1, seek: 'line', kit: { breath: 1 }, trick: { does: 'soar', first: 3, every: 5 } },
  mycomancer: { dodge: 0.35, near: 3, far: 5, pace: 3, tough: 0.9, kit: { gob: 1 }, trick: { does: 'sow', first: 1, every: 2 } },
  bombard: { dodge: 0, near: 3, far: 6, pace: 2, tough: 1.1, kit: { roll: 2, shell: 3 }, trick: null },
  oak: { dodge: 0, near: 1, far: 3, pace: 2, tough: 1.1, seek: 'beside', kit: { club: 2, roots: 3 }, trick: { does: 'grow', first: 2, every: 4 } },
  ogre: { dodge: 0, near: 1, far: 1, pace: 2, tough: 1.2, seek: 'beside', kit: { club: 3, boulder: 2 }, trick: null, grab: { near: 2, rest: 3 } },
});
// Monsters have no talents: they throw like plain Gobb.
export const knackOf = (who) => (GOBLINS[who] || GOBLINS.gobb).knack;

export const LASH = { range: 4, gold: 6 };             // Giltmaw's tongue, and what it licks out of your pocket
export const POSE = { turns: 5, decoys: 2 };           // how long Giltmaw plays at being a chest, among others
export const HOARD = 30;                               // gold that falls out of Giltmaw
// An arena with a wide boss in it loses this share of its obstacles, and then more until it could
// stand in at least this share of the places there are.
export const ROOM = { cleared: 0.6, places: 0.6 };
export const BREATH = { warning: 2, range: 6, wide: 3, burns: 0.35, turns: 2 };     // wide: from here on it covers three tiles across
export const PUFFCAPS = { most: 7, sow: 2 };
export const SHELLS = 3;                               // from the Bombard at a time
export const ROLL = 8;                                 // how far off it will run at you from
export const GROVE = { most: 6, grow: 2, sap: 3, reach: 1 };     // the Oak's own trees, turns near one for a heart, and how near
export const HURL = 6;                                 // how far the Ogre and Giltmaw throw
// What hurts them more: a bomb inside Giltmaw, being found out, a Bombard that has crashed, an Oak on fire.
export const WEAK = { belly: 3, posing: 2, crashed: 2, burning: 2 };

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
