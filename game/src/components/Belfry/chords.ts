import { effectsHidden, effectOutput } from '../../effectsBus';
import { getSoundOptions } from '../../sound';
import { audio } from '../../sfx';
import { ring, noiseHit } from '../Roost/textures';

// D minor, G minor, C, F. Each voice has its own register, attack and
// partials so the tune stays recognizable on a small mono speaker.
export const pitches = [
  [146.83, 196, 130.81, 174.61],
  [349.23, 466.16, 329.63, 440],
  [440, 587.33, 392, 523.25],
];
export const tones = [
  ['D', 'G', 'C', 'F'],
  ['F', 'B♭', 'E', 'A'],
  ['A', 'D', 'G', 'C'],
];
export function chord(channel: number, beat: number, emphasize = true) {
  const options = getSoundOptions();
  if (effectsHidden() || !options.sfxEnabled || !options.sfxVolume) return;
  const ctx = audio();
  if (!ctx) return;
  const out = effectOutput(ctx);
  const t = ctx.currentTime;
  const g = options.sfxVolume;
  const notes: AudioScheduledSourceNode[] = [];
  const tap = noiseHit(ctx, out, t, 0.062, g * 0.052, 4010, 1160);
  if (tap) notes.push(tap);
  for (let i = 0; i <= channel; i++) {
    const volume = (!emphasize || i === channel ? 0.089 : 0.044) * g;
    const at = t + 0.024 * i;
    const hz = pitches[i][beat];
    notes.push(ring(ctx, out, at, 1.25, volume, hz, hz, i === 0 ? 'triangle' : 'sine'));
    notes.push(ring(ctx, out, at, 0.78, volume * (i === 0 ? 0.85 : 0.43), hz * 2));
    notes.push(ring(ctx, out, at, 0.21, volume * 0.28, hz * (i === 2 ? 4.71 : 5.06), hz * 5));
    if (beat === 3) notes.push(ring(ctx, out, at + 0.036, 1.44, volume * 0.45, hz * 4));
  }
  return () => {
    for (const note of notes) note.stop();
  };
}
