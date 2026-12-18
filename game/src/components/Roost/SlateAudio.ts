import { effectOutput, effectsHidden } from '../../effectsBus';
import { audio } from '../../sfx';
import { getSoundOptions } from '../../sound';
import { noiseHit, ring } from './textures';

// The clapper and the projectionist's music box share the same little steel
// comb. One bent tooth catches on its pin, chatters and plays slightly flat.
export function slateTine(
  ctx: AudioContext,
  out: AudioNode,
  at: number,
  hz: number,
  gain: number,
  bent = false,
) {
  if (bent) {
    ring(ctx, out, at, 0.069, gain * 0.52, 1380, 920, 'sine', 0.002);
    ring(ctx, out, at + 0.041, 0.061, gain * 0.28, 1220, 790, 'sine', 0.002);
    at += 0.094;
  }
  const pitch = hz * (bent ? 0.978 : 1);
  ring(ctx, out, at, bent ? 0.37 : 0.73, gain, hz * 1.004, pitch, 'sine', 0.004);
  ring(ctx, out, at, 0.175, gain * 0.24, hz * 3.94, pitch * 3.9, 'sine', 0.002);
  ring(ctx, out, at + 0.002, 0.31, gain * 0.32, pitch * 2.007);
}

/** Three hollow taps, then the boards clap shut on the octave. */
export function playSlate(step: 1 | 2 | 3 | 4): void {
  const { sfxEnabled, sfxVolume } = getSoundOptions();
  if (!sfxEnabled || sfxVolume <= 0 || effectsHidden()) return;
  const ctx = audio();
  if (ctx?.state !== 'running') return;
  const bus = effectOutput(ctx);
  const t = ctx.currentTime + 0.004;
  const hz = 440 * 2 ** ([-7, -4, 0, 5][step - 1] / 12); // D F A D
  const snap = step === 4;
  const strength = sfxVolume * (snap ? 0.165 : 0.105);
  noiseHit(ctx, bus, t, snap ? 0.158 : 0.083, strength, 4800, 710);
  ring(ctx, bus, t, 0.123, strength, hz * 0.94, hz * 0.51, 'triangle', 0.002);
  slateTine(ctx, bus, t + 0.014, hz, strength * 0.84);
  if (snap) {
    // Hinge rebound, then the loose brass fastener.
    noiseHit(ctx, bus, t + 0.029, 0.097, strength * 0.75, 1900, 340);
    ring(ctx, bus, t + 0.031, 0.17, strength * 0.71, 238, 123);
    ring(ctx, bus, t + 0.093, 0.56, strength * 0.36, hz * 2.021, hz * 2);
  }
}
