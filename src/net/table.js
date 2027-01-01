// A game with nobody in it but this player and some bots. It says the same things as the relay
// (see server/rooms.js), only without leaving this computer, so it needs no connection.
export class Table {
  constructor({ name, mode, friendly, terrain = null }) {
    Object.assign(this, { name, setup: { mode, friendly, terrain }, players: [], n: 0, began: 0 });
  }
  // Takes a seat. Returns the same as a Link: { send(message), leave() }.
  sit({ name, goblin }, on) {
    let seat = 0;
    while (this.players.some((p) => p.seat === seat)) seat++;
    const p = { seat, name, goblin, ready: false, on };
    this.players.push(p);
    this.tell(p, { t: 'joined', game: this.name, seat, created: seat === 0 });
    this.lobby();
    return { send: (m) => this.hear(p, m), leave: () => this.leave(p) };
  }
  // Never at once, just as from a relay.
  tell(p, m) { const words = JSON.stringify(m); queueMicrotask(() => { if (this.players.includes(p)) p.on(JSON.parse(words)); }); }
  all(m) { for (const p of this.players) this.tell(p, m); }
  record(m) { this.all({ ...m, n: ++this.n }); }
  lobby() {
    if (this.players.length) this.all({ t: 'lobby', players: this.players.map(({ seat, name, goblin, ready }) => ({ seat, name, goblin, ready, here: true })), host: this.players[0].seat, ...this.setup });
  }
  hear(p, { t, act, ready, goblin, ...rest }) {
    if (!this.players.includes(p)) return;
    if (t === 'act' && this.began) this.record({ t, seat: p.seat, act, ...(act.kind === 'beat' ? { ms: performance.now() - this.began } : {}) });
    else if (t === 'setup' && !this.began) { this.setup = { mode: rest.mode, friendly: rest.friendly, terrain: rest.terrain ?? null }; this.lobby(); }
    else if (t === 'ready' && !this.began) {
      p.ready = ready;
      if (goblin) p.goblin = goblin;
      this.lobby();
      if (this.players.length < 2 || !this.players.every((q) => q.ready)) return;
      this.began = performance.now();
      this.all({ t: 'start', seed: 1 + Math.floor(Math.random() * 2147483645), ...this.setup, players: this.players.map(({ seat, name, goblin: g }) => ({ seat, name, goblin: g })).sort((a, b) => a.seat - b.seat) });
    }
  }
  leave(p) {
    this.players = this.players.filter((q) => q !== p);
    if (this.began) this.record({ t: 'gone', seat: p.seat });
    this.lobby();
  }
}
