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
const ART = `${import.meta.env.BASE_URL}art/`;
const between = ([a, b]) => a + Math.random() * (b - a);
const oneOf = (list, not) => { const rest = list.filter((x) => x !== not); return rest[Math.floor(Math.random() * rest.length)]; };
const at = (shown, more = '') => ({ transform: `translateY(${-shown * 100}%) ${more}` });

export class Splash {
  // onLeave: bring on the menu.
  constructor(onLeave) {
    this.root = document.querySelector('#splash');
    this.box = this.root.querySelector('.peek');
    this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.onLeave = onLeave;
    this.open = true;
    this.root.classList.add('ready');
    this.root.addEventListener('click', () => this.leave());
    window.addEventListener('keydown', (e) => {
      if (!this.open || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(F\d+|Tab|Shift.*|Control.*|Alt.*|Meta.*|CapsLock)$/.test(e.code)) return;
      e.preventDefault();
      this.leave();
    });
    this.wait(FIRST);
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
