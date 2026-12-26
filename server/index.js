// The relay: passes players' actions to each other over WebSockets. The games
// themselves are in rooms.js. Start it with `npm run relay`.
//
// Settings, all optional, from the environment:
//   PORT     5185
//   HOST     127.0.0.1, so only this computer can reach it; 0.0.0.0 for everyone
//   ORIGINS  web addresses the game may be opened from, with commas between them
//   PROXIED  1 behind a proxy that adds X-Forwarded-For. Never otherwise: players
//            could make up an address and guess passwords for ever
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import { Rooms } from './rooms.js';

const ORIGINS = ['https://mortedamos.github.io', 'http://localhost:5183', 'http://127.0.0.1:5183'];
const NET = {
  message: 4096,             // bytes in one message
  burst: 40,                 // messages at once...
  rate: 20,                  // ...and a second after that
  join: 15_000,              // to say who you are
  ping: 30_000,              // often enough that Azure doesn't hang up on a quiet game
  tick: 5_000,
  backlog: 8 * 1024 * 1024,  // bytes waiting for a player who has stopped listening
};

export async function startRelay({ port = 5185, host = '127.0.0.1', origins = ORIGINS, proxied = false, seed, limits, net } = {}) {
  const cfg = { ...NET, ...net };
  const rooms = new Rooms({ seed, limits });
  const http = createServer((req, res) => {
    // The list is asked for, not sent down a connection, as those are scarce on Azure's free tier.
    if (req.url === '/games') {
      const { origin } = req.headers;
      if (!origins.includes(origin)) { res.writeHead(403, { vary: 'Origin' }).end(); return; }
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'Origin', 'access-control-allow-origin': origin });
      res.end(JSON.stringify(rooms.list()));
      return;
    }
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Gob-Boom! relay\n');
  });
  const wss = new WebSocketServer({
    server: http,
    maxPayload: cfg.message,
    // Browsers always say truthfully which page is asking. Other programs can lie, so
    // this only keeps out other websites and the merely curious.
    verifyClient: ({ origin }) => origins.includes(origin),
  });

  const addressOf = (req) => {
    // The proxy adds the real address last, sometimes with a port.
    const last = proxied && req.headers['x-forwarded-for']?.split(',').pop().trim();
    return last ? last.replace(/^(\d+\.\d+\.\d+\.\d+):\d+$/, '$1').replace(/^\[(.*)\](:\d+)?$/, '$1') : req.socket.remoteAddress;
  };

  wss.on('connection', (ws, req) => {
    const line = {
      address: addressOf(req),
      send(message) {
        if (ws.readyState !== ws.OPEN) return;
        if (ws.bufferedAmount > cfg.backlog) ws.terminate(); else ws.send(JSON.stringify(message));
      },
      close() { ws.close(); },
    };
    ws.alive = true;
    let left = cfg.burst;
    let since = Date.now();
    const late = setTimeout(() => { if (!rooms.lines.has(line)) ws.terminate(); }, cfg.join);

    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => {});          // a close always follows
    ws.on('close', () => { clearTimeout(late); rooms.lost(line); });
    ws.on('message', (data, binary) => {
      if (ws.readyState !== ws.OPEN) return;      // already shown the door
      const now = Date.now();
      left = Math.min(cfg.burst, left + ((now - since) / 1000) * cfg.rate);
      since = now;
      if (--left < 0) { ws.close(1008, 'Too many messages'); return; }
      let message;
      try { message = JSON.parse(data); } catch { /* not ours */ }
      if (binary || !message) { ws.close(1008, 'Not a message'); return; }
      rooms.handle(line, message);
    });
  });

  const ping = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive = false;
      ws.ping();
    }
  }, cfg.ping);
  const tick = setInterval(() => rooms.tick(), cfg.tick);

  await new Promise((done, fail) => {
    // The WebSocket server passes on the web server's errors.
    wss.once('error', fail);
    http.listen(port, host, () => { wss.off('error', fail); done(); });
  }).catch((e) => { clearInterval(ping); clearInterval(tick); throw e; });

  return {
    rooms,
    port: http.address().port,
    async close() {
      clearInterval(ping);
      clearInterval(tick);
      for (const ws of wss.clients) ws.terminate();
      wss.close();
      await new Promise((done) => { http.close(done); });
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { PORT, HOST, ORIGINS: from, PROXIED } = process.env;
  const host = HOST || '127.0.0.1';
  const relay = await startRelay({
    port: PORT ? Number(PORT) : undefined, host, proxied: PROXIED === '1',
    origins: from ? from.split(',').map((o) => o.trim()).filter(Boolean) : undefined,
  }).catch((e) => { console.error(`The relay couldn't start: ${e.message}`); process.exit(1); });
  console.log(`Gob-Boom! relay listening on ws://${host}:${relay.port}`);
}
