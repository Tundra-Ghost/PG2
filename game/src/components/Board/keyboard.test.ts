import { describe, expect, it } from 'vitest';
import type { Piece } from '@pigeon-chess/game-core';
import { firstFocus, nextFocus, squareLabel, turnKey } from './keyboard';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'];
// White at the bottom: files left to right, ranks top to bottom are 8..1.
const white = { files: FILES, ranks: [...RANKS].reverse() };
// Black at the bottom: both flipped.
const black = { files: [...FILES].reverse(), ranks: RANKS };

const piece = (type: string, color: 'white' | 'black' = 'white') => ({ id: 'p', type, color, square: 'e4', hasMoved: false }) as unknown as Piece;

describe('nextFocus', () => {
  it('moves the way the arrow points on screen, White at the bottom', () => {
    expect(nextFocus('e4', 'ArrowUp', white.files, white.ranks)).toBe('e5');
    expect(nextFocus('e4', 'ArrowDown', white.files, white.ranks)).toBe('e3');
    expect(nextFocus('e4', 'ArrowRight', white.files, white.ranks)).toBe('f4');
    expect(nextFocus('e4', 'ArrowLeft', white.files, white.ranks)).toBe('d4');
  });

  it('on a flipped board (Black at the bottom), up on screen is down the ranks', () => {
    expect(nextFocus('e4', 'ArrowUp', black.files, black.ranks)).toBe('e3');
    expect(nextFocus('e4', 'ArrowRight', black.files, black.ranks)).toBe('d4');
  });

  it('stops at the edges and jumps with Home, End, PageUp and PageDown', () => {
    expect(nextFocus('a8', 'ArrowUp', white.files, white.ranks)).toBe('a8');
    expect(nextFocus('a8', 'ArrowLeft', white.files, white.ranks)).toBe('a8');
    expect(nextFocus('e4', 'Home', white.files, white.ranks)).toBe('a4');
    expect(nextFocus('e4', 'End', white.files, white.ranks)).toBe('h4');
    expect(nextFocus('e4', 'PageUp', white.files, white.ranks)).toBe('e8');
    expect(nextFocus('e4', 'PageDown', white.files, white.ranks)).toBe('e1');
  });

  it('works on the wider 2v1 boards', () => {
    const files = 'abcdefghijkl'.split('');
    expect(nextFocus('h4', 'ArrowRight', files, white.ranks)).toBe('i4');
    expect(nextFocus('e4', 'End', files, white.ranks)).toBe('l4');
  });

  it('ignores other keys', () => {
    expect(nextFocus('e4', 'Enter', white.files, white.ranks)).toBeNull();
    expect(nextFocus('e4', 'x', white.files, white.ranks)).toBeNull();
  });
});

describe('squareLabel', () => {
  const base = { isSelected: false, isLegalTarget: false, isInCheck: false };
  it('names the square and what this player sees on it', () => {
    expect(squareLabel({ ...base, square: 'e4', piece: piece('knight') })).toBe('e4, white knight');
    expect(squareLabel({ ...base, square: 'e5', piece: undefined })).toBe('e5, empty');
  });

  it('never gives a disguise away, but keeps whose it is (the board shows the colour)', () => {
    expect(squareLabel({ ...base, square: 'e4', piece: piece('queen', 'black'), cup: 'enemy' })).toBe('e4, black cup');
    expect(squareLabel({ ...base, square: 'e4', piece: piece('queen', 'black'), masked: true })).toBe('e4, black masked piece');
    expect(squareLabel({ ...base, square: 'd4', piece: piece('rook', 'white'), masked: true })).toBe('d4, white masked piece');
  });

  it('a target on your own piece (a swap) is a target, not a capture', () => {
    expect(squareLabel({ ...base, square: 'b1', piece: piece('knight'), isLegalTarget: true }, 'white')).toBe('b1, white knight, a target');
    expect(squareLabel({ ...base, square: 'd5', piece: piece('pawn', 'black'), isLegalTarget: true }, 'white')).toBe('d5, black pawn, you can capture here');
  });

  it('says when a piece is picked up, in check, or a square can be moved to', () => {
    expect(squareLabel({ ...base, square: 'e2', piece: piece('pawn'), isSelected: true })).toBe('e2, white pawn, picked up');
    expect(squareLabel({ ...base, square: 'e4', piece: undefined, isLegalTarget: true })).toBe('e4, empty, you can move here');
    expect(squareLabel({ ...base, square: 'd5', piece: piece('pawn', 'black'), isLegalTarget: true })).toBe('d5, black pawn, you can capture here');
    expect(squareLabel({ ...base, square: 'e1', piece: piece('king'), isInCheck: true })).toBe('e1, white king, in check');
  });
});

describe('firstFocus', () => {
  const views = [
    { square: 'e1', piece: piece('king'), isSelected: false },
    { square: 'e8', piece: piece('king', 'black'), isSelected: false },
    { square: 'g1', piece: piece('knight'), isSelected: false },
  ] as const;
  it('starts on the picked piece, else my King, else bottom-left', () => {
    expect(firstFocus([...views.slice(0, 2), { ...views[2], isSelected: true }], 'white', white.files, white.ranks)).toBe('g1');
    expect(firstFocus([...views], 'black', black.files, black.ranks)).toBe('e8');
    expect(firstFocus([], undefined, white.files, white.ranks)).toBe('a1');
    expect(firstFocus([], undefined, black.files, black.ranks)).toBe('h8');
  });
});

describe('turnKey (3D board turned)', () => {
  it('is the key itself when the board is not turned', () => {
    for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown', 'Enter']) expect(turnKey(k, 0)).toBe(k);
    expect(turnKey('ArrowUp', 30)).toBe('ArrowUp');
  });

  it('half a turn: every direction swaps', () => {
    expect(turnKey('ArrowUp', 180)).toBe('ArrowDown');
    expect(turnKey('ArrowLeft', 180)).toBe('ArrowRight');
    expect(turnKey('Home', 180)).toBe('End');
    expect(turnKey('PageUp', -180)).toBe('PageDown');
  });

  it('a quarter turn: up on screen is a file step on the board, and the turn adds up', () => {
    expect(turnKey('ArrowUp', 90)).toBe('ArrowLeft');
    expect(turnKey('ArrowRight', 90)).toBe('ArrowUp');
    expect(turnKey('ArrowUp', -90)).toBe('ArrowRight');
    // Two quarter turns are a half turn.
    expect(turnKey(turnKey('ArrowUp', 90), 90)).toBe(turnKey('ArrowUp', 180));
    expect(turnKey('ArrowUp', 260)).toBe(turnKey('ArrowUp', 270));
  });
});
