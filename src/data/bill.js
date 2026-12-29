// Reads bill.txt, where the words and prices of the damage bill live, and makes out bills from
// it. Forgiving on purpose: a slip in the text file costs a line, never the game.
export const KINDS = ['crate', 'tree', 'wall', 'hut', 'keg', 'gate', 'bridge', 'trap', 'knight', 'dwarf', 'wizard', 'archer', 'longbow', 'trouble', 'ice', 'flame', 'titan', 'boss'];
// What else a complaint can be about: see bill.txt.
export const DEEDS = ['chain', 'singed', 'spotless', 'chicken', 'firework', 'fire', 'nudge', 'frenzy', 'drink', 'chest', 'splash', 'phew'];
const HEADINGS = { damage: 'damage', 'also charged': 'extras', notes: 'notes', stamps: 'stamps', complaints: 'gripes' };
const blank = () => ({ from: '', to: '', damage: {}, extras: [], notes: [], stamps: [], gripes: [] });
const MOST = 6;              // lines of damage before the rest are lumped together
const gold = (v) => { const n = Number(v.replace(/[,\s]|gold/gi, '')); return Number.isFinite(n) && v.trim() ? Math.round(n) : null; };

// { places: { name: { from, to, damage: { kind: { one, many, cost } }, extras, notes, stamps, gripes } }, problems }
export function readBill(text) {
  const places = {}, problems = [];
  let here = null, part = null;
  text.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    const wrong = (what) => problems.push(`bill.txt line ${i + 1}: ${what}`);
    if (!line || line[0] === '#') return;
    const head = line.match(/^=+\s*(.*?)\s*=+$/);
    if (head) {
      here = places[head[1].toLowerCase()] ||= blank();
      part = null;
      return;
    }
    if (!here) { wrong('this line is not under a === heading ==='); return; }
    const [, label = '', value = ''] = line.match(/^([^:]+):\s*(.*)$/) || [];
    const word = label.trim().toLowerCase();
    if (/^[-*\u2022\u2013\u2014]\s/.test(line)) {
      const words = line.slice(1).trim();
      if (part === 'notes' || part === 'stamps') here[part].push(words);
      else if (part === 'gripes') {
        const [, about = '', who, says] = words.match(/^(?:([^:>]*)>)?([^:]+):\s*(.+)$/) || [];
        const on = about.trim().toLowerCase();
        if (!who) wrong('needs a name, a colon and a complaint');
        else if (on && !KINDS.includes(on) && !DEEDS.includes(on)) wrong(`"${on}" is not something to complain about`);
        else here.gripes.push({ on, who: who.trim(), says });
      }
      else if (part === 'extras') {
        const [, what, cost] = words.match(/^(.*):\s*([^:]*)$/) || [];
        if (what && gold(cost) !== null) here.extras.push({ what, cost: gold(cost) }); else wrong('needs a colon and a number of gold at the end');
      } else wrong('this line is not under "Also charged:", "Notes:", "Stamps:" or "Complaints:"');
    } else if ((word === 'from' || word === 'to') && value) here[word] = value;
    else if (HEADINGS[word] && !value) part = HEADINGS[word];
    else if (part === 'damage' && KINDS.includes(word)) {
      const [one, many, ...cost] = value.split(',').map((v) => v.trim());
      if (one && many && cost.length && gold(cost.join('')) !== null) here.damage[word] = { one, many, cost: gold(cost.join('')) };
      else wrong('needs a name for one, a name for several and a number of gold, with commas between');
    } else wrong(`"${line}" is not something this file uses`);
  });
  return { places, problems };
}

// Two complaints from different people. The first is about something that was done, if anyone
// has a view on it; the other is about anything. seen: what has been said already, so that
// nothing comes round again until it all has.
function complain(all, here, did, random, seen) {
  const fits = ({ on, says }) => !on || did[on] > (says.includes('{n}') ? 1 : 0);
  const fair = [...here.gripes, ...here.gripes, ...all.gripes].filter(fits);            // locals are likelier
  const out = [];
  for (let i = 0; i < 2; i++) {
    const others = fair.filter((g) => !out.some((o) => o.who === g.who));
    const fresh = others.filter((g) => !seen.has(g.says));
    const from = fresh.length ? fresh : others;
    const about = i ? [] : from.filter((g) => g.on);
    const list = about.length ? about : from;
    if (!list.length) break;
    const g = list[Math.floor(random() * list.length)];
    seen.add(g.says);
    out.push({ who: g.who, says: g.says.replaceAll('{n}', did[g.on]) });
  }
  return out;
}

// A bill for what was wrecked: { kind: how many }, or null if there was nothing.
// deeds: whatever else was done, as { deed: how many }.
export function makeBill({ places }, counts, terrain, random = Math.random, deeds = {}, seen = new Set()) {
  const nowhere = blank();
  const all = places.everywhere || nowhere;
  const here = places[terrain] || nowhere;
  const lines = Object.entries(counts).filter(([kind, n]) => n > 0 && (here.damage[kind] || all.damage[kind])).map(([kind, n]) => {
    const { one, many, cost } = here.damage[kind] || all.damage[kind];
    return { n, what: n > 1 ? many : one, cost: n * cost };
  }).sort((a, b) => b.cost - a.cost);
  if (!lines.length) return null;
  const pick = (list) => list[Math.floor(random() * list.length)];
  if (lines.length > MOST) {
    const rest = lines.splice(MOST - 1);
    lines.push({ n: rest.reduce((sum, l) => sum + l.n, 0), what: 'other things, all broken', cost: rest.reduce((sum, l) => sum + l.cost, 0) });
  }
  const extra = pick([...here.extras, ...here.extras, ...all.extras]);         // its own are likelier
  if (extra) lines.push({ n: 0, ...extra });
  return { from: here.from || all.from, to: here.to || all.to, lines, total: lines.reduce((sum, l) => sum + l.cost, 0), note: pick([...here.notes, ...here.notes, ...all.notes]) || '',
    stamp: pick([...here.stamps, ...here.stamps, ...all.stamps]) || 'Unpaid', gripes: complain(all, here, { ...counts, ...deeds }, random, seen) };
}
