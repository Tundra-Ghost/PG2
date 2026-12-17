import * as T from 'three';
import { lettering } from './CinemaEngraving';
import { workshop } from './CinemaSet';
import type { Miniature } from './Miniature';
import { table, shadow } from './MiniatureSet';

const { smoothstep } = T.MathUtils;
const { PI } = Math;

export const rose = 0xff5dba;
export const ice = 0x76fffa;
const midnight = 0x181331;
const tube = (color: number) => new T.MeshBasicMaterial({ color });

function frame(withHeader: boolean) {
  const w = workshop();
  const neon = tube(rose);
  const teal = tube(ice);
  const enamel = w.metal(midnight, 24);
  enamel.specular.setHex(0x241837);
  const sign = new T.Group();
  const rise = withHeader ? 180 : 207;
  const height = withHeader ? 100 : 67;
  const bottom = rise - height;
  for (const side of [-1, 1]) {
    const x = side * 192;
    w.spindle(w.brass, 7, 11, 234, x, 117, 0);
    w.spindle(w.gold, 16, 19, 12, x, 6, 0, 8);
    w.gem(w.gold, 12, 21, x, 230, 0);
    w.box(neon, 4, 196, 3, x, 116, 10);
    for (const y of [29, 211]) w.hoop(w.gold, 11, 2.5, x, y, 0, true);
    w.gem(w.light, 6, 10, x, 231, 9);
    const linkX = side * 128;
    for (let j = 0; j < (withHeader ? 4 : 2); j++) {
      const y = 217 - j * 10;
      if (j % 2) w.add(new T.TorusGeometry(7, 2, 5, 16), w.gold, linkX, y, 0, 0, 0, PI * 0.44);
      else w.hoop(w.gold, 7, 2, linkX, y, 0);
    }
  }
  w.box(w.brass, 387, 8, 11, 0, 221, 0);
  w.box(w.gold, 332, 3, 12, 0, 225, 0);
  // A paired pink and green tube channels light around the edge of the sign.
  const face = workshop();
  face.box(w.brass, 341, height, 22);
  face.box(enamel, 335, height - 6, 23);
  for (const side of [-1, 1]) {
    face.box(neon, 321, 3, 5, 0, side * (height * 0.5 - 9), 13);
    face.box(neon, 3, height - 18, 5, side * 159, 0, 13);
    face.gem(w.gold, 8, 14, side * 171, 0, 5);
  }
  if (withHeader) {
    face.box(enamel, 184, 42, 16, 0, 65, 0);
    face.box(w.gold, 188, 3, 20, 0, 84, 0);
    lettering(face, teal, 'PHARMACY', 22, 0, 65, 10);
    for (const side of [-1, 1]) {
      face.box(teal, 25, 7, 6, side * 132, 0, 14);
      face.box(teal, 7, 25, 6, side * 132, 0, 14);
      face.hoop(w.brass, 18, 1.5, side * 132, 0, 13);
    }
  } else lettering(face, teal, 'PHARMACY', 26, 0, 0, 13);
  const lit = face.finish();
  lit.position.y = (rise + bottom) / 2;
  sign.add(w.finish(), lit);
  function glow(strength: number) {
    neon.color.setHex(rose).multiplyScalar(strength);
    teal.color.setHex(ice).multiplyScalar(strength);
  }
  return { sign, lit, glow };
}

export function pharmacy(): Miniature {
  const group = table();
  const { sign, lit, glow } = frame(true);
  group.add(sign);
  shadow(group, 100).scale.set(1.87, 0.31, 1);
  const panels = ['OPEN', 'CLOSED', 'OCT 17'].map((text, i) => {
    const w = workshop();
    const paint = tube(i === 1 ? rose : i === 0 ? ice : 0xffd281);
    lettering(w, paint, text, i === 0 ? 49 : 38, 0, 0, 15);
    const label = w.finish();
    lit.add(label);
    return { label, paint };
  });
  // Allow enough time to read both states. Voltage falls before a tube
  // switches over, keeping the changes local and free of full-frame flashes.
  return {
    group,
    tableau: 0.87,
    seek(p) {
      const first = smoothstep(p, 0.223, 0.302);
      const second = smoothstep(p, 0.54, 0.68);
      const current = p < 0.263 ? 0 : p < 0.61 ? 1 : 2;
      const power = Math.abs(1 - ((2 * (first + second)) % 2));
      glow(0.25 + 0.75 * power);
      for (let i = 0; i < panels.length; i++) {
        const { label, paint } = panels[i];
        label.visible = i === current;
        paint.color.setHex(i === 1 ? rose : i === 0 ? ice : 0xffd281).multiplyScalar(0.115 + 0.885 * power);
      }
      lit.rotation.y = 0.057 * Math.sin(4 * PI * p + 0.7);
      lit.rotation.x = 0.053 * Math.sin(3 * PI * p + 0.33);
      sign.rotation.y = 0.065 - 0.136 * p;
    },
  };
}

export function alley() {
  const group = table();
  const { sign, glow } = frame(false);
  sign.position.z = -79;
  group.add(sign);
  return { group, glow };
}
