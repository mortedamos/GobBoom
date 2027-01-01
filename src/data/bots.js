// Computer players for multiplayer: how good each level of skill is, and what they are called.
import { PLAYABLE } from './goblins.js';

// moves: chance of doing anything in a turn, which is how fast a bot seems.
// wary: chance each turn of noticing danger. ahead: how many turns off it can see it coming.
// throws: chance of taking a good shot. sloppy: chance of settling for a worse one.
// cunning: looks for throws a rival can't walk away from.
// delay: seconds into the turn before it acts, at most.
// pace: seconds between one thing and the next in Vs. Puzzle. dither: chance of standing about instead.
export const SKILLS = {
  easy: { name: 'Easy', moves: 0.55, wary: 0.75, ahead: 3, throws: 0.3, sloppy: 0.6, delay: 0.3, pace: 1.5, dither: 0.3 },
  normal: { name: 'Normal', moves: 0.7, wary: 0.85, ahead: 4, throws: 0.45, sloppy: 0.3, delay: 0.2, pace: 0.9, dither: 0.15 },
  hard: { name: 'Hard', moves: 0.9, wary: 0.96, ahead: 6, throws: 0.75, sloppy: 0.1, cunning: true, delay: 0.1, pace: 0.5, dither: 0.05 },
  brutal: { name: 'Brutal', moves: 1, wary: 1, ahead: 8, throws: 1, sloppy: 0, cunning: true, delay: 0.03, pace: 0.25, dither: 0 },
};
export const LEVELS = Object.keys(SKILLS);
// At most 16 letters, like everybody's. Starting with Bot, so nobody takes one for a person.
export const BOT_NAMES = ['Grub', 'Nettle', 'Clank', 'Soggy', 'Turnip', 'Wart', 'Fizzle', 'Mudge', 'Bracket', 'Pickle', 'Snot', 'Rivet'].map((n) => `Bot ${n}`);

// To the relay a bot is a player like any other. That it is one, and how good, goes in
// the name of its goblin, so that everybody in the game can tell.
const MARK = 'abcd';
export const botId = (skill, goblin) => `bot${MARK[LEVELS.indexOf(skill)]}${goblin}`;
// A player from the relay, with `bot` set to the skill if it is one.
export function unmask(p) {
  const [, mark, goblin] = /^bot([a-d])([a-z]+)$/.exec(p.goblin) || [];
  return mark && PLAYABLE.includes(goblin) ? { ...p, goblin, bot: LEVELS[MARK.indexOf(mark)] } : p;
}
