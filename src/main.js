import '@fontsource/lilita-one';
import './style.css';
import * as THREE from 'three';
import { World } from './sim/world.js';
import { makeField, tour } from './data/fields.js';
import { makePuzzle } from './sim/puzzle.js';
import { Duel } from './sim/duel.js';
import { GOBLINS, PLAYABLE, POWERS } from './data/goblins.js';
import { BOSS, GROVE, MONSTERS, RUSH } from './data/bosses.js';
import { BEAT, DRINKS, ENEMIES, EXPLOSIVES, FALL_TIME, SPREAD_DELAY, TRAPS, VERSUS } from './data/tuning.js';
import { Stage } from './view/stage.js';
import { Effects } from './view/fx.js';
import { sampleOf, Actors } from './view/actors.js';
import { AimView } from './view/aim.js';
import { GadgetViews, sampleGadget } from './view/gadgets.js';
import { TurnSigns } from './view/turns.js';
import { GADGETS } from './data/gadgets.js';
import { GoblinView } from './view/goblin.js';
import { Flair } from './view/flair.js';
import { Confetti } from './view/confetti.js';
import { EnemyViews, SKINS } from './view/foes.js';
import { LIFE } from './view/skull.js';
import { RiverView } from './view/river.js';
import { Weather } from './view/weather.js';
import { Wildlife } from './view/wildlife.js';
import { TrowView } from './view/trow.js';
import { Gate, gateColors } from './view/gates.js';
import { windBlows } from './view/banners.js';
import { sail } from './view/ship.js';
import { whirr } from './view/factory.js';
import { fieldOf } from './data/levels.js';
import { Sandbox } from './view/sandbox.js';
import { makeDie } from './view/dice.js';
import { LOOKS } from './view/ground.js';
import { setUpFullscreen } from './view/fullscreen.js';
import { Haptics } from './view/haptics.js';
import { Touch } from './view/touch.js';
import { Hud } from './view/hud.js';
import { lineFor, nickname } from './view/words.js';
import { Picker } from './view/picker.js';
import { Lobby, NO } from './view/lobby.js';
import { fighters, racers } from './view/bots.js';
import { unmask } from './data/bots.js';
import { Mates } from './view/mates.js';
import { MobView } from './view/mob.js';
import { Bill } from './view/bill.js';
import { seeded } from './net/relay.js';
import { Front } from './view/front.js';
import { Splash } from './view/splash.js';
import { Menu } from './view/menu.js';
import { Credits } from './view/credits.js';
import { Sound } from './view/sound.js';
import { hutColors, middle } from './view/huts.js';
import { makeCoins, makeDrink, makeExplosive, modelIcons } from './view/models.js';

const $ = (s) => document.querySelector(s);
const loader = new THREE.ImageLoader();
const art = Object.fromEntries(await Promise.all(
  ['goblin', ...PLAYABLE.map((id) => `goblin_${id}`), 'laurel_wing', ...['gobb', ...PLAYABLE].flatMap((id) => [`down_${id}`, `poses_${id}`]), 'trow', 'trap_fire', 'trap_frost', 'deer', 'stag', 'rabbit', ...SKINS]
    .map(async (n) => [n, await loader.loadAsync(`${import.meta.env.BASE_URL}art/${n}.png`)]),
));

// The field behind the title and the menu: somewhere new each time.
const BACKDROP = (random, last) => makeField(random, last);
let world = new World(BACKDROP);
const stage = new Stage($('#game'), world);
const fx = new Effects(stage);
const actors = new Actors(stage, fx, { fire: art.trap_fire, ice: art.trap_frost });
const gadgets = new GadgetViews(stage, fx);
const signs = new TurnSigns(stage);
const aim = new AimView(stage);
const newGoblin = () => new GoblinView(stage, { gobb: art.goblin, ...Object.fromEntries(PLAYABLE.map((id) => [id, art[`goblin_${id}`]])) },
  Object.fromEntries(['gobb', ...PLAYABLE].map((id) => [id, art[`down_${id}`]])), art.laurel_wing, art.sheep,
  Object.fromEntries(['gobb', ...PLAYABLE].map((id) => [id, art[`poses_${id}`]])));
const mourn = (x, y, z, size) => { fx.skulls.burst(x, y, z, size); sound.poof(); };
const mine = newGoblin();
mine.onDead = mourn;
// Whichever goblin things are happening to just now. Nearly always mine.
let goblin = mine;
const flair = new Flair(stage, fx, goblin);
const confetti = new Confetti(stage);
const foes = new EnemyViews(stage, fx, Object.fromEntries([...SKINS, ...PLAYABLE.map((id) => `goblin_${id}`)].map((n) => [n, art[n]])),
  Object.fromEntries(PLAYABLE.map((id) => [id, art[`down_${id}`]])), art.laurel_wing);
const river = new RiverView(stage);
const gate = new Gate(stage);
const weather = new Weather(stage);
const wildlife = new Wildlife(stage, { deer: art.deer, stag: art.stag, rabbit: art.rabbit });
const trow = new TrowView(stage, fx, art.trow);
const mob = new MobView(stage, fx, art.goblin);
const mates = new Mates(stage, () => {
  const g = newGoblin();
  g.onDead = mourn;
  return { goblin: g, flair: new Flair(stage, fx, g), trow: new TrowView(stage, fx, art.trow) };
});
// Everything that depends on the field, rebuilt for each one.
function dress() {
  foes.dismiss();
  stage.build(world);
  gate.build(world);
  confetti.clear();
  river.build(world);
  weather.set(world.terrain);
  wildlife.build(world);
  aim.setPen(LOOKS[world.terrain].pen);
}
dress();
const sound = new Sound();
sound.warm();
const bill = new Bill(() => sound.select(), () => { sound.thud(); sound.crack(); });
const { keg, ...sold } = makeExplosive;
const drinkMakers = Object.fromEntries(Object.entries(makeDrink).map(([id, make]) => [`drink-${id}`, make]));
const hud = new Hud(stage, modelIcons({ ...sold, ...drinkMakers, coins: makeCoins }), (id) => choose(id));

const picker = new Picker(hud, (mode) => begin(mode), () => sound.select());

const lobby = new Lobby(hud, picker, () => sound.select(), (game) => together(game), (name) => sound.setSong(name));

new Credits(() => sound.select());
// The title's own explosions. Those behind it are kept to the field, so that nothing scorches thin air.
let front = null;        // draws the ones over it
const splash = new Splash({
  onLight: () => { sound.start(); front = new Front(stage, $('#splash .front')); return Promise.all([sound.ready(), curtain.up]); },
  onLeave: () => { sound.start(); $('#start').hidden = false; mainMenu.show('main'); },
  onSlip: (gone) => { if (gone) sound.tumble(); else sound.creak(); },
  onBang: (px, py, size, n, over) => {
    const on = [(px / window.innerWidth) * 2 - 1, 1 - (py / window.innerHeight) * 2];
    const spot = stage.pick(...on);
    if (over) { const at = stage.ground(...on); Object.assign(spot, { x: at.x + stage.half, y: at.z + stage.half }); }
    const inside = (v, most) => Math.max(0, Math.min(most - 1, v));
    const x = over ? spot.x : inside(spot.x, world.w);
    const y = over ? spot.y : inside(spot.y, world.h);
    const tiles = [];
    for (let j = -size; j <= size; j++) {
      for (let i = -size; i <= size; i++) {
        const dist = Math.abs(i) + Math.abs(j);
        if (dist <= size && (over || world.inBounds(x + i, y + j))) tiles.push({ x: x + i, y: y + j, dist });
      }
    }
    const to = over ? front.fx : fx;
    to.explosion({ tiles, tint: pick([0xffa63d, 0xff7a1e, 0xffd23e]), x: stage.x(x), z: stage.x(y), reach: size, count: 5 });
    to.flash(stage.x(x), 0.9, stage.x(y), 3 + size);
    sound.boom('barrel', n, tiles.length);
    haptics.blast(tiles.length, 3, n);
    stage.shake(0.2 + size * 0.12);
    wildlife.spook(stage.x(x), stage.x(y), 9);
  },
});

let playing = false;
let quiet = 0;           // seconds before the goblin may speak again
let hiccup = 2;          // seconds to the next one
let snore = 0;
let runBest = 0;         // longest chain this run
let bots = null;         // the ones played from this computer: { hear(m), update(dt) }
let duel = null;         // Vs. Puzzle: the race this room is part of
let resumed = 0;         // the round or puzzle a loaded game began at
let solvedBest = 0;      // the same, without the puzzle being played
let time = 0;
let freeze = 0;          // brief stop on impact
let sinceFreeze = 9;
let slow = 0;            // slow motion after a long chain
let greeted = {};        // { goblin, turn }: the goblin already pointed out on this field
let pointer = null;      // -1..1 screen coordinates
let cursor = null;       // tile under the pointer
let later = [];          // sounds and shatters that wait for the blast to arrive

