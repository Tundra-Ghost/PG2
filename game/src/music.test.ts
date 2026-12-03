import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { battleTrack, isTense, resultStingers } from './useMatchMusic';

class FakeAudio {
  paused = true;
  loop = false;
  volume = 1;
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
