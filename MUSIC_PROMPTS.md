# GobBoom! music prompts for Suno

Seven instrumental tracks: the title screen, one for each terrain, and one for the shop between levels. They all share one theme, played by different instruments in each place.

## The goblin's theme

> **D D D** (rest) **C♯ C♯ C♯** (rest) **A♭ A♭ A♭** (rest) **A F D C♯**, then a low **D: BOOM**

Three the same, down to three more, down to three more, up a little, then a tumble. It comes from the first track Suno made for the game (now `audio/music/meadow.mp3`, about 0:25), moved up from C minor to D minor.

Two spare themes are there if a track or sound effect ever needs one: **the Creep** (D, F, A♭, G) and **the Taunt** (A, A, B♭, E, F). The prompts don't use them.

The clips in `audio/motif/` are plain synthesized versions, made by `make-motif.mjs`: `threes-motif.wav` (the theme alone), `threes-band.wav` (with a band), `goblin-motif.wav` (the Creep) and `goblin-themes.wav` (everything).

## How to use these

1. **Don't upload any audio.** Start each terrain and the shop from scratch. Covering the title made every track sound like the title.
2. **Paste the three boxes:** Lyrics, Style and Exclude styles.
3. **Each place has its own tune.** The goblin's theme is only a visitor, written into the lyrics once and echoed at most once.
4. **Make 3 or 4 takes** and keep the one with the best mood. The theme may come out loose; a hint of it is enough.
5. **If the theme is still too strong,** delete the "Goblin again" or "Goblin slips" line. **If it never shows up,** add "again, louder" to the first goblin line.

**Keep the prompts short.** Long ones with every note and section spelled out came out muddled.

**Avoid the word "scratchy".** Suno turns it into DJ record scratching. Use "rustic" or "rough-edged" instead.

**Looping:** the game repeats each track. Trim the file at a bar line, and add a very short crossfade if you hear a bump.

---

## 1. Title screen: "GobBoom!" (done)

The goblin's own theme song, played by a small junkyard band with far too much confidence. It opens straight on the main theme.

- **Save as:** `title.mp3`
- **Tempo:** 136 BPM
- **Tip:** Finished. To make another take, cover `threes-band.wav` with audio influence HIGH.

**Lyrics**

```
[Instrumental]
[Hook]
[Hook]
[Hook]
[End]
```

**Style**

```
goblin oompa band, instrumental, starts immediately on the main tune, no intro, one simple catchy stomping hook repeated throughout, staccato bassoon and tuba, clanging pots and pans, big bass drum, 136 bpm, D minor, mischievous, grumpy, off-kilter
```

**Exclude styles**

```
intro, slow build, vocals, choir, orchestra, strings, epic, rock, EDM, fade out
```

---

## 2. Meadow: "Tiptoe Through the Powder Kegs" (done)

Finished: this is the first track Suno made for the game, saved as `meadow.mp3`. The goblin's theme comes from it.

---

## 3. Castle: "Storming the Pantry"

A pompous royal march with a goblin loose in the corridors.

- **Save as:** `castle.mp3`
- **Tempo:** 136 BPM

**Lyrics**

```
[Instrumental]
[March: out-of-tune trumpets strut, stiff snare]
[Goblin sneaks in: low bassoon, D D D, C-sharp C-sharp C-sharp, A-flat A-flat A-flat, A F D C-sharp]
[March returns, more flustered]
[Goblin again: tuba, same tune]
[March falls apart]
[End]
```

**Style**

```
pompous castle march going wrong, instrumental, out-of-tune trumpets, tuba, stiff snare drum, harpsichord, low bassoon, 136 bpm, D minor, bumbling, self-important, comic
```

**Exclude styles**

```
vocals, choir, strings, epic, heroic film score, rock, EDM, fade out
```

---

## 4. Winter: "Cold Feet, Lit Fuse"

Tiptoeing over thin ice with a lit bomb.

- **Save as:** `winter.mp3`
- **Tempo:** 102 BPM
- **Tip:** If it turns into Christmas music, make another take rather than adding more words.

**Lyrics**

```
[Instrumental]
[Music box waltzes on thin ice]
[Goblin tiptoes in: soft bassoon, D D D, C-sharp C-sharp C-sharp, A-flat A-flat A-flat, A F D C-sharp]
[Music box returns, glockenspiel sparkles]
[Goblin slips: plucked strings, same tune]
[Music box winds down]
[End]
```

