// The screen for choosing a goblin, between picking a mode and playing it.
import { GOBLINS, PLAYABLE } from '../data/goblins.js';
import { WORDS, nickname } from './words.js';

const $ = (s) => document.querySelector(s);
const SAVED = 'gobboom.goblin';
const safe = (words) => words.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const css = (tint) => `#${tint.toString(16).padStart(6, '0')}`;
const art = (name, pose = 0) => `style="background-image:url(${import.meta.env.BASE_URL}art/${name}.png);background-position-x:${pose * 100 / 3}%"`;
// Wings are a picture of their own, so that they can beat.
const picture = (id) => (GOBLINS[id].wings
  ? `<i class="winged alive ${id}"><b ${art('laurel_wing')}></b><b ${art('laurel_wing')}></b><i ${art(`goblin_${id}`, GOBLINS[id].pose)}></i></i>`
  : `<i class="alive ${id}" ${art(`goblin_${id}`, GOBLINS[id].pose)}></i>`);

export class Picker {
  // hud: for the browser's storage. onPlay(mode) starts the game.
  constructor(hud, onPlay, onChange) {
    this.hud = hud;
    const last = hud.load(SAVED);
    this.chosen = PLAYABLE.includes(last) ? last : PLAYABLE[0];
    this.mode = null;
    $('#goblins').innerHTML = PLAYABLE.map((id) => `<label style="--tint:${css(GOBLINS[id].tint)}">
      <input type="radio" name="goblin" value="${id}" aria-label="${safe(WORDS[id].name)}"><span>${picture(id)}</span></label>`).join('');
    $('#goblins').addEventListener('change', (e) => { this.show(e.target.value); onChange(); });
    const play = () => {
      if (!this.mode) return;
      const { mode, instead } = this;
      this.close();
      this.choose(this.chosen);
      if (instead) instead(this.chosen); else onPlay(mode);
    };
    $('#pickgo').addEventListener('click', play);
    $('#goblins').addEventListener('dblclick', play);
    $('#pickback').addEventListener('click', () => this.back());
    window.addEventListener('keydown', (e) => {
      if (!this.mode) return;
      if (e.code === 'Escape') this.back();
      else if (e.code === 'Enter' && e.target.name === 'goblin') { e.preventDefault(); play(); }
    });
  }

  // Remembered for next time.
  choose(id) { this.chosen = id; this.hud.save(SAVED, id); }

  // instead: for a game that is waiting for the choice already. Called with whichever goblin it is.
  open(mode, instead = null) {
    this.mode = mode;
    this.instead = instead;
    $('#start').hidden = true;
    $('#pick').hidden = false;
    const input = $(`#goblins [value=${this.chosen}]`);
    input.checked = true;
    this.show(this.chosen);
    input.focus();
  }

  close() { this.mode = this.instead = null; $('#pick').hidden = true; }
  back() {
    const { instead } = this;
    this.close();
    if (instead) instead(null); else $('#start').hidden = false;
  }

  show(id) {
    this.chosen = id;
    const { name, role, line, talents } = WORDS[id], { tint } = GOBLINS[id];
    $('#who').style.setProperty('--tint', css(tint));
    $('#who').innerHTML = `${picture(id)}<div><h3>${safe(name)}</h3><em>${safe(role)}</em><p>${safe(line)}</p>
      <ul>${talents.map((t) => `<li>${safe(t)}</li>`).join('')}</ul></div>`;
    $('#pickgo').textContent = `Play as ${nickname(id)}`;
  }
}
