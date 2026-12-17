// The prop's time is normalized by the shot duration. Keep grain, impacts
// and pitches independent of the score so they also play with music muted.
import type { Moment, WinterMoment } from './winter/direction';
import { isBelfryMoment, belfryScore } from './BelfryCues';
import { audio } from '../../sfx';
import { getSoundOptions } from '../../sound';
import { effectOutput, effectsHidden } from '../../effectsBus';
import { noiseHit, ring } from './textures';

export type Strike = [
  time: number,
  voice: 'noise' | 'triangle' | 'sine',
  hz: number,
  end: number,
  duration: number,
  gain: number,
  attack?: number,
];
const hit = (time: number, hz: number, gain = 0.127): Strike[] => [
  [time, 'noise', 2100, 350, 0.17, gain],
  [time, 'triangle', hz, hz * 0.48, 0.24, gain],
];
const chime = (time: number, hz: number, gain = 0.095): Strike[] => [
  [time, 'sine', hz, hz, 0.57, gain],
  [time, 'sine', hz * 2.37, hz * 2.36, 0.24, gain * 0.28],
];

// Minor third and inharmonic upper modes of the bell. Its missing
// fundamental resolves only at the close, after the lip is restored.
function towerTone(time: number, hz: number, hold: number): Strike[] {
  return [
    ...hit(time, 335, 0.086),
    [time, 'sine', hz, hz * 0.997, hold, 0.119, 0.009],
    [time, 'sine', hz * 2, hz * 2, hold * 0.88, 0.068],
    [time, 'sine', hz * 2.393, hz * 2.386, hold * 0.53, 0.041],
    [time, 'sine', hz * 3.027, hz * 3.023, hold * 0.38, 0.035],
    [time, 'sine', hz * 5.419, hz * 5.404, hold * 0.26, 0.034],
  ];
}

