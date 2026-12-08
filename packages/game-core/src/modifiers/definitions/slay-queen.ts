import type { ModifierDefinition } from '../types';
import { cloneState } from '../../engine/gameLoop';
import { MODIFIER_IDS } from '../ids';
import { activatingCovers } from '../owner';

const ID = MODIFIER_IDS.slayQueen;

/**
 * MOD-E009 Slay Queen: the owner's Queen becomes The Amazon. She keeps every
 * queen move and also jumps like a knight (see moveGenerator). Only the
 * starting Queen is an Amazon; a pawn that promotes later is a plain queen.
 * Since rules version 2 the knight jump only lands on an empty square: it never
 * captures and never gives check (engine/rulesVersions.ts).
 */
export const slayQueenDef: ModifierDefinition = {
  id: ID,
  name: 'Slay Queen',
  category: 'E',
  pointCost: 6,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',

  onActivate(state) {
    const next = cloneState(state);
    for (const piece of next.pieces.values()) {
      // 2v1: only the drafting friend's queens (activatingCovers).
      if (piece.type === 'queen' && activatingCovers(state, ID, piece)) {
        next.pieces.set(piece.square, { ...piece, isAmazon: true });
      }
    }
    return next;
  },
};
