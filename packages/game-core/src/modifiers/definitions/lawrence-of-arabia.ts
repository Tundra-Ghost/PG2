import type { ModifierDefinition } from '../types';
import { cloneState } from '../../engine/gameLoop';
import { MODIFIER_IDS } from '../ids';
import { activatingCovers } from '../owner';
import { remapDisguise } from './sus';

const ID = MODIFIER_IDS.lawrenceOfArabia;

/**
 * MOD-E011 Lawrence Of Arabia: the owner's starting knights become Camels,
 * (3,1) leapers (see moveGenerator). Ghost knights become Ghost Camels and a
 * Sus disguise shows a Camel, not a knight, so neither gives itself away.
 */
export const lawrenceOfArabiaDef: ModifierDefinition = {
  id: ID,
  name: 'Lawrence Of Arabia',
  category: 'E',
  pointCost: 1,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',

  onActivate(state) {
    const next = cloneState(state);
    for (const piece of next.pieces.values()) {
      // 2v1: only the drafting friend's pieces (activatingCovers).
      if (piece.type === 'knight' && activatingCovers(state, ID, piece)) {
        next.pieces.set(piece.square, { ...piece, type: 'camel' });
      }
    }
    remapDisguise(next, ID, 'knight', 'camel');
    return next;
  },
};
