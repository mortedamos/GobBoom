import { GOBLINS, PLAYABLE } from '../data/goblins.js';

// The title, writ large, before the menu. Every so often one of the goblins leans in
// from a corner, has a snigger at the player and ducks out again.
const FIRST = [8, 16];                 // seconds until the first one
const REST = [25, 50];                 // and between the others
const OUT = -0.12;                     // how much of the picture shows, along the way it leans
const IN = 0.62;
// Of the corners: left and top as fractions, and the way the head points in degrees.
const CORNERS = [
  { x: 0, y: 1, lean: 34 }, { x: 1, y: 1, lean: -34 },
  { x: 0, y: 0, lean: 142 }, { x: 1, y: 0, lean: -142 },     // hanging by the toes
];
// The first click or key starts the music, since browsers allow no sound before one. A moment
// later explosions go off behind the title and knock its letters loose, and then comes the menu.
const HUSH = 1600;                     // milliseconds of music before the first bang
const ADMIRE = 4600;                   // and from the last one to the menu
const GAP = 170;                       // and from one bang to the next
// Which letter each bang goes off behind, how far below its middle (of the letter's
// height), and the size of it in tiles.
const BANGS = [{ at: 1, down: 0.55, size: 2 }, { at: 3, down: -0.5, size: 1 }, { at: 5, down: 0.6, size: 2 }, { at: 7, down: -0.1, size: 2 }];
// How each letter of the name ends up: degrees of turn, then right and down in ems.
const LOOSE = [[-15, -0.05, 0.05], [14, 0, -0.08], [-12, -0.02, 0.07], [11, 0.01, -0.05], [-19, 0, 0.08], [17, 0, -0.08], [15, 0.01, 0.01], [20, 0.02, -0.05]];
// One of them, a different one each time, is left hanging by a top corner. It slips, swings,
// settles, slips further, hauls itself back up and starts again: seconds, degrees past where
// it came to rest, and how far it has dropped in ems.
const TEETER = [[0, 0, 0], [0.3, 5, 0], [0.5, 40, 0.03], [0.82, 16, 0.02], [1.12, 34, 0.03], [1.42, 21, 0.03], [1.7, 29, 0.03], [2, 25, 0.03],
  [2.15, 52, 0.08], [2.5, 22, 0.06], [2.85, 45, 0.08], [3.2, 29, 0.07], [3.55, 39, 0.08], [3.9, 34, 0.07],
  [4.3, 17, 0.03], [4.45, 22, 0.04], [4.9, 0, 0]];
const FALLS = 0.5;                     // how often it loses its grip instead
const SNAP = 10;                       // and at which of those moments
const FALL = 850;                      // milliseconds to drop out of sight
const ART = `${import.meta.env.BASE_URL}art/`;
const between = ([a, b]) => a + Math.random() * (b - a);
const oneOf = (list, not) => { const rest = list.filter((x) => x !== not); return rest[Math.floor(Math.random() * rest.length)]; };
const at = (shown, more = '') => ({ transform: `translateY(${-shown * 100}%) ${more}` });

const pose = (i, much = 1, up = 0) => {
  const [turn, x, y] = LOOSE[i];
  return { transform: `translate(${x * much}em, ${y * much - up}em) rotate(${turn * much}deg)` };
};

export class Splash {
  // onLight: start the sound; resolves once it can be heard. onLeave: bring on the menu.
  // onBang(x, y, size, n): the nth explosion, behind that spot on the page.
  // onSlip(gone): the loose letter lost some of its grip, or all of it.
  constructor({ onLight, onLeave, onBang, onSlip }) {
    this.root = document.querySelector('#splash');
    this.box = this.root.querySelector('.peek');
    this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    Object.assign(this, { onLight, onLeave, onBang, onSlip });
    this.open = true;
    this.lit = false;
    this.root.classList.add('ready');
    this.root.addEventListener('click', () => this.press());
    window.addEventListener('keydown', (e) => {
      if (!this.open || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(F\d+|Tab|Shift.*|Control.*|Alt.*|Meta.*|CapsLock)$/.test(e.code)) return;
      e.preventDefault();
      this.press();
    });
    this.wait(FIRST);
    this.letters = this.spell();
    this.loose = Math.floor(Math.random() * this.letters.length);
    this.falls = Math.random() < FALLS;
    // It hangs from the corner that is already the higher of the two.
    const [rim, face] = this.letters[this.loose];
    for (const b of [rim, face]) b.style.transformOrigin = `${LOOSE[this.loose][0] > 0 ? 10 : 90}% ${/[a-z]/.test(b.textContent) && b.textContent !== 'b' ? 38 : 20}%`;
    if (this.calm.matches) this.letters.forEach((pair, i) => pair.forEach((b) => Object.assign(b.style, pose(i))));
  }

  // Once to light the fuse. Again, and it's straight to the menu.
  press() {
    if (this.lit || this.calm.matches) { this.leave(); return; }
    this.lit = true;
    this.root.classList.remove('ready');
    this.knock(this.letters);
  }

  // Splits the name into letters that can move. Each is there twice, all the outlines
  // lying under all the faces, so that no letter's outline cuts into its neighbour.
  spell() {
    const letters = [];
    for (const word of this.root.querySelectorAll('.logo > *')) {
      const layers = ['rim', 'face'].map((kind) => {
        const layer = Object.assign(document.createElement('span'), { className: kind });
        layer.append(...[...word.textContent].map((c) => Object.assign(document.createElement('b'), { textContent: c })));
        return layer;
      });
      word.replaceChildren(...layers);
      [...layers[0].children].forEach((rim, i) => letters.push([rim, layers[1].children[i]]));
    }
    return letters;
  }

