import type { Color, GameState, PieceType, Seat } from '../engine/types';
import { MODIFIER_IDS } from './ids';
import { affectsPiece } from './owner';

/**
 * Cards that swap a whole piece type for their owner. Ghosts and Sus
 * disguises copy the swap so they never stand out as the only plain piece.
 */
const ARMY_SWAPS: ReadonlyArray<{ card: string; from: PieceType; to: PieceType }> = [
  { card: MODIFIER_IDS.elephantInTheRoom, from: 'bishop', to: 'elephant' },
  { card: MODIFIER_IDS.lawrenceOfArabia, from: 'knight', to: 'camel' },
  { card: MODIFIER_IDS.knightRider, from: 'knight', to: 'nightrider' },
];

/**
 * The type `color`'s army uses in place of `type`. In 2v1 pass the seat: a
 * friend's swap card changes that friend's army only, not the partner's.
 */
export function armyType(state: GameState, color: Color, type: PieceType, seat?: Seat): PieceType {
  for (const swap of ARMY_SWAPS) {
    if (swap.from === type && affectsPiece(state, swap.card, { color, seat })) return swap.to;
  }
  return type;
}
