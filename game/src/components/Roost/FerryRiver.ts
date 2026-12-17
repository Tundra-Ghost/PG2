import * as T from 'three';
import { workshop } from './CinemaSet';

const { sin, cos, PI } = Math;

// An analytic water surface, with the normal from the slope of each
// crossing wave. No simulation clock to catch up on when a shot resumes.
export function river(parent: T.Group, width = 430, depth = 210) {
  const grid = new T.PlaneGeometry(width, depth, 36, 17);
  grid.rotateX(-PI * 0.5);
  const water = new T.Mesh(
    grid,
    new T.MeshPhongMaterial({ color: 0x105479, specular: 0xffe5bf, shininess: 49, emissive: 0x071d37 }),
  );
  const shore = new T.Group();
  const wall = new T.Mesh(
    new T.BoxGeometry(width, 1, depth),
    new T.MeshPhongMaterial({
      color: 0x0f3966,
      specular: 0x2f8abb,
      transparent: true,
      opacity: 0.67,
      depthWrite: false,
    }),
  );
  const rim = new T.Mesh(
    new T.BoxGeometry(width + 1, 4, depth + 1),
    new T.MeshPhongMaterial({ color: 0xc89444 }),
  );
  shore.add(wall, rim, water);
  // Roll down the edge of the model basin to meet the sides, instead of
  // leaving a visible slit between the waves and the rim.
  const position = grid.getAttribute('position'),
    normal = grid.getAttribute('normal');
  grid.computeBoundingSphere();
  grid.boundingSphere!.radius += 9;
  const sparkle = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshBasicMaterial({ color: 0xb4ecff }),
    52,
  );
  sparkle.frustumCulled = false;
  const marker = new T.Matrix4();
  const warmth = new T.Color(0xffab47),
    cool = new T.Color(0xc8edff);
  sparkle.material.color.setHex(0xffffff);
  for (let k = 0; k < sparkle.count; k++) sparkle.setColorAt(k, k % 3 ? cool : warmth);
  shore.add(sparkle);
  parent.add(shore);
  function wave(x: number, z: number, t: number) {
    return 2.7 * sin(0.067 * x + 0.079 * z + 13 * t) + 2.05 * cos(0.041 * x - 0.106 * z - 15 * t);
  }
  return (p: number, y: number, z = 0) => {
    shore.position.set(0, y, z);
    const rise = Math.max(0, y - 7);
    wall.visible = rim.visible = rise > 0;
    wall.position.y = -7 - rise * 0.5;
    wall.scale.y = rise;
    rim.position.y = -y + 2;
    for (let j = 0; j < position.count; j++) {
      const x = position.getX(j),
        v = position.getZ(j);
      const rim = Math.abs(x) > width / 2 - 1 || Math.abs(v) > depth / 2 - 1;
      const a = 2.7 * cos(0.067 * x + 0.079 * v + 13 * p),
        b = -2.05 * sin(0.041 * x - 0.106 * v - 15 * p);
      position.setY(j, rim ? -8 : wave(x, v, p));
      normal.setXYZ(j, -0.067 * a - 0.041 * b, 1, -0.079 * a + 0.106 * b);
    }
    position.needsUpdate = normal.needsUpdate = true;
    for (let i = 0; i < sparkle.count; i++) {
      const x =
        (i % 3 ? width * (((i * 43) % 89) / 89 - 0.5) * 0.858 : width * (-0.245 + 0.028 * sin(i * 9))) +
        6 * sin(p * 8 + i * 7);
      const v = depth * (((i * 17) % 55) / 55 - 0.5) * 0.801;
      const shine = sin(i + p * 7) ** 2;
      marker.makeScale(15 * shine, 0.88, 1.75).setPosition(x, wave(x, v, p) + 1.3, v);
      sparkle.setMatrixAt(i, marker);
    }
    sparkle.instanceMatrix.needsUpdate = true;
  };
}

// The same red sector lamp seen from the deck and later from the roofs.
export function beacon() {
  const w = workshop();
  const light = new T.MeshBasicMaterial({ color: 0xff324c });
  const night = w.metal(0x152239, 25);
  w.spindle(night, 14, 31, 116, 0, 58, 0, 10);
  for (let j = 0; j < 4; j++) {
    w.spindle(j % 2 ? w.brass : w.gold, 26 - 3 * j, 27 - 3 * j, 6, 0, 21 + j * 27, 0, 10);
    w.gem(w.light, 3, 6, 0, 31 + j * 23, 28 - j * 3);
  }
  w.spindle(w.gold, 26, 24, 8, 0, 119, 0);
  w.spindle(light, 17, 17, 37, 0, 140, 0);
  for (let j = 0; j < 3; j++) w.hoop(w.brass, 18, 1, 0, 131 + 8 * j, 0, true);
  for (const side of [-1, 1]) w.spindle(w.brass, 3, 3, 42, side * 20, 139, 1);
  w.spindle(night, 26, 24, 7, 0, 160, 0);
  w.spindle(w.brass, 2, 26, 21, 0, 174, 0, 8);
  w.gem(w.gold, 6, 16, 0, 186, 0);
  const lamp = w.finish();
  const halo = new T.Mesh(
    new T.RingGeometry(19, 21, 36),
    new T.MeshBasicMaterial({ color: 0xff6740, transparent: true, depthWrite: false }),
  );
  halo.position.set(0, 140, 21);
  lamp.add(halo);
  return {
    lamp,
    seek(power: number) {
      light.color.setHex(0xff324c).multiplyScalar(0.18 + power);
      halo.material.opacity = 0.85 * power;
      halo.scale.setScalar(1 + 0.83 * (1 - power));
    },
  };
}

// One short call and a longer answer link the tower to the boat below.
export function orders(p: number) {
  const a = (p - 0.154) / 0.047,
    b = (p - 0.364) / 0.089;
  return Math.exp(-a * a) + Math.exp(-b * b);
}