  async knock(letters) {
    const pause = (ms) => new Promise((done) => setTimeout(done, ms));
    await Promise.all([this.onLight(), ...[...this.root.querySelectorAll('.logo > *')].flatMap((w) => w.getAnimations()).filter((a) => a.animationName === 'slam').map((a) => a.finished.catch(() => {}))]);       // cut short if the player is already off to the menu
    await pause(HUSH);
    for (const [n, { at: near, down, size }] of BANGS.entries()) {
      if (!this.open) return;
      const box = letters[near][1].getBoundingClientRect();
      this.onBang(box.left + box.width / 2, box.top + box.height * (0.5 + down), size, n + 1);
      // The letters on either side of the bang jump, and come down crooked.
      for (const i of [near - 1, near]) {
        const frames = [{ transform: 'none' }, { ...pose(i, 1.9, 0.19), offset: 0.24 }, { ...pose(i, 0.3, -0.02), offset: 0.52 }, { ...pose(i, 1.3), offset: 0.74 }, pose(i)];
        for (const b of letters[i]) b.animate(frames, { duration: 760, easing: 'ease-out', fill: 'forwards' });
      }
      await pause(GAP);
    }
    setTimeout(() => this.open && this.teeter(letters[this.loose]), 760 - GAP);
    await pause(ADMIRE);
    this.leave();
  }

  teeter(pair) {
    const [turn, x, y] = LOOSE[this.loose];
    const way = Math.sign(turn);
    const steps = this.falls ? TEETER.slice(0, SNAP + 1) : TEETER;
    const long = steps.at(-1)[0];
    const put = (more, drop) => ({ transform: `translate(${x}em, ${y + drop}em) rotate(${turn + way * more}deg)` });
    // In front of its neighbours, outline and all, now that it swings across them.
    pair[0].parentNode.parentNode.style.zIndex = 1;
    pair.forEach((b, i) => Object.assign(b.style, { position: 'relative', zIndex: i + 1 }));
    const frames = steps.map(([t, more, drop]) => ({ offset: t / long, easing: 'ease-in-out', ...put(more, drop) }));
    const swings = pair.map((b) => b.animate(frames, { duration: long * 1000, iterations: this.falls ? 1 : Infinity, fill: 'forwards' }));
    for (const t of [0.35, 2]) setTimeout(() => this.open && this.onSlip(false), t * 1000);
    if (!this.falls) return;
    swings[0].finished.then(() => {
      if (!this.open) return;
      const [, more, drop] = steps.at(-1);
      const far = innerHeight * 1.3 / parseFloat(getComputedStyle(pair[0]).fontSize);
      // Steadily faster, as falling things are.
      for (const b of pair) b.animate([put(more, drop), put(more + 150, drop + far)], { duration: FALL, easing: 'cubic-bezier(.33, 0, .67, .33)', fill: 'forwards' });
      this.onSlip(true);
    }, () => {});
  }

  wait(range) { this.timer = setTimeout(() => this.peek(), between(range) * 1000); }

  leave() {
    if (!this.open) return;
    this.close();
    this.onLeave();
  }

  close() {
    this.open = false;
    clearTimeout(this.timer);
    this.root.hidden = true;
    this.box.replaceChildren();
    document.body.classList.remove('splash');
  }

  async peek(id = oneOf(PLAYABLE, this.lastId), corner = oneOf(CORNERS, this.lastCorner)) {
    this.lastId = id;
    this.lastCorner = corner;
    const holder = document.createElement('div');
    const mover = document.createElement('div');
    const img = new Image();
    img.alt = '';
    img.src = `${ART}peek_${id}.webp`;
    if (GOBLINS[id].wings) for (let i = 0; i < 2; i++) mover.append(Object.assign(document.createElement('b'), { style: `background-image:url(${ART}laurel_wing.png)` }));
    mover.append(img);
    holder.append(mover);
    Object.assign(holder.style, { left: `${corner.x * 100}%`, top: `${corner.y * 100}%`, rotate: `${corner.lean}deg` });
    try { await img.decode(); } catch { if (this.open) this.wait(REST); return; }
    if (!this.open) return;
    this.box.replaceChildren(holder);
    const play = (frames, duration, easing = 'ease-in-out') => mover.animate(frames, { duration, easing, fill: 'forwards' }).finished;
    if (this.calm.matches) await play([{ ...at(IN), opacity: 0 }, { ...at(IN), opacity: 1, offset: 0.2 }, { ...at(IN), opacity: 1, offset: 0.8 }, { ...at(IN), opacity: 0 }], 3500);
    else {
      // Half a face first, to see whether anyone is looking.
      await play([at(OUT), at(0.34)], 420, 'cubic-bezier(.2,.8,.3,1)');
      await play([at(0.34), at(0.34, 'rotate(-3deg)'), at(0.34, 'rotate(3deg)'), at(0.34)], 750);
      await play([at(0.34), at(IN)], 380, 'cubic-bezier(.3,1.7,.5,1)');
      await play([at(IN), at(IN, 'rotate(5deg)')], 500);
      const heh = [];
      for (let i = 0; i < 6; i++) heh.push(at(IN - 0.012, 'rotate(5deg) scale(1.03, .95)'), at(IN + 0.022, `rotate(${i % 2 ? 7 : 3}deg) scale(.985, 1.03)`));
      await play([at(IN, 'rotate(5deg)'), ...heh, at(IN, 'rotate(5deg)')], 1450);
      await play([at(IN, 'rotate(5deg)'), at(IN)], 420);
      await play([at(IN), at(IN + 0.05), at(OUT)], 330, 'ease-in');
    }
    holder.remove();
    if (this.open) this.wait(REST);
  }
}
