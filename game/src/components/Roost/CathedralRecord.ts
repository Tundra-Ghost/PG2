import * as T from 'three';
import { lettering } from './CinemaEngraving';
import { workshop } from './CinemaSet';
import type { Miniature } from './Miniature';
import { shadow, table } from './MiniatureSet';

const { PI, sin, cos } = Math;
const { smoothstep, lerp } = T.MathUtils;

function gramophone() {
  const w = workshop();
  const rosewood = w.metal(0x5e2133, 27);
  const teal = w.metal(0x216168, 68, 0.09);
  const brass = w.metal(0xd68b35, 71);
  const steel = w.metal(0xb9cadd, 89);
  w.box(rosewood, 331, 46, 153, 0, 34, -1);
  w.box(w.gold, 341, 5, 158, 0, 11, -1);
  w.box(brass, 343, 6, 161, 0, 58, -1);
  w.box(w.black, 337, 4, 157, 0, 62, -1);
  for (const side of [-1, 1]) {
    w.box(w.brass, 15, 43, 16, side * 153, 34, 70);
    w.gem(w.gold, 8, 16, side * 153, 33, 81);
    for (const end of [-1, 1]) w.spindle(w.brass, 15, 10, 13, side * 133, 6, end * 57);
    for (let j = 0; j < 4; j++) w.box(brass, 3, 29 - j * 4, 4, side * (96 + j * 12), 34, 76);
  }
  w.spindle(brass, 74, 76, 8, 65, 68, 1, 48);
  // Curved acoustic return pipe from the sound box to the back of the horn.
  const tube = new T.CatmullRomCurve3([
    new T.Vector3(132, 92, -54),
    new T.Vector3(106, 101, -65),
    new T.Vector3(-38, 86, -62),
    new T.Vector3(-82, 93, -76),
    new T.Vector3(-102, 111, -69),
    new T.Vector3(-98, 122, -50),
  ]);
  w.add(new T.TubeGeometry(tube, 32, 7, 10, false), brass, 0, 0, 0);
  w.spindle(teal, 18, 22, 23, -95, 74, -45);
  w.spindle(brass, 9, 12, 34, -95, 99, -45);
  w.spindle(steel, 11, 14, 32, 137, 80, -54);
  w.hoop(w.gold, 13, 3, 137, 92, -54, true);
  const machine = w.finish();
  // Thin-walled, open flower bell. The fluted strips follow the same
  // exponential flare as the interior and the outer rolled lip.
  const bell = workshop();
  const curve = [
    [8, 0],
    [10, 18],
    [17, 35],
    [28, 52],
    [46, 66],
    [63, 73],
    [78, 77],
  ];
  const profile = curve.map(([r, h]) => new T.Vector2(r, h));
  teal.side = T.DoubleSide;
  bell.add(new T.LatheGeometry(profile, 24), teal, 0, 0, 0);
  bell.hoop(brass, 78, 4, 0, 77, 0, true);
  bell.hoop(w.gold, 64, 1.8, 0, 73, 0, true);
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6;
    const rib = curve.map(([r, h]) => new T.Vector3(sin(a) * r, h + 1.5, cos(a) * r));
    bell.add(new T.TubeGeometry(new T.CatmullRomCurve3(rib), 16, 1.7, 5, false), brass, 0, 0, 0);
    bell.gem(w.light, 3, 5, 77 * sin(a), 78, 77 * cos(a));
  }
  bell.spindle(w.black, 12, 8, 8, 0, 13, 0);
  const throat = new T.MeshBasicMaterial({ color: 0xfed381 });
  for (const [r, h] of [
    [14, 29],
    [25, 49],
    [39, 62],
  ])
    bell.hoop(throat, r, 1.8, 0, h, 0, true);
  const horn = bell.finish();
  horn.position.set(-98, 122, -50);
  horn.rotation.set(1.0, 0.593, 0, 'YXZ');
  machine.add(horn);

  const shellac = workshop();
  const black = shellac.metal(0x160d21, 57);
  black.specular.setHex(0x54435f);
  shellac.spindle(black, 72, 72, 5, 65, 0, 0, 48);
  for (let i = 0; i < 9; i++) shellac.hoop(i % 3 ? w.black : w.brass, 26 + 5.2 * i, 0.68, 65, 2.5, 0, true);
  shellac.spindle(w.ruby, 20, 20, 1, 65, 3, 0, 36);
  shellac.hoop(w.gold, 20, 1.7, 65, 3, 0, true);
  shellac.spindle(brass, 4, 4, 9, 65, 6, 0);
  shellac.gem(w.light, 3.9, 4, 78, 4, 0);
  shellac.box(w.ivory, 19, 1, 3, 113, 3.1, 0);
  const platter = shellac.finish();
  platter.position.set(-65, 0, 0);
  const disc = new T.Group();
  disc.add(platter);
  disc.position.set(65, 75, 1);
  machine.add(disc);

  const head = workshop();
  head.add(new T.CylinderGeometry(4, 4, 97, 12), steel, 0, 0, 47, 0, PI * 0.5);
  for (const z of [11, 72, 84]) head.add(new T.TorusGeometry(5, 2, 6, 12), brass, 0, 0, z);
  head.add(new T.CylinderGeometry(11, 11, 12, 24), brass, 0, 0, 95, 0, PI * 0.5);
  head.hoop(w.gold, 9, 2, 0, 0, 102);
  head.gem(w.ruby, 7, 8, 0, 0, 102);
  head.spindle(steel, 2.9, 0.55, 12, 0, -14, 95, 8);
  const arm = head.finish();
  arm.position.set(137, 99, -54);
  machine.add(arm);
  const plate = workshop();
  const ink = new T.MeshBasicMaterial({ color: 0x331327 });
  plate.box(w.brass, 173, 34, 5);
  plate.box(w.ivory, 168, 29, 6);
  lettering(plate, ink, 'OCT 17', 18, 0, 0, 4);
  const door = plate.finish();
  const signature = workshop();
  lettering(signature, ink, 'ROSE BELL', 19, 0, 0, 4);
  const name = signature.finish();
  name.rotation.x = PI;
  door.add(name);
  door.position.set(0, 34, 82);
  machine.add(door);
  return { machine, throat, horn, disc, arm, door };
}

