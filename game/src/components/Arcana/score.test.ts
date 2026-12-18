import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cutEffects, effectOutput } from '../../effectsBus';
import { audio } from '../../sfx';
import { arcanaScore, type ArcanaCue } from './score';

const mix = { bgmEnabled: true, bgmVolume: 0.35, sfxEnabled: true, sfxVolume: 0.8 };
const param = () => ({
  value: 0,
  setValueAtTime(n: number) {
    this.value = n;
  },
  setTargetAtTime(n: number) {
    this.value = n;
  },
  linearRampToValueAtTime() {},
  exponentialRampToValueAtTime() {},
});
class Node {
  sink?: Node;
  connect(next: Node) {
    this.sink = next;
    return next;
  }
  disconnect() {
    this.sink = undefined;
  }
}
class Voice extends Node {
  frequency = param();
  detune = param();
  at = -1;
  end = -1;
  start(at: number) {
    this.at = at;
  }
  stop(end: number) {
    this.end = end;
  }
}
const notes: Voice[] = [];
const ctx = {
  currentTime: 0,
  state: 'running',
  destination: new Node(),
  createGain: () => Object.assign(new Node(), { gain: param() }),
  createOscillator() {
    const voice = new Voice();
    notes.push(voice);
    return voice;
  },
};
vi.mock('../../sound', () => ({ getSoundOptions: () => mix }));
vi.mock('../../sfx', () => ({ audio: vi.fn(() => ctx) }));

