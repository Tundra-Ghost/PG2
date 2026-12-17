// Loaded on demand by render-ivory.cjs. Not part of runtime code.
import * as T from 'three';
import { tableSet } from '../src/components/Board3D/silversmith';
import { ornaments } from '../src/components/Roost/ArenaOrnaments';
import { models, columns, rows } from '../src/components/Roost/pieceAtlas';

export function render() {
  const cell = 120;
  const gl = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  gl.setSize(cell * 2, cell * 2);
  const scene = new T.Scene();
  const chess = tableSet(scene);
  const group = ornaments(chess);
  const canvas = document.createElement('canvas');
  canvas.width = columns * cell;
  canvas.height = rows * cell;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 12);
  const key = new T.DirectionalLight(0xffbd70, 0.9);
  key.position.set(0.1, 1, -2);
  scene.add(key);
  models.forEach((u, i) => {
    const model = group.fighter({ ...u, at: 0, enemy: false, id: 'studio', xp: 0, hp: 1, maxHp: 1 }, false);
    scene.add(model);
    camera.position.set(1.6, 2.4, 4);
    camera.lookAt(0, 0.53, 0);
    camera.updateMatrixWorld();
    const bounds = new T.Box3();
    const vertex = new T.Vector3();
    model.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return;
      const p = obj.geometry.getAttribute('position');
      for (let j = 0; j < p.count; j++)
        bounds.expandByPoint(vertex.fromBufferAttribute(p, j).applyMatrix4(camera.matrixWorldInverse));
    });
    const middle = bounds.getCenter(new T.Vector3());
    const size = bounds.getSize(new T.Vector3());
    const half = Math.max(size.x, size.y) * 0.545;
    Object.assign(camera, {
      top: middle.y + half,
      bottom: middle.y - half,
      left: middle.x - half,
      right: middle.x + half,
    });
    camera.updateProjectionMatrix();
    gl.render(scene, camera);
    ctx.drawImage(gl.domElement, (i % columns) * cell, Math.floor(i / columns) * cell, cell, cell);
    scene.remove(model);
  });
  group.dispose();
  chess.dispose();
  gl.dispose();
  return canvas.toDataURL('image/webp', 0.91).split(',')[1];
}