export const foley: Record<WinterMoment, Strike[]> = {
  circuit: [
    ...chime(0.154, 493.88, 0.052),
    ...chime(0.364, 329.63, 0.054),
    ...[0.142, 0.352, 0.457, 0.555, 0.661, 0.87].flatMap((t, i): Strike[] => [
      ...chime(t, [293.66, 369.99, 440, 493.88, 587.33, 880][i], 0.074),
      [t, 'triangle', 114, 57, 0.261, 0.054],
    ]),
  ],
  tea: [0.092, 0.597].flatMap((t): Strike[] => [
    ...hit(t, 394, 0.046),
    [t, 'noise', 2170, 4130, 1.37, 0.115, 0.246],
    [t + 0.01, 'sine', 512, 919, 1.129, 0.038, 0.291],
    ...[0.036, 0.079, 0.125, 0.168].flatMap((n) => hit(t + n, 1327, 0.029)),
    ...chime(t + 0.257, 1568, 0.061),
  ]),
  suspended: [
    [0.011, 'noise', 1271, 338, 3.27, 0.094, 0.208],
    [0.063, 'sine', 880, 1174.66, 2.46, 0.062, 0.28],
    ...chime(0.493, 1174.66, 0.067),
    ...chime(0.521, 1760, 0.033),
  ],
  bind: [
    [0.061, 'triangle', 146.83, 367, 1.73, 0.073, 0.312],
    [0.064, 'noise', 284, 2312, 1.83, 0.108, 0.182],
    ...Array.from({ length: 6 }, (_, i) => hit(0.531 + i * 0.069, 493 - i * 48, 0.091)).flat(),
    ...chime(0.882, 164.81, 0.093),
  ],
  collapse: [
    [0.085, 'sine', 1174.66, 146.83, 0.792, 0.089],
    ...chime(0.312, 1760, 0.112),
    ...[0.414, 0.558, 0.702].flatMap((t, i): Strike[] => [
      ...hit(t, 199 - 31 * i, 0.144),
      [t + 0.016, 'noise', 2710, 88, 1.04, 0.175, 0.052],
      [t + 0.049, 'triangle', 164 - i * 16, 45, 0.812, 0.101],
    ]),
  ],
  topple: [
    [0.014, 'noise', 449, 241, 2.57, 0.16, 0.13],
    [0.089, 'triangle', 120, 66, 2.116, 0.068, 0.391],
    ...hit(0.548, 102, 0.255),
    [0.55, 'sine', 70, 28, 0.67, 0.129],
    ...hit(0.738, 123, 0.061),
  ],
  unlock: [
    ...Array.from({ length: 5 }, (_, i): Strike[] => [
      ...hit(0.315 + i * 0.076, 371 + i * 41, 0.081),
      ...chime(0.315 + i * 0.076, [293.66, 369.99, 440, 493.88, 587.33][i], 0.074),
    ]).flat(),
    [0.548, 'noise', 183, 1530, 1.81, 0.142, 0.33],
    [0.571, 'triangle', 118, 322, 1.74, 0.073, 0.28],
    ...hit(0.887, 288, 0.148),
    ...chime(0.887, 880, 0.104),
  ],
  windows: Array.from({ length: 8 }, (_, i): Strike[] => {
    // In order from the first lit room. Later arrivals overlap the answer.
    const t = 0.101 + i * 0.083;
    const calls: Strike[] = [];
    for (let j = 0; t + j * 0.31 < 0.986; j++) {
      const beat = t + j * 0.31;
      calls.push(...hit(beat, 611 + i * 37, 0.044), ...chime(beat, [587, 659, 880, 784][i % 4], 0.03));
    }
    return calls;
  }).flat(),
  berth: [
    [0.018, 'noise', 245, 544, 5.4, 0.169, 0.56],
    [0.078, 'triangle', 123, 122, 1.59, 0.085, 0.206],
    [0.081, 'sine', 184.5, 182, 1.59, 0.063, 0.207],
    [0.386, 'triangle', 98, 96, 1.79, 0.077, 0.194],
    ...hit(0.779, 98, 0.124),
    [0.812, 'noise', 330, 3272, 0.871, 0.124, 0.041],
  ],
  depth: Array.from({ length: 6 }, (_, i): Strike[] => {
    const t = 0.052 + i * 0.143;
    return [
      [t, 'noise', 3320, 5241, 0.352, 0.083, 0.053],
      [t + 0.044, 'triangle', 1380, 530, 0.114, 0.023],
      [t + 0.068, 'noise', 2131, 1330, 0.183, 0.087],
    ];
  }).flat(),
  listing: [
    [0.031, 'noise', 210, 752, 4.51, 0.201, 0.48],
    [0.177, 'triangle', 123, 73, 2.671, 0.084, 0.315],
    [0.27, 'noise', 641, 127, 2.14, 0.211, 0.581],
    ...hit(0.691, 108),
    ...chime(0.703, 369, 0.082),
  ],
  waterline: [
    ...chime(0.154, 493.88),
    ...chime(0.364, 329.63),
    [0.282, 'noise', 450, 1290, 1.56, 0.124, 0.18],
    ...hit(0.534, 224),
    ...hit(0.747, 148, 0.113),
    [0.767, 'noise', 325, 2971, 1.13, 0.18, 0.248],
  ],
  bridge: [
    [0.017, 'noise', 2210, 1610, 3.4, 0.113, 0.212],
    [0.011, 'noise', 511, 188, 4.49, 0.152, 0.33],
    [0.164, 'triangle', 123, 118, 1.67, 0.072, 0.232],
    [0.165, 'sine', 184, 178, 1.681, 0.064, 0.236],
    [0.371, 'triangle', 119, 107, 1.76, 0.061, 0.249],
    ...chime(0.737, 493.88, 0.067),
  ],
  rations: [0.226, 0.412, 0.508, 0.594, 0.688, 0.874].flatMap((t, i): Strike[] => [
    [t - 0.069, 'noise', 1026, 1972, 0.241, 0.053, 0.038],
    ...hit(t, 336 + i * 43, 0.065),
    [t + 0.006, 'sine', 492 + 57 * i, 817 + 83 * i, 0.087, 0.062],
    [t + 0.016, 'triangle', 768 + 67 * i, 417 + 92 * i, 0.13, 0.044],
  ]),
  garden: [
    [0.012, 'noise', 171, 664, 5.26, 0.094, 0.416],
    ...hit(0.243, 344, 0.054),
    ...hit(0.51, 411, 0.062),
    ...chime(0.534, 932, 0.078),
    ...chime(0.679, 1397, 0.073),
  ],
  signal: [0.119, 0.265, 0.411, 0.662].flatMap((t, i): Strike[] => [
    ...hit(t, 414, 0.078),
    [t + 0.002, 'sine', 1175, 1173, i === 3 ? 1.22 : 0.236, 0.088],
    [t + 0.002, 'sine', 2712, 2708, i === 3 ? 0.872 : 0.127, 0.038],
  ]),
  windfall: [
    [0.098, 'noise', 313, 1452, 0.958, 0.083, 0.078],
    ...hit(0.413, 253, 0.086),
    [0.39, 'triangle', 583, 99, 1.32, 0.078, 0.16],
    ...hit(0.683, 153, 0.169),
    ...hit(0.872, 107, 0.101),
  ],
  heartbeat: [
    ...[0.132, 0.352, 0.572, 0.792].flatMap((t, i): Strike[] => [
      [t, 'sine', 126, 56, 0.222, 0.145],
      [t + 0.052, 'sine', 95, 63, 0.25, 0.124],
      ...chime(t + 0.033, [466, 587, 698, 932][i], 0.073),
    ]),
    [0.19, 'noise', 451, 2151, 2.89, 0.088, 0.293],
  ],
  shoots: [
    ...hit(0.075, 241),
    ...hit(0.14, 184),
    ...[0.115, 0.239, 0.306].flatMap((t, i): Strike[] => [
      [t, 'noise', 555, 2107, 0.59, 0.092, 0.113],
      ...chime(t + 0.062, 231 + 116 * i, 0.053),
    ]),
    ...hit(0.694, 339, 0.074),
    [0.708, 'noise', 775, 3217, 0.616, 0.162, 0.089],
    ...hit(0.84, 123, 0.17),
  ],
  vent: [
    [0.091, 'noise', 2826, 671, 0.59, 0.086],
    ...chime(0.129, 1746, 0.076),
    [0.231, 'noise', 640, 3681, 2.24, 0.184, 0.12],
    ...hit(0.417, 513),
    [0.518, 'noise', 3720, 402, 2.13, 0.129, 0.29],
    ...chime(0.621, 1046, 0.041),
  ],
  widow: [
    [0.093, 'sine', 124, 48, 0.273, 0.156],
    ...hit(0.169, 693, 0.103),
    ...chime(0.202, 880),
    ...chime(0.284, 698),
    [0.427, 'noise', 1930, 433, 1.14, 0.098, 0.36],
    ...hit(0.733, 114, 0.063),
    [0.743, 'sine', 233, 233, 1.47, 0.091, 0.088],
  ],
  gates: [
    [0.082, 'noise', 309, 1171, 0.843, 0.155, 0.047],
    ...hit(0.279, 133, 0.162),
    ...hit(0.481, 234, 0.087),
    ...Array.from({ length: 27 }, (_, i) =>
      hit(0.369 + i * 0.022, 437 + ((i * 43) % 277), 0.031 + 0.033 * (1 - i / 27)),
    ).flat(),
  ],
  westDoor: [
    [0.03, 'noise', 162, 421, 5.93, 0.088, 0.57],
    ...Array.from({ length: 8 }, (_, i): Strike => [0.16 + i * 0.067, 'noise', 940, 274, 0.186, 0.064]),
    ...chime(0.054, 441, 0.047),
    ...chime(0.788, 294, 0.048),
  ],
  needle: [
    [0.062, 'triangle', 127, 239, 0.77, 0.049, 0.048],
    ...hit(0.241, 602, 0.117),
    [0.246, 'noise', 1760, 1414, 4.65, 0.045, 0.041],
    [0.326, 'noise', 537, 1561, 0.416, 0.159, 0.055],
    [0.342, 'triangle', 166, 72, 0.25, 0.092],
    ...[0.49, 0.58].flatMap((t): Strike[] => [
      [t, 'sine', 244, 507, 0.127, 0.071],
      [t + 0.018, 'triangle', 501, 304, 0.23, 0.069],
      [t + 0.024, 'noise', 840, 284, 0.196, 0.091],
    ]),
    [0.736, 'noise', 543, 224, 1.23, 0.143, 0.21],
    [0.761, 'triangle', 584, 333, 0.791, 0.056, 0.092],
  ],
  testimony: [
    [0.01, 'noise', 1414, 1760, 5.63, 0.047, 0.052],
    ...[0.13, 0.34, 0.55, 0.82].flatMap((t, i): Strike[] => {
      const f = [294, 349, 330, 220][i];
      return [
        [t - 0.045, 'sine', f, f * 1.16, 0.362, 0.071, 0.069],
        [t - 0.021, 'triangle', f * 2.01, f * 2.14, 0.262, 0.028, 0.026],
        [t + 0.01, 'sine', f * 1.17, f * 0.87, 0.28, 0.059, 0.04],
      ];
    }),
  ],
  memorial: [
    [0.082, 'noise', 473, 142, 2.41, 0.138, 0.24],
    [0.235, 'noise', 608, 186, 2.08, 0.124, 0.21],
    ...hit(0.527, 106),
    ...hit(0.67, 143),
    ...hit(0.79, 202),
    ...chime(0.823, 349, 0.059),
  ],
  muster: [0, 1, 2].flatMap((i): Strike[] => [
    [0.111 + i * 0.074, 'noise', 243, 1226, 0.784, 0.115, 0.34],
    ...hit(0.315 + i * 0.074, 117 + i * 43, 0.132),
    ...chime(0.339 + i * 0.074, 440 - i * 55, 0.042),
  ]),
  toll: [
    ...towerTone(0.214, 293.66, 1.93),
    ...towerTone(0.487, 349.23, 1.37),
    ...hit(0.76, 188, 0.178),
    [0.761, 'sine', 163, 83, 0.134, 0.109],
  ],
  fitSeal: [
    [0.091, 'noise', 347, 1832, 2.13, 0.094, 0.36],
    ...hit(0.573, 414, 0.072),
    [0.603, 'noise', 2176, 556, 1.02, 0.086, 0.264],
    ...hit(0.806, 250, 0.178),
    ...chime(0.81, 880, 0.064),
  ],
  offDuty: [
    ...towerTone(0.198, 146.83, 4.77),
    [0.371, 'noise', 1114, 188, 1.73, 0.108, 0.414],
    [0.713, 'noise', 1451, 456, 0.914, 0.074, 0.14],
    ...hit(0.923, 430, 0.053),
  ],
  script: [
    ...hit(0.143, 216),
    [0.161, 'triangle', 213, 417, 3.18, 0.045, 0.27],
    [0.164, 'noise', 375, 2420, 3.23, 0.082, 0.44],
    ...chime(0.434, 554),
    ...chime(0.552, 659),
    ...chime(0.668, 880),
    ...hit(0.836, 184),
  ],
  silver: [
    [0.057, 'noise', 1611, 472, 0.57, 0.129, 0.146],
    [0.23, 'noise', 4376, 1915, 0.63, 0.128],
    [0.23, 'triangle', 1815, 533, 0.59, 0.032, 0.026],
    [0.406, 'noise', 2111, 4500, 1.15, 0.13, 0.132],
    [0.406, 'triangle', 621, 1962, 1.19, 0.031, 0.18],
    ...chime(0.685, 1319),
    [0.706, 'noise', 618, 2711, 0.61, 0.076, 0.08],
  ],
  bill: [
    [0.062, 'noise', 2415, 718, 1.34, 0.106, 0.18],
    ...hit(0.302, 228, 0.066),
    [0.447, 'noise', 941, 2224, 1.49, 0.142, 0.27],
    ...hit(0.737, 147),
    ...chime(0.754, 932),
    [0.792, 'noise', 610, 1934, 0.63, 0.078, 0.114],
  ],
  pharmacy: [
    [0.017, 'triangle', 114, 115, 5.9, 0.021, 0.19],
    ...[0.263, 0.61].flatMap((t, i): Strike[] => [
      [t - 0.041, 'noise', 2100, 103, 0.36, 0.095],
      ...hit(t, 211, 0.067),
      [t + 0.041, 'triangle', 221 + i * 63, 343 + i * 92, 0.41, 0.042, 0.024],
      ...chime(t + 0.045, 659 - i * 218, 0.074),
    ]),
  ],
  shuffle: [
    ...hit(0.215, 256, 0.084),
    [0.261, 'noise', 411, 3510, 1.47, 0.15, 0.473],
    [0.315, 'sine', 384, 820, 1.82, 0.073, 0.32],
    [0.315, 'sine', 820, 384, 1.82, 0.073, 0.32],
    ...hit(0.715, 178),
    ...chime(0.72, 587),
    ...chime(0.836, 880),
  ],
  doubleStep: [
    [0.037, 'noise', 861, 1892, 1.81, 0.145, 0.33],
    [0.12, 'triangle', 896, 422, 1.36, 0.055, 0.39],
    ...hit(0.366, 237),
    ...chime(0.409, 660),
    ...hit(0.561, 168),
    ...chime(0.561, 588),
    ...hit(0.86, 377),
    ...chime(0.86, 1176),
  ],
  landing: [
    [0.03, 'triangle', 591, 64, 0.76, 0.072, 0.021],
    [0.183, 'noise', 3880, 341, 1.28, 0.142, 0.32],
    ...hit(0.421, 123, 0.151),
    ...hit(0.421, 247, 0.08),
    ...chime(0.426, 784),
    ...chime(0.426, 1176),
    ...hit(0.58, 224, 0.074),
    [0.734, 'sine', 85, 285, 1.21, 0.051, 0.18],
  ],
  curtain: [
    [0.17, 'noise', 1564, 351, 1.44, 0.096, 0.36],
    ...Array.from({ length: 4 }, (_, i): Strike[] => {
      const t = 0.51 + i * 0.121;
      return [
        ...hit(t, 1813, 0.076),
        [t + 0.002, 'sine', 1436, 1429, i === 3 ? 1.23 : 0.38, 0.073],
        [t + 0.002, 'sine', 3761, 3716, 0.29, 0.036],
      ];
    }).flat(),
  ],
  prices: [
    [0.02, 'noise', 198, 129, 5.3, 0.096, 0.16],
    ...Array.from({ length: 22 }, (_, i): Strike => [
      0.056 + i * 0.042,
      'noise',
      1560 + i * 28,
      480,
      0.092,
      0.077,
    ]),
    ...chime(0.85, 1175),
  ],
  ticker: [
    [0.215, 'triangle', 130, 320, 0.58, 0.045, 0.12],
    [0.33, 'noise', 510, 2400, 0.48, 0.057, 0.12],
    ...hit(0.51, 207, 0.114),
    ...[0.566, 0.766, 0.95].flatMap((beat): Strike[] => [
      [beat, 'sine', 146, 54, 0.22, 0.156],
      [beat + 0.033, 'triangle', 123, 48, 0.161, 0.09],
    ]),
  ],
  bags: Array.from({ length: 11 }, (_, i): Strike[] => {
    const rise = 0.043 + i * 0.071;
    const chirp = [369, 415, 553, 622, 494][i % 5];
    return [
      [rise, 'noise', 785, 1633, 0.39, 0.086, 0.123],
      [rise + 0.102, 'sine', chirp, chirp * 1.39, 0.103, 0.043, 0.018],
      [rise + 0.119, 'triangle', chirp * 1.39, chirp * 0.91, 0.165, 0.047, 0.018],
    ];
  }).flat(),
  ledger: [0, 1, 2].flatMap((i): Strike[] => {
    const flip = i * 0.267 + 0.069;
    return [
      [flip, 'noise', 749, 2550, 1.09, 0.135, 0.281],
      [flip + 0.114, 'noise', 3370, 780, 0.46, 0.078, 0.062],
      ...hit(flip + 0.242, 136, 0.096),
    ];
  }),
  forecast: [
    [0.084, 'noise', 420, 1400, 2.35, 0.121, 0.45],
    [0.14, 'sine', 240, 788, 2.29, 0.071, 0.3],
    ...hit(0.59, 171),
    ...chime(0.64, 880),
    ...chime(0.715, 1319, 0.061),
  ],
  fissure: [0.14, 0.42, 0.49, 0.69].flatMap((t, i): Strike[] => [
    [t, 'noise', 4200 + i * 690, 1100, 0.138, 0.12],
    [t + 0.007, 'sine', 2670 - 350 * i, 1447, 0.19, 0.044],
    ...chime(t + 0.04, 1030 - i * 75, 0.062),
  ]),
  zero: [
    ...Array.from({ length: 6 }, (_, i) => hit(0.46 + i * 0.085, 428 - i * 37, 0.091)).flat(),
    ...chime(0.91, 242, 0.11),
  ],
  microphone: Array.from({ length: 4 }, (_, i): Strike[] => {
    const pulse = (i + 0.42) / 4;
    return [
      [pulse, 'sine', 136, 52, 0.36, 0.18],
      [pulse + 0.0475, 'triangle', 105, 47, 0.24, 0.074],
      [pulse, 'noise', 3500, 1700, 0.095, 0.033],
    ];
  }).flat(),
  ticket: [
    [0.085, 'noise', 750, 3100, 0.5, 0.114, 0.088],
    [0.23, 'noise', 2200, 440, 0.34, 0.096],
    [0.394, 'noise', 900, 5200, 0.79, 0.119, 0.28],
    ...chime(0.702, 554, 0.089),
    ...chime(0.767, 830, 0.058),
  ],
  freight: [
    [0.02, 'noise', 118, 214, 4.52, 0.225, 0.67],
    [0.045, 'triangle', 81, 68, 3.66, 0.08, 0.39],
    ...Array.from({ length: 12 }, (_, i): Strike[] => {
      const beat = (i + 0.18) / 12;
      return [
        [beat, 'noise', 2300, 150, 0.162, 0.142],
        [beat, 'triangle', 163, 80, 0.12, 0.112],
        [beat + 0.026, 'noise', 1412, 270, 0.137, 0.123],
      ];
    }).flat(),
  ],
  capture: [
    [0.114, 'noise', 290, 1300, 0.98, 0.13, 0.36],
    ...hit(0.343, 240, 0.26),
    [0.353, 'noise', 700, 4800, 0.43, 0.16, 0.096],
    ...chime(0.406, 740),
    ...chime(0.489, 988),
    ...chime(0.572, 1480),
    [0.578, 'sine', 170, 630, 0.93, 0.109, 0.31],
    ...hit(0.875, 390, 0.097),
  ],
  contract: [
    ...Array.from({ length: 5 }, (_, i): Strike => [
      0.055 + 0.045 * i,
      'noise',
      1400,
      3400 + i * 280,
      0.23,
      0.099,
      0.036,
    ]),
    ...chime(0.42, 392, 0.06),
    ...[494, 587, 784].flatMap((hz, i) => [
      ...hit(0.8 + i * 0.058, 321, 0.07),
      ...chime(0.8 + i * 0.058, hz, 0.093),
    ]),
  ],
  sweep: [
    ...Array.from({ length: 8 }, (_, i): Strike => [
      0.144 + 0.062 * i,
      'noise',
      440 + 110 * i,
      2600 + 192 * i,
      0.57,
      0.12,
      0.138,
    ]),
    [0.68, 'noise', 1400, 380, 0.68, 0.15, 0.16],
    [0.752, 'triangle', 220, 554, 0.61, 0.068, 0.124],
    ...chime(0.853, 830, 0.066),
  ],
};

