import { describe, expect, it } from 'vitest';
import { placeholderPiece } from './placeholderPieces';
import { DEFAULT_BOARD_SKINS } from '../../skins/packs';
import type { SquareView } from './boardView';

const view = (extra: Partial<SquareView>): SquareView => ({ square: 'e1', ...extra }) as SquareView;
const king = { id: 'k1', type: 'king', color: 'white' } as SquareView['piece'];

describe('board placeholder pieces', () => {
  it('draws the piece the board will draw, as an image', () => {
    const p = placeholderPiece(view({ piece: king }), DEFAULT_BOARD_SKINS);
    expect(p?.src).toMatch(/^(data:image\/svg\+xml|\/|blob:|http)/);
    expect(p?.alpha).toBe(1);
  });

  it('draws nothing on an empty or fogged square', () => {
    expect(placeholderPiece(view({}), DEFAULT_BOARD_SKINS)).toBeNull();
  });

  it('never gives away a cup or a mask', () => {
    const plain = placeholderPiece(view({ piece: king }), DEFAULT_BOARD_SKINS)?.src;
    const cup = placeholderPiece(view({ piece: king, cup: 'enemy' }), DEFAULT_BOARD_SKINS)?.src;
    const mask = placeholderPiece(view({ piece: king, masked: true }), DEFAULT_BOARD_SKINS)?.src;
    expect(cup).not.toBe(plain);
    expect(mask).not.toBe(plain);
  });

  it('fades a Ghost as the board does', () => {
    expect(placeholderPiece(view({ piece: king, ghost: true }), DEFAULT_BOARD_SKINS)?.alpha).toBe(0.55);
  });
});
