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
