import { DRINK_TURNS, DRINKS, EXPLOSIVES, HEARTS, MAX_DRINKS, PARTY, THROWABLE } from '../data/tuning.js';

const $ = (sel) => document.querySelector(sel);
const PRAISE = [[25, 'GOBLIN APOCALYPSE!'], [18, 'UTTER MAYHEM!'], [12, 'KA-KA-KABOOM!'], [8, 'CATASTROPHIC!'], [5, 'GOB-SPLOSION!'], [3, 'Nice boom!']];
export const MODES = {
  survival: { name: 'Last Goblin Standing', best: 'gobboom.turns.survival' },
  clear: { name: 'Clear \u2019Em Out', best: 'gobboom.turns.clear' },
};
const num = (v) => v.toLocaleString('en-US');
const css = (tint) => `#${tint.toString(16).padStart(6, '0')}`;

export class Hud {
  constructor(stage, icons, onPick) {
    this.stage = stage;
    this.icons = icons;
    this.shown = 0;
    this.best = Number(this.load('gobboom.bestChain')) || 0;
    this.slots = {};
    THROWABLE.forEach((id, i) => {
      const d = EXPLOSIVES[id];
      const b = document.createElement('button');
      b.className = 'slot';
      b.style.setProperty('--tint', css(d.tint));
      b.innerHTML = `<kbd>${i + 1}</kbd><img alt="" src="${icons[id]}"><span class="wait"></span>
        <b class="ammo"></b><strong>${d.name}</strong><small>${d.blurb}</small>`;
      b.addEventListener('click', () => { onPick(id); b.blur(); });
      $('#hotbar').append(b);
      this.slots[id] = { b, ammo: b.querySelector('.ammo'), wait: b.querySelector('.wait'), note: b.querySelector('small'), key: b.querySelector('kbd') };
    });
    this.chain = $('#chain');
    this.chainTimer = 0;
    this.heartCount = null;
    this.lastDrinks = null;
    this.showModes();
    this.showBest();
  }

  // Storage can be blocked; the game should not care.
  load(k) { try { return localStorage.getItem(k); } catch { return null; } }
  save(k, v) { try { localStorage.setItem(k, v); } catch { /* fine */ } }
  showBest() { $('#best').textContent = `Best chain ×${this.best}`; }

  update(dt, world, touch) {
    this.updateSwap(world);
    const gap = world.score - this.shown;
    if (gap) this.shown = Math.abs(gap) < 2 ? world.score : this.shown + gap * (1 - Math.exp(-dt * 9));
    $('#score').textContent = Math.round(this.shown).toLocaleString('en-US');
    if (world.hearts !== this.heartCount) {
      this.heartCount = world.hearts;
      $('#hearts').innerHTML = Array.from({ length: HEARTS }, (_, i) => `<svg viewBox="0 0 24 22" class="${i < world.hearts ? '' : 'gone'}"><path d="M12 20C4 14 2 10 2 7a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 3-2 7-10 13z"/></svg>`).join('');
      $('#hearts').setAttribute('aria-label', `${world.hearts} of ${HEARTS} hearts`);
    }
    $('#gold b').textContent = world.gold;
    if (world.fight) this.updateRound(world);
    for (const id of THROWABLE) {
      const s = this.slots[id];
      const d = EXPLOSIVES[id];
      const place = world.unlocked.indexOf(id);
      s.b.hidden = place < 0;
      if (place < 0) continue;
      const have = world.ammo[id];
      // Only a goblin with extra throws has more than one of anything ready.
      const count = have > 1 ? `×${have}` : '';
      const next = have ? 0 : Math.min(...world.recharging.filter((r) => r.type === id).map((r) => r.turns));
      const note = next ? `Back in ${next} turn${next > 1 ? 's' : ''}` : d.blurb;
      if (s.key.textContent !== `${place + 1}`) s.key.textContent = place + 1;
      if (s.ammo.textContent !== count) s.ammo.textContent = count;
      if (s.note.textContent !== note) s.note.textContent = note;
      s.b.classList.toggle('on', world.selected === id && (!touch.on || touch.holding));
      s.b.classList.toggle('empty', !have);
      const turns = next ? `${next}` : '';
      if ((s.b.dataset.next || '') !== turns) s.b.dataset.next = turns;     // shown where there is no room for words
      const wait = next / d.recharge;
      s.b.classList.toggle('spent', world.phase === 'play' && world.throws < 1);
      s.wait.style.transform = `scaleY(${wait})`;
    }
    // What the player can do now.
    const armed = world.unlocked.some((id) => world.ammo[id] > 0);
    const step = world.moves > 1 ? `move up to ${world.moves} tiles` : 'move';
    const { held, chilled } = world.goblin;
    const pick = touch.on && world.throws && armed && !chilled;      // touch: first a bomb, then a tile
    const prompt = !world.myTurn ? '' : pick && touch.holding ? 'Tap a marked tile to throw' : pick ? `Pick a bomb, or ${held ? 'stay put' : step}`
      : held ? `Snared! ${world.throws ? 'Throw if you like, then stay' : 'Stay'} put this turn`
      : chilled ? `Frozen hands! No throwing: ${step}, or stay put` : world.throws && !armed ? `Nothing ready to throw: ${step}, or stay put`
      : world.throws > 1 ? `Throw up to ${world.throws} bombs, then ${step}`
        : world.throws ? `Throw a bomb if you like, then ${step}` : `Now ${step}, or stay put`;
    // Small screens have no names under the explosives, so name the one in hand.
    const hand = EXPLOSIVES[world.selected];
    const name = !touch.on ? '' : touch.holding ? `${hand.name} \u00b7 ${hand.blurb}` : 'Your turn';
    if (name !== this.hand) { this.hand = name; $('#prompt em').textContent = name; }
    if (prompt !== this.prompt) {
      this.prompt = prompt;
      if (prompt) $('#prompt span').textContent = prompt;
      $('#prompt').classList.toggle('busy', !prompt);
      $('#stay').disabled = !prompt;
    }
    if (this.chainTimer > 0 && (this.chainTimer -= dt) <= 0) this.chain.className = '';
  }

