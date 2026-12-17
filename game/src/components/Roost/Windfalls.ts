import * as T from 'three';
import { workshop, stageProp } from './CinemaSet';
import { incise, lettering } from './CinemaEngraving';
import { table, shadow } from './MiniatureSet';
import type { Miniature } from './Miniature';
import { branch, sprig } from './Orchard';

const { PI, sin, cos } = Math;
const { smoothstep } = T.MathUtils;

function bud(occupied: boolean) {
  const w = workshop();
  const root = w.metal(0x712220, 27);
  const green = w.metal(0x48833c);
  const warning = new T.MeshBasicMaterial({ color: 0xff3445 });
  for (const side of [-1, 1]) {
    w.box(warning, 56, 2, 4, 0, 1, side * 26);
    w.box(warning, 4, 2, 52, side * 26, 1, 0);
  }
  w.hoop(warning, 20, 2, 0, 2, 0, true);
  const patch = w.finish();
  const shoot = workshop();
  branch(
    shoot,
    root,
    [
      [0, 1, 0],
      [-4, 23, -3],
      [4, 38, 0],
      [0, 52, 0],
    ],
    5,
  );
  sprig(shoot, green, -2, 15, -1, 33, 1.05);
  sprig(shoot, green, 3, 27, -1, 27, -1.02);
  shoot.spindle(warning, 0.32, 8, 31, 0, 66, 0, 6);
  const stem = shoot.finish();
  patch.add(stem);
  const petals = Array.from({ length: 5 }, (_, i) => {
    const bloom = workshop();
    bloom.gem(i % 2 ? shoot.ruby : warning, 8, 17, 0, 14, 0);
    const petal = bloom.finish();
    petal.position.set(5 * sin((i * 2 * PI) / 5), 45, 5 * cos((i * 2 * PI) / 5));
    petal.rotation.order = 'YXZ';
    petal.rotation.y = (i * 2 * PI) / 5;
    stem.add(petal);
    return petal;
  });
  return {
    patch,
    seek(p: number, approach: number) {
      const open = smoothstep(p, 0.413, 0.609);
      const strike = smoothstep(p, 0.706, 0.84);
      const release = smoothstep(p, 0.84, 0.969);
      patch.scale.setScalar(approach);
      const clear = occupied ? smoothstep(p, 0.507, 0.655) : 1;
      stem.visible = clear > 0;
      stem.scale.y = clear * (0.17 + open * 0.211 + strike * 0.75 - release * 0.433);
      for (const petal of petals) petal.rotation.x = 0.146 + open * 1.38 - strike * 1.29 + release * 0.58;
      warning.color.setHex(0xff2437).multiplyScalar(0.83 + 0.67 * (strike - release));
    },
  };
}

// One seed claims its two neighbouring squares. Like the normal encounter,
// the roots telegraph danger on red tiles, wait for a move, then strike.
export function shoots(): Miniature {
  const group = table();
  const crack = new T.MeshBasicMaterial({ color: 0x560e2d });
  const patches = [-1, 0, 1].map((i) => {
    const flower = bud(i === 1);
    flower.patch.position.x = i * 60;
    group.add(flower.patch);
    return flower;
  });
  const fractures = [-1, 1].map((side) =>
    incise(
      group,
      crack,
      [
        [0, 3, 0],
        [10 * side, 3, 11],
        [25 * side, 3, -8],
        [39 * side, 3, -3],
        [54 * side, 3, -19],
        [76 * side, 3, -4],
      ],
      2.64,
    ),
  );
  const pawn = stageProp('pawn');
  pawn.scale.setScalar(0.333);
  group.add(pawn);
  const shade = shadow(group, 21);
  return {
    group,
    tableau: 0.855,
    seek(p) {
      const escape = smoothstep(p, 0.419, 0.694);
      pawn.position.set(60, 27.4 + 21 * sin(PI * escape), 60 * escape);
      pawn.rotation.x = sin(PI * escape) * 0.235;
      shade.position.set(60, 0.9, pawn.position.z);
      for (let i = 0; i < 2; i++) fractures[i](smoothstep(p, 0.075 + i * 0.065, 0.284 + i * 0.065));
      patches[1].seek(p, smoothstep(p, 0.115, 0.254));
      patches[0].seek(p, smoothstep(p, 0.239, 0.357));
      patches[2].seek(p, smoothstep(p, 0.306, 0.424));
    },
  };
}

