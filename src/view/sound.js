// Explosions, enemies and the shop use recordings from Kingdom Marches; the
// rest is made from oscillators and noise. The music is in
// audio/music, one track each: title.mp3, level_between.mp3 for the shop,
// sandbox.mp3 for building levels, and one
// named after each terrain. A terrain without its own track borrows the meadow's.
import { BLASTS } from './blasts.js';

const TRACKS = Object.fromEntries(Object.entries(import.meta.glob('../../audio/music/*.mp3', { query: '?url', import: 'default', eager: true }))
  .map(([path, url]) => [path.split('/').pop().slice(0, -4), url]));

// Recordings, grouped by the start of the file name: big_1 and big_2 are "big".
const FILES = {
  ...import.meta.glob('../assets/booms/*.mp3', { query: '?url', import: 'default', eager: true }),
  ...import.meta.glob('../assets/sfx/*.mp3', { query: '?url', import: 'default', eager: true }),
};
const CLIPS = {};
for (const [path, url] of Object.entries(FILES)) (CLIPS[path.match(/([a-z]+)_\d+\.mp3$/)[1]] ||= []).push(url);
const MAX_BOOMS = 10;                  // recordings ringing at once; older ones fade out

const MUSIC_LEVEL = 0.3;
const SOLO_LEVEL = 1.7;                // against the music's own level
const HUSH = 0.22;                     // of the music, while a solo plays
const VARY = 0.05;                     // each effect plays up to this much higher or lower
const SCALE = [0, 2, 4, 7, 9];         // a pentatonic scale: chains always sound in tune
const note = (step) => 220 * 2 ** ((SCALE[step % 5] + 12 * Math.floor(step / 5)) / 12);

export class Sound {
  constructor() { this.ctx = null; this.muted = false; this.away = false; this.recentBooms = []; this.clips = {}; this.ringing = []; this.pitch = 1; this.mirth = 0; this.joke = null; this.song = 'title'; this.songs = {}; }

  // Fetched ahead, so that the first click doesn't wait on the network.
  warm() { for (const url of [TRACKS.title, ...CLIPS.big]) if (url) fetch(url).then((r) => r.arrayBuffer()).catch(() => {}); }

  // Browsers only allow sound after a click or key press.
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const c = this.ctx = new Ctx();
    this.master = c.createGain();
    this.master.gain.value = this.silent ? 0 : 0.75;
    const limit = c.createDynamicsCompressor();
    Object.assign(limit.threshold, { value: -16 });
    limit.ratio.value = 9;
    limit.attack.value = 0.002;
    limit.release.value = 0.16;
    this.master.connect(limit).connect(c.destination);

    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const n = this.noise.getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;

    // A short outdoor echo for the booms.
    const tail = c.createBuffer(2, c.sampleRate * 1.3, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = tail.getChannelData(ch);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.5;
    }
    this.echo = c.createConvolver();
    this.echo.buffer = tail;
    const wet = c.createGain();
    wet.gain.value = 0.3;
    this.echo.connect(wet).connect(this.master);

    // Music has its own path, so booms don't squash it, and dips under them.
    this.music = c.createGain();
    this.music.gain.value = this.silent || this.tuneless ? 0 : MUSIC_LEVEL;
    this.dip = c.createGain();
    this.music.connect(this.dip).connect(c.destination);
    this.band = c.createGain();            // the tracks, which hush for a solo
    this.band.connect(this.music);
    this.setSong(this.song);
    this.loadBooms();

