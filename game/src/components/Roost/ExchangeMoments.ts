import * as T from 'three';
import type { Miniature } from './Miniature';
import { workshop } from './CinemaSet';
import { table, shadow } from './MiniatureSet';
import { incise, lettering } from './CinemaEngraving';

const { smoothstep, lerp } = T.MathUtils;
const { PI } = Math;

// A four-sided quotation drum with a dark rim. Advancing one quarter
// turn rotates the top face down into the window of the price board.
function drums(root: T.Group, digits: string[], left: number, pitch: number, y: number, z: number) {
  return digits.map((faces, i) => {
    const drum = workshop();
    const fire = new T.MeshBasicMaterial({ color: 0xffbb55 });
    const dark = drum.metal(0x180d1e, 4);
    dark.specular.setHex(0x180913);
    const radius = pitch * 0.66;
    drum.box(dark, pitch - 2, 2 * radius, 2 * radius);
    const casing = drum.finish();
    for (let j = 0; j < 4; j++) {
      const type = workshop();
      lettering(type, fire, faces[j], pitch * 0.98, 0, 0, radius + 1);
      const face = type.finish();
      face.rotation.x = (-j * PI) / 2;
      casing.add(face);
    }
    casing.position.set(left + i * pitch, y, z);
    root.add(casing);
    return casing;
  });
}

// The ticker opens with the day that keeps recurring in the ledger.
// When trading ends the wheels arrest one by one, right to left.
export function bank(closed = false): Miniature {
  const group = table();
  const w = workshop();
  const slate = w.metal(0x232032, 12);
  slate.specular.setHex(0x251625);
  const amber = new T.MeshBasicMaterial({ color: 0xfba22d });
  const blue = new T.MeshBasicMaterial({ color: 0x8dccec });
  const base = new T.Group();
  group.add(base);
  shadow(group, 100).scale.set(1.92, 0.87, 1);
  w.box(slate, 264, 178, 108, 0, 89, -25);
  for (let j = 0; j <= 2; j++) w.box(w.brass, 286 - j * 10, 7, 120 - j * 4, 0, 4 + j * 7, -25);
  w.box(w.gold, 259, 8, 118, 0, 174, -25);
  w.box(slate, 178, 26, 100, 0, 190, -25);
  w.box(w.gold, 184, 3, 107, 0, 203, -25);
  lettering(w, w.light, 'EXCHANGE', 16, 0, 190, 26);
  for (const side of [-1, 1]) {
    const x = side * 156;
    w.box(slate, 68, 150, 72, x, 75, -20);
    w.box(w.gold, 71, 9, 74, x, 151, -20);
    w.box(w.brass, 50, 22, 53, x, 165, -20);
    w.spindle(w.gold, 1.5, 6, 29, x, 189, -20, 8);
    for (let j = -1; j <= 1; j++) {
      w.box(w.brass, 4, 141, 6, x + j * 21, 74, 18);
      for (let k = 0; k < 10; k++)
        w.box((k + j) % 3 === 0 ? blue : w.black, 11, 8, 2, x + 10 + j * 21, 12 + k * 14, 17);
    }
  }
  for (let i = -5; i <= 5; i++) {
    w.box(w.brass, 12, 70, 12, i * 21, 48, 30);
    for (let j = 0; j < 4; j++) w.box(j + i === 1 ? blue : amber, 6, 7, 2, i * 21, 30 + j * 14, 37);
  }
  w.box(w.brass, 275, 78, 34, 0, 124, 42);
  w.box(w.black, 269, 72, 28, 0, 124, 49);
  for (const top of [-1, 1]) {
    w.box(w.gold, 274, 5, 18, 0, 124 + top * 32, 74);
    w.box(amber, 256, 2, 3, 0, 124 + top * 32, 84);
    w.gem(w.gold, 4, 9, top * 128, 124, 78);
  }
  base.add(w.finish());
  const wheels = drums(base, ['1320', '0130', '1940', '7580', '1260', '1250'], -100, 40, 124, 45);
  return {
    group,
    tableau: closed ? 0.93 : 0.043,
    seek(p) {
      base.rotation.y = lerp(-0.115, 0.1, p);
      for (let i = 0; i < wheels.length; i++) {
        if (closed) {
          const offset = (5 - i) * 0.085;
          wheels[i].rotation.x = PI * 1.5 * smoothstep(p, offset + 0.05, offset + 0.46);
        } else {
          const beat = Math.max(0, p * 6 - i * 0.29);
          const n = Math.floor(beat);
          wheels[i].rotation.x = PI * 0.5 * (n + smoothstep(beat - n, 0.35, 0.86));
        }
      }
    },
  };
}

