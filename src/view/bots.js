// The bots this player has invited: they sit in the room like anyone else, and are played
// from this computer, each over a connection of its own.
import { BOT_NAMES, LEVELS, botId, unmask } from '../data/bots.js';
import { PLAYABLE } from '../data/goblins.js';
import { BY_HAND, possible } from '../../server/acts.js';
import { Duel } from '../sim/duel.js';
import { Fighter, Racer } from '../sim/bot.js';
import { World } from '../sim/world.js';

const any = (list) => list[Math.floor(Math.random() * list.length)];
const ASLEEP = 180;          // seconds without a sign of a person, and the bots stop too. They would keep the relay awake

// ---- in the room ----
export class Bots {
  // sit(hello, on): how to get another seat. say(why): something went wrong.
  constructor(sit, say) { Object.assign(this, { sit, say, list: [], skill: 'normal', players: [], started: false }); }

  add() {
    if (this.players.length + this.list.filter((b) => b.seat === null).length >= 4) return;
    const names = BOT_NAMES.filter((n) => ![...this.players, ...this.list].some((p) => p.name === n));
    const goblins = PLAYABLE.filter((g) => ![...this.players, ...this.list].some((p) => p.goblin === g));
    const bot = { name: any(names), goblin: any(goblins.length ? goblins : PLAYABLE), skill: this.skill, seat: null, line: null };
    this.list.push(bot);
    bot.line = this.sit({ name: bot.name, goblin: botId(bot.skill, bot.goblin) }, (m) => this.hear(bot, m));
  }
  hear(bot, m) {
    if (m.t === 'joined') { bot.seat = m.seat; this.ready(bot); }
    else if (m.t === 'lobby' && !this.started) { if (bot.seat !== null && m.players.find((p) => p.seat === bot.seat)?.ready === false) this.ready(bot); }
    else if (m.t === 'no' || m.t === 'lost') {
      this.list = this.list.filter((b) => b !== bot);
      if (!this.started) this.say(m.why);
    }
  }
  ready(bot) { bot.line.send({ t: 'ready', ready: true, goblin: botId(bot.skill, bot.goblin) }); }
  at(seat) { return this.list.find((b) => b.seat === seat); }
  // The next level of skill, round and round. New bots start with whatever was picked last.
  harder(seat) {
    const bot = this.at(seat);
    if (!bot) return;
    bot.skill = this.skill = LEVELS[(LEVELS.indexOf(bot.skill) + 1) % LEVELS.length];
    this.ready(bot);
  }
  other(seat) {
    const bot = this.at(seat);
    if (!bot) return;
    bot.goblin = PLAYABLE[(PLAYABLE.indexOf(bot.goblin) + 1) % PLAYABLE.length];
    this.ready(bot);
  }
  drop(seat) {
    const bot = this.at(seat);
    if (!bot) return;
    this.list = this.list.filter((b) => b !== bot);
    bot.line.leave();
  }
  leave() { for (const b of this.list) b.line?.leave(); this.list = []; }

  // What they need to play. Anything the relay doesn't know would get everybody here banned.
  start(race) {
    this.started = true;
    return this.list.filter((b) => b.seat !== null).map(({ seat, skill, line }) => ({ seat, skill, send: (act) => { if (possible(act, race)) line.send({ t: 'act', act }); } }));
  }
}

// ---- in the game ----
// Whether any of the people are still there, from what comes back from the relay.
class Watch {
  constructor(players) { this.people = new Set(players.map(unmask).filter((p) => !p.bot).map((p) => p.seat)); this.quiet = 0; }
  hear({ t, seat, act }) { if (t === 'act' && this.people.has(seat) && BY_HAND.includes(act.kind)) this.quiet = 0; }
  pass(dt) { this.quiet += dt; return this.quiet > ASLEEP; }
}
export function fighters(world, bots, players) {
  const watch = new Watch(players);
  const list = bots.map((b) => new Fighter({ world, ...b }));
  const people = () => world.crew.filter((p) => watch.people.has(p.seat));
  return {
    hear: (m) => watch.hear(m),
    update(dt) {
      // There is nothing anyone can do while they are knocked out.
      if (people().every((p) => p.down)) watch.quiet = 0;
      if (watch.pass(dt)) return;
      const patient = world.phase === 'shop' && people().some((p) => !p.ready);
      for (const b of list) b.update(dt, patient);
    },
  };
}
export function racers(duel, bots, { seed, players }, seeded) {
  const watch = new Watch(players);
  const list = bots.map(({ seat, skill, send }) => {
    const own = new Duel({ seed, players: duel.players.map(({ seat: s, name, goblin }) => ({ seat: s, name, goblin })), seat, send, seeded, source: duel.source });
    return new Racer({ duel: own, world: new World(own.source, { mode: 'puzzle' }), skill });
  });
  return {
    hear(m) { watch.hear(m); for (const r of list) r.duel.hear(m); },
    update(dt) { const asleep = watch.pass(dt); for (const r of list) r.update(dt, asleep); },
  };
}
