import * as T from 'three';
import { workshop, stageProp } from './CinemaSet';
import { incise } from './CinemaEngraving';
import { table, shadow } from './MiniatureSet';
import type { Miniature } from './Miniature';
import { branch, livingLeaf, pear, sprig } from './Orchard';

const { PI, sin, cos } = Math;
const { smoothstep } = T.MathUtils;

function tree() {
  const w = workshop();
  const bark = w.metal(0x63301b, 26);
  const green = w.metal(0x4c8b3d, 23, 0.115);
  const left: [number, number, number][] = [
    [-65, 144, 0],
    [-98, 165, 0],
    [-129, 175, -7],
    [-157, 164, -13],
  ];
  const right: [number, number, number][] = [
    [0, 157, 0],
    [61, 171, -7],
    [112, 148, -15],
    [154, 161, -8],
  ];
  branch(
    w,
    bark,
    [
      [-132, 7, 0],
      [-111, 52, -19],
      [-132, 112, 0],
      [-110, 176, 1],
      [-89, 195, 22],
    ],
    17,
  );
  branch(w, bark, [[-114, 88, 1], [-74, 132, 0], [-30, 159, 0], [0, 157, 0], ...right.slice(1)], 10);
  branch(w, bark, left, 7);
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2;
    branch(
      w,
      bark,
      [
        [-130, 32, 0],
        [-130 + 27 * cos(a), 8, 22 * sin(a)],
        [-130 + 61 * cos(a), 3, 50 * sin(a)],
      ],
      7,
    );
  }
  for (let i = 0; i < 5; i++) sprig(w, green, -123 - i * 7, 153 + i * 8, 1, 57, 1.92 - 0.41 * i);
  for (let i = 0; i < 2; i++)
    w.add(new T.TorusGeometry(12, 2, 5, 18), w.ivory, -67 + i * 10, 140 + i * 6, 0, 0, 0, PI / 2);
  const group = w.finish();
  // Two half rings keep their gold inlay even after the graft gives way.
  const band = [-1, 1].map((side) => {
    const b = workshop();
    b.add(new T.CylinderGeometry(17, 17, 29, 24, 1, false, 0, PI), b.gold, 0, 0, 0, -PI / 2);
    for (const x of [-12, 12])
      b.add(new T.TorusGeometry(17, 2, 6, 24, PI), b.brass, side * x, 0, 0, 0, PI / 2, PI / 2);
    const ring = b.finish();
    ring.rotation.x = side === 1 ? 0 : PI;
    group.add(ring);
    return ring;
  });
  const bead = workshop();
  bead.gem(bead.ruby, 9, 12, 0, 0, 0);
  const pin = bead.finish();
  group.add(pin);
  const trace = new T.MeshBasicMaterial({ color: 0xffdf64 });
  const paths = [
    incise(
      group,
      trace,
      [
        [-45, 157, 17],
        [-29, 159, 12],
        [0, 157, 12],
        [61, 171, 3],
        [112, 148, -3],
        [154, 161, 5],
      ],
      1.7,
    ),
    incise(
      group,
      trace,
      [
        [-45, 157, 17],
        [-73, 137, 10],
        [-107, 101, 9],
        [-126, 100, 13],
        [-132, 114, 18],
        [-126, 146, 21],
        [-112, 174, 22],
        [-89, 194, 39],
      ],
      1.7,
    ),
  ];
  const leaves = [
    [-12, 152, 0.39],
    [41, 165, -0.175],
    [74, 165, -1.08],
    [107, 148, 2.45],
    [136, 150, -0.55],
  ].map(([x, y, a], i) => {
    const leaf = livingLeaf();
    leaf.leaf.position.set(x, y, i < 2 ? 1 : -1);
    leaf.leaf.rotation.z = a;
    group.add(leaf.leaf);
    return leaf;
  });
  return {
    group,
    seek(pulse: number, split: number) {
      const distal = smoothstep(split, 0, 0.75);
      const ground = smoothstep(split, 0.84, 1);
      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? 1 : -1;
        const fall = Math.min(1, split / 0.84);
        const kick = sin(ground * PI);
        band[i].position.set(
          -56 + side * 19 * split + 11 * (1 - fall),
          155 + side * 31 * sin(PI * fall) - 139 * fall * fall + 10 * kick,
          split * (33 + side * 12),
        );
        band[i].rotation.z = -side * split * PI * 1.03;
        paths[i](smoothstep(pulse, 0, 0.596));
      }
      pin.position.set(-45 - distal * 28, 155 - distal * 143, 19 + distal * 61);
      for (let i = 0; i < leaves.length; i++) {
        const f = (pulse - 0.139 * i) / 0.379;
        leaves[i].seek(f);
        leaves[i].leaf.rotation.x = -0.049 + 0.092 * sin(PI * pulse * 2 + i);
      }
    },
  };
}

