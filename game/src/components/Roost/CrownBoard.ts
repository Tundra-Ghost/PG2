import * as T from 'three';
import { workshop } from './CinemaSet';
import type { Miniature } from './Miniature';
import { shadow } from './MiniatureSet';

const { sin, cos, PI } = Math;
const { smoothstep, lerp } = T.MathUtils;

function blackKing() {
  const w = workshop();
  const onyx = w.metal(0x151124, 79, 0.18);
  onyx.specular.setHex(0x817ea8);
  const points = [
    [0, 0],
    [42, 0],
    [43, 6],
    [38, 13],
    [39, 19],
    [32, 26],
    [25, 31],
    [17, 66],
    [15, 88],
    [21, 109],
    [31, 117],
    [32, 124],
    [21, 132],
    [25, 146],
    [0, 146],
  ];
  const stone = new T.LatheGeometry(
    points.map(([x, y]) => new T.Vector2(x, y)),
    32,
  );
  w.add(stone, onyx, 0, 0, 0);
  for (const [r, y] of [
    [42, 5],
    [39, 16],
    [30, 27],
    [24, 111],
    [30, 124],
    [23, 145],
  ])
    w.hoop(w.gold, r, 2.25, 0, y, 0, true);
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4;
    w.gem(w.gold, 5, 13, 25 * sin(a), 149, 25 * cos(a));
  }
  w.box(w.gold, 8, 32, 8, 0, 165, 0);
  w.box(w.gold, 26, 7, 8, 0, 170, 0);
  w.gem(w.ruby, 11, 18, 0, 118, 30);
  w.gem(w.light, 4, 9, 0, 118, 38);
  const king = w.finish();
  // The contact point is the edge of the base, not the centre of the king.
  king.position.x = -42;
  const pivot = new T.Group();
  pivot.position.set(-57, 1, -17);
  pivot.add(king);
  return pivot;
}

function flake() {
  const w = workshop();
  const frost = new T.MeshBasicMaterial({ color: 0xb9f9ff });
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3;
    w.box(frost, 3, 33, 3, 16 * sin(a), 16 * cos(a), 0, -a);
    for (const side of [-1, 1]) {
      w.box(
        frost,
        2.8,
        14,
        3,
        21 * sin(a) + 5 * side * cos(a),
        21 * cos(a) - 5 * side * sin(a),
        0,
        -a - 0.84 * side,
      );
    }
    w.gem(w.light, 3, 4, 33 * sin(a), 33 * cos(a), 0);
  }
  w.hoop(frost, 11, 1.8, 0, 0, 0);
  return w.finish();
}

function roof() {
  const w = workshop();
  const steel = w.metal(0x252747, 28);
  steel.specular.setHex(0x382651);
  const gold = new T.MeshBasicMaterial({ color: 0xffc35f });
  const glow = new T.MeshBasicMaterial({ color: 0x8bccff });
  w.box(w.black, 425, 10, 202, 0, -61, 0);
  w.box(w.gold, 428, 3, 206, 0, -66, 0);
  for (let i = 0; i < 9; i++) {
    const x = -183 + i * 46;
    w.box(steel, 40, 40, 56, x, -37, 24);
    for (let j = -1; j <= 1; j++) {
      for (let k = 0; k < 3; k++)
        w.box((j + i + k) % 3 === 0 ? glow : gold, 7, 5, 3, x + 11 * j, -47 + 9 * k, 53);
    }
  }
  for (const side of [-1, 1]) {
    const x = side * 208;
    w.box(w.brass, 13, 52, 201, x, -31, 0);
    w.box(w.gold, 19, 7, 207, x, -8, 0);
    w.box(steel, 10, 7, 207, x, -1, 0);
  }
  w.box(w.brass, 410, 9, 10, 0, -7, -102);
  for (let i = -3; i < 3; i++) {
    for (const z of [-65, 0]) {
      const x = i * 66 + 33;
      w.box(w.brass, 66, 12, 65, x, -9, z);
      w.box((i + (z === 0 ? 1 : 0)) % 2 ? w.ivory : w.black, 64, 6, 63, x, -3, z);
    }
  }
  const group = w.finish();
  group.position.set(0, -58, 282);
  const last = Array.from({ length: 6 }, (_, i) => {
    const tile = workshop();
    const red = new T.MeshBasicMaterial({ color: 0xff2033 });
    tile.box(w.brass, 65, 11, 64, 0, -9, 0);
    tile.box(i % 2 ? w.black : w.ivory, 64, 6, 63, 0, -3, 0);
    const slab = tile.finish();
    const lip = workshop();
    for (const side of [-1, 1]) {
      lip.box(red, 64, 2, 4, 0, 1, side * 30);
      lip.box(red, 4, 2, 64, side * 30, 1, 0);
    }
    const warning = lip.finish();
    slab.add(warning);
    group.add(slab);
    return { slab, warning };
  });
  const traffic = Array.from({ length: 2 }, (_, j) => {
    const cars = workshop();
    for (let k = 0; k < 5; k++) {
      const x = (k - 2) * 65;
      cars.box(j === 0 ? gold : glow, 13, 3, 6, x, 0, 0);
      cars.box(w.ruby, 6, 3, 6, x + (j === 0 ? 11 : -11), 0, 0);
    }
    const lane = cars.finish();
    group.add(lane);
    return lane;
  });
  return { group, last, traffic };
}

