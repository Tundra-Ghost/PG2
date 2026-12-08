import type { ModifierDefinition } from '../types';
import { slidingMoves } from '../../engine/moveGenerator';
import { rulesVersion } from '../../engine/rulesVersions';
import { MODIFIER_IDS } from '../ids';

const ID = MODIFIER_IDS.didIDoThat;

/**
 * MOD-C003: once every 6 turns, a knight moves like a rook, onto an empty
 * square only (rules version 2). Rules version 1 (before 8 Dec 2026) let the
 * rook move capture; it is kept so old games still replay.
 */
export const didIDoThatDef: ModifierDefinition = {
  id: ID,
  name: 'Did I Do That?',
  category: 'C',
  pointCost: 3,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',

  ability: {
    label: 'Oops: rook move',
    hint: 'This piece moves like a rook this turn, onto an empty square. It cannot capture.',
    pieceTypes: ['knight', 'pigeon', 'camel', 'nightrider'],
    cooldown: 6,
    getTargets(state, piece) {
      const squares = slidingMoves(state, piece, [[1, 0], [-1, 0], [0, 1], [0, -1]]);
      if (rulesVersion(state, ID) < 2) return squares;
      return squares.filter(sq => !state.pieces.has(sq));
    },
  },
};
