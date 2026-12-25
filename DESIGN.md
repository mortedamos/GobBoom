# GobBoom! design

*Draft 6, 25 December 2026: five terrains, rivers, traps, sheds and treasure chests. Steps 1 to 3 of the build order are playable. All numbers are starting points to tune by playing.*

You are a goblin with too many explosives. Hop around a small, colorful battlefield, set up chain reactions, grab the gold, drink whatever the enemies drop, and buy worse ideas between rounds.

**The feel is strategy with big explosions.** You read the field, set a trap, and spring it. Nothing moves until you do, and every attack is announced.

**The one thing that must feel great:** setting off one explosive and watching it ripple through everything you laid.

## 1. Turns and movement

Each round has a new field, about as big as 12×12 tiles but anywhere from square to long and narrow (sides of 9 to 15). Walls, crates, kegs and trees are placed at random, and no open ground is ever sealed off. The terrain is random too (see section 6). Each turn runs in this order:

1. **You:** throw one bomb if you like, then move one tile (WASD) or stay put (Space). Moving or staying ends your turn.
2. **Fire and bombs:** burning tiles hurt whatever is on them. Then every fuse counts down by one. Bombs that are due go off one at a time, and each chain finishes before the next.
3. **Enemy attacks:** attacks announced earlier land.
4. **Enemy moves:** everyone else walks one tile or announces an attack. New enemies appear.

- There is no time limit on your turn.
- Walking into something solid costs nothing. You can try another direction.
- You can be hurt at most once a turn.

## 2. Throwing

- The mouse picks a target tile up to 6 tiles away, or 4 for a Gob Bomb. A bomb can't land on an enemy, so it slides to the nearest free tile. The grid shows the exact tiles the blast will cover.
- Left click throws. Keys 1–6 or the mouse wheel switch explosives.
- Throwing comes before moving, so you can throw and step away.

## 3. Explosives in the first version

| Explosive | Blast shape | Goes off | Power | Usable | Price |
|---|---|---|---|---|---|
| **Gob Bomb** | Plus, 1 tile each way | End of your next turn | 1 | Every 2nd turn | Always yours |
| **Cross Cracker** | Straight cross, 4 tiles each way | End of your next turn | 1 | Every 4th turn | 20 |
| **Skewer Rocket** | Line, 6 tiles from the goblin | At once | 2 | Every 4th turn | 25 |
| **Big Barrel** | 3×3 area | Only when something sets it off | 3 | Every 3rd turn | 20 |
| **Firepot** | 3×3 area | End of this turn, then burns for 3 turns | 1 | Every 5th turn | 25 |
| **Firework** | 5×5 area | End of this turn | 0: stuns enemies for 4 turns | Every 6th turn | 20 |

- Buying an explosive unlocks it for the next round only. There is no ammo to run out of, just a wait between throws.
- A number over each lit bomb shows the turns left.
- Round one comes with the Big Barrel, so chains are possible from the start.
- Fire hurts the goblin too, eats crates and sets off explosives. Fireworks harm nobody but do set off explosives.
- **Later:** diagonal cross, single-tile instant bomb, 5×5 bomb, bouncing bomb, sticky bomb.

### Blasts and obstacles

- An obstacle has toughness: crate 1, tree 2, stone wall 3.
- A blast destroys an obstacle if its power is at least the toughness. Otherwise the obstacle cracks, losing that much toughness, and stops the blast in that direction.
- A line or cross blast continues past an obstacle it destroys.
- A powder keg is never placed behind a shed, where it couldn't be seen.

### Sheds, outhouses and treasure

About 6 rounds in 10 have one to three small buildings, in the style of the terrain.

| Size | Toughness | Chest inside |
|---|---|---|
| 1×1 outhouse | 1 | 35% |
| 2×1 shed | 2 | 45% |
| 2×2 shed | 3 | 60% |
| 2×3 shed | 3 | 75% |

