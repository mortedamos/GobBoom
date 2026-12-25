// The goblins you can play as: what each can do, and what each has to say.
import { DRINK_CHANCE, DRINK_TURNS, GOLD_CHANCE, MAX_DRINKS } from './tuning.js';

// What a goblin with no talents at all can do. Each one below changes a few of these.
const PLAIN = {
  drinks: MAX_DRINKS,           // at once
  drinkTurns: DRINK_TURNS,
  drinkChance: DRINK_CHANCE,
  drinkHeals: 0,                // hearts from any drink
  goldChance: GOLD_CHANCE,
  plunder: 0,                   // enemies beaten this close, in tiles, drop double gold
  glitter: 0,                   // chance that its bombs daze an enemy in the blast or beside it
  dazeTurns: 2,
  dazzle: 0,                    // extra turns from Fireworks
  embers: 0,                    // chance that its bombs leave a turn of fire
  burns: 0,                     // extra turns from Firepots
  shrug: 0,                     // chance to ignore a chain that catches it
  miracle: false,               // saved from the last heart, once a round
  ballad: 0,                    // a chain this long takes a turn off every wait
  heartbreak: false,            // the next chain after being hurt starts one step up
  extraDrink: false,            // one more drink in the shop, not quite as described
  power: null,                  // something to use: see POWERS
};

// Abilities with a button of their own. every: turns between uses.
export const POWERS = {
  sheep: { name: 'Polymorph', blurb: 'Enemy to sheep \u00b7 4 tiles', ask: 'Pick an enemy to turn into a sheep', tint: 0x6fd6c8, every: 8, range: 4, turns: 4, backfire: 1 / 8 },
  remote: { name: 'Remote', blurb: 'Blow one of your bombs', ask: 'Pick one of your bombs to set off', tint: 0xe8504a, every: 5 },
};
// An enemy wizard can spend its turn undoing a polymorph this close to it.
export const COUNTERSPELL = { chance: 0.5, range: 6 };

