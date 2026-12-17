import { getSoundOptions } from '../../sound';
import { audio } from '../../sfx';
import { effectOutput, effectsHidden } from '../../effectsBus';

// Muted crystal set. Feed the shared effects bus so a backgrounded phone
// cuts even a tone scheduled for a later beat.
let lastDetent = -Infinity;
export function radioTone(kind: 'station' | 'detent' | 'confirm' | 'open' | 'relay' | 'miss', index = 0) {
  const { sfxEnabled, sfxVolume } = getSoundOptions();
  if (!sfxEnabled || !sfxVolume || effectsHidden()) return;
  if (kind === 'detent') {
    const now = performance.now();
    if (now - lastDetent < 48) return;
    lastDetent = now;
  }
  const ctx = audio();
  if (!ctx) return;
  const root = [220, 264, 297, 330, 396, 440, 495][Math.abs(index) % 7];
  const notes = {
    station: [root, root * 1.25, root * (index % 2 ? 1.5 : 0.75)],
    detent: [1320],
    confirm: [root, root * 1.5, root * 2],
    open: [220, 330, 277],
    relay: [root * 2, root * 3],
    miss: [146, 115],
  }[kind];
  const bus = ctx.createGain();
  const t = ctx.currentTime;
  bus.gain.value = sfxVolume * (kind === 'station' ? 0.43 : 1);
  bus.connect(effectOutput(ctx));
  notes.forEach((hz, i) => {
    const at = t + 0.092 * i,
      duration = kind === 'detent' ? 0.045 : 0.19;
    const voice = ctx.createOscillator(),
      gate = ctx.createGain();
    voice.type = kind === 'detent' || kind === 'station' ? 'sine' : 'triangle';
    voice.frequency.setValueAtTime(hz, at);
    voice.frequency.exponentialRampToValueAtTime(hz * (kind === 'detent' ? 0.31 : 0.985), at + duration);
    gate.gain.setValueAtTime(0.0001, at);
    gate.gain.exponentialRampToValueAtTime(0.087, at + 0.006);
    gate.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    voice.connect(gate).connect(bus);
    voice.start(at);
    voice.stop(at + duration + 0.01);
    voice.onended = () => {
      voice.disconnect();
      gate.disconnect();
      if (i === notes.length - 1) bus.disconnect();
    };
  });
  return () => bus.disconnect();
}
