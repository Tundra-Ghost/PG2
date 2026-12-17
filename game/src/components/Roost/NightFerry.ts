import * as T from 'three';
import type { Miniature } from './Miniature';
import { workshop } from './CinemaSet';
import { lettering } from './CinemaEngraving';
import { table } from './MiniatureSet';
import { river } from './FerryRiver';

const { sin, cos, PI } = Math;
const { smoothstep, lerp } = T.MathUtils;

// Cross sections from the broad stern to a rising, pointed bow. All
// three hull bands and the promenade deck use the same set of stations.
function strake(height: number, scale: number, keel = 1) {
  const stations = [
    [-113, 24],
    [-106, 36],
    [-88, 42],
    [-60, 43],
    [44, 43],
    [78, 40],
    [105, 30],
    [122, 16],
    [133, 0.75],
  ];
  const hull = new T.BoxGeometry(1, height, 1, stations.length - 1);
  const pos = hull.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const row = Math.round((pos.getX(i) + 0.5) * (stations.length - 1));
    const [x, span] = stations[row];
    const y = pos.getY(i);
    const inset = y > 0 ? 1 : keel;
    pos.setXYZ(
      i,
      x * scale * inset,
      y + Math.max(0, (x - 74) * 0.142),
      pos.getZ(i) * 2 * span * scale * inset,
    );
  }
  hull.computeVertexNormals();
  return hull;
}

function ferry() {
  const w = workshop();
  const red = w.metal(0x982738, 32);
  const navy = w.metal(0x142940, 47);
  const white = w.metal(0xe7cfaa, 38);
  white.specular.setHex(0x302d31);
  const light = new T.MeshBasicMaterial({ color: 0xffcb6a });
  w.add(strake(36, 1, 0.792), navy, 0, 1, 0);
  w.add(strake(8, 1), red, 0, 23, 0);
  w.add(strake(4, 1.02), w.gold, 0, 29, 0);
  w.add(strake(5, 1.02), white, 0, 33, 0);
  w.box(white, 152, 35, 69, -14, 53, 0);
  w.box(w.brass, 163, 4, 79, -14, 71, 0);
  w.box(navy, 165, 3, 81, -14, 74, 0);
  w.box(white, 48, 26, 45, 33, 87, 0);
  w.box(navy, 51, 4, 49, 33, 100, 0);
  for (const side of [-1, 1]) {
    const z = side * 35;
    for (let j = 0; j < 9; j++) {
      const x = -80 + j * 16;
      w.box(navy, 13, 18, 2, x, 55, z);
      w.box(j === 2 || j === 5 ? w.black : light, 10, 14, 3, x, 55, z);
      w.box(w.brass, 2, 18, 2, x, 55, z + side * 2);
    }
    for (let j = 0; j < 3; j++) w.box(navy, 11, 12, 2, 18 + 15 * j, 88, side * 23);
    for (let i = -6; i <= 6; i++) w.spindle(w.ivory, 1.1, 1.4, 18, i * 15, 44, 40 * side, 5);
    w.box(white, 192, 2, 2, 0, 54, 40 * side);
    for (const x of [-64, 27]) {
      w.hoop(red, 9, 3, x, 43, side * 43);
      for (const d of [-1, 1]) w.box(white, 5, 5, 6, x + 9 * d, 43, side * 43);
    }
  }
  for (let i = 0; i < 3; i++) w.box(light, 2, 14, 8, 58, 88, (i - 1) * 12);
  w.spindle(w.gold, 1, 2.3, 75, 94, 73, 0, 8);
  w.box(red, 23, 11, 2, 82, 102, 0);
  w.sphere(w.light, 3, 94, 113, 0);
  w.spindle(navy, 11, 13, 36, -72, 94, 0);
  w.spindle(red, 12, 12, 11, -72, 102, 0);
  w.spindle(w.brass, 13, 12, 5, -72, 113, 0);
  // A dry board on the upper deck stays on its pedestal throughout the list.
  w.spindle(w.brass, 5, 7, 17, -24, 84, 0);
  w.box(w.gold, 60, 4, 55, -24, 94, 0);
  for (let x = -2; x <= 2; x++)
    for (let z = -2; z <= 2; z++) w.box((x + z) % 2 ? w.ivory : w.black, 10, 3, 10, -24 + 10 * x, 97, 10 * z);
  for (const side of [-1, 1]) {
    const m = side === 1 ? w.ivory : w.black;
    w.spindle(m, 3, 5, 10, -24 + side * 17, 104, 0, 10);
    w.sphere(m, 4, -24 + side * 17, 111, 0);
  }
  const craft = w.finish();
  const wake = new T.Mesh(new T.TorusGeometry(1, 0.048, 5, 48), new T.MeshBasicMaterial({ color: 0x9fdbdf }));
  wake.scale.set(120, 45, 35);
  wake.rotation.x = PI / 2;
  wake.position.set(-6, 0, 0);
  craft.add(wake);
  const tag = workshop();
  lettering(tag, light, 'IV', 11, 0, 0, 0);
  const mark = tag.finish();
  mark.position.set(69, 11, 42);
  mark.rotation.y = 0.132;
  craft.add(mark);
  return craft;
}