- One blast damages a building once, however many of its tiles it covers. A damaged one loses planks and part of its roof.
- A destroyed one flies apart: its own walls, door and roof spin away end over end. The debris is only for show and hurts nobody.
- A destroyed building has a 5% chance of being rebuilt, 14 turns later at the earliest, once its ground is clear and the goblin isn't next to it. It can hold a new chest.
- A building turns see-through when the goblin, a pickup, a trap or a bomb is behind it.
- Nothing hints at a chest beforehand. Step on it to open it: gold (36%), a drink (20%), an explosive unlocked for the round (16%), up to 2 hearts (15%), a trap (7%) or a lit powder keg (6%).
- Chests left when a round is won are opened for you. Nasty ones become gold, and an unlock counts for the next round.
- Powder kegs are already on the map. They act like Big Barrels, whoever sets them off. New ones appear in random places.

## 4. Chains and scoring

1. An explosion that nothing else set off starts a chain at **×1**.
2. Each explosive set off by that chain adds **+1**, one blast at a time, about 0.4 seconds apart. Long chains speed up to 0.2 seconds.
3. Points from enemies and obstacles go into a pot while the chain runs.
4. When the chain ends, the pot is **multiplied by the final chain count** and paid out with a big number on screen.

*Example: 3 knights (100 each) and 2 trees (10 each) in a 7-blast chain pay 320 × 7 = 2,240.*

Paying at the end means the first kill in a long chain is worth as much as the last.

**Gold** gets a smaller boost: +10% per chain step, up to double.

**The show grows with the chain.** Each step raises the pitch of the boom, the shake and the size of the counter. Long chains pull the camera back and finish with a short slow-motion beat.

## 5. Getting hurt

- The goblin has 6 hearts.
- Your own blast costs 1 heart whatever its power, and flings you up to 2 tiles, comically. You can't be hurt again that turn.
- One chain can only hurt you once.

## 6. Terrain and enemies

Each round picks one of five terrains at random, or the start screen can fix one for the whole run:

| Terrain | What is different |
|---|---|
| **Meadow** | Grass, trees and a wooden fence. Deer, rabbits and birds outside. |
| **Castle** | Brick floor and far more walls. No trees or rivers. Parapets instead of a fence, and a sheer drop beyond them, with windows and banners on the walls. |
| **Winter** | Snow and falling flakes. The river is frozen and can be walked on. |
| **Graveyard** | Headstones instead of crates, bare trees, iron railings and mist. Enemies are undead versions with the same rules. |
| **Jungle temple** | A mossy flagstone plaza below a stepped pyramid. Broken colonnades stand in for long walls, and jade idols and clay urns for crates. Palms, parrots, fireflies and burning braziers. |

- **Rivers** cross about half the fields, except castles. Nobody can walk on water and bombs can't land in it, but shots and blasts cross it. Every river has two bridges.
- **Bridges** break only when one chain lands 8 blast power on them, such as three Big Barrels. They are rebuilt after 14 turns.
- **Ice** breaks under any blast and freezes over again after 4 turns. An enemy standing on it is gone for good and still pays. The goblin is thrown back to dry land.
- **Wildlife** flees from nearby blasts, further for bigger ones, and drifts back.

### Enemies

| Enemy | Health | Behavior | Points | Gold |
|---|---|---|---|---|
| **Mounted knight** | 2 | Lines up with you, rears for 1 turn, then charges in a straight line. Costs 2 hearts. Hitting something solid stuns it for 3 turns, and hitting a barrel sets it off. | 100 | 10 |
| **Musket dwarf** | 2 | Keeps its distance, aims along a visible line for 2 turns, then fires. Costs 1 heart. | 120 | 12 |
| **Wizard** | 1 | Teleports, marks a 3×3 area with you at its edge for 2 turns, then drops a fireball. Costs 1 heart. | 150 | 15 |
| **Archer** | 1 | Marks the single tile you are on, 1 turn ahead, and shoots over walls. Costs 1 heart. | 110 | 11 |
| **Longbow** (from round 4) | 2 | Like the archer, but marks up to 3 tiles. Always leaves a way out. | 170 | 17 |
| **Troublemaker** (from round 2) | 1 | Keeps away and throws traps near you. | 130 | 13 |

