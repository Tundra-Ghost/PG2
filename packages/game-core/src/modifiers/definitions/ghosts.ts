import type { ModifierDefinition } from '../types';
import type { Color, GameState, Piece, PieceType, Square } from '../../engine/types';
import { appendGameEvent, cloneState } from '../../engine/gameLoop';
import { prngPickIndex } from '../../engine/prng';
import { MODIFIER_IDS } from '../ids';
import { activatingKey, keyColor } from '../owner';
import { boardShape, FILE_LETTERS, pawnStartRankIndex, squareOf } from '../../engine/board';
import { armyType } from '../army';

const ID = MODIFIER_IDS.ghosts;
export const GHOSTS_PER_SIDE = 2;
const GHOST_TYPES: PieceType[] = ['knight', 'bishop'];
/**
 * Empty squares on the owner's third rank, where a developed piece could sit.
 * In 2v1 a friend's ghosts stay in front of their own half of the board
 * (A: files a to f, B: g to l), never in front of the partner's army.
 */
function ghostSquares(state: GameState, owner: string): Square[] {
  const color = keyColor(owner);
  const shape = boardShape(state);
  const rank = pawnStartRankIndex(shape, color) + (color === 'white' ? 1 : -1);
  const half = Math.floor(shape.files / 2);
  const [from, to] = owner === 'A' ? [0, half] : owner === 'B' ? [half, shape.files] : [0, shape.files];
  const squares: Square[] = [];
  for (let f = from; f < to && f < FILE_LETTERS.length; f++) squares.push(squareOf(f, rank));
  return squares.filter(sq => !state.pieces.has(sq) && !state.tiles.get(sq)?.isVoid);
}

/**
 * MOD-D002: the owner gets 2 Ghost Pieces. They look real to the opponent
 * and move like their type, but they never capture and never give check.
 * An enemy that captures a Ghost finds nothing there.
 */
export const ghostsDef: ModifierDefinition = {
  id: ID,
  name: 'I\'m Literally Right Here',
  category: 'D',
  pointCost: 3,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',

  onActivate(state) {
    // One owner key per drafting seat (2v1) or colour; both colours with no draft source.
    const key = activatingKey(state, ID);
    const owners: string[] = key ? [key] : ['white', 'black'];
    const next = cloneState(state);
    for (const owner of owners) {
      const color: Color = keyColor(owner);
      // 2v1: the ghost belongs to the drafting seat (its HP is 0; see pieceHP).
      const seat = state.seats && (owner === 'A' || owner === 'B' || owner === 'bot') ? owner : undefined;
      const already = [...next.pieces.values()].filter(p => p.isGhost && p.color === color).length;
      for (let i = already; i < already + GHOSTS_PER_SIDE; i++) {
        const free = ghostSquares(next, owner);
        if (free.length === 0) break;
        const [sqIdx, prngA] = prngPickIndex(next.prngState, free.length);
        const [typeIdx, prngB] = prngPickIndex(prngA, GHOST_TYPES.length);
        next.prngState = prngB;
        const square = free[sqIdx];
        const ghost: Piece = { id: `ghost-${color}-${i + 1}`, type: armyType(next, color, GHOST_TYPES[typeIdx], seat), color, square, isGhost: true, cooldowns: {}, ...(seat ? { seat } : {}) };
        next.pieces.set(square, ghost);
      }
    }
    return next;
  },

  onPreMoveValidate(state, move) {
    const piece = state.pieces.get(move.from);
    if (!piece?.isGhost) return { blocked: false };
    if (move.ability) return { blocked: true, reason: 'A Ghost has no abilities.' };
    const target = state.pieces.get(move.to);
    if (target && target.color !== piece.color) return { blocked: true, reason: 'A Ghost cannot capture.' };
    return { blocked: false };
  },

  onCapture(state, move, captured) {
    if (!captured.isGhost) return state;
    return appendGameEvent(state, {
      ply: state.moveHistory.length + 1,
      type: 'modifier',
      modifierId: ID,
      title: 'I\'m Literally Right Here',
      // The Ghost's owner's card, whoever captured it.
      color: captured.color,
      squares: [move.to],
      message: `The ${captured.color} ${captured.type} on ${move.to} was a Ghost. It vanishes.`,
    });
  },
};
