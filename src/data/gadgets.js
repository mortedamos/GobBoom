// Contraptions: things in an arena that bounce, fling, fire, roll or knock down. None of them
// can be used up, and what each does never comes down to luck, so a shot can be planned.
// shout: what is called out when one is part of a Trick Shot.
export const GADGETS = {
  seesaw: { name: 'Seesaw', shout: 'Seesaw!', tint: 0xe0703a, blurb: 'Land a bomb on one end and whatever is on the other end flies' },
  bumper: { name: 'Bumper', shout: 'Bumper!', tint: 0xd8406e, blurb: 'Bombs bounce off it at a right angle. Blasts turn it' },
  catapult: { name: 'Catapult', shout: 'Catapult!', tint: 0x9a6d40, blurb: 'Flings whatever is in it at the end of the turn. Blasts turn it' },
  cannon: { name: 'Cannon', shout: 'Cannon!', tint: 0x4f5364, blurb: 'Throw a bomb in and it fires this turn, going off where it hits. Blasts turn it' },
  pillar: { name: 'Pillar', shout: 'Timber!', tint: 0xb3afc4, blurb: 'A blast topples it away, crushing two tiles' },
  boulder: { name: 'Boulder', shout: 'Boulder!', tint: 0x8a8794, blurb: 'A blast sends it rolling until it hits something' },
  powder: { name: 'Powder trail', shout: 'Slow burn!', tint: 0x4a4452, blurb: 'Burns one tile a turn and sets off any bomb beside it' },
  pipe: { name: 'Pipe', shout: 'Pipe!', tint: 0x4fae62, blurb: 'Bombs and blasts go in one end and out of the other' },
  gong: { name: 'Gong', shout: 'Gong!', tint: 0xe0a63e, blurb: 'Sends a bomb landing beside it back to whoever threw it' },
};
// Ways a gadget can face: its `dir` is a number from 0 to 3, each a quarter turn on from the last.
export const WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export const SOLID = ['bumper', 'cannon', 'pillar', 'boulder', 'pipe', 'gong'];       // nobody walks through these

export const TURNS = { bumper: 2, cannon: 4, catapult: 4 };        // ways each can face, by blast or by hand

export const PER = 45;               // tiles of floor for each gadget in an arena
export const LAUNCH = { seesaw: 3, catapult: 5, time: 0.6 };      // tiles, and seconds in the air
export const ROLL = 2;               // tiles a bomb goes on, off a bumper or out of a pipe
export const SHELL = { range: 12, time: 0.045 };       // a cannon's shot, and its seconds a tile
export const PILLAR = { tiles: 2, power: 2, time: 0.42, regrow: 12 };
export const BOULDER = { range: 14, power: 2, time: 0.1, regrow: 12 };
export const JET = { tiles: 3, power: 1, time: 0.16 };
export const GONG_REST = 4;          // turns until it can be rung again
export const POWDER_REST = 12;       // turns until a burnt trail is laid again

// What turns up where.
export const FOUND = {
  meadow: ['seesaw', 'boulder', 'powder', 'bumper', 'catapult'],
  winter: ['boulder', 'seesaw', 'bumper', 'catapult', 'cannon'],
  graveyard: ['pillar', 'boulder', 'powder', 'gong'],
  jungle: ['pillar', 'boulder', 'gong', 'seesaw', 'catapult'],
  castle: ['catapult', 'cannon', 'pillar', 'powder', 'gong'],
  tavern: ['seesaw', 'bumper', 'powder', 'gong', 'cannon'],
  ship: ['cannon', 'seesaw', 'catapult', 'powder', 'pipe'],
  dungeon: ['pillar', 'boulder', 'pipe', 'powder', 'catapult'],
  factory: ['bumper', 'pipe', 'cannon', 'catapult', 'powder'],
  tabletop: ['seesaw', 'bumper', 'catapult', 'boulder', 'cannon'],
};
