import type { ModifierDefinition } from '../types';
import type { GameState, Piece, Square } from '../../engine/types';
import { boardMoves, pieceAttackSquares } from '../../engine/moveGenerator';
import { prngPickIndex } from '../../engine/prng';
import { appendGameEvent, buildMove, getShooBlocker, getValidPromotionTypes, passTurn } from '../../engine/gameLoop';
import { chessEngine } from '../../engine/ChessEngine';
import { rulesVersion } from '../../engine/rulesVersions';
import { isTwoVsOne } from '../../engine/seats';
import { MODIFIER_IDS } from '../ids';

const ID = MODIFIER_IDS.recalculating;
const FILES = 'abcdefgh';
/** Fake dots appear within this many squares of the selected piece. */
const FAKE_RANGE = 3;

/**
 * The squares the piece's own move shape reaches with the rest of the board empty: no blockers,
 * pins or check, and a pawn's diagonal counts. A fake dot sits only on one of these, so it looks
 * like a move the piece could make (manager ruling, 2026-12-14).
 */
function moveShape(state: GameState, piece: Piece): Set<Square> {
  const alone: GameState = { ...state, pieces: new Map([[piece.square, piece]]) };
  const solid = piece.isGhost ? { ...piece, isGhost: false } : piece;
  return new Set([...boardMoves(alone, solid), ...pieceAttackSquares(alone, solid)]);
}

/**
 * MOD-D007: 1 or 2 fake move dots for the selected piece, on squares its move shape reaches
 * (moveShape) within FAKE_RANGE. They are picked from the position and the square, so they stay
 * put while the piece is selected and change after every move. Real moves are never hidden. A
 * piece whose shape has no free square (a knight with every jump real) shows none.
 */
export function getFakeMoveHints(state: GameState, from: Square, real: readonly Square[]): Square[] {
  if (!state.activeModifiers.some(mod => mod.id === ID)) return [];
  const piece = state.pieces.get(from);
  if (!piece) return [];
  const f0 = FILES.indexOf(from[0]);
  const r0 = Number(from[1]);
  const shape = moveShape(state, piece);
  const candidates: Square[] = [];
  for (let f = 0; f < 8; f++) for (let r = 1; r <= 8; r++) {
    if (Math.max(Math.abs(f - f0), Math.abs(r - r0)) > FAKE_RANGE) continue;
    const sq = `${FILES[f]}${r}` as Square;
    if (sq === from || !shape.has(sq) || real.includes(sq) || state.tiles.get(sq)?.isVoid) continue;
    if (state.pieces.get(sq)?.color === piece.color) continue;
    candidates.push(sq);
  }
  let seed = (state.prngState ^ (state.moveHistory.length * 7919) ^ (f0 * 131 + r0 * 17)) >>> 0;
  const [roll, afterRoll] = prngPickIndex(seed, 2);
  seed = afterRoll;
  const fakes: Square[] = [];
  for (let i = 0; i <= roll && candidates.length > 0; i++) {
    const [idx, next] = prngPickIndex(seed, candidates.length);
    seed = next;
    fakes.push(candidates.splice(idx, 1)[0]);
  }
  return fakes;
}

/**
 * The squares a player is shown as real moves for the piece on `from`: the board's dots before
 * fake ones join them. Shared by the board and the server, so both work out the same fake dots.
 */
export function displayLegalMoves(state: GameState, from: Square): Square[] {
  return chessEngine.getLegalMoves(state, from).filter(to =>
    chessEngine.isPromotionMove(state, from, to)
      ? getValidPromotionTypes(state, from, to).length > 0
      : chessEngine.validateMove(state, buildMove(state, from, to)).valid,
  );
}

/** The fake dots shown for the piece on `from`, in this view of the game. */
export function fakeMoveHintsFor(state: GameState, from: Square): Square[] {
  return getFakeMoveHints(state, from, displayLegalMoves(state, from));
}

/**
 * Rules version 2 (owner request, 2026-12-14): picking a fake dot costs the turn. Version 1 (older
 * replays, saves and Story proofs) lets the player choose again, as before. 2v1 also chooses
 * again for now: its team rooms have no fake-dot action yet.
 */
export function recalculatingCostsTurn(state: GameState): boolean {
  return state.activeModifiers.some(mod => mod.id === ID) && rulesVersion(state, ID) >= 2 && !isTwoVsOne(state);
}

/**
 * True when the side to move may spend its turn on a fake dot from its piece on `from` to `to`:
 * the rules cost a turn, `to` is a square a fake dot can sit on (within range, not a void, not an
 * own piece), and a pass is allowed now. A pass is not allowed while getShooBlocker says no (in
 * check, a touched piece, Spoiler Alert, a move demand): the player chooses again, like Lunch Break.
 * It does not ask for the move shape either: that is checked only where dots are drawn, so picks
 * recorded before fakes followed the shape still replay.
 * It does not ask whether `to` is a real move: the board asks that in the player's own view (the
 * server checks the dots that seat was shown), and a replay applies the pick as recorded.
 */
export function canPassOnFakeDot(state: GameState, from: Square, to: Square): boolean {
  if (state.status !== 'active' || !recalculatingCostsTurn(state)) return false;
  const piece = state.pieces.get(from);
  if (!piece || piece.color !== state.turn || from === to) return false;
  const reach = Math.max(Math.abs(FILES.indexOf(to[0]) - FILES.indexOf(from[0])), Math.abs(Number(to[1]) - Number(from[1])));
  if (reach > FAKE_RANGE || state.tiles.get(to)?.isVoid || state.pieces.get(to)?.color === piece.color) return false;
  return !getShooBlocker(state);
}

/** canPassOnFakeDot, and `to` is not one of the piece's real moves in this view. */
export function canPickFakeHint(state: GameState, from: Square, to: Square): boolean {
  return canPassOnFakeDot(state, from, to) && !displayLegalMoves(state, from).includes(to);
}

/** A fake dot picked: "RECALCULATING…", and the turn passes. Unchanged unless canPassOnFakeDot. The caller checks it was a fake dot. */
export function pickFakeHint(state: GameState, from: Square, to: Square): GameState {
  if (!canPassOnFakeDot(state, from, to)) return state;
  const side = state.turn === 'white' ? 'White' : 'Black';
  const noted = appendGameEvent(state, {
    color: state.turn,
    ply: state.moveHistory.length + 1,
    type: 'modifier',
    modifierId: ID,
    title: 'Recalculating…',
    message: `RECALCULATING… ${side} followed a fake route. Turn lost.`,
    squares: [from],
  });
  return passTurn(noted);
}

export const recalculatingDef: ModifierDefinition = {
  id: ID,
  name: 'Recalculating…',
  category: 'D',
  pointCost: 3,
  curseRating: 1,
  activeFor: 'both',
  draftScope: 'shared',
};
