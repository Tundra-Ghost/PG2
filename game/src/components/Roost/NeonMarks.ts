import * as T from 'three';
import type { Miniature } from './Miniature';
import { lettering, incise } from './CinemaEngraving';
import { workshop } from './CinemaSet';
import { table, shadow } from './MiniatureSet';
import { ice, rose } from './NeonMarquee';

const { smoothstep, lerp } = T.MathUtils;
const { sin, cos, PI } = Math;

// A sliding pink tube brings the erased stage directions out in order.
// The signature is the same four-stroke rhythm used for the curtain call.
export function script(): Miniature {
  const group = table();
  shadow(group, 75).scale.x = 2.2;
  const w = workshop();
  const ink = new T.MeshBasicMaterial({ color: 0x752052 });
  const paper = w.metal(0xe29ec3, 17, 0.25);
  paper.specular.setHex(0x382344);
  w.box(w.brass, 353, 206, 31, 0, 106, -13);
  w.box(w.black, 341, 193, 34, 0, 106, -13);
  w.box(paper, 315, 177, 3, 0, 106, 6);
  for (const side of [-1, 1]) {
    w.spindle(w.gold, 6, 6, 207, 177 * side, 106, 21);
    w.gem(w.light, 9, 16, 177 * side, 213, 21);
    w.box(ink, 76, 2, 1, side * 98, 174, 8);
    w.box(w.gold, 21, 21, 4, side * 155, 192, 8, PI / 4);
  }
  lettering(w, ink, 'OCT 17', 16, 0, 174, 8.5);
  for (let i = 0; i < 4; i++) w.box(ink, i === 3 ? 37 : 10, 3, 1, -119 + i * 17 + (i === 3 ? 13 : 0), 40, 9);
  const glow = new T.MeshBasicMaterial({ color: rose });
  const beam = workshop();
  for (const side of [-1, 1]) {
    beam.spindle(w.brass, 12, 12, 23, 177 * side, 0, 0, 12);
    beam.hoop(w.gold, 13, 2, 177 * side, 0, 0, true);
  }
  beam.add(new T.CylinderGeometry(6, 6, 340, 8), glow, 0, 0, 0, PI / 2);
  beam.box(w.light, 329, 2.4, 3, 0, 1, 5);
  const spill = new T.MeshBasicMaterial({
    color: 0xff159f,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  beam.box(spill, 315, 35, 1, 0, 0, -10);
  const lamp = beam.finish();
  group.add(w.finish(), lamp);
  const halfTone = new T.MeshBasicMaterial({ color: 0x311248 });
  const note = (line: string, size: number, y: number) => {
    const s = workshop();
    lettering(s, halfTone, line, size, 0, 0, 0);
    const print = s.finish();
    print.position.set(0, y, 9);
    print.rotation.z = 0.028;
    group.add(print);
    return print;
  };
  const first = note('MOVE THE FROST', 22, 131);
  const second = note('RESET THE PLAYERS', 20, 86);
  const crest = workshop();
  crest.hoop(ink, 18, 2, 0, 0, 0);
  lettering(crest, ink, 'IV', 16, 0, 0, 1);
  const stamp = crest.finish();
  stamp.position.set(95, 44, 10);
  group.add(stamp);
  return {
    group,
    tableau: 0.91,
    seek(p) {
      const travel = smoothstep(p, 0.143, 0.836);
      const y = lerp(199, 12, travel);
      lamp.position.set(0, y, 21);
      first.scale.y = smoothstep(131 - y, -4, 18);
      second.scale.y = smoothstep(86 - y, -4, 18);
      stamp.scale.setScalar(smoothstep(44 - y, -1, 16));
      first.visible = first.scale.y > 0;
      second.visible = second.scale.y > 0;
      stamp.visible = stamp.scale.x > 0;
      spill.opacity = 0.56 * sin(PI * travel);
      glow.color.setHex(rose).multiplyScalar(0.42 + 0.58 * sin(PI * travel));
    },
  };
}

// A sculpted fan of flight feathers. The tip of the longest primary is at
// the local origin, so it can trace the cut in the mirror or carry the bill.
function wingtip(parent: T.Group) {
  const w = workshop();
  const leading = w.metal(0x3b5874, 31, 0.17);
  const dark = w.metal(0x142642, 51);
  const pale = w.metal(0xa8cbe0, 29);
  const teal = w.metal(0x218477, 48, 0.14);
  for (let j = 0; j < 6; j++) {
    const length = 126 - j * 8;
    const a = 0.087 * j;
    const x = 123 - (length / 2) * cos(a);
    const y = (length / 2) * sin(a);
    w.add(new T.OctahedronGeometry(1).scale(length / 2, 9, 4), j % 2 === 0 ? leading : dark, x, y, j, a * -1);
    w.box(pale, length * 0.84, 1.3, 1, x, y, j + 3, -a);
  }
  for (let i = 0; i < 4; i++) {
    w.add(
      new T.SphereGeometry(1, 10, 7).scale(32, 8, 5),
      i % 2 === 0 ? teal : leading,
      97,
      4 + i * 5,
      9 + i,
      -0.12 * i,
    );
  }
  w.add(new T.SphereGeometry(1, 12, 8).scale(23, 21, 12), dark, 124, 7, 16);
  w.gem(w.gold, 8, 11, 122, 8, 27);
  w.gem(w.light, 3, 7, 122, 8, 32);
  const wing = w.finish();
  // A telescoping puppet rod connects the feathers to a pivot on the
  // same miniature stage. Its socket follows the wrist in all three axes.
  const base = workshop();
  base.spindle(dark, 12, 18, 12, 193, 6, 58);
  base.hoop(base.gold, 15, 2, 193, 6, 58, true);
  base.sphere(base.gold, 10, 193, 13, 58);
  const arm = workshop();
  arm.spindle(dark, 5, 7, 0.91, 0, 0.455, 0);
  arm.spindle(arm.gold, 3, 4, 0.96, 0, 0.48, 0);
  arm.spindle(teal, 8, 8, 0.26, 0, 0.19, 0);
  for (const y of [0.084, 0.29, 0.67, 0.89]) arm.spindle(arm.gold, 8, 8, 0.022, 0, y, 0);
  const pole = arm.finish();
  pole.position.set(193, 13, 58);
  parent.add(wing, base.finish(), pole);
  const up = new T.Vector3(0, 1, 0);
  const axis = new T.Vector3();
  return (x: number, y: number, z: number, tilt: number) => {
    wing.position.set(x, y, z);
    wing.rotation.z = tilt;
    wing.updateMatrix();
    axis.set(124, 7, 16).applyMatrix4(wing.matrix).sub(pole.position);
    pole.scale.y = axis.length();
    pole.quaternion.setFromUnitVectors(up, axis.normalize());
  };
}

export function silver(): Miniature {
  const group = table();
  const mirror = workshop();
  const frost = mirror.metal(0x384875, 38, 0.26);
  frost.specular.setHex(0x9696dd);
  const rim = new T.MeshBasicMaterial({ color: ice });
  mirror.add(new T.CylinderGeometry(101, 103, 23, 48).scale(1.48, 1, 1), mirror.brass, 0, 106, 0, 0, PI / 2);
  mirror.add(new T.CylinderGeometry(97, 97, 5, 48).scale(1.48, 1, 1), frost, 0, 106, 11, 0, PI / 2);
  mirror.add(new T.TorusGeometry(91, 1.65, 6, 48).scale(1.48, 1, 1), rim, 0, 106, 14);
  for (const side of [-1, 1]) {
    mirror.box(mirror.brass, 7, 106, 12, 151 * side, 56, 0);
    mirror.spindle(mirror.gold, 15, 17, 8, 151 * side, 4, 0);
    mirror.gem(mirror.gold, 12, 24, 151 * side, 112, 0);
    mirror.gem(mirror.light, 5, 10, 151 * side, 112, 7);
  }
  const haze = mirror.metal(0xbcc6ed, 24, 0.28);
  // Deterministic dust spirals stay in place on pause, seek and replay.
  for (let i = 1; i < 205; i++) {
    const a = i * 2.4;
    const r = 86 * Math.sqrt(i / 205);
    mirror.gem(i % 7 ? haze : rim, 1.3, 1.8, r * 1.47 * cos(a), 106 + r * sin(a), 14);
  }
  group.add(mirror.finish());
  const cut = incise(
    group,
    new T.MeshBasicMaterial({ color: 0x140a2f }),
    [
      [-56, 103, 18],
      [-19, 66, 18],
      [63, 148, 18],
    ],
    5,
  );
  const edge = incise(
    group,
    rim,
    [
      [-56, 104, 23],
      [-19, 67, 23],
      [63, 149, 23],
    ],
    1.4,
  );
  const wing = wingtip(group);

  const motes = new T.InstancedMesh(new T.OctahedronGeometry(2.8), mirror.light, 39);
  motes.frustumCulled = false;
  const offset = new T.Object3D();
  group.add(motes);
  return {
    group,
    tableau: 0.779,
    seek(p) {
      const approach = smoothstep(p, 0.042, 0.23);
      const slash = smoothstep(p, 0.23, 0.389) * 37 + smoothstep(p, 0.406, 0.685) * 82;
      const away = smoothstep(p, 0.686, 0.944);
      cut(slash / 119);
      edge(slash / 119);
      wing(
        -56 + slash + 62 * (1 - approach) + 21 * away,
        66 + Math.abs(slash - 37) + 24 * (1 - approach) + 19 * away,
        22 + 51 * (1 - approach + away),
        0.367 - (0.41 * slash) / 119 + 0.24 * away,
      );
      for (let i = 0; i < motes.count; i++) {
        const distance = (119 * (i + 0.5)) / motes.count;
        const scatter = smoothstep(slash - distance, 0, 21) + away;
        const a = i * 2.4;
        const r = scatter * (9 + (i % 5) * 4);
        offset.position.set(
          -56 + distance + cos(a) * r,
          66 + Math.abs(distance - 37) + sin(a) * r,
          18 + 15 * scatter,
        );
        offset.scale.setScalar(slash >= distance ? Math.max(0.001, 1 - scatter * 0.53) : 0.001);
        offset.updateMatrix();
        motes.setMatrixAt(i, offset.matrix);
      }
      motes.instanceMatrix.needsUpdate = true;
    },
  };
}

export function bill(): Miniature {
  const group = table();
  const w = workshop();
  const velvet = w.metal(0x562449, 25, 0.1);
  velvet.specular.setHex(0x39153c);
  const seam = w.metal(0x241731, 18);
  seam.specular.setHex(0x3e2b42);
  const paper = w.metal(0xffdeb2, 29);
  paper.specular.setHex(0x412a24);
  const ink = new T.MeshBasicMaterial({ color: 0x602045 });
  // Velvet lapels, piping and a slit deep enough to catch the invoice.
  w.box(velvet, 342, 226, 26, 0, 113, -31);
  for (const side of [-1, 1]) {
    w.box(seam, 57, 147, 12, 106 * side, 159, -14, -0.483 * side);
    w.box(w.gold, 4, 142, 7, 83 * side, 171, -8, -0.483 * side);
    w.box(seam, 74, 23, 17, 133 * side, 209, -10, 0.293 * side);
    for (let j = 0; j < 3; j++) w.sphere(w.gold, 7, 144 * side, 31 + j * 32, -16);
  }
  w.box(seam, 244, 97, 16, 0, 63, 29);
  w.box(velvet, 230, 82, 21, 0, 64, 29);
  w.box(w.gold, 248, 5, 20, 0, 112, 31);
  w.box(w.gold, 240, 4, 20, 0, 19, 31);
  for (let j = 0; j < 12; j++) w.gem(w.gold, 3, 4, (j - 5.5) * 18, 99, 40);
  w.hoop(w.gold, 24, 3, 0, 62, 42);
  w.gem(w.gold, 15, 19, 0, 62, 42);
  w.gem(w.ruby, 8, 12, 0, 62, 52);
  group.add(w.finish());
  const slip = workshop();
  slip.box(paper, 191, 106, 4);
  for (const side of [-1, 1]) {
    slip.box(ink, 177, 1, 1, 0, side * 46, 3);
    slip.box(ink, 1, 92, 1, side * 88, 0, 3);
  }
  lettering(slip, ink, '12 YEARS', 21, 0, 26, 3);
  lettering(slip, ink, 'OVERTIME', 20, 0, -7, 3);
  for (let j = 0; j < 3; j++) slip.box(ink, 99 + j * 12, 1.8, 1, -12, -24 - j * 6, 3);
  slip.hoop(ink, 11, 2, 64, -31, 3);
  const receipt = slip.finish();
  const wing = wingtip(group);
  group.add(receipt);
  return {
    group,
    tableau: 0.416,
    seek(p) {
      const offer = smoothstep(p, 0.058, 0.302);
      const insert = smoothstep(p, 0.454, 0.737);
      const release = smoothstep(p, 0.742, 0.957);
      receipt.position.set(55 * (1 - offer), 190 - 17 * offer - 75 * insert, 14);
      receipt.rotation.z = 0.117 * (offer - 1) - 0.044 * insert;
      wing(
        receipt.position.x + 79 + 32 * release,
        receipt.position.y + 21 + 48 * release,
        21 + 45 * release,
        -0.24 + 0.32 * insert - 0.41 * release,
      );
    },
  };
}
