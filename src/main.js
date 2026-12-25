import '@fontsource/lilita-one';
import './style.css';
import * as THREE from 'three';
import { World } from './sim/world.js';
import { makeField } from './data/fields.js';
import { MEADOW, MEADOW_HUTS } from './data/meadow.js';
import { DRINKS, EXPLOSIVES, FALL_TIME, SPREAD_DELAY, TRAPS } from './data/tuning.js';
import { Stage } from './view/stage.js';
import { Effects } from './view/fx.js';
import { Actors } from './view/actors.js';
import { AimView } from './view/aim.js';
import { GoblinView } from './view/goblin.js';
import { EnemyViews, SKINS } from './view/foes.js';
import { RiverView } from './view/river.js';
import { Weather } from './view/weather.js';
import { Wildlife } from './view/wildlife.js';
import { TrowView } from './view/trow.js';
import { windBlows } from './view/banners.js';
import { LOOKS } from './view/ground.js';
import { setUpFullscreen } from './view/fullscreen.js';
import { Haptics } from './view/haptics.js';
import { Touch } from './view/touch.js';
import { Hud } from './view/hud.js';
import { Sound } from './view/sound.js';
import { hutColors, middle } from './view/huts.js';
import { makeDrink, makeExplosive, modelIcons } from './view/models.js';

const $ = (s) => document.querySelector(s);
const loader = new THREE.ImageLoader();
const art = Object.fromEntries(await Promise.all(
  ['goblin', 'trow', 'trap_fire', 'trap_frost', 'deer', 'stag', 'rabbit', ...SKINS]
    .map(async (n) => [n, await loader.loadAsync(`${import.meta.env.BASE_URL}art/${n}.png`)]),
));

const PRACTICE = { terrain: 'meadow', rows: MEADOW, huts: MEADOW_HUTS };
let world = new World(PRACTICE);
const stage = new Stage($('#game'), world);
const fx = new Effects(stage);
const actors = new Actors(stage, fx, { fire: art.trap_fire, ice: art.trap_frost });
const aim = new AimView(stage);
const goblin = new GoblinView(stage, art.goblin);
const foes = new EnemyViews(stage, fx, Object.fromEntries(SKINS.map((n) => [n, art[n]])));
const river = new RiverView(stage);
const weather = new Weather(stage);
const wildlife = new Wildlife(stage, { deer: art.deer, stag: art.stag, rabbit: art.rabbit });
const trow = new TrowView(stage, fx, art.trow);
// Everything that depends on the field, rebuilt for each one.
function dress() {
  stage.build(world);
  river.build(world);
  weather.set(world.terrain);
  wildlife.build(world);
  aim.setPen(LOOKS[world.terrain].pen);
}
dress();
const sound = new Sound();
const { keg, ...sold } = makeExplosive;
const drinkMakers = Object.fromEntries(Object.entries(makeDrink).map(([id, make]) => [`drink-${id}`, make]));
const hud = new Hud(stage, modelIcons({ ...sold, ...drinkMakers }), (id) => choose(id));

let playing = false;
let hiccup = 2;          // seconds to the next one
let snore = 0;
let runBest = 0;         // longest chain this run
let time = 0;
let freeze = 0;          // brief stop on impact
let sinceFreeze = 9;
let slow = 0;            // slow motion after a long chain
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
window.addEventListener('keydown', (e) => {
  if (!playing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (world.offer) {
    if (e.code === 'KeyE' || e.code === 'KeyQ' || e.code === 'Escape') world.answer(e.code === 'KeyE');
    else if (e.code === 'Space' || KEYS[e.code]) e.preventDefault();
    return;
  }
  if (KEYS[e.code]) {
    e.preventDefault();
    if (e.repeat) return;
    world.press(KEYS[e.code]);
  } else if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) world.stay();
  } else if (/^Digit[1-6]$/.test(e.code) && world.unlocked[e.code[5] - 1]) choose(world.unlocked[e.code[5] - 1]);
  else if (e.code === 'KeyM') toggleMute();
});
const canvas = $('#game');
const track = (e) => { pointer = [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2]; };
canvas.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') track(e); });
canvas.addEventListener('pointerleave', () => { pointer = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  if (!playing || e.button !== 0 || e.pointerType === 'touch') return;
  track(e);
  const t = stage.pick(...pointer);
  world.requestThrow(t.x, t.y);
});
const touch = new Touch(canvas, stage, { world: () => world, playing: () => playing, throwAt: (x, y) => world.requestThrow(x, y) });
// Phones can stop the sound when a call or another app cuts in.
window.addEventListener('pointerdown', () => sound.wake(), true);
let wheel = 0;
window.addEventListener('wheel', (e) => {
  if (!playing) return;
  wheel += e.deltaY;
  if (Math.abs(wheel) < 40) return;
  const list = world.unlocked;
  const i = list.indexOf(world.selected) + Math.sign(wheel);
  wheel = 0;
  choose(list[(i + list.length) % list.length]);
}, { passive: true });

