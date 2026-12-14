import type { ModifierDefinition } from '../types';
import type {
  BerserkerChainEvent,
  GameState,
  Piece,
  Square,
} from '../../engine/types';
import { prngPickIndex } from '../../engine/prng';
import { goesTheWrongWay } from './one-way-street';
import {
  appendGameEvent,
  cloneState,
  applyMoveInternal,
  buildMove,
} from '../../engine/gameLoop';
import { getLegalMovesForPiece, isInCheck } from '../../engine/moveGenerator';
import { MODIFIER_IDS } from '../ids';
import { rulesVersion } from '../../engine/rulesVersions';
import { creditExtraCapture } from './moneyball';
import { checkableKings } from '../../engine/team';
import { activatingCovers, affectsPiece } from '../owner';
import { ownerWord, seatToMove } from '../../engine/seats';
import { isInCropCircle } from './crop-circles';

const ID = MODIFIER_IDS.berserker;

const PIECE_VALUE: Partial<Record<string, number>> = {
  queen: 900, chancellor: 800, archbishop: 650, rook: 500, elephant: 200, camel: 270, nightrider: 450, cannon: 450, grasshopper: 250, bodyguard: 300, bishop: 320, knight: 310, pawn: 100,
};

function findBerserker(state: GameState): Piece | undefined {
  for (const p of state.pieces.values()) {
    if (p.isBerserker) return p;
  }
  return undefined;
}

function assignReplacementBerserker(state: GameState, color: Piece['color'], seat?: Piece['seat']): GameState {
  // 2v1: the rage passes to a piece of the same friend, never the partner.
  const candidates = Array.from(state.pieces.values()).filter(
    piece => piece.color === color && piece.type !== 'king' && piece.type !== 'egg' && (!seat || !piece.seat || piece.seat === seat),
  );
  if (candidates.length === 0) return state;

  const next = cloneState(state);
  const [idx, nextPrng] = prngPickIndex(state.prngState, candidates.length);
  next.prngState = nextPrng;

  const successor = candidates[idx];
  const piece = next.pieces.get(successor.square);
  if (!piece) return next;

  next.pieces.set(successor.square, { ...piece, isBerserker: true });
  return appendGameEvent(next, {
    ply: state.moveHistory.length + 1,
    type: 'modifier',
    modifierId: ID,
    title: 'Berserker',
    color,
    squares: [successor.square],
    message: `${ownerWord(state, successor)} berserker title passes to ${successor.type} on ${successor.square}.`,
  });
}

function getEventCounter(value: unknown): number {
  if (
    typeof value === 'object' &&
    value !== null &&
    'counter' in value &&
    typeof (value as { counter?: unknown }).counter === 'number'
  ) {
    return (value as { counter: number }).counter;
  }
  return 0;
}

/** A King the rules protect: any King (or real King in disguise) outside 2v1; in 2v1 the bot's King or a friend's last King. */
function isProtectedKing(state: GameState, piece: Piece): boolean {
  if (piece.isRealKing) return true;
  if (piece.type !== 'king') return false;
  if (!state.seats) return true;
  return checkableKings(state, piece.color).some(king => king.id === piece.id);
}

/** Find the highest-value capture available from a given square. */
export function getBestCaptureTarget(state: GameState, from: Square): Square | null {
  const piece = state.pieces.get(from);
  if (!piece) return null;

  const moves = getLegalMovesForPiece(state, piece);
  let bestValue = -1;
  let bestTo: Square | null = null;

  for (const to of moves) {
    const target = state.pieces.get(to);
    if (!target || target.color === piece.color) continue;
    // Rules version 2: the King is sacred, so a chain never takes one, even when
    // the first capture gave check. In 2v1 a friend's spare King is an ordinary
    // piece; only the Kings the rules protect (checkableKings) are skipped.
    if (rulesVersion(state, ID) >= 2 && isProtectedKing(state, target)) continue;
    // MOD-C013: a piece guarded by Wonderbread cannot be chained.
    if (target.isShielded) continue;
    // MOD-A019: nor can a piece in a crop circle.
    if (isInCropCircle(state, to)) continue;
    // MOD-A020: nor along a one-way file against its arrow.
    if (state.activeModifiers.some(mod => mod.id === 'MOD-A020') && goesTheWrongWay(state, { from, to })) continue;
    const projected = applyMoveInternal(state, buildMove(state, from, to));
    if (isInCheck(projected, piece.color)) continue;
    // MOD-E009: the Amazon is worth more than a plain queen.
    const val = (PIECE_VALUE[target.type] ?? 0) + (target.type === 'queen' && target.isAmazon ? 300 : 0);
    if (val > bestValue) {
      bestValue = val;
      bestTo = to;
    }
  }
  return bestTo;
}

