import * as T from 'three';
import { lettering } from './CinemaEngraving';
import { workshop } from './CinemaSet';
import type { Miniature } from './Miniature';
import { shadow, table } from './MiniatureSet';

const { PI, sin, cos, exp } = Math;
const { smoothstep, lerp } = T.MathUtils;
const notch = 0.282;
function turning(path: number[][], angle = 0, arc = 2 * PI) {
  return new T.LatheGeometry(
    path.map(([r, h]) => new T.Vector2(r, h)),
    48,
    angle,
    arc,
  );
}

// The lower casting has an actual gap. Both halves use the same profile,
// so the fifth seal can replace the missing section of the sound bow.
export function cathedralBell() {
  const w = workshop();
  const bronze = w.metal(0x996038, 74, 0.15);
  bronze.side = T.DoubleSide;
  const patina = w.metal(0x25515b, 76, 0.08);
  patina.side = T.DoubleSide;
  const gold = w.metal(0xefae45, 76, 0.14);
  gold.side = T.DoubleSide;
  const shoulder = [
    [65, 64],
    [55, 80],
    [49, 116],
    [44, 137],
    [34, 150],
    [19, 155],
    [5, 155],
  ];
  const bow = [
    [77, 31],
    [84, 35],
    [83, 42],
    [72, 52],
    [65, 64],
  ];
  const accent = [
    [84, 37],
    [85, 41],
    [82, 45],
  ];
  const width = PI * 2 - 2 * notch;
  w.add(turning(shoulder), patina, 0, 0, 0);
  w.add(turning(bow, notch, width), bronze, 0, 0, 0);
  w.add(turning(accent, notch, width), gold, 0, 0, 0);
  for (const [r, h] of [
    [65, 65],
    [58, 78],
    [50, 111],
    [45, 136],
    [35, 149],
  ])
    w.hoop(w.gold, r, 2.7, 0, h, 0, true);
  w.spindle(w.brass, 11, 20, 15, 0, 159, 0);
  w.hoop(w.gold, 18, 4, 0, 166, 0);
  const light = new T.MeshBasicMaterial({ color: 0xffcc79 });
  for (let i = 0; i < 16; i++) {
    const a = (i * PI) / 8;
    w.gem(i % 2 ? gold : light, 5, i % 2 ? 8 : 14, 53 * sin(a), 94, 53 * cos(a));
  }
  const body = w.finish();
  const seal = workshop();
  seal.add(turning(bow, -notch, notch * 2), gold, 0, 0, 0);
  seal.add(turning(accent, -notch, notch * 2), gold, 0, 0, 0);
  seal.add(new T.CylinderGeometry(19, 19, 12, 6), gold, 0, 47, 84, 0, PI / 2);
  seal.add(new T.CylinderGeometry(15, 15, 12, 6), w.black, 0, 47, 86, 0, PI / 2);
  lettering(seal, w.light, 'V', 18, 0, 47, 94);
  const key = seal.finish();
  body.add(key);
  const hammer = workshop();
  hammer.spindle(w.black, 6, 5, 116, 0, -58, 0);
  hammer.sphere(w.gold, 16, 0, -118, 0);
  hammer.spindle(w.brass, 8, 5, 17, 0, -135, 0);
  const clapper = hammer.finish();
  clapper.position.y = 148;
  body.add(clapper);
  const hinge = new T.Group();
  hinge.position.y = 176;
  body.position.y = -176;
  hinge.add(body);
  const beam = workshop();
  const walnut = beam.metal(0x4e2232, 21);
  for (const side of [-1, 1]) {
    beam.box(walnut, 28, 202, 42, side * 122, 103, 0);
    beam.box(w.gold, 34, 6, 50, side * 122, 18, 0);
    beam.box(w.brass, 46, 12, 65, side * 122, 7, 0);
    beam.box(w.brass, 33, 15, 47, side * 122, 171, 0);
    beam.box(w.gold, 5, 123, 5, side * 122, 93, 22);
    beam.gem(bronze, 21, 33, side * 122, 210, 0);
    beam.gem(light, 7, 12, side * 122, 173, 24);
  }
  beam.box(walnut, 324, 27, 46, 0, 194, 0);
  beam.box(w.gold, 329, 6, 50, 0, 208, 0);
  beam.add(new T.CylinderGeometry(7, 7, 283, 12), bronze, 0, 176, 0, PI / 2);
  const lamps = [-1, 0, 1].map((i) => {
    const mat = new T.MeshBasicMaterial({ color: 0xffcc79 });
    beam.hoop(w.gold, 11, 2, 35 * i, 194, 24);
    beam.gem(mat, 8, 10, 35 * i, 194, 24);
    return mat;
  });
  const tower = beam.finish();
  tower.add(hinge);
  return { tower, hinge, key, light, lamps, clapper };
}

export function toll(repair = false): Miniature {
  const group = table();
  const { tower, hinge, key, light, lamps, clapper } = cathedralBell();
  group.add(tower);
  shadow(group, 76).scale.x = 1.86;
  key.visible = repair;
  return {
    group,
    tableau: repair ? 0.616 : 0.813,
    seek(p) {
      if (repair) {
        const glide = smoothstep(p, 0.091, 0.573);
        const fit = smoothstep(p, 0.592, 0.806);
        const travel = 1 - glide;
        // Roll onto the centreline first, then slide straight into the slot.
        key.position.set(-95 * travel, 33 * travel + 20 * sin(glide * PI), 56 * (1 - fit) - 11 * travel);
        key.rotation.z = travel * 0.63;
        tower.rotation.y = -0.231 + 0.3 * p;
        const snap = exp(-(((p - 0.806) / 0.041) ** 2));
        hinge.rotation.x = 0.035 * snap;
        light.color.setHex(0xffcc79).multiplyScalar(0.23 + 0.42 * fit + 0.35 * snap);
        for (let i = 0; i < 3; i++)
          lamps[i].color.setHex(0xffcc79).multiplyScalar(i === 2 ? 0.05 + 0.95 * fit : 0.71);
        return;
      }
      // The last swing is aimed at the open notch. It stops dead when the
      // striker hits the broken edge. Only the first two lamps stay alight.
      let arc = 0;
      let ring = 0;
      for (let i = 0; i < 3; i++) {
        const t = p - (0.214 + i * 0.273);
        const wait = smoothstep(t, -0.14, 0);
        const impact = wait * exp(-Math.max(t, 0) * (i === 2 ? 75 : 16));
        const echo = Math.max(0, t);
        arc += (i === 1 ? -1 : 1) * impact * cos(echo * 27);
        ring += impact;
        lamps[i].color
          .setHex(i === 2 ? 0xff6644 : 0xffcc79)
          .multiplyScalar(0.061 + (i === 2 ? impact : smoothstep(t, 0, 0.079) * 0.91));
      }
      const front = smoothstep(p, 0.56, 0.68);
      hinge.rotation.x = arc * -0.22;
      hinge.rotation.z = -arc * 0.23 * (1 - front);
      clapper.rotation.x = -arc * lerp(0.35, 0.58, front);
      clapper.rotation.z = arc * 0.61 * (1 - front);
      tower.rotation.y = 0.196 - 0.37 * p;
      light.color.setHex(0xffcc79).multiplyScalar(0.21 + ring * 0.78);
    },
  };
}
