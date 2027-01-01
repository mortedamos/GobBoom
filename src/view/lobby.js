// Multiplayer, before the game itself: the list of games, making or joining one,
// and the room where everyone gathers.
import { rude } from '../../server/profanity.js';
import { SKILLS, unmask } from '../data/bots.js';
import { PLAYABLE } from '../data/goblins.js';
import { Link, RELAY, listGames } from '../net/relay.js';
import { Table } from '../net/table.js';
import { Bots } from './bots.js';
import { hueOf } from './mates.js';

const $ = (s) => document.querySelector(s);
const NAME = 'gobboom.name';
const EVERY = 6_000;         // ms between looks at the list
const ASLEEP = 10 * 60_000;  // ms without a sign of life, and it stops looking: that keeps the server up
const safe = (words) => String(words).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const MODES = { coop: 'Co-op', cooprush: 'Co-op Boss Rush', versus: 'Vs.', puzzle: 'Vs. Puzzle' };
// The relay knows nothing of Vs. Puzzle: to it, that is a Vs. game somewhere called 'puzzle'.
const real = (mode) => (mode === 'puzzle' ? 'versus' : mode);
const about = ({ mode, friendly, terrain }) => (mode === 'versus' && terrain === 'puzzle' ? MODES.puzzle : mode === 'versus' ? MODES.versus : `${MODES[mode]} · Friendly fire ${friendly ? 'on' : 'off'}`);
const PROPER = /^[\p{L}\p{M}\p{N} _.'!?-]+$/u;           // as in server/rooms.js
export const NO = {
  bad: 'Something in there isn’t allowed.',
  banned: 'The server has shut out your connection for a while. Try again in 15 minutes.',
  build: 'That game is on another version of Gob-Boom! Reload the page and try again.',
  busy: 'The server is full of games. Try again later.',
  full: 'That game is full.',
  idle: 'Nobody did anything for 15 minutes, so the game was closed.',
  many: 'You already have two games open. Close one first.',
  missing: 'That game has gone.',
  name: 'Someone in there already has your name. Pick another.',
  password: 'Wrong password.',
  rude: 'Mind your language! Pick another name.',
  started: 'That game has already started.',
  taken: 'There’s already a game with that name.',
  tries: 'Too many tries. Wait ten minutes.',
  lost: 'Lost the connection to the server.',
};

export class Lobby {
  // picker: knows which goblin was played last. onClick: a sound for buttons.
  // onStart({ start, seat, send }): everyone is in. Returns what to call with all that follows.
  // onSong(name): what to play in here, and on the way out.
  constructor(hud, picker, onClick, onStart, onSong) {
    Object.assign(this, { hud, picker, onStart, onSong, play: null, link: null, bots: null, alone: false, pane: null, joining: null, timer: 0, looks: 0 });
    $('#multi').hidden = !RELAY;
    if (!RELAY) return;
    $('#myname').value = hud.load(NAME) || '';
    const on = (s, type, run) => $(s).addEventListener(type, run);
    on('#multi', 'click', () => { onClick(); this.open(); });
    on('#lobbyback', 'click', () => { onClick(); this.back(); });
    on('#newgame', 'click', () => { onClick(); this.alone = false; if (this.me()) this.show('new'); });
    on('#withbots', 'click', () => { onClick(); this.alone = true; this.show('new'); });
    on('#games', 'click', (e) => {
      const b = e.target.closest('[data-game]');
      if (!b || !this.me()) return;
      onClick();
      this.joining = b.dataset.game;
      this.show('join');
    });
    on('#newform', 'submit', (e) => { e.preventDefault(); this.make(); });
    on('#joinform', 'submit', (e) => {
      e.preventDefault();
      this.connect({ game: this.joining, password: $('#joinpass').value });
    });
    on('#newform', 'change', () => this.fire());
    on('#ready', 'click', () => {
      onClick();
      this.link?.send({ t: 'ready', ready: !this.mine?.ready });
    });
    on('#crew', 'click', (e) => {
      const b = e.target.closest('button');
      if (!b || !this.bots) return;
      onClick();
      const { add, skill, face, kick } = b.dataset;
      if (add) this.bots.add(); else if (skill) this.bots.harder(Number(skill)); else if (face) this.bots.other(Number(face)); else this.bots.drop(Number(kick));
    });
    on('#othergoblin', 'click', () => { onClick(); this.choose(); });
    on('#lobby', 'input', () => this.say(''));
    window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && this.pane && !$('#lobby').hidden) this.back(); });
    this.touched = Date.now();
    for (const type of ['pointermove', 'pointerdown', 'keydown']) window.addEventListener(type, () => { this.touched = Date.now(); }, { passive: true });
    this.fire();
  }

  open(words) {
    this.touched = Date.now();
    $('#start').hidden = true;
    $('#lobby').hidden = false;
    this.onSong('lobby');
    this.show('list', words);
  }

  // One step back, from wherever this is.
  back() {
    if (this.pane !== 'list') { this.hangUp(); this.show('list'); return; }
    this.pane = null;
    clearTimeout(this.timer);
    $('#lobby').hidden = true;
    $('#start').hidden = false;
    this.onSong('title');
  }
  hangUp() { if (this.picker.instead) this.picker.close(); this.bots?.leave(); this.link?.leave(); this.link = this.play = this.bots = null; this.busy(false); }

  show(pane, words = '') {
    this.pane = pane;
    for (const p of document.querySelectorAll('#lobby [data-pane]')) p.hidden = p.dataset.pane !== pane;
    $('#lobbytitle').textContent = { list: 'Multiplayer', new: this.alone ? 'Play with bots' : 'New game', join: `Join ${this.joining}`, room: this.game }[pane];
    $('#lobbyback').textContent = pane === 'room' ? 'Leave game' : 'Back';
    $('#newform').classList.toggle('alone', this.alone);
    $('#newgo').innerHTML = this.alone ? 'Next<small>Pick your goblin, then your bots</small>' : 'Start<small>Opens the game for friends to join</small>';
    this.say(words);
    clearTimeout(this.timer);
    this.looks++;
    for (const s of ['#newpass', '#joinpass']) if (pane !== 'room' && pane !== 'list') $(s).value = '';
    if (pane === 'list') this.look();
    // On a touch screen this would throw up the keyboard.
    if (!document.body.classList.contains('touch')) $({ list: '#newgame', new: this.alone ? '#newgo' : '#newname', join: '#joinpass', room: '#ready' }[pane]).focus();
  }
  say(words) { $('#lobbysay').textContent = words; }
  busy(on) { for (const b of document.querySelectorAll('#lobby form button')) b.disabled = on; }

  // ---- the list ----
  async look() {
    if (document.hidden || Date.now() - this.touched > ASLEEP) { this.timer = setTimeout(() => this.look(), 1000); return; }
    const look = ++this.looks;
    const slow = setTimeout(() => { if (look === this.looks && !this.shown) this.fill('<p>Waking the server. This can take half a minute…</p>'); }, 2500);
    if (!this.shown) this.fill('<p>Looking for games…</p>');
    let html;
    try {
      const games = await listGames();
      html = games.map((g) => `<button type="button" data-game="${safe(g.name)}" ${g.fits ? '' : 'disabled'}>
        <strong>${safe(g.name)}</strong><span>${g.players}/${g.seats}</span><small>${g.fits ? about(g) : 'Another version of Gob-Boom!'}</small></button>`).join('')
        || '<p>No games yet. Start one!</p>';
      if (look === this.looks) this.shown = true;
    } catch {
      html = '<p>Can’t reach the multiplayer server. Trying again…</p>';
      if (look === this.looks) this.shown = false;
    }
    clearTimeout(slow);
    if (look !== this.looks || this.pane !== 'list') return;
    this.fill(html);
    this.timer = setTimeout(() => this.look(), EVERY);
  }
  // Left alone when nothing has changed; otherwise the same game keeps the focus.
  fill(html) {
    if (html === this.html) return;
    this.html = html;
    const held = document.activeElement?.dataset?.game;
    $('#games').innerHTML = html;
    if (held) [...document.querySelectorAll('#games button')].find((b) => b.dataset.game === held)?.focus();
  }

  // ---- making and joining ----
  // What is wrong with a name, if anything.
  wrong(name, what) {
    if (!name) return `Give ${what} a name first.`;
    if (!PROPER.test(name)) return 'Names can only have letters, numbers, spaces and _ . \' ! ? -';
    return rude(name) ? NO.rude : '';
  }
  // Who is playing, or null if they still have to say.
  me() {
    const name = $('#myname').value.trim();
    const wrong = this.wrong(name, 'yourself');
    if (wrong) { this.say(wrong); $('#myname').focus(); return null; }
    this.hud.save(NAME, name);
    return { name, goblin: this.picker.chosen };
  }
  // Rivals' bombs always hurt, so there is nothing to choose.
  fire() {
    const { value } = $('#newform').elements.mode;
    const vs = real(value) === 'versus';
    const box = $('#friendly');
    if (vs && !box.disabled) this.wanted = box.checked;
    if (vs) box.checked = true; else if (box.disabled) box.checked = this.wanted;
    box.disabled = vs;
    $('#firenote').textContent = value === 'puzzle' ? 'No use here: everyone has their own room. Destroy things to send more to your rival. First through five rooms wins' : vs ? 'Always on in Vs. Last goblin standing wins the round, first to two wins the match' : box.checked ? 'Your bombs, and whatever they set off, hurt your team' : 'Your bombs can’t hurt your team';
  }
  make() {
    if (this.alone) { this.solo(); return; }
    const game = $('#newname').value.trim();
    const wrong = this.wrong(game, 'the game');
    if (wrong) { this.say(wrong); $('#newname').focus(); return; }
    const mode = $('#newform').elements.mode.value;
    this.kind = mode;
    this.connect({ game, password: $('#newpass').value, create: true, mode: real(mode), friendly: $('#friendly').checked });
  }
  // Nobody but this player and some bots: no name, no password and no relay.
  solo() {
    const kind = $('#newform').elements.mode.value;
    this.hangUp();
    this.kind = kind;
    const mode = real(kind);
    const table = new Table({ name: 'Play with bots', mode, friendly: mode === 'versus' || $('#friendly').checked, terrain: kind === 'puzzle' ? 'puzzle' : null });
    const typed = $('#myname').value.trim();
    const me = { name: typed && !this.wrong(typed, 'yourself') ? typed : 'You', goblin: this.picker.chosen };
    const link = table.sit(me, (m) => { if (link === this.link) this.hear(m); });
    this.link = link;
    this.invite((hello, on) => table.sit(hello, on));
    this.bots.add();
  }
  invite(sit) { this.bots = new Bots(sit, (why) => this.say(NO[why] || NO.bad)); }
  connect(hello) {
    const me = this.me();
    if (!me) return;
    if (hello.password.length < 4) { this.say('The password needs at least 4 letters.'); return; }
    this.hangUp();
    this.busy(true);
    this.say('Connecting…');
    const link = new Link({ ...hello, ...me }, (m) => { if (link === this.link) this.hear(m); });
    this.link = link;
    // Bots come from whoever made the game.
    if (hello.create) this.invite((bot, on) => new Link({ game: hello.game, password: hello.password, ...bot }, on));
  }

  // ---- from the relay ----
  hear(m) {
    if (this.play) { this.play(m); return; }
    if (m.t === 'joined') {
      Object.assign(this, { game: m.game, seat: m.seat, started: false });
      this.busy(false);
      this.show('room');
      if (m.created && this.kind === 'puzzle') this.link.send({ t: 'setup', mode: 'versus', friendly: true, terrain: 'puzzle' });
      this.choose();
    } else if (m.t === 'lobby') this.room(m);
    else if (m.t === 'start') {
      const { link } = this;
      this.started = true;
      this.pane = null;
      clearTimeout(this.timer);
      $('#lobby').hidden = true;
      const bots = this.bots?.start(m.terrain === 'puzzle') || [];
      this.play = this.onStart({ bots, start: m, seat: this.seat, send: (act) => link.send({ t: 'act', act }) });
    } else if (m.t === 'no' || m.t === 'lost') {
      const words = NO[m.why || m.t] || NO.bad;
      if (m.t === 'lost' && this.picker.instead) { this.picker.close(); $('#lobby').hidden = false; }
      if (this.pane === 'room' && m.t === 'no') { this.say(words); return; }
      this.bots?.leave();
      this.link = this.bots = null;
      this.busy(false);
      if (this.pane === 'room' || m.why === 'missing') this.show('list', words); else this.say(words);
    }
  }

  // Which goblin to be, once in the room. Nobody can start without you meanwhile.
  choose() {
    const { link } = this;
    link.send({ t: 'ready', ready: false });
    $('#lobby').hidden = true;
    this.picker.open('room', (id) => {
      $('#lobby').hidden = false;
      if (id && link === this.link) link.send({ t: 'ready', ready: false, goblin: id });
      if (!document.body.classList.contains('touch')) $('#ready').focus();
    });
  }

  room({ players: seated, host, mode, friendly, terrain }) {
    const players = seated.map(unmask);
    if (this.bots) this.bots.players = players;
    const held = document.activeElement?.closest('#crew button');
    const [what, which] = held ? Object.entries(held.dataset)[0] : [];
    this.mine = players.find((p) => p.seat === this.seat);
    $('#roomabout').textContent = about({ mode, friendly, terrain });
    $('#crew').innerHTML = [0, 1, 2, 3].map((seat) => {
      const p = players.find((q) => q.seat === seat);
      if (!p) return this.bots ? `<button type="button" class="free" data-add="${seat + 1}"><i>+</i><strong>Add a bot</strong><small></small></button>` : '<div class="free"><i></i><strong>Free</strong><small></small></div>';
      const url = `url(${import.meta.env.BASE_URL}art/goblin_${p.goblin}.png)`;
      const hue = hueOf(players.map((q) => q.goblin), p.goblin, seat);
      const dye = hue === null ? '' : `;--dye:#${hue.toString(16)};mask-image:${url}" class="dyed`;
      const art = PLAYABLE.includes(p.goblin) ? `style="background-image:${url}${dye}"` : '';
      const how = !p.here ? 'Away' : p.ready ? 'Ready' : seat === host ? 'Host' : 'Not ready';
      if (p.bot) {
        const own = this.bots?.at(seat);
        const name = safe(p.name);
        const face = `<i ${art}></i>`;
        const level = SKILLS[p.bot].name;
        return `<div class="set bot">${own ? `<button type="button" class="face" data-face="${seat}" aria-label="Another goblin for ${name}">${face}</button><button type="button" class="kick" data-kick="${seat}" aria-label="Remove ${name}">×</button>` : face}<strong>${name}</strong>${own ? `<button type="button" class="skill ${p.bot}" data-skill="${seat}" aria-label="Skill of ${name}: ${level}. Change it">${level}</button>` : `<small>${level}</small>`}</div>`;
      }
      return `<div class="${p.ready ? 'set' : ''}"><i ${art}></i><strong>${safe(p.name)}</strong><small>${how}</small></div>`;
    }).join('');
    if (what) ($(`#crew [data-${what}="${which}"]`) || $('#crew button'))?.focus();
    if (this.started) return;
    // The relay starts the game once everybody is ready. The host goes last.
    const hosting = host === this.seat;
    const others = players.filter((p) => p.seat !== host);
    const all = others.length > 0 && others.every((p) => p.ready);
    const button = $('#ready');
    button.disabled = hosting && !all && !this.mine.ready;
    button.textContent = hosting ? (this.mine.ready ? 'Wait, not yet' : 'Start') : this.mine.ready ? 'Not ready after all' : 'I’m ready';
    this.say(!others.length ? (this.alone ? 'Add a bot to play with.' : 'Waiting for friends. Tell them the game’s name and password, or add bots.')
      : !all ? 'Waiting for everyone to be ready.' : hosting ? (this.bots?.list.length ? 'Tap a bot’s skill to change it.' : 'Everyone’s ready!') : 'Waiting for the host to start.');
  }
}
