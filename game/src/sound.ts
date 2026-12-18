import { cutEffects, effectsHidden } from './effectsBus';
import { duckResult, releaseResult, setMusic, setMusicOptions, stopMusic, unlockMusic } from './music';
import { unlockSfx } from './sfx';

/**
 * Sound effects for Pigeon Chess. Music lives in music.ts; the BGM helpers
 * here are kept for older callers and pass straight through.
 *
 * The recorded sounds are in assets/sfx: trimmed, levelled MP3s cut from the
 * Sonniss GDC 2026 bundle (docs/audio/sonniss-picks.md) by
 * game/scripts/build-sfx.mjs. The raw bundle stays out of the repo.
 */

const FILES = import.meta.glob<string>('./assets/sfx/*.mp3', { eager: true, query: '?url', import: 'default' });

/** Every recorded sound the game plays. `mod-*` are the modifier-event sounds sfx.ts asks for. */
export const SOUND_NAMES = [
  'move', 'capture', 'castle', 'click',
  'card-deal', 'card-flip',
  'achievement', 'achievement-rare', 'win', 'lose', 'draw',
  'clock-tick', 'page-turn',
] as const;
export type SoundName = (typeof SOUND_NAMES)[number];

/** The URL of a recorded sound, or undefined when none ships under that name. */
export function soundUrl(name: string): string | undefined {
  return FILES[`./assets/sfx/${name}.mp3`];
}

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

/** UI taps (buttons, tabs) play at half the effects volume, so they never compete with the board. */
export const UI_VOLUME = 0.5;

// Keep only live recordings. They must stop with the synth voices if the
// player mutes or backgrounds the game, even during a victory flourish.
const sounding = new Map<HTMLAudioElement, number>();

// A scheduled cue has no audio node yet. Discard it on a cut even if the
// page has become visible or unmuted again by the time the timer would run.
const pendingSounds = new Set<() => void>();

export function soundQueue() {
  const own = new Set<() => void>();
  return {
    after(ms: number, play: () => void) {
      if (!opts.sfxEnabled || !opts.sfxVolume || effectsHidden()) return;
      const timer = setTimeout(() => {
        cancel();
        if (!effectsHidden() && opts.sfxEnabled && opts.sfxVolume) play();
      }, ms);
      function cancel() {
        clearTimeout(timer);
        pendingSounds.delete(cancel);
        own.delete(cancel);
      }
      pendingSounds.add(cancel);
      own.add(cancel);
    },
    clear() {
      own.forEach(cancel => cancel());
    },
  };
}

function stopEffects() {
  pendingSounds.forEach(cancel => cancel());
  cutEffects();
  for (const el of sounding.keys()) {
    releaseResult(el);
    el.pause();
    el.onended = el.onerror = null;
  }
  sounding.clear();
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  document.addEventListener?.('visibilitychange', () => { if (effectsHidden()) stopEffects(); });
  window.addEventListener?.('pagehide', stopEffects);
}

function playSfx(path: string, scale = 1, result = false) {
  if (!opts.sfxEnabled || opts.sfxVolume <= 0 || effectsHidden() || typeof Audio === 'undefined') return;
  const src = getSfx(path);
  // Use new Audio(src) rather than cloneNode — more reliable cross-browser
  const clone = new Audio(src.src);
  clone.volume = Math.min(1, Math.max(0, opts.sfxVolume * scale));
  const release = () => {
    if (result) releaseResult(clone);
    sounding.delete(clone);
    clone.onended = clone.onerror = null;
  };
  sounding.set(clone, scale);
  clone.onended = clone.onerror = release;
  const started = clone.play();
  if (result) {
    void started.then(() => {
      if (sounding.has(clone)) duckResult(clone);
    }, release);
  } else void started.catch(release);
}

// ── Public API ─────────────────────────────────────────────────────────────

export function setSoundOptions(partial: Partial<SoundOptions>) {
  opts = { ...opts, ...partial };
  if (!opts.sfxEnabled || opts.sfxVolume <= 0) stopEffects();
  else for (const [el, scale] of sounding) el.volume = Math.min(1, Math.max(0, opts.sfxVolume * scale));
  setMusicOptions({ enabled: opts.bgmEnabled, volume: opts.bgmVolume });
}

export function getSoundOptions(): Readonly<SoundOptions> {
  return opts;
}

export function playSound(name: SoundName, scale = 1) {
  const url = soundUrl(name);
  if (url) playSfx(url, scale, name === 'win' || name === 'lose' || name === 'draw');
}

/**
 * Plays the recorded version of a modifier-event sound (sfx.ts), as
 * assets/sfx/mod-<name>.mp3. Returns false when none ships, so the caller
 * falls back to its Web Audio recipe (the coos and the check warning).
 */
export function playRecorded(sfxName: string): boolean {
  const url = soundUrl(`mod-${sfxName}`);
  if (!url) return false;
  playSfx(url);
  return true;
}

// Board and menus
export function playMove()    { playSound('move'); }
export function playCapture() { playSound('capture'); }
export function playCastle()  { playSound('castle'); }
let clickedThisTurn = false;
/** A UI tap: menu buttons, tabs, switches. Quieter than board sounds (UI_VOLUME). */
export function playClick() {
  // A menu and its navigation handler can request the same click synchronously.
  // Coalesce that single gesture without throttling rapid separate taps.
  if (clickedThisTurn || !opts.sfxEnabled || opts.sfxVolume <= 0 || effectsHidden()) return;
  clickedThisTurn = true;
  queueMicrotask(() => { clickedThisTurn = false; });
  playSound('click', UI_VOLUME);
}

// Draft hand: the cards dealing in, and a card flipping when it is picked
export function playCardDeal() { playSound('card-deal'); }
export function playCardFlip() { playSound('card-flip'); }

// Rewards and results
export function playAchievement(rare: boolean) { playSound(rare ? 'achievement-rare' : 'achievement'); }
export function playResult(result: 'win' | 'loss' | 'draw') { playSound(result === 'loss' ? 'lose' : result); }
/**
 * The end-of-match splash (ResultSplash) calls this as it shows. No sound yet: the result
 * sound already plays from the match music. Add a short sting per outcome here when one exists.
 */
export function playSplashSting(_outcome: 'win' | 'lose' | 'draw' | 'neutral') {}

/** One tick of the antique clock: once a second in the last 20 seconds. */
export function playClockTick() { playSound('clock-tick'); }
/** A page turning: the Scrapbook's sections. */
export function playPageTurn()  { playSound('page-turn'); }

// BGM (see music.ts)
export function playMenuBgm() { setMusic('bgm-menu'); }
export function playGameBgm() { setMusic('bgm-game'); }
export function stopBgm() { stopMusic(); }
// Called from a tap: also starts the modifier sounds, which Safari only allows inside a gesture.
export function unlockBgm() { unlockMusic(); unlockSfx(); }
