import * as T from 'three';
import { workshop } from './CinemaSet';

/** A velvet dais replaces the shared actor desk for close views. */
export function miniatureStage() {
  const { box, black, brass, gold, hoop, spindle, gem, sphere, light, metal, finish } = workshop();
  const ebony = metal(0x101529, 28);
  ebony.specular.setHex(0x292531);
  spindle(black, 194, 208, 160, 0, -203, 282, 24);
  for (const r of [210, 222, 244, 300, 316]) {
    hoop(gold, r, 1.8, 0, -157, 282, true);
  }
  box(ebony, 3600, 52, 1040, 0, -187, 120);
  box(brass, 3600, 10, 4, 0, -165, 638);
  for (let i = -30; i <= 30; i++) {
    const x = i * 34;
    gem(i % 3 ? brass : gold, 6, 12, x, -161, 30);
    gem(brass, 4, 8, x, -161, 510);
    if (i % 6 === 0) {
      box(brass, 8, 1, 330, x, -160, -160);
      gem(gold, 6, 12, x, -155, 0);
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = side * (262 + 69 * i),
        y = -48 + i * 37,
        z = 64 - i * 52;
      spindle(black, 21, 26, 160, x, -95, z, 8);
      spindle(brass, 19, 21, 22, x, y - 22, z);
      for (const r of [20, 25]) hoop(gold, r, 2, x, y - 13, z, true);
      spindle(brass, 5, 12, 62, x, y + 15, z, 8);
      sphere(light, 11, x, y + 47, z);
      gem(light, 7, 22, x, y + 58, z);
    }
  }
  return finish();
}

/** A small carved board stands on the projection plinth. Distances are in
 * scene units and zero height is the top of the inlay. */
export function table() {
  const { black, gold, brass, ivory, box, gem, finish } = workshop();
  box(black, 436, 23, 216, 0, -15, 0);
  box(gold, 440, 3, 220, 0, -7, 0);
  box(brass, 439, 6, 219, 0, -24, 0);
  box(gold, 429, 2.2, 209, 0, -3.5, 0);
  for (let row = -1; row <= 1; row++) {
    for (let file = -3; file <= 3; file++) {
      box((row + file) % 2 ? ivory : black, 58.8, 4, 58.8, file * 60, -2, row * 60);
    }
  }
  for (let i = -7; i <= 7; i++) gem(gold, 3, 5, i * 28, -15, 108);
  const group = finish();
  group.position.set(0, -104, 282);
  return group;
}

export function shadow(group: T.Group, r: number) {
  const s = new T.Mesh(
    new T.CircleGeometry(r, 32),
    new T.MeshBasicMaterial({
      color: 0x140816,
      transparent: true,
      opacity: 0.59,
      depthWrite: false,
    }),
  );
  s.position.y = 0.5;
  s.rotation.x = -Math.PI / 2;
  group.add(s);
  return s;
}
