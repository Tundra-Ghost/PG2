import { describe, expect, it } from 'vitest';
import { chessEngine, MODIFIER_IDS, type Piece } from '@pigeon-chess/game-core';
import { buildSquareViews, movesWithHop, shownLook } from './boardView';

const pigeon = { id: 'p1', type: 'pigeon', color: 'black' } as unknown as Piece;
const pawn = { id: 'p2', type: 'pawn', color: 'black' } as unknown as Piece;

describe('the Pigeon hop follows what the viewer sees', () => {
  it('a Pigeon the viewer can see hops', () => {
    expect(shownLook({ piece: pigeon })).toBe('pigeon');
    expect(movesWithHop({ piece: pigeon })).toBe(true);
  });

  it('an enemy Shell Game cup that is really a Pigeon slides', () => {
    expect(shownLook({ piece: pigeon, cup: 'enemy' })).toBe('cup');
    expect(movesWithHop({ piece: pigeon, cup: 'enemy' })).toBe(false);
  });

  it('a masked Pigeon slides', () => {
    expect(shownLook({ piece: pigeon, masked: true })).toBe('mask');
    expect(movesWithHop({ piece: pigeon, masked: true })).toBe(false);
  });

  it('your own cup is still a Pigeon to you, so it hops', () => {
    expect(movesWithHop({ piece: pigeon, cup: 'own' })).toBe(true);
  });

  it('once the cover is gone, it hops again', () => {
    expect(movesWithHop({ piece: pigeon, cup: undefined, masked: false })).toBe(true);
  });

  it('other pieces and empty squares never hop', () => {
    expect(movesWithHop({ piece: pawn })).toBe(false);
    expect(movesWithHop({ piece: undefined })).toBe(false);
    expect(shownLook({ piece: undefined })).toBeNull();
  });
});

describe('the real board views', () => {
  const base = { selected: null, legalMoves: [], showLegalMoves: true, checkSquare: null, bursts: new Map(), orientation: 'white' as const };

  function withBlackPigeon(masquerade: boolean) {
    const state = chessEngine.getInitialState();
    const knight = state.pieces.get('b8')!;
    state.pieces.delete('b8');
    state.pieces.set('d5', { ...knight, type: 'pigeon', square: 'd5' } as Piece);
    if (masquerade) state.activeModifiers = [{ id: MODIFIER_IDS.masquerade, name: 'Masquerade', activeFor: 'both' as const }] as never;
    return state;
  }

  const hopAt = (state: ReturnType<typeof withBlackPigeon>, viewer: 'white' | 'black' | null) =>
    movesWithHop(buildSquareViews({ ...base, state, viewer: viewer ?? undefined }).find(v => v.square === 'd5')!);

  it('a masked Pigeon slides for the other side and with no viewer', () => {
    const state = withBlackPigeon(true);
    expect(hopAt(state, 'white')).toBe(false);
    expect(hopAt(state, null)).toBe(false);
  });

  it('an uncovered Pigeon hops', () => {
    const state = withBlackPigeon(false);
    expect(hopAt(state, 'white')).toBe(true);
    expect(hopAt(state, null)).toBe(true);
  });
});
