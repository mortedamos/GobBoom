// The other players: their goblins, whatever those carry about, and a name over each.
import { GOBLINS } from '../data/goblins.js';
import { DRINKS, HEARTS, PARTY } from '../data/tuning.js';

// One for each seat, so that everyone sees the same player in the same colour.
export const SEATS = [0xffa84f, 0x5fb8ff, 0xff7fc0, 0xb7f04a];
// The colour a player's goblin is tinted, or null if nobody else picked the same one.
export const hueOf = (whos, who, seat) => (whos.filter((w) => w === who).length > 1 ? SEATS[seat] : null);
const EDGE = 12;             // pixels a name keeps from the side of the screen
const ARROW = 30;            // and room above it for the arrow
const arrow = () => {
  const i = document.createElement('i');
  i.className = 'turn';
  i.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 22 2.5 11.5H8V2h8v9.5h5.5z"/></svg>';
  i.hidden = true;
  return i;
};
// Everyone takes their turn at once, so this is whoever has yet to finish theirs.
export const toAct = (world, player) => !!world.coop && world.phase === 'play' && !world.over && world.stage === 'plan'
  && !player.down && !player.gone && (world.waiting ? world.asked === player : !player.done);

export class Mates {
  // make(): a { goblin, flair, trow } to show one with.
  constructor(stage, make) {
    Object.assign(this, { stage, make, pool: [], list: [], away: new Set() });
    this.names = document.querySelector('#names');
    this.mine = arrow();
    this.names.append(this.mine);
  }

  hue(world, player) { return world.coop ? hueOf(world.players.map((p) => p.who), player.who, player.seat) : null; }

  // Everyone but the player here. Alone, that is nobody.
  set(world) {
    for (const m of this.list) this.show(m, false);
    this.away.clear();
    this.list = (world.coop ? world.players.filter((p) => p !== world.local) : []).map((player, i) => {
      if (!this.pool[i]) {
        const tag = document.createElement('div');
        tag.append(document.createElement('b'), document.createElement('small'), document.createElement('span'));
        const turn = arrow();
        tag.prepend(turn);
        this.names.append(tag);
        this.pool[i] = { ...this.make(), tag, turn };
      }
      const m = this.pool[i];
      m.player = player;
      m.goblin.tint = SEATS[player.seat];
      m.goblin.become(GOBLINS[player.who], this.hue(world, player));
      m.goblin.deadT = null;
      m.tag.style.setProperty('--tint', `#${SEATS[player.seat].toString(16)}`);
      m.wins = m.drinks = null;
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
  // A little bottle for each drink a player is on, its tile emptying from right to left like your own.
  showDrinks(m) {
    const { drinks, knack } = m.player;
    const now = JSON.stringify([drinks, m.player.down]);
    if (m.drinks === now) return;
    m.drinks = now;
    const row = m.tag.querySelector('span');
    const list = m.player.down ? [] : Object.entries(drinks).filter(([, left]) => left > 0);
    row.classList.toggle('party', list.length >= PARTY);
    row.innerHTML = list.map(([id, left]) => {
      const tint = `#${DRINKS[id].tint.toString(16).padStart(6, '0')}`;
      return `<i style="--tint:${tint};--left:${Math.min(1, left / knack.drinkTurns)}"><img alt="${DRINKS[id].name}" src="${this.icons[`drink-${id}`]}"></i>`;
    }).join('');
  }
  of(seat) { return this.list.find((m) => m.player.seat === seat); }

  // me: the goblin of the player here.
  update(dt, world, time, calm, me, icons) {
    this.icons = icons;
    this.mine.hidden = !toAct(world, world.local);
    if (!this.mine.hidden) {
      const [x, y] = this.stage.toScreen(me.pos.x, me.pos.y + 1.2 * me.big, me.pos.z);
      this.mine.style.translate = `calc(${x}px - 50%) calc(${Math.max(ARROW + EDGE, y)}px - 100%)`;
    }
    for (const m of [...this.list]) {
      const { player, goblin, flair, trow, tag, turn } = m;
      turn.hidden = !toAct(world, player);
      if (player.gone) { this.show(m, false); this.list.splice(this.list.indexOf(m), 1); continue; }
      world.as(player, () => {
        goblin.calm = calm;
        goblin.update(dt, world, time);
        flair.update(dt, world, time);
        trow.sync(world, dt, time);
      });
      const wins = player.wins ? ` ${'★'.repeat(player.wins)}` : '';
      const words = player.down ? 'Knocked out' : this.away.has(player.seat) ? 'Away' : `${'♥'.repeat(player.hearts)}${'♡'.repeat(Math.max(0, HEARTS - player.hearts))}${player.done ? ' ✓' : ''}`;
      if (m.wins !== wins) { m.wins = wins; tag.querySelector('b').textContent = player.name + wins; }
      const small = tag.querySelector('small');
      if (small.textContent !== words) small.textContent = words;
      this.showDrinks(m);
      const [x, y] = this.stage.toScreen(goblin.pos.x, goblin.pos.y + 1.2 * goblin.big, goblin.pos.z);
      const half = tag.offsetWidth / 2 + EDGE;
      // Someone out of sight still has their name at the edge.
      tag.style.translate = `calc(${Math.min(innerWidth - half, Math.max(half, x))}px - 50%) calc(${Math.min(innerHeight - EDGE, Math.max(tag.offsetHeight + EDGE + ARROW, y))}px - 100%)`;
    }
  }
}