    // Fuse fizz runs all the time and is faded up while something is lit.
    this.fizz = c.createGain();
    this.fizz.gain.value = 0;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const band = c.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 6200;
    band.Q.value = 0.8;
    src.connect(band).connect(this.fizz).connect(this.master);
    src.start();
  }

  // Fetched the first time it is wanted. The game carries on happily without.
  async loadSong(name) {
    this.songs[name] = {};
    try {
      const reply = await fetch(TRACKS[name]);
      const buffer = await this.ctx.decodeAudioData(await reply.arrayBuffer());
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      gain.connect(this.band);
      this.songs[name] = { buffer, gain, src: null };
      if (name === this.song) this.setSong(name);
    } catch (error) { console.warn('No music:', error.message); }
  }

  // Cross-fades to 'title', 'level_between' or a terrain. A terrain's track carries
  // on where it was; the other two start over.
  setSong(name) {
    if (name === 'ship') name = 'pirate';                    // the track goes by its own name
    this.song = name = TRACKS[name] ? name : 'meadow';
    if (!this.ctx) return;
    if (name === 'title') this.endSolo();
    if (TRACKS[name] && !this.songs[name]) this.loadSong(name);
    const now = this.ctx.currentTime;
    for (const [n, s] of Object.entries(this.songs)) {
      if (!s.buffer) continue;
      s.gain.gain.setTargetAtTime(n === name ? 1 : 0, now, n === name ? 0.35 : 0.25);
      if (n === name && (!s.src || (/title|between|boss/.test(n) && !s.on))) {
        s.src?.stop();
        s.src = this.ctx.createBufferSource();
        s.src.buffer = s.buffer;
        s.src.loop = true;
        s.src.connect(s.gain);
        s.src.start();
      }
      s.on = n === name;
    }
  }

  // For building in the Sandbox. Without it, whatever is on carries on.
  buildSong() { if (TRACKS.sandbox) this.setSong('sandbox'); }
  // Until a boss has a tune of its own, the terrain's plays on.
  bossSong() { if (TRACKS.boss) this.setSong('boss'); }

  // Spooncroft's ballad: fetched when he is chosen, and played over the hushed track when he dies.
  // One at a time.
  async readySolo() {
    if (!this.ctx || this.solo || !TRACKS.ballad) return;
    this.solo = {};
    try {
      const reply = await fetch(TRACKS.ballad);
      this.solo.buffer = await this.ctx.decodeAudioData(await reply.arrayBuffer());
    } catch (error) { console.warn('No ballad:', error.message); }
  }

  // Returns how long he will play for, in seconds.
  ballad() {
    if (!this.ctx) return 2;
    if (this.solo?.src) return 0;
    if (!this.solo?.buffer) { this.riff(); return 2; }
    const now = this.ctx.currentTime;
    const { buffer } = this.solo;
    const src = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    src.buffer = buffer;
    gain.gain.value = SOLO_LEVEL;
    src.connect(gain).connect(this.music);
    src.start();
    src.onended = () => { if (this.solo.src === src) this.solo.src = null; };
    Object.assign(this.solo, { src, gain });
    this.band.gain.cancelScheduledValues(now);
    this.band.gain.setTargetAtTime(HUSH, now, 0.12);
    this.band.gain.setTargetAtTime(1, now + buffer.duration - 1.4, 0.5);
    return buffer.duration;
  }

  endSolo() {
    if (!this.solo?.src) return;
    const now = this.ctx.currentTime;
    this.solo.gain.gain.setTargetAtTime(0, now, 0.15);
    this.solo.src.stop(now + 0.8);
    this.band.gain.cancelScheduledValues(now);
    this.band.gain.setTargetAtTime(1, now, 0.3);
  }

  // Resolves once the title's tune is playing and the booms are loaded, or after a while anyway.
  async ready(most = 4000) {
    const by = performance.now() + most;
    const set = () => !this.ctx || (this.songs[this.song]?.src && this.clips.big?.length);
    while (!set() && performance.now() < by) await new Promise((done) => setTimeout(done, 50));
  }

  loadBooms() {
    for (const [kind, urls] of Object.entries(CLIPS)) {
      this.clips[kind] = [];
      for (const url of urls) {
        fetch(url).then((r) => r.arrayBuffer()).then((b) => this.ctx.decodeAudioData(b)).then((buffer) => {
          // Skip the silence at the front, and level the clips to one loudness.
          const d = buffer.getChannelData(0);
          let start = 0;
          while (start < d.length && Math.abs(d[start]) < 0.04) start++;
          const n = Math.min(d.length - start, buffer.sampleRate * 0.5);
          let sum = 0;
          for (let i = start; i < start + n; i++) sum += d[i] ** 2;
          this.clips[kind].push({ buffer, start: start / buffer.sampleRate, level: kind.startsWith('laugh') ? 1 : 0.3 / Math.max(0.05, Math.sqrt(sum / n)) });      // laughs build up, and are level already
        }).catch((error) => console.warn('No boom:', error.message));
      }
    }
  }

  // Plays a recording; false if none has loaded, so the caller can fall back.
  // length: seconds before it fades out.
  // length: seconds before it fades, or 0 for all of it. whole: a busy moment can't cut it short.
  // but: not this one, if there are others.
  clip(kind, gain, rate = 1, length = 0, whole = false, but = null) {
    if (!this.ctx) return true;
    let list = this.clips[kind];
    if (but && list?.length > 1) list = list.filter((v) => v.buffer !== but);
    if (!list?.length) return false;
    const c = this.ctx;
    const now = c.currentTime;
    const { buffer, start, level } = list[Math.floor(Math.random() * list.length)];
    const src = c.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate * this.pitch;
    const g = c.createGain();
    g.gain.value = gain * level;
    src.connect(g).connect(this.master);
    src.start(now, start);
    const voice = { src, g };
    if (length) { g.gain.setTargetAtTime(0, now + length, 0.12); src.stop(now + length + 0.7); }
    if (whole) return voice;
    this.ringing.push(voice);
    src.onended = () => { this.ringing = this.ringing.filter((v) => v !== voice); };
    if (this.ringing.length > MAX_BOOMS) {
      const old = this.ringing.shift();
      old.g.gain.setTargetAtTime(0, now, 0.06);
      old.src.stop(now + 0.4);
    }
    return true;
  }

  // Muted by the player, or because the window isn't the one in use.
  get silent() { return this.muted || this.away; }
  wake() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume(); }
  setMuted(m) { this.muted = m; this.level(); }
  // Just the music.
  setMusic(on) { this.tuneless = !on; this.level(); }
  setAway(a) { this.away = a; if (!a) this.wake(); this.level(); }
  level() {
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(this.silent ? 0 : 0.75, this.ctx.currentTime, 0.02);
    this.music.gain.setTargetAtTime(this.silent || this.tuneless ? 0 : MUSIC_LEVEL, this.ctx.currentTime, 0.02);
  }

  env(gain, attack, length, at, echo) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(gain, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + length);
    g.connect(this.master);
    if (echo) g.connect(this.echo);
    return g;
  }

  // tuned: a note of the chain's tune, which never varies.
  tone(type, f0, f1, gain, length, { delay = 0, attack = 0.004, echo = false, tuned = false } = {}) {
    if (!this.ctx) return;
    if (!tuned) { f0 *= this.pitch; f1 *= this.pitch; }
    const at = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, at);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + length);
    o.connect(this.env(gain, attack, length, at, echo));
    o.start(at);
    o.stop(at + attack + length + 0.05);
  }

  hiss(filter, f0, f1, gain, length, { delay = 0, attack = 0.002, q = 0.7, echo = false } = {}) {
    if (!this.ctx) return;
    f0 *= this.pitch;
    f1 *= this.pitch;
    const at = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = filter;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, at);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), at + length);
    s.connect(f).connect(this.env(gain, attack, length, at, echo));
    s.start(at, Math.random());
    s.stop(at + attack + length + 0.05);
  }

  // tiles: how many the blast covers. Bigger blasts are louder and deeper.
  boom(type, count, tiles) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.recentBooms = this.recentBooms.filter((t) => now - t < 0.25);
    const crowd = 1 / (1 + this.recentBooms.length * 0.35);    // many at once: each a little softer
    this.recentBooms.push(now);
    this.dip.gain.cancelScheduledValues(now);
    this.dip.gain.setTargetAtTime(0.45, now, 0.02);
    this.dip.gain.setTargetAtTime(1, now + 0.25, 0.35);
    const size = Math.min(1, tiles / 25);
    const big = (0.7 + size * 0.65) * crowd;
    const step = Math.min(count - 1, 19);
    const heavy = type === 'barrel' || type === 'keg';
    const own = BLASTS[type];
    this.tone('sine', 170 + step * 4, 34, 0.8 * big * (own?.thump ?? 1), 0.35 + size * 0.4);          // thump you feel
    if (own) own.play(this, big);
    else if (!this.clip(type === 'fireball' ? 'fireball' : heavy ? 'big' : 'small', 1.1 * big, 1.15 - size * 0.35)) {
      this.hiss('highpass', 1800, 900, 0.5 * big, 0.06);
      this.hiss('lowpass', 2600, 90, 0.95 * big, 0.65, { echo: true });
    }
    // The note that climbs as the chain grows.
    this.tone('triangle', note(step), note(step) * 0.995, 0.26 + step * 0.008, 0.42, { echo: true, tuned: true });
    this.tone('square', note(step) * 2, note(step) * 2, 0.045, 0.16, { tuned: true });
  }

  hop() { this.tone('sine', 250 + Math.random() * 40, 460, 0.12, 0.08); }
  // A puff of steam: a soft rush of air that dies away. boiler: out of a narrow pipe, so higher.
  steam(boiler) {
    this.hiss('bandpass', boiler ? 5200 : 3600, boiler ? 3400 : 1900, 0.13, 0.75, { attack: 0.07 });
    this.hiss('highpass', 6500, 4800, 0.035, 0.5, { attack: 0.04 });
  }
  thud() { this.tone('sine', 150, 60, 0.3, 0.1); this.hiss('lowpass', 900, 200, 0.12, 0.06); }
  bump() { this.tone('square', 120, 70, 0.09, 0.09); }
  toss() { this.hiss('bandpass', 700, 2200, 0.22, 0.17, { attack: 0.05, q: 2 }); }
  select() { this.tone('triangle', 620, 760, 0.12, 0.05); }
  nope() { this.tone('square', 170, 130, 0.08, 0.12); }
  crack() { this.hiss('bandpass', 1600, 700, 0.3, 0.1, { q: 3 }); }
  smash() { for (let i = 0; i < 4; i++) this.hiss('bandpass', 900 + Math.random() * 1500, 400, 0.24, 0.07, { delay: i * 0.035, q: 5 }); }
  // A building coming apart: splintering, a low whump, then bits landing.
  wreck(n) {
    for (let i = 0; i < 5 + n; i++) this.hiss('bandpass', 700 + Math.random() * 1700, 350, 0.26, 0.09, { delay: i * 0.035, q: 5 });
    this.tone('sine', 120, 38, 0.4, 0.35);
    this.hiss('lowpass', 1300, 120, 0.4, 0.4, { echo: true });
    for (let i = 0; i < 4 + n; i++) {
      const delay = 0.9 + Math.random() * 0.9;
      this.tone('triangle', 260 + Math.random() * 260, 120, 0.12, 0.06, { delay });
      this.hiss('bandpass', 900 + Math.random() * 900, 500, 0.12, 0.05, { delay, q: 4 });
    }
  }
  fuse() { this.hiss('highpass', 3500, 5500, 0.2, 0.7, { attack: 0.05 }); }
  down() { this.tone('sine', 520, 1250, 0.14, 0.32, { delay: 0.03 }); this.hiss('highpass', 3000, 1200, 0.1, 0.18); }
  fling() {
    this.tone('sine', 420, 1500, 0.24, 0.28);
    this.tone('sine', 1500, 300, 0.22, 0.32, { delay: 0.28 });
    this.tone('sawtooth', 560, 260, 0.08, 0.22, { delay: 0.02 });
  }
  musket() { if (this.clip('musket', 0.6)) return; this.hiss('highpass', 2500, 700, 0.5, 0.09, { echo: true }); this.tone('square', 210, 50, 0.22, 0.12); this.hiss('lowpass', 1500, 200, 0.4, 0.25, { echo: true }); }
  cock() { this.hiss('bandpass', 2600, 2600, 0.25, 0.03, { q: 6 }); this.hiss('bandpass', 1700, 1700, 0.25, 0.04, { delay: 0.11, q: 6 }); }
  // A knight's horse: hooves shifting as it readies, then faster in the charge.
  hooves() { this.clip('hooves', 0.3, 1.15, 1.2); }
  gallop() { this.clip('hooves', 0.36, 1.7, 0.9); this.tone('sine', 130, 55, 0.2, 0.07); }
  crash() { if (this.clip('clash', 0.45)) return; for (let i = 0; i < 5; i++) this.tone('square', 500 + Math.random() * 1400, 300, 0.06, 0.18, { delay: i * 0.03, echo: true }); this.hiss('lowpass', 1200, 150, 0.5, 0.2); }
  cast() { if (this.clip('cast', 0.3, 1, 1.4)) return; for (let i = 0; i < 6; i++) this.tone('sine', 380 * 1.19 ** i, 400 * 1.19 ** i, 0.07, 0.3, { delay: i * 0.09, echo: true }); }
  fireball() { if (this.ctx && this.clip('fireball', 0.9, 1)) return; this.hiss('lowpass', 1800, 110, 0.7, 0.5, { echo: true }); this.tone('sawtooth', 300, 45, 0.2, 0.4); }
  blink() { if (this.clip('teleport', 0.4)) return; this.tone('sine', 1300, 300, 0.13, 0.18); this.tone('sine', 300, 1300, 0.13, 0.18, { delay: 0.18 }); }
  coins() { [0, 0.07, 0.14].forEach((d, i) => this.tone('square', 1320 * 1.26 ** i, 1320 * 1.26 ** i, 0.05, 0.13, { delay: d })); }
  hurt() { if (this.clip('goblin', 0.5, 1.1)) return; this.tone('sawtooth', 340, 110, 0.22, 0.25); }
  horn() { this.tone('sawtooth', 220, 220, 0.1, 0.25, { attack: 0.03, echo: true }); this.tone('sawtooth', 330, 330, 0.12, 0.6, { delay: 0.27, attack: 0.03, echo: true }); }
  kaput() { this.clip('kaput', 0.6, 1.05); [392, 370, 349, 262].forEach((f, i) => this.tone('sawtooth', f, i === 3 ? f * 0.7 : f, 0.12, i === 3 ? 0.9 : 0.24, { delay: 0.5 + i * 0.27, attack: 0.02, echo: true })); }
  clink() { [1900, 2500].forEach((f, i) => this.tone('sine', f, f * 0.98, 0.1, 0.3, { delay: i * 0.05 })); }
  gulp() { for (let i = 0; i < 3; i++) this.tone('sine', 170 + i * 25, 420 + i * 40, 0.3, 0.1, { delay: i * 0.14 }); this.tone('triangle', 660, 990, 0.12, 0.3, { delay: 0.45 }); }
  // Goblins with a laugh of their own: laughlaurel_1.mp3 and so on.
  voiced(who) { return !!CLIPS[`laugh${who}`]; }
  // Heh heh heh heh! One at a time, and never the same twice running. Returns how long it lasts,
  // or 0 if somebody is laughing already.
  laugh(who) {
    const now = this.ctx?.currentTime ?? 0;
    if (now < this.mirth) return 0;
    const voice = this.ctx && this.voiced(who) && this.clip(`laugh${who}`, 1.1, 1, 0, true, this.joke);
    if (voice) {
      this.joke = voice.src.buffer;
      const secs = this.joke.duration / voice.src.playbackRate.value;
      this.mirth = now + secs + 0.5;
      return secs;
    }
    for (let i = 0; i < 6; i++) {
      const f = 520 - i * 32 + (i % 2) * 40;
      this.tone('sawtooth', f * 1.25, f * 0.8, 0.13, 0.11, { delay: i * 0.17, attack: 0.01 });
      this.hiss('bandpass', 1500, 1100, 0.1, 0.09, { delay: i * 0.17, q: 3 });
    }
    return 1.2;
  }
  // Somebody else's bombs, a few rooms away: all rumble, and then bits falling down.
  // Tiny goblins, one after another.
  giggle(n) { for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) this.tone('sawtooth', 760 + Math.random() * 160 - j * 40, 560, 0.05, 0.07, { delay: i * 0.17 + j * 0.09 }); }
  distant(blasts, broke) {
    for (let i = 0; i < Math.min(4, blasts); i++) {
      const delay = i * 0.24;
      this.hiss('lowpass', 620, 70, 0.34, 0.8, { delay, attack: 0.02, echo: true });
      this.tone('sine', 96, 36, 0.3, 0.55, { delay, attack: 0.015, echo: true });
    }
    for (let i = 0; i < Math.min(6, broke); i++) this.hiss('bandpass', 760, 380, 0.13, 0.12, { delay: 0.3 + i * 0.13, q: 2, echo: true });
  }
  patter() { this.hiss('bandpass', 700, 400, 0.07, 0.04, { q: 2 }); }
  hiccup() { this.tone('sine', 330, 880, 0.22, 0.07); this.tone('square', 700, 260, 0.05, 0.06, { delay: 0.07 }); }
  party() {
    // Heard right to the end, unless it is starting again.
    if (this.cheer?.src) { this.cheer.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1); this.cheer.src.stop(this.ctx.currentTime + 0.6); }
    this.cheer = this.clip('party', 0.3, 1, 0, true);
    [0, 2, 4, 5, 7].forEach((s, i) => this.tone('sawtooth', note(s + 5), note(s + 5), 0.09, i === 4 ? 0.8 : 0.16, { delay: 0.5 + i * 0.11, attack: 0.01, echo: true }));
  }
  victory() { [[262, 0], [330, 0.14], [392, 0.28], [523, 0.42]].forEach(([f, d]) => this.tone('sawtooth', f, f, 0.12, d > 0.4 ? 0.8 : 0.14, { delay: d, attack: 0.01, echo: true })); }
  buy() { if (this.clip('buy', 0.35, 1, 1)) return; this.tone('square', 990, 990, 0.06, 0.07); this.tone('square', 1320, 1320, 0.06, 0.25, { delay: 0.08 }); }
  crackle() { this.clip('bonfire', 0.4, 1, 1.4); }
  shop() { this.clip('chest', 0.4); }
  foeDown(type) { if (!this.clip(type, 0.4)) this.down(); }
  draw() { this.hiss('bandpass', 500, 1300, 0.16, 0.35, { attack: 0.15, q: 6 }); }
  bow(n) { for (let i = 0; i < Math.min(n, 3); i++) { this.tone('triangle', 210, 95, 0.24, 0.16, { delay: i * 0.05 }); this.hiss('bandpass', 1400, 3800, 0.22, 0.3, { delay: i * 0.05, attack: 0.04, q: 2 }); } }
  arrows() { this.tone('sine', 240, 90, 0.26, 0.08); this.hiss('bandpass', 1900, 700, 0.22, 0.07, { q: 3 }); }
  kick() { this.tone('sine', 190, 60, 0.5, 0.13); this.hiss('lowpass', 1300, 300, 0.3, 0.09); this.hiss('bandpass', 420, 240, 0.16, 0.45, { delay: 0.08, attack: 0.04, q: 2 }); }
  trap() { this.toss(); [0.4, 0.46].forEach((d) => this.tone('square', 900, 620, 0.05, 0.06, { delay: d })); }
  snap(type) {
    this.tone('square', 1300, 240, 0.2, 0.09, { echo: true });
    this.hiss('highpass', 3200, 1500, 0.4, 0.06, { delay: 0.02 });
    if (type === 'ice') for (let i = 0; i < 5; i++) this.tone('sine', 1500 + i * 330, 1400 + i * 330, 0.06, 0.3, { delay: 0.05 + i * 0.03, echo: true });
    if (type === 'snare') this.hiss('bandpass', 400, 1500, 0.3, 0.25, { delay: 0.03, q: 4 });
  }
  ice() { this.hiss('highpass', 4200, 1700, 0.3, 0.12); for (let i = 0; i < 4; i++) this.tone('sine', 1100 + Math.random() * 1400, 700, 0.05, 0.16, { delay: i * 0.04, echo: true }); }
  chill() { for (let i = 0; i < 5; i++) this.tone('sine', 900 + i * 260, 1000 + i * 280, 0.05, 0.3, { delay: i * 0.07, echo: true }); this.hiss('highpass', 5200, 3000, 0.1, 0.5, { attack: 0.2 }); }
  spikes() { this.ice(); this.tone('sine', 170, 60, 0.35, 0.18); for (let i = 0; i < 4; i++) this.hiss('bandpass', 2400 + i * 500, 1200, 0.28, 0.07, { delay: i * 0.04, q: 5 }); }
  baa() { for (let i = 0; i < 6; i++) this.tone('sawtooth', 390 - i * 9 + (i % 2) * 45, 370 - i * 9, 0.11, 0.09, { delay: 0.12 + i * 0.07, attack: 0.015 }); }
  cluck() { [0, 0.13, 0.26, 0.42].forEach((d, i) => this.tone('square', i === 3 ? 620 : 480, i === 3 ? 1050 : 700, 0.08, i === 3 ? 0.2 : 0.06, { delay: 0.1 + d })); }
  sparkle() { for (let i = 0; i < 6; i++) this.tone('sine', 1500 + Math.random() * 1900, 2600, 0.045, 0.18, { delay: 0.05 + i * 0.05, echo: true }); }
  choir() { [0, 4, 7, 12].forEach((s) => this.tone('triangle', 392 * 2 ** (s / 12), 392 * 2 ** (s / 12), 0.09, 1.3, { attack: 0.12, echo: true })); }
  riff() { [0, 3, 7, 10, 12].forEach((s, i) => this.tone('sawtooth', 294 * 2 ** (s / 12), 294 * 2 ** (s / 12), 0.06, i === 4 ? 0.7 : 0.18, { delay: 0.2 + i * 0.11, attack: 0.02, echo: true })); }
  poof() { this.hiss('lowpass', 1500, 260, 0.4, 0.4, { attack: 0.02 }); this.tone('sine', 420, 120, 0.12, 0.22); }
  stomp() { this.clip('stomp', 0.4, 1, 0.8); this.tone('sine', 90, 36, 0.4, 0.2); }
  // The monsters.
  roar() { this.clip('roar', 0.5); }
  flap() { this.clip('flap', 0.45); this.hiss('lowpass', 500, 160, 0.4, 0.4, { attack: 0.08 }); }
  cannon() { this.clip('cannon', 0.8); this.tone('sine', 110, 30, 0.6, 0.3); }
  rumble() { this.clip('rumble', 0.45); }
  groan() { this.clip('groan', 0.45); }
  sprout() { this.clip('sprout', 0.45); }
  grunt() { this.clip('grunt', 0.45); }
  slurp() { this.tone('sine', 260, 880, 0.16, 0.22, { attack: 0.02 }); this.hiss('bandpass', 700, 2400, 0.2, 0.2, { q: 4 }); }
  gobble() { this.creak(); this.tone('sine', 420, 90, 0.25, 0.3, { delay: 0.12 }); }
  punch() { this.clip('punch', 0.75); this.tone('sine', 140, 34, 0.7, 0.35); }
  splash() { this.hiss('lowpass', 2400, 350, 0.5, 0.45, { attack: 0.02 }); this.hiss('bandpass', 900, 2600, 0.2, 0.35, { delay: 0.12, q: 2 }); for (let i = 0; i < 4; i++) this.tone('sine', 300 + i * 70, 620 + i * 90, 0.08, 0.09, { delay: 0.2 + i * 0.09 }); }
  creak() { this.tone('sawtooth', 130, 90, 0.12, 0.3); this.hiss('bandpass', 700, 450, 0.25, 0.25, { q: 6 }); }
  tumble() { this.tone('sine', 1250, 170, 0.12, 0.8, { attack: 0.03 }); this.tone('sine', 110, 40, 0.45, 0.22, { delay: 0.85 }); this.hiss('lowpass', 900, 160, 0.3, 0.2, { delay: 0.85 }); }
  rattle() { for (let i = 0; i < 7; i++) this.tone('triangle', 700 + Math.random() * 700, 480, 0.13, 0.05, { delay: i * 0.05 + Math.random() * 0.02, echo: true }); }
  fiddle() { [0, 2, 4, 5].forEach((s, i) => this.tone('sawtooth', note(s + 5), note(s + 5), 0.05, 0.12, { delay: i * 0.1, attack: 0.02 })); }
  belt() { this.hiss('bandpass', 320, 420, 0.16, 0.5, { attack: 0.08, q: 3 }); for (let i = 0; i < 4; i++) this.tone('square', 190, 150, 0.035, 0.04, { delay: i * 0.12 }); }
  dice() { [0, 0.07, 0.13, 0.17].forEach((d, i) => { this.tone('triangle', 1300 - i * 120, 700, 0.16 - i * 0.03, 0.04, { delay: d }); this.hiss('bandpass', 2600, 1400, 0.16 - i * 0.03, 0.03, { delay: d, q: 3 }); }); }
  boing() { this.tone('sine', 170, 620, 0.3, 0.16); this.tone('triangle', 620, 260, 0.16, 0.22, { delay: 0.12 }); }
  twang() { this.tone('sawtooth', 95, 340, 0.16, 0.12); this.tone('sine', 420, 130, 0.25, 0.3, { delay: 0.07 }); this.toss(); }
  gong() { [98, 147, 233, 311, 466].forEach((f, i) => this.tone('sine', f, f * 0.985, 0.26 / (1 + i * 0.5), 2.2 - i * 0.3, { attack: 0.01 + i * 0.02, echo: true })); this.hiss('bandpass', 2600, 900, 0.12, 0.25, { q: 2 }); }
  clank() { [620, 930].forEach((f, i) => this.tone('square', f, f * 0.8, 0.07, 0.09, { delay: i * 0.05 })); this.thud(); }
  pipe() { this.tone('sine', 520, 190, 0.22, 0.18); this.tone('sine', 190, 560, 0.22, 0.18, { delay: 0.2 }); }
  tada(n) { for (let i = 0; i <= n; i++) this.tone('square', 523 * 1.26 ** i, 523 * 1.26 ** i, 0.07, i === n ? 0.35 : 0.1, { delay: i * 0.09, echo: true }); }
  regrow() { this.tone('sine', 330, 640, 0.05, 0.12); }

  // A coin-like run up the scale; longer chains get more notes.
  payout(count) {
    const n = Math.min(3 + count, 14);
    for (let i = 0; i < n; i++) {
      this.tone('triangle', note(i + 3) * 2, note(i + 3) * 2, 0.13, 0.2, { delay: i * 0.05, echo: true, tuned: true });
    }
    if (count >= 5) [0, 2, 4].forEach((s) => this.tone('sawtooth', note(s + 5), note(s + 5), 0.07, 0.8, { delay: n * 0.05, attack: 0.02, echo: true, tuned: true }));
  }

  setFizz(lit) { if (this.ctx) this.fizz.gain.setTargetAtTime(Math.min(0.09, lit * 0.035), this.ctx.currentTime, 0.04); }
}

// Shift the pitch of every effect a little each time it plays. One shift covers
// the whole effect, so chords stay chords.
for (const name of Object.getOwnPropertyNames(Sound.prototype)) {
  if (/^(constructor|silent|setAway|wake|level|start|loadSong|setSong|loadBooms|clip|setMuted|setMusic|env|tone|hiss|setFizz)$/.test(name)) continue;
  const play = Sound.prototype[name];
  Sound.prototype[name] = function varied(...args) {
    const before = this.pitch;
    this.pitch = 1 - VARY + Math.random() * VARY * 2;
    const result = play.apply(this, args);
    this.pitch = before;
    return result;
  };
}
