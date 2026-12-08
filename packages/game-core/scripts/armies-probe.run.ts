import { it } from 'vitest';
import '../src/modifiers/index';
import { chessEngine } from '../src/engine/ChessEngine';
import { botSlipMove, getPigeonBotMove, listBotMoves, pieceValue } from '../src/engine/bot';
import { seededRandom } from '../src/engine/prng';
import { startReplayState } from '../src/replay/replay';
import { prodigyCards } from '../src/story/boss/prodigy';
import { WREN_SLIP } from '../src/story/tower1Npcs';
import type { GameState } from '../src/engine/types';
import { MODIFIER_IDS as M } from '../src/modifiers/ids';
const LOADOUTS: Record<string, string[]> = { none: [], armies: [M.crabRave, M.hopscotch, M.twinTelepathy] };

/** Replays one Wren boss game as boss-balance.run.ts does and prints every ply. PROBE_SEED, PROBE_LOADOUT, PROBE_PLIES. */
const mat = (s: GameState) => { let t = 0; for (const p of s.pieces.values()) t += (p.color === 'white' ? 1 : -1) * pieceValue(p); return t; };
it('probe', () => {
  const seed = Number(process.env.PROBE_SEED ?? 1002);
  const loadout = process.env.PROBE_LOADOUT ?? 'armies';
  const maxPly = Number(process.env.PROBE_PLIES ?? 40);
  let state = startReplayState(`boss-${seed}`, seed, LOADOUTS[loadout], prodigyCards().map(p => p.id), { white: [] });
  const board = (s: GameState) => [...s.pieces.values()].filter(p => !['pawn'].includes(p.type)).map(p => `${p.color[0]}${p.type}@${p.square}`).join(' ');
  console.log('start', board(state));
  const slipRandom = seededRandom(seed * 7919 + 17);
  let seen = state.eventHistory.length;
  while (state.status === 'active' && state.moveHistory.length < maxPly) {
    const color = state.turn;
    let move; let tag = '';
    if (color === 'white' && slipRandom() < 0.05) { const m = listBotMoves(state, color); move = m[Math.floor(slipRandom() * m.length)]; tag = 'SLIP'; }
    else { move = color === 'black' ? botSlipMove(state, color, WREN_SLIP) : null; if (move) tag = 'wslip'; move ??= getPigeonBotMove(state, color, { depth: 2, timeBudgetMs: Infinity }); }
    if (!move) { state = chessEngine.passTurn(state); continue; }
    const mover = state.pieces.get(move.from)?.type; const victim = state.pieces.get(move.to)?.type ?? '';
    state = chessEngine.applyMove(state, move);
    const ev = state.eventHistory.slice(seen).map(e => `${e.title}: ${e.message}`).join(' | '); seen = state.eventHistory.length;
    console.log(state.moveHistory.length, color, mover, `${move.from}-${move.to}`, victim ? `x${victim}` : '', tag, 'mat', mat(state), ev.slice(0, 200));
  }
  console.log('end', state.status, board(state));
});
