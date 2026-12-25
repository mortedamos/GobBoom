// Touch controls. Touch or drag the field to aim; tap the aimed spot again, or
// press Throw, to throw. The pad moves. Two fingers zoom.
const $ = (s) => document.querySelector(s);
const MOVES = { w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0] };
const SLOP = 12;                       // pixels a finger may wander and still count as a tap

export class Touch {
  // game: { world(), playing(), throwAt(x, y) }
  constructor(canvas, stage, game) {
    this.stage = stage;
    this.game = game;
    this.aimed = null;                 // the tile being aimed at
    this.chosen = 0;                   // zoom set by pinching
    this.fingers = new Map();
    this.use(matchMedia('(hover: none) and (pointer: coarse)').matches);
    // Laptops with touch screens swap as the player does.
    window.addEventListener('pointerdown', (e) => this.use(e.pointerType === 'touch'), true);
    window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') this.use(false); }, true);
    window.addEventListener('resize', () => { this.world = null; });
    // Old iPhones zoom the page whatever the page says.
    document.addEventListener('gesturestart', (e) => e.preventDefault());

    canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') this.down(e); });
    canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') this.move(e); });
    canvas.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') this.up(e, true); });
    canvas.addEventListener('pointercancel', (e) => { if (e.pointerType === 'touch') this.up(e, false); });

    for (const b of document.querySelectorAll('#pad button')) {
      b.addEventListener('click', () => {
        this.aimed = null;
        const w = game.world();
        if (b.dataset.move) w.press(MOVES[b.dataset.move]); else w.stay();
        b.blur();
      });
    }
    $('#throw').addEventListener('click', (e) => { e.currentTarget.blur(); this.fire(); });
    $('#more').addEventListener('click', (e) => { this.showMore(!document.body.classList.contains('more')); e.currentTarget.blur(); });
    $('#options').addEventListener('click', () => this.showMore(false));
  }

  use(on) {
    if (on === this.on) return;
    this.on = on;
    this.aimed = null;
    document.body.classList.toggle('touch', on);
    this.world = null;
    if (!on) { this.stage.close = 1; this.stage.frame = null; }
  }

  showMore(on) {
    document.body.classList.toggle('more', on);
    $('#more').setAttribute('aria-expanded', on);
  }

  tile(e) { return this.stage.pick((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); }
  spread() { const [a, b] = [...this.fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }

  down(e) {
    this.showMore(false);
    if (!this.game.playing()) return;
    this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.fingers.size === 2) {
      this.aimed = this.before;        // the first finger wasn't aiming after all
      this.tap = null;
      this.pinch = { from: this.spread(), close: this.stage.close };
    }
    if (this.fingers.size > 1) return;
    const t = this.tile(e);
    this.before = this.aimed;
    this.pinch = null;
    this.tap = { x: e.clientX, y: e.clientY, again: this.sameShot(t) };
    if (!this.tap.again) this.aimed = t;
  }

  move(e) {
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    f.x = e.clientX;
    f.y = e.clientY;
    if (this.pinch) {
      if (this.fingers.size === 2) this.stage.close = this.chosen = Math.min(3, Math.max(1, this.pinch.close * this.spread() / Math.max(1, this.pinch.from)));
      return;
    }
    if (this.tap && Math.hypot(e.clientX - this.tap.x, e.clientY - this.tap.y) < SLOP) return;
    this.tap = null;
    this.aimed = this.tile(e);
  }

  up(e, lifted) {
    if (!this.fingers.delete(e.pointerId)) return;
    if (lifted && this.tap?.again) this.fire();
    this.tap = null;
    if (!this.fingers.size) this.pinch = null;
  }

  // Would aiming here throw exactly what is already being shown?
  sameShot(t) {
    const w = this.game.world();
    if (!this.aimed) return false;
    const a = w.aim(w.selected, t.x, t.y);
    const b = w.aim(w.selected, this.aimed.x, this.aimed.y);
    return !!a && !!b && a.x === b.x && a.y === b.y && String(a.dir) === String(b.dir)
      && (!!a.dir || Math.hypot(t.x - b.x, t.y - b.y) < 1.5);
  }

  fire() {
    if (!this.aimed) return;
    this.game.throwAt(this.aimed.x, this.aimed.y);
    this.aimed = null;
  }

  // Dim whatever can't be used just now.
  sync(world) {
    if (!this.on) return;
    if (this.world !== world || world.phase !== 'play') {
      this.world = world;
      this.aimed = null;
      // Phones start closer in; a pinch overrides that from then on.
      this.stage.close = this.chosen || (Math.min(innerWidth, innerHeight) < 600 ? 1.5 : 1.15);
      // Fit the field between the controls. On its side, the top corners are free.
      const y = (q, edge) => $(q).getBoundingClientRect()[edge] / innerHeight;
      const tall = innerHeight > innerWidth;
      this.stage.frame = [tall ? y(document.body.dataset.mode === 'fight' ? '#round' : '#score', 'bottom') : 0, y('#prompt', 'top')];
    }
    const mine = world.myTurn;
    const { x, y } = world.goblin;
    for (const b of document.querySelectorAll('#pad button')) {
      const m = MOVES[b.dataset.move];
      const off = !mine || (!!m && (world.moves < 1 || !world.canEnter(x + m[0], y + m[1])));
      if (b.classList.contains('off') !== off) b.classList.toggle('off', off);
    }
    const ready = !!this.aimed && world.readyToThrow(world.selected);
    if ($('#throw').disabled === ready) $('#throw').disabled = !ready;
  }
}
