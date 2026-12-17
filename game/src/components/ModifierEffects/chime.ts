import { effectOutput } from '../../effectsBus';
import { getSoundOptions } from '../../sound';
import { audio } from '../../sfx';
import type { Strike } from './tracker';
import type { Motion } from './signatures';

// A card's melodic signature recurs at pick, at deployment and on the field.
// Trigger notes sit underneath the existing impact or terrain recording.
const bass: Motion[] = ['impact', 'lightning', 'bolt', 'slash', 'embers', 'gears', 'arrows'];
const glass: Motion[] = ['coins', 'shards', 'halo', 'crown', 'flare', 'time', 'cross', 'dice'];
const air: Motion[] = ['wave', 'ripple', 'feathers', 'smoke', 'spores', 'jet', 'leap'];

export function chime(strikes: Strike[]) {
  const { sfxEnabled, sfxVolume } = getSoundOptions();
  const sounding = strikes.filter((s) => s.sound);
  if (!sounding.length || !sfxEnabled || sfxVolume <= 0 || document.hidden) return;
  const ctx = audio();
  if (!ctx) return;
  const choir = sounding.length > 2;
  const start = ctx.currentTime + 0.012;
  for (const [i, { spell, beat }] of sounding.entries()) {
    const [root, second, third] = [spell.pitch, spell.second, spell.third];
    const motion = spell.motion;
    const metal = glass.includes(motion),
      sweep = air.includes(motion),
      heavy = bass.includes(motion);
    const volume =
      (sfxVolume * (beat === 'trigger' ? 0.059 : beat === 'ability' ? 0.092 : 0.13)) / Math.sqrt(sounding.length);
    const tones = choir ? [0, third] : [0, second, third];
    for (const [j, interval] of tones.entries()) {
      const at = start + i * Math.min(0.156, 0.8 / sounding.length) + j * (metal ? 0.057 : sweep ? 0.086 : 0.048);
      const hz = 440 * 2 ** ((root + interval - 69) / 12);
      const length = metal ? 0.38 : heavy ? 0.24 : 0.29;
      const attack = sweep ? 0.055 : 0.009;
      const end = at + length;
      const tone = (base: number, stop: number, gain: number, wave: OscillatorType) => {
        const osc = ctx.createOscillator(),
          amp = ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(base, at);
        osc.frequency.exponentialRampToValueAtTime(stop, end);
        amp.gain.setValueAtTime(0, at);
        amp.gain.linearRampToValueAtTime(gain * volume, at + attack);
        amp.gain.exponentialRampToValueAtTime(0.00001, end);
        osc.connect(amp).connect(effectOutput(ctx));
        osc.start(at);
        osc.stop(end + 0.01);
      };
      tone(sweep ? hz * 0.76 : hz, heavy ? hz * 0.43 : hz, 1, heavy || sweep ? 'triangle' : 'sine');
      if (!choir) tone(hz * (metal ? 2.72 : 2.01), hz * (metal ? 2.71 : 1.95), 0.27, 'sine');
    }
  }
}
