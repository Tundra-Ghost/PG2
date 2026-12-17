import * as T from 'three';
import type { Miniature } from './Miniature';
import { workshop } from './CinemaSet';
import { lettering } from './CinemaEngraving';
import { table, shadow } from './MiniatureSet';

const { PI, sin, cos } = Math;
const { smoothstep, lerp } = T.MathUtils;

function medallion(text: string) {
  const w = workshop();
  const ink = w.metal(0x13172c, 26, 0.11);
  ink.specular.setHex(0x18152c);
  w.add(new T.CylinderGeometry(26, 26, 11, 8), w.gold, 0, 0, 0, 0, PI / 2);
  w.add(new T.CylinderGeometry(23, 23, 13, 8), ink, 0, 0, 0, 0, PI / 2);
  w.hoop(w.brass, 21, 1.4, 0, 0, 7);
  lettering(w, w.light, text, 17, 0, 0, 8);
  return w.finish();
}

// A brass lower mandible and the entire black coronet pivot about
// the same pin. The flared bill is part of the turning rim, not a decal.
function clasp() {
  const w = workshop();
  const ebony = w.metal(0x19142f, 74, 0.13);
  ebony.specular.setHex(0x624368);
  const crown = workshop();
  crown.spindle(ebony, 77, 68, 30, -50, 20, 0, 24);
  for (const [r, h] of [
    [68, 6],
    [75, 28],
    [78, 35],
  ])
    crown.hoop(w.gold, r, 3, -50, h, 0, true);
  for (let j = 0; j < 12; j++) {
    const a = (j * PI) / 6;
    const sx = sin(a),
      cz = cos(a);
    const length = j % 2 ? 22 : 36;
    crown.spindle(ebony, 2, 17, length, -50 + 72 * sx, 35 + length * 0.5, 72 * cz, 6);
    crown.gem(j % 2 ? w.gold : w.ruby, 6, 10, -50 + 72 * sx, 35 + length, 72 * cz);
    crown.gem(j % 2 ? w.ruby : w.gold, 7, 11, -50 + 72 * sx, 17, 72 * cz);
  }
  const bill = w.metal(0xbf742f, 43);
  crown.add(new T.ConeGeometry(24, 108, 6).scale(1, 1, 1.65), bill, -142, 12, 0, 1.65);
  const jaw = workshop();
  jaw.spindle(ebony, 68, 58, 18, -50, -9, 0, 24);
  jaw.hoop(w.gold, 67, 2.8, -50, 0, 0, true);
  jaw.hoop(w.brass, 60, 3, -50, -17, 0, true);
  jaw.add(new T.ConeGeometry(18, 104, 6).scale(1, 1, 1.63), w.gold, -140, -9, 0, 1.497);
  const top = crown.finish(),
    bottom = jaw.finish();
  top.position.set(84, 108, -9);
  bottom.position.copy(top.position);
  // Exposed hinge, a ruby bearing and the vertical rack that holds it.
  w.spindle(w.brass, 14, 26, 101, 84, 52, -9, 10);
  w.add(new T.CylinderGeometry(13, 13, 162, 20), w.gold, 84, 108, -9, 0, PI / 2);
  w.add(new T.CylinderGeometry(29, 29, 13, 24), ebony, 84, 108, 71, 0, PI / 2);
  w.hoop(w.gold, 28, 3, 84, 108, 79);
  w.hoop(w.brass, 20, 4, 84, 108, 81);
  w.gem(w.ruby, 18, 18, 84, 108, 84);
  w.gem(w.light, 6, 9, 81, 113, 99);
  const mount = w.finish();
  mount.add(top, bottom);
  return {
    mount,
    seek(open: number) {
      top.rotation.z = -open * 0.45;
      bottom.rotation.z = open * 0.245;
    },
  };
}

function shackles() {
  const w = workshop();
  const jewel = new T.MeshBasicMaterial({ color: 0xe24758 });
  const posts = Array.from({ length: 6 }, (_, i) => {
    const x = i < 3 ? -168 : 169;
    const h = 143 - (i % 3) * 41;
    const z = -73 + (i % 3) * 70;
    w.spindle(w.black, 14, 19, h, x, h * 0.5, z, 10);
    w.spindle(w.brass, 19, 18, 7, x, h, z, 10);
    w.gem(jewel, 8, 19, x, h + 7, z);
    const band = workshop();
    band.spindle(w.gold, 21, 21, 11, 0, 0, 0, 12);
    band.spindle(w.brass, 21.5, 21.5, 4, 0, 0, 0, 12);
    band.gem(w.light, 4, 7, 0, 0, 21);
    const ring = band.finish();
    ring.position.set(x, h - 24, z);
    return ring;
  });
  const fence = w.finish();
  fence.add(...posts);
  return {
    fence,
    seek(p: number) {
      let sum = 0;
      for (let i = 0; i < posts.length; i++) {
        const clamp = smoothstep(p, 0.38 + i * 0.069, 0.531 + i * 0.069);
        const scale = 1.53 - clamp * 0.658;
        posts[i].scale.set(scale, 1 + clamp * 0.31, scale);
        posts[i].rotation.z = (1 - clamp) * (i % 2 ? 1 : -1) * 0.218;
        sum += clamp;
      }
      jewel.color.setHex(0xff2749).multiplyScalar(0.096 + 0.145 * sum);
    },
  };
}

export function coronet(unlock = false): Miniature {
  const group = table();
  shadow(group, 85).scale.x = 1.82;
  const rim = clasp();
  const sixth = medallion('VI');
  group.add(rim.mount, sixth);
  if (!unlock) {
    const bands = shackles();
    group.add(bands.fence);
    return {
      group,
      tableau: 0.863,
      seek(p) {
        const lift = smoothstep(p, 0.062, 0.453);
        sixth.position.set(-26, 27 + 51 * lift, 63);
        sixth.rotation.x = -1.27 * (1 - lift);
        sixth.rotation.y = 0.26 * sin(PI * lift);
        bands.seek(p);
        rim.seek(0);
        rim.mount.rotation.y = 0.144 - 0.27 * p;
      },
    };
  }
  const order = ['I', 'II', 'III', 'IV', 'V'].map((title) => {
    const seal = medallion(title);
    group.add(seal);
    return seal;
  });
  return {
    group,
    tableau: 0.921,
    seek(p) {
      const open = smoothstep(p, 0.547, 0.887);
      sixth.position.set(-26 + open * 26, 78 + 8 * open, 63 + 24 * open);
      rim.seek(open);
      for (let i = 0; i < order.length; i++) {
        const t = smoothstep(p, 0.038 + i * 0.076, 0.315 + i * 0.076);
        const x = (i - 2) * 63;
        order[i].position.set(
          lerp(Math.sign(i - 2) * 153, x, t),
          18 + 9 * t + 43 * sin(PI * t),
          lerp(-75 + i * 19, 80 - 6 * (i - 2) ** 2, t),
        );
        order[i].rotation.x = ((t - 1) * PI) / 2;
        order[i].rotation.y = PI * 2 * sin(PI * 0.5 * t);
        order[i].scale.setScalar(0.072 + 0.894 * t);
      }
    },
  };
}
