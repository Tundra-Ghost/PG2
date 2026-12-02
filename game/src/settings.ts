import type { TimeControlId } from '@pigeon-chess/game-core';
import { parseTimeControl } from './gameCoreLite';
import { setSoundOptions } from './sound';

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
  // Accessibility / Display
  highContrast: boolean;
  /** Turn off animations, even when the device does not ask for it. */
  reduceMotion: boolean;
  /** Online games and replays: show the other player's piece set and move effect (#245). Off shows your own. */
  showOpponentSkins: boolean;
  /** Preview of the Park menu (art direction 15). Off keeps the list menu. */
  parkMenu: boolean;
  // Feedback
  postGameSurveys: boolean;
  /** Chess clock for bot and local games. Untimed means no clock. */
  gameClock: TimeControlId;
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
  highContrast: false,
  reduceMotion: false,
  showOpponentSkins: true,
  parkMenu: false,
  postGameSurveys: true,
  gameClock: 'untimed',
};

const KEY = 'pg2-settings';

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const saved = { ...DEFAULTS, ...JSON.parse(raw) } as AppSettings;
      return { ...saved, gameClock: parseTimeControl(saved.gameClock) };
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
}

/** Apply settings at startup (sync sound + CSS without a save event). */
export function applySettings(s: AppSettings): void {
  saveSettings(s);
}

/** True when animations should stop: the device asks for it, or the player turned on Reduce Motion. */
export function prefersCalm(): boolean {
  if (typeof window === 'undefined') return false;
  if (document.body?.classList.contains('reduce-motion')) return true;
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}
