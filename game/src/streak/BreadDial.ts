import { burin, type Finish } from './BreadCarving';

const { sin, cos, PI } = Math;
const gold: Finish = [0xe5a958, 1],
  brass: Finish = [0xc37834, 0.95],
  bronze: Finish = [0x814427, 0.8];
const pale: Finish = [0xffdd93, 0.94];
const midnight: Finish = [0x102655, 0.22],
  blue: Finish = [0x1d4388, 0.31],
  shade: Finish = [0x080b19, 0];
const opal: Finish = [0x33cdff, 0.62],
  berry: Finish = [0xd53653, 0.57];

type Shop = ReturnType<typeof burin>;

function cabochon(w: Shop, x: number, y: number, z: number, r: number, stone: Finish) {
  w.turn(
    brass,
    [
      [0, z],
      [r * 0.96, z],
      [r * 1.2, z - 0.9, 0.44],
    ],
    16,
    x,
    y,
  );
  w.wire(gold, r, z, 0.15 * r, 16, x, y);
  w.turn(
    stone,
    [
      [0, z + r * 0.63],
      [r * 0.53, z + r * 0.45],
      [r * 0.88, z + 0.05, 0.62],
    ],
    8,
    x,
    y,
  );
}

function casework() {
  const w = burin();
  // The nearly black, shallow bowl behind the countdown is uninterrupted.
  w.turn(shade, [
    [0, -2],
    [99, -1],
  ]);
  w.turn(gold, [
    [43.8, -1, 0.3],
    [44.3, 2, 0.74],
    [45, 3],
    [46, 2.85],
    [46.5, 0.8, 0.45],
  ]);
  w.turn(midnight, [
    [46, 0.7],
    [51, 0.7],
    [52, 0, 0.32],
    [75, 0],
  ]);
  w.turn(blue, [
    [52.2, 0.22, 0.53],
    [53.4, 0.44],
    [54, 0.33, 0.51],
    [71.8, 0.48, 0.48],
    [73.1, 1.22],
    [74, 0.64, 0.55],
  ]);
  for (const side of [-1, 1]) {
    const arc = (a: number, b: number) =>
      [(side * (side < 0 ? b : a) * PI) / 180, (side * (side < 0 ? a : b) * PI) / 180] as const;
    w.arc(brass, 55.1, 1, 0.59, ...arc(40, 143), 24);
    w.arc(gold, 72.1, 1.14, 0.49, ...arc(36, 147), 24);
  }
  for (const { satellite, x, y } of wheelBank) {
    const radius = satellite ? 8.48 : 12.31;
    w.turn(
      shade,
      [
        [0, 1],
        [radius, 1.24, 0.34],
      ],
      18,
      x,
      y,
    );
    w.wire(bronze, radius - 1, 1.12, 0.56, 18, x, y);
  }
  w.turn(blue, [
    [74, 0.3, 0.62],
    [75, 1],
    [76, 3],
    [77.5, 0.45, 0.34],
  ]);
  w.wire(brass, 51.1, 1.4, 0.88);
  w.wire(gold, 76.8, 2.1, 0.82);
  w.turn(midnight, [
    [77.5, 0.5, 0.37],
    [79, 0.1],
    [85, 0.05, 0.55],
    [91, 1, 0.73],
    [92, 2, 0.52],
  ]);
  w.wire(brass, 78.4, 1, 0.62);
  w.wire(gold, 91.5, 2, 0.92);
  w.turn(bronze, [
    [92, 1.5],
    [100, -2, 0.43],
  ]);
  w.turn(gold, [
    [92.7, 2, 0.46],
    [93.3, 3.3],
    [94.1, 3.75],
    [94.4, 3.7],
  ]);
  w.turn(
    brass,
    [
      [94.4, 3.7, 0.76, 0.16],
      [95.6, 4, 0.95, 1.46],
      [97.3, 3.2, 0.93, 1.57],
      [98, 2.6, 0.48, 0.32],
    ],
    288,
  );
  w.wire(pale, 98.65, 2, 1.1, 120);
  w.turn(
    brass,
    [
      [99.4, 2],
      [100.3, 1, 0.57],
    ],
    120,
  );
  // The little diamond cuts at the cardinal points belong to the case.
  for (let i = 0; i < 16; i++) {
    const a = (i * PI) / 8;
    w.punch(blue, 96 * sin(a), 96 * cos(a), 4.56, 4.5, 4.5, a + PI / 4, 0.84);
    w.punch(i % 4 === 0 ? opal : gold, 96 * sin(a), 96 * cos(a), 5.19, 3.1, 3.1, a + PI / 4, 0.76);
  }
  return w.finish();
}

