import * as T from 'three';
import { squareAt } from './ArenaProjection';
import { districts } from './ArenaDistrict';
import type { Battle } from './types';

/** Newly broken squares and demolished walls only, never pre-existing gaps. */
export function brokenTiles(b: Battle, old?: Battle) {
  if (!old) return [];
  const holes = b.holes.filter((at) => !old.holes.includes(at)).map((at) => ({ at, wall: false }));
  const walls = Object.keys(old.terrain)
    .map(Number)
    .filter((at) => old.terrain[at] === 'wall' && b.terrain[at] !== 'wall' && !b.holes.includes(at))
    .map((at) => ({ at, wall: true }));
  return [...holes, ...walls].slice(0, 12);
}

/** Two triangular slabs per quadrant tile together exactly before splitting.
 * Debris is pooled so even a long chain reaction adds just one draw call. */
export function fracture(scene: T.Scene) {
  const shape = new T.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.5, 0);
  shape.lineTo(0, 0.5);
  shape.closePath();
  const form = new T.ExtrudeGeometry(shape, { depth: 0.176, bevelEnabled: false });
  form.rotateX(Math.PI / 2).translate(-1 / 6, 0.088, -1 / 6);
  const debris = new T.InstancedMesh(form, new T.MeshPhongMaterial({ shininess: 24 }), 96);
  debris.count = 0;
  debris.frustumCulled = false;
  scene.add(debris);
  let shards: { origin: T.Vector3; wall: boolean }[] = [];
  const m = new T.Object3D(),
    tint = new T.Color();
  function begin(b: Battle, old?: Battle) {
    const palette = districts[b.spec.district];
    shards = brokenTiles(b, old).map(({ at, wall }, i) => {
      const white = ((at % b.w) + Math.floor(at / b.w)) % 2 === 0;
      for (let j = 0; j < 8; j++)
        debris.setColorAt(
          i * 8 + j,
          tint.set(wall ? '#7e717e' : white ? palette.ivory : palette.ebony).multiplyScalar(0.85 + j * 0.045),
        );
      return { origin: squareAt(at, b.w, b.h), wall };
    });
    if (debris.instanceColor) debris.instanceColor.needsUpdate = true;
    return shards.length > 0;
  }
  function tick(ms: number) {
    let count = 0;
    if (ms < 890)
      for (const { origin, wall } of shards)
        for (let i = 0; i < 8; i++) {
          const u = Math.min(1, Math.max(0, (ms - 44 - i * 11) / 728));
          if (u >= 1) continue;
          const delta = i % 2 ? 1 / 12 : -1 / 12;
          const dx = (i & 2 ? 0.25 : -0.25) + delta,
            dz = (i & 4 ? 0.25 : -0.25) + delta;
          m.position.set(
            origin.x + dx * (1 + 2.7 * u),
            (wall ? 0.13 : -0.088) + (2.18 + i * 0.22) * u - 7.21 * u * u,
            origin.z + dz * ((wall ? 0.46 : 1) + u * 1.93),
          );
          m.rotation.set(((i % 3) + 3) * u, (i % 2) * Math.PI + 4.7 * u, dx * 12 * u);
          const s = 1 - u * u;
          m.scale.set(s, s, s * (wall ? 0.46 : 1));
          m.updateMatrix();
          debris.setMatrixAt(count++, m.matrix);
        }
    debris.count = count;
    debris.visible = count > 0;
    if (count) debris.instanceMatrix.needsUpdate = true;
    return count > 0;
  }
  return {
    begin,
    tick,
    dispose() {
      scene.remove(debris);
      debris.dispose();
      form.dispose();
      debris.material.dispose();
    },
  };
}
