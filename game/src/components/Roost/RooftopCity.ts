import * as T from 'three';
import type { Miniature } from './Miniature';
import { workshop } from './CinemaSet';
import { table } from './MiniatureSet';
import { beacon, orders } from './FerryRiver';
import { incise } from './CinemaEngraving';

const { PI, sin, cos } = Math;
const { smoothstep } = T.MathUtils;

// Lux's sign above the bakery, and the arrow three rooftops over.
function arrow(w: ReturnType<typeof workshop>, colour: T.Material, x: number, y: number, z: number) {
  w.box(colour, 4, 14, 3, x, y, z);
  for (const side of [-1, 1]) w.box(colour, 4, 12, 3, x + 4 * side, y - 1, z, 0.79 * side);
}

const lit = 0xffd679;
const cold = 0x90caff;
export function circuit(): Miniature {
  const group = table();
  const w = workshop();
  const stone = w.metal(0x142445, 31);
  stone.specular.setHex(0x17223c);
  const window = new T.MeshBasicMaterial({ color: lit });
  const moon = new T.MeshBasicMaterial({ color: cold });
  const skyline = new T.Group();
  w.box(stone, 428, 16, 188, 0, 9, 0);
  const autumn = new T.MeshBasicMaterial({ color: 0xff3442 });
  for (let i = 0; i < 10; i++) {
    const x = -194 + i * 36;
    const h = 61 + ((i * 29) % 93);
    w.box(stone, 31, h, 42, x, h / 2, -74);
    w.box(w.brass, 33, 5, 45, x, h + 1, -74);
    for (let y = 30; y < h - 7; y += 13) {
      for (let j = -1; j <= 1; j++)
        w.box((y + i * j) % 4 === 1 ? w.black : i % 3 ? window : moon, 5, 6, 2, x + 9 * j, y, -52);
    }
    if (i % 4 === 2) w.spindle(w.gold, 1, 8, 32, x, h + 18, -74, 5);
    if (i === 2 || i === 5) arrow(w, autumn, x, h - 10, -49);
  }
  const nodes = Array.from({ length: 6 }, (_, i) => {
    const x = -169 + i * 67,
      z = i % 2 ? 54 : -11;
    const t = workshop();
    t.box(w.brass, 53, 23, 49, 0, 11, 0);
    t.box(w.black, 51, 7, 47, 0, 23, 0);
    for (let k = -1; k <= 1; k++) t.box(moon, 5, 7, 2, k * 12, 13, 25);
    const glow = new T.MeshBasicMaterial({ color: lit });
    for (let u = 0; u < 4; u++)
      for (let v = 0; v < 4; v++)
        t.box((u + v) % 2 ? w.black : glow, 10, 3, 10, (u - 1.5) * 10, 27, (v - 1.5) * 10);
    t.hoop(glow, 31, 1.74, 0, 26, 0, true);
    const tower = t.finish();
    tower.position.set(x, 17, z);
    skyline.add(tower);
    return { tower, glow };
  });
  const track = nodes.map(
    ({ tower }) => [tower.position.x, 24, tower.position.z] as [number, number, number],
  );
  const tie = incise(skyline, new T.MeshBasicMaterial({ color: 0xffdc63 }), track, 4.6);
  const { lamp, seek } = beacon();
  lamp.scale.setScalar(0.85);
  lamp.position.set(171, 15, -69);
  skyline.add(w.finish(), lamp);
  group.add(skyline);
  return {
    group,
    tableau: 0.946,
    seek(p) {
      seek(orders(p));
      const advance = smoothstep(p, 0.142, 0.87);
      tie(advance);
      for (let i = 0; i < nodes.length; i++) {
        const { glow, tower } = nodes[i];
        const phase = smoothstep(advance, (i - 0.25) / 5, i / 5 + 0.035);
        glow.color.setHex(lit).multiplyScalar(0.064 + 0.94 * phase);
        tower.scale.y = 0.56 + 0.44 * phase + 0.24 * sin(PI * phase);
      }
      skyline.rotation.y = 0.08 - p * 0.16;
    },
  };
}

