import {
  Casting,
  brass,
  bright,
  coin,
  enamel,
  glass,
  iron,
  lilac,
  opal,
  recess,
  shade,
  tau,
  teal,
  type Outline,
  type Point,
} from './MangleFoundry';

const { sin, cos } = Math;
const signs = [-1, 1];
const pillar = 1.69;
export const gearX = 2.003,
  crankX = 2.106,
  axle = 0.035,
  pitch = 0.535;

/** A turned jade soapstone roller with end ferrules, spun about local X. */
export function roller() {
  const roll = new Casting();
  roll.lathe(
    glass,
    [0, 0, 0],
    [
      [0.26, -1.34],
      [0.322, -1.292],
      [0.333, -1.18],
      [0.334, 1.18],
      [0.322, 1.292],
      [0.26, 1.34],
    ],
    true,
    40,
  );
  for (const s of signs) {
    roll.link(brass, [1.39 * s, 0, 0], [1.76 * s, 0, 0], 0.18, 16);
    roll.link(shade, [1.33 * s, 0, 0], [1.43 * s, 0, 0], 0.29, 20);
    const arch: Outline = [
      [0.313, 1.233],
      [0.343, 1.251],
      [0.343, 1.267],
      [0.328, 1.279],
      [0.333, 1.322],
      [0.343, 1.331],
      [0.343, 1.364],
      [0.32, 1.385],
      [0.222, 1.385],
      [0.208, 1.401],
    ];
    roll.lathe(
      coin,
      [0, 0, 0],
      s === 1 ? arch : arch.map<Outline[number]>(([r, h]) => [r, -h]).reverse(),
      true,
    );
    for (let i = 0; i < 12; i++) {
      const a = (tau * i) / 12;
      roll.link(
        teal,
        [s * 1.287, 0.333 * sin(a), 0.333 * cos(a)],
        [s * 1.312, 0.333 * sin(a), 0.333 * cos(a)],
        0.012,
        5,
      );
    }
  }
  return roll.buffer();
}

function bolt(b: Casting, x: number, y: number, z: number, r = 0.066) {
  b.disk(shade, [x, y, z], r, 0.055, 12);
  b.disk(coin, [x, y, z + 0.033], r * 0.76, 0.041, 6);
  b.link(
    recess,
    [x - r * 0.38, y - r * 0.19, z + 0.055],
    [x + r * 0.38, y + r * 0.19, z + 0.055],
    r * 0.097,
    4,
  );
}

function pedestal(b: Casting, side: number) {
  const x = side * pillar;
  b.lathe(
    enamel,
    [x, 0, 0],
    [
      [0.32, -1.681],
      [0.344, -1.634],
      [0.344, -1.549],
      [0.292, -1.518],
      [0.257, -1.364],
      [0.262, -1.203],
      [0.195, -1.048],
      [0.177, -0.953],
      [0.253, -0.73],
      [0.285, -0.668],
      [0.285, 0.726],
      [0.242, 0.797],
      [0.191, 0.98],
      [0.205, 1.084],
      [0.31, 1.212],
      [0.31, 1.278],
      [0.27, 1.323],
      [0, 1.323],
    ],
    false,
    16,
  );
  b.lathe(
    brass,
    [x, 0, 0],
    [
      [0.31, -1.67],
      [0.365, -1.65],
      [0.371, -1.6],
      [0.309, -1.57],
    ],
    false,
    16,
  );
  b.lathe(
    brass,
    [x, 0, 0],
    [
      [0.273, -1.27],
      [0.303, -1.25],
      [0.304, -1.177],
      [0.252, -1.154],
    ],
    false,
    16,
  );
  b.lathe(
    coin,
    [x, 0, 0],
    [
      [0.257, 0.72],
      [0.313, 0.75],
      [0.317, 0.806],
      [0.223, 0.844],
    ],
    false,
    16,
  );
  b.lathe(
    coin,
    [x, 0, 0],
    [
      [0.273, 1.213],
      [0.335, 1.242],
      [0.335, 1.277],
      [0.295, 1.301],
    ],
    false,
    16,
  );
  // Brass threaded pressure spindle with a carved thumb wheel.
  b.lathe(
    brass,
    [x, 0, 0],
    [
      [0.12, 1.289],
      [0.124, 1.369],
      [0.096, 1.393],
      [0.084, 1.543],
      [0.128, 1.573],
      [0.104, 1.616],
      [0, 1.648],
    ],
    false,
    12,
  );
  b.link(shade, [x - 0.263, 1.529, 0], [x + 0.263, 1.529, 0], 0.043);
  for (const s of signs) b.bead(coin, [x + 0.26 * s, 1.529, 0], 0.072, [1.37, 1, 1]);
  for (let i = 0; i < 3; i++) b.link(coin, [x, 1.344 + i * 0.054, 0], [x, 1.365 + i * 0.054, 0], 0.128, 10);
  // The brass flute deepens toward the capital and foot.
  for (const s of signs) {
    b.wire(
      brass,
      [
        [x + s * 0.205, -1.53, 0.229],
        [x + s * 0.102, -0.972, 0.154],
        [x + s * 0.133, -0.659, 0.267],
        [x + s * 0.144, 0.767, 0.252],
        [x + s * 0.115, 0.954, 0.158],
        [x + s * 0.17, 1.155, 0.218],
      ],
      0.019,
      13,
    );
  }
  // The flywheel has a bearing and two cast lugs, even in profile.
  const cx = (side === 1 ? crankX : gearX) * side;
  const lug: Outline = [
    [-0.113, -0.49],
    [0.113, -0.49],
    [0.31, -0.38],
    [0.527, -0.29],
    [0.63, -0.07],
    [0.53, 0.318],
    [0.128, 0.484],
    [-0.128, 0.484],
  ];
  b.plate(
    iron,
    [x, 0, -0.205],
    lug.map(([a, c]) => [a * side, c]),
    0.49,
    0.03,
  );
  b.disk(shade, [cx, axle, 0.318], 0.226, 0.295);
  b.disk(coin, [cx, axle, 0.47], 0.178, 0.066);
  b.disk(enamel, [cx, axle, 0.515], 0.158, 0.075);
  for (const y of [-1.238, 0.78]) bolt(b, x, y, 0.325, 0.067);
}

