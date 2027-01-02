// Touch controls. Tap an explosive to pick it up, which marks every tile it can
// be thrown to, then tap one of those. With nothing picked, dragging scrolls
// the field until the goblin next moves, and a tap turns a gadget. The pad moves. Two fingers zoom.
const $ = (s) => document.querySelector(s);
const MOVES = { w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0] };

export class Touch {
  // game: { world(), playing(), throwAt(x, y) }
  constructor(canvas, stage, game) {
    this.stage = stage;
    this.game = game;
    this.holding = false;              // picked an explosive, and now picking a tile
    this.aimed = null;                 // the marked tile under the finger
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
        this.drop();
        const w = game.world();
        if (b.dataset.move) w.press(MOVES[b.dataset.move]); else w.stay();
        b.blur();
      });
    }
    // Touching anywhere else puts the menu away, without also aiming or moving.
    document.body.addEventListener('pointerdown', (e) => { if (e.target === document.body) this.showMore(false); });
    $('#more').addEventListener('click', (e) => { this.showMore(!document.body.classList.contains('more')); e.currentTarget.blur(); });
    $('#options').addEventListener('click', () => this.showMore(false));
  }

  use(on) {
    if (on === this.on) return;
    this.on = on;
    this.drop();
    document.body.classList.toggle('touch', on);
    this.world = null;
    if (!on) { this.stage.close = 1; this.stage.frame = null; this.recentre(); }
  }

  showMore(on) {
    document.body.classList.toggle('more', on);
    $('#more').setAttribute('aria-expanded', on);
  }

  point(x, y) { return [(x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2]; }
  tile(e) { return this.stage.pick(...this.point(e.clientX, e.clientY)); }
  spread() { const [a, b] = [...this.fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }

  recentre() { this.stage.scroll = { x: 0, z: 0 }; }
  drop() { this.holding = false; this.aimed = null; }

  // An explosive was tapped. Tapping the one in hand puts it away. Returns
  // false if it can't be thrown this turn.
  pick(id) {
    const w = this.game.world();
    const again = this.holding && w.selected === id;
    this.drop();
    if (again) return true;
    if (w.myTurn && !w.readyToThrow(id)) return false;
    this.holding = true;
    return true;
  }

  // The tile under the finger, if the explosive in hand can go there.
  target(e) {
    const t = this.tile(e);
    const w = this.game.world();
    return w.landings(w.selected).some((o) => o.x === t.x && o.y === t.y) ? t : null;
  }

  // Touching a marked tile previews the blast and lifting throws, so a finger
  // can slide to correct itself, or off the marked tiles to change its mind.
  down(e) {
    this.showMore(false);
    if (!this.game.playing()) return;
    this.stage.endIntro();
    this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.tapped = this.fingers.size === 1 && !this.holding ? { x: e.clientX, y: e.clientY } : null;
    if (this.fingers.size === 2) {
      this.aimed = null;
      this.pinch = { from: this.spread(), close: this.stage.close };
    } else if (this.fingers.size === 1) {
      this.pinch = null;
      if (this.holding) this.aimed = this.target(e);
    }
  }

  move(e) {
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    const was = this.point(f.x, f.y);
    if (this.tapped && Math.hypot(e.clientX - this.tapped.x, e.clientY - this.tapped.y) > 10) this.tapped = null;
    f.x = e.clientX;
    f.y = e.clientY;
    if (this.pinch) {
      if (this.fingers.size === 2) this.stage.close = this.chosen = Math.min(3, Math.max(1, this.pinch.close * this.spread() / Math.max(1, this.pinch.from)));
    } else if (this.holding) this.aimed = this.target(e);
    else if (this.game.playing()) {
      const w = this.game.world();
      this.stage.drag(was, this.point(f.x, f.y), w.w, w.h);
    }
  }

  up(e, lifted) {
    if (!this.fingers.delete(e.pointerId)) return;
    if (lifted && !this.pinch && this.holding && this.aimed && this.game.world().readyToThrow(this.game.world().selected)) {
      this.game.throwAt(this.aimed.x, this.aimed.y);
      this.drop();
    }
    if (lifted && this.tapped && !this.holding && this.game.playing()) this.game.turnAt(e.clientX, e.clientY);
    this.tapped = null;
    this.aimed = null;
    if (!this.fingers.size) this.pinch = null;
  }

  // Dim whatever can't be used just now.
  sync(world) {
    if (!this.on) return;
    const title = document.body.classList.contains('splash');      // no controls to fit between yet
    if (this.world !== world || world.phase !== 'play' || this.title !== title) {
      this.world = world;
      this.title = title;
      this.drop();
      // Phones start closer in; a pinch overrides that from then on.
      this.stage.close = this.chosen || (Math.min(innerWidth, innerHeight) < 600 ? 1.8 : 1.15);
      // Fit the field between the controls. On its side, the top corners are free.
      const y = (q, edge) => $(q).getBoundingClientRect()[edge] / innerHeight;
      const tall = innerHeight > innerWidth;
      this.stage.frame = title ? null : [tall ? y(document.body.dataset.mode !== 'practice' ? '#round' : '#score', 'bottom') : 0, y('#prompt', 'top')];
    }
    const mine = world.myTurn;
    const { x, y } = world.goblin;
    // Once the goblin moves, by choice or not, or a new round starts, the view goes back to it.
    if (x !== this.x || y !== this.y || world.goblin !== this.goblin) { this.x = x; this.y = y; this.goblin = world.goblin; this.recentre(); }
    for (const b of document.querySelectorAll('#pad button')) {
      const m = MOVES[b.dataset.move];
      const off = !mine || (!!m && (world.moves < 1 || !world.canEnter(x + m[0], y + m[1])));
      if (b.classList.contains('off') !== off) b.classList.toggle('off', off);
    }
    if (this.holding && mine && !world.readyToThrow(world.selected)) this.drop();
  }
}