let score: ReturnType<typeof arcanaScore>;
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('window', Object.assign(new EventTarget(), { AudioContext: class {} }));
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }));
  mix.bgmEnabled = mix.sfxEnabled = true;
  mix.bgmVolume = 0.35;
  mix.sfxVolume = 0.8;
  ctx.currentTime = 0;
  ctx.state = 'running';
  notes.length = 0;
  score = arcanaScore();
});
afterEach(() => {
  score.stop();
  cutEffects();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function advance(seconds: number) {
  ctx.currentTime += seconds;
  vi.advanceTimersByTime(Math.round(seconds * 1000));
}
function master(voice: Voice) {
  // envelope -> stereo input -> channel level
  return voice.sink!.sink!.sink! as Node & { gain: ReturnType<typeof param> };
}
function pitches(voices: Voice[]) {
  return voices.map((v) => Math.round(69 + 12 * Math.log2(v.frequency.value / 440)));
}
function reedLine() {
  return pitches(notes.filter((v) => v.detune.value < 0 && v.frequency.value < 800));
}

it('deals the eight signatures in order, then slips in the ninth', () => {
  score.stage(1);
  advance(1.29);
  advance(1.29);
  const melody = reedLine();
  // The eight lead attacks are voiced on reed. The ninth is struck metal.
  expect(melody).toEqual([72, 67, 75, 74, 68, 65, 70, 71]);
  expect(pitches(notes.filter((v) => v.at > (7.8 * 60) / 139))).toContain(73);
  const keys = [];
  for (let index = 0; index < 9; index++) {
    const start = notes.length;
    score.cue('mark', index);
    keys.push(pitches(notes.slice(start))[1]);
    advance(0.09);
  }
  expect(keys).toEqual([...melody, 73]);
});

it('opens the confrontation in reverse and steals the ninth beat on the return', () => {
  const beat = 60 / 176;
  score.stage(3);
  advance(3 * beat);
  advance(3 * beat);
  expect(reedLine()).toEqual([73, 71, 70, 65, 68, 74, 75, 67, 72]);
  for (let bar = 3; bar <= 14; bar++) advance(3 * beat);
  // In the fifth hand the counterfeit sounds just before the last pulse,
  // with the octave arriving on time to cover it.
  const ninth = notes[0].at + (4 * 9 + 8) * beat;
  expect(pitches(notes.filter((v) => v.at > ninth - beat / 2 && v.at < ninth))).toContain(73);
  expect(pitches(notes.filter((v) => v.at >= ninth && v.at < ninth + beat / 2))).toContain(85);
});

it('gives every card a different sound on reveal, including the counterfeit', () => {
  const signatures = new Set<string>();
  for (let i = 0; i < 9; i++) {
    const start = notes.length;
    score.cue('reveal', i);
    const voices = notes.slice(start);
    expect(voices.length).toBeGreaterThan(0);
    expect(voices.every((v) => v.frequency.value > 0 && v.at >= ctx.currentTime && v.end > v.at)).toBe(true);
    signatures.add(pitches(voices).join());
    advance(0.25);
  }
  expect(signatures.size).toBe(9);
});

it('changes tempo and orchestration on each stage, ignoring repeated renders', () => {
  const identities = new Set<string>();
  for (let scene = 0; scene <= 4; scene++) {
    const from = notes.length;
    score.stage(scene);
    expect(notes.slice(0, from).every((v) => v.end <= ctx.currentTime + 0.025)).toBe(true);
    const voices = notes.slice(from);
    expect(voices.length).toBeGreaterThan(0);
    const count = notes.length;
    score.stage(scene);
    expect(notes.length).toBe(count);
    identities.add(voices.map((v) => [v.frequency.value, v.end - v.at]).join());
  }
  expect(identities.size).toBe(5);
  expect(vi.getTimerCount()).toBe(1);
  const before = notes.length;
  advance(9);
  expect(notes.slice(before).every((v) => v.at >= 9 && v.end > v.at)).toBe(true);
  expect(notes.length - before).toBeGreaterThan(0);
  expect(Math.max(...notes.slice(before).map((v) => v.at))).toBeLessThan(9 + 180 / 112);
});

it('keeps music independent from table sounds and follows both volume controls', () => {
  score.stage(3);
  const music = master(notes[0]);
  const first = notes.length;
  score.cue('take');
  const fx = master(notes[first]);
  expect(music.sink).toBe(ctx.destination);
  expect(fx.sink).toBe(effectOutput(ctx as unknown as AudioContext));
  const initial = music.gain.value;
  mix.sfxVolume = 0.31;
  mix.bgmVolume *= 0.5;
  advance(0.08);
  expect(fx.gain.value).toBe(0.31);
  expect(music.gain.value).toBeCloseTo(initial / 2);
  mix.sfxEnabled = false;
  advance(0.08);
  expect(fx.gain.value).toBe(0);
  expect(music.gain.value).toBeGreaterThan(0);
  expect(notes.slice(first).every((v) => v.end < ctx.currentTime + 0.03)).toBe(true);
  mix.sfxEnabled = true;
  mix.bgmVolume = 0;
  score.cue('deal');
  expect(music.gain.value).toBe(0);
  const count = notes.length;
  advance(4);
  expect(notes.length).toBe(count);
});

it('plays each cue without music, bounds repeated taps and follows a replaced bus', () => {
  mix.bgmEnabled = false;
  score.stage(0);
  expect(audio).not.toHaveBeenCalled();
  const cues: ArcanaCue[] = [
    'enter',
    'reveal',
    'foil',
    'fan',
    'mark',
    'unpick',
    'deal',
    'slide',
    'take',
    'lose',
    'tie',
    'hint',
    'cheat',
    'win',
    'fall',
    'crown',
    'close',
  ];
  for (const cue of cues) {
    const prior = notes.length;
    score.cue(cue);
    expect(notes.length, cue).toBeGreaterThan(prior);
    const count = notes.length;
    score.cue(cue);
    expect(notes.length).toBe(count);
    advance(0.1);
  }
  const old = master(notes[0]);
  cutEffects();
  const first = notes.length;
  score.cue('reveal', 8);
  expect(old.gain.value).toBe(0);
  expect(master(notes[first]).sink).not.toBe(old.sink);
});

it('ducks only audible verdicts and hands the room back to the new stage', () => {
  score.stage(3);
  const normal = master(notes[0]).gain.value;
  mix.sfxEnabled = false;
  score.cue('win');
  expect(master(notes[0]).gain.value).toBe(normal);
  mix.sfxEnabled = true;
  const start = notes.length;
  score.cue('crown');
  const end = notes.length;
  score.stage(4);
  expect(notes.slice(start, end).some((v) => v.at > 0.9 && v.end > 1)).toBe(true);
  const coda = master(notes[end]);
  expect(coda.gain.value).toBeLessThan(normal);
  advance(1.55);
  expect(coda.gain.value).toBe(normal);
});

it('discards future attacks on hide and never resumes after leaving the room', () => {
  score.stage(2);
  score.cue('crown');
  expect(notes.some((v) => v.at > 0.9)).toBe(true);
  Object.assign(document, { hidden: true });
  document.dispatchEvent(new Event('visibilitychange'));
  expect(notes.every((v) => v.end < 0.03)).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
  const prior = notes.length;
  score.cue('foil', 4);
  score.stage(3);
  advance(6);
  expect(notes.length).toBe(prior);
  Object.assign(document, { hidden: false });
  document.dispatchEvent(new Event('visibilitychange'));
  window.dispatchEvent(new Event('pageshow'));
  expect(vi.getTimerCount()).toBe(1);
  expect(notes.length).toBeGreaterThan(prior);
  const count = notes.length;
  window.dispatchEvent(new Event('pagehide'));
  score.cue('cheat');
  score.stop();
  score.stop();
  window.dispatchEvent(new Event('pageshow'));
  score.stage(4);
  advance(1);
  expect(notes.length).toBe(count);
  expect(vi.getTimerCount()).toBe(0);
});

it('can open silent, unlock without replaying muted actions and shed interrupted voices', () => {
  mix.bgmVolume = mix.sfxVolume = 0;
  score.stage(0);
  score.cue('win');
  advance(1);
  expect(audio).not.toHaveBeenCalled();
  mix.sfxVolume = 1;
  advance(1);
  expect(notes).toHaveLength(0);
  mix.bgmVolume = 0.35;
  advance(0.09);
  expect(notes.length).toBeGreaterThan(0);
  ctx.state = 'suspended';
  advance(0.09);
  expect(notes.every((v) => v.end < ctx.currentTime + 0.03)).toBe(true);
  const count = notes.length;
  score.cue('reveal');
  expect(notes.length).toBe(count);
  ctx.state = 'running';
  advance(0.09);
  expect(notes.length).toBeGreaterThan(count);
});

it('stays idle if the shared audio context is unavailable', () => {
  vi.mocked(audio).mockReturnValueOnce(null);
  score.stage(1);
  advance(0.5);
  expect(vi.getTimerCount()).toBe(0);
  expect(audio).toHaveBeenCalledOnce();
  expect(notes).toHaveLength(0);
});
