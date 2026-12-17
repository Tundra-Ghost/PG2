import { useEffect, useRef } from 'react';
import { effectOutput, effectsHidden } from '../../effectsBus';
import { getSoundOptions } from '../../sound';
import { audio } from '../../sfx';
import type { Story } from './reporter';

// These manual sounds belong to the reading room, never to the live table.
// Brief signatures in Hz. Echo copies the same pitch, scrum has three impacts,
// the four horses come in canon, Vienna has its own three-beat measure.
const signature: Record<Story, readonly number[]> = {
  bird: [784, 988, 784],
  orange: [523, 494, 392],
  spike: [330, 784],
  cloud: [247, 330, 587],
  quartet: [196, 294, 330, 392],
  violin: [392, 494, 587],
  passing: [659, 330],
  long: [220, 330, 440, 554],
  opposite: [523, 262],
  apprentice: [247, 494],
  scrum: [196, 165, 131],
  choice: [392, 440, 494],
  fool: [370, 233, 147],
  scholar: [740, 587],
  strike: [294, 294, 440],
  echo: [659, 659, 659],
  impasse: [196, 196],
  promotionMate: [294, 370, 440, 587],
};
type Cue = 'paper' | 'ratchet' | 'misprint' | 'edition' | Story;
function play(cue: Cue, drum: number) {
  const { sfxEnabled, sfxVolume } = getSoundOptions();
  if (!sfxEnabled || sfxVolume <= 0 || effectsHidden()) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime;
  const gate = ac.createGain();
  gate.gain.value = sfxVolume;
  gate.connect(effectOutput(ac));
  const note = (delay: number, f: number, decay: number, peak: number, end = f) => {
    const oscillator = ac.createOscillator();
    oscillator.type = 'triangle';
    const gain = ac.createGain();
    const at = t + delay;
    oscillator.frequency.setValueAtTime(f, at);
    oscillator.frequency.exponentialRampToValueAtTime(end, at + decay);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    oscillator.connect(gain).connect(gate);
    oscillator.start(at);
    oscillator.stop(at + decay + 0.02);
  };
  const paper = (delay: number) => {
    const noise = ac.createBuffer(1, Math.round(ac.sampleRate * 0.21), ac.sampleRate);
    const raw = noise.getChannelData(0);
    let seed = 47;
    for (let n = 0; n < raw.length; n++) {
      seed = (seed * 16807) % 2147483647;
      const x = n / raw.length;
      raw[n] = (seed / 1073741824 - 1) * Math.sin(Math.PI * x) * 0.12;
    }
    const source = ac.createBufferSource();
    const filter = ac.createBiquadFilter();
    source.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, t + delay);
    filter.frequency.exponentialRampToValueAtTime(3850, t + delay + 0.19);
    source.connect(filter).connect(gate);
    source.start(t + delay);
  };
  if (cue !== 'ratchet' && cue !== 'misprint' && cue !== 'edition') {
    paper(0);
    note(0.14, 202, 0.097, 0.083, 77);
    if (cue !== 'paper') {
      const beat = cue === 'echo' ? 0.17 : cue === 'violin' ? 0.15 : 0.087;
      signature[cue].forEach((frequency, i) => {
        const delay = 0.14 + i * beat;
        const volume = 0.056 * (cue === 'echo' ? 0.54 ** i : 1);
        note(delay, frequency, 0.23, volume);
        note(delay, frequency * 2.01, 0.12, volume * 0.38);
      });
    }
  } else {
    const f = [392, 494, 587, 784][drum] ?? 392;
    note(0, 321, 0.074, 0.14, 69);
    note(0.056, 221, 0.09, 0.12, 91);
    note(0.064, f, 0.36, 0.072);
    note(0.064, f * 2.54, 0.15, 0.031);
    if (cue === 'misprint') {
      note(0.15, 369, 0.28, 0.082, 282);
      note(0.32, 329, 0.36, 0.073, 232);
    }
    if (cue === 'edition') {
      [0, 1, 2, 3].forEach((i) => {
        note(0.16 + i * 0.071, i % 2 ? 269 : 173, 0.11, 0.072, 49);
      });
      paper(0.34);
      [0.42, 0.61, 0.69, 0.89, 1.08].forEach((delay, i) => {
        const root = [392, 494, 587, 659, 784][i];
        note(delay, root, 0.31, 0.094);
        note(delay, root * 1.5, 0.23, 0.036);
      });
      note(1.08, 196, 0.57, 0.088);
    }
  }
  return () => {
    const at = ac.currentTime;
    gate.gain.setValueAtTime(gate.gain.value, at);
    gate.gain.linearRampToValueAtTime(0, at + 0.007);
  };
}
export function usePressSound(reading?: Story) {
  const stop = useRef<ReturnType<typeof play>>();
  useEffect(() => {
    if (!reading) return;
    stop.current?.();
    stop.current = play(reading, 0);
  }, [reading]);
  useEffect(() => () => stop.current?.(), []);
  return (cue: Cue, drum = 0) => {
    stop.current?.();
    stop.current = play(cue, drum);
  };
}
