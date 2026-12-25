// Vibration on phones. Browsers only let us choose for how long, not how hard,
// so bigger blasts buzz longer and the biggest get an aftershock. iPhones don't
// let web pages vibrate; there every call here does nothing.
export class Haptics {
  constructor() {
    this.able = typeof navigator.vibrate === 'function' && matchMedia('(any-pointer: coarse)').matches;
    this.on = true;
    this.calm = false;                 // gentle shake: shorter buzzes
    this.until = 0;
    this.strength = 0;
  }

  // Each buzz replaces the last, so a small one never cuts a bigger one short.
  buzz(...pattern) {
    if (!this.able || !this.on) return;
    const now = performance.now();
    const strength = pattern[0];
    if (now < this.until && strength < this.strength) return;
    const p = this.calm ? pattern.map((ms, i) => (i % 2 ? ms : Math.round(ms * 0.5))) : pattern;
    this.strength = strength;
    this.until = now + p.reduce((a, b) => a + b, 0);
    navigator.vibrate(p);
  }

  blast(tiles, power, link) {
    const ms = Math.round(Math.min(170, 20 + tiles * 2.6 + power * 7 + Math.min(12, link) * 4));
    if (ms > 85) this.buzz(ms, 30, Math.round(ms * 0.35)); else this.buzz(ms);
  }

  set(on) {
    this.on = on;
    if (!on && this.able) navigator.vibrate(0);
  }
}
