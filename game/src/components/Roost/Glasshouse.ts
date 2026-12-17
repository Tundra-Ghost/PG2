import * as T from 'three';
import { workshop } from './CinemaSet';
import { table, shadow } from './MiniatureSet';
import type { Miniature } from './Miniature';
import { branch, pear, sprig } from './Orchard';

const { PI, sin, cos } = Math;
const { lerp, smoothstep } = T.MathUtils;

function signal() {
  const w = workshop();
  const lamps = [0xff4057, 0xffb627, 0x8bfa9a].map((color, i) => {
    const lamp = new T.MeshBasicMaterial({ color });
    w.sphere(lamp, 10, 0, 167 - 25 * i, 12);
    w.hoop(w.gold, 11, 1.6, 0, 167 - 25 * i, 16);
    return { lamp, color };
  });
  w.box(w.black, 37, 82, 22, 0, 142, 0);
  w.box(w.gold, 39, 4, 23, 0, 185, 0);
  w.spindle(w.brass, 5, 7, 111, 0, 56, 0, 8);
  w.spindle(w.black, 14, 19, 14, 0, 7, 0, 8);
  const pole = w.finish();
  pole.position.set(-178, 0, 60);
  return {
    pole,
    seek(p: number) {
      const index = p < 0.243 ? 0 : p < 0.51 ? 1 : 2;
      for (let i = 0; i < lamps.length; i++)
        lamps[i].lamp.color.setHex(lamps[i].color).multiplyScalar(index === i ? 1 : 0.105);
    },
  };
}

function greenhouse() {
  const w = workshop();
  const iron = w.metal(0x224138, 46);
  const snow = new T.MeshBasicMaterial({ color: 0xd7f6ff });
  const frost = w.metal(0x9de5ff, 58, 0.12);
  frost.specular.setHex(0x75d5fc);
  frost.transparent = true;
  frost.opacity = 0.38;
  frost.depthWrite = false;
  const glass = w.metal(0x65cee9, 57, 0.04);
  glass.transparent = true;
  glass.opacity = 0.156;
  glass.depthWrite = false;
  glass.specular.setHex(0x81c6c2);
  const timber = w.metal(0x553414, 27);
  const green = [w.metal(0x3e9448, 32, 0.13), w.metal(0x8cac2c, 31, 0.17)];
  const slope = Math.atan2(61, 75);
  const roof = Math.hypot(61, 75);
  w.box(iron, 312, 15, 142, 0, 7, 0);
  w.box(w.brass, 321, 4, 147, 0, 15, 0);
  w.box(w.gold, 305, 5, 13, 0, 193, 0);
  for (const side of [-1, 1]) {
    w.box(iron, 310, 6, 9, 0, 118, side * 61);
    w.box(w.gold, 310, 2, 12, 0, 122, side * 61);
    w.box(glass, 296, 99, 2, 0, 66, side * 61);
    w.box(glass, 2, 99, 120, side * 150, 66, 0);
    for (let i = -5; i <= 5; i += 2) {
      const x = i * 30;
      w.spindle(iron, 3, 4, 102, x, 67, side * 61, 8);
      w.add(new T.BoxGeometry(6, roof, 6), iron, x, 155.5, side * 30.5, 0, -side * slope);
    }
    for (let i = -2; i <= 2; i++) {
      if (i === 0 && side === 1) continue;
      w.add(new T.BoxGeometry(56, roof - 4, 3), frost, i * 60, 155.5, side * 30.5, 0, -side * slope);
      if (side === 1) {
        for (let k = 0; k < 4; k++) w.gem(snow, 2, 6 + (k % 3) * 3, i * 60 - 19 + k * 13, 115, 65);
      }
    }
  }
  // The orchard presses right up against the frame.
  for (let i = -2; i <= 2; i++) {
    const x = 54 * i;
    const dz = (i % 2) * 19;
    branch(
      w,
      timber,
      [
        [x, 12, dz],
        [x - 9, 72, dz - 5],
        [x + 7, 101, dz - 7],
        [x + 2, 152, 0],
      ],
      7,
    );
    for (let j = 0; j < 8; j++) {
      const side = j % 2 ? 1 : -1;
      const y = 39 + j * 14;
      const d = Math.max(-30, dz) + (j % 3) * 13;
      branch(
        w,
        timber,
        [
          [x, y, dz],
          [x + side * 11, y + 8, d],
          [x + side * 23, y + 12, d],
        ],
        2,
      );
      sprig(w, green[(j + i + 4) % 2], x + side * 17, y + 11, d, 34, -side * 0.73);
      sprig(w, green[(j - i + 4) % 2], x + side * 17, y + 11, d + 1, 27, side * 0.45);
    }
  }
  const fruit = pear();
  fruit.position.set(-23, 96, 36);
  fruit.scale.setScalar(0.758);
  const panel = workshop();
  panel.box(frost, 56, roof - 4, 3, 0, roof * 0.5, 0);
  for (const side of [-1, 1]) {
    panel.box(w.gold, 3, roof, 5, side * 28, roof * 0.5, 0);
    panel.box(w.brass, 56, 4, 5, 0, roof * (side + 1) * 0.5, 0);
  }
  panel.box(snow, 3, 42, 2, 0, roof * 0.5, 2);
  for (const side of [-1, 1]) panel.box(snow, 3, 42, 2, 0, roof * 0.5, 2, (side * PI) / 3);
  const pane = panel.finish();
  pane.position.set(0, 118, 61);
  pane.rotation.x = -slope;
  const frame = w.finish();
  frame.add(pane, fruit);
  return { frame, pane, slope };
}