**Traps** stay until a blast clears them or the goblin steps on one. Up to 7 can lie around at once. Each costs 1 heart: jaws do nothing more, fire burns the tile, ice stops you throwing next turn, and a snare stops you moving next turn.

- One step the right way always gets you out of a fireball, unless you are boxed in.
- Every attack is shown on the ground before it lands. Big red tiles are hit this turn and small amber ones later, so a hit always feels avoidable.
- An enemy that survives a blast is stunned for 2 turns and loses its attack.
- **Enemies can set off explosives.** Musket balls and fireballs trigger any explosive they hit, and you get credit for the chain. Baiting a dwarf into shooting your barrel is a legitimate plan.
- Defeated enemies fly off in a cartoon arc, with scattered armor and a burst of coins. No blood.
- **Later:** foot guards with shields, a rival goblin, and a boss for each setting.

## 7. Gold and drinks

- Coin piles stay where enemies fell. Hop over one to collect it. Piles blink and vanish after 15 turns, which pulls you into danger.
- About 1 enemy in 4 drops a drink, and at most 3 in a row drop nothing. It is usually a drink you aren't already on.

| Drink | Effect for 15 turns |
|---|---|
| **Liquid Gold** | Double gold |
| **Big Boom Brew** | All blasts reach 1 tile further |
| **Fireproof Stout** | Immune to your own explosions |
| **Hearty Mead** | Restores 2 hearts now, and 1 every 5 turns |
| **Quickstep Cider** | Move twice a turn |
| **Two-Fisted Punch** | Throw twice a turn |
| **Trow Tonic** | A treasure trow runs out and fetches gold within 3 tiles of you |

- Drinking the same drink again resets its 15 turns. Time in the shop doesn't count.
- Only three drinks work at once. Picking up a fourth pauses the game and asks whether to swap it for the oldest. A drink turned down stays on the ground. Drinks left at the end of a round are offered the same way, and the shop says which drink a purchase would replace.
- Each drink's tile on screen is filled to show the turns left.
- **Beverage Goblin:** with any three drinks active, each chain step adds +2 instead of +1, and you get an extra throw each turn. The goblin wobbles and hiccups bubbles.
- There are seven drinks so that Beverage Goblin doesn't need one exact set.

## 8. Runs and modes

Both modes are a series of rounds with a shop between them. Losing all hearts ends the run. High scores are saved separately for each mode, in the browser.

- **Last Goblin Standing (survival):** each round lasts 20 turns and enemies keep arriving. The aim is the highest score.
- **Clear 'Em Out (defeat everyone):** each round has 2–3 waves. Clear them all to finish. Waves stop growing at 11 enemies. Finishing in few turns pays up to 30 bonus gold.
- When a round is won, remaining enemies flee, gold and drinks on the ground are collected for you, and the next round starts on a fresh field. The first enemies are already there when it begins.
- **Shop:** 3 random explosives and 2 random drinks after each round. Drinks cost 35 to 50 gold.

Rounds get harder by adding more enemies, new mixes and shorter gaps, not by giving enemies more health. Bosses and permanent unlocks come later.

## 9. Look

- **Fixed isometric camera** that shows the whole field, leans slightly toward the goblin and the pointer, turns up to 0.5° with the pointer, shakes with blasts (more tiles and longer chains shake harder), and widens for long chains.
- **Characters** are painted sprites from Kingdom Marches standing upright in the 3D scene. **Terrain, obstacles, explosives and explosions** are real 3D, with flat bright shading and dark outlines to match the sprites.
- **Everything follows the Kingdom Marches style:** flat olive grass with dark tufts, clumped deep-green trees, pale lavender brickwork, weathered wood, dull gold, flat shading and dark outlines. Explosions are the brightest thing on screen.
- **Menus** have their own look instead: flat plum panels with round corners, Lilita One lettering, and goblin green for the main buttons.
- The goblin is small, about 60% of its first size. Every 6 to 11 seconds while you think, it dances, twirls, cartwheels, moonwalks, juggles explosives or stands on its head, and it nods off after 75 seconds. Gentle shake reduces this to a small sway.
- A gold ring under the goblin makes it easy to find on the grass.
- **Explosions** combine a white flash, a fireball that burns from white through orange to soot, a shockwave ring, billowing smoke, flying debris, scorched ground that smokes for a few seconds, and a very brief freeze on impact. Each explosive has its own color.
- Settings include reduced shake and reduced flashing.