function pier() {
  const w = workshop();
  const slate = w.metal(0x434555, 18);
  for (let i = 0; i < 4; i++) {
    w.box(slate, 88, 13, 43, 164, 18 + i * 13, 72 - 42 * i);
    w.box(w.gold, 88, 3, 3, 164, 24 + i * 13, 94 - 42 * i);
  }
  for (let j = 0; j < 2; j++) {
    const z = 64 - j * 119;
    w.spindle(w.brass, 8, 9, 107, 114, 54, z, 10);
    w.spindle(w.gold, 12, 11, 7, 114, 109, z);
    w.gem(w.light, 7, 14, 114, 119, z);
  }
  return w.finish();
}

export function berth(list = false): Miniature {
  const group = table();
  const water = river(group);
  const boat = ferry();
  group.add(boat);
  if (list) {
    boat.scale.setScalar(1.43);
    return {
      group,
      tableau: 0.78,
      seek(p) {
        water(p, 47);
        boat.position.set(-11, 46 + 1.5 * sin(14 * p), 0);
        const heel = smoothstep(p, 0.161, 0.691);
        boat.rotation.set(
          0.123 + heel * 0.363 + 0.059 * sin(p * PI * 3),
          0.144 - 0.29 * p,
          0.049 * sin(PI * 2 * p),
          'YXZ',
        );
      },
    };
  }
  group.add(pier());
  boat.scale.setScalar(0.862);
  return {
    group,
    tableau: 0.854,
    seek(p) {
      const approach = smoothstep(p, 0.012, 0.779);
      const bump = smoothstep(p, 0.779, 0.982);
      const x = -102 + 91 * approach - 6 * sin(PI * bump);
      const tide = 27 + 29 * approach;
      water(p, tide);
      boat.position.set(x, tide + 2.1 * sin(PI * p * 4), -17 + 17 * approach);
      boat.rotation.z = 0.032 * sin(PI * p * 4 + 0.2);
      boat.rotation.y = -0.35 * (1 - approach);
    },
  };
}

export function bridge(): Miniature {
  const group = table();
  const water = river(group);
  const w = workshop();
  const iron = w.metal(0x334a57, 27);
  for (const side of [-1, 1]) {
    const z = 91 * side;
    for (const x of [-25, 25]) w.box(iron, 13, 129, 18, x, 64, z);
    w.box(w.gold, 81, 9, 21, 0, 43, z);
    w.box(w.brass, 85, 9, 24, 0, 121, z);
    w.box(w.black, 28, 65, 22, 0, 158, z);
    w.gem(w.gold, 15, 22, 0, 192, z);
    w.sphere(w.light, 7, 0, 206, z);
    for (const x of [-25, 25]) w.box(w.gold, 4, 66, 3, x, 82, side * 101);
    w.hoop(w.gold, 21, 2, 0, 95, side * 101);
  }
  w.box(iron, 81, 14, 215, 0, 126, 0);
  w.box(w.gold, 88, 4, 216, 0, 134, 0);
  for (const x of [-34, 34]) {
    for (let i = 0; i <= 8; i++) w.spindle(w.brass, 2, 2, 17, x, 143, -99 + i * 25);
    w.box(w.gold, 4, 4, 203, x, 152, 0);
    w.box(iron, 5, 5, 181, x, 179, 0);
    for (let i = 0; i < 4; i++)
      w.add(new T.BoxGeometry(3, 45, 4), iron, x, 168, -75 + i * 50, 0, i % 2 ? 1.02 : -1.02);
  }
  const span = w.finish();
  group.add(span);
  const rain = new T.InstancedMesh(
    new T.BoxGeometry(1.1, 18, 1.1),
    new T.MeshBasicMaterial({ color: 0x95cdf4 }),
    87,
  );
  rain.frustumCulled = false;
  const o = new T.Object3D();
  const boat = ferry();
  boat.scale.setScalar(0.711);
  group.add(boat, rain);
  return {
    group,
    tableau: 0.372,
    seek(p) {
      const passage = smoothstep(p, 0, 1);
      water(p, 31);
      boat.position.set(-121 + 238 * passage, 31 + sin(12 * p) * 1.9, 0);
      boat.rotation.x = 0.041 * cos(11 * p);
      const clear = smoothstep(p, 0.418, 0.777);
      rain.visible = clear < 1;
      for (let i = 0; i < rain.count; i++) {
        const d = (i * 53 + 1161 - p * 1081) % 198;
        o.position.set(((i * 137) % 381) - 185 + d * 0.1, d + 34, ((i * 67) % 198) - 100);
        o.rotation.z = -0.141;
        o.scale.setScalar(1 - clear);
        o.updateMatrix();
        rain.setMatrixAt(i, o.matrix);
      }
      rain.instanceMatrix.needsUpdate = true;
    },
  };
}