// The needle lands during the first cut and tracks inward over the second.
// Keep the four revolutions continuous across the edit, including on seek.
export function record(testimony = false): Miniature {
  const group = table();
  shadow(group, 88).scale.x = 1.85;
  const { machine, throat, horn, disc, arm, door } = gramophone();
  group.add(machine);
  return {
    group,
    tableau: testimony ? 0.791 : 0.626,
    seek(p) {
      const time = (testimony ? 1 : 0) + p;
      const settle = smoothstep(time, 0.062, 0.241);
      arm.rotation.x = lerp(-0.39, 0.006, settle);
      arm.rotation.y = lerp(-0.126, -0.478, time / 2);
      disc.rotation.y = -time * PI * 4;
      door.rotation.x = PI * smoothstep(time, 1.105, 1.385);
      machine.rotation.y = lerp(-0.18, 0.132, time / 2);
      // A cough, two chuckles and the squeak of the chair, then the phrases
      // cut in the wax. The diaphragms on the horn breathe with the playback.
      const pulse = testimony
        ? Math.exp(-(((p - 0.133) / 0.081) ** 2)) +
          Math.exp(-(((p - 0.341) / 0.092) ** 2)) +
          Math.exp(-(((p - 0.551) / 0.129) ** 2)) +
          Math.exp(-(((p - 0.825) / 0.125) ** 2))
        : Math.exp(-(((p - 0.351) / 0.045) ** 2)) +
          Math.exp(-(((p - 0.505) / 0.037) ** 2)) +
          Math.exp(-(((p - 0.596) / 0.04) ** 2)) +
          Math.exp(-(((p - 0.804) / 0.105) ** 2));
      const breath = pulse * (0.75 + 0.25 * cos(102 * p));
      throat.color.setHex(0xffae57).multiplyScalar(0.12 + breath);
      horn.scale.setScalar(1 + 0.038 * breath);
    },
  };
}
