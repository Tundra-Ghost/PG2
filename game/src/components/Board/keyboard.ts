import type { Color, Square } from '@pigeon-chess/game-core';
import { shownLook, type SquareView } from './boardView';

/**
 * Keyboard play on the board: one tab stop into the board, arrow keys move a focus
 * square, Enter or Space acts like a tap, Escape drops the choice. Directions are
 * on screen, so a flipped board (Black at the bottom) and the wider 2v1 boards
 * move the way the arrows point.
 */

export type BoardKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End' | 'PageUp' | 'PageDown';

export const BOARD_KEYS: readonly string[] = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown'];

/**
 * The square the key moves focus to. `fileOrder` is the files left to right on screen,
 * `rankOrder` the ranks top to bottom. Home and End go to the row's ends, PageUp and
 * PageDown to the column's. At an edge it stays put. Null for any other key.
 */
export function nextFocus(from: Square, key: string, fileOrder: readonly string[], rankOrder: readonly string[]): Square | null {
  if (!BOARD_KEYS.includes(key)) return null;
  const col = fileOrder.indexOf(from[0]);
  const row = rankOrder.indexOf(from.slice(1));
  if (col < 0 || row < 0) return null;
  const last = { col: fileOrder.length - 1, row: rankOrder.length - 1 };
  const clamp = (n: number, max: number) => Math.max(0, Math.min(max, n));
  const [c, r] =
    key === 'ArrowLeft' ? [col - 1, row]
    : key === 'ArrowRight' ? [col + 1, row]
    : key === 'ArrowUp' ? [col, row - 1]
    : key === 'ArrowDown' ? [col, row + 1]
    : key === 'Home' ? [0, row]
    : key === 'End' ? [last.col, row]
    : key === 'PageUp' ? [col, 0]
    : [col, last.row];
  return `${fileOrder[clamp(c, last.col)]}${rankOrder[clamp(r, last.row)]}` as Square;
}

/** A disguise keeps its side (the board shows each side's colour) and hides only the type. */
const NAMES: Record<string, string> = { mask: 'masked piece', cup: 'cup' };

/**
 * What a screen reader says for a square: the square, what is on it as this player
 * sees it (a disguise stays a disguise, a hidden piece is not there), and whether it
 * is picked or a place to move. The square's own notes follow it.
 */
export function squareLabel(view: Pick<SquareView, 'square' | 'piece' | 'masked' | 'cup' | 'isSelected' | 'isLegalTarget' | 'isInCheck'>, me?: Color): string {
  const look = shownLook(view);
  const what = !look || !view.piece ? 'empty' : `${view.piece.color} ${NAMES[look] ?? look.replace(/_/g, ' ')}`;
  const parts = [view.square, what];
  if (view.isSelected) parts.push('picked up');
  if (view.isInCheck) parts.push('in check');
  // A target on your own piece (a swap, a flip) is a target, not a capture.
  if (view.isLegalTarget) parts.push(!look ? 'you can move here' : view.piece?.color === me ? 'a target' : 'you can capture here');
  return parts.join(', ');
}

/**
 * Where focus starts when the player tabs into the board: the picked piece, else this
 * player's King, else the bottom-left square on screen.
 */
export function firstFocus(views: readonly Pick<SquareView, 'square' | 'piece' | 'isSelected'>[], me: Color | undefined, fileOrder: readonly string[], rankOrder: readonly string[]): Square {
  const picked = views.find(v => v.isSelected);
  if (picked) return picked.square;
  const king = me ? views.find(v => v.piece?.type === 'king' && v.piece.color === me) : undefined;
  if (king) return king.square;
  return `${fileOrder[0]}${rankOrder[rankOrder.length - 1]}` as Square;
}
