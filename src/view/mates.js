// The other players: their goblins, whatever those carry about, and a name over each.
import { GOBLINS } from '../data/goblins.js';
import { HEARTS } from '../data/tuning.js';

const TINTS = [0x6fc3ff, 0xff8fb8, 0x9dff8a];
const EDGE = 12;             // pixels a name keeps from the side of the screen

export class Mates {
  // make(): a { goblin, flair, trow } to show one with.
  constructor(stage, make) {
    Object.assign(this, { stage, make, pool: [], list: [], away: new Set() });
    this.names = document.querySelector('#names');
  }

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
      m.goblin.tint = TINTS[i];
      m.goblin.become(GOBLINS[player.who]);
      m.goblin.deadT = null;
      m.tag.style.setProperty('--tint', `#${TINTS[i].toString(16)}`);
      m.tag.firstChild.textContent = player.name;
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
      const words = player.down ? 'Knocked out' : this.away.has(player.seat) ? 'Away' : `${'♥'.repeat(player.hearts)}${'♡'.repeat(Math.max(0, HEARTS - player.hearts))}${player.done ? ' ✓' : ''}`;
      if (tag.lastChild.textContent !== words) tag.lastChild.textContent = words;
      const [x, y] = this.stage.toScreen(goblin.pos.x, goblin.pos.y + 1.2 * goblin.big, goblin.pos.z);
      const half = tag.offsetWidth / 2 + EDGE;
      // Someone out of sight still has their name at the edge.
      tag.style.translate = `calc(${Math.min(innerWidth - half, Math.max(half, x))}px - 50%) calc(${Math.min(innerHeight - EDGE, Math.max(tag.offsetHeight + EDGE, y))}px - 100%)`;
    }
  }
}
