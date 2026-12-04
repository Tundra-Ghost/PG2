import buttonClickSrc from './Button Click.mp3';
import captureSrc from './capture.mp3';
import castleSrc from './castle.mp3';
import moveSelfSrc from './move-self.mp3';
import { setMusic, setMusicOptions, stopMusic, unlockMusic } from './music';
import { unlockSfx } from './sfx';

/**
 * Sound effects for Pigeon Chess. Music lives in music.ts; the BGM helpers
 * here are kept for older callers and pass straight through.
 */

type SoundOptions = {
  sfxEnabled: boolean;
  bgmEnabled: boolean;
  sfxVolume: number; // 0–1
  bgmVolume: number; // 0–1
};

let opts: SoundOptions = {
  sfxEnabled: true,
  bgmEnabled: true,
  sfxVolume: 0.8,
  bgmVolume: 0.35,
};

// ── SFX cache ──────────────────────────────────────────────────────────────

const sfxCache = new Map<string, HTMLAudioElement>();

function getSfx(path: string): HTMLAudioElement {
  if (!sfxCache.has(path)) {
    const el = new Audio(path);
    el.preload = 'auto';
    sfxCache.set(path, el);
  }
  return sfxCache.get(path)!;
}

function playSfx(path: string) {
  if (!opts.sfxEnabled) return;
  const src = getSfx(path);
  // Use new Audio(src) rather than cloneNode — more reliable cross-browser
  const clone = new Audio(src.src);
  clone.volume = opts.sfxVolume;
  clone.play().catch(() => { /* swallow — user hasn't interacted yet */ });
}

// ── Public API ─────────────────────────────────────────────────────────────

export function setSoundOptions(partial: Partial<SoundOptions>) {
  opts = { ...opts, ...partial };
  setMusicOptions({ enabled: opts.bgmEnabled, volume: opts.bgmVolume });
}

export function getSoundOptions(): Readonly<SoundOptions> {
  return opts;
}

// SFX
export function playMove()    { playSfx(moveSelfSrc); }
export function playCapture() { playSfx(captureSrc); }
export function playCastle()  { playSfx(castleSrc); }
export function playClick()   { playSfx(buttonClickSrc); }

// BGM (see music.ts)
export function playMenuBgm() { setMusic('bgm-menu'); }
export function playGameBgm() { setMusic('bgm-game'); }
export function stopBgm() { stopMusic(); }
// Called from a tap: also starts the modifier sounds, which Safari only allows inside a gesture.
export function unlockBgm() { unlockMusic(); unlockSfx(); }
