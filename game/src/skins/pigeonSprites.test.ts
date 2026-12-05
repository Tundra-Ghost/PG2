import { describe, expect, it } from 'vitest';
import { PIECE_SETS } from './packs';
import { HOME_FACING, PIGEON_SPRITE_TYPES, bottomOf, facingFor, hasFacing, hasPigeonSprite, pickLoop, pigeonSheet, pigeonStill, sideOf, sidedState, spriteFrameAt, type SpriteAnim } from './pigeonSprites';

describe('Pigeon Set sprites', () => {
  it('is a free sprite set', () => {
    expect(PIECE_SETS.pigeon_pixel.sprites).toBe(true);
    expect(PIECE_SETS.pigeon_pixel.name).toBe('Pigeon Set');
  });

  it('has a sheet and a still for every Pigeon Set piece on both sides', () => {
    for (const type of PIGEON_SPRITE_TYPES) {
      for (const color of ['white', 'black'] as const) {
        const sheet = pigeonSheet(type, color);
        expect(sheet, `${type} ${color}`).not.toBeNull();
        expect(pigeonStill(type, color)).toBeTruthy();
        // White faces the viewer, Black faces away.
        expect(sheet!.meta.direction).toBe(color === 'white' ? 'south' : 'north');
      }
    }
    for (const type of ['chancellor', 'royal_guard', 'pigeon']) expect(hasPigeonSprite(type)).toBe(true);
    expect(hasPigeonSprite('archbishop')).toBe(false);
    expect(pigeonStill('archbishop', 'white')).toBeNull();
  });

  it('follows the sheet spec: 128 px frames, one row per state, check for kings only', () => {
    const rows = { idle: 0, selected: 1, move: 2, capture: 3, hit: 4, blocked: 5, check: 6, 'move-e': 7, 'move-w': 8, 'capture-e': 9, 'capture-w': 10 } as const;
    for (const type of PIGEON_SPRITE_TYPES) {
      for (const color of ['white', 'black'] as const) {
        const { meta } = pigeonSheet(type, color)!;
        expect(meta.frameSize).toBe(128);
        expect(Boolean(meta.states.check)).toBe(type === 'king');
        for (const [state, row] of Object.entries(meta.states)) {
          expect(row.row).toBe(rows[state as keyof typeof rows]);
          expect(row.frames.length).toBeGreaterThanOrEqual(state === 'selected' ? 2 : 4);
          expect(row.frames.length).toBeLessThanOrEqual(8);
          for (const f of row.frames) {
            expect(f).toMatchObject({ y: row.row * 128, w: 128, h: 128 });
            expect(f.x + f.w).toBeLessThanOrEqual(2048);
          }
        }
        expect(meta.states.idle!.loop).toBe(true);
        expect(meta.states.move!.loop).toBe(false);
        // Second pass: every piece has the blocked loop and the sideways move and capture.
        expect(meta.states.blocked?.loop, `${type} ${color} blocked`).toBe(true);
        for (const s of ['move-e', 'move-w', 'capture-e', 'capture-w'] as const) {
          expect(meta.states[s]?.loop, `${type} ${color} ${s}`).toBe(false);
        }
      }
    }
  });
});

describe('Pigeon Set frame choice', () => {
  const king = pigeonSheet('king', 'white')!.meta;
  const pawn = pigeonSheet('pawn', 'black')!.meta;
  const anim = (over: Partial<SpriteAnim> = {}): SpriteAnim => ({ base: 'idle', once: null, start: 0, offset: 0, ...over });

  it('shows only the still pose with Reduce Motion or when frozen, whatever is playing', () => {
    for (const a of [anim(), anim({ base: 'check' }), anim({ once: 'capture' })]) {
      for (const now of [0, 130, 777, 5000]) expect(spriteFrameAt(king, a, now, true)).toBe('idle:0');
    }
  });

  it('loops idle at its own rate, from the piece start step', () => {
    const fps = king.states.idle!.fps;
    expect(spriteFrameAt(king, anim(), 0, false)).toBe('idle:0');
    expect(spriteFrameAt(king, anim(), 1000 / fps + 1, false)).toBe('idle:1');
    expect(spriteFrameAt(king, anim(), (4 * 1000) / fps + 1, false)).toBe('idle:0');
    expect(spriteFrameAt(king, anim({ offset: 0.5 }), 0, false)).toBe('idle:2');
  });

  it('plays a one-shot once, then goes back to the loop', () => {
    const a = anim({ base: 'selected', once: 'move' });
    const move = king.states.move!;
    expect(spriteFrameAt(king, a, 0, false)).toBe('move:0');
    const last = ((move.frames.length - 1) * 1000) / move.fps + 1;
    expect(spriteFrameAt(king, a, last, false)).toBe(`move:${move.frames.length - 1}`);
    const after = (move.frames.length * 1000) / move.fps + 1;
    expect(spriteFrameAt(king, a, after, false)).toBe('selected:0');
    expect(a.once).toBeNull();
    expect(a.start).toBe(after);
  });

  it('panics in check only where the sheet has a check row', () => {
    expect(spriteFrameAt(king, anim({ base: 'check' }), 0, false)).toBe('check:0');
    expect(spriteFrameAt(pawn, anim({ base: 'check' }), 0, false)).toBe('idle:0');
  });
});

