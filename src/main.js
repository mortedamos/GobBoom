import './style.css';
import * as THREE from 'three';
import { World } from './sim/world.js';
import { makeField } from './data/fields.js';
import { MEADOW } from './data/meadow.js';
import { DRINKS, EXPLOSIVES, SPREAD_DELAY } from './data/tuning.js';
import { Stage } from './view/stage.js';
import { Effects } from './view/fx.js';
import { Actors } from './view/actors.js';
import { AimView } from './view/aim.js';
import { GoblinView } from './view/goblin.js';
import { EnemyViews } from './view/foes.js';
import { Hud } from './view/hud.js';
import { Sound } from './view/sound.js';
import { makeDrink, makeExplosive, modelIcons } from './view/models.js';

const $ = (s) => document.querySelector(s);
const loader = new THREE.ImageLoader();
const [image, knight, dwarf, wizard] = await Promise.all(
  ['goblin', 'knight', 'dwarf', 'wizard'].map((n) => loader.loadAsync(`${import.meta.env.BASE_URL}art/${n}.png`)),
);

let world = new World(MEADOW);
const stage = new Stage($('#game'), world);
const fx = new Effects(stage);
const actors = new Actors(stage, fx);
const aim = new AimView(stage);
const goblin = new GoblinView(stage, image);
const foes = new EnemyViews(stage, fx, { knight, dwarf, wizard });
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
  if (world.selected !== id) sound.select();
  world.select(id);
}
window.addEventListener('keydown', (e) => {
  if (!playing || e.ctrlKey || e.metaKey || e.altKey) return;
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
canvas.addEventListener('pointermove', track);
canvas.addEventListener('pointerleave', () => { pointer = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  if (!playing || e.button !== 0) return;
  track(e);
  const t = stage.pick(...pointer);
  world.requestThrow(t.x, t.y);
});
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
function setCalm(on) {
  stage.calm = fx.calm = on;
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
  world = new World(mode === 'practice' ? MEADOW : makeField, { mode });
  stage.build(world);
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
$('#next').addEventListener('click', () => {
  $('#shop').hidden = true;
  document.activeElement?.blur();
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
  straw: [0xc9a659, 0xdcc07c, 0x8d6236], helmet: [0xa3a9b5, 0xc9a659, 0x4b678f],
};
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
  throw() { goblin.onThrow(); sound.toss(); },
  noThrow() { sound.nope(); },
  land({ bomb }) { sound.thud(); fx.dust(stage.x(bomb.x), stage.x(bomb.y), 5); },
  explode({ bomb, tiles, chain, count }) {
    const def = EXPLOSIVES[bomb.type];
    const x = stage.x(bomb.x);
    const z = stage.x(bomb.y);
    fx[def.dazzle ? 'firework' : 'explosion']({ tiles, tint: def.tint, x, z, reach: def.shape === 'line' ? 1 : world.reachOf(bomb.type), count });
    sound.boom(bomb.type, count, tiles.length);
    stage.shake(0.3 + tiles.length * 0.024 + def.power * 0.04 + Math.min(0.3, count * 0.02));
    if (sinceFreeze > 0.3) { freeze = 0.04; sinceFreeze = 0; }
    hud.link(count, chain.pot, def.tint);
    if (count > 1) hud.floater(`×${count}`, x, 1.3, z, 0xffffff, Math.min(2.2, 1 + count * 0.07));
  },
  obstacleCracked({ obstacle, dist }) {
    wait(dist * SPREAD_DELAY, () => {
      actors.wobble(obstacle.id);
      sound.crack();
      fx.shatter(stage.x(obstacle.x), stage.x(obstacle.y), CHUNKS[obstacle.type], 4, 0);
    });
  },
  obstacleBroken({ obstacle, dist }) {
    fx.shatter(stage.x(obstacle.x), stage.x(obstacle.y), CHUNKS[obstacle.type], 16, dist * SPREAD_DELAY);
    wait(dist * SPREAD_DELAY, () => sound.smash());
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
    hud.hurt();
    stage.shake(0.35);
    hud.floater(`-${cost}`, goblin.pos.x, 1.2, goblin.pos.z, 0xff4256, 1.3);
  },
  kaput() {
    const ended = world;
    slow = 0.9;
    sound.kaput();
    // Let the last chain finish paying before the results.
    const show = () => {
      if (world !== ended) return;
      if (ended.liveChains.size) wait(0.3, show); else hud.gameOver(ended, runBest);
    };
    wait(1.6, show);
  },
  round({ round }) {
    fx.cleanGround();
    if (round > 1) stage.build(world);
    if (round > 1 || world.mode === 'survival') { hud.announce(`Round ${round}`); sound.horn(); }
  },
  wave({ wave, of }) { hud.announce(`Wave ${wave} of ${of}`); sound.horn(); },
  roundWon({ round }) { hud.announce(`Round ${round} won!`); sound.victory(); },
  retreat({ enemy }) { if (enemy.state !== 'arrive') fx.poof(stage.x(enemy.x), stage.x(enemy.y), 0xd8d0e8); },
  shop() { hud.openShop(world); sound.shop(); },
  bottle() { sound.clink(); },
  drink({ bottle, party }) {
    const { name, tint } = DRINKS[bottle.type];
    sound.gulp();
    hud.floater(name, goblin.pos.x, 1.3, goblin.pos.z, tint, 1);
    fx.poof(goblin.pos.x, goblin.pos.z, tint, 5);
    if (party) { hud.announce('Beverage Goblin!'); sound.party(); }
  },
  heal({ amount }) { hud.floater(`+${amount} heart${amount > 1 ? 's' : ''}`, goblin.pos.x, 1.8, goblin.pos.z, 0xe58a9a, 0.9); },
  arrived({ enemy }) { fx.poof(stage.x(enemy.x), stage.x(enemy.y), 0xffffff, 6); sound.thud(); },
  windup({ enemy }) { ({ knight: () => sound.neigh(), dwarf: () => sound.cock(), wizard: () => sound.cast() })[enemy.type](); },
  gallop({ enemy }) { sound.gallop(); fx.dust(stage.x(enemy.fromX), stage.x(enemy.fromY), 5); },
  crash({ x, y }) {
    sound.crash();
    stage.shake(0.3);
    const o = world.obstacleAt(x, y);
    if (o) actors.wobble(o.id);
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
    stage.shake(0.5);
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
    sound.foeDown(enemy.type);
  },
  coins({ coin, amount }) {
    sound.coins();
    hud.floater(`+${amount}`, stage.x(coin.x), 1.2, stage.x(coin.y), 0xffd23e, 1.1);
  },
  chainEnd({ count, pot, total }) {
    runBest = Math.max(runBest, count);
    if (count >= 6) slow = 0.55;
    wait(0.3, () => { hud.pay(count, pot, total); if (total && count > 1) sound.payout(count); });
  },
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
  cursor = playing && !world.over && world.phase !== 'shop' && pointer ? stage.pick(...pointer) : null;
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
  aim.update(world, cursor, time);
  fx.update(dt);
  stage.updateTufts(dt);
  const chain = Math.max(0, ...[...world.liveChains].map((c) => c.count));
  stage.updateCamera(real, goblin.pos, cursor && pointer, chain);
  hud.update(real, world);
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
  window.gob = { get world() { return world; }, step, stage, fx, sound, begin, stop: () => stage.renderer.setAnimationLoop(null) };
}
