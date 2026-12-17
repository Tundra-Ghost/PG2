import * as T from 'three';
import type { CastRig } from './CastData';
import { calls } from './CastVoice';

type Section = [height: number, back: number, front: number, halfWidth: number];
// Each joint is a volume swept about its own local axis.
// The atlas supplies plumage, metal, jewels and feather-edge transparency.
export function actor(scene: T.Scene | T.Group, rig: CastRig, map: T.Texture, ensemble = false) {
  const { slot, cx, cy, ex, ey, jx, jy, tx, ty, beat, accent, ix, iy, span } = rig;
  const chest = new T.Group(),
    head = new T.Group(),
    jaw = new T.Group();
  chest.position.set(0, -260, 0);
  head.position.set(cx - 314, 574 - cy, 0);
  jaw.position.set(jx - cx, cy - jy, 0);
  scene.add(chest);
  chest.add(head);
  head.add(jaw);
  const coat = new T.MeshPhongMaterial({
    map,
    emissiveMap: map,
    emissive: 0x9d9d9d,
    specular: 0x12121c,
    shininess: 14,
    alphaTest: 0.53,
    side: T.DoubleSide,
  });
  const vMax = slot >= 13 ? 618 : slot === 1 ? 610 : slot === 4 ? 625 : 626;
  const vMin =
    slot === 14 || slot === 15 || slot === 16 ? 7 : slot === 6 ? 24 : slot === 11 ? 3 : slot === 3 ? 5 : 0;
  function sweep(parent: T.Group, section: Section[], offset = 0) {
    const vs: number[] = [],
      uvs: number[] = [],
      tri: number[] = [];
    const n = 48;
    const dx = parent === head ? cx : parent === jaw ? jx : 314;
    const dy = parent === head ? cy : parent === jaw ? jy : 574;
    for (const [row, [height, back, front, radius]] of section.entries()) {
      for (let i = 0; i <= n; i++) {
        const a = (i * 2 * Math.PI) / n;
        const x = (back + front + (front - back) * Math.cos(a)) / 2;
        vs.push(x - dx, dy - height, offset + Math.sin(a) * radius);
        uvs.push((ix + x / 627) * span, 1 - (iy + T.MathUtils.clamp(height, vMin, vMax) / 627) * span);
        const p = row * (n + 1) + i;
        if (row && i) tri.push(p - n - 2, p - n - 1, p, p - n - 2, p, p - 1);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(vs, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(tri);
    geometry.computeVertexNormals();
    const mesh = new T.Mesh(geometry, coat);
    parent.add(mesh);
    return mesh;
  }
  const crest =
    slot === 13 || slot === 15
      ? 4
      : slot === 16
        ? 91
        : slot === 7
          ? 15
          : slot === 11
            ? 125
            : slot === 12
              ? 195
              : slot === 10
                ? 136
                : 158;
  const collar = cy + 30;
  const chin = Math.min(jx + 15, slot === 11 ? 507 : 521);
  // The neck overlaps the body so the head can dart forward without exposing seams.
  sweep(chest, [
    [cy - 53, cx - 86, chin - 31, 65],
    [cy - 19, Math.min(179, cx - 148), chin - 8, 95],
    [cy, 130, chin + 13, 109],
    [collar, 59, 573, 132],
    [collar + 70, 20, 618, 149],
    [422, 2, 625, 168],
    [528, 2, 625, 181],
    [602, 2, 625, 161],
    [vMax, 2, 625, 137],
  ]);
  // The bill hinge is at the corner of the mouth. The lower mandible and
  // upper bill have separate geometry, so even staccato notes read clearly.
  const faceFront = jx + 36;
  sweep(head, [
    [vMin, crest, 555, 47],
    [vMin + 32, crest, 561, 73],
    [ey - 37, crest, 576, 100],
    [ey - 8, crest, faceFront + 30, 114],
    [jy, crest, faceFront, 118],
    [jy + 22, crest, faceFront - 2, 118],
    [cy + 4, crest, chin, 115],
    [cy + 43, crest + 14, chin, 96],
  ]);
  const hingeX = jx - 10;
  const upper = sweep(head, [
    [jy - 44, jx - 13, tx - 15, 12],
    [jy - 9, jx - 12, tx + 1, 29],
    [jy + 2, hingeX, tx + 2, 36],
    [ty - 14, tx - 27, tx + 4, 15],
    [ty + 4, tx - 8, tx + 3, 2],
  ]);
  sweep(jaw, [
    [jy - 2, hingeX, jx + 18, 22],
    [jy + 9, hingeX, jx + (tx - jx) * 0.49, 31],
    [ty - 16, jx, tx - 10, 20],
    [ty, tx - 28, tx, 3],
  ]);
  // Shoulder articulation under the collar
  const wing = sweep(
    chest,
    [
      [396, 107, 206, 4],
      [434, 12, 245, 27],
      [515, 2, 253, 49],
      [580, 2, 213, 44],
      [vMax, 2, 183, 19],
    ],
    99,
  );
  wing.geometry.translate(173, -120, 0);
  wing.position.set(-173, 120, 0);
  const iris = new T.Mesh(new T.SphereGeometry(1, 20, 12), new T.MeshBasicMaterial({ color: 0xfff7d6 }));
  const width = faceFront - crest;
  const eyeZ = 114 * Math.sqrt(Math.max(0, 1 - Math.pow((2 * (ex - crest)) / width - 1, 2)));
  iris.position.set(ex - cx + 4, cy - ey + 5, eyeZ + 4);
  iris.scale.set(2, 2, 1);
  head.add(iris);
  // The orbiting sparks catch the light cast by the active speaker.
  const jewel = new T.PointLight(accent, 33000, 620);
  jewel.position.set(82, 18, 288);
  if (!ensemble) scene.add(jewel);
  // Each fastener is mounted on the shoulder or breast one handspan
  // in front of the breastbone. Its cut facets turn as the pigeon speaks.
  const fasteners = [
    [477, 408],
    [286, 371],
    [313, 480],
    [505, 385],
    [475, 489],
    [270, 402],
    [379, 389],
    [441, 377],
    [426, 337],
    [365, 436],
    [479, 437],
    [528, 481],
    [453, 406],
    [520, 442],
    [384, 375],
    [306, 434],
    [473, 459],
  ];
  const [pinX, pinY] = fasteners[slot];
  const depth = 166 * Math.sqrt(1 - Math.pow((pinX - 314) / 310, 2));
  const cut = new T.Mesh(
    new T.OctahedronGeometry(12),
    new T.MeshPhongMaterial({
      color: accent,
      specular: 0xffffff,
      shininess: 26,
      flatShading: true,
      emissive: accent,
      emissiveIntensity: 0.16,
    }),
  );
  cut.position.set(pinX - 314, 574 - pinY, depth + 9);
  cut.scale.set(0.75, 1.25, 0.76);
  chest.add(cut);
  const band = new T.Mesh(
    new T.TorusGeometry(13, 1.3, 6, 10),
    new T.MeshPhongMaterial({ color: 0xeeaf57, specular: 0xffdb85, shininess: 38 }),
  );
  band.position.copy(cut.position);
  band.scale.copy(cut.scale);
  chest.add(band);
  const ring = new T.Group();
  ring.position.set(31, 31, -271);
  const gold = new T.MeshBasicMaterial({
    color: accent,
    transparent: true,
    opacity: 0.7,
    blending: T.AdditiveBlending,
  });
  const gem = new T.OctahedronGeometry(1);
  const arc = new T.InstancedMesh(gem, gold, 24);
  const crystal = new T.Object3D();
  for (let i = 0; i < arc.count; i++) {
    const theta = (i * Math.PI) / 12;
    crystal.position.set(224 * Math.cos(theta), 224 * Math.sin(theta), 0);
    crystal.scale.set(i % 3 === 0 ? 12 : 4, i % 3 === 0 ? 4 : 2, 5);
    crystal.rotation.z = theta;
    crystal.updateMatrix();
    arc.setMatrixAt(i, crystal.matrix);
  }
  ring.add(arc);
  if (!ensemble) scene.add(ring);
  else {
    gem.dispose();
    gold.dispose();
  }
  const sway = slot === 7 ? 1.84 : slot === 12 ? 0.69 : 1;
  return {
    // Expose joints for direction after the underlying breathing and talking motion.
    chest,
    head,
    wing,
    jaw,
    coat,
    iris,
    pose(t: number, said: number, look: number, calm: boolean, emphasis?: number) {
      const pulse = said / beat;
      const voice = calm
        ? 0
        : (emphasis ?? (!calls[slot][Math.floor(pulse)] ? 0 : Math.sin((pulse % 1) * Math.PI) ** 2));
      if (calm) {
        t = 0;
        look = 0;
      }
      const nod = Math.sin(t * sway * 2.91 + 0.1 * slot);
      const greeting = calm ? 0 : Math.sin(Math.min(Math.PI, said * 4));
      chest.rotation.z = 0.008 * nod;
      chest.rotation.y = 0.049 * Math.sin(t * 1.38) + look * 0.119;
      head.position.y = 574 - cy + 4 * nod + 8 * greeting - voice * 5;
      head.position.x = cx - 314 + 2 * nod + voice * 3;
      head.rotation.set(
        0.034 * nod,
        0.13 * Math.sin(t * sway * 1.92) + look * 0.23,
        0.034 * Math.sin(2.6 * t) - voice * 0.04 - greeting * 0.04,
      );
      jaw.rotation.z = -0.265 * voice;
      upper.rotation.z = 0.006 * voice;
      wing.rotation.x = 0.078 * Math.sin(2 * t) + 0.3 * greeting;
      iris.scale.x = 1.6 + 0.48 * nod + voice;
      cut.rotation.y = 0.27 * t + voice * 0.21;
      cut.material.emissiveIntensity = 0.14 + 0.27 * voice;
      ring.rotation.z = t * 0.075;
      ring.scale.setScalar(1 + 0.038 * nod + 0.03 * voice);
      jewel.intensity = 31800 + voice * 12500;
    },
    dispose() {
      const materials = new Set<T.Material>(),
        geos = new Set<T.BufferGeometry>();
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          geos.add(o.geometry);
          materials.add(o.material);
        }
      });
      arc.dispose();
      materials.forEach((m) => m.dispose());
      geos.forEach((g) => g.dispose());
    },
  };
}
