# Gob-Boom! design

*Draft 8, 28 December 2026: eight goblins to choose from, ten terrains, puzzles, a sandbox, online play, rivers, traps, sheds and treasure chests. Steps 1 to 3 of the build order are playable. All numbers are starting points to tune by playing.*

You are a goblin with too many explosives. Hop around a small, colorful battlefield, set up chain reactions, grab the gold, drink whatever the enemies drop, and buy worse ideas between rounds.

**The feel is strategy with big explosions.** You read the field, set a trap, and spring it. Nothing moves until you do, and every attack is announced.

**The one thing that must feel great:** setting off one explosive and watching it ripple through everything you laid.

## 1. Turns and movement

Each round, and each wave within it, has a new field, about as big as 12×12 tiles but anywhere from square to long and narrow (sides of 9 to 15). Walls, crates, kegs and trees are placed at random, and no open ground is ever sealed off. The terrain is random too (see section 6). Each turn runs in this order:

1. **You:** throw one bomb if you like, then move one tile (WASD) or stay put (Space). Moving or staying ends your turn.
2. **Fire and bombs:** burning tiles hurt whatever is on them. Then every fuse counts down by one. Bombs that are due go off one at a time, and each chain finishes before the next.
3. **Enemy attacks:** attacks announced earlier land.
4. **Enemy moves:** everyone else walks one tile or announces an attack. New enemies appear.

- There is no time limit on your turn.
- Walking into something solid costs nothing. You can try another direction.
- You can be hurt at most once a turn.

## 2. Throwing

- The mouse picks a target tile up to 4 tiles away, or 3 for a Gob Bomb. A bomb can't land on an enemy, so it slides to the nearest free tile. The grid shows the exact tiles the blast will cover.
- Left click throws. Keys 1–6 or the mouse wheel switch explosives.
- Throws go in a straight line. Crates, trees, walls and buildings block them, so blast a way through or step around. Kegs, enemies and rivers don't.
- Throwing comes before moving, so you can throw and step away.
- **Nudging:** throw at another explosive and yours takes its tile, knocking it two tiles on, or one if there is no room for two, in whichever of 8 directions is nearest to the throw. An arrow and a ring show where it will stop.
  - The next tile must be free: no obstacle, explosive, enemy or goblin. Otherwise you can't throw there.
  - It works on powder kegs, your own bombs, enemies' and other players'. A nudged bomb keeps its fuse and its owner.
  - Into open water, it sinks (a keg turns up again elsewhere later). Onto a trap, it sets the trap off, and a fire trap then lights the bomb.
  - Goblin bosses nudge explosives toward you too, but always leave you a way out, and never use water or traps. Rockets don't nudge.

## 3. Explosives in the first version

| Explosive | Blast shape | Goes off | Power | Usable | First price |
|---|---|---|---|---|---|
| **Gob Bomb** | Plus, 1 tile each way | End of your next turn | 1 | Every 2nd turn | Always yours |
| **Cross Cracker** | Straight cross, 4 tiles each way | End of your next turn | 1 | Every 4th turn | 20 |
| **Skewer Rocket** | Line, 6 tiles from where it is lit | End of the turn | 2 | Every 4th turn | 25 |
| **Big Barrel** | 3×3 area | Only when something sets it off | 3 | Every 3rd turn | 20 |
| **Firepot** | 3×3 area | End of this turn, then burns for 3 turns | 1 | Every 5th turn | 25 |
| **Firework** | 5×5 area | End of this turn | 0: stuns enemies for 4 turns | Every 6th turn | 20 |
| **Chicken Bomb** | 3×3 area | After 4 turns | 2 | Every 5th turn | 20 |

- Buying an explosive unlocks it for the next round only. There is no ammo to run out of, just a wait between throws.
- A number over each lit bomb shows the turns left.
- Round one comes with the Big Barrel, so chains are possible from the start.
- Fire hurts the goblin too, eats crates and sets off explosives. Fireworks harm nobody but do set off explosives.
- A Chicken Bomb runs up to 2 tiles every turn until it goes off. 66% of the time it heads for the nearest enemy, going round walls and water; otherwise it runs anywhere. It never runs anywhere that would leave a goblin with no way out.
- **Later:** diagonal cross, single-tile instant bomb, 5×5 bomb, bouncing bomb, sticky bomb.

### Blasts and obstacles

- An obstacle has toughness: crate 1, tree 2, stone wall 3.
- A blast destroys an obstacle if its power is at least the toughness. Otherwise the obstacle cracks, losing that much toughness, and stops the blast in that direction.
- A line or cross blast continues past an obstacle it destroys.
- A powder keg is never placed behind a shed, where it couldn't be seen.

### Gadgets

Contraptions for trick shots. None can be used up, and what each does never depends on luck. Arenas get about one for every 45 tiles (`PER` in `src/data/gadgets.js`), so usually 3 to 5, suited to the terrain (`FOUND`). The rules are in `src/sim/gadgets.js`.