**Style**

```
icy off-kilter music box waltz, instrumental, detuned music box, glockenspiel, plucked strings, soft bassoon, light woodblock, 3/4, 102 bpm, D minor, cold, sparse, slippery, mischievous
```

**Exclude styles**

```
vocals, choir, Christmas, sleigh bells, jolly, lush strings, orchestra, rock, EDM, fade out
```

---

## 5. Graveyard: "Dig Here for Trouble"

Slow, creaky and spooky, but still silly.

- **Save as:** `graveyard.mp3`
- **Tempo:** 68 BPM

**Lyrics**

```
[Instrumental]
[Pump organ creaks, plucked bass limps along]
[Goblin creeps in: contrabassoon, D D D, C-sharp C-sharp C-sharp, A-flat A-flat A-flat, A F D C-sharp]
[Skeleton dance: bone xylophone]
[Goblin again: xylophone, same tune]
[Organ wheezes to a stop]
[End]
```

**Style**

```
creaky graveyard lurch, instrumental, wheezy pump organ, contrabassoon, bone xylophone, plucked bass, detuned piano, 68 bpm, D minor, spooky, sparse, darkly funny
```

**Exclude styles**

```
vocals, choir, horror noise, orchestra, epic, happy, fast, rock, metal, EDM, fade out
```

---

## 6. Jungle Temple: "Do Not Touch the Idol"

A humid, bouncy groove full of booby traps.

- **Save as:** `jungle.mp3`
- **Tempo:** 136 BPM

**Lyrics**

```
[Instrumental]
[Groove: marimba, log drums, shakers]
[Wooden flute wanders over the groove]
[Goblin sneaks in: low bassoon, D D D, C-sharp C-sharp C-sharp, A-flat A-flat A-flat, A F D C-sharp]
[Groove returns, busier]
[Goblin again: marimba, same tune]
[Groove rolls on]
[End]
```

**Style**

```
sneaky jungle temple groove, instrumental, marimba, log drums, shakers, breathy wooden flute, low bassoon, 136 bpm, D minor, humid, bouncy, syncopated, mischievous
```

**Exclude styles**

```
vocals, chanting, choir, orchestra, epic drums, tropical house, reggae, rock, EDM, fade out
```

---

## 7. Between levels: "Buy Now, Boom Later"

The shop: a quiet breather in a shady back room.

- **Save as:** `level_between.mp3`
- **Tempo:** 102 BPM
- **Tip:** Choose the calmest take, because people read prices while it plays.

**Lyrics**

```
[Instrumental]
[Lazy plucked bass, finger snaps, bottles clink]
[Muted trumpet makes a sales pitch]
[Goblin browses: quiet bassoon, D D D, C-sharp C-sharp C-sharp, A-flat A-flat A-flat, A F D C-sharp]
[Trumpet and accordion haggle]
[Bass strolls on]
[End]
```

**Style**

```
shady goblin back-room lounge, instrumental, lazy plucked double bass, muted trumpet, wheezy accordion, quiet bassoon, finger snaps, clinking bottles, 102 bpm, D minor, sly, tipsy, quiet, relaxed
```

**Exclude styles**

```
vocals, choir, loud drums, big climax, orchestra, polka, saxophone, rock, EDM, lo-fi beats, fade out
```

---

## 8. Adventurers' Tavern: "Last Orders, First Explosion"

A rowdy pub full of heroes, with a goblin under the table.

- **Save as:** `tavern.mp3`
- **Tempo:** 136 BPM

**Lyrics**

```
[Instrumental]
[Tavern jig: fiddle and hurdy-gurdy, boots stomping, mugs clinking]
[Goblin under the table: sneaky bassoon, D D D, C-sharp C-sharp C-sharp, A-flat A-flat A-flat, A F D C-sharp]
[Jig returns, rowdier]
[Tipsy concertina solo, wobbling off the beat]
[Quiet break: plucked lute and one suspicious woodblock]
[Bar brawl: everyone at once, crashing plates]
[Goblin again: tuba, same tune]
[Last orders: full jig, falling off the stools]
[End]
```

**Style**

