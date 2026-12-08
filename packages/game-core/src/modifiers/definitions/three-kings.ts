import type { ModifierDefinition } from '../types';
import type { Color, Square } from '../../engine/types';
import { cloneState } from '../../engine/gameLoop';
import { MODIFIER_IDS } from '../ids';
import { getModifierOwner } from '../owner';
import { rulesVersion } from '../../engine/rulesVersions';

const ID = MODIFIER_IDS.threeKings;

/**
 * Where the added Guard goes: the owner's third rank, as central as possible
 * (e3, then d3, f3, c3, g3, b3, h3, a3). If every square there is taken, no Guard.
 */
function guardSquare(occupied: (sq: Square) => boolean, color: Color): Square | null {
  const rank = color === 'white' ? '3' : '6';
  for (const file of ['e', 'd', 'f', 'c', 'g', 'b', 'h', 'a']) {
    const sq = `${file}${rank}` as Square;
    if (!occupied(sq)) return sq;
  }
  return null;
}

/**
 * MOD-E003: the owner keeps their Queen and gets one Royal Guard, a piece that
 * steps like a King, on their third rank.
 * Rules version 1 (old games only): the Queen became a Guard and a second Guard was added.
 */
export const threeKingsDef: ModifierDefinition = {
  id: ID,
  name: 'Yeah, There Are Three Of Them',
  category: 'E',
  pointCost: 3,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',

  onActivate(state) {
    const owner = getModifierOwner(state, ID);
    const colors: Color[] = owner ? [owner] : ['white', 'black'];
    const next = cloneState(state);
    for (const color of colors) {
      if (rulesVersion(state, ID) < 2) {
        const queen = Array.from(next.pieces.values()).find(p => p.color === color && p.type === 'queen');
        if (!queen) continue;
        next.pieces.set(queen.square, { ...queen, type: 'royal_guard' });
      }
      const sq = guardSquare(s => next.pieces.has(s), color);
      if (sq) {
        next.pieces.set(sq, {
          id: `${color}-royal-guard-${sq}`,
          type: 'royal_guard',
          color,
          square: sq,
          cooldowns: {},
        });
      }
    }
    return next;
  },
};
