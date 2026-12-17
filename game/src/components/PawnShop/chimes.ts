import { useEffect, useRef } from 'react';
import { audio } from '../../sfx';
import { getSoundOptions } from '../../sound';
import { effectsHidden, effectOutput } from '../../effectsBus';
import type { Curio } from './stock';

type Cue = Curio | 'latch' | 'chain' | 'safe';
export function strike(cue: Cue) {
  const { sfxEnabled, sfxVolume } = getSoundOptions();
  if (!sfxEnabled || !sfxVolume || effectsHidden()) return;
  const context = audio();
  if (!context) return;
  const ac = context;
  const bus = ac.createGain();
  bus.gain.value = sfxVolume;
  bus.connect(effectOutput(ac));
  const base = ac.currentTime;
  function bell(
    at: number,
    f: number,
    seconds: number,
    volume: number,
    to = f,
    kind: OscillatorType = 'sine',
  ) {
    const wave = ac.createOscillator();
    const gain = ac.createGain();
    const start = base + at;
    wave.type = kind;
    wave.frequency.setValueAtTime(f, start);
    wave.frequency.exponentialRampToValueAtTime(to, start + seconds);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    wave.connect(gain).connect(bus);
    wave.start(start);
    wave.stop(start + seconds + 0.02);
  }
  function tick(at: number, hz: number) {
    bell(at, hz, 0.076, 0.12, hz * 0.25, 'triangle');
    bell(at, hz * 3.6, 0.04, 0.024, hz * 2.8, 'triangle');
  }
  function chime(at: number, hz: number) {
    bell(at, hz, 0.83, 0.092);
    bell(at, hz * 2.018, 0.46, 0.034);
    bell(at, hz * 2.87, 0.27, 0.016);
  }
  switch (cue) {
    case 'latch':
      tick(0, 513);
      tick(0.068, 311);
      break;
    case 'chain':
      tick(0, 324);
      tick(0.116, 409);
      bell(0.116, 840, 0.38, 0.024);
      break;
    case 'die':
      [0, 0.135, 0.265, 0.363, 0.442, 0.5, 0.532].forEach((at, i) => tick(at, 340 + 14 * i));
      chime(0.55, 587);
      break;
    case 'cup':
      chime(0, 698);
      chime(0.27, 704);
      bell(0.42, 231, 0.4, 0.068, 390, 'triangle');
      break;
    case 'sand':
      for (let n = 0; n < 14; n++) bell(0.035 * n, 1710 - n * 42, 0.083, 0.014, 1080 + n * 38, 'triangle');
      bell(0.12, 369, 0.54, 0.062, 739);
      break;
    case 'thread':
      for (let n = 0; n < 9; n++) bell(0.044 * n, 296 + 72 * n, 0.21, 0.072, 280 + 72 * n, 'triangle');
      break;
    case 'post':
      tick(0, 615);
      tick(0.035, 360);
      bell(0.065, 380, 0.27, 0.072, 1220, 'triangle');
      chime(0.29, 493);
      break;
    case 'mirror':
      chime(0, 554);
      chime(0.24, 1108);
      break;
    case 'safe':
      [0, 0.08, 0.16, 0.24].forEach((at, i) => tick(at, 344 + i * 90));
      [220, 330, 415, 554, 659, 831].forEach((hz, n) => chime(0.28 + 0.104 * n, hz));
      break;
  }
  return () => {
    const t = ac.currentTime;
    bus.gain.cancelScheduledValues(t);
    bus.gain.setValueAtTime(bus.gain.value, t);
    bus.gain.linearRampToValueAtTime(0, t + 0.008);
  };
}
export function useChimes() {
  const cut = useRef<ReturnType<typeof strike>>();
  useEffect(() => () => cut.current?.(), []);
  return (cue: Cue) => {
    cut.current?.();
    cut.current = strike(cue);
  };
}
