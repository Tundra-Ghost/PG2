import { afterEach, expect, it, vi } from 'vitest';
import { foley, momentSound } from './MomentAudio';
import { screenplay } from './Screenplay';
import { ring, noiseHit } from './textures';

const options = { sfxVolume: 0.53, sfxEnabled: true };
const disconnect = vi.fn();
const volume = { value: 0, setTargetAtTime: vi.fn() };
const ctx = { currentTime: 13, createGain: () => ({ gain: volume, connect: vi.fn(), disconnect }) };
vi.mock('../../sfx', () => ({ audio: () => ctx }));
vi.mock('../../effectsBus', () => ({ effectsHidden: () => false, effectOutput: () => ({}) }));
vi.mock('../../sound', () => ({ getSoundOptions: () => options }));
vi.mock('./textures', () => ({
  ring: vi.fn(() => ({ stop: vi.fn(), onended: vi.fn() })),
  noiseHit: vi.fn(() => ({ stop: vi.fn(), onended: vi.fn() })),
}));

afterEach(() => {
  options.sfxEnabled = true;
  options.sfxVolume = 0.53;
  vi.clearAllMocks();
});
it('cues every miniature within the shot at a safe level', () => {
  const scenes = Object.values(screenplay).flatMap((x) => x.beats);
  for (const [id, lines] of Object.entries(foley)) {
    expect(
      scenes.some((shot) => shot.moment === id),
      id,
    ).toBe(true);
    expect(lines.length).toBeGreaterThan(0);
    for (const [when, , freq, end, duration, gain] of lines) {
      expect(when >= 0 && when < 1).toBe(true);
      expect(freq > 0 && end > 0 && duration > 0 && gain > 0 && gain < 0.4).toBe(true);
    }
  }
});
it('can skip or pause the whole cue, including future impacts, and releases the bus once', () => {
  const stop = momentSound('contract', 6, 0, 1);
  const nodes = [...vi.mocked(ring).mock.results, ...vi.mocked(noiseHit).mock.results].map((s) => s.value);
  expect(nodes).toHaveLength(foley.contract.length);
  expect(volume.value).toBe(0.53);
  stop?.();
  for (const node of nodes) {
    expect(node.stop).toHaveBeenCalledWith(ctx.currentTime + 0.026);
    node.onended();
  }
  expect(disconnect).toHaveBeenCalledTimes(1);
});
it('resumes at the chosen speed without replaying the impact', () => {
  const start = 4,
    rate = 1.5,
    seconds = 7;
  momentSound('capture', seconds, start, rate);
  const at = [...vi.mocked(ring).mock.calls, ...vi.mocked(noiseHit).mock.calls].map((line) => line[2]).sort();
  const remaining = foley.capture.filter(([u]) => u * seconds >= start);
  expect(at).toEqual(remaining.map(([u]) => ctx.currentTime + (u * seconds - start) / rate).sort());
});
it('leaves no strike on a normal dialogue beat or a muted scene', () => {
  momentSound(undefined, 5, 0, 1);
  options.sfxVolume = 0;
  momentSound('sweep', 5, 0, 1);
  options.sfxVolume = 0.5;
  options.sfxEnabled = false;
  momentSound('capture', 6, 0, 1);
  expect(noiseHit).not.toHaveBeenCalled();
  expect(ring).not.toHaveBeenCalled();
});
