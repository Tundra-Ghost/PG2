# Pigeon Chess, the roguelike

A fresh game, built from nothing. It shares no code, art or rules with the rest of this repository.

**The idea.** There is an old joke that arguing with some people is like playing chess with a pigeon: it knocks over the pieces, poops on the board, and struts around like it won. Here you are the pigeon, and those three things are your moves.

Open `index.html` in a browser to play. There is no build step.

## How it plays

You are one pigeon on an 8x8 board against a full chess set. The pieces move by the rules of chess. Topple the king to win the board.

| Move | What it does |
|---|---|
| Walk | One square in any direction. |
| Knock | Walk into a piece to topple it. It falls away from you and takes the next piece in the line with it, up to your knock power (2 to start). |
| Steal | Topple a Knight, Bishop, Rook or Queen and you can move like it, once. |
| Poop | Free. Glues a piece for 2 turns, so it cannot move or hit you, or blocks a square. Bread gives you more. |
| Strut | Skip your turn for 1 more knock power on your next knock. |

- **You can see all the danger.** Watched squares are red. If you end your turn on one you lose a feather and get shooed away. Every option is checked before you pick it, and a cross or skull marks one that would get you hit. A test plays random boards and checks the warning is never wrong.
- **Kings protect the pieces next to them**, so you cannot just walk up to one. Knock it over through another piece, land on it with a stolen move, or glue it first.
- **No stalling.** From turn 24 extra pawns arrive.

## A run

Three places, each a set of telephone wires with stops: boards, tough tables, bread carts, nests and odd events, then a boss.

| Place | Moves per turn | King's crowns | Boss |
|---|---|---|---|
| The Park, morning | 2 | 1 | Old Morris swings his cane along a line, and it hits his own pieces too |
| The Old Town, sunset | 2 | 2 | Speedy Rita gets an extra move |
| The Plaza, midnight | 3 | 3 | The Bronze Master, a statue you have sat on for years. His king calls in more pieces each time it gets up |

Only the first enemy move each turn can hit you. Tough tables and bosses add one crown.

There are 4 pigeons to play, 28 trinkets to find, and 5 harder levels (the pecking order) that open one at a time as you win.

## Files

| File | Job |
|---|---|
| `engine.js` | All rules, the opponent, maps, shops and events. No browser code. Seeded, so runs repeat exactly |
| `art.js` | Every sprite, the font and the backgrounds, drawn by code |
| `audio.js` | Sound effects and music, made with oscillators |
| `game.js` | Screens, input and animation |
| `test/engine.test.cjs` | Rules tests: `node --test roguelike/test/engine.test.cjs` |
| `test/bot.cjs` | A bot that plays whole runs, for difficulty: `node roguelike/test/bot.cjs 24 gary` |
| `test/autoplay.js` | A bot that plays through the real buttons in a browser |
| `test/sheet.html` | Every sprite on one page |

## Difficulty

The bot looks one move ahead. Over 24 runs per pigeon it clears the Park 62% to 87% of the time and wins 12% to 33% of full runs. All tuning numbers are in `TUNE` in `engine.js`.

## Controls

Touch or mouse. On a keyboard: arrows and Enter, 1 to 5 for stolen moves, P poop, S strut, H help, M music, Escape menu. Reduce Motion is respected.
