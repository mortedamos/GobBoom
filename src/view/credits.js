// The credits screen, opened from the main menu, and the copyright and build lines.
// What it says comes from credits.txt, where the format is explained.
import text from '../../credits.txt?raw';

const $ = (s) => document.querySelector(s);
const make = (tag, words) => Object.assign(document.createElement(tag), { textContent: words });

function line(words) {
  const p = document.createElement('p');
  for (const part of words.split(/(https?:\/\/\S+)/)) {
    if (!part.startsWith('http')) { p.append(part); continue; }
    p.append(Object.assign(make('a', part.replace(/^https?:\/\/|\/$/g, '')), { href: part, target: '_blank', rel: 'noopener' }));
  }
  return p;
}

const block = (words) => {
  if (words === '---') return document.createElement('hr');
  if (words.startsWith('## ')) return make('h4', words.slice(3));
  if (words.startsWith('# ')) return make('h3', words.slice(2));
  return words ? line(words) : make('div', '');
};

export class Credits {
  constructor(onChange) {
    // Filled in by vite.config.js: the number and date of the latest commit.
    // A dev server that was started before that was added goes without.
    const { n, when } = typeof __BUILD__ === 'undefined' ? {} : __BUILD__;
    for (const el of document.querySelectorAll('.build')) el.textContent = n ? `Build ${n} · ${when}` : '';
    this.root = $('#credits');
    this.roll = $('#roll');
    this.roll.append(...text.split(/\r?\n/).filter((l) => !l.startsWith(';')).map((l) => block(l.trim())));
    $('#showcredits').addEventListener('click', () => { this.open(); onChange(); });
    $('#creditsback').addEventListener('click', () => { this.close(); onChange(); });
    window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && !this.root.hidden) this.close(); });
  }

  open() {
    $('#start').hidden = true;
    this.root.hidden = false;
    this.roll.scrollTop = 0;
    this.roll.focus();                  // so the arrow keys scroll it
  }

  close() {
    this.root.hidden = true;
    $('#start').hidden = false;
    $('#showcredits').focus();
  }
}
