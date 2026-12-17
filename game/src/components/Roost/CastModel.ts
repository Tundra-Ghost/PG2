import * as T from 'three';
import type { CastRig } from './CastData';
import { calls } from './CastVoice';
import { castSkin } from './CastSkin';

export function actor(scene: T.Scene | T.Group, rig: CastRig, map: T.Texture, ensemble = false) {
  const { slot, cx, cy, ex, ey, jx, jy, beat, accent } = rig;
  const chest = new T.Group();
  const base = new T.Bone(),
    head = new T.Bone(),
    jaw = new T.Bone(),
    wing = new T.Bone();
  const { geometry, depth } = castSkin(rig);
  head.position.set(cx - 314, 574 - cy, 77);
  jaw.position.set(jx - cx, cy - jy, depth(jx, jy) - head.position.z);
  wing.position.set(-173, 120, 110);
  base.add(head, wing);
  head.add(jaw);
  const coat = new T.MeshPhongMaterial({
    map,
    emissiveMap: map,
    emissive: 0x9d9d9d,
    specular: 0x12121c,
    shininess: 14,
    alphaTest: 0.53,
    side: T.FrontSide,
  });
  const mesh = new T.SkinnedMesh(geometry, coat);
  mesh.add(base);
  mesh.bind(new T.Skeleton([base, head, jaw, wing]));
  // Bind in model space so a mirrored mount never mirrors the bone offsets.
  mesh.frustumCulled = false;
  chest.add(mesh);
  chest.position.y = -260;
  scene.add(chest);
  const iris = new T.Mesh(new T.SphereGeometry(1, 12, 8), new T.MeshBasicMaterial({ color: 0xfff7d6 }));
  iris.position.set(ex - cx + 4, cy - ey + 5, depth(ex + 4, ey - 5) - head.position.z + 3);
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
    [460, 565],
  ];
  const [pinX, pinY] = fasteners[slot];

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
  cut.position.set(pinX - 314, 574 - pinY, depth(pinX, pinY) + 9);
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
      jaw.rotation.z = -0.139 * voice;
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
      mesh.skeleton.dispose();
      arc.dispose();
      materials.forEach((m) => m.dispose());
      geos.forEach((g) => g.dispose());
    },
  };
}
