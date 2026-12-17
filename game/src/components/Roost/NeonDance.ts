import * as T from 'three';
import { workshop } from './CinemaSet';
import type { Miniature } from './Miniature';
import { table, shadow } from './MiniatureSet';
import { alley, ice, rose } from './NeonMarquee';

const { smoothstep, lerp } = T.MathUtils;
const { PI, sin, cos } = Math;

// Board pieces from the alley magician's act. Brass talons stay planted
// during a bow. The reflected player wears the same mask in another colour.
function automaton(parent: T.Group, assistant: boolean) {
  const feet = workshop();
  const ribbon = new T.MeshBasicMaterial({ color: assistant ? ice : rose });
  const piece = new T.Group();
  parent.add(piece);
  const shade = shadow(parent, 36);
  feet.spindle(feet.black, 18, 24, 6, 0, 5, 0);
  feet.hoop(ribbon, 22, 1.6, 0, 5, 0, true);
  for (const side of [-1, 1]) {
    feet.spindle(feet.gold, 4, 3, 19, side * 9, 14, 4, 8);
    for (let i = -1; i <= 1; i++) {
      feet.add(new T.ConeGeometry(3.7, 20, 8), feet.gold, 9 * side + i * 5, 4, 16, 0, PI / 2, i * 0.49);
    }
  }
  piece.add(feet.finish());
  const w = workshop();
  const fabric = w.metal(assistant ? 0x184f66 : 0x702759, 38, 0.15);
  const enamel = w.metal(0x161135, 68);
  enamel.specular.setHex(0x51406b);
  // A flared coat and chess collar.
  w.spindle(fabric, 12, 26, 40, 0, 16, 0, 16);
  w.hoop(w.brass, 26, 2.5, 0, -4, 0, true);
  w.hoop(ribbon, 24, 1.8, 0, 1, 0, true);
  w.hoop(w.gold, 18, 3, 0, 37, 0, true);
  for (const side of [-1, 1]) {
    w.gem(w.ivory, 8, 15, side * 5, 25, 14);
    w.box(fabric, 8, 8, 7, side * 5, 31, 21, 0.63 * side);
  }
  w.sphere(w.gold, 3.8, 0, 31, 24);
  w.sphere(w.black, 19, 0, 55, 0);
  // A domino mask with a gold beak and two inlaid eye holes.
  for (const side of [-1, 1]) {
    w.box(w.gold, 19, 12, 6, side * 9, 55, 16, 0.25 * side);
    w.box(enamel, 12, 7, 4, side * 9, 55, 18, 0.24 * side);
    w.sphere(ribbon, 2.4, side * 9, 55, 20);
  }
  w.add(new T.ConeGeometry(6, 17, 5), w.gold, 0, 48, 24, 0, 2);
  w.spindle(enamel, 28, 29, 4, 0, 69, 0);
  w.spindle(enamel, 20, 16, 24, 0, 83, 0);
  w.spindle(ribbon, 17, 18, 6, 0, 75, 0);
  w.hoop(w.gold, 20, 1.5, 0, 95, 0, true);
  const direction = assistant ? 1 : -1;
  for (let i = 0; i < 3; i++)
    w.add(
      new T.OctahedronGeometry(1).scale(4, 15, 2),
      i === 1 ? w.ivory : ribbon,
      (19 + i * 3) * direction,
      86 + i * 3,
      7,
      -direction * (0.18 + i * 0.24),
    );
  const body = w.finish();
  body.position.y = 22;
  piece.add(body);
  return (x: number, y: number, z: number, turn: number, bow = 0) => {
    piece.position.set(x, y, z);
    piece.rotation.y = turn;
    body.rotation.x = bow * 1.13;
    shade.position.set(x, 1, z);
    shade.scale.setScalar(1 - 0.004 * y);
    shade.material.opacity = 0.64 - 0.004 * y;
  };
}

