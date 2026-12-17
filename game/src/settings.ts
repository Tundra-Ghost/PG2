import type { TimeControlId } from '@pigeon-chess/game-core';
import { parseTimeControl } from './gameCoreLite';
import { setSoundOptions } from './sound';
import { setHapticsEnabled } from './haptics';
import { parseBotColor, type BotColorChoice } from './botColor';

export interface AppSettings {
  // Audio
  bgmEnabled: boolean;
  sfxEnabled: boolean;
  bgmVolume: number; // 0–100
  sfxVolume: number; // 0–100
  // Gameplay
  showLegalMoves: boolean;
  autoQueen: boolean;
  confirmResign: boolean;
  showCoordinates: boolean;
  /** 3D board (beta): the board tilts, and a drag around it turns it. Enabled by default with a flat fallback for devices without WebGL. */
  board3d: boolean;
  // Accessibility / Display
  highContrast: boolean;
  /** Turn off animations, even when the device does not ask for it. */
  reduceMotion: boolean;
  /** How long board motion takes: Relaxed, Normal or Fast. Reduce Motion wins over it. */
  animationSpeed: AnimationSpeed;
  /** Subtitles for spoken lines. Off by default (owner decision, issue #298). */
  subtitles: boolean;
  /** Online games and replays: show the other player's piece set and move effect (#245). Off shows your own. */
  showOpponentSkins: boolean;
  /** Show the plain list menu instead of the Park menu (art direction 15). The Park is the
   *  default; the old preview key `parkMenu` is ignored, so its stored "off" is not a choice. */
  listMenu: boolean;
  // Feedback
  postGameSurveys: boolean;
  /** Chess clock for bot and local games. Untimed means no clock. */
  gameClock: TimeControlId;
  /** Your side in bot games: White (default), Black or Random. Story picks its own. */
  botColor: BotColorChoice;
  /** Bring your socketed Trinkets to bot games, and to casual online games when both players have it on (docs/progression.md 1.4). Never ranked. */
  upgradedCards: boolean;
  /** The Coach may offer a lesson once, at the right moment, in offline bot games (tutorial-coach.md 4.4). */
  coachNudges: boolean;
  /** Turn alerts: a notice when it is your turn in an online game and you are away. Off by default. */
  turnAlerts: boolean;
  /** The one-time "Want a notice?" question was answered. */
  turnAlertsAsked: boolean;
  /** Short vibrations on phones for moves, captures, check and the result (haptics.ts). On by default; only shown where the device can vibrate. */
  vibration: boolean;
}

const DEFAULTS: AppSettings = {
  bgmEnabled: true,
  sfxEnabled: true,
  bgmVolume: 35,
  sfxVolume: 80,
  showLegalMoves: true,
  autoQueen: false,
  confirmResign: true,
  showCoordinates: true,
  board3d: true,
  highContrast: false,
  reduceMotion: false,
  animationSpeed: 'normal',
  subtitles: false,
  showOpponentSkins: true,
  listMenu: false,
  postGameSurveys: true,
  gameClock: 'untimed',
  botColor: 'white',
  upgradedCards: false,
  coachNudges: true,
  turnAlerts: false,
  turnAlertsAsked: false,
  vibration: true,
};

const KEY = 'pg2-settings';

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const { parkMenu: _preview, ...stored } = JSON.parse(raw) as Partial<AppSettings> & { parkMenu?: unknown };
      const saved = { ...DEFAULTS, ...stored } as AppSettings;
      return { ...saved, gameClock: parseTimeControl(saved.gameClock), botColor: parseBotColor(saved.botColor), animationSpeed: parseAnimationSpeed(saved.animationSpeed) };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULTS };
}

export function saveSettings(s: AppSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // ignore
  }
  // Sync sound module immediately
  setSoundOptions({
    bgmEnabled: s.bgmEnabled,
    sfxEnabled: s.sfxEnabled,
    bgmVolume: s.bgmVolume / 100,
    sfxVolume: s.sfxVolume / 100,
  });
  // Sync high-contrast CSS class on body
  document.body.classList.toggle('high-contrast', s.highContrast);
  document.body.classList.toggle('reduce-motion', s.reduceMotion);
  speed = s.animationSpeed;
  // Menu motion (screen changes, sheets) reads the speed in CSS: calc(180ms * var(--motion-scale)).
  document.documentElement?.style.setProperty('--motion-scale', String(SPEED_SCALE[speed]));
  setHapticsEnabled(s.vibration);
}

/** Apply settings at startup (sync sound + CSS without a save event). */
export function applySettings(s: AppSettings): void {
  saveSettings(s);
}

/** Animation Speed: Relaxed takes 1.4x as long, Fast 0.6x. Board motion (pieces, captures, card events), the park's idle moves and menu screen changes. */
export type AnimationSpeed = 'relaxed' | 'normal' | 'fast';
export const ANIMATION_SPEEDS: readonly AnimationSpeed[] = ['relaxed', 'normal', 'fast'];
const SPEED_SCALE: Record<AnimationSpeed, number> = { relaxed: 1.4, normal: 1, fast: 0.6 };
let speed: AnimationSpeed = 'normal';

/** A stored value, or Normal when it is missing or unknown. */
export function parseAnimationSpeed(v: unknown): AnimationSpeed {
  return ANIMATION_SPEEDS.includes(v as AnimationSpeed) ? (v as AnimationSpeed) : 'normal';
}

/** How much longer (above 1) or shorter (below 1) board motion takes than Normal. */
export function motionScale(s: AnimationSpeed = speed): number {
  return SPEED_SCALE[s];
}

/** True when animations should stop: the device asks for it, or the player turned on Reduce Motion. */
export function prefersCalm(): boolean {
  if (typeof window === 'undefined') return false;
  if (document.body?.classList.contains('reduce-motion')) return true;
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}
