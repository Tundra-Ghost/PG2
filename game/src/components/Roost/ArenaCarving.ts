import * as T from 'three';
import { enamel, bronze, gilt, mill } from '../Board3D/silversmith';
import type { Kind } from './types';

// Campaign colours are engraved onto the same silhouette as the classic
// figure. Every setting, bridle and feather is part of that one draw.
export function inlay(original: T.BufferGeometry, kind: Kind, white: boolean) {
  const { add, oval, wire, finish } = mill();
  const jewel = enamel(white ? 0x00b6ac : 0xe91845, 0.28);
  const sides = [1, -1];
  function mounting(y: number, z: number, side: number, r = 0.072) {
    add(new T.BoxGeometry(r * 1.24, r * 1.24, 0.018).rotateZ(0.785), gilt, 0, y, z * side);
    add(new T.OctahedronGeometry(r * 0.68).scale(1, 1.19, 0.66), jewel, 0, y, side * (z + 0.012));
  }
  if (kind === 'pawn') {
    wire(gilt, 0.185, 0.24, 0.012);
    mounting(0.428, 0.183, 1, 0.046);
  } else if (kind === 'knight') {
    for (const s of sides) {
      const path = new T.CatmullRomCurve3([
        new T.Vector3(0.267, 0.741, s * 0.094),
        new T.Vector3(0.148, 0.614, s * 0.136),
        new T.Vector3(-0.02, 0.548, s * 0.165),
        new T.Vector3(-0.212, 0.706, s * 0.092),
      ]);
      add(new T.TubeGeometry(path, 13, 0.012, 5, false), gilt);
      add(new T.OctahedronGeometry(0.039), jewel, 0.078, 0.846, s * 0.147);
    }
    mounting(0.376, 0.173, 1);
  } else if (kind === 'rook') {
    wire(gilt, 0.247, 0.324, 0.016);
    for (const s of sides) mounting(0.324, 0.252, s, 0.061);
  } else {
    const y = kind === 'king' ? 0.636 : kind === 'queen' ? 0.574 : 0.502;
    const count = kind === 'bishop' ? 2 : 3;
    for (const s of sides)
      for (let i = 0; i < count; i++) {
        oval(
          i % 2 ? bronze : gilt,
          s * (0.097 + i * 0.036),
          y + 0.002 + i * 0.041,
          0.105,
          0.035,
          0.115 - i * 0.009,
          0.019,
          -s * (0.83 + i * 0.095),
          8,
        );
      }
    // A cast mount embraces the narrow shaft and secures the two wings.
    oval(bronze, 0, y, 0.105, 0.085, 0.072, 0.039);
    mounting(y, 0.14, 1);
    if (kind === 'king') {
      add(new T.OctahedronGeometry(0.045), jewel, 0, 1.289, 0.052);
      // The maker's mark hides on the reverse of the sovereign. Inspect
      // the piece from behind to see a pigeon carrying the route's seal.
      oval(bronze, 0, 0.538, -0.098, 0.11, 0.108, 0.046, 0, 18);
      add(new T.CylinderGeometry(0.108, 0.108, 0.02, 24).rotateX(Math.PI / 2), bronze, 0, 0.538, -0.133);
      add(
        new T.CylinderGeometry(0.094, 0.094, 0.008, 24).rotateX(Math.PI / 2),
        enamel(0x231d2b),
        0,
        0.538,
        -0.144,
      );
      const bird = new T.Shape();
      bird.moveTo(-0.09, -0.043);
      bird.lineTo(-0.036, -0.008);
      bird.bezierCurveTo(0.024, 0.004, 0.008, 0.068, 0.043, 0.058);
      bird.lineTo(0.083, 0.037);
      bird.lineTo(0.058, 0.032);
      bird.bezierCurveTo(0.06, -0.016, 0.024, -0.059, -0.045, -0.032);
      bird.closePath();
      add(
        new T.ExtrudeGeometry(bird, { depth: 0.02, bevelEnabled: false, curveSegments: 6 }).rotateY(Math.PI),
        gilt,
        0,
        0.538,
        -0.139,
      );
      add(new T.OctahedronGeometry(0.018), jewel, -0.078, 0.56, -0.155);
      oval(enamel(0x200c06), -0.039, 0.581, -0.157, 0.007, 0.007, 0.006, 0, 8);
    }
  }
  return finish(original);
}
