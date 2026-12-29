// The damage bill: comes up on black once the goblin has left, before the shop. Filled in by
// hand on old paper, with complaints scribbled on it by whoever was offended.
import '@fontsource/caveat/latin-600.css';
import '@fontsource/reenie-beanie/latin-400.css';
import '@fontsource/homemade-apple/latin-400.css';
import text from '../data/bill.txt?raw';
import { makeBill, readBill } from '../data/bill.js';
import { drawPaper } from './paper.js';

const $ = (s) => document.querySelector(s);
const book = readBill(text);
book.problems.forEach((p) => console.warn(p));
const num = (v) => v.toLocaleString('en-US');
const put = (tag, words, cls = '') => Object.assign(document.createElement(tag), { textContent: words, className: cls });

// Everyone has a hand of their own, and keeps it.
const HANDS = ['neat', 'scrawl', 'prim'];
const INKS = ['#4a1f52', '#7c1d22', '#173f3a', '#2b2420'];
const sum = (s) => [...s].reduce((n, c) => (n * 41 + c.charCodeAt(0)) >>> 0, 7);
function gripe({ who, says }) {
  const p = document.createElement('p');
  const n = sum(who);
  p.className = HANDS[n % 3];
  p.style.color = INKS[(n >>> 5) % INKS.length];
  p.style.rotate = `${(Math.random() * 3 - 1.8).toFixed(2)}deg`;
  // *Stars* underline.
  p.append(...says.split('*').map((words, i) => (i % 2 ? put('u', words) : words)), put('cite', `\u2013 ${who}`));
  return p;
}

// What complaints can be about, out of everything that happens.
const DEED = { fling: 'singed', nudge: 'nudge', frenzy: 'frenzy', drink: 'drink', opened: 'chest', splash: 'splash', drown: 'splash', phew: 'phew' };

export class Bill {
  // tick(): each line as it is written. stamp(): when it is stamped.
  constructor(tick, stamp) {
    Object.assign(this, { tick, stamp, el: $('#bill'), waits: [], did: {}, seen: new Set() });
    // Fetched now, so nothing is written twice.
    for (const f of ['600 20px Caveat', '20px "Reenie Beanie"', '20px "Homemade Apple"']) document.fonts?.load(f).catch(() => {});
    $('#billok').addEventListener('click', () => this.close());
    this.el.addEventListener('pointerdown', (e) => { if (e.target !== $('#billok')) this.hurry(); });
  }
  get open() { return !this.el.hidden; }

  // Told of everything that happens in the game.
  witness(e) {
    const { did } = this;
    const more = (deed) => { did[deed] = (did[deed] || 0) + 1; };
    if (e.type === 'round') this.did = {};
    else if (e.type === 'chainEnd') { if (e.count >= 5) did.chain = Math.max(did.chain || 0, e.count); }
    else if (e.type === 'explode') { if (['chicken', 'firework', 'fire'].includes(e.bomb.type)) more(e.bomb.type); }
    else if (e.type === 'hurt') did.hurt = 1;
    else if (DEED[e.type]) more(DEED[e.type]);
  }

  show(world, name) {
    const { did } = this;
    if (Object.keys(did).length && !did.hurt) did.spotless = 1;
    const bill = makeBill(book, world.mayhem.bill, world.terrain, Math.random, did, this.seen);
    if (!bill) return;
    const words = { '#billfrom': bill.from, '#billto': bill.to, '#billfor': name, '#billsum': num(bill.total), '#billnote': bill.note, '#billstamp': bill.stamp };
    for (const [q, w] of Object.entries(words)) $(q).textContent = w;
    $('#billlines').replaceChildren(...bill.lines.map(({ n, what, cost }) => {
      const li = document.createElement('li');
      li.append(put('b', n ? `${n}` : ''), put('span', what), put('em', num(cost)));
      return li;
    }));
    $('#billgripes').replaceChildren(...bill.gripes.map(gripe));
    this.el.classList.remove('all');
    this.el.hidden = false;
    this.el.scrollTop = 0;
    const { offsetWidth, offsetHeight } = $('#bill .paper');
    drawPaper($('#billpaper'), offsetWidth, offsetHeight, { chicken: did.chicken && Math.random() < 0.6, singed: Math.random() < (did.singed || did.fire ? 0.75 : 0.35) });
    // Written out a line at a time, then stamped.
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rows = [...$('#billlines').children, $('#billtotal'), ...$('#billgripes').children];
    rows.forEach((row, i) => { row.style.animationDelay = `${0.35 + i * 0.22}s`; });
    const end = 0.55 + rows.length * 0.22;
    $('#billstamp').style.animationDelay = `${end}s`;
    if (calm) this.el.classList.add('all');
    else {
      this.waits = rows.map((_, i) => setTimeout(this.tick, 350 + i * 220));
      this.waits.push(setTimeout(this.stamp, end * 1000 + 120));
    }
    $('#billok').focus({ preventScroll: true });
  }
  // All of it at once, for anyone in a hurry.
  hurry() { this.el.classList.add('all'); this.waits.forEach(clearTimeout); this.waits = []; }
  close() { this.hurry(); this.el.hidden = true; document.activeElement?.blur(); }
}
