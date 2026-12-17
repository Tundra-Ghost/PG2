import * as T from 'three';
import type { Miniature } from './Miniature';
import { workshop, stageProp } from './CinemaSet';
import { lettering } from './CinemaEngraving';
import { shadow, table } from './MiniatureSet';
import { river, beacon, orders } from './FerryRiver';

const { sin, cos, PI } = Math;
const { smoothstep } = T.MathUtils;

export function depth(): Miniature {
  const group = table();
  const w = workshop();
  const board = w.metal(0x12353b, 11);
  board.specular.setHex(0x1f4258);
  const chalk = new T.MeshBasicMaterial({ color: 0xffedce });
  const amber = new T.MeshBasicMaterial({ color: 0xffab53 });
  w.box(w.brass, 334, 207, 29, 0, 117, -25);
  w.box(board, 324, 198, 31, 0, 117, -24);
  for (const side of [-1, 1]) {
    w.spindle(w.brass, 9, 10, 226, side * 143, 111, -40);
    w.gem(w.gold, 14, 19, side * 143, 219, -40);
  }
  for (let i = 0; i < 8; i++) {
    const y = 54 + i * 21;
    w.box(i === 7 ? amber : chalk, i % 2 ? 23 : 37, 2, 2, -121, y, -6);
    for (let j = 0; j < 3; j++) {
      w.box(chalk, 9, 1.6, 2, -127, y + j * 5.25, -6);
    }
    lettering(w, i === 7 ? amber : chalk, String(i + 1), 15, -88, y, -6);
  }
  // Every four chalk strokes are crossed on the fifth. A new row carries
  // exactly the same date even when the water has covered the old one.
  const rows = Array.from({ length: 6 }, (_, i) => {
    const tag = workshop();
    const tone = i === 5 ? amber : chalk;
    lettering(tag, tone, 'OCT 17', i === 5 ? 24 : 18, -5, 0, 1);
    for (let j = 0; j < 2; j++) {
      for (let k = 0; k < 4; k++) tag.box(tone, 2.3, 18, 1, 66 + 47 * j + 8 * k, 0, 1, -0.132);
      tag.box(tone, 37, 2, 1, 78 + 47 * j, 0, 2, 0.359);
    }
    const strip = tag.finish();
    strip.position.set(0, 46 + i * 28, -6);
    strip.rotation.z = sin(i * 5.3) * 0.036;
    group.add(strip);
    return strip;
  });
  const float = workshop();
  float.box(w.ruby, 52, 7, 13, 0, 0, 0);
  float.gem(w.light, 8, 11, 19, 0, 5);
  const index = float.finish();
  group.add(w.finish(), index);
  const water = river(group);
  return {
    group,
    tableau: 0.901,
    seek(p) {
      const height = 32 + 55 * smoothstep(p, 0.035, 0.908);
      water(p, height);
      index.position.set(-127, height + 6 + sin(p * 18) * 2, 4);
      for (let i = 0; i < rows.length; i++) {
        const draw = smoothstep(p, 0.052 + i * 0.143, 0.154 + i * 0.143);
        rows[i].visible = draw > 0;
        rows[i].scale.y = 0.39 + draw * 0.61;
      }
    },
  };
}

export function waterline(): Miniature {
  const group = table();
  const { lamp, seek } = beacon();
  lamp.position.set(-166, -9, -133);
  const ledge = workshop();
  ledge.box(ledge.brass, 71, 14, 75, -166, -16, -129);
  group.add(ledge.finish());
  group.add(lamp);
  const warning = new T.MeshBasicMaterial({ color: 0xe72136 });
  const bands = workshop();
  const glow = new T.MeshBasicMaterial({
    color: 0xeb3444,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });
  bands.box(glow, 416, 2, 58, 0, 1, 0);
  for (let j = -3; j <= 3; j++) {
    for (const side of [-1, 1]) {
      bands.box(warning, 58, 2, 3, j * 60, 2, side * 27);
      bands.box(warning, 3, 2, 58, j * 60 + 27 * side, 2, 0);
    }
  }
  const rank = bands.finish();
  group.add(rank);
  const foam = river(group, 424, 54);
  const piece = stageProp('rook');
  piece.scale.setScalar(0.364);
  const shade = shadow(group, 24);
  group.add(piece);
  return {
    group,
    tableau: 0.92,
    seek(p) {
      const power = orders(p);
      const move = smoothstep(p, 0.282, 0.534);
      const escape = smoothstep(p, 0.541, 0.747);
      const rise = smoothstep(p, 0.767, 0.935);
      seek(power + 0.39 * rise);
      rank.position.z = -60 * move;
      rank.position.y = rise * 15;
      glow.opacity = 0.46 - 0.31 * rise;
      warning.color.setHex(0xff273d).multiplyScalar(0.83 + 0.21 * sin(PI * p * 8));
      piece.position.set(60, 30 + 13 * sin(escape * PI), -60 + 120 * escape);
      shade.position.set(60, 0.6, piece.position.z);
      foam(p, -8 + 16 * rise, -60);
    },
  };
}

