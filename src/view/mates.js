// The other players: their goblins, whatever those carry about, and a name over each.
import { GOBLINS } from '../data/goblins.js';
import { HEARTS } from '../data/tuning.js';

// One for each seat, so that everyone sees the same player in the same colour.
export const SEATS = [0xffa84f, 0x5fb8ff, 0xff7fc0, 0xb7f04a];
// The colour a player's goblin is tinted, or null if nobody else picked the same one.
export const hueOf = (whos, who, seat) => (whos.filter((w) => w === who).length > 1 ? SEATS[seat] : null);
const EDGE = 12;             // pixels a name keeps from the side of the screen

export class Mates {
  // make(): a { goblin, flair, trow } to show one with.
  constructor(stage, make) {
    Object.assign(this, { stage, make, pool: [], list: [], away: new Set() });
    this.names = document.querySelector('#names');
  }

  hue(world, player) { return world.coop ? hueOf(world.players.map((p) => p.who), player.who, player.seat) : null; }

  // Everyone but the player here. Alone, that is nobody.
  set(world) {
    for (const m of this.list) this.show(m, false);
    this.away.clear();
    this.list = (world.coop ? world.players.filter((p) => p !== world.local) : []).map((player, i) => {
      if (!this.pool[i]) {
        const tag = document.createElement('div');
        tag.append(document.createElement('b'), document.createElement('small'));
        this.names.append(tag);
        this.pool[i] = { ...this.make(), tag };
      }
      const m = this.pool[i];
      m.player = player;
      m.goblin.tint = SEATS[player.seat];
      m.goblin.become(GOBLINS[player.who], this.hue(world, player));
      m.goblin.deadT = null;
      m.tag.style.setProperty('--tint', `#${SEATS[player.seat].toString(16)}`);
      m.wins = null;
      this.show(m, true);
      return m;
    });
  }
  show({ goblin, flair, trow, tag }, on) {
    for (const o of [goblin.root, goblin.shadow, goblin.ring]) o.visible = on;
    flair.hide();
    trow.root.visible = false;
    tag.hidden = !on;
  }
  of(seat) { return this.list.find((m) => m.player.seat === seat); }

  update(dt, world, time, calm) {
    for (const m of [...this.list]) {
      const { player, goblin, flair, trow, tag } = m;
      if (player.gone) { this.show(m, false); this.list.splice(this.list.indexOf(m), 1); continue; }
      world.as(player, () => {
        goblin.calm = calm;
        goblin.update(dt, world, time);
        flair.update(dt, world, time);
        trow.sync(world, dt, time);
      });
      const wins = player.wins ? ` ${'★'.repeat(player.wins)}` : '';
      const words = player.down ? 'Knocked out' : this.away.has(player.seat) ? 'Away' : `${'♥'.repeat(player.hearts)}${'♡'.repeat(Math.max(0, HEARTS - player.hearts))}${player.done ? ' ✓' : ''}`;
      if (m.wins !== wins) { m.wins = wins; tag.firstChild.textContent = player.name + wins; }
      if (tag.lastChild.textContent !== words) tag.lastChild.textContent = words;
      const [x, y] = this.stage.toScreen(goblin.pos.x, goblin.pos.y + 1.2 * goblin.big, goblin.pos.z);
      const half = tag.offsetWidth / 2 + EDGE;
      // Someone out of sight still has their name at the edge.
      tag.style.translate = `calc(${Math.min(innerWidth - half, Math.max(half, x))}px - 50%) calc(${Math.min(innerHeight - EDGE, Math.max(tag.offsetHeight + EDGE, y))}px - 100%)`;
    }
  }
}
