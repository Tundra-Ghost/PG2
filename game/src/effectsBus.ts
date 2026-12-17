/**
 * One cancellable output for one-shots on the shared Web Audio context.
 * Forget the old bus after a cut so unmuting can never reveal a scheduled tail.
 * The adaptive score has its own mixer and stays independent of the SFX switch.
 */
let bus: GainNode | undefined;
let owner: AudioContext | undefined;

export function effectOutput(context: AudioContext) {
  // Never attach a new output for a cue delivered after the tab was hidden.
  if (effectsHidden()) return context.createGain();
  if (!bus || owner !== context) {
    owner = context;
    bus = context.createGain();
    bus.connect(context.destination);
  }
  return bus;
}

export function effectsHidden() {
  return typeof document !== 'undefined' && (document.hidden || document.visibilityState === 'hidden');
}

export function cutEffects() {
  if (!bus) return;
  if (owner?.state === 'running') {
    const t = owner.currentTime;
    bus.gain.setValueAtTime(bus.gain.value, t);
    bus.gain.linearRampToValueAtTime(0, t + 0.004);
  } else {
    bus.disconnect?.();
  }
  owner = undefined;
  bus = undefined;
}
