// The game's end of the relay in server/. The messages are listed in server/rooms.js.

// Where the relay is: this computer while developing, or VITE_RELAY when building
// (wss://...). Empty means there is none, and so no multiplayer.
export const RELAY = import.meta.env.VITE_RELAY || (import.meta.env.DEV ? 'ws://127.0.0.1:5185' : '');
// Copies of the game only stay alike if they are the same build.
const BUILD = String(__BUILD__.n);

// The same numbers on every computer, from the seed the relay hands out.
export function seeded(seed) { return () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }; }

// The games there is room in: { name, mode, friendly, players, seats, fits }.
// fits: made with the same version of the game as this one.
// The relay sleeps when nobody is about, and has taken 25 seconds to wake.
export async function listGames() {
  const res = await fetch(`${RELAY.replace(/^ws/, 'http')}/games`, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`The relay said ${res.status}`);
  return (await res.json()).map((g) => ({ ...g, fits: g.build === BUILD }));
}

// The relay keeps a seat for two minutes.
const RETRY = { every: 2000, most: 110_000 };        // ms

export class Link {
  // hello: what to join or make. on(message) is called for each message, and once
  // with { t: 'lost' } if the connection ends without leave(). Once the game has started
  // it first tries to get back in: { t: 'away' }, then { t: 'back' } if that works.
  constructor(hello, on) {
    Object.assign(this, { on, over: false, seen: 0, code: null, started: false, since: null });
    this.dial({ t: 'join', ...hello });
  }
  dial(hello) {
    this.in = false;
    const ws = this.ws = new WebSocket(RELAY);
    ws.onopen = () => this.send({ build: BUILD, ...hello });
    ws.onmessage = (e) => { if (!this.over && ws === this.ws) this.hear(JSON.parse(e.data)); };
    ws.onclose = () => { if (!this.over && ws === this.ws) this.dropped(); };
  }
  hear(m) {
    const { on } = this;
    if (m.t === 'no' && !this.in) {      // turned away: it hangs up next
      this.over = true;
      on(this.since ? { t: 'lost', why: m.why === 'banned' ? m.why : undefined } : m);
    } else if (m.t === 'no' && (m.why === 'idle' || m.why === 'banned')) {      // for good
      this.over = true;
      on({ t: 'lost', why: m.why });
    } else if (m.t === 'joined') {
      Object.assign(this, { in: true, code: m.code, game: m.game });
      if (!this.since) on(m);
    } else if (m.t === 'start') {
      if (!this.started) on(m);
      this.started = true;
    } else if (m.t === 'missed') {
      for (const a of m.acts) this.hear(a);
      this.since = null;
      on({ t: 'back' });
    } else if (m.t === 'act' || m.t === 'gone') {
      if (m.n <= this.seen) return;
      this.seen = m.n;
      on(m);
    } else on(m);
  }
  dropped() {
    if (this.started && !this.since) { this.since = Date.now(); this.on({ t: 'away' }); }
    if (this.since && Date.now() - this.since < RETRY.most) {
      setTimeout(() => { if (!this.over) this.dial({ t: 'rejoin', game: this.game, code: this.code, seen: this.seen }); }, RETRY.every);
    } else { this.over = true; this.on({ t: 'lost' }); }
  }
  send(message) { if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(message)); }
  leave() {
    if (this.over) return;
    this.over = true;
    this.send({ t: 'leave' });
    this.ws.close();
  }
}