function crest(b: Casting) {
  const cy = 1.292;
  // The upper shield is raised, like the face of an iron bridge.
  const roof: Outline = [
    [-1.65, 0.762],
    [-0.648, 0.762],
    [-0.36, 0.901],
    [0.36, 0.901],
    [0.648, 0.762],
    [1.65, 0.762],
    [1.692, 1.172],
    [1.419, 1.192],
    [1.124, 1.2],
    [0.816, 1.244],
    [0.546, 1.39],
    [0.206, 1.563],
    [0, 1.577],
    [-0.206, 1.563],
    [-0.546, 1.39],
    [-0.816, 1.244],
    [-1.124, 1.2],
    [-1.419, 1.192],
    [-1.692, 1.172],
  ];
  b.plate(enamel, [0, 0, -0.296], roof, 0.587, 0.029);
  for (const s of signs)
    for (let i = 0; i < 3; i++) {
      const x = s * (0.721 + i * 0.264);
      b.disk(shade, [x, 0.757, 0.298], 0.061, 0.064, 10);
      b.disk(recess, [x, 0.743, 0.335], 0.043, 0.022, 10);
    }
  for (const s of signs) {
    b.wire(
      coin,
      [
        [s * 0.275, 1.527, 0.313],
        [s * 0.757, 1.236, 0.313],
        [s * 1.116, 1.184, 0.316],
        [s * 1.556, 1.162, 0.313],
      ],
      0.023,
    );
    b.wire(
      brass,
      [
        [s * 0.218, 0.975, 0.332],
        [s * 0.542, 0.802, 0.334],
        [s * 1.137, 0.776, 0.334],
        [s * 1.63, 0.777, 0.334],
      ],
      0.032,
    );
    // Each feather is a small ridged kite. The long lower edges catch light.
    for (let i = 0; i < 4; i++) {
      const x = 0.304 + i * 0.051,
        y = 1.218 - i * 0.082;
      const tip: Point = [s * (1.478 - i * 0.15), 1.091 - i * 0.075, 0.344];
      const root: Point = [s * x, y, 0.34];
      const mid: Point = [s * (0.72 - i * 0.033), 1.084 - i * 0.057, 0.39];
      const edge: Point = [s * (0.574 + i * 0.002), 1.049 - i * 0.062, 0.324];
      const crown: Point = [s * 0.722, 1.136 - i * 0.062, 0.333];
      b.facet(coin, root, crown, mid);
      b.facet(coin, mid, crown, tip);
      b.facet(brass, edge, root, mid);
      b.facet(brass, edge, mid, tip);
    }
    b.wire(
      brass,
      [
        [s * 1.013, 0.846, 0.335],
        [s * 1.229, 0.956, 0.335],
        [s * 1.36, 0.936, 0.335],
        [s * 1.371, 0.852, 0.335],
        [s * 1.29, 0.873, 0.335],
      ],
      0.014,
    );
    b.bead(opal, [s * 1.281, 0.892, 0.347], 0.036);
  }
  b.disk(shade, [0, cy, 0.345], 0.427, 0.192, 44);
  b.disk(teal, [0, cy, 0.453], 0.391, 0.049, 44);
  b.rim(coin, [0, cy, 0.463], 0.407, 0.029, 48);
  b.rim(brass, [0, cy, 0.488], 0.355, 0.012, 42);
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12;
    b.bead(coin, [0.383 * sin(a), cy + 0.383 * cos(a), 0.49], 0.013, [1, 1, 0.58], 6);
  }
  const profile: Outline = [
    [-0.29, -0.163],
    [-0.187, -0.008],
    [-0.114, 0.041],
    [-0.047, 0.061],
    [-0.016, 0.148],
    [0.025, 0.209],
    [0.088, 0.226],
    [0.149, 0.208],
    [0.187, 0.165],
    [0.209, 0.1],
    [0.286, 0.05],
    [0.209, 0.055],
    [0.196, 0.021],
    [0.211, -0.056],
    [0.166, -0.147],
    [0.094, -0.18],
    [-0.036, -0.175],
    [-0.111, -0.137],
    [-0.243, -0.202],
    [-0.249, -0.166],
  ];
  b.plate(coin, [0, cy, 0.483], profile, 0.037, 0.01);
  b.plate(
    shade,
    [0, cy, 0.531],
    [
      [-0.212, -0.116],
      [-0.089, 0.01],
      [0.018, 0.023],
      [0.054, -0.024],
      [0.021, -0.085],
      [-0.071, -0.117],
    ],
    0.011,
    0.005,
  );
  b.wire(
    bright,
    [
      [-0.166, cy - 0.096, 0.55],
      [-0.043, cy - 0.048, 0.55],
      [0.008, cy - 0.006, 0.55],
    ],
    0.009,
  );
  b.bead(enamel, [0.113, cy + 0.138, 0.529], 0.034);
  b.bead(bright, [0.123, cy + 0.149, 0.557], 0.01);
}

