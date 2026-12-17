import * as T from 'three';
import type { Miniature } from './Miniature';
import { workshop } from './CinemaSet';
import { lettering } from './CinemaEngraving';
import { drumStart, drumStep } from './BelfryCues';
import { stand, roll, haze, stamp } from './BelfryWorkshop';

const { PI, cos, sin, exp } = Math;
const columns = [-76, 0, 76];
const jewel = [0x18c7e7, 0xed2152, 0xffab26];
const centre = 96;
const radius = 62;

function barrel() {
  const w = workshop();
  function turn(m: T.Material, r: number, length: number, x: number) {
    w.add(new T.CylinderGeometry(r, r, length, 48), m, x, 0, 0, PI / 2);
  }
  const burnished = w.metal(0xbc7532, 23);
  burnished.specular.setHex(0xd5935c);
  const enamel = w.metal(0x103f48, 43);
  enamel.specular.setHex(0x34556c);
  turn(burnished, radius, 242, 0);
  turn(w.black, 14, 333, 0);
  for (const x of [-114, -38, 38, 114]) {
    turn(enamel, 63, 13, x);
    for (const side of [-1, 1]) turn(w.gold, 64, 2.5, x + side * 6.5);
    for (let j = 0; j < 20; j++) {
      const a = (j * PI) / 10;
      w.add(new T.OctahedronGeometry(1).scale(4, 3, 6), w.gold, x, 63 * cos(a), 63 * sin(a), 0, a);
    }
  }
  for (const side of [-1, 1]) {
    turn(w.brass, 59, 6, side * 124);
    turn(w.gold, 49, 8, side * 125);
    turn(enamel, 37, 9, side * 126);
    turn(w.gold, 24, 12, side * 128);
  }
  // Quarter turns within a voice. The three tracks are offset by a
  // twelfth of a turn so a single tooth tips a jack at each onset.
  for (let i = 0; i < 12; i++) {
    const x = columns[i % 3],
      a = (-i * PI) / 6;
    function peg(m: T.Material, r: number, h: number, y: number) {
      w.add(new T.CylinderGeometry(r, r, h, 12), m, x, y * cos(a), y * sin(a), 0, a);
    }
    peg(w.brass, 12, 4, 63);
    peg(w.gold, 7, 13, 68);
    peg(w.light, 5, 1, 75);
    for (const s of [-1, 1]) {
      w.add(new T.BoxGeometry(2, 2, 22), w.gold, x + s * 23, 62 * cos(a), 62 * sin(a), 0, a);
      w.gem(w.brass, 3, 3, x + s * 23, 62 * cos(a + 0.29), 62 * sin(a + 0.29));
    }
  }
  // Wind the handle with the axle.
  turn(w.brass, 22, 8, 161);
  w.box(w.gold, 8, 59, 12, 163, 25, 0);
  for (let i = 0; i < 18; i++) {
    const a = (i * PI) / 9;
    w.add(new T.BoxGeometry(7, 8, 5), w.gold, 161, 22 * cos(a), 22 * sin(a), 0, a);
  }
  w.add(new T.CylinderGeometry(8, 11, 27, 12), enamel, 180, 52, 0, PI / 2);
  w.sphere(w.gold, 10, 194, 52, 0);
  const drum = w.finish();
  drum.name = 'cylinder';
  drum.position.y = centre;
  return drum;
}

function oakCase() {
  const w = workshop();
  const wood = w.metal(0x642139, 37),
    inlay = w.metal(0x125155, 45);
  wood.specular.setHex(0x5a3f48);
  w.box(wood, 323, 23, 142, 0, 18, 0);
  for (const y of [6, 28]) w.box(w.gold, 327, 4, 145, 0, y, 0);
  for (const s of [-1, 1]) {
    const x = s * 143;
    w.box(inlay, 21, 32, 132, x, 43, 0);
    w.box(w.brass, 17, 83, 39, x, 69, 0);
    w.add(new T.CylinderGeometry(27, 27, 19, 24), w.gold, x, centre, 0, PI / 2);
    w.add(new T.CylinderGeometry(18, 18, 23, 24), wood, x, centre, 0, PI / 2);
    for (const side of [-1, 1]) {
      roll(
        w,
        w.gold,
        [
          [x, 45, side * 54],
          [x, 69, side * 44],
          [x, 82, side * 22],
          [x, 105, side * 18],
        ],
        5,
      );
    }
    w.spindle(inlay, 7, 12, 147, x, 115, -55);
    for (const y of [53, 139, 166, 183]) w.spindle(w.gold, 13, 13, 6, x, y, -55);
    w.gem(w.gold, 12, 21, x, 201, -55);
    w.gem(w.ruby, 9, 13, x, 200, -49);
    w.spindle(w.brass, 13, 15, 10, x, 5, 52);
    for (let i = 0; i < 8; i++) w.gem(i % 2 ? w.gold : w.brass, 5, 7, s * (12 + 18 * i), 17, 71);
  }
  for (const y of [166, 184]) w.add(new T.CylinderGeometry(5, 5, 297, 12), w.gold, 0, y, -55, PI / 2);
  return w.finish();
}