// size: how much bigger than usual the picture is drawn, to make up for tall hats.
// hands: where the throwing hand is when standing, throwing and running, as fractions of the picture.
// cheer: the picture for celebrating. The Bishop lost his hat in the fourth one.
export const GOBLINS = {
  mumbleypeg: {
    name: 'Captain Mumbleypeg', role: 'Pirate captain', tint: 0xf0b23c, size: 1.1,
    hands: [[0.16, 0.59], [0.23, 0.1], [0.88, 0.44]], cheer: 3,
    line: 'Courage bordering on foolishness, in a stolen coat two sizes too big.',
    talents: ['Enemies beaten within 2 tiles of her drop double gold', 'Enemies drop gold more often'],
    knack: { plunder: 2, goldChance: GOLD_CHANCE + 0.2 },
    says: {
      start: ['Avast, ye squishy lot!', 'All hands on boom!', 'The eye patch is DOWN.', 'Prepare to be boarded!'],
      chain: ['Shiver me everything!', 'A broadside! A BROADSIDE!', 'That\u2019ll buff out.'],
      hurt: ['Just a scratch! Two scratches!', 'Arr! My good leg!', 'This coat was STOLEN!'],
      won: ['To the victor, the pockets!', 'Strip the wreck!'],
      kaput: ['I go down with me ship\u2026'],
      knack: ['Mine! All mine!', 'Dead goblins tell no\u2026 ooh, shiny!', 'Plunder up close, crew!'],
    },
  },
  stabscotch: {
    name: 'Bishop Stabscotch', role: 'Cleric of 142 gods', tint: 0xb58cf0, size: 1.18,
    hands: [[0.16, 0.64], [0.26, 0.19], [0.84, 0.53]], cheer: 1,
    line: 'Or was it 157? He carries a holy symbol for each, and shouts for all of them.',
    talents: ['Any drink also restores a heart', 'Once a round, one of his gods saves him from losing his last heart'],
    knack: { drinkHeals: 1, miracle: true },
    says: {
      start: ['Let us bray!', 'LISTEN UP OR BE DAMNED!', 'The gods are loud today.', 'Kneel! Or duck. Duck is better.'],
      chain: ['Holy smoke!', 'AND LO, IT WENT BOOM!', 'The gods said more. MORE!'],
      hurt: ['Which of you gods did that?', 'I felt the spirit. In my spleen.', 'Ow! Praise be! Ow!'],
      won: ['Go in pieces.', 'Collection plate, please.'],
      kaput: ['I have\u2026 some questions\u2026 for all of you\u2026'],
      drink: ['Communion!', 'Bless this beverage.', 'Holy spirits!'],
      knack: ['Not today, says {god}!', 'Saved by {god}!', '{god} owes me nothing now!'],
    },
  },
  laurel: {
    name: 'Laurel Ipsum', role: 'Fairy princess', tint: 0xff8fd8, size: 1.05,
    hands: [[0.3, 0.68], [0.22, 0.56], [0.81, 0.53]], cheer: 3,
    // She mostly hovers. Where her wings join her back in each picture, as fractions. The last is in tears.
    wings: [[0.52, 0.5], [0.5, 0.5], [0.46, 0.5], [0.52, 0.48], [0.4, 0.58]],
    line: 'Her wand ran out of magic years ago. The bombs did not.',
    talents: ['Her bombs throw glitter 1 tile past the blast, with a 25% chance to daze each enemy it touches', 'Fireworks daze for a turn longer'],
    knack: { glitter: 0.25, dazzle: 1 },
    says: {
      start: ['Make a wish!', 'Once upon a BOOM\u2026', 'Who wants to be pretty?', 'Bippity, boppity, BOMB!'],
      chain: ['Sparkle, sparkle, SPLODE!', 'Happily ever AFTERMATH!', 'It\u2019s so BEAUTIFUL!'],
      hurt: ['My TUTU!', 'Right. The boots are going on.', 'That was NOT in the story!'],
      won: ['And they all lived. Except them.', 'Curtsey!'],
      kaput: ['Tell my wings\u2026 I loved them\u2026'],
      knack: ['Glitter never comes out!', 'Ooh, you\u2019re all shiny!', 'Fabulous, isn\u2019t it?'],
    },
  },
  pilcrow: {
    name: 'Mr. Pilcrow', role: 'International goblin of mystery', tint: 0xe8504a, size: 1,
    hands: [[0.16, 0.6], [0.17, 0.18], [0.86, 0.46]], cheer: 3,
    line: 'Suave, sophisticated, and slightly wrong about nearly everything.',
    talents: ['Remote: every 5 turns, set off any one of his own bombs at once, even a Big Barrel', 'One more drink in the shop, not quite as described'],
    knack: { power: 'remote', extraDrink: true },
    says: {
      start: ['Pilcrow. Mister Pilcrow.', 'Shaken. And on fire.', 'I expect you to dine.', 'Licence to spill.'],
      chain: ['How explosively gauche.', 'He got the point. And the boom.', 'Impeccable thyme-ing.'],
      hurt: ['This suit is a rental!', 'Touch\u00e9. Or is it cliché?', 'I meant to do that.'],
      won: ['Keep the change. All eight.', 'Bon app\u00e9tit, as one says on leaving.'],
      kaput: ['I shall\u2026 dry another day\u2026'],
      drink: ['A fine vintage. Tuesday.', 'Notes of oak. And toe.'],
      knack: ['Do pardon the interruption.', 'Pay attention, zero zero.', 'Click. As the French say.'],
    },
  },
  plumbbob: {
    name: 'Professor Plumbbob', role: 'Alchemist', tint: 0xff7a1e, size: 1.08,
    hands: [[0.2, 0.65], [0.19, 0.27], [0.85, 0.47]], cheer: 3,
    line: 'The others keep him in a straitjacket. Somebody undid the straps.',
    talents: ['His bombs have a 25% chance to leave a turn of fire, and Firepots burn for a turn longer', '50% chance not to be hurt when a blast catches him'],
    knack: { embers: 0.25, burns: 1, shrug: 0.5 },
    says: {
      start: ['Who undid my straps? Thank you!', 'For SCIENCE! And fire! Mostly fire!', 'Hypothesis: BOOM.'],
      chain: ['Fire! Fire! FIIIIRE!', 'AH HA HA HA HAHAHA!', 'The numbers! They go UP!'],
      hurt: ['Interesting! Ow! INTERESTING!', 'Note: that was my foot.', 'Results: painful!'],
      won: ['Peer reviewed! No peers left!', 'Experiment concluded. AGAIN!'],
      kaput: ['Worth\u2026 it\u2026'],
      knack: ['It tickles!', 'Fireproof! Probably!', 'Mmm, toasty!'],
    },
  },
  spooncroft: {
    name: 'Spooncroft', role: 'Melancholy bard', tint: 0x9fb4ff, size: 1.02,
    hands: [[0.19, 0.6], [0.24, 0.13], [0.85, 0.47]], cheer: 3,
    line: 'Every heart he loses becomes a song. He has a great many songs.',
    talents: ['A chain of 4 or more takes a turn off the wait for all his explosives', 'After he is hurt, his next chain starts at \u00d72'],
    knack: { ballad: 4, heartbreak: true },
    says: {
      start: ['This one\u2019s about loss. Yours.', 'The night is dark. So is my coat.', 'I wrote you a dirge.'],
      chain: ['And now, the chorus!', 'Finally, I feel something!', 'Encore! Alas, encore!'],
      hurt: ['Good. I needed a second verse.', 'Pain. My oldest bandmate.', 'Love hurts. So does that.'],
      won: ['The applause fades. As must we all.', 'No autographs. Fine, one.'],
      kaput: ['At last\u2026 a proper ending\u2026'],
      drink: ['To absent friends.', 'It tastes of rain.'],
      knack: ['A power ballad!', 'From the heart. What\u2019s left of it.', 'This verse goes out to my hearts.'],
    },
  },
  rahrah: {
    jitters: true, name: 'Rahrah', role: 'The ultimate beverage goblin', tint: 0xff6a3c, size: 1.05,
    hands: [[0.27, 0.69], [0.24, 0.18], [0.8, 0.51]], cheer: 3,
    line: 'One to sip, one to gulp, one to hold, and one just in case.',
    talents: ['Can have 4 drinks working at once, not 3', 'Drinks last 18 turns, not 15, and enemies drop them more often'],
    knack: { drinks: 4, drinkTurns: 18, drinkChance: DRINK_CHANCE + 0.1 },
    says: {
      start: ['I\u2019ve had NINE coffees!', 'Is anyone drinking that?', 'Let\u2019s go let\u2019s go LET\u2019S GO!', 'Hydrate or DETONATE!'],
      chain: ['WOOOOO! Refill!', 'I can hear COLOURS!', 'That one was CARBONATED!'],
      hurt: ['I nearly SPILLED!', 'Not the good mug!', 'Ow ow ow I\u2019m FINE!'],
      won: ['Drinks! Drinks! DRINKS!', 'Next round\u2019s on me!'],
      kaput: ['Last\u2026 call\u2026'],
      drink: ['Ooh, what\u2019s THIS one?', 'Down the hatch!', 'One for each hand! And foot!'],
      knack: ['FULL BEVERAGE!', 'My blood type is MUG!'],
    },
  },
  grizzleghast: {
    name: 'Grizzleghast', role: 'Self-taught wizard', tint: 0x6fd6c8, size: 1.18,
    hands: [[0.16, 0.59], [0.18, 0.24], [0.79, 0.45]], cheer: 3,
    line: 'The robe came from a taller wizard. So did the spell.',
    talents: ['Polymorph: every 8 turns, turn an enemy within 4 tiles into a sheep for 4 turns. Not Titans', 'A blast it survives breaks the spell, and enemy wizards may counter it'],
    knack: { power: 'sheep' },
    says: {
      start: ['I have read a book! Most of it!', 'Behold! No, over here. Behold!', 'I put on my robe and\u2026 where\u2019s my hat?'],
      chain: ['AlakaBOOM!', 'I meant to cast that!', 'Page twelve! It WORKS!'],
      hurt: ['Tripped on my hem!', 'That\u2019s not in the footnotes!', 'Anti-magic! Foul!'],
      won: ['Elementary evocation, really.', 'Class dismissed!'],
      kaput: ['Should have\u2026 read\u2026 chapter two\u2026'],
      knack: ['Ewe asked for it!', 'Baa-bracadabra!', 'Wool you look at that!', 'Shear genius!'],
      backfire: ['That\u2019s\u2026 not a sheep.', 'Fowl magic!', 'Page thirteen is stuck to page twelve!'],
      countered: ['Hey! I was using that!', 'Cheat! CHEAT!'],
    },
  },
  // Puzzles only. Nothing special, and proud of it.
  gobb: {
    name: 'Gobb', role: 'Puzzle goblin', tint: 0xa8e05a, size: 1, hidden: true,
    line: 'Has a bomb. Has an idea. Has never had both work at once.',
    talents: [], knack: {},
    says: {
      start: ['Hmm.', 'Gobb think.', 'Which bit go boom?'],
      chain: ['Gobb smart!', 'All part of plan!'],
      hurt: ['Gobb not smart.'],
      won: ['Easy!', 'Next!'],
      kaput: ['Gobb try again\u2026'],
    },
  },
};
for (const [id, g] of Object.entries(GOBLINS)) Object.assign(g, { id, knack: { ...PLAIN, ...g.knack } });
export const nickname = (id) => GOBLINS[id].name.replace(/^(Captain|Bishop|Professor|Mr\.) /, '');
export const PLAYABLE = Object.keys(GOBLINS).filter((id) => !GOBLINS[id].hidden);

// A few of the Bishop's 142 gods. Or was it 157?
export const GODS = [
  'Grub, god of damp socks', 'Mother Splinter', 'Old Nobb the Unwashed', 'Skrit, god of small bites', 'Hurgle of the Last Sausage',
  'Saint Wobble', 'Pox the Merciful', 'Blessed Uncle Gristle', 'Fnerk, lord of drawers', 'the Lesser Moth', 'the Greater Moth',
  'Yib, goddess of near misses', 'Big Ong', 'Little Ong', 'Drabble, god of lost teeth', 'the Mushroom That Listens',
];

// How Mr. Pilcrow describes the drink he got in specially.
export const MISREAD = {
  gold: 'Double golf', boom: 'Boasts reach 1 tile further', stout: 'Your own boasts can\u2019t hurt you', mead: '2 hats now, 1 every 5 turns',
  cider: 'Move twice a turnip', punch: 'Throw up twice a turn', trow: 'A trout fetches gold in 3 tiles',
};
