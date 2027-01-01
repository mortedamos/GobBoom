// The Sandbox: a plan of a level seen from above, painted on a tile at a time with whatever
// is picked from the box, then played, or saved to a file for somebody else to play.
import { MOST_FOES, SIZE, newLevel, readLevel } from '../data/levels.js';
import { BOSSES, MONSTERS } from '../data/bosses.js';
import { GADGETS, WAYS } from '../data/gadgets.js';
import { PLAYABLE } from '../data/goblins.js';
import { EXPLOSIVES, TERRAINS } from '../data/tuning.js';
import { fromFile, toFile } from '../saves.js';
import { WORDS } from './words.js';

const $ = (s) => document.querySelector(s);
const KEPT = 'gobboom.level';
const NAMES = { knight: 'Knight', dwarf: 'Dwarf', wizard: 'Wizard', archer: 'Archer', longbow: 'Longbow', trouble: 'Troublemaker', ice: 'Ice elemental', flame: 'Fire elemental', titan: 'Titan' };
// [id, what it does, name]. Letters are ground, as in levels.js.
const BOX = [
  ['Ground', [['.', 'ground', 'Floor'], [' ', 'ground', 'No floor'], ['~', 'ground', 'Water'], ['=', 'ground', 'Bridge'], ['>', 'belt', 'Belt'], ['go', 'start', 'Goblin']]],
  ['Things', [['T', 'ground', 'Tall'], ['C', 'ground', 'Small'], ['W', 'ground', 'Wall'], ['1x1', 'hut', 'Hut 1×1'], ['2x1', 'hut', 'Hut 2×1'], ['1x2', 'hut', 'Hut 1×2'], ['2x2', 'hut', 'Hut 2×2'], ['3x2', 'hut', 'Hut 3×2'], ['2x3', 'hut', 'Hut 2×3'], ['4', 'ground', 'd4'], ['6', 'ground', 'd6'], ['8', 'ground', 'd8'], ['2', 'ground', 'd20']]],
  ['Bombs', ['keg', 'gob', 'cross', 'barrel', 'fire', 'firework'].map((id) => [id, 'bomb', EXPLOSIVES[id].name])],
  ['Gadgets', Object.entries(GADGETS).map(([id, { name }]) => [id, 'gadget', name])],
  ['Enemies', Object.entries(NAMES).map(([id, name]) => [id, 'foe', name])],
  ['Goblins', PLAYABLE.map((id) => [id, 'foe', WORDS[id].name.split(' ').at(-1)])],
  ['Monsters', Object.keys(MONSTERS).map((id) => [id, 'foe', { oak: 'Awakened Oak', bombard: 'Bombard Bob' }[id] || id[0].toUpperCase() + id.slice(1)])],
];
const TOOLS = new Map(BOX.flatMap(([, list]) => list.map(([id, does, name]) => [`${does}:${id}`, { id, does, name }])));
// The tiles a gadget takes up.
const spanOf = ({ type, x, y, dir }) => [[x, y], ...(type === 'seesaw' ? [[x + WAYS[dir][0], y + WAYS[dir][1]]] : [])];
const TURN = { '>': 'v', v: '<', '<': '^', '^': '>' };
const FLOORS = { meadow: '#74a34a', winter: '#d9e4f0', graveyard: '#66734f', jungle: '#98997a', castle: '#a5a0b3', tavern: '#b88e62', ship: '#d0b286', dungeon: '#8480a0', factory: '#a8a09e', tabletop: '#eee1be' };