// A cradle made from the Widow's two flight feathers. The pear settles
// between them on the second drop, with a small damped recoil.
function cradle() {
  const group = new T.Group();
  const wings = [-1, 1].map((side) => {
    const w = workshop();
    const dark = w.metal(0x183e3b, 21, 0.115);
    const violet = w.metal(0x414277, 36);
    for (let j = 0; j < 6; j++) {
      const a = 0.21 + j * 0.083;
      w.add(
        new T.OctahedronGeometry(1).scale(43, 9, 9),
        j % 2 ? violet : dark,
        side * 37,
        7 + j * 1.3,
        34 - j * 12,
        side * a,
      );
      w.box(w.gold, 59, 1.5, 2, side * 38, 8 + j * 1.3, 40 - j * 12, side * a);
    }
    w.spindle(dark, 21, 29, 13, side * 24, -2, 0, 10);
    w.hoop(w.gold, 26, 3, side * 24, -1, 0, true);
    const wing = w.finish();
    group.add(wing);
    return wing;
  });
  group.position.set(19, 11, 29);
  return {
    group,
    seek(p: number) {
      const close = smoothstep(p, 0.581, 0.813) - 0.097 * sin(smoothstep(p, 0.813, 0.956) * PI);
      for (let i = 0; i < 2; i++) wings[i].rotation.z = (i ? 1 : -1) * (0.189 + close * 0.596);
    },
  };
}

export function graft(mode: 'drop' | 'pulse' | 'catch'): Miniature {
  const group = table();
  const wood = tree();
  group.add(wood.group);
  const fruit = pear();
  fruit.scale.setScalar(1.42);
  group.add(fruit);
  shadow(group, 58).position.set(-120, 0.7, -1);
  const patch = shadow(group, 37);
  patch.position.set(14, 0.7, 19);
  if (mode === 'pulse')
    return {
      group,
      tableau: 0.92,
      seek(p) {
        wood.seek(smoothstep(p, 0.09, 0.896), 0);
        fruit.position.set(5 + 6 * sin(PI * p * 2), 104, 4);
        fruit.rotation.z = sin(p * PI * 2) * 0.126;
      },
    };
  if (mode === 'drop') {
    // A rook can clear this rank in a single move. Its glass finish
    // foreshadows the forecast engine beyond the gates.
    const rook = stageProp('glassRook');
    rook.scale.setScalar(0.331);
    group.add(rook);
    return {
      group,
      tableau: 0.616,
      seek(p) {
        const dodge = smoothstep(p, 0.098, 0.413);
        const fall = smoothstep(p, 0.391, 0.683);
        const bounce = smoothstep(p, 0.683, 0.872);
        const lift = sin(PI * bounce);
        rook.position.set(120 * dodge, 27.4 + 11 * sin(dodge * PI), 0);
        rook.rotation.z = -0.16 * sin(PI * dodge);
        wood.seek(0, 0);
        fruit.position.set(3 + 24 * bounce, 104 - 68 * fall * fall + 17 * lift, 5 + 24 * fall);
        fruit.rotation.z = 0.13 * sin(8 * p * PI) * (1 - fall) - 1.272 * bounce;
        patch.position.x = fruit.position.x;
        patch.material.opacity = 0.25 + 0.35 * fall - 0.13 * lift;
      },
    };
  }
  const arms = cradle();
  group.add(arms.group);
  return {
    group,
    tableau: 0.868,
    seek(p) {
      const split = smoothstep(p, 0.169, 0.586);
      const fall = smoothstep(p, 0.416, 0.733);
      const settle = smoothstep(p, 0.733, 0.905);
      wood.seek(1 - split, split);
      arms.seek(p);
      fruit.position.set(4 + fall * 13, 104 - 47 * fall * fall + 6 * sin(PI * settle), 6 + 24 * fall);
      fruit.rotation.z = fall * 0.187 - 0.087 * settle;
    },
  };
}