export function shuffle(): Miniature {
  const { group, glow } = alley();
  const a = automaton(group, false),
    b = automaton(group, true);
  return {
    group,
    tableau: 0.91,
    seek(p) {
      const down = smoothstep(p, 0.157, 0.282);
      const travel = smoothstep(p, 0.262, 0.715);
      const bounce = sin(PI * travel);
      const up = smoothstep(p, 0.69, 0.85);
      glow(1 - 0.88 * (down - up));
      // One vaulter goes over while the other ducks underneath.
      a(
        lerp(-60, 60, travel),
        bounce * 92,
        -31 * bounce,
        0.4 - 1.1 * travel - PI * 2 * travel,
        0.09 * (down - up),
      );
      b(lerp(120, -60, travel), bounce * 4, 23 * bounce, -0.4 + 1.1 * travel, 0.65 * bounce);
    },
  };
}

function mirror(parent: T.Group) {
  const w = workshop();
  const silver = w.metal(0xb8ddff, 91, 0.05);
  const pool = w.metal(0x251943, 82, 0.23);
  const rim = new T.MeshBasicMaterial({ color: ice });
  const glint = new T.MeshBasicMaterial({ color: 0x6462a4 });
  // Hinged bevel with a dark silvered face. It is an independent model,
  // not a second render of any player.
  w.add(new T.CylinderGeometry(82, 82, 19, 48).scale(1, 1, 1.12), silver, 0, 111, 0, 0, PI / 2);
  w.add(new T.CylinderGeometry(78, 78, 3, 48).scale(1, 1, 1.12), pool, 0, 111, 10, 0, PI / 2);
  w.add(new T.TorusGeometry(72, 2, 5, 48).scale(1, 1.12, 1), rim, 0, 111, 13);
  for (const side of [-1, 1]) {
    w.box(w.brass, 7, 112, 10, side * 84, 61, 0);
    w.spindle(w.gold, 10, 13, 10, side * 84, 6, 0, 10);
    w.gem(silver, 10, 15, side * 84, 118, 0);
    w.gem(rim, 8, 13, 0, 111 + side * 90, 12);
  }
  w.box(glint, 102, 5, 1, -31, 141, 12, 0.86);
  w.box(glint, 92, 2, 1, -23, 147, 12, 0.86);
  w.box(glint, 60, 8, 1, 41, 77, 12, 0.86);
  w.box(w.brass, 170, 8, 12, 0, 14, 0);
  const gate = w.finish();
  parent.add(gate);
  return (travel: number, pulse: number) => {
    gate.position.set(travel * 90, 0, -47);
    gate.rotation.y = (1 - travel) * 1.42;
    rim.color.setHex(ice).multiplyScalar(0.4 + pulse * 0.6);
    pool.emissiveIntensity = 0.19 + pulse * 1.5;
  };
}

export function doubleStep(): Miniature {
  const group = table();
  const glass = mirror(group);
  const a = automaton(group, false),
    b = automaton(group, true);
  // The assistant takes the unreturned step, leaving a blue footprint
  // on her first square. The magician's left square stays occupied.
  const print = workshop();
  const blue = new T.MeshBasicMaterial({ color: ice });
  print.hoop(blue, 21, 2, 60, 1, 0, true);
  for (let i = -1; i <= 1; i++)
    print.add(new T.BoxGeometry(3, 3, 16), blue, 60 + i * 5, 2, 3, 0, 0, i * 0.52);
  const toe = print.finish();
  group.add(toe);
  return {
    group,
    tableau: 0.875,
    seek(p) {
      const enter = smoothstep(p, 0.035, 0.366);
      const first = smoothstep(p, 0.389, 0.561);
      const extra = smoothstep(p, 0.68, 0.86);
      const step = sin(PI * first);
      const skip = sin(PI * extra);
      glass(enter, step * 0.36 + skip);
      a(-120 + first * 60, 24 * step, 0, 0.37 + 0.31 * step, 0.084 * step + 0.265 * extra);
      b(
        120 - first * 60 + 60 * extra,
        24 * step + 28 * skip,
        0,
        -0.37 - 0.31 * step + 0.63 * skip,
        0.084 * step,
      );
      toe.visible = extra > 0.06;
      blue.color.setHex(ice).multiplyScalar(0.63 + 0.37 * skip);
    },
  };
}

