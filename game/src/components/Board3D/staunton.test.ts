import { describe, it, expect } from 'vitest';
import { Scene } from 'three';
import { chessSet, classicPiece } from './staunton';

describe('sculpted set', () => {
  it('leaves hidden identities, modifier pieces and other sets to their own art', () => {
    for (const key of ['piece-classic-white-cup', 'piece-classic-white-camel', 'piece-ascii-black-pawn', 'mask'])
      expect(classicPiece(key)).toBeNull();
  });
  it('shares one model per side and kind, with bases on the board and inside a single square', () => {
    const scene = new Scene();
    const set = chessSet(scene);
    for (const side of ['white', 'black'])
      for (const kind of ['pawn', 'king', 'queen', 'knight', 'bishop', 'rook']) {
        const spec = classicPiece('piece-classic-' + side + '-' + kind)!;
        expect(spec.white).toBe(side === 'white');
        const { geometry } = set.make(spec.kind, spec.white);
        expect(set.make(spec.kind, spec.white).geometry).toBe(geometry);
        geometry.computeBoundingBox();
        const box = geometry.boundingBox!;
        expect(box.min.y).toBeCloseTo(0);
        expect(box.max.y).toBeGreaterThan(0.7);
        for (const axis of ['x', 'z'] as const) {
          expect(box.min[axis]).toBeGreaterThan(-0.5);
          expect(box.max[axis]).toBeLessThan(0.5);
        }
      }
    set.dispose();
    expect(scene.children).toHaveLength(0);
  });
});