export function conservatory(vent = false): Miniature {
  const group = table();
  shadow(group, 92).scale.x = 1.78;
  const { frame, pane, slope } = greenhouse();
  frame.position.x = vent ? 0 : 26;
  group.add(frame);
  if (!vent) {
    const road = signal();
    group.add(road.pole);
    return {
      group,
      tableau: 0.788,
      seek(p) {
        road.seek(p);
        frame.rotation.y = 0.177 - 0.336 * p;
        pane.rotation.x = -slope + 0.034 * sin(PI * p * 8);
      },
    };
  }
  // Steam curls through the opening as each whorl cools. A separate
  // opacity envelope prevents popping at the ends of a plume's path.
  const vapour = new T.PlaneGeometry(2.8, 2.8, 14, 14);
  const coords = vapour.getAttribute('position');
  const opacity = new T.Float32BufferAttribute(new Float32Array(coords.count * 4), 4);
  for (let j = 0; j < coords.count; j++) {
    const r = Math.hypot(coords.getX(j), coords.getY(j));
    opacity.setXYZW(j, 1, 1, 1, (1 - smoothstep(r, 0, 1.36)) ** 2);
  }
  vapour.setAttribute('color', opacity);
  const mist = Array.from({ length: 15 }, () => {
    const puff = new T.Mesh(
      vapour,
      new T.MeshBasicMaterial({ color: 0xfff6d7, vertexColors: true, transparent: true, depthWrite: false }),
    );
    group.add(puff);
    return puff;
  });
  return {
    group,
    tableau: 0.64,
    seek(p) {
      const open = smoothstep(p, 0.092, 0.417);
      const recoil = smoothstep(p, 0.417, 0.62);
      pane.rotation.x = lerp(-slope, 2.368, open) - 0.281 * sin(PI * recoil);
      for (let i = 0; i < mist.length; i++) {
        const t = smoothstep(p, 0.237 + i * 0.034, 0.596 + i * 0.034);
        const puff = mist[i];
        const r = 15 + t * 24;
        puff.position.set(
          9 * cos(2.39 * i) + 23 * t * sin(6 * t + i),
          145 + 117 * t,
          41 + 12 * sin(t * 6 + i),
        );
        puff.scale.set(r, r * 1.23, 0.9 * r);
        puff.material.opacity = 0.84 * sin(PI * t);
        puff.visible = t > 0 && t < 1;
      }
    },
  };
}

