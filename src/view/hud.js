import { DRINKS, DUEL, EXPLOSIVES, HEARTS, PARTY, PUZZLE, THROWABLE, VERSUS } from '../data/tuning.js';
import { POWERS, SPELL_WAIT } from '../data/goblins.js';
import { GADGETS } from '../data/gadgets.js';
import { DEALS, FRENZY } from '../data/mayhem.js';
import { WORDS, nickname } from './words.js';

const $ = (sel) => document.querySelector(sel);
const PRAISE = [[25, 'GOBLIN APOCALYPSE!'], [18, 'UTTER MAYHEM!'], [12, 'KA-KA-KABOOM!'], [8, 'CATASTROPHIC!'], [5, 'GOB-SPLOSION!'], [3, 'Nice boom!']];
export const MODES = {
  clear: { name: 'Clear \u2019Em Out', best: 'gobboom.turns.clear' },
  rush: { name: 'Boss Rush', best: 'gobboom.turns.rush' },
  puzzle: { name: 'Puzzle', best: 'gobboom.turns.puzzle' },
};
const safe = (words) => String(words).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (v) => v.toLocaleString('en-US');
const css = (tint) => `#${tint.toString(16).padStart(6, '0')}`;

// Drawn here, as there is no model to photograph.
const POWER_ART = {
  sheep: '<svg viewBox="0 0 48 48"><g stroke="#2a1b2e" stroke-width="2.4" stroke-linejoin="round"><path fill="#4a4252" d="M17 33h4v9h-4zM28 33h4v9h-4z"/><path fill="#fff6df" d="M12 32a7 7 0 0 1-2-13 7 7 0 0 1 10-6 8 8 0 0 1 13 1 7 7 0 0 1 5 11 6 6 0 0 1-6 9 7 7 0 0 1-9 1 7 7 0 0 1-11-3z"/><path fill="#4a4252" d="M34 16c5-2 10 1 10 6 0 4-3 7-6 7s-6-5-4-13z"/></g><circle cx="39.5" cy="21" r="1.7" fill="#fff6df"/></svg>',
};
POWER_ART.fireball = '<svg viewBox="0 0 48 48"><g stroke="#2a1b2e" stroke-width="2.4" stroke-linejoin="round"><path fill="#ff7a1e" d="M41 5c-2 6-1 9-1 14 0 13-7 23-18 23C13 42 7 36 7 28c0-9 7-14 14-15-1 2-1 4 0 5 4-8 11-12 20-13z"/><path fill="#ffd34d" d="M31 20c0 2 1 4 0 8-1 6-5 9-10 9s-8-3-8-8 4-8 8-8c0 2 0 3 1 4 3-3 5-4 9-5z"/></g></svg>';
POWER_ART.teleport = '<svg viewBox="0 0 48 48"><g fill="none" stroke-linecap="round"><path stroke="#2a1b2e" stroke-width="9" d="M24 25c2-4 8-1 7 4-1 7-12 9-17 2-6-9 2-21 13-20 12 1 18 13 13 24"/><path stroke="#b07cf0" stroke-width="4.6" d="M24 25c2-4 8-1 7 4-1 7-12 9-17 2-6-9 2-21 13-20 12 1 18 13 13 24"/></g><path fill="#ffe07a" stroke="#2a1b2e" stroke-width="2" stroke-linejoin="round" d="M10 4l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/></svg>';
POWER_ART.mystery = '<svg viewBox="0 0 48 48"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="#2a1b2e" stroke-width="12" d="M15 16c0-13 19-12 19 0 0 8-10 7-10 15M24 41v.1"/><path stroke="#c9a6ff" stroke-width="6.5" d="M15 16c0-13 19-12 19 0 0 8-10 7-10 15M24 41v.1"/></g></svg>';
// Until the wait is over, nobody knows which spell comes next.
const MYSTERY = { name: 'Next spell', blurb: 'A surprise', tint: 0xc9a6ff };

