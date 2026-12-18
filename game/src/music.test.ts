import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { battleTrack, isTense, resultStingers } from './useMatchMusic';

class FakeAudio {
  paused = true;
  loop = false;
  volume = 1;
  playbackRate = 1;
  preservesPitch = true;
  currentTime = 0;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public src: string) {
    audios.push(this);
  }
  play() {
    this.paused = false;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
}

let audios: FakeAudio[] = [];

async function loadMusic() {
  vi.resetModules();
  return import('./music');
}

beforeEach(() => {
  audios = [];
  vi.useFakeTimers();
  vi.stubGlobal('Audio', FakeAudio);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const playing = () => audios.filter(a => !a.paused);

describe('track fallback', () => {
  it('falls back along the chain to a shipped placeholder', async () => {
    const m = await loadMusic();
    expect(m.resolveTrack('menu-dusk')).toMatch(/bgm-menu\.mp3$/);
    expect(m.resolveTrack('battle-fast')).toMatch(/bgm-storm\.mp3$/);
    expect(m.resolveTrack('battle-tension')).toBe(m.resolveTrack('battle-fast'));
    expect(m.resolveTrack('battle-ranked')).toMatch(/bgm-game\.mp3$/);
    expect(m.resolveTrack('boss-wren-3')).toMatch(/bgm-game\.mp3$/);
    expect(m.resolveTrack('tower-1')).toMatch(/bgm-menu\.mp3$/);
  });

  it('plays nothing for a missing stinger', async () => {
    const m = await loadMusic();
    expect(m.resolveTrack('sting-victory')).toBeNull();
    m.playStingers(['sting-victory', 'sting-reginald']);
    expect(audios).toHaveLength(0);
  });

  it('picks the Park menu track by the hour', async () => {
    const m = await loadMusic();
    expect(m.menuTrackFor(8)).toBe('menu-morning');
    expect(m.menuTrackFor(18)).toBe('menu-dusk');
    expect(m.menuTrackFor(23)).toBe('menu-night');
    expect(m.menuTrackFor(3)).toBe('menu-night');
  });
});

describe('crossfades', () => {
  it('makes room for a solo, restoring the same music after its last owner leaves', async () => {
    const m = await loadMusic();
    m.setMusicOptions({ enabled: true, volume: 0.5 });
    m.setMusic('menu-night');
    vi.advanceTimersByTime(1500);
    const [bed] = playing();
    const first = m.lowerMusicForSolo();
    const second = m.lowerMusicForSolo();
    first();
    first();
    vi.advanceTimersByTime(500);
    expect(bed.volume).toBeCloseTo(0.04);
    second();
    vi.advanceTimersByTime(1600);
    expect(playing()).toEqual([bed]);
    expect(bed.volume).toBeCloseTo(0.5);
  });

  it('shifts the fast score without restarting its playhead or carrying the shift into a new match', async () => {
    const m = await loadMusic();
    m.setMusicOptions({ enabled: true, volume: 0.5 });
    m.setMusic(battleTrack({ control: 'blitz' }));
    const [storm] = playing();
    storm.currentTime = 31;
    m.setMusicTension(true);
    expect(playing()).toEqual([storm]);
    expect(storm.currentTime).toBe(31);
    expect(storm.volume).toBeCloseTo(0.41);
    expect(storm.playbackRate).toBeCloseTo(2 ** (2 / 12));
    expect(storm.preservesPitch).toBe(false);
    m.setMusicTension(false);
    expect(storm.playbackRate).toBe(1);
    expect(storm.volume).toBeCloseTo(0.5);
    m.setMusicTension(true);
    m.stopMusic();
    m.setMusic(battleTrack({ control: 'untimed', modifiers: true }));
    expect(playing()).toEqual([storm]);
    expect(storm.playbackRate).toBe(1);
    expect(storm.preservesPitch).toBe(true);
  });

  it('ducks only for audible results and recovers after release, interruption or a missing ended event', async () => {
    const m = await loadMusic();
    const sound = await import('./sound');
    sound.setSoundOptions({ sfxEnabled: false, bgmVolume: 0.6 });
    m.setMusic('battle-casual');
    const [bed] = playing();
    sound.playResult('loss');
    vi.advanceTimersByTime(200);
    expect(bed.volume).toBeCloseTo(0.6);
    sound.setSoundOptions({ sfxEnabled: true });
    sound.playResult('win');
    await Promise.resolve();
    vi.advanceTimersByTime(100);
    expect(playing()).toHaveLength(2);
    expect(bed.volume).toBeCloseTo(0.3);
    const victory = playing()[1];
    sound.playResult('draw');
    await Promise.resolve();
    victory.onended?.();
    vi.advanceTimersByTime(150);
    expect(bed.volume).toBeCloseTo(0.3);
    playing()[2].onended?.();
    vi.advanceTimersByTime(700);
    expect(bed.volume).toBeCloseTo(0.6);
    sound.playResult('loss');
    await Promise.resolve();
    vi.advanceTimersByTime(100);
    expect(bed.volume).toBeCloseTo(0.3);
    sound.setSoundOptions({ sfxEnabled: false });
    vi.advanceTimersByTime(700);
    expect(bed.volume).toBeCloseTo(0.6);
    sound.setSoundOptions({ sfxEnabled: true });
    sound.playResult('draw');
    await Promise.resolve();
    vi.advanceTimersByTime(3200);
    expect(bed.volume).toBeCloseTo(0.6);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('does nothing when two ids share a file', async () => {
    const m = await loadMusic();
    m.setMusic('menu-morning');
    m.setMusic('tower-1');
    expect(audios).toHaveLength(1);
  });

  it('fades the old track out and the new one in', async () => {
    const m = await loadMusic();
    m.setMusicOptions({ enabled: true, volume: 0.5 });
    m.setMusic('menu-morning');
    vi.advanceTimersByTime(m.FADE_MS);
    m.setMusic('battle-casual');
    expect(playing()).toHaveLength(2);
    vi.advanceTimersByTime(m.FADE_MS / 2);
    const [menu, game] = audios;
    expect(menu.volume).toBeGreaterThan(0);
    expect(game.volume).toBeGreaterThan(0);
    expect(game.volume).toBeLessThan(0.5);
    vi.advanceTimersByTime(m.FADE_MS);
    expect(menu.paused).toBe(true);
    expect(game.volume).toBeCloseTo(0.5);
  });

  it('returns to a paused track where it left off instead of loading it again', async () => {
    const m = await loadMusic();
    m.setMusic('menu-morning');
    m.setMusic('battle-casual');
    vi.advanceTimersByTime(m.FADE_MS * 2);
    audios[0].currentTime = 42;
    m.setMusic('menu-night');
    vi.advanceTimersByTime(m.FADE_MS * 2);
    expect(audios).toHaveLength(2);
    expect(audios[0].paused).toBe(false);
    expect(audios[0].currentTime).toBe(42);
  });

  it('stops everything when music is turned off and restarts when turned on', async () => {
    const m = await loadMusic();
    m.setMusic('menu-morning');
    m.setMusicOptions({ enabled: false, volume: 0.35 });
    expect(playing()).toHaveLength(0);
    m.setMusicOptions({ enabled: true, volume: 0.35 });
    expect(playing()).toHaveLength(1);
  });
});

describe('match music rules', () => {
  it('chooses the bed track for each kind of match', () => {
    expect(battleTrack({ control: 'untimed', modifiers: true })).toBe('battle-fast');
    expect(battleTrack({ control: 'untimed' })).toBe('battle-casual');
    expect(battleTrack({ control: 'rapid', ranked: true })).toBe('battle-ranked');
    expect(battleTrack({ control: 'bullet', ranked: true })).toBe('battle-fast');
    expect(battleTrack({ control: 'untimed', team: true })).toBe('battle-2v1');
    expect(battleTrack({ control: 'untimed', story: { boss: false, phase: null } })).toBe('tower-1-battle');
    expect(battleTrack({ control: 'untimed', story: { boss: true, phase: 2 } })).toBe('boss-wren-2');
    expect(battleTrack({ control: 'untimed', story: { boss: true, phase: 3 } })).toBe('boss-wren-3');
  });

  it('gets tense on check or 20 s or less', () => {
    expect(isTense(false, null)).toBe(false);
    expect(isTense(true, null)).toBe(true);
    expect(isTense(false, 20_000)).toBe(true);
    expect(isTense(false, 21_000)).toBe(false);
  });

  it('picks stingers from the player side', () => {
    expect(resultStingers('white', 'white')).toEqual(['sting-victory', 'sting-reginald']);
    expect(resultStingers('black', 'white')).toEqual(['sting-defeat', 'sting-reginald']);
    expect(resultStingers('draw', 'white')).toEqual(['sting-reginald']);
    expect(resultStingers('black', null)).toEqual(['sting-victory', 'sting-reginald']);
  });
});

describe('Rule the Roost score', () => {
  it('gives each district a different looping score, then returns from mayhem to the boss cue', async () => {
    const m = await loadMusic();
    const { roostMusic } = await import('./components/Roost/audio');
    const names = ['park', 'subway', 'exchange', 'neon', 'cathedral', 'roofs', 'glasshouse', 'ferry', 'aviary', 'belfry'];
    names.forEach((name, district) => {
      roostMusic(district, false, false);
      vi.advanceTimersByTime(m.FADE_MS * 2);
      expect(playing()).toHaveLength(1);
      expect(playing()[0].loop).toBe(true);
      expect(playing()[0].src.endsWith('/sounds/bgm-roost-' + name + '.mp3')).toBe(true);
    });
    roostMusic(5, true, false);
    vi.advanceTimersByTime(m.FADE_MS * 2);
    const boss = playing()[0];
    expect(boss.src).toMatch(/roost-boss\.mp3$/);
    boss.currentTime = 13;
    roostMusic(5, true, true);
    vi.advanceTimersByTime(m.FADE_MS * 2);
    expect(playing()[0].src).toMatch(/roost-mayhem\.mp3$/);
    roostMusic(5, true, false);
    vi.advanceTimersByTime(m.FADE_MS * 2);
    expect(playing()[0]).toBe(boss);
    expect(boss.currentTime).toBe(13);
  });

  it('respects separate music and effects switches and schedules a stop for each oscillator', async () => {
    await loadMusic();
    const { roostMusic, roostCue } = await import('./components/Roost/audio');
    const { setSoundOptions } = await import('./sound');
    const starts: number[] = [];
    const stops: number[] = [];
    const amplitudes: number[] = [];
    const param = {
      setValueAtTime() {},
      exponentialRampToValueAtTime() {},
      linearRampToValueAtTime(x: number) { amplitudes.push(x); },
    };
    class Context {
      currentTime = 0;
      createGain() { return { gain: param, connect() {} }; }
      createOscillator() {
        return {
          frequency: param, connect: (node: unknown) => node,
          start: (time: number) => starts.push(time),
          stop: (time: number) => stops.push(time),
        };
      }
    }
    vi.stubGlobal('AudioContext', Context);
    vi.stubGlobal('window', { AudioContext: Context });
    setSoundOptions({ bgmEnabled: false, sfxEnabled: false });
    roostMusic(0, false, false);
    roostCue('buy');
    expect(audios).toHaveLength(0);
    expect(starts).toHaveLength(0);
    setSoundOptions({ sfxEnabled: true, sfxVolume: 0.25 });
    for (const id of ['combo', 'boss', 'chaos', 'power', 'evolve', 'buy', 'travel', 'warning', 'watch', 'exposed', 'opportunity', 'expired'] as const) {
      const before = starts.length;
      roostCue(id);
      expect(starts.length).toBeGreaterThan(before);
      expect(stops.length).toBe(starts.length);
    }
    expect(Math.max(...amplitudes)).toBeLessThan(0.11);
    expect(Math.max(...stops)).toBeLessThan(1.3);
    expect(stops.every((end, i) => end > starts[i])).toBe(true);
    expect(audios).toHaveLength(0);
  });
});

describe('Winter Crown music direction', () => {
  it('keeps the same playhead through escalation, pause, mute and resume', async () => {
    const m = await loadMusic();
    const { roostMusic } = await import('./components/Roost/audio');
    roostMusic(6, false, 0, 5);
    const [bed] = playing();
    bed.currentTime = 19;
    for (const meter of [25, 50, 75, 12]) roostMusic(6, false, meter, 5);
    expect(audios).toHaveLength(1);
    roostMusic(6, false, 12, 5, true);
    expect(playing()).toEqual([]);
    roostMusic(6, false, 12, 5);
    m.setMusicOptions({ enabled: false, volume: 0.6 });
    expect(playing()).toEqual([]);
    m.setMusicOptions({ enabled: true, volume: 0.6 });
    expect(playing()).toEqual([bed]);
    expect(bed.currentTime).toBe(19);
    expect(bed.volume).toBeCloseTo(0.6);
  });

  it('scores the scene, respects a paused shot, and never tears down a newer battle', async () => {
    const m = await loadMusic();
    const { cinemaMusic, stopCinema, roostMusic } = await import('./components/Roost/audio');
    for (const [scene, music] of [['hero-0', 'snow'], ['secret-9', 'siege'], ['end-3', 'dawn']]) {
      cinemaMusic(scene, 2, 6, false, 0);
      vi.advanceTimersByTime(m.FADE_MS * 2);
      expect(playing()[0].src).toContain('roost-' + music);
      cinemaMusic(scene, 2, 6, true, 1);
      expect(playing()).toHaveLength(0);
    }
    roostMusic(7, false, 75, 6);
    stopCinema();
    expect(playing()[0].src).toContain('roost-ferry');
  });

  it('remembers a failed recording, preserves pause and skips out-of-tempo parts on fallback', async () => {
    const m = await loadMusic();
    const { roostMusic } = await import('./components/Roost/audio');
    roostMusic(8, false, 75);
    playing()[0].onerror?.();
    vi.advanceTimersByTime(m.FADE_MS * 2);
    expect(playing()[0].src).toContain('bgm-storm');
    roostMusic(8, false, 75, 0, true);
    expect(playing()).toHaveLength(0);
    roostMusic(8, false, 75);
    expect(playing()[0].src).toContain('bgm-storm');
    expect(audios).toHaveLength(2);
  });
});

it('centres calm impact cues and skips muted, hidden and Mayhem accents', async () => {
  await loadMusic();
  const { focusImpact, roostImpact } = await import('./components/Roost/audio');
  const { setSoundOptions } = await import('./sound');
  const start = vi.fn(), stop = vi.fn();
  const param = {
    setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(),
  };
  const pan = { value: 0 };
  const stereo = vi.fn(() => ({ pan, connect: vi.fn() }));
  class Context {
    currentTime = 4;
    createGain() { return { gain: param, connect: vi.fn() }; }
    createStereoPanner = stereo;
    createOscillator() {
      return { frequency: param, connect: (node: unknown) => node, start, stop };
    }
  }
  vi.stubGlobal('AudioContext', Context);
  vi.stubGlobal('window', { AudioContext: Context });
  vi.stubGlobal('document', { hidden: true });
  const events = [{ type: 'move', at: 2 }, { type: 'block', at: 7 }, { type: 'strike', at: 1 }];
  expect(focusImpact(events)).toEqual({ type: 'block', at: 7, label: 'Shield blocked a hit' });
  roostImpact(events, 0, 8);
  vi.stubGlobal('document', { hidden: false });
  setSoundOptions({ sfxEnabled: false });
  roostImpact(events, 0, 8);
  setSoundOptions({ sfxEnabled: true, sfxVolume: 0 });
  roostImpact(events, 0, 8);
  setSoundOptions({ sfxVolume: 0.4 });
  roostImpact([...events, { type: 'mayhem', at: 3 }], 0, 8);
  expect(start).not.toHaveBeenCalled();
  for (const type of ['strike', 'block', 'boom', 'spawn', 'heal', 'move']) {
    const before = start.mock.calls.length;
    roostImpact([{ type, at: 4 }], 4, 8, true);
    expect(start.mock.calls.length).toBeGreaterThan(before);
    expect(stop.mock.calls.length).toEqual(start.mock.calls.length);
  }
  expect(stereo).not.toHaveBeenCalled();
  roostImpact(events, 7, 8);
  expect(stereo).toHaveBeenCalledOnce();
  expect(pan.value).toBeCloseTo(0.37);
  expect(param.linearRampToValueAtTime.mock.calls.every(([gain]) => gain <= 0.09)).toBe(true);
});

describe('campaign continuity', () => {
  it('scores live Mayhem on the existing grid, and trims only a hot campaign mix', async () => {
    const m = await loadMusic();
    const { roostMusic } = await import('./components/Roost/audio');
    const { setSoundOptions } = await import('./sound');
    // A browser that exposes Web Audio but cannot open a graph still plays the bed.
    vi.stubGlobal('window', { AudioContext: class {} });
    setSoundOptions({ sfxEnabled: true, sfxVolume: 1, bgmEnabled: true, bgmVolume: 1 });
    roostMusic(4, false, 0);
    const [bed] = playing();
    expect(bed.volume).toBeCloseTo(0.76);
    bed.currentTime = 17;
    for (const meter of [25, 50, 75, 100, 0]) roostMusic(4, false, meter);
    expect(audios).toHaveLength(1);
    expect(bed.currentTime).toBe(17);
    setSoundOptions({ sfxEnabled: false });
    expect(bed.volume).toBe(1);
    setSoundOptions({ sfxEnabled: true });
    m.setMusic('menu-night');
    vi.advanceTimersByTime(m.FADE_MS);
    expect(playing()[0].volume).toBe(1);
  });

  it('fades the old score across a cut into battle instead of hard-stopping on unmount', async () => {
    const m = await loadMusic();
    const { cinemaMusic, stopCinema, roostMusic } = await import('./components/Roost/audio');
    cinemaMusic('duel-5', 5, 1, false, 0);
    const [dialogue] = playing();
    stopCinema();
    roostMusic(5, true, 0, 1);
    vi.advanceTimersByTime(m.FADE_MS / 2);
    expect(playing()).toHaveLength(2);
    expect(dialogue.volume).toBeGreaterThan(0);
    vi.advanceTimersByTime(m.FADE_MS);
    expect(playing()).toHaveLength(1);
    expect(dialogue.paused).toBe(true);
  });
});
