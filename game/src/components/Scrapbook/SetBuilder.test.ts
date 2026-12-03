import { describe, expect, it } from 'vitest';
import { normalizeSkins, pieceSetFor } from '../../gameCoreLite';
import { setsFor, withPick } from './SetBuilder';

describe('Set builder', () => {
  it('changes one type and keeps how the others look', () => {
    const start = normalizeSkins({ pieces: 'classic', mix: { knight: 'pigeon' } });
    const next = normalizeSkins({ ...start, ...withPick(start, 'king', 'tournament') });
    expect(pieceSetFor(next, 'king')).toBe('tournament');
    expect(pieceSetFor(next, 'queen')).toBe('classic');
    expect(pieceSetFor(next, 'knight')).toBe('pigeon');
    const pawns = normalizeSkins({ ...next, ...withPick(next, 'pawn', 'pigeon') });
    expect(pieceSetFor(pawns, 'pawn')).toBe('pigeon');
    expect(pieceSetFor(pawns, 'rook')).toBe('classic');
  });

  it('offers sets owned whole or that piece owned alone', () => {
    expect(setsFor('knight', { 'pieces:classic': '', 'piece:pigeon:knight': 'x' })).toEqual(['classic', 'pigeon']);
    expect(setsFor('pawn', { 'pieces:classic': '', 'piece:pigeon:knight': 'x' })).toEqual(['classic']);
  });
});