export class Hud {
  constructor(stage, icons, onPick) {
    this.stage = stage;
    this.icons = icons;
    this.spying = null;
    // On the way down, as the list is redrawn whenever anyone moves.
    $('#rivals').addEventListener('pointerdown', (e) => { const li = e.target.closest('li'); if (li) { e.preventDefault(); this.spy(Number(li.dataset.seat)); } });
    $('#spy').addEventListener('pointerdown', (e) => { e.preventDefault(); this.spy(this.spying); });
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
    // The ability of whichever goblin is playing, if it has a button.
    const b = document.createElement('button');
    b.className = 'slot power';
    b.innerHTML = `<kbd>F</kbd><span class="wait"></span>${Object.entries(POWER_ART).map(([id, art]) => art.replace('<svg', `<svg data-power="${id}"`)).join('')}<strong></strong><small></small>`;
    b.addEventListener('click', () => { onPick('power'); b.blur(); });
    $('#hotbar').append(b);
    this.power = { b, wait: b.querySelector('.wait'), name: b.querySelector('strong'), note: b.querySelector('small') };
    this.speech = $('#speech');
    this.speechLeft = 0;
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
    this.updateLoot(world);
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
    this.updateMayhem(world);
    const many = world.kit.length > 6;
    if (many !== this.many) document.body.classList.toggle('many', this.many = many);
    if (world.puzzle) {
      const { duel } = this;
      $('#round b').textContent = duel ? `Room ${Math.min(world.round, DUEL.rooms)} of ${DUEL.rooms} \u00b7 ${duel.toGo} more hit${duel.toGo > 1 ? '' : 's'} a rival` : `Puzzle ${world.round}`;
      $('#round span').textContent = world.phase !== 'play' ? 'Solved!' : `${world.toDestroy} to destroy`;
      $('#round').classList.remove('hurry');
    }
    for (const id of THROWABLE) {
      const s = this.slots[id];
      const d = EXPLOSIVES[id];
      const place = world.unlocked.indexOf(id);
      s.b.hidden = place < 0;
      if (place < 0) continue;
      const have = world.ammo[id];
      // Only a goblin with extra throws has more than one of anything ready.
      const count = world.puzzle || have > 1 ? `×${have}` : '';
      const next = have || world.puzzle ? 0 : Math.min(...world.recharging.filter((r) => r.type === id).map((r) => r.turns));
      const note = world.puzzle && !have ? 'All used up' : next ? `Back in ${next} turn${next > 1 ? 's' : ''}` : world.blurbOf(id);
      if (s.key.textContent !== `${place + 1}`) s.key.textContent = place + 1;
      if (s.ammo.textContent !== count) s.ammo.textContent = count;
      if (s.note.textContent !== note) s.note.textContent = note;
      s.b.classList.toggle('on', world.selected === id && (!touch.on || touch.holding));
      s.b.classList.toggle('empty', !have);
      const turns = next ? `${next}` : '';
      if ((s.b.dataset.next || '') !== turns) s.b.dataset.next = turns;     // shown where there is no room for words
      const wait = next / d.recharge;
      s.b.classList.toggle('spent', !world.puzzle && world.phase === 'play' && world.throws < 1);
      s.wait.style.transform = `scaleY(${wait})`;
    }
    this.updatePower(world, touch);
    this.updateSpeech(dt);
    // What the player can do now.
    const armed = world.unlocked.some((id) => world.ammo[id] > 0);
    const step = world.moves > 1 ? `move up to ${world.moves} tiles` : 'move';
    const { held, chilled, dazed, sheep } = world.goblin;
    const pick = touch.on && world.throws && armed && !chilled && !sheep;      // touch: first a bomb, then a tile
    const aiming = world.selected === 'power' && !world.charging && (!touch.on || touch.holding);
    // A gadget nobody has met yet says what it does, until the first throw.
    const unused = world.puzzle && !touch.holding && world.unlocked.every((id) => world.ammo[id] === world.capacity(id));
    const novel = !unused ? null : world.round === PUZZLE.twist ? { name: 'Wrong way!', blurb: `${touch.on ? 'Tap' : 'Right-click'} a gadget to turn it` } : GADGETS[world.drawn.fresh] || null;
    const prompt = this.offline || !world.myTurn ? this.holdUp(world) : novel ? `${touch.on ? '' : `${novel.name}${novel.name.endsWith('!') ? '' : ':'} `}${novel.blurb}` : aiming ? (world.powerTargets().length ? world.power.ask : world.power.none) : pick && touch.holding ? 'Tap a marked tile to throw' : pick ? `Pick a bomb, or ${held ? 'stay put' : step}`
      : held ? `Snared! ${world.throws ? 'Throw if you like, then stay' : 'Stay'} put this turn`
      : sheep ? `Baa! Sheep can\u2019t throw: ${step}, or stay put` : chilled ? `${dazed ? 'Glitter in your eyes' : 'Frozen hands'}! No throwing: ${step}, or stay put` : world.throws && !armed ? `Nothing ready to throw: ${step}, or stay put`
      : world.puzzle && world.round === 1 && world.unlocked.every((id) => world.ammo[id] === world.capacity(id)) ? 'Destroy everything, but stay out of your own blasts'
      : world.puzzle ? (world.throws ? 'Throw a bomb if you like, then move' : 'Now move, or stay put')
      : world.throws > 1 ? `Throw up to ${world.throws} bombs, then ${step}`
        : world.throws ? `Throw a bomb if you like, then ${step}` : `Now ${step}, or stay put`;
    // Small screens have no names under the explosives, so name the one in hand.
    const hand = EXPLOSIVES[world.selected] || world.power || MYSTERY;
    const name = !touch.on ? '' : novel ? novel.name : touch.holding ? `${hand.name} \u00b7 ${world.blurbOf(EXPLOSIVES[world.selected] ? world.selected : world.spell, hand)}` : 'Your turn';
    if (name !== this.hand) { this.hand = name; $('#prompt em').textContent = name; }
    if (this.clock !== this.ticked) {
      this.ticked = this.clock;
      $('#clock').textContent = this.clock ? `${this.clock}` : '';
    }
    // Playing together: how long until the next beat.
    const beat = world.coop && !world.over && world.phase === 'play' && !world.waiting ? Math.max(0, Math.min(1, this.beat)) : null;
    const bar = $('#beat');
    if (bar.hidden !== (beat === null)) bar.hidden = beat === null;
    if (beat !== null) bar.style.setProperty('--left', beat);
    if (prompt !== this.prompt) {
      this.prompt = prompt;
      if (prompt) $('#prompt span').textContent = prompt;
      $('#prompt').classList.toggle('busy', !prompt);
    }
    if ($('#stay').disabled === world.myTurn) $('#stay').disabled = !world.myTurn;
    if (this.chainTimer > 0 && (this.chainTimer -= dt) <= 0) this.chain.className = '';
  }

