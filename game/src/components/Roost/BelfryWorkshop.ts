import * as T from 'three';
import { workshop } from './CinemaSet';

export type Point = [number, number, number];
export type Bench = ReturnType<typeof workshop>;
const { cos, sin, PI } = Math;

// Roll a length of wire, twine or icing along its mould.
export function roll(w: Bench, finish: T.Material, path: Point[], radius: number, segments = 24) {
  const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
  w.add(new T.TubeGeometry(curve, segments, radius, 6, false), finish, 0, 0, 0);
}

export function stand() {
  const w = workshop();
  const velvet = w.metal(0x651935, 14);
  velvet.specular.setHex(0x2a162c);
  const base = w.metal(0x18152a, 48);
  w.add(new T.CylinderGeometry(184, 204, 24, 40).scale(1, 1, 0.58), base, 0, -16, 0);
  w.add(new T.CylinderGeometry(187, 187, 5, 40).scale(1, 1, 0.58), velvet, 0, -2.5, 0);
  for (const [r, y] of [
    [187, -4],
    [201, -24],
    [181, 0],
  ])
    w.add(new T.TorusGeometry(r, 2, 6, 64).rotateX(PI / 2).scale(1, 1, 0.58), w.gold, 0, y, 0);
  for (let i = 0; i < 23; i++) {
    const a = ((i - 11) * PI) / 24;
    w.gem(i % 3 ? w.brass : w.gold, 4, 7, 195 * sin(a), -14, 113 * cos(a));
  }
  const group = w.finish();
  group.position.set(0, -106, 282);
  return group;
}

// Radial falloff lives in the vertex alpha. The mesh has no external map
// and vanishes with the rest of the director's disposable scene.
export function haze(radius: number, colour: number) {
  const plane = new T.PlaneGeometry(2, 2, 16, 16);
  const pos = plane.getAttribute('position');
  const tint = new T.Float32BufferAttribute(new Float32Array(pos.count * 4), 4);
  for (let j = 0; j < pos.count; j++) {
    const r = Math.hypot(pos.getX(j), pos.getY(j));
    tint.setXYZW(j, 1, 1, 1, Math.max(0, 1 - r) ** 2.34);
  }
  plane.setAttribute('color', tint);
  const glow = new T.Mesh(
    plane,
    new T.MeshBasicMaterial({
      color: colour,
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  glow.scale.setScalar(radius);
  return glow;
}

export function stamp(w: Bench, m: T.Material) {
  w.add(new T.SphereGeometry(1, 8, 6).scale(7, 4.5, 2.2), m, -4, -6, 0, 0.37);
  w.box(m, 3, 21, 2, 1.5, 3, 0);
  roll(
    w,
    m,
    [
      [1.5, 12, 0],
      [6, 8, 0],
      [12, 6, 0],
      [12, 0, 0],
    ],
    1.66,
    9,
  );
}
