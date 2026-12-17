import * as T from 'three';
import type { Miniature } from './Miniature';
import { workshop } from './CinemaSet';
import { lettering } from './CinemaEngraving';
import { lights } from './BelfryCues';
import { stand, roll, haze, type Bench, type Point } from './BelfryWorkshop';

const { PI, cos, sin } = Math;
const { smoothstep } = T.MathUtils;

function loaves(w: Bench, x: number, y: number) {
  const crust = w.metal(0xc8641c, 9, 0.138);
  crust.specular.setHex(0x532612);
  const flour = w.metal(0xffcc79, 12, 0.134);
  const loaf = new T.SphereGeometry(1, 14, 8).scale(26, 11, 15);
  w.add(loaf, crust, x, y, 0);
  for (let i = -1; i <= 1; i++)
    roll(
      w,
      flour,
      [
        [x + 10 * i - 3, y + 7, -6],
        [x + 10 * i, y + 11 - i * i, 0],
        [x + 10 * i + 5, y + 5, 11],
      ],
      1.7,
      7,
    );
}

function windowFrame() {
  const w = workshop();
  const paint = w.metal(0x14303d, 11);
  paint.specular.setHex(0x0a151e);
  const trim = w.metal(0x157062, 19, 0.13);
  trim.specular.setHex(0x113f3d);
  const glass = w.metal(0x1b213b, 88);
  glass.specular.setHex(0x140707);
  const snow = w.metal(0xd9efff, 37, 0.25);
  const stripe = w.metal(0xb8223f, 31, 0.15);
  stripe.specular.setHex(0x5e1a2d);
  w.box(paint, 324, 213, 13, 0, 119, -52);
  w.box(glass, 294, 191, 7, 0, 114, -43);
  w.box(paint, 346, 32, 131, 0, 16, 5);
  w.box(w.gold, 354, 4, 137, 0, 33, 5);
  for (let i = -7; i <= 7; i++) w.gem(i % 2 ? w.gold : w.brass, 5, 11, 22 * i, 16, 71);
  w.box(w.brass, 328, 11, 81, 0, 40, -7);
  for (const s of [-1, 1]) {
    // Two side windows, each with a loaf rack and a pointed lancet.
    const x = 118 * s;
    w.box(w.brass, 7, 171, 13, 82 * s, 118, -28);
    w.box(paint, 17, 177, 23, 155 * s, 119, -28);
    w.box(w.gold, 4, 167, 4, 155 * s, 119, -11);
    roll(
      w,
      w.gold,
      [
        [82 * s, 145, -21],
        [89 * s, 172, -21],
        [118 * s, 194, -21],
        [145 * s, 171, -21],
        [151 * s, 145, -21],
      ],
      2.7,
    );
    w.gem(w.gold, 6, 14, x, 168, -19);
    for (const y of [48, 92, 136]) {
      w.box(trim, 72, 7, 65, x, y, -2);
      w.box(w.gold, 72, 2, 66, x, y + 3, -1);
      loaves(w, x, y + 13);
    }
    // Melt at the window corners, roof snow and icicles.
    for (let i = 0; i < 10; i++) {
      w.add(
        new T.SphereGeometry(1, 9, 6).scale(17, 5 + 3 * cos(i), 13),
        snow,
        s * (80 + 9 * i),
        36,
        51 + 4 * sin(i),
      );
    }
  }
  for (let i = -5; i <= 5; i++) {
    const x = i * 31;
    const colour = i % 2 ? stripe : w.ivory;
    w.add(new T.BoxGeometry(31, 12, 115), colour, x, 229, 4, 0, 0.32);
    w.box(colour, 31, 16, 6, x, 204, 57);
    w.add(new T.CylinderGeometry(15.45, 15.45, 6, 16), colour, x, 197, 57, 0, PI / 2);
    w.gem(w.gold, 4, 5, x, 192, 61);
    w.add(new T.SphereGeometry(1, 10, 6).scale(22, 9 + sin(i) * 3, 19), snow, x, 248, -40);
    if (Math.abs(i) > 3) w.spindle(snow, 4, 0, 23 + 9 * cos(i), x + 9, 184, 61);
  }
  for (const y of [211, 216]) w.box(w.brass, 345, 3, 5, 0, y, 62);
  w.box(paint, 152, 31, 7, 0, 219, 62);
  lettering(w, w.light, 'BAKERY', 18, 0, 219, 67);
  for (const side of [-1, 1]) {
    w.box(w.gold, 3, 28, 6, 73 * side, 219, 65);
    w.box(w.gold, 151, 3, 6, 0, 219 + 14 * side, 65);
    w.gem(w.gold, 5, 8, side * 58, 219, 67);
  }
  const gleam = new T.MeshBasicMaterial({
    color: 0xd9ffff,
    transparent: true,
    opacity: 0.083,
    depthWrite: false,
  });
  for (const x of [-144, 104]) {
    w.box(gleam, 7, 132, 2, x, 115, 36, -0.24);
    w.box(gleam, 2, 140, 2, x + 11, 115, 36, -0.24);
  }
  return w.finish();
}