  link(count, pot, tint) {
    if (count < 2) return;
    this.chain.className = '';
    void this.chain.offsetWidth;           // restart the pop animation
    this.chain.className = 'pop';
    this.chain.style.setProperty('--tint', css(tint));
    this.chain.style.setProperty('--size', Math.min(1.9, 1 + count * 0.045));
    this.chain.innerHTML = `<b>×${count}</b>${pot ? `<span>${pot.toLocaleString('en-US')} points in the pot</span>` : ''}`;
    this.chainTimer = 1.2;
  }

  pay(count, pot, total) {
    if (count > this.best) { this.best = count; this.save('gobboom.bestChain', count); this.showBest(); }
    if (!total || count < 2) return;
    const praise = PRAISE.find(([n]) => count >= n)?.[1] || 'Double boom!';
    this.chain.className = 'paid';
    this.chain.innerHTML = `<em>${praise}</em><b>+${total.toLocaleString('en-US')}</b><span>${pot.toLocaleString('en-US')} × ${count}</span>`;
    this.chainTimer = 1.9;
  }

  setMode(mode) {
    document.body.dataset.mode = mode === 'practice' ? mode : 'fight';
    $('#shop').hidden = true;
    this.lastDrinks = null;
    this.shown = 0;
    this.chain.className = '';
    $('#over').hidden = true;
  }

  announce(text) {
    const el = $('#banner');
    el.textContent = text;
    el.className = '';
    void el.offsetWidth;
    el.className = 'show';
  }

  hurt() { const el = $('#ouch'); el.className = ''; void el.offsetWidth; el.className = 'show'; }

  // Round, clock or enemies left, and what the goblin is drinking.
  updateRound(world) {
    const f = world.foes;
    let status;
    if (world.phase !== 'play') status = 'Round won!';
    else if (world.mode === 'survival') {
      status = f.turnsLeft === 1 ? 'Last turn' : `${f.turnsLeft} turns left`;
    } else {
      const left = f.list.length + f.queue.length;
      status = left ? `Wave ${f.waveInRound} of ${f.wavesThisRound} \u00b7 ${left} left` : 'Get ready';
    }
    $('#round b').textContent = `Round ${world.round}`;
    $('#round span').textContent = status;
    $('#round').classList.toggle('hurry', world.mode === 'survival' && world.phase === 'play' && f.turnsLeft <= 3);
    const key = JSON.stringify(world.drinks);
    if (key === this.lastDrinks) return;
    this.lastDrinks = key;
    $('#drinks').innerHTML = this.drinkList(world.drinks);
  }

  // Shown for as long as the world is waiting for an answer.
  updateSwap(world) {
    if (world.offer === this.lastOffer) return;
    this.lastOffer = world.offer;
    $('#swap').hidden = !world.offer;
    if (!world.offer) return;
    const { bottle: { type }, lost } = world.offer;
    const left = world.drinks[lost];
    [[type, `${DRINKS[type].blurb} \u00b7 ${DRINK_TURNS} turns`], [lost, `${DRINKS[lost].blurb} \u00b7 ${left} turn${left > 1 ? 's' : ''} left`]].forEach(([id, words], i) => {
      const side = document.querySelectorAll('.trade > div')[i];
      side.querySelector('img').src = this.icons[`drink-${id}`];
      side.querySelector('strong').textContent = DRINKS[id].name;
      side.lastElementChild.textContent = words;
    });
  }

