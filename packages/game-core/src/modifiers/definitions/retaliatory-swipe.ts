import type { ModifierDefinition } from '../types';
import type { Square } from '../../engine/types';
import { boardShape, fileIndex, rankIndex, squareAt } from '../../engine/board';
import { MODIFIER_IDS } from '../ids';

const ID = MODIFIER_IDS.retaliatorySwipe;

/** MOD-C004: once every 4 turns, a pawn captures diagonally backwards. */
export const retaliatorySwipeDef: ModifierDefinition = {
  id: ID,
  name: 'Retaliatory Swipe',
  category: 'C',
  pointCost: 3,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',

  ability: {
    label: 'Swipe back',
    hint: 'This pawn captures diagonally backwards this turn. No promotion.',
    pieceTypes: ['pawn'],
    cooldown: 4,
    getTargets(state, piece) {
      // Board size from the state, so it works on the 12x8 2v1 board too.
      const back = piece.color === 'white' ? -1 : 1;
      const shape = boardShape(state);
      const f = fileIndex(piece.square);
      const r = rankIndex(piece.square) + back;
      const targets: Square[] = [];
      for (const df of [-1, 1]) {
        const sq = squareAt(shape, f + df, r);
        if (!sq) continue;
        const occupant = state.pieces.get(sq);
        if (occupant && occupant.color !== piece.color) targets.push(sq);
      }
      return targets;
    },
  },
};
