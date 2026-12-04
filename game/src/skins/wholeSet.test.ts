import { describe, expect, it } from 'vitest';
import { normalizeSkins, pieceSetFor, MIX_PIECE_TYPES } from '../gameCoreLite';
import { replacedSingles, setStatus, wholeSetChoice, wholeSetIds, wholeSetNote, wholeSetOf } from './wholeSet';

const owned = new Set(['pieces:classic', 'pieces:ascii', 'pieces:ink_murmuration', 'piece:geralds_crown:king', 'piece:pigeon:knight']);
const has = (id: string) => owned.has(id);

describe('Whole set', () => {
  it('lists only sets owned whole, never single-piece sets', () => {
    expect(wholeSetIds(has)).toEqual(['classic', 'ink_murmuration', 'ascii']);
  });

  it('sets all six types to one set in one step', () => {
    const start = normalizeSkins({ pieces: 'classic', mix: { king: 'geralds_crown', knight: 'pigeon', rook: 'ascii' } });
    const next = normalizeSkins({ ...start, ...wholeSetChoice('ink_murmuration') });
    for (const type of MIX_PIECE_TYPES) expect(pieceSetFor(next, type)).toBe('ink_murmuration');
    expect(next.mix).toBeUndefined();
    expect(wholeSetOf(next)).toBe('ink_murmuration');
  });

  it('tells whole from mixed', () => {
    expect(wholeSetOf(normalizeSkins({ pieces: 'classic' }))).toBe('classic');
    expect(wholeSetOf(normalizeSkins({ pieces: 'classic', mix: { king: 'geralds_crown' } }))).toBeNull();
    expect(setStatus(normalizeSkins({ pieces: 'classic', mix: { king: 'geralds_crown' } }))).toBe('Your pieces use different sets.');
  });

  it('notes single-piece picks it replaces, like the Crown King', () => {
    const start = normalizeSkins({ pieces: 'classic', mix: { king: 'geralds_crown', knight: 'pigeon', rook: 'ascii' } });
    expect(replacedSingles(start, 'ascii', has)).toEqual(["Gerald's Crown King", 'Full Pigeon Set Knights']);
    expect(wholeSetNote(start, 'ascii', has)).toContain("replaced your Gerald's Crown King and Full Pigeon Set Knights. Pick them again on the Skins page");
    const crown = normalizeSkins({ pieces: 'classic', mix: { king: 'geralds_crown' } });
    expect(wholeSetNote(crown, 'ascii', has, true)).toContain('Pick it again below to bring it back.');
    expect(wholeSetNote(normalizeSkins({ pieces: 'classic', mix: { rook: 'ascii' } }), 'classic', has)).toBeNull();
  });

  it('single-piece picks still work after a whole set', () => {
    const whole = normalizeSkins({ ...normalizeSkins({}), ...wholeSetChoice('ascii') });
    const crowned = normalizeSkins({ ...whole, mix: { king: 'geralds_crown' } });
    expect(pieceSetFor(crowned, 'king')).toBe('geralds_crown');
    expect(pieceSetFor(crowned, 'pawn')).toBe('ascii');
  });
});
