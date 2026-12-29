// The damage bill: comes up on black once the goblin has left, before the shop.
import text from '../data/bill.txt?raw';
import { makeBill, readBill } from '../data/bill.js';

const $ = (s) => document.querySelector(s);
const book = readBill(text);
book.problems.forEach((p) => console.warn(p));
const num = (v) => v.toLocaleString('en-US');
const put = (tag, words, cls = '') => Object.assign(document.createElement(tag), { textContent: words, className: cls });

export class Bill {
  // tick(): each line as it is written. stamp(): when it is stamped.
  constructor(tick, stamp) {
    Object.assign(this, { tick, stamp, el: $('#bill'), waits: [] });
    $('#billok').addEventListener('click', () => this.close());
    this.el.addEventListener('pointerdown', (e) => { if (e.target !== $('#billok')) this.hurry(); });
  }
  get open() { return !this.el.hidden; }

  show(world, name) {
    const bill = makeBill(book, world.mayhem.bill, world.terrain);
    if (!bill) return;
    const words = { '#billfrom': bill.from, '#billto': bill.to, '#billfor': name, '#billsum': num(bill.total), '#billnote': bill.note };
    for (const [q, w] of Object.entries(words)) $(q).textContent = w;
    $('#billlines').replaceChildren(...bill.lines.map(({ n, what, cost }) => {
      const li = document.createElement('li');
      li.append(put('b', n ? `${n}` : ''), put('span', what), put('em', num(cost)));
      return li;
    }));
    this.el.classList.remove('all');
    this.el.hidden = false;
    // Written out a line at a time, then stamped.
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rows = [...$('#billlines').children, $('#billtotal')];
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
