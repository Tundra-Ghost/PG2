// The prop's time is normalized by the shot duration. Keep grain, impacts
// and pitches independent of the score so they also play with music muted.
import type { Moment } from './winter/direction';
import { audio } from '../../sfx';
import { getSoundOptions } from '../../sound';
import { effectOutput, effectsHidden } from '../../effectsBus';
import { noiseHit, ring } from './textures';

type Strike = [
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

export const foley: Record<Moment, Strike[]> = {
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
  for (const [when, voice, hz, end, duration, gain, attack = 0.005] of foley[id]) {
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