// ---- buttons ----
function toggleMute() {
  sound.setMuted(!sound.muted);
  $('#mute').textContent = sound.muted ? 'Sound off' : 'Sound on';
  $('#mute').setAttribute('aria-pressed', sound.muted);
}
// Quiet while the player is in another window or tab.
const checkAway = () => sound.setAway(document.hidden || !document.hasFocus());
for (const type of ['blur', 'focus']) window.addEventListener(type, checkAway);
document.addEventListener('visibilitychange', checkAway);
setUpFullscreen();
const haptics = new Haptics();
$('#buzz').hidden = !haptics.able;
$('#buzz').addEventListener('click', (e) => {
  haptics.set(!haptics.on);
  haptics.buzz(40);
  e.target.textContent = haptics.on ? 'Vibration on' : 'Vibration off';
  e.target.setAttribute('aria-pressed', !haptics.on);
  e.target.blur();
});
function setCalm(on) {
  stage.calm = fx.calm = haptics.calm = actors.wreckage.calm = on;
  $('#calm').textContent = on ? 'Gentle shake' : 'Full shake';
  $('#calm').setAttribute('aria-pressed', on);
}
setCalm(matchMedia('(prefers-reduced-motion: reduce)').matches);
$('#mute').addEventListener('click', (e) => { toggleMute(); e.target.blur(); });
$('#calm').addEventListener('click', (e) => { setCalm(!stage.calm); e.target.blur(); });
$('#reset').addEventListener('click', (e) => {
  e.target.blur();
  if (playing) begin(world.mode);
});
function begin(mode) {
  const wanted = $('[name=terrain]:checked').value || null;      // null: a new one each round
  world = new World(mode === 'practice' ? PRACTICE : (random, last) => makeField(random, last, wanted), { mode });
  dress();
  sound.setSong('field');
  actors.clear();
  foes.clear();
  goblin.sootT = 9;
  later = [];
  runBest = 0;
  slow = freeze = 0;
  hud.setMode(mode);
  playing = true;
  $('#start').hidden = true;
  document.activeElement?.blur();
}
function menu() {
  begin('practice');
  playing = false;
  document.body.dataset.mode = 'menu';
  $('#start').hidden = false;
}
for (const b of document.querySelectorAll('[data-play]')) {
  b.addEventListener('click', () => { sound.start(); begin(b.dataset.play); });
}
$('#goods').addEventListener('click', (e) => {
  const id = e.target.closest('[data-buy]')?.dataset.buy;
  if (!id) return;
  if (world.buy(id)) sound.buy(); else sound.nope();
  hud.updateShop(world);
});
for (const [q, yes] of [['#swapyes', true], ['#swapno', false]]) $(q).addEventListener('click', (e) => { e.currentTarget.blur(); world.answer(yes); });
$('#next').addEventListener('click', () => {
  $('#shop').hidden = true;
  document.activeElement?.blur();
  sound.setSong('field');
  world.nextRound();
});
$('#stay').addEventListener('click', (e) => { e.target.blur(); world.stay(); });
$('#practice').addEventListener('click', () => { sound.start(); begin('practice'); });
$('#again').addEventListener('click', () => begin(world.mode));
$('#quit').addEventListener('click', menu);
$('#menu').addEventListener('click', menu);