export function ticker(): Miniature {
  const group = table();
  const frame = new T.Group();
  group.add(frame);
  const w = workshop();
  const patina = w.metal(0x1a3846, 25);
  patina.specular.setHex(0x53332b);
  const dark = w.metal(0x251424, 12);
  dark.specular.setHex(0x190c29);
  w.box(w.brass, 347, 17, 138, 0, 9, 0);
  w.box(w.gold, 316, 5, 127, 0, 19, 0);
  w.box(patina, 304, 163, 96, 0, 104, -19);
  w.box(w.gold, 316, 9, 114, 0, 184, -18);
  w.box(w.black, 305, 11, 100, 0, 194, -18);
  w.box(dark, 142, 99, 6, 63, 102, 30);
  for (const side of [-1, 1]) {
    w.box(w.gold, 12, 153, 14, side * 148, 104, 31);
    for (const y of [39, 168]) w.gem(w.light, 5, 9, side * 148, y, 42);
    w.box(w.brass, 144, 6, 20, 63, 102 + side * 47, 49);
    w.box(dark, 134, 12, 6, 63, 102 + side * 30, 77);
  }
  lettering(w, w.ivory, 'CLOSE', 15, 62, 166, 31);
  lettering(w, w.light, 'MINUTES', 12, 63, 42, 31);
  w.add(new T.CylinderGeometry(8, 8, 146, 12), w.gold, -75, 107, 39, PI / 2);
  // Four punched brass keys from the seats of a certain night service.
  for (let k = 1; k <= 5; k++) {
    w.box(w.brass, 24, 13, 28, -135 + k * 45, 26, 65);
    if (k !== 2) w.sphere(w.light, 3, -135 + k * 45, 26, 80);
  }
  frame.add(w.finish());
  const wheels = drums(frame, ['0840', '0641', '1671'], 21, 42, 102, 33);
  const flag = workshop();
  flag.box(w.gold, 120, 115, 9, 0, 0, 0);
  flag.box(dark, 112, 107, 12);
  for (let i = 0; i < 4; i++) {
    for (const side of [-1, 1]) flag.box(w.gold, 13, 24, 3, side * 10, -10 + i * 13, 9, side * -0.73);
  }
  flag.box(w.ivory, 3, 44, 2, 0, -1, 11);
  flag.gem(w.light, 8, 12, 0, 35, 11);
  lettering(flag, w.ivory, 'GRAIN', 14, 0, -38, 9);
  const panel = flag.finish();
  panel.position.set(-75, 107, 48);
  frame.add(panel);
  const heart = workshop();
  const pulse = heart.metal(0xff1243, 24, 0.5);
  heart.sphere(pulse, 17, -15, 24, 12);
  heart.sphere(pulse, 17, 15, 24, 12);
  heart.box(pulse, 43, 43, 13, 0, 9, 12, PI / 4);
  lettering(heart, heart.light, 'PULSE', 14, 0, -38, 9);
  const other = heart.finish();
  other.rotation.x = PI;
  panel.add(other);
  return {
    group,
    tableau: 0.82,
    seek(p) {
      const flip = smoothstep(p, 0.22, 0.51);
      const cycle = Math.max(0, (p - 0.53) * 5);
      const beat =
        Math.exp(-70 * ((cycle % 1) - 0.18) ** 2) + 0.7 * Math.exp(-105 * ((cycle % 1) - 0.42) ** 2);
      pulse.emissiveIntensity = 0.18 + 1.6 * beat * flip;
      panel.rotation.x = PI * flip + 0.04 * Math.sin(PI * flip * 2);
      frame.rotation.y = 0.14 - 0.28 * p;
      for (let i = 0; i < wheels.length; i++)
        wheels[i].rotation.x = PI * 1.5 * smoothstep(p, 0.3 + i * 0.04, 0.584 + i * 0.04);
    },
  };
}

