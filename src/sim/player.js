// One player: a goblin and everything that belongs to it. The field, the enemies and
// the score are everyone's, and live in world.js.
import * as T from '../data/tuning.js';
import { GOBLINS, POWERS } from '../data/goblins.js';

export class Player {
  constructor({ seat = 0, name = '', goblin }) {
    this.seat = seat;
    this.name = name;
    this.who = goblin;
    this.knack = GOBLINS[goblin].knack;
    this.power = POWERS[this.knack.power] || null;     // an ability with a button
    this.charging = 0;       // turns until it can be used again
    this.blessed = false;    // the Bishop's gods are paying attention
    this.heartbroken = false;
    this.hearts = T.HEARTS;
    this.gold = 0;
    this.selected = 'gob';
    this.throws = T.THROWS;  // left this turn
    this.moves = T.MOVES;    // left this turn
    this.unlocked = [...T.THROWABLE];   // explosives usable this round
    this.bought = [];        // explosives for the next round
    this.offers = [];        // what the shop is selling
    this.ammo = {};          // throws ready now, for each unlocked explosive
    this.recharging = [];    // { type, turns } until each comes back
    this.drinks = {};        // turns left for each active drink
    this.trow = null;
    // Only when playing together:
    this.done = false;       // has moved, and waits for the others
    this.acted = false;      // has thrown or moved this turn
    this.down = false;       // knocked out until the fight is over
    this.gone = false;       // has left the game
    this.wins = 0;           // rounds of Vs.
    this.ready = false;      // for the next round
    this.place(0, 0);
  }

  place(x, y) {
    this.goblin = {
      x, y, fromX: x, fromY: y,
      mode: 'idle', t: 0, duration: 1, safe: false, face: [0, 1],
      held: false, chilled: false,          // by a trap, for this turn
      snared: false, frosted: false,        // for the next one
      dazed: false,                         // chilled by glitter, not by a trap
      sheep: 0,                             // turns left as one, courtesy of Grizzleghast
    };
  }
}

// What World hands on to whichever player is `me`.
export const OWN = ['who', 'knack', 'power', 'charging', 'blessed', 'heartbroken', 'hearts', 'gold', 'selected', 'throws', 'moves',
  'unlocked', 'bought', 'offers', 'ammo', 'recharging', 'drinks', 'trow', 'goblin'];
