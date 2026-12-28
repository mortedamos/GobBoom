// The relay: passes players' actions to each other over WebSockets. The games
// themselves are in rooms.js. Start it with `npm run relay`.
//
// Settings, all optional, from the environment:
//   PORT     5185
//   HOST     127.0.0.1, so only this computer can reach it; 0.0.0.0 for everyone
//   ORIGINS  web addresses the game may be opened from, with commas between them
//   PROXIED  1 behind a proxy that adds X-Forwarded-For. Never otherwise: players
//            could make up an address and guess passwords for ever
import { createHmac, randomBytes } from 'node:crypto';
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
  lines: 120,                // connections at once: every seat in every game, and some to spare
  each: 12,                  // and from one address
  calls: 30,                 // connections and looks at the list at once, from one address...
  callRate: 1,               // ...and a second after that. An open lobby looks every 6 seconds
  logs: 60,                  // lines a minute, so a flood doesn't end up in there too
};

// So many at once, and then so many a second.
class Allowance {
  constructor(most, rate) { Object.assign(this, { most, rate, left: most, since: Date.now() }); }
  get now() { return Math.min(this.most, this.left + ((Date.now() - this.since) / 1000) * this.rate); }
  take() { this.left = this.now - 1; this.since = Date.now(); if (this.left >= 0) return true; this.left = 0; return false; }
}

// One line for each thing worth knowing. Addresses are scrambled, differently each time the relay
// starts: enough to see that it is the same one again, but not whose. Never names or passwords.
function logger(write, most) {
  const secret = randomBytes(32);
  let minute = 0;
  let lines = 0;
  return (what, address, why) => {
    const now = Math.floor(Date.now() / 60_000);
    if (now !== minute) {
      if (lines > most) write(JSON.stringify({ time: new Date().toISOString(), what: 'skipped', lines: lines - most }));
      minute = now;
      lines = 0;
    }
    if (++lines > most) return;
    write(JSON.stringify({ time: new Date().toISOString(), what, why, who: createHmac('sha256', secret).update(String(address)).digest('hex').slice(0, 10) }));
  };
}

// IPv6 hands every home a whole block of addresses, so a block counts as one.
export function homeOf(address = '') {
  const v4 = address.match(/^(?:::ffff:)?(\d+\.\d+\.\d+\.\d+)$/i);
  if (v4) return v4[1];
  if (!address.includes(':')) return address;
  const [front, back] = address.toLowerCase().split('%')[0].split('::');
  const parts = front ? front.split(':') : [];
  if (back !== undefined) { const end = back ? back.split(':') : []; while (parts.length + end.length < 8) parts.push('0'); parts.push(...end); }
  return `${parts.slice(0, 4).map((p) => p.replace(/^0+(?=.)/, '')).join(':')}::`;
}

export async function startRelay({ port = 5185, host = '127.0.0.1', origins = ORIGINS, proxied = false, seed, limits, net, write = () => {} } = {}) {
  const cfg = { ...NET, ...net };
  const log = logger(write, cfg.logs);
  const rooms = new Rooms({ seed, limits, log });
  const calls = new Map();             // address -> Allowance
  const each = new Map();              // address -> connections
  const mayCall = (address) => {
    if (!calls.has(address)) calls.set(address, new Allowance(cfg.calls, cfg.callRate));
    const ok = calls.get(address).take();
    if (!ok) log('refused', address, 'calls');
    return ok;
  };
  const http = createServer((req, res) => {
    if (!mayCall(addressOf(req))) { res.writeHead(429, { 'retry-after': '30' }).end(); return; }
    // The list is asked for, not sent down a connection, as those are scarce on Azure's free tier.
    if (req.url === '/games') {
      const { origin } = req.headers;
      if (!origins.includes(origin)) { res.writeHead(403, { vary: 'Origin' }).end(); return; }
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'Origin', 'access-control-allow-origin': origin });
      res.end(JSON.stringify(rooms.list()));
      return;
    }
    if (req.url !== '/') { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Gob-Boom! relay\n');
  });
  const wss = new WebSocketServer({
    server: http,
    maxPayload: cfg.message,
    // Browsers always say truthfully which page is asking. Other programs can lie, so
    // this only keeps out other websites and the merely curious.
    // Nobody is banned for it, or another website could get its visitors banned from here.
    verifyClient: ({ origin, req }, answer) => {
      const address = addressOf(req);
      if (!mayCall(address)) { answer(false, 429); return; }
      const why = !origins.includes(origin) ? 'origin' : (each.get(address) || 0) >= cfg.each ? 'each' : wss.clients.size >= cfg.lines ? 'lines' : null;
      if (why) log('refused', address, why);
      if (why) answer(false, { origin: 401, each: 429, lines: 503 }[why]); else answer(true);
    },
  });
  // Slow readers and writers only get so long.
  http.headersTimeout = 10_000;
  http.requestTimeout = 15_000;

  const addressOf = (req) => {
    // The proxy adds the real address last, sometimes with a port.
    const last = proxied && req.headers['x-forwarded-for']?.split(',').pop().trim();
    return homeOf(last ? last.replace(/^(\d+\.\d+\.\d+\.\d+):\d+$/, '$1').replace(/^\[(.*)\](:\d+)?$/, '$1') : req.socket.remoteAddress);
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
    each.set(line.address, (each.get(line.address) || 0) + 1);
    const messages = new Allowance(cfg.burst, cfg.rate);
    const late = setTimeout(() => { if (!rooms.lines.has(line)) ws.terminate(); }, cfg.join);

    ws.on('pong', () => { ws.alive = true; });
    // A close always follows. Broken connections are nobody's fault, but no browser gets the
    // protocol wrong, and the game's messages are never that long.
    ws.on('error', (e) => { if (/^WS_ERR_/.test(e.code)) rooms.ban(line, 'protocol'); });
    ws.on('close', () => {
      clearTimeout(late);
      if (each.get(line.address) > 1) each.set(line.address, each.get(line.address) - 1); else each.delete(line.address);
      rooms.lost(line);
    });
    ws.on('message', (data, binary) => {
      if (ws.readyState !== ws.OPEN) return;      // already shown the door
      if (!messages.take()) { ws.close(1008, 'Too many messages'); rooms.strike(line, 'flood'); return; }
      let message;
      try { message = JSON.parse(data); } catch { /* not ours */ }
      if (binary || !message) { rooms.ban(line, 'message'); return; }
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
  const tick = setInterval(() => {
    rooms.tick();
    for (const [address, a] of calls) if (a.now >= a.most) calls.delete(address);
  }, cfg.tick);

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
    write: console.log, port: PORT ? Number(PORT) : undefined, host, proxied: PROXIED === '1',
    origins: from ? from.split(',').map((o) => o.trim()).filter(Boolean) : undefined,
  }).catch((e) => { console.error(`The relay couldn't start: ${e.message}`); process.exit(1); });
  console.log(`Gob-Boom! relay listening on ws://${host}:${relay.port}`);
}
