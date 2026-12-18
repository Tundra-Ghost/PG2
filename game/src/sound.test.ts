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

describe('live effects bus', () => {
  it('coalesces a button and its parent handler while preserving the next tap', async () => {
    const sound = await loadSound();
    sound.playClick();
    sound.playClick();
    expect(audios.filter(a => !a.paused)).toHaveLength(1);
    await Promise.resolve();
    sound.playClick();
    expect(audios.filter(a => !a.paused)).toHaveLength(2);
  });

  it('cuts live samples and a scheduled synth tail, never resuming them on unmute', async () => {
    const sound = await loadSound();
    const { effectOutput } = await import('./effectsBus');
    const ramp = vi.fn();
    const ctx = {
      state: 'running', currentTime: 5,
      createGain: () => ({
        connect: vi.fn(), gain: { value: 1, setValueAtTime: vi.fn(), linearRampToValueAtTime: ramp },
      }),
    } as unknown as AudioContext;
    const first = effectOutput(ctx);
    expect(effectOutput(ctx)).toBe(first);
    sound.playCapture();
    sound.playResult('win');
    sound.setSoundOptions({ sfxVolume: 0.26 });
    expect(audios.filter(a => !a.paused).map(a => a.volume)).toEqual([0.26, 0.26]);
    sound.setSoundOptions({ sfxEnabled: false });
    expect(ramp).toHaveBeenCalledWith(0, 5.004);
    sound.setSoundOptions({ sfxEnabled: true });
    expect(audios.every(a => a.paused)).toBe(true);
    expect(effectOutput(ctx)).not.toBe(first);
    sound.playCapture();
    sound.setSoundOptions({ sfxVolume: 0 });
    expect(audios.every(a => a.paused)).toBe(true);
  });

  it('never carries recordings across a hidden tab or a page cache restore', async () => {
    const sound = await loadSound();
    sound.playCardFlip();
    hide();
    sound.playResult('loss');
    show();
    expect(audios.every(a => a.paused)).toBe(true);
    sound.playMove();
    win.fire('pagehide');
    win.fire('pageshow');
    expect(audios.every(a => a.paused)).toBe(true);
  });
});

it('cancels delayed effects on navigation, mute, volume zero and a quick tab switch', async () => {
  vi.useFakeTimers();
  try {
    const sound = await loadSound();
    const queue = sound.soundQueue();
    const hit = vi.fn();
    queue.after(90, hit);
    queue.clear();
    queue.after(180, hit);
    hide();
    queue.after(310, hit);
    show();
    queue.after(90, hit);
    sound.setSoundOptions({ sfxEnabled: false });
    queue.after(90, hit);
    sound.setSoundOptions({ sfxEnabled: true });
    queue.after(90, hit);
    sound.setSoundOptions({ sfxVolume: 0 });
    sound.setSoundOptions({ sfxVolume: 0.8 });
    queue.after(90, hit);
    win.fire('pagehide');
    win.fire('pageshow');
    vi.advanceTimersByTime(320);
    expect(hit).not.toHaveBeenCalled();
    queue.after(90, hit);
    queue.after(310, hit);
    vi.advanceTimersByTime(320);
    expect(hit).toHaveBeenCalledTimes(2);
  } finally {
    vi.useRealTimers();
  }
});
