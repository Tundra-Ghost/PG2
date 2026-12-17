import { describe, it, expect, vi } from 'vitest';
import { Scene } from 'three';
import { tableSet } from './silversmith';
import { chessSet, classicPiece, type Kind } from './staunton';

describe('sculpted set', () => {
  it('leaves hidden identities, modifier pieces and other sets to their own art', () => {
    for (const key of [
      'piece-classic-white-cup',
      'piece-classic-white-camel',
      'piece-ascii-black-pawn',
      'mask',
    ])
      expect(classicPiece(key)).toBeNull();
  });
  it.each([chessSet, tableSet])(
    'shares one model per side and kind, with bases on the board and inside a single square (%s)',
    (makeSet) => {
      const scene = new Scene();
      const set = makeSet(scene);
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
    },
  );
  it('keeps a two-tone finish on one indexed draw per figure within the mobile geometry budget', () => {
    const set = tableSet(new Scene());
    for (const white of [true, false]) {
      let bytes = 0,
        triangles = 0;
      const pieces = { pawn: 8, knight: 2, rook: 2, bishop: 2, queen: 1, king: 1 };
      for (const kind of Object.keys(pieces) as Kind[]) {
        const { geometry, material } = set.make(kind, white);
        expect(material.vertexColors).toBe(true);
        expect(geometry.groups).toHaveLength(0);
        const count = geometry.getAttribute('position').count;
        const finish = geometry.getAttribute('uv');
        expect(finish.itemSize).toBe(2);
        expect(finish.array.every((c) => c >= 0 && c <= 1)).toBe(true);
        for (const attr of Object.values(geometry.attributes)) {
          expect(attr.count).toBe(count);
          expect(attr.array.every(Number.isFinite)).toBe(true);
          bytes += attr.array.byteLength;
        }
        const index = geometry.getIndex()!;
        expect(index.array).toBeInstanceOf(Uint16Array);
        expect(index.array.every((i) => i < count)).toBe(true);
        bytes += index.array.byteLength;
        triangles += (pieces[kind] * index.count) / 3;
      }
      // The prior non-indexed models took 4.2 MB and 69,464 triangles per army.
      expect(bytes).toBeLessThan(1000000);
      expect(triangles).toBeLessThan(60000);
    }
    set.dispose();
  });

  it('reuses each side’s finish through a frost event and releases both when the table closes', () => {
    const scene = new Scene(),
      set = tableSet(scene, 2);
    const ivory = set.make('king', true),
      onyx = set.make('rook', false);
    expect(onyx.material).not.toBe(ivory.material);
    const released = vi.fn();
    ivory.material.addEventListener('dispose', released);
    onyx.material.addEventListener('dispose', released);
    const lights = scene.children.slice();
    set.light(true);
    expect(set.make('pawn', true).material).toBe(ivory.material);
    expect(set.make('bishop', false).material).toBe(onyx.material);
    set.light(false);
    expect(scene.children).toEqual(lights);
    set.dispose();
    expect(released).toHaveBeenCalledTimes(2);
    expect(scene.children).toHaveLength(0);
  });
});
