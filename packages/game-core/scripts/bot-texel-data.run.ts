import { appendFileSync } from 'node:fs';
import { it } from 'vitest';
import '../src/modifiers/index';
import { chessEngine } from '../src/engine/ChessEngine';
// Self-play uses the hand-set score (frozen copy), so the data does not depend on the table being fitted.
import { getMagnusBotMove } from './baseline/magnusClassic';
import { FEATURE_COUNT, evalFeatures } from '../src/engine/evalTable';
import { isInCheck } from '../src/engine/moveGenerator';
import { seededRandom } from '../src/engine/prng';
import { getWinner } from '../src/engine/result';
import { modifierRegistry } from '../src/modifiers/registry';
import { getDraftScope } from '../src/modifiers/scope';
import type { GameState, Move } from '../src/engine/types';

/**
 * Texel tuning data: self-play games of Magnus (hand-set score) at a fixed small depth, from
 * seeded random openings, half of them with one random owner card a side.
 * Each quiet position (not in check, not right after a capture) is written
 * with its eval terms and the game's result for White (1, 0.5, 0).
 * Offline only. Fit with scripts/bot-texel-fit.cjs.
 *
 * Run: TEXEL=1 TEXEL_GAMES=200 TEXEL_SEED=1 TEXEL_OUT=/tmp/t.jsonl \
 *   pnpm --filter @pigeon-chess/game-core exec vitest run --config vitest.bot.config.ts scripts/bot-texel-data.run.ts
 */
const env = process.env;

(env.TEXEL ? it : it.skip)('writes Texel tuning positions', () => {
  const games = Number(env.TEXEL_GAMES ?? 50);
  const seed0 = Number(env.TEXEL_SEED ?? 1);
  const depth = Number(env.TEXEL_DEPTH ?? 2);
  const out = env.TEXEL_OUT ?? 'texel.jsonl';
  const ids = [...modifierRegistry.getAll()].map(d => d.id).filter(id => getDraftScope(id) !== 'shared').sort();
  for (let g = 0; g < games; g++) {
    const seed = seed0 + g;
    const random = seededRandom(seed * 7717 + 11);
    let state: GameState = chessEngine.getInitialState();
    state.prngSeed = seed;
    state.prngState = seed;
    if (seed % 2 === 0) {
      state = chessEngine.activateDraftModifiers(state, [
        { id: ids[Math.floor(random() * ids.length)], sourceColor: 'white' },
        { id: ids[Math.floor(random() * ids.length)], sourceColor: 'black' },
      ]);
    }
    state = chessEngine.beginTurn(state);
    const opening = 6 + Math.floor(random() * 6);
    const positions: string[] = [];
    let steps = 0;
    while (state.status === 'active' && state.moveHistory.length < 200 && steps++ < 400) {
      let move: Move | null;
      if (state.moveHistory.length < opening) {
        const legal = [...state.pieces.values()].filter(p => p.color === state.turn).flatMap(p => chessEngine.getLegalMoves(state, p.square).map(to => ({ from: p.square, to, playerColor: state.turn }))).filter(m => chessEngine.validateMove(state, m).valid);
        move = legal.length ? legal[Math.floor(random() * legal.length)] : null;
      } else {
        const last = state.moveHistory.at(-1);
        if (state.moveHistory.length >= 8 && !last?.pieceCaptured && !isInCheck(state, state.turn)) {
          const { counts, phase, untuned } = evalFeatures(state);
          positions.push(JSON.stringify({ f: [...counts].filter(([, c]) => c !== 0).map(([i, c]) => [i, Math.round(c * 1000) / 1000]), p: Math.round(phase * 1000) / 1000, u: untuned }));
        }
        move = getMagnusBotMove(state, state.turn, { depth, timeBudgetMs: Infinity });
      }
      if (move) state = chessEngine.applyMove(state, move);
      else if (chessEngine.canShooGerald(state)) state = chessEngine.shooGerald(state);
      else state = chessEngine.passTurn(state);
    }
    // A game cut off at the cap has no real result: leave it out rather than call it a draw.
    if (state.status === 'active') continue;
    const winner = getWinner(state);
    const result = winner === 'white' ? 1 : winner === 'black' ? 0 : 0.5;
    if (positions.length) appendFileSync(out, positions.map(p => p.slice(0, -1) + `,"r":${result},"g":${seed},"n":${FEATURE_COUNT}}`).join('\n') + '\n');
  }
});