function gate(side: number) {
  const w = workshop();
  const green = w.metal(0x36723e, 33, 0.091);
  const vine = w.metal(0x48621e, 21);
  w.box(w.brass, 158, 11, 9, side * 79, 12, 0);
  w.box(w.gold, 158, 9, 11, side * 79, 117, 0);
  w.box(w.brass, 154, 8, 12, side * 78, 103, 0);
  for (let i = 0; i < 7; i++) {
    const x = side * (11 + i * 23);
    w.spindle(w.gold, 3, 5, 126, x, 69, 0, 8);
    w.gem(w.gold, 8, 17, x, 136, 0);
    w.gem(w.brass, 6, 13, x, 61, 0);
  }
  for (let j = 0; j < 3; j++) w.hoop(w.gold, 21, 2.8, side * (34 + j * 46), 36, 4);
  branch(
    w,
    vine,
    [
      [0, 9, 5],
      [39 * side, 69, 8],
      [64 * side, 47, 8],
      [102 * side, 83, 10],
      [133 * side, 76, 11],
      [156 * side, 112, 7],
    ],
    4,
  );
  for (let i = 0; i < 5; i++) sprig(w, green, side * (35 + i * 26), 53 + i * 7, 9, 28, i % 2 ? 0.93 : -0.83);
  const door = w.finish();
  door.position.set(-side * 155, 40, -68);
  return door;
}

export function gates(): Miniature {
  const group = table();
  const w = workshop();
  const green = w.metal(0x183f3e, 27);
  green.specular.setHex(0x354c6b);
  for (let j = 0; j < 3; j++) {
    w.box(j % 2 ? green : w.black, 407 - j * 21, 14, 62, 0, 7 + j * 14, 70 - j * 58);
    w.box(w.gold, 407 - j * 21, 3, 4, 0, 12 + j * 14, 101 - j * 58);
  }
  for (const side of [-1, 1]) {
    w.box(green, 37, 197, 36, side * 171, 103, -68);
    w.spindle(w.gold, 29, 24, 13, side * 171, 202, -68, 8);
    w.gem(w.gold, 18, 31, side * 171, 222, -68);
    for (let i = 0; i < 5; i++) w.box(i === 1 ? w.black : w.light, 12, 8, 2, side * 171, 79 + 23 * i, -49);
  }
  w.box(w.brass, 315, 41, 18, 0, 207, -68);
  w.box(green, 301, 34, 19, 0, 207, -67);
  lettering(w, w.light, 'EXCHANGE', 24, 0, 207, -56);
  const left = gate(1),
    right = gate(-1);
  group.add(w.finish(), left, right);
  const nut = new T.SphereGeometry(1, 8, 9);
  const position = nut.getAttribute('position');
  for (let j = 0; j < position.count; j++) {
    const y = position.getY(j);
    const scale = 1 - y * 0.29;
    position.setXYZ(j, position.getX(j) * scale * 6, y * 11, position.getZ(j) * scale * 4);
  }
  nut.computeVertexNormals();
  const almonds = new T.InstancedMesh(nut, w.metal(0xe39b4e, 24, 0.085), 36);
  almonds.frustumCulled = false;
  const o = new T.Object3D();
  group.add(almonds);
  return {
    group,
    tableau: 0.614,
    seek(p) {
      const start = smoothstep(p, 0.082, 0.279);
      const spring = smoothstep(p, 0.279, 0.481);
      left.rotation.y = -start * 1.35 + 0.169 * sin(spring * PI);
      right.rotation.y = -left.rotation.y;
      for (let i = 0; i < almonds.count; i++) {
        const travel = smoothstep(p, 0.219 + 0.009 * i, 0.672 + 0.009 * i);
        const t = (i % 5 === 0 ? 1.999 : 3.999) * travel;
        const step = Math.floor(t);
        const f = t - step;
        const x = (i % 2 ? 1 : -1) * (7 + ((i * 43) % 69)) * (1 + t * 0.106);
        const z = -73 + 44 * t - (27 + 14 * cos(i * 2.39)) * Math.max(0, t - 3) + sin(1.46 * i + t) * 7;
        const flight =
          step === 0 ? (62 + 74 * sin(2.4 * i) ** 2) * (1 - f * f) : (31 - step * 6) * sin(f * PI);
        const y = 49 - 14 * T.MathUtils.clamp(t - 1, 0, 2) + flight;
        const rest = smoothstep(travel, 0.75, 1);
        o.position.set(x, y, z);
        o.rotation.set(
          sin(i + 3 * t) * (1 - rest),
          t - i * 0.51,
          4 * PI * smoothstep(t, 0, 4) + PI * 0.5 + sin(i) * (1 - rest),
          'YXZ',
        );
        o.scale.setScalar(smoothstep(t, 0, 0.17));
        o.updateMatrix();
        almonds.setMatrixAt(i, o.matrix);
      }
      almonds.instanceMatrix.needsUpdate = true;
    },
  };
}
