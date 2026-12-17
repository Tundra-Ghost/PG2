import { afterEach, expect, it, vi } from 'vitest';
import { captains, charts, Conductor, intensityStage, pitchAt, punctuation, rivals, ticks } from './AdaptiveScore';
import { districts, heroes } from './lore';
import type { Shot } from './Screenplay';
import { noiseHit, ring } from './textures';

vi.mock('./textures', () => ({ ring: vi.fn(), noiseHit: vi.fn() }));
const disconnect = vi.fn();
const context = {
  createGain: () => ({ gain: { value: 0, setTargetAtTime: vi.fn() }, connect: vi.fn(), disconnect }),
  createBiquadFilter: vi.fn(),
  createBuffer: vi.fn(),
  currentTime: 0,
  state: 'running',
};
vi.mock('../../sfx', () => ({ audio: () => context }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('covers every chart once per sixteenth, including the middle eight, waltzes, jumps and loop point', () => {
  for (const name of Object.keys(charts) as (keyof typeof charts)[]) {
    const [tempo, , beats] = charts[name];
    const step = 15 / tempo;
    const bars = name === 'mayhem' ? 12 : ['snow', 'dawn', 'siege'].includes(name) ? 16 : 32;
    const count = 4 * beats * bars;
    const duration = count * step;
    let next = 0;
    const hits: number[] = [];
    for (let i = 0, t = 0; t < duration; i++, t += [0.038, 0.051, 0.094, 0.04][i % 4]) {
      const [start, end] = ticks(t, next, step, duration);
      for (let j = start; j < end; j++) hits.push(j);
      next = end;
    }
    expect(hits, name).toEqual(Array.from({ length: count }, (_, i) => i));
    expect(ticks(0, next, step, duration)[0]).toBe(0);
    expect(ticks(step * 40, 1, step, duration)[0]).toBe(40);
    expect(pitchAt(name, 0, 7)).toBeCloseTo(pitchAt(name, 0, 0) * 2);
    expect(pitchAt(name, 16, 0)).toBeCloseTo(pitchAt(name, 4, 0));
  }
});

it('scores every captain, rival and cinematic insert with finite phrases', () => {
  expect(captains.length).toBe(heroes.length);
  expect(rivals.length).toBe(districts.length);
  const phrases = [...captains, ...rivals];
  expect(new Set(phrases.map((p) => JSON.stringify(p))).size).toBe(phrases.length);
  for (const [, notes, beats] of phrases) {
    expect(notes.length).toBe(beats.length);
    expect(beats.every((t) => t >= 0 && t < 12)).toBe(true);
  }
  const shot: Shot = { camera: 'close', speaker: -1, line: '', seconds: 3, action: 'whisper' };
  expect(punctuation(shot, 0, 3).contour).toEqual([]);
  expect(punctuation({ ...shot, prop: 'glass', camera: 'prop' }, 0, 4).tone).toBe('celeste');
  expect(punctuation({ ...shot, speaker: 17, action: 'strike' }, 1, 2).strong).toBe(true);
});

it('adds each layer at the meter threshold and stops all scheduling on pause', () => {
  expect([0, 24, 25, 49, 50, 74, 75, 99, 100].map(intensityStage)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4]);
  vi.useFakeTimers();
  vi.stubGlobal('document', { hidden: false });
  const traffic: number[] = [];
  for (let stage = 0; stage <= 4; stage++) {
    const transport = { currentTime: 0, duration: 60, paused: false, readyState: 4 };
    const c = new Conductor();
    const cue = { score: 'park' as const, district: 0, boss: false, captain: 2, intensity: stage };
    c.direct(cue, false);
    c.update(transport as HTMLAudioElement, 0.55);
    const calls = () => vi.mocked(ring).mock.calls.length + vi.mocked(noiseHit).mock.calls.length;
    const initial = calls();
    for (let frame = 0; frame < 40; frame++) {
      transport.currentTime = context.currentTime = frame * 0.048;
      vi.advanceTimersByTime(48);
    }
    traffic.push(calls() - initial);
    c.direct(cue, true);
    c.update(null, 0);
    expect(vi.getTimerCount()).toBe(0);
  }
  expect(disconnect).toHaveBeenCalledTimes(10);
  expect(traffic.every((hits, i) => hits > (traffic[i - 1] ?? 0))).toBe(true);
});
