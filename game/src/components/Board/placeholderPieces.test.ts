import { describe, expect, it } from 'vitest';
import { placeholderPiece } from './placeholderPieces';
import { DEFAULT_BOARD_SKINS } from '../../skins/packs';
import type { SquareView } from './boardView';

const view = (extra: Partial<SquareView>): SquareView => ({ square: 'e1', ...extra }) as SquareView;
const king = { id: 'k1', type: 'king', color: 'white' } as SquareView['piece'];

describe('board placeholder pieces', () => {
  it('draws the piece the board will draw, as an image', () => {
    const p = placeholderPiece(view({ piece: king }), DEFAULT_BOARD_SKINS);
    expect(p && 'src' in p ? p.src : '').toMatch(/^(data:image\/svg\+xml|\/|blob:|http)/);
    expect(p?.alpha).toBe(1);
  });

  it('draws nothing on an empty or fogged square (the view has no piece there)', () => {
    expect(placeholderPiece(view({}), DEFAULT_BOARD_SKINS)).toBeNull();
    expect(placeholderPiece(view({ piece: undefined, isHidden: true } as Partial<SquareView>), DEFAULT_BOARD_SKINS)).toBeNull();
  });

  it('never gives away a cup or a mask', () => {
    const src = (v: SquareView) => { const p = placeholderPiece(v, DEFAULT_BOARD_SKINS); return p && 'src' in p ? p.src : null; };
    const plain = src(view({ piece: king }));
    const cup = src(view({ piece: king, cup: 'enemy' }));
    const mask = src(view({ piece: king, masked: true }));
    expect(cup).toBeTruthy();
    expect(mask).toBeTruthy();
    expect(cup).not.toBe(plain);
    expect(mask).not.toBe(plain);
  });

  it('fades a Ghost as the board does', () => {
    expect(placeholderPiece(view({ piece: king, ghost: true }), DEFAULT_BOARD_SKINS)?.alpha).toBe(0.55);
  });

  it('shows a Pigeon Set piece as its sheet, facing the way the board faces it', () => {
    const pigeons = { ...DEFAULT_BOARD_SKINS, white: { ...DEFAULT_BOARD_SKINS.white, pieces: 'pigeon_pixel' } } as typeof DEFAULT_BOARD_SKINS;
    const atBottom = placeholderPiece(view({ piece: king }), pigeons, 'white');
    const atTop = placeholderPiece(view({ piece: king }), pigeons, 'black');
    expect(atBottom && 'sprite' in atBottom ? atBottom.sprite.url : null).toBeTruthy();
    expect(atBottom && 'sprite' in atBottom ? atBottom.sprite.url : 1).not.toBe(atTop && 'sprite' in atTop ? atTop.sprite.url : 2);
    // The first idle frame, as the board shows it.
    expect(atBottom && 'sprite' in atBottom ? atBottom.sprite.frame : null).toMatchObject({ x: 0, y: 0 });
  });
});
