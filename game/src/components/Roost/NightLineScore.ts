import { effectOutput, effectsHidden } from '../../effectsBus';
import { audio } from '../../sfx';
import { getSoundOptions } from '../../sound';
import { noiseHit, ring } from './textures';

export const route = [1, 3, 5, 4, 2, 1] as const;

// A slip always leaves the next attempt one tap away. Home is the
// only note that can also begin a new phrase.
export function punch(count: number, seat: number) {
  if (count === route.length) return count;
  return seat === route[count] ? count + 1 : seat === route[0] ? 1 : 0;
}

// Match the park's 110 bpm in D minor. Reprise the player's phrase,
// then answer it in the upper register over the clack of the rails.
const notes = [294, 349, 392, 440, 523];
const tick = 30 / 110;
export const crossing = [...route, 3, 4, 5, 4, 3, 2, 1].map((seat, i) => ({
  seat,
  time: tick * [1, 3, 5, 8, 10, 13, 17, 18, 19, 22, 24, 26, 29][i],
}));
export const duration = 33 * tick;

function output() {
  const { sfxEnabled, sfxVolume } = getSoundOptions();
  if (!sfxEnabled || sfxVolume <= 0 || typeof document === 'undefined' || effectsHidden()) return;
  const ctx = audio();
  if (!ctx) return;
  return { ctx, level: sfxVolume, out: effectOutput(ctx) };
}

function plate(ctx: AudioContext, out: AudioNode, at: number, hz: number, amp: number) {
  ring(ctx, out, at, 0.68, 0.132 * amp, hz);
  ring(ctx, out, at, 0.31, 0.042 * amp, hz * 2.01, hz * 2);
  ring(ctx, out, at, 0.11, 0.024 * amp, hz * 4.22);
}

export function playSeat(seat: number) {
  const bus = output();
  if (bus) plate(bus.ctx, bus.out, bus.ctx.currentTime, notes[seat - 1], bus.level);
}

// Schedule on the audio clock once per performance. Unplug this branch
// alone on skip or exit. The game cuts its parent bus on hide and mute.
export function playCrossing() {
  const bus = output();
  if (!bus) return;
  const { ctx, level } = bus;
  const stage = ctx.createGain();
  stage.connect(bus.out);
  const t = ctx.currentTime;
  for (const { seat, time } of crossing) {
    const hz = notes[seat - 1];
    plate(ctx, stage, t + time, hz, level * 0.78);
    if (time >= 16 * tick) {
      ring(ctx, stage, t + time, 0.61, level * 0.039, hz * 2, hz * 2, 'triangle', 0.045);
    }
  }
  for (let i = 2; i <= 24; i += 2) {
    const at = t + i * tick;
    const gain = level * Math.sin((Math.PI * i) / 26);
    noiseHit(ctx, stage, at, 0.11, gain * 0.08, 1600, 550);
    ring(ctx, stage, at + 0.118, 0.13, gain * 0.064, 208, 98, 'triangle');
  }
  return () => stage.disconnect();
}
