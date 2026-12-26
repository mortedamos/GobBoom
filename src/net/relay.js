// The game's end of the relay in server/. The messages are listed in server/rooms.js.

// Where the relay is: this computer while developing, or VITE_RELAY when building
// (wss://...). Empty means there is none, and so no multiplayer.
export const RELAY = import.meta.env.VITE_RELAY || (import.meta.env.DEV ? 'ws://127.0.0.1:5185' : '');
// Copies of the game only stay alike if they are the same build.
const BUILD = String(__BUILD__.n);

// The games there is room in: { name, mode, friendly, players, seats, fits }.
// fits: made with the same version of the game as this one.
// The relay sleeps when nobody is about, and has taken 25 seconds to wake.
export async function listGames() {
  const res = await fetch(`${RELAY.replace(/^ws/, 'http')}/games`, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`The relay said ${res.status}`);
  return (await res.json()).map((g) => ({ ...g, fits: g.build === BUILD }));
}

export class Link {
  // hello: what to join or make. on(message) is called for each message, and once
  // with { t: 'lost' } if the connection ends without leave().
  constructor(hello, on) {
    this.over = false;
    this.ws = new WebSocket(RELAY);
    this.ws.onopen = () => this.send({ t: 'join', build: BUILD, ...hello });
    this.ws.onmessage = (e) => {
      if (this.over) return;
      const m = JSON.parse(e.data);
      if (m.t === 'no' && !this.in) this.over = true;      // turned away: it hangs up next
      if (m.t === 'joined') this.in = true;
      on(m);
    };
    this.ws.onclose = () => { if (!this.over) { this.over = true; on({ t: 'lost' }); } };
  }
  send(message) { if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(message)); }
  leave() {
    if (this.over) return;
    this.over = true;
    this.send({ t: 'leave' });
    this.ws.close();
  }
}
