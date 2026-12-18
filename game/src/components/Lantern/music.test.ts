import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cutEffects } from '../../effectsBus';
import { setMusic, stopMusic } from '../../music';
import { audio } from '../../sfx';
import { lanternSound } from './music';

const mix = { bgmEnabled: true, bgmVolume: 0.35, sfxEnabled: true, sfxVolume: 0.8 };
const param = () => ({
  value: 0,
  setValueAtTime(v: number) {
    this.value = v;
  },
  setTargetAtTime() {},
  linearRampToValueAtTime() {},
  exponentialRampToValueAtTime() {},
});
const node = {
  connect(out: unknown) {
    return out;
  },
  disconnect() {},
};
function voice() {
  return {
    ...node,
    frequency: param(),
    detune: param(),
    attack: 0,
    end: 0,
    start(time: number) {
      this.attack = time;
    },
    stop(time: number) {
      this.end = time;
    },
  };
}
const voices: ReturnType<typeof voice>[] = [];
const ctx = {
  state: 'running',
  currentTime: 0,
  destination: node,
  createGain: () => ({ ...node, gain: param() }),
  createOscillator() {
    const source = voice();
    voices.push(source);
    return source;
  },
};
vi.mock('../../sound', () => ({ getSoundOptions: () => mix }));
vi.mock('../../sfx', () => ({ audio: vi.fn(() => ctx) }));
vi.mock('../../music', () => ({ stopMusic: vi.fn(), menuTrackFor: () => 'park', setMusic: vi.fn() }));

let player: ReturnType<typeof lanternSound>;
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', new EventTarget());
  mix.bgmEnabled = mix.sfxEnabled = true;
  mix.bgmVolume = 0.35;
  mix.sfxVolume = 0.8;
  ctx.currentTime = 0;
  voices.length = 0;
  player = lanternSound();
});
afterEach(() => {
  player.dispose();
  cutEffects();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function advance(seconds: number) {
  ctx.currentTime += seconds;
  vi.advanceTimersByTime(seconds * 1000);
}

it('writes a distinct theme for each plate and a new phrase on every advance', () => {
  mix.sfxEnabled = false;
  const themes = new Set<string>();
  for (let plate = 0; plate < 10; plate++) {
    const phrases = new Set<string>();
    for (let beat = 0; beat < 3; beat++) {
      const index = voices.length;
      if (!beat) player.score(plate, 'play');
      player.cue('beat', beat);
      const notes = voices.slice(index);
      expect(notes.length).toBeGreaterThan(0);
      for (const v of notes) {
        expect(v.frequency.value).toBeGreaterThan(0);
        expect(v.end).toBeGreaterThan(v.attack);
      }
      const signature = notes.map((v) => v.frequency.value).join();
      phrases.add(signature);
      if (!beat) themes.add(signature);
      advance(1.6);
    }
    expect(phrases.size).toBe(3);
  }
  expect(themes.size).toBe(10);
});

it('keeps the clock and the six-bell signal on the effects bus when music is off', () => {
  mix.bgmEnabled = false;
  player.score(4, 'play');
  expect(audio).not.toHaveBeenCalled();
  player.cue('tick');
  const count = voices.length;
  expect(count).toBeGreaterThan(0);
  player.cue('tick');
  expect(voices.length).toBe(count);
  advance(0.1);
  player.cue('beat', 2);
  const strikes = new Set(
    voices
      .slice(count)
      .filter((v) => v.end - v.attack > 0.9)
      .map((v) => v.attack),
  );
  expect(strikes.size).toBe(6);
  expect(stopMusic).not.toHaveBeenCalled();
});

it('cancels future notes on hide, resumes once, and parks the menu exactly once', () => {
  player.score(8, 'lobby');
  const count = voices.length;
  player.score(8, 'lobby');
  expect(voices.length).toBe(count);
  player.cue('finale');
  window.dispatchEvent(new Event('pagehide'));
  expect(voices.every((v) => v.end <= 0.03)).toBe(true);
  const silent = voices.length;
  advance(23);
  player.cue('crank');
  expect(voices.length).toBe(silent);
  window.dispatchEvent(new Event('pageshow'));
  expect(voices.length).toBeGreaterThan(silent);
  player.dispose();
  player.dispose();
  expect(stopMusic).toHaveBeenCalledTimes(1);
  expect(setMusic).toHaveBeenCalledExactlyOnceWith('park');
  expect(vi.getTimerCount()).toBe(0);
  const final = voices.length;
  player.cue('start');
  window.dispatchEvent(new Event('pageshow'));
  expect(voices.length).toBe(final);
});

it('leaves the paused journal transport alone and drops a muted phrase', () => {
  player = lanternSound(true);
  player.score(9, 'outro');
  expect(voices.length).toBeGreaterThan(0);
  mix.bgmVolume = mix.sfxVolume = 0;
  advance(0.1);
  const count = voices.length;
  expect(voices.every((v) => v.end <= 0.13)).toBe(true);
  player.cue('thread', 2);
  advance(8);
  expect(voices.length).toBe(count);
  player.dispose();
  expect(stopMusic).not.toHaveBeenCalled();
  expect(setMusic).not.toHaveBeenCalled();
});

it('leaves the park alone if Web Audio is unavailable', () => {
  vi.mocked(audio).mockReturnValueOnce(null).mockReturnValueOnce(null);
  player.score(8, 'align');
  player.cue('tick');
  expect(stopMusic).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
});

it('keeps every control audible without a score, then cuts the delayed peal when leaving the film', () => {
  mix.bgmVolume = 0;
  player.score(4, 'play');
  const controls = [
    'crank',
    'slide',
    'start',
    'tick',
    'lock',
    'miss',
    'hint',
    'undo',
    'clear',
    'finale',
    'thread',
  ] as const;
  for (const cue of controls) {
    const prior = voices.length;
    player.cue(cue, 1);
    expect(voices.length, cue).toBeGreaterThan(prior);
    advance(0.2);
  }
  const prior = voices.length;
  player.cue('beat', 2);
  expect(voices.slice(prior).some((v) => v.attack > ctx.currentTime + 1)).toBe(true);
  player.score(4, 'lobby');
  expect(voices.slice(prior).every((v) => v.end < ctx.currentTime + 0.04)).toBe(true);
});

it('can start fully muted and wake without replaying any missed controls', () => {
  vi.stubGlobal('window', Object.assign(new EventTarget(), { AudioContext: class {} }));
  mix.bgmEnabled = mix.sfxEnabled = false;
  player.score(8, 'lobby');
  player.cue('finale');
  advance(2);
  expect(audio).not.toHaveBeenCalled();
  mix.sfxEnabled = true;
  advance(1);
  expect(voices.length).toBe(0);
  mix.bgmEnabled = true;
  advance(0.1);
  expect(voices.length).toBeGreaterThan(0);
  expect(stopMusic).toHaveBeenCalledTimes(1);
});