// ---- what the player sees and hears for each thing that happens ----
const CHUNKS = {
  crate: [0xa87b4c, 0x71502f], tree: [0x4a8a3c, 0x2c6633, 0x6b4238], wall: [0xb3afc4, 0xa29eb5, 0xdcd9e6],
  idol: [0x5f9c86, 0x4b8070, 0xf0b23c],
  straw: [0xc9a659, 0xdcc07c, 0x8d6236], helmet: [0xa3a9b5, 0xc9a659, 0x4b678f],
};
const chunksOf = ({ type }) => (type === 'crate' && world.terrain === 'jungle' ? CHUNKS.idol : CHUNKS[type]);
const wait = (delay, run) => (delay > 0 ? later.push({ t: delay, run }) : run());
const react = {
  hop() { sound.hop(); },
  bump() { sound.bump(); },
  landed({ was }) {
    if (was === 'bump') return;
    goblin.onLanded();
    fx.dust(stage.x(world.goblin.x), stage.x(world.goblin.y), was === 'fling' ? 12 : 3);
    if (was === 'fling') { sound.thud(); stage.shake(0.25); }
  },
  throw() { goblin.onThrow(); sound.toss(); haptics.buzz(12); },
  noThrow() { sound.nope(); haptics.buzz(8, 40, 8); },
  land({ bomb }) { sound.thud(); fx.dust(stage.x(bomb.x), stage.x(bomb.y), 5); },
  explode({ bomb, tiles, chain, count }) {
    const def = EXPLOSIVES[bomb.type];
    const x = stage.x(bomb.x);
    const z = stage.x(bomb.y);
    fx[def.dazzle ? 'firework' : 'explosion']({ tiles, tint: def.tint, x, z, reach: def.shape === 'line' ? 1 : world.reachOf(bomb.type), count });
    sound.boom(bomb.type, count, tiles.length);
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
  obstacleBroken({ obstacle, dist }) {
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
  opened({ chest, prize, id, next }) {
    const [x, z] = [stage.x(chest.x), stage.x(chest.y)];
    actors.openChest(chest);
    sound.shop();
    const nasty = prize === 'trap' || prize === 'keg';
    haptics.buzz(...(nasty ? [70, 40, 70] : [25, 30, 25]));
    fx.poof(x, z, nasty ? 0x8a7f96 : 0xffe08a, 9);
    if (prize === 'unlock') hud.floater(`${EXPLOSIVES[id].name} ${next ? 'for next round' : 'unlocked'}!`, x, 1.8, z, EXPLOSIVES[id].tint, 1);
    else if (prize === 'keg') { hud.floater('It\u2019s lit! Run!', x, 1.8, z, 0xff6a5a, 1.2); sound.fuse(); }
    else if (prize === 'trap') hud.floater('It\u2019s a trap!', x, 2.2, z, 0xff6a5a, 1.1);
  },
  targetHit({ target }) { actors.wobble(target.id); sound.crack(); },
  targetDown({ target, from }) {
    const x = stage.x(target.x);
    const z = stage.x(target.y);
    actors.launch(target, from);
    fx.shatter(x, z, CHUNKS[target.type], 9, 0);
    sound.down();
  },
  fling() { goblin.onFling(); sound.fling(); },
  hurt({ cost }) {
    sound.hurt();
    haptics.buzz(90, 50, 60);
    hud.hurt();
    stage.shake(0.35);
    hud.floater(`-${cost}`, goblin.pos.x, 1.2, goblin.pos.z, 0xff4256, 1.3);
  },
  kaput() {
    const ended = world;
    slow = 0.9;
    sound.kaput();
    haptics.buzz(180, 70, 120, 70, 260);
    // Let the last chain finish paying before the results.
    const show = () => {
      if (world !== ended) return;
      if (ended.liveChains.size) wait(0.3, show); else hud.gameOver(ended, runBest);
    };
    wait(1.6, show);
  },
  round({ round }) {
    fx.cleanGround();
    if (round > 1) dress();
    if (round > 1 || world.mode === 'survival') { hud.announce(`Round ${round}`); sound.horn(); }
  },
  wave({ wave, of }) { hud.announce(`Wave ${wave} of ${of}`); sound.horn(); },
  roundWon({ round }) { hud.announce(`Round ${round} won!`); sound.victory(); },
  retreat({ enemy }) { if (enemy.state !== 'arrive') fx.poof(stage.x(enemy.x), stage.x(enemy.y), 0xd8d0e8); },
  shop() { hud.openShop(world); sound.shop(); sound.setSong('shop'); },
  bottle() { sound.clink(); },
  offer() { sound.clink(); haptics.buzz(25); },
  drink({ bottle, lost, party }) {
    const { name, tint } = DRINKS[bottle.type];
    sound.gulp();
    hud.floater(name, goblin.pos.x, 1.3, goblin.pos.z, tint, 1);
    fx.poof(goblin.pos.x, goblin.pos.z, tint, 5);
    if (lost) wait(0.5, () => hud.floater(`${DRINKS[lost].name} wears off`, goblin.pos.x, 1.7, goblin.pos.z, 0xb9b3c4, 0.7));
    if (bottle.type === 'trow') wait(0.6, () => sound.fiddle());
    if (party) { hud.announce('Beverage Goblin!'); sound.party(); }
  },
  woreOff({ drink }) { hud.floater(`${DRINKS[drink].name} wears off`, goblin.pos.x, 1.7, goblin.pos.z, 0xb9b3c4, 0.7); },
  heal({ amount }) { hud.floater(`+${amount} heart${amount > 1 ? 's' : ''}`, goblin.pos.x, 1.8, goblin.pos.z, 0xe58a9a, 0.9); },
  arrived({ enemy }) { fx.poof(stage.x(enemy.x), stage.x(enemy.y), 0xffffff, 6); sound.thud(); },
  windup({ enemy }) { ({ knight: () => sound.hooves(), dwarf: () => sound.cock(), wizard: () => sound.cast(), archer: () => sound.draw(), longbow: () => sound.draw() })[enemy.type]?.(); },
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
  dazzled({ enemy }) { foes.wobble(enemy.id); hud.floater('Dazzled!', stage.x(enemy.x), 1.5, stage.x(enemy.y), 0x8ff0e4, 0.9); },
  burn() { sound.crackle(); },
  enemyHit({ enemy }) { foes.wobble(enemy.id); sound.crack(); },
  enemyDown({ enemy, x, y, from }) {
    foes.launch(enemy, from);
    fx.shatter(stage.x(x), stage.x(y), [0xffd23e, 0xffe98a, 0xb9c4dc], 14, 0);
    if (world.terrain === 'graveyard') sound.rattle(); else sound.foeDown(enemy.type);
  },
  coins({ coin, amount }) {
    sound.coins();
    hud.floater(`+${amount}`, stage.x(coin.x), 1.2, stage.x(coin.y), 0xffd23e, 1.1);
  },
  chainEnd({ count, pot, total }) {
    runBest = Math.max(runBest, count);
    if (count >= 6) slow = 0.55;
    wait(0.3, () => { hud.pay(count, pot, total); if (total && count > 1) { sound.payout(count); haptics.buzz(...Array(Math.min(5, count)).fill([14, 45]).flat()); } });
  },
  loose({ enemy, tiles }) {
    sound.bow(tiles.length);
    for (const t of tiles) fx.loose(stage.x(enemy.x), stage.x(enemy.y), stage.x(t.x), stage.x(t.y), FALL_TIME);
  },
  arrows({ tiles }) { sound.arrows(); for (const t of tiles) fx.dust(stage.x(t.x), stage.x(t.y), 4, stage.look.dirt[1]); },
  trapThrown() { sound.trap(); },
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
  bridgeBuilt({ x, y }) { sound.regrow(); fx.dust(stage.x(x), stage.x(y), 6, 0x9a7046); },
  iceBroken({ x, y }) { sound.ice(); fx.splash(stage.x(x), stage.x(y), true, 9); },
  splash({ x, y }) { sound.splash(); fx.splash(stage.x(x), stage.x(y), false, 18); hud.floater('Splash!', stage.x(x), 1.4, stage.x(y), 0xa9d8ee, 1); },
  drown({ enemy, x, y }) { foes.sink(enemy); sound.splash(); fx.splash(stage.x(x), stage.x(y), false, 20); hud.floater('Glug!', stage.x(x), 1.4, stage.x(y), 0xa9d8ee, 1.1); },
  fetched() { trow.grab(); },
  regrow({ x, y }) { sound.regrow(); fx.dust(stage.x(x), stage.x(y), 4); },
};

// ---- the loop ----
function step(real) {
  sinceFreeze += real;
  let speed = 1;
  if (slow > 0) { slow -= real; speed = 0.35; }
  if (freeze > 0) { freeze -= real; speed = 0; }
  const dt = real * speed;
  time += real;
  const look = touch.on ? null : pointer;
  cursor = !playing || world.over || world.phase === 'shop' ? null : touch.on ? touch.aimed : look && stage.pick(...look);
  if (playing) world.update(dt);
  for (const e of world.drain()) react[e.type]?.(e);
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
  if (goblin.asleep && playing && (snore -= dt) <= 0) {
    snore = 1.5;
    hud.floater('z', goblin.pos.x + 0.3, 1, goblin.pos.z, 0xcfe0ff, 0.9);
  }
  actors.sync(world, dt, time);
  foes.sync(world, dt, time);
  trow.sync(world, dt, time);
  river.sync(world, dt, time);
  weather.update(dt, time);
  windBlows(time);
  wildlife.update(dt, time);
  aim.update(world, cursor, time, touch.on && touch.holding);
  fx.update(dt);
  stage.updateTufts(dt);
  const chain = Math.max(0, ...[...world.liveChains].map((c) => c.count));
  stage.updateCamera(real, goblin.pos, cursor && look, chain);
  touch.sync(world);
  hud.update(real, world, touch);
  sound.setFizz(world.bombs.filter((b) => b.state === 'armed' && b.fuse !== null).length);
  stage.renderer.render(stage.scene, stage.camera);
}
step(0);
actors.skipIntro();
stage.updateCamera(0, goblin.pos, null, 0, true);
let last = performance.now();
stage.renderer.setAnimationLoop((now) => {
  step(Math.min(0.05, Math.max(0, (now - last) / 1000)));
  last = now;
});

if (import.meta.env.DEV) {
  window.gob = { actors, haptics, get world() { return world; }, step, stage, fx, sound, foes, wildlife, dress, begin, stop: () => stage.renderer.setAnimationLoop(null) };
}
