/**
 * The real board a screen lesson step can show (L3, 2v1). Built from the 2v1
 * start with the engine, so it is a position the game could really have.
 * Kept apart from tour.ts, which must not import the engine.
 */
import { chessEngine } from '../engine/ChessEngine';
import { SEAT_TEAMS } from '../engine/seats';
import type { GameState, Seat, Square } from '../engine/types';
import { createTwoVsOneState } from '../modes/twoVsOneSetup';
import { parseAction, playAction } from './lesson';
import type { TourBoard } from './tour';

/** The step's board, or null when a move in it is not legal (the tests check none is). */
export function buildTourBoard(board: TourBoard): GameState | null {
  const rows: Record<number, string> = {};
  for (const [rank, row] of Object.entries(board.rows ?? {})) rows[Number(rank)] = row;
  let state = createTwoVsOneState(1, rows);
  state.id = 'lesson-board';
  if (board.seats) {
    const pieces = new Map(state.pieces);
    for (const [square, seat] of Object.entries(board.seats)) {
      const piece = pieces.get(square as Square);
      if (piece && piece.color === 'white') pieces.set(piece.square, { ...piece, seat });
    }
    state = { ...state, pieces };
  }
  if (board.cards?.length) {
    state = chessEngine.activateDraftModifiers(
      state,
      board.cards.map(card => ({ id: card.id, sourceColor: SEAT_TEAMS[card.seat as Seat], sourceSeat: card.seat as Seat })),
    );
  }
  if (board.out?.length) state = { ...state, seats: { ...state.seats!, out: [...board.out] } };
  state = chessEngine.beginTurn(state);
  for (const text of board.moves ?? []) {
    const action = parseAction(state, text);
    const next = action && playAction(state, action);
    if (!next) return null;
    state = next;
  }
  return state;
}