// A glass forecast engine. The ray is joined to the jewel on the moving
// head, so its landing stays on the board throughout the focus pull.
export function forecast(cracked = false): Miniature {
  const group = table();
  const base = workshop();
  const crystal = base.metal(0x7acbfc, 82, 0.2);
  crystal.specular.setHex(0xcafaff);
  crystal.transparent = true;
  crystal.opacity = 0.71;
  const edge = new T.MeshBasicMaterial({ color: 0xacebff });
  const magic = base.metal(0xd72546, 25, 0.3);
  const axis = cracked ? 0 : -85;
  const depth = cracked ? 0 : -20;
  const shade = shadow(group, 66);
  shade.position.set(axis, 1, depth);
  shade.scale.z = 0.83;
  const outline = [
    [47, 0],
    [54, 6],
    [55, 16],
    [44, 23],
    [41, 39],
    [31, 116],
    [36, 128],
    [49, 136],
    [49, 158],
    [0, 158],
  ];
  const profile = outline.map(([x, y]) => new T.Vector2(x, y));
  const shell = new T.LatheGeometry(profile, 16, -PI / 16);
  shell.deleteAttribute('normal');
  shell.computeVertexNormals();
  base.add(shell, crystal, 0, 0, 0);
  base.spindle(base.black, 48, 51, 6, 0, 4, 0);
  base.spindle(base.brass, 38, 39, 8, 0, 23, 0);
  base.spindle(base.black, 40, 32, 10, 0, 134, 0);
  for (const [r, y] of [
    [54, 8],
    [47, 20],
    [43, 31],
    [35, 123],
    [49, 137],
    [49, 156],
  ]) {
    base.hoop(base.gold, r, 2.7, 0, y, 0, true);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4;
    base.add(new T.BoxGeometry(19, 22, 20), crystal, 39 * Math.sin(a), 166, 39 * Math.cos(a), 0, 0, a);
    base.add(new T.BoxGeometry(20, 3, 21), base.gold, 39 * Math.sin(a), 178, 39 * Math.cos(a), 0, 0, a);
    base.gem(edge, 2.6, 6, 49 * Math.sin(a), 146, 49 * Math.cos(a));
  }
  // An hourglass sits inside the prism.
  base.spindle(base.gold, 3, 21, 36, 0, 51, 0, 10);
  base.spindle(base.gold, 21, 3, 36, 0, 95, 0, 10);
  base.spindle(edge, 2, 2, 12, 0, 73, 0, 8);
  base.hoop(base.brass, 16, 4, 0, 139, 50);
  base.hoop(base.light, 12, 2, 0, 139, 54);
  base.gem(magic, 13, 14, 0, 139, 57);
  const tower = base.finish();
  tower.position.set(axis, 2, depth);
  group.add(tower);
  if (cracked) {
    const dark = new T.MeshBasicMaterial({ color: 0x120425 });
    const fault = new T.MeshBasicMaterial({ color: 0xfefdd4 });
    const path: [number, number, number][] = [
      [1, 128, 40],
      [-5, 115, 32],
      [3, 103, 34],
      [-13, 83, 35],
      [-3, 73, 38],
      [-14, 50, 39],
      [1, 39, 42],
      [0, 31, 46],
    ];
    const left: [number, number, number][] = [
      [-13, 83, 35],
      [-21, 87, 30],
      [-27, 81, 26],
      [-32, 86, 17],
    ];
    const right: [number, number, number][] = [
      [-3, 73, 38],
      [13, 61, 37],
      [19, 65, 35],
      [29, 57, 28],
    ];
    const cracks = [path, left, right].map((points, i) => ({
      cut: incise(tower, dark, points, i ? 2 : 2.9),
      glint: incise(
        tower,
        fault,
        points.map(([x, y, z]) => [x, y, z + 2]),
        i ? 0.65 : 1.05,
      ),
    }));
    return {
      group,
      tableau: 0.83,
      seek(p) {
        tower.rotation.y = 0.37 - 0.53 * smoothstep(p, 0.01, 0.95);
        const split =
          smoothstep(p, 0.14, 0.35) * 0.37 +
          smoothstep(p, 0.42, 0.62) * 0.37 +
          smoothstep(p, 0.69, 0.88) * 0.26;
        cracks[0].cut(split);
        cracks[0].glint(split);
        const a = smoothstep(p, 0.48, 0.58),
          b = smoothstep(p, 0.536, 0.73);
        cracks[1].cut(a);
        cracks[1].glint(a);
        cracks[2].cut(b);
        cracks[2].glint(b);
        magic.emissiveIntensity = 1.4 - 1.27 * split;
      },
    };
  }
  const target = new T.Vector3(60, 3, 60);
  const aim = Math.atan2(target.x - axis, target.z - depth);
  const face = new T.MeshBasicMaterial({ color: 0xffe7b2 });
  const square = new T.Mesh(new T.BoxGeometry(58, 3, 58), face);
  square.position.set(60, 2, 60);
  const trace = new T.MeshBasicMaterial({ color: 0xff3b63 });
  const mark = workshop();
  for (const i of [-1, 1]) {
    mark.box(trace, 57, 1, 2, 0, 0, 27 * i);
    mark.box(trace, 2, 1, 57, 27 * i, 0, 0);
    mark.add(new T.BoxGeometry(41, 1, 4), trace, 0, 0, 0, 0, 0, (i * PI) / 4);
  }
  const crossed = mark.finish();
  crossed.position.set(60, 4, 60);
  const ray = new T.Mesh(
    new T.CylinderGeometry(1.8, 4, 1, 8),
    new T.MeshBasicMaterial({ color: 0xff6685, transparent: true, opacity: 0.6, depthWrite: false }),
  );
  const spot = new T.Mesh(new T.RingGeometry(12, 16, 28), trace);
  spot.rotation.x = -PI / 2;
  const up = new T.Vector3(0, 1, 0),
    start = new T.Vector3(),
    dir = new T.Vector3();
  group.add(ray, square, crossed, spot);
  return {
    group,
    tableau: 0.72,
    seek(p) {
      const rotate = smoothstep(p, 0.08, 0.59),
        lock = smoothstep(p, 0.58, 0.72);
      const ang = lerp(0.22, aim, rotate);
      tower.rotation.y = ang;
      magic.emissiveIntensity = 0.35 + 1.7 * Math.sin(p * PI);
      const length = lerp(85, Math.hypot(target.x - axis, target.z - depth), rotate);
      const x = Math.sin(ang),
        z = Math.cos(ang);
      start.set(axis + x * 64, 141, depth + z * 64);
      spot.position.set(axis + length * x, 5, depth + length * z);
      ray.position.lerpVectors(start, spot.position, 0.5);
      dir.subVectors(start, spot.position);
      ray.scale.y = dir.length();
      ray.quaternion.setFromUnitVectors(up, dir.normalize());
      const pulse = smoothstep(p, 0.06, 0.24) * (1 - smoothstep(p, 0.71, 0.94));
      ray.material.opacity = pulse * 0.84;
      spot.scale.setScalar(pulse);
      face.color.setHex(0xffedbe).lerp(base.black.color, lock);
      crossed.scale.setScalar(lock);
    },
  };
}