```
rowdy fantasy tavern jig, instrumental, rustic folk fiddle, hurdy-gurdy, concertina, plucked lute, tuba, sneaky bassoon, stomping boots, clinking mugs, hand drum, 6/8, 136 bpm, D minor, drunken, boisterous, off-kilter, mischievous
```

**Exclude styles**

```
vocals, choir, crowd singing, sea shanty, orchestra, epic, polished Celtic, rock, EDM, sad, fade out
```

---

## 9. High Seas: "Loose Cannon"

A lurching pirate ship with a goblin loose in the powder room.

- **Save as:** `pirate.mp3`
- **Tempo:** 102 BPM

**Lyrics**

```
[Instrumental]
[Hornpipe: squeezebox and fiddle sway with the ship, creaking wood]
[Goblin in the powder room: sneaky bassoon, D D D, C-sharp C-sharp C-sharp, A-flat A-flat A-flat, A F D C-sharp]
[Hornpipe returns, deck tilting further]
[Seasick tuba solo, sliding from side to side]
[Quiet break: plucked banjo, dripping water, ship's bell]
[Cannon battle: big drums, everyone scrambling]
[Goblin again: squeezebox, same tune]
[Full hornpipe, ship going in circles]
[End]
```

**Style**

```
lurching goblin pirate hornpipe, instrumental, wheezy squeezebox, rustic folk fiddle, tuba, sneaky bassoon, plucked banjo, tin whistle, big cannon drums, creaking wood, ship's bell, 6/8, 102 bpm, D minor, seasick, swaggering, salty, mischievous
```

**Exclude styles**

```
vocals, choir, crowd singing, orchestra, epic, heroic film score, bluegrass, rock, EDM, sad, fade out
```

---

## 10. Spooncroft's power ballad: "Ode to My Own Kneecaps"

Not a level track: a short solo flourish for when his power ballad goes off, over the top of whatever is playing.

- **Save as:** `ballad.mp3`. In the game, cut to 7.9 seconds with a fade; the full take is `archive/ballad_full.mp3`. Without the file the game plays a short synthesized riff.
- **Length:** 5 to 8 seconds. Make the shortest take Suno allows and cut out the best phrase.
- **Tip:** Keep D minor, which nearly every level track shares. Pick a take with a loose, free tempo and no drums, so it can start anywhere in a level's beat.

**Lyrics**

```
[Instrumental]
[Solo lute: one dramatic, heartbroken flourish]
[Big final strum, left to ring]
[End]
```

**Style**

```
solo lute, instrumental, one short melodramatic flourish, free tempo, D minor, lovesick, theatrical, bare, dry recording
```

**Exclude styles**

```
vocals, drums, percussion, bass, band, strings, orchestra, electric guitar, steady beat, long intro, fade out
```

---

## 11. Boss fight: "There Can Be Only One (Goblin)"

One goblin against another, both far too sure of themselves. A comic showdown, faster and meaner than the levels.

- **Save as:** `boss.mp3`. In place; it plays from the moment a boss arrives until the shop.
- **Tempo:** 150 BPM
- **Tip:** Spooncroft sings his ballad over this one, so keep it in D minor. Trim it to start on the first drum hit.

**Lyrics**

```
[Instrumental]
[Big drum hit, straight into a stomping showdown]
[Two goblins trade insults: snarling tuba, then cheeky fiddle]
[Goblin again: low brass, three notes, three notes, three notes, a tumble, BOOM]
[Tiptoe standoff: plucked strings, ticking fuse]
[Everything at once, faster, out of control]
[End]
```

**Style**

```
frantic goblin duel music, instrumental, snarling tuba, stomping war drums, rustic fiddle, wheezy accordion, clanging pots and pans, Balkan brass band, 150 bpm, D minor, menacing, cocky, comic, relentless
```

**Exclude styles**

```
vocals, choir, heroic film score, orchestra, metal, electric guitar, EDM, dubstep, slow intro, sad, fade out
```

---

## Adding them to the game

Save the finished tracks in `audio/music/` under the names above. `level_between.mp3` already plays in the shop, so saving the new one over the old file is all it needs; keep a copy of the old one if you like it. The game picks up the other names by itself: `title.mp3` on the start screen and each terrain's own track. A terrain without one plays `meadow.mp3`.
