import { describe, expect, it } from 'vitest';
import { normalizeSkins, pieceSetFor } from '../../gameCoreLite';
import { setsFor, withPick } from './SetBuilder';

const ALL = { 'pieces:classic': '', 'pieces:tournament': '', 'pieces:pigeon': '' };

describe('Set builder', () => {
  it('keeps the base when the King comes from a single piece', () => {
    const start = normalizeSkins({ pieces: 'classic' });
    const pick = withPick(start, 'king', 'pigeon', { 'pieces:classic': '', 'piece:pigeon:king': 'x' });
    const next = normalizeSkins({ ...start, ...pick });
    expect(next.pieces).toBe('classic');
    expect(pieceSetFor(next, 'king')).toBe('pigeon');
  });

  it('changes one type and keeps how the others look', () => {
    const start = normalizeSkins({ pieces: 'classic', mix: { knight: 'pigeon' } });
    const next = normalizeSkins({ ...start, ...withPick(start, 'king', 'tournament', ALL) });
    expect(pieceSetFor(next, 'king')).toBe('tournament');
    expect(pieceSetFor(next, 'queen')).toBe('classic');
    expect(pieceSetFor(next, 'knight')).toBe('pigeon');
    const pawns = normalizeSkins({ ...next, ...withPick(next, 'pawn', 'pigeon', ALL) });
    expect(pieceSetFor(pawns, 'pawn')).toBe('pigeon');
    expect(pieceSetFor(pawns, 'rook')).toBe('classic');
  });

  it('offers sets owned whole or that piece owned alone', () => {
    expect(setsFor('knight', { 'pieces:classic': '', 'piece:pigeon:knight': 'x' })).toEqual(['classic', 'pigeon']);
    expect(setsFor('pawn', { 'pieces:classic': '', 'piece:pigeon:knight': 'x' })).toEqual(['classic']);
  });
});
