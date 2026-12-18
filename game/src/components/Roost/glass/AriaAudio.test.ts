import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cutEffects, effectOutput } from '../../../effectsBus';
import { audio } from '../../../sfx';
import { playAria, playPane } from './AriaAudio';

const mix = { sfxEnabled: true, sfxVolume: 0.8, bgmEnabled: false, bgmVolume: 0 };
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
const link = {
  connect(to: unknown) {
    return to;
  },
  disconnect: vi.fn(),
};
class Voice {
  frequency = param();
  detune = param();
  at = -1;
  end = Infinity;
  pipe = false;
  connect = link.connect;
  disconnect = link.disconnect;
  setPeriodicWave() {
    this.pipe = true;
  }
  start(at: number) {
    this.at = at;
  }
  stop(at: number) {
    this.end = Math.min(this.end, at);
  }
}
const voices: Voice[] = [];
const ctx = Object.assign(new EventTarget(), {
  state: 'running',
  createGain: () => ({ ...link, gain: param(), connect: vi.fn(link.connect) }),
  createPeriodicWave: () => ({}),
  createOscillator() {
    const voice = new Voice();
    voices.push(voice);
    return voice;
  },
});
let clockRate = 1;
Object.defineProperty(ctx, 'currentTime', { get: () => (clockRate * Date.now()) / 1000 });
vi.mock('../../../sfx', () => ({ audio: vi.fn(() => ctx) }));
vi.mock('../../../sound', () => ({ getSoundOptions: () => mix }));

let close: () => void;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }));
  mix.sfxEnabled = true;
  mix.sfxVolume = 0.8;
  clockRate = 1;
  ctx.state = 'running';
  voices.length = 0;
  close = () => {};
});
afterEach(() => {
  close();
  cutEffects();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const advance = (ms: number) => vi.advanceTimersByTime(ms);
const keys = [69, 72, 77, 76, 73, 74];
const midi = (v: Voice) => Math.round(69 + 12 * Math.log2(v.frequency.value / 440));

it('teaches six individual pitches with no timer left between restorations', () => {
  for (const [index, pitch] of keys.entries()) {
    const start = voices.length;
    close = playPane(index);
    const chord = voices.slice(start);
    expect(midi(chord[0])).toBe(pitch);
    expect(chord.some((v) => v.pipe && midi(v) === pitch - 12)).toBe(true);
    expect(chord.every((v) => v.at >= Date.now() / 1000 && v.end <= Date.now() / 1000 + 1.48)).toBe(true);
    advance(1480);
    expect(vi.getTimerCount()).toBe(0);
  }
  const count = voices.length;
  playPane(6)();
  playPane(-1)();
  expect(voices.length).toBe(count);
});

it('lights every sounding pane on cue and brings all six home over D major before twelve seconds', () => {
  const shown: number[][] = [];
  close = playAria((index) => shown.push([Date.now(), index]));
  advance(12000);
  const melody = voices.filter((v) => !v.pipe && v.frequency.value < 800);
  expect(shown).toHaveLength(32);
  expect(shown).toEqual(melody.map((v) => [Math.round(v.at * 1000), keys.indexOf(midi(v))]));
  expect(shown.slice(0, 6).map(([, i]) => i)).toEqual([0, 1, 2, 3, 4, 5]);
  expect(shown.slice(-6)).toEqual(keys.map((_, i) => [9080 + 250 * i, i]));
  expect(voices.filter((v) => v.pipe && v.at >= 10.33).map(midi)).toEqual(
    expect.arrayContaining([38, 57, 62, 66]),
  );
  expect(voices.every((v) => v.frequency.value > 0 && v.end > v.at && v.end <= 12)).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});

it.each([0.95, 0.75])('keeps the lights and glass together when the audio clock runs at %s speed', (rate) => {
  clockRate = rate;
  const shown: number[] = [];
  close = playAria(() => shown.push(Date.now()));
  advance(12000);
  const notes = voices.filter((v) => !v.pipe && v.frequency.value < 800);
  expect(notes).toHaveLength(32);
  for (const [i, note] of notes.entries()) {
    expect(Math.abs((note.at * 1000) / clockRate - shown[i])).toBeLessThan(19);
  }
});

it('keeps the full visual sequence on a silent device and never backfills muted notes', () => {
  mix.sfxEnabled = false;
  const note = vi.fn();
  close = playAria(note);
  advance(4500);
  mix.sfxEnabled = true;
  advance(7500);
  expect(audio).not.toHaveBeenCalled();
  expect(note).toHaveBeenCalledTimes(32);
  expect(vi.getTimerCount()).toBe(0);
  vi.mocked(audio).mockReturnValueOnce(null);
  close = playAria(note);
  advance(12000);
  expect(note).toHaveBeenCalledTimes(64);
  expect(voices.length).toBe(0);
});

it.each(['mute', 'bus', 'hide', 'interruption'])(
  'retires the live graph on %s without stopping the lights',
  (reason) => {
    const note = vi.fn();
    close = playAria(note);
    advance(3030);
    const count = voices.length;
    expect(count).toBeGreaterThan(0);
    switch (reason) {
      case 'mute':
        mix.sfxVolume = 0;
        break;
      case 'bus':
        cutEffects();
        break;
      case 'hide':
        window.dispatchEvent(new Event('pagehide'));
        break;
      case 'interruption':
        ctx.state = 'suspended';
        ctx.dispatchEvent(new Event('statechange'));
        break;
    }
    advance(100);
    expect(voices.every((v) => v.end <= 3.13)).toBe(true);
    ctx.state = 'running';
    mix.sfxVolume = 0.8;
    advance(9000);
    expect(voices.length).toBe(count);
    expect(note).toHaveBeenCalledTimes(32);
    expect(vi.getTimerCount()).toBe(0);
  },
);

it('follows the shared effects slider and stops on skip without disconnecting the parent bus', () => {
  const bus = effectOutput(ctx as unknown as AudioContext);
  const create = vi.spyOn(ctx, 'createGain');
  const note = vi.fn();
  close = playAria(note);
  const master = create.mock.results[0].value;
  expect(master.connect).toHaveBeenCalledWith(bus);
  expect(master.gain.value).toBe(0.8);
  mix.sfxVolume = 0.26;
  advance(620);
  expect(master.gain.value).toBe(0.26);
  close();
  close();
  expect(master.gain.value).toBe(0);
  expect(effectOutput(ctx as unknown as AudioContext)).toBe(bus);
  expect(voices.every((v) => v.end <= 0.64)).toBe(true);
  advance(12000);
  expect(note).toHaveBeenCalledTimes(2);
  expect(vi.getTimerCount()).toBe(0);
  create.mockRestore();
});

it('isolates a replay from late cleanup of the previous scene', () => {
  const stale = vi.fn(),
    fresh = vi.fn();
  const old = playAria(stale);
  advance(400);
  close = playAria(fresh);
  old();
  advance(12000);
  expect(stale).toHaveBeenCalledTimes(1);
  expect(fresh).toHaveBeenCalledTimes(32);
  expect(vi.getTimerCount()).toBe(0);
});
