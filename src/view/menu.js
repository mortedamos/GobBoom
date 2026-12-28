// The main menu, in panes: main, Single Player, Load Game, Controls and Options.
// Also the options themselves, which are remembered, and the offer to keep a file of a save.
import { Saves, describe, fromFile, toFile } from '../saves.js';

const $ = (s) => document.querySelector(s);
const SAVED = 'gobboom.options';
const FIRST = { main: '[data-go=single]', single: '[data-play=clear]', load: '#fromfile', controls: '[data-go=main]', options: '#opt-sound' };

export class Menu {
  // game: { hud, sound, haptics, setCalm(on), click(), resume(save), play(level) }
  constructor(game) {
    this.game = game;
    this.saves = new Saves(game.hud);
    for (const b of document.querySelectorAll('[data-go]')) b.addEventListener('click', () => { game.click(); this.show(b.dataset.go); });
    $('#quick').addEventListener('click', () => { game.click(); const [s] = this.saves.all; if (s) game.resume(s); });
    $('#saved').addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      const s = this.saves.all[b?.dataset.save];
      if (!s) return;
      game.click();
      if ('file' in b.dataset) this.say(await this.write(s)); else game.resume(s);
    });
    $('#fromfile').addEventListener('click', async () => {
      game.click();
      this.say('');
      let found;
      try { found = await fromFile(); } catch (e) { this.say(e.message); return; }
      if (!found) return;
      if (found.kind === 'level') { game.play(found); return; }
      this.found = found;
      const { at, more } = describe(found);
      const old = this.saves.read(found.mode);
      $('#foundwhat').textContent = `${at} \u00b7 ${more}`;
      $('#foundnote').textContent = old && old.when !== found.when ? `This replaces the save in this browser: ${describe(old).at}.` : '';
      $('#found').hidden = false;
      $('#playfound').focus();
    });
    $('#playfound').addEventListener('click', () => { game.click(); this.saves.keep(this.found); game.resume(this.found); });
    window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && !$('#start').hidden && this.pane !== 'main') this.show('main'); });

    // Options: a switch for each here, and a button for each beside the game.
    let kept = {};
    try { kept = JSON.parse(game.hud.load(SAVED)) || {}; } catch { /* as they come */ }
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.options = { sound: true, music: true, buzz: true, shake: !calm, ...Object.fromEntries(Object.entries(kept).filter(([, v]) => typeof v === 'boolean')) };
    for (const id of Object.keys(this.options)) {
      $(`#opt-${id}`).addEventListener('change', (e) => this.set(id, e.target.checked));
      $(`#${id}`).addEventListener('click', (e) => { this.set(id, !this.options[id]); e.currentTarget.blur(); });
      this.apply(id);
    }
    for (const s of ['#buzz', '#opt-buzz']) ($(s).closest('label') || $(s)).hidden = !game.haptics.able;

    // After beating a boss.
    $('#keepyes').addEventListener('click', async () => { $('#keepsay').textContent = await this.write(this.offered); $('#keepno').textContent = 'Carry on'; });
    $('#keepno').addEventListener('click', () => { game.click(); $('#keep').hidden = true; });
    this.show('main');
  }

  show(pane) {
    this.pane = pane;
    for (const p of document.querySelectorAll('[data-menu]')) p.hidden = p.dataset.menu !== pane;
    if (pane === 'load') this.list();
    this.refresh();
    if (!$('#start').hidden && !document.body.classList.contains('touch')) $(pane === 'main' && !$('#quick').disabled ? '#quick' : FIRST[pane])?.focus();
  }
  refresh() {
    const [s] = this.saves.all;
    $('#quick').disabled = !s;
    $('#quick small').textContent = s ? describe(s).at : 'Nothing saved yet';
  }

  // ---- saves ----
  list() {
    $('#found').hidden = true;
    this.say('');
    $('#saved').innerHTML = this.saves.all.map((s, i) => {
      const { at, more } = describe(s);
      return `<div><span><strong>${at}</strong><small>${more}</small></span><button class="main" data-save="${i}">Play</button><button data-save="${i}" data-file>Save to file</button></div>`;
    }).join('') || '<p>Nothing saved in this browser yet. The game saves itself each time you beat a boss or solve a puzzle.</p>';
  }
  say(words) { $('#loadsay').textContent = words; }
  async write(save) {
    try { const name = await toFile(save); return name ? `Saved as ${name}` : ''; } catch { return 'This browser wouldn\u2019t save the file.'; }
  }
  // Keeps it here. ask: offer a file as well.
  keep(save, ask) {
    this.saves.keep(save);
    this.refresh();
    if (!ask) return;
    this.offered = save;
    $('#keepwhat').textContent = describe(save).at;
    $('#keepsay').textContent = '';
    $('#keepno').textContent = 'No thanks';
    $('#keep').hidden = false;
    $('#keepno').focus();
  }

  // ---- options ----
  set(id, on) {
    this.options[id] = on;
    this.apply(id);
    this.game.hud.save(SAVED, JSON.stringify(this.options));
    if (id === 'buzz') this.game.haptics.buzz(40);
  }
  apply(id) {
    const on = this.options[id];
    const { sound, haptics, setCalm } = this.game;
    ({ sound: () => sound.setMuted(!on), music: () => sound.setMusic(on), buzz: () => haptics.set(on), shake: () => setCalm(!on) })[id]();
    $(`#opt-${id}`).checked = on;
    const b = $(`#${id}`);
    b.textContent = { sound: ['Sound off', 'Sound on'], music: ['Music off', 'Music on'], buzz: ['Vibration off', 'Vibration on'], shake: ['Gentle shake', 'Full shake'] }[id][+on];
    b.setAttribute('aria-pressed', !on);
  }
}
