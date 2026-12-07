# Bot engine

How the stronger bots think, and how to measure a change. Internal notes for the team.

## The bots

| Bot | Search | Score |
|---|---|---|
| Egg, Chick | One move, mostly material, seeded slips | `engine/bot.ts` |
| Pigeon | Alpha-beta, 3 plies, 900 ms | Material, centre and pawn steps (`engine/bot.ts`) |
| Magnus | Shared search (`engine/search.ts`), up to 6 plies, 2.5 s. Story's Tower 5 gatekeeper: depth 4 and a 28% slip | Hand-set (`engine/magnus.ts`) |
| 2v1 bot | Shared search, up to 6 plies, 450 ms in the opening, 900 ms later, a seeded 20% slip | `evaluateTwoVsOne` (`modes/twoVsOneBot.ts`) |

The shared search: iterative deepening that keeps the best move when time runs out, a size-capped table of scored positions, move ordering (table move, captures by value, killer moves, history), a capture search at the end, and a one-ply check extension. Every line is played through the full rules, so cards work.

## Measuring

All offline, under `pnpm --filter @pigeon-chess/game-core exec vitest run --config vitest.bot.config.ts <script>`:

- `scripts/bot-bench.run.ts` (`BENCH=1`): nodes per second and depth reached.
- `scripts/bot-strength.run.ts` (`STRENGTH_BOT=magnus|2v1`): a match against frozen copies in `scripts/baseline/`. `STRENGTH_CARDS=1` adds random cards. `STRENGTH_BASE=classic` plays Magnus against `magnusClassic.ts` (the shared search with the hand-set score): use it after changing Magnus's score. Today the two are the same, so that match is Magnus against himself. Sum up with `node scripts/bot-strength-summary.cjs out.jsonl`.

Run several lanes in parallel with different `STRENGTH_SEED`s. 60 games is about plus or minus 90 Elo, so only big gaps mean much.

## Results (2026-12-05)

Speed (12 positions, app budgets): nodes per second about doubled from the rules work. Magnus reaches depth 4.75 in 2.5 s (was 3.3); with cards 4.0 (was 3.1).

Strength at the same time per move (300 ms for Magnus, 450 ms for the 2v1 bot):

| Match | Result |
|---|---|
| New Magnus vs old, no cards | 30 of 30 |
| New Magnus vs old, one random card a side | 25 won, 4 lost, 1 drawn |
| 2v1 bot vs depth-2 friend bots, no cards | New 24 of 24, old 14 of 24 |
| 2v1 bot vs depth-2 friend bots, random drafts | New 22 of 24, old 15 of 24 |

## Texel tuning (tried, not in play)

`engine/evalTable.ts` is a position score as one table of weights (piece squares, King shelter, mobility, pawn structure), works on any board size. `scripts/bot-texel-data.run.ts` writes self-play positions (`TEXEL=1`), `scripts/bot-texel-fit.cjs` fits the weights (starting from the hand-set score written as a table) and writes `engine/evalWeights.ts` with `TEXEL_WRITE=1`.

First run: 1,200 games of Magnus at depth 2 (half with cards), 82,995 positions. Neither fit beat the hand-set score in a 120-game match at 300 ms:

| Fit | No cards | Random cards |
|---|---|---|
| All terms but squares, piece values free | 52.5% | 41.7% |
| Same, piece values fixed at the catalog | 44.2% | 46.7% |

So Magnus keeps his hand-set score. Known gaps in the table: card pieces share the knight's square rows (the hand-set score gives them half the knight's centre bonus), and games cut off at the move cap are now left out of the data. The held-out error swings a lot between folds: the data is too small and too noisy for this many weights. Next try: many more games (or deeper ones), and fit the squares only with far more data. The weights file holds the second fit.