  // Playing together: who everyone is waiting for.
  holdUp(world) {
    if (!world.coop || world.over || world.phase !== 'play') return '';
    const { local } = world;
    if (this.offline) return 'Lost the connection. Getting back in…';
    if (world.waiting) return world.mine ? '' : `${world.asked.name} is making up their mind`;
    if (local.down && world.versus) return 'Knocked out! You\u2019re back in the next round';
    if (local.down) return 'Knocked out! You\u2019ll be back up once this wave is over';
    return local.done && world.stage === 'plan' ? 'Done! Next turn in a moment' : '';
  }

  updatePower(world, touch) {
    const { b, wait, name, note } = this.power;
    const { charging, knack: { spells } } = world;
    if (b.hidden !== !spells) { b.hidden = !spells; document.body.classList.toggle('haspower', !!spells); }
    if (!spells) return;
    const power = world.power || MYSTERY;
    if (name.textContent !== power.name) {
      name.textContent = power.name;
      b.style.setProperty('--tint', css(power.tint));
      for (const s of b.querySelectorAll('svg')) s.classList.toggle('shown', (POWERS[s.dataset.power] || MYSTERY) === power);
    }
    const words = charging ? `Back in ${charging} turn${charging > 1 ? 's' : ''}` : world.blurbOf(world.spell, power);
    if (note.textContent !== words) note.textContent = words;
    const turns = charging ? `${charging}` : '';
    if ((b.dataset.next || '') !== turns) b.dataset.next = turns;
    b.classList.toggle('on', world.selected === 'power' && (!touch.on || touch.holding));
    b.classList.toggle('empty', !!charging);
    b.classList.toggle('spent', world.myTurn && !charging && !world.powerTargets().length);
    wait.style.transform = `scaleY(${charging / SPELL_WAIT})`;
  }

