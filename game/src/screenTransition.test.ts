import { afterEach, describe, expect, it, vi } from 'vitest';
import { changeScreen, navDirection, screenTransitionsOn } from './screenTransition';

describe('menu screen changes', () => {
  it('lifts a menu screen in, and goes Back to the park', () => {
    expect(navDirection('menu', 'puzzles')).toBe('forward');
    expect(navDirection('puzzles', 'replays')).toBe('forward');
    expect(navDirection('menu', 'draft')).toBe('forward');
    expect(navDirection('puzzles', 'menu')).toBe('back');
    expect(navDirection('settings', 'menu')).toBe('back');
    expect(navDirection('settings', 'scrapbook', 'scrapbook')).toBe('back');
    // Opened from inside Settings (Roadmap, Skins): forward.
    expect(navDirection('settings', 'roadmap', 'scrapbook')).toBe('forward');
  });

  it('leaves Settings opening, matches and the same screen alone', () => {
    expect(navDirection('menu', 'settings')).toBeNull();
    expect(navDirection('menu', 'menu')).toBeNull();
    expect(navDirection('draft', 'game')).toBeNull();
    expect(navDirection('game', 'menu')).toBeNull();
    expect(navDirection('menu', 'online')).toBeNull();
    expect(navDirection('menu', 'coach')).toBeNull();
    expect(navDirection('replays', 'replay')).toBeNull();
  });

  it('just changes the screen where the browser has no View Transitions', () => {
    expect(screenTransitionsOn()).toBe(false);
    let ran = false;
    changeScreen(null, () => { ran = true; });
    expect(ran).toBe(true);
  });

  describe('with View Transitions', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('lets the later change win when an earlier one is still waiting', async () => {
      const callbacks: (() => void | Promise<void>)[] = [];
      const finished = Promise.resolve();
      const root = { dataset: {} as Record<string, string> };
      vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
      vi.stubGlobal('document', {
        body: { classList: { contains: () => false } },
        documentElement: root,
        querySelectorAll: () => [],
        querySelector: () => null,
        startViewTransition: (cb: () => void | Promise<void>) => {
          callbacks.push(cb);
          return { finished, skipTransition: () => {} };
        },
      });
      expect(screenTransitionsOn()).toBe(true);
      const shown: string[] = [];
      changeScreen('forward', () => shown.push('puzzles'));
      // Before that transition's update runs, a plain change (Settings opening) comes in.
      changeScreen(null, () => shown.push('settings'));
      await callbacks[0]!();
      expect(shown).toEqual(['settings']);
    });
  });
});
