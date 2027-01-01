// What each kind of bomb sounds like when it goes off. Gob Bombs, barrels and kegs are plain
// recordings of a bang (see Sound.boom); these have a character of their own.
// s: the Sound. big: how loud, for bigger blasts are louder. Each says how much of the
// usual low thump goes with it, and plays the rest.
const some = (n, play) => { for (let i = 0; i < n; i++) play(i); };

export const BLASTS = {
  // A string of crackers, running away down all four arms.
  cross: { thump: 0.45, play(s, big) {
    s.clip('small', 0.85 * big, 1.75, 0.22);
    some(9, (i) => {
      const delay = i * 0.048 + (i % 3) * 0.008;
      const fade = 1 - i * 0.07;
      s.hiss('highpass', 2600 + i * 420, 1900, 0.62 * big * fade, 0.035, { delay, echo: i % 2 === 0 });
      s.tone('square', 980 + i * 130, 240, 0.13 * big * fade, 0.03, { delay });
    });
    s.hiss('bandpass', 5200, 1500, 0.22 * big, 0.3, { delay: 0.4, q: 3, echo: true });
  } },
  // A scream that tears past, and one dry crack at the front of it.
  rocket: { thump: 0.8, play(s, big) {
    s.clip('small', 0.85 * big, 1.5, 0.45);
    s.hiss('bandpass', 900, 7200, 0.75 * big, 0.3, { attack: 0.03, q: 2.2 });
    s.tone('sawtooth', 420, 2600, 0.2 * big, 0.26, { attack: 0.01 });
    s.tone('sawtooth', 432, 2450, 0.14 * big, 0.26, { attack: 0.01 });
    s.hiss('highpass', 3800, 1500, 0.95 * big, 0.07, { delay: 0.24, echo: true });
    s.tone('square', 1500, 110, 0.3 * big, 0.11, { delay: 0.24, echo: true });
    s.hiss('bandpass', 2400, 420, 0.5 * big, 0.5, { delay: 0.27, q: 1.2, echo: true });
  } },
  // A roaring rush of flame.
  fire: { thump: 0.5, play(s, big) {
    if (!s.clip('pot', big)) s.hiss('lowpass', 1400, 120, 0.7 * big, 0.6, { echo: true });
  } },
  // One of three real fireworks, each with the loudness that suits it.
  firework: { thump: 0.5, play(s, big) {
    const [kind, gain] = [['fireworka', 0.3], ['fireworkb', 0.7], ['fireworkc', 0.32]][Math.floor(Math.random() * 3)];
    if (s.clip(kind, gain * big)) return;
    s.hiss('bandpass', 850, 320, 0.7 * big, 0.14, { q: 1.5, echo: true });
    some(12, (i) => s.hiss('highpass', 5200, 3000, 0.3 * big, 0.03, { delay: 0.2 + i * 0.07, echo: true }));
  } },
  // One last squawk, a round rubbery bang, and feathers coming down.
  chicken: { thump: 0.8, play(s, big) {
    s.tone('sawtooth', 620, 1380, 0.3 * big, 0.08, { attack: 0.008 });
    s.tone('sawtooth', 1380, 540, 0.3 * big, 0.16, { delay: 0.08 });
    s.hiss('bandpass', 1900, 1200, 0.25 * big, 0.2, { q: 5 });
    if (!s.clip('small', 0.8 * big, 1.32, 0.5)) s.hiss('lowpass', 2600, 90, 0.9 * big, 0.5, { echo: true });
    s.tone('sine', 120, 430, 0.36 * big, 0.13, { delay: 0.14 });
    s.tone('sine', 430, 95, 0.36 * big, 0.2, { delay: 0.27 });
    some(7, (i) => s.hiss('bandpass', 820, 480, 0.2 * big * (1 - i * 0.09), 0.06, { delay: 0.45 + i * 0.095, attack: 0.025, q: 1.5 }));
  } },
  // Bombard Bob's shells and the Ogre's boulders: iron and stone hitting the ground.
  shell: { thump: 1.1, play(s, big) {
    if (!s.clip('small', 0.75 * big, 0.66)) s.hiss('lowpass', 1600, 70, 0.9 * big, 0.6, { echo: true });
    some(3, (i) => s.tone('square', 310 + i * 215, 290 + i * 190, 0.17 * big, 0.5 - i * 0.1, { echo: true }));
    some(6, (i) => s.hiss('bandpass', 900 + Math.random() * 700, 420, 0.6 * big, 0.06, { delay: 0.25 + i * 0.07, q: 4 }));
  } },
  // Puffcaps: a wet pop, and a cloud of spores.
  shroom: { thump: 0.6, play(s, big) {
    s.clip('small', 0.35 * big, 0.9, 0.2);
    s.tone('sine', 190, 760, 0.6 * big, 0.09);
    s.tone('sine', 760, 120, 0.55 * big, 0.16, { delay: 0.08 });
    s.hiss('lowpass', 2100, 380, 1.1 * big, 0.55, { delay: 0.07, attack: 0.05, echo: true });
    some(5, (i) => s.tone('sine', 260 + i * 60, 560 + i * 70, 0.12 * big, 0.07, { delay: 0.3 + i * 0.08 }));
  } },
};
