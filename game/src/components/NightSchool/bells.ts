import { effectsHidden, effectOutput } from '../../effectsBus';
import { getSoundOptions } from '../../sound';
import { audio } from '../../sfx';
import { parts } from './score';

const pitches: Record<string, number> = { c: 523.25, d: 587.33, e: 659.25, f: 698.46, a: 880 };
export const keyboard = [...parts].sort((a, b) => pitches[a.note[0]] - pitches[b.note[0]]);

/** A brass comb plucked by a pin, with a soft wooden impact. One keystroke
 * per beat keeps future sounds cancellable on pause, navigation and mute. */
export function pluck(note: string, octave = 1) {
  const { sfxEnabled, sfxVolume } = getSoundOptions();
  if (!sfxEnabled || !sfxVolume || effectsHidden()) return;
  const ac = audio();
  if (!ac) return;
  const pitch = pitches[note[0]] * octave;
  if (!pitch) return;
  const start = ac.currentTime;
  const out = effectOutput(ac);
  for (const [ratio, volume, duration] of [
    [1, 0.13, 0.84],
    [2.01, 0.032, 0.49],
    [4.27, 0.017, 0.17],
    [0.26, 0.09, 0.045],
  ]) {
    const voice = ac.createOscillator();
    const envelope = ac.createGain();
    voice.frequency.value = pitch * ratio;
    voice.connect(envelope);
    envelope.connect(out);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(volume * sfxVolume, start + 0.004);
    envelope.gain.exponentialRampToValueAtTime(0.00001, start + duration);
    voice.start(start);
    voice.stop(start + duration);
  }
}
