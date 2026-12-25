# GobBoom!

You are a goblin with too many explosives. See [DESIGN.md](DESIGN.md) for the full plan.

The game is turn-based: throw a bomb if you like, then move one tile. Then bombs and enemies take their turn.

**Now playable:** build steps 1 to 3. Play Clear 'Em Out or Last Goblin Standing across five terrains and six kinds of enemy, with a shop between rounds, six explosives, seven drinks and high scores for each mode. You can also practice on dummies.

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
| Tap an explosive, then a marked tile | Throw on a touch screen (before you move) |
| On-screen arrows, Stay | Move or stay put on a touch screen |
| Drag, with no explosive picked | Look around the field on a touch screen |
| Pinch | Zoom on a touch screen |
| 1–6 or wheel | Switch explosive |
| M | Sound on/off |

## Find your way around

- `src/data/tuning.js`: every number worth changing (fuses, warnings, reach, power, waits, prices, points)
- `src/data/fields.js`: draws a new battlefield each round
- `src/data/meadow.js`: the practice map, drawn in letters
- `src/sim/`: the rules, with no graphics (`world.js`, and `enemies.js` for enemies and waves)
- `audio/music/`: `music.mp3` plays in the field and `level_between.mp3` in the shop; replace a file to change it
- `src/view/`: models, explosions, sound, camera and on-screen display
- `npm test`: checks the rules