// A rail-mounted clapper and bicycle bell. The lever is visibly linked to
// its pivot and rebounds between the three short strikes and the long ring.
function bicycle(parent: T.Group) {
  const w = workshop();
  const light = w.metal(0xcde8ff, 87);
  w.add(new T.CylinderGeometry(7, 7, 105, 16), light, 0, 35, 0, PI / 2);
  w.spindle(w.brass, 8, 11, 35, 0, 18, 0);
  w.add(new T.CylinderGeometry(11, 11, 41, 20), w.black, 35, 35, 0, PI / 2);
  for (let i = 0; i < 6; i++)
    w.add(new T.TorusGeometry(11, 1, 4, 16), w.brass, 19 + i * 6, 35, 0, 0, 0, PI / 2);
  w.spindle(w.gold, 8, 9, 14, -14, 46, 0);
  const bar = w.finish();
  bar.position.set(152, 0, 40);
  parent.add(bar);
  const cover = workshop();
  cover.add(new T.SphereGeometry(24, 24, 10, 0, PI * 2, 0, PI / 2), cover.gold, 0, 0, 0);
  cover.hoop(cover.brass, 24, 2, 0, 0, 0, true);
  cover.sphere(cover.light, 4, 0, 24, 0);
  const cap = cover.finish();
  cap.position.set(-14, 52, 0);
  const lever = workshop();
  lever.box(light, 4, 26, 4, 0, 12, 0);
  lever.sphere(lever.black, 6, 0, 26, 0);
  const hammer = lever.finish();
  hammer.position.set(19, 36, 0);
  bar.add(cap, hammer);
  return (p: number) => {
    const n = Math.min(3, Math.max(0, Math.round((p - 0.51) / 0.121)));
    const d = p - 0.51 - n * 0.121;
    const strike = Math.exp(-((d / 0.027) ** 2));
    hammer.rotation.z = -0.69 + strike * 0.94;
    cap.rotation.z = d < 0 ? 0 : 0.105 * sin(d * 250) * Math.exp(-21 * d);
  };
}

export function curtain(): Miniature {
  const { group, glow } = alley();
  const a = automaton(group, false),
    b = automaton(group, true);
  const applause = bicycle(group);
  return {
    group,
    tableau: 0.57,
    seek(p) {
      const bow = smoothstep(p, 0.17, 0.462) - smoothstep(p, 0.652, 0.903);
      const face = 0.28 + 0.64 * bow;
      glow(0.77 + 0.23 * bow);
      a(-122, 0, 0, face, bow * 0.74);
      b(51, 0, 0, -face, bow * 0.74);
      applause(p);
    },
  };
}

export function landing(): Miniature {
  const { group, glow } = alley();
  const a = automaton(group, false),
    b = automaton(group, true);
  const motes = new T.Group();
  const flares = [rose, ice].map((color) => {
    const w = workshop();
    w.gem(new T.MeshBasicMaterial({ color }), 4, 10, 0, 0, 0);
    return w.finish();
  });
  for (let i = 0; i < 12; i++) motes.add(flares[i < 6 ? 0 : 1].clone());
  group.add(motes);
  return {
    group,
    tableau: 0.523,
    seek(p) {
      const dark = smoothstep(p, 0.033, 0.191);
      const light = smoothstep(p, 0.734, 0.944);
      glow(1 - 0.94 * (dark - light));
      const fall = smoothstep(p, 0.183, 0.421);
      const recoil = smoothstep(p, 0.421, 0.58);
      const y = 58 * (1 - fall * fall) + 9 * sin(PI * recoil);
      const turn = 0.52 * smoothstep(p, 0.585, 0.934);
      a(-60, y, 23, turn, sin(PI * recoil) * 0.29);
      b(60, y, 23, -turn, sin(PI * recoil) * 0.29);
      const rise = smoothstep(p, 0.421, 0.73);
      motes.visible = rise > 0 && rise < 1;
      for (let i = 0; i < 12; i++) {
        const angle = (i * PI) / 3;
        const r = rise * 39 + 36;
        const fleck = motes.children[i];
        fleck.position.set(
          (i < 6 ? -60 : 60) + r * cos(angle),
          5 + (42 + (i % 3) * 14) * sin(PI * rise),
          23 + r * sin(angle),
        );
        fleck.rotation.z = angle + rise * 4;
        fleck.scale.setScalar(sin(PI * Math.sqrt(rise)));
      }
    },
  };
}