// ---- input ----
const KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
function choose(id) {
  if (touch.on) {
    if (touch.pick(id)) { sound.select(); haptics.buzz(8); } else react.noThrow();
  } else if (world.selected !== id) sound.select();
  world.select(id);
}
// The middle of an enemy, on screen. A big one's x and y are its corner.
const middleOf = (enemy, at = enemy) => { const mid = enemy.wide ? 0.5 : 0; return [stage.x(at.x + mid), stage.x(at.y + mid)]; };
// Something in character. pressing: worth interrupting itself for.
function say(kind, { pressing = false, chance = 1 } = {}) {
  const line = lineFor(world.who, kind);
  if (!playing || !line || (quiet > 0 && !pressing) || Math.random() > chance) return;
  const g = goblin;
  hud.say(line, () => [g.pos.x, g.pos.y + 1.25 * g.big, g.pos.z]);
  quiet = 5;
}
// The boss answers back. It waits its turn like anyone else.
function heckle(enemy, kind, { pressing = false, chance = 1 } = {}) {
  const line = lineFor(enemy.who, kind);
  if (!playing || !line || (quiet > 0 && !pressing) || Math.random() > chance) return;
  hud.say(line, () => {
    const p = world.foes.list.includes(enemy) ? world.foes.pos(enemy) : enemy;
    const [x, z] = middleOf(enemy, p);
    return [x, MONSTERS[enemy.who] ? MONSTERS[enemy.who].size * 1.15 : 2 * GOBLINS[enemy.who].size, z];
  });
  quiet = 4;
}
// Doubled up, and out loud if this goblin has a laugh of its own. always: any goblin will do.
function cackle(always = false) { goblin.laugh((always || sound.voiced(world.who)) && sound.laugh(world.who) || undefined); }
let sender = null;                     // the goblin behind the latest delivery in Vs. Puzzle
const pick = (list) => list[Math.floor(Math.random() * list.length)];
// How close in a mouse player wants the camera: 1 is the whole field. Touch keeps its own.
const ZOOM = { most: 3, key: 1.25, wheel: 0.0025 };
let closeness = 1;
function zoom(by) { closeness = Math.min(ZOOM.most, Math.max(1, closeness * by)); stage.endIntro(); }
function take(n) { if (world.loot?.items[n] && !world.take(n)) sound.nope(); }
window.addEventListener('keydown', (e) => {
  if (!playing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (bill.open) {
    if (e.repeat || !['Space', 'Enter', 'Escape', 'KeyE'].includes(e.code)) return;
    e.preventDefault();
    sound.select();
    bill.close();
    return;
  }
  if (!touch.on && /^[-_+=0]$/.test(e.key)) { zoom(e.key === '0' ? 0 : /[+=]/.test(e.key) ? ZOOM.key : 1 / ZOOM.key); return; }
  if (world.loot && world.mine) {
    if (e.repeat) return;
    if (/^Digit[1-3]$/.test(e.code)) take(e.code[5] - 1);
    else if (e.code === 'KeyE') world.takeAll();
    else if (e.code === 'KeyQ' || e.code === 'Escape') world.leaveChest();
    else if (KEYS[e.code]) e.preventDefault();
    return;
  }
  if (world.offer && world.mine) {
    if (e.code === 'KeyE' || e.code === 'KeyQ' || e.code === 'Escape') world.answer(e.code === 'KeyE');
    else if (e.code === 'Space' || KEYS[e.code]) e.preventDefault();
    return;
  }
  if (duel && (e.code === 'Tab' || (e.code === 'Escape' && hud.spying !== null))) { e.preventDefault(); if (!e.repeat) hud.spyNext(e.code === 'Escape'); return; }
  if (e.code === 'Escape' && world.sandbox) { if (!e.repeat) editLevel(); return; }
  if (KEYS[e.code]) {
    e.preventDefault();
    if (e.repeat) return;
    world.press(KEYS[e.code]);
  } else if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) world.stay();
  } else if (/^Digit[1-7]$/.test(e.code) && world.unlocked[e.code[5] - 1]) choose(world.unlocked[e.code[5] - 1]);
  else if (e.code === 'KeyF' && world.knack.spells && !e.repeat) choose(world.selected === 'power' ? 'gob' : 'power');
  else if (e.code === 'KeyM') mainMenu.set('sound', !mainMenu.options.sound);
});
const canvas = $('#game');
const track = (e) => { pointer = [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2]; };
canvas.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') track(e); });
canvas.addEventListener('pointerleave', () => { pointer = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
// Turns the gadget there, if it is one that turns.
function turnAt(x, y) { const g = signs.at(world, x, y); if (g) world.requestTurn(g.x, g.y); }
canvas.addEventListener('pointerdown', (e) => {
  if (!world.coop) world.hurry = true;
  if (!playing || e.pointerType === 'touch') return;
  track(e);
  if (e.button === 2) { turnAt(e.clientX, e.clientY); return; }
  if (e.button !== 0) return;
  const t = stage.pick(...pointer);
  world.requestThrow(t.x, t.y);
});
const touch = new Touch(canvas, stage, { world: () => world, playing: () => playing, throwAt: (x, y) => world.requestThrow(x, y), turnAt });
// Phones can stop the sound when a call or another app cuts in.
// Browsers allow no sound before the first tap or click.
window.addEventListener('pointerdown', () => sound.start(), true);
let wheel = 0;
window.addEventListener('wheel', (e) => {
  if (!playing) return;
  // Trackpad pinches arrive as a wheel with Ctrl held too.
  if (e.ctrlKey || e.metaKey) {
    e.preventDefault();
    const pixels = e.deltaY * (e.deltaMode ? 33 : 1);
    if (!touch.on) zoom(Math.exp(-Math.max(-100, Math.min(100, pixels)) * ZOOM.wheel * (Math.abs(pixels) < 40 ? 4 : 1)));
    return;
  }
  wheel += e.deltaY;
  if (Math.abs(wheel) < 40) return;
  const list = world.kit;
  const i = list.indexOf(world.selected) + Math.sign(wheel);
  wheel = 0;
  choose(list[(i + list.length) % list.length]);
}, { passive: false });

// ---- buttons ----
// Quiet while the player is in another window or tab.
const checkAway = () => sound.setAway(document.hidden || !document.hasFocus());
for (const type of ['blur', 'focus']) window.addEventListener(type, checkAway);
document.addEventListener('visibilitychange', checkAway);
setUpFullscreen();
const haptics = new Haptics();
function setCalm(on) {
  stage.calm = fx.calm = haptics.calm = actors.wreckage.calm = on;
}
// A saved game, from wherever it was kept.
function resume(save) {
  sound.start();
  if (save.goblin) picker.choose(save.goblin);
  begin(save.mode, save);
}
// ---- the Sandbox ----
let level = null;            // the one being played
const icons = {};
const sandbox = new Sandbox({
  hud, click: () => { sound.start(); sound.select(); }, menu: () => menu(),
  play: (l) => { level = l; begin('sandbox'); }, song: () => sound.buildSong(),
  icons: (terrain) => (icons[terrain] ||= { ...hud.icons, ...modelIcons({
    keg, T: sampleOf('tree', terrain), C: sampleOf('crate', terrain), W: sampleOf('wall', terrain), ...Object.fromEntries([4, 6, 8, 20].map((n) => [n === 20 ? 2 : n, () => makeDie(n, n - 1)])),
    ...Object.fromEntries(Object.keys(GADGETS).map((id) => [id, sampleGadget(id, terrain)])),
  }) }),
  faces: { ...Object.fromEntries(SKINS.map((id) => [id, art[id]])), ...Object.fromEntries(PLAYABLE.map((id) => [id, art[`goblin_${id}`]])), start: art.goblin },
});
$('#sandbox').addEventListener('click', () => { sound.start(); sound.select(); sandbox.open(); });
// Back to building the level being played. Somebody else's takes the place of the one on the bench.
function editLevel() {
  const l = level;
  menu();
  const swap = !sandbox.own && JSON.stringify(l) !== JSON.stringify(sandbox.level);
  if (swap) { sandbox.remember(); sandbox.level = structuredClone(l); }
  sandbox.open();
  if (swap) sandbox.say('Undo brings back the level you were building before.');
}
for (const q of ['#editlevel', '#editnow']) $(q).addEventListener('click', (e) => { e.currentTarget.blur(); sound.select(); editLevel(); });
const mainMenu = new Menu({ hud, sound, haptics, setCalm, click: () => { sound.start(); sound.select(); }, resume, play: (level) => sandbox.play(level) });
$('#reset').addEventListener('click', (e) => {
  e.target.blur();
  if (playing && world.puzzle) retry(); else if (playing) begin(world.mode);
});
function begin(mode, from = null) {
  lobby.hangUp();
  const wanted = (import.meta.env.DEV && window.terrain) || null;      // null: a new one each round
  const source = {
    practice: BACKDROP,
    rush: tour(wanted),
    sandbox: () => ({ ...fieldOf(level), name: level.name }),
    puzzle: (random, last, terrain, through, number) => makePuzzle(random, number, last, wanted, through),
  }[mode] || ((random, last, terrain, through, round) => makeField(random, last, terrain || wanted, through, round));
  enter(new World(source, { mode, goblin: picker.chosen, from }));
  resumed = from?.round || 0;
  if (from && !from.goblin) runBest = solvedBest = from.bestChain;
}
const lost = ({ why }) => NO[why] || 'Lost the connection to the game.';
// Everyone has pressed Start. Returns what to do with each message from the relay.
function together({ start, seat, send, bots: invited }) {
  const { seed, mode, friendly, terrain, players } = start;
  if (terrain === 'puzzle') return race({ start, seat, send, invited });
  const crew = players.map(unmask).map((p) => ({ ...p, goblin: Object.hasOwn(GOBLINS, p.goblin) ? p.goblin : 'gobb' }));
  const kind = { cooprush: 'rush', versus: 'versus' }[mode] || 'clear';
  const source = kind === 'rush' ? tour(terrain || null) : (random, last, now, through, round) => makeField(random, last, now || terrain || null, through, round);
  const w = new World(source, { mode: kind, random: seeded(seed), crew, local: seat, friendly });
  w.send = send;
  sound.start();
  enter(w);
  const gang = bots = invited.length ? fighters(w, invited, players) : null;
  return (m) => {
    if (m.t === 'act' || m.t === 'gone') { w.hear(m); gang?.hear(m); }
    else if (m.t === 'lobby') mates.away = new Set(m.players.filter((p) => !p.here).map((p) => p.seat));
    else if (m.t === 'away') hud.offline = true;
    // Anything sent just as the line went dead may never have arrived.
    else if (m.t === 'back') { hud.offline = false; w.sent.clear(); }
    else if (m.t === 'lost' && !w.over) { menu(); lobby.open(lost(m)); }
  };
}
// Vs. Puzzle: a world to yourself, and word of what the others are up to.
function race({ start: { seed, players }, seat, send, invited }) {
  const crew = players.map(unmask).map((p) => ({ ...p, goblin: Object.hasOwn(GOBLINS, p.goblin) ? p.goblin : 'gobb' }));
  duel = new Duel({ seed, players: crew, seat, send, seeded });
  const w = new World(duel.source, { mode: 'puzzle' });
  sound.start();
  const mine = duel;
  enter(w, mine);
  const gang = bots = invited.length ? racers(mine, invited, { seed, players }, seeded) : null;
  return (m) => {
    if (duel !== mine) return;
    if (m.t === 'lost') { if (!mine.over) { menu(); lobby.open(lost(m)); } return; }
    if (m.t !== 'act' && m.t !== 'gone') return;
    gang?.hear(m);
    const news = mine.hear(m);
    if (news?.set) { sender = news.set.goblin; hud.announce(`${news.set.name} is sending you more!`); sound.warn?.(); }
    if (news?.heard) { sound.distant(news.blasts, news.broke); stage.shake(0.05); hud.jolt(news.heard); }
    if (news?.left) hud.announce(`${news.left.name} has left`);
    if (news?.winner) {
      w.over = true;
      const won = news.winner === mine.me;
      if (won) { sound.victory(); wait(0.5, cackle); say('won', { pressing: true }); } else sound.kaput();
      wait(1.4, () => { if (duel === mine) hud.duelOver(mine); });
    }
  };
}
function enter(next, racing = null) {
  duel = racing;
  bots = null;
  world = next;
  const { mode } = world;
  mates.set(world);
  lag = 0;
  goblin.become(GOBLINS[duel ? duel.me.goblin : world.who], mates.hue(world, world.local));
  sound.endSolo();
  if (world.knack.ballad || world.crew?.some((p) => p.knack.ballad)) sound.readySolo();
  hud.hush();
  quiet = 0;
  dress();
  sound.setSong(world.terrain);
  actors.clear(); gadgets.clear();
  foes.clear();
  goblin.sootT = 9;
  later = [];
  runBest = 0;
  slow = freeze = 0;
  mob.clear();
  bill.close();
  hud.setMode(mode, world.coop);
  hud.setDuel(duel);
  playing = true;
  splash.close();
  $('#start').hidden = true;
  document.activeElement?.blur();
}
// The same puzzle again, from the start.
function retry() {
  if (!world.retry()) return;
  actors.clear(); gadgets.clear();
  goblin.sootT = 9;
  later = [];
  runBest = solvedBest;
  slow = freeze = 0;
  hud.setMode('puzzle');
  hud.setDuel(duel);
  document.activeElement?.blur();
}
function menu() {
  begin('practice');
  sound.setSong('title');
  playing = false;
  document.body.dataset.mode = 'menu';
  $('#start').hidden = false;
  mainMenu.show('main');
}
for (const b of document.querySelectorAll('[data-play]')) {
  b.addEventListener('click', () => { sound.start(); if (b.dataset.play === 'puzzle') begin('puzzle'); else picker.open(b.dataset.play); });
}
for (const q of ['#goods', '#cursed']) $(q).addEventListener('click', (e) => {
  const id = e.target.closest('[data-buy]')?.dataset.buy;
  if (!id) return;
  // Playing together, it is yours once it comes back: see react.bought.
  if (!world.buy(id)) sound.nope(); else if (!world.coop) sound.buy();
  hud.updateShop(world);
});
for (const [q, yes] of [['#swapyes', true], ['#swapno', false]]) $(q).addEventListener('click', (e) => { e.currentTarget.blur(); world.answer(yes); });
$('#prizes').addEventListener('click', (e) => {
  const b = e.target.closest('[data-take]');
  if (b) take(Number(b.dataset.take));
});
$('#takeall').addEventListener('click', (e) => { e.currentTarget.blur(); world.takeAll(); });
$('#leave').addEventListener('click', (e) => { e.currentTarget.blur(); world.leaveChest(); });
$('#next').addEventListener('click', () => {
  if (world.coop) { world.nextRound(); return; }
  $('#shop').hidden = true;
  document.activeElement?.blur();
  world.nextRound();
  sound.setSong(world.terrain);
});
$('#stay').addEventListener('click', (e) => { e.target.blur(); world.stay(); });
$('#again').addEventListener('click', () => (world.puzzle ? retry() : begin(world.mode)));
$('#afresh').addEventListener('click', () => begin(world.mode));
$('#quit').addEventListener('click', menu);
$('#reload').addEventListener('click', () => { const s = mainMenu.saves.read(world.mode); if (s) resume(s); });
$('#menu').addEventListener('click', menu);

// ---- what the player sees and hears for each thing that happens ----
const CHUNKS = {
  crate: [0xa87b4c, 0x71502f], tree: [0x4a8a3c, 0x2c6633, 0x6b4238], wall: [0xb3afc4, 0xa29eb5, 0xdcd9e6],
  spikes: [0x8fd3f2, 0xd6f3ff, 0x5fa9e0],
  tavern: [0x8a4f2c, 0xc88a4c, 0x7a4426, 0xb9bdc9],        // furniture, and a tankard or two
  ship: [0x8a5a34, 0x9c6a40, 0x3a3b47, 0xd2b27a],
  dungeon: [0x8580a0, 0x958fb0, 0xaaa4c4, 0xf0e6cc],
  factory: [0xe0a63e, 0xc8703c, 0x8c93a6, 0x9ca3b4],
  tabletop: [0xb9bccb, 0xd8343f, 0x3f74c8, 0x58b463],
  idol: [0x5f9c86, 0x4b8070, 0xf0b23c],
  straw: [0xc9a659, 0xdcc07c, 0x8d6236], helmet: [0xa3a9b5, 0xc9a659, 0x4b678f],
};
const chunksOf = ({ type }) => (['tavern', 'ship', 'dungeon', 'factory', 'tabletop'].includes(world.terrain) && type !== 'spikes' ? CHUNKS[world.terrain] : type === 'crate' && world.terrain === 'jungle' ? CHUNKS.idol : type === 'tree' && world.terrain === 'castle' ? CHUNKS.wall : CHUNKS[type]);
const GLITTER = [0xff8fd8, 0xb47cff, 0xffe14d, 0x7de8ff, 0x9dff8a, 0xffffff];
const wait = (delay, run) => (delay > 0 ? later.push({ t: delay, run }) : run());
const react = {
  hop() { sound.hop(); },
  bump() { sound.bump(); },
  landed({ was }) {
    if (was === 'bump') return;
    goblin.onLanded();
    if (was === 'fling' || goblin.hover < 0.3) fx.dust(stage.x(world.goblin.x), stage.x(world.goblin.y), was === 'fling' ? 12 : 3);
    if (was === 'fling') { sound.thud(); stage.shake(0.25); }
  },
  throw() { goblin.onThrow(); sound.toss(); haptics.buzz(12); },
  noTurn() { sound.nope(); },
  noThrow() { sound.nope(); haptics.buzz(8, 40, 8); },
  land({ bomb }) { sound.thud(); fx.dust(stage.x(bomb.x), stage.x(bomb.y), 5); },
  explode({ bomb, tiles, chain, count }) {
    const def = EXPLOSIVES[bomb.type];
    const x = stage.x(bomb.x);
    const z = stage.x(bomb.y);
    if (bomb.rock) {                                     // a boulder: it smashes, and nothing burns
      fx.shatter(x, z, [0x8a8794, 0xa3a0ac, 0x74717f], 16, 0);
      fx.poof(x, z, 0xcfcad6, 8);
      for (const t of tiles) { fx.dust(stage.x(t.x), stage.x(t.y), 6, stage.look.dirt[1]); fx.shatter(stage.x(t.x), stage.x(t.y), [0xa3a0ac, 0x74717f], 3, t.dist * SPREAD_DELAY); }
      sound.stomp(); sound.smash(); sound.thud();
    } else {
      fx[def.dazzle ? 'firework' : 'explosion']({ tiles, tint: def.tint, x, z, reach: def.shape === 'line' ? 1 : world.reachOf(bomb.type, bomb.foe), count });
      sound.boom(bomb.type, count, tiles.length);
    }
    haptics.blast(tiles.length, def.power, count);
    wildlife.spook(x, z, tiles.length);
    stage.shake(0.3 + tiles.length * 0.024 + def.power * 0.04 + Math.min(0.3, count * 0.02));
    if (sinceFreeze > 0.3) { freeze = 0.04; sinceFreeze = 0; }
    hud.link(count, chain.pot, def.tint);
    if (count > 1) hud.floater(`×${count}`, x, 1.3, z, 0xffffff, Math.min(2.2, 1 + count * 0.07));
  },
  obstacleCracked({ obstacle, dist }) {
    wait(dist * SPREAD_DELAY, () => {
      actors.wobble(obstacle.id);
      sound.crack();
      fx.shatter(stage.x(obstacle.x), stage.x(obstacle.y), chunksOf(obstacle), 4, 0);
    });
  },
  // Vs. Puzzle: more to destroy, and the bomb for it.
  delivery({ set }) {
    for (const t of set.tiles) { fx.poof(stage.x(t.x), stage.x(t.y), 0xc98bff); fx.dust(stage.x(t.x), stage.x(t.y), 4); }
    fx.ring(stage.x(set.x), stage.x(set.y), 1.6, 0xc98bff, 0.7);
    hud.floater(`+1 ${EXPLOSIVES[set.type].name}`, stage.x(set.x), 1.2, stage.x(set.y), 0xffd23e, 1.1);
    sound.thud(); stage.shake(0.25);
    if (duel && Math.random() < 0.5) wait(0.35, () => sound.laugh(sender));         // whoever sent it
  },
  obstacleBroken({ obstacle, dist }) {
    const hit = duel?.broke();
    if (hit) hud.announce(`Take that, ${hit.name}!`);
    fx.shatter(stage.x(obstacle.x), stage.x(obstacle.y), chunksOf(obstacle), 16, dist * SPREAD_DELAY);
    wait(dist * SPREAD_DELAY, () => sound.smash());
  },
  hutCracked({ hut, dist, from }) {
    const mid = middle(hut);
    wait(dist * SPREAD_DELAY, () => {
      actors.wobble(hut.id);
      if (!hut.shed) actors.wreckage.blow(hut, from, world, true);
      sound.crack();
      sound.creak();
      fx.shatter(stage.x(mid.x), stage.x(mid.y), hutColors(world.terrain), 8, 0);
    });
  },
  hutBroken({ hut, from }) {
    const n = hut.cells.length;
    const mid = middle(hut);
    const [x, z] = [stage.x(mid.x), stage.x(mid.y)];
    actors.wreckage.blow(hut, from, world);
    for (const [cx, cy] of hut.cells) {
      fx.shatter(stage.x(cx), stage.x(cy), hutColors(world.terrain), 14, 0);
      for (let i = 0; i < 3; i++) fx.smoke(stage.x(cx), stage.x(cy), 0.5);
    }
    fx.ring(x, z, 1.6 + n * 0.35, 0xfff6df, 0.7);
    fx.flash(x, 0.9, z, 3 + n * 0.5);
    sound.wreck(n);
    haptics.buzz(60 + n * 15, 40, 40, 30, 25);
    stage.shake(0.3 + n * 0.07);
    // A beat of slow motion to watch the roof go.
    if (!stage.calm) slow = Math.max(slow, 0.25 + n * 0.09);
    hud.floater(n === 1 ? 'Privy party!' : n < 4 ? 'Shed-splosion!' : 'Demolished!', x, 2, z, 0xffd23e, 1 + n * 0.07);
  },
  chest() { wait(0.75, () => { sound.thud(); sound.clink(); }); },
  opened({ chest, prize }) {
    const [x, z] = [stage.x(chest.x), stage.x(chest.y)];
    sound.shop();
    const nasty = !!prize;
    haptics.buzz(...(nasty ? [70, 40, 70] : [25, 30, 25]));
    fx.poof(x, z, nasty ? 0x8a7f96 : 0xffe08a, 9);
    if (prize === 'keg') { hud.floater('It\u2019s lit! Run!', x, 1.8, z, 0xff6a5a, 1.2); sound.fuse(); }
    else if (prize === 'trap') hud.floater('It\u2019s a trap!', x, 2.2, z, 0xff6a5a, 1.1);
  },
  took({ chest, item: { kind, id }, next }) {
    haptics.buzz(12);
    if (kind !== 'unlock') return;
    sound.buy();
    hud.floater(`${EXPLOSIVES[id].name} ${next ? 'for next round' : 'unlocked'}!`, stage.x(chest.x), 1.8, stage.x(chest.y), EXPLOSIVES[id].tint, 1);
  },
  emptied({ chest }) { actors.openChest(chest); },
  targetHit({ target }) { actors.wobble(target.id); sound.crack(); },
  targetDown({ target, from }) {
    const x = stage.x(target.x);
    const z = stage.x(target.y);
    actors.launch(target, from);
    fx.shatter(x, z, CHUNKS[target.type], 9, 0);
    sound.down();
  },
  fling() { goblin.onFling(); sound.fling(); },
  hurt({ cost, saved }) {
    const me = goblin === mine;
    if (saved) {
      sound.choir();
      hud.announce('Divine intervention!');
      fx.ring(goblin.pos.x, goblin.pos.z, 1.6, 0xffe98a, 0.8);
      say('knack', { pressing: true });
    } else if (world.hearts) say('hurt', { chance: 0.6 });
    sound.hurt();
    haptics.buzz(90, 50, 60);
    if (me) { hud.hurt(); stage.shake(0.35); }
    if (cost) hud.floater(`-${cost}`, goblin.pos.x, 1.2, goblin.pos.z, 0xff4256, 1.3);
  },
  miracle({ hearts, bombs }) {
    const { x, z } = goblin.pos;
    wait(0.7, () => { hud.floater(`+${hearts} hearts`, x, 0.2, z, 0xe58a9a, 1.1); sound.sparkle(); });
    if (bombs) wait(2, () => hud.floater('All bombs ready!', x, 0.2, z, 0xffe98a, 1.1));
  },
  kaput() {
    const ended = world;
    // In a race you go straight back to the start of the room.
    if (duel) {
      hud.announce(ended.dead ? 'Caught in your own blast! Start again' : 'Out of bombs! Start again');
      sound.kaput();
      wait(1.6, () => { if (world === ended && !duel.over) retry(); });
      return;
    }
    say('kaput', { pressing: true });
    if (ended.dead) slow = 0.9;
    if (ended.dead) dirge(); else sound.kaput();
    haptics.buzz(180, 70, 120, 70, 260);
    // Let the last chain finish paying, and the skull cloud blow away, before the results.
    const show = () => {
      if (world !== ended) return;
      if (ended.liveChains.size || (ended.dead && !(goblin.deadT > LIFE))) wait(0.3, show); else {
        hud.gameOver(ended, runBest);
        const s = !ended.coop && !ended.sandbox && ended.mode !== 'puzzle' && mainMenu.saves.read(ended.mode);
        $('#reload').hidden = !s || s.mode !== ended.mode;
        if (s) $('#reload').textContent = `Load ${s.mode === 'rush' ? 'fight' : 'round'} ${s.round + 1}`;
      }
    };
    wait(ended.dead ? 1.6 : 1, show);
  },
  downed() { dirge(); hud.announce(goblin === mine ? 'Knocked out!' : `${world.me.name} is down!`); },
  revived() { fx.ring(goblin.pos.x, goblin.pos.z, 1.4, 0xa8e05a, 0.7); sound.regrow(); },
  left() { hud.announce(`${world.me.name} has left`); if (world.phase === 'shop') world.as(world.local, () => hud.updateShop(world)); },
  bout({ winner }) {
    hud.announce(!winner ? 'Nobody left standing!' : winner === world.local ? 'You win the round!' : `${winner.name} wins the round!`);
    if (winner !== world.local) return;
    sound.victory();
    wait(0.5, cackle);
    wait(0.6, () => say('won', { pressing: true }));
  },
  // However long the call took to come back counts toward the next one.
  beat() { beat = { since: Math.max(0, Math.min(BEAT.carry, beat.since - BEAT.every)), open: 0 }; },
  match({ winner }) {
    const ended = world;
    $('#shop').hidden = true;
    if (winner === world.local) { sound.victory(); wait(0.5, cackle); } else sound.kaput();
    wait(2, () => { if (world === ended) hud.gameOver(ended, runBest); });
  },
  bought() { if (goblin === mine) { sound.buy(); hud.updateShop(world); } },
  ready() { world.as(world.local, () => hud.updateShop(world)); },
  round({ round }) {
    bill.close();
    if (world.coop) { $('#shop').hidden = true; document.activeElement?.blur(); sound.setSong(world.terrain); }
    fx.cleanGround();
    if (round > 1) dress();
    if (world.sandbox) hud.announce(level.name);
    if (world.mode !== 'rush' && (round > 1 || world.versus)) { hud.announce(`Round ${round}`); sound.horn(); }
    wait(1.2, () => say('start'));
  },
  puzzle({ number }) {
    solvedBest = runBest;
    if (duel) { hud.announce(`Room ${number}`); return; }
    hud.announce(`Puzzle ${number}`);
    wait(1.2, () => say('start', { chance: 0.6 }));
    if (number > 1) {                                // kept even if you stop here
      hud.record(world, runBest);
      mainMenu.keep(world.snapshot(), number % 5 === 1 && number > resumed);
    }
  },
  wave({ wave, of }) { hud.announce(`Wave ${wave} of ${of}`); sound.horn(); },
  boss({ enemy, all }) {
    hud.announce(all.length > 1 ? `${['Two', 'Three', 'Four', 'Five', 'Six', 'Seven'][all.length - 2]} at once!` : `${nickname(enemy.who)}!`);
    sound.horn();
    sound.bossSong();
    if (all.some((e) => e.who === 'spooncroft')) sound.readySolo();
    wait(1.3, () => { if (!world.foes.list.includes(enemy)) return; if (sound.voiced(enemy.who)) sound.laugh(enemy.who); heckle(enemy, 'start', { pressing: true }); });
  },
  bossThrow({ enemy }) { sound.toss(); heckle(enemy, 'chain', { chance: 0.12 }); },
  bossKnack({ enemy, kind, drink, from, how, sips }) {
    const [x, z] = middleOf(enemy);
    const float = (text, tint) => hud.floater(text, x, 2.3, z, tint, 1.1);
    const atTree = (text) => hud.floater(text, stage.x(from[0].x), 0.9, stage.x(from[0].y), 0xb8f07a, 1.1);       // clear of what it is saying
    const done = {
      gulp: () => { sound.gobble(); float('Gulp!', 0xffd23e); heckle(enemy, 'knack', { chance: 0.4 }); },
      burst: () => { float('Urp!', 0xffa040); stage.shake(0.3); },
      hurl: () => { if (enemy.who === 'ogre') sound.grunt(); sound.toss(); float(enemy.who === 'ogre' ? 'Catch!' : 'Ptooey!', 0xffb46a); heckle(enemy, 'knack', { chance: 0.4 }); },
      pose: () => { sound.blink(); fx.poof(stage.x(from.x), stage.x(from.y), 0xffd23e, 10); hud.floater('Where did it go?', stage.x(from.x), 1.8, stage.x(from.y), 0xffd23e, 1.1); },
      reveal: () => { sound.creak(); fx.poof(x, z, 0xffd23e, 9); float(how === 'found' ? 'Found it!' : 'Surprise!', 0xffd23e); },
      // The Oak, drinking from the trees beside it.
      sap: () => { atTree(`Drinking sap: ${sips} of ${GROVE.sap}`); foes.roots.drink(from, x, z); },
      mend: () => { if (from) { atTree('+1 heart from the tree!'); foes.roots.drink(from, x, z); } else float('+1 heart', 0xe58a9a); sound.sparkle(); },
      sow: () => { sound.sprout(); heckle(enemy, 'knack', { chance: 0.25 }); },
      grow: () => { sound.groan(); heckle(enemy, 'knack', { chance: 0.4 }); },
      heartbreak: () => float('With feeling!', 0x9fb4ff),
      communion: () => { sound.gulp(); float('+1 heart', 0xe58a9a); fx.poof(x, z, 0xb58cf0, 6); heckle(enemy, 'drink', { chance: 0.6 }); },
      experiment: () => { sound.laugh(enemy.who); float('For science!', 0xff9a3c); },
      ballad: () => { sound.sparkle(); float('Power ballad!', 0x9fb4ff); heckle(enemy, 'knack', { pressing: true }); },
      guzzle: () => { sound.gulp(); float(DRINKS[drink].name, DRINKS[drink].tint); fx.poof(x, z, DRINKS[drink].tint, 7); heckle(enemy, 'drink', { chance: 0.5 }); },
      snare: () => heckle(enemy, 'knack', { chance: 0.4 }),
      shrug: () => { if (MONSTERS[enemy.who]) { float('No effect!', 0xff9a3c); return; } sound.laugh(enemy.who); foes.wobble(enemy.id); float('Didn\u2019t feel a thing!', 0xff9a3c); heckle(enemy, 'knack', { chance: 0.4 }); },
      miracle: () => { sound.choir(); hud.announce('Divine intervention!'); fx.ring(x, z, 2, 0xffe98a, 0.8); heckle(enemy, 'knack', { pressing: true }); },
    };
    done[kind]?.();
  },
  pilfer({ enemy, amount }) {
    sound.coins();
    haptics.buzz(30);
    hud.floater(`-${amount} gold`, goblin.pos.x, 1.4, goblin.pos.z, 0xffd23e, 1.1);
    heckle(enemy, 'knack', { chance: 0.6 });
  },
  decoy({ x, y }) { sound.poof(); fx.poof(stage.x(x), stage.x(y), 0xffd23e, 9); hud.floater('Just air!', stage.x(x), 1.2, stage.x(y), 0xffe9a8, 0.9); },
  sown({ x, y }) { fx.poof(stage.x(x), stage.x(y), 0xc86bd8, 5); },
  lash({ enemy, tiles }) { sound.slurp(); haptics.buzz(30); foes.lick(enemy, tiles); },
  breath({ enemy, tiles }) { sound.roar(); react.scorch({ enemy, tiles }); },
  landing({ enemy, tiles }) {
    sound.stomp(); sound.thud();
    haptics.buzz(90, 30, 60);
    stage.shake(0.75);
    const [x, z] = middleOf(enemy);
    fx.ring(x, z, 3.4, 0xffc06a);
    wildlife.spook(x, z, 8);
    for (const t of tiles) { fx.dust(stage.x(t.x), stage.x(t.y), 9, stage.look.dirt[1]); stage.mow(t.x, t.y); }
  },
  volley({ enemy, kind }) {
    const [x, z] = middleOf(enemy);
    if (kind === 'boulder') { sound.grunt(); sound.toss(); return; }
    sound.cannon();
    stage.shake(0.35);
    fx.poof(x, z, 0xe8e4ea, 12);
    heckle(enemy, 'knack', { chance: 0.25 });
  },
  roots({ tiles }) {
    foes.roots.burst(tiles);
    sound.groan(); sound.crack();
    haptics.buzz(40, 20, 40);
    stage.shake(0.3);
    for (const t of tiles) { fx.shatter(stage.x(t.x), stage.x(t.y), [0x6b4a30, 0x8a6238, 0x7fae3e], 9, 0); fx.dust(stage.x(t.x), stage.x(t.y), 5, stage.look.dirt[1]); }
  },
  flit({ enemy }) { sound.sparkle(); fx.poof(stage.x(enemy.fromX), stage.x(enemy.fromY), 0xff9be0, 7); },
  smite({ tiles }) {
    sound.choir();
    haptics.buzz(60, 30, 40);
    stage.shake(0.45);
    for (const t of tiles) {
      const [x, z] = [stage.x(t.x), stage.x(t.y)];
      fx.flash(x, 0.6, z, 1.5);
      fx.ring(x, z, 0.8, 0xffe98a, 0.45);
      for (let i = 0; i < 10; i++) fx.bit(fx.sparks, x, 0.2 + i * 0.3, z, 0.5, 1.5, 0.1, 0.5, i % 2 ? 0xffdf6b : 0xffffff);
    }
  },
  hex({ enemy, at, kind }) {
    const [x, z] = [stage.x(at.x), stage.x(at.y)];
    sound.cast();
    fx.tracer(stage.x(enemy.x), stage.x(enemy.y), x, z);
    fx.poof(x, z, 0x6fd6c8, 12);
    if (kind === 'hit') { sound.baa(); haptics.buzz(60, 30, 60); hud.floater('Baa?!', x, 1.5, z, 0xfff6df, 1.3); heckle(enemy, 'knack', { pressing: true }); }
    else if (kind === 'backfire') heckle(enemy, 'backfire', { pressing: true });
  },
  unwoolled() { sound.poof(); fx.poof(goblin.pos.x, goblin.pos.z, 0xd8d0e8, 8); },
  goblinDazed() { sound.nope(); haptics.buzz(30, 30, 30); hud.floater('Dazzled! No throwing', goblin.pos.x, 1.5, goblin.pos.z, 0xff9be0, 1); },
  areaWon({ wave }) { duel?.solved(wave); hud.announce(duel ? `Room ${wave} cleared!` : world.puzzle ? `Puzzle ${wave} solved!` : `Wave ${wave} cleared!`); sound.payout(3); },
  patter() { sound.patter(); fx.dust(goblin.pos.x, goblin.pos.z, 1, stage.look.dirt[1]); },
  gateBlown({ laughs }) {
    const [gx, gy] = world.gateway(0);
    const [x, z] = world.gateway(0.6).map((v) => stage.x(v));
    const right = world.gate.side === 'right';
    const tiles = [-1, 0, 1].flatMap((i) => [0, 1].map((n) => ({ x: right ? gx + i : -n, y: right ? -n : gy + i, dist: Math.abs(i) })));
    fx.explosion({ tiles, tint: 0xffa63d, x, z, reach: 1.4, count: 4 });
    fx.shatter(x, z, gateColors(world.terrain), 34, 0);
    fx.flash(x, 0.9, z, 4);
    gate.blow();
    sound.boom('barrel', 1, 12);
    sound.wreck(3);
    haptics.buzz(110, 40, 60, 30, 30);
    stage.shake(0.75);
    if (!stage.calm) slow = 0.35;
    wildlife.spook(x, z, 9);
    hud.floater('Knock knock!', x, 2.2, z, 0xffd23e, 1.2);
    if (world.who === 'laurel') confetti.burst(x, z, tiles);
    if (laughs) { wait(0.25, () => { cackle(true); hud.floater('Heh heh heh!', goblin.pos.x, 1.7, goblin.pos.z, 0xa8e05a, 1); }); }
  },
  area() { fx.cleanGround(); dress(); sound.setSong(world.terrain); },
  roundWon({ round }) {
    const size = RUSH.size(round + 1);
    hud.announce(world.mode !== 'rush' ? `Round ${round} won!` : size > RUSH.size(round) ? `Fight ${round} won! Now ${size} at a time` : `Fight ${round} won!`);
    sound.victory(); wait(0.5, cackle);
    wait(0.6, () => say('won', { pressing: true }));
  },
  retreat({ enemy }) { if (enemy.state !== 'arrive') fx.poof(...middleOf(enemy), 0xd8d0e8); },
  shop() {
    hud.openShop(world);
    if (world.mayhem.on) bill.show(world, `${world.mode === 'rush' ? 'Fight' : 'Round'} ${world.round}`);
    sound.shop();
    sound.setSong('level_between');
    // Every boss beaten is saved. One just loaded needn't be. Boss Rush, being all bosses,
    // only asks about a file after every few.
    if (!world.coop && world.round > resumed && (world.mode === 'rush' || world.round % BOSS.every === 0)) mainMenu.keep(world.snapshot(), world.round % BOSS.every === 0);
  },
  bottle() { sound.clink(); },
  offer() { sound.clink(); haptics.buzz(25); },
  drink({ bottle, lost, party }) {
    goblin.drink();
    const { name, tint } = DRINKS[bottle.type];
    sound.gulp();
    hud.floater(name, goblin.pos.x, 1.3, goblin.pos.z, tint, 1);
    fx.poof(goblin.pos.x, goblin.pos.z, tint, 5);
    if (lost) wait(0.5, () => hud.floater(`${DRINKS[lost].name} wears off`, goblin.pos.x, 1.7, goblin.pos.z, 0xb9b3c4, 0.7));
    if (bottle.type === 'trow') wait(0.6, () => sound.fiddle());
    if (party) { hud.announce('Beverage Goblin!'); sound.party(); }
    if (world.phase !== 'shop') { if (party && world.who === 'rahrah') say('knack', { pressing: true }); else say('drink', { chance: 0.6 }); }
  },
  woreOff({ drink }) { hud.floater(`${DRINKS[drink].name} wears off`, goblin.pos.x, 1.7, goblin.pos.z, 0xb9b3c4, 0.7); },
  heal({ amount }) { hud.floater(`+${amount} heart${amount > 1 ? 's' : ''}`, goblin.pos.x, 1.8, goblin.pos.z, 0xe58a9a, 0.9); },
  arrived({ enemy }) {
    if (ENEMIES[enemy.type].name) { hud.announce(`${ENEMIES[enemy.type].name}!`); stage.shake(0.35); }
    fx.poof(...middleOf(enemy), 0xffffff, enemy.wide ? 14 : 6);
    sound.thud();
  },
  windup({ enemy }) { ({ knight: () => sound.hooves(), dwarf: () => sound.cock(), wizard: () => sound.cast(), archer: () => sound.draw(), longbow: () => sound.draw(), ice: () => sound.chill(), flame: () => sound.crackle(), titan: () => sound.creak(),
    boss: () => ({ broadside: () => sound.fuse(), hex: () => sound.cast(), smite: () => sound.sparkle(), breath: () => sound.crackle(), soar: () => { sound.flap(); fx.dust(...middleOf(enemy, enemy.tookOff), 20, stage.look.dirt[1]); heckle(enemy, 'knack', { chance: 0.3 }); },
      shell: () => sound.fuse(), roll: () => sound.rumble(), boulder: () => sound.grunt(), club: () => (enemy.who === 'giltmaw' ? sound.creak() : enemy.who === 'oak' ? sound.groan() : sound.grunt()), lash: () => sound.creak(), roots: () => sound.creak() })[enemy.plan]?.() })[enemy.type]?.(); },
  stomp({ enemy }) { sound.stomp(); stage.shake(0.14); fx.dust(stage.x(enemy.x), stage.x(enemy.y), 6, stage.look.dirt[1]); },
  punch({ tiles }) {
    sound.punch();
    haptics.buzz(90, 30, 50);
    stage.shake(0.6);
    const [t] = tiles;
    fx.ring(stage.x(t.x), stage.x(t.y), 1.7, 0xffc06a);
    for (const q of tiles) { fx.dust(stage.x(q.x), stage.x(q.y), 9, stage.look.dirt[1]); stage.mow(q.x, q.y); }
  },
  spikes({ enemy, tiles }) {
    sound.spikes();
    haptics.buzz(35, 20, 35);
    stage.shake(0.3);
    actors.ripple = new Map(tiles.map((t, i) => [`${t.x},${t.y}`, i * 0.045]));
    foes.auras.sweep('ice', tiles, enemy);
  },
  scorch({ enemy, tiles }) {
    const mid = tiles[Math.floor(tiles.length / 2)];
    if (!mid) return;
    fx.explosion({
      tiles: tiles.map((t) => ({ ...t, dist: Math.abs(t.x - enemy.x) })), tint: 0xff7a1e, x: stage.x(mid.x), z: stage.x(mid.y), reach: 0.6, count: 1,
    });
    foes.auras.sweep('flame', tiles, enemy);
    sound.fireball();
    haptics.blast(tiles.length, 1, 1);
    stage.shake(0.4);
    wildlife.spook(stage.x(mid.x), stage.x(mid.y), tiles.length);
  },
  melted({ x, y }) { fx.splash(stage.x(x), stage.x(y), true, 5); },
  gallop({ enemy }) { sound.gallop(); fx.dust(stage.x(enemy.fromX), stage.x(enemy.fromY), 5); },
  crash({ x, y }) {
    sound.crash();
    haptics.buzz(45);
    stage.shake(0.3);
    const o = world.obstacleAt(x, y);
    if (o) actors.wobble(o.id);
    if (o?.type === 'hut') sound.creak();
    fx.shatter(stage.x(x), stage.x(y), [0xb9c4dc, 0xfff2a0], 8, 0);
  },
  shot({ enemy, to }) {
    sound.musket();
    fx.tracer(stage.x(enemy.x + enemy.dir[0] * 0.5), stage.x(enemy.y + enemy.dir[1] * 0.5), stage.x(to.x), stage.x(to.y));
  },
  fireball({ x, y, tiles }) {
    fx.explosion({
      tiles: tiles.map((t) => ({ ...t, dist: Math.max(Math.abs(t.x - x), Math.abs(t.y - y)) })),
      tint: 0x2fe08a, x: stage.x(x), z: stage.x(y), reach: 1, count: 1,
    });
    sound.fireball();
    haptics.blast(tiles.length, 1, 1);
    stage.shake(0.5);
    wildlife.spook(stage.x(x), stage.x(y), tiles.length);
  },
  blink({ enemy, from }) {
    fx.poof(stage.x(from.x), stage.x(from.y), 0x2fe08a);
    fx.poof(stage.x(enemy.x), stage.x(enemy.y), 0x2fe08a);
    sound.blink();
  },
  // ---- what each goblin can do ----
  glitter({ bomb, tiles }) {
    sound.sparkle();
    confetti.burst(stage.x(bomb.x), stage.x(bomb.y), tiles);
    for (const t of tiles) for (let i = 0; i < 3; i++) {
      const [x, z] = [stage.x(t.x) + Math.random() - 0.5, stage.x(t.y) + Math.random() - 0.5];
      fx.bit(fx.sparks, x, 0.3 + Math.random() * 0.8, z, 1.2, 2.6, 0.13, 0.9, GLITTER[Math.floor(Math.random() * GLITTER.length)]);
    }
    fx.ring(stage.x(bomb.x), stage.x(bomb.y), world.reachOf(bomb.type) + 1, 0xff9be0, 0.5);
  },
  plunder({ x, y }) { hud.floater('Plunder!', stage.x(x), 1.9, stage.x(y), 0xffd23e, 1.1); say('knack', { chance: 0.35 }); },
  tracked({ x, y }) { hud.floater('Good hunting!', stage.x(x), 1.9, stage.x(y), 0x8fe08a, 1); say('knack', { chance: 0.35 }); },
  shrug() { hud.floater('Didn\u2019t feel a thing!', goblin.pos.x, 1.4, goblin.pos.z, 0xff9a3c, 0.9); cackle(true); say('knack'); },
  ballad() { carried().sing(2.5); sound.sparkle(); hud.floater('Power ballad!', goblin.pos.x, 1.7, goblin.pos.z, 0x9fb4ff, 1.1); say('knack', { pressing: true }); },
  power({ kind }) {
    goblin.onThrow();
    haptics.buzz(20);
    sound.cast();
    carried().surge(2.5);
    if (kind !== 'sheep') say(kind, { pressing: true });
  },
  whisk({ from, x, y }) {
    fx.poof(stage.x(from.x), stage.x(from.y), 0xb07cf0, 14);
    fx.poof(stage.x(x), stage.x(y), 0xb07cf0, 14);
    fx.ring(stage.x(x), stage.x(y), 1.1, 0xd8b8ff, 0.5);
    sound.blink();
  },
  spellReady({ spell }) { sound.sparkle(); hud.floater(`${POWERS[spell].name}!`, goblin.pos.x, 1.6, goblin.pos.z, POWERS[spell].tint, 1); },
  polymorphed({ enemy }) {
    const [x, z] = middleOf(enemy);
    fx.poof(x, z, 0x6fd6c8, 12);
    const wrong = enemy.form === 'chicken';
    if (wrong) sound.cluck(); else sound.baa();
    hud.floater(wrong ? 'Bawk?!' : 'Baa!', x, 1.6, z, 0xfff6df, 1.2);
    if (!world.knack.spells) return;          // the boss did it to himself
    say(wrong ? 'backfire' : 'knack', { pressing: true });
  },
  restored({ enemy, by }) {
    const [x, z] = middleOf(enemy);
    fx.poof(x, z, by ? 0x2fe08a : 0xd8d0e8, 8);
    sound.poof();
    if (!by) return;
    foes.wobble(by.id);
    sound.cast();
    fx.poof(stage.x(by.x), stage.x(by.y), 0x2fe08a, 5);
    hud.floater('Counterspell!', stage.x(by.x), 1.9, stage.x(by.y), 0x7dffb8, 1.1);
    say('countered', { pressing: true });
  },
  dazzled({ enemy }) { foes.wobble(enemy.id); hud.floater('Dazzled!', middleOf(enemy)[0], 1.5, middleOf(enemy)[1], 0x8ff0e4, 0.9); },
  burn() { sound.crackle(); },
  enemyHit({ enemy }) { foes.wobble(enemy.id); sound.crack(); if (enemy.who) { if (MONSTERS[enemy.who]) sound.thud(); else sound.hurt(); heckle(enemy, 'hurt', { chance: 0.5 }); } },
  enemyDown({ enemy, x, y }) {
    if (enemy.who) {
      heckle(enemy, 'kaput', { pressing: true });
      stage.shake(0.5);
      haptics.buzz(110, 50, 60);
      if (!stage.calm) slow = 0.8;
    }
    foes.perish(enemy);
    if (enemy.who === 'spooncroft') sound.ballad();
    sound.poof();
    if (enemy.type === 'ice' || enemy.type === 'flame') foes.auras.burst(enemy.type, stage.x(x), stage.x(y));
    fx.shatter(stage.x(x), stage.x(y), [0xffd23e, 0xffe98a, 0xb9c4dc], 14, 0);
    if (world.terrain === 'graveyard') sound.rattle(); else sound.foeDown(MONSTERS[enemy.who] ? `${enemy.who}down` : enemy.type);
  },
  coins({ coin, amount }) {
    sound.coins();
    hud.floater(`+${amount}`, stage.x(coin.x), 1.2, stage.x(coin.y), 0xffd23e, 1.1);
  },
  bombDrop({ find }) { wait(0.25, () => sound.crack()); fx.dust(stage.x(find.x), stage.x(find.y), 5); },
  found({ find }) {
    sound.coins();
    haptics.buzz(20);
    hud.floater(`+1 ${EXPLOSIVES[find.type].name}`, stage.x(find.x), 1.3, stage.x(find.y), 0x8dee4f, 1.1);
  },
  chainEnd({ count, pot, total, tricks }) {
    // Worth shouting about.
    if (tricks > 1) wait(0.5, () => { hud.announce(['Trick shot!', 'Splendid contraption!', 'Goblin genius!'][Math.min(2, tricks - 2)]); sound.tada(tricks); });
    runBest = Math.max(runBest, count);
    if (count >= 6) slow = 0.55;
    if (count >= 4 && !world.over && playing) { if (count >= 6 || Math.random() < 0.5) wait(0.35, cackle); else goblin.laugh(); say('chain'); }
    wait(0.3, () => { hud.pay(count, pot, total); if (total && count > 1) { sound.payout(count); haptics.buzz(...Array(Math.min(5, count)).fill([14, 45]).flat()); } });
  },
  loose({ enemy, tiles }) {
    sound.bow(tiles.length);
    for (const t of tiles) fx.loose(stage.x(enemy.x), stage.x(enemy.y), stage.x(t.x), stage.x(t.y), FALL_TIME);
  },
  arrows({ tiles }) { sound.arrows(); for (const t of tiles) fx.dust(stage.x(t.x), stage.x(t.y), 4, stage.look.dirt[1]); },
  trapThrown() { sound.trap(); },
  kick({ bomb }) {
    const [x, z] = [stage.x(bomb.fromX), stage.x(bomb.fromY)];
    sound.kick();
    haptics.buzz(30);
    fx.dust(x, z, 6);
    hud.floater('Boot!', x, 1.5, z, 0xffb45e, 1);
  },
  nudge({ bomb }) {
    const [x, z] = [stage.x(bomb.fromX), stage.x(bomb.fromY)];
    sound.kick();
    haptics.buzz(25);
    fx.dust(x, z, 6);
    hud.floater('Nudge!', x, 1.5, z, 0xffe07a, 1);
  },
  trapSprung({ trap }) {
    const [x, z] = [stage.x(trap.x), stage.x(trap.y)];
    sound.snap(trap.type);
    haptics.buzz(60, 30, 30);
    hud.floater(TRAPS[trap.type].name, x, 1.7, z, 0xffb45e, 1);
    if (trap.type === 'ice') fx.splash(x, z, true); else fx.shatter(x, z, trap.type === 'snare' ? [0xc9a45e, 0xa9844a] : [0x7d818f, 0xd4d7e0], 9, 0);
  },
  trapBroken({ trap }) { sound.crack(); fx.shatter(stage.x(trap.x), stage.x(trap.y), [0x7d818f, 0xd4d7e0, 0x9c4a34], 8, 0); },
  stuck() { sound.nope(); hud.floater('Snared!', goblin.pos.x, 1.3, goblin.pos.z, 0xffb45e, 0.9); },
  bridgeShaken({ x, y }) { river.shake(x, y); sound.creak(); fx.shatter(stage.x(x), stage.x(y), [0x9a7046, 0x6e4f33], 4, 0); },
  bridgeBroken({ x, y }) { haptics.buzz(120, 30, 60); sound.smash(); sound.splash(); fx.shatter(stage.x(x), stage.x(y), [0x9a7046, 0x87603b, 0x6e4f33], 20, 0); fx.splash(stage.x(x), stage.x(y), false, 8); },
  frenzy({ mob: all }) {
    hud.announce('Goblin Frenzy!');
    sound.horn();
    sound.giggle(all.length);
    haptics.buzz(40, 30, 40, 30, 80);
    stage.shake(0.3);
    for (const m of all) fx.ring(stage.x(m.x), stage.x(m.y), 1, 0xa8e05a, 0.5);
  },
  frenzyOver() { sound.poof(); },
  imp({ imp, kind, on }) {
    mob.swing(imp);
    const [x, z] = kind === 'punch' || kind === 'filch' ? middleOf(on) : [stage.x(on.fromX ?? on.x), stage.x(on.fromY ?? on.y)];
    const shout = (words, tint = 0xffe07a) => hud.floater(words, x, 1.5, z, tint, 1);
    if (kind === 'punch') { sound.kick(); foes.wobble(on.id); fx.dust(x, z, 6); shout(pick(['Pow!', 'Biff!', 'Right in the shins!', 'Bonk!'])); }
    else if (kind === 'filch') { sound.coins(); foes.wobble(on.id); shout(pick(['Yoink!', 'Mine now!', 'Finders keepers!'])); }
    else if (kind === 'light') { sound.fuse(); shout(pick(['Lit it!', 'Oops!', 'What\u2019s this string do?']), 0xffb45e); }
    else if (kind === 'arson') { sound.crackle(); shout('Hee hee!', 0xff9a5a); }
    else { sound.kick(); fx.dust(x, z, 6); shout(kind === 'return' ? 'Return to sender!' : 'Boot!', 0xffb45e); }
    if (Math.random() < 0.35) sound.giggle(1);
  },
  impBlown({ imp }) { mob.blow(imp); },
  phew() { hud.floater('Phew!', goblin.pos.x, 1.5, goblin.pos.z, 0xa8e05a, 0.75); },
  waddle({ bomb }) { if (bomb.type === 'chicken') sound.cluck(); else sound.patter(); },
  dareDone({ dare }) {
    hud.announce('Dare done!');
    sound.payout(4);
    sound.coins();
    hud.floater(`+${dare.gold}`, goblin.pos.x, 1.7, goblin.pos.z, 0xffd23e, 1.2);
  },
  parcel() { sound.select(); },
  delivered({ drink, x, y }) { wait(0.7, () => { sound.thud(); hud.floater(DRINKS[drink].name, stage.x(x), 1.3, stage.x(y), DRINKS[drink].tint, 0.95); fx.dust(stage.x(x), stage.x(y), 5); fx.ring(stage.x(x), stage.x(y), 0.9, DRINKS[drink].tint, 0.45); }); },
  bridgeBuilt({ x, y }) { sound.regrow(); fx.dust(stage.x(x), stage.x(y), 6, 0x9a7046); },
  iceBroken({ x, y }) { sound.ice(); fx.splash(stage.x(x), stage.x(y), true, 9); },
  splash({ x, y }) { sound.splash(); fx.splash(stage.x(x), stage.x(y), false, 18); hud.floater('Splash!', stage.x(x), 1.4, stage.x(y), 0xa9d8ee, 1); },
  drown({ enemy, x, y }) { if (enemy.who) heckle(enemy, 'kaput', { pressing: true }); foes.sink(enemy); sound.splash(); fx.splash(stage.x(x), stage.x(y), false, 20); hud.floater('Glug!', stage.x(x), 1.4, stage.x(y), 0xa9d8ee, 1.1); },
  fetched() { (mates.list.find((m) => m.goblin === goblin)?.trow || trow).grab(); },
  belts() { stage.running = 0.55; sound.belt(); },
  levelWon() {
    const ended = world;
    hud.announce('Level cleared!');
    sound.victory();
    wait(0.5, cackle);
    say('won', { pressing: true });
    wait(2, () => { if (world === ended) hud.gameOver(ended, runBest); });
  },
  dieThrown({ die }) { sound.toss(); fx.dust(stage.x(die.fromX), stage.x(die.fromY), 5); },
  dieLanded({ die, luck }) {
    const [x, z] = [stage.x(die.x), stage.x(die.y)];
    sound.dice();
    fx.dust(x, z, 4);
    if (!luck) { hud.floater(`${die.face}`, x, 1.3, z, 0xfff0c8, 0.8); return; }
    if (luck === 'fumble') {
      hud.announce('Natural 1!');
      hud.floater('Fumble! Here comes trouble', x, 1.7, z, 0xff8a6a, 1.1);
      sound.kaput();
      return;
    }
    hud.announce('Natural 20!');
    hud.floater('Critical hit!', x, 1.9, z, 0xffd23e, 1.4);
    confetti.burst(x, z, world.blast('firework', die.x, die.y));
    fx.ring(x, z, 3.4, 0xffd23e, 0.9);
    fx.flash(x, 1, z, 4);
    stage.shake(0.35);
    haptics.buzz(40, 30, 40, 30, 90);
    sound.victory();
  },
  // ---- gadgets ----
  trick({ kind, x, y, tricks }) { hud.floater(GADGETS[kind].shout, stage.x(x), 1.9, stage.x(y), 0xffe14d, 1 + tricks * 0.12); },
  tipped({ gadget, sent }) { gadgets.kick(gadget); if (sent) { sound.boing(); haptics.buzz(20); } else sound.creak(); },
  launched() { goblin.onFling(); sound.fling(); haptics.buzz(30, 30, 30); hud.floater('Wheee!', goblin.pos.x, 1.6, goblin.pos.z, 0xffe07a, 1.1); },
  foeFlung({ enemy }) { sound.fling(); foes.wobble(enemy.id); },
  catapulted({ gadget }) { gadgets.kick(gadget); sound.twang(); fx.dust(stage.x(gadget.x), stage.x(gadget.y), 6); },
  caught({ gadget, bomb }) {
    wait(bomb.timer - bomb.rolls, () => {
      if (!gadget) return;
      gadgets.kick(gadget);
      if (gadget.type === 'bumper') sound.boing(); else if (gadget.type === 'pipe') sound.pipe();
    });
  },
  loaded({ gadget }) { sound.clank(); sound.fuse(); haptics.buzz(20); hud.floater('Loaded!', stage.x(gadget.x), 1.5, stage.x(gadget.y), 0xffe07a, 1); },
  cannonFired({ gadget, bomb }) {
    const way = [Math.sign(bomb.x - gadget.x), Math.sign(bomb.y - gadget.y)];
    gadgets.kick(gadget);
    sound.cannon();
    haptics.buzz(70);
    stage.shake(0.45);
    const [x, z] = [stage.x(gadget.x) + way[0] * 0.6, stage.x(gadget.y) + way[1] * 0.6];
    fx.flash(x, 0.5, z, 1.6);
    for (let i = 0; i < 5; i++) fx.puff(x, 0.5, z, way[0] * (1 + i * 0.4), 0.4, way[1] * (1 + i * 0.4), 0.4, 0.6, 0xe4e0ea);
  },
  gonged({ gadget }) { gadgets.kick(gadget); sound.gong(); fx.ring(stage.x(gadget.x), stage.x(gadget.y), 2, 0xffd874, 0.7); hud.floater('BONNNG!', stage.x(gadget.x), 1.9, stage.x(gadget.y), 0xffd23e, 1.3); stage.shake(0.2); },
  rang({ gadget }) { gadgets.kick(gadget); sound.gong(); },
  turned({ gadget }) { gadgets.kick(gadget); wait(0.1, () => sound.creak()); },
  toppled({ gadget, way }) { gadgets.topple(gadget, way); sound.creak(); sound.rumble(); },
  crushed({ gadget, tiles }) {
    sound.smash(); sound.stomp(); stage.shake(0.5); haptics.buzz(60);
    for (const t of [gadget, ...tiles]) { fx.shatter(stage.x(t.x), stage.x(t.y), [0xb3afc4, 0x8f89aa, 0xd0cbdc], 9, 0); fx.dust(stage.x(t.x), stage.x(t.y), 8, 0xcfcad6); stage.mow(t.x, t.y); }
  },
  shoved() { sound.rumble(); },
  rolled({ gadget }) { fx.dust(stage.x(gadget.x), stage.x(gadget.y), 3, 0xcfcad6); stage.mow(gadget.x, gadget.y); },
  bonk({ gadget }) { sound.thud(); stage.shake(0.2); fx.shatter(stage.x(gadget.x), stage.x(gadget.y), [0x9a96a6, 0x7f7b8c], 5, 0); },
  spurted({ gadget, tiles }) {
    gadgets.kick(gadget);
    sound.pipe(); sound.fireball(); stage.shake(0.3);
    if (tiles.length) fx.explosion({ tiles: tiles.map((t) => ({ ...t, dist: t.dist })), tint: 0x6fd07f, x: stage.x(tiles[0].x), z: stage.x(tiles[0].y), reach: 0.6, count: 1 });
  },
  fizz() { sound.fuse(); },
  regrow({ x, y }) { sound.regrow(); fx.dust(stage.x(x), stage.x(y), 4); },
};

// The flair of whichever goblin it is.
// Spooncroft saves his solo for his own death; everyone else gets the sad trumpet.
const dirge = () => { if (world.knack.ballad) sound.ballad(); else sound.kaput(); };
const carried = () => mates.list.find((m) => m.goblin === goblin)?.flair || flair;
// What happens to one goblin, or is done by it. Everything else happens to everyone.
const PERSONAL = new Set(['hop', 'phew', 'bump', 'landed', 'launched', 'throw', 'noThrow', 'noTurn', 'fling', 'hurt', 'patter', 'drink', 'woreOff', 'heal', 'unwoolled', 'goblinDazed',
  'shrug', 'stuck', 'pilfer', 'hex', 'power', 'whisk', 'spellReady', 'polymorphed', 'ballad', 'plunder', 'tracked', 'fetched', 'trapSprung', 'chainEnd', 'found', 'downed', 'revived', 'left', 'bought', 'ready', 'late']);
function happen(e) {
  bill.witness(e);
  const mate = world.coop && PERSONAL.has(e.type) && e.seat !== world.local.seat && mates.of(e.seat);
  if (!mate) { react[e.type]?.(e); return; }
  // A phone only buzzes for its own goblin.
  const { on } = haptics;
  goblin = mate.goblin;
  haptics.on = false;
  world.as(mate.player, () => react[e.type]?.(e));
  haptics.on = on;
  goblin = mine;
}

// ---- the loop ----
// Copies of a shared game must all take the same steps, however fast this screen is.
const TICK = 1 / 60;
let lag = 0;
// Playing together, everything happens on a beat. Every copy keeps time, and the first call to
// come back from the relay counts; whoever sits further back holds on a little longer, in case
// those in front have gone quiet.
let beat = { since: 0, open: 0 };
function tickBeat(dt) {
  const w = world;
  if (!w.coop || w.over || w.phase !== 'play') { beat = { since: 0, open: 0 }; hud.beat = 1; return; }
  if (hud.offline || w.waiting) return;
  beat.since += dt;
  if (w.planning) beat.open += dt;
  const left = Math.max(BEAT.every - beat.since, BEAT.open - beat.open);
  hud.beat = left / BEAT.every;
  const rank = w.crew.filter((p) => !mates.away.has(p.seat)).indexOf(w.local);
  if (left <= -Math.max(0, rank) * BEAT.slack) w.callTime();
}
// Nobody can keep the others waiting for ever over a question, or in the shop in Vs.
let clock = null;            // { at, left }: what for, and the seconds left
function tickClock(dt) {
  tickBeat(dt);
  const w = world;
  const at = !w.coop || w.over ? null : w.waiting ? w.mine && `asked ${w.questions}`
    : w.versus && w.phase === 'shop' && !w.local.ready && w.crew.some((p) => p !== w.local && p.ready) && `shop ${w.round}`;
  if (!at) clock = null;
  else if (hud.offline) return;
  else if (clock?.at !== at) clock = { at, left: w.phase === 'shop' ? VERSUS.shop : BEAT.ask };
  else if ((clock.left -= dt) <= 0) {
    if (w.offer) w.answer(false); else if (w.loot) w.leaveChest(); else w.nextRound();
  }
  hud.clock = clock ? Math.max(1, Math.ceil(clock.left)) : 0;
}
// Closes on the goblin as it runs out of one area, opens on it in the next.
const iris = $('#iris');
// The title comes up on black. Once the field behind it is built and has been drawn a few
// times, so that it runs smoothly, a circle opens on it.
const TUNNEL = 1.1;      // seconds
const curtain = { t: 0, frames: 0 };
curtain.up = new Promise((done) => { curtain.done = done; });
function raise(real) {
  if (++curtain.frames < 4) return;
  curtain.t = splash.calm.matches ? TUNNEL : curtain.t + real;
  const k = Math.min(1, curtain.t / TUNNEL);
  const size = k ** 2.2 * Math.hypot(innerWidth, innerHeight) * 1.05;
  Object.assign(iris.style, { width: `${size}px`, height: `${size}px` });
  if (k < 1) return;
  iris.hidden = true;
  iris.classList.remove('black', 'shut');
  curtain.done();
}
function showIris(real) {
  if (iris.classList.contains('black')) { raise(real); return; }
  const s = world.scene;
  const k = !s ? 1 : s.step === 'enter' ? s.t / 0.55 : world.lastArea && !world.mayhem.on ? 1 : (s.left - 0.03) / 0.3;
  iris.hidden = k >= 1;
  if (k >= 1) return;
  const [x, y] = stage.toScreen(goblin.pos.x, 0.5, goblin.pos.z);
  const size = Math.max(0, k) ** 1.6 * Math.hypot(innerWidth, innerHeight) * 2;
  Object.assign(iris.style, { left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size}px` });
}
function step(real, seen = true) {
  sinceFreeze += real;
  let speed = 1;
  if (slow > 0) { slow -= real; speed = 0.35; }
  if (freeze > 0) { freeze -= real; speed = 0; }
  const dt = real * speed;
  time += real;
  quiet -= dt;
  const look = touch.on ? null : pointer;
  cursor = !playing || world.over || world.phase === 'shop' ? null : touch.on ? touch.aimed : look && stage.pick(...look);
  if (playing && world.coop) for (lag += dt * world.haste; lag >= TICK; lag -= TICK) world.update(TICK);
  else if (playing) world.update(dt);
  if (playing) tickClock(real);
  if (playing && !hud.offline) bots?.update(real);
  if (playing && duel) { duel.update(real, world); hud.updateDuel(); }
  stage.follow = world.phase === 'leaving';
  if (playing && world.goblin !== greeted.goblin) {
    greeted = { goblin: world.goblin, turn: world.turn };
    goblin.hello();
    stage.open();
  } else if (world.turn !== greeted.turn || world.queued || world.local.done || world.flying) stage.endIntro();
  for (const e of world.drain()) happen(e);
  const due = later.filter((l) => (l.t -= dt) <= 0);
  later = later.filter((l) => l.t > 0);
  for (const l of due) l.run();

  if (world.party && world.phase !== 'shop' && !world.over && (hiccup -= dt) <= 0) {
    hiccup = 2.5 + Math.random() * 3;
    sound.hiccup();
    fx.bubbles(goblin.pos.x, 0.8, goblin.pos.z);
  }
  goblin.calm = stage.calm;
  goblin.update(dt, world, time);
  flair.update(dt, world, time);
  // Nobody stands about behind the menu.
  goblin.root.visible = goblin.shadow.visible = playing || document.body.classList.contains('splash');
  if (!goblin.root.visible) goblin.ring.visible = false;
  mates.update(dt, world, time, stage.calm, goblin, hud.icons);
  if (goblin.asleep && playing && (snore -= dt) <= 0) {
    snore = 1.5;
    hud.floater('z', goblin.pos.x + 0.3, 1, goblin.pos.z, 0xcfe0ff, 0.9);
  }
  actors.sync(world, dt, time);
  gadgets.sync(world, dt, time);
  foes.sync(world, dt, time);
  trow.sync(world, dt, time);
  mob.sync(world, dt, time);
  river.sync(world, dt, time);
  weather.update(dt, time);
  windBlows(time);
  sail(stage, time);
  whirr(stage, world, fx, dt, time, (boiler) => { if (playing && world.phase !== 'shop') sound.steam(boiler); });
  wildlife.update(dt, time);
  aim.update(world, cursor, time, touch.on && touch.holding);
  signs.update(world, touch.on || !pointer ? null : signs.at(world, (pointer[0] + 1) / 2 * innerWidth, (1 - pointer[1]) / 2 * innerHeight), touch.on, !playing || (touch.on && touch.holding), time);
  aim.steps.visible = goblin.root.visible;
  fx.update(dt);
  confetti.update(dt);
  gate.update(dt);
  stage.updateTufts(dt);
  const chain = Math.max(0, ...[...world.liveChains].map((c) => c.count));
  if (!touch.on) stage.close += (closeness - stage.close) * (1 - Math.exp(-real * 10));
  stage.updateCamera(real, goblin.pos, cursor && look, chain);
  touch.sync(world);
  showIris(real);
  hud.update(real, world, touch);
  sound.setFizz(world.bombs.filter((b) => b.state === 'armed' && b.fuse !== null).length);
  if (front && !splash.open) { front.dispose(); front = null; }
  if (front && seen) front.draw(dt);
  if (seen) stage.renderer.render(stage.scene, stage.camera);
}
step(0);
actors.skipIntro();
stage.updateCamera(0, goblin.pos, null, 0, true);
let last = performance.now();
stage.renderer.setAnimationLoop((now) => {
  step(Math.min(0.05, Math.max(0, (now - last) / 1000)));
  last = now;
});
// Browsers stop drawing a page nobody can see, sometimes without calling it hidden, and
// slow its timers right down. A shared game has to carry on, so a worker keeps the time.
const ticker = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 250)'], { type: 'text/javascript' })));
ticker.onmessage = () => {
  const now = performance.now();
  if (now - last < 400 || !playing || !world.coop) return;
  for (let left = Math.min(2, (now - last) / 1000); left > 0.01; left -= 0.05) step(Math.min(0.05, left), false);
  last = now;
};

if (import.meta.env.DEV) {
  window.gob = { actors, mob, bill, mates, lobby, haptics, get world() { return world; }, step, stage, fx, sound, foes, wildlife, dress, begin, picker, splash, goblin, hud, say, stop: () => stage.renderer.setAnimationLoop(null) };
}
