import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// A tiny stand-in for the browser: a document and window that can fire events,
// and an Audio element that records play and pause.
class FakeAudio {
  paused = true;
  loop = false;
  volume = 1;
  currentTime = 0;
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
let visibility: 'visible' | 'hidden' = 'visible';

function fakeTarget() {
  const handlers: Record<string, Array<() => void>> = {};
  return {
    addEventListener: (type: string, fn: () => void) => {
      (handlers[type] ??= []).push(fn);
    },
    fire: (type: string) => (handlers[type] ?? []).forEach(fn => fn()),
  };
}

let doc: ReturnType<typeof fakeTarget>;
let win: ReturnType<typeof fakeTarget>;

async function loadSound() {
  vi.resetModules();
  return import('./sound');
}

function hide() {
  visibility = 'hidden';
  doc.fire('visibilitychange');
}

function show() {
  visibility = 'visible';
  doc.fire('visibilitychange');
}

const music = () => audios.filter(a => a.loop);

beforeEach(() => {
  audios = [];
  visibility = 'visible';
  doc = fakeTarget();
  win = fakeTarget();
  vi.stubGlobal('Audio', FakeAudio);
  vi.stubGlobal('document', {
    ...doc,
    get visibilityState() {
      return visibility;
    },
  });
  vi.stubGlobal('window', win);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('music when the player leaves the page', () => {
  it('pauses when the page is hidden and resumes when it comes back', async () => {
    const sound = await loadSound();
    sound.playMenuBgm();
    expect(music()[0].paused).toBe(false);

    hide();
    expect(music()[0].paused).toBe(true);

    show();
    expect(music()[0].paused).toBe(false);
  });

  it('pauses on pagehide and resumes on pageshow', async () => {
    const sound = await loadSound();
    sound.playMenuBgm();

    win.fire('pagehide');
    expect(music()[0].paused).toBe(true);

    win.fire('pageshow');
    expect(music()[0].paused).toBe(false);
  });

  it('stays off if music is turned off while the page is hidden', async () => {
    const sound = await loadSound();
    sound.playMenuBgm();
    hide();
    sound.setSoundOptions({ bgmEnabled: false });

    show();
    expect(music().every(a => a.paused)).toBe(true);
  });

  it('does not resume music that was already stopped', async () => {
    const sound = await loadSound();
    sound.playMenuBgm();
    sound.stopBgm();

    hide();
    show();
    expect(music().every(a => a.paused)).toBe(true);
  });

  it('waits for the player to come back before starting a new track', async () => {
    const sound = await loadSound();
    sound.playMenuBgm();
    hide();
    sound.playGameBgm();

    const game = music().find(a => a.src.endsWith('bgm-game.mp3'))!;
    expect(game.paused).toBe(true);

    show();
    expect(game.paused).toBe(false);
    expect(music().filter(a => !a.paused)).toHaveLength(1);
  });
});

describe('recorded sound effects', () => {
  it('ships a file for every sound the game names', async () => {
    const sound = await loadSound();
    for (const name of sound.SOUND_NAMES) expect(sound.soundUrl(name), name).toBeTruthy();
  });

  it('records every modifier sound except the coos and the check warning', async () => {
    const sound = await loadSound();
    const { SFX_NAMES } = await import('./sfx');
    const synthOnly = SFX_NAMES.filter(name => !sound.soundUrl(`mod-${name}`));
    expect(synthOnly.sort()).toEqual(['check', 'coo']);
  });

  it('plays the move file at the effects volume', async () => {
    const sound = await loadSound();
    sound.setSoundOptions({ sfxVolume: 0.5 });
    sound.playMove();
    const played = audios.filter(a => !a.paused);
    expect(played).toHaveLength(1);
    expect(played[0].src).toBe(sound.soundUrl('move'));
    expect(played[0].volume).toBe(0.5);
  });

  it('plays UI taps at half the effects volume', async () => {
    const sound = await loadSound();
    sound.setSoundOptions({ sfxVolume: 0.8 });
    sound.playClick();
    const played = audios.filter(a => !a.paused);
    expect(played).toHaveLength(1);
    expect(played[0].src).toBe(sound.soundUrl('click'));
    expect(played[0].volume).toBeCloseTo(0.4);
  });

  it('keeps UI taps silent when effects are muted', async () => {
    const sound = await loadSound();
    sound.setSoundOptions({ sfxEnabled: false });
    sound.playClick();
    expect(audios.filter(a => !a.paused)).toHaveLength(0);
  });

  it('stays quiet with effects off, and says so for a sound with no file', async () => {
    const sound = await loadSound();
    expect(sound.playRecorded('coo')).toBe(false);
    sound.setSoundOptions({ sfxEnabled: false });
    sound.playCapture();
    sound.playRecorded('gong');
    expect(audios.filter(a => !a.paused)).toHaveLength(0);
  });
});