function passenger(headColour: number) {
  const w = workshop();
  const down = w.metal(headColour, 37);
  down.specular.setHex(0x584337);
  const orange = w.metal(0xdd7134, 47, 0.17);
  w.spindle(down, 20, 24, 31, 0, -16, 0, 12);
  w.sphere(down, 22, 0, 0, 0);
  w.add(new T.ConeGeometry(9, 26, 6), w.gold, 0, -4, 27, 0, PI * 0.518);
  for (const side of [-1, 1]) {
    w.sphere(w.brass, 5, 13 * side, 2, 17);
    w.sphere(w.black, 4, 13 * side, 2, 19);
    w.sphere(w.light, 1.4, 13 * side, 4, 22);
  }
  const head = w.finish();
  const bill = new T.Mesh(new T.ConeGeometry(6, 23, 5).rotateX(PI * 0.5).translate(0, 0, 11), orange);
  bill.position.set(0, -11, 15);
  head.add(bill);
  return { head, bill };
}

export function rations(): Miniature {
  const group = table();
  const w = workshop();
  const blue = w.metal(0x153045, 24);
  blue.specular.setHex(0x382837);
  w.box(blue, 393, 53, 97, 0, 31, -12);
  w.box(w.brass, 402, 8, 106, 0, 7, -12);
  w.box(w.gold, 398, 4, 107, 0, 57, -12);
  for (let j = -2; j <= 2; j++) {
    w.hoop(w.brass, 13, 2, 60 * j, 30, 38);
    w.gem(w.light, 5, 8, 60 * j, 30, 38);
  }
  w.box(blue, 400, 18, 26, 0, 68, 49);
  w.box(w.gold, 409, 4, 27, 0, 77, 49);
  for (const side of [-1, 1]) {
    w.spindle(w.brass, 6, 6, 79, side * 187, 44, 43, 8);
    w.hoop(w.ruby, 21, 5, side * 158, 45, 67);
    for (const dx of [-1, 1]) w.box(w.ivory, 9, 13, 12, side * 158 + 21 * dx, 45, 67);
  }
  group.add(w.finish());
  const faces = [0xc2b9a5, 0xe4d6bf, 0x939c9e, 0xbed5db, 0xede3c7, 0x929098].map((c, i) => {
    const bird = passenger(c);
    bird.head.position.x = -150 + 60 * i;
    bird.head.position.z = 8;
    group.add(bird.head);
    return bird;
  });
  const baker = workshop();
  const upper = baker.metal(0xc66c2c, 25, 0.12);
  baker.add(new T.SphereGeometry(1, 20, 12).scale(37, 16, 16), upper, 0, 0, 0);
  for (let i = -1; i <= 1; i++) baker.box(baker.ivory, 4, 12, 4, i * 15, 7, 13, -0.481);
  const loaf = baker.finish();
  group.add(loaf);
  return {
    group,
    tableau: 0.641,
    seek(p) {
      const pass =
        smoothstep(p, 0.226, 0.412) +
        smoothstep(p, 0.412, 0.508) +
        smoothstep(p, 0.508, 0.594) +
        smoothstep(p, 0.594, 0.688) +
        smoothstep(p, 0.688, 0.874);
      const hop = sin((pass % 1) * PI);
      const rise = smoothstep(p, 0.08, 0.248);
      for (let i = 0; i < faces.length; i++) {
        const bird = faces[i];
        const up = smoothstep(p, 0.046 + i * 0.058, 0.205 + i * 0.058);
        const catchIt = Math.exp(-(((i - pass) / 0.209) ** 2)) * rise;
        bird.head.position.y = 38 + (67 + 7 * cos(i * 4)) * up - 5 * catchIt;
        bird.head.scale.setScalar(0.555 + 0.445 * up);
        bird.head.rotation.y = 0.69 * Math.tanh(pass - i);
        bird.head.rotation.x = -0.12 - 0.41 * catchIt;
        bird.bill.rotation.x = catchIt * 0.67;
      }
      loaf.position.set(-150 + 60 * pass, 113 + 43 * hop + 67 * (1 - rise) + 7 * cos(pass * 4), 39);
      loaf.rotation.z = 0.613 * sin(2 * PI * pass);
      loaf.scale.set(1 - 0.108 * pass, 1 - 0.085 * pass, 1 - 0.08 * pass);
    },
  };
}
