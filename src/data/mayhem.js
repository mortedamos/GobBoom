// The mayhem meter and what it brings on, dares, and the shop's cursed deals.

// What fills the meter. full: how much it takes.
export const MAYHEM = {
  full: 100,
  smash: 3, hut: 9, foe: 5,      // each obstacle, building and enemy
  link: 3, from: 2,              // each blast in a chain, after so many
  near: 4,                       // a blast that only just missed a goblin
};

// Goblin Frenzy: a tiny Gobb turns up and does as he pleases.
export const FRENZY = {
  goblins: 1, turns: 5,          // turns with enemies about; they wait between waves
  far: 6, speed: 9,              // tiles they can run in a turn, and in a second
  fuse: 2,                       // turns until something they light goes off
  boot: 3,                       // tiles a bomb rolls when they kick it
  stun: 2, bossStun: 1,          // turns
  sore: { foe: 2, boss: 4 },     // turns before the same one can be hit again
  // How much they like each thing to do. return: kicking an enemy's own bomb back.
  odds: { punch: 6, filch: 3, light: 4, return: 9, kick: 2, arson: 2 },
};

// ---- dares ----
// of: how many it takes. how: 'end' is judged as the round is won. rush: makes sense in Boss Rush too.
export const DARES = {
  smash: { of: (round) => 8 + 2 * Math.min(5, round), rushOf: 7, rush: true, ask: (n, things) => `Smash ${n} ${things}` },
  chain: { of: (round) => Math.min(7, 3 + Math.ceil(round / 2)), rushOf: 4, rush: true, most: true, ask: (n) => `Set off a chain of ${n}` },
  double: { of: () => 2, most: true, ask: (n) => `Beat ${n} enemies with one chain` },
  keg: { of: () => 1, ask: () => 'Beat an enemy with a powder keg' },
  nudge: { of: () => 1, ask: () => 'Beat an enemy with a nudged bomb' },
  sly: { of: () => 1, ask: () => 'Make an enemy blow up its friends' },
  hut: { of: () => 1, needs: 'hut', ask: () => 'Demolish a building' },
  singed: { of: () => 1, how: 'end', rush: true, ask: () => 'Blow yourself up, and still win' },
  spotless: { of: () => 1, how: 'end', rush: true, ask: () => 'Win without losing a heart' },
};
export const DARE_GOLD = 20;       // to begin with; rises with the shop's prices
// What there is to smash, where it isn't just things.
export const THINGS = { tavern: 'bits of tavern', ship: 'bits of ship', jungle: 'bits of temple', graveyard: 'bits of graveyard', factory: 'bits of machinery', castle: 'bits of castle', dungeon: 'bits of dungeon', tabletop: 'bits of scenery' };

// ---- cursed deals ----
// One at a time in the shop, for the next round only. hearts: paid in those instead of gold.
export const DEALS = {
  big: { name: 'Overstuffed Bombs', good: 'Every blast is 1 tile bigger', bad: 'Including the ones that hit you', price: 15, modes: ['clear', 'rush'] },
  legs: { name: 'Barrels with Legs', good: 'Enemies drop double gold', bad: 'All barrels wander about', price: 10, modes: ['clear', 'rush'] },
  glass: { name: 'Glass Goblin', good: '1 more throw a turn', bad: 'Every hit costs 1 more heart', price: 15, modes: ['clear', 'rush'] },
  rowdy: { name: 'Rowdy Reputation', good: 'Mayhem builds twice as fast', bad: '2 more enemies in every wave', price: 10, modes: ['clear'] },
  blood: { name: 'Heart for Sale', good: '60 gold, right now', bad: 'Costs you 2 hearts', gold: 60, hearts: 2, modes: ['clear', 'rush'] },
};
