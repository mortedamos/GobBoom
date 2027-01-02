# Gob-Boom!

You are a goblin with too many explosives. See [DESIGN.md](DESIGN.md) for the full plan.

Alone, the game is turn-based: throw a bomb if you like, then move one tile. Then bombs and enemies take their turn. Online, a new turn comes every half second for everyone.

**Now playable:** build steps 1 to 3. Play Clear 'Em Out across ten terrains, face the other goblins and six monsters in Boss Rush, or clear arenas with a handful of bombs in Puzzle mode, or build and share levels in the Sandbox. Arenas hold gadgets for trick shots: seesaws, bumpers, catapults, cannons, pillars, boulders, powder trails, pipes and gongs. There's a shop between rounds, seven explosives, seven drinks and high scores for each mode.

## Play

    npm install
    npm run dev

Then open http://localhost:5183.

Every push to `main` is tested, built and published to https://mortedamos.github.io/GobBoom/ by `.github/workflows/pages.yml`.

| Control | Does |
|---|---|
| W A S D or arrows | Move one tile, ending your turn |
| Space | Stay put, ending your turn |
| Mouse, left click | Aim, throw (before you move) |
| Throw at another bomb or a keg | Knock it two tiles on, or one if that is all there is room for |
| Throw at a gadget | Bounce, fire, fling or pipe your bomb: the dots show where it will go |
| Right-click a bumper, cannon or catapult, or tap it with no explosive picked | Turn it a quarter of the way round, for free (before you move) |
| Tap an explosive, then a marked tile | Throw on a touch screen (before you move) |
| On-screen arrows, Stay | Move or stay put on a touch screen |
| Drag, with no explosive picked | Look around the field on a touch screen |
| Pinch | Zoom on a touch screen |
| 1–6 or wheel | Switch explosive |
| + and −, Ctrl + wheel, or trackpad pinch | Zoom; 0 shows the whole field |
| M | Sound on/off |

## Multiplayer (in progress)

Co-op, Co-op Boss Rush and Vs. are for 2 to 4 players. In Vs. there are no enemies: the last goblin standing wins the round, and the first to two rounds wins the match. Drinks parachute in every few turns; a growing shadow shows where. Vs. Puzzle is a race through the same five rooms (`src/sim/duel.js`); to the relay it is a Vs. game with the terrain `puzzle`. The turn moves on every half second whether or not you have acted (`BEAT` in `src/data/tuning.js`; the relay's `beats` and `beatEvery` must allow for it, or players get banned). Each seat has a colour, used for the name and ring; players who pick the same goblin have theirs tinted in it too (`SEATS` in `src/view/mates.js`). To try it, run the relay beside `npm run dev`, then open the game in two tabs and pick Multiplayer:

    npm run relay

It listens on `ws://127.0.0.1:5185`, for this computer only. Players who give the same game name and password sit in the same game. The relay gives them all one random seed and passes their actions around in one numbered order; each player's own copy of the game does the rest.

- `server/rooms.js`: games, seats, passwords, rejoining and the order of actions, with the list of messages at the top
- `server/index.js`: the connections, and the settings for port, address and allowed web pages
- `server/acts.js`: every action the game can send. **Anything else gets a player banned for 15 minutes, so when the game gets a new kind of action, add it here and update the relay on Azure before publishing the game**
- `LIMITS` in `server/rooms.js` and `NET` in `server/index.js`: limits, idle closing, strikes and bans. The relay logs refusals, strikes, bans and idle closings, with scrambled addresses
- `server/profanity.js`: which names are too rude, for both the lobby and the relay
- `server/Dockerfile` and `.github/workflows/relay.yml`: package the relay for Azure Container Apps
- `src/view/lobby.js` and `src/net/relay.js`: the lobby, and the game's end of the connection. A published build shows Multiplayer only if it was built with `VITE_RELAY` set to the relay's `wss://` address
- `src/sim/player.js`: what belongs to each player. `World` hands `hearts`, `goblin` and so on to whichever player is `me`; anything done on someone's behalf goes through `world.as(player, ...)`
- `src/view/mates.js`: the other players' goblins and names
- `src/data/bots.js`, `src/sim/bot.js` and `src/view/bots.js`: computer players. They are played on the host's computer, each over a connection of its own, so to the relay they are ordinary players; the skill is part of the goblin's id (`botId`)
- `src/net/table.js`: stands in for the relay when there are only bots to play with
- `node test/bots.mjs versus easy,hard 10`: bots against each other, much faster than life. Also `coop`, `cooprush` and `puzzle`
- `test/relay.test.js` and `test/coop.test.js`: include copies of the game that must stay identical

Every copy must work everything out alike, so the rules may not use `Math.random`, the time, or `world.local` (who is at this computer).

## Find your way around

- `src/data/tuning.js`: every number worth changing (fuses, warnings, reach, power, waits, prices, points)
- `src/data/fields.js`: draws a new battlefield each round
- `src/data/goblins.txt`: the goblins' names, descriptions and talents, and everything they and the monster bosses say, as plain text to edit
- `src/data/bill.txt`: the words on the damage bill after each round, for each terrain, as plain text to edit
- `src/data/mayhem.js`: the mayhem meter, Goblin Frenzy, dares and cursed deals
- `src/data/bosses.js`: how each goblin and monster fights as a boss
- `src/data/meadow.js`: a hand-drawn field that the tests use
- `src/sim/`: the rules, with no graphics (`world.js`, `enemies.js` for enemies and waves, and `boss.js` for bosses)
- `audio/music/`: `title.mp3` plays on the start screen, `lobby.mp3` in the multiplayer lobby, `level_between.mp3` in the shop, `boss.mp3` in boss fights, and `meadow.mp3`, `castle.mp3`, `winter.mp3`, `graveyard.mp3`, `jungle.mp3`, `tavern.mp3`, `pirate.mp3`, `dungeon.mp3`, `factory.mp3` and `tabletop.mp3` on their terrains. `sandbox.mp3` plays while you build levels. Add or replace a file to change it; a terrain without one uses the meadow's
- `src/view/`: models, explosions, sound, camera and on-screen display
- `npm test`: checks the rules
