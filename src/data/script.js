// Reads goblins.txt, where everything the goblins say lives. Forgiving on purpose: a slip in
// the text file costs a line, never the game.
const FACTS = { name: 'name', 'short name': 'short', title: 'role', description: 'line' };
export const OCCASIONS = {
  'start of a level': 'start', 'big chain': 'chain', hurt: 'hurt', won: 'won', kaput: 'kaput',
  drink: 'drink', 'talent works': 'knack', fireball: 'fireball', teleport: 'teleport', 'spell backfires': 'backfire', 'spell countered': 'countered',
};

// { goblins: { id: { name, short, role, line, talents, says } }, gods, problems }
export function readScript(text) {
  const goblins = {}, gods = [], problems = [];
  let who = null, list = null, extend = null;          // extend: adds a wrapped line to what came before it
  text.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    const wrong = (what) => problems.push(`goblins.txt line ${i + 1}: ${what}`);
    if (!line) { extend = null; return; }
    if (line[0] === '#') return;
    const head = line.match(/^=+\s*(.*?)\s*=+$/);
    if (head) {
      const id = head[1].toLowerCase();
      who = id === 'gods' ? null : goblins[id] ||= { name: id, short: '', role: '', line: '', talents: [], says: {} };
      list = who ? null : gods;
      extend = null;
      return;
    }
    if (/^[-*\u2022\u2013\u2014]\s/.test(line)) {
      if (!list) return wrong('this line is not under a heading, so it is never used');
      const to = list, at = to.push(line.slice(1).trim()) - 1;
      extend = (more) => { to[at] += ` ${more}`; };
      return;
    }
    const [, label, value] = line.match(/^([^:]+):\s*(.*)$/) || [];
    const key = label?.trim().toLowerCase();
    if (who && FACTS[key]) {
      const to = who, fact = FACTS[key];
      list = null;
      if (value) to[fact] = value;
      extend = (more) => { to[fact] = `${to[fact]} ${more}`.trim(); };
    } else if (who && !value && (key === 'talents' || OCCASIONS[key])) {
      list = key === 'talents' ? who.talents : who.says[OCCASIONS[key]] ||= [];
      extend = null;
    } else if (extend && value !== '') extend(line);
    else { wrong(`"${line}" is not a heading this file uses`); list = null; }
  });
  for (const g of Object.values(goblins)) g.short ||= g.name;
  return { goblins, gods, problems };
}
