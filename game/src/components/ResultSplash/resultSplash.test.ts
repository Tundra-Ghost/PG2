import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ResultSplash, { MATE_HOLD_MS, splashHoldMs, splashOutcome, splashShowing, splashStarts } from './ResultSplash';

describe('splashOutcome', () => {
  it('says win, lose or draw from your side', () => {
    expect(splashOutcome('white', 'white')).toBe('win');
    expect(splashOutcome('black', 'white')).toBe('lose');
    expect(splashOutcome('draw', 'black')).toBe('draw');
  });
  it('is neutral with no side (pass and play) and null while the game goes on', () => {
    expect(splashOutcome('white', undefined)).toBe('neutral');
    expect(splashOutcome(null, 'white')).toBeNull();
  });
});

describe('splashStarts', () => {
  it('plays only when a game seen in progress ends', () => {
    expect(splashStarts(false, true)).toBe(true);
  });
  it('skips a game that was already over or arrives over (reload, rejoin, See board)', () => {
    expect(splashStarts(true, true)).toBe(false);
    expect(splashStarts(null, true)).toBe(false);
    expect(splashStarts(false, false)).toBe(false);
  });
});

describe('ResultSplash', () => {
  it('is one button that names the result and says how to skip', () => {
    const html = renderToStaticMarkup(createElement(ResultSplash, { outcome: 'win', line: 'You win by checkmate', onDone: () => {} }));
    expect(html).toContain('data-result-splash="win"');
    expect(html).toContain('>Victory<');
    expect(html).toContain('aria-label="Victory. You win by checkmate. Continue."');
  });
});

describe('splashHoldMs', () => {
  it('holds only after a checkmate, scaled by Animation Speed', () => {
    expect(splashHoldMs(true, false, 1)).toBe(MATE_HOLD_MS);
    expect(splashHoldMs(true, false, 0.6)).toBe(Math.round(MATE_HOLD_MS * 0.6));
    expect(splashHoldMs(true, false, 1.4)).toBe(Math.round(MATE_HOLD_MS * 1.4));
    expect(splashHoldMs(false, false, 1)).toBe(0);
  });
  it('never holds with Reduce Motion', () => {
    expect(splashHoldMs(true, true, 1)).toBe(0);
  });
});

describe('ResultSplash mate hold', () => {
  it('after a checkmate, starts with the dim and no sign yet', () => {
    const html = renderToStaticMarkup(createElement(ResultSplash, { outcome: 'lose', line: 'Egg wins, by checkmate', mate: true, onDone: () => {} }));
    expect(html).toContain('data-mate-hold');
    expect(html).not.toContain('data-result-splash');
  });
  it('without a checkmate, shows the sign at once and no dim', () => {
    const html = renderToStaticMarkup(createElement(ResultSplash, { outcome: 'lose', line: 'Egg wins on time', onDone: () => {} }));
    expect(html).toContain('data-result-splash="lose"');
    expect(html).not.toContain('data-mate-hold');
  });
});

describe('splashShowing (the result card entrance plays after the splash)', () => {
  // The renders of a game that ends on screen: [splash state, wasOver ref, isOver].
  // GameStatus mounts the result card only when isOver && !splashShowing(...).
  const cardMounts = (splash: boolean, wasOver: boolean | null, isOver: boolean) => isOver && !splashShowing(splash, wasOver, isOver);

  it('never mounts the card in the render that ends the game, so its entrance is still to come', () => {
    // 1. The game ends: the splash state is not set yet, the ref still says "not over".
    expect(cardMounts(false, false, true)).toBe(false);
    // 2. The layout effect set the splash: still no card.
    expect(cardMounts(true, true, true)).toBe(false);
    // 3. The splash is done: now the card mounts, for the first time, and plays its entrance.
    expect(cardMounts(false, true, true)).toBe(true);
  });

  it('shows the card at once for a game that was already over when the screen opened', () => {
    expect(cardMounts(false, true, true)).toBe(true);
    expect(splashShowing(false, null, true)).toBe(false);
  });
});
