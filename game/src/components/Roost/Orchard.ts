import * as T from 'three';
import { workshop } from './CinemaSet';

const { PI, sin, cos } = Math;
const { smoothstep } = T.MathUtils;
type Point = [number, number, number];
export function branch(w: ReturnType<typeof workshop>, wood: T.Material, points: Point[], radius: number) {
  const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  w.add(new T.TubeGeometry(path, Math.max(10, points.length * 3), radius, 8, false), wood, 0, 0, 0);
}

// A folded, lance-shaped leaf with a slight curl at the tip. Preserve a
// longitudinal ridge so a light running through the rib catches both sides.
function blade(length: number) {
  const geometry = new T.SphereGeometry(1, 10, 12);
  const pos = geometry.getAttribute('position');
  for (let j = 0; j < pos.count; j++) {
    const t = 0.5 + 0.5 * pos.getY(j);
    const width = sin(PI * t);
    const x = pos.getX(j) * length * 0.31 * width ** 0.26;
    const y = t * length;
    const z = pos.getZ(j) * length * 0.057 - Math.abs(x) * 0.24;
    pos.setXYZ(j, x, y, z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function sprig(
  w: ReturnType<typeof workshop>,
  green: T.Material,
  x: number,
  y: number,
  z: number,
  length: number,
  tilt: number,
) {
  w.add(blade(length), green, x, y, z, tilt);
  w.add(
    new T.CylinderGeometry(0.17, 1, length * 0.91, 5),
    w.gold,
    x - 0.452 * length * sin(tilt),
    y + 0.452 * length * cos(tilt),
    z + length * 0.055,
    tilt,
  );
}

export function livingLeaf() {
  const w = workshop();
  const green = w.metal(0x2a8749, 27, 0.12);
  green.specular.setHex(0x71a556);
  w.add(blade(73), green, 0, 0, 0);
  const leaf = w.finish();
  const rib = workshop();
  const pulse = new T.MeshBasicMaterial({ color: 0xffe67a });
  rib.add(new T.CylinderGeometry(0.33, 1.8, 70, 6), pulse, 0, 35, 4.1);
  for (let j = 0; j < 3; j++)
    for (const side of [-1, 1]) {
      const y = 17 + 13 * j;
      rib.box(pulse, 1.7, 23 - 3 * j, 1.7, side * (8 - j), y + 5, 3.7, -0.86 * side);
    }
  const veins = rib.finish();
  leaf.add(veins);
  return {
    leaf,
    seek(value: number) {
      const rise = smoothstep(value, 0, 1);
      veins.visible = rise > 0;
      veins.scale.y = rise;
      veins.scale.x = rise;
      green.emissiveIntensity = 0.091 + 0.33 * rise;
    },
  };
}

export function pear() {
  const w = workshop();
  const skin = w.metal(0xe5aa32, 47, 0.155);
  skin.specular.setHex(0xffea76);
  const curve = [
    [0, -23],
    [8, -22],
    [16, -18],
    [21, -9],
    [21, -2],
    [17, 7],
    [11, 17],
    [9, 24],
    [6, 26],
    [0, 24],
  ];
  const geometry = new T.LatheGeometry(
    curve.map(([x, y]) => new T.Vector2(x, y)),
    24,
  );
  // Amber at the sunward side, green at the neck.
  const colors = new T.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count * 3), 3);
  const colour = new T.Color();
  for (let j = 0; j < colors.count; j++) {
    const t = geometry.attributes.position.getY(j);
    const side = geometry.attributes.position.getX(j);
    colour.setRGB(1 - 0.44 * smoothstep(t, 3, 27), 1 - 0.71 * smoothstep(side, 0, 21), 0.51);
    colors.setXYZ(j, colour.r, colour.g, colour.b);
  }
  geometry.setAttribute('color', colors);
  skin.vertexColors = true;
  w.add(geometry, skin, 0, 0, 0);
  w.spindle(w.brass, 3, 1, 4, 0, -23, 0, 6);
  branch(
    w,
    w.brass,
    [
      [0, 24, 0],
      [3, 31, 0],
      [1, 37, 0],
    ],
    1.7,
  );
  sprig(w, w.metal(0x427235), 1, 30, 0, 22, 1.54);
  for (let j = 0; j < 15; j++) {
    const a = j * 2.399;
    w.gem(w.gold, 0.77, 1.15, 20.5 * sin(a), -6 + (j % 4) * 2, 20.5 * cos(a));
  }
  return w.finish();
}
