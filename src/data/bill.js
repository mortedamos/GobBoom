// Reads bill.txt, where the words and prices of the damage bill live, and makes out bills from
// it. Forgiving on purpose: a slip in the text file costs a line, never the game.
export const KINDS = ['crate', 'tree', 'wall', 'hut', 'keg', 'gate', 'bridge', 'trap', 'knight', 'dwarf', 'wizard', 'archer', 'longbow', 'trouble', 'ice', 'flame', 'titan', 'boss'];
const HEADINGS = { damage: 'damage', 'also charged': 'extras', notes: 'notes' };
const MOST = 6;              // lines of damage before the rest are lumped together
const gold = (v) => { const n = Number(v.replace(/[,\s]|gold/gi, '')); return Number.isFinite(n) && v.trim() ? Math.round(n) : null; };

// { places: { name: { from, to, damage: { kind: { one, many, cost } }, extras, notes } }, problems }
export function readBill(text) {
  const places = {}, problems = [];
  let here = null, part = null;
  text.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    const wrong = (what) => problems.push(`bill.txt line ${i + 1}: ${what}`);
    if (!line || line[0] === '#') return;
    const head = line.match(/^=+\s*(.*?)\s*=+$/);
    if (head) {
      here = places[head[1].toLowerCase()] ||= { from: '', to: '', damage: {}, extras: [], notes: [] };
      part = null;
      return;
    }
    if (!here) { wrong('this line is not under a === heading ==='); return; }
    const [, label = '', value = ''] = line.match(/^([^:]+):\s*(.*)$/) || [];
    const word = label.trim().toLowerCase();
    if (/^[-*\u2022\u2013\u2014]\s/.test(line)) {
      const words = line.slice(1).trim();
      if (part === 'notes') here.notes.push(words);
      else if (part === 'extras') {
        const [, what, cost] = words.match(/^(.*):\s*([^:]*)$/) || [];
        if (what && gold(cost) !== null) here.extras.push({ what, cost: gold(cost) }); else wrong('needs a colon and a number of gold at the end');
      } else wrong('this line is not under "Also charged:" or "Notes:"');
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

// A bill for what was wrecked: { kind: how many }, or null if there was nothing.
export function makeBill({ places }, counts, terrain, random = Math.random) {
  const nowhere = { from: '', to: '', damage: {}, extras: [], notes: [] };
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
  return { from: here.from || all.from, to: here.to || all.to, lines, total: lines.reduce((sum, l) => sum + l.cost, 0), note: pick([...here.notes, ...here.notes, ...all.notes]) || '' };
}