function pan(b: Casting) {
  b.bar(enamel, [0, -1.078, -0.327], 3.221, 0.741, 0.46, 0.034);
  for (const y of [-0.912, -1.21]) b.bar([0x8a5040, 1.231], [0, y, 0.134], 3.16, 0.283, 0.025, 0.003);
  const gallery: Outline = [
    [-0.824, -0.166],
    [-0.704, -0.238],
    [0.704, -0.238],
    [0.824, -0.166],
    [0.824, 0.166],
    [0.704, 0.238],
    [-0.704, 0.238],
    [-0.824, 0.166],
  ];
  b.plate(brass, [0, -1.047, 0.171], gallery, 0.039, 0.018);
  b.plate(
    enamel,
    [0, -1.047, 0.223],
    gallery.map(([x, y]) => [x * 0.983, y * 0.933]),
    0.027,
    0.008,
  );
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.386;
    b.disk(recess, [x, -1.048, 0.265], 0.166, 0.037, 16);
    b.rim(coin, [x, -1.048, 0.286], 0.144, 0.019, 20);
    b.bead([0x8feafa, -4 - i], [x, -1.048, 0.299], 0.115, [1, 1, 0.48], 14);
  }
  b.bar(brass, [0, -0.75, -0.341], 3.247, 0.08, 0.522, 0.021);
  b.bar(shade, [0, -1.515, -0.489], 4.086, 0.15, 1.166, 0.036);
  b.bar([0x78413b, 1.23], [0, -1.42, -0.491], 3.999, 0.126, 1.168, 0.033);
  b.bar(brass, [0, -1.381, 0.681], 3.918, 0.027, 0.051, 0.012);
  b.bar(teal, [0, -1.442, 0.681], 3.89, 0.062, 0.036, 0.006);
  b.bar(coin, [0, -1.528, 0.661], 4.062, 0.037, 0.076, 0.013);
  for (const s of signs) {
    b.bar(enamel, [1.63 * s, -1.632, -0.373], 0.631, 0.132, 1.042, 0.046);
    b.bar(coin, [1.63 * s, -1.72, -0.397], 0.655, 0.029, 1.073, 0.02);
    for (const x of [0.305, 1.178, 1.853]) bolt(b, s * x, -1.466, 0.712, 0.061);
    // The deep central dark behind the coupon lets the vellum read.
    b.wire(
      brass,
      [
        [1.394 * s, -0.854, 0.204],
        [1.216 * s, -0.808, 0.205],
        [0.937 * s, -1.088, 0.206],
        [0.772 * s, -1.284, 0.226],
      ],
      0.019,
    );
    b.wire(
      coin,
      [
        [0.91 * s, -1.201, 0.173],
        [1.211 * s, -1.027, 0.174],
        [1.345 * s, -1.058, 0.173],
        [1.312 * s, -1.178, 0.174],
        [1.203 * s, -1.148, 0.174],
      ],
      0.016,
    );
    b.bead(lilac, [1.161 * s, -1.154, 0.191], 0.044);
  }
}

