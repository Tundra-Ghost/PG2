import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cutEffects, effectOutput } from '../../effectsBus';
import { audio } from '../../sfx';
import { Conductor, type Direction, pitchAt } from './AdaptiveScore';
import { playSlate } from './SlateAudio';
import { ring, noiseHit } from './textures';

const mix = { bgmEnabled: true, bgmVolume: 0.35, sfxEnabled: true, sfxVolume: 0.8 };
const gainNode = () => ({
  gain: { value: 0, setTargetAtTime: vi.fn(), setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() },
  connect: vi.fn(),
  disconnect: vi.fn(),
});
const ctx = {
  currentTime: 0,
  state: 'running',
  createGain: vi.fn(gainNode),
  createBuffer: vi.fn(),
  createBiquadFilter: vi.fn(),
};
vi.mock('../../sfx', () => ({ audio: vi.fn(() => ctx) }));
vi.mock('../../sound', () => ({ getSoundOptions: () => mix }));
vi.mock('./textures', () => ({ ring: vi.fn(), noiseHit: vi.fn() }));

const tones = vi.mocked(ring);
let conductor: Conductor;
const el = { currentTime: 0, paused: false, readyState: 4, duration: 46 } as HTMLAudioElement;
const step = 15 / 84;
const wide = { speaker: -1, camera: 'wide', action: 'speak', line: 'One more?', seconds: 4 } as const;
function direction(captain: number): Direction {
  return {
    captain,
    scene: 'outtake-' + captain,
    district: 0,
    score: 'snow',
    boss: false,
    intensity: 0,
    shot: wide,
    beat: 0,
  };
}
function advance(slot: number) {
  el.currentTime = ctx.currentTime = slot * step;
  vi.advanceTimersByTime(48);
}
function play(cue: Direction, slots = 16) {
  const c = new Conductor();
  c.direct(cue, false);
  c.update(el, 0.35);
  const begin = tones.mock.calls.length;
  for (let i = 0; i < slots; i++) advance(i);
  c.update(null, 0);
  return tones.mock.calls.slice(begin).map(([, , ...args]) => args);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('document', { hidden: false });
  conductor = new Conductor();
  ctx.state = 'running';
  ctx.currentTime = el.currentTime = 0;
  mix.sfxEnabled = mix.bgmEnabled = true;
  mix.sfxVolume = 0.8;
});
afterEach(() => {
  conductor.update(null, 0);
  cutEffects();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('passes the slate count to the music box, whose fourth tooth sticks', () => {
  const taps: number[] = [];
  for (const n of [1, 2, 3, 4] as const) {
    const begin = tones.mock.calls.length;
    playSlate(n);
    const notes = tones.mock.calls.slice(begin);
    taps.push(notes[1][5]);
    expect(notes[1][5]).toBeCloseTo(pitchAt('snow', 0, [14, 16, 18, 21][n - 1]) * 1.004);
    expect(
      notes.every(
        ([, out, at, duration]) =>
          out === effectOutput(ctx as unknown as AudioContext) && at + duration < 0.8,
      ),
    ).toBe(true);
    expect(notes.length).toBe(n === 4 ? 6 : 4);
  }
  const chimes = play(direction(0)).filter(([, , , hz]) => taps.includes(hz));
  expect(chimes.map(([, , , hz]) => hz)).toEqual(taps);
  expect(chimes[3][0]).toBeCloseTo(8 * step + 0.002 + 0.094);
});

it('keeps the slate out of muted, hidden and interrupted playback and follows the effects level', () => {
  mix.sfxEnabled = false;
  playSlate(1);
  mix.sfxEnabled = true;
  mix.sfxVolume = 0;
  playSlate(2);
  mix.sfxVolume = 0.5;
  Object.assign(document, { hidden: true });
  playSlate(3);
  expect(audio).not.toHaveBeenCalled();
  Object.assign(document, { hidden: false });
  ctx.state = 'suspended';
  playSlate(4);
  expect(tones).not.toHaveBeenCalled();
  expect(noiseHit).not.toHaveBeenCalled();
  ctx.state = 'running';
  mix.bgmEnabled = false;
  playSlate(1);
  const gain = tones.mock.calls[0][4];
  const count = tones.mock.calls.length;
  mix.sfxVolume = 1;
  playSlate(1);
  expect(tones.mock.calls[count][4]).toBeCloseTo(2 * gain);
  expect(vi.getTimerCount()).toBe(0);
});

it('gives eight different answers, then leaves a rest under close speech and silence for whispers', () => {
  const phrases = new Set<string>();
  for (let i = 0; i < 8; i++) {
    const notes = play(direction(i));
    const answer = notes.filter(([t]) => t >= 9 * step);
    expect(answer.length).toBeGreaterThan(0);
    phrases.add(JSON.stringify(answer));
    expect(notes.every(([t, duration, gain, hz]) => t >= 0 && duration > 0 && gain > 0 && hz > 0)).toBe(true);
  }
  expect(phrases.size).toBe(8);
  const close = play({ ...direction(0), shot: { ...wide, camera: 'reverse' } });
  expect(close.length).toBeGreaterThan(0);
  expect(close.every(([t]) => t < 9 * step)).toBe(true);
  expect(play({ ...direction(0), shot: { ...wide, action: 'whisper' } })).toEqual([]);
  expect(noiseHit).not.toHaveBeenCalled();
});

it('leaves ordinary scenes, similar names and other recordings on the campaign score', () => {
  const cue = direction(0);
  const ordinary = play({ ...cue, scene: 'opening' });
  expect(ordinary).not.toEqual(play(cue));
  for (const scene of ['outtake-8', 'prefix-outtake-3', 'outtake-01', 'outtake-7-alt']) {
    expect(play({ ...cue, scene }), scene).toEqual(ordinary);
  }
  expect(play({ ...cue, score: 'dawn' })).toEqual(play({ ...cue, scene: 'victory', score: 'dawn' }));
  expect(noiseHit).toHaveBeenCalled();
});

it('answers physical comedy once and ducks the whole live layer on a whisper', () => {
  const cue: Direction = { ...direction(0), shot: { ...wide, action: 'laugh' } };
  conductor.direct(cue, false);
  conductor.update(el, 0.35);
  // Between the pins of the music box, hear only the actor's double take.
  advance(1);
  const attacks = () => new Set(tones.mock.calls.map(([, , at]) => at)).size;
  expect(attacks()).toBe(2);
  conductor.direct(cue, false);
  advance(2);
  expect(attacks()).toBe(2);
  conductor.direct({ ...cue, beat: 1, shot: { ...wide, action: 'recoil' } }, false);
  advance(4);
  expect(attacks()).toBe(4);
  expect(noiseHit).not.toHaveBeenCalled();
  conductor.direct({ ...cue, beat: 2, shot: { ...wide, action: 'whisper' } }, false);
  conductor.update(el, 0.35);
  const music = ctx.createGain.mock.results[0].value;
  expect(music.gain.setTargetAtTime).toHaveBeenLastCalledWith(0, ctx.currentTime, expect.any(Number));
  advance(6);
  expect(attacks()).toBe(4);
});

it('cuts the gag on a shared transport at scene change, pause, mute and teardown', () => {
  mix.sfxEnabled = false;
  const cue = direction(2);
  conductor.direct(cue, false);
  conductor.update(el, 0.35);
  advance(0);
  const music = ctx.createGain.mock.results[0].value;
  const count = tones.mock.calls.length;
  expect(count).toBeGreaterThan(0);
  advance(0);
  Object.assign(document, { hidden: true });
  advance(3);
  expect(tones.mock.calls).toHaveLength(count);
  Object.assign(document, { hidden: false });
  conductor.direct({ ...cue, scene: 'regular' }, false);
  conductor.update(el, 0.35);
  expect(music.disconnect).toHaveBeenCalledOnce();
  conductor.direct(cue, true);
  conductor.update(el, 0.35);
  expect(vi.getTimerCount()).toBe(0);
  conductor.direct(cue, false);
  conductor.update(el, 0.35);
  advance(6);
  expect(tones.mock.calls.length).toBeGreaterThan(count);
  conductor.update(el, 0);
  expect(vi.getTimerCount()).toBe(0);
  conductor.update(el, 0.35);
  conductor.update(null, 0);
  expect(vi.getTimerCount()).toBe(0);
});
