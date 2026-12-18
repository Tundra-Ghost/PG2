import { beforeEach, afterEach, it, expect, vi } from 'vitest';
import { stitch, tide } from './Tide';
import { stitches } from './TideCues';
import { pulse } from './TideScore';

const mix = { bgmEnabled: true, bgmVolume: 0.35, sfxEnabled: true, sfxVolume: 0.8 };
const page = Object.assign(new EventTarget(), { hidden: false });
const input = { hasBeenActive: true };
const calls = vi.fn();
vi.mock('../../../sfx', () => ({ audio: () => calls() }));
vi.mock('../../../sound', () => ({ getSoundOptions: () => mix }));
vi.mock('../../../effectsBus', () => ({ effectsHidden: () => page.hidden, effectOutput: () => ({}) }));

// Keep both the real score and the instrument graph. This clock records
// scheduling, leaving rendering and loudness to OfflineAudioContext.
const voices: { start: number; end: number }[] = [];
const gainLevels: { value: number }[] = [];
const param = () => ({
  value: 0,
  setValueAtTime() {},
  linearRampToValueAtTime() {},
  exponentialRampToValueAtTime() {},
  setTargetAtTime() {},
  cancelScheduledValues() {},
});
function node() {
  return { connect: (destination: unknown) => destination, disconnect() {} };
}
function source() {
  const voice = { start: 0, end: 0 };
  return {
    ...node(),
    frequency: param(),
    setPeriodicWave() {},
    start(when: number) {
      voice.start = when;
      voices.push(voice);
    },
    stop(when: number) {
      voice.end = when;
    },
  };
}
const ctx = {
  state: 'running',
  currentTime: 20,
  sampleRate: 44100,
  destination: {},
  createGain() {
    const gain = param();
    gainLevels.push(gain);
    return { ...node(), gain };
  },
  createOscillator: source,
  createBufferSource: source,
  createPeriodicWave() {
    return {};
  },
  createBiquadFilter: () => ({ ...node(), frequency: param(), Q: param() }),
  createBuffer: () => ({ getChannelData: () => new Float32Array(16) }),
};
let score: ReturnType<typeof tide>;
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', page);
  vi.stubGlobal('navigator', { userActivation: input });
  page.hidden = false;
  input.hasBeenActive = true;
  mix.bgmEnabled = true;
  mix.sfxEnabled = true;
  ctx.currentTime = 20;
  ctx.state = 'running';
  calls.mockClear().mockReturnValue(ctx);
  gainLevels.length = voices.length = 0;
  score = tide();
});
afterEach(() => {
  score.dispose();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('distinguishes every short effect and bounds all scheduled tails', () => {
  const fingerprints = new Set();
  for (const cue of stitches) {
    const start = voices.length;
    stitch(cue, -3);
    const hits = voices.slice(start);
    expect(hits.length).toBeGreaterThan(0);
    for (const hit of hits) {
      expect(hit.start).toBeGreaterThanOrEqual(ctx.currentTime);
      expect(hit.end).toBeGreaterThan(hit.start);
      expect(hit.end - ctx.currentTime).toBeLessThan(1.5);
    }
    fingerprints.add(
      JSON.stringify(hits.map((hit) => [hit.start - ctx.currentTime, hit.end - ctx.currentTime])),
    );
    ctx.currentTime += 2;
  }
  expect(fingerprints.size).toBe(stitches.length);
});

it('starts one impact for a simultaneous split, then accepts another on a later frame', () => {
  stitch('split');
  const n = voices.length;
  for (let i = 0; i < 100; i++) stitch('split', i);
  expect(voices).toHaveLength(n);
  ctx.currentTime += 0.09;
  stitch('split');
  expect(voices).toHaveLength(n * 2);
});

it('waits for a gesture and keeps both faders independent', () => {
  input.hasBeenActive = false;
  score.conduct('workshop');
  stitch('dial');
  expect(calls).not.toHaveBeenCalled();
  input.hasBeenActive = true;
  mix.sfxEnabled = false;
  window.dispatchEvent(new Event('pointerup'));
  expect(gainLevels[0].value).toBe(mix.bgmVolume);
  const n = voices.length;
  expect(n).toBeGreaterThan(0);
  stitch('dial');
  expect(voices).toHaveLength(n);
  mix.bgmEnabled = false;
  mix.sfxEnabled = true;
  vi.advanceTimersByTime(100);
  expect(voices.every((v) => v.end < ctx.currentTime + 0.02)).toBe(true);
  const first = gainLevels.length;
  stitch('dial');
  expect(gainLevels[first].value).toBeCloseTo(0.9 * mix.sfxVolume);
  expect(voices.length).toBeGreaterThan(n);
});

it('does not repeatedly resume a locked audio context or replay a stalled phrase', () => {
  ctx.state = 'suspended';
  score.conduct('chase');
  vi.advanceTimersByTime(12000);
  expect(calls).toHaveBeenCalledTimes(1);
  expect(voices).toHaveLength(0);
  ctx.state = 'running';
  window.dispatchEvent(new Event('keydown'));
  const n = voices.length;
  expect(n).toBeGreaterThan(0);
  ctx.currentTime += 81;
  vi.advanceTimersByTime(100);
  const fresh = voices.slice(n);
  expect(fresh.length).toBeGreaterThan(0);
  expect(fresh.length).toBeLessThan(20);
  expect(fresh.every((v) => v.start >= ctx.currentTime)).toBe(true);
});

it('cuts the music, crossfade and pending effects on hide and leaves no timers after disposal', () => {
  score.conduct('ferry');
  score.conduct('dawn');
  stitch('home');
  page.hidden = true;
  page.dispatchEvent(new Event('visibilitychange'));
  expect(voices.every((v) => v.end <= ctx.currentTime)).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
  const n = voices.length;
  stitch('roll');
  expect(voices).toHaveLength(n);
  page.hidden = false;
  page.dispatchEvent(new Event('visibilitychange'));
  expect(voices.length).toBeGreaterThan(n);
  const removed = vi.spyOn(window, 'removeEventListener');
  score.dispose();
  expect(removed.mock.calls.map(([event]) => event)).toEqual(
    expect.arrayContaining(['pointerdown', 'pointerup', 'keydown', 'pagehide', 'pageshow']),
  );
  removed.mockRestore();
  const count = voices.length;
  window.dispatchEvent(new Event('pointerdown'));
  score.conduct('ferry');
  expect(voices).toHaveLength(count);
  expect(vi.getTimerCount()).toBe(0);
});

it('accelerates only the chase and caps the pulse at 144 bpm', () => {
  expect(pulse('chase', 0)).toBeGreaterThan(pulse('chase', 24));
  expect(pulse('chase', 288)).toBeCloseTo(60 / 144);
  for (const scene of ['workshop', 'ferry', 'dawn'] as const) expect(pulse(scene, 288)).toBe(pulse(scene, 0));
});