export function distress(): Miniature {
  const group = table();
  const w = workshop();
  const stem = w.metal(0x6b3225, 37);
  const frost = w.metal(0x86bcdb, 64, 0.087);
  frost.specular.setHex(0x346277);
  frost.transparent = true;
  frost.opacity = 0.361;
  frost.depthWrite = false;
  const light = new T.MeshBasicMaterial({ color: 0xffd680 });
  w.box(w.brass, 363, 17, 147, 0, 9, 0);
  w.box(w.gold, 346, 4, 141, 0, 18, 0);
  // The glass sits in front of the root. Its reflection is the point of
  // contact. A ripple travels outwards only after the tip meets the pane.
  w.box(frost, 298, 173, 5, 0, 110, 43);
  const glint = new T.MeshBasicMaterial({
    color: 0x9cced3,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  for (const side of [-1, 1]) {
    w.box(glint, 5, 67, 2, side * 112, 110 + side * 43, 48, -0.66);
    w.box(glint, 2, 48, 2, side * 112 + 13, 110 + side * 43, 48, -0.66);
  }
  for (const side of [-1, 1]) {
    w.box(w.brass, 14, 187, 21, 152 * side, 112, 42);
    w.box(w.gold, 6, 188, 6, 152 * side, 112, 53);
    w.gem(w.light, 11, 23, 152 * side, 203, 42);
    w.box(w.brass, 327, 9, 14, 0, 111 + side * 90, 42);
    w.box(w.gold, 311, 3, 3, 0, 111 + side * 90, 50);
  }
  const tube = new T.TorusGeometry(21, 8, 8, 24, PI * 0.5);
  w.add(tube, w.brass, -82, 43, -9, PI);
  w.spindle(w.gold, 12, 12, 28, -103, 31, -9);
  const vine = workshop();
  branch(
    vine,
    stem,
    [
      [0, 0, 0],
      [16, 54, 7],
      [56, 76, 12],
      [112, 63, 35],
      [154, 90, 43],
    ],
    9,
  );
  const jade = vine.metal(0x347644, 38);
  for (let j = 0; j < 3; j++) sprig(vine, jade, 29 + j * 14, 60 + 5 * j, 17, 54, 1.2 - j * 0.79);
  branch(
    vine,
    stem,
    [
      [91, 68, 24],
      [112, 97, 26],
      [134, 98, 31],
    ],
    3,
  );
  vine.gem(light, 10, 17, 154, 90, 43);
  const root = vine.finish();
  root.position.set(-103, 40, -9);
  const ring = new T.Mesh(
    new T.RingGeometry(24, 27, 32),
    new T.MeshBasicMaterial({ color: 0xffedb2, transparent: true, depthWrite: false }),
  );
  ring.position.set(51, 130, 46);
  group.add(w.finish(), root, ring);
  return {
    group,
    tableau: 0.732,
    seek(p) {
      let hit = 0,
        echo = 0;
      for (let i = 0; i < 4; i++) {
        const after = p - (i === 3 ? 0.662 : 0.119 + 0.146 * i);
        if (after < -0.062) continue;
        hit =
          smoothstep(after, -0.062, 0) *
          (1 - smoothstep(after, i === 3 ? 0.155 : 0.008, i === 3 ? 0.272 : 0.084));
        echo = smoothstep(after, 0, i === 3 ? 0.251 : 0.108);
      }
      root.rotation.y = lerp(0.39, 0.015, hit);
      root.rotation.z = 0.207 * (1 - hit);
      light.color.setHex(0xffe2a0).multiplyScalar(0.26 + 0.74 * hit);
      ring.scale.setScalar(0.44 + 2.37 * echo);
      ring.material.opacity = sin(PI * echo) * 0.87;
    },
  };
}
