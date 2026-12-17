import { effectOutput, effectsHidden } from '../../effectsBus';
import { getSoundOptions } from '../../sound';
import { audio } from '../../sfx';
import { ring, noiseHit } from '../Roost/textures';
import type { Note } from './signal';
import { parts, type Part } from './equipment';

type Cue = Note | 'dial' | 'select' | 'install' | 'clear' | 'lost' | 'carrier' | 'warning' | 'undo';
const call: Record<Cue, number[]> = {
  dial: [370],
  select: [698],
  install: [311, 466, 622],
  capture: [196, 392],
  jam: [174, 130, 87],
  loss: [208, 155],
  pickup: [466, 698, 932],
  block: [392, 415, 392],
  pulse: [622, 311],
  pause: [523, 622, 784],
  spawn: [165, 220],
  step: [165],
  boss: [208, 196, 123],
  clear: [311, 466, 622, 698, 932, 1244],
  lost: [311, 294, 196, 155],
  carrier: [104, 110, 104, 82],
  warning: [233, 247],
  undo: [196, 261],
};

// One short transmission per side. Deck parts are tuned to distinct notes
// over the shared receiver motif. The effects bus handles mute and tab blur.
export function chime(cue: Cue, effects?: Part | Part[]) {
  const settings = getSoundOptions();
  if (!settings.sfxEnabled || !settings.sfxVolume || effectsHidden()) return;
  const ctx = audio();
  if (!ctx) return;
  const output = effectOutput(ctx);
  const loud = settings.sfxVolume;
  const t = ctx.currentTime;
  const beat = ['clear', 'lost', 'carrier'].includes(cue) ? 0.13 : 0.066;
  const dark = ['jam', 'loss', 'lost', 'carrier', 'boss', 'warning'].includes(cue);
  const tags = Array.isArray(effects) ? [...new Set(effects)] : effects ? [effects] : [];
  const tuning = (part: Part) => 2 ** (Object.keys(parts).indexOf(part) / 18);
  const pitch = tags.length ? tuning(tags[0]) : 1;
  // Combined parts answer on adjacent frequencies in the same chirp.
  tags.slice(1).forEach((part, index) => {
    const hz = 440 * tuning(part);
    ring(ctx, output, t + (index + 1) * 0.04, 0.17, loud * 0.04, hz, hz * 1.02, 'triangle');
  });
  const short = ['step', 'dial', 'select'].includes(cue);
  const notes = call[cue];
  noiseHit(ctx, output, t, short ? 0.05 : 0.15, loud * (dark ? 0.23 : 0.12), dark ? 1550 : 2600, 260);
  notes.forEach((hz, i) => {
    const note = hz * pitch;
    const start = t + beat * i;
    ring(
      ctx,
      output,
      start,
      short ? 0.085 : beat * 3,
      loud * (short ? 0.06 : 0.105),
      note * (dark ? 1.1 : 0.98),
      note * (dark ? 0.72 : 1),
      'triangle',
    );
    if (!short) ring(ctx, output, start + 0.008, beat * 3.2, 0.052 * loud, note * 2, note * 2.005);
  });
}