export function frame() {
  const b = new Casting();
  b.bar(recess, [0, 0.027, -0.477], 3.113, 1.69, 0.192, 0.038);
  for (const s of signs) pedestal(b, s);
  pan(b);
  crest(b);
  return b.buffer();
}
/** The left drive has a 20 and 12 tooth pair with a shared pitch. Their
 * half-tooth offset and opposite rotations keep them in mesh. */
export function cog(count: number) {
  const b = new Casting();
  const r = (pitch * count) / 20;
  const teeth: Outline = [],
    hole: Outline = [];
  for (let i = 0; i < count; i++) {
    for (const [offset, depth] of [
      [-0.31, -0.045],
      [-0.157, 0.036],
      [0.157, 0.036],
      [0.31, -0.045],
    ]) {
      const a = (tau * (i + offset)) / count;
      teeth.push([(r + depth) * sin(a), (r + depth) * cos(a)]);
    }
    hole.push([(r - 0.129) * sin((i * tau) / count), (r - 0.129) * cos((i * tau) / count)]);
  }
  b.plate(brass, [0, 0, 0], teeth, 0.092, 0.006, [hole]);
  b.rim(coin, [0, 0, 0.101], r - 0.067, 0.018, count * 2);
  b.rim(shade, [0, 0, 0.089], r - 0.117, 0.022, count * 2);
  const spokes = count === 20 ? 5 : 4;
  for (let i = 0; i < spokes; i++) {
    const a = (i * tau) / spokes;
    const spoke: Point[] = [];
    for (const f of [0.198, 0.49, 0.699, 0.805]) {
      const angle = a + f * f * 0.54;
      spoke.push([r * sin(angle) * f, r * cos(angle) * f, 0.043]);
    }
    b.wire(shade, spoke, 0.043, 6);
    b.wire(
      coin,
      spoke.map(([x, y]) => [x, y, 0.077]),
      0.017,
      5,
    );
  }
  b.disk(brass, [0, 0, 0.04], r * 0.313, 0.146, 14);
  b.rim(coin, [0, 0, 0.108], r * 0.28, 0.016, 16);
  bolt(b, 0, 0, 0.115, r * 0.209);
  return b.buffer();
}

export const throwLength = 0.517;
export function crank() {
  const b = new Casting();
  const r = throwLength;
  b.rim(enamel, [0, 0, 0.019], r, 0.072, 40);
  for (const delta of [-1, 1]) b.rim(coin, [0, 0, 0.077], r + delta * 0.043, 0.015, 40);
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6;
    const points: Point[] = [];
    for (const [radius, u] of [
      [0.148, 0],
      [0.261, 0.21],
      [0.364, 0.274],
      [0.485, 0.016],
    ])
      points.push([radius * cos(a + u), radius * sin(a + u), 0.017]);
    b.wire(teal, points, 0.052, 7);
    b.wire(
      coin,
      points.map(([x, y]) => [x, y, 0.063]),
      0.016,
      6,
    );
    bolt(b, r * cos(a), r * sin(a), 0.091, 0.044);
  }
  b.disk(brass, [0, 0, 0.041], 0.196, 0.135);
  b.disk(iron, [0, 0, 0.109], 0.156, 0.107);
  b.rim(coin, [0, 0, 0.162], 0.157, 0.025);
  b.link(brass, [0, 0, 0.131], [r, 0, 0.131], 0.068, 8);
  b.link(coin, [0, 0, 0.194], [r, 0, 0.194], 0.016, 6);
  bolt(b, 0, 0, 0.184, 0.108);
  // Porcelain hand grip with a plum inset, visible straight on.
  b.disk(shade, [r, 0, 0.179], 0.113, 0.172, 16);
  b.disk(coin, [r, 0, 0.257], 0.121, 0.033, 16);
  b.disk(enamel, [r, 0, 0.409], 0.102, 0.295, 16);
  b.disk(coin, [r, 0, 0.572], 0.132, 0.062, 16);
  b.bead(lilac, [r, 0, 0.601], 0.106, [1, 1, 0.515], 18);
  return b.buffer();
}
