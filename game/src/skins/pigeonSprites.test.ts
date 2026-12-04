import { describe, expect, it } from 'vitest';
import { PIECE_SETS } from './packs';
import { PIGEON_SPRITE_TYPES, hasPigeonSprite, pigeonSheet, pigeonStill, spriteFrameAt, type SpriteAnim } from './pigeonSprites';

describe('Pigeon Set sprites', () => {
  it('is a free sprite set', () => {
    expect(PIECE_SETS.pigeon_pixel.sprites).toBe(true);
    expect(PIECE_SETS.pigeon_pixel.name).toBe('Pigeon Set');
  });

  it('has a sheet and a still for all six pieces on both sides', () => {
    for (const type of PIGEON_SPRITE_TYPES) {
      for (const color of ['white', 'black'] as const) {
        const sheet = pigeonSheet(type, color);
        expect(sheet, `${type} ${color}`).not.toBeNull();
        expect(pigeonStill(type, color)).toBeTruthy();
        // White faces the viewer, Black faces away.
        expect(sheet!.meta.direction).toBe(color === 'white' ? 'south' : 'north');
      }
    }
    expect(hasPigeonSprite('chancellor')).toBe(false);
    expect(pigeonStill('chancellor', 'white')).toBeNull();
  });

  it('follows the sheet spec: 128 px frames, one row per state, check for kings only', () => {
    const rows = { idle: 0, selected: 1, move: 2, capture: 3, hit: 4, check: 6 } as const;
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
