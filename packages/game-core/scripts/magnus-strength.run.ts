import { appendFileSync } from 'node:fs';
import { it } from 'vitest';
import '../src/modifiers/index';
import { chessEngine } from '../src/engine/ChessEngine';
import { getPigeonBotMove } from '../src/engine/bot';
import { getMagnusBotMove } from '../src/engine/magnus';
import { seededRandom } from '../src/engine/prng';

/**
 * Magnus against Pigeon (docs/characters.md: the hard bot must be stronger).
 * Each game starts from a seeded random opening of 4 plies so games differ;
 * colours alternate. Both bots use their app settings unless BOSS_FIXED=1
 * (Magnus depth 4, Pigeon depth 3, no time limit).
 *
 * Run: BOSS=magnus BOSS_OUT=/tmp/m.jsonl pnpm --filter @pigeon-chess/game-core balance:boss
 */
(process.env.BOSS === 'magnus' ? it : it.skip)('plays Magnus against Pigeon', () => {
  const games = Number(process.env.BOSS_GAMES ?? 10);
  const seed0 = Number(process.env.BOSS_SEED ?? 1);
  const out = process.env.BOSS_OUT ?? 'magnus-strength.jsonl';
  const fixed = process.env.BOSS_FIXED === '1';
  for (let g = 0; g < games; g++) {
    const seed = seed0 + g;
    const random = seededRandom(seed * 977 + 3);
    let state = chessEngine.getInitialState();
    for (let i = 0; i < 4; i++) {
      const moves = [...state.pieces.values()].filter(p => p.color === state.turn).flatMap(p => chessEngine.getLegalMoves(state, p.square).map(to => ({ from: p.square, to, playerColor: state.turn })));
      state = chessEngine.applyMove(state, moves[Math.floor(random() * moves.length)]);
    }
    const magnus = g % 2 === 0 ? 'white' : 'black';
    const started = Date.now();
    while (state.status === 'active' && state.moveHistory.length < 240) {
      const move = state.turn === magnus
        ? getMagnusBotMove(state, state.turn, fixed ? { depth: 4, timeBudgetMs: Infinity } : {})
        : getPigeonBotMove(state, state.turn, fixed ? { depth: 3, timeBudgetMs: Infinity } : {});
      if (!move) break;
      state = chessEngine.applyMove(state, move);
    }
    const winner = state.status === 'checkmate' ? (state.turn === 'white' ? 'black' : 'white') : null;
    appendFileSync(out, JSON.stringify({ seed, magnus, winner, result: winner === null ? 'draw' : winner === magnus ? 'magnus' : 'pigeon', status: state.status, plies: state.moveHistory.length, ms: Date.now() - started }) + '\n');
  }
});