function cake() {
  const w = workshop();
  const crumb = w.metal(0xaa422f, 12);
  crumb.specular.setHex(0x5e2722);
  const icing = w.metal(0xffdeb2, 13, 0.09);
  icing.specular.setHex(0x432725);
  w.spindle(w.brass, 36, 64, 10, 0, 44, 0);
  w.spindle(w.gold, 84, 42, 7, 0, 51, 0);
  w.hoop(w.gold, 82, 4, 0, 54, 0, true);
  w.spindle(crumb, 73, 73, 48, 0, 81, 0);
  w.spindle(icing, 74, 74, 8, 0, 79, 0);
  w.spindle(icing, 75, 76, 11, 0, 103, 0);
  for (let i = 0; i < 24; i++) {
    const a = (PI * i) / 12;
    const dip = 6 + 4 * (1 + cos(i * 4.71));
    w.add(new T.SphereGeometry(1, 9, 5).scale(10, dip, 5), icing, 72 * sin(a), 99, 72 * cos(a), 0, 0, a);
    w.add(new T.SphereGeometry(1, 9, 6).scale(10, 6, 7), icing, 71 * sin(a), 61, 71 * cos(a), 0, 0, a);
    if (i % 2) w.sphere(w.ruby, 7, 65 * sin(a), 111, 65 * cos(a));
  }
  w.hoop(icing, 72, 4.5, 0, 106, 0, true);
  const g = w.finish();
  g.position.z = 36;
  return { g, icing };
}