function jack(j: number) {
  const w = workshop();
  const ink = w.metal(0x0d1732, 57);
  ink.specular.setHex(0x080f18);
  const stone = w.metal(jewel[j], 32, 0.35);
  // Each ivory finger lifts a hammer against its own taut string.
  w.box(w.brass, 17, 6, 112, 0, 0, 55);
  w.box(w.ivory, 21, 5, 109, 0, 4, 55);
  w.box(w.gold, 5, 2, 83, 0, 7, 42);
  w.box(ink, 47, 22, 33, 0, -1, 101);
  w.box(w.gold, 49, 3, 34, 0, 10, 101);
  w.box(w.gold, 47, 3, 34, 0, -11, 101);
  for (const s of [-1, 1]) {
    w.gem(stone, 5, 8, s * 16, 0, 118);
    roll(
      w,
      w.gold,
      [
        [s * 8, 5, 27],
        [s * 17, 7, 57],
        [s * 21, 4, 67],
        [s * 12, 4, 88],
      ],
      2,
    );
  }
  lettering(w, w.light, 'DFA'[j], 14, 0, 0, 119);
  w.sphere(stone, 7, 0, 9, 77);
  const lever = w.finish();
  lever.name = 'jack-' + j;
  lever.position.set(0, 166, -55);
  const mount = workshop();
  for (const side of [-1, 1]) {
    mount.sphere(mount.gold, 4, 0, 184, side * 55);
    if (side === 1) {
      // Bent return arch anchors the front hitch to the fixed beam.
      roll(
        mount,
        mount.brass,
        [
          [24, 184, -55],
          [24, 210, -39],
          [24, 207, 34],
          [22, 193, 55],
          [0, 184, 55],
        ],
        2.6,
      );
    }
  }
  const group = mount.finish();
  group.position.x = columns[j];
  group.add(lever);
  const wire = new T.MeshBasicMaterial({ color: 0xf3c073 });
  const half = new T.Mesh(new T.CylinderGeometry(1.25, 1.25, 1, 6), wire);
  const other = half.clone();
  const glow = haze(52, jewel[j]);
  glow.position.set(0, 202, 73);
  const echoMaterial = new T.MeshBasicMaterial({ color: jewel[j], transparent: true, depthWrite: false });
  const note = workshop();
  stamp(note, echoMaterial);
  const echo = note.finish();
  group.add(half, other, glow, echo);
  return {
    group,
    seek(p: number) {
      const elapsed = (p - drumStart) / drumStep - j;
      const count = T.MathUtils.clamp(Math.floor((elapsed + 0.52) / 3), 0, 3);
      const t = elapsed - 3 * count;
      const push = 1 - T.MathUtils.smoothstep(Math.abs(t), 0, 0.52);
      const ring = t < 0 ? 0 : exp(-1.27 * t);
      const give = t < 0 ? 0 : 3 * sin(32 * t) * exp(-3 * t);
      lever.rotation.x = -0.152 * push + 0.0037 * give;
      const height = Math.max(0, push * 11.5 - 2) + give;
      half.position.set(0, 184 + height / 2, -16.5);
      other.position.set(0, 184 + height / 2, 38.5);
      half.scale.y = Math.hypot(77, height);
      other.scale.y = Math.hypot(33, height);
      half.rotation.x = Math.atan2(77, height);
      other.rotation.x = Math.atan2(33, -height);
      stone.emissiveIntensity = 0.25 + ring * 2;
      glow.material.opacity = 0.64 * ring;
      glow.position.y = 190 + push * 10;
      wire.color.setHex(0xf2ba70).lerp(stone.color, ring);
      echo.visible = t >= 0 && t < 2.52;
      echo.position.set(8 * sin(1.7 * t + j), 204 + t * 28, 54 - 21 * t);
      echo.scale.setScalar(0.89 + 0.31 * ring);
      echo.rotation.z = -0.17 + 0.22 * sin(t * 3);
      echoMaterial.opacity = 0.97 * (1 - T.MathUtils.smoothstep(t, 0.61, 2.52));
    },
  };
}

// A note in relief stays on each pin track after the hammer sounds.
// The drum carries the impressions back with it on the next revolution.
function impressions(i: number) {
  const ink = new T.MeshBasicMaterial({ color: 0x571726, transparent: true, depthWrite: false });
  const w = workshop();
  stamp(w, ink);
  const impression = w.finish();
  const angle = (-i * PI) / 6 + 0.33;
  impression.rotation.x = angle - PI / 2;
  impression.position.set(columns[i % 3] + 5, 63 * cos(angle), 63 * sin(angle));
  return {
    impression,
    seek(p: number) {
      ink.opacity =
        0.64 * T.MathUtils.smoothstep(p, drumStart + i * drumStep, drumStart + (i + 0.4) * drumStep);
    },
  };
}

export function chimeDrum(): Miniature {
  const group = stand(),
    drum = barrel();
  const voices = columns.map((_, i) => jack(i));
  const memories = Array.from({ length: 12 }, (_, i) => impressions(i));
  drum.add(...memories.map((m) => m.impression));
  group.add(oakCase(), drum, ...voices.map((v) => v.group));
  return {
    group,
    tableau: 0.596,
    seek(p) {
      const spin = Math.min(0.933, p);
      drum.rotation.x = ((spin - drumStart) * PI) / (6 * drumStep);
      for (const voice of voices) voice.seek(p);
      for (const memory of memories) memory.seek(p);
    },
  };
}