export class Sandbox {
  // game: { hud, click(), play(level), song(), menu(), icons(terrain), faces }: faces are the enemies'
  // pictures, four poses side by side; icons gives pictures of the things in a terrain.
  constructor(game) {
    this.game = game;
    let kept = null;
    try { kept = readLevel(JSON.parse(game.hud.load(KEPT))); } catch { /* start afresh */ }
    this.level = kept || newLevel();
    this.tool = TOOLS.get('ground:W');
    this.canvas = $('#plan');
    this.undone = [];
    $('#terrains').innerHTML = TERRAINS.map((t) => `<option value="${t}">${t[0].toUpperCase()}${t.slice(1)}</option>`).join('');
    $('#terrains').addEventListener('change', (e) => { this.change(() => { this.level.terrain = e.target.value; }); this.box(); });
    $('#levelname').addEventListener('input', (e) => { this.level.name = e.target.value.slice(0, 30); this.keep(); });
    $('#levelname').addEventListener('keydown', (e) => e.stopPropagation());
    for (const b of document.querySelectorAll('[data-size]')) b.addEventListener('click', () => { const [axis, by] = b.dataset.size; this.resize(axis === 'w' ? Number(`${by}1`) : 0, axis === 'h' ? Number(`${by}1`) : 0); });
    $('#box').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tool]');
      if (!b) return;
      game.click();
      this.tool = TOOLS.get(b.dataset.tool);
      this.mark();
    });
    const paint = (e) => {
      const box = this.canvas.getBoundingClientRect();
      const [x, y] = [Math.floor((e.clientX - box.left) / box.width * this.w), Math.floor((e.clientY - box.top) / box.height * this.h)];
      if (x < 0 || y < 0 || x >= this.w || y >= this.h || this.last?.join() === `${x},${y}`) return;
      const first = !this.last;
      const [a, b] = this.last || [x, y];
      this.last = [x, y];
      if (first) this.remember();
      // Every tile on the way there too, however fast the hand.
      const n = this.tool.does === 'hut' ? 1 : Math.max(1, Math.abs(x - a), Math.abs(y - b));
      for (let i = 1; i <= n; i++) this.put(Math.round(a + (x - a) * i / n), Math.round(b + (y - b) * i / n), e.buttons === 2 || e.button === 2, first);
    };
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); this.canvas.setPointerCapture(e.pointerId); this.last = null; paint(e); });
    this.canvas.addEventListener('pointermove', (e) => { if (e.buttons) paint(e); });
    $('#undo').addEventListener('click', () => { game.click(); const was = this.undone.pop(); if (was) { this.level = JSON.parse(was); this.show(); } });
    $('#wipe').addEventListener('click', () => { game.click(); this.remember(); this.level = { ...newLevel(this.level.terrain), name: this.level.name }; this.show(); });
    $('#playlevel').addEventListener('click', () => { game.click(); this.play(this.level, true); });
    $('#savelevel').addEventListener('click', async () => {
      game.click();
      try { const name = await toFile(readLevel(this.level)); this.say(name ? `Saved as ${name}. Anyone can open it here or from Load Game.` : ''); } catch { this.say('This browser wouldn’t save the file.'); }
    });
    $('#openlevel').addEventListener('click', async () => {
      game.click();
      try {
        const found = await fromFile();
        if (!found) return;
        if (found.kind !== 'level') { this.say('That is a saved game. Open it from Load Game.'); return; }
        this.remember();
        this.level = found;
        this.show();
        this.say(`Opened ${found.name}.`);
      } catch (e) { this.say(e.message); }
    });
    $('#leavebuild').addEventListener('click', () => { game.click(); this.close(); game.menu(); });
    for (const [id, face] of Object.entries(game.faces)) if (face) this.faces[id] = face;
  }
  faces = {};
  get w() { return this.level.rows[0].length; }
  get h() { return this.level.rows.length; }

  open() { $('#build').hidden = false; $('#start').hidden = true; this.game.song(); this.show(); }
  close() { $('#build').hidden = true; }
  // own: it is the one being built, so the way back leads here.
  play(level, own = false) { const good = readLevel(level); if (!good) return; this.close(); this.own = own; this.game.play(good); }

  show() {
    $('#terrains').value = this.level.terrain;
    $('#levelname').value = this.level.name;
    this.say('');
    this.box();
    this.keep();
  }
  say(words) { $('#buildsay').textContent = words; }
  keep() { this.game.hud.save(KEPT, JSON.stringify(this.level)); this.draw(); }
  remember() { this.undone.push(JSON.stringify(this.level)); if (this.undone.length > 40) this.undone.shift(); }
  change(how) { this.remember(); how(); this.keep(); }

  // ---- the box ----
  box() {
    this.icons = this.game.icons(this.level.terrain);
    this.pictures = {};
    $('#box').innerHTML = BOX.map(([title, list]) => `<h3>${title}</h3><div>${list.map(([id, does, name]) => `<button data-tool="${does}:${id === '>' ? '&gt;' : id}" title="${GADGETS[id]?.blurb || name}"><canvas width="56" height="56"></canvas><small>${name}</small></button>`).join('')}</div>`).join('');
    for (const b of document.querySelectorAll('[data-tool]')) {
      const { id, does } = TOOLS.get(b.dataset.tool);
      const g = b.querySelector('canvas').getContext('2d');
      const show = () => { g.clearRect(0, 0, 56, 56); this.stamp(g, does, id, 0, 0, 56); };
      show();
      this.waiting = this.waiting || new Set();
      this.waiting.add(show);
    }
    this.mark();
  }
  mark() { for (const b of document.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed', TOOLS.get(b.dataset.tool) === this.tool); }
  picture(id) {
    const src = this.icons[id];
    if (!src) return null;
    if (!this.pictures[id]) {
      const i = this.pictures[id] = new Image();
      i.onload = () => { this.draw(); for (const f of this.waiting || []) f(); };
      i.src = src;
    }
    return this.pictures[id].complete ? this.pictures[id] : null;
  }

  // ---- drawing ----
  stamp(g, does, id, x, y, s) {
    const floor = () => { g.fillStyle = FLOORS[this.level.terrain]; g.fillRect(x, y, s, s); };
    const icon = (name, k = 1) => { const i = this.picture(name); if (i) g.drawImage(i, x + s * (1 - k) / 2, y + s * (1 - k) / 2, s * k, s * k); };
    if (does === 'ground' || does === 'belt') {
      if (id === ' ') { g.fillStyle = '#1b1220'; g.fillRect(x, y, s, s); return; }
      if (id === '~' || id === '=') { g.fillStyle = this.level.terrain === 'winter' ? '#a9d3ea' : '#3f93bb'; g.fillRect(x, y, s, s); }
      else floor();
      if (id === '=') { g.fillStyle = '#9a6d40'; for (let i = 0; i < 4; i++) g.fillRect(x + s * (0.06 + i * 0.23), y + s * 0.12, s * 0.19, s * 0.76); }
      if (TURN[id]) {
        g.save(); g.translate(x + s / 2, y + s / 2); g.rotate({ '>': 0, v: Math.PI / 2, '<': Math.PI, '^': -Math.PI / 2 }[id]);
        g.fillStyle = '#4b4756'; g.fillRect(-s / 2, -s * 0.42, s, s * 0.84); g.strokeStyle = '#ffcf5c'; g.lineWidth = s * 0.1; g.beginPath(); g.moveTo(-s * 0.13, -s * 0.24); g.lineTo(s * 0.15, 0); g.lineTo(-s * 0.13, s * 0.24); g.stroke(); g.restore();
      }
      if ('TCW2468'.includes(id)) icon(id, 1.05);
      return;
    }
    if (does === 'hut') {
      const [w, h] = id.split('x').map(Number);
      const k = s / Math.max(w, h, 1);
      const [X, Y, W, H] = [x + (s - w * k) / 2 + k * 0.06, y + (s - h * k) / 2 + k * 0.06, w * k - k * 0.12, h * k - k * 0.12];
      g.fillStyle = '#b4503c'; g.fillRect(X, Y, W, H); g.fillStyle = '#8f3a2c'; g.fillRect(X, Y + H / 2, W, H / 2);
      g.strokeStyle = '#2a1b2e'; g.lineWidth = 2; g.strokeRect(X, Y, W, H); g.beginPath(); g.moveTo(X, Y + H / 2); g.lineTo(X + W, Y + H / 2); g.stroke();
      return;
    }
    if (does === 'bomb') { icon(id); return; }
    if (does === 'gadget') { icon(id, 1.05); return; }
    const face = this.faces[does === 'start' ? 'start' : id];
    if (!face) return;
    const [fw, fh] = [face.width / 4, face.height];
    const k = Math.min(s / fw, s / fh) * 1.1;
    g.drawImage(face, 0, 0, fw, fh, x + (s - fw * k) / 2, y + s - fh * k, fw * k, fh * k);
  }
  draw() {
    if ($('#build').hidden) return;
    const s = 48;
    const { level, canvas } = this;
    canvas.width = this.w * s; canvas.height = this.h * s;
    canvas.style.setProperty('--w', this.w); canvas.style.setProperty('--h', this.h);
    const g = canvas.getContext('2d');
    level.rows.forEach((row, y) => [...row].forEach((c, x) => this.stamp(g, 'ground', '.', x * s, y * s, s) || this.stamp(g, 'ground', c, x * s, y * s, s)));
    g.strokeStyle = 'rgba(42,27,46,.28)'; g.lineWidth = 1;
    for (let x = 0; x <= this.w; x++) { g.beginPath(); g.moveTo(x * s, 0); g.lineTo(x * s, canvas.height); g.stroke(); }
    for (let y = 0; y <= this.h; y++) { g.beginPath(); g.moveTo(0, y * s); g.lineTo(canvas.width, y * s); g.stroke(); }
    for (const h of level.huts) { g.save(); const m = Math.max(h.w, h.h) * s; g.translate(h.x * s + (h.w * s - m) / 2, h.y * s + (h.h * s - m) / 2); this.stamp(g, 'hut', `${h.w}x${h.h}`, 0, 0, m); g.restore(); }
    for (const o of level.gadgets) this.gadget(g, o, s);
    for (const b of level.bombs) this.stamp(g, 'bomb', b.type, b.x * s, b.y * s, s);
    for (const f of level.foes) this.stamp(g, 'foe', f.type, f.x * s, f.y * s, BOSSES[f.type]?.wide ? 2 * s : s);
    this.stamp(g, 'start', 'go', level.start[0] * s, level.start[1] * s, s);
  }

  // Seen from above, with an arrow for the way it faces.
  gadget(g, { type, x, y, dir }, s) {
    const long = type === 'seesaw';
    const [dx, dy] = WAYS[dir];
    g.save();
    g.translate((x + 0.5 + (long ? dx / 2 : 0)) * s, (y + 0.5 + (long ? dy / 2 : 0)) * s);
    if (long) {
      g.rotate(dir * Math.PI / 2);
      g.fillStyle = '#b07a48'; g.strokeStyle = '#2a1b2e'; g.lineWidth = 2;
      g.fillRect(-s * 0.92, -s * 0.28, s * 1.84, s * 0.56); g.strokeRect(-s * 0.92, -s * 0.28, s * 1.84, s * 0.56);
      g.fillStyle = '#e0703a'; for (const k of [-0.62, 0.62]) { g.beginPath(); g.arc(k * s, 0, s * 0.2, 0, 7); g.fill(); }
      g.fillStyle = '#565b6e'; g.fillRect(-s * 0.06, -s * 0.34, s * 0.12, s * 0.68);
    } else if (type === 'bumper') {
      g.rotate((dir % 2 ? 1 : -1) * Math.PI / 4);
      g.fillStyle = '#d8406e'; g.strokeStyle = '#2a1b2e'; g.lineWidth = 2; g.fillRect(-s * 0.5, -s * 0.13, s, s * 0.26); g.strokeRect(-s * 0.5, -s * 0.13, s, s * 0.26);
    } else if (type === 'powder') {
      g.fillStyle = '#4a4452'; for (const [a, b, r] of [[0, 0, 0.17], [0.16, 0.12, 0.1], [-0.16, 0.1, 0.09], [0.05, -0.18, 0.1]]) { g.beginPath(); g.arc(a * s, b * s, r * s, 0, 7); g.fill(); }
    } else this.stamp(g, 'gadget', type, -s / 2, -s / 2, s);
    if (['catapult', 'cannon', 'pipe'].includes(type)) {
      g.rotate(dir * Math.PI / 2);
      g.fillStyle = '#ffcf5c'; g.strokeStyle = '#2a1b2e'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(s * 0.5, 0); g.lineTo(s * 0.26, -s * 0.17); g.lineTo(s * 0.26, s * 0.17); g.closePath(); g.fill(); g.stroke();
    }
    g.restore();
  }

  // ---- changing it ----
  clearAt(x, y) {
    const { level } = this;
    level.huts = level.huts.filter((h) => x < h.x || y < h.y || x >= h.x + h.w || y >= h.y + h.h);
    for (const k of ['foes', 'bombs']) level[k] = level[k].filter((o) => o.x !== x || o.y !== y);
    level.gadgets = level.gadgets.filter((o) => !spanOf(o).some(([a, b]) => a === x && b === y));
  }
  set(x, y, c) { this.level.rows[y] = this.level.rows[y].slice(0, x) + c + this.level.rows[y].slice(x + 1); }
  put(x, y, rub, first) {
    const { level } = this;
    const { id, does } = rub ? { id: '.', does: 'ground' } : this.tool;
    const [sx, sy] = level.start;
    const here = level.rows[y][x];
    const [wide, deep] = does === 'hut' ? [Number(id[0]), Number(id[2])] : does === 'foe' && BOSSES[id]?.wide ? [2, 2] : [1, 1];
    const cells = Array.from({ length: wide * deep }, (_, i) => [x + (i % wide), y + Math.floor(i / wide)]);
    if (cells.some(([a, b]) => a >= this.w || b >= this.h)) { this.say('No room for that there.'); return; }
    // The goblin keeps its place, whatever is painted over it.
    if (does !== 'start' && cells.some(([a, b]) => a === sx && b === sy)) { if (first) this.say('Move the goblin first.'); return; }
    if (does === 'foe' && level.foes.length >= MOST_FOES && !level.foes.some((f) => f.x === x && f.y === y)) { this.say(`${MOST_FOES} enemies is the most a level can hold.`); return; }
    this.say('');
    if (old && !first) return;
    for (const c of cells) this.clearAt(...c);
    level.gadgets = [...new Set([...level.gadgets, ...under])];
    // A click on a gadget already there turns it instead. Bombs and enemies may stand on the flat ones.
    const old = does === 'gadget' && level.gadgets.find((o) => o.type === id && spanOf(o).some(([a, b]) => a === x && b === y));
    const under = ['bomb', 'foe'].includes(does) ? level.gadgets.filter((o) => ['seesaw', 'catapult', 'powder'].includes(o.type)) : [];
    const keepBelt = does === 'bomb' && TURN[here];
    if (does === 'ground') this.set(x, y, id);
    else if (does === 'belt') this.set(x, y, first && TURN[here] ? TURN[here] : this.turned || '>');
    else {
      for (const [a, b] of cells) if (!keepBelt) this.set(a, b, '.');
      if (does === 'gadget') {
        // The next way round that there is room for.
        const fits = (dir) => spanOf({ type: id, x: old?.x ?? x, y: old?.y ?? y, dir }).every(([a, b]) => a >= 0 && b >= 0 && a < this.w && b < this.h && (a !== sx || b !== sy));
        const dir = [0, 1, 2, 3].map((i) => ((old ? old.dir + 1 : this.way || 0) + i) % 4).find(fits);
        if (dir === undefined) { this.say('No room for that there.'); this.keep(); return; }
        this.way = dir;
        const made = { type: id, x: old?.x ?? x, y: old?.y ?? y, dir };
        for (const c of spanOf(made)) { this.clearAt(...c); this.set(...c, '.'); }
        level.gadgets.push(made);
        if (id === 'pipe') this.say(level.gadgets.filter((o) => o.type === 'pipe').length % 2 ? 'Now put down the other end of the pipe.' : '');
      } else if (does === 'hut') level.huts.push({ x, y, w: Number(id[0]), h: Number(id[2]) });
      else if (does === 'start') level.start = [x, y];
      else level[does === 'foe' ? 'foes' : 'bombs'].push({ type: id, x, y });
    }
    // Belts painted in one go all run the same way as the first.
    if (does === 'belt') this.turned = level.rows[y][x];
    this.keep();
  }
  resize(dw, dh) {
    const [w, h] = [this.w + dw, this.h + dh].map((n) => Math.max(SIZE.least, Math.min(SIZE.most, n)));
    if (w === this.w && h === this.h) return;
    this.game.click();
    this.change(() => {
      const { level } = this;
      level.rows = Array.from({ length: h }, (_, y) => (level.rows[y] || '').padEnd(w, '.').slice(0, w));
      level.start = [Math.min(w - 1, level.start[0]), Math.min(h - 1, level.start[1])];
      this.clearAt(...level.start);
      this.set(...level.start, '.');
      level.huts = level.huts.filter((o) => o.x + o.w <= w && o.y + o.h <= h);
      for (const k of ['foes', 'bombs']) level[k] = level[k].filter((o) => o.x < w && o.y < h);
      level.gadgets = level.gadgets.filter((o) => spanOf(o).every(([a, b]) => a < w && b < h));
    });
  }
}