// Follow one snowflake across the confrontation. The front rank is six
// separate tiles. They give way two at a time, as the Crown breaks pairs.
export function summit(cut: 'wait' | 'break' | 'fall'): Miniature {
  const { group, last, traffic } = roof();
  const king = blackKing();
  const shade = shadow(group, 49);
  shade.position.x = -99;
  shade.position.z = -17;
  const star = flake();
  const ring = new T.Mesh(
    new T.RingGeometry(30, 33, 36),
    new T.MeshBasicMaterial({ color: 0xaffaff, transparent: true, depthWrite: false }),
  );
  ring.position.set(29, 3, 64);
  ring.rotation.x = -PI / 2;
  group.add(king, star, ring);
  return {
    group,
    tableau: cut === 'wait' ? 0.814 : cut === 'break' ? 0.669 : 0.69,
    seek(p) {
      const fall = cut === 'fall' ? smoothstep(p, 0.094, 0.548) : 0;
      const rattle = cut === 'fall' ? sin(PI * smoothstep(p, 0.548, 0.738)) : 0;
      const impact = cut === 'break' ? smoothstep(p, 0.085, 0.312) : 0;
      const air = cut === 'wait' ? smoothstep(p, 0.012, 0.492) : 1;
      const melt = cut === 'break' ? smoothstep(p, 0.312, 0.453) : 0;
      king.rotation.z = -PI * 0.5 * fall + 0.094 * rattle;
      shade.position.x = -99 + 123 * fall;
      shade.scale.set(1 + 0.84 * fall, 1 - 0.46 * fall, 1);
      star.visible = cut !== 'fall' && melt < 1;
      star.position.set(lerp(93, 29, air), lerp(174, 106, air) - 102 * impact, lerp(9, 64, air));
      star.rotation.set(
        -PI * 0.5 * impact,
        0.12 * cos(PI * air),
        2.16 * air + 1.87 * impact - 0.117 * (cut === 'wait' ? p : 1),
      );
      star.scale.setScalar(1 - 0.973 * melt);
      const expand = smoothstep(p, 0.312, 0.58);
      ring.visible = cut === 'break' && expand > 0 && expand < 1;
      ring.scale.setScalar(0.36 + 1.51 * expand);
      ring.material.opacity = 1 - expand;
      for (let j = 0; j < last.length; j++) {
        const { slab, warning } = last[j];
        const order = Math.floor(Math.abs(j - 2.5));
        const drop = smoothstep(p, 0.414 + order * 0.144, 0.637 + order * 0.144);
        const split = cut === 'break' ? drop : 0;
        slab.visible = cut !== 'fall' && split < 1;
        warning.visible = cut === 'break' && p > 0.257 + order * 0.117;
        slab.position.set(j * 66 - 165, -51 * split * split, 65 + 13 * split);
        slab.rotation.set(split * 1.17, (j % 2 ? 1 : -1) * split * 0.414, split * 0.397);
        slab.scale.setScalar(1 - 0.929 * split);
      }
      const stop = cut === 'fall' ? smoothstep(p, 0.516, 0.588) : 0;
      for (let j = 0; j < 2; j++) {
        const lane = traffic[j];
        lane.position.set(
          (j ? 1 : -1) * (145 * Math.min(p, cut === 'fall' ? 0.548 : 1) - 72),
          -53,
          70 + 13 * j,
        );
        lane.scale.y = 1 - stop * 0.99;
        lane.visible = stop < 1;
      }
    },
  };
}