// A folio turns around the sewn edge. Both faces carry print so the
// repeated date is legible even as the leaf drops onto the opposite stack.
export function ledger(): Miniature {
  const group = table();
  const book = new T.Group();
  book.position.set(0, 108, 0);
  book.rotation.x = -0.27;
  group.add(book);
  shadow(group, 77).scale.x = 2.1;
  const w = workshop();
  const paper = w.metal(0xffd690, 15);
  paper.specular.setHex(0x2c192d);
  const stain = new T.MeshBasicMaterial({ color: 0x922133 });
  const ink = new T.MeshBasicMaterial({ color: 0x36112b });
  const ruling = new T.MeshBasicMaterial({ color: 0xb37546 });
  const cover = w.metal(0x17444d, 35);
  w.box(cover, 364, 212, 14, 0, 0, -19);
  w.box(w.gold, 354, 202, 5, 0, 0, -10);
  w.spindle(w.brass, 17, 17, 214, 0, 0, -20);
  const leaf = workshop();
  leaf.box(paper, 156, 184, 3, 85, 0, 0);
  leaf.box(ruling, 153, 1, 3.8, 85, 48, 0);
  const sheet = leaf.finish();
  const print = workshop();
  for (let i = 0; i < 4; i++) {
    const y = 30 - i * 32;
    print.box(ruling, 136, 1, 0.8, 0, y - 14, 2);
    for (let j = 0; j < 4; j++) print.box(ink, 21 + ((j + i) % 3) * 6, 1.5, 0.75, 40, y + 6 - j * 4, 2);
    lettering(print, ink, 'OCT 17', 17, -24, y, 2.5);
  }
  lettering(print, stain, 'OCT 17', 24, 0, 68, 2.5);
  print.hoop(stain, 16, 2, 44, -56, 4);
  lettering(print, stain, 'X', 17, 44, -56, 5);
  const face = print.finish();
  for (const side of [-1, 1]) {
    const stamp = face.clone();
    stamp.position.x = 85;
    if (side === -1) stamp.rotation.y = PI;
    sheet.add(stamp);
    const rest = sheet.clone();
    if (side === -1) rest.rotation.y = PI;
    // Both permanent stacks face the audience.
    rest.position.z = 1;
    book.add(rest);
    w.box(w.brass, 157, 185, 9, side * 85, 0, -5);
    for (const top of [-1, 1]) w.box(w.gold, 12, 27, 7, side * 174, top * 94, -9);
  }
  // A bookmark survives each turn.
  w.box(stain, 17, 40, 3, -141, -88, -4);
  book.add(w.finish());
  sheet.position.z = 3;
  book.add(sheet);
  return {
    group,
    tableau: 0.492,
    seek(p) {
      book.rotation.y = 0.136 - 0.272 * p;
      // Reuse the same sheet between flips while it is hidden in the spine.
      const phase = p - 0.069;
      const turn = smoothstep(phase % 0.267, 0, 0.242);
      sheet.visible = phase >= 0 && phase < 3 * 0.267 && turn > 0 && turn < 1;
      sheet.rotation.y = -turn * PI;
    },
  };
}

