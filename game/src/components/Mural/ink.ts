import { getSoundOptions } from '../../sound';
import { audio } from '../../sfx';
import { effectsHidden, effectOutput } from '../../effectsBus';
import { noiseHit, ring } from '../Roost/textures';

export type Brush =
  | 'dab'
  | 'rotate'
  | 'lift'
  | 'shutter'
  | 'paper'
  | 'lamp'
  | 'wrong'
  | 'wet'
  | 'reveal'
  | 'sign'
  | 'choose'
  | 'pop';

// An upright piano, a shaken spray can and a tram passing under the bridge.
// All notes pass through the effects fader, including delayed echoes.
export function brushKit() {
  const tails = new Set<AudioScheduledSourceNode[]>();
  function stop() {
    for (const notes of tails) notes.forEach((n) => n.stop());
    tails.clear();
  }
  function play(cue: Brush, index = 0) {
    const { sfxVolume, sfxEnabled } = getSoundOptions();
    if (!sfxEnabled || !sfxVolume || effectsHidden()) return;
    const ctx = audio();
    if (!ctx) return;
    const out = effectOutput(ctx),
      now = ctx.currentTime + 0.003;
    const notes: AudioScheduledSourceNode[] = [];
    while (tails.size >= 5) {
      const first = tails.values().next().value!;
      tails.delete(first);
      first.forEach((n) => n.stop());
    }
    const level = sfxVolume / (1 + tails.size * 0.23);
    const hiss = (delay: number, length: number, hz: number, end: number, gain: number, attack = 0.003) => {
      const snare = noiseHit(ctx, out, now + delay, length, gain * level, hz, end, attack);
      if (snare) notes.push(snare);
    };
    const tone = (delay: number, hz: number, length = 0.39, gain = 0.075, slide = 1) => {
      notes.push(ring(ctx, out, now + delay, length, gain * level, hz, hz * slide, 'triangle'));
      notes.push(ring(ctx, out, now + delay, length * 0.55, gain * 0.27 * level, hz * 2.013, hz * 2 * slide));
    };
    const pitch = [196, 233.08, 293.66, 349.23, 392, 466.16, 587.33, 698.46][index % 8];
    switch (cue) {
      case 'dab':
        hiss(0, 0.09, 3370, 1740, 0.115);
        tone(0.014, pitch, 0.22, 0.07, 0.99);
        break;
      case 'paper':
        hiss(0, 0.18, 940, 5100, 0.142, 0.037);
        hiss(0.065, 0.28, 4840, 720, 0.093, 0.042);
        break;
      case 'rotate':
        tone(0, 220, 0.096, 0.046, 1.32);
        tone(0.08, 349.23, 0.2, 0.067);
        hiss(0.082, 0.08, 4500, 1700, 0.06);
        break;
      case 'lift':
        hiss(0, 0.18, 1740, 3900, 0.12);
        tone(0.016, 195, 0.18, 0.045, 0.8);
        break;
      case 'shutter':
        [0, 0.082].forEach((delay, i) => {
          hiss(delay, 0.069, 4600, 840, 0.14);
          tone(delay, 1120 - i * 410, 0.074, 0.066, 0.76);
        });
        break;
      case 'lamp':
        hiss(0.01, 0.046, 1770, 700, 0.14);
        tone(0.012, pitch * 2, 0.92, 0.063);
        tone(0.038, pitch, 0.6, 0.047);
        break;
      case 'wrong':
        tone(0, 220, 0.15, 0.06, 0.88);
        tone(0.095, 146.83, 0.26, 0.064, 0.97);
        break;
      case 'wet':
        for (const delay of [0, 0.092, 0.183]) tone(delay, pitch * 2, 0.09, 0.048, 1.14);
        hiss(0.2, 0.58, 1820, 5240, 0.12, 0.07);
        hiss(0.42, 0.66, 4820, 1140, 0.11, 0.1);
        break;
      case 'choose':
        tone(0, 293.66, 0.16, 0.056);
        tone(0.055, 440, 0.28, 0.06);
        break;
      case 'pop':
        tone(0, 392, 0.17, 0.074, 1.56);
        tone(0.142, 466.16, 0.19, 0.07, 1.32);
        break;
      case 'reveal':
      case 'sign': {
        const finish = cue === 'sign';
        hiss(0, 1.28, 337, 855, 0.106, 0.2);
        const dx = finish ? 0.154 : 0.093;
        const line = finish
          ? [196, 293.66, 349.23, 466.16, 698.46, 659.25, 587.33, 784]
          : [196, 293.66, 466.16, 587.33];
        line.forEach((hz, i) => tone(0.067 + i * dx, hz, i === line.length - 1 ? 1.68 : 0.79, 0.069));
        tone(0.067 + dx * (line.length - 1), finish ? 261.63 : 146.83, 1.39, 0.081);
        break;
      }
    }
    if (notes.length) {
      tails.add(notes);
      let active = notes.length;
      for (const n of notes)
        n.addEventListener(
          'ended',
          () => {
            if (!--active) tails.delete(notes);
          },
          { once: true },
        );
    }
  }
  return { play, stop };
}
export type Sound = ReturnType<typeof brushKit>['play'];