| Gadget | What it does |
|---|---|
| **Seesaw** | Covers 2 tiles. A bomb (or a flung goblin) landing on one end launches whatever is on the other up to 3 tiles, over walls |
| **Bumper** | A bomb thrown or knocked into it goes off at a right angle and rolls 2 tiles. A blast turns it |
| **Catapult** | Load it with a bomb, or step in. At the end of the turn it flings bombs, goblins and enemies up to 5 tiles, over walls. A blast turns it |
| **Cannon** | Throw a bomb in and it fires this turn, up to 12 tiles straight ahead, going off on whoever it hits or just short of a wall. Any bomb works, even a Big Barrel. A blast turns it |
| **Pillar** | A blast topples it away, crushing 2 tiles (power 2) and knocking over other pillars. Back after about 12 turns |
| **Boulder** | A blast rolls it until it hits something (power 2), flattening enemies and setting off bombs. It sinks in water, and turns up elsewhere later. A snowball in winter, a marble on the tabletop |
| **Powder trail** | Lit by a blast or fire, it burns one tile a turn and sets off any bomb beside it, carrying on the chain. Laid again after 12 turns |
| **Pipes** | In pairs. A bomb going in one end rolls out of the other, and so does a blast, 3 tiles long |
| **Gong** | Sends a bomb landing beside it back to whoever threw it, then hums for 4 turns. A boss's bomb sent back counts as yours |

- **Trick shots:** each different kind of gadget in a chain adds one to the multiplier and is called out. Two or more get a fanfare.
- **Aiming** shows the whole way a bomb will go as dots, where it ends up, and everything that would be knocked over. A catapult shows its aim when you are next to it.
- **Turning by hand:** right-click a bumper, cannon or catapult, or tap it on a touch screen with no bomb picked. It is free, works from anywhere and as often as you like until you move, in every mode. A small sign shows how, over the one the mouse is on, or over each of them on touch screens (`src/view/turns.js`). Online, a turn is sent as a throw of type `turn`, so the relay needed no change. Bots don't turn gadgets.
- **Flung** goblins land unhurt. Enemies land dazed. Dragons and titans are too heavy.
- Nobody is hurt by a gadget that an *enemy's* bomb sets off, as there would be no warning of it.
- **Pipes** have three looks for each terrain (`src/view/pipes.js`): hollow logs in the meadow, bamboo in the jungle, brass in the factory. Both ends of a pair match, and up to three pairs in one arena differ.
- Puzzles use them too, as described under Puzzle below.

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
- Nothing hints at a chest beforehand. Step on it to open it. About 1 in 8 is a nasty surprise that goes off at once: a trap or a lit powder keg.
- Otherwise the game pauses and shows what is inside, and you take whichever things you want: 2 from a small building, 3 from a big one, all different. They can be gold, a drink, an explosive unlocked for the round, or up to 2 hearts. A drink shows which one it would replace.
- Anything you leave stays in the chest, so you can come back for it. Chests left when a round is won are shown to you one last time, without nasty surprises, and an unlock counts for the next round.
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

### Mayhem

In Clear 'Em Out and Boss Rush, alone or together. The numbers are in `src/data/mayhem.js`, the rules in `src/sim/mayhem.js` and the tiny goblins' looks in `src/view/mob.js`.

- **Mayhem meter:** smashing things, beating enemies, chains longer than 2 and blasts that only just miss a goblin all fill it.
- **Goblin Frenzy:** a full meter brings one tiny goblin, Gobb, at the start of the next turn with enemies about. For 5 turns he does as he pleases: punch or rob enemies, light fuses, start fires, boot bombs along and kick enemies' bombs back. A punch stuns for 2 turns, or 1 for a boss, and never the same enemy twice running. Titans don't notice. The meter doesn't fill meanwhile.
- They can't be hurt, only sent flying. Anything they light gives 2 turns' warning, and they leave every goblin a way out.
- **Dares:** one a round, shown under the wave count, for bonus gold: smash so many things, beat an enemy with a powder keg, blow yourself up and still win, and so on. Failing one costs nothing.
- **Cursed deals:** the shop offers one bargain with a catch, for the next round only. Playing together, it applies to everyone.