### What we borrow

| Role | Kingdom Marches art | State |
|---|---|---|
| Goblin | `goblin_miscreant.png` | 4 poses; the raised-arm one works as a throw |
| Musket dwarf | `musketeer_1.png` | Ready: standing and aiming poses |
| Knight | `knight_1.png` | Ready: standing poses, on horseback |
| Wizard | `wizard_1.png`, `animated/wizard.webp` | Full walk, attack, hurt and death animation |
| Archer, longbow, troublemaker | `archer_1`, `longbowman_1`, `trouble_maker_1` | Ready |
| Undead | `shadowsteed`, `skeleton`, `wisp`, `undead_scout`, `undead_pioneer` | Ready |
| Treasure trow | `treasure_trow_1.png` | Ready |
| Fire and ice traps | `trap_fire.png`, `trap_frost.png` | Ready; jaws and snare are 3D models |
| Wildlife | `resource_game_1` to `_3` | Ready; birds are 3D models |

- Files are **copied** into this project. Kingdom Marches is not changed.
- Only the wizard has full animation. The others move by hopping, stretching, squashing and tilting in code, which suits a hopping game.
- **Known gaps:** the goblin holds knives rather than bombs, and nobody has a back view. The goblin is also only 128 pixels tall, so it may look soft on large screens. New goblin art is the first art upgrade to make.

## 10. Sound

The music is `audio/music/music.mp3` in the field and `level_between.mp3` in the shop. It dips under explosions. All sound is muted while the browser window isn't active. Every sound effect plays up to 5% higher or lower each time, but the chain's climbing notes stay in tune. Explosions use recordings from Kingdom Marches, deeper and louder for bigger blasts. So do muskets, horses, wizards, defeated enemies, the goblin's yelps, fire and the shop. The rest is generated in code: fuse fizz, hops, coins, gulps and hiccups. Chain booms climb a musical scale, so a long chain plays a tune. The Kingdom Marches credits include a voice pack with a non-commercial license, so trace the voice clips here before selling the game.

## 11. How it is built

- three.js with Vite and plain JavaScript, running entirely in the browser.
- The rules (grid, turns, fuses, chains, enemies, scoring) are kept separate from the graphics and sound. That allows automatic tests of chains, and lets mouse and touch share the same rules.
- **Touch:** tap an explosive to pick it up, which marks every tile it can be thrown to, then tap a marked tile to throw. Holding a finger down previews the blast, and sliding off the marked tiles cancels. Tapping the explosive again puts it away. A four-arrow pad moves and its middle button stays put. Phones start zoomed in 1.8 times and tablets 1.15, and the view follows the goblin; pinching goes from the whole field to 3 times. With no explosive picked, dragging scrolls the field, and the view returns to the goblin when it next moves.
- **Full screen:** touch devices have a button for it on the start screen and during play. iPhones don't allow it in the browser, so there it explains adding the game to the Home Screen.
- **Vibration:** blasts buzz longer the bigger they are and the longer the chain; being hurt, traps, payouts and going Kaput have their own patterns. It can be turned off, and iPhones don't support it in the browser. The layout adapts to phones and tablets either way up.
- Explosives, enemies, drinks and rounds live in data files, so tuning and additions are simple.

## 12. Build order

1. **Toy (done):** meadow, hopping, throwing, all four explosives, chains, big explosions and booms, with dummy targets. *Stop here and play. If chaining isn't fun yet, fix that first.*
2. **Fight (done):** three enemies, hearts, gold and coin piles.
3. **Run (done):** both modes, shop, drinks, Beverage Goblin, high scores.
4. **Polish:** title screen, settings, balance, more sound.
