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

it('keeps every bill facing the lens through an open-jaw lunge, also on the mirrored side', () => {
  // Static UV coverage cannot detect a fold caused by two moving joints.
  // Project the actual skinned vertices at the most compressed part of a strike.
  const camera = new T.PerspectiveCamera(24, 1, 10, 13000);
  camera.position.set(140, 130, 1340);
  camera.lookAt(0, 115, 0);
  camera.updateMatrixWorld();
  const projection = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const v = new T.Vector3();
  for (let id = 0; id < 18; id++) {
    const mount = new T.Group(),
      map = new T.Texture();
    const model = actor(mount, cast(id), map, true);
    const mesh = model.chest.children.find((node) => node instanceof T.SkinnedMesh) as T.SkinnedMesh;
    const index = mesh.geometry.index!;
    const coords = new Float32Array(mesh.geometry.attributes.position.count * 2);
    model.pose(0.42, Infinity, 0, false, 1);
    model.head.rotation.z -= 0.24;
    model.chest.rotation.z -= 0.16;
    for (const direction of [-1, 1]) {
      mount.scale.x = direction;
      mount.rotation.y = -direction * 0.08;
      mount.updateMatrixWorld(true);
      mesh.skeleton.update();
      const transform = projection.clone().multiply(mesh.matrixWorld);
      for (let i = 0; i < coords.length; i += 2) {
        mesh.getVertexPosition(i / 2, v).applyMatrix4(transform);
        coords[i] = v.x;
        coords[i + 1] = v.y;
      }
      for (let i = 0; i < index.count; i += 3) {
        const a = index.getX(i) * 2,
          b = index.getX(i + 1) * 2,
          c = index.getX(i + 2) * 2;
        const area =
          (coords[b] - coords[a]) * (coords[c + 1] - coords[a + 1]) -
          (coords[b + 1] - coords[a + 1]) * (coords[c] - coords[a]);
        if (!(area * direction > 0)) throw new Error('Folded skin for cast ' + id + ' at triangle ' + i / 3);
      }
    }
    model.dispose();
    map.dispose();
  }
});
