import { expect, it } from 'vitest';
import { Matrix4, Group, InstancedMesh, Mesh, PerspectiveCamera, Vector3 } from 'three';
import { blocking } from './CinemaCues';
import { frameShot } from './CinemaStage';
import { miniature } from './Miniature';
import { screenplay } from './Screenplay';

const actions = Object.values(screenplay)
  .flatMap((s) => blocking(s, 0))
  .filter((c) => c.shot.moment);
function pose(g: Group) {
  const info: number[] = [];
  g.updateMatrixWorld(true);
  g.traverseVisible((o) => {
    info.push(...o.matrixWorld.elements);
    if (o instanceof InstancedMesh) info.push(...o.instanceMatrix.array);
  });
  expect(info.every((n) => Number.isFinite(n))).toBe(true);
  return info;
}
function dispose(g: Group) {
  g.traverse((o) => {
    if (o instanceof Mesh) {
      o.geometry.dispose();
      o.material.dispose();
    }
    if (o instanceof InstancedMesh) o.dispose();
  });
}
for (const cut of actions) {
  const id = cut.shot.moment!;
  it('seeks ' + id + ' backwards and forwards without duplicated actors or accumulated motion', () => {
    expect(cut.visible).toEqual([]);
    expect(cut.speaker).toBe(-2);
    const { group, tableau, seek } = miniature(id);
    seek(tableau);
    const snapshot = pose(group);
    expect(snapshot.length).toBeGreaterThan(100);
    seek(0.97);
    const end = pose(group);
    seek(0.02);
    expect(pose(group)).not.toEqual(end);
    seek(tableau);
    expect(pose(group)).toEqual(snapshot);
    dispose(group);
  });

  it('fits ' + id + ' on tall phones and ultrawide screens', () => {
    const camera = new PerspectiveCamera(24, 1, 10, 13000);
    const { group, seek } = miniature(id);
    const projection = new Matrix4();
    const point = new Vector3();
    for (const aspect of [0.57, 0.78, 1.6, 2.5, 3.2]) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      for (let n = 0; n <= 10; n++) {
        const p = n / 10;
        seek(p);
        group.updateMatrixWorld(true);
        frameShot(camera, cut, p * cut.shot.seconds, aspect, false);
        camera.updateMatrixWorld();
        let maxX = 0,
          maxY = 0;
        group.traverseVisible((o) => {
          if (!(o instanceof Mesh) || o instanceof InstancedMesh) return;
          const positions = o.geometry.getAttribute('position');
          projection
            .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
            .multiply(o.matrixWorld);
          // Project the metalwork itself. A tilted clock's world bounding box
          // includes empty corners that do not exist in the rendered shot.
          for (let i = 0; i < positions.count; i++) {
            point.fromBufferAttribute(positions, i).applyMatrix4(projection);
            maxX = Math.max(maxX, Math.abs(point.x));
            maxY = Math.max(maxY, Math.abs(point.y));
          }
        });
        // Include the complete rim of the model in the camera gate.
        expect(maxX, id + ' horizontal at ' + aspect + ' / ' + p).toBeLessThan(1);
        expect(maxY, id + ' vertical at ' + aspect + ' / ' + p).toBeLessThan(1);
      }
    }
    dispose(group);
  });
}
