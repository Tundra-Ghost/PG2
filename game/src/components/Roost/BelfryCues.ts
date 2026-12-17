import type { Strike } from './MomentAudio';

// All timings are fractions of the line. The prop and sound share the
// same onsets, even when a listener changes playback speed halfway through.
export const keys = [293.66, 349.23, 440] as const;
export const drumStart = 0.112;
export const drumStep = 0.067;
export const lights = [0.145, 0.344, 0.546, 0.745] as const;
export const peal = [0.182, 0.42, 0.652] as const;
export const ascent = [293.66, 349.23, 440, 523.25, 698.46, 880, 1046.5].map((pitch, i) => ({
  pitch,
  onset: 0.224 + i * 0.082,
}));

function tine(t: number, note: number, level = 0.093): Strike[] {
  return [
    [t, 'noise', 4700, 2490, 0.053, 0.059],
    [t, 'sine', note, note, 0.92, level],
    [t, 'sine', note * 2, note * 2, 0.627, level * 0.66],
    [t, 'sine', note * 5.08, note * 5.03, 0.297, level * 0.232],
  ];
}
export const shotLength = { hatBox: 5.6, chimeDrum: 6.6, fourCandles: 6, skySong: 7 } as const;
export type BelfryMoment = keyof typeof shotLength;
export const isBelfryMoment = (id: string): id is BelfryMoment =>
  Object.prototype.hasOwnProperty.call(shotLength, id);
export const belfryScore: Record<BelfryMoment, Strike[]> = {
  hatBox: [
    [0.038, 'noise', 413, 935, 0.66, 0.131, 0.18],
    [0.131, 'noise', 2918, 1497, 0.337, 0.096, 0.019],
    [0.211, 'triangle', 463, 164, 0.202, 0.069],
    [0.275, 'noise', 441, 2426, 0.883, 0.147, 0.105],
    [0.354, 'triangle', 94, 176, 0.652, 0.044, 0.123],
    [0.532, 'triangle', 139, 63, 0.241, 0.132],
    [0.532, 'noise', 971, 217, 0.332, 0.084],
    [0.574, 'noise', 1261, 3147, 0.742, 0.145, 0.208],
    ...tine(0.594, 293.66, 0.068),
    ...tine(0.716, 440, 0.075),
    ...tine(0.849, 349.23, 0.067),
  ],
  chimeDrum: [
    [0.057, 'noise', 327, 632, 4.87, 0.084, 0.171],
    ...Array.from({ length: 12 }, (_, i) =>
      tine(drumStart + drumStep * i, keys[i % 3], 0.091 - (i % 3) * 0.007),
    ).flat(),
    [0.937, 'noise', 663, 157, 0.136, 0.091],
    [0.944, 'triangle', 146, 73, 0.171, 0.067],
  ],
  fourCandles: [
    [0.017, 'noise', 513, 1271, 4.81, 0.054, 0.471],
    ...lights.flatMap((t, i): Strike[] => [
      [t - 0.019, 'noise', 381, 3647, 0.201, 0.13, 0.027],
      ...tine(t, [293.66, 349.23, 440, 523.25][i], 0.071),
      [
        t + 0.024,
        'sine',
        [146.83, 174.61, 220, 261.63][i],
        [146.83, 174.61, 220, 261.63][i],
        1.463,
        0.053,
        0.112,
      ],
    ]),
  ],
  skySong: [
    [0.021, 'noise', 233, 1721, 4.733, 0.12, 0.674],
    ...peal.flatMap((t, i): Strike[] => {
      const f = [146.83, 220, 174.61][i];
      return [
        [t, 'noise', 1792, 208, 0.261, 0.149],
        [t, 'sine', f, f, 3.31, 0.137, 0.013],
        [t, 'sine', f * 2, f * 2, 2.68, 0.086, 0.004],
        [t, 'sine', f * 3.008, f * 3, 1.53, 0.043],
        [t, 'sine', f * 5.49, f * 5.47, 1.12, 0.023],
      ];
    }),
    ...ascent.flatMap(({ pitch, onset }) => tine(onset, pitch, 0.041)),
    [peal[2], 'sine', 261.63, 261.63, 2.81, 0.075, 0.135],
    [peal[2], 'triangle', 440, 440, 2.47, 0.046, 0.163],
    ...tine(0.832, 698.46, 0.055),
  ],
};
