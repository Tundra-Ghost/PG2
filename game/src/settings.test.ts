import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./sound', () => ({ setSoundOptions: () => {} }));

function stubBrowser(deviceCalm: boolean) {
  const classes = new Set<string>();
  const classList = {
    toggle: (name: string, on: boolean) => (on ? classes.add(name) : classes.delete(name)),
    contains: (name: string) => classes.has(name),
  };
  vi.stubGlobal('document', { body: { classList } });
  vi.stubGlobal('window', { matchMedia: () => ({ matches: deviceCalm }) });
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
}

describe('Reduce Motion setting', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is off by default and follows the device', async () => {
    const { loadSettings, applySettings, prefersCalm } = await import('./settings');
    stubBrowser(false);
    const s = loadSettings();
    expect(s.reduceMotion).toBe(false);
    applySettings(s);
    expect(prefersCalm()).toBe(false);
    stubBrowser(true);
    expect(prefersCalm()).toBe(true);
  });

  it('turns motion off when the player asks, even if the device does not', async () => {
    const { loadSettings, saveSettings, prefersCalm } = await import('./settings');
    stubBrowser(false);
    saveSettings({ ...loadSettings(), reduceMotion: true });
    expect(document.body.classList.contains('reduce-motion')).toBe(true);
    expect(prefersCalm()).toBe(true);
    saveSettings({ ...loadSettings(), reduceMotion: false });
    expect(prefersCalm()).toBe(false);
  });
});

describe('game clock setting (#255)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('defaults to untimed and reads a bad stored value as untimed', async () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
    const { loadSettings } = await import('./settings');
    expect(loadSettings().gameClock).toBe('untimed');
    store.set('pg2-settings', JSON.stringify({ gameClock: 'hyper' }));
    expect(loadSettings().gameClock).toBe('untimed');
    store.set('pg2-settings', JSON.stringify({ gameClock: 'rapid' }));
    expect(loadSettings().gameClock).toBe('rapid');
  });
});

describe('Park menu setting', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is on by default, even for players who saved settings during the preview', async () => {
    const { loadSettings } = await import('./settings');
    stubBrowser(false);
    expect(loadSettings().listMenu).toBe(false);
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ parkMenu: false }), setItem: () => {} });
    expect(loadSettings().listMenu).toBe(false);
    expect('parkMenu' in loadSettings()).toBe(false);
  });

  it('remembers a player who picks the list', async () => {
    const { loadSettings } = await import('./settings');
    stubBrowser(false);
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ listMenu: true }), setItem: () => {} });
    expect(loadSettings().listMenu).toBe(true);
  });
});

describe('Animation Speed', () => {
  it('reads a stored step, and Normal for anything else', async () => {
    const { parseAnimationSpeed } = await import('./settings');
    expect(parseAnimationSpeed('relaxed')).toBe('relaxed');
    expect(parseAnimationSpeed('fast')).toBe('fast');
    expect(parseAnimationSpeed('normal')).toBe('normal');
    expect(parseAnimationSpeed('turbo')).toBe('normal');
    expect(parseAnimationSpeed(undefined)).toBe('normal');
  });
  it('scales board motion: Relaxed slower, Fast quicker, Normal as it was', async () => {
    const { motionScale } = await import('./settings');
    expect(motionScale('relaxed')).toBeCloseTo(1.4);
    expect(motionScale('normal')).toBe(1);
    expect(motionScale('fast')).toBeCloseTo(0.6);
  });
});

describe('Animation Speed setting', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('defaults to Normal, reads a bad stored value as Normal, and saving sets the scale', async () => {
    const store = new Map<string, string>();
    stubBrowser(false);
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
    const { loadSettings, saveSettings, motionScale } = await import('./settings');
    expect(loadSettings().animationSpeed).toBe('normal');
    store.set('pg2-settings', JSON.stringify({ animationSpeed: 'turbo' }));
    expect(loadSettings().animationSpeed).toBe('normal');
    saveSettings({ ...loadSettings(), animationSpeed: 'fast' });
    expect(loadSettings().animationSpeed).toBe('fast');
    expect(motionScale()).toBeCloseTo(0.6);
    saveSettings({ ...loadSettings(), animationSpeed: 'normal' });
    expect(motionScale()).toBe(1);
  });
});

describe('Vibration setting', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is on by default, also for settings saved before it existed', async () => {
    const { loadSettings } = await import('./settings');
    stubBrowser(false);
    expect(loadSettings().vibration).toBe(true);
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ sfxEnabled: false }), setItem: () => {} });
    const old = loadSettings();
    expect(old.sfxEnabled).toBe(false);
    expect(old.vibration).toBe(true);
  });
});