export const berserkerDef: ModifierDefinition = {
  id: ID,
  name: 'BOY.',
  category: 'E',
  pointCost: 5,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',

  onActivate(state) {
    const owner = [...state.activeModifiers]
      .reverse()
      .find(mod => mod.id === ID)?.sourceColor ?? null;

    // Designate a random non-king, non-pawn piece as the Berserker.
    const candidates = Array.from(state.pieces.values()).filter(
      p =>
        p.type !== 'king' &&
        p.type !== 'pawn' &&
        p.type !== 'egg' &&
        (owner === null || p.color === owner) &&
        // 2v1: only the drafting friend's pieces, never the partner's.
        activatingCovers(state, ID, p),
    );
    if (candidates.length === 0) return state;

    const next = cloneState(state);
    const [idx, nextPrng] = prngPickIndex(state.prngState, candidates.length);
    next.prngState = nextPrng;

    const target = candidates[idx];
    const piece = next.pieces.get(target.square);
    if (piece) {
      next.pieces.set(target.square, { ...piece, isBerserker: true });
    }
    return next;
  },

  onCapture(state, move, captured) {
    let nextState = state;

    if (captured.isBerserker) {
      nextState = assignReplacementBerserker(nextState, captured.color, captured.seat);
    }

    // After the berserker makes a capture, auto-execute one chain capture
    // if a target is available (uses applyMoveInternal to avoid recursion).
    const berserkerNow = nextState.pieces.get(move.to);
    if (!berserkerNow?.isBerserker) return nextState;

    const chainTo = getBestCaptureTarget(nextState, move.to);
    if (!chainTo) return nextState;

    const chainedTarget = nextState.pieces.get(chainTo);
    const chainMove = buildMove(nextState, move.to, chainTo);
    const next = applyMoveInternal(nextState, chainMove);
    const previousCounter = getEventCounter(next.modifierState[ID]);
    const event: BerserkerChainEvent = {
      counter: previousCounter + 1,
      from: move.to,
      to: chainTo,
      capturedType: chainedTarget?.type ?? null,
    };
    next.modifierState[ID] = event;
    // Moneyball counts the chained piece as lost (rules version 3), after the chain's own event.
    return creditExtraCapture(appendGameEvent(next, {
      ply: nextState.moveHistory.length + 1,
      type: 'modifier',
      modifierId: ID,
      title: 'Berserker',
      squares: [move.to, chainTo],
      message: chainedTarget
        ? `${ownerWord(nextState, berserkerNow)} berserker chained from ${move.to} to ${chainTo}, capturing ${chainedTarget.color} ${chainedTarget.type}.`
        : `${ownerWord(nextState, berserkerNow)} berserker chained from ${move.to} to ${chainTo}.`,
    }), chainedTarget, berserkerNow.color);
  },

  // Ensure berserker flag survives promotion (if berserker pawn promotes)
  onPromotion(state, move) {
    // 2v1 revive: a Berserker pawn spent on a revive leaves its friend without
    // one, so the rage passes to another of the promoter's pieces.
    const reviver = move.revive ? seatToMove(state) : null;
    if (reviver && reviver !== 'bot' && affectsPiece(state, ID, { color: move.playerColor, seat: reviver })
      && ![...state.pieces.values()].some(p => p.isBerserker && p.seat === reviver)) {
      return assignReplacementBerserker(state, move.playerColor, reviver);
    }
    const berserker = findBerserker(state);
    if (!berserker) return state;
    // The promoted piece is now at move.to
    const promoted = state.pieces.get(move.to);
    if (!promoted || promoted.id !== berserker.id) return state;
    const next = cloneState(state);
    next.pieces.set(move.to, { ...promoted, isBerserker: true });
    return next;
  },
};