export const grains = 25;
const ignitionTime = (i: number) => Math.floor(i / 5) + 0.136 * (i % 5);
export const wheelBank = Array.from({ length: 6 }, (_, index) => {
  const side = index < 3 ? -1 : 1,
    slot = (index % 3) - 1;
  const angle = (side * (102 + 17.75 * slot) * PI) / 180;
  // Place a tooth of the driving wheel opposite a gap in each pinion.
  const contact = side * (((102 + (17.75 * slot) / 2) * PI) / 180 + (slot * PI) / 2);
  const origin = slot === 0 ? 0 : (PI - 30 * contact) / 12;
  return {
    satellite: slot !== 0,
    x: 63.46 * sin(angle),
    y: 63.46 * cos(angle),
    ratio: side * (slot === 0 ? 1 : -1.5),
    origin,
  };
});
function sheaf() {
  const w = burin();
  // Each kernel has a bronze socket, a split along the husk and a polished
  // crown. Five adjacent sockets catch fire during each second.
  for (let i = 0; i < grains; i++) {
    const a = (i * PI * 2) / grains;
    const s = sin(a),
      c = cos(a);
    const local = (x: number, y: number): [number, number] => [x * c + y * s, y * c - x * s];
    const ignition = ignitionTime(i);
    w.anneal(ignition, 0.42);
    w.arc(gold, 79.84, 1.58, 0.68, a - 0.098, a + 0.098, 5);
    w.plume(bronze, local(-7.6, 82.1), local(0, 84.36), local(7.6, 87.9), 0.42, 5.01, 1.22, 6);
    w.anneal(ignition, 1);
    w.plume(gold, local(-6.55, 82), local(0, 84.22), local(6.55, 87.7), 1.36, 4.01, 3.37, 8);
    const b = a - PI / grains;
    w.anneal(ignition, 0.76);
    if (i % 5 === 0) {
      w.punch(brass, 84.68 * sin(b), 84.68 * cos(b), 2.44, 4.6, 4.6, b + PI / 4, 1.2);
      w.punch(pale, 84.68 * sin(b), 84.68 * cos(b), 3.6, 2.99, 2.99, b + PI / 4, 0.83);
    } else {
      w.punch(blue, 84.68 * sin(b), 84.68 * cos(b), 2.21, 2.2, 5.22, b, 0.8);
    }
  }
  return w.finish();
}

function minuteBand() {
  const w = burin();
  for (let i = 0; i < 60; i++) {
    const a = (i * PI) / 30;
    const main = i % 5 === 0;
    w.punch(
      main ? gold : brass,
      48.56 * sin(a),
      48.56 * cos(a),
      2.1,
      main ? 2.8 : 1.23,
      main ? 3.61 : 2.06,
      a,
      0.29,
    );
  }
  return w.finish();
}

// A cut wheel has a rim, through holes between its spokes, a hub and
// enamel pivots. Shadow detail on the back plate is visible through it.
function wheel(n: number) {
  const w = burin();
  const r = n * 0.638;
  const alloy = n === 18 ? gold : brass;
  w.turn(
    alloy,
    [
      [r - 4.3, 1, 0.33],
      [r - 3.2, 2.72, 0.88],
      [r - 0.93, 2.83],
      [r - 0.54, 2, 0.54],
    ],
    n * 2,
  );
  for (let i = 0; i < n; i++) {
    const a = (i * 2 * PI) / n;
    w.punch(alloy, r * sin(a), r * cos(a), 2.62, 2.28, 3.66, a, 0.52);
    if (i % 3 === 0) w.punch(brass, r * 0.46 * sin(a), r * 0.46 * cos(a), 2.6, 1.88, r * 0.72, a, 0.48);
  }
  w.wire(bronze, r - 2.75, 2.74, 0.35, n * 2);
  w.turn(
    blue,
    [
      [0, 3],
      [3.37, 3],
      [3.98, 2, 0.46],
    ],
    18,
  );
  w.wire(pale, 3.08, 3, 0.48, 18);
  w.turn(
    gold,
    [
      [0, 3.75],
      [1.68, 3.71],
      [2.31, 3, 0.62],
    ],
    12,
  );
  w.punch(shade, 0, 0, 3.8, 3.1, 0.63, 0.2, 0.14);
  return w.finish();
}

function pinions(w: Shop, side: number) {
  const endpoint = (x: number, y: number): [number, number] => [x * side, y];
  // Overlap the long flight feathers, stepping their height down to the
  // shoulder. A notch in each outer edge separates the carved vanes.
  for (let i = 0; i < 4; i++) {
    const tip = endpoint(47 + 3.4 * i, 57 - 8.3 * i);
    const bend = endpoint(26 + i * 1.1, 51.6 - i * 4.2);
    const base = endpoint(5, 62 - i * 2.45);
    const z = 4.33 + (3 - i) * 0.86;
    w.plume(bronze, base, bend, tip, z, 6.33, 2.64, 6, side);
    w.plume(i === 0 ? pale : gold, base, bend, tip, z + 0.56, 5.24, 3.31, 11, side);
  }
  // The little coverts are cooler than the primaries.
  for (let j = 0; j < 3; j++) {
    w.plume(
      j === 0 ? blue : pale,
      endpoint(6, 66 - j * 2.84),
      endpoint(16, 62 - j * 4),
      endpoint(32 + j * 2, 65 - j * 6.4),
      8.64 - j * 0.51,
      4.1,
      2.5,
      11,
      side,
    );
  }
}

