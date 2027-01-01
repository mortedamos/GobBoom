// Saved games: kept in this browser, and in files that can go anywhere. A file is the
// save's JSON, gzipped (or plain, from a browser that can't). Reading takes both, and goes
// by what is in the file, never by its name. Sandbox levels are packed the same way.
import { GOBLINS } from './data/goblins.js';
import { DRINKS, EXPLOSIVES, HEARTS, TERRAINS, THROWABLE } from './data/tuning.js';
import { BOSSES } from './data/bosses.js';
import { readLevel } from './data/levels.js';
import { GADGETS, WAYS } from './data/gadgets.js';
import { DEALS } from './data/mayhem.js';

export const NAMES = { clear: 'Clear ’Em Out', rush: 'Boss Rush', puzzle: 'Puzzle' };
const SLOTS = { clear: 'gobboom.save.run', rush: 'gobboom.save.run', puzzle: 'gobboom.save.puzzle' };
const WRONG = 'That is not a Gob-Boom! save or level.';

// ---- what is in one ----
const whole = (n, least, most) => Number.isInteger(n) && n >= least && n <= most;
const LETTERS = /^[.GTCWK]+$/;
const door = (d, w, h) => (d && ['left', 'right'].includes(d.side) && whole(d.at, 0, (d.side === 'right' ? w : h) - 1) ? { side: d.side, at: d.at } : null);
function field(d) {
  const rows = d?.rows;
  if (!Array.isArray(rows) || !whole(rows.length, 4, 24) || !rows.every((r) => typeof r === 'string' && LETTERS.test(r) && r.length === rows[0].length && whole(r.length, 4, 24))) return null;
  if (!TERRAINS.includes(d.terrain)) return null;
  const [w, h] = [rows[0].length, rows.length];
  const supply = Object.fromEntries(Object.entries(d.supply || {}).filter(([id, n]) => THROWABLE.includes(id) && whole(n, 1, 99)));
  const gate = door(d.gate, w, h);
  if (!gate || !Object.keys(supply).length) return null;
  const drops = (Array.isArray(d.drops) ? d.drops : []).filter((o) => o && whole(o.x, 0, w - 1) && whole(o.y, 0, h - 1) && THROWABLE.includes(o.type)).map(({ x, y, type }) => ({ x, y, type }));
  // A puzzle can't be solved with one of its gadgets missing, so all of them or nothing. None in older saves.
  const gadgets = (Array.isArray(d.gadgets) ? d.gadgets : []).map((g) => g && { type: g.type, x: g.x, y: g.y, dir: g.dir });
  const floor = (x, y) => whole(x, 0, w - 1) && whole(y, 0, h - 1) && rows[y][x] === '.';
  const sound = (g) => g && Object.hasOwn(GADGETS, g.type) && whole(g.dir, 0, 3) && floor(g.x, g.y) && (g.type !== 'seesaw' || floor(g.x + WAYS[g.dir][0], g.y + WAYS[g.dir][1]));
  if (gadgets.length > w * h || !gadgets.every(sound) || gadgets.filter((g) => g.type === 'pipe').length % 2) return null;
  const fresh = Object.hasOwn(GADGETS, d.fresh) ? d.fresh : null;
  return { terrain: d.terrain, rows: [...rows], gate, entry: door(d.entry, w, h), supply, drops, gadgets, fresh };
}
// A clean copy with only what belongs in a save, or null. Files come from anywhere.
export function readSave(s) {
  if (s?.game !== 'gobboom' || s.kind !== 'save' || s.v !== 1 || !NAMES[s.mode]) return null;
  if (!whole(s.round, 1, 9999) || !whole(s.score, 0, 1e12) || !whole(s.bestChain, 0, 1e6) || !whole(s.chain, 0, 1e6)) return null;
  const base = { game: 'gobboom', kind: 'save', v: 1, mode: s.mode, round: s.round, score: s.score, bestChain: s.bestChain, chain: s.chain, when: whole(s.when, 0, 1e14) ? s.when : 0 };
  if (s.mode === 'puzzle') {
    const drawn = field(s.drawn);
    return drawn && { ...base, drawn, run: whole(s.run, 0, 1e14) ? s.run : 0 };
  }
  if (!Object.hasOwn(GOBLINS, s.goblin) || GOBLINS[s.goblin].hidden || !whole(s.hearts, 1, 99) || !whole(s.gold, 0, 1e9)) return null;
  const bosses = (list) => (Array.isArray(list) ? list.filter((id) => Object.hasOwn(BOSSES, id) && id !== s.goblin) : []);
  return {
    ...base, goblin: s.goblin, hearts: Math.min(HEARTS, s.hearts),      // older saves could have more
    gold: s.gold,
    drinks: Object.fromEntries(Object.entries(s.drinks || {}).filter(([id, n]) => Object.hasOwn(DRINKS, id) && whole(n, 1, 99))),
    bought: THROWABLE.filter((id) => id !== 'gob' && Array.isArray(s.bought) && s.bought.includes(id)),
    offers: (Array.isArray(s.offers) ? s.offers : []).filter((o) => o && Object.hasOwn(o.kind === 'drink' ? DRINKS : EXPLOSIVES, o.id)).slice(0, 8)
      .map((o) => ({ kind: o.kind === 'drink' ? 'drink' : 'explosive', id: o.id, sold: o.sold === true })),
    wave: whole(s.wave, 0, 99999) ? s.wave : 0,
    toCome: bosses(s.toCome), waiting: bosses(s.waiting), last: bosses([s.last])[0] || null, size: whole(s.size, 0, 8) ? s.size : 0,
    mayhem: Number.isFinite(s.mayhem) ? Math.max(0, Math.min(100, s.mayhem)) : 0,
    deals: Object.keys(DEALS).filter((id) => Array.isArray(s.deals) && s.deals.includes(id)),
    bargain: s.bargain && Object.hasOwn(DEALS, s.bargain.id) ? { id: s.bargain.id, sold: s.bargain.sold === true } : null,
  };
}

