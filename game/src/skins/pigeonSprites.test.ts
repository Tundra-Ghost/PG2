import { describe, expect, it } from 'vitest';
import { PIECE_SETS } from './packs';
import { PIGEON_SPRITE_TYPES, hasPigeonSprite, pigeonSheet, pigeonStill } from './pigeonSprites';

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