  drinkList(drinks) {
    const list = Object.entries(drinks).map(([id, left]) => {
      const turns = Math.min(left, DRINK_TURNS);
      return `<li><span class="wait" style="transform:scaleY(${turns / DRINK_TURNS})"></span><img alt="" src="${this.icons[`drink-${id}`]}"><div><strong>${DRINKS[id].name}</strong><small>${DRINKS[id].blurb} \u00b7 ${turns} turn${turns > 1 ? 's' : ''}</small></div></li>`;
    }).join('');
    const party = Object.keys(drinks).length >= PARTY ? '<li class="party"><div><strong>Beverage Goblin!</strong><small>Chains +2 a link, an extra throw a turn</small></div></li>' : '';
    return party + list;
  }

  // ---- between rounds ----
  openShop(world) {
    $('#shop h2').textContent = `Round ${world.round} won`;
    $('#bonus').textContent = world.quickBonus ? `Quick work: +${world.quickBonus} gold` : '';
    $('#goods').innerHTML = world.offers.map(({ kind, id, price }) => {
      const drink = kind === 'drink';
      const { name, blurb } = (drink ? DRINKS : EXPLOSIVES)[id];
      return `<button data-buy="${id}" class="${kind}"><img alt="" src="${this.icons[drink ? `drink-${id}` : id]}"><strong>${name}</strong><small>${blurb}</small>
        <span class="deal"><i class="coin"></i>${price}</span><span class="own"></span></button>`;
    }).join('');
    $('#next').textContent = `Start round ${world.round + 1}`;
    $('#shop').hidden = false;
    this.updateShop(world);
  }

  updateShop(world) {
    $('#purse').textContent = num(world.gold);
    const active = Object.keys(world.drinks);
    const pushedOut = active.length >= MAX_DRINKS ? DRINKS[active[0]].name : null;
    for (const b of document.querySelectorAll('[data-buy]')) {
      const { kind, id, price, sold } = world.offers.find((o) => o.id === b.dataset.buy);
      b.disabled = sold || world.gold < price;
      b.classList.toggle('sold', sold);
      b.querySelector('.own').textContent = sold ? 'Yours!' : kind === 'drink'
        ? (pushedOut && !world.drinking(id) ? `Replaces ${pushedOut}` : `Lasts ${DRINK_TURNS} turns`) : `Unlocks for round ${world.round + 1}`;
    }
    $('#bar').innerHTML = this.drinkList(world.drinks);
    $('#bar').hidden = !active.length;
  }

  // ---- high scores: the best five for each mode ----
  scores(mode) {
    try { const list = JSON.parse(this.load(MODES[mode].best)); return Array.isArray(list) ? list : []; } catch { return []; }
  }

  showModes() {
    for (const mode of Object.keys(MODES)) {
      const top = this.scores(mode)[0];
      $(`[data-play=${mode}] em`).textContent = top ? `High score ${num(top.score)}` : 'No high score yet';
    }
  }

  gameOver(world, bestChain) {
    const mine = { score: world.score, round: world.round, chain: bestChain };
    const list = [...this.scores(world.mode), mine].sort((a, b) => b.score - a.score).slice(0, 5);
    this.save(MODES[world.mode].best, JSON.stringify(list));
    this.showModes();
    const record = list[0] === mine && mine.score > 0;
    $('#result').innerHTML = `<b>${num(mine.score)}</b><span>${record ? 'New high score!' : MODES[world.mode].name}</span>
      <table><thead><tr><th>${MODES[world.mode].name}</th><th>Round</th><th>Chain</th></tr></thead><tbody>
      ${list.map((s) => `<tr class="${s === mine ? 'mine' : ''}"><td>${num(Number(s.score) || 0)}</td><td>${Number(s.round) || 0}</td><td>×${Number(s.chain) || 0}</td></tr>`).join('')}</tbody></table>`;
    $('#over').hidden = false;
    $('#again').focus();
  }

  floater(text, x, y, z, tint, size = 1) {
    const el = document.createElement('div');
    el.className = 'floater';
    el.textContent = text;
    const [sx, sy] = this.stage.toScreen(x, y, z);
    el.style.cssText = `left:${sx}px;top:${sy}px;--tint:${css(tint)};font-size:${size}em`;
    $('#floaters').append(el);
    setTimeout(() => el.remove(), 900);
  }
}