  // ---- what the goblin has to say ----
  // at: where its mouth is, asked again every frame.
  say(text, at) {
    this.speech.textContent = text;
    this.speechAt = at;
    this.speechLeft = 1.4 + text.length * 0.045;
    this.speech.className = '';
    void this.speech.offsetWidth;
    this.speech.className = 'show';
    this.updateSpeech(0);
  }
  hush() { this.speechLeft = 0; this.speech.className = ''; }
  updateSpeech(dt) {
    if (this.speechLeft <= 0) return;
    if ((this.speechLeft -= dt) <= 0) { this.hush(); return; }
    const [x, y] = this.stage.toScreen(...this.speechAt());
    const half = this.speech.offsetWidth / 2 + 8;
    const left = Math.min(innerWidth - half, Math.max(half, x));
    this.speech.style.cssText = `left:${left}px;top:${Math.max(this.speech.offsetHeight + 8, y)}px;--tail:${Math.min(half - 26, Math.max(26 - half, x - left))}px`;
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

  setMode(mode, coop = false) {
    $('#reset').hidden = coop;
    this.offline = false;
    this.clock = 0;          // seconds left to answer or shop, once others are waiting
    this.beat = 1;           // of the time to the next beat, how much is left
    this.setDuel(null);
    $('#tally').hidden = mode === 'versus';
    this.lastLoot = this.lastOffer = undefined;
    document.body.dataset.mode = ['practice', 'puzzle'].includes(mode) ? mode : 'fight';
    $('#reset').textContent = mode === 'puzzle' ? 'Restart puzzle' : 'Restart';
    $('#editnow').hidden = mode !== 'sandbox';
    $('#shop').hidden = true;
    this.lastDrinks = null;
    this.shown = 0;
    this.chain.className = '';
    $('#over').hidden = true;
  }

  // Vs. Puzzle: how the rivals are getting on, or nothing.
  setDuel(duel) {
    if (duel !== this.duel) this.spying = null;
    this.duel = duel;
    this.seen = null;
    this.jolts = new Set();
    $('#rivals').hidden = !duel;
    if (!duel) $('#spy').hidden = true;
    else { $('#reset').hidden = false; $('#reset').textContent = 'Restart room'; }
  }
  // Looking in on a rival: their seat, or null.
  spy(seat) { this.spying = seat === this.spying ? null : seat; this.seen = null; }
  spyNext(stop) {
    const seats = [...this.duel.rivals.map((p) => p.seat), null];
    this.spy(stop ? this.spying : seats[(seats.indexOf(this.spying) + 1) % seats.length]);
  }
  jolt(p) { this.jolts.add(p.seat); }
  updateDuel() {
    const { duel } = this;
    const { rivals } = duel;
    const now = JSON.stringify(rivals.map((p) => [p.seat, p.room, p.left, p.map]));
    if (now !== this.seen) {
      this.seen = now;
      const bar = (p) => `<i class="far"><i style="width:${(duel.progress(p) * 100).toFixed(1)}%"></i></i>`;
      $('#rivals').innerHTML = rivals.map((p) => {
        const rows = p.map.split('/');
        const [w, h] = [rows[0].length || 1, rows.length];
        const marks = rows.flatMap((r, y) => [...r].map((c, x) => (c === '.' ? '' : `<${c === '#' ? 'rect' : 'circle'} ${c === '#' ? `x="${x + 0.08}" y="${y + 0.08}" width=".84" height=".84" rx=".15" fill="#b98f5e"` : `cx="${x + 0.5}" cy="${y + 0.5}" r=".42" fill="${c === 'G' ? '#8dee4f' : '#ff4256'}"`}/>`))).join('');
        return `<li role="button" data-seat="${p.seat}" class="${p.seat === this.spying ? 'on' : ''}" aria-label="Look in on ${safe(p.name)}"><b>${safe(p.name)}</b><small>Room ${p.room} \u00b7 ${p.left} left</small>${bar(p)}<svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><rect width="${w}" height="${h}" fill="#67536d"/>${marks}</svg></li>`;
      }).join('');
      const p = rivals.find((q) => q.seat === this.spying);
      $('#spy').hidden = !p?.map || !!duel.over;
      if (p) $('#spy').innerHTML = `<b>${safe(p.name)}</b><small>Room ${p.room} of ${DUEL.rooms} \u00b7 ${p.left} left</small>${bar(p)}${this.room(p)}<em>${document.body.classList.contains('touch') ? 'Tap to close' : '<kbd>Tab</kbd> Next <kbd>Esc</kbd> Close'}</em>`;
    }
    for (const seat of this.jolts) {
      for (const el of [$(`#rivals [data-seat="${seat}"]`), seat === this.spying && $('#spy svg')]) {
        if (el) el.animate([0, -5, 5, -3, 2, 0].map((x) => ({ translate: `${x}px ${Math.abs(x) / 2}px`, filter: `brightness(${1 + Math.abs(x) / 8})` })), 420);
      }
    }
    this.jolts.clear();
  }
  // A rival's room, seen from the same side as your own.
  room(p) {
    const rows = p.map.split('/');
    const [w, h] = [rows[0].length, rows.length];
    const at = (x, y, up = 0) => `${x - y},${(x + y) / 2 - up}`;
    const shape = (fill, ...points) => `<path fill="${fill}" d="M${points.join('L')}z"/>`;
    const lines = [...Array(w - 1).keys()].map((i) => `M${at(i + 1, 0)}L${at(i + 1, h)}`).concat([...Array(h - 1).keys()].map((i) => `M${at(0, i + 1)}L${at(w, i + 1)}`)).join('');
    const art = p.goblin === 'gobb' ? 'goblin' : `goblin_${p.goblin}`;
    const things = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const c = rows[y][x];
        const [cx, cy] = [x - y, (x + y + 1) / 2];
        const [a, b, tall] = [0.08, 0.92, 0.75];
        if (c === '#') things.push([x + y, `<g stroke="#2a1b2e" stroke-width=".07" stroke-linejoin="round">${shape('#9a6f43', at(x + a, y + b), at(x + b, y + b), at(x + b, y + b, tall), at(x + a, y + b, tall))}${shape('#7b5433', at(x + b, y + b), at(x + b, y + a), at(x + b, y + a, tall), at(x + b, y + b, tall))}${shape('#d3a86e', at(x + a, y + a, tall), at(x + b, y + a, tall), at(x + b, y + b, tall), at(x + a, y + b, tall))}</g>`]);
        if (c === 'o') things.push([x + y, `<circle cx="${cx}" cy="${cy - 0.25}" r=".42" fill="#3b3a48" stroke="#ff4256" stroke-width=".14"/>`]);
        if (c === 'G') things.push([x + y, `<ellipse cx="${cx}" cy="${cy}" rx=".7" ry=".35" fill="#8dee4f" opacity=".7"/><image href="${import.meta.env.BASE_URL}art/${art}.png" x="${cx - 1.1}" y="${cy - 2.05}" width="2.2" height="2.2" preserveAspectRatio="xMinYMid slice"/>`]);
      }
    }
    things.sort((m, n) => m[0] - n[0]);
    return `<svg viewBox="${-h - 0.2} -1.7 ${w + h + 0.4} ${(w + h) / 2 + 2}" role="img" aria-label="Their room">${shape('#7d6885', at(0, 0), at(w, 0), at(w, h), at(0, h))}<path d="${lines}" stroke="#67536d" stroke-width=".06"/>${things.map((t) => t[1]).join('')}</svg>`;
  }
  duelOver(duel) {
    const won = duel.over === duel.me;
    $('#spy').hidden = true;
    $('#wept').src = `${import.meta.env.BASE_URL}art/down_${duel.me.goblin}.png`;
    $('#wept').hidden = won;
    $('#over h2').textContent = won ? 'You win!' : `${duel.over.name} wins!`;
    $('#over').classList.toggle('happy', won);
    $('#why').textContent = duel.players.filter((p) => !p.gone).length < 2 ? 'Everyone else has left' : '';
    $('#result').innerHTML = `<table><thead><tr><th>Vs. Puzzle</th><th>Room</th><th>Left</th></tr></thead><tbody>${[...duel.players].sort((a, b) => (b === duel.over) - (a === duel.over) || b.room - a.room || a.left - b.left).map((p) => `<tr class="${p === duel.me ? 'mine' : ''}"><td>${safe(p.name)}</td><td>${p === duel.over ? 'Finished' : p.room}</td><td>${p === duel.over ? 0 : p.left}</td></tr>`).join('')}</tbody></table>`;
    for (const id of ['#again', '#afresh', '#reload', '#editlevel']) $(id).hidden = true;
    $('#over').hidden = false;
    $('#quit').focus();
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
    if (world.versus) {
      $('#round b').textContent = `Round ${world.round} \u00b7 First to ${VERSUS.wins}`;
      // With more than two, the stars beside everyone's names say the rest.
      const rivals = world.crew.filter((p) => p !== world.local);
      $('#round span').textContent = rivals.length === 1 ? `You ${world.local.wins} \u00b7 ${rivals[0].name} ${rivals[0].wins}` : `Your wins: ${world.local.wins}`;
      $('#round').classList.remove('hurry');
      $('#bars').hidden = true;
      $('#bars').dataset.here = '';
      this.updateDrinks(world);
      return;
    }
    const f = world.foes;
    if (world.sandbox) {
      $('#round b').textContent = world.source().name;
      $('#round span').textContent = f.arrivals ? `${f.list.length} left` : 'Free play';
    }
    const { bosses } = f;
    let status;
    if (world.late || world.phase === 'shop') status = world.mode === 'rush' ? 'Fight won!' : 'Round won!';
    else if (world.phase === 'ending' || world.phase === 'leaving') status = 'Wave cleared!';
    else if (bosses.length) status = bosses.length > 1 ? `${bosses.length} bosses` : WORDS[bosses[0].who].name;
    else {
      const left = f.list.length + f.queue.length;
      status = left ? `Wave ${f.waveInRound} of ${f.wavesThisRound} \u00b7 ${left} left` : 'Get ready';
    }
    if (!world.sandbox) $('#round b').textContent = world.mode === 'rush' ? `Boss Rush \u00b7 Fight ${world.round}` : `Round ${world.round}${bosses.length ? ' \u00b7 Boss' : ''}`;
    const bars = $('#bars');
    const here = bosses.map((e) => e.who).join();
    if (bars.dataset.here !== here) {
      bars.dataset.here = here;
      bars.hidden = !here;
      bars.innerHTML = bosses.map((e) => `<li>${bosses.length > 1 ? `<small>${nickname(e.who)}</small>` : ''}<i></i></li>`).join('');
    }
    bosses.forEach((e, i) => bars.children[i].lastChild.style.setProperty('--left', Math.max(0, e.health / e.most)));
    if (!world.sandbox) $('#round span').textContent = status;
    $('#round').classList.remove('hurry');
    this.updateDrinks(world);
  }
  // The meter, the dare, and any curses.
  updateMayhem(world) {
    const { mayhem: m } = world;
    const bar = $('#mayhem');
    if (bar.hidden === m.on) bar.hidden = !m.on;
    const [level, words] = m.frenzied ? [m.left / FRENZY.turns, 'Frenzy!'] : [m.full, 'Mayhem'];
    if (level !== this.level) { this.level = level; bar.style.setProperty('--full', level); }
    if (words !== this.mood) { this.mood = words; bar.firstChild.textContent = words; bar.classList.toggle('wild', m.frenzied); }
    const d = m.on ? m.dare : null;
    const count = d && d.of > 1 && d.state === 'on' ? ` ${d.n}/${d.of}` : '';
    const ask = d ? `${d.state}|${d.ask}${count}|${d.gold}` : '';
    if (ask !== this.dared) {
      const el = $('#dare');
      const fresh = d && !this.dared?.includes(d.ask);
      this.dared = ask;
      el.hidden = !d;
      if (d) el.innerHTML = `${d.state === 'done' ? 'Done!' : d.state === 'failed' ? 'Failed:' : 'Dare:'} ${d.ask}${count} <b><i class="coin"></i>${d.gold}</b>`;
      el.className = d ? `${d.state}${fresh ? ' fresh' : ''}` : '';
    }
    const curses = m.on ? m.deals.map((id) => DEALS[id].name).join() : '';
    if (curses !== this.curses) { this.curses = curses; $('#curses').innerHTML = curses && curses.split(',').map((c) => `<span>${c}</span>`).join(''); }
  }
  updateDrinks(world) {
    const key = JSON.stringify(world.drinks);
    if (key === this.lastDrinks) return;
    this.lastDrinks = key;
    $('#drinks').innerHTML = this.drinkList(world);
  }

  // What was in the chest. Shown until you have taken what you want.
  updateLoot(world) {
    const loot = world.mine ? world.loot : null;
    if (loot !== this.lastLoot) {
      this.lastLoot = loot;
      $('#loot').hidden = !loot;
      if (!loot) return;
      const heart = '<svg viewBox="0 0 24 22"><path d="M12 20C4 14 2 10 2 7a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 3-2 7-10 13z"/></svg>';
      const { late } = world;
      const looks = {
        gold: ({ amount }) => [`<img alt="" src="${this.icons.coins}">`, `${amount * (world.drinking('gold') ? 2 : 1)} gold`, 'To spend in the shop'],
        hearts: ({ amount }) => [heart, `${amount} hearts`, 'Patches you up'],
        drink: ({ id }) => [`<img alt="" src="${this.icons[`drink-${id}`]}">`, DRINKS[id].name, DRINKS[id].blurb],
        unlock: ({ id }) => [`<img alt="" src="${this.icons[id]}">`, EXPLOSIVES[id].name, world.blurbOf(id)],
      };
      $('#prizes').innerHTML = loot.items.map((item, i) => {
        const [picture, name, blurb] = looks[item.kind](item);
        return `<button data-take="${i}"><kbd>${i + 1}</kbd>${picture}<strong>${name}</strong><small>${blurb}</small><span></span></button>`;
      }).join('');
      $('#lootnote').textContent = world.phase !== 'play' ? 'Last chance: anything you leave is lost' : 'Anything you leave stays in the chest';
      this.lootState = null;
    }
    if (!loot) return;
    const active = Object.keys(world.drinks);
    const state = [loot.items.map((i) => i.taken), world.hearts, active].join();
    if (state === this.lootState) return;
    this.lootState = state;
    const pushedOut = active.length >= world.knack.drinks ? DRINKS[active[0]].name : null;
    loot.items.forEach((item, i) => {
      const b = $(`[data-take="${i}"]`);
      b.disabled = !world.wanted(item);
      b.classList.toggle('taken', !!item.taken);
      b.querySelector('span').textContent = item.taken ? 'Yours!' : {
        gold: () => 'Take it',
        hearts: () => (b.disabled ? 'You\u2019re at full health' : 'Take it'),
        drink: () => (pushedOut && !world.drinking(item.id) ? `Replaces ${pushedOut}` : `Lasts ${world.knack.drinkTurns} turns`),
        unlock: () => (!world.late ? 'For this round' : `For round ${world.round + 1}`),
      }[item.kind]();
    });
    $('#leave span').textContent = loot.items.some((i) => i.taken) ? 'Leave the rest' : 'Leave it';
  }

  // Shown for as long as the world is waiting for an answer.
  updateSwap(world) {
    const offer = world.mine ? world.offer : null;
    if (offer === this.lastOffer) return;
    this.lastOffer = offer;
    $('#swap').hidden = !offer;
    if (!offer) return;
    const { bottle: { type }, lost } = world.offer;
    const left = world.drinks[lost];
    [[type, `${DRINKS[type].blurb} \u00b7 ${world.knack.drinkTurns} turns`], [lost, `${DRINKS[lost].blurb} \u00b7 ${left} turn${left > 1 ? 's' : ''} left`]].forEach(([id, words], i) => {
      const side = document.querySelectorAll('.trade > div')[i];
      side.querySelector('img').src = this.icons[`drink-${id}`];
      side.querySelector('strong').textContent = DRINKS[id].name;
      side.lastElementChild.textContent = words;
    });
  }

  drinkList({ drinks, knack }) {
    const list = Object.entries(drinks).map(([id, left]) => {
      const turns = Math.min(left, knack.drinkTurns);
      return `<li><span class="wait" style="transform:scaleX(${turns / knack.drinkTurns})"></span><img alt="" src="${this.icons[`drink-${id}`]}"><div><strong>${DRINKS[id].name}</strong><small>${DRINKS[id].blurb} \u00b7 ${turns} turn${turns > 1 ? 's' : ''}</small></div></li>`;
    }).join('');
    const party = Object.keys(drinks).length >= PARTY ? '<li class="party"><div><strong>Beverage Goblin!</strong><small>Chains +2 a link, an extra throw a turn</small></div></li>' : '';
    return party + list;
  }

  // ---- between rounds ----
  openShop(world) {
    $('#shop h2').textContent = `${world.mode === 'rush' ? 'Fight' : 'Round'} ${world.round} ${world.versus ? 'over' : 'won'}`;
    $('#bonus').textContent = world.quickBonus ? `Quick work: +${world.quickBonus} gold` : '';
    $('#goods').innerHTML = world.offers.map(({ kind, id, price }) => {
      const drink = kind === 'drink';
      const { name } = (drink ? DRINKS : EXPLOSIVES)[id];
      const blurb = drink ? DRINKS[id].blurb : world.blurbOf(id);
      return `<button data-buy="${id}" class="${kind}"><img alt="" src="${this.icons[drink ? `drink-${id}` : id]}"><strong>${name}</strong><small>${blurb}</small>
        <span class="deal"><i class="coin"></i>${price}</span><span class="own"></span></button>`;
    }).join('');
    $('#goods').classList.toggle('six', world.offers.length > 5);
    const deal = world.bargain;
    $('#cursed').innerHTML = deal ? `<button data-buy="${deal.id}"><strong>Cursed deal: ${DEALS[deal.id].name}</strong><span class="deal">${deal.gold ? `+<i class="coin"></i>${deal.gold}` : `<i class="coin"></i>${deal.price}`}</span>
      <small class="good">${deal.gold ? `${deal.gold} gold, right now` : DEALS[deal.id].good}</small><small class="bad">${DEALS[deal.id].bad}</small><span class="own"></span></button>` : '';
    $('#shop').hidden = false;
    this.updateShop(world);
  }

  updateShop(world) {
    $('#purse').textContent = num(world.gold);
    const left = world.crew.filter((p) => !p.ready && p !== world.local).map((p) => p.name);
    $('#next').disabled = world.local.ready;
    $('#next').textContent = world.local.ready ? `Waiting for ${left.join(', ')}` : `${world.coop ? 'Ready for' : 'Start'} ${world.mode === 'rush' ? 'fight' : 'round'} ${world.round + 1}`;
    const active = Object.keys(world.drinks);
    const pushedOut = active.length >= world.knack.drinks ? DRINKS[active[0]].name : null;
    for (const b of document.querySelectorAll('[data-buy]')) {
      if (b.dataset.buy === world.bargain?.id) {
        b.disabled = !world.mayhem.affords(world.bargain, world.me) || world.local.ready;
        b.classList.toggle('sold', world.bargain.sold);
        b.querySelector('.own').textContent = world.bargain.sold ? 'It\u2019s a deal!' : world.bargain.hearts ? '' : `${world.coop ? 'For everyone, in' : 'For'} ${world.mode === 'rush' ? 'fight' : 'round'} ${world.round + 1}`;
        continue;
      }
      const { kind, id, price, sold } = world.offers.find((o) => o.id === b.dataset.buy);
      b.disabled = sold || world.gold < price || world.local.ready;
      b.classList.toggle('sold', sold);
      b.querySelector('.own').textContent = sold ? 'Yours!' : kind === 'drink'
        ? (pushedOut && !world.drinking(id) ? `Replaces ${pushedOut}` : `Lasts ${world.knack.drinkTurns} turns`) : `For round ${world.round + 1}`;
    }
    $('#bar').innerHTML = this.drinkList(world);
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

  // Adds this run to the best five. A puzzle run only counts what it has solved,
  // and moves up the list as it goes on.
  record(world, bestChain) {
    const mine = world.puzzle ? { score: world.before.score, round: world.round - 1, chain: bestChain, run: world.started ||= Date.now() }
      : { score: world.score, round: world.round, chain: bestChain, goblin: world.who };
    const others = this.scores(world.mode).filter((s) => !mine.run || s.run !== mine.run);
    const list = [...others, ...(world.puzzle && !mine.round ? [] : [mine])].sort((a, b) => b.score - a.score).slice(0, 5);
    this.save(MODES[world.mode].best, JSON.stringify(list));
    this.showModes();
    return { mine, list };
  }

  gameOver(world, bestChain) {
    // Scores made together don't go up against your own.
    const { sandbox } = world;
    const { mine, list } = world.coop || sandbox ? { mine: { score: world.score }, list: [] } : this.record(world, bestChain);
    const { puzzle } = world;
    $('#wept').src = `${import.meta.env.BASE_URL}art/down_${world.who}.png`;
    $('#over h2').textContent = !puzzle || world.dead ? 'Kaput!' : 'Out of bombs!';
    $('#why').textContent = !puzzle ? '' : world.dead ? 'You were caught in your own blast' : `${world.toDestroy} left to destroy`;
    if (world.won) $('#over h2').textContent = 'Level cleared!';
    $('#over').classList.toggle('happy', !!world.won || world.champion === world.local);
    $('#again').textContent = puzzle ? 'Try again' : sandbox ? 'Play again' : 'Fight again';
    $('#editlevel').hidden = !sandbox;
    $('#afresh').hidden = !puzzle;
    $('#again').hidden = world.coop;
    const record = list[0] === mine && mine.score > 0;
    $('#wept').hidden = !!world.won || world.champion === world.local;
    if (world.versus) {
      const won = world.champion === world.local;
      $('#over h2').textContent = won ? 'You win!' : `${world.champion.name} wins!`;
      $('#why').textContent = world.crew.length < 2 ? 'Everyone else has left' : '';
      $('#result').innerHTML = `<table><tbody>${[...world.players].sort((a, b) => b.wins - a.wins).map((p) => `<tr class="${p === world.local ? 'mine' : ''}"><td>${safe(p.name)}</td><td>${'★'.repeat(p.wins) || '–'}</td></tr>`).join('')}</tbody></table>`;
    } else if (sandbox) $('#result').innerHTML = `<b>${num(world.score)}</b><span>${safe(world.source().name || 'Sandbox')} \u00b7 best chain \u00d7${bestChain}</span>`;
    else if (world.coop) $('#result').innerHTML = `<b>${num(world.score)}</b><span>Together, in ${world.mode === 'rush' ? 'fight' : 'round'} ${world.round}</span>`;
    else {
      $('#result').innerHTML = `<b>${num(mine.score)}</b><span>${record ? 'New high score!' : MODES[world.mode].name}</span>
        <table><thead><tr><th>${MODES[world.mode].name}</th><th>${puzzle ? 'Solved' : world.mode === 'rush' ? 'Fight' : 'Round'}</th><th>Chain</th>${puzzle ? '' : '<th>Goblin</th>'}</tr></thead><tbody>
        ${list.map((s) => `<tr class="${s === mine ? 'mine' : ''}"><td>${num(Number(s.score) || 0)}</td><td>${Number(s.round) || 0}</td><td>×${Number(s.chain) || 0}</td>${puzzle ? '' : `<td>${safe(WORDS[Object.hasOwn(WORDS, s.goblin) ? s.goblin : 'gobb'].name)}</td>`}</tr>`).join('')}</tbody></table>`;
    }
    $('#over').hidden = false;
    $(world.coop ? '#quit' : '#again').focus();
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