function crest() {
  const w = burin();
  for (const s of [-1, 1]) pinions(w, s);
  // Raised round loaf with a trefoil of three pigeon feathers pressed
  // into its crust. At this scale the blue ceramic reads as a single seal.
  const y = 62;
  w.turn(
    blue,
    [
      [0, 10],
      [13.68, 9.6],
      [15.2, 4.11, 0.34],
    ],
    48,
    0,
    y,
  );
  w.wire(pale, 14.65, 8.4, 1.16, 40, 0, y);
  w.turn(
    brass,
    [
      [0, 12],
      [12.7, 11.4],
      [13.5, 8, 0.48],
    ],
    40,
    0,
    y,
  );
  w.turn(
    [0xf59734, 0.26],
    [
      [0, 13.4],
      [8, 13.16],
      [10.7, 12.34],
      [12.15, 10, 0.76],
    ],
    36,
    0,
    y,
  );
  // Leave three crescent cuts of pale crumb visible between the quills.
  for (let i = 0; i < 3; i++) {
    const a = ((1 + 2 * i) * PI) / 3;
    const score = (x: number, v: number): [number, number] => [
      v * sin(a) + x * cos(a),
      y + v * cos(a) - x * sin(a),
    ];
    w.plume(bronze, score(-3.88, 9.5), score(0.2, 6.66), score(4.84, 8.6), 13.39, 1.55, 0.74, 6);
    w.plume(pale, score(-3.69, 9.6), score(0.4, 8.37), score(4.74, 8.6), 13.61, 0.89, 0.63, 6);
  }
  for (let i = 0; i < 3; i++) {
    const a = (PI * 2 * i) / 3;
    const path = (x: number, v: number): [number, number] => [
      v * sin(a) + x * cos(a),
      y + v * cos(a) - x * sin(a),
    ];
    w.plume(blue, path(0, 0.28), path(0, 5), path(2.7, 10.9), 13.4, 3.61, 1.4, 10);
    w.plume(pale, path(0.24, 0.91), path(0.22, 5.33), path(2.48, 10.4), 13.68, 2.4, 1.28, 10);
  }
  cabochon(w, 0, y, 14.6, 1.92, opal);
  return w.finish().translate(0, -y, 0);
}

function bridge() {
  const w = burin();
  for (const side of [-1, 1]) {
    const p = (x: number, y: number): [number, number] => [x * side, y];
    w.plume(brass, p(6, -67), p(25, -73), p(43, -48), 2.11, 5.28, 3.64);
    w.plume(gold, p(6, -63), p(23, -65), p(41, -44), 3.02, 4.36, 3.39);
    w.plume(pale, p(10, -58), p(23, -55), p(28, -44), 3, 3.54, 2.94);
    w.plume(blue, p(20, -68), p(35, -65), p(44, -55), 3, 3.11, 2.17);
    // Two enamel arches bridge the wheel beds. A gold finial on each
    // side overlaps the last flight feather and supports the upper pivot.
    const arch = [p(49, 33), p(60, 31), p(62, 18)] as const;
    w.plume(brass, ...arch, 2.64, 8.52, 3.22);
    w.plume(blue, ...arch, 3.41, 7.32, 3.32);
    w.plume(pale, p(50, 36), p(57, 23), p(55, 16), 4.13, 2.31, 2.22);
    w.plume(gold, p(56, 36), p(65, 31), p(69, 19), 3.51, 2.96, 3.24);
    w.plume(gold, p(35, -56), p(39, -47), p(37, -38), 3.46, 2.49, 3.52);
    w.plume(brass, p(33, -61), p(50, -56), p(55, -42), 2.46, 3.84, 2.41);
    w.plume(blue, p(36, -60), p(49, -56), p(55, -43), 2.89, 2.71, 2.34);
    cabochon(w, side * 31, -54, 6, 3.49, opal);
    cabochon(w, side * 55, 31, 6.87, 3.29, opal);
  }
  w.turn(
    midnight,
    [
      [0, 1],
      [13, 1],
      [15, 0],
    ],
    48,
    0,
    -63,
  );
  w.wire(brass, 13.67, 2, 1.37, 48, 0, -63);
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6;
    w.punch(pale, 11.51 * sin(a), -63 + 11.51 * cos(a), 2.1, 1.07, 2.48, a, 0.31);
  }
  return w.finish();
}

function balance() {
  const w = burin();
  w.wire(gold, 8.98, 3.5, 1.18, 32);
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2;
    w.punch(gold, 7 * sin(a), 7 * cos(a), 4.18, 2.17, 6.3, a, 0.65);
  }
  w.punch(pale, 0, 8.98, 5, 3.82, 3.82, PI / 4, 0.88);
  cabochon(w, 0, 0, 5.4, 4.88, berry);
  return w.finish();
}

export function breadDial() {
  return {
    casework: casework(),
    ring: minuteBand(),
    sheaf: sheaf(),
    crest: crest(),
    bridge: bridge(),
    balance: balance(),
    wheel: wheel(18),
    satellite: wheel(12),
  };
}