function candle(i: number) {
  const w = workshop();
  const wax = w.metal(0xffedc9, 12, 0.18);
  wax.specular.setHex(0x876250);
  w.spindle(wax, 6, 6, 41, 0, 20, 0);
  w.spindle(w.black, 1.2, 1.6, 8, 0, 44, 0);
  const path: Point[] = Array.from({ length: 24 }, (_, j) => [
    6 * sin(j * 0.87),
    j * 1.72,
    6 * cos(j * 0.87),
  ]);
  roll(w, i % 2 ? w.ruby : w.gold, path, 1.8, 35);
  const stick = w.finish();
  stick.position.set((i - 1.5) * 33, 109, i === 0 || i === 3 ? 36 : 54);

  const flame = workshop();
  const curve = [
    [0, 0],
    [6, 1],
    [9, 7],
    [7, 14],
    [3.4, 20],
    [0, 32],
  ].map(([x, y]) => new T.Vector2(x, y));
  const taper = new T.LatheGeometry(curve, 14);
  const coords = taper.getAttribute('position');
  for (let j = 0; j < coords.count; j++) {
    const y = coords.getY(j);
    coords.setX(j, coords.getX(j) + 0.009 * y * y - 0.145 * y);
  }
  flame.add(taper, new T.MeshBasicMaterial({ color: 0xff9623 }), 0, 0, 0);
  flame.add(new T.SphereGeometry(1, 9, 6).scale(5, 8, 5), flame.light, 0, 8, 6);
  const fire = flame.finish();
  fire.name = 'wick-' + i;
  fire.position.y = 44;
  const halo = haze(50, 0xff6b21);
  halo.position.set(0, 11, 13);
  fire.add(halo);
  stick.add(fire);
  // The pale second flame sits on the back glass, beyond the wicks.
  const reflection = new T.Mesh(
    new T.SphereGeometry(1, 12, 7).scale(4, 10, 3),
    new T.MeshBasicMaterial({ color: 0xffce6d, transparent: true, depthWrite: false }),
  );
  const shimmer = haze(46, 0xef6326);
  reflection.add(shimmer);
  stick.add(reflection);
  return {
    stick,
    seek(p: number) {
      const t = p - lights[i];
      const lean = sin(76 * t + i) * 0.143 + 0.077 * sin(43 * p);
      const flare = smoothstep(t, -0.003, 0.028);
      const size = flare * (1 + 0.32 * sin(PI * smoothstep(t, 0.004, 0.098)) + 0.065 * sin(t * 102));
      fire.visible = reflection.visible = t >= 0;
      fire.scale.set(flare, size, flare);
      fire.rotation.z = lean;
      halo.material.opacity = 0.66 + 0.176 * sin(86 * p + i);
      reflection.position.set(
        18 + 20 * (smoothstep(p, 0, 1) - 0.5),
        50 + sin(p * 46 + i),
        -36 - stick.position.z,
      );
      reflection.scale.setScalar(size);
      reflection.rotation.z = -0.55 * lean;
      reflection.material.opacity = 0.374 * flare;
      shimmer.material.opacity = 0.5 * flare;
      wax.emissiveIntensity = 0.11 + 0.34 * size;
    },
  };
}

function snowfall() {
  const crystal = new T.OctahedronGeometry(1);
  const flakes = new T.InstancedMesh(
    crystal,
    new T.MeshBasicMaterial({ color: 0xf0fbff, transparent: true, opacity: 0.8, depthWrite: false }),
    104,
  );
  flakes.frustumCulled = false;
  const frame = new T.Object3D();
  return {
    flakes,
    seek(p: number) {
      for (let i = 0; i < flakes.count; i++) {
        frame.position.set(
          ((i * 197) % 716) - 358 + 29 * sin(11 * p + i),
          413 - ((i * 357 + p * (321 + (i % 9) * 34)) % 584),
          ((i * 31) % 357) + 74,
        );
        const r = 0.58 + (i % 4) * 0.54;
        frame.scale.set(r, 1.46 * r, r);
        frame.rotation.z = i + 0.5 * sin(8 * p);
        frame.updateMatrix();
        flakes.setMatrixAt(i, frame.matrix);
      }
      flakes.instanceMatrix.needsUpdate = true;
    },
  };
}

export function fourCandles(): Miniature {
  const group = stand();
  const shop = windowFrame(),
    pastries = cake();
  const candles = lights.map((_, i) => candle(i));
  const snow = snowfall();
  const pool = haze(141, 0xff6f24);
  pool.position.set(0, 142, -27);
  group.add(shop, pastries.g, snow.flakes, pool, ...candles.map((c) => c.stick));
  return {
    group,
    tableau: 0.899,
    seek(p) {
      let heat = 0;
      for (const candle of candles) candle.seek(p);
      for (const t of lights) heat += smoothstep(p, t, t + 0.074);
      pool.material.opacity = 0.135 * heat;
      pastries.icing.emissiveIntensity = 0.05 + 0.049 * heat;
      snow.seek(p);
    },
  };
}