const ago = (when) => new Date(when).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
export function describe(s) {
  const at = s.mode === 'puzzle' ? `Puzzle ${s.round}` : `${NAMES[s.mode]} \u00b7 ${s.mode === 'rush' ? 'fight' : 'round'} ${s.round} won`;
  return { at, more: `${s.score.toLocaleString('en-US')} points${s.when ? ` \u00b7 ${ago(s.when)}` : ''}` };
}

// ---- in this browser ----
export class Saves {
  constructor(store) { this.store = store; }        // { load(key), save(key, value) }
  read(mode) { try { return readSave(JSON.parse(this.store.load(SLOTS[mode]))); } catch { return null; } }
  keep(save) { this.store.save(SLOTS[save.mode], JSON.stringify(save)); }
  // Everything kept here, newest first.
  get all() { return [this.read('clear'), this.read('puzzle')].filter(Boolean).sort((a, b) => b.when - a.when); }
}

// ---- files ----
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
export async function pack(data) {
  const raw = new TextEncoder().encode(JSON.stringify(data));
  if (typeof CompressionStream === 'function') { try { return await pipe(raw, new CompressionStream('gzip')); } catch { /* plain, then */ } }
  return raw;
}
// Whatever a file holds, checked: a save or a level. Otherwise throws words for the player.
export async function unpack(bytes) {
  if (!bytes.length || bytes.length > 1e6) throw new Error(WRONG);
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    if (typeof DecompressionStream !== 'function') throw new Error('This browser is too old to read that file.');
    try { bytes = await pipe(bytes, new DecompressionStream('gzip')); } catch { throw new Error('That file is damaged or cut short.'); }
  }
  let data;
  try { data = JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new Error(WRONG); }
  const good = readSave(data) || readLevel(data);
  if (!good) throw new Error(WRONG);
  return good;
}
const two = (n) => String(n).padStart(2, '0');
export function fileName(data, now = new Date()) {
  if (data.kind === 'level') return `Gob-Boom Level ${data.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'Untitled'}.bin`;
  return `Gob-Boom Save ${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())} ${two(now.getHours())}.${two(now.getMinutes())}.bin`;
}
// Hands the player a file, through the share sheet where downloads can't be trusted (a game
// on an iPhone's Home Screen). Returns its name, or null if they changed their mind.
export async function toFile(data) {
  const file = new File([await pack(data)], fileName(data), { type: 'application/octet-stream' });
  if (navigator.standalone && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return file.name; } catch (e) { if (e.name === 'AbortError') return null; }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  return file.name;
}
// Lets the player choose one. Resolves to what is in it, or null if they don't pick any.
export function fromFile() {
  return new Promise((done, fail) => {
    const input = Object.assign(document.createElement('input'), { type: 'file' });
    input.addEventListener('cancel', () => done(null));
    input.addEventListener('change', async () => {
      const [f] = input.files;
      if (!f) { done(null); return; }
      try { if (f.size > 1e6) throw new Error(WRONG); done(await unpack(new Uint8Array(await f.arrayBuffer()))); } catch (e) { fail(e); }
    });
    input.click();
  });
}
