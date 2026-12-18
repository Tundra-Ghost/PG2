import { effectOutput } from '../../effectsBus';
import { getSoundOptions } from '../../sound';
import { noiseHit, ring } from './textures';
import { audio } from '../../sfx';
import { sigils, type Sigil } from './sigils';

type Tone = {
  start: number;
  freq: number;
  end: number;
  duration: number;
  loudness: number;
  wave: OscillatorType;
  attack: number;
};
// Keep mixes independent of frame rate. Several kills can trigger the same
// relic at once, so play its motif once and leave headroom for the base capture.
export function scoreSigils(keys: readonly Sigil[]) {
  const list = [...new Set(keys)];
  const tones: Tone[] = [];
  const level = 0.118 / Math.max(1, Math.sqrt(list.length));
  for (const [slot, id] of list.entries()) {
    const { voice, notes } = sigils[id];
    const gap = voice === 'glass' ? 0.06 : voice === 'drum' ? 0.055 : voice === 'rumble' ? 0.068 : 0.048;
    for (const [index, note] of notes.entries()) {
      const start = 0.012 + index * gap + slot * Math.min(0.06, 0.245 / list.length);
      const hz = 440 * 2 ** ((note - 69) / 12);
      function tone(
        wave: OscillatorType,
        freq: number,
        end: number,
        duration: number,
        amp: number,
        attack = 0.005,
      ) {
        tones.push({ wave, freq, end, duration, start, attack, loudness: amp * level });
      }
      switch (voice) {
        case 'iron':
          // Two inharmonic modes of a small struck plate.
          tone('triangle', hz * 1.045, hz, 0.147, 0.81, 0.002);
          tone('sine', hz * 3.823, hz * 3.782, 0.097, 0.37, 0.002);
          tone('sine', hz * 6.421, hz * 6.37, 0.042, 0.115, 0.002);
          break;
        case 'organ':
          tone('triangle', hz, hz, 0.38, 0.73, 0.024);
          tone('sine', hz * 2.005, hz * 2.005, 0.33, 0.54, 0.029);
          tone('sine', hz * 3, hz * 3, 0.31, 0.21, 0.017);
          break;
        case 'breath':
          tone('sine', hz * 0.8, hz, 0.25, 1, 0.037);
          tone('sine', hz * 2, hz * 2.003, 0.17, 0.37, 0.01);
          break;
        case 'bell':
          tone('sine', hz, hz * 0.999, 0.32, 1);
          tone('sine', hz * 2.755, hz * 2.7, 0.098, 0.245);
          break;
        case 'glass':
          tone('sine', hz, hz * 1.003, 0.26, 0.85, 0.015);
          tone('sine', hz * 2, hz * 2.008, 0.21, 0.27, 0.018);
          break;
        case 'string':
          tone('triangle', hz * 1.014, hz, 0.204, 0.92);
          tone('sine', hz * 3, hz * 3, 0.071, 0.218);
          break;
        case 'drum':
          tone('sine', hz * 2.08, hz * 0.61, 0.174, 1.72, 0.002);
          tone('triangle', hz * 6.2, hz * 0.92, 0.051, 0.37, 0.003);
          break;
        case 'sweep': {
          const next = notes[index + 1] ?? note + 7;
          tone('triangle', hz * 0.86, 440 * 2 ** ((next - 69) / 12), 0.191, 0.92, 0.022);
          break;
        }
        case 'reed':
          tone('triangle', hz * 0.97, hz, 0.222, 1, 0.025);
          tone('sine', hz * 1.49, hz * 1.502, 0.18, 0.4, 0.017);
          break;
        case 'rumble':
          tone('triangle', hz * 1.5, hz * 0.7, 0.315, 1.35, 0.014);
          tone('sine', hz * 2.96, hz * 0.92, 0.205, 0.86);
          break;
      }
    }
  }
  return tones;
}
export function playSigils(keys: readonly Sigil[], scale = 1) {
  const { sfxEnabled, sfxVolume: volume } = getSoundOptions();
  const sfxVolume = volume * scale;
  if (!keys.length || !sfxEnabled || sfxVolume <= 0 || typeof document === 'undefined' || document.hidden)
    return;
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime;
  const out = effectOutput(ctx);
  // Stack one foley accent under a flurry, never one per victim.
  const voices = new Set(keys.map((key) => sigils[key].voice));
  const impact = voices.has('rumble') || voices.has('drum');
  if (impact) noiseHit(ctx, out, t, 0.37, 0.21 * sfxVolume, 1700, 100);
  else if (voices.has('iron')) noiseHit(ctx, out, t, 0.14, 0.11 * sfxVolume, 5300, 1300);
  else if (voices.has('breath') || voices.has('sweep'))
    noiseHit(ctx, out, t, 0.4, 0.088 * sfxVolume, 480, 3300, 0.095);
  for (const tone of scoreSigils(keys)) {
    ring(
      ctx,
      out,
      t + tone.start,
      tone.duration,
      tone.loudness * sfxVolume,
      tone.freq,
      tone.end,
      tone.wave,
      tone.attack,
    );
  }
}
