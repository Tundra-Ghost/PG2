import { describe, expect, it } from 'vitest';
import { changeScreen, navDirection, screenTransitionsOn } from './screenTransition';

describe('menu screen changes', () => {
  it('lifts a menu screen in, and goes Back to the park', () => {
    expect(navDirection('menu', 'puzzles')).toBe('forward');
    expect(navDirection('puzzles', 'replays')).toBe('forward');
    expect(navDirection('menu', 'draft')).toBe('forward');
    expect(navDirection('puzzles', 'menu')).toBe('back');
    expect(navDirection('settings', 'menu')).toBe('back');
    expect(navDirection('settings', 'scrapbook')).toBe('back');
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
});