| Deal | Good | Bad |
|---|---|---|
| **Overstuffed Bombs** | Every blast is 1 tile bigger | Including the ones that hit you |
| **Barrels with Legs** | Enemies drop double gold | All barrels wander about |
| **Glass Goblin** | 1 more throw a turn | Every hit costs 1 more heart |
| **Rowdy Reputation** | Mayhem builds twice as fast | 2 more enemies in every wave (Clear 'Em Out only) |
| **Heart for Sale** | 60 gold at once | Costs 2 hearts |

- **Damage bill:** after a round the view closes to black and an invoice comes up for everything broken and everyone beaten, before the shop. It costs nothing. It is filled in by hand on old, creased paper, which is stained or singed at times (more often after a fire or if the goblin blew itself up). Two offended locals scribble a complaint on it, each in their own handwriting: the first about something you did, such as a long chain or a Chicken Bomb. None comes back until the rest have been used. Its words are in `src/data/bill.txt`, with a part for each terrain, and can be edited freely.

## 5. Getting hurt

- The goblin has 5 hearts.
- Your own blast costs 1 heart whatever its power, and flings you up to 2 tiles, comically. You can't be hurt again that turn.
- One chain can only hurt you once.

## 6. Terrain and enemies

Each round picks one of ten terrains at random:

| Terrain | What is different |
|---|---|
| **Meadow** | Grass, trees and a wooden fence. Deer, rabbits and birds outside. |
| **Castle** | Brick floor and far more walls. No trees or rivers. Parapets instead of a fence, and a sheer drop beyond them, with windows and banners on the walls, all of one colour. The gates open onto the top of a castle wall, as high as the arena, that runs to the next tower. |
| **Winter** | Snow and falling flakes. The river is frozen and can be walked on. |
| **Graveyard** | Headstones instead of crates, bare trees, iron railings and mist. Enemies are undead versions with the same rules. |
| **Jungle temple** | A mossy flagstone plaza below a stepped pyramid built of stone blocks. Broken colonnades stand in for long walls, and jade idols and clay urns for crates. Palms, parrots, fireflies and burning braziers. |
| **Tavern** | An adventurers' tavern with a plank floor. There is always a long bar with stools, as tough as a wall, and round tables with chairs in place of trees and crates. Tall timbered walls on the two far sides hold a lit hearth, a quest board, bottle shelves, a dragon's head and crossed swords; the near walls are low so the room can be seen into. No rivers, and no sheds, so no treasure chests. Doors lead along a passage to the next room. Outside is the rest of the town: cobbled streets, houses, shops with signs, market stalls, lamp posts and a clock tower. |
| **Pirate ship** | The main deck of a whole ship, longer than it is wide, with a bow, a raised stern deck and two rows of gun ports high above the water. Three masts stand in for trees, and crates, rope coils and fish barrels are the cargo. Cannons, as tough as walls, line the rails; they are scenery and don't fire. Deck cabins can hide treasure chests. No rivers. Ships lie side by side, and a plank leads from the gate to the next one, so the way off is always over the side opposite the way on. Rocks, islands, sharks and gulls around it. |
| **Dungeon** | Flagstones and torchlit walls, with traps in plain sight and often a chest. |
| **Factory** | Steel, brass, gears and steam. Conveyor belts carry bombs along. |
| **Tabletop** | A games night: giant dice that blasts throw about, snacks, soda cans and miniature scenery. |

- **Rivers** cross about half the fields, except castles, taverns and ships. Nobody can walk on water and bombs can't land in it, but shots and blasts cross it. Every river has two bridges.
- **Bridges** break only when one chain lands 8 blast power on them, such as three Big Barrels. They are rebuilt after 14 turns.
- **Ice** breaks under any blast and freezes over again after 4 turns. An enemy standing on it is gone for good and still pays. The goblin is thrown back to dry land.
- **Wildlife** flees from nearby blasts, further for bigger ones, and drifts back.

### Enemies

| Enemy | Rank | Health | Behavior | Points | Gold |
|---|---|---|---|---|---|
| **Mounted knight** | 2 | 2 | Lines up with you, rears for 1 turn, then charges in a straight line. Costs 2 hearts. Hitting something solid stuns it for 3 turns, and hitting a barrel sets it off. | 100 | 10 |
| **Musket dwarf** | 1 | 2 | Keeps its distance, aims along a visible line for 2 turns, then fires. Costs 1 heart. | 120 | 12 |
| **Wizard** | 3 | 1 | Teleports, marks a 2×2 area with you in one corner for 2 turns, then drops a fireball. Costs 1 heart. | 150 | 15 |
| **Archer** | 1 | 1 | Marks the single tile you are on, 1 turn ahead, and shoots over walls. Costs 1 heart. | 110 | 11 |
| **Longbow** (from round 4) | 3 | 2 | Like the archer, but marks up to 3 tiles. Always leaves a way out. | 170 | 17 |
| **Troublemaker** (from round 2) | 2 | 1 | Keeps away and throws traps near you. Half the time, one standing beside an explosive kicks it up to 4 tiles towards you, lit or not. | 130 | 13 |
| **Ice elemental** (from round 3) | 4 | 2 | Lines up within 5 tiles and marks the line, 1 turn ahead. Costs 1 heart and leaves ice spikes. | 160 | 16 |
| **Fire elemental** (from round 3) | 4 | 2 | The same along a diagonal. Costs 1 heart, sets off every explosive on the line and melts ice. | 160 | 16 |
| **Runeforged Titan** (from round 4) | 5 | 8 | Walks at you, then swings at the 3 tiles in front, 1 turn ahead. Costs 3 hearts and throws you 3 tiles. | 600 | 50 |

**Traps** stay until a blast clears them or the goblin steps on one. Up to 7 can lie around at once. Each costs 1 heart: jaws do nothing more, fire burns the tile, ice stops you throwing next turn, and a snare stops you moving next turn.

**Rank** runs from 1 (easiest) to 5. Each round tilts the odds: by round 9 rank 1 enemies are about a quarter as common as they started, and the Titan nearly four times. Only one Titan is on the field at once, or two from round 8.

**Ice spikes** block walking and throwing. Any blast or fire breaks them, and they melt after 14 turns. They never close the goblin's last way out.

- One step the right way always gets you out of a fireball, unless you are boxed in.
- Every attack is shown on the ground before it lands. Big red tiles are hit this turn and small amber ones later, so a hit always feels avoidable.
- An enemy that survives a blast is stunned for 2 turns and loses its attack. Only a Big Barrel or powder keg staggers a Titan.
- **Enemies can set off explosives.** Musket balls and fireballs trigger any explosive they hit, and you get credit for the chain. Baiting a dwarf into shooting your barrel is a legitimate plan.
- Defeated enemies fly off in a cartoon arc, with scattered armor and a burst of coins. No blood.
- **Later:** foot guards with shields, a rival goblin, and a boss for each setting.

## 7. Gold and drinks

- About 6 enemies in 10 drop gold, and never more than two in a row drop none. Titans always do.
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
- Drinks also come **by parachute** in every mode with fighting. Only its shadow shows at first, on the tile it will land on, growing for 2 turns until the drink drops in. It is always one that every goblin still standing is about equally far from, on foot. One comes into sight 30 to 60 turns after the last, at random. Every object destroyed and every heart lost takes a turn off that. None come while three are lying about (`DROPS` in `src/data/tuning.js`). In the tavern, enemies drop drinks 20% more often and the wait for the next one is shorter to match (`MERRY`).
- **In Vs.** there are no enemies to drop any, so parachutes are the main way: the first after 4 turns, then 6 to 9 turns after each landing, with at most two lying about. Liquid Gold and Trow Tonic never come, as nobody drops coins (`VERSUS.drops`).
- Playing together, each name tag has a little bottle for every drink that player is on, with its tile emptying as it wears off. A green outline marks a Beverage Goblin.
- Only three drinks work at once. Picking up a fourth pauses the game and asks whether to swap it for the oldest. A drink turned down stays on the ground. Drinks left at the end of a round are offered the same way, and the shop says which drink a purchase would replace.
- Each drink's tile on screen is filled to show the turns left.
- **Beverage Goblin:** with any three drinks active, each chain step adds +2 instead of +1, and you get an extra throw each turn. The goblin wobbles and hiccups bubbles.
- There are seven drinks so that Beverage Goblin doesn't need one exact set.

## 8. The goblins

After picking Clear 'Em Out, or joining an online game, the player chooses a goblin. All eight are available from the start, and the last one picked is remembered. What they can do is in `src/data/goblins.js`; their names, descriptions and lines are in `src/data/goblins.txt`.

| Goblin | Main talent | Second talent |
|---|---|---|
| **Captain Mumbleypeg** | Enemies beaten within 2 tiles of her drop double gold | Enemies drop gold 8 times in 10, not 6 |
| **Bishop Stabscotch** | Any drink also restores a heart | Once a round, one of his 142 gods saves him from losing his last heart. He gets 3 hearts, every bomb is ready again, and he is given a random drink he doesn't have, if he has fewer than 3 |
| **Laurel Ipsum** | Her bombs throw glitter 1 tile past the blast. Each enemy it touches has a 25% chance to be dazed for 2 turns, even a Titan | Fireworks daze for 5 turns, not 4 |
| **Ranger Pilcrow** | Throws every explosive 1 tile further. His Skewer Rockets fly 1 tile further | Enemies beaten by the blast of a bomb he nudged are 10% likelier to drop a drink (35%, not 25%) and drop 10% more gold, rounded up |
| **Professor Plumbbob** | His bombs have a 25% chance to leave fire for a turn. Firepots burn for 4 turns, not 3 | 50% chance that his own blasts don't hurt him when they catch him. Everyone else's always do |
| **Spooncroft** | A chain of 4 or more blasts takes a turn off the wait for all his explosives | After he is hurt, his next chain that scores starts at ×2 |
| **Rahrah** | 4 drinks at once, not 3 | Drinks last 18 turns, and the chance of one dropping is 35%, not 25% |
| **Grizzleghast** | Every 8 turns, a surprise spell: Polymorph, Fireball or Teleport, each as likely as the others. The button shows a question mark until the wait is over. He keeps the spell until he casts it | 1 Polymorph in 8 makes a chicken, which never stands still |
| **Gobb** | None. Puzzles only | |

- **Spells** sit at the end of the hotbar (F on the keyboard). Casting one uses up neither the turn's throw nor its move. Each new area starts with a new one ready.
  - **Polymorph:** turns an enemy within 4 tiles into a sheep for 4 turns, or in Vs. a rival for a few.
  - **Fireball:** hits 3×3 tiles within 5 tiles, over any obstacle, as hard as a Gob Bomb. It hangs in the sky first, with its tiles marked, and lands at the end of the next turn, like a Gob Bomb's fuse. Nothing can nudge it or set it off early. Each tile it hits has a 40% chance to burn for 2 turns, except walls. It counts as his own bomb, so it can start a chain and can hurt him.
  - **Teleport:** to any free tile within 6, whatever is in between. Never onto a trap.
- **Sheep** wander, can't attack and pay as usual when blown up. The spell ends when its time is up or when the sheep survives a blast. An enemy wizard within 6 tiles of a sheep has a 50% chance on its turn to counterspell instead of attacking. Titans can't be polymorphed.
- **"His own bombs"** means bombs the goblin threw. Powder kegs on the map get no glitter or fire.
- **Trimmings,** in `src/view/flair.js` and only for show: Laurel hovers just off the ground with her wings beating, landing on tiptoe for a few seconds now and then, and glitter always twinkles around her and trails behind, Plumbbob's hair smokes (more so after a blast catches him), and Grizzleghast gives off blue arcane power for a few seconds now and then, and whenever he casts Polymorph. Mumbleypeg shakes loose a few coins at every hop, more the richer she is; they can't be picked up. Rahrah jitters and steams from the ears, more with every drink she has going. Now and then an eye or a tooth glints under Pilcrow's hood.
- **Trimmings that tell you something:** the Bishop has a soft golden glow while his gods can still save him this round, and it bursts when one does. A raincloud follows Spooncroft while his next chain will start at ×2.
- **Glitter bombs:** Laurel's blasts throw pink, purple and a little rainbow glitter high in the air (`src/view/confetti.js`). It flutters down over the tiles her glitter reaches and lies there for a second or two. Only for show.
- **Spooncroft's lute solo** (`ballad.mp3`, 8 seconds) plays only when he dies, as a player or as a boss. The level's music drops to about a fifth beneath it, and a new game cuts it off. A power ballad during play has just a sparkle and floating notes.
- **Defeat:** the skull cloud blows away to show the goblin sitting on the ground in tears, each in its own way, and the same picture is on the Kaput card. Gobb does it when a puzzle is lost, even just by running out of bombs.
- **Catchphrases** appear in a speech bubble at the start of a round, after long chains, and on being hurt, winning, drinking, using a talent and going Kaput. They are text only. All goblins share the same yelps.
- **Laughs:** each goblin has its own (`src/assets/sfx/laugh<goblin>_1.mp3` and so on), 3 seconds at most, as players and as bosses. They laugh at every chain of 6 or more, half of those of 4 or 5, when they win, at the gate, and as a boss arrives. One laugh plays at a time, and never the same one twice running. The tiny Gobb of a Goblin Frenzy giggles in code instead.
- High scores stay in one table per mode, with a column for the goblin.

## 9. Runs and modes

Clear 'Em Out and Boss Rush are a series of rounds with a shop between them. Losing all hearts ends the run. High scores are saved separately for each mode, in the browser.

- **Clear 'Em Out (defeat everyone):** each round has 2–3 waves. Each wave has an area of its own (see below). Clear them all to finish. Every third round (3, 6, 9 and so on) then ends with a boss (below). Waves stop growing at 11 enemies. Finishing in few turns pays up to 30 bonus gold.
- **Puzzle:** no enemies, no hearts and no shop. Each arena comes with a few bombs, and every obstacle has to go.
  - Puzzles never run out. Each is built around the blast shapes of the bombs it gives: crates along a cross, trees in a row for a rocket, thickets for a Firepot, walls round a barrel that something else must light.
  - The generator then plays its own answer by the real rules, and throws the puzzle away if that fails. So every puzzle can be solved, though often in more than one way.
  - On top of the bombs its answer needs, each puzzle gives spares for mistakes: 3 in puzzles 1 to 9, 4 in puzzles 10 to 29 while new bombs are joining, then 3. At least half are Gob Bombs.
  - About 1 obstacle in 4 hides another bomb of a kind in the kit, at most 4 in a puzzle. From puzzle 30 it is about 1 in 7, at most 3. It drops when the obstacle is destroyed and waits there until the goblin walks over it. Being out of bombs doesn't lose while one can still be reached. The hiding places are part of the puzzle, so trying again finds them in the same spots.
  - Aiming shows how many of the chosen bomb each obstacle in the blast would take, as it is now: a skull for one, or else the number. It assumes that every one of them reaches it, and counts the flames a Firepot leaves.
  - Bombs don't come back and nothing regrows. There's no turn limit.
  - Running out of bombs loses, and so does one hit from your own blast. **Try again** resets the same puzzle and the score you came in with.
  - **Gadgets** (`src/sim/contraptions.js`) join one at a time, each in a puzzle that brings in no new bomb: boulder 2, pillar 4, cannon 5, pipe 7, bumper 8, catapult 9, powder 11, seesaw 12 and gong 14. The hint line says what a new one does.
    - Most of them open a vault: a powder keg walled in on every side. By way of the gadget it takes one Gob Bomb (two for a seesaw), and breaking in takes four. A trail lights two or three kegs with one bomb. A gong has to be rung first, and sends the bomb back to where you stand.
    - From puzzle 16 about three puzzles in four have a gadget. From 24 there are always two, half the time chained: the keg in one vault topples the pillar, rolls the boulder or fires the pipe that opens the next. From 32 there are three, and from 44 four (`plot` in `PUZZLE`).
    - From puzzle 18 at least one cannon, bumper or catapult starts out facing the wrong way, and from 36 at least two (`twists` in `PUZZLE`). The generator checks that as it stands there's nowhere to throw from that would open the vault, so it has to be turned. From 21 some are a cannon between two vaults, to be swung round between shots. The hint line in puzzle 18 says how to turn one.
    - Gadgets don't count as things to destroy.
  - Chains score as usual, and the best five runs are kept. Only solved puzzles count.
  - It starts with Gob Bombs alone. Cross Crackers join at puzzle 3, rockets at 6, barrels at 10, powder kegs at 13 and Firepots at 15. The answer needs 2 bombs at first, 3 from puzzle 3 and one more every eight puzzles after that, up to 8 at puzzle 43. The terrain changes every three puzzles.
- **Bosses:** after three rounds of waves in Clear 'Em Out comes a boss, one of the other goblins or a monster, alone in an area of its own, and another after every three rounds from then on. It is never the one you are playing, and none comes back until you have met the rest. A goblin boss throws the same bombs you do and dodges some of what it can see coming. Every boss shows its attacks a turn before they land, and never makes one you couldn't step out of.
  - Health is 4 plus 1.5 a round, up to 15, and less for the trickier ones, all cut by 15% (`BOSS_LIFE`). A bar at the top shows it. Only a blast of power 3 staggers a boss, a dazzle lasts 2 turns at most, and it stays a sheep for 2. Water costs it 2 hearts instead of drowning it.
  - All its bombs go off the very next turn. From round 5, so from the second boss on, the slower ones throw more often.
  - Beating one is worth 500 points, 25 gold and a drink. It counts as three enemies toward the quick bonus. A beaten goblin then sits and cries until you leave.
  - Everything worth tuning is in `src/data/bosses.js`. `node test/bosses.mjs 25 4` plays every fight 25 times with a player who doesn't look 4 times in 10.

| Boss | How it fights |
|---|---|
| Captain Mumbleypeg | Closes in and steals gold from 2 tiles away; beating her returns it double. Fires Skewer Rockets down a line |
| Bishop Stabscotch | Calls down holy bolts on several tiles at once. Drinks to heal a heart, up to 3 times, and his gods save him once with 2 hearts. His golden glow shows whether they still will |
| Laurel Ipsum | Her glitter and Fireworks can cost you your next throw, never twice running. Her Fireworks cover 3×3, not 5×5, and one step always gets you clear. Flits away when you get close |
| Ranger Pilcrow | Keeps his distance and throws further, like you do as him. Sets snares and jaws near you every 3 turns, leaves Big Barrels about, and nudges bombs toward you more than anyone |
| Professor Plumbbob | Hardly dodges. Shrugs off a third of all blasts and all fire, leaves fires behind, and now and then throws two at once |
| Spooncroft | Throws two bombs after he is hurt. His ballad has him throw without a pause for 4 turns |
| Rahrah | Drinks as she fights: two throws, bigger blasts, a heart, or moving as well as throwing. Drops an extra drink |
| Grizzleghast | Marks your tile, and turns you into a sheep that can't throw for 2 turns if you stay on it. A knock breaks the spell. One cast in 6 turns him into a chicken |
| Giltmaw | A treasure chest with teeth. Bites, and licks gold out of your pocket from 4 tiles away. Swallows any lit bomb within 2 tiles, which goes off inside it for triple damage; spits kegs at you. Now and then it hides among chests that aren't there, healing until you find it. A hit while it hides counts double. Its one tell is that it breathes. Drops 30 extra gold |
| Cinderwick the Dragon | Fills 2×2 tiles and has 2.25 times the health a boss would have. Each blast hurts it once, however many of its tiles are hit. Its arena loses at least 60% of its obstacles, so there is room to move. Breathes fire two tiles wide that fans out, leaving flames; the tiles show two turns ahead. Takes off, often just before a blast, and lands on the tiles it marked. Can't be hit in the air, or hurt by fire |
| Morel the Mycomancer | Plants puffcaps, up to 7, that burst after 3 turns or as soon as anything sets them off. They only do harm to it when you set them off or nudge them |
| Bombard Bob | Shells three places at once, with the shells arcing over from its barrel, or rolls straight at you until something stops it. A crash leaves it stunned, and hits then count double |
| Grandfather Knot, the Awakened Oak | Grows healing trees around it, up to 6, with white bark and glowing green leaves in every terrain. It heals a heart for every 3 turns right beside one, counted out over the tree, while a green stream flows from the tree into it. Ordinary trees don't heal it. Its roots strike up to four tiles, where the ground cracks a turn before they burst out, and its branches hit hard up close. Fire hurts it double |
| Big Mungo the Ogre | Picks up explosives within 2 tiles and throws them at you, then needs 3 turns before the next. Lifts a boulder over its head and throws it, and swings a club for 2 hearts |

- The monsters' art and sounds are from Kingdom Marches. `MONSTERS` in `src/data/bosses.js` says how each is drawn. Their lines are in `goblins.txt`.

- **Boss Rush:** bosses only, each fight on a new terrain, with every terrain used before one repeats. Seven fights against one boss, then four against two, three against three, two each against four, five and six, and seven at once from then on. Nobody comes back until all thirteen have had a turn.
  - Several bosses together have less health each: 65% for two, 50% for three, 45% for four, then 40%. They still never leave you without a way out when they attack, and their bombs hurt each other.
  - The shop opens after every fight, and you get 2 hearts back before the next. Prices rise with the size of the group.
  - `node test/rush.mjs` plays whole runs: a careful player usually gets past fight 12, a careless one mostly falls between fights 4 and 8.

- **Gates:** every arena has a gate in one of its two far walls. Once a wave is beaten the goblin runs up to it, blows it open (laughing about it half the time) and dashes through into the next area: the same terrain in a different shape, entered from the opposite side past the wreck of the gate. Gold and drinks left behind are collected first, and every bomb is ready again. The last wave's gate leads to the shop, or to the boss when there is one, and the boss's to the shop. Pressing a key or clicking hurries the scene along.
- When a round is won, remaining enemies flee, gold and drinks on the ground are collected for you, and the next round starts on a fresh field. The first enemies are already there when it begins.
- **Shop:** 3 random explosives and 2 random drinks after each round. Drinks cost 35 to 50 gold after round 1.
  - Prices rise as rounds pay more, so there is usually enough for some of the shop but not all of it. In Clear 'Em Out they climb to 4.5 times by round 7.
  - Captain Mumbleypeg earns enough extra to buy most or all of it in Clear 'Em Out. `node test/economy.mjs` plays random rounds and compares gold with prices.

Rounds get harder by adding more enemies, new mixes and shorter gaps, not by giving enemies more health. Bosses and permanent unlocks come later.

### Arenas

- **Size:** about 13×13 tiles of floor in the first rounds, and up to 1.5 times that later. No side is ever longer than 20: the relay refuses tiles past that.
- **Shape:** arenas can be rectangles, or L, T, Z, U, O and plus shapes (`src/data/fields.js`). Ships, tabletops and puzzles are always plain squares or rectangles.
- **Lakes:** outdoor arenas can have one or two small lakes, on their own or joined to a river. The ground is never cut in two by them.
- **Dungeon:** torches on the walls, 2 to 4 traps lying in plain sight, and often a chest. No sheds.
- **Factory:** steel, brass, gears and steam, which puffs from boilers and floor grates with a soft hiss. Conveyor belts carry bombs and powder kegs 2 tiles at the end of each turn (`BELTS`). They don't move goblins or enemies.
- **Tabletop:** everyone is the size of a gaming miniature, among giant dice, snacks, and cans and bottles of the game's own drinks (each with a label design of its own in `src/view/labels.js`, and its name from `DRINKS`). There is only the one mat: past the gate is open table, and the goblin runs off among the scenery and onto a mat elsewhere. The mat is old canvas, creased and stained, with marker doodles drawn as if by hand (`DOODLES` in `src/view/ground.js`). Dice can't be destroyed. A blast throws them up to 3 tiles. A 20 on the d20 gives every goblin a heart and 25 gold and stuns all enemies for 2 turns; a 1 brings another enemy (`DICE`). Enemies and bosses are plastic miniatures there (`src/view/mini.js`): in their usual colors, as if painted and varnished, on a round base (the Dragon's is square and fills its 2×2 tiles), and in one fixed pose. They are picked up and put down to move, rattle before an attack and tip forward to make it.

### Sandbox

Build a level: pick a terrain and size, then paint ground, obstacles, bombs, gadgets, enemies and bosses. Click a gadget again to turn it; pipes go down in pairs. Play it, or save it to a file that anyone can open from Load Game or the Sandbox. A level with enemies is won when they are all gone; one without is free play. Every explosive is unlocked. **Edit level** (or Esc) goes back to the builder at any time while playing, and the level is kept in the browser as you build. `src/data/levels.js` reads the files and refuses anything that isn't a sound level.

### Saving

- Clear 'Em Out and Boss Rush are saved in the browser after each boss, on leaving its area. The game then asks whether to save a file as well; in Boss Rush, only after every third fight. A loaded run opens in the shop after that boss.
- Puzzle is saved at every puzzle, and asks about a file after every five.
- Quick Load opens the newest save. There are two places: one for the latest Clear 'Em Out or Boss Rush run, and one for Puzzle. Load Game lists both, and opens files. Dying doesn't delete a save.

### Playing together

- **On a beat:** Co-op, Co-op Boss Rush and Vs. don't wait for anyone. Every half second the turn moves on, and each player can throw and move once in that time (`BEAT`). While blasts and attacks are playing out it waits for them, then leaves at least 0.3 seconds to act. Turns being so short, every fuse and every warning of an attack lasts 2 turns longer than when playing alone (`ONLINE`): a Gob Bomb goes off after 4 turns, and a knight gives 3 turns' notice. When everyone acts at once, or a player falls behind, that copy runs faster until it has caught up (`haste` in `src/sim/world.js`). A bar under the prompt shows the time left. A key pressed just too early counts for the next beat.
- A question, such as what to take from a chest, still pauses the game for everyone, for 15 seconds at most.
- Every copy of the game stays alike because the beat itself goes through the relay, in the same order for all.
- **Bots:** whoever makes a game can fill its free seats with computer players, each with a skill of its own: Easy, Normal, Hard or Brutal. Better ones act in more turns, see danger further ahead, take more shots and, from Hard up, look for throws a rival can't walk away from; in Vs. Puzzle they mostly just work faster (`SKILLS` in `src/data/bots.js`). They only know what is on the field, follow the same rules and use the same actions as people. **Play with bots** starts a game with nobody else in it, which needs no server at all. Bots never hurry anyone out of the shop, leave when their host does, and stand still once no person has done anything for 3 minutes, so that an abandoned game still closes.
- **Vs. Puzzle:** everyone races through the same five rooms, each in a copy of their own, with no waiting. Every 4 things you destroy send 3 or 4 more to whichever rival is furthest ahead, laid out to suit one kind of bomb, and that bomb with them. Your own blast, or running out of bombs, starts your room again. First through the last room wins. Small maps and progress bars show how rivals are doing; Tab, or a click or tap on one, opens a bigger view of that rival's room. Their blasts are heard as distant rumbles and shake their map, worked out from what each player already reports, so the relay isn't involved. Half the time, a set arrives with a goblin's laugh (`src/sim/duel.js`, `DUEL`).

## 10. Look

- **Fixed isometric camera** that shows the whole field, leans slightly toward the goblin and the pointer, turns up to 0.5° with the pointer, shakes with blasts (more tiles and longer chains shake harder), and widens for long chains.
- **Characters** are painted sprites from Kingdom Marches standing upright in the 3D scene. **Terrain, obstacles, explosives and explosions** are real 3D, with simple shading, weathered surfaces and dark outlines to match the sprites.
- **Detailed, but clean and bright.** Texture comes from what things are made of, never from dirt: no mud, stains or brown patches. A shader in `src/view/toon.js` gives each part the look of what it is made of: grain and splits in wood, cracks in stone, plaster with a little bare brick, uneven roof tiles, shaggy thatch, dabbed leaves. `age()` in `src/view/ground.js` adds lighter and darker grass, stray blades, flowers and pebbles to the ground. Nothing on it is dark enough to be taken for a scorched tile.
- **Everything follows the Kingdom Marches style:** flat olive grass with dark tufts, clumped deep-green trees, pale lavender brickwork, weathered wood, dull gold, flat shading and dark outlines. Explosions are the brightest thing on screen.
- **Title splash:** the game opens on its name, writ large over a random field in a random terrain, until a click or key press. It comes up on black; once the field is built and drawn, a circle opens from the middle to show it (`raise` in `src/main.js`). The press starts the music, as browsers allow no sound before one. Half a second later eight explosions go off, one for each letter, half of them behind the name and half in front (`src/view/front.js`). They leave its letters crooked. One of them, picked at random, is left swinging from a corner, and half the time it falls. Then the menu opens. A second press skips straight to it. Every 25 to 50 seconds (8 to 16 the first time) one of the goblins peeks in from a corner, sniggers at the player and ducks out. It is silent, as browsers allow no sound before the first click. The pictures are `peek_*.webp`.
- **Choosing a goblin:** each has a pose to suit (`pose` in `src/data/goblins.js`), and none of them stands still. Each moves in its own way, from Spooncroft's sighs to Rahrah's jitters.
- **Menus** have their own look instead: flat plum panels with round corners, Lilita One lettering, and goblin green for the main buttons.
- **Poses:** each goblin has a second sheet (`public/art/poses_<goblin>.png`): asleep, laughing, blown up and drinking.
- The goblin is small, about 60% of its first size. Every 6 to 11 seconds while you think, it dances, twirls, cartwheels, moonwalks, juggles explosives or stands on its head, and it nods off after 75 seconds. Gentle shake reduces this to a small sway.
- A gold ring under the goblin makes it easy to find on the grass.
- **Explosions** combine a white flash, a fireball that burns from white through orange to soot, a shockwave ring, billowing smoke, flying debris, scorched ground that smokes for a few seconds, and a very brief freeze on impact. Each explosive has its own color.
- Settings include reduced shake and reduced flashing.

### What we borrow

| Role | Kingdom Marches art | State |
|---|---|---|
| Runeforged Titan | `runeforged_titan.png` | 4 poses: standing, walking, two raised fists |
| Ice and fire elementals | none | New art made with the Kingdom Marches Gemini pipeline (prompts in `art/prompts/`): standing, striding, gathering power, striking. Live flames, embers, orbiting shards, frost and mist are added in `src/view/auras.js` |
| Gobb | `goblin_miscreant.png` | 4 poses; the raised-arm one works as a throw |
| The eight goblins, sheep and chicken | none | New art made with the Kingdom Marches Gemini pipeline. `art/goblin-prompts.mjs` writes the prompts and `art/make-sheet.mjs` turns each picture into a sheet of four poses: standing, throwing, running, cheering. Laurel's wing is a picture of its own (`laurel_wing.png`), so that it can beat. The pictures in tears are `down_*.png`. Pilcrow the ranger's sheet had its hood darkened by a second prompt (`goblin_pilcrow_shadow.txt`), and `art/ranger-greens.mjs` puts right the greens of both his pictures |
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
- **Known gaps:** nobody has a back view. Gobb still holds knives and is only 128 pixels tall; the other goblins are 256. The Bishop's cheering picture lost its hat, so he uses the throwing one.

## 11. Sound

Every kind of bomb has an explosion of its own (`src/view/blasts.js`): a run of crackers for the Cross Cracker, a tearing scream and a crack for the rocket, a roaring rush of flame for the Firepot, one of three real fireworks for the Firework, a squawk, a rubbery bang and fluttering feathers for the Chicken Bomb. Bosses' shells and mushrooms have theirs too. Gob Bombs, barrels and kegs keep their plain recorded bangs.

The music in `audio/music/` is `title.mp3` on the start screen, `level_between.mp3` in the shop, `sandbox.mp3` while building in the Sandbox (a level being played has its terrain's track) and one track named after each terrain, with the meadow's standing in for any that are missing. It dips under explosions. All sound is muted while the browser window isn't active. Every sound effect plays up to 5% higher or lower each time, but the chain's climbing notes stay in tune. Explosions use recordings from Kingdom Marches, deeper and louder for bigger blasts. So do muskets, horses, wizards, defeated enemies, the goblin's yelps, fire and the shop. The rest is generated in code: fuse fizz, hops, coins, gulps and hiccups. Chain booms climb a musical scale, so a long chain plays a tune. The Kingdom Marches credits include a voice pack with a non-commercial license, so trace the voice clips here before selling the game.

## 12. How it is built

- three.js with Vite and plain JavaScript, running entirely in the browser.
- The rules (grid, turns, fuses, chains, enemies, scoring) are kept separate from the graphics and sound. That allows automatic tests of chains, and lets mouse and touch share the same rules.
- **Touch:** tap an explosive to pick it up, which marks every tile it can be thrown to, then tap a marked tile to throw. Holding a finger down previews the blast, and sliding off the marked tiles cancels. Tapping the explosive again puts it away. A four-arrow pad moves and its middle button stays put. Phones start zoomed in 1.8 times and tablets 1.15, and the view follows the goblin; pinching goes from the whole field to 3 times. With no explosive picked, dragging scrolls the field, and the view returns to the goblin when it next moves.
- **Zoom with a mouse:** Ctrl + wheel, a trackpad pinch, or + and − zoom from the whole field to 3 times, following the goblin; 0 goes back. The plain wheel still switches explosive.
- **Finding the goblin:** each round opens 1.5 times closer in, centred on the goblin, which flashes four times while its ring closes in. The view then eases back out, or sooner if the player starts playing.
- **Full screen:** touch devices have a button for it on the start screen and during play. iPhones don't allow it in the browser, so there it explains adding the game to the Home Screen.
- **Vibration:** blasts buzz longer the bigger they are and the longer the chain; being hurt, traps, payouts and going Kaput have their own patterns. It can be turned off, and iPhones don't support it in the browser. The layout adapts to phones and tablets either way up.
- Explosives, enemies, drinks and rounds live in data files, so tuning and additions are simple.

## 13. Build order

1. **Toy (done):** meadow, hopping, throwing, all four explosives, chains, big explosions and booms, with dummy targets. *Stop here and play. If chaining isn't fun yet, fix that first.*
2. **Fight (done):** three enemies, hearts, gold and coin piles.
3. **Run (done):** both modes, shop, drinks, Beverage Goblin, high scores.
4. **Polish:** title screen, settings, balance, more sound.