export function momentSound(id: Moment | undefined, seconds: number, from: number, rate: number) {
  if (!id || effectsHidden()) return;
  const { sfxVolume, sfxEnabled } = getSoundOptions();
  if (!sfxEnabled || sfxVolume <= 0) return;
  const ctx = audio();
  if (!ctx) return;
  const bus = ctx.createGain();
  bus.gain.value = sfxVolume;
  bus.connect(effectOutput(ctx));
  const origin = ctx.currentTime;
  const playing: AudioScheduledSourceNode[] = [];
  const strikes = isBelfryMoment(id) ? belfryScore[id] : foley[id];
  for (const [when, voice, hz, end, duration, gain, attack = 0.005] of strikes) {
    const offset = seconds * when - from;
    if (offset < 0) continue;
    const at = origin + offset / rate;
    const length = Math.min(duration, seconds * (1 - when)) / rate;
    const rise = Math.min(attack / rate, length * 0.5);
    const node =
      voice === 'noise'
        ? noiseHit(ctx, bus, at, length, gain, hz, end, rise)
        : ring(ctx, bus, at, length, gain, hz, end, voice, rise);
    if (node) playing.push(node);
  }
  if (!playing.length) {
    bus.disconnect();
    return;
  }
  let remaining = playing.length;
  for (const node of playing)
    node.onended = () => {
      if (!--remaining) bus.disconnect();
    };
  return () => {
    const now = ctx.currentTime;
    bus.gain.setTargetAtTime(0, now, 0.005);
    for (const node of playing) node.stop(now + 0.026);
  };
}
