import { it, expect } from 'vitest';
import * as T from 'three';
import { cast } from './CastData';
import { actor } from './CastModel';
import { calls } from './CastVoice';

it('gives each character a unique costume, including both Underground royals', () => {
  const castIds = Array.from({ length: 18 }, (_, id) => cast(id).slot);
  expect(new Set(castIds).size).toBe(18);
  expect(cast(3).map).not.toBe(cast(9).map);
});

it('keeps the articulated volumes inside their atlas cells and gives each one a distinct call', () => {
  const voices = new Set<string>();
  for (let id = 0; id < 18; id++) {
    const rig = cast(id);
    const { ix, iy, span, slot, hz, beat } = rig;
    voices.add([hz, beat, ...calls[slot]].join(','));
    const scene = new T.Scene(),
      map = new T.Texture();
    const model = actor(scene, rig, map);
    const meshes: T.Mesh[] = [];
    scene.traverse((child) => {
      if (child instanceof T.Mesh && child.material.map === map) meshes.push(child);
    });
    // A second textured shell can expose a second face as the camera moves.
    expect(meshes).toHaveLength(1);
    expect(meshes[0]).toBeInstanceOf(T.SkinnedMesh);
    expect(model.coat.side).toBe(T.FrontSide);
    for (const m of meshes) {
      const positions = m.geometry.getAttribute('position');
      const uv = m.geometry.getAttribute('uv');
      const index = m.geometry.getIndex()!;
      const weights = m.geometry.getAttribute('skinWeight');
      let area = 0;
      for (let j = 0; j < index.count; j += 3) {
        const a = index.getX(j),
          b = index.getX(j + 1),
          c = index.getX(j + 2);
        const twiceArea =
          (uv.getX(b) - uv.getX(a)) * (uv.getY(c) - uv.getY(a)) -
          (uv.getY(b) - uv.getY(a)) * (uv.getX(c) - uv.getX(a));
        if (!(twiceArea > 0)) throw new Error('Back-facing plumage for ' + id);
        area += twiceArea * 0.5;
      }
      m.geometry.computeBoundingBox();
      const bounds = m.geometry.boundingBox!;
      // The atlas is covered exactly once. Each side of the articulated
      // mouth can share an edge, never a patch of texture.
      const size = bounds.getSize(new T.Vector3());
      expect(area).toBeCloseTo((size.x * size.y * span * span) / 627 ** 2, 6);
      expect(bounds.max.z - bounds.min.z).toBeGreaterThan(20);
      expect(Array.from(positions.array).every(Number.isFinite)).toBe(true);
      for (let i = 0; i < uv.count; i++) {
        const blend = [weights.getX(i), weights.getY(i), weights.getZ(i), weights.getW(i)];
        if (Math.min(...blend) < 0 || Math.abs(blend.reduce((a, b) => a + b) - 1) > 1e-6)
          throw new Error('Invalid skin weight for ' + id);
        const x = uv.getX(i),
          y = 1 - uv.getY(i);
        if (x < ix * span || x > (ix + 1) * span || y < iy * span || y > (iy + 1) * span)
          throw new Error('Texture overflow for ' + id);
      }
    }
    model.dispose();
    map.dispose();
  }
  expect(voices.size).toBe(18);
});

it('opens the lower bill on the call beat, listens silently, then holds still with reduced motion', () => {
  const rig = cast(0),
    scene = new T.Scene(),
    map = new T.Texture();
  const model = actor(scene, rig, map);
  const transforms = (t: number, said: number, calm = false) => {
    model.pose(t, said, 0.3, calm);
    scene.updateMatrixWorld();
    const matrix: number[] = [];
    scene.traverse((child) => {
      if (child instanceof T.Mesh) matrix.push(...child.matrixWorld.elements);
    });
    return matrix;
  };
  const mid = rig.beat / 2;
  expect(transforms(0.3, mid)).not.toEqual(transforms(0.3, Infinity));
  expect(transforms(0.3, 3)).toEqual(transforms(0.3, Infinity));
  expect(transforms(0.3, mid, true)).toEqual(transforms(3, Infinity, true));
  model.dispose();
  map.dispose();
});