describe('Pigeon Set sideways moves', () => {
  const rook = pigeonSheet('rook', 'white')!.meta;

  it('turns east or west only when a move is more sideways than up or down', () => {
    expect(sideOf(160, 0)).toBe('e');
    expect(sideOf(-160, 0)).toBe('w');
    expect(sideOf(160, -80)).toBe('e'); // a knight's long leg sideways
    expect(sideOf(80, -160)).toBeNull(); // a knight's long leg up
    expect(sideOf(80, 80)).toBeNull(); // a true diagonal
    expect(sideOf(0, 240)).toBeNull();
    expect(sideOf(0, 0)).toBeNull();
  });

  it('plays the sideways row for move and capture only, when the sheet has it', () => {
    expect(sidedState(rook, 'move', 'e')).toBe('move-e');
    expect(sidedState(rook, 'capture', 'w')).toBe('capture-w');
    expect(sidedState(rook, 'move', null)).toBe('move');
    expect(sidedState(rook, 'hit', 'e')).toBe('hit');
    const bare = { ...rook, states: { idle: rook.states.idle, move: rook.states.move } };
    expect(sidedState(bare, 'move', 'e')).toBe('move');
  });

  it('shows frame 0 of the still pose for a sideways move with Reduce Motion', () => {
    const a: SpriteAnim = { base: 'idle', once: 'move-e', start: 0, offset: 0 };
    expect(spriteFrameAt(rook, a, 40, true)).toBe('idle:0');
  });
});

describe('Pigeon Set loop choice', () => {
  const view = (over: Partial<{ isInCheck: boolean; isSelected: boolean; isStuck: boolean }> = {}) => ({ isInCheck: false, isSelected: false, ...over });

  it('breathes when nothing is happening', () => {
    expect(pickLoop(view(), 'rook')).toBe('idle');
  });

  it('stands proud when picked, and shuffles when picked with nowhere to go', () => {
    expect(pickLoop(view({ isSelected: true }), 'rook')).toBe('selected');
    expect(pickLoop(view({ isSelected: true, isStuck: true }), 'rook')).toBe('blocked');
  });

  it('a King in check panics, even when picked or stuck', () => {
    expect(pickLoop(view({ isInCheck: true, isSelected: true, isStuck: true }), 'king')).toBe('check');
  });

  it('a stuck flag on a piece that is not picked changes nothing', () => {
    expect(pickLoop(view({ isStuck: true }), 'pawn')).toBe('idle');
  });
});

describe('Pigeon Set facing', () => {
  it('turns the armies to face each other, by screen side and not by colour', () => {
    expect(facingFor('white', 'white')).toBe('n');
    expect(facingFor('black', 'white')).toBe('s');
    expect(facingFor('black', 'black')).toBe('n');
    expect(facingFor('white', 'black')).toBe('s');
  });

  it('finds the side at the bottom from the squares in screen order', () => {
    const board = (files: string, ranks: number, white: boolean) => {
      const rows = Array.from({ length: ranks }, (_, i) => (white ? ranks - i : i + 1));
      return rows.flatMap(rank => [...(white ? files : [...files].reverse().join(''))].map(file => `${file}${rank}`));
    };
    expect(bottomOf(board('abcdefgh', 8, true))).toBe('white');
    expect(bottomOf(board('abcdefgh', 8, false))).toBe('black');
    // Ten ranks (a10) and odd shapes.
    expect(bottomOf(board('abcdefghij', 10, true))).toBe('white');
    expect(bottomOf(board('abcdefghij', 10, false))).toBe('black');
    expect(bottomOf(board('abcdef', 5, false))).toBe('black');
    expect(bottomOf([])).toBe('white');
  });

  it('has no sheet for a type outside the set, in any facing', () => {
    expect(hasFacing('archbishop', 'white', 'n')).toBe(false);
    expect(pigeonSheet('archbishop', 'white', 'n')).toBeNull();
  });

  it('falls back to the home sheet when a facing was never drawn', () => {
    for (const type of PIGEON_SPRITE_TYPES) {
      for (const color of ['white', 'black'] as const) {
        const home = pigeonSheet(type, color)!;
        expect(home.meta.direction).toBe(HOME_FACING[color] === 's' ? 'south' : 'north');
        for (const facing of ['n', 's'] as const) {
          const sheet = pigeonSheet(type, color, facing)!;
          expect(sheet).toBeTruthy();
          expect(sheet.meta.direction[0]).toBe(hasFacing(type, color, facing) ? facing : HOME_FACING[color]);
        }
      }
    }
  });

  it('has both facings for every piece, each with the same rows as its home sheet', () => {
    for (const type of PIGEON_SPRITE_TYPES) {
      for (const color of ['white', 'black'] as const) {
        const home = Object.keys(pigeonSheet(type, color)!.meta.states).sort();
        for (const facing of ['n', 's'] as const) {
          expect(hasFacing(type, color, facing), `${type} ${color} ${facing}`).toBe(true);
          expect(Object.keys(pigeonSheet(type, color, facing)!.meta.states).sort()).toEqual(home);
        }
      }
    }
  });
});