// Brass coat-check rail, with six low hooks and five high. The stream
// of returning couriers is offset so that the player can count them.
export function bags(): Miniature {
  const group = table();
  const rack = workshop();
  const lining = rack.metal(0x281827, 12);
  lining.specular.setHex(0x2a1122);
  const leather = [0x9e4522, 0x99404d, 0x2a5662].map((c) => rack.metal(c, 12));
  for (const side of [-1, 1]) {
    rack.spindle(rack.brass, 6, 9, 219, 204 * side, 110, -46);
    rack.spindle(rack.gold, 15, 18, 10, 204 * side, 5, -46, 8);
    rack.gem(rack.gold, 11, 18, 204 * side, 221, -46);
  }
  for (const y of [100, 211]) {
    rack.box(lining, 410, 17, 18, 0, y, -46);
    rack.box(rack.gold, 418, 3, 18, 0, y + 9, -46);
  }
  const pigeon = workshop();
  const neck = pigeon.metal(0x247972, 32, 0.18);
  const slate = pigeon.metal(0x5d7087, 14);
  slate.specular.setHex(0x7a5f55);
  pigeon.spindle(neck, 10, 18, 32, 0, -20, 0, 10);
  pigeon.sphere(slate, 15, 0, 0, 0);
  pigeon.add(new T.ConeGeometry(6, 17, 7), pigeon.brass, 0, -4, 20, 0, 1.9);
  for (const side of [-1, 1]) {
    pigeon.sphere(pigeon.gold, 4, 11 * side, 1, 9);
    pigeon.sphere(pigeon.black, 2.7, 12 * side, 1, 11);
  }
  const model = pigeon.finish();
  const birds = Array.from({ length: 11 }, (_, i) => {
    const x = (i < 6 ? i - 2.5 : i - 8) * 65;
    const y = i < 6 ? 31 : 142;
    const hide = leather[(i * 2 + Math.floor(i / 4)) % 3];
    rack.hoop(rack.gold, 6, 2, x, y + 67, -31);
    rack.spindle(rack.gold, 4, 4, 10, x, y + 72, -31, 8);
    rack.box(lining, 55, 38, 3, x, y, -22);
    for (const side of [-1, 1]) {
      rack.box(rack.brass, 5, 60, 5, x + side * 13, y + 41, -18, side * 0.41);
      rack.box(hide, 4, 46, 43, x + side * 26, y, 0);
      rack.gem(rack.gold, 2, 3, x + side * 21, y + 14, 27);
    }
    rack.box(hide, 55, 48, 6, x, y, 22);
    rack.box(lining, 55, 6, 4, x, y + 20, 26);
    rack.box(rack.brass, 10, 32, 4, x, y + 5, 27);
    rack.box(rack.gold, 14, 10, 5, x, y - 2, 29);
    rack.box(lining, 7, 4, 3, x, y - 2, 32);
    const head = model.clone();
    group.add(head);
    head.position.set(x, y, -1);
    return { head, y };
  });
  group.add(rack.finish());
  return {
    group,
    tableau: 0.94,
    seek(p) {
      for (let i = 0; i < birds.length; i++) {
        const { head, y } = birds[i];
        const start = 0.043 + i * 0.071;
        const rise = smoothstep(p, start, start + 0.147);
        const awake = smoothstep(p, start + 0.122, start + 0.218);
        const bounce = Math.sin(rise * PI);
        head.scale.setScalar(0.59 + 0.41 * rise);
        head.position.y = y + rise * (36 + (i % 3) * 3) + bounce * 9;
        head.rotation.z = Math.cos(i * 1.92) * 0.25;
        head.rotation.x = 0.64 - 0.79 * rise + 0.25 * awake;
        head.rotation.y = (i % 2 ? 1 : -1) * (0.49 + 0.32 * Math.sin(i + awake * 2));
      }
    },
  };
}
