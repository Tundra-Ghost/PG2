import { chessEngine } from '../engine/ChessEngine';
import { getChickBotMove, getEggBotMove } from '../engine/bot';
import type { Color, DraftModifierPick, GameState, Move } from '../engine/types';
import { aliasState, deltaSnapshots, IdSquares, snapshot, type Snapshot } from './neutral';

/** One step of a vector game: a move (or ability), a pass, or shooing Gerald. */
export type VectorAction =
  | { type: 'move'; move: Move }
  | { type: 'pass' }
  | { type: 'shoo' };

/** Applies one action the way a match does. */
export function applyVectorAction(state: GameState, action: VectorAction): GameState {
  if (action.type === 'move') return chessEngine.applyMove(state, action.move);
  if (action.type === 'shoo') return chessEngine.shooGerald(state);
  return chessEngine.passTurn(state);
}

/**
 * Applies `actions` to `start` and snapshots each ply. Snapshot 0 is the
 * start itself (no events or notation, since nothing happened yet).
 */
export function replayWithSnapshots(start: GameState, actions: VectorAction[]): { expected: Snapshot[]; final: GameState } {
  const ids = new IdSquares();
  ids.startPly(start);
  const expected: Snapshot[] = [];
  let state = start;
  actions.forEach((action, i) => {
    ids.startPly(state);
    const events = state.eventHistory.length;
    const moves = state.moveHistory.length;
    state = applyVectorAction(state, action);
    expected.push(snapshot(state, ids, i + 1, events, moves));
  });
  return { expected, final: state };
}

/** Snapshot of a state before any action (ply 0). */
export function startSnapshot(state: GameState): Snapshot {
  const ids = new IdSquares();
  ids.startPly(state);
  return snapshot(state, ids, 0, state.eventHistory.length, state.moveHistory.length);
}

export type VectorBot = 'egg' | 'chick';

export interface VectorGameSpec {
  seed: number;
  picks: DraftModifierPick[];
  bots: Record<Color, VectorBot>;
  maxPlies: number;
}

/** A new match: initial position, seed, draft picks, first turn begun. Same steps as the balance harness. */
export function startVectorGame(seed: number, picks: DraftModifierPick[]): GameState {
  let state = chessEngine.getInitialState();
  state.prngSeed = seed;
  state.prngState = seed;
  state = chessEngine.activateDraftModifiers(state, picks);
  return chessEngine.beginTurn(state);
}

function botMove(state: GameState, bot: VectorBot): Move | null {
  return bot === 'egg' ? getEggBotMove(state, state.turn) : getChickBotMove(state, state.turn);
}

/** Lets the seeded bots play a game and returns the actions they took. */
export function playVectorGame(spec: VectorGameSpec): { start: GameState; actions: VectorAction[]; final: GameState } {
  const start = startVectorGame(spec.seed, spec.picks);
  let state = start;
  const actions: VectorAction[] = [];
  while (state.status === 'active' && actions.length < spec.maxPlies) {
    const move = botMove(state, spec.bots[state.turn]);
    const action: VectorAction = move ? { type: 'move', move } : chessEngine.canShooGerald(state) ? { type: 'shoo' } : { type: 'pass' };
    state = applyVectorAction(state, action);
    actions.push(action);
  }
  return { start, actions, final: state };
}

/** The `game` vector for a spec: how to start it, what was played, and every ply's expected state. */
export function gameVector(name: string, spec: VectorGameSpec) {
  const { start, actions } = playVectorGame(spec);
  const first = startSnapshot(start);
  const { expected } = replayWithSnapshots(start, actions);
  return {
    kind: 'game' as const,
    name,
    seed: spec.seed,
    picks: spec.picks.map(p => ({ id: p.id, source_color: p.sourceColor, ...(p.sourceSeat ? { source_seat: p.sourceSeat } : {}) })),
    bots: spec.bots,
    start: first,
    start_state: aliasState(start),
    actions,
    expected: deltaSnapshots(first, expected),
  };
}
