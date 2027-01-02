// The goblins you can play as: what each can do. Their names and
// everything they say are in goblins.txt.
import { DRINK_CHANCE, DRINK_TURNS, GOLD_CHANCE, MAX_DRINKS } from './tuning.js';

// What a goblin with no talents at all can do. Each one below changes a few of these.
const PLAIN = {
  drinks: MAX_DRINKS,           // at once
  drinkTurns: DRINK_TURNS,
  drinkChance: DRINK_CHANCE,
  drinkHeals: 0,                // hearts from any drink
  goldChance: GOLD_CHANCE,
  plunder: 0,                   // enemies beaten this close, in tiles, drop double gold
  glitter: 0,                   // chance that its bombs daze an enemy in the blast or beside it
  dazeTurns: 2,
  dazzle: 0,                    // extra turns from Fireworks
  embers: 0,                    // chance that its bombs leave a turn of fire
  burns: 0,                     // extra turns from Firepots
  shrug: 0,                     // chance to ignore a chain of its own that catches it
  miracle: 0,                   // hearts given back on losing the last one, once a round, with every bomb and a drink
  ballad: 0,                    // a chain this long takes a turn off every wait
  heartbreak: false,            // the next chain after being hurt starts one step up
  gobRange: 0,                  // extra tiles for Gob Bombs
  throwRange: 0,                // and for everything else, Skewer Rockets included
  tracker: 0,                   // enemies beaten by bombs it nudged: extra chance of a drink, and share of extra gold
  spells: null,                 // to cast with a button of their own, one at a time: see POWERS
};

// Spells. Which one comes next is a surprise: it is drawn when the wait is over, and kept until it is cast.
export const SPELL_WAIT = 8;    // turns between casting one and getting the next
export const POWERS = {
  sheep: { name: 'Polymorph', blurb: 'Enemy to sheep \u00b7 4 tiles', ask: 'Pick an enemy to turn into a sheep', none: 'No enemy close enough to polymorph', tint: 0x6fd6c8, range: 4, turns: 4, backfire: 1 / 8 },
  fireball: { name: 'Fireball', blurb: '3\u00d73 \u00b7 2 turns', ask: 'Pick where the fireball will land', none: 'Nowhere to aim', tint: 0xff7a1e, range: 5 },
  teleport: { name: 'Teleport', blurb: 'Up to 6 tiles', ask: 'Pick a tile to teleport to', none: 'Nowhere to teleport to', tint: 0xb07cf0, range: 6 },
};
// An enemy wizard can spend its turn undoing a polymorph this close to it.
export const COUNTERSPELL = { chance: 0.5, range: 6 };

// size: how much bigger than usual the picture is drawn, to make up for tall hats.
// hands: where the throwing hand is when standing, throwing and running, as fractions of the picture.
// pose: the picture on the choosing screen: 0 standing (unless said), 1 throwing, 2 running, 3 cheering.
// cheer: the picture for celebrating. The Bishop lost his hat in the fourth one.
export const GOBLINS = {
  mumbleypeg: {
    tint: 0xf0b23c, size: 1.1, pose: 1,
    hands: [[0.16, 0.59], [0.23, 0.1], [0.88, 0.44]], cheer: 3,
    knack: { plunder: 2, goldChance: GOLD_CHANCE + 0.2 },
  },
  stabscotch: {
    tint: 0xb58cf0, size: 1.18,
    hands: [[0.16, 0.64], [0.26, 0.19], [0.84, 0.53]], cheer: 1,
    knack: { drinkHeals: 1, miracle: 3 },
  },
  laurel: {
    tint: 0xff8fd8, size: 1.05, pose: 3,
    hands: [[0.3, 0.68], [0.22, 0.56], [0.81, 0.53]], cheer: 3,
    // She mostly hovers. Where her wings join her back in each picture, as fractions. The last is in tears.
    wings: [[0.52, 0.5], [0.5, 0.5], [0.46, 0.5], [0.52, 0.48], [0.4, 0.58]],
    // And asleep (they are in the picture), laughing, blown up and drinking.
    posed: [null, [0.5, 0.55], [0.46, 0.56], [0.52, 0.52]],
    knack: { glitter: 0.25, dazzle: 1 },
  },
  pilcrow: {
    tint: 0x58b368, size: 1.05, pose: 2,
    hands: [[0.16, 0.6], [0.2, 0.15], [0.89, 0.47]], cheer: 3,
    knack: { gobRange: 1, throwRange: 1, tracker: 0.1 },
  },
  plumbbob: {
    tint: 0xff7a1e, size: 1.08, pose: 3,
    hands: [[0.2, 0.65], [0.19, 0.27], [0.85, 0.47]], cheer: 3,
    knack: { embers: 0.25, burns: 1, shrug: 0.5 },
  },
  spooncroft: {
    tint: 0x9fb4ff, size: 1.02,
    hands: [[0.19, 0.6], [0.24, 0.13], [0.85, 0.47]], cheer: 3,
    knack: { ballad: 4, heartbreak: true },
  },
  rahrah: {
    jitters: true, tint: 0xff6a3c, size: 1.05, pose: 2,
    hands: [[0.27, 0.69], [0.24, 0.18], [0.8, 0.51]], cheer: 3,
    knack: { drinks: 4, drinkTurns: 20, drinkChance: DRINK_CHANCE + 0.1 },
  },
  grizzleghast: {
    tint: 0x6fd6c8, size: 1.18, pose: 1,
    hands: [[0.16, 0.59], [0.18, 0.24], [0.79, 0.45]], cheer: 3,
    knack: { spells: ['sheep', 'fireball', 'teleport'] },
  },
  // Puzzles only. Nothing special, and proud of it.
  gobb: {
    tint: 0xa8e05a, size: 1, hidden: true,
    knack: {},
  },
};
for (const [id, g] of Object.entries(GOBLINS)) Object.assign(g, { id, knack: { ...PLAIN, ...g.knack } });
export const PLAYABLE = Object.keys(GOBLINS).filter((id) => !GOBLINS[id].hidden);
