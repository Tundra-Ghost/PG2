import { appendFileSync } from 'node:fs';
import { it } from 'vitest';
import '../src/modifiers/index';
import { chessEngine } from '../src/engine/ChessEngine';
import { getPigeonBotMove } from '../src/engine/bot';
import { getMagnusBotMove, magnusStats } from '../src/engine/magnus';
import { getMagnusBotMove as getOldMagnusBotMove, oldMagnusStats } from './baseline/magnusOld';
import { seededRandom } from '../src/engine/prng';
import { modifierRegistry } from '../src/modifiers/registry';
import { getDraftScope } from '../src/modifiers/scope';
import type { GameState } from '../src/engine/types';

/**
 * Bot speed profile: nodes (positions played through the rules) per second
 * and depth reached under the app's time budget. Positions come from seeded
 * random openings, with and without random drafted cards.
 *
 * Run: BENCH=1 pnpm --filter @pigeon-chess/game-core exec vitest run --config vitest.bot.config.ts scripts/bot-bench.run.ts
 */
function positions(count: number, cards: boolean): GameState[] {
  const ids = [...modifierRegistry.getAll()].map(d => d.id).filter(id => getDraftScope(id) !== 'shared').sort();
  const out: GameState[] = [];
  for (let n = 0; n < count; n++) {
    const random = seededRandom(1000 + n * 31);
    let state = chessEngine.getInitialState();
    state.prngSeed = n + 7;
    state.prngState = n + 7;
    if (cards) {
      const picks = [0, 1, 2].map(() => ids[Math.floor(random() * ids.length)]);
      state = chessEngine.activateDraftModifiers(state, picks.map((id, i) => ({ id, sourceColor: i === 1 ? 'black' : 'white' })));
    }
    state = chessEngine.beginTurn(state);
    const plies = 6 + Math.floor(random() * 20);
    for (let i = 0; i < plies && state.status === 'active'; i++) {
      const moves = [...state.pieces.values()].filter(p => p.color === state.turn).flatMap(p => chessEngine.getLegalMoves(state, p.square).map(to => ({ from: p.square, to, playerColor: state.turn })));
      const legal = moves.filter(m => chessEngine.validateMove(state, m).valid);
      if (!legal.length) break;
      state = chessEngine.applyMove(state, legal[Math.floor(random() * legal.length)]);
    }
    if (state.status === 'active') out.push(state);
  }
  return out;
}

(process.env.BENCH ? it : it.skip)('profiles bot speed', () => {
  const out = process.env.BENCH_OUT ?? '/dev/stdout';
  const count = Number(process.env.BENCH_POSITIONS ?? 12);
  const original = chessEngine.applyMove.bind(chessEngine);
  let nodes = 0;
  chessEngine.applyMove = (s, m) => { nodes++; return original(s, m); };
  for (const cards of [false, true]) {
    for (const bot of ['pigeon', 'magnus-old', 'magnus', 'magnus-deep'] as const) {
      let total = 0;
      let ms = 0;
      let depth = 0;
      for (const state of positions(count, cards)) {
        nodes = 0;
        const t = performance.now();
        if (bot === 'pigeon') getPigeonBotMove(state, state.turn);
        else if (bot === 'magnus-old') {
          getOldMagnusBotMove(state, state.turn);
          depth += oldMagnusStats.depth;
        } else {
          // magnus: app settings; magnus-deep: no depth cap, same time.
          getMagnusBotMove(state, state.turn, bot === 'magnus-deep' ? { depth: 20 } : {});
          depth += magnusStats.depth;
        }
        ms += performance.now() - t;
        total += nodes;
      }
      appendFileSync(out, `${bot} cards=${cards}: ${count} positions, ${Math.round(ms / count)} ms/move, ${Math.round(total / count)} nodes/move, ${Math.round(total / (ms / 1000))} nodes/s${bot !== 'pigeon' ? `, depth ${(depth / count).toFixed(2)}` : ''}\n`);
    }
  }
  chessEngine.applyMove = original;
});
