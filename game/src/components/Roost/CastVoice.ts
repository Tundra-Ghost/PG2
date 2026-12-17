import { effectOutput } from '../../effectsBus';
import { audio } from '../../sfx';
import { getSoundOptions } from '../../sound';
import type { CastRig } from './CastData';

// Both the bill and voice use the same glottal pulses. The note shapes follow
// a low burble, a quick upturn, then a longer falling whistle.
export const calls = [
  [1, 0.98, 1.21, 1.3, 0.96, 0.81],
  [1.15, 1.26, 0, 1.1, 1, 0.93],
  [1, 0.9, 1, 0, 0.8],
  [1.02, 1.26, 0.9, 1.22, 0, 0.82],
  [1, 1.26, 1.5, 1.33, 1],
  [1.2, 1.4, 0.9, 0, 1.12, 1.25, 1],
  [0.99, 1.14, 1, 0, 1.24, 1.17],
  [1.1, 0.9, 1.27, 1.06, 1.4, 0, 1, 0.7],
  [1.07, 1, 0.95, 0.85, 0, 0.98],
  [1, 0.85, 0, 1.2, 1.27, 0.93],
  [1.25, 1.3, 0.82, 0, 0.98, 1.03, 1.24],
  [1, 0.89, 0.91, 1.05, 0.91],
  [1, 0.91, 0, 1.1, 0.88, 0.71],
  [1.42, 1.21, 0.89, 0, 0.92, 1.18],
  [1.34, 1.28, 0, 1.37, 1.04],
  [0.76, 0.92, 0, 1.07, 0.89],
  [1, 1.5, 1, 1.5, 0, 1.5, 1, 0.75],
  [1.32, 1.08, 1.32, 0, 1, 0.76, 0.88],
];
export function chirp({ slot, hz, beat }: CastRig) {
  const { sfxEnabled, sfxVolume } = getSoundOptions();
  const ac = sfxEnabled && sfxVolume ? audio() : null;
  if (!ac) return;
  const out = ac.createGain();
  out.gain.value = 0.146 * sfxVolume;
  out.connect(effectOutput(ac));
  const start = ac.currentTime;
  calls[slot].forEach((note, i) => {
    if (!note) return;
    const t = start + i * beat,
      end = t + 0.89 * beat;
    for (const [harmonic, level] of [
      [1, 1],
      [2.01, 0.35],
      [3.04, 0.099],
    ]) {
      const osc = ac.createOscillator(),
        volume = ac.createGain();
      const f = hz * harmonic * note;
      osc.frequency.setValueAtTime(f * 0.87, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.06, t + 0.035);
      osc.frequency.exponentialRampToValueAtTime(f * 0.69, end);
      volume.gain.setValueAtTime(0.0001, t);
      volume.gain.exponentialRampToValueAtTime(level, t + 0.028);
      volume.gain.exponentialRampToValueAtTime(level * 0.75, t + beat * 0.41);
      volume.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(volume).connect(out);
      osc.start(t);
      osc.stop(end + 0.015);
    }
  });
  return () => out.disconnect();
}

/** Short vocal phrases at punctuation and breaths. The very same envelopes drive
 * the mandible in a close-up and resume at the timeline cursor after a pause. */
export type Syllable = { at: number; length: number; pitch: number; level: number };
export function dialogue(rig: CastRig, line: string, seconds: number, tone: string): Syllable[] {
  const notes: Syllable[] = [];
  const pattern = calls[rig.slot];
  const accent = tone === 'whisper' ? 0.73 : tone === 'laugh' ? 1.13 : tone === 'strike' ? 1.21 : 1;
  const pace = rig.beat * (tone === 'laugh' ? 0.81 : tone === 'bow' ? 1.11 : 1);
  const words = line.trim().split(/\s+/);
  let at = 0.1,
    index = (line.charCodeAt(0) || 0) % pattern.length;
  for (let i = 0; i < words.length && at < seconds - 0.24; i++) {
    const word = words[i],
      stress = /[?!]/.test(word);
    const n = Math.min(4, Math.ceil(word.length / 4));
    for (let j = 0; j < n && at < seconds - 0.2; j++) {
      const ratio = pattern[index++ % pattern.length];
      const length = Math.min(seconds - at - 0.05, pace * (stress ? 1.07 : 0.83));
      if (ratio)
        notes.push({
          at,
          length,
          pitch: rig.hz * ratio * accent * (stress ? 1.13 : 1) * (1 - (0.08 * i) / words.length),
          level: (tone === 'whisper' ? 0.31 : 0.68) * (j === 0 ? 1 : 0.67),
        });
      at += pace * (stress ? 1.21 : 1);
    }
    if (/[.,?!…;:]/.test(word) || i % 4 === 3) at += 0.33 + Math.min(0.48, seconds * 0.05);
  }
  return notes;
}

export function mouth(notes: Syllable[], elapsed: number) {
  const syllable = notes.find((n) => n.at <= elapsed && n.at + n.length >= elapsed);
  return syllable
    ? Math.sin((Math.PI * (elapsed - syllable.at)) / syllable.length) ** 2 * Math.min(1, syllable.level * 1.8)
    : 0;
}

export function voiceTrack(notes: Syllable[], from: number, pan: number, rate = 1) {
  const { sfxVolume, sfxEnabled } = getSoundOptions();
  const ac = sfxVolume && sfxEnabled && notes.length ? audio() : null;
  if (!ac) return;
  const bus = ac.createGain();
  const stereo = ac.createStereoPanner?.();
  bus.gain.value = 0.215 * sfxVolume;
  if (stereo) {
    stereo.pan.value = pan * 0.36;
    bus.connect(stereo).connect(effectOutput(ac));
  } else bus.connect(effectOutput(ac));
  const sources: OscillatorNode[] = [];
  const start = ac.currentTime;
  // A shared oscillator per formant avoids dozens of simultaneous audio nodes.
  for (const [harmonic, gain] of [
    [1, 1],
    [2.003, 0.34],
    [3.05, 0.08],
  ]) {
    const voice = ac.createOscillator(),
      volume = ac.createGain();
    volume.gain.value = 0;
    voice.connect(volume).connect(bus);
    let last = start;
    for (const note of notes) {
      if (note.at < from - 0.02) continue;
      const t = Math.max(last, start + (note.at - from) / rate);
      const length = note.length / rate;
      const end = t + length;
      const f = harmonic * note.pitch;
      voice.frequency.setValueAtTime(f * 0.76, t);
      voice.frequency.exponentialRampToValueAtTime(f * 1.04, t + length * 0.34);
      voice.frequency.exponentialRampToValueAtTime(f * 0.63, end);
      volume.gain.setValueAtTime(0.0001, t);
      volume.gain.exponentialRampToValueAtTime(note.level * gain, t + length * 0.23);
      volume.gain.exponentialRampToValueAtTime(note.level * gain * 0.68, t + length * 0.56);
      volume.gain.exponentialRampToValueAtTime(0.0001, end);
      last = end;
    }
    voice.start(start);
    voice.stop(last + 0.02);
    sources.push(voice);
  }
  // A line can finish speaking several seconds before the next cut. Connect
  // cleanup now so the quiet tail doesn't retain a mixer per line.
  sources[0].onended = () => {
    bus.disconnect();
    stereo?.disconnect();
  };
  return () => {
    const now = ac.currentTime;
    bus.gain.setTargetAtTime(0, now, 0.006);
    sources.forEach((s) => s.stop(now + 0.035));
  };
}