function lodger(hue: number, side: number) {
  const w = workshop();
  const shadow = w.metal(0x120f28, 29, 0.055);
  shadow.specular.setHex(0x211629);
  const bib = w.metal(hue, 37, 0.21);
  bib.specular.setHex(0x574563);
  const beak = new T.MeshBasicMaterial({ color: 0xe26828 });
  w.add(new T.SphereGeometry(1, 13, 10).scale(21, 23, 17), bib, -6 * side, -25, 0);
  w.hoop(w.gold, 13, 2, 0, -11, 0, true);
  w.sphere(shadow, 15, 0, 0, 0);
  w.add(new T.OctahedronGeometry(1).scale(12, 21, 7), shadow, -17 * side, -25, 11, -side * 0.59);
  w.sphere(w.gold, 4.2, side * 6, 3, 12);
  w.sphere(w.black, 2.1, side * 5, 3, 15);
  w.add(new T.ConeGeometry(7, 21, 6), beak, 19 * side, -4, 9, -side * 1.52, 0, -side * 0.65);
  return w.finish();
}

export function windows(): Miniature {
  const group = table();
  const w = workshop();
  const brick = w.metal(0x28203b, 28);
  brick.specular.setHex(0x331928);
  const red = new T.MeshBasicMaterial({ color: 0xff3951 });
  const glass = w.metal(0x7dc1ed, 67, 0.06);
  glass.specular.setHex(0x5679af);
  glass.transparent = true;
  glass.depthWrite = false;
  glass.opacity = 0.17;
  w.box(brick, 398, 218, 38, 0, 112, -59);
  const faces = Array.from({ length: 8 }, (_, i) => {
    const x = -144 + 96 * (i % 4),
      y = i < 4 ? 57 : 154;
    const side = (i % 2 ? 1 : -1) * (i < 4 ? 1 : -1);
    const light = new T.MeshBasicMaterial({ color: i % 3 ? lit : cold });
    w.box(w.brass, 87, 87, 51, x, y, -9);
    w.box(light, 81, 81, 5, x, y, 18);
    const face = lodger([0x472c68, 0x145155, 0x603247, 0x25234a, 0x206389][i % 5], side);
    group.add(face);
    w.box(glass, 83, 81, 2, x, y, 66);
    for (const dx of [-1, 1]) w.box(w.brass, 6, 93, 57, x + dx * 43, y, 43);
    w.box(w.gold, 94, 6, 63, x, y + 44, 46);
    w.box(w.gold, 94, 7, 73, x, y - 44, 44);
    w.box(w.brass, 84, 4, 4, x, y + 23, 68);
    w.box(w.brass, 4, 19, 4, x, y + 33, 68);
    if (i === 4 || i === 7) arrow(w, red, x, y + 56, 51);
    const ring = new T.Mesh(
      new T.RingGeometry(9, 11, 28),
      new T.MeshBasicMaterial({ color: 0xfff5d3, transparent: true, depthWrite: false }),
    );
    ring.position.set(x + side * 13, y - 6, 70);
    group.add(ring);
    return { x, y, side, face, light, ring };
  });
  group.add(w.finish());
  return {
    group,
    tableau: 0.739,
    seek(p) {
      for (let i = 0; i < faces.length; i++) {
        const { x, y, side, face, light, ring } = faces[i];
        const start = 0.101 + ((i * 5) % 8) * 0.083;
        const arrive = smoothstep(p, start - 0.092, start);
        const after = p - (start + 0.31 * Math.floor(Math.max(0, p - start) / 0.31));
        const tap = smoothstep(after, -0.064, 0) * (1 - smoothstep(after, 0.001, 0.053));
        face.position.set(
          x - side * (11 - 5 * tap),
          y - 4 - 11 * (1 - arrive) + 3 * sin(i * 1.6),
          36 + 14 * tap,
        );
        face.rotation.z = -side * (0.15 * tap + 0.067 * sin(i + p * 9));
        face.rotation.y = side * 0.13;
        ring.visible = after >= 0 && after < 0.156;
        const ripple = smoothstep(after, 0, 0.156);
        ring.scale.setScalar(0.52 + ripple * 1.417);
        ring.material.opacity = 1 - ripple;
        light.color.setHex(i % 3 ? lit : cold).multiplyScalar(0.044 + 0.711 * arrive + 0.19 * tap);
      }
    },
  };
}
