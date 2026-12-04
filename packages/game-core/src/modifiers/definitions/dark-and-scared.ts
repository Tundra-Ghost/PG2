import type { ModifierDefinition } from '../types';
import type { Color, GameState, Square } from '../../engine/types';
import { MODIFIER_IDS } from '../ids';
import { affectsPiece } from '../owner';
import { boardShape, FILE_LETTERS } from '../../engine/board';
import { hasRelic, MATCH_RELICS } from '../../engine/relics';

const ID = MODIFIER_IDS.darkAndScared;
/** How far each piece lights the board around it. */
export const DARK_VIEW_RANGE = 2;

/**
 * The dark view: squares within 2 of `color`'s own pieces (3 with Cat Mode or Opera Glasses),
 * plus every Pigeon. Shared with Night Shift (MOD-D010).
 */
export function darkView(state: GameState, color: Color): Square[] {
  const shape = boardShape(state);
  const glasses = hasRelic(state, color, MATCH_RELICS.operaGlasses);
  const visible = new Set<Square>();
  for (const piece of state.pieces.values()) {
    if (piece.type === 'pigeon') visible.add(piece.square);
    if (piece.color !== color) continue;
    // MOD-D006 Cat Mode, or the Opera Glasses relic (Tower 4): one square further. They do not stack.
    // In 2v1 a friend's Cat Mode lights only that friend's own pieces' range; the team shares what they see.
    const range = DARK_VIEW_RANGE + (glasses || affectsPiece(state, MODIFIER_IDS.catMode, piece) ? 1 : 0);
    const f0 = FILE_LETTERS.indexOf(piece.square[0]);
    const r0 = Number(piece.square[1]);
    for (let f = f0 - range; f <= f0 + range; f++) {
      for (let r = r0 - range; r <= r0 + range; r++) {
        if (f >= 0 && f < shape.files && r >= 1 && r <= shape.ranks) visible.add(`${FILE_LETTERS[f]}${r}` as Square);
      }
    }
  }
  return [...visible];
}

/**
 * MOD-D001: each side sees only within 2 squares of its own pieces.
 * Pigeons are always visible.
 */
export const darkAndScaredDef: ModifierDefinition = {
  id: ID,
  name: 'It\'s Dark And I\'m Scared',
  category: 'D',
  pointCost: 4,
  curseRating: 1,
  activeFor: 'both',
  draftScope: 'shared',

  getVisibleSquares(state, color) {
    return darkView(state, color);
  },
};
