import * as T from 'three';
import { workshop } from './CinemaSet';

// The Exchange and the pharmacy bought the same signwriter's lettering.
// Tool paths join pins on a 3 by 5 grid, from the top left, one row at a
// time. A space lifts the cutter. No texture loading or platform font drift.
//      A B C
//      D E F
//      G H I
//      J K L
//      M N O
const pins: Record<string, string> = {
  A: 'MDBFO GI',
  B: 'MABFH HLNM GH',
  C: 'CBDJNO',
  D: 'MABFLNM',
  E: 'CAMO GH',
  F: 'CAM GI',
  G: 'CAMOIH',
  H: 'AM CO GI',
  I: 'AC BN MO',
  J: 'ACLNJ',
  K: 'AM GC GO',
  L: 'AMO',
  M: 'MAHCO',
  N: 'MAOC',
  O: 'ACOMA',
  P: 'MACIG',
  Q: 'ACOMA KO',
  R: 'MACIG HO',
  S: 'CAGIOM',
  T: 'AC BN',
  U: 'AMOC',
  V: 'AJNLC',
  W: 'AMHOC',
  X: 'AO CM',
  Y: 'AHC HN',
  Z: 'ACMO',
  0: 'ACOMA',
  1: 'DBN MO',
  2: 'ACIGMO',
  3: 'ACOM GI',
  4: 'AGI CO',
  5: 'CAGIOM',
  6: 'CAMOIG',
  7: 'ACN',
  8: 'ACOMA GI',
  9: 'IGACOM',
};

export function lettering(
  shop: ReturnType<typeof workshop>,
  paint: T.Material,
  message: string,
  size: number,
  x: number,
  y: number,
  z: number,
) {
  const length = message.length;
  const pitch = size * 0.84,
    pen = size * 0.094;
  for (let i = 0; i < length; i++) {
    if (message[i] === ' ') continue;
    const left = x + (i - (length - 1) / 2) * pitch;
    const paths = pins[message[i]];
    for (const path of paths.split(' ')) {
      let px = 0,
        py = 0;
      for (let j = 0; j < path.length; j++) {
        const pin = path.charCodeAt(j) - 65;
        const cx = left + ((pin % 3) - 1) * size * 0.28,
          cy = y + (2 - Math.floor(pin / 3)) * size * 0.25;
        if (j > 0)
          shop.box(
            paint,
            Math.hypot(cx - px, cy - py) + pen * 0.9,
            pen,
            pen * 0.5,
            (px + cx) / 2,
            (py + cy) / 2,
            z,
            Math.atan2(cy - py, cx - px),
          );
        px = cx;
        py = cy;
      }
    }
  }
}

// Absolute-time engraving for propagating cracks and the assistant's mark.
// Every segment is built once with an off-centre pivot at its starting tip.
export function incise(
  parent: T.Group,
  paint: T.Material,
  points: [number, number, number][],
  width: number,
) {
  const segments: { mark: T.Mesh; length: number; start: number }[] = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const v = new T.Vector3(...points[i - 1]);
    const aim = new T.Vector3(...points[i]).sub(v);
    const length = aim.length();
    const mark = new T.Mesh(
      new T.CylinderGeometry(width, width, length + 0.4, 5).translate(0, length / 2, 0),
      paint,
    );
    mark.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), aim.normalize());
    mark.position.copy(v);
    segments.push({ mark, length, start: total });
    total += length;
    parent.add(mark);
  }
  return (p: number) => {
    for (const { mark, length, start } of segments) {
      const progress = (p * total - start) / length;
      mark.visible = progress > 0;
      mark.scale.y = T.MathUtils.clamp(progress, 0.001, 1);
    }
  };
}
